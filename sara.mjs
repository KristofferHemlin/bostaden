import { prova, indata } from "./kor.mjs";
const kv = [["Byggde nytt badrum", 100000, "2023-05-01"], ["Bytte fönster", 45000, "2023-08-01", 6000], ["Byggde altan", 90000, "2024-06-01", 9000, 1500], ["Målade om fasaden", 60000, "2025-06-01"], ["Ny kyl", 12990, "2025-02-01"], ["Bytte tak", 130000, "2025-09-01", 20000], ["Verktyg", 2400, "2023-02-02"], ["Staket", 8800, "2024-07-01"], ["Takrännor", 7777, "2025-10-01", 777], ["Brädor till altanen", 6400, "2024-08-01"], ["Tapeter", 5600, "2023-11-11", 0, 600]].map(([n, t, d, rot, priv]) => ({ n, t, d, rot, priv }));
// skick: k = Saras kop, a = Alis kop, d = nar Sara salde andelen, s = slutforsaljningen
const A = [{ kv: ["Byggde nytt badrum"], typ: "nytt" }, { kv: ["Bytte fönster"], typ: "battre", likv: 30000, bid: 8000, skick: { k: 1, a: 5, d: 5, s: 4 }, del: "Fönster" }, { kv: ["Byggde altan", "Brädor till altanen"], typ: "nytt" }, { kv: ["Målade om fasaden"], typ: "liknande", skick: { k: 2, a: 3, s: 5 }, del: "Fasad" }, { kv: ["Ny kyl"], typ: "liknande", skick: { k: 3, a: 2, s: 5 } }, { kv: ["Bytte tak", "Takrännor"], typ: "battre", likv: 100000, fors: 15000, bid: 6000, skick: { k: 1, a: 1, s: 5 }, del: "Tak" }, { kv: ["Staket"], typ: "nytt" }, { kv: ["Tapeter"], typ: "liknande", skick: { k: 2, a: 4, d: 4, s: 3 } }];
const fore = (a) => a.kv.every((n) => kv.find((k) => k.n === n).d < "2024-01-01");
await prova("sara", "Sara och Ali", async (h, rakna) => { let p = h.p; const sara = p;
 await h.registrera("sara-f@exempel.se", "Villa eller radhus", "2023-01-01", 1000000, "Exempelvägen 14");
 await h.ga("/bostaden/andel"); await p.locator("input[name=agarandel]").fill("50"); await h.knapp("Spara ägarandelen"); await p.locator("input[name=epost]").waitFor(); await p.locator("input[name=epost]").fill(process.env.EPOST.replace("NAMN", "ali")); await p.locator("input[name=inbjuden_andel]").fill("50"); await h.knapp("Nej, senare"); await p.getByRole("button", { name: /öpte|Köp/ }).last().click(); await p.waitForTimeout(200); await h.datum("2024-01-01"); await p.locator("input[name=kop_pris]").fill("500000"); await h.knapp("Skapa inbjudan"); await p.getByLabel("Länk till inbjudan").waitFor(); const lank = new URL(await p.getByLabel("Länk till inbjudan").inputValue()).pathname;
 const ali = await h.person("ali"); h.byt(ali); await h.anslut(lank); for (const k of kv) { h.byt(k.d >= "2024" && kv.indexOf(k) % 2 ? ali : sara); await h.nykv(k); }
 h.byt(sara); p = sara; await h.ga("/export"); const id = (await p.locator('a[href^="/export/forslag/"]').first().getAttribute("href")).split("/").pop(), del = "/export/delforsaljning/" + id;
 await h.borja(id); for (const a of A.filter(fore)) await h.arbete(a); await h.bort("Verktyg"); await h.svara(del, { arbeten: A, kopkost: 20000, saljkost: 10000, slut: "d" });
 const kopt = "2023-01-01", sald = "2026-01-10", D = indata(kv, A);
 const d = rakna(D, { kopt, sald: "2024-01-01", delfors: true, andel: (x) => x < "2024-01-01" ? .5 : 0, skick: (a) => [a.skick?.k ?? 0, a.skick?.d ?? 0] });
 await h.jamfor("Sara, delförsäljningen", { r4: d.r4, r5: d.r5, vinst: 490000 - 510000 - d.r4 - d.r5 });
 await h.salj(sald, 1400000); await h.borja(); for (const a of A.filter((a) => !fore(a))) await h.arbete(a);
 const s = rakna(D, { kopt, sald, andel: () => .5, skick: (a) => [a.skick?.k ?? 0, a.skick?.s ?? 0] });
 await h.svara("/export/forsaljning", { arbeten: A, kopkost: 20000, saljkost: 40000 }); await h.jamfor("Sara, slutförsäljningen", { r4: s.r4, r5: s.r5, vinst: 680000 - 510000 - s.r4 - s.r5 });
 h.byt(ali); h.pris = 1400000; h.skickfragor.length = 0; await h.borja(); await h.svara("/export/forsaljning", { arbeten: A, jag: "a", kopkost: 7500, saljkost: 40000 });
 const a = rakna(D, { kopt, sald, andel: (x) => x < "2024-01-01" ? 0 : .5, skick: (x) => [x.skick?.a ?? 0, x.skick?.s ?? 0] }); await h.jamfor("Ali, slutförsäljningen", { r4: a.r4, r5: a.r5, vinst: 680000 - 507500 - a.r4 - a.r5 }); console.log("Alis skickfrågor", h.skickfragor.join(", "));
});
