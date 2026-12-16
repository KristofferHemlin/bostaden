-- Stegen i bostadstipsen (beslutat av Kristoffer 2026-12-16): hur manga som
-- ser raden pa oversikten, oppnar fragorna och ser forslagen. Sparade svar
-- och klick finns redan i bostadstips_svar och bostadstips_klick. Stegen
-- delas aldrig annat an som summor over alla anvandare.
--
-- En rad per anvandare, bostad, steg och dag i svensk kalender: att ladda om
-- sidan raknas inte tva ganger, och tabellen vaxer med antalet anvandare och
-- inte med antalet sidvisningar.
--
-- Additiv: en ny tabell. Inga befintliga rader andras.
-- Driftsattningen kor inga migreringar: det har maste in FORE koden.
-- ON DELETE CASCADE fran anvandaren och bostaden, som de andra tva.
-- RLS pa direkt, utan policyer, som varje annan tabell i public.

CREATE TABLE "bostadstips_steg" (
    "id" UUID NOT NULL,
    "anvandare_id" UUID NOT NULL,
    "bostad_id" UUID NOT NULL,
    "steg" TEXT NOT NULL,
    "dag" DATE NOT NULL,

    CONSTRAINT "bostadstips_steg_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "bostadstips_steg_anvandare_id_bostad_id_steg_dag_key" ON "bostadstips_steg"("anvandare_id", "bostad_id", "steg", "dag");
CREATE INDEX "bostadstips_steg_bostad_id_idx" ON "bostadstips_steg"("bostad_id");

ALTER TABLE "bostadstips_steg" ADD CONSTRAINT "bostadstips_steg_anvandare_id_fkey" FOREIGN KEY ("anvandare_id") REFERENCES "anvandare"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "bostadstips_steg" ADD CONSTRAINT "bostadstips_steg_bostad_id_fkey" FOREIGN KEY ("bostad_id") REFERENCES "bostad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "bostadstips_steg" ENABLE ROW LEVEL SECURITY;
