/* models.js — modelet bërthamë të sistemit. */

// Një caktim i vetëm: një seancë e një lënde në sallë+brez.
class Caktimi {
  constructor(lendaId, pedagogId, sallaId, brezId, grupId) {
    this.lendaId = lendaId;
    this.pedagogId = pedagogId;
    this.sallaId = sallaId;
    this.brezId = brezId;
    this.grupId = grupId;
  }
}

// Një zgjidhje e plotë: varg caktimesh + metrika të ruajtura.
class Zgjidhja {
  constructor(caktimet) {
    this.caktimet = caktimet;
    this.score = null;       // pikët totale
    this.breakdown = null;   // ndarja e detajuar e shkeljeve
  }
}

const klononCaktimin = c =>
  new Caktimi(c.lendaId, c.pedagogId, c.sallaId, c.brezId, c.grupId);

function klononZgjidhjen(z) {
  const e = new Zgjidhja(z.caktimet.map(klononCaktimin));
  e.score = z.score;
  e.breakdown = z.breakdown ? { ...z.breakdown } : null;
  return e;
}

module.exports = { Caktimi, Zgjidhja, klononCaktimin, klononZgjidhjen };
