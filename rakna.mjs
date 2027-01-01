// Facit raknat oberoende av appens kod, direkt ur reglerna i CLAUDE.md. Allt i kronor med decimaler.
const ar = (d) => +d.slice(0, 4);
// rader: per arbete [{ b: bostadens del, rot, d: datum, fore?: bool }]
export function rakna(arbeten, f) {
  // f: { kopt, sald, nybyggd, andel(d), skick(a) => [fore, efter], delfors }
  const per = {}; const rader = [];
  for (const a of arbeten) {
    const B = a.rader.reduce((s, r) => s + r.b, 0), bet = a.rader.reduce((s, r) => s + r.b - r.rot, 0);
    const merk = a.typ === "battre" ? B - a.likv : 0;
    for (const r of a.rader) {
      const avd = r.b - r.rot - ((a.fors ?? 0) + (a.bid ?? 0)) * (r.b - r.rot) / bet;
      let g = a.typ === "nytt" ? avd : merk * r.b / B * (avd / r.b), rep = avd - g;
      if (ar(r.d) < ar(f.sald) - 5 || f.nybyggd || (a.tidigare && !f.delfors)) rep = 0;
      if (r.d < f.kopt || (r.d > f.sald && (f.delfors || !r.fore))) { g = 0; rep = 0; }
      per[ar(r.d)] = (per[ar(r.d)] ?? 0) + g + rep; rader.push({ a, r, g, rep });
    }
  }
  let R4 = 0, R5 = 0, H4 = 0, H5 = 0; const rep5 = {};
  for (const { a, r, g, rep } of rader) if (per[ar(r.d)] >= 5000 - 1e-6) {
    const s = f.skick(a), k = rep > 0 ? Math.max(0, s[1] - s[0]) / 5 : 0, an = f.andel(r.d);
    R4 += g * an; H4 += g;
    // Skatteverkets verktyg avrundar varje reparation uppat till hela kronor (matt 2026-09-15): en post per arbete, ar och andel.
    const n = [arbeten.indexOf(a), ar(r.d), an].join(); (rep5[n] ??= { s: 0, an }).s += rep * k;
  }
  const upp = (x) => Math.ceil(x - 0.02); // oren i mellanledet
  for (const { s, an } of Object.values(rep5)) { H5 += upp(s); R5 += upp(s) * an; }
  return { r4: upp(R4), r5: upp(R5), h4: upp(H4), h5: upp(H5) };
}
