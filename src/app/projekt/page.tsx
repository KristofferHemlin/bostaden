// Projektlistan (produktspec 7, docs/design.md "Projektlistan" och
// "Projektsidorna, ny form"). Rubriken med antalet, den orange knappen,
// forklaringen av kategorierna, kortet for kvitton utan projekt nar det
// galler, och projekten i ett kort – en rad per projekt.
//
// Ingen arsgruppering: ett projekt hor inte till ett ar, det ar kvittona som
// gor det (docs/design.md, "Listan grupperas inte på år"). Aret star pa
// raden, ur kvittonas betaldatum. Ordningen ar nyast skapade forst –
// sparandet leder hit, och raden overst ar bekraftelsen.
//
// Raden visar inga kvitton och inget antal kvitton (ny form 2026-12-13):
// kvittona star pa projektets sida.

import Link from "next/link";
import { KategoriInfo } from "./kategori-info";
import { Kort, PRIMARKNAPP_KLASS, Skarm } from "@/components/skarm";
import { PlusIkon } from "@/components/oversiktsikoner";
import { KVITTON_UTAN_PROJEKT_RAD_KORT, KvittonUtanProjektKort } from "@/app/kostnad/kvitton-utan-projekt";
import { projektSumma } from "@/doman/berakningar";
import { atgardKategoriText } from "@/doman/fragetradet";
import { antalKvittonUtanProjekt, projektnamnKarta, raknasInteMedIder } from "@/doman/genomgang";
import { slaUppRegelparameter } from "@/doman/regelparameter";
import { bostadHeader } from "@/lib/bostad-header";
import { hamtaBostadsdata } from "@/lib/doman-fran-db";
import { idagISverige } from "@/lib/datum";
import { formateraKronor, sparadDag } from "@/lib/format";
import { projektarTextKarta } from "@/lib/projektar";
import { antalProjektText, obesvaratIProjektet, obesvaratKortText } from "@/lib/projektets-svar";
import { innehavsgranser, projektSummaSomRaknasInte, varavRaknasInteText } from "@/lib/raknas-inte-i-underlaget";
import { kravBostad } from "@/lib/session";

export const metadata = { title: "Projekt" };

export const dynamic = "force-dynamic";

export default async function ProjektlistaSida() {
  const { bostadId } = await kravBostad();
  const { bostad, projekt, projektRader, kostnader, kostnadRader, regelparametrar } =
    await hamtaBostadsdata(bostadId);
  const { bostadsnamn } = bostadHeader(bostad);

  // Tidsfonstret for reparationer, som informationsknappen namner. Ur
  // regelparametern for forsaljningsdatumet eller, fore forsaljningen, i dag.
  const fonsterAr = slaUppRegelparameter(
    regelparametrar,
    "reparationsfonster_ar",
    bostad.forsaljningsdatum
      ? sparadDag(bostad.forsaljningsdatum)
      : idagISverige(),
  );

  // Samma kort och samma villkor som i kvittolistan (docs/design.md,
  // "Projektsidorna, ny form"): kvitton som varken ar arkiverade eller
  // kopplade, tomma utkast oraknade (hamtaBostadsdata).
  // Sedan 2026-12-20 utom svaret "Räkna inte med det", som knuffen pa
  // deklarationen (antalKvittonUtanProjekt).
  const antalUtanProjekt = antalKvittonUtanProjekt(kostnader, raknasInteMedIder(kostnadRader));

  // En hog utan namn heter som i fas 1 (src/doman/genomgang.ts).
  const projektnamn = projektnamnKarta(projektRader, kostnadRader);
  const domanProjekt = new Map(projekt.map((p) => [p.id, p]));

  // Nyast skapade forst, med id som andra nyckel: tva projekt med samma
  // tidsstampel far aldrig en ordning som avgors av slumpen (CLAUDE.md,
  // "Lika tidsstämplar är ingen ordning").
  const iOrdning = [...projektRader].sort(
    (a, b) => b.skapad_at.getTime() - a.skapad_at.getTime() || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0),
  );

  const arText = projektarTextKarta(projektRader, kostnadRader);
  const granser = innehavsgranser(bostad);

  const rader = iOrdning.map((p) => {
    const harKvitton = kostnadRader.some((k) =>
      k.rader.some((r) => r.fordelningar.some((f) => f.projekt_id === p.id)),
    );
    // Hur mycket av summan som aldrig kommer att raknas – samma tal och samma
    // lydelse som projektsidan och skarmen Kvittona (docs/design.md, "Och
    // summan säger vad den innehåller").
    const varav = projektSummaSomRaknasInte(kostnader, p.id, granser);
    // Det forsta som vantar pa henne – listans enda signal (docs/design.md,
    // "Projektsidorna, ny form"). Ersatter vad projektet raknas som pa raden.
    const obesvarat = obesvaratIProjektet(domanProjekt.get(p.id)!, kostnader)[0];
    const andra = obesvarat
      ? obesvaratKortText(obesvarat, atgardKategoriText(null, null))
      : atgardKategoriText(p.atgardstyp, p.battre_kvalitet);
    return {
      id: p.id,
      namn: projektnamn.get(p.id) ?? p.namn,
      // Aren ur kvittonas betaldatum (projektarTextKarta): "2025–2026" over
      // ett arsskifte, och inget ar utan betalt kvitto.
      status: [arText.get(p.id), andra].filter(Boolean).join(" · "),
      vantar: obesvarat !== undefined,
      belopp: harKvitton ? formateraKronor(projektSumma(kostnader, p)) : null,
      varav: varav > 0 ? varavRaknasInteText(varav) : null,
    };
  });

  const skapa = (
    <Link href="/projekt/nytt" className={`${PRIMARKNAPP_KLASS} gap-2`}>
      <PlusIkon />
      Skapa projekt
    </Link>
  );

  return (
    <Skarm bostadsnamn={bostadsnamn} egnaKort>
      {/* Rubriken med antalet till hoger, knappen under och forklaringen
          under knappen (docs/design.md, "Projektsidorna, ny form"). */}
      <div className="flex flex-col gap-3 px-1">
        <div className="flex items-baseline justify-between gap-3">
          <h1 className="font-rubrik text-xl text-text-primar sm:text-2xl">Projekt</h1>
          {rader.length > 0 ? (
            <span className="font-granssnitt text-sm text-text-sekundar" data-antal-projekt="">
              {antalProjektText(rader.length)}
            </span>
          ) : null}
        </div>
        {rader.length > 0 ? (
          <>
            {skapa}
            <KategoriInfo fonsterAr={fonsterAr} />
          </>
        ) : null}
      </div>

      <KvittonUtanProjektKort antal={antalUtanProjekt} rad={KVITTON_UTAN_PROJEKT_RAD_KORT} />

      {rader.length === 0 ? (
        // Tomlaget i kvittolistans form: ett kort med rubriken, texten och
        // den orange knappen, med dagens texter.
        <Kort className="p-5">
          <p className="font-rubrik text-lg text-text-primar">Berätta vad du gjort</p>
          <p className="mt-1 font-granssnitt text-sm text-text-sekundar">
            Ett projekt samlar allt du gjort med en och samma sak – till exempel
            att måla sovrummet. Du beskriver vad du gjorde och väljer sedan
            vilka kvitton som hörde dit.
          </p>
          {/* Vad fragorna avgor (docs/design.md, "Varför projekt, och
              knuffen från deklarationen", 2026-12-18). */}
          <p className="mt-2 font-granssnitt text-sm text-text-sekundar">
            Frågorna avgör om det räknas som förbättring eller reparation, och därmed hur mycket som får dras av när
            du säljer.
          </p>
          <div className="mt-4">{skapa}</div>
        </Kort>
      ) : (
        <Kort>
          <ul className="divide-y divide-linje">
            {rader.map((r) => (
              // Utstrackt lank (docs/design.md, "Listrader"): namnet ar
              // lanken och dess ::after tacker hela raden, som bar relative
              // och hovringen.
              <li key={r.id} data-projektrad="">
                <div className="relative flex items-baseline justify-between gap-3 p-4 transition-colors hover:bg-yta-hover">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-rubrik text-base text-text-primar">
                      <Link href={`/projekt/${r.id}`} className="after:absolute after:inset-0 after:content-['']">
                        {r.namn}
                      </Link>
                    </p>
                    {/* Under namnet, aldrig i beloppets spalt (docs/design.md,
                        Projektlistan, "varav står under namnet"). */}
                    {r.varav ? (
                      <p className="mt-0.5 font-granssnitt text-sm text-text-sekundar">{r.varav}</p>
                    ) : null}
                    <p className="mt-0.5 flex items-center gap-1.5 font-granssnitt text-sm text-text-sekundar">
                      {r.vantar ? (
                        <span aria-hidden className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-accent" data-atgardsprick="" />
                      ) : null}
                      <span>{r.status}</span>
                    </p>
                  </div>
                  {/* Ett projekt utan kvitton har inget belopp – "0 kr" vore
                      ett matt tal (docs/design.md, Projektlistan). */}
                  {r.belopp ? (
                    <span className="shrink-0 font-rubrik text-base tabular-nums text-text-primar">{r.belopp}</span>
                  ) : (
                    <span className="shrink-0 font-granssnitt text-sm text-text-sekundar">Inga kvitton än</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Kort>
      )}
    </Skarm>
  );
}
