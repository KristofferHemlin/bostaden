// Resends handelser for paminnelsemejlen: levererat, klickat, studsat och
// anmalt som skrap. Bara tidpunkten sparas – aldrig ip-adressen, webblasaren
// eller vilken lank det var, som ocksa star i handelsen.
//
// Resend signerar med Svix: HMAC-SHA256 over "id.tid.kropp" med hemligheten
// efter "whsec_", som base64. Kroppen provas som den kom, fore JSON-tolkning.

import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { arGiltigtId } from "@/lib/giltigt-id";
import { prisma } from "@/lib/prisma";
import { sparaSvaret } from "./val";

/** En signatur aldre an sa har tas inte emot, sa att en uppsnappad handelse
 *  inte gar att spela upp igen. */
const TIDSFONSTER_S = 5 * 60;

export function signaturenStammer(p: {
  hemlighet: string;
  id: string | null;
  tid: string | null;
  signatur: string | null;
  kropp: string;
  nu?: Date;
}): boolean {
  if (!p.id || !p.tid || !p.signatur) return false;
  const sekunder = Number(p.tid);
  const nu = Math.floor((p.nu ?? new Date()).getTime() / 1000);
  if (!Number.isInteger(sekunder) || Math.abs(nu - sekunder) > TIDSFONSTER_S) return false;
  const nyckel = Buffer.from(p.hemlighet.replace(/^whsec_/, ""), "base64");
  if (nyckel.length === 0) return false;
  const vantad = createHmac("sha256", nyckel).update(`${p.id}.${p.tid}.${p.kropp}`).digest();
  // Flera signaturer med mellanslag emellan medan en hemlighet byts.
  return p.signatur.split(" ").some((s) => {
    const [version, varde] = s.split(",");
    if (version !== "v1" || !varde) return false;
    const given = Buffer.from(varde, "base64");
    return given.length === vantad.length && timingSafeEqual(given, vantad);
  });
}

type Tidsfalt = "levererat_at" | "klickat_at" | "studsat_at" | "klagat_at";

const FALT: Record<string, Tidsfalt> = {
  "email.delivered": "levererat_at",
  "email.clicked": "klickat_at",
  "email.bounced": "studsat_at",
  "email.complained": "klagat_at",
};

interface Handelse {
  type?: unknown;
  created_at?: unknown;
  data?: { email_id?: unknown; tags?: unknown; bounce?: { type?: unknown } };
}

/** Sparar handelsen pa mejlets rad. Handelser om andra mejl – inbjudningar och
 *  losenord – har ingen rad har och lamnas. */
export async function taEmotHandelsen(handelse: Handelse): Promise<void> {
  const falt = typeof handelse.type === "string" ? FALT[handelse.type] : undefined;
  if (!falt) return;
  // En tillfallig studs (full brevlada) stoppar inte framtida mejl.
  if (falt === "studsat_at" && handelse.data?.bounce?.type === "Transient") return;

  const resendId = handelse.data?.email_id;
  const etikett = (handelse.data?.tags as Record<string, unknown> | undefined)?.mejl;
  const villkor = [
    ...(typeof etikett === "string" && arGiltigtId(etikett) ? [{ id: etikett }] : []),
    ...(typeof resendId === "string" ? [{ resend_id: resendId }] : []),
  ];
  if (villkor.length === 0) return;
  const mejl = await prisma.paminnelsemejl.findFirst({
    where: { OR: villkor },
    select: { id: true, anvandare_id: true, levererat_at: true, klickat_at: true, studsat_at: true, klagat_at: true },
  });
  // Den forsta gangen raknas; Resend kan skicka samma handelse igen.
  if (!mejl || mejl[falt] !== null) return;

  const tid = typeof handelse.created_at === "string" ? new Date(handelse.created_at) : new Date();
  await prisma.paminnelsemejl.update({
    where: { id: mejl.id },
    data: { [falt]: Number.isNaN(tid.getTime()) ? new Date() : tid },
  });
  if (falt === "klagat_at") {
    await sparaSvaret({ anvandareId: mejl.anvandare_id, svar: "nej", kalla: "skrapanmalan" });
  }
}
