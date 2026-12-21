// Valet av kvitton till en hog i en delforsaljning (../../hogar-vy.tsx).

import { HogarValjVy } from "../../hogar-vy";

export const metadata = { title: "Sortera kvitton" };

export const dynamic = "force-dynamic";

export default async function DelforsaljningensValjSida({ params }: { params: Promise<{ deklaration: string }> }) {
  const { deklaration } = await params;
  return HogarValjVy({ deklarationId: deklaration });
}
