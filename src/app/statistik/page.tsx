// Statistiken over bostadstipsen (beslutat av Kristoffer 2026-12-16) och
// paminnelserna via mejl (2026-12-27). Bakom
// ett losenord (src/lib/bostadstips/statistikatkomst.ts); utan en giltig kaka
// visas bara losenordsfaltet och ingenting ur databasen. Ingen lank leder
// hit. Sidan visar bara summor over alla anvandare – aldrig en enskild – se
// src/lib/bostadstips/statistik.ts. Undantaget ar ens egna provmejl.

import { cookies } from "next/headers";
import { Kort, Skarm } from "@/components/skarm";
import { bostadHeader } from "@/lib/bostad-header";
import { lasStatistikrader } from "@/lib/bostadstips/lagring";
import { SAJTER } from "@/lib/bostadstips/sokning";
import { STATISTIK_KAKA, kakanStammer } from "@/lib/bostadstips/statistikatkomst";
import { PERIOD_DAGAR, sammanstall, type Antal } from "@/lib/bostadstips/statistik";
import { kastaVanligtDatabasfel } from "@/lib/databas-fel";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";
import { lasPaminnelsestatistik, lasProvmejl } from "@/lib/paminnelser/statistik";
import { Losenordsformular } from "./losenord";
import { Paminnelser } from "./paminnelser";
import { Provmejl } from "./provmejl";

export const metadata = { title: "Statistik", robots: { index: false, follow: false } };

export const dynamic = "force-dynamic";

const SAJTNAMN = { hemnet: "Hemnet", booli: "Booli", boneo: "Boneo" } as const;

function datumText(iso: string): string {
  const [, m, d] = iso.split("-");
  return `${Number(d)}/${Number(m)}`;
}

function Rubrik({ children }: { children: React.ReactNode }) {
  return <h2 className="font-rubrik text-lg text-text-primar">{children}</h2>;
}

function Lista({ rader, tom }: { rader: Antal[]; tom: string }) {
  if (rader.length === 0) return <p className="mt-2 font-granssnitt text-sm text-text-sekundar">{tom}</p>;
  return (
    <table className="mt-2 w-full font-granssnitt text-sm">
      <tbody>
        {rader.map((r) => (
          <tr key={r.etikett} className="border-b border-linje last:border-0">
            <td className="py-2 text-text-primar">{r.etikett}</td>
            <td className="py-2 text-right tabular-nums text-text-primar">{r.antal}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default async function StatistikSida() {
  const { anvandareId, bostadId } = await kravBostad();
  const inslappt = kakanStammer((await cookies()).get(STATISTIK_KAKA)?.value);

  let bostad;
  let rader;
  let paminnelser;
  let provmejl;
  try {
    if (!inslappt) {
      bostad = await prisma.bostad.findUniqueOrThrow({ where: { id: bostadId }, select: { adress: true, upplatelseform: true } });
      return (
        <Skarm bostadsnamn={bostadHeader(bostad).bostadsnamn} rubrik="Statistik för bostadstipsen" bakLank={{ href: "/", text: "Översikt" }}>
          <Losenordsformular />
        </Skarm>
      );
    }
    [bostad, rader, paminnelser, provmejl] = await Promise.all([
      prisma.bostad.findUniqueOrThrow({ where: { id: bostadId }, select: { adress: true, upplatelseform: true } }),
      lasStatistikrader(),
      lasPaminnelsestatistik(),
      lasProvmejl(anvandareId),
    ]);
  } catch (fel) {
    kastaVanligtDatabasfel(fel, { sida: "statistik", anrop: "statistiken", anvandareId });
  }
  const { bostadsnamn } = bostadHeader(bostad);
  const s = sammanstall(rader);

  return (
    <Skarm bostadsnamn={bostadsnamn} rubrik="Statistik för bostadstipsen" bakLank={{ href: "/", text: "Översikt" }} egnaKort>
      <Kort className="p-5">
        <Rubrik>Stegen</Rubrik>
        <p className="mt-1 font-granssnitt text-sm text-text-sekundar">
          Antal olika användare som nått varje steg. Senaste {PERIOD_DAGAR} dagarna är {datumText(s.periodFran)}–
          {datumText(s.idag)}. Stegen före sparandet räknas från 16 december 2026.
        </p>
        <table className="mt-2 w-full font-granssnitt text-sm" data-tratt="">
          <thead>
            <tr className="border-b border-linje text-text-sekundar">
              <th className="py-2 text-left font-normal">Steg</th>
              <th className="py-2 text-right font-normal">{PERIOD_DAGAR} dagar</th>
              <th className="py-2 text-right font-normal">Totalt</th>
            </tr>
          </thead>
          <tbody>
            {s.tratt.map((t) => (
              <tr key={t.nyckel} data-steg={t.nyckel} className="border-b border-linje last:border-0">
                <td className="py-2 text-text-primar">{t.text}</td>
                <td className="py-2 text-right tabular-nums text-text-primar">{t.senastePerioden}</td>
                <td className="py-2 text-right tabular-nums text-text-primar">{t.totalt}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Kort>

      <Kort className="p-5">
        <Rubrik>Klick per vecka</Rubrik>
        <table className="mt-2 w-full font-granssnitt text-sm" data-klick-per-vecka="">
          <thead>
            <tr className="border-b border-linje text-text-sekundar">
              <th className="py-2 text-left font-normal">Veckan från</th>
              {SAJTER.map((sajt) => (
                <th key={sajt} className="py-2 text-right font-normal">
                  {SAJTNAMN[sajt]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {s.klickPerVecka.map((v) => (
              <tr key={v.mandag} className="border-b border-linje last:border-0">
                <td className="py-2 text-text-primar">{datumText(v.mandag)}</td>
                {SAJTER.map((sajt) => (
                  <td key={sajt} className="py-2 text-right tabular-nums text-text-primar">
                    {v.antal[sajt]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Kort>

      <Kort className="p-5">
        <Rubrik>Vad de söker efter</Rubrik>
        <p className="mt-1 font-granssnitt text-sm text-text-sekundar">
          Ur {s.antalSvar} sparade sökningar, var och en som den ser ut i dag.
        </p>
        <h3 className="mt-4 font-granssnitt text-sm font-medium text-text-primar">Kommuner</h3>
        <Lista rader={s.kommuner} tom="Inga sparade sökningar ännu." />
        <h3 className="mt-4 font-granssnitt text-sm font-medium text-text-primar">Bostadstyper</h3>
        <Lista rader={s.typer} tom="Inga sparade sökningar ännu." />
        <h3 className="mt-4 font-granssnitt text-sm font-medium text-text-primar">Antal rum</h3>
        <Lista rader={s.rumMinst} tom="Inga sparade sökningar ännu." />
        <h3 className="mt-4 font-granssnitt text-sm font-medium text-text-primar">Högsta pris</h3>
        <Lista rader={s.prisTak} tom="Inga sparade sökningar ännu." />
      </Kort>

      <Paminnelser s={paminnelser} />
      <Provmejl mejl={paminnelser.rackvidd.mejl} rader={provmejl} />
    </Skarm>
  );
}
