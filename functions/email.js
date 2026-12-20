/**
 * CannaApp — e-maily zákazníkům (z Gmailu obchodu přes SMTP)
 *
 *  - adminEmail        (callable, obsluha) → e-mail zákazníkům z adminu
 *        { kind: "invite" | "message", audience: "noApp" | "all", subject, body, dryRun }
 *        invite  = pozvánka do appky (hotový text + tlačítko „Stáhnout appku")
 *        message = vlastní zpráva (např. akce) — dostanou ji i lidé na iPhonu bez notifikací
 *  - sendAppInvites    (každé pondělí v 10:00) → když je v adminu zapnuté „Posílat pozvánky automaticky",
 *        pošle pozvánku každému zákazníkovi z pokladny, který appku ještě nemá (opakovaně po 7 dnech)
 *  - emailUnsubscribe  (HTTP) → odkaz „Nechci dostávat e-maily" v patičce každého e-mailu
 *
 * Nastavení (jednorázově, viz DOTYKACKA_NAVOD.md → E-maily):
 *   functions/.env      GMAIL_USER=cannaclub.hk@gmail.com   (adresa, ze které se posílá)
 *   Secret Manager      GMAIL_APP_PASSWORD = heslo aplikace z účtu Google (ne běžné heslo!)
 *
 * Gmail pustí asi 500 příjemců za den → posíláme nejvýš 400 na jedno kliknutí
 * a zbytek se dorovná další den.
 *
 * Zákon: zákazníkům obchodu smíme posílat informace o vlastních službách,
 * ale každý e-mail musí mít snadné odhlášení — proto emailOptOut a odkaz v patičce.
 */

const crypto = require("node:crypto");
const { onCall, onRequest, HttpsError } = require("firebase-functions/v2/https");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { defineSecret, defineString } = require("firebase-functions/params");
const logger = require("firebase-functions/logger");
const { getFirestore, FieldValue, Timestamp } = require("firebase-admin/firestore");

const GMAIL_APP_PASSWORD = defineSecret("GMAIL_APP_PASSWORD");
const GMAIL_USER = defineString("GMAIL_USER", { default: "" });

const db = () => getFirestore();
const SITE = "https://cannaapp-e4e8b.web.app";
const DOWNLOAD_URL = `${SITE}/stahnout`;
const UNSUB_URL = "https://us-central1-cannaapp-e4e8b.cloudfunctions.net/emailUnsubscribe";
const MAX_PER_RUN = 400;                          // Gmail: ~500 příjemců za den
const AUTO_PER_WEEK = 300;                        // automatické pozvánky za týden (Gmail ~500/den, nechá místo i ručním e-mailům)
const INVITE_COOLDOWN_MS = 7 * 24 * 3600 * 1000;  // opakovat pozvánku po 7 dnech

async function requireAdmin(request) {
  const uid = request.auth?.uid;
  if (!uid || !(await db().collection("admins").doc(uid).get()).exists) {
    throw new HttpsError("permission-denied", "Jen pro obsluhu.");
  }
}

const hasApp = (d) => (d.get("authUids") || []).length > 0;
const validEmail = (e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(e || ""));
const esc = (s) => String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const firstName = (n) => vocative(String(n || "").trim().split(/\s+/)[0] || "");

/**
 * 5. pád křestního jména pro oslovení: Martin → Martine, Petra → Petro, Tomáš → Tomáši.
 * Pravidla pokryjí běžná česká jména; co nezná, nechá beze změny.
 */
const VOC_EXCEPT = { "pavel": "Pavle", "karel": "Karle", "petr": "Petře", "alexandr": "Alexandře", "jiří": "Jiří",
  "daniel": "Danieli", "michael": "Michaeli", "marcel": "Marceli", "samuel": "Samueli", "emanuel": "Emanueli",
  "ivo": "Ivo", "kryštof": "Kryštofe", "hugo": "Hugo", "leo": "Leo", "otto": "Otto" };
function vocative(name) {
  if (!name) return "";
  const n = name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
  const low = n.toLowerCase();
  if (VOC_EXCEPT[low]) return VOC_EXCEPT[low];
  if (/[eiyouíýéě]$/.test(low)) return n;                    // Lucie, Marie, Jiří, Nikola? (a níž)
  if (/a$/.test(low)) return n.slice(0, -1) + "o";           // Petra → Petro, Honza → Honzo
  if (/něk$/.test(low)) return n.slice(0, -3) + "ňku";       // Zdeněk → Zdeňku
  if (/ek$/.test(low)) return n.slice(0, -2) + "ku";         // Marek → Marku, Radek → Radku
  if (/(k|h|g|ch)$/.test(low)) return n + "u";               // Dominik → Dominiku, Jindřich → Jindřichu
  if (/[^aeiouyáéíóúůýě]r$/.test(low)) return n.slice(0, -1) + "ře";   // Petr → Petře
  if (/[šžčřcjťďňxsz]$/.test(low)) return n + "i";           // Tomáš → Tomáši, Matěj → Matěji
  return n + "e";                                            // Martin → Martine, Adam → Adame, David → Davide
}

/**
 * Oslovení pro zprávy z adminu (vykání): „Milý Martine,“ / „Milá Petro,“.
 * Když z jména nejde poznat rod, „Dobrý den, X,“; bez použitelného jména „Milí zákazníci,“.
 */
const MALE_A = new Set(["honza", "jirka", "míra", "láďa", "lád'a", "franta", "pepa", "vojta", "kuba", "standa", "ota",
  "jarda", "jenda", "vláďa", "olda", "tonda", "mára", "venca", "luca", "nikita", "sáva", "jindra", "zbyňa", "béďa", "matyáš",
  "ondra", "peca", "atta", "kuba", "míša", "saša", "vašek", "mira", "jirka", "toma"]);
const MALE_O = new Set(["leo", "ivo", "hugo", "otto", "bruno", "marco", "mario", "pablo", "jiri", "jiří"]);
// Unisex / nejasné → neutrální „Dobrý den“; zjevně nejméno → „Milí zákazníci“
const NEUTRAL = new Set(["arshia", "charlie", "žeňa", "zena", "toni", "sasha", "nikola", "alex", "kim"]);
const NOT_A_NAME = new Set(["google", "fieldcare", "pokus", "swamp", "eminem", "test", "zakaznik", "zákazník", "admin"]);
const FEMALE_CONS = new Set(["ivet", "miriam", "ester", "dagmar", "carmen", "rút", "ruth", "ingrid", "karin", "nicol",
  "ellen", "kim", "doris", "agnes", "lilian", "vivien", "jasmin", "elisabeth", "elizabeth", "megan", "kristin", "kateřin"]);
const MALE_E = new Set(["rene", "rené", "jose", "josé", "uwe", "mike", "steve", "dave", "joe", "george", "andre", "andré"]);
function genderOf(nom) {
  const low = nom.toLowerCase();
  if (NEUTRAL.has(low)) return null;
  if (MALE_O.has(low)) return "m";
  if (/a$/.test(low)) return MALE_A.has(low) ? "m" : "f";
  if (/e$/.test(low)) return MALE_E.has(low) ? "m" : "f";        // Marie, Lucie, Alice
  if (/[íyio]$/.test(low)) return low === "jiří" ? "m" : null;  // Nelly, Naomi, Ivo… radši neutrálně
  if (/[bcčdďfghjklmnňpqrřsštťvwxzž]$/.test(low)) return FEMALE_CONS.has(low) ? "f" : "m";
  return null;
}
function formalGreeting(fullName) {
  // první slovo jména bez emoji / vlaječek / čísel na konci
  const raw = (String(fullName || "").trim().split(/\s+/)[0] || "").replace(/[^\p{L}\p{N}'-]+$/u, "");   // Pernicek94 → zůstane s čísly → „Milí zákazníci“
  if (raw.length < 2 || /[^a-záčďéěíňóřšťúůýžäöüľĺŕô'-]/i.test(raw) || NOT_A_NAME.has(raw.toLowerCase())) return "Milí zákazníci,";
  const nom = raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
  const voc = vocative(nom);
  const g = genderOf(nom);
  if (g === "m") return `Milý ${voc},`;
  if (g === "f") return `Milá ${voc},`;
  return `Dobrý den, ${nom},`;                     // nejasný rod → jméno v 1. pádě
}

/** Komu poslat: audience "noApp" = jen kdo appku nemá, "all" = všichni s e-mailem. */
async function recipients({ audience, kind }) {
  const snap = await db().collection("users").get();
  const now = Date.now();
  return snap.docs
    .filter((d) => {
      if (!validEmail(d.get("email")) || d.get("emailOptOut") === true) return false;
      // Adresa se vrátila jako nedoručitelná (emailBounced = ta adresa). Když obsluha e-mail opraví, posílá se zase.
      const bounced = String(d.get("emailBounced") || "").toLowerCase();
      if (bounced && bounced === String(d.get("email") || "").trim().toLowerCase()) return false;
      if (audience === "noApp" && hasApp(d)) return false;
      if (kind === "invite") {
        const last = d.get("inviteSentAt")?.toMillis?.() ?? 0;
        if (now - last < INVITE_COOLDOWN_MS) return false;
      }
      return true;
    })
    .sort((a, b) => (a.get("inviteSentAt")?.toMillis?.() ?? 0) - (b.get("inviteSentAt")?.toMillis?.() ?? 0));
}

// ── Šablona ─────────────────────────────────────────────────────────
function layout({ preheader, title, html, button, unsubLink, formal = false }) {
  return `<!doctype html><html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>${esc(title)}</title></head>
<body style="margin:0;background:#EDE3CF;font-family:Arial,Helvetica,sans-serif;color:#1C1207">
<span style="display:none;max-height:0;overflow:hidden">${esc(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EDE3CF;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#FFFCF5;border-radius:24px;overflow:hidden">
  <tr><td style="background:#26391F;padding:26px 28px" align="left">
    <img src="${SITE}/app/img/wordmark-light.png" alt="CannaClub" height="30" style="display:block;height:30px">
  </td></tr>
  <tr><td style="padding:28px 28px 8px">
    <h1 style="font-family:Georgia,serif;font-weight:normal;font-size:28px;line-height:1.2;margin:0 0 16px;color:#1C1207">${esc(title)}</h1>
    <div style="font-size:16px;line-height:1.55;color:#3D3122">${html}</div>
  </td></tr>
  ${button ? `<tr><td style="padding:12px 28px 28px">
    <a href="${button.url}" style="display:block;text-align:center;background:#3E5E35;color:#F7F0DE;text-decoration:none;font-weight:bold;font-size:17px;padding:16px 20px;border-radius:14px">${esc(button.label)}</a>
  </td></tr>` : ""}
  <tr><td style="padding:18px 28px 26px;border-top:1px solid #E6DAC2;font-size:12.5px;line-height:1.5;color:#9A8B72">
    CannaClub · Hradec Králové · věrnostní program prodejny.<br>
    ${formal ? "Tento e-mail vám přišel, protože nakupujete v CannaClubu." : "Tenhle e-mail ti přišel, protože nakupuješ v CannaClubu."} <a href="${unsubLink}" style="color:#9A8B72">Nechci dostávat e-maily</a>
  </td></tr>
</table></td></tr></table></body></html>`;
}

function inviteEmail(user, unsubLink) {
  const name = firstName(user.name);
  const hasPhone = String(user.phone || "").replace(/\D/g, "").length >= 9;
  const pts = Number(user.points || 0);
  const html = `<p style="margin:0 0 14px">Ahoj${name ? ` ${esc(name)}` : ""},</p>
    <p style="margin:0 0 14px">v CannaClubu sbíráš body za každý nákup${pts > 0 ? ` — <b>už jich máš ${pts}</b>` : ""}.
    Za body si pak u nás bereš věci zdarma: papírky, zapalovač, drtičku, CBD i kytky.</p>
    <p style="margin:0 0 6px"><b>Jak na to (2 minuty):</b></p>
    <ol style="margin:0 0 14px;padding-left:20px">
      <li style="margin-bottom:6px">Klepni na tlačítko dole a stáhni si appku z <b>Google Play</b>.
        <span style="color:#6B5A3E">(Máš iPhone? Kartička ti poběží přímo v prohlížeči, tlačítko tě tam pošle.)</span></li>
      <li style="margin-bottom:6px">Přihlas se e-mailem <b>${esc(user.email)}</b> a ${hasPhone ? "svým telefonem" : "svým jménem a příjmením"}.
        Účet už máš založený, nic nového nevyplňuješ.</li>
      <li>Při placení ukaž v appce kartičku. Body se připíšou samy.</li>
    </ol>`;
  return {
    subject: pts > 0 ? `Máš u nás ${pts} bodů — stáhni si appku CannaClub` : "Sbírej body v CannaClubu — stáhni si appku",
    html: layout({
      preheader: "Body za nákupy a odměny zdarma. Účet už máš založený.",
      title: "Tvoje věrnostní karta je v mobilu",
      html, button: { label: "Stáhnout appku", url: `${DOWNLOAD_URL}?z=email` }, unsubLink,
    }),
    text: `Ahoj${name ? ` ${name}` : ""},\n\nv CannaClubu sbíráš body za každý nákup${pts > 0 ? ` (už máš ${pts})` : ""}. `
      + `Za body si bereš věci zdarma.\n\n1) Stáhni si appku z Google Play: ${DOWNLOAD_URL}\n2) Přihlas se e-mailem ${user.email} a ${hasPhone ? "telefonem" : "jménem a příjmením"}.\n`
      + `3) Při placení ukaž kartičku v appce.\n\nNechci dostávat e-maily: ${unsubLink}`,
  };
}

function messageEmail(user, subject, body, unsubLink) {
  const hello = formalGreeting(user.name);
  const paragraphs = String(body).split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px">${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
  return {
    subject,
    html: layout({
      preheader: String(body).slice(0, 90),
      title: subject.replace(/(\d)\. (\d)/g, "$1.\u00a0$2"),   // „22. 12.“ se nerozdělí na dva řádky
      html: `<p style="margin:0 0 14px">${esc(hello)}</p>${paragraphs}`,
      button: null, unsubLink, formal: true,
    }),
    text: `${hello}\n\n${body}\n\nNechci dostávat e-maily: ${unsubLink}`,
  };
}
const hasAppUser = (u) => (u.authUids || []).length > 0;

// ── Odeslání ────────────────────────────────────────────────────────
function transport() {
  const user = GMAIL_USER.value().trim();
  const pass = GMAIL_APP_PASSWORD.value().replace(/\s/g, "");
  if (!user || !pass) throw new HttpsError("failed-precondition", "E-maily nejsou nastavené (GMAIL_USER / GMAIL_APP_PASSWORD).");
  const nodemailer = require("nodemailer");
  return {
    from: `"CannaClub Hradec Králové" <${user}>`,
    t: nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass }, pool: true, maxConnections: 2 }),
  };
}

async function unsubLinkFor(doc) {
  let token = doc.get("emailToken");
  if (!token) {
    token = crypto.randomBytes(12).toString("hex");
    await doc.ref.update({ emailToken: token });
  }
  return `${UNSUB_URL}?u=${encodeURIComponent(doc.id)}&t=${token}`;
}

/** Pošle e-maily (po jednom, s malou pauzou kvůli Gmailu). Vrátí počet odeslaných. */
async function sendAll(docs, build, { markInvite = false } = {}) {
  const { from, t } = transport();
  let sent = 0, failed = 0;
  for (const d of docs.slice(0, MAX_PER_RUN)) {
    try {
      const unsub = await unsubLinkFor(d);
      const mail = build({ ...d.data(), id: d.id }, unsub);
      await t.sendMail({ from, to: d.get("email"), subject: mail.subject, html: mail.html, text: mail.text,
        headers: { "List-Unsubscribe": `<${unsub}>` } });
      await d.ref.update({ lastEmailAt: Timestamp.now(), ...(markInvite ? { inviteSentAt: Timestamp.now() } : {}) });
      sent++;
      await new Promise((r) => setTimeout(r, 250));
    } catch (e) {
      failed++;
      logger.warn("E-mail nešel odeslat", { userId: d.id, error: e.message });
      if (/limit|quota|rate/i.test(e.message)) break;   // Gmail stopnul denní limit → zbytek zítra
    }
  }
  t.close();
  return { sent, failed, remaining: Math.max(0, docs.length - sent - failed) };
}

// ════════════════════════════════════════════════════════════════════
exports.adminEmail = onCall({ secrets: [GMAIL_APP_PASSWORD], timeoutSeconds: 540, memory: "512MiB" }, async (request) => {
  await requireAdmin(request);
  const { kind = "invite", audience = "noApp", dryRun = false } = request.data || {};
  const subject = String(request.data?.subject || "").trim().slice(0, 120);
  const body = String(request.data?.body || "").trim().slice(0, 4000);
  if (!["invite", "message"].includes(kind) || !["noApp", "all"].includes(audience)) {
    throw new HttpsError("invalid-argument", "Neplatné nastavení e-mailu.");
  }
  if (request.data?.preview) {
    // Náhled pozvánky pro obsluhu: na prvním člověku bez appky (nebo ukázkovém)
    const d = (await recipients({ audience: "noApp", kind: "invite" }))[0];
    const u = d ? { ...d.data(), id: d.id } : { name: "Jan Novák", email: "jan@email.cz", phone: "777123456", points: 120 };
    const m = inviteEmail(u, "#");
    return { subject: m.subject, html: m.html };
  }
  const docs = await recipients({ audience, kind });
  if (dryRun) return { recipients: docs.length, perRun: MAX_PER_RUN };
  if (kind === "message" && (!subject || !body)) throw new HttpsError("invalid-argument", "Vyplň předmět i text e-mailu.");

  const r = kind === "invite"
    ? await sendAll(docs, (u, unsub) => inviteEmail(u, unsub), { markInvite: true })
    : await sendAll(docs, (u, unsub) => messageEmail(u, subject, body, unsub), { markInvite: audience === "noApp" });
  await db().collection("emails").add({
    kind, audience, subject: kind === "invite" ? "(pozvánka do appky)" : subject, ...r,
    by: request.auth.uid, at: FieldValue.serverTimestamp(),
  });
  logger.info("E-maily odeslány", { kind, audience, ...r });
  return { recipients: docs.length, ...r };
});

// ════════════════════════════════════════════════════════════════════
exports.sendAppInvites = onSchedule(
  { schedule: "0 10 * * 1", timeZone: "Europe/Prague", secrets: [GMAIL_APP_PASSWORD], timeoutSeconds: 540, memory: "512MiB" },
  async () => {
    const cfg = (await db().collection("config").doc("email").get()).data() || {};
    if (cfg.autoInvite !== true) return;
    const dayAgo = Date.now() - 24 * 3600 * 1000;
    // Jen zákazníci založení aspoň před dnem (stihnou si appku stáhnout sami přímo v obchodě)
    const docs = (await recipients({ audience: "noApp", kind: "invite" }))
      .filter((d) => (d.get("createdAt")?.toMillis?.() ?? 0) < dayAgo)
      .slice(0, AUTO_PER_WEEK);
    if (!docs.length) return;
    try {
      const r = await sendAll(docs, (u, unsub) => inviteEmail(u, unsub), { markInvite: true });
      await db().collection("emails").add({ kind: "invite", audience: "noApp", auto: true, ...r, at: FieldValue.serverTimestamp() });
      logger.info("Automatické pozvánky odeslány", r);
    } catch (e) {
      logger.error("Automatické pozvánky selhaly", { error: e.message });
    }
  }
);

// ════════════════════════════════════════════════════════════════════
exports.emailUnsubscribe = onRequest({ memory: "256MiB", maxInstances: 2, invoker: "public" }, async (req, res) => {
  const page = (msg) => res.status(200).set("Content-Type", "text/html; charset=utf-8").send(`<!doctype html><html lang="cs"><head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>CannaClub</title></head>
    <body style="font-family:Arial,sans-serif;background:#EDE3CF;color:#1C1207;padding:40px 20px;text-align:center">
    <div style="max-width:420px;margin:auto;background:#FFFCF5;border-radius:20px;padding:28px">
    <h1 style="font-family:Georgia,serif;font-weight:normal">CannaClub</h1><p style="font-size:17px;line-height:1.5">${msg}</p></div></body></html>`);
  const id = String(req.query.u || ""), token = String(req.query.t || "");
  if (!id || !token || id.includes("/")) return page("Odkaz je neplatný.");
  const ref = db().collection("users").doc(id);
  const snap = await ref.get();
  if (!snap.exists || snap.get("emailToken") !== token) return page("Odkaz je neplatný nebo účet už neexistuje.");
  await ref.update({ emailOptOut: true, emailOptOutAt: Timestamp.now() });
  return page("Hotovo. Další e-maily od nás už nedostaneš.<br><br>Body i kartička v appce ti zůstávají.");
});

exports._internal = { inviteEmail, messageEmail, vocative, formalGreeting };
