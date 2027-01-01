import { kor } from "./rigg.mjs"; import { rakna } from "./rakna.mjs";
const fmt = (n) => Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " kr";
export async function prova(id, person, f) {
  await kor("facit-" + id, { person, namn: id }, async (h) => {
    const { knapp, ga } = h;
    h.nykv = async (k) => { const p = h.p; await ga("/kostnad/nytt?fran=/"); await p.locator("input[name=totalbelopp]").fill(String(k.t).replace(".", ","));
      if (k.rot) { await p.getByText("Ja", { exact: true }).nth(0).click(); await p.locator("input[name=rot_utnyttjat]").fill(String(k.rot)); }
      if (k.priv) { await p.getByText("Ja", { exact: true }).nth(1).click(); await p.locator("input[name=privatbelopp]").fill(String(k.priv)); }
      await h.datum(k.d); await p.locator("input[name=leverantor]").fill(k.lev ?? "Provfirman AB"); await p.locator("textarea").fill(k.n); await knapp("Spara kvitto");
      await p.waitForTimeout(250); if (await p.getByRole("button", { name: "Datumet stämmer" }).count()) { await knapp("Datumet stämmer"); await p.waitForTimeout(300); }
      if (await p.getByRole("button", { name: "Spara ändå" }).count()) await knapp("Spara ändå"); await p.waitForURL("**/?sparat=*"); };
    h.valj = async (namn) => { const p = h.p; await ga((h.hog ?? "/hogar") + "/valj"); for (const n of namn) await p.getByText(n, { exact: true }).first().click(); await h.lank(/^Svara för/); await p.waitForURL("**/svara?*"); };
    h.arbete = async (a, jag) => { const p = h.p; await h.valj(a.kv);
      if (a.typ === "nytt") await knapp("Ja, det är helt nytt");
      else { await p.getByText("Byggde du något nytt").waitFor(); await knapp("Nej"); await p.getByText("planlösningen").first().waitFor(); await knapp("Nej"); await knapp("Jag bytte ut något som fanns"); await knapp(a.typ === "battre" ? "Bättre kvalitet" : /^Liknande/);
        if (a.typ !== "battre" && await p.getByRole("button", { name: /^Liknande/ }).count()) await p.getByRole("button", { name: /^Liknande/ }).first().click({ timeout: 1500 }).catch(() => {});
        await p.getByRole("button", { name: new RegExp(`^${a.skick[jag ?? "k"]} – `) }).click(); await p.waitForTimeout(250); { const b = p.getByRole("button", { name: a.del ?? "Kök", exact: true }); await knapp(await b.count() ? a.del ?? "Kök" : "Annat"); } await knapp("Nästa"); await p.waitForTimeout(250);
        if (a.typ === "battre") await p.locator("input[type=text]:visible").first().fill(String(a.likv)); await p.waitForTimeout(150); }
      await p.getByText("försäkringsärende").first().waitFor();
      if (a.fors) { await knapp("Ja, försäkringen betalade"); await p.waitForTimeout(250); await p.locator("input[type=text]:visible").last().fill(String(a.fors)); } else await p.getByRole("button", { name: "Nej", exact: true }).first().click();
      await knapp("Spara"); await p.waitForURL((u) => !u.pathname.endsWith("/svara")); await h.lugn();
      if (p.url().includes("/bostaden/fragor")) { await p.getByText(h.forsta ?? "Nej", { exact: true }).first().click(); await p.waitForTimeout(200); if (h.forsta === "Ja") { const n = p.getByText("Nej", { exact: true }); if (await n.count() > 1) await n.last().click(); } await knapp("Fortsätt"); await p.waitForTimeout(600); } };
    h.bort = async (n) => { await h.valj([n]); await knapp("Räkna inte med det"); await h.p.waitForTimeout(700); };
    const spara = async () => { await h.p.waitForTimeout(250); const s = h.p.getByRole("button", { name: /^(Spara|Nästa)/ }); if (await s.count()) await s.first().click(); };
    // o: { arbeten, jag, kopkost, saljkost, tidigare:[kvittotext], efter: {text: ja/nej}, slut: "k2" }
    h.svara = (dit, o) => h.svaraAllt(dit, [
      [/redan deklarerat/i, async () => { await h.p.getByText(/^Nej/).first().click(); await spara(); }],
      [/Spara ägarandelen|Bekräfta ägarandelen/, async () => { const i = h.p.locator("input[name=agarandel]"); if (await i.count() && !(await i.inputValue())) await i.fill("100"); await h.p.getByRole("button", { name: /ägarandelen/ }).last().click(); }],
      [/gjordes arbetet|innan du sålde/i, async (t) => { const e = Object.entries(o.efter ?? {}).find(([n]) => t.includes(n)); await h.p.getByText(e[1] ? /^Ja/ : /^Nej/).first().click(); await spara(); }],
      [/Räkna inte med det/, async (t) => { console.log('SORT', t.slice(100, 900)); await h.p.getByRole('link', { name: /^(Köksluckor|Köksbänk)/ }).or(h.p.getByRole("button", { name: /^(Köksluckor|Köksbänk)/ })).first().click(); await spara(); }],
      [/Gjort om något|gjort om något/, async () => { if (!o.tidigare) { await h.p.getByText("Nej", { exact: true }).first().click(); } else { await h.p.getByText("Ja", { exact: true }).first().click(); await h.p.waitForTimeout(250); for (const n of o.tidigare) await h.p.getByText(n).first().click(); } await spara(); }],
      [/kicket/, async (t) => { const tr = o.arbeten.filter((a) => a.kv.some((n) => t.includes(n))); if (tr.length !== 1) throw new Error("skick: " + tr.length + " arbeten i " + t.slice(0, 600)); const a = tr[0]; h.skickfragor.push(a.kv[0]);
        // Den som kopt in sig svarar forst om sitt eget kop, pa en egen skarm.
        if (/Hur var skicket när (du|ni) köpte/.test(t) && !/när (du|ni) sålde/.test(t)) { await h.p.getByText(new RegExp(`^${a.skick[o.jag ?? "k"]} – `)).first().click(); await spara(); return; }
        if (/när du köpte/i.test(t) && await h.p.getByText(/^0 – /).count() > 1) await h.p.getByText(new RegExp(`^${a.skick[o.jag ?? "k"]} – `)).first().click();
        await h.p.getByText(new RegExp(`^${a.skick[o.slut ?? "s"]} – `)).last().click(); await spara(); }],
      [/bidrag för något/, async () => { const p = h.p, med = o.arbeten.filter((a) => a.bid); const kn = (n) => p.getByRole("button", { name: n, exact: true }).first().click();
        const namn = (x, a) => a.kv.some((n) => x.includes(n)); if (!med.length) { await kn("Nej"); return; } await kn("Ja"); await p.waitForTimeout(500);
        if (await p.getByText("Vilket arbete").count()) { let n = 0; for (const l of await p.locator("label:visible").all()) { const x = await l.innerText(); if (med.some((a) => namn(x, a))) { await l.locator("input").check(); n++; } } await h.lugn(); if (!n) { await kn("Tillbaka"); await kn("Nej"); return; } await kn("Nästa"); }
        for (let i = 0; i < 9; i++) { await p.waitForTimeout(400); const x = await h.text(); if (!/Hur mycket fick/.test(x)) break; const a = med.find((a) => namn(x.split("Hur mycket fick")[0], a)); if (!a) throw new Error("bidrag utan arbete: " + x.slice(0, 500)); const f = p.locator("input[type=text]:visible").first();
          if (i === 0) { await f.fill("9999999"); await p.locator("form button[type=submit]").click(); await p.getByText("Det är mer än").waitFor(); await h.lugn(); } await f.fill(String(a.bid)); await h.lugn(); await p.locator("form button[type=submit]").click(); await p.waitForTimeout(700); } }],
      [/öpkostnader/, h.fyll(o.kopkost ?? 0)], [/örsäljningsutgifter|äklar|kostade det/, h.fyll(o.saljkost ?? 0)]]);
    h.anslut = async (lank) => { const p = h.p; await ga(lank); await knapp("Anslut till bostaden"); await p.waitForTimeout(2500); if (p.url().includes("paminnelser")) await knapp("Nej tack"); if (await p.getByRole("button", { name: "Inte nu" }).count()) await knapp("Inte nu"); };
    h.skickfragor = [];
    h.jamfor = async (namn, vant) => { const t = await h.text(); const fel = [];
      for (const [k, v] of Object.entries(vant)) { const re = { r4: /grundförbättringar[^|]*\| (-?[\d ]+ kr)/i, r5: /förbättrande reparationer[^|]*\| (-?[\d ]+ kr)/i, vinst: /(?:Vinst|Förlust)[^|]*\| (-?[−\d ]+ kr)/ }[k]; const m = t.match(re); const ok = m && m[1].replace(/[−-]/, "").trim() === fmt(v); if (!ok) fel.push(`${k}: väntat ${fmt(v)}, appen ${m?.[1]}`); }
      console.log(fel.length ? "FEL " : "OK  ", namn, JSON.stringify(vant), fel.join("; ")); if (fel.length || process.env.TEXT) { console.log(t.slice(0, 1800)); if (fel.length) process.exitCode = 1; } if (h.p.__fota) await h.p.__fota(); };
    await f(h, rakna);
  });
}
// kvittolista + arbeten -> indata till rakna()
export const indata = (kv, arbeten) => arbeten.map((a) => ({ ...a, rader: [...a.kv.map((n) => { const k = kv.find((x) => x.n === n); return { b: k.t - (k.priv ?? 0), rot: k.rot ?? 0, d: k.d, fore: k.fore }; }), ...(a.extra ?? [])] }));
