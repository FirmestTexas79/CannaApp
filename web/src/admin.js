// CannaClub — webový admin pro obsluhu a vedoucí (iPhone i počítač)
// Umí totéž co admin v Android appce. Oprávnění hlídají pravidla Firestore/Storage
// (kolekce admins) a serverové funkce, web jen volá to samé co appka.
import { initFirebase } from "./fb.js";
import { setTheme, isDark, SUN, MOON, coinSvg } from "./brand.js";
import { signInWithEmailAndPassword, onAuthStateChanged, signOut } from "firebase/auth";
import {
  doc, getDoc, getDocs, setDoc, deleteDoc, addDoc, updateDoc, onSnapshot, collection, query, orderBy, where, limit,
  runTransaction, Timestamp,
} from "firebase/firestore";
import { getStorage, ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";
import {
  RANKS, esc, num, chunk4, initials, toMillis, rankFor, activePromo, czechUntil, errMsg, icon, toast, sheet,
  confirmDialog, bindActions, busy, barcodeSvg, productsByCategory, installHint, dismissHint,
  CATEGORIES, categoryOf, REWARD_ICONS, rewardsFrom, applyRankScale, rankBadge, mountPlants, drawPlants, shopHead, shopBody, isVisible,
} from "./common.js";

const { app, auth, db, call } = initFirebase("admin");
const storage = getStorage(app);
const root = document.getElementById("app");
mountPlants("admin");

const REASONS = ["Vrácení obalů", "Nákup v obchodě", "Věrnostní bonus", "Oprava chyby", "Uplatnění odměny", "Jiný důvod"];
const STEPS = [-10, -5, 5, 10, 20];
const ALL_FORMS = ["1g", "3g", "volně", "5g", "drť", "preroll"];
const AUDIENCES = ["Všem", "Bronzový+", "Stříbrný+", "Zlatý+", "Rodina"];
const DURATIONS = [
  ["TODAY", "Do konce dne"], ["H24", "24 hodin"], ["SUNDAY", "Do neděle"], ["WEEK", "7 dní"],
];
const SORTS = [["name", "A–Z"], ["points", "Body"], ["newest", "Nejnovější"]];

const A = {
  view: "loading",            // loading | login | home | message | rewards | promo | products
  users: [],
  query: "",
  sort: "name",
  config: null,
  products: [],
  cat: null,                  // vybraná kategorie v Naše zeleň
  rewards: null,              // ceník odměn (config/rewards)
  deletions: [],              // žádosti o smazání účtu z webu
  emailCfg: null,             // config/email (automatické pozvánky)
};
let unsubs = [];

// ════════════════════════════════════════════════════════════════════
// Přihlášení obsluhy
// ════════════════════════════════════════════════════════════════════
onAuthStateChanged(auth, async (u) => {
  if (A.demo) return;
  if (!u || u.isAnonymous) { stop(); A.view = "login"; return render(); }
  try {
    const ok = (await getDoc(doc(db, "admins", u.uid))).exists();
    if (!ok) { await signOut(auth); toast("Tento účet není obsluha.", "error"); return; }
    start();
    if (A.view === "loading" || A.view === "login") { A.view = "home"; render(); }
  } catch {
    await signOut(auth); toast("Tento účet není obsluha.", "error");
  }
});

function start() {
  if (unsubs.length) return;
  unsubs.push(onSnapshot(query(collection(db, "users"), orderBy("name")), (snap) => {
    A.users = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
    if (A.view === "home") { updateStats(); updateList(); }
  }, (e) => toast(errMsg(e, "Zákazníky se nepodařilo načíst."), "error")));
  unsubs.push(onSnapshot(doc(db, "config", "loyalty"), (snap) => {
    A.config = snap.data() || null;
    if (A.view === "promo") updatePromoBox();
  }, () => {}));
  unsubs.push(onSnapshot(doc(db, "config", "email"), (snap) => {
    A.emailCfg = snap.data() || null;
    if (A.view === "message") updateInviteBox();
  }, () => {}));
  unsubs.push(onSnapshot(doc(db, "config", "rewards"), (snap) => {
    A.rewards = snap.data() || null;
    applyRankScale(A.rewards?.rankFrom);
    if (A.view === "home") updateList();
  }, () => {}));
  unsubs.push(onSnapshot(collection(db, "deletionRequests"), (snap) => {
    A.deletions = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
    if (A.view === "home") updateDeletions();
  }, () => {}));
  unsubs.push(onSnapshot(query(collection(db, "products"), orderBy("orderIndex")), (snap) => {
    A.products = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
    if (A.view === "products") updateProducts();
  }, () => {}));
}
function stop() { unsubs.forEach((u) => u()); unsubs = []; A.users = []; }

// ════════════════════════════════════════════════════════════════════
// Vykreslení
// ════════════════════════════════════════════════════════════════════
function render() {
  root.className = `screen admin-${A.view}`;
  const v = A.view;
  if (v === "loading") root.innerHTML = `<div class="center-fill"><span class="spin big light"></span></div>`;
  else if (v === "login") root.innerHTML = loginHtml();
  else if (v === "home") { root.innerHTML = homeHtml(); updateStats(); updateList(); updateDeletions(); }
  else if (v === "message") { root.innerHTML = messageHtml(); updateChannel(); updateInviteBox(); }
  else if (v === "rewards") { rewardsDraft = null; root.innerHTML = rewardsHtml(); renderRewards(); }
  else if (v === "promo") { root.innerHTML = promoHtml(); updatePromoBox(); }
  else if (v === "products") { root.innerHTML = productsHtml(); updateProducts(); }
  window.scrollTo(0, 0);
}

function loginHtml() {
  return `<div class="auth-wrap">
    <div class="pill auth-card admin-login">
      <span class="emblem">${icon("user")}</span>
      <span class="admin-badge">Admin přístup</span>
      <h1>Cannaclub</h1>
      <p class="muted sub">Správa zákazníků</p>
      <form id="adminLogin" novalidate>
        <label class="field"><span>Přihlašovací e-mail</span><input name="email" type="email" autocomplete="username" inputmode="email" placeholder="obsluha@cannaclub.cz" required></label>
        <label class="field"><span>Heslo</span><input name="password" type="password" autocomplete="current-password" placeholder="••••••••" required></label>
        <button class="btn gold wide" type="submit">Vstoupit do správy</button>
      </form>
      <a class="btn link wide faint" href="/app/">Zpět na přihlášení zákazníka</a>
    </div>
    ${installHint("cc_hint_a")}
  </div>`;
}

const back = (title, sub = "") => `
  <header class="admin-head"><button class="icon-btn" data-act="home" aria-label="Zpět">${icon("back")}</button>
    <div><div class="eyebrow gold">${esc(sub)}</div><h1>${esc(title)}</h1></div></header>`;

// ── Zákazníci ──
function homeHtml() {
  return `<div class="pill admin">
    <header class="admin-head">
      <div><div class="eyebrow gold">Obsluha</div><h1>Zákazníci</h1></div>
      <button class="icon-btn round" data-act="theme" aria-label="Světlý / tmavý režim">${isDark() ? SUN : MOON}</button>
      <button class="icon-btn round" data-act="logout" aria-label="Odhlásit">${icon("logout")}</button>
    </header>
    ${installHint("cc_hint_a")}
    <div id="deletions"></div>
    <div class="stats" id="stats"></div>
    <div class="nav-tiles four">
      <button class="nav-tile gold" data-act="goMessage">${icon("bell")}<span><b>Poslat zprávu</b><small>Notifikace i e-mail</small></span></button>
      <button class="nav-tile" data-act="goRewards">${icon("gift")}<span><b>Odměny</b><small>Co je za body</small></span></button>
      <button class="nav-tile" data-act="goPromo">${icon("sparkle")}<span><b>Akce</b><small>2× body za nákup</small></span></button>
      <button class="nav-tile" data-act="products">${icon("leaf")}<span><b>Nabídka</b><small>Produkty a Wolt</small></span></button>
    </div>
    <div class="search-row">
      <label class="search">${icon("search")}<input id="q" type="search" placeholder="Jméno, e-mail, telefon, kód" value="${esc(A.query)}" autocomplete="off"></label>
      <button class="scan-btn" data-act="scan" aria-label="Skenovat kartičku">${icon("scan")}</button>
    </div>
    <div class="sort-row">
      ${SORTS.map(([k, l]) => `<button class="chip ${A.sort === k ? "on" : ""}" data-act="sort" data-k="${k}">${l}</button>`).join("")}
      <span class="count" id="count"></span>
    </div>
    <div id="list" class="user-list"></div>
    <button class="btn link small center-block import-link" data-act="import">Převzít zákazníky z pokladny</button>
  </div>
  <button class="fab" data-act="addUser" aria-label="Přidat zákazníka">${icon("plus")}</button>`;
}

function updateDeletions() {
  const el = document.getElementById("deletions"); if (!el) return;
  el.innerHTML = A.deletions.length ? `<section class="panel warn">
    <h3>${icon("trash")} Žádosti o smazání účtu (${A.deletions.length})</h3>
    <p class="muted small">Zákazník požádal přes web. Smaž do 30 dnů.</p>
    ${A.deletions.map((d) => `<div class="row-line"><span><b>${esc(d.name)}</b><small>${esc(d.email)}</small></span>
      <button class="btn small danger" data-act="doDelete" data-id="${esc(d.userId || d.id)}" data-name="${esc(d.name)}">Smazat</button></div>`).join("")}
  </section>` : "";
}

function updateStats() {
  const el = document.getElementById("stats"); if (!el) return;
  const weekAgo = Date.now() - 7 * 86_400_000;
  const open = A.users.reduce((s, u) => s + (u.points || 0), 0);
  const fresh = A.users.filter((u) => toMillis(u.createdAt) >= weekAgo).length;
  el.innerHTML = [
    ["users", num(A.users.length), "zákazníků"],
    ["tag", num(open), "bodů u lidí"],
    ["trend", `+${fresh}`, "za 7 dní"],
  ].map(([ic, v, l]) => `<div class="stat">${icon(ic)}<b>${v}</b><small>${l}</small></div>`).join("")
  + appUsageHtml();
}

/**
 * Kdo appku používá: Android / web (iPhone) / bez appky.
 * Nové verze zapisují platform + lastSeenAt; u starších Android verzí poznáme
 * Android podle FCM tokenu (web ho nemá).
 */
function platformOf(u) {
  if (!(u.authUids || []).length) return "none";
  if (u.platform === "android" || u.platform === "web") return u.platform;
  return u.fcmToken ? "android" : "web";
}
function appUsageHtml() {
  const monthAgo = Date.now() - 30 * 86_400_000;
  const c = { android: 0, web: 0, none: 0 }, active = { android: 0, web: 0 };
  for (const u of A.users) {
    const p = platformOf(u); c[p]++;
    if (p !== "none" && toMillis(u.lastSeenAt) >= monthAgo) active[p]++;
  }
  const total = A.users.length || 1, pct = (n) => `${((n / total) * 100).toFixed(1)}%`;
  return `<div class="usage">
    <div class="usage-bar"><i class="a" style="width:${pct(c.android)}"></i><i class="w" style="width:${pct(c.web)}"></i></div>
    <div class="usage-legend">
      <span><i class="a"></i><b>${num(c.android)}</b> Android${active.android ? ` <small>(${num(active.android)} aktivních za 30 dní)</small>` : ""}</span>
      <span><i class="w"></i><b>${num(c.web)}</b> Web / iPhone${active.web ? ` <small>(${num(active.web)} aktivních)</small>` : ""}</span>
      <span><i class="n"></i><b>${num(c.none)}</b> bez appky</span>
    </div></div>`;
}

const fold = (s) => String(s || "").normalize("NFD").replace(/\p{Mn}/gu, "").toLowerCase();
const collator = new Intl.Collator("cs");

function filteredUsers() {
  const q = fold(A.query.trim()), qd = A.query.replace(/\s/g, "");
  let list = !q ? [...A.users] : A.users.filter((u) =>
    fold(u.name).includes(q) || fold(u.email).includes(q) ||
    (qd && String(u.phone || "").replace(/\s/g, "").includes(qd)) || (qd && String(u.memberCode || "").includes(qd)));
  if (A.sort === "name") list.sort((a, b) => collator.compare(a.name || "", b.name || ""));
  if (A.sort === "points") list.sort((a, b) => (b.points || 0) - (a.points || 0));
  if (A.sort === "newest") list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  return list;
}

function updateList() {
  const el = document.getElementById("list"); if (!el) return;
  const list = filteredUsers();
  document.getElementById("count").textContent = list.length;
  el.innerHTML = list.slice(0, 300).map((u) => {
    const r = rankFor(u.totalPoints || 0);
    return `<button class="user-row" data-act="openUser" data-id="${esc(u.id)}">
      <span class="ua"><span class="avatar ring" style="--rank:${r.color}">${esc(initials(u.name))}</span><span class="ua-coin" title="${esc(r.label)}">${coinSvg(r.key, { size: 22 })}</span></span>
      <span class="user-text"><b>${esc(u.name)}</b><small>${esc(u.email)}</small></span>
      <span class="user-pts">${num(u.points)}<small>b</small></span></button>`;
  }).join("") || `<div class="empty">${icon("users")}<p>${A.users.length ? "Nikdo neodpovídá hledání." : "Načítám zákazníky…"}</p></div>`;
}

// ── Karta zákazníka: body + připojení k účtu na pokladně ──
function openUser(user, { scanned = false } = {}) {
  let points = user.points || 0, reason = REASONS[0];
  let dk = scanned ? { s: "syncing" } : null;   // stav Dotykačky
  const r = rankFor(user.totalPoints || 0);

  const dkHtml = () => {
    if (!dk) return "";
    if (dk.s === "syncing") return `<div class="dk syncing"><span class="spin"></span>Připojuji k účtu na pokladně…</div>`;
    if (dk.s === "ok") return `<div class="dk ok">${icon("check")}${esc(dk.msg)}</div>`;
    return `<div class="dk err"><span>${esc(dk.msg)}</span><button class="btn small ghost" data-act="retryDk">Znovu</button></div>`;
  };
  const diffHtml = () => {
    const d = points - (user.points || 0);
    return d === 0 ? "&nbsp;" : `<span class="${d > 0 ? "pos" : "neg"}">${d > 0 ? "+" : ""}${d} bodů</span>`;
  };

  const s = sheet(`
    <div class="cust-head"><span class="avatar">${esc(initials(user.name))}</span>
      <div><h2>${esc(user.name)}</h2><small class="muted">${esc(user.email)}</small><small class="muted">${esc(user.phone || "")}</small></div></div>
    ${user.memberCode ? `<div class="mini-code">${barcodeSvg(user.memberCode, { height: 56, width: 1.6 })}<small>${esc(chunk4(user.memberCode))}</small></div>` : ""}
    <div id="dk">${dkHtml()}</div>
    <div class="rank-box">
      <span class="rb-left">${rankBadge(r, { size: 22 })}<span>${esc(r.label)}</span></span>
      <span class="rb-right"><small>Celkem: ${num(user.totalPoints)} b</small><small class="strong">Zůstatek: ${num(user.points)} b</small></span>
    </div>
    <hr class="sep">
    <div class="eyebrow flat">Důvod úpravy</div>
    <div class="chips" id="reasons">${REASONS.map((x) => `<button class="chip ${x === reason ? "sel" : ""}" data-act="reason" data-r="${esc(x)}">${esc(x)}</button>`).join("")}</div>
    <hr class="sep">
    <div class="eyebrow flat">Nový zůstatek bodů</div>
    <div class="stepper">
      <button class="step-btn minus" data-act="dec" aria-label="Ubrat">−</button>
      <input id="pts" type="number" inputmode="numeric" min="0" value="${points}">
      <button class="step-btn plus" data-act="inc" aria-label="Přidat">+</button>
    </div>
    <div class="chips center">${STEPS.map((n) => `<button class="chip ${n > 0 ? "pos" : "neg"}" data-act="step" data-n="${n}">${n > 0 ? "+" : "−"}${Math.abs(n)}</button>`).join("")}</div>
    <div class="diff" id="diff">${diffHtml()}</div>
    <div class="dlg-actions"><button class="btn ghost" data-close>Zrušit</button><button class="btn primary grow" data-act="save">Uložit</button></div>
    <div class="phone-row"><input id="phone" type="tel" inputmode="tel" value="${esc(user.phone || "")}" placeholder="Telefon zákazníka">
      <button class="btn small ghost" data-act="savePhone">Uložit telefon</button></div>
    <button class="btn link small center-block muted-link" data-act="unlink">Odhlásit zákazníka ze všech zařízení</button>
  `);
  const ptsInput = s.body.querySelector("#pts");
  const setPts = (v) => { points = Math.max(0, Math.round(Number(v) || 0)); ptsInput.value = points; s.body.querySelector("#diff").innerHTML = diffHtml(); };
  ptsInput.addEventListener("input", () => { points = Math.max(0, Math.round(Number(ptsInput.value) || 0)); s.body.querySelector("#diff").innerHTML = diffHtml(); });

  const assign = async () => {
    dk = { s: "syncing" }; s.body.querySelector("#dk").innerHTML = dkHtml();
    try {
      const res = await call("assignCustomerToOrder", { userId: user.id }, 60_000);
      const total = res.orderTotal != null ? ` (${Math.round(res.orderTotal)} Kč)` : "";
      dk = { s: "ok", msg: res.alreadyAssigned ? `Zákazník už je na účtu${total}`
        : res.openWithoutCustomer > 1 ? `Připojeno k nejnovějšímu účtu${total} — otevřených je ${res.openWithoutCustomer}, zkontroluj pokladnu`
        : `Připojeno k účtu na pokladně${total}` };
    } catch (e) { dk = { s: "err", msg: errMsg(e, "Dotykačka nedostupná") }; }
    if (s.el.isConnected) s.body.querySelector("#dk").innerHTML = dkHtml();
  };
  if (scanned) assign();

  bindActions(s.el, {
    dec: () => setPts(points - 1),
    inc: () => setPts(points + 1),
    step: (el) => setPts(points + Number(el.dataset.n)),
    reason: (el) => {
      reason = el.dataset.r;
      s.body.querySelectorAll("#reasons .chip").forEach((c) => c.classList.toggle("sel", c.dataset.r === reason));
    },
    retryDk: assign,
    savePhone: (btn) => busy(btn, async () => {
      const phone = s.body.querySelector("#phone").value.trim();
      if (phone.replace(/\D/g, "").length < 9) return toast("Neplatné telefonní číslo", "error");
      try { await updateDoc(doc(db, "users", user.id), { phone }); toast("Telefon uložen"); }
      catch (e) { toast(errMsg(e), "error"); }
    }),
    unlink: async (btn) => {
      if (!(await confirmDialog({ title: "Odhlásit všechna zařízení?", text: "Zákazník se bude muset v appce znovu přihlásit e-mailem a telefonem.", ok: "Odhlásit", danger: true }))) return;
      busy(btn, async () => {
        try { await updateDoc(doc(db, "users", user.id), { authUids: [], fcmToken: "" }); toast("Zařízení odhlášena"); }
        catch (e) { toast(errMsg(e), "error"); }
      });
    },
    save: (btn) => busy(btn, async () => {
      try {
        const applied = await updatePoints(user.id, points - (user.points || 0), reason);
        toast(applied === null ? "Beze změny" : "Body uloženy");
        s.close();
      } catch (e) { toast(errMsg(e, "Nepodařilo se uložit body."), "error"); }
    }, "Ukládám…"),
  });
}

/**
 * Obsluha nastaví nový zůstatek, zapíše se ROZDÍL (stejně jako v Android appce).
 * Transakce čte aktuální stav, takže body připsané pokladnou mezitím nepřepíše.
 * totalPoints se nikdy nesnižuje — je to základ pro rank.
 */
async function updatePoints(userId, diff, reason) {
  if (!diff) return null;
  return runTransaction(db, async (tx) => {
    const userRef = doc(db, "users", userId);
    const snap = await tx.get(userRef);
    const current = snap.get("points") || 0, total = snap.get("totalPoints") || 0;
    const updated = Math.max(0, current + diff), applied = updated - current;
    // Oprava chyby vrací i celkové body (rank); jinak se celkové body nesnižují
    const newTotal = applied > 0 ? total + applied : reason === "Oprava chyby" ? Math.max(0, total + applied) : total;
    tx.update(userRef, { points: updated, totalPoints: newTotal });
    const txRef = doc(collection(db, "users", userId, "transactions"));
    tx.set(txRef, {
      id: txRef.id, type: applied >= 0 ? "ADD" : "SUBTRACT", amount: Math.abs(applied), reason,
      createdAt: Timestamp.now(), basePoints: 0, promoBonus: 0, promoLabel: null, rankBonus: 0, rankLabel: null,
    });
    return applied;
  });
}

// ── Skenování kartičky ──
async function scan() {
  let scanner = null, done = false;
  const s = sheet(`
    <div class="sheet-head"><h2>Naskenuj kartičku</h2><button class="icon-btn" data-close aria-label="Zavřít">${icon("close")}</button></div>
    <div id="reader" class="reader"><div class="center-fill"><span class="spin"></span></div></div>
    <p class="muted center small" id="scanMsg">Namiř kameru na čárový kód v appce zákazníka.</p>
    <form id="manual" class="manual"><input name="code" inputmode="numeric" placeholder="Nebo opiš číslo kartičky" autocomplete="off">
      <button class="btn primary" type="submit">Najít</button></form>
  `, { onClose: () => { done = true; scanner?.stop().catch(() => {}).finally(() => scanner?.clear()); } });

  const found = (raw) => {
    if (done) return;
    const code = String(raw || "").replace(/\s/g, "");
    const user = A.users.find((u) => String(u.memberCode || "") === code) || (!code.includes("/") && A.users.find((u) => u.id === code));
    if (!user) { toast("Zákazník nenalezen", "error"); return; }
    done = true; s.close(); openUser(user, { scanned: true });
  };
  s.body.querySelector("#manual").addEventListener("submit", (e) => { e.preventDefault(); found(e.target.code.value); });

  try {
    scanner = new Html5Qrcode("reader", {
      formatsToSupport: [Html5QrcodeSupportedFormats.CODE_128, Html5QrcodeSupportedFormats.QR_CODE], verbose: false,
    });
    await scanner.start({ facingMode: "environment" },
      { fps: 12, qrbox: (w, h) => ({ width: Math.round(w * 0.9), height: Math.round(Math.min(h * 0.5, w * 0.45)) }) },
      (text) => found(text), () => {});
    if (done) scanner.stop().catch(() => {});
  } catch {
    s.body.querySelector("#reader").innerHTML = `<div class="empty">${icon("camera")}<p>Kamera není dostupná. Povol ji v nastavení prohlížeče, nebo opiš číslo kartičky.</p></div>`;
  }
}

// ── Nový zákazník ──
function addUser() {
  const s = sheet(`
    <h2>Nový zákazník</h2><p class="muted">Vyplň registrační údaje</p>
    <form id="addForm" novalidate>
      <label class="field"><span>Jméno a příjmení</span><input name="name" placeholder="Jan Novák" autocomplete="off"></label>
      <label class="field"><span>E-mail</span><input name="email" type="email" inputmode="email" placeholder="jan@email.cz" autocomplete="off"></label>
      <label class="field"><span>Telefon</span><input name="phone" type="tel" inputmode="tel" placeholder="+420 777 000 000" autocomplete="off"></label>
      <label class="field"><span>Počáteční body</span><input name="points" type="number" inputmode="numeric" min="0" placeholder="0"></label>
      <div class="dlg-actions"><button class="btn ghost" type="button" data-close>Zrušit</button><button class="btn primary" type="submit">Přidat zákazníka</button></div>
    </form>`);
  s.body.querySelector("#addForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    const name = d.name.trim(), email = d.email.trim().toLowerCase(), phone = d.phone.trim(), pts = Math.max(0, parseInt(d.points, 10) || 0);
    if (!name || !email || !phone) return toast("Vyplň jméno, e-mail a telefon", "error");
    if (!email.includes("@")) return toast("Neplatný e-mail", "error");
    busy(e.target.querySelector("[type=submit]"), async () => {
      try {
        const dup = await getDocs(query(collection(db, "users"), where("email", "==", email), limit(1)));
        if (!dup.empty) return toast("Zákazník s tímto e-mailem už existuje", "error");
        // Členský kód a zákazníka v Dotykačce doplní server (onUserCreated)
        await addDoc(collection(db, "users"), {
          name, email, phone, points: pts, totalPoints: pts, dotykackaId: "", fcmToken: "", memberCode: "", createdAt: Timestamp.now(),
        });
        toast("Zákazník přidán"); s.close();
      } catch (err) { toast(errMsg(err, "Nepodařilo se přidat zákazníka"), "error"); }
    }, "Přidávám…");
  });
}

// ── Převzetí zákazníků z Dotykačky ──
function importCustomers() {
  const s = sheet(`<h3 class="dlg-title">Převzít zákazníky z pokladny</h3><div id="imp"><div class="center-fill pad"><span class="spin"></span></div>
    <p class="muted center">Zjišťuji, kolik zákazníků je v Dotykačce…</p></div>`, { dialog: true });
  const box = () => s.body.querySelector("#imp");
  const summary = (r) => `<ul class="imp-list">
    <li><b>${num(r.totalInDotykacka)}</b> zákazníků v Dotykačce</li>
    <li><b>${num(r.alreadyInApp)}</b> už je v appce</li>
    <li><b>${num(r.noEmail)}</b> nemá e-mail (nepřevezmou se)</li>
    <li><b>${num(r.imported)}</b> ${r.dryRun ? "se převezme" : "převzato"}</li></ul>`;
  call("importDotykackaCustomers", { dryRun: true }, 540_000).then((r) => {
    if (!s.el.isConnected) return;
    box().innerHTML = summary(r) + (r.imported > 0
      ? `<div class="dlg-actions"><button class="btn ghost" data-close>Zrušit</button><button class="btn gold" data-act="go">Převzít ${num(r.imported)}</button></div>`
      : `<p class="muted">Není koho převzít.</p><div class="dlg-actions"><button class="btn ghost" data-close>Zavřít</button></div>`);
  }).catch((e) => { if (s.el.isConnected) box().innerHTML = `<p class="err-text">${esc(errMsg(e, "Import selhal"))}</p><div class="dlg-actions"><button class="btn ghost" data-close>Zavřít</button></div>`; });

  bindActions(s.el, {
    go: async (btn) => busy(btn, async () => {
      try {
        const r = await call("importDotykackaCustomers", { dryRun: false }, 540_000);
        box().innerHTML = summary(r) + `<div class="dlg-actions"><button class="btn primary" data-close>Hotovo</button></div>`;
      } catch (e) { toast(errMsg(e, "Import selhal"), "error"); }
    }, "Převádím…"),
  });
}

// ════════════════════════════════════════════════════════════════════
// Akce a zprávy
// ════════════════════════════════════════════════════════════════════
const L = { multiplier: 2, duration: "TODAY", minRank: 0, recipients: null };

function promoHtml() {
  return `<div class="pill admin">
    ${back("Akce", "Obsluha")}
    <section class="panel">
      <h3>${icon("sparkle")} Více bodů za nákup</h3>
      <div id="promoBox"></div>
      <div id="promoForm">
        <p class="muted">Zákazníci dostanou za nákup víc bodů. V appce uvidí banner s akcí.</p>
        <div class="eyebrow">Kolikrát víc bodů</div>
        <div class="chips big">${[2, 3].map((m) => `<button class="chip ${L.multiplier === m ? "on" : ""}" data-act="mult" data-m="${m}">${m}×</button>`).join("")}</div>
        <div class="eyebrow">Jak dlouho</div>
        <div class="chips big">${DURATIONS.map(([k, l]) => `<button class="chip ${L.duration === k ? "on" : ""}" data-act="dur" data-k="${k}">${l}</button>`).join("")}</div>
        <label class="field"><span>Název akce (nepovinné)</span><input id="promoLabel" maxlength="40" placeholder="${L.multiplier === 2 ? "Dvojité body" : "Trojité body"}"></label>
        <label class="switch"><input type="checkbox" id="promoNotify" checked><span>Poslat zákazníkům upozornění</span></label>
        <button class="btn gold wide" data-act="startPromo">Spustit akci</button>
      </div>
    </section>
  </div>`;
}

function rewardsHtml() {
  return `<div class="pill admin">
    ${back("Odměny", "Obsluha")}
    <section class="panel">
      <h3>${icon("gift")} Co si zákazník vezme za body</h3>
      <p class="muted">Uprav název nebo počet bodů a dej <b>Uložit</b>. Zákazníci změnu uvidí hned. Odměny vyšších ranků vidí zamčené.</p>
      <div id="rewards" class="reward-cards"></div>
      <button class="btn ghost wide" data-act="addReward">${icon("plus")} Přidat odměnu</button>
    </section>
    <section class="panel">
      <h3>${icon("sparkle")} Velká odměna (cíl)</h3>
      <div id="finale" class="reward-edit"></div>
    </section>
    <section class="panel">
      <h3>${icon("trend")} Body potřebné na rank</h3>
      <p class="muted small">Počítají se všechny nasbírané body za celou dobu.</p>
      <div id="rankFrom" class="rank-edit"></div>
    </section>
    <div class="sticky-save"><button class="btn primary wide" data-act="saveRewards">Uložit odměny</button></div>
  </div>`;
}

const M = { channel: "push", emailAudience: "all", recipients: null };

function messageHtml() {
  return `<div class="pill admin">
    ${back("Poslat zprávu", "Obsluha")}
    <section class="panel">
      <h3>${icon("bell")} Zpráva zákazníkům</h3>
      <div class="eyebrow">Jak</div>
      <div class="seg" id="channel">
        <button class="${M.channel === "push" ? "on" : ""}" data-act="channel" data-c="push">${icon("bell")}<span><b>Notifikace</b><small>na telefon s appkou</small></span></button>
        <button class="${M.channel === "email" ? "on" : ""}" data-act="channel" data-c="email">${icon("user")}<span><b>E-mail</b><small>všem, i bez appky</small></span></button>
      </div>
      <div class="eyebrow">Komu</div>
      <div id="audience"></div>
      <label class="field"><span id="tLabel">Nadpis</span><input id="bTitle" maxlength="65" placeholder="Dorazila nová odrůda"></label>
      <label class="field"><span>Text</span><textarea id="bBody" maxlength="240" rows="4" placeholder="Lemon Haze je zpátky skladem. Stav se!"></textarea></label>
      <p class="muted small" id="recipients"></p>
      <button class="btn gold wide" data-act="sendMessage" id="sendBtn" disabled>Odeslat</button>
    </section>
    <section class="panel">
      <h3>${icon("share")} Pozvánka do appky e-mailem</h3>
      <p class="muted">Lidem, kteří u vás nakupují, ale appku ještě nemají, přijde e-mail: kolik mají bodů, tlačítko <b>Stáhnout appku</b>
        a jak se přihlásit. Každý ho dostane jen jednou.</p>
      <div id="inviteBox"></div>
    </section>
  </div>`;
}

function updateChannel() {
  document.querySelectorAll("#channel button").forEach((b) => b.classList.toggle("on", b.dataset.c === M.channel));
  const aud = document.getElementById("audience"); if (!aud) return;
  aud.innerHTML = M.channel === "push"
    ? `<div class="chips">${AUDIENCES.map((a, i) => `<button class="chip ${L.minRank === i ? "on" : ""}" data-act="aud" data-i="${i}">${a}</button>`).join("")}</div>`
    : `<div class="chips"><button class="chip ${M.emailAudience === "all" ? "on" : ""}" data-act="emailAud" data-a="all">Všem s e-mailem</button>
        <button class="chip ${M.emailAudience === "noApp" ? "on" : ""}" data-act="emailAud" data-a="noApp">Jen lidem bez appky</button></div>`;
  const t = document.getElementById("bTitle"), x = document.getElementById("bBody");
  document.getElementById("tLabel").textContent = M.channel === "push" ? "Nadpis" : "Předmět e-mailu";
  t.maxLength = M.channel === "push" ? 65 : 120;
  x.maxLength = M.channel === "push" ? 240 : 4000;
  x.rows = M.channel === "push" ? 4 : 7;
  countRecipients();
}

async function updateInviteBox() {
  const el = document.getElementById("inviteBox"); if (!el) return;
  const auto = A.emailCfg?.autoInvite === true;
  el.innerHTML = `<p class="muted small" id="inviteCount">Počítám, kolik lidí appku nemá…</p>
    <div class="btn-row"><button class="btn ghost" data-act="previewInvite">Ukázat e-mail</button>
      <button class="btn gold" data-act="sendInvites" id="inviteBtn" disabled>Poslat pozvánku teď</button></div>
    <label class="toggle-row"><span><b>Posílat automaticky</b><small class="muted">Každé pondělí v 10:00 dostane pozvánku každý nový zákazník z pokladny, který si appku nestáhl.</small></span>
      <input type="checkbox" id="autoInvite" ${auto ? "checked" : ""}></label>`;
  try {
    const r = await call("adminEmail", { kind: "invite", audience: "noApp", dryRun: true });
    const c = document.getElementById("inviteCount"); if (!c) return;
    c.textContent = r.recipients ? `Pozvánku zatím nedostalo ${num(r.recipients)} lidí bez appky.${r.recipients > r.perRun ? ` Najednou jde poslat ${r.perRun}, zbytek další den.` : ""}`
      : "Všichni bez appky už pozvánku dostali.";
    const b = document.getElementById("inviteBtn"); if (b) { b.disabled = !r.recipients; b.dataset.n = r.recipients; }
  } catch (e) {
    const c = document.getElementById("inviteCount");
    if (c) c.textContent = /failed-precondition|nastaven/i.test(String(e?.message)) ? "E-maily ještě nejsou nastavené (Gmail)." : "Počet se nepodařilo zjistit.";
  }
}

const ICON_LABELS = { preroll: "Jointík", bud: "Kytka", cube: "Hash", gift: "Dárek", leaf: "Lístek", bag: "Taška" };
let rewardsDraft = null;

function renderRewards() {
  const el = document.getElementById("rewards"); if (!el) return;
  if (!rewardsDraft) {
    const { items, finale } = rewardsFrom(A.rewards);
    rewardsDraft = {
      items: items.map((r) => ({ ...r })),
      finale: { name: finale?.name || "", cost: finale?.cost || 0, on: Boolean(finale) },
      rankFrom: Object.fromEntries(RANKS.slice(1).map((r) => [r.key, r.from])),
    };
  }
  const d = rewardsDraft;
  el.innerHTML = d.items.map((r, i) => `<div class="reward-row card" data-i="${i}">
    <div class="rc-top"><span class="bubble">${icon(r.icon || "gift")}</span>
      <label class="rc-name"><small>Název</small><input data-k="name" value="${esc(r.name)}" placeholder="Např. Zapalovač" maxlength="40"></label>
      <button class="icon-btn" data-act="delReward" data-i="${i}" aria-label="Odebrat">${icon("trash")}</button></div>
    <div class="rc-bottom">
      <label><small>Bodů</small><input data-k="cost" type="number" inputmode="numeric" min="1" value="${Number(r.cost) || ""}" placeholder="100"></label>
      <label><small>Od ranku</small><select data-k="rank">${RANKS.map((x) => `<option value="${x.key}" ${x.key === r.rank ? "selected" : ""}>${x.label}</option>`).join("")}</select></label>
      <label><small>Obrázek</small><select data-k="icon">${REWARD_ICONS.map((k) => `<option value="${k}" ${k === r.icon ? "selected" : ""}>${ICON_LABELS[k]}</option>`).join("")}</select></label>
    </div></div>`).join("")
    || `<p class="muted small">Žádné odměny – přidej aspoň jednu.</p>`;
  document.getElementById("finale").innerHTML = `
    <label class="switch"><input type="checkbox" id="finaleOn" ${d.finale.on ? "checked" : ""}><span>Ukazovat zákazníkům hlavní odměnu</span></label>
    <div class="finale-row"><input id="finaleName" value="${esc(d.finale.name)}" placeholder="Např. Menší bong dle výběru" maxlength="40">
      <input id="finaleCost" type="number" inputmode="numeric" min="1" value="${d.finale.cost || ""}" placeholder="bodů"></div>`;
  document.getElementById("rankFrom").innerHTML = RANKS.slice(1).map((r) => `<label class="rank-in">
    <span><i class="rank-dot" style="background:${r.color}"></i>${esc(r.label)}</span>
    <input data-rank="${r.key}" type="number" inputmode="numeric" min="1" value="${d.rankFrom[r.key]}"><small>b</small></label>`).join("");
}
function readRewards() {
  const d = rewardsDraft;
  document.querySelectorAll("#rewards .reward-row").forEach((row) => {
    const r = d.items[Number(row.dataset.i)];
    row.querySelectorAll("[data-k]").forEach((f) => { r[f.dataset.k] = f.dataset.k === "cost" ? Math.round(Number(f.value) || 0) : f.value.trim(); });
  });
  const on = document.getElementById("finaleOn"); if (!on) return;
  d.finale = { on: on.checked, name: document.getElementById("finaleName").value.trim(), cost: Math.round(Number(document.getElementById("finaleCost").value) || 0) };
  document.querySelectorAll("#rankFrom [data-rank]").forEach((f) => { d.rankFrom[f.dataset.rank] = Math.round(Number(f.value) || 0); });
}

function updatePromoBox() {
  const el = document.getElementById("promoBox"); if (!el) return;
  const p = activePromo(A.config);
  el.innerHTML = p ? `<div class="promo running">${icon("sparkle")}<div><b>Běží: ${esc(p.label)} (${p.multiplier}×)</b><span>${esc(czechUntil(p.endsAt))}</span></div></div>
    <button class="btn outline-red wide" data-act="stopPromo">Ukončit akci</button>` : "";
  const form = document.getElementById("promoForm"); if (form) form.hidden = Boolean(p);
}

function endOf(k) {
  const d = new Date();
  const eod = () => d.setHours(23, 59, 59, 0);
  if (k === "TODAY") eod();
  if (k === "H24") d.setTime(d.getTime() + 24 * 3_600_000);
  if (k === "SUNDAY") { while (d.getDay() !== 0) d.setDate(d.getDate() + 1); eod(); }
  if (k === "WEEK") { d.setDate(d.getDate() + 6); eod(); }
  return d.getTime();
}

let countSeq = 0;
async function countRecipients() {
  const el = document.getElementById("recipients"); if (!el) return;
  const seq = ++countSeq;
  el.textContent = "Počítám příjemce…"; L.recipients = null; updateSendBtn();
  try {
    const r = M.channel === "push"
      ? await call("adminBroadcast", { title: "", body: "", minRank: L.minRank, dryRun: true })
      : await call("adminEmail", { kind: "message", audience: M.emailAudience, dryRun: true });
    if (seq === countSeq) {
      L.recipients = r.recipients;
      el.textContent = M.channel === "push" ? `Notifikaci dostane ${num(r.recipients)} zákazníků s appkou (Android).`
        : `E-mail dostane ${num(r.recipients)} zákazníků.${r.recipients > r.perRun ? ` Najednou jde ${r.perRun}, zbytek pošli zítra stejným tlačítkem.` : ""}`;
      updateSendBtn();
    }
  } catch (e) {
    if (seq === countSeq) {
      L.recipients = null; updateSendBtn();
      el.textContent = M.channel === "email" && /nastaven/i.test(String(e?.message)) ? "E-maily ještě nejsou nastavené (Gmail)." : "Počet příjemců se nepodařilo zjistit";
    }
  }
}
/** Odeslat jde, až je nadpis, text i aspoň jeden příjemce. */
function updateSendBtn() {
  const b = document.getElementById("sendBtn"); if (!b) return;
  const t = document.getElementById("bTitle")?.value.trim(), x = document.getElementById("bBody")?.value.trim();
  b.disabled = !(t && x && (L.recipients ?? 0) > 0);
}

const chipsSelect = (el, attr) => el.parentElement.querySelectorAll(".chip").forEach((c) => c.classList.toggle("on", c === el));

const loyaltyActions = {
  addReward: () => { readRewards(); rewardsDraft.items.push({ icon: "gift", name: "", cost: 0, rank: "ZAKAZNIK" }); renderRewards(); },
  delReward: (el) => { readRewards(); rewardsDraft.items.splice(Number(el.dataset.i), 1); renderRewards(); },
  saveRewards: (btn) => {
    readRewards();
    const d = rewardsDraft;
    const items = d.items.filter((r) => r.name && r.cost > 0).map(({ icon, name, cost, rank }) => ({ icon, name, cost, rank }));
    if (items.length !== d.items.length) return toast("Každá odměna potřebuje název a počet bodů.", "error");
    if (d.finale.on && !(d.finale.name && d.finale.cost > 0)) return toast("Hlavní odměna potřebuje název a počet bodů.", "error");
    const steps = RANKS.slice(1).map((r) => d.rankFrom[r.key]);
    if (steps.some((v, i) => !(v > 0) || (i && v <= steps[i - 1]))) return toast("Body na ranky musí od Bronzového po Rodinu stoupat.", "error");
    busy(btn, async () => {
      try {
        await setDoc(doc(db, "config", "rewards"), {
          items,
          finale: d.finale.on ? { icon: "sparkle", name: d.finale.name, cost: d.finale.cost } : null,
          rankFrom: { ...d.rankFrom },
          updatedAt: Timestamp.now(),
        });
        toast("Uloženo, zákazníci změny hned uvidí");
      } catch (e) { toast(errMsg(e), "error"); }
    }, "Ukládám…");
  },
  mult: (el) => {
    L.multiplier = Number(el.dataset.m); chipsSelect(el);
    document.getElementById("promoLabel").placeholder = L.multiplier === 2 ? "Dvojité body" : "Trojité body";
  },
  dur: (el) => { L.duration = el.dataset.k; chipsSelect(el); },
  aud: (el) => { L.minRank = Number(el.dataset.i); chipsSelect(el); countRecipients(); },
  startPromo: async (btn) => {
    const label = document.getElementById("promoLabel").value.trim() || (L.multiplier === 2 ? "Dvojité body" : `${L.multiplier}× body`);
    const notify = document.getElementById("promoNotify").checked;
    const durLabel = DURATIONS.find(([k]) => k === L.duration)[1].toLowerCase();
    if (!(await confirmDialog({ title: `Spustit „${label}“?`, text: `${L.multiplier}× body za každý nákup, ${durLabel}.${notify ? " Zákazníci dostanou upozornění." : ""}`, ok: "Spustit" }))) return;
    busy(btn, async () => {
      try {
        const r = await call("adminUpdateLoyalty", { promo: { multiplier: L.multiplier, endsAtMillis: endOf(L.duration), label, notify } });
        toast(notify ? `Akce běží, upozornění dostalo ${num(r.notified)} zákazníků` : "Akce běží");
      } catch (e) { toast(errMsg(e), "error"); }
    }, "Spouštím…");
  },
  stopPromo: async (btn) => {
    if (!(await confirmDialog({ title: "Ukončit akci?", text: "Nákupy od teď dostanou zase normální počet bodů.", ok: "Ukončit", danger: true }))) return;
    busy(btn, async () => {
      try { await call("adminUpdateLoyalty", { promo: null }); toast("Akce ukončena"); } catch (e) { toast(errMsg(e), "error"); }
    }, "…");
  },
  channel: (el) => { M.channel = el.dataset.c; updateChannel(); },
  emailAud: (el) => { M.emailAudience = el.dataset.a; chipsSelect(el); countRecipients(); },
  sendMessage: async (btn) => {
    const title = document.getElementById("bTitle").value.trim(), body = document.getElementById("bBody").value.trim();
    if (!title || !body) return toast("Vyplň nadpis i text zprávy.", "error");
    const how = M.channel === "push" ? "notifikaci" : "e-mail";
    if (!(await confirmDialog({ title: `Odeslat ${how}?`, text: `„${title}“ dostane ${num(L.recipients ?? 0)} zákazníků. Odeslanou zprávu už nejde vzít zpět.`, ok: "Odeslat" }))) return;
    busy(btn, async () => {
      try {
        const r = M.channel === "push"
          ? await call("adminBroadcast", { title, body, minRank: L.minRank, dryRun: false }, 120_000)
          : await call("adminEmail", { kind: "message", audience: M.emailAudience, subject: title, body, dryRun: false }, 540_000);
        toast(`Odesláno ${num(r.sent)} zákazníkům${r.remaining ? ` · zbývá ${num(r.remaining)}, pošli zítra` : ""}`);
        document.getElementById("bTitle").value = ""; document.getElementById("bBody").value = ""; updateSendBtn();
        countRecipients();
      } catch (e) { toast(errMsg(e), "error"); }
    }, "Odesílám…");
  },
  sendInvites: async (btn) => {
    const n = Number(btn.dataset.n || 0);
    if (!(await confirmDialog({ title: "Poslat pozvánku do appky?", text: `E-mail dostane ${num(Math.min(n, 400))} lidí, kteří appku nemají. Každý jen jednou.`, ok: "Poslat" }))) return;
    busy(btn, async () => {
      try {
        const r = await call("adminEmail", { kind: "invite", audience: "noApp", dryRun: false }, 540_000);
        toast(`Pozvánka odeslána ${num(r.sent)} lidem${r.remaining ? ` · zbývá ${num(r.remaining)}, pošli zítra` : ""}`);
        updateInviteBox();
      } catch (e) { toast(errMsg(e), "error"); }
    }, "Posílám…");
  },
  previewInvite: (btn) => busy(btn, async () => {
    try {
      const r = await call("adminEmail", { kind: "invite", preview: true });
      const s = sheet(`<h2>Takhle e-mail vypadá</h2><p class="muted small">Předmět: ${esc(r.subject)}</p>
        <iframe class="mail-preview" title="Náhled e-mailu"></iframe>`);
      s.body.querySelector("iframe").srcdoc = r.html;
    } catch (e) { toast(errMsg(e), "error"); }
  }, "…"),
};

/** Přepínač automatických pozvánek (change, ne click — klik by checkbox nepřepnul). */
root.addEventListener("change", async (e) => {
  // Změna obrázku odměny → hned ukázat novou ikonu
  if (e.target.dataset?.k === "icon") {
    const b = e.target.closest(".reward-row")?.querySelector(".bubble"); if (b) b.innerHTML = icon(e.target.value);
    return;
  }
  if (e.target.id !== "autoInvite") return;
  const el = e.target, on = el.checked;
  {
    try {
      await setDoc(doc(db, "config", "email"), { autoInvite: on, updatedAt: Timestamp.now() }, { merge: true });
      toast(on ? "Pozvánky se budou posílat samy každé pondělí v 10:00" : "Automatické pozvánky vypnuté");
    } catch (err) { el.checked = !on; toast(errMsg(err), "error"); }
  }
});
const loyaltyActionsMore = {};

// ════════════════════════════════════════════════════════════════════
// Naše zeleň
// ════════════════════════════════════════════════════════════════════
function productsHtml() {
  return `<div class="pill shopscreen">
    <div id="shopHead"></div>
    <div id="products"></div>
  </div>
  <button class="fab" data-act="newProduct" aria-label="Přidat produkt">${icon("plus")}</button>`;
}
function updateProducts() {
  const el = document.getElementById("products"); if (!el) return;
  el.innerHTML = productsByCategory(A.products, A.cat, { admin: true, q: A.pq || "" });
  const head = document.getElementById("shopHead");
  if (head) head.innerHTML = shopHead(A.products.length, 'data-act="home"', {
    admin: true, visible: A.products.filter(isVisible).length,
    extra: `<button class="btn gold small" data-act="syncMenu">${icon("trend")} Srovnat s Woltem</button>`,
  });
}

/** Zmenší fotku na max 1200 px a převede na JPEG (rychlé nahrání i z mobilu). */
async function toJpeg(file, max = 1200) {
  const bmp = await createImageBitmap(file).catch(() => null);
  const img = bmp || await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return new Promise((res) => c.toBlob(res, "image/jpeg", 0.85));
}

function editProduct(p) {
  const isNew = !p;
  p = p || { id: "", name: "", description: "", forms: [], category: A.cat || CATEGORIES[0], imageUrl: "", imageName: "", orderIndex: 0 };
  let category = categoryOf(p);
  const forms = new Set(p.forms || []);
  let file = null;
  const img = p.imageUrl || (p.imageName ? `/app/img/${p.imageName}.png` : "");
  const s = sheet(`
    <h2>${isNew ? "Přidat produkt" : "Upravit produkt"}</h2>
    <div class="eyebrow">Obrázek</div>
    <label class="img-pick"><span id="imgPrev">${img ? `<img src="${esc(img)}" alt="">` : icon("camera")}</span>
      <input type="file" accept="image/*" id="imgFile" hidden><span class="img-info"><small id="imgState" class="muted">${file ? "" : p.imageUrl ? "Stávající obrázek" : "Žádný obrázek"}</small><b>Vybrat z galerie</b></span></label>
    <label class="field"><span>Název</span><input id="pName" value="${esc(p.name)}"></label>
    <label class="field"><span>Popis</span><textarea id="pDesc" rows="4">${esc(p.description)}</textarea></label>
    <div class="eyebrow">Kategorie</div>
    <div class="chips" id="cats">${CATEGORIES.map((c) => `<button class="chip ${c === category ? "on" : ""}" data-act="pcat" data-cat="${esc(c)}">${esc(c)}</button>`).join("")}</div>
    <div class="eyebrow">Dostupné formy</div>
    <div class="chips" id="forms">${ALL_FORMS.map((f) => `<button class="chip ${forms.has(f) ? "on" : ""}" data-act="form" data-f="${esc(f)}">${esc(f)}</button>`).join("")}</div>
    <label class="toggle-row"><span><b>Ukázat zákazníkům</b><small class="muted">${
      p.soldOut ? "Na Woltu vyprodané — appka ho schová sama, dokud nebude zpět."
      : p.gone ? "Na Woltu už není — appka ho schovává."
      : "Vypni, když to nemáte a nechceš, aby to zákazníci viděli."}</small></span>
      <input type="checkbox" id="pVisible" ${p.hidden ? "" : "checked"}></label>
    <div class="dlg-actions">
      ${isNew ? "" : `<button class="btn ghost danger-text" data-act="del">${icon("trash")} Smazat</button>`}
      <button class="btn ghost" data-close>Zrušit</button><button class="btn primary" data-act="saveProduct">Uložit</button></div>`);
  s.body.querySelector("#imgFile").addEventListener("change", (e) => {
    file = e.target.files[0] || null;
    if (file) { s.body.querySelector("#imgPrev").innerHTML = `<img src="${URL.createObjectURL(file)}" alt="">`; s.body.querySelector("#imgState").textContent = "Nový obrázek vybrán ✓"; }
  });
  bindActions(s.el, {
    pcat: (el) => { category = el.dataset.cat; s.body.querySelectorAll("#cats .chip").forEach((c) => c.classList.toggle("on", c === el)); },
    form: (el) => { const f = el.dataset.f; forms.has(f) ? forms.delete(f) : forms.add(f); el.classList.toggle("on", forms.has(f)); },
    del: async (btn) => {
      if (!(await confirmDialog({ title: `Smazat „${p.name}“?`, text: "Tato akce je nevratná.", ok: "Smazat", danger: true }))) return;
      busy(btn, async () => {
        try {
          await deleteDoc(doc(db, "products", p.id));
          deleteObject(ref(storage, `products/${p.id}.jpg`)).catch(() => {});
          toast("Produkt smazán"); s.close();
        } catch (e) { toast(errMsg(e), "error"); }
      });
    },
    saveProduct: (btn) => {
      const name = s.body.querySelector("#pName").value.trim();
      if (!name) return toast("Vyplň název.", "error");
      busy(btn, async () => {
        try {
          const id = p.id || doc(collection(db, "products")).id;
          let imageUrl = p.imageUrl || "";
          if (file) {
            const r = ref(storage, `products/${id}.jpg`);
            await uploadBytes(r, await toJpeg(file), { contentType: "image/jpeg", cacheControl: "public, max-age=86400" });
            imageUrl = await getDownloadURL(r);
          }
          const orderIndex = isNew ? A.products.reduce((m, x) => Math.max(m, x.orderIndex || 0), -1) + 1 : p.orderIndex || 0;
          await setDoc(doc(db, "products", id), {
            id, name, category, description: s.body.querySelector("#pDesc").value.trim(),
            forms: ALL_FORMS.filter((f) => forms.has(f)), imageUrl, imageName: p.imageName || "", orderIndex,
            hidden: !s.body.querySelector("#pVisible").checked,
          }, { merge: true });   // merge → zůstanou pole od serveru (vyprodáno, cena, název na Woltu)
          toast("Uloženo"); s.close();
        } catch (e) { toast(errMsg(e, "Uložení se nepovedlo."), "error"); }
      }, "Ukládám…");
    },
  });
}

// ════════════════════════════════════════════════════════════════════
// Ovládání
// ════════════════════════════════════════════════════════════════════
root.addEventListener("input", (e) => {
  if (e.target.id === "q") { A.query = e.target.value; updateList(); }
  if (e.target.matches?.("[data-search]")) {
    A.pq = e.target.value;
    const body = document.querySelector("#products .shop-body");
    if (body) body.innerHTML = shopBody(A.products, A.cat || null, { admin: true, q: A.pq });
  }
  if (e.target.id === "bTitle" || e.target.id === "bBody") updateSendBtn();
});

root.addEventListener("submit", (e) => {
  if (e.target.id !== "adminLogin") return;
  e.preventDefault();
  const d = Object.fromEntries(new FormData(e.target));
  if (!d.email || !d.password) return toast("Vyplň všechna pole", "error");
  busy(e.target.querySelector("[type=submit]"), async () => {
    try { await signInWithEmailAndPassword(auth, d.email.trim(), d.password); }
    catch (err) { toast(/network/i.test(err?.code || "") ? "Nejsi připojený k internetu." : "Nesprávné přihlašovací údaje", "error"); }
  }, "Přihlašuji…");
});

bindActions(root, {
  ...loyaltyActions,
  ...loyaltyActionsMore,
  home: () => { A.view = "home"; render(); },
  theme: () => { setTheme(isDark() ? "light" : "dark"); drawPlants(); render(); },
  goMessage: () => { A.view = "message"; render(); },
  goRewards: () => { A.view = "rewards"; render(); },
  goPromo: () => { A.view = "promo"; render(); },
  products: () => { A.view = "products"; render(); },
  sort: (el) => { A.sort = el.dataset.k; document.querySelectorAll(".sort-row .chip").forEach((c) => c.classList.toggle("on", c === el)); updateList(); },
  openUser: (el) => { const u = A.users.find((x) => x.id === el.dataset.id); if (u) openUser(u); },
  scan,
  addUser,
  import: importCustomers,
  newProduct: () => editProduct(null),
  cat: (el) => { A.cat = el.dataset.cat; A.pq = ""; updateProducts(); },
  syncMenu: (btn) => busy(btn, async () => {
    try {
      const r = await call("adminSyncMenu", {}, 120_000);
      const parts = [["added", "nové"], ["soldOut", "vyprodané"], ["back", "zpět skladem"], ["gone", "skončilo"]]
        .filter(([k]) => r[k]?.length).map(([k, l]) => `${l}: ${r[k].join(", ")}`);
      toast(parts.length ? `Srovnáno s Woltem. ${parts.join(" · ")}` : "Nabídka sedí s Woltem ✓");
    } catch (e) { toast(errMsg(e, "Wolt se nepodařilo načíst."), "error"); }
  }, "Srovnávám…"),
  doDelete: async (el) => {
    if (!(await confirmDialog({ title: `Smazat účet „${el.dataset.name}“?`, text: "Smažou se body i historie. Nejde to vrátit.", ok: "Smazat", danger: true }))) return;
    busy(el, async () => {
      try { await call("adminDeleteCustomer", { userId: el.dataset.id }); toast("Účet smazán"); }
      catch (e) { toast(errMsg(e), "error"); }
    }, "Mažu…");
  },
  editProduct: (el) => editProduct(A.products.find((x) => x.id === el.dataset.id)),
  dismissHint,
  logout: async () => {
    if (await confirmDialog({ title: "Odhlásit obsluhu?", text: "Pro další práci se budeš muset znovu přihlásit.", ok: "Odhlásit", danger: true })) signOut(auth);
  },
});

// Ukázka vzhledu bez přihlášení — jen na tomto počítači (localhost), pro kontrolu designu
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has("demo")) {
  const names = ["Martin Novák", "Petra Svobodová", "Jakub Dvořák", "Tomáš Černý", "Eva Malá", "Filip Klazar"];
  A.users = names.map((name, i) => ({ id: `d${i}`, name, email: `${name.split(" ")[0].toLowerCase()}@email.cz`, points: [120, 2210, 47, 640, 15, 330][i],
    totalPoints: [300, 12500, 47, 1800, 15, 4200][i], authUids: i % 3 ? ["x"] : [], platform: i % 2 ? "android" : "web", lastSeenAt: Date.now(), createdAt: Date.now() - i * 2 * 864e5 }));
  A.view = new URLSearchParams(location.search).get("v") || "home";
  A.demo = true;
}
render();
