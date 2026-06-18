/* njesi.test.js — teste unitare për fitness, genetic, annealing (pika 13) */
const { Caktimi, Zgjidhja } = require("../core/models");
const fit = require("../core/fitness");
const { vlereso } = fit;
const { kryqezo, mutacion, gjeneroPopullateFillestare } = require("../core/genetic");
const { krijoInstance } = require("../core/seedgen");

function ctxTest() {
  return {
    lendet: { 1:{id:1,kerkonLabor:false}, 2:{id:2,kerkonLabor:true} },
    sallat: { 1:{id:1,kapaciteti:50,eshteLabor:false}, 2:{id:2,kapaciteti:20,eshteLabor:true} },
    grupet: { 1:{id:1,numriStudenteve:30}, 2:{id:2,numriStudenteve:45} },
    brezat: { 1:{id:1,dita:"Hënë",indeks:0}, 2:{id:2,dita:"Hënë",indeks:1}, 3:{id:3,dita:"Hënë",indeks:2} },
    disponueshmeria: { 5:[1,2] }, preferencatShmangur: { 7:[3] },
  };
}

const T = [];
const test = (emri, fn) => T.push({ emri, fn });
function eq(a,b,msg){ if(a!==b) throw new Error(`${msg||""}: pritej ${b}, u mor ${a}`); }
function ok(c,msg){ if(!c) throw new Error(msg||"pritej e vërtetë"); }

// ---- fitness ----
test("konflikt pedagogu zbulohet", () => {
  const z = new Zgjidhja([ new Caktimi(1,5,1,3,1), new Caktimi(2,5,2,3,2) ]);
  eq(fit.numeroKonflikteResource(z,"pedagogId"), 1, "konflikt pedagogu");
});
test("konflikt salle zbulohet", () => {
  const z = new Zgjidhja([ new Caktimi(1,5,1,3,1), new Caktimi(2,6,1,3,2) ]);
  eq(fit.numeroKonflikteResource(z,"sallaId"), 1, "konflikt salle");
});
test("konflikt grupi zbulohet", () => {
  const z = new Zgjidhja([ new Caktimi(1,5,1,3,1), new Caktimi(2,6,2,3,1) ]);
  eq(fit.numeroKonflikteResource(z,"grupId"), 1, "konflikt grupi");
});
test("shkelje kapaciteti zbulohet", () => {
  const z = new Zgjidhja([ new Caktimi(1,5,2,1,2) ]); // grupi 2 (45) > salla 2 (20)
  eq(fit.numeroShkeljeKapaciteti(z, ctxTest()), 1, "kapacitet");
});
test("shkelje tipi salle (labor) zbulohet", () => {
  const z = new Zgjidhja([ new Caktimi(2,5,1,1,1) ]); // lenda 2 kërkon labor, salla 1 jo
  eq(fit.numeroShkeljeTipiSalles(z, ctxTest()), 1, "tipi salle");
});
test("shkelje disponueshmerie zbulohet", () => {
  const z = new Zgjidhja([ new Caktimi(1,5,1,3,1) ]); // pedagogu 5 dispon 1,2 jo 3
  eq(fit.numeroShkeljeDisponueshmerie(z, ctxTest()), 1, "disponueshmëri");
});
test("orari i paster ka 0 konflikte te renda", () => {
  const z = new Zgjidhja([ new Caktimi(1,5,1,1,1), new Caktimi(2,7,2,2,2) ]);
  const ctx = ctxTest();
  const { breakdown } = vlereso(z, ctx);
  // pedagogu 5 dispon brez 1 OK; lenda2 kërkon labor->salla2 labor OK; grupi2(45)>salla2(20) kap 1
  eq(breakdown.lecturerConflicts, 0, "pa konflikt pedagogu");
  eq(breakdown.roomConflicts, 0, "pa konflikt salle");
});
test("score zbret me shkelje", () => {
  const ctx = ctxTest();
  const paster = new Zgjidhja([ new Caktimi(1,5,1,1,1) ]);
  const keq = new Zgjidhja([ new Caktimi(1,5,1,3,1), new Caktimi(2,5,1,3,1) ]);
  const sP = vlereso(paster, ctx).score, sK = vlereso(keq, ctx).score;
  ok(sP > sK, "orari i pastër duhet të ketë score më të lartë");
});
test("breakdown permban te gjitha celesat", () => {
  const { breakdown } = vlereso(new Zgjidhja([new Caktimi(1,5,1,1,1)]), ctxTest());
  for (const k of ["hardConflicts","softViolations","lecturerConflicts","roomConflicts",
    "groupConflicts","capacityViolations","roomTypeViolations","availabilityViolations",
    "preferences","gaps","balance","dailyLoad"]) ok(k in breakdown, "mungon "+k);
});

// ---- genetic ----
test("kryqezimi ruan numrin e caktimeve", () => {
  const { burimet } = krijoInstance("small");
  const pop = gjeneroPopullateFillestare(2, burimet);
  const f = kryqezo(pop[0], pop[1], 1.0);
  eq(f.caktimet.length, pop[0].caktimet.length, "gjatësia e pasardhësit");
});
test("mutacioni e rivlefteson (score=null)", () => {
  const { burimet } = krijoInstance("small");
  const z = gjeneroPopullateFillestare(1, burimet)[0];
  z.score = 999;
  mutacion(z, 1.0, burimet);
  eq(z.score, null, "mutacioni reseton score");
});

// ---- annealing / methods integration ----
test("GA-SA redukton konfliktet ne small", () => {
  const { METODAT } = require("../core/methods");
  const { ctx, burimet } = krijoInstance("small");
  const r = METODAT["ga-sa"](burimet, ctx);
  ok(r.breakdown.hardConflicts <= 2, "GA-SA duhet të reduktojë konfliktet (u mor "+r.breakdown.hardConflicts+")");
});

// ---- runner ----
let kaluan=0, deshtuan=0;
console.log("== Teste Unitare ==");
for (const t of T) {
  try { t.fn(); console.log("  ✓", t.emri); kaluan++; }
  catch(e){ console.log("  ✗", t.emri, "—", e.message); deshtuan++; }
}
console.log(`\n${kaluan} kaluan, ${deshtuan} dështuan`);
process.exitCode = deshtuan>0 ? 1 : 0;
