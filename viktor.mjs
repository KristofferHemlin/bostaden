import { prova } from "./kor.mjs";
await prova("viktor", "Viktor", async (h) => {
 await h.registrera("-", "Villa eller radhus", "2021-04-15", 2450000, "Exempelvägen 3"); await h.salj("2026-03-20", 2700000); await h.borja();
 await h.svara("/export/forsaljning", { arbeten: [], kopkost: 40000, saljkost: 60000 }); await h.jamfor("Viktor, utan kvitton", { vinst: 150000 });
});
