// En delforsaljnings hogar: samma lista som slutforsaljningens (../page.tsx),
// med delforsaljningens kvittofragor. En adress som inte ar en av lasarens
// delforsaljningar leder till deklarationerna.

import { HogarVy } from "../hogar-vy";

export const metadata = { title: "Sortera kvittona" };

export const dynamic = "force-dynamic";

export default async function DelforsaljningensHogarSida({ params }: { params: Promise<{ deklaration: string }> }) {
  const { deklaration } = await params;
  return HogarVy({ deklarationId: deklaration });
}
