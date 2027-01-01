// Kor mot kvittobo.com i de fonster som redan ar oppna och inloggade (CDP), ett per person.
// Skriver aldrig losenord. Ror bara testkontona.
import { createRequire } from "node:module";
import { appendFileSync, mkdirSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
const { chromium } = createRequire(process.env.PW ?? "/opt/node-tools/node_modules/")(process.env.PWNAMN ?? "playwright");
export const BAS = process.env.BAS ?? "https://kvittobo.com";
const NAMN = ["david", "viktor", "nora", "emma", "lina", "maja", "omar", "sara", "ali", "lydia", "joakim", "klara"];
const UT = process.env.UT ?? "/tmp/kvittobo-test-kvall/bilder/";
async function fonster(namn) {
  const b = await chromium.connectOverCDP(`http://127.0.0.1:${Number(process.env.PORT0 ?? 9321) + NAMN.indexOf(namn)}`); const c = b.contexts()[0];
  const p = c.pages().find((x) => x.url().startsWith(BAS)) ?? c.pages()[0]; p.setDefaultTimeout(20000); await p.setViewportSize({ width: 390, height: 780 }); p.__namn = namn; p.__b = b;
  // Bild av varje ny skarm personen moter, med en rad text: till UI/UX och produktansvarig.
  const ut = UT + namn + "/"; if (existsSync(ut)) rmSync(ut, { recursive: true }); mkdirSync(ut, { recursive: true }); let n = 0, sist = "";
  p.__fota = async () => { try { const t = await p.evaluate(() => document.body.innerText); const nyckel = createHash("md5").update(p.url() + t).digest("hex"); if (nyckel === sist) return; sist = nyckel; n++; const v = new URL(p.url()).pathname.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, "id"); const fil = `${String(n).padStart(3, "0")}${v.replace(/\//g, "-")}.jpg`;
    const sh = await p.evaluate(() => document.documentElement.scrollHeight), hog = sh > 780 && sh < 4000; if (hog) { await p.setViewportSize({ width: 390, height: sh }); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(80); } await p.screenshot({ path: ut + fil, type: "jpeg", quality: 60, fullPage: true }); if (hog) await p.setViewportSize({ width: 390, height: 780 }); const h1 = await p.evaluate(() => [...document.querySelectorAll("h1,h2")].filter((e) => e.offsetParent).map((e) => e.innerText.trim()).filter(Boolean)[0] ?? ""); appendFileSync(ut + "rubriker.txt", `${fil} | ${h1.replace(/\s+/g, " ")}\n`); appendFileSync(ut + "steg.txt", `${fil} | ${v} | ${t.replace(/\s+/g, " ").slice(0, 400)}\n`); } catch {} };
  p.on("console", (m) => { if (m.type() === "error") appendFileSync(ut + "konsol.txt", m.text().slice(0, 300) + "\n"); }); p.on("response", (r) => { if (r.status() >= 500) appendFileSync(ut + "konsol.txt", r.status() + " " + r.url().slice(0, 200) + "\n"); });
  return p;
}
export async function starta(id, namn) {
  let p = await fonster(namn); const c = p.context(), b = p.__b, alla = [b];
  const lista = [];
  const lugn = async () => { await p.waitForLoadState("networkidle").catch(() => {}); await p.waitForTimeout(250); await p.__fota?.(); };
  const h = {
    p, c, b, lista, lugn,
    fas: (n, om) => { lista.push({ fas: n, om }); },
    del: (d, spar, om) => { lista.push({ del: d, spar, om }); },
    ga: async (v) => { await p.goto(BAS + v); await lugn(); },
    knapp: async (n) => { await p.getByRole("button", { name: n, exact: true }).first().click(); await lugn(); },
    lank: async (n) => { await p.getByRole("link", { name: n }).first().click(); await lugn(); },
    datum: async (d) => { const [y, m, dd] = d.split("-"); await p.getByPlaceholder("ÅÅÅÅ").first().fill(y); await p.getByPlaceholder("MM").first().fill(m); await p.getByPlaceholder("DD").first().fill(dd); },
    // En till person i samma flode, med egen inloggning. byt(q) gor att allt nedan galler den sidan.
    person: async (namn) => { const q = await fonster(namn); alla.push(q.__b); return q; },
    byt: (q) => { p = q; h.p = q; },
    registrera: async (epost, typ, datum, pris, adress) => {
if (!p.url().includes("/registrera")) await h.ga("/registrera");
      await h.bostad(typ, datum, pris, adress); await p.waitForURL("**/paminnelser"); await h.knapp("Nej tack"); await p.waitForURL((u) => u.pathname === "/"); await h.knapp("Inte nu");
    },
    bostad: async (typ, datum, pris, adress) => { await h.knapp(typ); await h.datum(datum); await p.locator("input[name=adress]").fill(adress); await p.locator("input[name=kopeskilling]").fill(String(pris)); await h.knapp("Spara bostad"); },
    kvitto: async (belopp, datum, lev, text) => { await h.ga("/kostnad/nytt?fran=/"); await p.locator("input[name=totalbelopp]").fill(String(belopp)); await h.datum(datum); await p.locator("input[name=leverantor]").fill(lev); await p.locator("textarea").fill(text); await h.knapp("Spara kvitto"); await h.knapp("Spara ändå"); await p.waitForURL("**/?sparat=*"); },
    // Sorterar ett kvitto. s = { nytt } eller { likvardigt?: "50000", skick: "1" }, agare = svaret om forsta agaren.
    sortera: async (text, s) => {
      await h.ga((h.hog ?? "/hogar") + "/valj"); await p.getByText(text).first().click(); await h.lank(/^Svara för/); await p.waitForURL("**/svara?*");
      if (s.nytt) { await h.knapp("Ja, det är helt nytt"); await p.getByText("försäkringsärende").first().waitFor(); await h.knapp("Nej"); }
      else {
        await p.getByText("Byggde du något nytt").waitFor(); await h.knapp("Nej"); await p.getByText("planlösningen").first().waitFor(); await h.knapp("Nej"); await h.knapp("Jag bytte ut något som fanns");
        await h.knapp(s.likvardigt ? "Bättre kvalitet" : /^Liknande/); await p.getByRole("button", { name: new RegExp(`^${s.skick} – `) }).click();
        await p.waitForTimeout(250); await h.knapp(s.del ?? "Kök"); if (s.forut) await s.forut(); await h.knapp("Nästa"); await p.waitForTimeout(250);
        if (s.likvardigt) await p.locator("input[type=text]:visible").first().fill(s.likvardigt);
        await p.waitForTimeout(200); const nej = p.getByRole("button", { name: "Nej", exact: true }); if (await nej.count()) await nej.first().click();
      }
      await h.knapp("Spara"); await p.waitForURL((u) => !u.pathname.endsWith("/svara")); await lugn();
      if (p.url().includes("/bostaden/fragor")) { if (s.vidAgare) await s.vidAgare(); await p.getByText(s.agare ?? "Nej", { exact: true }).first().click(); await p.waitForTimeout(200);
        if (s.agare === "Ja") { const n = p.getByText("Nej", { exact: true }); if (await n.count() > 1) await n.last().click(); } if (s.efterAgare) await s.efterAgare(); await h.knapp("Fortsätt"); await p.waitForTimeout(700); }
    },
    // Gar igenom deklarationens fragor. regler: [[/text pa sidan/, async () => svar], ...]. Stannar nar deklarationen ar klar.
    svaraAllt: async (dit, regler0) => { const regler = [[/Vad såldes bostaden för/, async () => { await p.locator("input[type=text]:visible").first().fill(String(h.pris)); await h.knapp("Nästa"); }], ...regler0];
      await h.ga(dit); await h.lank("Svara på frågorna"); await p.waitForURL((u) => u.pathname !== dit); const gjort = {};
      for (let i = 0; i < 30; i++) {
        await lugn(); if (new URL(p.url()).pathname === "/export") await h.ga(dit); if (new URL(p.url()).pathname === dit) { if (await p.getByRole("link", { name: "Svara på frågorna" }).count()) { await h.lank("Svara på frågorna"); await p.waitForTimeout(600); continue; } return; }
        if (new URL(p.url()).pathname.endsWith("/valj")) { await p.locator("main label:visible, main button[aria-pressed]:visible").first().click(); await h.lank(/^Svara för/); await p.waitForURL("**/svara?*"); await lugn(); }
        const t = (await h.text()).split("Sedan frågar vi om")[0]; const r = regler.find(([m]) => m.test(t)); if (!r) throw new Error("ingen regel: " + p.url() + " " + t.slice(0, 700));
        gjort[r[0]] = (gjort[r[0]] ?? 0) + 1; if (gjort[r[0]] > 12) throw new Error("fastnade: " + t.slice(0, 700));
        await r[1](t); await p.waitForTimeout(900);
      }
    },
    fyll: (v, n = "Nästa") => async () => { await p.locator("input[type=text]:visible").first().fill(String(v)); await h.knapp(n); },
    skick: (v) => async (t) => { const k = typeof v === "function" ? v(t) : v; await p.getByText(new RegExp(`^${k} – `)).first().click(); await p.getByRole("button", { name: /^Spara/ }).first().click(); },
    salj: async (datum, pris) => { await h.ga("/forsaljning"); await h.datum(datum); h.pris = pris; await p.locator("button[type=submit]").last().click(); await p.waitForURL((u) => u.pathname !== "/forsaljning"); await lugn(); },
    // Borjar ett deklarationsforslag. vad = "forsaljning" eller delforsaljningens id.
    borja: async (vad = "forsaljning") => { h.hog = vad === "forsaljning" ? "/hogar" : "/hogar/" + vad; await h.ga("/export/forslag/" + vad); await h.knapp("Börja"); await p.waitForURL((u) => !u.pathname.startsWith("/export/forslag/")); await lugn(); },
    text: async () => (await p.evaluate(() => document.body.innerText)).replace(/\u00a0/g, " ").replace(/\n+/g, " | "),
    krav: async (...tal) => { const t = await h.text(); for (const x of tal) if (!t.includes(x)) throw new Error(`"${x}" saknas: ${t.slice(0, 900)}`); },
    visa: async (n = 1500) => { console.log("###", p.url(), (await h.text()).slice(0, n), "\nKNAPPAR", (await p.locator("button:visible,a:visible").evaluateAll((l) => l.map((a) => (a.innerText || a.getAttribute("aria-label") || "").replace(/\s+/g, " ").slice(0, 45) + (a.href ? "→" + a.getAttribute("href") : "")))).join(" ; ")); },
    slut: async () => { for (const x of alla) await x.close().catch(() => {}); },
  };
  return h;
}
export async function kor(id, data, f) {
  const h = await starta(id, data.namn);
  try { await f(h); } catch (e) { console.log("FEL", id, e.message.slice(0, 500)); await h.visa(1200).catch(() => {}); process.exitCode = 1; }
  await h.slut(data);
}
