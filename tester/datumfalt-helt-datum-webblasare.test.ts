import { existsSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CHROME, startaWebblasare, type Webblasare } from "./_webblasare";
import { paketera } from "./_paketera";

// Ett helt datum i årsrutan fördelas över de tre rutorna. Fyndet från resa 1
// i produktionen, 2026-12-07: "20210615" skrivet på en gång i årsrutan blev
// "2021", och månaden och dagen försvann utan ett ord. Det händer när ett
// datum klistras in eller fylls i av telefonen – en enda inmatning, inte en
// tangent i taget, så det automatiska hoppet till nästa ruta hinner aldrig.
//
// Mätmetoden: en headless Chrome, och texten skrivs med CDP:s
// Input.insertText i den ruta markören står i – samma väg som en
// inklistring. Rutornas värden och den dolda inputens ISO-datum läses ur
// sidan. Tangent för tangent prövas också, så att fördelningen inte bryter
// det vanliga sättet.

let webblasare: Webblasare;

beforeAll(async () => {
  expect(existsSync(CHROME), `Chrome behövs – sätt CHROME_SOKVAG (${CHROME})`).toBe(true);
  const skript = await paketera(`
import { createRoot } from "react-dom/client";
import { DatumFalt } from "@/components/datum-falt";
createRoot(document.getElementById("rot")).render(<form><DatumFalt name="d" /></form>);
`);
  webblasare = await startaWebblasare(
    {
      falt: `<!doctype html><html lang="sv"><head><meta charset="utf-8"></head>
<body><div id="rot"></div><script>${skript.replace(/<\/script/g, "<\\/script")}</script></body></html>`,
    },
    "kvittobo-datumfalt-",
  );
}, 90_000);

afterAll(async () => {
  await webblasare?.stang();
});

const vanta = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function oppna() {
  await webblasare.cdp("Page.navigate", { url: `${webblasare.adress}falt` });
  await vanta(600);
}

async function fokusera(ruta: "ÅÅÅÅ" | "MM" | "DD") {
  const ok = await webblasare.utvardera<boolean>(`(() => {
    const el = document.querySelector('input[placeholder="${ruta}"]');
    if (!el) return false;
    el.focus();
    return document.activeElement === el;
  })()`);
  expect(ok, `ingen ruta ${ruta}`).toBe(true);
}

async function skriv(text: string) {
  await webblasare.cdp("Input.insertText", { text });
  await vanta(150);
}

async function lage() {
  return webblasare.utvardera<{ ar: string; manad: string; dag: string; iso: string; markoren: string | null }>(`(() => {
    const v = (p) => document.querySelector('input[placeholder="' + p + '"]').value;
    return {
      ar: v("ÅÅÅÅ"), manad: v("MM"), dag: v("DD"),
      iso: document.querySelector('input[type=hidden][name=d]').value,
      markoren: document.activeElement ? document.activeElement.getAttribute("placeholder") : null,
    };
  })()`);
}

describe("ett helt datum i en inmatning", () => {
  it("åtta siffror i årsrutan fyller alla tre", async () => {
    await oppna();
    await fokusera("ÅÅÅÅ");
    await skriv("20210615");
    expect(await lage()).toEqual({ ar: "2021", manad: "06", dag: "15", iso: "2021-06-15", markoren: "DD" });
  });

  it("ett datum med bindestreck i årsrutan fyller alla tre", async () => {
    await oppna();
    await fokusera("ÅÅÅÅ");
    await skriv("2021-06-15");
    expect(await lage()).toEqual({ ar: "2021", manad: "06", dag: "15", iso: "2021-06-15", markoren: "DD" });
  });

  it("månad och dag i månadsrutan fyller båda", async () => {
    await oppna();
    await fokusera("ÅÅÅÅ");
    await skriv("2021");
    await skriv("0615");
    expect(await lage()).toEqual({ ar: "2021", manad: "06", dag: "15", iso: "2021-06-15", markoren: "DD" });
  });

  it("tangent för tangent fungerar som förut", async () => {
    await oppna();
    await fokusera("ÅÅÅÅ");
    for (const tecken of "20210615") await skriv(tecken);
    expect(await lage()).toEqual({ ar: "2021", manad: "06", dag: "15", iso: "2021-06-15", markoren: "DD" });
  });

  it("fler siffror än ett datum: resten kastas, inget hamnar fel", async () => {
    await oppna();
    await fokusera("ÅÅÅÅ");
    await skriv("202106159");
    expect(await lage()).toEqual({ ar: "2021", manad: "06", dag: "15", iso: "2021-06-15", markoren: "DD" });
  });
});
