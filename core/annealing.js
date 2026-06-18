/* annealing.js — ftohja e simuluar. */
const { klononZgjidhjen } = require("./models");
const { vlereso } = require("./fitness");
const { rnd } = require("./genetic");

function gjeneroFqinj(z, b) {
  const f = klononZgjidhjen(z);
  const i = Math.floor(Math.random() * f.caktimet.length);
  f.caktimet[i].sallaId = rnd(b.sallat).id;
  f.caktimet[i].brezId = rnd(b.brezat).id;
  f.score = null; f.breakdown = null;
  return f;
}

// Rafinim lokal me kriterin probabilist të pranimit.
// Ruan më të mirën e parë ndonjëherë (best-so-far) dhe nuk pranon
// rritje të konflikteve të rënda, që të mos humbë fitimet e fazës gjenetike.
function ftohjeSimuluar(z, t0, ftohja, ctx, b, pesha, onStep) {
  let akt = klononZgjidhjen(z);
  let eAkt = vlereso(akt, ctx, pesha).score;
  let mira = klononZgjidhjen(akt);
  let eMira = eAkt;
  let t = t0;
  while (t > 1) {
    const fq = gjeneroFqinj(akt, b);
    const vfq = vlereso(fq, ctx, pesha);
    const d = vfq.score - eAkt; // score më i lartë = më mirë
    // mos prano një fqinj që rrit konfliktet e rënda mbi gjendjen aktuale
    const rritKonflikte = vfq.breakdown.hardConflicts > akt.breakdown.hardConflicts;
    if (!rritKonflikte && (d > 0 || Math.random() < Math.exp(d / t))) {
      akt = fq; eAkt = vfq.score;
      if (eAkt > eMira) { mira = klononZgjidhjen(akt); eMira = eAkt; }
    }
    t *= ftohja;
    if (onStep) onStep(mira, eMira);
  }
  return mira; // kthe më të mirën e parë ndonjëherë
}

module.exports = { gjeneroFqinj, ftohjeSimuluar };
