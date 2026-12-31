// En serialiserbar transaktion som forsoker igen. Sparar tva delagare i samma
// ogonblick later databasen den ena ga fore och avbryter den andra (Prisma
// P2034). Inget ar da skrivet, sa samma provning och skrivning kan koras om
// fran borjan mot det den andra sparat. Utan omforsoket blev avbrottet en
// felsida for den som rakade komma tvaa (uppmatt 2026-12-31).
//
// `arbete` kan alltsa koras flera ganger: det far bara rora `tx`. Mejl, filer
// och omdirigeringar hor hemma efterat.

import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/** Forsta forsoket och fyra till. */
export const ANTAL_FORSOK = 5;

function arSamtidigtSparande(fel: unknown): boolean {
  return fel instanceof Prisma.PrismaClientKnownRequestError && fel.code === "P2034";
}

export async function serialiserbart<T>(arbete: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  for (let forsok = 1; ; forsok++) {
    try {
      return await prisma.$transaction(arbete, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (fel) {
      if (forsok >= ANTAL_FORSOK || !arSamtidigtSparande(fel)) throw fel;
      // Olika lang vantan, sa att de tva inte krockar igen i samma takt.
      await new Promise((klar) => setTimeout(klar, Math.random() * 40 * forsok));
    }
  }
}
