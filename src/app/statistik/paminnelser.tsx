// Paminnelserna pa sidan Statistik (src/lib/paminnelser/statistik.ts).

import { Kort } from "@/components/skarm";
import { KVITTO_INOM_DAGAR, type Paminnelsestatistik } from "@/lib/paminnelser/statistik";

export function Paminnelser({ s }: { s: Paminnelsestatistik }) {
  const { fatt, ja, nej, hoppadeOver } = s.fragan;
  const kolumner = ["Skickade", "Levererade", "Klickade", "Nytt kvitto", "Stängde av"];
  return (
    <Kort className="p-5">
      <section data-paminnelsestatistik="">
        <h2 className="font-rubrik text-lg text-text-primar">Påminnelser via mejl</h2>
        <p className="mt-1 font-granssnitt text-sm text-text-sekundar">
          {fatt} har fått frågan. Nu har {ja} påminnelserna på, {nej} av, och {hoppadeOver} hoppade över.
        </p>
        <h3 className="mt-4 font-granssnitt text-sm font-medium text-text-primar">Så många når vi i dag</h3>
        <p className="mt-1 font-granssnitt text-sm text-text-sekundar" data-rackvidd-summa="">
          {s.rackvidd.nagot} av {s.rackvidd.konton} konton står på listan för minst ett mejl.
        </p>
        <table className="mt-2 w-full font-granssnitt text-sm" data-rackvidd="">
          <tbody>
            {s.rackvidd.mejl.map((m) => (
              <tr key={m.sort} className="border-b border-linje last:border-0">
                <td className="py-2 text-text-primar">{m.namn}</td>
                <td className="py-2 text-right tabular-nums text-text-primar">{m.antal}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 font-granssnitt text-sm text-text-sekundar">
          Den som nyss skapat konto, lagt in ett kvitto eller fått ett annat mejl kan hoppas över den dag det skickas.
        </p>
        <h3 className="mt-4 font-granssnitt text-sm font-medium text-text-primar">Skickade mejl</h3>
        {s.mejl.length === 0 ? (
          <p className="mt-2 font-granssnitt text-sm text-text-sekundar">Inga mejl skickade ännu.</p>
        ) : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[480px] font-granssnitt text-sm">
              <thead>
                <tr className="border-b border-linje text-text-sekundar">
                  <th className="py-2 text-left font-normal">Mejl</th>
                  {kolumner.map((k) => (
                    <th key={k} className="py-2 pl-3 text-right font-normal">
                      {k}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {s.mejl.map((m) => (
                  <tr key={m.nyckel} className="border-b border-linje last:border-0">
                    <td className="py-2 text-text-primar">{m.namn}</td>
                    {[m.skickade, m.levererade, m.klickade, m.kvitto, m.avstangda].map((n, i) => (
                      <td key={kolumner[i]} className="py-2 pl-3 text-right tabular-nums text-text-primar">
                        {n}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 font-granssnitt text-sm text-text-sekundar">
          Nytt kvitto: de som lade in ett kvitto inom {KVITTO_INOM_DAGAR} dagar efter mejlet.
        </p>
      </section>
    </Kort>
  );
}
