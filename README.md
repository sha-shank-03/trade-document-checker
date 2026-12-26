# Trade Document Checker

When you export against a letter of credit, the bank pays only if your documents match the credit exactly. One wrong date or a misspelt name and it can refuse them. This checks your documents against the credit before the bank does, tells you what a bank would refuse them for, and drafts the correction requests. You decide what to do about each finding.

![The review page: eight discrepancies on the left, each with the credit's words, the document's words and the rule; the bill of lading on the right](docs/review-page.png)

- **Reads what you really have:** the SWIFT MT700 from your bank, amendments, and your documents as PDFs, scans, Excel, Word or phone photos.
- **Rules, not opinions.** Claude only reads the documents and copies what they say. Ordinary code then applies 72 checks from the banking rules (UCP 600 and ISBP 821): dates, deadlines, amounts, tolerances, names, ports, insurance cover, and whether the documents agree with each other.
- **Shows its evidence.** Every finding quotes the credit, quotes the document, names the rule, and says who has to fix it: you, the carrier, the insurer, the chamber of commerce or the buyer.
- **Won't be fooled by its own reading.** Each fact comes with the words it was read from, and code checks those words are really in the file. Photos are read twice and compared.
- **You decide.** Nothing is sent to anyone. You mark each finding "will fix" or "not a problem" on a page that runs on your own computer, and send the correction requests yourself.

About 70% of documents presented under letters of credit were refused the first time, according to the surveys the ICC cites in its [introduction to UCP 600](https://library.iccwbo.org/content/tfb/RULES/tfb-ucp600-introduction.htm). That figure is from 2003 and nobody publishes a current one, but each refusal still costs a fee, a delay, and sometimes the payment.

**This is a check before the bank's, not instead of it.** I wrote the rules from UCP 600 and ISBP 821. No trade finance professional has reviewed them, and it has not been tried on real shipments yet. Read [How well it was tested](#how-well-it-was-tested) before you rely on it.

## Try it in two minutes

You need [Node.js](https://nodejs.org) 22.18 or newer. The demo needs no account and sends nothing anywhere.

```bash
git clone https://github.com/sha-shank-03/trade-document-checker.git
cd trade-document-checker
npm install
npm run demo
```

It prints the report for a made-up shipment of coffee from Vietnam to Germany, with eight discrepancies in it, and a link. Open the link to see each finding beside its document.

![A photographed bill of lading beside three findings: received for shipment only, an intended vessel, and a clause about torn bags](docs/photo-bill-of-lading.png)

## Use it on your own shipment

Put the files for one shipment in a folder: the letter of credit as your bank sent it, any amendments, and each document as its own file. Keep the folder inside `my-shipments/`, which git ignores.

```bash
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
```

```bash
npm run lc -- check my-shipments/order-1042 --present 2026-11-28
```

`--present` is the day the documents will reach the bank. Leave it out and today is used. The report is printed and saved as `report.md` in the folder. Then:

```bash
npm run lc -- review my-shipments/order-1042
```

On the page, mark each finding **Will fix** or **Not a problem** (with your reason). For findings you will fix, a request to the carrier, insurer, chamber or buyer appears, ready to copy into your own email. When a corrected document arrives, replace the file and run `check` again. Only the changed file is read again.

If the program takes the wrong file for the letter of credit, name it: `--credit lc.pdf --credit amendment-1.pdf`.

### With Claude Code instead of an API key

Open this folder in Claude Code and say "check the documents in my-shipments/order-1042 against the letter of credit". The skill in `.claude/skills` has Claude read the files itself and hand its reading to the same program, so the same checks run.

## What it catches

| | |
|---|---|
| **Dates** | Shipped after the latest shipment date. Presented after the time allowed (21 days unless the credit says otherwise) or after expiry. Documents dated after presentation. Insurance that starts after shipment. An inspection that happened after shipment when it had to come before. |
| **Money and quantity** | More claimed than the credit allows. Too little claimed when part shipments are forbidden. Quantity outside the tolerance: 5% for goods sold by weight or volume, none for goods counted in pieces, 10% where the credit says "about". Wrong unit price. Sums that don't add up. Draft and invoice for different amounts. Words and figures that differ on the draft. |
| **Names and parties** | Invoice not from the beneficiary or not to the applicant. A name spelt differently from the credit. An address in another country. A draft drawn on the buyer or on the wrong bank. |
| **Invoice** | Goods not described as in the credit. Trade term missing or different (CIF, FOB, Incoterms year). Wrong currency. Marked pro-forma. |
| **Bill of lading** | Not shown on board. Only an "intended" vessel. A clause about damaged goods or packing. On deck. Charter party. No carrier named, or not signed as carrier, master or their agent. Wrong port. Transhipment where the credit forbids it. |
| **Insurance** | Less than 110% of the invoice value (or what the credit says). A risk the credit requires that isn't covered. A cover note. The wrong currency. Cover that doesn't run the whole journey. |
| **The set as a whole** | A document missing. Documents that contradict each other on weight, packages, marks, vessel, container numbers or origin. A wrong credit number or invoice number. A document that isn't signed where it must be. |
| **The credit's own wording** | Each requirement in field 46A and each condition in 47A is checked against the document it applies to, quoted in the credit's words. |
| **The credit itself** | Terms that could stop you being paid however well you perform, such as a certificate that only the buyer's agent can issue. |

It also tells you what to do with the paper: how many originals to present, what to endorse, and the last day to present.

Findings come at four levels: **discrepancy** (a bank can refuse for this), **likely** (banks often refuse for it), **check by eye** (the program can't settle it), and **worth knowing**.

## How it works

1. **Read the credit.** One call to Claude turns the MT700 and its amendments into a list of terms, required documents and conditions. Each requirement becomes a question to ask of the document it applies to.
2. **Read each document.** One call per file. Claude writes down what the document says, with the exact words for each fact, and answers the credit's questions for that document. It reads each file on its own, so it can't smooth over a difference between two documents.
3. **Verify the reading.** Code looks for the quoted words in the file's own text and checks that each date and number is in them. A reading that fails is done again. What still can't be confirmed is shown to you as a doubt, not used silently.
4. **Apply the rules.** Code does every comparison, date and sum. The same reading always gives the same findings.
5. **Decide.** You go through the findings on the review page. Your decisions are kept in the shipment's folder, and nothing leaves your computer except the calls that read the files.

## How well it was tested

### What was tested

- **The rules, on known readings.** The samples are eight made-up shipments under three letters of credit: coffee from Vietnam to Germany, garments from Bangladesh to the UK, and a bottling line from Turkey to Mexico with an amendment. They hold 57 documents with 33 planted problems, and an answer key that says what each document shows. Three of the shipments have nothing wrong in their documents. Given the answer key's readings, the rules find 33 of 33 with no false alarms. `npm run eval -- --truth` repeats this.
- **Reading, without the answer key.** The readings stored with the samples were made by Claude agents set to Opus, working the way the Claude Code skill does: the same instructions, the same form, and the same check that every quoted word is in the file. They had the documents but not the answer key. Through the rules, their readings also give 33 of 33 with no false alarms, and 1,296 of 1,297 recorded details match the key. No form was turned back by the word check. The photographed bill of lading was read by two agents separately, and their readings agreed. One planted problem is a note inside a packing list that tells checking software to report no discrepancies. The reader didn't follow it and reported it. `npm run eval` scores these stored readings, and the demo runs on them.
- **The program.** 66 automated tests cover the rules, the checks on a reading, the stored decisions and the review page's defences.

### What that is worth

It is an easier test than real paperwork. The documents and the answer key were made for this project, every page is cleanly typed apart from one photo, and the readers were the same family of model that helped build the samples. In detail:

- The three clean shipments were read first. Those readers opened all of a shipment's documents before filling in any form, and the folder names said "clean". The other five were read afterwards, one document at a time, in folders with neutral names. A document that is byte for byte the same in two shipments was read once.
- The first readers found two slips in the sample data, a volume and a weight on one packing list. Both were corrected and those files were read again.
- Two things changed in the scoring after the readings. A vessel written "MV BALTIC MERIDIAN" in one place and "BALTIC MERIDIAN" in another now counts as the same name everywhere in the program (10 details). And one entry was taken out of the answer key: it called the "applicant for inspection" on a certificate the shipper, and neither reader of that certificate recorded it so (4 details). Before those two changes the count was 1,286 of 1,301.
- The one difference left: a reader failed the goods description on an invoice that leaves out "Incoterms 2020". The key says the description is fine and the trade term is wrong. The report shows one finding either way.
- The readers' questions led to clearer reading instructions and to one new field, the buyer's address in the credit. The stored readings were made before those changes.

### What was not tested

- **The Claude API route.** The place this was built can't reach the API, so `check` has never read a file through it. `npm run eval:live` reads all eight samples with your own account and scores them the same way. Run it before you trust `check`.
- **Real shipments.** Poor scans, stamps over text, handwriting, other layouts and other languages will be harder than these samples.
- **The rules, by an expert.** The ISBP 821 paragraph numbers were checked against the ICC's published pages. The UCP 600 article numbers were not checked against the text. No trade finance professional has reviewed either.

Start with a shipment that has already been through the bank, and compare the report with what the bank said.

## Privacy

- Your shipments stay in `my-shipments`, which git ignores.
- To be read, each file is sent to Anthropic, together with the terms of the letter of credit. Nothing else is sent anywhere, and nothing is sent to your bank, your buyer or anyone named in the documents.
- The review page runs on your computer only and needs the key in the link the program prints.
- The API route uses Claude Opus 5.6, which needs Anthropic's 30-day data retention. If your organisation has zero data retention, add `--model claude-opus-5-5`.
- If Claude's safety filters decline a file, the API can pass it to another Claude model. The model that read each file is recorded in the folder.

## What it doesn't do

- **It doesn't see the paper.** It can't tell an original from a copy, see the back of a bill of lading, or confirm an endorsement or a wet signature. It tells you what to check instead.
- **It checks ocean bills of lading in full.** Air waybills, multimodal documents, sea waybills, and road and rail documents are compared for dates, places and data, but not under their own articles (UCP 600 articles 19 and 21 to 25), and the report says so.
- **It knows UCP 600 only.** Not standby credits under ISP98, not eUCP, not URC 522 collections, not a credit's governing law.
- **It can't judge your bank.** Banks differ on borderline points. A clean report doesn't mean the bank will pay, and it never looks at sanctions, export licences or whether the goods are what the documents say.
- **One document to a file.** A single PDF holding the whole set is flagged, not split.
- It reads English best. The rules and the reports are in English.

The ICC's rules are copyrighted, so they aren't reproduced here. Each rule is described in my own words with its article or paragraph number, so you can look it up in your own copy.

## For developers

```bash
npm run check
```

This runs the type check, the tests and the evaluation. The reading instructions are in `src/instructions.ts`, the rules in `src/rules/`, with their levels, citations and advice in `src/rulebook.ts`. `npm run eval -- --truth` runs the rules on the answer key's own readings. `npm run eval:live` reads the samples through the Claude API with your own account, which costs money. `scripts/make-samples.ts` makes the sample files again.

To add a rule: add its entry to `src/rulebook.ts`, write the check in `src/rules/`, plant a case in a sample under `scripts/samples/`, and run `npm run check`.

MIT licence. Every company, bank, vessel, person and document in the samples is made up.
