// The only file that talks to Claude's API: one call reads the credit, then one call reads each document.
// Claude has no tools here. It fills in forms. It can't approve, send or change anything.
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";
import { isPicture, type Part } from "./files.ts";
import { creditBrief, CREDIT_RULES, DOCUMENT_RULES } from "./instructions.ts";
import { CreditSchema, DocumentSchema, parseCredit, parseDocument, ReadingProblem, type Credit, type CreditReading, type DocReading, type Source } from "./reading.ts";

export type Settings = { model: string; effort: "low" | "medium" | "high" | "xhigh" | "max"; read_pictures_twice: boolean; at_once: number };
export const DEFAULTS: Settings = { model: "claude-opus-5-6", effort: "medium", read_pictures_twice: true, at_once: 4 };

/** What to tell someone whose sign-in is missing or refused. */
export const signInHelp = (error: unknown) => (error instanceof Anthropic.AuthenticationError
  ? "Claude refused your sign-in or API key. Check that it was copied in full and is still active."
  : 'Claude isn\'t set up. Sign in with "ant auth login", or put ANTHROPIC_API_KEY=your-key in a file named .env in this project\'s folder.');
/** Reads the key from .env if there is one. A key that is already set wins. */
export function loadKey() {
  const path = fileURLToPath(new URL("../.env", import.meta.url));
  if (existsSync(path)) process.loadEnvFile(path);
}
/** The SDK raises a plain error, not a typed one, when it finds no key at all. */
export const notSignedIn = (error: unknown) => error instanceof Anthropic.AuthenticationError || (error instanceof Error && !(error instanceof Anthropic.APIError) && /authentication method|api key|apiKey/i.test(error.message));

export type Usage = { input: number; output: number };
/** A problem with this one file. Anything else, such as a refused key, stops the whole run. */
export class ClaudeFailed extends Error {
  override name = "ClaudeFailed";
  /** The API turned it down. If that happens to every file, the cause is the account or the settings. */
  readonly rejected: boolean;
  constructor(message: string, rejected = false) { super(message); this.rejected = rejected; }
}

type Ask<T> = { schema: z.ZodType<T>; system: string; content: Anthropic.Beta.BetaContentBlockParam[]; /** The second try accepts words it can't find in the file, and reports them as doubts. */ check: (value: unknown, strict: boolean) => T };

/** Asks for one filled-in form. An answer that can't be used gets one more try, with the reason. */
async function fill<T>(client: Anthropic, settings: Settings, ask: Ask<T>, usage: Usage): Promise<{ value: T; model: string }> {
  let last = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    let message: Anthropic.Beta.BetaMessage;
    try {
      // The SDK already retries network and rate-limit errors.
      message = await client.beta.messages.stream({
        model: settings.model, max_tokens: 32000, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
        thinking: { type: "adaptive" }, output_config: { effort: settings.effort, format: zodOutputFormat(ask.schema) },
        system: [{ type: "text", text: ask.system, cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content: last ? [...ask.content, { type: "text", text: `An earlier answer was refused, for these reasons:\n${last}\nLook again and answer in full.` }] : ask.content }],
      }).finalMessage();
    } catch (error) {
      if (error instanceof Anthropic.BadRequestError) throw new ClaudeFailed(`Claude couldn't accept this file: ${error.message}`, true);
      // What is left is the SDK failing to parse a broken-off reply. Anything else isn't this file's fault.
      if (error instanceof Anthropic.APIError || !(error instanceof Anthropic.AnthropicError) || notSignedIn(error)) throw error;
      last = "The answer was cut short.";
      continue;
    }
    usage.input += message.usage.input_tokens + (message.usage.cache_read_input_tokens ?? 0) + (message.usage.cache_creation_input_tokens ?? 0);
    usage.output += message.usage.output_tokens;
    if (message.stop_reason === "refusal") throw new ClaudeFailed("Claude declined this one. Check it by hand.");
    if (message.stop_reason !== "end_turn") { last = message.stop_reason === "max_tokens" ? "It is too long to do in one go." : `The answer wasn't usable (${message.stop_reason}).`; continue; }
    const block = message.content.findLast((b) => b.type === "text");
    try { return { value: ask.check(JSON.parse(block?.type === "text" ? block.text : ""), attempt === 0), model: message.model }; } catch (error) {
      if (!(error instanceof ReadingProblem) && !(error instanceof SyntaxError) && (error as Error).name !== "ZodError") throw error;
      last = (error as Error).message;
    }
  }
  throw new ClaudeFailed(last);
}

/** A file as Claude gets it: as a document or a picture, never pasted into the instructions. */
function block(part: Part): Anthropic.Beta.BetaContentBlockParam {
  if (part.type === "text/plain") return { type: "document", title: part.name.slice(0, 200), source: { type: "text", media_type: "text/plain", data: part.text } };
  const data = Buffer.from(part.bytes).toString("base64");
  if (part.type === "application/pdf") return { type: "document", title: part.name.slice(0, 200), source: { type: "base64", media_type: "application/pdf", data } };
  return { type: "image", source: { type: "base64", media_type: part.type as "image/png" | "image/jpeg" | "image/webp" | "image/gif", data } };
}
/** What a reading's words can be checked against. If any page is a picture, nothing can be. */
export const sourceOf = (parts: Part[]): Source => ({ text: parts.map((p) => p.text).join("\n"), picture: parts.some(isPicture) });

export type Reader = {
  credit(parts: Part[]): Promise<{ value: CreditReading; model: string }>;
  document(part: Part, credit: Credit): Promise<{ value: DocReading; model: string }>;
  usage: Usage;
};

export function claude(settings: Settings = DEFAULTS, client = new Anthropic()): Reader {
  const usage: Usage = { input: 0, output: 0 };
  return {
    usage,
    credit: (parts) => fill(client, settings, {
      schema: CreditSchema, system: CREDIT_RULES, content: [...parts.map(block), { type: "text", text: "Write down the terms of this letter of credit." }],
      check: (value, strict) => parseCredit(value, sourceOf(parts), strict).reading,
    }, usage),
    // The credit's terms come first and are cached, so every document after the first reads them cheaply.
    document: (part, credit) => fill(client, settings, {
      schema: DocumentSchema, system: DOCUMENT_RULES,
      content: [{ type: "text", text: creditBrief(credit), cache_control: { type: "ephemeral" } }, block(part), { type: "text", text: `Write down what this document says. Its file name is "${part.name}".` }],
      check: (value, strict) => parseDocument(part.name, value, sourceOf([part]), credit, strict).reading,
    }, usage),
  };
}
