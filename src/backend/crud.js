// crud.js — gjenerues CRUD për entitetet kryesore (pika 12)
const db = require("./db");

// Përkufizimi i tabelave të lejuara dhe fushave të tyre
const TABELAT = {
  courses:        ["emri","kodi","lecturer_id","group_id","semester_id","ore_javore","kerkon_labor"],
  lecturers:      ["emri","titulli","email","ngarkesa_max"],
  rooms:          ["emri","kapaciteti","eshte_labor","pajisjet"],
  groups:         ["emri","program_id","viti","numri_studenteve","semester_id"], // -> student_groups
  timeslots:      ["dita","ora_fillimit","ora_mbarimit","indeksi_dites"],
  availability:   ["lecturer_id","timeslot_id","i_disponueshem","semester_id"],  // -> lecturer_availability
};
const EMRI_TABELES = { groups: "student_groups", availability: "lecturer_availability" };
const tab = e => EMRI_TABELES[e] || e;

function instalo(app, { kerkonAuth, kerkonRol }) {
  for (const entitet of Object.keys(TABELAT)) {
    const fushat = TABELAT[entitet];
    const emri = tab(entitet);

    // LISTO
    app.get(`/api/${entitet}`, kerkonAuth, async (req, res) => {
      try { res.json(await db.query(`SELECT * FROM ${emri}`)); }
      catch (e) { res.status(500).json({ mesazhi: e.message }); }
    });
    // NJË
    app.get(`/api/${entitet}/:id`, kerkonAuth, async (req, res) => {
      try {
        const r = await db.query(`SELECT * FROM ${emri} WHERE id=?`, [req.params.id]);
        if (!r.length) return res.status(404).json({ mesazhi: "Nuk u gjet." });
        res.json(r[0]);
      } catch (e) { res.status(500).json({ mesazhi: e.message }); }
    });
    // KRIJO (admin/sekretari)
    app.post(`/api/${entitet}`, kerkonAuth, kerkonRol("admin","sekretari"), async (req, res) => {
      try {
        const vlerat = fushat.map(f => req.body[f] ?? null);
        const r = await db.query(
          `INSERT INTO ${emri} (${fushat.join(",")}) VALUES (${fushat.map(()=>"?").join(",")})`, vlerat);
        res.status(201).json({ id: r.insertId });
      } catch (e) { res.status(400).json({ mesazhi: e.message }); }
    });
    // PËRDITËSO
    app.put(`/api/${entitet}/:id`, kerkonAuth, kerkonRol("admin","sekretari"), async (req, res) => {
      try {
        const fushatNd = fushat.filter(f => f in req.body);
        if (!fushatNd.length) return res.status(400).json({ mesazhi: "Asgjë për përditësim." });
        const set = fushatNd.map(f => `${f}=?`).join(",");
        await db.query(`UPDATE ${emri} SET ${set} WHERE id=?`,
          [...fushatNd.map(f => req.body[f]), req.params.id]);
        res.json({ ok: true });
      } catch (e) { res.status(400).json({ mesazhi: e.message }); }
    });
    // FSHI (admin)
    app.delete(`/api/${entitet}/:id`, kerkonAuth, kerkonRol("admin"), async (req, res) => {
      try { await db.query(`DELETE FROM ${emri} WHERE id=?`, [req.params.id]); res.json({ ok: true }); }
      catch (e) { res.status(400).json({ mesazhi: e.message }); }
    });
  }
}
module.exports = { instalo, TABELAT, tab };
