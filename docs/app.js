/* app.js — logjika interaktive e demos. Përdor window.UniCore nga core-bundle.js */
(function () {
const C = window.UniCore;
const $ = id => document.getElementById(id);

// ---- Gjendja ----
let instanca = "medium", metoda = "ga-sa", roli = "admin";
let burimet = null, ctx = null, instObj = null;
let zgjidhja = null, paraBreakdown = null, krahasimi = null, gjenLogs = [];
let pesha = { ...C.PESHAT_PARAZGJEDHURA };

// ---- Rolet ----
const ROLET = {
  admin: { p: "menaxhon gjithçka, gjeneron orarin", optim: true, edit: true },
  sekretari: { p: "menaxhon të dhënat dhe gjeneron orarin", optim: true, edit: true },
  pedagog: { p: "vendos disponueshmëri, shikon orarin", optim: false, edit: false },
  viewer: { p: "shikon orarin final", optim: false, edit: false },
};
function zbatoRolin() {
  const r = ROLET[roli];
  $("roli-pershkrim").textContent = "— " + r.p;
  $("btn-fillo").disabled = !r.optim;
  $("btn-optimizo").disabled = !r.optim || !zgjidhja;
  $("btn-krahaso").disabled = !r.optim;
  $("edit-ndihm").textContent = r.edit ? "Kliko një qelizë për ta ndryshuar." : "Vetëm administratori/sekretaria mund të editojnë.";
}

// ---- Peshat ----
const ETIKETA_PESHASH = {
  LECTURER_CONFLICT:"Konflikt pedagogu", ROOM_CONFLICT:"Konflikt salle", GROUP_CONFLICT:"Konflikt grupi",
  CAPACITY:"Kapacitet", ROOM_TYPE:"Tip salle", AVAILABILITY:"Disponueshmëri",
  PREFERENCE:"Preferencë", GAP:"Boshllëk", BALANCE:"Balancë", DAILY_LOAD:"Ngarkesë ditore",
};
function ndertoPeshat() {
  const rrjet = $("pesha-rrjet"); rrjet.innerHTML = "";
  for (const k of Object.keys(pesha)) {
    const d = document.createElement("div"); d.className = "pesha-fush";
    d.innerHTML = `<label>${ETIKETA_PESHASH[k]||k}</label>
      <input type="number" min="0" step="1" value="${pesha[k]}" data-k="${k}">`;
    rrjet.appendChild(d);
  }
  rrjet.querySelectorAll("input").forEach(inp =>
    inp.addEventListener("change", e => { pesha[e.target.dataset.k] = Number(e.target.value)||0; }));
}

// ---- Krijimi i instancës ----
function ngarkoInstance() {
  const r = C.krijoInstance(instanca);
  ctx = r.ctx; burimet = r.burimet; instObj = r.inst;
  zgjidhja = null; krahasimi = null; gjenLogs = [];
  $("panel-grafik").hidden = true; $("panel-breakdown").hidden = true;
  $("btn-export").disabled = true; $("btn-print").disabled = true;
  vizatoTabele(null);
  perditesoMetrika(null);
  zbatoRolin();
}

// ---- Metrikat ----
function perditesoMetrika(bd, koha) {
  const set = (id, v, cls) => { const e = $(id); e.textContent = v; if (cls!==undefined) e.className = "vlera " + cls; };
  if (!bd) { ["m-hard","m-soft","m-score","m-koha"].forEach(i=>set(i,"—","")); return; }
  set("m-hard", bd.hardConflicts, bd.hardConflicts>0?"k-keq":"k-mire");
  set("m-soft", bd.softViolations, bd.softViolations>0?"":"k-mire");
  set("m-score", bd.score.toLocaleString("sq"));
  set("m-koha", koha!=null?koha:"—");
  // breakdown
  const rrjet = $("breakdown-rrjet"); rrjet.innerHTML = "";
  const rend = [["lecturerConflicts","Konflikt pedagogu",1],["roomConflicts","Konflikt salle",1],
    ["groupConflicts","Konflikt grupi",1],["capacityViolations","Kapacitet",1],
    ["roomTypeViolations","Tip salle",1],["availabilityViolations","Disponueshmëri",1],
    ["preferences","Preferenca",0],["gaps","Boshllëqe",0],["balance","Balancë",0],["dailyLoad","Ngarkesë ditore",0]];
  for (const [k,et,r] of rend) {
    const d = document.createElement("div");
    d.className = "bd-item " + (r?"rend":"but");
    d.innerHTML = `<span>${et}</span><b>${bd[k]}</b>`;
    rrjet.appendChild(d);
  }
  $("panel-breakdown").hidden = false;
}

// ---- Vizatimi i tabelës ----
function vizatoTabele(zgj) {
  const tab = $("tabela");
  if (!zgj) { tab.innerHTML = '<tbody><tr><td class="bosh">— pa orar —</td></tr></tbody>'; return; }
  const brezat = instObj.brezat, sallat = instObj.sallat;
  const numKey = {};
  for (const c of zgj.caktimet) ["pedagogId","sallaId","grupId"].forEach(f=>{
    const k=f+"|"+c.brezId+"|"+c[f]; numKey[k]=(numKey[k]||0)+1; });
  const konflikt = c => ["pedagogId","sallaId","grupId"].some(f=>numKey[f+"|"+c.brezId+"|"+c[f]]>1);
  const emriBrez = b => b.dita+" "+b.ora, emriLenda = id=>instObj.lendet.find(l=>l.id===id)?.emri||id;
  const emriPed = id=>instObj.pedagoget.find(p=>p.id===id)?.emri||id, emriGrup = id=>instObj.grupet.find(g=>g.id===id)?.emri||id;

  let h = "<thead><tr><th>Brezi</th>";
  sallat.forEach(s=> h+=`<th>${s.emri}<br><span style="opacity:.7;font-weight:400">${s.kapaciteti}${s.eshteLabor?" · lab":""}</span></th>`);
  h += "</tr></thead><tbody>";
  for (const b of brezat) {
    h += `<tr><td class="brez">${b.dita}<br>${b.ora}</td>`;
    for (const s of sallat) {
      h += "<td>";
      for (const c of zgj.caktimet.filter(c=>c.brezId===b.id && c.sallaId===s.id)) {
        const kls = konflikt(c)?"konflikt":"ok";
        const editable = ROLET[roli].edit ? "" : " s-edit";
        h += `<div class="qeliz ${kls}${editable}" data-lenda="${c.lendaId}">
          <strong>${emriLenda(c.lendaId)}</strong><br>${emriGrup(c.grupId)} · ${emriPed(c.pedagogId)}</div>`;
      }
      h += "</td>";
    }
    h += "</tr>";
  }
  h += "</tbody>";
  tab.innerHTML = h;
  if (ROLET[roli].edit) tab.querySelectorAll(".qeliz").forEach(q =>
    q.addEventListener("click", () => hapModal(Number(q.dataset.lenda))));
}

// ---- Editimi manual ----
let modalLendaId = null;
function hapModal(lendaId) {
  modalLendaId = lendaId;
  const c = zgjidhja.caktimet.find(x=>x.lendaId===lendaId);
  const lenda = instObj.lendet.find(l=>l.id===lendaId);
  $("modal-lenda").textContent = `${lenda.emri} — ${instObj.pedagoget.find(p=>p.id===c.pedagogId)?.emri}`;
  const ssel = $("modal-salla"); ssel.innerHTML = "";
  instObj.sallat.forEach(s=>{ const o=document.createElement("option"); o.value=s.id;
    o.textContent=`${s.emri} (${s.kapaciteti})`; if(s.id===c.sallaId)o.selected=true; ssel.appendChild(o); });
  const bsel = $("modal-brez"); bsel.innerHTML = "";
  instObj.brezat.forEach(b=>{ const o=document.createElement("option"); o.value=b.id;
    o.textContent=`${b.dita} ${b.ora}`; if(b.id===c.brezId)o.selected=true; bsel.appendChild(o); });
  $("modal").hidden = false;
}
function mbyllModal(){ $("modal").hidden = true; }
function ruajModal() {
  const c = zgjidhja.caktimet.find(x=>x.lendaId===modalLendaId);
  c.sallaId = Number($("modal-salla").value);
  c.brezId = Number($("modal-brez").value);
  const { breakdown } = C.vlereso(zgjidhja, ctx, pesha);
  vizatoTabele(zgjidhja);
  perditesoMetrika(breakdown, $("m-koha").textContent);
  mbyllModal();
}

// ---- Ekzekutimi ----
async function gjeneroFillestar() {
  ngarkoInstance();
  const z = C.gjeneroPopullateFillestare(1, burimet)[0];
  C.vlereso(z, ctx, pesha);
  zgjidhja = z; paraBreakdown = { ...z.breakdown };
  vizatoTabele(z); perditesoMetrika(z.breakdown, 0);
  $("orari-ndihm").textContent = "Orar fillestar i rastësishëm — me konflikte.";
  $("barra").style.width = "6%";
  $("btn-export").disabled = false; $("btn-print").disabled = false;
  zbatoRolin();
}

async function optimizo() {
  if (!zgjidhja) await gjeneroFillestar();
  $("btn-optimizo").disabled = true; $("btn-fillo").disabled = true; $("btn-krahaso").disabled = true;
  const t0 = performance.now();
  // ekzekuto metodën (logjika e plotë), pastaj animo konvergjencën nga logs
  const r = C.METODAT[metoda](burimet, ctx, pesha);
  zgjidhja = r.zgjidhja; gjenLogs = r.generationLogs;

  // animim i konvergjencës
  if (gjenLogs.length) {
    const hap = Math.max(1, Math.floor(gjenLogs.length/30));
    for (let i=0;i<gjenLogs.length;i+=hap) {
      const g = gjenLogs[i];
      perditesoMetrika({ ...r.breakdown, hardConflicts:g.hard_conflicts, softViolations:g.soft_violations,
        score:g.best_score }, Math.round(performance.now()-t0));
      $("barra").style.width = Math.min(98, 6+(i/gjenLogs.length)*92)+"%";
      await new Promise(res=>setTimeout(res,40));
    }
  }
  C.vlereso(zgjidhja, ctx, pesha);
  vizatoTabele(zgjidhja);
  perditesoMetrika(r.breakdown, r.durationMs);
  $("orari-ndihm").textContent = `Optimizuar me ${EMRI_METODE[metoda]}.`;
  $("barra").style.width = "100%";
  vizatoGrafikKonvergjence(); vizatoGrafikParaPas(r.breakdown);
  $("panel-grafik").hidden = false;
  zbatoRolin();
}

const EMRI_METODE = { random:"Random", greedy:"Greedy", ga:"GA", "ga-sa":"Hybrid GA-SA" };

async function krahaso() {
  $("btn-krahaso").disabled = true; $("btn-optimizo").disabled = true; $("btn-fillo").disabled = true;
  $("orari-ndihm").textContent = "Po krahasohen të 4 metodat...";
  krahasimi = [];
  for (const m of ["random","greedy","ga","ga-sa"]) {
    const r = C.krijoInstance(instanca);
    const rez = C.METODAT[m](r.burimet, r.ctx, pesha);
    krahasimi.push({ metoda:EMRI_METODE[m], hard:rez.breakdown.hardConflicts,
      soft:rez.breakdown.softViolations, score:rez.score, koha:rez.durationMs });
    $("barra").style.width = (krahasimi.length/4*100)+"%";
    await new Promise(res=>setTimeout(res,30));
  }
  vizatoGrafikKrahasim();
  $("panel-grafik").hidden = false;
  $("orari-ndihm").textContent = "Krahasimi përfundoi — shih grafikun e metodave më poshtë.";
  zbatoRolin();
}

// ---- Grafikët SVG ----
function svgKornize(w,h){ return `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">`; }
function vizatoGrafikKonvergjence() {
  const el = $("grafik-konvergjence");
  if (!gjenLogs.length) { el.innerHTML = "<p class='grafik-ndihm'>Pa të dhëna (provo GA ose GA-SA).</p>"; return; }
  const W=420,H=220,m={l:48,r:12,t:12,b:30};
  const xs=gjenLogs.map(g=>g.generation), ys=gjenLogs.map(g=>g.best_score);
  const xMin=Math.min(...xs),xMax=Math.max(...xs),yMin=Math.min(...ys),yMax=Math.max(...ys);
  const px=x=>m.l+(x-xMin)/(xMax-xMin||1)*(W-m.l-m.r);
  const py=y=>H-m.b-(y-yMin)/(yMax-yMin||1)*(H-m.t-m.b);
  let path=gjenLogs.map((g,i)=>(i?"L":"M")+px(g.generation)+","+py(g.best_score)).join(" ");
  let g=svgKornize(W,H);
  g+=`<line x1="${m.l}" y1="${m.t}" x2="${m.l}" y2="${H-m.b}" stroke="#d9d2c4"/>`;
  g+=`<line x1="${m.l}" y1="${H-m.b}" x2="${W-m.r}" y2="${H-m.b}" stroke="#d9d2c4"/>`;
  g+=`<path d="${path}" fill="none" stroke="#c8772e" stroke-width="2"/>`;
  g+=`<text x="${m.l}" y="${H-8}" font-size="10" fill="#7a7264" font-family="monospace">brezi ${xMin}</text>`;
  g+=`<text x="${W-m.r}" y="${H-8}" font-size="10" fill="#7a7264" text-anchor="end" font-family="monospace">${xMax}</text>`;
  g+=`<text x="6" y="${m.t+10}" font-size="10" fill="#7a7264" font-family="monospace">${yMax.toLocaleString("sq")}</text>`;
  g+="</svg>";
  el.innerHTML=g;
}
function vizatoGrafikParaPas(pas) {
  const el=$("grafik-para-pas");
  const W=420,H=220,m={l:40,r:12,t:12,b:46};
  const grupe=[["Konflikte të rënda",paraBreakdown.hardConflicts,pas.hardConflicts],
               ["Shkelje të buta",paraBreakdown.softViolations,pas.softViolations]];
  const maxV=Math.max(1,...grupe.flatMap(g=>[g[1],g[2]]));
  const bw=46, gap=70, x0=m.l+30;
  let g=svgKornize(W,H);
  g+=`<line x1="${m.l}" y1="${H-m.b}" x2="${W-m.r}" y2="${H-m.b}" stroke="#d9d2c4"/>`;
  grupe.forEach((gr,i)=>{
    const gx=x0+i*(2*bw+gap);
    const hPara=(gr[1]/maxV)*(H-m.t-m.b), hPas=(gr[2]/maxV)*(H-m.t-m.b);
    g+=`<rect x="${gx}" y="${H-m.b-hPara}" width="${bw}" height="${hPara}" fill="#c8772e"/>`;
    g+=`<text x="${gx+bw/2}" y="${H-m.b-hPara-5}" font-size="11" text-anchor="middle" font-family="monospace" font-weight="bold">${gr[1]}</text>`;
    g+=`<rect x="${gx+bw+8}" y="${H-m.b-hPas}" width="${bw}" height="${hPas}" fill="#1f3a5f"/>`;
    g+=`<text x="${gx+bw+8+bw/2}" y="${H-m.b-hPas-5}" font-size="11" text-anchor="middle" font-family="monospace" font-weight="bold">${gr[2]}</text>`;
    g+=`<text x="${gx+bw}" y="${H-m.b+16}" font-size="10.5" text-anchor="middle" fill="#7a7264">${gr[0]}</text>`;
  });
  g+=`<rect x="${W-150}" y="8" width="11" height="11" fill="#c8772e"/><text x="${W-134}" y="18" font-size="10.5" fill="#7a7264">para</text>`;
  g+=`<rect x="${W-90}" y="8" width="11" height="11" fill="#1f3a5f"/><text x="${W-74}" y="18" font-size="10.5" fill="#7a7264">pas</text>`;
  g+="</svg>"; el.innerHTML=g;
}
function vizatoGrafikKrahasim() {
  const el=$("grafik-krahasim");
  if (!krahasimi) { el.innerHTML="<p class='grafik-ndihm'>Shtyp \"Krahaso të 4 metodat\".</p>"; return; }
  const W=860,H=240,m={l:50,r:12,t:14,b:40};
  const maxV=Math.max(1,...krahasimi.map(k=>k.hard));
  const bw=90, gap=(W-m.l-m.r-bw*krahasimi.length)/(krahasimi.length+1);
  const ngjyra=["#b5403a","#c8772e","#6a8caf","#1f3a5f"];
  let g=svgKornize(W,H);
  g+=`<line x1="${m.l}" y1="${H-m.b}" x2="${W-m.r}" y2="${H-m.b}" stroke="#d9d2c4"/>`;
  krahasimi.forEach((k,i)=>{
    const x=m.l+gap+i*(bw+gap);
    const h=(k.hard/maxV)*(H-m.t-m.b);
    g+=`<rect x="${x}" y="${H-m.b-h}" width="${bw}" height="${h}" fill="${ngjyra[i]}" rx="3"/>`;
    g+=`<text x="${x+bw/2}" y="${H-m.b-h-6}" font-size="13" text-anchor="middle" font-family="monospace" font-weight="bold">${k.hard}</text>`;
    g+=`<text x="${x+bw/2}" y="${H-m.b+16}" font-size="11.5" text-anchor="middle" fill="#23201b">${k.metoda}</text>`;
    g+=`<text x="${x+bw/2}" y="${H-m.b+30}" font-size="10" text-anchor="middle" fill="#7a7264">${k.koha}ms · soft ${k.soft}</text>`;
  });
  g+="</svg>"; el.innerHTML=g;
}

// ---- CSV export ----
function eksportoCSV() {
  if (!zgjidhja) return;
  const emriLenda=id=>instObj.lendet.find(l=>l.id===id)?.emri||id;
  const emriPed=id=>instObj.pedagoget.find(p=>p.id===id)?.emri||id;
  const emriSalla=id=>instObj.sallat.find(s=>s.id===id)?.emri||id;
  const emriGrup=id=>instObj.grupet.find(g=>g.id===id)?.emri||id;
  const emriBrez=id=>{const b=instObj.brezat.find(b=>b.id===id);return b?b.dita+" "+b.ora:id;};
  const koka=["dita_ora","lenda","pedagog","salla","grupi"];
  const rad=zgjidhja.caktimet.map(c=>[emriBrez(c.brezId),emriLenda(c.lendaId),emriPed(c.pedagogId),emriSalla(c.sallaId),emriGrup(c.grupId)].map(v=>`"${v}"`).join(","));
  const csv=[koka.join(","),...rad].join("\n");
  const blob=new Blob([csv],{type:"text/csv;charset=utf-8"});
  const a=document.createElement("a"); a.href=URL.createObjectURL(blob);
  a.download=`orari_${instanca}.csv`; a.click();
}

// ---- Lidhjet ----
$("instanca").addEventListener("change", e=>{ instanca=e.target.value; ngarkoInstance(); });
$("metoda").addEventListener("change", e=>{ metoda=e.target.value; });
$("roli").addEventListener("change", e=>{ roli=e.target.value; zbatoRolin(); if(zgjidhja)vizatoTabele(zgjidhja); });
$("btn-fillo").addEventListener("click", gjeneroFillestar);
$("btn-optimizo").addEventListener("click", optimizo);
$("btn-krahaso").addEventListener("click", krahaso);
$("btn-export").addEventListener("click", eksportoCSV);
$("btn-print").addEventListener("click", ()=>window.print());
$("reset-pesha").addEventListener("click", ()=>{ pesha={...C.PESHAT_PARAZGJEDHURA}; ndertoPeshat(); });
$("modal-anulo").addEventListener("click", mbyllModal);
$("modal-ruaj").addEventListener("click", ruajModal);

// ---- Init ----
ndertoPeshat();
ngarkoInstance();
})();
