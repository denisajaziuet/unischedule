// optimization_service.js — ngarkon të dhënat nga DB, ekzekuton metodën, logon run-in (pikat 5,6,12)
const db = require("./db");
const { METODAT, KONFIG } = require("../../core/methods");
const { vlereso } = require("../../core/fitness");
const { gjeneroPopullateFillestare } = require("../../core/genetic");
const { PESHAT_PARAZGJEDHURA } = require("../../core/weights");

// Ndërton burimet + kontekstin nga të dhënat e një semestri.
async function ngarkoSemestrin(semesterId) {
  const lendet = await db.query("SELECT * FROM courses WHERE semester_id = ?", [semesterId]);
  const sallat = await db.query("SELECT * FROM rooms");
  const grupet = await db.query("SELECT * FROM student_groups WHERE semester_id = ?", [semesterId]);
  const brezat = await db.query("SELECT * FROM timeslots ORDER BY id");
  const disp = await db.query(
    "SELECT * FROM lecturer_availability WHERE semester_id = ?", [semesterId]);

  const burimet = {
    lendet: lendet.map(l => ({ id: l.id, pedagogId: l.lecturer_id, grupId: l.group_id,
      kerkonLabor: !!l.kerkon_labor, emri: l.emri })),
    sallat: sallat.map(s => ({ id: s.id, kapaciteti: s.kapaciteti, eshteLabor: !!s.eshte_labor, emri: s.emri })),
    brezat: brezat.map(b => ({ id: b.id, dita: b.dita, ora: b.ora_fillimit, indeks: b.indeksi_dites })),
    grupet: grupet.map(g => ({ id: g.id, numriStudenteve: g.numri_studenteve, emri: g.emri })),
  };
  const idx = arr => Object.fromEntries(arr.map(x => [x.id, x]));
  const disponueshmeria = {}, preferencatShmangur = {};
  for (const d of disp) {
    if (d.i_disponueshem) (disponueshmeria[d.lecturer_id] = disponueshmeria[d.lecturer_id] || []).push(d.timeslot_id);
    else (preferencatShmangur[d.lecturer_id] = preferencatShmangur[d.lecturer_id] || []).push(d.timeslot_id);
  }
  const ctx = { lendet: idx(burimet.lendet), sallat: idx(burimet.sallat),
    grupet: idx(burimet.grupet), brezat: idx(burimet.brezat),
    disponueshmeria, preferencatShmangur };
  return { burimet, ctx };
}

// Ekzekuton një metodë dhe ruan gjithçka në DB.
async function ekzekutoOptimizim(semesterId, method = "ga-sa", pesha = PESHAT_PARAZGJEDHURA, konfig = KONFIG) {
  const { burimet, ctx } = await ngarkoSemestrin(semesterId);
  if (!burimet.lendet.length) throw new Error("Semestri nuk ka lëndë.");

  // gjendja fillestare (para) për krahasim
  const para = gjeneroPopullateFillestare(1, burimet)[0];
  vlereso(para, ctx, pesha);

  const filloi = new Date();
  const run = await db.query(
    `INSERT INTO optimization_runs
     (semester_id, method, population_size, generations, crossover_rate, mutation_rate,
      initial_temperature, cooling_rate, weights_json, started_at,
      hard_conflicts_before, soft_violations_before, status)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?, 'running')`,
    [semesterId, method, konfig.madhesia, konfig.brezatMax, konfig.normaKryqezimit,
     konfig.normaMutacionit, konfig.tempFillestare, konfig.normaFtohjes,
     JSON.stringify(pesha), filloi, para.breakdown.hardConflicts, para.breakdown.softViolations]);
  const runId = run.insertId;

  // ekzekuto metodën
  const rezultat = METODAT[method](burimet, ctx, pesha, konfig);
  const mbaroi = new Date();

  // ruaj generation logs (pika 6)
  for (const g of rezultat.generationLogs) {
    await db.query(
      `INSERT INTO optimization_generation_logs (run_id, generation, best_score, average_score, hard_conflicts, soft_violations)
       VALUES (?,?,?,?,?,?)`,
      [runId, g.generation, g.best_score, g.average_score, g.hard_conflicts, g.soft_violations]);
  }
  // ruaj metrikat e detajuara (pika 3)
  for (const k of ["lecturerConflicts","roomConflicts","groupConflicts","capacityViolations",
                   "roomTypeViolations","availabilityViolations","preferences","gaps","balance","dailyLoad"]) {
    await db.query("INSERT INTO optimization_metrics (run_id, metric_key, metric_value) VALUES (?,?,?)",
      [runId, k, rezultat.breakdown[k]]);
  }
  // ruaj caktimet
  await db.query("DELETE FROM schedule_assignments WHERE semester_id = ?", [semesterId]);
  for (const c of rezultat.zgjidhja.caktimet) {
    await db.query(
      `INSERT INTO schedule_assignments (semester_id, run_id, course_id, lecturer_id, room_id, timeslot_id, group_id)
       VALUES (?,?,?,?,?,?,?)`,
      [semesterId, runId, c.lendaId, c.pedagogId, c.sallaId, c.brezId, c.grupId]);
  }
  // përditëso run-in
  await db.query(
    `UPDATE optimization_runs SET finished_at=?, duration_ms=?, best_score=?,
      hard_conflicts_after=?, soft_violations_after=?, status='completed' WHERE id=?`,
    [mbaroi, rezultat.durationMs, rezultat.score,
     rezultat.breakdown.hardConflicts, rezultat.breakdown.softViolations, runId]);

  return { runId, method, ...rezultat,
    para: { hardConflicts: para.breakdown.hardConflicts, softViolations: para.breakdown.softViolations } };
}

module.exports = { ngarkoSemestrin, ekzekutoOptimizim };
