// Forsaljningens namn pa tillbakalanken for den som har flera (docs/design.md,
// "Försäljningens namn", Kristoffer 2027-01-01): "Andelen du sålde 2024" och
// "Bostaden ni sålde 2026" i stallet for "Deklarationsförslag" pa bada.

import { deklarationensRubrik } from "@/lib/deklaration-text";
import { prisma } from "@/lib/prisma";
import { sparadDag } from "@/lib/format";
import { bakatFranFragan, deklarationensAdress, tillbakansText } from "@/lib/tillbaka";

/** Ord for en tillbakalank: forsaljningens namn nar hon har flera och lanken
 *  leder till en av dem, annars samma ord som forut (tillbakansText). */
export async function tillbakansNamn(
  tillbaka: string,
  bostadId: string,
  anvandareId: string,
  /** Orden nar hon har en enda forsaljning. */
  text: string = tillbakansText(tillbaka),
): Promise<string> {
  const adress = tillbaka.replace(/\?.*$/, "");
  if (!/^\/export\/(delforsaljning\/|forsaljning$)/.test(adress)) return text;
  const [bostad, salda] = await Promise.all([
    prisma.bostad.findUnique({ where: { id: bostadId }, select: { forsaljningsdatum: true } }),
    prisma.agarperiod.findMany({
      where: { bostad_id: bostadId, anvandare_id: anvandareId, forvarvssatt: "salde_del" },
      select: { id: true, fran: true },
    }),
  ]);
  const alla = [
    ...(bostad?.forsaljningsdatum ? [{ slag: "slut" as const, id: undefined, dag: bostad.forsaljningsdatum }] : []),
    ...salda.map((s) => ({ slag: "del" as const, id: s.id, dag: s.fran })),
  ];
  const d = alla.find((x) => deklarationensAdress(x) === adress);
  if (!d || alla.length < 2) return text;
  // Den som salt en andel har salt resten tillsammans med nagon.
  return deklarationensRubrik({ slag: d.slag, ar: Number(sparadDag(d.dag).slice(0, 4)) }, true);
}

/** Tillbakalanken pa en sida som en fraga oppnar (src/lib/tillbaka.ts,
 *  forslagetsBakatlank), med forsaljningens namn. */
export async function forslagetsBakatlank(
  tillbaka: string | null,
  bostadId: string,
  anvandareId: string,
): Promise<{ href: string; text: string }> {
  if (tillbaka === null) return { href: "/export", text: tillbakansText("/export/underlag/") };
  const href = bakatFranFragan(tillbaka);
  return { href, text: await tillbakansNamn(href, bostadId, anvandareId) };
}
