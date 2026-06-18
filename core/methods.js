/* methods.js — katër metodat e optimizimit (pika 5).
   Të gjitha kthejnë të njëjtën strukturë rezultati:
   { zgjidhja, score, breakdown, generationLogs[], durationMs, method } */
const { Caktimi, Zgjidhja, klononZgjidhjen } = require("./models");
const { vlereso } = require("./fitness");
const { rnd, gjeneroPopullateFillestare, seleksiono, kryqezo, mutacion } = require("./genetic");
const { ftohjeSimuluar } = require("./annealing");
const { PESHAT_PARAZGJEDHURA } = require("./weights");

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

module.exports = { KONFIG, randomScheduler, greedyScheduler,
  geneticOnlyOptimizer, hybridGASAOptimizer, METODAT, _ekzekutoGA };
