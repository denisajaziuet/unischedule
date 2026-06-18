/* core-bundle.js — i gjeneruar automatikisht nga core/. Mos e modifiko këtu. */
(function(global){

// ===== weights.js =====
/* weights.js — pesha të konfigurueshme për funksionin objektiv (pika 4).
   Kufizimet e rënda kanë peshë shumë më të madhe se ato të buta. */
const PESHAT_PARAZGJEDHURA = {
  // Kufizime të rënda
  LECTURER_CONFLICT: 1000,
  ROOM_CONFLICT: 1000,
  GROUP_CONFLICT: 1000,
  CAPACITY: 500,
  ROOM_TYPE: 500,
  AVAILABILITY: 800,
  // Kufizime të buta
  PREFERENCE: 20,
  GAP: 10,
  BALANCE: 15,
  DAILY_LOAD: 12,
};

// Baza nga e cila zbritet (pikët maksimale teorike)
const PIKE_BAZE = 100000;




// ===== models.js =====
/* models.js — modelet bërthamë të sistemit. */

// Një caktim i vetëm: një seancë e një lënde në sallë+brez.
class Caktimi {
  constructor(lendaId, pedagogId, sallaId, brezId, grupId) {
    this.lendaId = lendaId;
    this.pedagogId = pedagogId;
    this.sallaId = sallaId;
    this.brezId = brezId;
    this.grupId = grupId;
  }
}

// Një zgjidhje e plotë: varg caktimesh + metrika të ruajtura.
class Zgjidhja {
  constructor(caktimet) {
    this.caktimet = caktimet;
    this.score = null;       // pikët totale
    this.breakdown = null;   // ndarja e detajuar e shkeljeve
  }
}

const klononCaktimin = c =>
  new Caktimi(c.lendaId, c.pedagogId, c.sallaId, c.brezId, c.grupId);

function klononZgjidhjen(z) {
  const e = new Zgjidhja(z.caktimet.map(klononCaktimin));
  e.score = z.score;
  e.breakdown = z.breakdown ? { ...z.breakdown } : null;
  return e;
}




// ===== fitness.js =====
/* fitness.js — funksioni objektiv me ndarje të plotë të shkeljeve (pikat 3, 4).
   Kthen jo vetëm një score total, por edhe një breakdown të detajuar
   që përdoret për tabelat dhe grafikat e diplomës. */


// ---- Numërues konfliktesh burimi (pedagog/sallë/grup në të njëjtin brez) ----
function numeroKonflikteResource(zgjidhja, fusha) {
  const sipasBrezit = {};
  let konflikte = 0;
  for (const c of zgjidhja.caktimet) {
    const celes = c.brezId + "_" + c[fusha];
    sipasBrezit[celes] = (sipasBrezit[celes] || 0) + 1;
  }
  for (const k in sipasBrezit) if (sipasBrezit[k] > 1) konflikte += sipasBrezit[k] - 1;
  return konflikte;
}

// ---- Kapaciteti: salla më e vogël se numri i studenteve ----
function numeroShkeljeKapaciteti(zgjidhja, ctx) {
  let v = 0;
  for (const c of zgjidhja.caktimet) {
    const salla = ctx.sallat[c.sallaId], grupi = ctx.grupet[c.grupId];
    if (salla && grupi && grupi.numriStudenteve > salla.kapaciteti) v++;
  }
  return v;
}

// ---- Tipi i sallës: lënda që kërkon laborator duhet në laborator ----
function numeroShkeljeTipiSalles(zgjidhja, ctx) {
  let v = 0;
  for (const c of zgjidhja.caktimet) {
    const lenda = ctx.lendet[c.lendaId], salla = ctx.sallat[c.sallaId];
    if (lenda && salla && lenda.kerkonLabor && !salla.eshteLabor) v++;
  }
  return v;
}

// ---- Disponueshmëria: pedagogu i caktuar në një brez të padisponueshëm ----
function numeroShkeljeDisponueshmerie(zgjidhja, ctx) {
  let v = 0;
  for (const c of zgjidhja.caktimet) {
    const disp = ctx.disponueshmeria[c.pedagogId];
    // disp = lista e brezave TË DISPONUESHME; nëse ekziston dhe brezi s’është aty -> shkelje
    if (disp && disp.length && !disp.includes(c.brezId)) v++;
  }
  return v;
}

// ---- Preferencat (të buta): brezat që pedagogu parapëlqen t’i shmangë ----
function numeroShkeljePreferencash(zgjidhja, ctx) {
  let v = 0;
  for (const c of zgjidhja.caktimet) {
    const pref = ctx.preferencatShmangur[c.pedagogId];
    if (pref && pref.includes(c.brezId)) v++;
  }
  return v;
}

// ---- Boshllëqet (të buta): hendëqe të gjata në orarin ditor të grupit ----
function numeroBoshlleqe(zgjidhja, ctx) {
  const sipasGrupDite = {};
  for (const c of zgjidhja.caktimet) {
    const brez = ctx.brezat[c.brezId];
    if (!brez) continue;
    const k = c.grupId + "_" + brez.dita;
    (sipasGrupDite[k] = sipasGrupDite[k] || []).push(brez.indeks);
  }
  let boshlleqe = 0;
  for (const k in sipasGrupDite) {
    const idx = sipasGrupDite[k].sort((a, b) => a - b);
    for (let i = 1; i < idx.length; i++) {
      const hend = idx[i] - idx[i - 1] - 1;
      if (hend > 0) boshlleqe += hend;
    }
  }
  return boshlleqe;
}

// ---- Balanca (të buta): shpërndarje e çekuilibruar gjatë javës për grupin ----
function penaliteti_Balances(zgjidhja, ctx) {
  const sipasGrupDite = {};
  for (const c of zgjidhja.caktimet) {
    const brez = ctx.brezat[c.brezId];
    if (!brez) continue;
    const k = c.grupId + "_" + brez.dita;
    sipasGrupDite[k] = (sipasGrupDite[k] || 0) + 1;
  }
  // grupo sipas grupit; mat devijimin midis ditëve
  const sipasGrupit = {};
  for (const k in sipasGrupDite) {
    const grup = k.split("_")[0];
    (sipasGrupit[grup] = sipasGrupit[grup] || []).push(sipasGrupDite[k]);
  }
  let pen = 0;
  for (const g in sipasGrupit) {
    const v = sipasGrupit[g];
    const mes = v.reduce((a, b) => a + b, 0) / v.length;
    pen += v.reduce((a, b) => a + Math.abs(b - mes), 0);
  }
  return Math.round(pen);
}

// ---- Ngarkesa ditore (të buta): ditë shumë të ngarkuara për grupin ----
function penaliteti_NgarkesesDitore(zgjidhja, ctx, maxPerDite = 4) {
  const sipasGrupDite = {};
  for (const c of zgjidhja.caktimet) {
    const brez = ctx.brezat[c.brezId];
    if (!brez) continue;
    const k = c.grupId + "_" + brez.dita;
    sipasGrupDite[k] = (sipasGrupDite[k] || 0) + 1;
  }
  let pen = 0;
  for (const k in sipasGrupDite) if (sipasGrupDite[k] > maxPerDite) pen += sipasGrupDite[k] - maxPerDite;
  return pen;
}

/* Funksioni kryesor: kthen { score, breakdown } me ndarjen e plotë. */
function vlereso(zgjidhja, ctx, pesha = PESHAT_PARAZGJEDHURA) {
  const lecturerConflicts = numeroKonflikteResource(zgjidhja, "pedagogId");
  const roomConflicts     = numeroKonflikteResource(zgjidhja, "sallaId");
  const groupConflicts    = numeroKonflikteResource(zgjidhja, "grupId");
  const capacityViolations     = numeroShkeljeKapaciteti(zgjidhja, ctx);
  const roomTypeViolations     = numeroShkeljeTipiSalles(zgjidhja, ctx);
  const availabilityViolations = numeroShkeljeDisponueshmerie(zgjidhja, ctx);
  const preferences   = numeroShkeljePreferencash(zgjidhja, ctx);
  const gaps          = numeroBoshlleqe(zgjidhja, ctx);
  const balance       = penaliteti_Balances(zgjidhja, ctx);
  const dailyLoad     = penaliteti_NgarkesesDitore(zgjidhja, ctx);

  const hardConflicts = lecturerConflicts + roomConflicts + groupConflicts
                      + capacityViolations + roomTypeViolations + availabilityViolations;
  const softViolations = preferences + gaps + balance + dailyLoad;

  const penalitet =
      lecturerConflicts     * pesha.LECTURER_CONFLICT
    + roomConflicts         * pesha.ROOM_CONFLICT
    + groupConflicts        * pesha.GROUP_CONFLICT
    + capacityViolations    * pesha.CAPACITY
    + roomTypeViolations    * pesha.ROOM_TYPE
    + availabilityViolations* pesha.AVAILABILITY
    + preferences           * pesha.PREFERENCE
    + gaps                  * pesha.GAP
    + balance               * pesha.BALANCE
    + dailyLoad             * pesha.DAILY_LOAD;

  const score = Math.max(0, PIKE_BAZE - penalitet);
  const breakdown = {
    hardConflicts, softViolations,
    lecturerConflicts, roomConflicts, groupConflicts,
    capacityViolations, roomTypeViolations, availabilityViolations,
    preferences, gaps, balance, dailyLoad,
    penalitet, score,
  };
  zgjidhja.score = score;
  zgjidhja.breakdown = breakdown;
  return { score, breakdown };
}




// ===== genetic.js =====
/* genetic.js — operatorët gjenetikë. */


const rnd = arr => arr[Math.floor(Math.random() * arr.length)];

// Popullatë fillestare e rastësishme por e strukturuar.
function gjeneroPopullateFillestare(madhesia, b) {
  const pop = [];
  for (let i = 0; i < madhesia; i++) {
    const caktimet = b.lendet.map(l =>
      new Caktimi(l.id, l.pedagogId, rnd(b.sallat).id, rnd(b.brezat).id, l.grupId));
    pop.push(new Zgjidhja(caktimet));
  }
  return pop;
}

// Seleksionim me turne.
function seleksiono(pop, k = 3) {
  let best = rnd(pop);
  for (let i = 1; i < k; i++) { const c = rnd(pop); if (c.score > best.score) best = c; }
  return best;
}

// Kryqëzim një-pikësh.
function kryqezo(p1, p2, norma) {
  if (Math.random() > norma) return klononZgjidhjen(p1);
  const pika = Math.floor(Math.random() * p1.caktimet.length);
  return new Zgjidhja([
    ...p1.caktimet.slice(0, pika).map(klononCaktimin),
    ...p2.caktimet.slice(pika).map(klononCaktimin),
  ]);
}

// Mutacion: zhvendos disa caktime në sallë/brez të tjerë.
function mutacion(z, norma, b) {
  for (const c of z.caktimet) if (Math.random() < norma) {
    c.sallaId = rnd(b.sallat).id;
    c.brezId = rnd(b.brezat).id;
  }
  z.score = null; z.breakdown = null;
  return z;
}




// ===== annealing.js =====
/* annealing.js — ftohja e simuluar. */




function gjeneroFqinj(z, b) {
  const f = klononZgjidhjen(z);
  const i = Math.floor(Math.random() * f.caktimet.length);
  f.caktimet[i].sallaId = rnd(b.sallat).id;
  f.caktimet[i].brezId = rnd(b.brezat).id;
  f.score = null; f.breakdown = null;
  return f;
}

// Rafinim lokal me kriterin probabilist të pranimit.
// Ruan më të mirën e parë ndonjëherë (best-so-far) dhe nuk pranon
// rritje të konflikteve të rënda, që të mos humbë fitimet e fazës gjenetike.
function ftohjeSimuluar(z, t0, ftohja, ctx, b, pesha, onStep) {
  let akt = klononZgjidhjen(z);
  let eAkt = vlereso(akt, ctx, pesha).score;
  let mira = klononZgjidhjen(akt);
  let eMira = eAkt;
  let t = t0;
  while (t > 1) {
    const fq = gjeneroFqinj(akt, b);
    const vfq = vlereso(fq, ctx, pesha);
    const d = vfq.score - eAkt; // score më i lartë = më mirë
    // mos prano një fqinj që rrit konfliktet e rënda mbi gjendjen aktuale
    const rritKonflikte = vfq.breakdown.hardConflicts > akt.breakdown.hardConflicts;
    if (!rritKonflikte && (d > 0 || Math.random() < Math.exp(d / t))) {
      akt = fq; eAkt = vfq.score;
      if (eAkt > eMira) { mira = klononZgjidhjen(akt); eMira = eAkt; }
    }
    t *= ftohja;
    if (onStep) onStep(mira, eMira);
  }
  return mira; // kthe më të mirën e parë ndonjëherë
}




// ===== methods.js =====
/* methods.js — katër metodat e optimizimit (pika 5).
   Të gjitha kthejnë të njëjtën strukturë rezultati:
   { zgjidhja, score, breakdown, generationLogs[], durationMs, method } */






const KONFIG = {
  madhesia: 50, brezatMax: 120, elita: 4,
  normaKryqezimit: 0.85, normaMutacionit: 0.06,
  tempFillestare: 800, normaFtohjes: 0.95,
};

function tani() {
  return (typeof performance !== "undefined" && performance.now)
    ? performance.now() : Date.now();
}

// ---- 1. Random: caktim plotësisht i rastësishëm ----
function randomScheduler(b, ctx, pesha = PESHAT_PARAZGJEDHURA) {
  const t0 = tani();
  const z = gjeneroPopullateFillestare(1, b)[0];
  vlereso(z, ctx, pesha);
  return { zgjidhja: z, score: z.score, breakdown: z.breakdown,
           generationLogs: [], durationMs: Math.round(tani() - t0), method: "random" };
}

// ---- 2. Greedy: vendos secilën lëndë në pozicionin më të mirë të lirë ----
function greedyScheduler(b, ctx, pesha = PESHAT_PARAZGJEDHURA) {
  const t0 = tani();
  const caktimet = [];
  const zenaPedagog = new Set(), zenaSalle = new Set(), zenaGrup = new Set();
  for (const l of b.lendet) {
    let mIra = null, mScore = -Infinity;
    for (const s of b.sallat) for (const br of b.brezat) {
      const kP = br.id + "_" + l.pedagogId, kS = br.id + "_" + s.id, kG = br.id + "_" + l.grupId;
      let pen = 0;
      if (zenaPedagog.has(kP)) pen += 1000;
      if (zenaSalle.has(kS)) pen += 1000;
      if (zenaGrup.has(kG)) pen += 1000;
      const grupi = ctx.grupet[l.grupId];
      if (grupi && grupi.numriStudenteve > s.kapaciteti) pen += 500;
      const disp = ctx.disponueshmeria[l.pedagogId];
      if (disp && disp.length && !disp.includes(br.id)) pen += 800;
      const sc = -pen;
      if (sc > mScore) { mScore = sc; mIra = { sallaId: s.id, brezId: br.id }; }
    }
    caktimet.push(new Caktimi(l.id, l.pedagogId, mIra.sallaId, mIra.brezId, l.grupId));
    zenaPedagog.add(mIra.brezId + "_" + l.pedagogId);
    zenaSalle.add(mIra.brezId + "_" + mIra.sallaId);
    zenaGrup.add(mIra.brezId + "_" + l.grupId);
  }
  const z = new Zgjidhja(caktimet);
  vlereso(z, ctx, pesha);
  return { zgjidhja: z, score: z.score, breakdown: z.breakdown,
           generationLogs: [], durationMs: Math.round(tani() - t0), method: "greedy" };
}

// ---- Bërthama GA e përbashkët ----
function _ekzekutoGA(b, ctx, pesha, konfig, logs) {
  let pop = gjeneroPopullateFillestare(konfig.madhesia, b);
  pop.forEach(z => vlereso(z, ctx, pesha));
  pop.sort((a, c) => c.score - a.score);
  for (let brezi = 1; brezi <= konfig.brezatMax; brezi++) {
    const teRinj = pop.slice(0, konfig.elita).map(klononZgjidhjen);
    while (teRinj.length < konfig.madhesia) {
      let f = kryqezo(seleksiono(pop), seleksiono(pop), konfig.normaKryqezimit);
      f = mutacion(f, konfig.normaMutacionit, b);
      teRinj.push(f);
    }
    pop = teRinj;
    pop.forEach(z => vlereso(z, ctx, pesha));
    pop.sort((a, c) => c.score - a.score);
    const mes = Math.round(pop.reduce((a, z) => a + z.score, 0) / pop.length);
    logs.push({ generation: brezi, best_score: pop[0].score, average_score: mes,
                hard_conflicts: pop[0].breakdown.hardConflicts,
                soft_violations: pop[0].breakdown.softViolations });
  }
  return pop[0];
}

// ---- 3. GA only ----
function geneticOnlyOptimizer(b, ctx, pesha = PESHAT_PARAZGJEDHURA, konfig = KONFIG) {
  const t0 = tani();
  const logs = [];
  const best = _ekzekutoGA(b, ctx, pesha, konfig, logs);
  vlereso(best, ctx, pesha);
  return { zgjidhja: best, score: best.score, breakdown: best.breakdown,
           generationLogs: logs, durationMs: Math.round(tani() - t0), method: "ga" };
}

// ---- 4. Hybrid GA-SA ----
function hybridGASAOptimizer(b, ctx, pesha = PESHAT_PARAZGJEDHURA, konfig = KONFIG) {
  const t0 = tani();
  const logs = [];
  let best = _ekzekutoGA(b, ctx, pesha, konfig, logs);
  // Faza e ftohjes së simuluar mbi më të mirën
  best = ftohjeSimuluar(best, konfig.tempFillestare, konfig.normaFtohjes, ctx, b, pesha, null);
  vlereso(best, ctx, pesha);
  logs.push({ generation: konfig.brezatMax + 1, best_score: best.score,
              average_score: best.score, hard_conflicts: best.breakdown.hardConflicts,
              soft_violations: best.breakdown.softViolations, faza: "ftohje" });
  return { zgjidhja: best, score: best.score, breakdown: best.breakdown,
           generationLogs: logs, durationMs: Math.round(tani() - t0), method: "ga-sa" };
}

const METODAT = {
  random: randomScheduler, greedy: greedyScheduler,
  ga: geneticOnlyOptimizer, "ga-sa": hybridGASAOptimizer,
};




// ===== seedgen.js =====
/* seedgen.js — gjenerues të dhënash për instanca small/medium/large (pika 8).
   Krijon të dhëna me preferenca, kapacitete dhe konflikte reale. */

const DITET = ["Hënë", "Martë", "Mërkurë", "Enjte", "Premte"];

function gjeneroBrezat(n) {
  const oraret = ["08:00", "09:30", "11:00", "12:30", "14:00", "15:30", "17:00"];
  const brezat = [];
  let idx = 0;
  for (let d = 0; d < DITET.length && brezat.length < n; d++) {
    for (let o = 0; o < oraret.length && brezat.length < n; o++) {
      brezat.push({ id: brezat.length + 1, dita: DITET[d], ora: oraret[o], indeks: idx++ });
    }
    idx = 0; // indeksi rinis brenda ditës
  }
  // rinumëro indeksin brenda ditës saktë
  const perDite = {};
  for (const b of brezat) { perDite[b.dita] = (perDite[b.dita] || 0); b.indeks = perDite[b.dita]++; }
  return brezat;
}

function gjeneroInstance(cfg) {
  const { nLende, nPedagog, nSalla, nGrupe, nBreza, emri } = cfg;
  const pedagoget = Array.from({ length: nPedagog }, (_, i) =>
    ({ id: i + 1, emri: `Pedagog ${i + 1}`, roli: "pedagog" }));
  const sallat = Array.from({ length: nSalla }, (_, i) => ({
    id: i + 1, emri: `Salla ${String.fromCharCode(65 + (i % 26))}${i >= 26 ? Math.floor(i/26) : ""}`,
    kapaciteti: [25, 30, 40, 50, 60, 80][i % 6],
    eshteLabor: i % 4 === 0, // çdo e katërta është laborator
  }));
  const grupet = Array.from({ length: nGrupe }, (_, i) => ({
    id: i + 1, emri: `Grupi ${i + 1}`, programi: ["Informatikë", "Ekonomik", "Inxhinieri"][i % 3],
    viti: (i % 3) + 1, numriStudenteve: 20 + (i * 7) % 55,
  }));
  const brezat = gjeneroBrezat(nBreza);
  const lendet = Array.from({ length: nLende }, (_, i) => ({
    id: i + 1, emri: `Lënda ${i + 1}`, kodi: `L${100 + i}`,
    pedagogId: (i % nPedagog) + 1, grupId: (i % nGrupe) + 1,
    kerkonLabor: i % 5 === 0, // çdo e pesta kërkon laborator
  }));
  // disponueshmëria: secili pedagog disponon ~75% të brezave
  const disponueshmeria = {};
  const preferencatShmangur = {};
  for (const p of pedagoget) {
    const disp = brezat.filter(() => Math.random() < 0.75).map(b => b.id);
    disponueshmeria[p.id] = disp.length ? disp : brezat.map(b => b.id);
    // preferon t’i shmangë 2 breza të rastësishëm
    preferencatShmangur[p.id] = brezat.filter(() => Math.random() < 0.15).map(b => b.id);
  }
  return { emri, pedagoget, sallat, grupet, brezat, lendet, disponueshmeria, preferencatShmangur };
}

const INSTANCAT = {
  small:  { emri: "small",  nLende: 20,  nPedagog: 8,  nSalla: 5,  nGrupe: 6,  nBreza: 25 },
  medium: { emri: "medium", nLende: 50,  nPedagog: 20, nSalla: 12, nGrupe: 15, nBreza: 35 },
  large:  { emri: "large",  nLende: 100, nPedagog: 35, nSalla: 20, nGrupe: 30, nBreza: 35 },
};

// Ndërton kontekstin (ctx) e indeksuar që fitness pret.
function ndertoContext(inst) {
  const idx = (arr) => Object.fromEntries(arr.map(x => [x.id, x]));
  return {
    lendet: idx(inst.lendet), sallat: idx(inst.sallat),
    grupet: idx(inst.grupet), brezat: idx(inst.brezat),
    pedagoget: idx(inst.pedagoget),
    disponueshmeria: inst.disponueshmeria,
    preferencatShmangur: inst.preferencatShmangur,
  };
}
function ndertoBurimet(inst) {
  return { lendet: inst.lendet, sallat: inst.sallat, brezat: inst.brezat, grupet: inst.grupet };
}

function krijoInstance(emri) {
  const inst = gjeneroInstance(INSTANCAT[emri]);
  return { inst, ctx: ndertoContext(inst), burimet: ndertoBurimet(inst) };
}




global.UniCore = { Caktimi, Zgjidhja, vlereso, METODAT, KONFIG, PESHAT_PARAZGJEDHURA, krijoInstance, INSTANCAT, gjeneroPopullateFillestare, _ekzekutoGA };
})(typeof window!=='undefined'?window:globalThis);
