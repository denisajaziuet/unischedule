// export_csv.js — eksport i orarit në CSV (pika 9)
const db = require("./db");

async function orariCSV(semesterId) {
  const rr = await db.query(
    `SELECT t.dita, t.ora_fillimit AS ora, c.emri AS lenda, c.kodi,
            l.emri AS pedagog, r.emri AS salla, g.emri AS grupi
     FROM schedule_assignments a
     JOIN courses c ON a.course_id = c.id
     JOIN lecturers l ON a.lecturer_id = l.id
     JOIN rooms r ON a.room_id = r.id
     JOIN timeslots t ON a.timeslot_id = t.id
     JOIN student_groups g ON a.group_id = g.id
     WHERE a.semester_id = ?
     ORDER BY t.id`, [semesterId]);
  const koka = ["dita","ora","lenda","kodi","pedagog","salla","grupi"];
  const rreshtat = rr.map(x => koka.map(k => `"${(x[k] ?? "")}"`).join(","));
  return [koka.join(","), ...rreshtat].join("\n");
}
module.exports = { orariCSV };
