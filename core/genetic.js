/* genetic.js — operatorët gjenetikë. */
const { Caktimi, Zgjidhja, klononCaktimin, klononZgjidhjen } = require("./models");

const rnd = arr => arr[Math.floor(Math.random() * arr.length)];

// Popullatë fillestare e rastësishme por e strukturuar.
function gjeneroPopullateFillestare(madhesia, b) {
  const pop = [];
  for (let i = 0; i < madhesia; i++) {
    const caktimet = b.lendet.map(l =>
      new Caktimi(l.id, l.pedagogId, rnd(b.sallat).id, rnd(b.brezat).id, l.grupId));
    pop.push(new Zgjidhja(caktimet));
  }
  return pop;
}

// Seleksionim me turne.
function seleksiono(pop, k = 3) {
  let best = rnd(pop);
  for (let i = 1; i < k; i++) { const c = rnd(pop); if (c.score > best.score) best = c; }
  return best;
}

// Kryqëzim një-pikësh.
function kryqezo(p1, p2, norma) {
  if (Math.random() > norma) return klononZgjidhjen(p1);
  const pika = Math.floor(Math.random() * p1.caktimet.length);
  return new Zgjidhja([
    ...p1.caktimet.slice(0, pika).map(klononCaktimin),
    ...p2.caktimet.slice(pika).map(klononCaktimin),
  ]);
}

// Mutacion: zhvendos disa caktime në sallë/brez të tjerë.
function mutacion(z, norma, b) {
  for (const c of z.caktimet) if (Math.random() < norma) {
    c.sallaId = rnd(b.sallat).id;
    c.brezId = rnd(b.brezat).id;
  }
  z.score = null; z.breakdown = null;
  return z;
}

module.exports = { rnd, gjeneroPopullateFillestare, seleksiono, kryqezo, mutacion };
