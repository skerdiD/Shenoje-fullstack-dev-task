# Shënime teknike

## 1. Përmbledhje

Aplikacion lokal për menaxhimin e shënimeve ekzistuese nga takimet. Përdoruesit mund të kërkojnë dhe redaktojnë shënimet personale, të lexojnë shënimet e ndara me ta dhe të menaxhojnë koshin.

Janë implementuar të gjitha kërkesat e detyrueshme dhe të tria veçoritë opsionale. Skema e databazës, seed-i, mockup-i dhe README origjinal janë ruajtur.

**Koha e zhvillimit:** Rreth 5 orë.

**Video demonstruese:** [Shiko demonstrimin e aplikacionit](https://drive.google.com/file/d/18i9zIJnhjrVG2_131NddhZTFhZUEqJ6M/view?usp=sharing)

## 2. Instalimi dhe nisja

**Kërkesat:** Node.js 22.14+ brenda serisë 22 ose Node.js 24, npm dhe Docker.

Projekti është testuar me Node.js 22.14.0 dhe npm 10.9.2. Versioni minimal i Node.js është rritur krahasuar me README origjinal për shkak të kërkesave të mjeteve të testimit.

Nga root i projektit, nisni databazën:

```bash
docker compose up -d
docker compose ps
```

Prisni derisa shërbimi `db` të jetë `healthy`. PostgreSQL përdor portën lokale 5433. Skema dhe seed-i ngarkohen automatikisht gjatë inicializimit të parë.

### Backend

```bash
cd backend
cp .env.example .env
npm ci
npm run dev
```

Në Windows PowerShell, përdorni `Copy-Item .env.example .env` në vend të `cp`, nëse skedari `.env` nuk ekziston.

Backend: http://localhost:4000

Health endpoint: http://localhost:4000/api/health

### Frontend

Në një terminal tjetër, nga root i projektit:

```bash
cd frontend
npm ci
npm run dev
```

Frontend: http://localhost:5173

Frontend-i përdor proxy-n e Vite për komunikimin me API-n dhe nuk kërkon konfigurim shtesë të `.env`.

Për të ekzekutuar projektin pa Docker, ndiqni udhëzimet e README origjinal dhe konfiguroni `DATABASE_URL` në `backend/.env`.

## 3. Libraritë e shtuara

| Libraria | Arsyeja e përdorimit |
|---|---|
| `react-router-dom` | Navigimi ndërmjet faqeve, menaxhimi i URL-ve dhe mbrojtja nga largimi me ndryshime të paruajtura. |
| `react-markdown` | Renderimi i sigurt i përmbajtjes Markdown. |
| `lucide-react` | Ikona të qëndrueshme në ndërfaqe. |
| `vitest` | Ekzekutimi i testeve të frontend-it. |
| `jsdom` | Simulimi i mjedisit DOM gjatë testimit. |
| `@testing-library/react` | Testimi i komponentëve dhe sjelljes së aplikacionit. |
| `@testing-library/jest-dom` | Assertions më të lexueshme për elementet DOM. |
| `@testing-library/user-event` | Simulimi i ndërveprimeve të përdoruesit. |


## 4. Vendimet teknike dhe kompromiset

- **Arkitektura:** Backend-i është organizuar në routes, controllers, services, validation dhe middleware. Frontend-i ndahet në faqe, komponentë të ripërdorshëm, Context dhe funksione për komunikimin me API-n. Struktura është mbajtur e thjeshtë dhe e përshtatshme për madhësinë e projektit.

- **Data fetching:** Është përdorur Fetch API me React hooks dhe Context në vend të TanStack Query. Kjo redukton varësitë, por kërkon menaxhim manual të loading states, gabimeve dhe rifreskimit të të dhënave pas ndryshimeve.

- **Menaxhimi i përdoruesit:** `UserContext` menaxhon përdoruesin e përzgjedhur, ndërsa `NotesContext` menaxhon listat dhe numëruesit. Përzgjedhja ruhet në `localStorage`. Kërkesat e vjetra anulohen gjatë ndërrimit të përdoruesit për të shmangur përzierjen e të dhënave.

- **Databaza:** Përdoren SQL queries statike dhe të parametrizuara me `pg`, pa ORM ose query builder. Nuk janë shtuar indekse, pasi dataset-i është i vogël dhe nuk ka matje performance që justifikojnë ndryshime.

- **Autorizimi:** Kontrollet e pronësisë dhe dukshmërisë kryhen në backend. Përdoruesit me akses vetëm për lexim marrin `403` për veprime të palejuara, ndërsa shënimet e padukshme ose inekzistuese kthejnë `404`.

- **Menaxhimi i gabimeve:** Backend-i përdor error handling të centralizuar, me përgjigje JSON, status codes përkatëse dhe mesazhe në shqip. Gabimet e papritura regjistrohen në server pa ekspozuar detaje të brendshme.

- **Markdown:** Përmbajtja renderohet me `react-markdown`, pa aktivizuar HTML të papërpunuar ose `dangerouslySetInnerHTML`.

- **Kërkimi:** Filtrimi sipas titullit bëhet në frontend, pasi numri i shënimeve është i vogël. Për dataset-e më të mëdha, kërkimi në server dhe pagination do të ishin më të përshtatshme.

- **Veprimet masive:** Restaurimi dhe fshirja masive përdorin endpoint-et individuale ekzistuese. Kjo shmang shtimin e endpoint-eve të panevojshme, por veprimet nuk janë atomike. Dështimet e pjesshme trajtohen dhe shënimet që dështojnë mund të riprovohen.

- **Ndryshimet e paruajtura:** Titulli dhe përmbajtja krahasohen me versionin e fundit të ruajtur me sukses. Përdoruesi paralajmërohet përpara largimit, ndërsa anulimi i navigimit ruan ndryshimet.

- **Autentikimi:** Mekanizmi `X-User-Id` është ruajtur sipas kërkesave të detyrës. Ky është autentikim i simuluar dhe nuk është i përshtatshëm për një aplikacion në production.

## 5. Veçoritë opsionale të implementuara

- Zgjedhja e disa shënimeve në kosh, me restaurim dhe fshirje masive, konfirmim dhe trajtim të dështimeve të pjesshme.
- Paralajmërim për ndryshimet e paruajtura gjatë navigimit, ndërrimit të përdoruesit dhe largimit nga faqja.
- Teste të frontend-it me Vitest dhe React Testing Library.

## 6. Testimi

### Backend

Testet përdorin `node:test` dhe një databazë reale PostgreSQL. Ato krijojnë dhe pastrojnë të dhëna të përkohshme pa modifikuar ose fshirë shënimet origjinale të seed-it.

```bash
cd backend
npm test
```

Backend-i mbulon autentikimin e simuluar, autorizimin, validimin, error handling, editimin, dukshmërinë e shënimeve, restaurimin dhe fshirjen përfundimtare.

Rekomandohet përdorimi i një databaze të veçantë për testim, të inicializuar me skemën dhe seed-in përkatës, duke konfiguruar `DATABASE_URL`.

### Frontend

```bash
cd frontend
npm test
```

Për testim në watch mode:

```bash
npm run test:watch
```

Testet simulojnë kërkesat HTTP dhe nuk kërkojnë backend ose databazë aktive. Ato mbulojnë listat, kërkimin, ndërrimin e përdoruesit, lejet, editimin, Markdown-in, ndryshimet e paruajtura, veprimet në kosh dhe error states.

### Production build

```bash
cd frontend
npm run build
npm run preview
```

Backend-i duhet të vazhdojë të jetë aktiv për testimin e aplikacionit në preview.

### Rezultatet e testimit

| Kontrolli | Rezultati |
|---|---|
| Backend tests | 110 teste kaluan |
| Frontend tests | 34 teste kaluan |
| Production build | Përfundoi me sukses |
| Instalimi nga një kopje e pastër | Përfundoi me sukses |
| npm audit | 0 cenueshmëri të raportuara |
| Responsive design | Verifikuar në 1440px dhe 375px |
| Browser testing | Verifikuar në Chromium |

Janë kontrolluar të pesë përdoruesit, lejet e aksesit, numëruesit, navigimi, refresh, error states dhe funksionalitetet e koshit.

Testimi në shfletues nuk është kryer në pajisje fizike ose në motorë të tjerë si Safari dhe Firefox. Nuk është matur përqindja e code coverage.

## 7. Përmirësime me më shumë kohë

- Implementimi i autentikimit real me JWT ose sesione të menaxhuara në server.
- Server-side search dhe pagination për dataset-e më të mëdha.
- Endpoint-e masive transaksionale për restaurimin dhe fshirjen e shënimeve.
- Menaxhimi i konflikteve gjatë editimit të njëkohshëm të shënimeve.
- Konfigurimi i CI dhe lint, si dhe zgjerimi i testeve E2E dhe accessibility.
