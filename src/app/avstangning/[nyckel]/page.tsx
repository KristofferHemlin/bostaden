// Lanken "Stäng av påminnelser och råd" i mejlen. Oskyddad: hon ska kunna sluta
// fa mejl utan att logga in. Sidan stanger av nar den oppnats i en webblasare
// (./avstangning.tsx), inte nar adressen bara hamtas: mejlprogram och
// virusskydd hamtar lankar i forvag, och det ska inte stanga av nagot.

import { Ordmarke } from "@/components/vagen-in";
import { Avstangning } from "./avstangning";

export const metadata = { title: "Stäng av påminnelserna", robots: { index: false, follow: false } };

export const dynamic = "force-dynamic";

export default async function AvstangningSida({ params }: { params: Promise<{ nyckel: string }> }) {
  const { nyckel } = await params;
  return (
    <div className="flex min-h-screen w-full flex-col bg-yta-bas">
      <div className="px-4 pt-3 sm:px-6 sm:pt-4">
        <Ordmarke />
      </div>
      <main className="mx-auto flex w-full max-w-[430px] flex-1 flex-col justify-center px-4 pb-24 pt-4 text-center">
        <Avstangning nyckel={nyckel} />
      </main>
    </div>
  );
}
