/* weights.js — pesha të konfigurueshme për funksionin objektiv (pika 4).
   Kufizimet e rënda kanë peshë shumë më të madhe se ato të buta. */
const PESHAT_PARAZGJEDHURA = {
  // Kufizime të rënda
  LECTURER_CONFLICT: 1000,
  ROOM_CONFLICT: 1000,
  GROUP_CONFLICT: 1000,
  CAPACITY: 500,
  ROOM_TYPE: 500,
  AVAILABILITY: 800,
  // Kufizime të buta
  PREFERENCE: 20,
  GAP: 10,
  BALANCE: 15,
  DAILY_LOAD: 12,
};

// Baza nga e cila zbritet (pikët maksimale teorike)
const PIKE_BAZE = 100000;

module.exports = { PESHAT_PARAZGJEDHURA, PIKE_BAZE };
