# Shënime Takimesh — shënime teknike

## Përmbledhje

Aplikacion lokal për menaxhimin e shënimeve ekzistuese nga takimet. Përdoruesi mund të kërkojë shënimet e veta, të redaktojë titullin dhe Markdown-in, të lexojë shënime të ndara me të dhe të menaxhojë koshin. Nuk ka krijim shënimesh ose menaxhim të ndarjeve: këto të dhëna vijnë nga aplikacioni i regjistrimit dhe seed-i i detyrës.

README.md i kompanisë, skema, seed-i dhe mockup-i janë ruajtur. Ky dokument plotëson udhëzimet e dorëzimit.

**Koha reale e zhvillimit:** [Për t'u plotësuar manualisht nga kandidati.]

## Instalimi dhe nisja nga një klon i pastër

Përdorni Node.js 22.14 ose më të ri brenda serisë 22, ose Node.js 24, dhe npm. Verifikimi është bërë me Node.js 22.14.0 dhe npm 10.9.2. Megjithëse README fillestar përmend Node 20+, versionet e instaluara të mjeteve të testimit kërkojnë një version më të ri të Node.

Nga rrënja e projektit:

```sh
docker compose up -d
docker compose ps
```

Prisni derisa shërbimi `db` të jetë `healthy`. PostgreSQL 16 ekspozohet në portën lokale 5433. Skema dhe seed-i ngarkohen vetëm në krijimin e parë të volumit.

Në një terminal:

```sh
cd backend
cp .env.example .env
npm ci
npm run dev
```

Në PowerShell mund të përdorni `Copy-Item .env.example .env`. Mos zëvendësoni një `.env` ekzistues me konfigurim personal.

Në një terminal tjetër:

```sh
cd frontend
npm ci
npm run dev
```

Hapni <http://localhost:5173>. Backend-i përdor <http://localhost:4000>; `GET /api/health` kontrollon edhe lidhjen me databazën. Vite përcjell `/api` te backend-i, ndaj frontend-i përdor URL relative dhe nuk kërkon `.env`.

`backend/.env` përmban `PORT` dhe `DATABASE_URL`; `.env.example` ka vetëm kredencialet lokale të shembullit. Nëse përdorni PostgreSQL 14+ pa Docker, krijoni databazën, ekzekutoni `db/01_schema.sql` dhe pastaj `db/02_seed.sql`, dhe vendosni lidhjen përkatëse në `DATABASE_URL`.

Për build dhe provë lokale të rezultatit:

```sh
cd frontend
npm run build
npm run preview
```

Backend-i duhet të vazhdojë të punojë në portën 4000. Preview zakonisht hapet në <http://localhost:4173> dhe trashëgon proxy-n e API-së. Për një hostim real duhen konfigurim për `/api` dhe fallback te `index.html` për URL-të e React Router; Express nuk shërben vetë skedarët e build-it.

## Testimi

Backend-i përdor `node:test` dhe një databazë reale PostgreSQL me skemën dhe seed-in e detyrës:

```sh
cd backend
npm test
```

Testet krijojnë përdorues dhe shënime të përkohshme me identifikues të gjeneruar, dhe i pastrojnë pas çdo testi. Nuk përditësojnë ose fshijnë rreshtat e seed-it. Numëruesit identity mund të avancojnë. Rekomandohet një databazë lokale e veçantë për testim; për ta përdorur, vendosni `DATABASE_URL` në mjedisin e procesit. Për shembull, në PowerShell:

```powershell
$env:DATABASE_URL = 'postgres://notes:notes@localhost:5433/shenime_test'
npm test
Remove-Item Env:DATABASE_URL
```

Databaza `shenime_test` duhet të krijohet dhe inicializohet paraprakisht; testet nuk e krijojnë vetë skemën. Vlera e mjedisit ka përparësi ndaj `.env`.

Frontend-i nuk kërkon backend ose databazë:

```sh
cd frontend
npm test
npm run test:watch
```

Vitest përdor konfigurimin ekzistues të Vite dhe `jsdom`. Testing Library kontrollon sjelljen përmes roleve, etiketave, klikimeve dhe shkrimit. Simulohet `fetch`; routing-u, Context-et, serializimi i API-së dhe renderimi Markdown mbeten realë. Çdo kërkesë e papërcaktuar bllokohet dhe kontrollohet nga testet. Promise të kontrolluara simulojnë përgjigjet e vonuara pa pritur kohë arbitrare.

Nuk ka skript ose konfigurim lint në projekt. Nuk është shtuar një mjet i ri vetëm për këtë fazë. Nuk është matur përqindja e mbulimit të kodit.

## Libraritë dhe organizimi

| Mjeti | Pse përdoret |
| --- | --- |
| React 19, Vite, Tailwind CSS v4 | Stack-u i kërkuar; komponentë, zhvillim/build dhe stile sipas mockup-it. |
| Express 5, pg | Serveri HTTP dhe SQL i drejtpërdrejtë, pa ORM. |
| Zod | Validim i rreptë i ID-ve dhe përditësimeve. Në kontrollin përfundimtar u përditësua në 4.6.7; mesazhet shqip dhe kontrata ekzistuese e validimit u ruajtën. |
| cors | Middleware i starter-it për klientë që thërrasin backend-in nga një origin tjetër. Frontend-i lokal përdor proxy-n e Vite. |
| react-router-dom | URL të veçanta, Back/refresh dhe bllokimi i navigimit kur ka ndryshime të paruajtura. |
| react-markdown | Renderim i Markdown-it pa aktivizuar HTML të papërpunuar. |
| lucide-react | Ikona të qëndrueshme; ikonat dekorative fshihen nga teknologjitë ndihmëse. |
| Vitest, jsdom | Ekzekutimi i testeve frontend në mjedis DOM. |
| Testing Library React, jest-dom, user-event | Renderimi i aplikacionit, pritshmëri të lexueshme dhe ndërveprime të ngjashme me përdorimin real. |

Zod 3 raportohej nga `npm audit` për [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5). Përditësimi u kufizua te Zod dhe përshtatja e mesazheve sipas API-së së tij të gabimeve; nuk u përdor `npm audit fix --force`. Skema aktuale e aplikacionit pranon dy fusha tekst dhe parser-i JSON ka kufi 1 MB; nuk u pretendua se cenueshmëria ishte riprodhuar në këtë aplikacion.

Backend-i ndahet në routes, controllers, services me SQL, validation dhe middleware të përbashkët për gabimet. Frontend-i ka faqe për listat, detajet dhe koshin, komponentë të vegjël të përbashkët dhe një klient API.

## Vendimet kryesore dhe kompromiset

- **Fetch dhe hooks:** numri i endpoint-eve dhe të dhënave është i vogël. `fetch`, `useEffect` dhe state lokal mjaftojnë; TanStack Query, Axios ose një bibliotekë tjetër cache nuk u shtuan. Pas mutacioneve rifreskohen listat nga serveri, në vend që të mbahet një cache optimist më kompleks.
- **Context dhe përdoruesi:** `UserContext` mban listën dhe zgjedhjen; ID-ja ruhet në `localStorage` kur kjo është e mundur. `NotesContext` mban tri listat që ushqejnë edhe numëruesit. Ndërrimi i përdoruesit rimonton provider-in me `key`, pastron gjendjen e vjetër dhe anulon kërkesat. Kontrolli i `signal.aborted` pengon edhe përgjigjet e vonuara të ndryshojnë ndërfaqen.
- **SQL statike me parametra:** çdo vlerë e përdoruesit kalon veçmas te `pg` përmes `$1`, `$2`, etj. Nuk ndërtohen fragmente SQL nga input-i. Nuk u shtuan indekse: seed-i ka vetëm 44 shënime dhe nuk ka matje që të justifikojë ndryshim.
- **Autorizimi në backend:** kërkohet një përdorues ekzistues nga `X-User-Id`. Leximi lejohet për pronarin ose marrësin e ndarjes. Një shënim i padukshëm kthen 404; një marrës që mund ta lexojë por tenton redaktim ose hedhje në kosh merr 403. Leximi paraprak te këto mutacione mundëson dallimin 403/404; SQL-ja e mutacionit kontrollon përsëri pronarin dhe gjendjen aktive.
- **Koshi:** prania e rreshtit në `trash` fsheh shënimin nga listat dhe detajet aktive të të gjithëve. Restaurimi heq vetëm atë rresht; fshirja përfundimtare kërkon pronarin dhe praninë në kosh. Foreign keys me `ON DELETE CASCADE` pastrojnë ndarjet dhe koshin pas fshirjes së shënimit.
- **Gabimet dhe përgjigjet:** gabimet janë JSON me `success: false` dhe `message` në shqip; validimi shton `errors` sipas fushave. Hollësitë e papritura regjistrohen vetëm në server. Të gjitha përgjigjet e suksesshme kanë `success: true`, përfshirë `/api/users` (`users`) dhe `/api/health` (`ok`, `notes`). Këto dy rrugë të starter-it mbeten publike për nisjen e aplikacionit dhe kontrollin e shëndetit.
- **Markdown i sigurt:** `react-markdown` përdor `skipHtml` dhe transformimin e tij standard të URL-ve. Nuk ka `dangerouslySetInnerHTML`, `rehype-raw` ose lejim të skemës `javascript:`. Lidhjet e brendshme `/notes` dhe `/trash` kalojnë përmes router-it, që mbrojtja e draftit të vazhdojë të funksionojë.
- **Kërkimi lokal:** titujt filtrohen në klient pas `trim` dhe normalizimit të shkronjave të mëdha/vogla. Nuk kërkohet një endpoint i ri për dataset-in e vogël. Listat nuk ngarkojnë përmbajtjen e plotë të shënimeve.
- **Veprimet masive:** përdoren endpoint-et individuale në mënyrë sekuenciale, me progres dhe kontrolle të çaktivizuara gjatë punës. Dështimi i një shënimi nuk ndalon të tjerët. Sukseset largohen nga zgjedhja, ndërsa dështimet shfaqen me titull/mesazh dhe mbeten të zgjedhura për riprovim. Grupi nuk është transaksion atomik; kjo ruan API-në e detyrës dhe mban implementimin të thjeshtë.
- **Drafti:** gjendja e paruajtur krahasohet me përgjigjen e fundit të suksesshme të serverit. Navigimi dhe ndërrimi i përdoruesit kërkojnë konfirmim; anulimi ruan draftin. `beforeunload` mbulon largimin nga faqja sipas mbështetjes së shfletuesit. Ruajtja e dështuar nuk pastron draftin.
- **Dizajni:** ruhen ngjyrat, sidebar-i, kartat, redaktori, banner-i i ndarjes dhe rreshtat e koshit të mockup-it. Në celular navigimi shfaqet sipër për të mbetur i përdorshëm. Kartat tregojnë titull dhe metadata, pa përmbledhje nga `body`, në përputhje me kërkesën që listat të mos dërgojnë trupin e plotë.
- **Build i izoluar:** Tailwind v4 ekzekutohet nga plugin-i i Vite. Konfigurimi PostCSS është përcaktuar lokalisht bosh që një konfigurim i dosjes prind, jashtë projektit, të mos ngarkojë një version tjetër Tailwind dhe të prishë build-in.
- **Autentikimi është simulim:** kushdo që mund të dërgojë header-in mund të zgjedhë një përdorues. Ky mekanizëm është i përshtatshëm vetëm për ushtrimin; nuk zëvendëson identitet të verifikuar, sesione dhe kontrolle sigurie për prodhim.

## Veçoritë opsionale të implementuara

- Zgjedhje individuale ose e të gjitha shënimeve në kosh; restaurim dhe fshirje masive me trajtim të dështimeve të pjesshme.
- Paralajmërim për ndryshime të paruajtura gjatë navigimit, ndërrimit të përdoruesit dhe largimit nga faqja.
- Teste frontend me Vitest dhe Testing Library.

## Kufizimet dhe përmirësimet me më shumë kohë

- Nuk ka autentikim real, krijim shënimesh ose ndryshim të ndarjeve; këto nuk janë pjesë e kërkesave.
- Nuk ka pagination, kërkim në server, sinkronizim në kohë reale ose zbulim konfliktesh gjatë redaktimit nga disa skeda. Ruajtja e fundit fiton.
- Veprimet masive nuk janë atomike. Anulimi i një kërkese në shfletues nuk garanton anulim të një mutacioni që serveri ka përfunduar tashmë.
- Përdoret Markdown standard. Tabelat dhe kutitë e detyrave të GitHub Flavored Markdown nuk marrin renderim të posaçëm; nuk u shtua plugin për to.
- Kontrolli në shfletues është bërë në Chromium desktop dhe me viewport 375 px; nuk është testuar një pajisje fizike, Safari, Firefox ose një lexues ekrani. Sjellja/teksti i dialogut vendas `beforeunload` varet nga shfletuesi dhe nuk mund të personalizohet në shqip.
- Testet `jsdom` simulojnë metodat bazë të `<dialog>` dhe nuk provojnë vetë layout-in apo sjelljen vendase të fokusit. Këto u kontrolluan veçmas në Chromium.
- Me më shumë kohë do të shtoheshin CI, lint i konfiguruar, teste browser të ruajtura në repo për disa motorë dhe, sipas nevojave reale, kontroll konfliktesh, pagination dhe endpoint-e masive transaksionale. Indekset do të bazoheshin në matje.
- Linku/publikimi i repository-t, historia e commits, koha reale e zhvillimit dhe videoja 2–3 minuta duhen përfunduar nga kandidati. Nuk u krijuan commits ose push automatikisht.

## Rezultatet e kontrollit përfundimtar

Kontrolli u krye më 14 dhjetor 2026. Databaza e zhvillimit nuk u përdor: një instancë e përkohshme PostgreSQL 16 u inicializua nga skema dhe seed-i origjinalë. Pas pastrimit të të dhënave provuese mbetën 5 përdorues, 44 shënime, 15 ndarje dhe 6 rreshta koshi.

| Komanda / kontrolli | Rezultati real |
| --- | --- |
| `npm ci`, në backend dhe frontend të një kopjeje të pastër të skedarëve të projektit | Kaloi me lockfile-t përkatës, pa kopjuar `node_modules`, `dist` ose `.env` privat. `.env` u krijua nga shembulli. |
| `npm test` në backend, me `DATABASE_URL` të instancës së përkohshme | 110 teste kaluan, 0 dështuan, 0 u anashkaluan. U provua edhe në kopjen e pastër. |
| `npm test` në frontend | 34 teste në 4 skedarë kaluan. Kaluan edhe në kopjen e pastër. |
| `npm run build` në frontend | Kaloi në projekt dhe në kopjen e pastër pas izolimit të PostCSS. |
| `npm audit --json`, backend dhe frontend | 0 cenueshmëri të raportuara pas përditësimit të kufizuar të Zod. |
| `git diff --check` | Pa gabime whitespace. |
| Lint | Nuk ka konfigurim ose skript lint për t'u ekzekutuar. |
| Chromium, zhvillim dhe build përfundimtar përmes preview | Kaloi: përdoruesit seed, listat/numëruesit, lejet, kërkimi, URL direkte, refresh/Back, tastiera, dialogët, ruajtja, koshi dhe veprimet masive. Pa gabime JavaScript ose tejkalim horizontal në 375 px. |

Rastet e gabimeve dhe dështimeve të pjesshme të frontend-it u provuan me rrjet të simuluar nga Vitest. Kontrolli Chromium përdori një skript të përkohshëm jashtë repository-t dhe nuk është një suitë e re npm/E2E e përfshirë në projekt. Kontrolli i instalimit përdori skedarët aktualë të projektit në një dosje të veçantë; nuk verifikon aksesin në një repository të publikuar.

Numëruesit e seed-it u verifikuan në të dyja gjerësitë 1440 px dhe 375 px:

| Përdoruesi | Shënimet e mia | Të ndara me mua | Koshi |
| --- | ---: | ---: | ---: |
| Arta Krasniqi | 13 | 2 | 2 |
| Besnik Hoxha | 12 | 2 | 3 |
| Drita Berisha | 10 | 5 | 0 |
| Erion Shehu | 3 | 0 | 1 |
| Fatjona Gashi | 0 | 4 | 0 |

U kontrollua veçmas që shënimi seed 9, i ndarë me Dritën por në koshin e pronarit, nuk shfaqet në listën ose detajet e saj. Kontrollet fillestare zbuluan dhe më pas verifikuan korrigjimet për formatin e përgjigjeve publike, 404 pa kërkesa të panevojshme në databazë, URL me kodim të pavlefshëm dhe konfigurimin PostCSS të trashëguar nga jashtë projektit.

## Lista e kontrollit kundrejt README-së

Shenja `[x]` tregon implementim të kontrolluar në kod dhe/ose testet përkatëse. Kufijtë e verifikimit në shfletues janë shënuar më sipër.

- [x] React, Tailwind CSS, Node.js/Express dhe PostgreSQL; `pg`, SQL me parametra, pa ORM.
- [x] Skema dhe seed-i origjinalë të pandryshuar; pa endpoint ose buton për krijim shënimesh.
- [x] Zgjedhësi i përdoruesit dhe `X-User-Id` për të tetë endpoint-et e mbrojtura; përdoruesit që mungojnë/refuzohen marrin 401.
- [x] `GET /api/notes`: vetëm shënimet aktive të pronarit, takimet më të reja të parat, `shared_count`, pa `body`.
- [x] `GET /api/notes/shared`: vetëm shënimet aktive të ndara me përdoruesin, me `owner_name`, pa `body`.
- [x] `GET /api/notes/:id`: pronari ose marrësi i ndarjes; përmban `body` dhe `isOwner`; shënimet në kosh/padukshme kthejnë 404.
- [x] `PATCH /api/notes/:id`: vetëm pronari, titull dhe/ose përmbajtje, `updated_at`; 403 për marrësin dhe 404 për përdoruesin pa dukshmëri.
- [x] `DELETE /api/notes/:id`: vetëm pronari, shton rresht në kosh dhe ruan shënimin/ndarjet.
- [x] `GET /api/trash`: vetëm koshi i pronarit, më të fundit të hedhur në kosh të parët, pa `body`.
- [x] `POST /api/trash/:id/restore`: vetëm pronari, heq rreshtin e koshit dhe rikthen dukshmërinë për marrësit.
- [x] `DELETE /api/trash/:id`: vetëm një shënim në koshin e pronarit; heq shënimin, ndarjet dhe rreshtin e koshit.
- [x] Zod: ID numër i plotë pozitiv brenda intervalit PostgreSQL `INTEGER`; titull i trimuar 1–200, përmbajtje deri 50,000; të paktën një fushë; fusha të panjohura refuzohen.
- [x] Gabime JSON në shqip: 400 për ID/input/JSON të pavlefshëm, 401 për identitetin, 403 për veprime të palejuara mbi shënime të dukshme, 404 për padukshmëri/rrugë të panjohura, 500 i përgjithshëm pa hollësi të brendshme.
- [x] Përgjigjet e suksesshme kanë `success: true`; gabimet e papritura ruhen në log-un e serverit.
- [x] Testet minimale backend të README-së: redaktim i shënimit të ndarë 403; lexim i shënimit të pandarë 404; fshehje/rikthim pas koshit; JSON dhe ID të pavlefshme 400.
- [x] Ndërrimi i përdoruesit rifreskon tri listat, pastron shënimet e vjetra dhe pengon përgjigjet e vjetruara.
- [x] Sidebar-i ka tri pamjet dhe numëruesit e tyre; kartat personale kanë kërkim sipas titullit; kartat e ndara tregojnë dërguesin.
- [x] Pronari ka titull/përmbajtje të redaktueshme, Shkruaj/Parapamje, Ruaj dhe Hidhe në kosh.
- [x] Marrësi ka Markdown vetëm për lexim, banner me dërguesin dhe asnjë kontroll redaktimi; Markdown renderohet në mënyrë të sigurt.
- [x] Koshi ofron Rikthe dhe Fshi përgjithmonë; fshirja kërkon klikimin e dytë Konfirmo fshirjen.
- [x] Mesazhet e API-së shfaqen në ndërfaqe; gabimet e fushave janë pranë fushës dhe lidhen me `aria-describedby`.
- [x] Loading, empty, error dhe retry në pamjet me kërkesa; sukses dhe busy feedback për mutacionet.
- [x] URL për çdo pamje dhe shënim; hapje direkte, refresh, Back dhe faqe për adresë të panjohur.
- [x] Krahasim me mockup-in; përdorim në 375 px, labels, fokus i dukshëm, tabs me tastierë dhe dialog vendas.
- [x] Të tre opsionet e detyrës: veprime masive, paralajmërim drafti dhe teste frontend.
- [x] Setup, bibliotekat, vendimet, kompromiset dhe kufizimet dokumentohen këtu; lockfile për të dy aplikacionet.
- [x] `.env`, variantet private të tij, `node_modules` dhe `dist` përjashtohen nga Git; `.env.example` mbetet i përfshirë.
- [ ] Plotësimi manual i kohës reale të zhvillimit në këtë dokument.
- [ ] Dorëzimi i linkut të Git repository dhe kontrolli i aksesit publik ose i bashkëpunëtorit të kërkuar.
- [ ] Videoja opsionale 2–3 minuta.
