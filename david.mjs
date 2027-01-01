import { prova, indata } from "./kor.mjs";
const kv = [
 { n: "Altan på baksidan", t: 62000, priv: 2000, d: "2023-06-01" }, { n: "Virke till räcket", t: 7345.5, d: "2023-07-02" },
 { n: "Badrummet, faktura", t: 135000, rot: 15000, d: "2024-09-20" }, { n: "Kakel till väggarna", t: 12500, d: "2025-01-10" },
 { n: "Lagt om taket", t: 40000, d: "2022-05-05" }, { n: "Målat fasaden", t: 18000, d: "2020-06-01" },
 { n: "Borrmaskin", t: 1290, d: "2023-03-03" }, { n: "Ny värmepump", t: 98000, rot: 12000, d: "2021-10-01" },
 { n: "Blandad faktura", t: 30000, rot: 4000, d: "2022-09-01" }, { n: "Bytte fönster", t: 54321, rot: 3210, priv: 1111, d: "2025-11-11" },
 { n: "Hyllor före köpet", t: 9000, d: "2019-01-15" }];
const A = [
 { kv: ["Altan på baksidan", "Virke till räcket"], typ: "nytt" },
 { kv: ["Badrummet, faktura", "Kakel till väggarna"], typ: "battre", likv: 115000, bid: 18000, skick: { k: 1, s: 5 }, del: "Badrum" },
 { kv: ["Lagt om taket"], typ: "liknande", fors: 25000, skick: { k: 1, s: 4 } , del: "Tak"},
 { kv: ["Målat fasaden"], typ: "liknande", skick: { k: 2, s: 5 }, del: "Fasad" },
 { kv: ["Ny värmepump"], typ: "liknande", skick: { k: 0, s: 4 } },
 { kv: ["Bytte fönster"], typ: "battre", likv: 30000, skick: { k: 2, s: 3 } }];
await prova("david", "David", async (h, rakna) => {
 await h.registrera("david-f@exempel.se", "Villa eller radhus", "2019-05-14", 3200000, "Exempelvägen 12");
 for (const k of kv) await h.nykv(k); await h.salj("2026-08-20", 4100000); await h.borja(); for (const a of A) await h.arbete(a);
 await h.bort("Borrmaskin");
 // Dela den blandade fakturan: 15 000 till altanen, 12 000 till värmepumpen, 3 000 privat. ROT ligger pa bostadens del.
 const p = h.p; await h.ga("/kostnad"); await p.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true))); await p.getByText("Blandad faktura").first().click(); await h.lugn(); await h.ga(new URL(p.url()).pathname + "/dela"); await h.knapp("Lägg till rad");
 const inp = p.locator("input[type=text]:visible"), sel = p.locator("select"); const val = [["Virke", "15000", /Altan/], ["Pump", "12000", /värmepump/], ["Grill", "3000", /^Privat/]];
 for (let i = 0; i < 3; i++) { await inp.nth(i * 2).fill(val[i][0]); await inp.nth(i * 2 + 1).fill(val[i][1]); }
 for (let i = 0; i < 3; i++) { const o = await sel.nth(i).locator("option").evaluateAll((l) => l.map((x) => [x.value, x.textContent])); const tr = o.find((x) => val[i][2].test(x[1])); if (!tr) throw new Error("val saknas: " + JSON.stringify(o)); await sel.nth(i).selectOption(tr[0]); }
 await p.screenshot({path:"/tmp/dela.png",fullPage:true}); await h.knapp("Spara uppdelningen"); await p.waitForTimeout(900); if (p.url().endsWith("/dela")) { await p.screenshot({path:"/tmp/dela2.png",fullPage:true}); throw new Error("dela: " + (await h.text()).slice(0,1500)); }
 await h.svara("/export/forsaljning", { arbeten: A, kopkost: 50000, saljkost: 90000 });
 const B = A.map((a, i) => i === 0 ? { ...a, extra: [{ b: 15000, rot: 4000 * 15 / 27, d: "2022-09-01" }] } : i === 4 ? { ...a, extra: [{ b: 12000, rot: 4000 * 12 / 27, d: "2022-09-01" }] } : a);
 const r = rakna(indata(kv, B), { kopt: "2019-05-14", sald: "2026-08-20", andel: () => 1, skick: (a) => [a.skick?.k ?? 0, a.skick?.s ?? 0] });
 await h.jamfor("David", { r4: r.r4, r5: r.r5, vinst: 4010000 - 3250000 - r.r4 - r.r5 }); console.log("skickfrågor", h.skickfragor.join(", "));
});
