// import_csv.js — import CSV me validim rreshtash (pika 11)
const db = require("./db");
const { TABELAT, tab } = require("./crud");

// Parser i thjeshtë CSV (mbështet thonjëza bazike)
function parseCSV(teksti) {
  const rreshtat = teksti.trim().split(/\r?\n/);
  const koka = rreshtat[0].split(",").map(s => s.trim().replace(/^"|"$/g, ""));
  return rreshtat.slice(1).map(r => {
    const qel = r.split(",").map(s => s.trim().replace(/^"|"$/g, ""));
    return Object.fromEntries(koka.map((k, i) => [k, qel[i]]));
  });
}

async function importo(entitet, csvTeksti) {
  const fushat = TABELAT[entitet];
  if (!fushat) throw new Error("Entitet i palejuar: " + entitet);
  const emri = tab(entitet);
  const rreshtat = parseCSV(csvTeksti);
  const gabime = [];
  let suksese = 0;

  for (let i = 0; i < rreshtat.length; i++) {
    const rr = rreshtat[i];
    // validim: të paktën fusha e parë jo bosh
    const teMungojnë = fushat.filter(f => f !== "id" && (rr[f] === undefined || rr[f] === ""));
    // lejojmë fusha opsionale, por kërkojmë emrin nëse ekziston
    if (fushat.includes("emri") && (!rr.emri || rr.emri === "")) {
      gabime.push({ rreshti: i + 2, arsyeja: "Mungon 'emri'." });
      continue;
    }
    try {
      const vlerat = fushat.map(f => rr[f] ?? null);
      await db.query(
        `INSERT INTO ${emri} (${fushat.join(",")}) VALUES (${fushat.map(()=>"?").join(",")})`, vlerat);
      suksese++;
    } catch (e) {
      gabime.push({ rreshti: i + 2, arsyeja: e.message });
    }
  }
  return { gjithsej: rreshtat.length, suksese, deshtuan: gabime.length, gabime };
}
module.exports = { importo, parseCSV };
