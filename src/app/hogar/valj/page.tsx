// Valet av kvitton till en hog: forsta skarmen i hogflodet (../hogar-vy.tsx).

import { HogarValjVy } from "../hogar-vy";

export const metadata = { title: "Lägg i en hög" };

export const dynamic = "force-dynamic";

export default async function ValjKvittonSida() {
  return HogarValjVy({});
}
