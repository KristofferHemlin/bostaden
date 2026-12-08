// Sidan lanken i aterstallningsmejlet leder till (via /auth/callback, som
// loser in lanken mot en session). Den gor bara en sak: satter ett nytt
// losenord. Gick lanken inte att losa in (?lank=ogiltig), eller ar sessionen
// inte en farsk aterstallning, visas beskedet om lanken i stallet for
// formularet. Att vara inloggad racker inte (src/lib/aterstallningssession.ts).

import { aterstallningsanvandare } from "@/lib/aterstallningssession";
import { skapaServerklient, supabaseKonfigurerad } from "@/lib/supabase/server";
import { AterstallningsRam } from "../ram";
import { NyttLosenordFormular } from "./formular";
import { OgiltigLank } from "./ogiltig-lank";

export const metadata = { title: "Nytt lösenord" };

export const dynamic = "force-dynamic";

export default async function NyttLosenordSida({
  searchParams,
}: {
  searchParams: Promise<{ lank?: string }>;
}) {
  const { lank } = await searchParams;
  let harSession = false;
  if (lank !== "ogiltig" && supabaseKonfigurerad()) {
    const supabase = await skapaServerklient();
    harSession = (await aterstallningsanvandare(supabase)) !== null;
  }

  return (
    <AterstallningsRam rubrik="Nytt lösenord">
      {harSession ? <NyttLosenordFormular /> : <OgiltigLank />}
    </AterstallningsRam>
  );
}
