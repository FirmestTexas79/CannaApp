/**
 * CannaApp — nabídka podle Woltu
 *
 * Wolt je nejaktuálnější seznam toho, co obchod prodává (vyprodané zboží tam
 * obsluha označuje „Sold out“, ukončené zboží maže). Nabídka v appce se podle
 * něj srovnává sama:
 *
 *  - syncWoltMenu  (každý den v 6:00) → srovná nabídku s Woltem
 *  - adminSyncMenu (callable, obsluha) → totéž hned, z adminu ({ dryRun } = jen ukázat změny)
 *
 * Co srovnání dělá s dokumentem products/{id}:
 *  - soldOut = true   → na Woltu vyprodané (zákazník ho nevidí, obsluha ano s popiskem)
 *  - gone    = true   → na Woltu už není vůbec (zákazník ho nevidí)
 *  - forms            → u konopí jen gramáže, které na Woltu nejsou vyprodané
 *  - nové zboží z Woltu se přidá (název, popis, kategorie, fotka z Woltu)
 * Název, popis a fotku, které obsluha upravila, srovnání NEPŘEPISUJE.
 * Produkty přidané ručně v adminu (bez woltName) nechává být.
 * Ruční skrytí v adminu = pole hidden (to srovnání nemění).
 */

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const logger = require("firebase-functions/logger");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

const db = () => getFirestore();
const SLUG = "cannaclub-cannabis-cbd";
const WOLT_URL = `https://consumer-api.wolt.com/consumer-api/consumer-assortment/v1/venues/slug/${SLUG}/assortment?language=cs`;

// Wolt kategorie → kategorie v appce (pořadí = pořadí v appce)
const CATEGORIES = [
  ["CANNABIS", "Konopí"], ["CBD", "CBD"], ["KOSMETIKA", "Kosmetika"], ["KUŘÁCKÉ POTŘEBY", "Kuřácké potřeby"],
  ["PRO MAZLÍČKY", "Pro mazlíčky"], ["PITÍ", "Pití"], ["DOPLŇKY", "Doplňky"],
];

const clean = (s) => String(s || "").replace(/\s+\n/g, "\n").replace(/[ \t]+/g, " ").trim();
const short = (s, n = 420) => {
  s = clean(s);
  if (s.length <= n) return s;
  const cut = s.slice(0, n);
  return cut.slice(0, Math.max(cut.lastIndexOf(". ") + 1, cut.lastIndexOf(" "))).trim() + (cut.endsWith(".") ? "" : "…");
};
const catName = (raw) => CATEGORIES.find(([k]) => String(raw).toUpperCase().includes(k))?.[1];
/** Klíč pro porovnání názvů: bez diakritiky, malá písmena, jedna mezera. */
const key = (category, name) => `${category}|${String(name).normalize("NFD").replace(/\p{Mn}+/gu, "").toLowerCase().replace(/\s+/g, " ").trim()}`;

/** Sortiment z Woltu → seznam produktů, jak je ukazuje appka (konopí sloučené podle odrůdy). */
function parseWolt(data) {
  const items = new Map((data.items || []).map((i) => [i.id, i]));
  const out = new Map();   // key → produkt
  for (const c of data.categories || []) {
    const category = catName(c.name);
    if (!category) continue;
    const ids = [...(c.item_ids || []), ...(c.subcategories || []).flatMap((s) => s.item_ids || [])];
    for (const id of ids) {
      const it = items.get(id);
      if (!it) continue;
      let name = clean(it.name), form = null;
      if (category === "Konopí") {
        const m = name.match(/^(.*?)\s+(\d+\s?g)$/i);
        if (m) { name = m[1]; form = m[2].replace(/\s/g, ""); }
      }
      const soldOut = Boolean(it.disabled_info);
      const k = key(category, name);
      const p = out.get(k) || {
        key: k, woltId: id, name, category, description: short(it.description),
        image: it.images?.[0]?.url || "", forms: [], soldForms: [], anyAvailable: false, price: 0,
      };
      if (form) (soldOut ? p.soldForms : p.forms).includes(form) || (soldOut ? p.soldForms : p.forms).push(form);
      if (!soldOut) {
        p.anyAvailable = true;
        const kc = Math.round(Number(it.price || 0) / 100);
        if (kc > 0 && (!p.price || kc < p.price)) p.price = kc;
      }
      out.set(k, p);
    }
  }
  const sortForms = (f) => f.sort((a, b) => parseFloat(a) - parseFloat(b));
  for (const p of out.values()) { sortForms(p.forms); sortForms(p.soldForms); }
  return [...out.values()];
}

/**
 * Naplánuje změny: existující produkty (docs z Firestore) vs. Wolt.
 * Vrátí { updates: [{id, data, label}], creates: [{id, data}], report }.
 */
function plan(wolt, docs) {
  const byKey = new Map();
  for (const d of docs) {
    const k = d.woltName ? key(d.category, d.woltName) : key(d.category || "Konopí", d.name);
    if (!byKey.has(k)) byKey.set(k, d);
  }
  const report = { soldOut: [], back: [], gone: [], added: [], formsChanged: [] };
  const updates = [], creates = [], seen = new Set();
  let maxOrder = Math.max(-1, ...docs.map((d) => Number(d.orderIndex) || 0));

  for (const w of wolt) {
    const d = byKey.get(w.key);
    if (!d) {
      const id = `wolt_${w.woltId}`;
      creates.push({ id, data: {
        id, name: w.name, woltName: w.name, description: w.description, category: w.category,
        forms: w.forms, imageUrl: w.image ? `${w.image}?w=600` : "", imageName: "",
        orderIndex: ++maxOrder, soldOut: !w.anyAvailable, gone: false, price: w.price,
      } });
      report.added.push(w.name);
      continue;
    }
    seen.add(d.id);
    const data = {};
    const soldOut = !w.anyAvailable;
    if (Boolean(d.soldOut) !== soldOut) { data.soldOut = soldOut; (soldOut ? report.soldOut : report.back).push(d.name); }
    if (d.gone) data.gone = false;
    if (!d.woltName) data.woltName = w.name;
    if (w.price && d.price !== w.price) data.price = w.price;
    if (w.category === "Konopí" && w.forms.length && JSON.stringify(d.forms || []) !== JSON.stringify(w.forms)) {
      data.forms = w.forms; report.formsChanged.push(`${d.name}: ${w.forms.join(", ")}`);
    }
    if (!d.description && w.description) data.description = w.description;
    if (Object.keys(data).length) updates.push({ id: d.id, data });
  }

  // Na Woltu už není → zákazník ho neuvidí (jen produkty, které z Woltu pocházejí)
  for (const d of docs) {
    if (seen.has(d.id) || d.gone) continue;
    const fromWolt = Boolean(d.woltName) || String(d.id).startsWith("wolt_") || String(d.id).startsWith("seed_");
    if (!fromWolt) continue;
    updates.push({ id: d.id, data: { gone: true } });
    report.gone.push(d.name);
  }
  return { updates, creates, report };
}

async function fetchWolt() {
  const res = await fetch(WOLT_URL, { headers: { "User-Agent": "Mozilla/5.0 CannaClub", "Accept": "application/json" } });
  if (!res.ok) throw new Error(`Wolt odpověděl ${res.status}`);
  const data = await res.json();
  const list = parseWolt(data);
  // Pojistka: když Wolt vrátí prázdný/rozbitý sortiment, nic neschovávat
  if (list.length < 10) throw new Error(`Wolt vrátil jen ${list.length} položek, srovnání přeskočeno`);
  return list;
}

async function run({ dryRun = false } = {}) {
  const [wolt, snap] = await Promise.all([fetchWolt(), db().collection("products").get()]);
  const docs = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
  const { updates, creates, report } = plan(wolt, docs);
  if (!dryRun) {
    const col = db().collection("products");
    const ops = [
      ...updates.map((u) => (b) => b.set(col.doc(u.id), { ...u.data, woltSyncedAt: FieldValue.serverTimestamp() }, { merge: true })),
      ...creates.map((c) => (b) => b.set(col.doc(c.id), { ...c.data, woltSyncedAt: FieldValue.serverTimestamp() })),
    ];
    for (let i = 0; i < ops.length; i += 400) {
      const b = db().batch();
      ops.slice(i, i + 400).forEach((op) => op(b));
      await b.commit();
    }
    await db().collection("meta").doc("menuSync").set({
      at: FieldValue.serverTimestamp(), report, woltCount: wolt.length,
    });
  }
  return { ...report, woltCount: wolt.length, changes: updates.length + creates.length, dryRun };
}

exports.syncWoltMenu = onSchedule(
  { schedule: "0 6 * * *", timeZone: "Europe/Prague", timeoutSeconds: 120 },
  async () => {
    try {
      const r = await run();
      logger.info("Nabídka srovnána s Woltem", r);
    } catch (e) {
      logger.error("Srovnání nabídky s Woltem selhalo", { error: e.message });
    }
  }
);

exports.adminSyncMenu = onCall({ timeoutSeconds: 120 }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid || !(await db().collection("admins").doc(uid).get()).exists) {
    throw new HttpsError("permission-denied", "Jen pro obsluhu.");
  }
  try {
    return await run({ dryRun: Boolean(request.data?.dryRun) });
  } catch (e) {
    logger.error("Srovnání nabídky selhalo", { error: e.message });
    throw new HttpsError("unavailable", `Wolt se nepodařilo načíst: ${e.message}`);
  }
});

// Pro nástroj tools/sync-wolt.mjs a testy
exports._internal = { parseWolt, plan, WOLT_URL };
