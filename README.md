# UniSchedule

**Sistem web me optimizim metaheuristik për menaxhimin inteligjent të orarit të mësimdhënies në institucionet e arsimit të lartë.**

Punim diplome — Master i Shkencave në Informatikë Ekonomike, Universiteti Europian i Tiranës (UET).
Autor: **Denis Ajazi** · Udhëheqëse shkencore: MSc. Anxhela Ferhataj.

---

## Demo live

Versioni demonstrues ekzekutohet tërësisht në shfletues përmes GitHub Pages:
**(https://denisajaziuet.github.io/unischedule/)**

Demoja lejon: zgjedhjen e instancës (small/medium/large), zgjedhjen e metodës (Random/Greedy/GA/GA-SA), konfigurimin e peshave të funksionit objektiv, editimin manual të caktimeve, eksportin CSV dhe një dashboard analitik me tre grafikë.

## Përmbledhje

Ndërtimi i orarit akademik është problem optimizimi kombinatorial NP-i vështirë. UniSchedule e zgjidh përmes një motori hibrid që ndërthur një **Algoritëm Gjenetik** (kërkim global) me **Ftohjen e Simuluar** (rafinim lokal), duke minimizuar konfliktet e rënda dhe shkeljet e buta.

## Arkitektura

Sistemi ndjek një arkitekturë tre-shtresore me një **bërthamë të përbashkët optimizimi** (`core/`) që përdoret njësoj nga backend-i (Node.js) dhe nga demoja në shfletues.

```
unischedule/
├── core/                  → Bërthama e optimizimit (e ndarë nga I/O)
│   ├── weights.js         → Peshat e konfigurueshme të funksionit objektiv
│   ├── models.js          → Caktimi, Zgjidhja
│   ├── fitness.js         → Funksioni objektiv me breakdown të plotë
│   ├── genetic.js         → Operatorët gjenetikë (seleksionim, kryqëzim, mutacion)
│   ├── annealing.js       → Ftohja e simuluar
│   ├── methods.js         → 4 metodat: random, greedy, GA, hybrid GA-SA
│   └── seedgen.js         → Gjenerues instancash small/medium/large
├── src/backend/           → Aplikacioni Express + MySQL
│   ├── db.js              → Pool MySQL + transaksione
│   ├── auth.js            → Autentikim JWT me role
│   ├── crud.js            → CRUD gjenerik për entitetet
│   ├── optimization_service.js  → Ngarkim nga DB, ekzekutim, logim runi
│   ├── import_csv.js      → Import CSV me validim
│   ├── export_csv.js      → Eksport CSV i orarit
│   └── server.js          → Serveri + 38 endpoint-e
├── db/
│   ├── skema.sql          → 15 tabela me foreign keys
│   └── seed.js            → Mbush DB me të dhëna + përdorues
├── docs/                  → Demo live (GitHub Pages)
│   ├── index.html, stil.css, app.js
│   └── core-bundle.js     → bërthama e paketuar për shfletuesin
├── scripts/
│   ├── build-bundle.js    → Rigjeneron core-bundle.js nga core/
│   └── benchmark.js       → Krahason 4 metodat × 3 instanca
└── test/
    ├── njesi.test.js      → 12 teste unitare
    └── integrim.test.js   → 8 teste integrimi
```

## Modeli i të dhënave

Skema (`db/skema.sql`) përmban 14 entitete: `semesters`, `programs`, `lecturers`, `rooms`, `student_groups`, `timeslots`, `courses`, `lecturer_availability`, `course_requirements`, `schedule_assignments`, `optimization_runs`, `optimization_generation_logs`, `optimization_metrics`, `users` + `roles`. Të gjitha lidhjet zbatohen me foreign keys.

## Funksioni objektiv

Cilësia e një orari matet si `score = max(0, PIKE_BAZE − penalitet)`, ku penaliteti është shuma e peshuar e shkeljeve. Peshat (`core/weights.js`) janë të konfigurueshme dhe ruhen në `optimization_runs.weights_json`:

| Kufizim | Lloji | Peshë e parazgjedhur |
|---------|-------|----------------------|
| Konflikt pedagogu | i rëndë | 1000 |
| Konflikt salle | i rëndë | 1000 |
| Konflikt grupi | i rëndë | 1000 |
| Disponueshmëri | i rëndë | 800 |
| Kapacitet | i rëndë | 500 |
| Tip salle (labor) | i rëndë | 500 |
| Preferencë | i butë | 20 |
| Balancë javore | i butë | 15 |
| Ngarkesë ditore | i butë | 12 |
| Boshllëk | i butë | 10 |

Funksioni kthen edhe një **breakdown** të plotë: `hardConflicts`, `softViolations`, `lecturerConflicts`, `roomConflicts`, `groupConflicts`, `capacityViolations`, `roomTypeViolations`, `availabilityViolations`, `preferences`, `gaps`, `balance`, `dailyLoad`.

## Parametrat e algoritmit (parazgjedhje)

Madhësia e popullatës 50 · Brezat 120 · Elita 4 · Norma e kryqëzimit 0.85 · Norma e mutacionit 0.06 · Temperatura fillestare 800 · Norma e ftohjes 0.95.

## Rolet (autentikim)

Katër role: `admin` (gjithçka), `sekretari` (të dhëna + gjenerim), `pedagog` (disponueshmëri + lexim), `viewer` (vetëm lexim). Backend-i përdor JWT; demoja simulon rolet për qëllime demonstrimi.

## Riprodhueshmëria e eksperimenteve

Kërkon Node.js dhe MySQL.

```bash
# 1. Instalo varësitë
npm install

# 2. Krijo skemën
mysql -u root -p < db/skema.sql

# 3. Konfiguro lidhjen
export DB_HOST=127.0.0.1 DB_USER=uni DB_PASS=unipass DB_NAME=unischedule

# 4. Mbush një instancë testimi (small / medium / large)
npm run seed:medium

# 5. Nise serverin
npm start          # → http://localhost:3000

# 6. Ekzekuto benchmark-un (krahason 4 metodat × 3 instanca)
npm run benchmark  # → shkruan scripts/benchmark_results.csv

# 7. Ekzekuto testet
npm test           # → 12 unitare + 8 integrimi
```

Përdoruesit e seed-it: `admin@uet.edu.al`, `sekretari@uet.edu.al`, `pedagog@uet.edu.al`, `student@uet.edu.al` — fjalëkalimi për të gjithë: `demo1234`.

## Shembuj API

```bash
# Login → merr token
curl -X POST http://localhost:3000/api/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@uet.edu.al","password":"demo1234"}'

# Ekzekuto optimizimin (kërkon token)
curl -X POST http://localhost:3000/api/optimization/run \
  -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" \
  -d '{"semesterId":1,"method":"ga-sa"}'

# Merr historikun e gjeneratave të një runi
curl http://localhost:3000/api/optimization/runs/1 -H "Authorization: Bearer <TOKEN>"

# Eksporto orarin në CSV
curl http://localhost:3000/api/schedules/1/export.csv -H "Authorization: Bearer <TOKEN>"
```

Endpoint-e të tjera: `GET/POST/PUT/DELETE /api/{courses,lecturers,rooms,groups,timeslots,availability}`, `GET /api/metrics/:runId`, `POST /api/import/:entitet`.

## Metodat e optimizimit

| Metodë | Përshkrim |
|--------|-----------|
| `random` | Caktim plotësisht i rastësishëm (bazë krahasimi) |
| `greedy` | Heuristikë lakmitare, vendos secilën lëndë në pozicionin më të mirë të lirë |
| `ga` | Algoritëm Gjenetik i pastër |
| `ga-sa` | Hibrid: GA i ndjekur nga ftohja e simuluar |

## Licenca

MIT — shih [LICENSE](LICENSE). Përdorim i lirë për qëllime akademike.
