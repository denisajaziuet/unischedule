/* fitness.js — funksioni objektiv me ndarje të plotë të shkeljeve (pikat 3, 4).
   Kthen jo vetëm një score total, por edhe një breakdown të detajuar
   që përdoret për tabelat dhe grafikat e diplomës. */
const { PESHAT_PARAZGJEDHURA, PIKE_BAZE } = require("./weights");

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

module.exports = {
  vlereso, numeroKonflikteResource, numeroShkeljeKapaciteti,
  numeroShkeljeTipiSalles, numeroShkeljeDisponueshmerie,
  numeroShkeljePreferencash, numeroBoshlleqe,
};
