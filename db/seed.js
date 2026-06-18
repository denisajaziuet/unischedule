/* seed.js — mbush bazën me të dhëna small/medium/large + përdorues (pikat 2, 8).
   Përdorim: node db/seed.js [small|medium|large]   (parazgjedhje: medium) */
const bcrypt = require("bcryptjs");
const db = require("../src/backend/db");
const { gjeneroInstance, INSTANCAT, DITET } = require("../core/seedgen");

async function seed(emriInstances) {
  const cfg = INSTANCAT[emriInstances];
  if (!cfg) throw new Error("Instancë e panjohur: " + emriInstances);
  const inst = gjeneroInstance(cfg);
  console.log(`Po mbush instancën "${emriInstances}"...`);

  // Pastro të dhënat ekzistuese (në rend të sigurt për FK)
  for (const t of ["optimization_generation_logs","optimization_metrics","optimization_runs",
                    "schedule_assignments","course_requirements","lecturer_availability",
                    "courses","student_groups","timeslots","rooms","lecturers",
                    "programs","semesters"]) {
    await db.query(`DELETE FROM ${t}`);
  }
  await db.query("DELETE FROM users");

  // Semestri + programi
  const sem = await db.query(
    "INSERT INTO semesters (emri, viti_akademik, aktiv) VALUES (?,?,1)",
    [`Instanca ${emriInstances}`, "2026-2027"]);
  const semId = sem.insertId;
  const prog = await db.query(
    "INSERT INTO programs (emri, departamenti, niveli) VALUES (?,?,?)",
    ["Informatikë Ekonomike", "Shkenca Ekonomike dhe TI", "Master"]);
  const progId = prog.insertId;

  // Pedagogët
  const pedMap = {};
  for (const p of inst.pedagoget) {
    const r = await db.query(
      "INSERT INTO lecturers (emri, titulli, email, ngarkesa_max) VALUES (?,?,?,?)",
      [p.emri, ["Prof.","Dr.","MSc."][p.id % 3], `ped${p.id}@uet.edu.al`, 20]);
    pedMap[p.id] = r.insertId;
  }
  // Sallat
  const sallaMap = {};
  for (const s of inst.sallat) {
    const r = await db.query(
      "INSERT INTO rooms (emri, kapaciteti, eshte_labor, pajisjet) VALUES (?,?,?,?)",
      [s.emri, s.kapaciteti, s.eshteLabor ? 1 : 0, s.eshteLabor ? "Kompjuterë, projektor" : "Projektor"]);
    sallaMap[s.id] = r.insertId;
  }
  // Grupet
  const grupMap = {};
  for (const g of inst.grupet) {
    const r = await db.query(
      "INSERT INTO student_groups (emri, program_id, viti, numri_studenteve, semester_id) VALUES (?,?,?,?,?)",
      [g.emri, progId, g.viti, g.numriStudenteve, semId]);
    grupMap[g.id] = r.insertId;
  }
  // Brezat
  const brezMap = {};
  for (const b of inst.brezat) {
    const oraMb = (parseInt(b.ora) + 1) + ":30";
    const r = await db.query(
      "INSERT INTO timeslots (dita, ora_fillimit, ora_mbarimit, indeksi_dites) VALUES (?,?,?,?)",
      [b.dita, b.ora, oraMb, b.indeks]);
    brezMap[b.id] = r.insertId;
  }
  // Lëndët
  const lendaMap = {};
  for (const l of inst.lendet) {
    const r = await db.query(
      "INSERT INTO courses (emri, kodi, lecturer_id, group_id, semester_id, ore_javore, kerkon_labor) VALUES (?,?,?,?,?,?,?)",
      [l.emri, l.kodi, pedMap[l.pedagogId], grupMap[l.grupId], semId, 1, l.kerkonLabor ? 1 : 0]);
    lendaMap[l.id] = r.insertId;
  }
  // Disponueshmëria
  for (const pedId in inst.disponueshmeria) {
    for (const brezId of inst.disponueshmeria[pedId]) {
      await db.query(
        "INSERT INTO lecturer_availability (lecturer_id, timeslot_id, i_disponueshem, semester_id) VALUES (?,?,1,?)",
        [pedMap[pedId], brezMap[brezId], semId]);
    }
    // preferencat e padëshiruara
    for (const brezId of (inst.preferencatShmangur[pedId] || [])) {
      await db.query(
        "INSERT INTO lecturer_availability (lecturer_id, timeslot_id, i_disponueshem, semester_id) VALUES (?,?,0,?)",
        [pedMap[pedId], brezMap[brezId], semId]);
    }
  }

  // Përdorues me role (fjalëkalim: "demo1234" për të gjithë)
  const hash = await bcrypt.hash("demo1234", 10);
  const roli = async (emri) => (await db.query("SELECT id FROM roles WHERE emri=?", [emri]))[0].id;
  await db.query("INSERT INTO users (emri,email,password_hash,role_id) VALUES (?,?,?,?)",
    ["Administratori", "admin@uet.edu.al", hash, await roli("admin")]);
  await db.query("INSERT INTO users (emri,email,password_hash,role_id) VALUES (?,?,?,?)",
    ["Sekretaria Mësimore", "sekretari@uet.edu.al", hash, await roli("sekretari")]);
  await db.query("INSERT INTO users (emri,email,password_hash,role_id,lecturer_id) VALUES (?,?,?,?,?)",
    ["Pedagog Shembull", "pedagog@uet.edu.al", hash, await roli("pedagog"), pedMap[1]]);
  await db.query("INSERT INTO users (emri,email,password_hash,role_id) VALUES (?,?,?,?)",
    ["Student Viewer", "student@uet.edu.al", hash, await roli("viewer")]);

  console.log(`✓ U mbush: ${inst.lendet.length} lëndë, ${inst.pedagoget.length} pedagogë, ${inst.sallat.length} salla, ${inst.grupet.length} grupe, ${inst.brezat.length} breza.`);
  console.log("✓ 4 përdorues (admin/sekretari/pedagog/student @uet.edu.al, fjalëkalimi: demo1234)");
  console.log("Semester ID:", semId);
}

if (require.main === module) {
  const which = process.argv[2] || "medium";
  seed(which).then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
}
module.exports = { seed };
