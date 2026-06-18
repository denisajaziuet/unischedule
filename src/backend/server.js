// server.js — aplikacioni Express (pikat 2,5,6,9,11,12)
const express = require("express");
const path = require("path");
const db = require("./db");
const { login, kerkonAuth, kerkonRol } = require("./auth");
const crud = require("./crud");
const { ekzekutoOptimizim } = require("./optimization_service");
const { importo } = require("./import_csv");
const { orariCSV } = require("./export_csv");

const app = express();
app.use(express.json({ limit: "5mb" }));
app.use(express.text({ type: "text/csv", limit: "5mb" }));
app.use(express.static(path.join(__dirname, "../../docs")));

// ---- Auth ----
app.post("/api/login", login);

// ---- CRUD për të gjitha entitetet ----
crud.instalo(app, { kerkonAuth, kerkonRol });

// ---- Optimizimi (pikat 5,6) ----
app.post("/api/optimization/run", kerkonAuth, kerkonRol("admin","sekretari"), async (req, res) => {
  try {
    const { semesterId, method, weights, config } = req.body;
    const r = await ekzekutoOptimizim(semesterId, method || "ga-sa", weights, config);
    res.json(r);
  } catch (e) { res.status(500).json({ mesazhi: e.message }); }
});

app.get("/api/optimization/runs", kerkonAuth, async (req, res) => {
  try { res.json(await db.query("SELECT * FROM optimization_runs ORDER BY id DESC LIMIT 50")); }
  catch (e) { res.status(500).json({ mesazhi: e.message }); }
});

app.get("/api/optimization/runs/:id", kerkonAuth, async (req, res) => {
  try {
    const run = await db.query("SELECT * FROM optimization_runs WHERE id=?", [req.params.id]);
    if (!run.length) return res.status(404).json({ mesazhi: "Run nuk u gjet." });
    const logs = await db.query("SELECT * FROM optimization_generation_logs WHERE run_id=? ORDER BY generation", [req.params.id]);
    res.json({ run: run[0], generationLogs: logs });
  } catch (e) { res.status(500).json({ mesazhi: e.message }); }
});

app.get("/api/metrics/:runId", kerkonAuth, async (req, res) => {
  try { res.json(await db.query("SELECT metric_key, metric_value FROM optimization_metrics WHERE run_id=?", [req.params.runId])); }
  catch (e) { res.status(500).json({ mesazhi: e.message }); }
});

// ---- Orari (lexim + eksport) ----
app.get("/api/schedules/:semesterId", kerkonAuth, async (req, res) => {
  try {
    const caktimet = await db.query(
      `SELECT a.*, c.emri AS lendaEmri, l.emri AS pedagogEmri, r.emri AS sallaEmri,
              t.dita, t.ora_fillimit AS ora, g.emri AS grupEmri
       FROM schedule_assignments a
       JOIN courses c ON a.course_id=c.id JOIN lecturers l ON a.lecturer_id=l.id
       JOIN rooms r ON a.room_id=r.id JOIN timeslots t ON a.timeslot_id=t.id
       JOIN student_groups g ON a.group_id=g.id
       WHERE a.semester_id=?`, [req.params.semesterId]);
    res.json({ caktimet });
  } catch (e) { res.status(500).json({ mesazhi: e.message }); }
});

app.get("/api/schedules/:semesterId/export.csv", kerkonAuth, async (req, res) => {
  try {
    const csv = await orariCSV(req.params.semesterId);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", "attachment; filename=orari.csv");
    res.send(csv);
  } catch (e) { res.status(500).json({ mesazhi: e.message }); }
});

// ---- Import CSV (pika 11) ----
app.post("/api/import/:entitet", kerkonAuth, kerkonRol("admin","sekretari"), async (req, res) => {
  try {
    const csv = typeof req.body === "string" ? req.body : req.body.csv;
    const r = await importo(req.params.entitet, csv);
    res.json(r);
  } catch (e) { res.status(400).json({ mesazhi: e.message }); }
});

const PORT = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(PORT, () => console.log(`UniSchedule në http://localhost:${PORT}`));
}
module.exports = app;
