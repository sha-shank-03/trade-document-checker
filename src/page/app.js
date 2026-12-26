// The review page. Everything from the documents is put on the page as text, never as markup.
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== ""));
  return node;
};
const LEVELS = { discrepancy: "Discrepancies", likely: "Likely to be refused", check: "Check by eye", note: "Worth knowing" };
const TAGS = { discrepancy: "Discrepancy", likely: "Likely", check: "Check", note: "Note" };
const WHO = { you: "You", carrier: "Carrier or forwarder", insurer: "Insurer", chamber: "Chamber of commerce", inspector: "Inspection company", buyer: "Buyer", bank: "Your bank" };
let data = null, filter = "", shown = "";

async function call(path, body) {
  const res = await fetch(path, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {});
  const value = await res.json().catch(() => ({ error: "The page lost contact with the program in your terminal." }));
  $("error").hidden = res.ok;
  if (!res.ok) { $("error").textContent = value.error; return null; }
  return value;
}

function show(name) {
  const file = data.files.find((f) => f.name === name && f.viewable);
  if (!file) return;
  shown = name;
  const src = `/api/file/${encodeURIComponent(name)}`;
  $("picture").hidden = !file.picture;
  $("viewer").hidden = file.picture;
  // The fragment asks the browser's PDF viewer to fit the page to the pane and hide its thumbnails.
  if (file.picture) $("picture").src = src; else $("viewer").src = file.text ? src : `${src}#navpanes=0&view=FitH`;
  for (const b of $("files").children) b.classList.toggle("on", b.dataset.name === name);
}

function finding(f) {
  const decided = f.decision;
  const card = el("article", { className: `finding ${f.level}${decided ? " decided" : ""}` });
  card.append(el("h3", {}, el("span", { className: "tag", textContent: TAGS[f.level] }), f.title));
  if (f.doc) card.append(el("button", { className: "file", type: "button", textContent: f.other ? `${f.doc} and ${f.other}` : f.doc, onclick: () => show(f.doc) }));
  card.append(el("p", { textContent: f.detail }));
  const facts = el("dl");
  const row = (label, value, words) => { if (value) facts.append(el("dt", { textContent: label }), el("dd", { textContent: value, className: words ? "words" : "" })); };
  row("The credit", f.credit_words, true);
  row("The document", f.doc_words, true);
  row("Rule", f.rule);
  row(WHO[f.who], f.fix);
  card.append(facts);
  const actions = el("div", { className: "actions" });
  const decide = async (decision, reason = "") => { const next = await call("/api/decide", { finding: f.id, decision, reason }); if (next) { data = next; draw(); } };
  if (decided) {
    actions.append(el("span", { className: "decision", textContent: decided.decision === "fix" ? "Will fix" : `Not a problem: ${decided.reason}` }), el("button", { type: "button", textContent: "Undo", onclick: () => decide("undo") }));
  } else if (f.level !== "note") {
    const reason = el("input", { placeholder: "Why it isn't a problem", hidden: true });
    const accept = el("button", { type: "button", textContent: "Not a problem", onclick: () => { if (reason.hidden) { reason.hidden = false; reason.focus(); accept.textContent = "Save reason"; } else decide("accept", reason.value); } });
    actions.append(el("button", { type: "button", textContent: "Will fix", onclick: () => decide("fix") }), accept, reason);
  }
  card.append(actions);
  return card;
}

function draw() {
  $("title").textContent = `Letter of credit ${data.credit.number}`;
  $("parties").textContent = `${data.credit.beneficiary} to ${data.credit.applicant}, ${data.credit.amount}${data.credit.amendments ? `, as amended (${data.credit.amendments})` : ""}`;
  const { discrepancy, likely } = data.counts, ready = data.standing.ready;
  $("line").textContent = ready && (discrepancy || likely) ? "Every point a bank could refuse for has been decided." : data.standing.line;
  $("line").className = ready ? "ok" : discrepancy ? "bad" : likely ? "warn" : "ok";
  $("deadline").textContent = data.deadline;
  $("present").value = data.present_set ? data.present : "";

  const counts = {};
  for (const f of data.findings) if (f.doc && f.level !== "note") counts[f.doc] = (counts[f.doc] || 0) + 1;
  const tab = (name, label, n, on, click) => el("button", { type: "button", className: on ? "on" : "", onclick: click }, label, n ? el("span", { className: "n", textContent: n }) : null);
  $("filters").replaceChildren(tab("", "All findings", 0, !filter, () => { filter = ""; draw(); }), ...Object.keys(counts).map((name) => tab(name, name, counts[name], filter === name, () => { filter = name; show(name); draw(); })));
  const list = data.findings.filter((f) => !filter || f.doc === filter || f.other === filter);
  const groups = Object.keys(LEVELS).flatMap((level) => { const part = list.filter((f) => f.level === level); return part.length ? [el("h2", { className: "level", textContent: `${LEVELS[level]} (${part.length})` }), ...part.map(finding)] : []; });
  $("findings").replaceChildren(...(groups.length ? groups : [el("p", { textContent: "Nothing found here." })]));

  $("wanted").replaceChildren(...data.wanted.map((w) => el("li", { className: w.files.length ? "" : "missing", textContent: `${w.id}, ${w.kind}: ${w.files.length ? w.files.join(", ") : "missing"}` })));
  $("checklist-title").hidden = !data.checklist.length;
  $("checklist").replaceChildren(...data.checklist.map((line) => el("li", { textContent: line })));
  $("letters-note").textContent = data.letters.length || data.own.length ? "" : "Mark a finding \"Will fix\" and a request to whoever must correct it appears here.";
  const own = data.own.length ? [el("div", { className: "letter" }, el("h3", { textContent: "For you to correct" }), el("ul", {}, ...data.own.map((o) => el("li", { textContent: `${o.doc}: ${o.title}. ${o.fix}` }))))] : [];
  $("letters").replaceChildren(...own, ...data.letters.map((l) => el("div", { className: "letter" }, el("h3", { textContent: `To the ${WHO[l.to].toLowerCase()}: ${l.subject}` }), el("pre", { textContent: l.body }),
    el("button", { type: "button", textContent: "Copy", onclick: (e) => navigator.clipboard.writeText(`${l.subject}\n\n${l.body}`).then(() => { e.target.textContent = "Copied"; }) }))));

  $("files").replaceChildren(...data.files.filter((f) => f.viewable).map((f) => el("button", { type: "button", textContent: f.title ? `${f.title[0].toUpperCase()}${f.title.slice(1)}` : f.name, title: f.name, onclick: () => show(f.name) })));
  [...$("files").children].forEach((b, i) => { b.dataset.name = data.files.filter((f) => f.viewable)[i].name; });
  show(shown || (data.findings.find((f) => f.doc) || {}).doc || (data.files.find((f) => f.viewable) || {}).name);
}

$("present").addEventListener("change", async (e) => { const next = await call("/api/present", { date: e.target.value }); if (next) { data = next; draw(); } });
$("today").addEventListener("click", async () => { const next = await call("/api/present", { date: "" }); if (next) { data = next; draw(); } });
$("save").addEventListener("click", async () => { const done = await call("/api/save", {}); if (done) $("saved").textContent = `Saved: ${done.saved.join(", ")}`; });
call("/api/shipment").then((value) => { if (value) { data = value; draw(); } });
