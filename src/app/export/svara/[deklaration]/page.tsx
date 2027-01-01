// En fraga i taget (docs/design.md, "Checklistan", ny form 2026-12-16).
//
// Utan `fraga`: den forsta obesvarade fragan i checklistans ordning, och nar
// ingen aterstar deklarationen. Sidan har inget eget tillstand – ett sparat
// svar later nasta fraga visas pa samma adress – sa ordningen och vad som ar
// besvarat avgors bara av deklarationen (src/doman/deklarationer.ts).
// `av` ar antalet sedan hon borjade och `kvar` antalet nar hon senast lamnade
// sidan, for "Fråga N av M" (src/lib/fragans-nummer.ts).
//
// Med `fraga`: just den fragan, fran "Ändra", och sparandet leder tillbaka
// till checklistan.
//
// Svaren sparas med samma komponenter och serveratgarder som forut. En fraga
// med en egen sida visar knappen "Svara", som oppnar den sidan med vagen
// tillbaka hit. Andelen, samma del och skicket oppnas direkt, utan knappen
// (beslutat av Kristoffer 2026-12-27); deras tillbakalank leder da till
// deklarationen och inte hit, som annars skulle oppna sidan igen
// (src/lib/tillbaka.ts, bakatFranFragan).

import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Kort, PRIMARKNAPP_KLASS, Skarm } from "@/components/skarm";
import { Fragehuvud } from "@/components/fragehuvud";
import { bostadHeader } from "@/lib/bostad-header";
import { antaletEfterSvar, fragansNummer } from "@/lib/fragans-nummer";
import { sorteringAvKvittot } from "@/lib/hogar";
import { NASTA, SVARA, deklarationensRubrik, fragansRadtext, fragornaGaller } from "@/lib/deklaration-text";
import { hamtaDeklarationerna } from "@/lib/deklarationer";
import { kopteInSig } from "@/doman/agarperioder";
import { kravBostad } from "@/lib/session";
import { deklarationensAdress, svaraAdress, utanForslag } from "@/lib/tillbaka";
import { antalAttSortera, valjKvittonAdress } from "@/lib/forslagets-vag";
import { DEKLARATIONSFORSLAG, SEDAN_FRAGAR_VI_OM, vadSaldesDenFor } from "@/lib/underlag-text";
import { fragansId, ordnadeFragor } from "../../checklista";
import { BidragSvar } from "../../bidrag-svar";
import { ArbeteForeForsaljningenSvar, KvittofragaSvar, KopkostnaderSvar, PrisSvar, RedanDeklareradSvar, UtgifterSvar, type Vidare } from "../../deklaration-svar";
import { FORSALJNINGSPRIS_HELA_BOSTADEN } from "@/app/forsaljning/validering";
import { SkickVidDelforsaljning } from "../../delforsaljning-skick";
import { INSTALLNINGARNA, svarsvagFor } from "../../svarsvag";

export const metadata = { title: DEKLARATIONSFORSLAG };

export const dynamic = "force-dynamic";

/** Fragorna vars egen sida oppnas direkt i stallet for via knappen Svara. */
const OPPNAS_DIREKT: ReadonlySet<string> = new Set(["andelar", "samma_del", "skick"]);

/** Antalet fragor som aterstod nar hon borjade, ur adressen. */
function angivetAv(varde: string | undefined, kvar: number): number {
  const angivet = Number(varde);
  return Number.isInteger(angivet) && angivet >= kvar && angivet < 100 ? angivet : kvar;
}

export default async function SvaraSida({
  params,
  searchParams,
}: {
  params: Promise<{ deklaration: string }>;
  searchParams: Promise<{ av?: string; kvar?: string; fraga?: string }>;
}) {
  const { bostadId, anvandareId, agarandel } = await kravBostad();
  const { deklaration } = await params;
  const sok = await searchParams;
  const vy = await hamtaDeklarationerna(bostadId, anvandareId, agarandel);
  const d =
    deklaration === "forsaljning"
      ? vy.deklarationer.find((x) => x.slag === "slut")
      : vy.deklarationer.find((x) => x.slag === "del" && x.id === deklaration);
  if (!d) {
    if (deklaration === "forsaljning") redirect("/export");
    notFound();
  }
  const adress = deklarationensAdress(d);
  if (vy.forslag.get(d.id) !== "pagar") redirect(utanForslag(d));

  const fragor = ordnadeFragor(d);
  const andra = typeof sok.fraga === "string";
  const f = andra ? fragor.find((x) => fragansId(x) === sok.fraga) : fragor.find((x) => !x.besvarad);
  if (!f) redirect(andra ? `${adress}?fragor=1` : adress);
  const angivet = angivetAv(sok.av, d.kvar);
  const kvarFore = Number(sok.kvar);
  const av = Number.isInteger(kvarFore) && kvarFore > 0 ? Math.min(99, antaletEfterSvar(angivet, kvarFore, d.kvar)) : angivet;
  // Svaret gav nya fragor: antalet skrivs om i adressen, sa att nasta svar
  // raknas fran det.
  if (!andra && av !== angivet) redirect(svaraAdress(d, av));
  const hit = svaraAdress(d, av, Math.min(99, d.kvar));
  // Ett kvitto utan hog leder direkt till sorteringen av just det kvittot,
  // dar fragorna och "Räkna inte med det" finns (docs/design.md, Kristoffer
  // 2026-12-23; till dess till listan over hogar) – nar bostaden inte har
  // nagot arbete att lagga det i. Annars visas svarsrutan med arbetena
  // (fynd 2, testrundan 2026-12-27, forslag A).
  if (!andra && f.nyckel === "kvitto" && f.kvittofraga?.skal === "utan_hog" && vy.projektval.length === 0) {
    redirect(sorteringAvKvittot(f.kvittofraga.id, d, hit));
  }

  const listan = andra ? `${adress}?fragor=1` : adress;
  const vag = svarsvagFor(d, vy, andra ? adress : hit)(f);
  if (vag.slag === "sida" && OPPNAS_DIREKT.has(f.nyckel) && vag.href !== INSTALLNINGARNA) redirect(vag.href);
  const vidare: Vidare = andra ? { efter: { till: listan }, knapp: "Spara" } : { efter: { nasta: hit }, knapp: NASTA };
  const flera = vy.deklarationer.length > 1;
  const galler = fragornaGaller(d, vy.deklarationer.length);
  const fraga = vag.slag === "pris" ? vadSaldesDenFor(flera ? d.ar : null) : fragansRadtext(f, vy.fakta.delad, galler);
  // Det som aterstar efter den har fragan, i samma ordning.
  const sedan = andra ? [] : fragor.filter((x) => !x.besvarad && x !== f);
  const nyckel = fragansId(f);
  const { bostadsnamn } = bostadHeader(vy.underlag.bostad);

  return (
    <Skarm bostadsnamn={bostadsnamn} bakLank={{ href: listan, text: flera ? deklarationensRubrik(d, vy.satt !== "ensam") : DEKLARATIONSFORSLAG }}
      huvud={andra ? null : <Fragehuvud {...fragansNummer(av, d.kvar)} />}
      egnaKort
    >
      <Kort>
        <section className="p-4" data-en-fraga={nyckel}>
          {/* Fragan om bidrag har flera steg, med var sin rubrik. */}
          {vag.slag === "bidrag" ? null : <h1 className="font-rubrik text-xl text-text-primar">{fraga}</h1>}
          {vag.slag === "sida" ? (
            <Link href={vag.href} className={`${PRIMARKNAPP_KLASS} mt-5`}>
              {SVARA}
            </Link>
          ) : vag.slag === "pris" ? (
            <PrisSvar key={nyckel} hjalp={vag.delad ? FORSALJNINGSPRIS_HELA_BOSTADEN : undefined} vidare={vidare} />
          ) : vag.slag === "utgifter" ? (
            <UtgifterSvar key={nyckel} deklaration={d.id} utgifter={vag.utgifter} hjalp={vag.hjalp} vidare={vidare} />
          ) : vag.slag === "kopkostnader" ? (
            <KopkostnaderSvar key={nyckel} deklaration={d.id} kopkostnader={vag.kopkostnader} hjalp={vag.hjalp} vidare={vidare} />
          ) : vag.slag === "redan_deklarerad" ? (
            <RedanDeklareradSvar key={nyckel} deklaration={d.id} svar={vag.svar} vidare={vidare} />
          ) : vag.slag === "arbete_fore_forsaljning" && vag.kvitto ? (
            <ArbeteForeForsaljningenSvar
              key={nyckel}
              kostnadId={vag.kvitto.id}
              svar={vag.kvitto.svar}
              anteckning={vag.kvitto.anteckning}
              fraga={fraga}
              vidare={vidare}
            />
          ) : vag.slag === "kvitto" ? (
            <KvittofragaSvar
              key={nyckel}
              kvitto={vag.kvitto}
              projekt={vag.projekt}
              href={vag.href}
              fraga={fraga}
              vidare={vidare}
            />
          ) : vag.slag === "bidrag" ? (
            <BidragSvar
              key={nyckel}
              deklaration={d.id}
              projekt={vag.projekt}
              fraga={fraga}
              hjalp={vag.hjalp}
              ni={vag.ni}
              vidare={vidare}
            />
          ) : vag.slag === "skick_del" && f.projekt ? (
            <SkickVidDelforsaljning
              key={nyckel}
              projektId={f.projekt.id}
              atgard=""
              datum={d.datum}
              ar={d.ar}
              skick={vag.skick}
              kopteInSig={kopteInSig(vy.underlag.agarperioder)}
              vidare={vidare}
            />
          ) : null}
        </section>
      </Kort>
      {sedan.length > 0 ? (
        <Kort>
          <section className="p-4" data-sedan="">
            <h2 className="font-rubrik text-lg text-text-primar">{SEDAN_FRAGAR_VI_OM}</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 font-granssnitt text-sm text-text-sekundar">
              {sedan.map((x) => (
                <li key={fragansId(x)}>{fragansRadtext(x, vy.fakta.delad, galler)}</li>
              ))}
            </ul>
          </section>
        </Kort>
      ) : null}
    </Skarm>
  );
}
