// Sdílené pomůcky pro zákaznickou i admin část
import JsBarcode from "jsbarcode";

export const WOLT_URL = "https://wolt.com/cs/cze/hradec-kralove/venue/cannaclub-cannabis-cbd";
export const PRIVACY_URL = "/ochrana-udaju.html";
export const EARN_KC_PER_POINT = 10;

// ── Ranky — klíče a bonusy musí sedět s functions/loyalty.js a MemberRank v Android appce.
//    Hranice ("from") jsou výchozí; obsluha je mění v adminu (config/rewards.rankFrom). ──
export const DEFAULT_RANK_FROM = { BRONZOVY: 500, STRIBRNY: 1500, ZLATY: 4000, RODINA: 10000 };
export const RANKS = [
  { key: "ZAKAZNIK", label: "Zákazník", from: 0, bonus: 0, color: "#7C9A5E" },
  { key: "BRONZOVY", label: "Bronzový", from: 500, bonus: 5, color: "#A86B3C" },
  { key: "STRIBRNY", label: "Stříbrný", from: 1500, bonus: 10, color: "#8A9096" },
  { key: "ZLATY", label: "Zlatý", from: 4000, bonus: 15, color: "#C39A2B" },
  { key: "RODINA", label: "Rodina", from: 10000, bonus: 20, color: "#3E5E35" },
];
export const rankIndexOf = (key) => Math.max(0, RANKS.findIndex((r) => r.key === key));

/** Hranice ranků z config/rewards (vzestupné, jinak výchozí). */
export function applyRankScale(rankFrom) {
  const want = RANKS.map((r) => (r.key === "ZAKAZNIK" ? 0 : Math.round(Number(rankFrom?.[r.key]) || DEFAULT_RANK_FROM[r.key])));
  const ok = want.every((v, i) => i === 0 || v > want[i - 1]);
  RANKS.forEach((r, i) => { r.from = ok ? want[i] : (i ? DEFAULT_RANK_FROM[r.key] : 0); });
}

export function rankFor(total = 0) {
  let i = 0;
  while (i + 1 < RANKS.length && total >= RANKS[i + 1].from) i++;
  const r = RANKS[i], next = RANKS[i + 1] || null;
  const progress = next ? Math.min(1, Math.max(0, (total - r.from) / (next.from - r.from))) : 1;
  return { ...r, index: i, next, progress, missing: next ? next.from - total : 0 };
}

// ── Odznak ranku: kruh s přechodem v barvě ranku + ikona (jako RankBadge v Android appce) ──
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (c, to, k) => `rgb(${rgb(c).map((v, i) => Math.round(v + (to[i] - v) * k)).join(",")})`;
export function rankBadge(rank, { size = 44, locked = false } = {}) {
  const c = rank.color;
  const ic = rank.key === "ZAKAZNIK" ? "bud" : rank.key === "RODINA" ? "sparkle" : "leaf";
  const bg = locked ? "" : `background:linear-gradient(135deg, ${mix(c, [255, 255, 255], 0.28)}, ${c}, ${mix(c, [0, 0, 0], 0.18)});`;
  return `<span class="rbadge${locked ? " locked" : ""}" style="--s:${size}px;${bg}">${icon(ic)}</span>`;
}

// ── Dekorativní listy za pillem (jako DecorativePlants v Android appce) ──
function leaf(px, py, length, width, angle, color, alpha) {
  const hw = width * 0.5, f = (n) => n.toFixed(1);
  const body = `M${f(px)} ${f(py)} C${f(px - hw * 1.15)} ${f(py - length * 0.25)} ${f(px - hw * 1.2)} ${f(py - length * 0.65)} ${f(px)} ${f(py - length)} ` +
    `C${f(px + hw * 1.2)} ${f(py - length * 0.65)} ${f(px + hw * 1.15)} ${f(py - length * 0.25)} ${f(px)} ${f(py)}Z`;
  const vein = `M${f(px)} ${f(py)} C${f(px + hw * 0.12)} ${f(py - length * 0.3)} ${f(px + hw * 0.08)} ${f(py - length * 0.65)} ${f(px)} ${f(py - length)}`;
  return `<g transform="rotate(${angle} ${f(px)} ${f(py)})"><path d="${body}" fill="${color}" fill-opacity="${alpha}"/>` +
    `<path d="${vein}" fill="none" stroke="${color}" stroke-opacity="${(alpha * 0.3).toFixed(3)}" stroke-width="1.5"/></g>`;
}
function plantsHtml(w, h, color, alpha) {
  const vL = h * 0.09, vW = vL * 0.26, hL = w * 0.095, hW = hL * 0.26, a = alpha;
  return [
    leaf(0, h, vL * 1.15, vW * 1.15, -62, color, a), leaf(0, h, vL, vW, -42, color, a), leaf(w * 0.05, h, vL * 0.82, vW * 0.82, -24, color, a),
    leaf(0, h * 0.72, hL, hW, 32, color, a * 0.7),
    leaf(w, 0, vL * 1.15, vW * 1.15, 118, color, a), leaf(w, 0, vL, vW, 138, color, a), leaf(w * 0.95, 0, vL * 0.82, vW * 0.82, 156, color, a),
    leaf(w, h * 0.28, hL, hW, -148, color, a * 0.7),
    leaf(w, h, vL * 0.72, vW * 0.72, 158, color, a * 0.55), leaf(w, h, vL * 0.55, vW * 0.55, 138, color, a * 0.4),
    leaf(0, 0, vL * 0.68, vW * 0.68, -22, color, a * 0.52), leaf(0, 0, vL * 0.5, vW * 0.5, -5, color, a * 0.38),
  ].join("");
}
let plantsKind = null;
function drawPlants() {
  const el = document.getElementById("plants"); if (!el) return;
  const w = window.innerWidth, h = window.innerHeight;
  const [color, alpha] = plantsKind === "admin" ? ["#F5EDD8", 0.333] : ["#3E5E35", 0.733];
  el.setAttribute("viewBox", `0 0 ${w} ${h}`);
  el.innerHTML = plantsHtml(w, h, color, alpha);
}
/** kind: "customer" (zelené listy na béžové) | "admin" (krémové na tmavé) */
export function mountPlants(kind = "customer") {
  plantsKind = kind;
  let el = document.getElementById("plants");
  if (!el) {
    el = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    el.id = "plants"; el.setAttribute("aria-hidden", "true"); el.setAttribute("preserveAspectRatio", "none");
    document.body.prepend(el);
    let t; window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(drawPlants, 150); });
  }
  drawPlants();
}

// ── Kategorie nabídky (pořadí v appce; stejné jako Product.CATEGORIES v Android appce) ──
export const CATEGORIES = ["Konopí", "CBD", "Kosmetika", "Kuřácké potřeby", "Pro mazlíčky", "Pití", "Doplňky"];
export const categoryOf = (p) => (CATEGORIES.includes(p.category) ? p.category : CATEGORIES[0]);

// Ikony kategorií (stejné jako categoryIcon() v Android appce)
export const CAT_ICONS = { "Konopí": "bud", "CBD": "leaf", "Kosmetika": "sparkle", "Kuřácké potřeby": "preroll",
  "Pro mazlíčky": "gift", "Pití": "cube", "Doplňky": "bag" };
const catIcon = (c) => icon(CAT_ICONS[c] || "bag");

/** Uvidí ho zákazník? Vyprodané a ukončené (podle Woltu) a ručně schované ne. */
export const isVisible = (p) => !p.soldOut && !p.gone && !p.hidden;
export const hiddenReason = (p) => (p.hidden ? "Schováno" : p.gone ? "Už není na Woltu" : p.soldOut ? "Vyprodáno" : "");
const norm = (s) => String(s || "").normalize("NFD").replace(/\p{Mn}+/gu, "").toLowerCase().trim();

/**
 * Nabídka: hledání + kategorie (Vše = přehled po řádcích) + obsah.
 * Obsah je zvlášť v .shop-body, aby se při psaní do hledání nepřekresloval vstup.
 */
export function productsByCategory(products, current, { admin = false, q = "" } = {}) {
  const list = admin ? products : products.filter(isVisible);
  if (!list.length) return emptyProducts(admin);
  const cats = CATEGORIES.filter((c) => list.some((p) => categoryOf(p) === c));
  const cur = cats.includes(current) ? current : null;
  const count = (c) => list.filter((p) => categoryOf(p) === c).length;
  return `<label class="shop-search">${icon("search")}<input type="search" data-search placeholder="Hledat — třeba „olej“ nebo „papírky“" value="${esc(q)}" autocomplete="off"></label>
    <div class="cat-chips">
      <button class="cat-chip ${cur ? "" : "on"}" data-act="cat" data-cat="">${icon("sparkle")}Vše<i>${list.length}</i></button>
      ${cats.map((c) => `<button class="cat-chip ${c === cur ? "on" : ""}" data-act="cat" data-cat="${esc(c)}">${catIcon(c)}${esc(c)}<i>${count(c)}</i></button>`).join("")}
    </div>
    <div class="shop-body">${shopBody(products, cur, { admin, q })}</div>`;
}

/** Jen obsah pod hledáním (volá se i při psaní do hledání). */
export function shopBody(products, current, { admin = false, q = "" } = {}) {
  const list = admin ? products : products.filter(isVisible);
  const nq = norm(q);
  const note = admin ? "" : `<p class="note shop-note">${icon("info")} Nákup jen na prodejně. U pokladny ukaž kartičku z appky a body se ti připíšou samy.</p>`;
  if (nq) {
    const found = list.filter((p) => norm(p.name).includes(nq) || norm(categoryOf(p)).includes(nq));
    return found.length
      ? `<p class="muted shop-found">Nalezeno: ${found.length}</p><div class="pgrid">${found.map((p) => productCard(p, { admin })).join("")}</div>`
      : `<p class="muted center pad">Nic jsme nenašli. Zkus jiné slovo, nebo se zeptej na prodejně.</p>`;
  }
  if (current) {
    return `<div class="pgrid">${list.filter((p) => categoryOf(p) === current).map((p) => productCard(p, { admin })).join("")}</div>${note}`;
  }
  const cats = CATEGORIES.filter((c) => list.some((p) => categoryOf(p) === c));
  return cats.map((c) => {
    const inCat = list.filter((p) => categoryOf(p) === c);
    return `<section class="shop-sec">
      <div class="shop-sec-head"><span class="bubble sm">${catIcon(c)}</span><h3>${esc(c)}</h3>
        <button class="link-btn" data-act="cat" data-cat="${esc(c)}">Vše (${inCat.length}) ${icon("chevron")}</button></div>
      <div class="prow ${c === "Konopí" ? "wide" : ""}">${inCat.slice(0, 10).map((p) => productCard(p, { admin })).join("")}
        ${inCat.length > 10 ? `<button class="pcard more" data-act="cat" data-cat="${esc(c)}"><span class="bubble">${icon("chevron")}</span>+${inCat.length - 10} dalších</button>` : ""}</div>
    </section>`;
  }).join("") + note;
}

/** Prázdná nabídka (jako v Android appce). */
export const emptyProducts = (admin = false) => `<div class="empty big">
  <span class="bubble lg">${icon("leaf")}</span>
  <p>${admin ? "Zatím žádné produkty.<br>Přidej první tlačítkem +" : "Nabídku právě doplňujeme."}</p></div>`;

/** Záhlaví Nabídky: kulaté tlačítko zpět + počet produktů + titulek (zákazník i admin stejně). */
export const shopHead = (count, backAttr = "data-close", { admin = false, visible = 0, extra = "" } = {}) => `<div class="shop-head">
    <button class="round-btn" ${backAttr} aria-label="Zpět">${icon("back")}</button>${extra}
  </div>
  <div class="shop-title"><h1>Nabídka</h1>
    <p>${admin && count != null ? `Zákazníci vidí ${visible} z ${count}. Vyprodané na Woltu se schová samo každé ráno.`
      : "Co teď máme na prodejně v Hradci Králové"}</p></div>`;

// ── Ikony odměn (stejné klíče jako v Android appce) ──
export const REWARD_ICONS = ["preroll", "bud", "cube", "gift", "leaf", "bag"];

// ── Výchozí ceník odměn, než ho obsluha upraví v adminu (config/rewards) ──
//    rank = od jakého ranku se odměna odemkne
export const SHOP_ITEMS = [
  { icon: "gift", name: "Papírky dle výběru", cost: 100, rank: "ZAKAZNIK" },
  { icon: "gift", name: "Zapalovač", cost: 150, rank: "ZAKAZNIK" },
  { icon: "cube", name: "Drtička Bulldog", cost: 300, rank: "BRONZOVY" },
  { icon: "leaf", name: "CBD čaj", cost: 400, rank: "BRONZOVY" },
  { icon: "leaf", name: "CBD med", cost: 550, rank: "STRIBRNY" },
  { icon: "bud", name: "1 g kytek dle výběru", cost: 650, rank: "STRIBRNY" },
  { icon: "leaf", name: "CBD olej 10 %", cost: 1400, rank: "ZLATY" },
  { icon: "bud", name: "3 g kytek dle výběru", cost: 1800, rank: "ZLATY" },
  { icon: "bag", name: "Klobouk Bulldog", cost: 2200, rank: "RODINA" },
  { icon: "leaf", name: "CBD olej 20 %", cost: 3500, rank: "RODINA" },
];
export const DEFAULT_FINALE = { icon: "sparkle", name: "Menší bong dle výběru", cost: 20000 };

/** Ceník z config/rewards: { items (seřazené), finale } — chybějící části doplní výchozí. */
export function rewardsFrom(cfg) {
  const items = (cfg?.items?.length ? cfg.items : SHOP_ITEMS)
    .map((r) => ({ ...r, rank: RANKS.some((x) => x.key === r.rank) ? r.rank : "ZAKAZNIK" }))
    .sort((a, b) => a.cost - b.cost);
  const finale = cfg && "finale" in cfg ? cfg.finale : DEFAULT_FINALE;
  return { items, finale: finale && finale.name && finale.cost > 0 ? finale : null };
}

// ── Text a čísla ──
const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ESC[c]);
export const num = (n) => Number(n || 0).toLocaleString("cs-CZ");
export const chunk4 = (s) => String(s || "").replace(/(.{4})(?=.)/g, "$1 ");
export const initials = (name) =>
  String(name || "").trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "?";
export const firstName = (name) => String(name || "").trim().split(/\s+/)[0] || "";
export const toMillis = (ts) => (ts?.toMillis ? ts.toMillis() : ts?.seconds ? ts.seconds * 1000 : Number(ts) || 0);

const czDay = new Intl.DateTimeFormat("cs-CZ", { weekday: "long", day: "numeric", month: "long" });
const czDayYear = new Intl.DateTimeFormat("cs-CZ", { day: "numeric", month: "long", year: "numeric" });
const czTime = new Intl.DateTimeFormat("cs-CZ", { hour: "2-digit", minute: "2-digit" });
/** "Dnes", "Včera", "Pondělí 15. září", u starších let "15. září 2025" (jako v Android appce). */
export function dayLabel(ms) {
  const d = new Date(ms), today = new Date();
  if (d.getFullYear() !== today.getFullYear()) return czDayYear.format(d);
  const diff = Math.round((new Date(today.toDateString()) - new Date(d.toDateString())) / 86_400_000);
  if (diff === 0) return "Dnes";
  if (diff === 1) return "Včera";
  const t = czDay.format(d);
  return t[0].toUpperCase() + t.slice(1);
}
export const timeLabel = (ms) => czTime.format(new Date(ms));

// 2. pád dní v týdnu (do pondělí, do středy…), index = Date#getDay()
const DAY_GEN = ["neděle", "pondělí", "úterý", "středy", "čtvrtka", "pátku", "soboty"];

/** "dnes do 23:59", "zítra do 18:00", "do neděle 23:59", "do 3. 10. 23:59" (stejně jako v Android appce). */
export function czechUntil(ms, now = Date.now()) {
  const end = new Date(ms), today = new Date(now);
  const dayNo = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
  const days = dayNo(end) - dayNo(today);
  const time = `${end.getHours()}:${String(end.getMinutes()).padStart(2, "0")}`;
  if (days <= 0) return `dnes do ${time}`;
  if (days === 1) return `zítra do ${time}`;
  if (days < 7) return `do ${DAY_GEN[end.getDay()]} ${time}`;
  return `do ${end.getDate()}. ${end.getMonth() + 1}. ${time}`;
}

export function activePromo(config, now = Date.now()) {
  const p = config?.promo;
  if (!p || !p.endsAt || Number(p.multiplier) <= 1) return null;
  const start = toMillis(p.startsAt), end = toMillis(p.endsAt);
  if (now < start || now > end) return null;
  return { multiplier: Number(p.multiplier), label: p.label || `${p.multiplier}× body`, endsAt: end };
}

export function errMsg(e, fallback = "Něco se nepovedlo, zkus to znovu.") {
  const m = e?.message || "";
  if (/network|Failed to fetch|unavailable/i.test(m)) return "Nejsi připojený k internetu.";
  if (!m || /^internal$/i.test(m) || m.includes("Firebase:")) return fallback;
  return m;
}

// ── Obrázky produktů: nahrané ve Storage, nebo výchozí 4 odrůdy ──
export const productImg = (p) => p.imageUrl || (p.imageName ? `/app/img/${p.imageName}.png` : "");

// ── Čárový kód (Code 128, stejný jako v Android appce a v Dotykačce) ──
export function barcodeSvg(code, { height = 90, width = 2.2 } = {}) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  try {
    JsBarcode(svg, String(code), { format: "CODE128", displayValue: false, margin: 0, height, width, background: "transparent" });
  } catch { return ""; }
  svg.setAttribute("preserveAspectRatio", "none");
  svg.classList.add("barcode");
  return svg.outerHTML;
}

// ── Ikony (stejná sada jako res/drawable/ic_*.xml, kreslené čárou) ──
const P = {
  card: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M7 9v6M10 9v6M13 9v6M16 9v6"/>',
  gift: '<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12h18M12 8c-2-4-6-4-6-1.5S9 8 12 8c3 0 6 1 6-1.5S14 4 12 8"/>',
  leaf: '<path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15"/><path d="M5 19c3-4 6-7 10-9"/>',
  bike: '<circle cx="6" cy="17" r="3.5"/><circle cx="18" cy="17" r="3.5"/><path d="M6 17l4-7h6l2 7M10 10l-1-3H7m6 3l2-4h2"/>',
  bag: '<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  barcode: '<path d="M4 6v12M7 6v12M10 6v12M14 6v12M17 6v12M20 6v12"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c.8-3.5 3.4-5.5 7-5.5s6.2 2 7 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18.5 14.8c1.8.8 3 2.6 3.5 5.2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  logout: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M10 16l-4-4 4-4M6 12h10"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  back: '<path d="M15 6l-6 6 6 6"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/>',
  trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>',
  scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  preroll: '<path d="M4 20L17 7l2 2L6 22z" transform="translate(0 -2)"/><path d="M17 5c1-1 2.5-1 3 0"/>',
  bud: '<path d="M12 21V11"/><path d="M12 11c-4-1-6-4-6-8 4 0 6 3 6 8zM12 11c4-1 6-4 6-8-4 0-6 3-6 8z"/><path d="M12 15c-3 0-5-1.5-6-4M12 15c3 0 5-1.5 6-4"/>',
  cube: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  share: '<path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7"/>',
  camera: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7l1.5-3h5L16 7"/><circle cx="12" cy="13.5" r="3.5"/>',
};
export const icon = (name, cls = "") =>
  `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ""}</svg>`;

// ── Toast ──
let toastTimer;
export function toast(msg, kind = "") {
  let el = document.getElementById("toast");
  if (!el) { el = document.createElement("div"); el.id = "toast"; document.body.append(el); }
  el.className = `toast show ${kind}`;
  el.textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 3200);
}

// ── Spodní panel (sheet) / dialog ──
const openSheets = [];
export function sheet(html, { onClose, dialog = false, cls = "" } = {}) {
  const wrap = document.createElement("div");
  wrap.className = `overlay ${dialog ? "as-dialog" : "as-sheet"} ${cls}`;
  wrap.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${dialog ? "" : '<div class="grab"></div>'}<div class="sheet-body"></div></div>`;
  const body = wrap.querySelector(".sheet-body");
  body.innerHTML = html;
  const api = {
    el: wrap, body,
    update(h) { body.innerHTML = h; },
    close() {
      if (!wrap.isConnected) return;
      wrap.classList.remove("open");
      setTimeout(() => wrap.remove(), 220);
      openSheets.splice(openSheets.indexOf(api), 1);
      document.body.classList.toggle("locked", openSheets.length > 0);
      onClose?.();
    },
  };
  wrap.addEventListener("click", (e) => {
    if (e.target === wrap || e.target.closest("[data-close]")) api.close();
  });
  document.body.append(wrap);
  document.body.classList.add("locked");
  openSheets.push(api);
  void wrap.offsetWidth;   // bez rAF: ve skryté záložce by se panel neukázal
  wrap.classList.add("open");
  return api;
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape") openSheets.at(-1)?.close(); });

/** Potvrzovací dialog → Promise<boolean> */
export function confirmDialog({ title, text = "", ok = "Potvrdit", danger = false }) {
  return new Promise((resolve) => {
    let done = false;
    const s = sheet(
      `<h3 class="dlg-title">${esc(title)}</h3>${text ? `<p class="muted">${esc(text)}</p>` : ""}
       <div class="dlg-actions"><button class="btn ghost" data-close>Zrušit</button>
       <button class="btn ${danger ? "danger" : "primary"}" data-ok>${esc(ok)}</button></div>`,
      { dialog: true, onClose: () => { if (!done) resolve(false); } }
    );
    s.body.querySelector("[data-ok]").onclick = () => { done = true; resolve(true); s.close(); };
  });
}

/** Klik na [data-act="x"] → handlers.x(el, event) */
export function bindActions(root, handlers) {
  root.addEventListener("click", (e) => {
    const el = e.target.closest("[data-act]");
    if (!el || !root.contains(el)) return;
    const fn = handlers[el.dataset.act];
    if (fn) { e.preventDefault(); fn(el, e); }
  });
}

/** Tlačítko do stavu "pracuji…" po dobu běhu fn */
export async function busy(btn, fn, label = "Moment…") {
  if (!btn || btn.disabled) return;
  const old = btn.innerHTML;
  btn.disabled = true; btn.innerHTML = `<span class="spin"></span>${esc(label)}`;
  try { return await fn(); } finally { if (btn.isConnected) { btn.disabled = false; btn.innerHTML = old; } }
}

// ── Nabídka (zákazník i admin) ──
function productPhoto(p, eager = false) {
  const img = productImg(p);
  if (!img) return `<div class="pphoto ok">${icon(CAT_ICONS[categoryOf(p)] || "leaf")}</div>`;
  return `<div class="pphoto"><img src="${esc(img)}" alt="${esc(p.name)}" decoding="async"
    ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} onload="this.parentNode.classList.add('ok')" onerror="this.parentNode.classList.add('ok');this.style.display='none'"></div>`;
}
const formTags = (p) => ((p.forms || []).length ? `<span class="ptags">${p.forms.map((f) => `<i>${esc(f)}</i>`).join("")}</span>` : "");

export function productCard(p, { admin = false } = {}) {
  const act = admin ? "editProduct" : "product";
  const reason = admin ? hiddenReason(p) : "";
  return `<button class="pcard${reason ? " off" : ""}" data-act="${act}" data-id="${esc(p.id)}">
    ${productPhoto(p)}
    ${reason ? `<span class="poff">${esc(reason)}</span>` : ""}
    <span class="pinfo"><b>${esc(p.name)}</b>${formTags(p) || `<span class="pmore">Detail ›</span>`}</span>
    ${admin ? `<span class="pedit">${icon("edit")}</span>` : ""}
  </button>`;
}

/** Detail produktu v panelu. */
export function productDetailHtml(p) {
  return `<div class="pdetail">
    ${productPhoto(p, true)}
    <span class="pcat">${catIcon(categoryOf(p))}${esc(categoryOf(p))}</span>
    <h2>${esc(p.name)}</h2>
    ${(p.forms || []).length ? `<small class="faint">Balení</small><div class="pforms-big">${p.forms.map((f) => `<span>${esc(f)}</span>`).join("")}</div>` : ""}
    ${p.description ? `<p class="pdesc">${esc(p.description)}</p>` : ""}
    <div class="pnote">${icon("info")}<span>Koupíš na prodejně. Ukaž u pokladny kartičku a body se ti připíšou samy.</span></div>
  </div>`;
}

/** Fotky stáhnout dopředu, ať jsou při přepnutí kategorie hned vidět. */
const prefetched = new Set();
export function prefetchProductImages(products) {
  for (const p of products) {
    if (!p.imageUrl || prefetched.has(p.imageUrl)) continue;
    prefetched.add(p.imageUrl);
    const i = new Image(); i.decoding = "async"; i.src = p.imageUrl;
  }
}

export const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

/** Návod "Přidat na plochu" pro iPhone v Safari (jednou za čas). */
export function installHint(key) {
  if (!isIOS() || isStandalone()) return "";
  try { if (localStorage.getItem(key)) return ""; } catch { /* soukromý režim */ }
  return `<div class="install-hint" data-hint="${esc(key)}">
    <span class="ih-icon">${icon("share")}</span>
    <span>Přidej si appku na plochu: klepni na <b>Sdílet</b> a pak <b>Přidat na plochu</b>.</span>
    <button class="icon-btn" data-act="dismissHint" aria-label="Zavřít">${icon("close")}</button>
  </div>`;
}
export function dismissHint(el) {
  const box = el.closest(".install-hint");
  try { localStorage.setItem(box.dataset.hint, "1"); } catch { /* nevadí */ }
  box.remove();
}

/** Obrazovka nesmí zhasnout, když prodavač skenuje kód (kde to prohlížeč umí). */
export async function keepAwake() {
  try { return await navigator.wakeLock?.request("screen"); } catch { return null; }
}
