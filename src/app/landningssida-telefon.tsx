// Telefonen i hjalten (docs/design.md, "Telefonen i hjälten"): appens oversikt
// ritad i HTML och CSS ur appens tokens, med ett kvitto som glider in, lases
// av och blir en rad. Ersatte skarmbilden 2026-12-12.
//
// Etiketterna ar appens egna, ordagrant: "Utgifter totalt", "Antal kvitton",
// "Lägg till kvitto", "Senaste kvitton", "varav ROT … kr, avgår" och "… kr
// räknas med". Byter en etikett namn i appen byts den har ocksa.
//
// Rorelsen ar fyra CSS-animationer pa nio sekunder (src/app/globals.css,
// lp-*), och bara under motion-safe:. Med reducerad rorelse star allt i sitt
// slutlage: kvittot snett over hornet, avlasningen synlig, raden i listan.
//
// Hela telefonen ar dold for upplasare: det den sager star i text bredvid.
// Adressen ar demobostadens, uppenbart pahittad (docs/design.md, "Bilden").

const RADER = [
  { namn: "Målning av samtliga rum", belopp: "38 000 kr", lev: "Måleri & Co · 2026-09-18", fakta: "varav ROT 9 000 kr, avgår" },
  { namn: "Byte till treglasfönster", belopp: "86 000 kr", lev: "Fönstermästarna AB · 2025-03-04", fakta: "varav ROT 18 000 kr, avgår" },
  { namn: "Nytt badrum med kakel", belopp: "148 000 kr", lev: "Kakel & Klinker AB · 2024-09-12", fakta: null },
];

const SKUGGA = "shadow-[0_14px_30px_-10px_color-mix(in_srgb,var(--text-primar)_33%,transparent)]";

function Rad({
  namn,
  belopp,
  lev,
  fakta,
  klar = false,
  ny = false,
}: {
  namn: string;
  belopp: string;
  lev: string;
  fakta: string | null;
  klar?: boolean;
  ny?: boolean;
}) {
  return (
    <div
      data-ny-rad={ny ? "" : undefined}
      className={`grid grid-cols-[1fr_auto] gap-x-2 gap-y-px overflow-hidden border-t border-linje px-3 py-[9px] text-[12.5px] first:border-t-0 ${
        ny ? "bg-yta-bas motion-safe:animate-[lp-ny_9s_ease-in-out_infinite]" : ""
      }`}
    >
      <span className="text-[13px] font-medium">{namn}</span>
      <span className="text-right font-rubrik text-sm font-semibold">{belopp}</span>
      <span className="col-span-2 text-[11.5px] text-text-sekundar">{lev}</span>
      {fakta ? (
        <span className={`col-span-2 text-[11.5px] ${klar ? "text-text-klart" : "text-text-sekundar"}`}>{fakta}</span>
      ) : null}
    </div>
  );
}

export function Telefonen() {
  return (
    <div aria-hidden data-telefon="" className="relative flex justify-center py-2.5 font-granssnitt text-text-primar">
      {/* Den mjuka flacken bakom telefonen */}
      <div className="absolute inset-x-[4%] bottom-[4%] top-[6%] rounded-[48%_52%_44%_56%/55%_45%_55%_45%] bg-sand opacity-[0.55]" />

      <div className="relative w-[min(330px,88vw)] rounded-[40px] bg-yta-bas px-3.5 pb-[18px] pt-3.5 shadow-[0_30px_60px_-20px_color-mix(in_srgb,var(--text-primar)_40%,transparent)] ring-[9px] ring-text-primar">
        <div className="mb-3 flex items-center justify-between border-b border-linje px-1.5 pb-3 pt-1">
          <b className="font-rubrik text-[15px] font-semibold">Kvarnvägen 12 B</b>
          <span className="text-xs text-text-sekundar">Översikt</span>
        </div>
        <div className="mb-2.5 grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-linje bg-yta-upphojd px-2.5 py-2">
            <small className="block text-[11px] text-text-sekundar">Utgifter totalt</small>
            <b className="font-rubrik text-lg font-semibold">284 450 kr</b>
          </div>
          <div className="rounded-xl border border-linje bg-yta-upphojd px-2.5 py-2">
            <small className="block text-[11px] text-text-sekundar">Antal kvitton</small>
            <b className="font-rubrik text-lg font-semibold">4</b>
          </div>
        </div>
        <div className="mb-2.5 rounded-full bg-accent p-2.5 text-center text-[13px] font-semibold text-yta-upphojd">
          Lägg till kvitto
        </div>
        <div className="overflow-hidden rounded-[14px] border border-linje bg-yta-upphojd">
          <p className="border-b border-linje px-3 py-2.5 font-rubrik text-sm font-semibold">Senaste kvitton</p>
          <Rad
            ny
            klar
            namn="Nytt golv i hallen"
            belopp="12 450 kr"
            lev="Byggmax · 2026-11-03"
            fakta="12 450 kr räknas med"
          />
          {RADER.map((r) => (
            <Rad key={r.namn} {...r} />
          ))}
        </div>
      </div>

      {/* Kvittot som flyger in, med avlasningslinjen */}
      <div
        className={`absolute right-[-2px] top-[58px] z-[2] w-32 rotate-6 rounded bg-yta-upphojd px-3 pb-4 pt-3 font-mono text-[11px] leading-[1.45] text-text-primar min-[421px]:right-[-6px] min-[421px]:w-[150px] motion-safe:animate-[lp-papper_9s_ease-in-out_infinite] ${SKUGGA}`}
      >
        <div className="absolute inset-x-2 top-2.5 h-0.5 bg-accent-ljus opacity-0 shadow-[0_0_12px_var(--accent-ljus)] motion-safe:animate-[lp-skanna_9s_ease-in-out_infinite]" />
        <div className="mb-1.5 text-center font-bold tracking-[0.06em]">BYGGMAX</div>
        Ekparkett 14 kvm
        <br />
        Underlag
        <br />
        Socklar, lister
        <div className="mt-1.5 flex justify-between border-t border-dashed border-sand-mork pt-1 font-bold">
          <span>TOTALT</span>
          <span>12 450,00</span>
        </div>
        2026-11-03
      </div>

      {/* Avlasningen */}
      <div
        className={`absolute bottom-[120px] left-[-6px] z-[3] grid min-w-[170px] gap-[3px] rounded-[14px] border border-linje bg-yta-upphojd px-3 py-2.5 text-xs min-[421px]:left-[-30px] motion-safe:animate-[lp-avlast_9s_ease-in-out_infinite] ${SKUGGA}`}
      >
        <b className="flex items-center gap-1.5 text-[11px] font-semibold text-text-klart">
          <span className="grid h-4 w-4 place-items-center rounded-full bg-bg-klart text-[10px] font-bold">✓</span>
          Avläst på 10 sekunder
        </b>
        <span className="text-text-sekundar">
          Belopp <strong className="font-semibold text-text-primar">12 450 kr</strong>
        </span>
        <span className="text-text-sekundar">
          Datum <strong className="font-semibold text-text-primar">2026-11-03</strong>
        </span>
        <span className="text-text-sekundar">
          Leverantör <strong className="font-semibold text-text-primar">Byggmax</strong>
        </span>
      </div>
    </div>
  );
}
