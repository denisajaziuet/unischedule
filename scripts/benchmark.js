/* benchmark.js — krahason Random/Greedy/GA/GA-SA në small/medium/large (pika 5).
   Prodhon tabelën për analizën empirike të diplomës.
   Përdorim: node scripts/benchmark.js [perseritje]  (parazgjedhje 3) */
const { METODAT } = require("../core/methods");
const { krijoInstance } = require("../core/seedgen");
const { PESHAT_PARAZGJEDHURA } = require("../core/weights");
const fs = require("fs");

const PERSERITJE = parseInt(process.argv[2] || "3", 10);
const METODA_RENDIT = ["random","greedy","ga","ga-sa"];
const EMRAT = { random:"Random", greedy:"Greedy", ga:"GA only", "ga-sa":"Hybrid GA-SA" };

function mesatare(arr){ return arr.reduce((a,b)=>a+b,0)/arr.length; }

const rezultatet = [];
for (const inst of ["small","medium","large"]) {
  for (const m of METODA_RENDIT) {
    const hard=[], soft=[], score=[], koha=[];
    for (let i=0;i<PERSERITJE;i++){
      const { ctx, burimet } = krijoInstance(inst);
      const r = METODAT[m](burimet, ctx, PESHAT_PARAZGJEDHURA);
      hard.push(r.breakdown.hardConflicts); soft.push(r.breakdown.softViolations);
      score.push(r.score); koha.push(r.durationMs);
    }
    rezultatet.push({
      instanca: inst, metoda: EMRAT[m],
      hardMes: Math.round(mesatare(hard)*10)/10,
      softMes: Math.round(mesatare(soft)*10)/10,
      scoreMes: Math.round(mesatare(score)),
      kohaMes: Math.round(mesatare(koha)),
    });
  }
}

// Printim tabele
console.log(`\nKrahasimi i metodave (mesatare mbi ${PERSERITJE} ekzekutime)\n`);
let instAktuale = "";
console.log("Instanca | Metoda        | Hard | Soft | Score   | Koha(ms)");
console.log("-".repeat(64));
for (const r of rezultatet) {
  const ins = r.instanca !== instAktuale ? r.instanca : "";
  instAktuale = r.instanca;
  console.log(
    ins.padEnd(8), "|", r.metoda.padEnd(13), "|",
    String(r.hardMes).padStart(4), "|", String(r.softMes).padStart(4), "|",
    String(r.scoreMes).padStart(7), "|", String(r.kohaMes).padStart(6));
}

// Ruaj edhe si CSV dhe JSON për diplomën
const csv = ["instanca,metoda,hard_conflicts,soft_violations,score,koha_ms",
  ...rezultatet.map(r=>`${r.instanca},${r.metoda},${r.hardMes},${r.softMes},${r.scoreMes},${r.kohaMes}`)].join("\n");
fs.writeFileSync("scripts/benchmark_results.csv", csv);
fs.writeFileSync("scripts/benchmark_results.json", JSON.stringify(rezultatet,null,2));
console.log("\n✓ Ruajtur: scripts/benchmark_results.csv dhe .json");
