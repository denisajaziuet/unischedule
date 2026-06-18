// auth.js — autentikim JWT me role (pika 2)
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const db = require("./db");

const SEKRETI = process.env.JWT_SECRET || "unischedule-sekret-demo";

async function login(req, res) {
  try {
    const { email, password } = req.body;
    const rr = await db.query(
      `SELECT u.id, u.emri, u.email, u.password_hash, r.emri AS roli, u.lecturer_id
       FROM users u JOIN roles r ON u.role_id = r.id WHERE u.email = ?`, [email]);
    if (!rr.length) return res.status(401).json({ mesazhi: "Email ose fjalëkalim i gabuar." });
    const u = rr[0];
    const ok = await bcrypt.compare(password || "", u.password_hash);
    if (!ok) return res.status(401).json({ mesazhi: "Email ose fjalëkalim i gabuar." });
    const token = jwt.sign({ id: u.id, roli: u.roli, lecturerId: u.lecturer_id }, SEKRETI, { expiresIn: "8h" });
    res.json({ token, perdoruesi: { emri: u.emri, email: u.email, roli: u.roli } });
  } catch (e) { res.status(500).json({ mesazhi: e.message }); }
}

// Middleware: kërkon token të vlefshëm
function kerkonAuth(req, res, next) {
  const h = req.headers.authorization || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : null;
  if (!token) return res.status(401).json({ mesazhi: "Mungon token-i." });
  try { req.user = jwt.verify(token, SEKRETI); next(); }
  catch { res.status(401).json({ mesazhi: "Token i pavlefshëm." }); }
}

// Middleware: kërkon një nga rolet e lejuara
function kerkonRol(...role) {
  return (req, res, next) => {
    if (!req.user || !role.includes(req.user.roli))
      return res.status(403).json({ mesazhi: "Nuk keni leje për këtë veprim." });
    next();
  };
}
module.exports = { login, kerkonAuth, kerkonRol };
