// CannaClub web — nový vzhled podle Android appky 1.3 (ui/user/BrandHome.kt, ui/components/RankEmblem.kt)
// Tmavý režim, medaile ranků (ražená mince), oblouk s pozdravem, graf pohybů bodů.

// ── Tmavý / světlý režim (jako ThemePrefs v appce: system | light | dark) ──
const THEME_KEY = "cc_theme";
const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
export const themeMode = () => { try { return localStorage.getItem(THEME_KEY) || "system"; } catch { return "system"; } };
export const isDark = () => document.documentElement.dataset.theme === "dark";
export function applyTheme() {
  const m = themeMode();
  const dark = m === "dark" || (m === "system" && Boolean(mq?.matches));
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#14120E" : "#D9CEBC");
  return dark;
}
export function setTheme(mode) {
  try { mode === "system" ? localStorage.removeItem(THEME_KEY) : localStorage.setItem(THEME_KEY, mode); } catch { /* nevadí */ }
  return applyTheme();
}
mq?.addEventListener?.("change", () => { if (themeMode() === "system") { applyTheme(); window.dispatchEvent(new Event("cc-theme")); } });
applyTheme();

export const SUN = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>';
export const MOON = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>';

// ── Oslovení v 5. pádě (Ahoj, Samueli) — stejná pravidla jako e-maily ──
const VOC = { pavel: "Pavle", karel: "Karle", petr: "Petře", alexandr: "Alexandře", "jiří": "Jiří", daniel: "Danieli",
  michael: "Michaeli", marcel: "Marceli", samuel: "Samueli", emanuel: "Emanueli", ivo: "Ivo", hugo: "Hugo", leo: "Leo", otto: "Otto" };
export function vocative(name) {
  const raw = (String(name || "").trim().split(/\s+/)[0] || "").replace(/[^\p{L}'-]+$/u, "");
  if (raw.length < 2) return raw;
  const n = raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase(), low = n.toLowerCase();
  if (VOC[low]) return VOC[low];
  if (/[eiyouíýéě]$/.test(low)) return n;
  if (/a$/.test(low)) return n.slice(0, -1) + "o";
  if (/něk$/.test(low)) return n.slice(0, -3) + "ňku";
  if (/ek$/.test(low)) return n.slice(0, -2) + "ku";
  if (/(k|h|g|ch)$/.test(low)) return n + "u";
  if (/[^aeiouyáéíóúůýě]r$/.test(low)) return n.slice(0, -1) + "ře";
  if (/[šžčřcjťďňxsz]$/.test(low)) return n + "i";
  return n + "e";
}

// ── Medaile ranku: čistá ražená mince (jako RankEmblem) ──
const METAL = {
  ZAKAZNIK: ["#E9E1CB", "#FFFBEF", "#CFC6AE", "#6E8C52", "#8AA86C", "rgba(255,255,255,.2)", "#F7F0DE", "#6E8C52"],
  BRONZOVY: ["#8A5429", "#C88A55", "#6B3E1C", "#A86B3C", "#C6874F", "#7A4720", "#6B3E1C", "#C6874F"],
  STRIBRNY: ["#7D848A", "#E3E7EA", "#5E656B", "#A7AEB4", "#D3D8DC", "#7D848A", "#5E656B", "#C4CACE"],
  ZLATY: ["#A67C1A", "#F1D57A", "#86620F", "#C79D2E", "#E8C45A", "#9A7316", "#86620F", "#E8C45A"],
  RODINA: ["#B88A22", "#F3D88A", "#8C6610", "#2F4A28", "#4A6B3C", "#D4AA45", "#E9C766", "#2F4A28"],
};
const LEVEL = { ZAKAZNIK: 0, BRONZOVY: 1, STRIBRNY: 2, ZLATY: 3, RODINA: 4 };
const f = (n) => Number(n.toFixed(2));
const rad = (d) => (d * Math.PI) / 180;

function leafletPath(L) {
  const w = L * 0.3;
  return `M0 0C${f(w)} ${f(-L * 0.2)} ${f(w * 0.85)} ${f(-L * 0.72)} 0 ${f(-L)}C${f(-w * 0.85)} ${f(-L * 0.72)} ${f(-w)} ${f(-L * 0.2)} 0 0Z`;
}
function leaflet(bx, by, angle, L, color, vein, i = 0) {
  const v = vein ? `<path d="M0 ${f(-L * 0.06)}V${f(-L * 0.85)}" stroke="${vein}" stroke-opacity=".6" stroke-width="${f(L * 0.035)}" stroke-linecap="round"/>` : "";
  return `<g transform="translate(${f(bx)} ${f(by)}) rotate(${angle})"><g class="lf" style="--i:${i}"><path d="${leafletPath(L)}" fill="${color}"/>${v}</g></g>`;
}

export function coinSvg(rankKey, { size = 120, cls = "" } = {}) {
  const [rim, rimHi, edge, face, faceHi, engrave, motif, vein] = METAL[rankKey] || METAL.ZAKAZNIK;
  const lv = LEVEL[rankKey] ?? 0, R = 96, id = `c${Math.random().toString(36).slice(2, 8)}`;
  let s = `<circle cy="${f(R * 0.06)}" r="${R}" fill="#000" fill-opacity=".22"/>`;
  if (lv === 1 || lv === 3) for (let i = 0; i < 60; i++) {
    const a = (2 * Math.PI * i) / 60;
    s += `<circle cx="${f(Math.cos(a) * R * 0.985)}" cy="${f(Math.sin(a) * R * 0.985)}" r="${f(R * 0.04)}" fill="${edge}"/>`;
  }
  s += `<circle r="${f(R * 0.97)}" fill="url(#${id}r)"/><circle r="${f(R * 0.84)}" fill="url(#${id}f)"/>`;
  s += `<circle r="${f(R * 0.76)}" fill="none" stroke="${engrave}" stroke-width="${f(R * 0.018)}"/>`;
  if (lv === 2) for (let i = 0; i < 32; i++) {
    const a = (2 * Math.PI * i) / 32;
    s += `<circle cx="${f(Math.cos(a) * R * 0.8)}" cy="${f(Math.sin(a) * R * 0.8)}" r="${f(R * 0.016)}" fill="${engrave}"/>`;
  }
  if (lv >= 3) {   // vyražený věnec
    const r = R * 0.66, L = r * 0.2, lp = `M0 0C${f(L * 0.4)} ${f(-L * 0.25)} ${f(L * 0.4)} ${f(-L * 0.8)} 0 ${f(-L)}C${f(-L * 0.4)} ${f(-L * 0.8)} ${f(-L * 0.4)} ${f(-L * 0.25)} 0 0Z`;
    for (const side of [-1, 1]) for (let i = 0; i < 8; i++) {
      const t = i / 7, deg = 105 + t * 110, a = side < 0 ? deg : 180 - deg;
      const tangent = a + (side < 0 ? 90 : -90) + side * 22;
      s += `<path d="${lp}" fill="${engrave}" transform="translate(${f(Math.cos(rad(a)) * r)} ${f(Math.sin(rad(a)) * r)}) rotate(${f(tangent)})"/>`;
    }
  }
  if (lv === 4) {  // hvězdička
    let p = ""; const cy = -R * 0.66;
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? R * 0.04 : R * 0.09, a = (Math.PI * i) / 5 - Math.PI / 2;
      p += `${i ? "L" : "M"}${f(Math.cos(a) * rr)} ${f(cy + Math.sin(a) * rr)}`;
    }
    s += `<path d="${p}Z" fill="${rimHi}"/>`;
  }
  let m = "";
  if (lv === 0) {  // klíček
    const gy = R * 0.42, h = R * 0.7, ty = gy - h;
    m += `<path d="M0 ${f(gy)}Q${f(-R * 0.06)} ${f(gy - h / 2)} 0 ${f(ty)}" fill="none" stroke="${motif}" stroke-width="${f(R * 0.07)}" stroke-linecap="round"/>`;
    m += `<path d="M${f(-R * 0.28)} ${f(gy)}H${f(R * 0.28)}" stroke="${motif}" stroke-width="${f(R * 0.05)}" stroke-linecap="round"/>`;
    m += leaflet(0, ty, -55, R * 0.42, motif, null, 1) + leaflet(0, ty, 55, R * 0.42, motif, null, 1);
  } else {         // konopný list s 1 / 3 / 5 / 7 lístky
    const Rl = R * (lv >= 3 ? 0.82 : 1), by = Rl * 0.36, unit = Rl * 0.6;
    const spec = { 1: [[0, 1]], 2: [[0, 1], [-42, 0.72], [42, 0.72]], 3: [[0, 1], [-34, 0.8], [34, 0.8], [-70, 0.5], [70, 0.5]],
      4: [[0, 1], [-27, 0.84], [27, 0.84], [-54, 0.64], [54, 0.64], [-82, 0.42], [82, 0.42]] }[lv];
    m += `<path d="M0 ${f(by)}V${f(by + Rl * 0.26)}" stroke="${motif}" stroke-width="${f(Rl * 0.055)}" stroke-linecap="round"/>`;
    for (let i = spec.length - 1; i >= 0; i--) m += leaflet(0, by, spec[i][0], unit * spec[i][1], motif, vein, Math.floor((i + 1) / 2));
  }
  s += `<g class="motif">${m}</g>`;
  s += `<g clip-path="url(#${id}c)"><rect class="sheen" x="-24" y="-200" width="48" height="400" fill="url(#${id}s)" transform="rotate(-25)"/></g>`;
  return `<svg class="coin ${cls}" width="${size}" height="${size}" viewBox="-100 -100 200 200" aria-hidden="true">
    <defs><linearGradient id="${id}r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${rimHi}"/><stop offset="1" stop-color="${rim}"/></linearGradient>
    <linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${faceHi}"/><stop offset="1" stop-color="${face}"/></linearGradient>
    <linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".38"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <clipPath id="${id}c"><circle r="${f(R * 0.97)}"/></clipPath></defs>${s}</svg>`;
}

/** Přehraje animaci medaile (nádech, výskok, otočka, růst lístků) — jako tap v appce. */
export function replayCoin(el) {
  const c = el?.querySelector?.(".coin") || el;
  if (!c?.classList) return;
  c.classList.remove("play"); void c.getBoundingClientRect(); c.classList.add("play");
}

// ── Pozdrav prohnutý do oblouku nahoře v kruhu ──
export function arcTitle(text) {
  const r = 158, a0 = rad(195), a1 = rad(345);
  const x0 = f(200 + r * Math.cos(a0)), y0 = f(200 + r * Math.sin(a0)), x1 = f(200 + r * Math.cos(a1));
  const fs = text.length > 24 ? f(23 * 24 / text.length) : 23;
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  return `<svg class="arch-text" viewBox="0 0 400 400" aria-label="${esc(text)}"><defs><path id="archPath" d="M${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y0}"/></defs>
    <text font-size="${fs}"><textPath href="#archPath" startOffset="50%" text-anchor="middle">${esc(text)}</textPath></text></svg>`;
}

/** Jemné lístky v rozích kolem kruhu (cornerSprig). */
export function sprig(rot) {
  return `<svg class="sprig" viewBox="-50 -50 100 100" style="--r:${rot}deg" aria-hidden="true">
    <path d="M-34 34C-14 14 4 0 30-30" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
    ${[[-18, 18, -35], [-2, 2, -55], [12, -14, -40], [-14, 14, 55], [2, -2, 35]].map(([x, y, a], i) =>
      `<path d="${leafletPath(i < 3 ? 20 : 16)}" fill="currentColor" transform="translate(${x} ${y}) rotate(${a + 45})"/>`).join("")}</svg>`;
}

/** Graf pohybů bodů za 14 dní: zelené sloupce nahoru (získáno), červené dolů (uplatněno). */
export function pointsChart(txs, toMillis) {
  const DAY = 864e5, today = new Date(); today.setHours(0, 0, 0, 0);
  const days = Array.from({ length: 14 }, (_, i) => ({ t: today.getTime() - (13 - i) * DAY, up: 0, dn: 0 }));
  for (const t of txs) {
    const ms = toMillis(t.createdAt), i = 13 - Math.floor((today.getTime() + DAY - 1 - ms) / DAY);
    if (i < 0 || i > 13) continue;
    if (t.type === "SUBTRACT") days[i].dn += Number(t.amount) || 0; else days[i].up += Number(t.amount) || 0;
  }
  const maxUp = Math.max(1, ...days.map((d) => d.up)), maxDn = Math.max(1, ...days.map((d) => d.dn));
  const hasDn = days.some((d) => d.dn > 0), W = 14 * 22, mid = hasDn ? 70 : 100, upH = mid - 8, dnH = hasDn ? 110 - mid - 4 : 0;
  const wk = ["Ne", "Po", "Út", "St", "Čt", "Pá", "So"];
  const bars = days.map((d, i) => {
    const x = i * 22 + 4, hu = d.up ? Math.max(4, (d.up / maxUp) * upH) : 0, hd = d.dn ? Math.max(4, (d.dn / maxDn) * dnH) : 0;
    return `${hu ? `<rect class="up" style="--d:${i * 30}ms" x="${x}" y="${f(mid - hu)}" width="14" height="${f(hu)}" rx="4"/>` : `<rect class="zero" x="${x}" y="${mid - 2}" width="14" height="2" rx="1"/>`}
      ${hd ? `<rect class="dn" style="--d:${i * 30}ms" x="${x}" y="${mid + 2}" width="14" height="${f(hd)}" rx="4"/>` : ""}
      ${i % 2 === 1 || i === 13 ? `<text x="${x + 7}" y="128" text-anchor="middle">${i === 13 ? "dnes" : wk[new Date(d.t).getDay()]}</text>` : ""}`;
  }).join("");
  return `<svg class="pchart" viewBox="0 0 ${W} 134" preserveAspectRatio="none">${bars}</svg>`;
}
