// Jednorázové srovnání nabídky s Woltem z počítače (stejná logika jako serverová funkce syncWoltMenu).
// Spuštění (Windows, přihlášený firebase CLI):  node tools/sync-wolt.mjs          → jen vypíše změny
//                                               node tools/sync-wolt.mjs --apply  → změny zapíše
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { parseWolt, plan, WOLT_URL } = require("../functions/menu.js")._internal;

const PROJECT = "cannaapp-e4e8b";
const APPLY = process.argv.includes("--apply");
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;

const wolt = parseWolt(await (await fetch(WOLT_URL, { headers: { "User-Agent": "Mozilla/5.0" } })).json());
const val = (v) => v.stringValue ?? (v.integerValue != null ? Number(v.integerValue) : v.doubleValue ?? v.booleanValue
  ?? (v.arrayValue ? (v.arrayValue.values || []).map(val) : null));
const res = await (await fetch(`${BASE}/products?pageSize=1000`)).json();
const docs = (res.documents || []).map((d) => {
  const o = { id: d.name.split("/").pop() };
  for (const [k, v] of Object.entries(d.fields || {})) o[k] = val(v);
  return o;
});
const { updates, creates, report } = plan(wolt, docs);
console.log(`Wolt: ${wolt.length} produktů, appka: ${docs.length}`);
console.log(JSON.stringify(report, null, 2));
if (!APPLY) { console.log("\nNic nezapsáno. Zapsat:  node tools/sync-wolt.mjs --apply"); process.exit(0); }

const token = JSON.parse(readFileSync(join(homedir(), ".config/configstore/firebase-tools.json"), "utf8")).tokens.access_token;
const enc = (v) => typeof v === "boolean" ? { booleanValue: v } : typeof v === "number" ? { integerValue: String(v) }
  : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : { stringValue: String(v ?? "") };
const writes = [
  ...updates.map((u) => ({ update: { name: `projects/${PROJECT}/databases/(default)/documents/products/${u.id}`,
    fields: Object.fromEntries(Object.entries(u.data).map(([k, v]) => [k, enc(v)])) }, updateMask: { fieldPaths: Object.keys(u.data) } })),
  ...creates.map((c) => ({ update: { name: `projects/${PROJECT}/databases/(default)/documents/products/${c.id}`,
    fields: Object.fromEntries(Object.entries(c.data).map(([k, v]) => [k, enc(v)])) } })),
];
for (let i = 0; i < writes.length; i += 400) {
  const r = await fetch(`${BASE}:commit`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ writes: writes.slice(i, i + 400) }) });
  if (!r.ok) throw new Error(`Firestore ${r.status}: ${await r.text()}`);
}
console.log(`Zapsáno ${writes.length} změn.`);
