"use client";

// Svaren som bara deklarationen fragar om (docs/design.md,
// "Deklarationsresan"): forsaljningsutgifterna, kopkostnaderna, om
// delforsaljningen redan ar deklarerad och om arbetet gjordes fore
// forsaljningen. Ett svar som finns ar ifyllt och gar att andra.
//
// Sedan 2026-12-16 besvaras de i en fraga i taget (src/app/export/svara),
// med `vidare`: en valfraga sparas och gar vidare av sig sjalv, en belopps-
// fraga har en primarknapp. Serveratgarderna ar desamma som forut.

import { SidansBostad } from "@/components/sidans-bostad";
import { useRouter } from "next/navigation";
import { useActionState, useRef, useState } from "react";
import { FORDROJNING_MS } from "@/lib/fordrojning";
import { Kortval } from "@/app/projekt/fragetradet";
import { BeloppFalt } from "@/components/belopp-falt";
import { Falt, INPUT_KLASS, PRIMARKNAPP_KLASS, SEKUNDARKNAPP_KLASS } from "@/components/skarm";
import { useForhindraDubbelinskick } from "@/lib/dubbelinskick";
import { formateraBeloppInmatning } from "@/lib/format";
import {
  ARBETE_FORE_FORSALJNINGEN_HJALP,
  ETT_NYTT_PROJEKT,
  FYLL_I_KVITTOT,
  KONTROLLERA_SVARET,
  KVITTOFRAGANS_HJALP,
  RAKNA_INTE_MED,
  RAKNA_INTE_MED_HJALP,
  SVARA_PA_PROJEKTETS_FRAGOR,
  UTGIFTER_FALT,
} from "@/lib/deklaration-text";
import { gallerProjektet, type Kvittofraga } from "@/doman/deklarationer";
import Link from "next/link";
import {
  kopplaKvittotTillProjektet,
  sparaRaknasInteMed,
  sparaKopkostnader,
  sparaForsaljningsutgifter,
  sparaArbeteForeForsaljningen,
  sparaForsaljningspriset,
  sparaRedanDeklarerad,
  type DeklarationssvarResultat,
} from "./deklaration-actions";

const START: DeklarationssvarResultat = {};

/** Efter ett sparat svar i en fraga i taget: `nasta` visar nasta obesvarade
 *  fraga (samma sida, med raknarens tal i adressen), `till` leder dit. `knapp` ar beloppsfragans
 *  primarknapp ("Nästa" eller "Spara"). */
export type Vidare = { efter: { nasta: string } | { till: string }; knapp: string };

/** Kvittofragans val sparas alltid av sig sjalva, ocksa utan vag vidare. */
const SPARAS_DIREKT: Vidare = { efter: { nasta: "" }, knapp: "" };

/** Serveratgarden som den ar, och sedan vidare om svaret sparades. */
export function useMedVidare<R extends { fel?: string }>(
  spara: (prev: R, fd: FormData) => Promise<R>,
  vidare: Vidare | undefined,
): (prev: R, fd: FormData) => Promise<R> {
  const router = useRouter();
  return async (prev, fd) => {
    const r = await spara(prev, fd);
    if (vidare && !r.fel) {
      if ("nasta" in vidare.efter) router.replace(vidare.efter.nasta);
      else router.push(vidare.efter.till);
    }
    return r;
  };
}

/** Ett val som sparas av sig sjalv efter ett kort ogonblick, sa att
 *  markeringen hinner synas (docs/design.md, "En valfråga går vidare av sig
 *  själv"). Utan `vidare` bara ett val. */
export function useValSomSparas(vidare: Vidare | undefined, setValt: (v: string) => void) {
  const form = useRef<HTMLFormElement>(null);
  const valj = (v: string) => {
    setValt(v);
    if (vidare) setTimeout(() => form.current?.requestSubmit(), FORDROJNING_MS);
  };
  return { form, valj };
}

/** Ett belopp i oren som det skrivs i faltet: "60 000" eller "60 000,50". */
export function somText(oren: number | null): string {
  if (oren === null) return "";
  const kronor = String(Math.trunc(oren / 100));
  const rest = oren % 100;
  return formateraBeloppInmatning(rest === 0 ? kronor : `${kronor},${String(rest).padStart(2, "0")}`);
}

/** Slutforsaljningens pris, nar det saknas. Datumet angavs nar bostaden
 *  markerades som sald; priset behovs bara har (docs/design.md,
 *  "Deklarationsförslaget"). */
export function PrisSvar({ hjalp, vidare }: { hjalp?: string; vidare?: Vidare }) {
  const [resultat, action, pagar] = useActionState(useMedVidare(sparaForsaljningspriset, vidare), START);
  const [belopp, setBelopp] = useState("");
  const hanteraSubmit = useForhindraDubbelinskick(pagar);
  return (
    <form action={action} onSubmit={hanteraSubmit} className="mt-4 flex flex-col gap-4" data-svar="pris">
      <Falt etikett="Försäljningspris" hjalp={hjalp} fel={resultat.fel}>
        <BeloppFalt name="forsaljningspris" autoComplete="off" value={belopp} onValueChange={setBelopp} className={INPUT_KLASS} />
      </Falt>
      <button type="submit" disabled={pagar} className={PRIMARKNAPP_KLASS}>
        {pagar ? "Sparar…" : (vidare?.knapp ?? "Spara")}
      </button>
      <SidansBostad />
    </form>
  );
}

export function UtgifterSvar({
  deklaration,
  utgifter,
  hjalp,
  vidare,
}: {
  deklaration: string;
  utgifter: number | null;
  /** UTGIFTER_HJALP, eller UTGIFTER_HJALP_DELAD vid en delad slutforsaljning. */
  hjalp: string;
  vidare?: Vidare;
}) {
  const [resultat, action, pagar] = useActionState(useMedVidare(sparaForsaljningsutgifter, vidare), START);
  // Kontrollerat, sa att ett avvisat belopp star kvar (se KopkostnaderSvar).
  const [belopp, setBelopp] = useState(somText(utgifter));
  const hanteraSubmit = useForhindraDubbelinskick(pagar);
  return (
    <form action={action} onSubmit={hanteraSubmit} className="mt-2 flex flex-col gap-2" data-svar="utgifter">
      <input type="hidden" name="deklaration" value={deklaration} />
      <Falt
        etikett={UTGIFTER_FALT}
        hjalp={hjalp}
        fel={resultat.fel}
      >
        <BeloppFalt
          name="forsaljningsutgifter"
          autoComplete="off"
          value={belopp}
          onValueChange={setBelopp}
          className={INPUT_KLASS}
        />
      </Falt>
      <button type="submit" disabled={pagar} className={vidare ? PRIMARKNAPP_KLASS : SEKUNDARKNAPP_KLASS}>
        {pagar ? "Sparar…" : (vidare?.knapp ?? "Spara")}
      </button>
      <SidansBostad />
    </form>
  );
}

/** Kopkostnaderna for lasarens forvarv (CLAUDE.md, "Köpkostnaderna"). */
export function KopkostnaderSvar({
  deklaration,
  kopkostnader,
  hjalp,
  vidare,
}: {
  deklaration: string;
  kopkostnader: number | null;
  hjalp: string;
  vidare?: Vidare;
}) {
  const [resultat, action, pagar] = useActionState(useMedVidare(sparaKopkostnader, vidare), START);
  // Kontrollerat: React nollstaller okontrollerade falt nar actionen ar klar,
  // och ett avvisat belopp ska sta kvar.
  const [belopp, setBelopp] = useState(somText(kopkostnader));
  const hanteraSubmit = useForhindraDubbelinskick(pagar);
  return (
    <form action={action} onSubmit={hanteraSubmit} className="mt-2 flex flex-col gap-2" data-svar="kopkostnader">
      <input type="hidden" name="deklaration" value={deklaration} />
      <Falt etikett={UTGIFTER_FALT} hjalp={hjalp} fel={resultat.fel}>
        <BeloppFalt
          name="kopkostnader"
          autoComplete="off"
          value={belopp}
          onValueChange={setBelopp}
          className={INPUT_KLASS}
        />
      </Falt>
      <button type="submit" disabled={pagar} className={vidare ? PRIMARKNAPP_KLASS : SEKUNDARKNAPP_KLASS}>
        {pagar ? "Sparar…" : (vidare?.knapp ?? "Spara")}
      </button>
      <SidansBostad />
    </form>
  );
}

export function RedanDeklareradSvar({
  deklaration,
  svar,
  vidare,
}: {
  deklaration: string;
  svar: boolean | null;
  vidare?: Vidare;
}) {
  const [resultat, action, pagar] = useActionState(useMedVidare(sparaRedanDeklarerad, vidare), START);
  const [valt, setValt] = useState(svar === null ? "" : svar ? "ja" : "nej");
  const { form, valj } = useValSomSparas(vidare, setValt);
  const hanteraSubmit = useForhindraDubbelinskick(pagar);
  const sparat = svar === null ? "" : svar ? "ja" : "nej";
  return (
    <form ref={form} action={action} onSubmit={hanteraSubmit} className="mt-2 flex flex-col gap-2" data-svar="redan_deklarerad">
      <input type="hidden" name="deklaration" value={deklaration} />
      <input type="hidden" name="redan_deklarerad" value={valt} />
      <div role="group" aria-label="Har du redan deklarerat den försäljningen?" className="grid grid-cols-2 gap-2">
        <Kortval vald={valt === "ja"} text="Ja" onClick={() => valj("ja")} />
        <Kortval vald={valt === "nej"} text="Nej" onClick={() => valj("nej")} />
      </div>
      {resultat.fel ? (
        <p role="alert" className="font-granssnitt text-sm text-accent">
          {resultat.fel}
        </p>
      ) : null}
      {vidare ? null : (
        <button type="submit" disabled={pagar || valt === "" || valt === sparat} className={SEKUNDARKNAPP_KLASS}>
          {pagar ? "Sparar…" : "Spara"}
        </button>
      )}
      <SidansBostad />
    </form>
  );
}

/** Gjordes arbetet innan hon salde? (CLAUDE.md, "Försäljningsgränsen"). Ett
 *  kvitto per rad; svaret ar gemensamt for bostaden. */
export function ArbeteForeForsaljningenSvar({
  kostnadId,
  svar,
  anteckning,
  fraga,
  vidare,
}: {
  kostnadId: string;
  svar: boolean | null;
  /** Sager vilket kvitto det ar, nar flera kommer fran samma foretag. */
  anteckning?: string;
  fraga: string;
  vidare?: Vidare;
}) {
  const [resultat, action, pagar] = useActionState(useMedVidare(sparaArbeteForeForsaljningen, vidare), START);
  const [valt, setValt] = useState(svar === null ? "" : svar ? "ja" : "nej");
  const { form, valj } = useValSomSparas(vidare, setValt);
  const hanteraSubmit = useForhindraDubbelinskick(pagar);
  const sparat = svar === null ? "" : svar ? "ja" : "nej";
  return (
    <form
      ref={form}
      action={action}
      onSubmit={hanteraSubmit}
      className="mt-2 flex flex-col gap-2"
      data-svar="arbete_fore_forsaljning"
    >
      <input type="hidden" name="kostnad" value={kostnadId} />
      <input type="hidden" name="arbete_fore_forsaljning" value={valt} />
      {anteckning ? (
        <p data-kvittots-anteckning="" className="line-clamp-2 break-words font-granssnitt text-base text-text-primar">
          {anteckning}
        </p>
      ) : null}
      <p className="font-granssnitt text-sm text-text-sekundar">{ARBETE_FORE_FORSALJNINGEN_HJALP}</p>
      <div role="group" aria-label={fraga} className="grid grid-cols-2 gap-2">
        <Kortval vald={valt === "ja"} text="Ja" onClick={() => valj("ja")} />
        <Kortval vald={valt === "nej"} text="Nej" onClick={() => valj("nej")} />
      </div>
      {resultat.fel ? (
        <p role="alert" className="font-granssnitt text-sm text-accent">
          {resultat.fel}
        </p>
      ) : null}
      {vidare ? null : (
        <button type="submit" disabled={pagar || valt === "" || valt === sparat} className={SEKUNDARKNAPP_KLASS}>
          {pagar ? "Sparar…" : "Spara"}
        </button>
      )}
      <SidansBostad />
    </form>
  );
}

/** Ett val med en rad under, i samma form som Kortval. */
function Valrad({
  vald,
  text,
  under,
  onClick,
  streckad = false,
}: {
  vald: boolean;
  text: string;
  under?: string;
  onClick?: () => void;
  streckad?: boolean;
}) {
  return (
    <button
      type={onClick ? "button" : "submit"}
      aria-pressed={vald}
      onClick={onClick}
      className={[
        "rounded-lg border-2 px-4 py-3 text-left font-granssnitt text-base text-text-primar transition-colors",
        streckad ? "border-dashed" : "",
        vald ? "border-text-primar bg-yta-nedsankt" : "border-linje hover:border-text-dampad",
      ].join(" ")}
    >
      <span className="block">{text}</span>
      {under ? <span className="mt-0.5 block text-sm text-text-sekundar">{under}</span> : null}
    </button>
  );
}

/**
 * Kvittofragan (CLAUDE.md, "Kvittona efter försäljningen"; docs/design.md,
 * "Kvittona efter försäljningen", 2026-12-16). Ett kvitto utan projekt laggs
 * i ett projekt som finns, i ett nytt, eller raknas inte med. Ett kvitto utan
 * belopp eller betaldatum fylls i pa sin egen skarm, eller raknas inte med.
 * Ett projekt som vantar pa sina fragor besvarar dem. Ett val sparas och gar
 * vidare av sig sjalv.
 */
export function KvittofragaSvar({
  kvitto,
  projekt,
  href,
  fraga,
  vidare,
}: {
  kvitto: Kvittofraga;
  projekt: { id: string; namn: string; underrad: string }[];
  href: string;
  fraga: string;
  vidare?: Vidare;
}) {
  const [koppling, kopplaAction, kopplar] = useActionState(useMedVidare(kopplaKvittotTillProjektet, vidare), START);
  const [inte, inteAction, sparar] = useActionState(useMedVidare(sparaRaknasInteMed, vidare), START);
  const [valtProjekt, setValtProjekt] = useState("");
  const [valtInte, setValtInte] = useState(kvitto.raknasInte ? "ja" : "");
  const projektVal = useValSomSparas(vidare ?? SPARAS_DIREKT, setValtProjekt);
  const inteVal = useValSomSparas(vidare ?? SPARAS_DIREKT, setValtInte);
  const kopplaSubmit = useForhindraDubbelinskick(kopplar || sparar);
  const inteSubmit = useForhindraDubbelinskick(kopplar || sparar);
  const fel = koppling.fel ?? inte.fel;

  if (gallerProjektet(kvitto.skal)) {
    return (
      <div className="mt-2 flex flex-col gap-3" data-svar="kvitto">
        <p className="font-granssnitt text-sm text-text-sekundar">{KVITTOFRAGANS_HJALP[kvitto.skal]}</p>
        <Link href={href} className={PRIMARKNAPP_KLASS}>
          {kvitto.skal === "svara_igen" ? KONTROLLERA_SVARET : SVARA_PA_PROJEKTETS_FRAGOR}
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-2 flex flex-col gap-2" data-svar="kvitto">
      <p className="font-granssnitt text-sm text-text-sekundar">{KVITTOFRAGANS_HJALP[kvitto.skal]}</p>
      {kvitto.skal === "utan_hog" ? (
        <form
          ref={projektVal.form}
          action={kopplaAction}
          onSubmit={kopplaSubmit}
          role="group"
          aria-label={fraga}
          className="flex flex-col gap-2"
          data-kvitto-projekt=""
        >
          <input type="hidden" name="kostnad" value={kvitto.id} />
          <input type="hidden" name="projekt" value={valtProjekt} />
          {projekt.map((p) => (
            <Valrad key={p.id} vald={valtProjekt === p.id} text={p.namn} under={p.underrad} onClick={() => projektVal.valj(p.id)} />
          ))}
          <Link
            href={href}
            className="rounded-lg border-2 border-dashed border-linje px-4 py-3 font-granssnitt text-base text-text-primar hover:border-text-dampad"
            data-nytt-projekt=""
          >
            + {ETT_NYTT_PROJEKT}
          </Link>
          <SidansBostad />
        </form>
      ) : (
        <Link href={href} className={PRIMARKNAPP_KLASS} data-fyll-i="">
          {FYLL_I_KVITTOT}
        </Link>
      )}
      <p className="mt-1 font-granssnitt text-sm text-text-sekundar">eller</p>
      <form ref={inteVal.form} action={inteAction} onSubmit={inteSubmit} className="flex flex-col gap-2" data-raknas-inte="">
        <input type="hidden" name="kostnad" value={kvitto.id} />
        <input type="hidden" name="raknas_inte_med" value={valtInte === "ja" ? "ja" : "angra"} />
        <Valrad vald={valtInte === "ja"} text={RAKNA_INTE_MED} under={RAKNA_INTE_MED_HJALP} onClick={() => inteVal.valj("ja")} />
        <SidansBostad />
      </form>
      {fel ? (
        <p role="alert" className="font-granssnitt text-sm text-accent">
          {fel}
        </p>
      ) : null}
    </div>
  );
}
