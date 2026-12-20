// Vypíše, jak e-mail z adminu osloví každého zákazníka s e-mailem (jen křestní jména, kontrola rodu/pádu).
// Spuštění (Windows, přihlášený firebase CLI): node tools/test-osloveni.mjs
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { formalGreeting } = require("../functions/email.js")._internal;
const BASE = "https://firestore.googleapis.com/v1/projects/cannaapp-e4e8b/databases/(default)/documents";
const token = JSON.parse(readFileSync(join(homedir(), ".config/configstore/firebase-tools.json"), "utf8")).tokens.access_token;
let docs = [], page = "";
do {
  const r = await (await fetch(`${BASE}/users?pageSize=300${page ? `&pageToken=${page}` : ""}`, { headers: { Authorization: `Bearer ${token}` } })).json();
  if (r.error) { console.error(r.error.message); process.exit(1); }
  docs.push(...(r.documents || [])); page = r.nextPageToken || "";
} while (page);
const ok = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const counts = {}; let n = 0, optOut = 0;
for (const d of docs) {
  const f = d.fields || {};
  if (!ok.test(f.email?.stringValue || "")) continue;
  if (f.emailOptOut?.booleanValue) { optOut++; continue; }
  n++;
  const first = String(f.name?.stringValue || "").trim().split(/\s+/)[0] || "(bez jména)";
  const g = `${first.padEnd(14)} → ${formalGreeting(f.name?.stringValue)}`;
  counts[g] = (counts[g] || 0) + 1;
}
console.log(`Zákazníků celkem ${docs.length}, s e-mailem ${n}, odhlášených ${optOut}\n`);
for (const [g, c] of Object.entries(counts).sort()) console.log(g + (c > 1 ? `  (${c}×)` : ""));
