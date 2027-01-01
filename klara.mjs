import { prova, indata } from "./kor.mjs";
// 24 kvitton, ett bidrag, och "Räkna inte med det" på kvittots egen sida.
const kv = [["Köksskåp och luckor", 48000, "2021-03-04"], ["Bänkskiva i ek", 9200, "2021-03-11"], ["Spis och fläkt", 14900, "2021-03-20"], ["Ny el i köket", 18500, "2021-04-02", 4200], ["Flyttade diskhon", 11200, "2021-04-09", 2600], ["Kakel ovanför bänken", 3400, "2021-04-15"],
 ["Nytt plåttak", 165000, "2022-05-03", 30000], ["Hängrännor och stuprör", 21000, "2022-05-20"], ["Takpapp och läkt", 12800, "2022-06-01"],
 ["Trall och reglar", 16400, "2023-04-10"], ["Skruv och beslag", 1250.5, "2023-04-12"], ["Byggde altanen", 32000, "2023-04-22", 7000], ["Olja till altanen", 890, "2023-05-06"],
 ["Rev ut badrummet", 24000, "2024-02-05", 6000], ["Tätskikt och kakel", 86000, "2024-02-19", 15000], ["Ny dusch och toalett", 27500, "2024-02-26"], ["El i badrummet", 9800, "2024-03-04", 2100], ["Blandare och duschvägg", 8900, "2024-03-09"], ["Silikon och lister", 640, "2024-03-15"],
 ["Tilläggsisolerade vinden", 80000, "2025-08-12"], ["Målade fasaden", 54000, "2024-08-20"], ["Krukor och jord", 1450, "2025-05-09"], ["Borrmaskin", 1290, "2025-06-14"], ["Parkett i vardagsrummet", 23800, "2025-10-02", 0, 800]].map(([n, t, d, rot = 0, priv = 0]) => ({ n, t, d, rot, priv }));
const A = [{ kv: kv.slice(0, 6).map((k) => k.n), typ: "battre", likv: 70000, skick: { k: 1, s: 4 } }, { kv: kv.slice(6, 9).map((k) => k.n), typ: "liknande", skick: { k: 1, s: 4 }, del: "Tak" }, { kv: kv.slice(9, 13).map((k) => k.n), typ: "nytt" },
 { kv: kv.slice(13, 19).map((k) => k.n), typ: "battre", likv: 120000, skick: { k: 0, s: 5 }, del: "Badrum" }, { kv: ["Tilläggsisolerade vinden"], typ: "nytt", bid: 20000 }, { kv: ["Målade fasaden"], typ: "liknande", skick: { k: 2, s: 4 }, del: "Fasad" }, { kv: ["Parkett i vardagsrummet"], typ: "liknande", skick: { k: 3, s: 5 }, del: "Golv" }];
await prova("klara", "Klara", async (h, rakna) => { const p = h.p;
 await h.registrera("-", "Villa eller radhus", "2019-02-01", 2500000, "Exempelvägen 77"); for (const k of kv) await h.nykv(k);
 // Fore forsaljningen: raknas inte med, angra, och raknas inte med igen. Summan foljer med.
 const total = async () => { await h.ga("/"); return Number((await h.text()).match(/Utgifter totalt\D*([\d\s]+?)\s*kr/)[1].replace(/\s/g, "")); };
 const fore = await total(); await p.getByText("Borrmaskin", { exact: true }).first().click().catch(() => {}); if (!p.url().includes("/kostnad/")) { await h.ga("/kostnad"); await p.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true))); await p.getByText("Borrmaskin", { exact: true }).first().click(); } await h.lugn(); const kvitto = new URL(p.url()).pathname;
 const sidan = async (k) => { await h.ga(kvitto); await p.getByRole("button", { name: k, exact: true }).click(); await p.waitForTimeout(900); await h.lugn(); };
 const kolla = (n, a, b) => { console.log(a === b ? "OK  " : "FEL ", n, a, b); if (a !== b) process.exitCode = 1; };
 await sidan("Räkna inte med det"); kolla("summan utan borrmaskinen", await total(), fore - 1290); await sidan("Räkna med det igen"); kolla("summan med den igen", await total(), fore); await sidan("Räkna inte med det");
 await h.salj("2026-05-01", 3200000); await h.borja(); await h.ga("/export/forsaljning"); await h.krav("23 kvitton att sortera"); console.log("OK   en rad för 23 kvitton");
 for (const a of A) await h.arbete(a); await h.bort("Krukor och jord");
 await h.svara("/export/forsaljning", { arbeten: A, kopkost: 50000, saljkost: 90000 });
 const r = rakna(indata(kv, A), { kopt: "2019-02-01", sald: "2026-05-01", andel: () => 1, skick: (a) => [a.skick?.k ?? 0, a.skick?.s ?? 0] });
 await h.jamfor("Klara", { r4: r.r4, r5: r.r5, vinst: 3110000 - 2550000 - r.r4 - r.r5 });
 await h.ga("/export/underlag/forsaljning"); await p.getByText("2 kvitton räknas inte med").click(); await h.krav("Borrmaskin", "Krukor och jord", "Du har valt att inte räkna med det"); await h.lugn(); console.log("OK   underlaget visar de två");
});
