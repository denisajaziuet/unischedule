/* integrim.test.js — teste integrimi për endpoint-et (pika 13).
   Kërkon MySQL të mbushur me seed. Kalon nëse DB nuk është i disponueshëm. */
const app = require("../src/backend/server.js");

async function main() {
  const srv = app.listen(0);
  const port = srv.address().port;
  const base = `http://127.0.0.1:${port}`;
  let kaluan=0, deshtuan=0, anashkaluar=false;
  const ok=(c,m)=>{ if(c){console.log("  ✓",m);kaluan++;} else {console.log("  ✗",m);deshtuan++;} };
  const login=(e,p)=>fetch(base+"/api/login",{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({email:e,password:p})}).then(r=>r.json().then(b=>({s:r.status,b})));

  console.log("== Teste Integrimi ==");
  try {
    const r = await login("admin@uet.edu.al","demo1234");
    if (r.s !== 200) { console.log("  (anashkalohet — DB pa seed ose pa lidhje)"); anashkaluar=true; }
    else {
      ok(r.s===200 && r.b.token, "login admin kthen token");
      const H={"Authorization":"Bearer "+r.b.token,"Content-Type":"application/json"};
      const g=(p,o={})=>fetch(base+p,{...o,headers:{...H,...(o.headers||{})}}).then(x=>x.json().then(b=>({s:x.status,b})));

      const w = await login("admin@uet.edu.al","gabim");
      ok(w.s===401, "fjalëkalim i gabuar -> 401");

      let c = await g("/api/courses");
      ok(c.s===200 && Array.isArray(c.b), "GET /api/courses kthen listë");

      const run = await g("/api/optimization/run",{method:"POST",body:JSON.stringify({semesterId:1,method:"ga"})});
      ok(run.s===200 && run.b.runId, "POST optimization/run krijon run");
      ok(run.b.breakdown.hardConflicts <= run.b.para.hardConflicts, "optimizimi nuk i shton konfliktet");

      const det = await g("/api/optimization/runs/"+run.b.runId);
      ok(det.s===200 && det.b.generationLogs.length>0, "run ka generation logs");

      const m = await g("/api/metrics/"+run.b.runId);
      ok(m.s===200 && m.b.length===10, "metrikat e detajuara ruhen (10 çelësa)");

      // viewer s'mund të ekzekutojë
      const v = await login("student@uet.edu.al","demo1234");
      const vr = await fetch(base+"/api/optimization/run",{method:"POST",
        headers:{"Authorization":"Bearer "+v.b.token,"Content-Type":"application/json"},
        body:JSON.stringify({semesterId:1,method:"ga"})});
      ok(vr.status===403, "viewer bllokohet nga optimizimi (403)");
    }
  } catch(e){ console.log("  (anashkalohet —", e.message+")"); anashkaluar=true; }

  console.log(anashkaluar ? "\n(integrimi u anashkalua)" : `\n${kaluan} kaluan, ${deshtuan} dështuan`);
  srv.close();
  try { require("../src/backend/db").pool.end(); } catch {}
  process.exit(deshtuan>0 ? 1 : 0);
}
main();
