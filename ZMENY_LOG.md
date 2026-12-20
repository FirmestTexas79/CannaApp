# CannaClub – log změn

Rychlý přehled pro další chaty / agenty. Nejnovější nahoře.

## 1.3.1 (versionCode 6) – prosinec 2026, větev `vylepseni-1.3`

Oproti 1.2.0 (commit `0fe24d6`):

### Android aplikace (zákazník)
- **Automatické přihlášení** – existující relace na zařízení jde rovnou dovnitř, jinak tichý login
  (`UserViewModel.startup()`, enum `Startup`). Splash čeká, než je hotovo.
- **Nová hlavní obrazovka** (`ui/user/BrandHome.kt`) – velký zelený kruh: nahoře zahnutý pozdrav
  „Ahoj, jméno · rank“ (Playfair), uprostřed medaile ranku, dole body; pod ním medové tlačítko
  „Odměny a rank“ s textem do další odměny; dřevěné tlačítko „Ukázat kartičku“; tlačítka Nabídka / Rozvoz (Wolt).
  Musí se vejít bez scrollování.
- **Medaile ranků** (`ui/components/RankEmblem.kt`) – čistá ražená mince pro každý rank, animace (pop, flip, růst listu).
  Šéf/Samuel chtějí „méně AI“, žádné přeplácané zdobení.
- **Tmavý režim** + ruční přepínač (slunce/měsíc vlevo nahoře, v profilu Podle telefonu/Světlý/Tmavý).
  Barvy v `ui/theme/Color.kt` jsou gettery `pick(light, dark)`, stav v `CannaDark`, uložení `ThemePrefs`.
- **Odměny** (`ui/user/RewardsSheet.kt`) – seznam (ne dlaždice!), rank nahoře, okno do 90 % výšky s křížkem,
  texty o 20 % větší.
- **Pohyby bodů** (`ui/user/PointsHistory.kt`) – jedno rozbalovací okno s grafem za 14 dní.
- **Kartička** (`QrCodeCard.kt` → `MemberCardOverlay`) – nový celoobrazovkový design s čárovým kódem.
- **Nabídka** (`ProductShowcaseScreen.kt`) – vyhledávání, kategorie s ikonami, řádky po kategoriích,
  skrývá vyprodané / nevedené zboží.
- Appka zapisuje `platform: "android"` a `lastSeenAt` do `users/{id}` (statistika v adminu).

### Android aplikace (admin) – stejné funkce jako webový admin
- Přehled: kolik zákazníků má Android / web (iPhone) / bez appky, aktivní za 30 dní.
- **Zprávy a akce**: notifikace nebo e-mail (všem / jen bez appky), pozvánka do appky e-mailem
  (náhled, poslat teď, automaticky).
- **Odměny** (`ui/admin/AdminRewardsScreen.kt`) – editor odměn, velké odměny a hranic ranků → `config/rewards`.
- **Nabídka**: „Srovnat s Woltem“, přepínač „Ukázat zákazníkům“.

### Cloud Functions (`functions/`)
- `menu.js` – synchronizace nabídky s Woltem (`syncWoltMenu` denně 6:00, `adminSyncMenu` z adminu).
  Nepřepisuje název/popis/fotku upravené obsluhou. Ruční spuštění: `node tools/sync-wolt.mjs [--apply]`.
- `email.js` – e-maily z Gmailu `makroflow.hq@gmail.com` (SMTP, secret `GMAIL_APP_PASSWORD`, `GMAIL_USER` v `.env`).
  Osobní oslovení v 5. pádě, body, přihlašovací údaje, Android/Google Play na prvním místě.
  - `adminEmail` (callable) – ruční zprávy a pozvánky, náhled.
    Vlastní zprávy z adminu VYKAJÍ („Milý Martine,“ / „Milá Petro,“ / „Dobrý den, Alex,“ / „Milí zákazníci,“ – `formalGreeting`),
    bez tlačítka na appku. Pozvánka do appky TYKÁ. Kontrola oslovení na reálných jménech: `node tools/test-osloveni.mjs`.
  - `sendAppInvites` – **každé pondělí v 10:00**, max 300, jen když `config/email.autoInvite == true`,
    každý zákazník jen jednou (`inviteSentAt`).
  - `emailUnsubscribe` – odhlášení (`emailOptOut`).
  - Nedoručitelné adresy: `users/{id}.emailBounced` = ta adresa → server ji přeskakuje; po opravě e-mailu v adminu se posílá znovu.
    Označení: `node tools/oznacit-vracene.mjs adresa1 adresa2 … --apply` (20. 12. 2026 označeno 14 adres po vánočním e-mailu).
- `wallet.js` – `walletAsset` 256 MiB.

### Web (`web/src` → build `cd web && npm run build` → `hosting/`)
- 20. 12. 2026: web má **stejný vzhled jako Android 1.3** (`web/src/brand.js`): kruh s medailí a zahnutým pozdravem,
  medové „Odměny a rank“, dřevěná „Ukázat kartičku“, Nabídka/Rozvoz, rozbalovací Pohyby bodů s grafem, nová kartička,
  odměny s rankem nahoře (okno 90 %, křížek), tmavý režim + přepínač (`cc_theme`), medaile ranků i v adminu.
  Kontrola vzhledu bez přihlášení: lokálně `?demo=1` (jen localhost; parametry `hist`, `rewards`, `card`, `profile`, `p`, `t`).
- iPhone verze `/app`: auto-login, nová nabídka, odměny, rozbalovací historie, zapisuje `platform: "web"`.
- Web admin `/admin`: zprávy (push/e-mail), pozvánky, editor odměn, sync s Woltem, statistika Android/web.
- `/stahnout` – stránka z QR kódu na plakátu. Android: 1) přidat se do Google Skupiny
  `cannaclub-testeri`, 2) stát se testerem, 3) Google Play. iPhone: Safari → Přidat na plochu.

### Ostatní
- `firestore.rules` – zákazník smí měnit jen `fcmToken`, `platform`, `lastSeenAt`; obsluha zapisuje `config/rewards` a `config/email`; kolekce `emails` (log odeslaných).
- `tools/plakat/` – plakát A3 (`index.html`) a A4 jen s odměnami (`odmeny-a4.html`), `?spadavka=1` = verze pro tiskárnu se spadávkou 3 mm.
- Google Play: druhý uzavřený test **„Obchod“** s testery = Google Group `cannaclub-testeri@googlegroups.com`
  (kdokoli se přidá sám). Původní Alpha se 70 testery zůstává.

### Stav / co zbývá (k 20. 12. 2026)
- Firebase (functions, rules, hosting) je nasazené.
- 20. 12. 2026: AAB 1.3.1 (code 6) nahrán do Alpha i Obchod, čeká na kontrolu Googlu.
  Stopa Obchod (s 1.1.1) už byla schválená.
- QR cesta (plakát → /stahnout → Google Skupina → Play) OVĚŘENÁ naostro: první den se 2 noví lidé
  přihlásili sami, bez ručního přidávání do testerů.
- Po schválení 1.3.1 ve stopě Obchod: zkontrolovat náhled e-mailu, „Poslat teď“ a zapnout „Posílat automaticky“.
- Dark mode u nabídky a adminu ještě nikdo pořádně neprošel.

### Užitečné příkazy (Windows, kořen repa)
- Build: `$env:JAVA_HOME="C:\Program Files\Android\Android Studio\jbr"; .\gradlew.bat assembleDebug`
- Deploy: `firebase.cmd deploy --only functions,hosting,firestore:rules` (v PowerShellu `firebase.cmd`, ne `firebase`)
