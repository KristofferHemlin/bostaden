// Steg 7: exportvyn. K6A-sammanstallningen (hjalpblankett SKV 2197) pa skarm –
// sida 1 med grundforbattringar, sida 2 med forbattrande reparationer inklusive
// kolumnen for avdragsgill del efter forslitning, och de tva summorna utpekade
// som ruta 4 och ruta 5. Ingen PDF, inga bilagor – det ar steg 9/14.
//
// Sidan gar alltid att oppna, aven innan bostaden ar sald (docs/design.md,
// Exportvyn). Utan forsaljningsdatum visas sida 1 komplett (grundforbattringar
// saknar tidsgrans) och sida 2 med sina rader men utan avdragsgill kolumn –
// femarsregeln och forslitningen utgar fran forsaljningsdatumet. "Markera som
// sald" ligger da som en knapp langst ned, aldrig som en sparr framfor sidan.
//
// All berakning bor i src/doman/export-k6a.ts. Har komponeras den bara. Ingen ny
// domanregel. Struktur och farger: docs/design.md (metrikblock-monstret ateranvands
// for ruta 4/5; inget rott/gront for status).
//
// Underlaget raknas med lasarens andel nar medlemmarnas andelar gar ihop –
// summan hogst 100 % – oavsett hur manga som delar bostaden (CLAUDE.md,
// "Agarandel"). Talet bredvid "Förs till" ar da hennes eget, och rutan om den
// egna andelen sager varfor bade hela bostadens belopp och andelen visas.
//
// Ingen rad ber henne sjalv ta sin andel. En sadan stod overst fram till
// 2026-10-20 – "Du äger 50 % – det är den andelen du för in i din
// deklaration." – skriven medan talet var hela bostadens. Nar talet lagades
// bad den henne ta 50 % av sina egna 50 % (docs/design.md, "Samägande –
// medlemskapet").
//
// Gar andelarna inte ihop finns ingen andel att lita pa: beloppen ar hela
// bostadens, och overst star att sammanstallningen galler hela bostaden och
// att var och en deklarerar sin andel av den. Varken raden Agarandel eller
// rutan om den egna andelen visas, och etiketten "Förs till K5" uteblir – den
// far bara sta bredvid ett tal som ar lasarens eget (rutorForLasaren).
//
// Ar lasarens egen andel inte angiven ar det ett tredje lage (CLAUDE.md,
// "Andelen ar null tills den besvarats"): underlaget multipliceras inte,
// talet ar hela bostadens med etiketten och avrundningen kvar, raden
// Agarandel sager "Inte angiven" med vagen dit, och raden under varje
// Förs till-tal sager att talet galler hela bostaden – intill talet, inte i en
// ruta ovanfor.

import Link from "next/link";
import {
  Avdelningsrubrik,
  Friskrivning,
  Kort,
  Meddelanderuta,
  PRIMARKNAPP_KLASS,
  SEKUNDARKNAPP_KLASS,
  Skarm,
} from "@/components/skarm";
import {
  beloppIKolumnen,
  byggK6aExport,
  type K6aExport,
  VantarPaBostadsfragor,
  type K6aExportrad,
  OgiltigAgarandel,
} from "@/doman/export-k6a";
import {
  andelForTvaSatt,
  AVRUNDAT_TILL_HELA_KRONOR,
  blankettTexter,
  rutaPaTvaSatt,
  rutorForLasaren,
  type RutaForLasaren,
} from "@/doman/blankett";
import { projektnamnKarta } from "@/doman/genomgang";
import { slaUppRegelparameter } from "@/doman/regelparameter";
import { foreForsaljningForklaring } from "@/doman/regeltext";
import { behoverSkickForsaljning } from "@/doman/fragetradet";
import { bostadHeader } from "@/lib/bostad-header";
import { BILAGEPAKET_SYNLIGT } from "@/lib/bilagepaket/flagga";
import { hamtaUnderlagetsIndata } from "@/lib/underlagets-indata";
import { idagISverige } from "@/lib/datum";
import { formateraKronor, formateraKronorEllerStreck, sparadDag } from "@/lib/format";
import { UPPGIFTENS_SOKVAG } from "@/lib/bostadsuppgifter";
import { SIDA1_RUBRIK, SIDA1_TOMT, SIDA2_RUBRIK, SIDA2_TOMT } from "@/lib/sammanstallningens-sidor";
import {
  ANDEL_INTE_ANGIVEN,
  GALLER_HELA_BOSTADEN,
  arDeladBostad,
  formateraAndel,
} from "@/lib/samagande";
import { kravBostad } from "@/lib/session";
import { SAMMA_DEL_ANDRAD, SAMMA_DEL_OBESVARAD } from "@/doman/samma-del";
import { Redovisningssatt } from "./redovisningssatt";
import { KvarFranTidigareKort } from "./kvar-fran-tidigare";
import { DelforsaljningKort } from "./delforsaljning";
import { delforsaljningar } from "@/doman/delforsaljning";
import {
  FORE_DIN_TID_RUBRIK,
  FORE_DIN_TID_TEXT,
  andelPaRaden,
} from "@/lib/agarperioder-text";
import { UnderlagetsVarningar } from "./underlagets-varningar";
import {
  ATERSTAR_INLEDNING,
  ATERSTAR_RUBRIK,
  BOSTADSFRAGOR_BESKED,
  PRELIMINART,
  arPreliminart,
  aterstarRader,
  kvittonamn,
  type Aterstarrad,
} from "@/lib/aterstar";
import { vantandeUnderlag, type VantandeRad, type VantandeUnderlag } from "@/doman/vantande-underlag";
import { FRAN_ATERSTAR } from "@/app/projekt/[id]/redigera/fran";

const ANDELSFRAGAN_FRAN_EXPORT = `${UPPGIFTENS_SOKVAG.agarandel}?fran=export`;

export const metadata = { title: "Deklarationsunderlag" };

export const dynamic = "force-dynamic";

export default async function ExportSida() {
  const { bostadId, anvandareId, agarandel } = await kravBostad();
  // Samma indata som beskedet fore ett sparande raknar pa
  // (src/lib/underlagets-indata.ts), sa att de tva visar samma tal.
  const {
    bostad,
    projekt,
    projektRader,
    kostnadRader,
    regelparametrar,
    andelar,
    andelslage,
    andelarnaGarIhop,
    indata,
    agarperioder,
    olikaTillfallen,
    inkopspris,
  } = await hamtaUnderlagetsIndata(bostadId, agarandel, anvandareId);
  const medlemmar = andelar.medlemmar.length;
  const delad = arDeladBostad(medlemmar);
  // Bekraftad vid forsaljningen och oforandrad sedan (src/app/forsaljning/andel).
  const egenBekraftad =
    andelar.medlemmar.find((m) => m.anvandareId === anvandareId)?.bekraftad ?? false;
  const { bostadsnamn } = bostadHeader(bostad);

  // Enda skillnaden mellan upplatelseformerna i den har vyn: huvudblanketten som
  // de tva talen skrivs av till (produktspec 4.9, src/doman/blankett.ts).
  const texter = blankettTexter(bostad.upplatelseform);

  // Tidsfonstret och troskeln namns i forklaringen innan bostaden ar sald.
  // Talen ur regelparametern, aldrig bokstavliga (docs/design.md, Exportvyn);
  // utan forsaljningsdatum galler vardet for i dag.
  const regeldatum = bostad.forsaljningsdatum
    ? sparadDag(bostad.forsaljningsdatum)
    : idagISverige();
  const fonsterAr = slaUppRegelparameter(regelparametrar, "reparationsfonster_ar", regeldatum);
  // Kvittona som beraknade, for Återstårs belopp fore avrakning och dess
  // avgår-rader (src/lib/aterstar.ts, beloppOchAvgar).
  const domanKostnad = new Map(indata.kostnader.map((k) => [k.id, k]));
  const troskelbelopp = slaUppRegelparameter(regelparametrar, "troskelbelopp", regeldatum);

  return (
    // Egna kort: uppgifterna, sida 1, sida 2 och det som aterstar ar innehall
    // av olika slag (docs/design.md, "Innehall av olika slag hor hemma i olika
    // kort"). Alla i samma kolumn.
    <Skarm bostadsnamn={bostadsnamn} rubrik="Deklarationsunderlag" egnaKort>
      {renderaInnehall()}
    </Skarm>
  );

  function renderaInnehall() {
    // Ett underlag utan en enda post skriver ingen nolla (docs/design.md,
    // Exportvyn): "0 kr" ar ett raknat svar pa en fraga ingen stallt. Sidan
    // visar i stallet sitt tomma tillstand – vad underlaget ar till for och
    // vad hon gor forst (docs/design.md, Tomma tillstånd). Tomma utkast ar
    // redan bortsorterade (hamtaBostadsdata).
    if (kostnadRader.length === 0) {
      return (
        <Kort>
          <div className="p-5">
            <p className="font-rubrik text-lg text-text-primar">
              Här blir ditt deklarationsunderlag
            </p>
            <p className="mt-1 font-granssnitt text-sm text-text-sekundar">
              Sidan följer Skatteverkets hjälpblankett SKV 2197. Lägg in kvitton
              och berätta vad de gällde, så står talen här den dag du säljer.
            </p>
            <Link href="/kostnad/nytt" className={`${PRIMARKNAPP_KLASS} mt-4`}>
              Lägg till kvitto
            </Link>
          </div>
        </Kort>
      );
    }

    let ex: K6aExport;
    try {
      ex = byggK6aExport(indata);
    } catch (forstaFel) {
      let fel = forstaFel;
      // Obesvarade bostadsfragor med nagot klassificerat att rakna pa:
      // underlaget vantar (docs/design.md, Exportvyn). Raderna visas,
      // summorna halls tillbaka, och Återstår namnger det som fattas – ingen
      // gissning om svaret (src/doman/vantande-underlag.ts).
      if (fel instanceof VantarPaBostadsfragor) {
        try {
          return renderaVantande(vantandeUnderlag(indata, bostad.upplatelseform, andelarnaGarIhop));
        } catch (fel2) {
          if (!(fel2 instanceof OgiltigAgarandel)) throw fel2;
          fel = fel2;
        }
      }
      // En ogiltig andel (i praktiken 0: en null som lasts som ett tal) –
      // ingen siffra alls hellre an ett underlag pa 0 kr.
      if (fel instanceof OgiltigAgarandel) {
        return (
          <Kort>
            <div className="p-5">
              <Meddelanderuta>
                Underlaget kunde inte beräknas: {fel.message}
              </Meddelanderuta>
              <Link href="/installningar?fran=deklaration" className={`${SEKUNDARKNAPP_KLASS} mt-4`}>
                Se över ägarandelen
              </Link>
            </div>
          </Kort>
        );
      }
      return (
        <Kort>
          <div className="p-5">
            <Meddelanderuta>
              Underlaget kunde inte beräknas: {(fel as Error).message}
            </Meddelanderuta>
            <Link href="/forsaljning" className={`${SEKUNDARKNAPP_KLASS} mt-4`}>
              Se över försäljningsuppgifterna
            </Link>
          </div>
        </Kort>
      );
    }

    const gemensam = ex.delagarvariant === "gemensam_med_andel";
    const rutor = rutorForLasaren(ex, bostad.upplatelseform, andelarnaGarIhop);
    // Kortet med bada redovisningssatten (docs/design.md, "Två sätt att
    // redovisa"). Nar det visas star "förs till" bara dar.
    const andelIKortet = andelForTvaSatt(ex.agarandel_procent, andelarnaGarIhop);
    const andelInteAngiven = andelslage.slag === "inte_angiven";
    // Summorna dampas nar underlaget ar ofullstandigt (docs/design.md,
    // Exportvyn): tva stora tal pa en skarm som heter Deklarationsunderlag ser
    // trasigt ut nar de anda inte galler. Full tyngd forst nar ingenting
    // aterstar – varken en oklassificerad hog eller ett kvitto utanfor
    // sidorna – sa att blicken gar till listan over det som aterstar.
    const harAterstaende =
      ex.oklassificerade_hogar.length > 0 || ex.aterstaende_kvitton.length > 0;
    // Dampningen och ordet foljer samma villkor: det som kan andra talen
    // (src/lib/aterstar.ts, arPreliminart; docs/design.md, "Dämpningen följer
    // samma villkor som ordet"). Ett kvitto fore tilltradet star under
    // Återstår med sitt skal men gor inte talen preliminara – de ar fardiga och
    // ser fardiga ut. harAterstaende avgor bara om Återstår visas.
    const preliminart = arPreliminart(ex);
    // Kvitton utan projekt behover ett projekt – vagen dit ar Skapa projekt.
    // En hog som vantar pa fragor har en egen lank pa sin rad (aterstarHref),
    // och ett kvitto utan betaldatum behover sitt datum, pa kvittots skarm.
    const behoverKlassificering = ex.aterstaende_kvitton.some((k) => k.orsak === "utan_hog");
    const kvittoNamn = new Map(kostnadRader.map((k) => [k.id, kvittonamn(k)]));
    // En hog utan namn heter som i fas 1 (src/doman/genomgang.ts).
    const projektnamn = projektnamnKarta(projektRader, kostnadRader);
    const aterstar = aterstarRader(
      ex,
      (id) => kvittoNamn.get(id) ?? "Kvitto",
      (id) => projektnamn.get(id) ?? "Projekt",
      (id) => domanKostnad.get(id),
    );
    // Fraga 7 (steg 4): atgarder med reparationsdel vars skick vid
    // forsaljningen annu inte ar bedomt. Samma urval som /forsaljning/skick
    // sjalv anvander (behoverSkickForsaljning) – bara en lank hit, inte en
    // egen lista, eftersom varje rad pa sida 2 redan visar sin varning
    // (docs/design.md, "Samma information star aldrig tva ganger").
    const atgarderUtanSkickForsaljning = ex.sald
      ? projekt.filter(behoverSkickForsaljning).length
      : 0;

    return (
      <>
        {/* Hal i underlaget som inte syns nagon annanstans (K6aExport.
            varningar) – overst, fore talen. */}
        <UnderlagetsVarningar varningar={ex.varningar} />

        {/* Den som salt en andel: forsaljningen av andelen, med egna belopp
            for sitt ar (src/doman/delforsaljning.ts) – ocksa innan hela
            bostaden ar sald. */}
        {delforsaljningar(indata, bostad.kopeskilling === null ? null : Number(bostad.kopeskilling)).map((d) => (
          <DelforsaljningKort key={d.datum} delforsaljning={d} />
        ))}

        {/* Den som salt en andel: det som ar kvar fran tiden fore
            (src/doman/agarperioder.ts). */}
        {ex.kvar_fran_tidigare.length > 0 ? (
          <KvarFranTidigareKort
            kvar={ex.kvar_fran_tidigare}
            summa={ex.kvar_fran_tidigare_summa}
            perioder={agarperioder}
            forsaljningsdatum={ex.genererad_for_datum}
          />
        ) : null}

        {andelIKortet !== null ? (
          <Redovisningssatt
            blankett={texter.blankett}
            andel={andelIKortet}
            ruta4={rutaPaTvaSatt(rutor.ruta4, ex.ruta4_brutto)}
            ruta5={ex.sald ? rutaPaTvaSatt(rutor.ruta5, ex.ruta5_brutto) : undefined}
            preliminart={preliminart}
            olikaTillfallen={olikaTillfallen ? { inkopspris } : undefined}
          />
        ) : null}

        {uppgifterKort(ex.genererad_for_datum, ex.sald, gemensam)}

        <Kort className="divide-y divide-linje">
          <SidaBlock
            etikett={SIDA1_RUBRIK}
            rader={ex.sida1.rader}
            gemensam={gemensam}
            // Samma tva kolumner som sida 2 (docs/design.md, Skarmuppbyggnad).
            // Sida 1 visar sin avdragsgilla kolumn aven fore forsaljningen –
            // en grundforbattring har ingen skickfaktor att vanta pa. Men den
            // ligger inte fast: troskeln provas pa bada slagen tillsammans,
            // och en reparation som faller ur femarsfonstret vid forsaljningen
            // kan ta ett ar under troskeln (src/doman/regeltext.ts,
            // foreForsaljningForklaring).
            visaAvdragsgill
            tomtText={SIDA1_TOMT}
          />

          <RutaCallout
            ruta={rutor.ruta4}
            underrad="Summa sida 1 – grundförbättringar"
            brutto={ex.ruta4_brutto}
            gemensam={gemensam}
            agarandel={ex.agarandel_procent}
            andelInteAngiven={andelInteAngiven}
            preliminart={preliminart}
            iKortet={andelIKortet !== null}
          />
        </Kort>

        <Kort className="divide-y divide-linje">
          <SidaBlock
            etikett={SIDA2_RUBRIK}
            rader={ex.sida2.rader}
            gemensam={gemensam}
            visaAvdragsgill={ex.sald}
            tomtText={SIDA2_TOMT}
          />

          {ex.sald ? (
            <RutaCallout
              ruta={rutor.ruta5}
              underrad="Summa sida 2 – avdragsgill del efter förslitning"
              brutto={ex.ruta5_brutto}
              gemensam={gemensam}
              agarandel={ex.agarandel_procent}
              andelInteAngiven={andelInteAngiven}
              preliminart={preliminart}
              iKortet={andelIKortet !== null}
            />
          ) : null}
        </Kort>

        <Kort className="divide-y divide-linje">
          {ex.sald ? null : foreForsaljningRuta()}

          {/* Det som aterstar (docs/design.md, Exportvyn: "redovisar varje
              krona som lagts in"). En enda lista – hogar och kvitton – och
              konsekvensen sagd en gang ovanfor. Sida 1, sida 2 och den har
              listan ar tillsammans Totalt inlagt. */}
          {harAterstaende ? (
            <section className="p-4">
              <p className="font-granssnitt text-sm font-medium text-text-primar">
                {ATERSTAR_RUBRIK}
              </p>
              <p className="mt-1 font-granssnitt text-sm text-text-sekundar">
                {ATERSTAR_INLEDNING}
              </p>
              {/* Samma rader och samma skal som i PDF:en (src/lib/aterstar.ts). */}
              <ul className="mt-2 divide-y divide-linje border-t border-linje">
                {aterstar.map((r) => (
                  <AterstarRad
                    key={r.nyckel}
                    namn={r.namn}
                    orsak={r.orsak}
                    ar={r.ar}
                    belopp={r.belopp}
                    avgar={r.avgar}
                    href={aterstarHref(r)}
                  />
                ))}
              </ul>
              {behoverKlassificering ? (
                <Link href="/projekt/nytt" className={`${SEKUNDARKNAPP_KLASS} mt-3`}>
                  Skapa projekt
                </Link>
              ) : null}
            </section>
          ) : null}

          {atgarderUtanSkickForsaljning > 0 ? (
            <section className="p-4">
              <p className="font-granssnitt text-sm font-medium text-text-primar">
                Skick vid försäljningen
              </p>
              <p className="mt-1 font-granssnitt text-sm text-text-sekundar">
                {atgarderUtanSkickForsaljning} projekt på sida 2 saknar
                bedömningen av skicket vid försäljningen, så den avdragsgilla
                delen är inte klar.
              </p>
              <Link
                href="/forsaljning/skick"
                className={`${SEKUNDARKNAPP_KLASS} mt-3`}
              >
                Bedöm skicket
              </Link>
            </section>
          ) : null}

          {ex.samma_del === "obesvarad" || ex.samma_del === "andrad" ? (
            // Fragan om samma del av bostaden (CLAUDE.md, "Samma byggnadsdel
            // reparerad två gånger"): overhoppad, eller besvarad for andra
            // projekt an dagens. Markeringarna galler anda – svaret ar
            // ofullstandigt, inte ogiltigt (src/doman/samma-del.ts).
            <section className="p-4">
              <p className="font-granssnitt text-sm font-medium text-text-primar">
                Samma del av bostaden
              </p>
              <p className="mt-1 font-granssnitt text-sm text-text-sekundar">
                {ex.samma_del === "andrad" ? SAMMA_DEL_ANDRAD : SAMMA_DEL_OBESVARAD}
              </p>
              <Link
                href="/forsaljning/samma-del"
                className={`${SEKUNDARKNAPP_KLASS} mt-3`}
              >
                Svara på frågan
              </Link>
            </section>
          ) : null}

          <div className="space-y-4 p-4">
            {/* Bilagepaketet som PDF (docs/produktspec.md avsnitt 8): dolt i
                granssnittet tills vidare via BILAGEPAKET_SYNLIGT. Koden, rutten
                och testerna ligger orort – bara knappen ar borta. Ingen
                hanvisning till zip-arkivet i dess stalle: exportvyns uppgift
                ar tva tal, och zip-arkivet forklaras i installningarna
                (docs/design.md, Exportvyn). */}
            {BILAGEPAKET_SYNLIGT ? (
              ex.sald ? (
                <Link href="/export/paket" className={PRIMARKNAPP_KLASS}>
                  Skapa bilagepaket (PDF)
                </Link>
              ) : (
                <div>
                  <span
                    aria-disabled
                    className={`${PRIMARKNAPP_KLASS} pointer-events-none opacity-60`}
                  >
                    Skapa bilagepaket (PDF)
                  </span>
                  <p className="mt-1.5 font-granssnitt text-sm text-text-sekundar">
                    Kräver att bostaden är markerad som såld.
                  </p>
                </div>
              )
            ) : null}

            {ex.sald ? (
              <Link href="/forsaljning" className={SEKUNDARKNAPP_KLASS}>
                Ändra försäljningsuppgifter
              </Link>
            ) : (
              <Link href="/forsaljning" className={PRIMARKNAPP_KLASS}>
                Markera som såld
              </Link>
            )}
            <Friskrivning />
          </div>
        </Kort>
      </>
    );
  }

  /** Dokumentets ram overst: forsaljningsdatum, agarandel och inledningen.
   *  Den star i varje lage, ocksa medan underlaget vantar pa
   *  bostadsfragorna – raden med agarandelen ar den enda vagen att ange
   *  den (docs/design.md, Exportvyn: "ett väntläge tar bort det som är
   *  ovisst, aldrig sidans ram"). */
  function uppgifterKort(forsaljningsdatum: string | null, sald: boolean, gemensam: boolean) {
    return (
        <Kort className="divide-y divide-linje">
          {delad && !andelarnaGarIhop ? (
            <p className="p-4 font-granssnitt text-sm text-text-primar">
              Sammanställningen gäller{" "}
              <span className="font-medium">hela bostaden</span> – var och en
              deklarerar sin andel av den.
            </p>
          ) : null}
          <section className="space-y-1 p-4 font-granssnitt text-sm text-text-sekundar">
            <div className="flex justify-between gap-3">
              <span>Försäljningsdatum</span>
              <span className="tabular-nums text-text-primar">
                {forsaljningsdatum ?? "Inte såld än"}
              </span>
            </div>
            {andelslage.slag === "andel" ? (
              <div className="flex justify-between gap-3">
                <span>Ägarandel</span>
                <span className="tabular-nums text-text-primar">
                  {formateraAndel(andelslage.andel)}
                </span>
              </div>
            ) : null}
            {/* Inte angiven: ingen spärr, men raden säger det och visar vägen
                dit (docs/design.md, "Ägarandelen har inget förval"). */}
            {andelslage.slag === "inte_angiven" ? (
              <div className="flex justify-between gap-3">
                <span>Ägarandel</span>
                <span className="text-text-primar">
                  {ANDEL_INTE_ANGIVEN} ·{" "}
                  {/* Oppnar andelsfragan sjalv, inte installningarna eller
                      startsidan i allmanhet – och vagen tillbaka gar hit. */}
                  <Link
                    href={ANDELSFRAGAN_FRAN_EXPORT}
                    className="underline underline-offset-2 hover:text-accent-mork"
                  >
                    Ange ägarandelen
                  </Link>
                </span>
              </div>
            ) : null}
            {/* Bekraftelsen hor till forsaljningen. Den som inte bekraftat
                stoppas inte – talen raknas med den lagrade andelen – men far
                veta det, och vagen dit (docs/design.md, "Att bjuda in en
                delägare"). */}
            {sald && andelslage.slag === "andel" && !egenBekraftad ? (
              <div className="flex justify-between gap-3">
                <span>Inte bekräftad</span>
                <Link
                  href="/forsaljning/andel?nasta=export"
                  className="text-text-primar underline underline-offset-2 hover:text-accent-mork"
                >
                  Bekräfta ägarandelen
                </Link>
              </div>
            ) : null}
          </section>

          <div className="p-4">
            <Meddelanderuta>
              {gemensam
                ? "Din ägarandel är under 100 %. Sammanställningen visar både hela bostadens belopp och din andel, så att övriga delägare kan använda samma underlag."
                : texter.inledning}
            </Meddelanderuta>
          </div>
        </Kort>
    );
  }

  /** Rutan om varfor sida 2 saknar avdragsgill kolumn fore forsaljningen –
   *  det enda stallet som sager det, sa den star ocksa i vantlaget. */
  function foreForsaljningRuta() {
    return (
      <div className="p-4">
        <Meddelanderuta>{foreForsaljningForklaring(fonsterAr, troskelbelopp)}</Meddelanderuta>
      </div>
    );
  }

  /** Underlaget medan bostadsfragorna ar obesvarade (docs/design.md,
   *  Exportvyn; CLAUDE.md, "Ett okänt svar döljer bara det det ändrar"):
   *  samma rader, kolumner och summor som annars, men varje tal ar ett som
   *  blir lika vilket svaret an blir – dar talen skiljer sig star strecket.
   *  Det som fattas, och vagen dit, star i ett band overst – inte i
   *  Återstår, dar varje annan rad ar nagot hon lagt in (docs/design.md,
   *  "Beskedet står i ett band överst"). Ett band, aldrig en spärr. */
  function renderaVantande(v: VantandeUnderlag) {
    const kvittoNamn = new Map(kostnadRader.map((k) => [k.id, kvittonamn(k)]));
    const projektnamn = projektnamnKarta(projektRader, kostnadRader);
    const aterstar = aterstarRader(
      v,
      (id) => kvittoNamn.get(id) ?? "Kvitto",
      (id) => projektnamn.get(id) ?? "Projekt",
      (id) => domanKostnad.get(id),
    );
    const andelIKortet = andelForTvaSatt(v.agarandel_procent, andelarnaGarIhop);
    // Utan nagon summa finns inget att fora till blanketten, och da inget kort.
    const harSumma = v.ruta4 !== null || v.ruta5 !== null;
    const behoverProjekt = v.aterstaende_kvitton.some((k) => k.orsak === "utan_hog");
    return (
      <>
        <UnderlagetsVarningar varningar={v.varningar} />

        {/* Delforsaljningen och det som ar kvar visas ocksa medan
            bostadsfragorna vantar, med de tal som ar lika for bada svaren
            (src/doman/delforsaljning.ts, src/doman/vantande-underlag.ts).
            Delforsaljningen deklareras for sitt eget ar, ofta lange innan
            fragorna stalls vid slutforsaljningen. */}
        {delforsaljningar(indata, bostad.kopeskilling === null ? null : Number(bostad.kopeskilling)).map((d) => (
          <DelforsaljningKort key={d.datum} delforsaljning={d} />
        ))}
        {v.kvar_fran_tidigare.length > 0 ? (
          <KvarFranTidigareKort
            kvar={v.kvar_fran_tidigare}
            summa={v.kvar_fran_tidigare_summa}
            perioder={agarperioder}
            forsaljningsdatum={bostad.forsaljningsdatum ? sparadDag(bostad.forsaljningsdatum) : null}
          />
        ) : null}

        <Meddelanderuta>
          <p className="font-medium" data-bostadsfragor-band="">
            {BOSTADSFRAGOR_BESKED.rubrik}
          </p>
          <p className="mt-0.5">
            {BOSTADSFRAGOR_BESKED.rad}{" "}
            <Link
              href="/bostaden/fragor?fran=export"
              className="font-medium underline underline-offset-2 hover:text-accent-mork"
            >
              {BOSTADSFRAGOR_BESKED.lank}
            </Link>
          </p>
        </Meddelanderuta>

        {andelIKortet !== null && harSumma ? (
          <Redovisningssatt
            blankett={texter.blankett}
            andel={andelIKortet}
            ruta4={v.ruta4 ? rutaPaTvaSatt(v.ruta4.ruta, v.ruta4.brutto) : null}
            ruta5={v.sald ? (v.ruta5 ? rutaPaTvaSatt(v.ruta5.ruta, v.ruta5.brutto) : null) : undefined}
            preliminart
            olikaTillfallen={olikaTillfallen ? { inkopspris } : undefined}
          />
        ) : null}

        {uppgifterKort(bostad.forsaljningsdatum ? sparadDag(bostad.forsaljningsdatum) : null, v.sald, v.gemensam)}

        <Kort className="divide-y divide-linje">
          <VantandeSidaBlock
            etikett={SIDA1_RUBRIK}
            rader={v.sida1}
            gemensam={v.gemensam}
            visaAvdragsgill
            tomtText={SIDA1_TOMT}
          />
          {v.ruta4 ? (
            <RutaCallout
              ruta={v.ruta4.ruta}
              underrad="Summa sida 1 – grundförbättringar"
              brutto={v.ruta4.brutto}
              gemensam={v.gemensam}
              agarandel={v.agarandel_procent}
              andelInteAngiven={andelslage.slag === "inte_angiven"}
              // Bostadsfragorna fattas – bandet overst sager det – och svaret
              // kan andra summan, sa den ar preliminar.
              preliminart
              iKortet={andelIKortet !== null}
            />
          ) : (
            <VantandeSumma underrad="Summa sida 1 – grundförbättringar" />
          )}
        </Kort>

        <Kort className="divide-y divide-linje">
          <VantandeSidaBlock
            etikett={SIDA2_RUBRIK}
            rader={v.sida2}
            gemensam={v.gemensam}
            visaAvdragsgill={v.sald}
            tomtText={SIDA2_TOMT}
          />
          {v.sald ? (
            v.ruta5 ? (
              <RutaCallout
                ruta={v.ruta5.ruta}
                underrad="Summa sida 2 – avdragsgill del efter förslitning"
                brutto={v.ruta5.brutto}
                gemensam={v.gemensam}
                agarandel={v.agarandel_procent}
                andelInteAngiven={andelslage.slag === "inte_angiven"}
                preliminart
                iKortet={andelIKortet !== null}
              />
            ) : (
              <VantandeSumma underrad="Summa sida 2 – avdragsgill del efter förslitning" />
            )
          ) : null}
        </Kort>

        <Kort className="divide-y divide-linje">
          {v.sald ? null : foreForsaljningRuta()}
          {aterstar.length > 0 ? (
          <section className="p-4">
            <p className="font-granssnitt text-sm font-medium text-text-primar">
              {ATERSTAR_RUBRIK}
            </p>
            <p className="mt-1 font-granssnitt text-sm text-text-sekundar">
              {ATERSTAR_INLEDNING}
            </p>
            <ul className="mt-2 divide-y divide-linje border-t border-linje">
              {aterstar.map((r) => (
                <AterstarRad
                  key={r.nyckel}
                  namn={r.namn}
                  orsak={r.orsak}
                  ar={r.ar}
                  belopp={r.belopp}
                  avgar={r.avgar}
                  href={aterstarHref(r)}
                />
              ))}
            </ul>
            {behoverProjekt ? (
              <Link href="/projekt/nytt" className={`${SEKUNDARKNAPP_KLASS} mt-3`}>
                Skapa projekt
              </Link>
            ) : null}
          </section>
          ) : null}

          <div className="space-y-4 p-4">
            {v.sald ? (
              <Link href="/forsaljning" className={SEKUNDARKNAPP_KLASS}>
                Ändra försäljningsuppgifter
              </Link>
            ) : (
              <Link href="/forsaljning" className={PRIMARKNAPP_KLASS}>
                Markera som såld
              </Link>
            )}
            <Friskrivning />
          </div>
        </Kort>
      </>
    );
  }
}

/**
 * Sidornas tabeller pa telefon (docs/design.md, Exportvyn, "Tabellen rullar
 * aldrig i sidled", 2026-11-26). Under 640 px blir varje rad ett block:
 * atgarden overst, sedan År, Belopp, Avdragsgill del och Din andel som
 * etikett och varde pa var sin rad. Tre belopp med oren ar 267 px och ryms
 * inte bredvid varandra i en ram pa 286 px; tabellen rullade i sidled.
 *
 * Samma element i bada lagena – bara klasserna skiljer sig – sa att ingen
 * text star tva ganger i sidan. Etiketten ar cellens data-etikett, utskriven
 * av CSS fore vardet, och rubrikraden doljs: varje rad bar sina egna. Fran
 * 640 px ar det tabellen som forut.
 */
const TABELL = {
  tabell: "block w-full border-collapse font-granssnitt text-sm tabular-nums sm:table",
  huvud: "hidden sm:table-header-group",
  kropp: "block divide-y divide-linje border-t border-linje sm:table-row-group",
  rad: "block py-3 align-top sm:table-row sm:py-0",
  atgard: "block px-4 sm:table-cell sm:py-3",
  /** En cell med etikett pa telefon: etiketten till vanster, vardet till
   *  hoger. */
  varde:
    "flex items-baseline justify-between gap-3 px-4 pt-1 before:font-normal before:text-text-sekundar before:content-[attr(data-etikett)] sm:table-cell sm:py-3 sm:text-right sm:before:content-none",
} as const;

/** Raderna medan bostadsfragorna ar obesvarade: samma kolumner som
 *  SidaBlock, men ett tal som beror av svaret star som streck. */
function VantandeSidaBlock({
  etikett,
  rader,
  gemensam,
  visaAvdragsgill,
  tomtText,
}: {
  etikett: string;
  rader: VantandeRad[];
  gemensam: boolean;
  visaAvdragsgill: boolean;
  tomtText: string;
}) {
  return (
    <section>
      <Avdelningsrubrik className="px-4 pt-4">{etikett}</Avdelningsrubrik>
      {rader.every((r) => r.fore_din_tid) ? (
        <p className="px-4 py-3 font-granssnitt text-sm text-text-sekundar">{tomtText}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className={TABELL.tabell}>
            <thead className={TABELL.huvud}>
              <tr className="text-left text-text-sekundar">
                <th className="px-4 py-2 font-normal">Åtgärd</th>
                <th className="px-4 py-2 font-normal">År</th>
                <th className="px-4 py-2 text-right font-normal">Belopp</th>
                {visaAvdragsgill ? (
                  <th className="px-4 py-2 text-right font-normal">Avdragsgill del</th>
                ) : null}
                {gemensam ? <th className="px-4 py-2 text-right font-normal">Din andel</th> : null}
              </tr>
            </thead>
            <tbody className={TABELL.kropp}>
              {rader.filter((r) => !r.fore_din_tid).map((r, i) => (
                <tr key={`${r.atgard}-${r.ar}-${i}`} className={TABELL.rad}>
                  <td className={TABELL.atgard}>
                    <span className="flex items-center gap-1.5 text-text-primar">{r.atgard}</span>
                    {r.varningar.map((v) => (
                      <span key={v} className="mt-0.5 block text-sm text-text-sekundar">
                        {v}
                      </span>
                    ))}
                    {r.forklaring ? (
                      <span className="mt-0.5 block text-sm text-text-sekundar">{r.forklaring}</span>
                    ) : null}
                    {/* Samma rad om andelen som i det vanliga underlaget
                        (SidaBlock): bara nar den skiljer sig fran andelen nu. */}
                    {r.andel_pa_kvittot && r.andel_pa_kvittot.agd !== r.andel_pa_kvittot.nu ? (
                      <span className="mt-0.5 block text-sm text-text-sekundar" data-andel-pa-kvittot="">
                        {andelPaRaden(r.andel_pa_kvittot)}
                      </span>
                    ) : null}
                  </td>
                  <td data-etikett="År" className={`${TABELL.varde} text-text-sekundar`}>{r.ar}</td>
                  <td data-etikett="Belopp" className={`${TABELL.varde} text-text-primar`}>
                    {formateraKronorEllerStreck(r.belopp)}
                  </td>
                  {visaAvdragsgill ? (
                    <td
                      data-etikett="Avdragsgill del"
                      className={`${TABELL.varde} ${r.avdragsgill === null ? "text-text-sekundar" : "text-text-primar"}`}
                    >
                      {formateraKronorEllerStreck(r.avdragsgill)}
                    </td>
                  ) : null}
                  {gemensam ? (
                    <td data-etikett="Din andel" className={`${TABELL.varde} text-text-sekundar`}>
                      {formateraKronorEllerStreck(r.individuellt)}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ForeDinTid rader={rader.filter((r) => r.fore_din_tid)} />
    </section>
  );
}

/** Summans plats medan svaret saknas: ingen siffra, dampad som varje
 *  ofullstandig summa (docs/design.md, Exportvyn). Ingen "Förs till" – den
 *  etiketten star bara bredvid ett tal. */
function VantandeSumma({ underrad }: { underrad: string }) {
  return (
    <section className="p-4">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-granssnitt text-sm text-text-sekundar">{underrad}</span>
        <span className="font-rubrik text-3xl tabular-nums text-text-sekundar">
          {formateraKronorEllerStreck(null)}
        </span>
      </div>
    </section>
  );
}

/**
 * Vart en rad i Återstår leder. En hog som vantar pa fragor leder till
 * projektets redigering, som staller hela tradet (docs/design.md, "Projekt
 * som skapades före omläggningen"). Ett datum som saknas eller kan vara
 * feltypat rattas pa kvittots skarm, ett utkast i kompletteringen.
 */
function aterstarHref(r: Aterstarrad): string | undefined {
  // Ursprunget med i adressen, sa att Avbryt och bakåt leder hit igen
  // (docs/design.md, "Avbryt lämnar henne där hon stod").
  if (r.orsakKod === "vantar_pa_fragor" && r.projektId)
    return `/projekt/${r.projektId}/redigera?fran=${FRAN_ATERSTAR}`;
  if (r.orsakKod === "utan_betaldatum" || r.orsakKod === "fore_tilltradet") return `/kostnad/${r.kostnadId}`;
  if (r.orsakKod === "utan_belopp") return `/kostnad/nytt?utkast=${r.kostnadId}`;
  return undefined;
}

function SidaBlock({
  etikett,
  rader,
  gemensam,
  visaAvdragsgill,
  tomtText,
}: {
  etikett: string;
  rader: K6aExportrad[];
  gemensam: boolean;
  visaAvdragsgill: boolean;
  tomtText: string;
}) {
  return (
    <section>
      <Avdelningsrubrik className="px-4 pt-4">
        {etikett}
      </Avdelningsrubrik>
      {rader.every((r) => r.fore_din_tid) ? (
        <p className="px-4 py-3 font-granssnitt text-sm text-text-sekundar">
          {tomtText}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className={TABELL.tabell}>
            <thead className={TABELL.huvud}>
              <tr className="text-left text-text-sekundar">
                <th className="px-4 py-2 font-normal">Åtgärd</th>
                <th className="px-4 py-2 font-normal">År</th>
                <th className="px-4 py-2 text-right font-normal">Belopp</th>
                {visaAvdragsgill ? (
                  <th className="px-4 py-2 text-right font-normal">
                    Avdragsgill del
                  </th>
                ) : null}
                {gemensam ? (
                  <th className="px-4 py-2 text-right font-normal">
                    Din andel
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody className={TABELL.kropp}>
              {rader.filter((r) => !r.fore_din_tid).map((r, i) => {
                // Vilket tal delagarens "Din andel"-kolumn visar: pa sida 2 ar
                // det den avdragsgilla delen (det som summeras till ruta 5), pa
                // sida 1 hela beloppet.
                const individuelltVarde = visaAvdragsgill
                  ? (r.avdragsgill_del_individuellt ?? 0)
                  : r.belopp_individuellt;
                return (
                  <tr key={`${r.atgard}-${r.ar}-${i}`} className={TABELL.rad}>
                    <td className={TABELL.atgard}>
                      {/* Ingen orange prick pa nollrader (docs/design.md,
                          Exportvyn): pricken betyder att nagot kraver atgard, och
                          en rad som fallit pa en regel ar slutgiltig – forklaringen
                          under raden bar beskedet ensam. */}
                      <span className="flex items-center gap-1.5 text-text-primar">
                        {r.atgard}
                      </span>
                      {r.varningar.map((v) => (
                        <span
                          key={v}
                          className="mt-0.5 block text-sm text-text-sekundar"
                        >
                          {v}
                        </span>
                      ))}
                      {r.forklaring ? (
                        <span className="mt-0.5 block text-sm text-text-sekundar">
                          {r.forklaring}
                        </span>
                      ) : null}
                      {/* Agarperioderna: vilken andel raden raknas med
                          (src/doman/agarperioder.ts). Bara nar den skiljer
                          sig fran andelen nu – annars sager raden ingenting nytt. */}
                      {r.andel_pa_kvittot && r.andel_pa_kvittot.agd !== r.andel_pa_kvittot.nu ? (
                        <span className="mt-0.5 block text-sm text-text-sekundar" data-andel-pa-kvittot="">
                          {andelPaRaden(r.andel_pa_kvittot)}
                        </span>
                      ) : null}
                    </td>
                    <td data-etikett="År" className={`${TABELL.varde} text-text-sekundar`}>{r.ar}</td>
                    <td data-etikett="Belopp" className={`${TABELL.varde} text-text-primar`}>
                      {formateraKronor(beloppIKolumnen(r))}
                    </td>
                    {visaAvdragsgill ? (
                      <td data-etikett="Avdragsgill del" className={`${TABELL.varde} text-text-primar`}>
                        {formateraKronor(r.avdragsgill_del_brutto ?? 0)}
                      </td>
                    ) : null}
                    {gemensam ? (
                      <td data-etikett="Din andel" className={`${TABELL.varde} text-text-sekundar`}>
                        {formateraKronor(individuelltVarde)}
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <ForeDinTid rader={rader.filter((r) => r.fore_din_tid)} />
    </section>
  );
}

/**
 * Kvitton fran fore lasarens tilltrade (src/doman/agarperioder.ts): de ingar i
 * priset hon betalade for sin andel. Dampade, under en egen rubrik, med 0 kr –
 * de star kvar sa att hela bostadens rader gar att kanna igen.
 */
function ForeDinTid({ rader }: { rader: { atgard: string; ar: number }[] }) {
  if (rader.length === 0) return null;
  return (
    <div className="px-4 pb-3 pt-2" data-fore-din-tid="">
      <p className="font-granssnitt text-sm text-text-sekundar">{FORE_DIN_TID_RUBRIK}</p>
      <ul className="mt-1 divide-y divide-linje border-t border-linje">
        {rader.map((r, i) => (
          <li
            key={`${r.atgard}-${r.ar}-${i}`}
            className="flex items-baseline justify-between gap-3 py-2 font-granssnitt text-sm text-text-sekundar"
          >
            <span className="min-w-0">
              <span className="block break-words">
                {r.atgard} {r.ar}
              </span>
              <span className="block">{FORE_DIN_TID_TEXT}</span>
            </span>
            <span className="shrink-0 tabular-nums">{formateraKronor(0)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function RutaCallout({
  ruta,
  underrad,
  brutto,
  gemensam,
  agarandel,
  andelInteAngiven,
  preliminart,
  iKortet,
}: {
  /** Etikett och tal ur rutorForLasaren: "Förs till" bara bredvid läsarens eget tal. */
  ruta: RutaForLasaren;
  underrad: string;
  brutto: number;
  gemensam: boolean;
  /** Andelen underlaget multiplicerades med; null när det inte multiplicerades. */
  agarandel: number | null;
  /** Läsarens andel är inte angiven: talet är hela bostadens, och raden intill
   *  det säger det (CLAUDE.md, "Andelen är null tills den besvarats"). */
  andelInteAngiven: boolean;
  /** Kan talet fortfarande andras av nagot hon gor? Da dampas det
   *  (--text-sekundar i stallet for --text-primar) OCH PRELIMINART star vid
   *  det. Ett enda varde for bada, sa att fargen och ordet inte kan glida isar
   *  (docs/design.md, "Dämpningen följer samma villkor som ordet"). */
  preliminart: boolean;
  /** Kortet overst visar vad som fors till blanketten, pa bada satten. Talet
   *  har ar da lasarens del och heter sa, utan "Förs till" – annars star
   *  samma ruta markt med tva olika tal (docs/design.md, "Två sätt att
   *  redovisa"). */
  iKortet: boolean;
}) {
  return (
    <section className="p-4">
      <div className="flex items-baseline justify-between gap-3">
        {iKortet ? (
          <span className="font-granssnitt text-sm text-text-sekundar">Din andel</span>
        ) : (
          <span data-fors-till="" className="font-granssnitt text-sm text-text-sekundar">
            {ruta.etikett ? <EtikettMedHelRuta etikett={ruta.etikett} /> : null}
          </span>
        )}
        <span
          className={`font-rubrik text-3xl tabular-nums ${
            preliminart ? "text-text-sekundar" : "text-text-primar"
          }`}
        >
          {/* Dampningen ar inte ensam om beskedet: ordet star i samma element
              som beloppet, sa att det lases med talet och inte som en
              upplysning bredvid (src/lib/aterstar.ts, PRELIMINART). */}
          {preliminart ? (
            <>
              <span className="font-granssnitt text-sm">{PRELIMINART}</span>{" "}
            </>
          ) : null}
          {formateraKronor(ruta.belopp)}
        </span>
      </div>
      <p className="mt-1 font-granssnitt text-sm text-text-sekundar">
        {underrad}
      </p>
      {/* Blanketten tar hela kronor: talet ovan ar avrundat och skiljer sig
          darfor fran summan av raderna (CLAUDE.md, "Blanketten tar hela
          kronor"). Bara nar avrundningen andrat talet. */}
      {ruta.avrundat ? (
        <p className="mt-1 font-granssnitt text-sm text-text-sekundar">
          {AVRUNDAT_TILL_HELA_KRONOR}
        </p>
      ) : null}
      {gemensam && agarandel !== null ? (
        <p className="mt-1 font-granssnitt text-sm tabular-nums text-text-sekundar">
          Hela bostaden {formateraKronor(brutto)} · din andel {formateraAndel(agarandel)}
        </p>
      ) : null}
      {andelInteAngiven ? (
        <p className="mt-1 font-granssnitt text-sm text-text-sekundar">
          {GALLER_HELA_BOSTADEN}
        </p>
      ) : null}
    </section>
  );
}


/**
 * "Förs till K6, ruta 4" med "ruta 4" hopbundet (docs/design.md, "Rutans
 * nummer står aldrig ensamt"). Uppmatt i produktionen 2026-11-26 vid 390 och
 * 320 px: etiketten brots som "Förs till K6, ruta" / "4", och siffran – det
 * hon ska leta upp pa blanketten – stod ensam pa en rad. Ett spann och inte
 * ett hart mellanslag i texten: etiketten ar densamma i PDF:en och i proven,
 * och bara skarmen bryter raden.
 */
function EtikettMedHelRuta({ etikett }: { etikett: string }) {
  const m = /^(.*) (ruta \d)$/.exec(etikett);
  if (!m) return <>{etikett}</>;
  return (
    <>
      {m[1]} <span className="whitespace-nowrap">{m[2]}</span>
    </>
  );
}

/**
 * En rad i listan over det som aterstar: atgardsprick, namn och en dampad rad
 * med varfor det inte ar med, ar och belopp hogerstallt. Ett kvitto utan
 * betaldatum leder till kvittots skarm, dar datumet fylls i. Ett utkast med
 * bilaga leder till kompletteringen och visar INGET belopp – det finns inget,
 * och en nolla vore ett pahittat tal (docs/design.md, Skarmuppbyggnad).
 */
function AterstarRad({
  namn,
  orsak,
  ar,
  belopp,
  avgar,
  href,
}: {
  namn: string;
  orsak: string;
  ar: number | null;
  belopp: number | null;
  /** "varav ROT … kr, avgår" och sladet – under skalet, aldrig under
   *  beloppet (docs/design.md, Listrader). */
  avgar: string[];
  href?: string;
}) {
  return (
    <li className="flex items-baseline justify-between gap-3 py-2 font-granssnitt text-sm">
      <span className="min-w-0">
        {/* Namnet bryts till fler rader i stallet for att kapas
            (docs/design.md, "Namnet under Återstår kapas aldrig"). Pricken
            star vid forsta raden. */}
        <span data-aterstar-namn="" className="flex items-start gap-1.5 text-text-primar">
          <span
            aria-hidden
            className="mt-[7px] inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
          />
          {href ? (
            <Link href={href} className="min-w-0 break-words underline hover:text-accent-mork">
              {namn}
            </Link>
          ) : (
            <span className="min-w-0 break-words">{namn}</span>
          )}
        </span>
        <span className="mt-0.5 block text-sm text-text-sekundar">{orsak}</span>
        {avgar.map((rad) => (
          <span key={rad} className="mt-0.5 block text-sm text-text-sekundar" data-avgar="">
            {rad}
          </span>
        ))}
      </span>
      <span className="flex shrink-0 items-baseline gap-3 tabular-nums">
        {ar !== null ? <span className="text-text-sekundar">{ar}</span> : null}
        {belopp !== null ? (
          <span className="text-text-primar">{formateraKronor(belopp)}</span>
        ) : null}
      </span>
    </li>
  );
}
