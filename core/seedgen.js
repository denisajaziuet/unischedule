/* seedgen.js — gjenerues të dhënash për instanca small/medium/large (pika 8).
   Krijon të dhëna me preferenca, kapacitete dhe konflikte reale. */

const DITET = ["Hënë", "Martë", "Mërkurë", "Enjte", "Premte"];

function gjeneroBrezat(n) {
  const oraret = ["08:00", "09:30", "11:00", "12:30", "14:00", "15:30", "17:00"];
  const brezat = [];
  let idx = 0;
  for (let d = 0; d < DITET.length && brezat.length < n; d++) {
    for (let o = 0; o < oraret.length && brezat.length < n; o++) {
      brezat.push({ id: brezat.length + 1, dita: DITET[d], ora: oraret[o], indeks: idx++ });
    }
    idx = 0; // indeksi rinis brenda ditës
  }
  // rinumëro indeksin brenda ditës saktë
  const perDite = {};
  for (const b of brezat) { perDite[b.dita] = (perDite[b.dita] || 0); b.indeks = perDite[b.dita]++; }
  return brezat;
}

function gjeneroInstance(cfg) {
  const { nLende, nPedagog, nSalla, nGrupe, nBreza, emri } = cfg;
  const pedagoget = Array.from({ length: nPedagog }, (_, i) =>
    ({ id: i + 1, emri: `Pedagog ${i + 1}`, roli: "pedagog" }));
  const sallat = Array.from({ length: nSalla }, (_, i) => ({
    id: i + 1, emri: `Salla ${String.fromCharCode(65 + (i % 26))}${i >= 26 ? Math.floor(i/26) : ""}`,
    kapaciteti: [25, 30, 40, 50, 60, 80][i % 6],
    eshteLabor: i % 4 === 0, // çdo e katërta është laborator
  }));
  const grupet = Array.from({ length: nGrupe }, (_, i) => ({
    id: i + 1, emri: `Grupi ${i + 1}`, programi: ["Informatikë", "Ekonomik", "Inxhinieri"][i % 3],
    viti: (i % 3) + 1, numriStudenteve: 20 + (i * 7) % 55,
  }));
  const brezat = gjeneroBrezat(nBreza);
  const lendet = Array.from({ length: nLende }, (_, i) => ({
    id: i + 1, emri: `Lënda ${i + 1}`, kodi: `L${100 + i}`,
    pedagogId: (i % nPedagog) + 1, grupId: (i % nGrupe) + 1,
    kerkonLabor: i % 5 === 0, // çdo e pesta kërkon laborator
  }));
  // disponueshmëria: secili pedagog disponon ~75% të brezave
  const disponueshmeria = {};
  const preferencatShmangur = {};
  for (const p of pedagoget) {
    const disp = brezat.filter(() => Math.random() < 0.75).map(b => b.id);
    disponueshmeria[p.id] = disp.length ? disp : brezat.map(b => b.id);
    // preferon t’i shmangë 2 breza të rastësishëm
    preferencatShmangur[p.id] = brezat.filter(() => Math.random() < 0.15).map(b => b.id);
  }
  return { emri, pedagoget, sallat, grupet, brezat, lendet, disponueshmeria, preferencatShmangur };
}

const INSTANCAT = {
  small:  { emri: "small",  nLende: 20,  nPedagog: 8,  nSalla: 5,  nGrupe: 6,  nBreza: 25 },
  medium: { emri: "medium", nLende: 50,  nPedagog: 20, nSalla: 12, nGrupe: 15, nBreza: 35 },
  large:  { emri: "large",  nLende: 100, nPedagog: 35, nSalla: 20, nGrupe: 30, nBreza: 35 },
};

// Ndërton kontekstin (ctx) e indeksuar që fitness pret.
function ndertoContext(inst) {
  const idx = (arr) => Object.fromEntries(arr.map(x => [x.id, x]));
  return {
    lendet: idx(inst.lendet), sallat: idx(inst.sallat),
    grupet: idx(inst.grupet), brezat: idx(inst.brezat),
    pedagoget: idx(inst.pedagoget),
    disponueshmeria: inst.disponueshmeria,
    preferencatShmangur: inst.preferencatShmangur,
  };
}
function ndertoBurimet(inst) {
  return { lendet: inst.lendet, sallat: inst.sallat, brezat: inst.brezat, grupet: inst.grupet };
}

function krijoInstance(emri) {
  const inst = gjeneroInstance(INSTANCAT[emri]);
  return { inst, ctx: ndertoContext(inst), burimet: ndertoBurimet(inst) };
}

module.exports = { gjeneroInstance, INSTANCAT, ndertoContext, ndertoBurimet, krijoInstance, DITET };
