// Označí nedoručitelné e-mailové adresy (vrácené Gmailem) – server je pak přeskočí.
// Spuštění (Windows, přihlášený firebase CLI): node tools/oznacit-vracene.mjs adresa1 adresa2 ...   (bez --apply jen vypíše)
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
const APPLY = process.argv.includes("--apply");
const list = process.argv.slice(2).filter((a) => a.includes("@")).map((a) => a.trim().toLowerCase());
const BASE = "https://firestore.googleapis.com/v1/projects/cannaapp-e4e8b/databases/(default)/documents";
const token = JSON.parse(readFileSync(join(homedir(), ".config/configstore/firebase-tools.json"), "utf8")).tokens.access_token;
const H = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
let docs = [], page = "";
do {
  const r = await (await fetch(`${BASE}/users?pageSize=300${page ? `&pageToken=${page}` : ""}`, { headers: H })).json();
  if (r.error) { console.error(r.error.message); process.exit(1); }
  docs.push(...(r.documents || [])); page = r.nextPageToken || "";
} while (page);
const now = new Date().toISOString();
let found = 0;
for (const mail of list) {
  const hits = docs.filter((d) => (d.fields?.email?.stringValue || "").trim().toLowerCase() === mail);
  if (!hits.length) { console.log(`NENALEZENO  ${mail}`); continue; }
  for (const d of hits) {
    found++;
    const name = d.fields?.name?.stringValue || "?";
    console.log(`${APPLY ? "OZNAČENO " : "našel    "}  ${mail}  (${name})`);
    if (APPLY) {
      const r = await fetch(`${d.name.replace("projects/", "https://firestore.googleapis.com/v1/projects/")}?updateMask.fieldPaths=emailBounced&updateMask.fieldPaths=emailBouncedAt`, {
        method: "PATCH", headers: H,
        body: JSON.stringify({ fields: { emailBounced: { stringValue: mail }, emailBouncedAt: { timestampValue: now } } }),
      });
      if (!r.ok) console.log("   CHYBA", (await r.json()).error?.message);
    }
  }
}
console.log(`\n${found} z ${list.length} adres nalezeno.${APPLY ? "" : "  Zapsat: přidej --apply"}`);
