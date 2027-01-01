// Steg 10: dela upp ett kvitto pa radniva (produktspec 5, 6.3 "Dela upp ar
// endast tillgangligt vid oppnad enskild post", 6.4). Varje rad far en artikel,
// ett belopp och ett mal – ett projekt, "privat" eller okopplat. Summan av
// radernas belopp maste vara lika med totalbeloppet; det valideras vid sparning.
// En redan uppdelad kostnad oppnas har med sina befintliga rader ifyllda.

import { notFound, redirect } from "next/navigation";
import { DelaUppForm } from "./form";
import Link from "next/link";
import { Kort } from "@/components/skarm";
import { AVBRYT_KLASS, Topprad, ToppradInnehall } from "@/components/kvitto/topprad";
import { tolkaHogflodetsRetur } from "@/lib/hogar";
import { sorteringTillbaka } from "@/lib/dela-upp";
import { arGiltigtId } from "@/lib/giltigt-id";
import { prisma } from "@/lib/prisma";
import { hamtaProjektnamn, hamtaProjektval } from "@/lib/projektnamn";
import { sparadDag } from "@/lib/format";
import { hamtaSorteringsurval, sorteringenGaller } from "@/lib/deklarationsforslag";
import { kravBostad } from "@/lib/session";

export const metadata = { title: "Dela upp kvittot" };

export const dynamic = "force-dynamic";

/** Oren -> ren kronsträng for inmatningsfaltet, t.ex. `102095` -> `"1020,95"`. */
function orenTillFalt(oren: number): string {
  return (oren / 100).toFixed(2).replace(".", ",");
}

/** Andel 0..1 -> procentsträng utan onodiga decimaler, t.ex. `0.6` -> `"60"`. */
function andelTillFalt(andel: number): string {
  return String(Math.round(andel * 10000) / 100);
}

export default async function DelaUppSida({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ sortera?: string }>;
}) {
  const { id } = await params;
  // Fran sorteringen (docs/design.md, "En faktura för flera arbeten"): bara
  // namn och belopp per del, och tillbaka till listan efterat. Vardet styr en
  // omdirigering och tolkas som varje annan adress dar.
  const sortera = tolkaHogflodetsRetur((await searchParams).sortera);
  // Ett id som inte ar en uuid finns inte – "finns inte", inte felgransen
  // (src/lib/giltigt-id.ts).
  if (!arGiltigtId(id)) notFound();
  const { bostadId, anvandareId } = await kravBostad();

  const [kostnad, projektRader] = await Promise.all([
    prisma.kostnad.findFirst({
      where: { id, bostad_id: bostadId },
      include: { rader: { include: { fordelningar: true } } },
    }),
    prisma.projekt.findMany({
      where: { bostad_id: bostadId },
      orderBy: [{ ar: "desc" }, { skapad_at: "asc" }],
      select: { id: true, namn: true, ar: true },
    }),
  ]);
  if (!kostnad) notFound();

  // En hog utan namn heter som i fas 1 (src/doman/genomgang.ts, projektnamnKarta).
  const projektnamn = await hamtaProjektnamn(bostadId, projektRader);
  // Namnformen – namn och ar ur kvittona – som projektlistan visar den
  // (src/lib/projektnamn.ts, hamtaProjektval).
  // Utan ett deklarationsforslag pa gang gar det inte att lagga en rad i ett
  // nytt arbete; ett arbete som en rad redan har star kvar (docs/design.md,
  // "Deklarationsförslaget").
  const dag = kostnad.dokumentdatum ?? kostnad.betaldatum;
  const sorteras = sorteringenGaller(await hamtaSorteringsurval(bostadId, anvandareId), dag ? sparadDag(dag) : null);
  const valda = new Set(kostnad.rader.flatMap((r) => r.fordelningar.map((f) => f.projekt_id)));
  const projekt = (await hamtaProjektval(bostadId, projektRader)).filter((p) => sorteras || valda.has(p.id));
  // Ett utkast har inga rader att dela – det kompletteras i inmatningsformularet.
  if (kostnad.totalbelopp === null) redirect(`/kostnad/nytt?utkast=${id}`);

  // Utgangslaget: kostnadens befintliga rader. En kostnad har alltid minst en
  // rad; ar den odelad (en rad pa hela beloppet) far anvandaren en tom rad till
  // att borja fran, sa att formularet oppnar redo att dela.
  const befintliga = kostnad.rader.map((rad) => {
    const projektFordelning = rad.fordelningar.find(
      (f) => !f.privat && f.projekt_id,
    );
    const privat = rad.fordelningar.some((f) => f.privat);
    return {
      artikel: rad.artikel,
      belopp: orenTillFalt(rad.belopp),
      mal: privat ? "privat" : (projektFordelning?.projekt_id ?? ""),
      andel: projektFordelning ? andelTillFalt(Number(projektFordelning.andel)) : "",
    };
  });
  const startRader =
    befintliga.length >= 2
      ? befintliga
      : [...befintliga, { artikel: "", belopp: "", mal: "", andel: "" }];

  // Topprad med Avbryt och titeln, och Spara fast i foten (docs/design.md,
  // "Kvittosidorna, ny form"). Avbryt leder tillbaka till kvittot.
  return (
    <div className="min-h-screen w-full bg-yta-bas">
      <Topprad
        titel="Dela upp kvittot"
        avbryt={
          <Link
            href={sortera ? sorteringTillbaka(id, sortera) : `/kostnad/${id}`}
            className={AVBRYT_KLASS}
          >
            Avbryt
          </Link>
        }
      />
      <ToppradInnehall>
        <Kort>
          <DelaUppForm
            kostnadId={id}
            totalbelopp={kostnad.totalbelopp}
            projekt={projekt}
            startRader={sortera && befintliga.length < 2 ? [{ ...startRader[0], artikel: "", belopp: "" }, startRader[1]] : startRader}
            sortera={sortera}
          />
        </Kort>
      </ToppradInnehall>
    </div>
  );
}
