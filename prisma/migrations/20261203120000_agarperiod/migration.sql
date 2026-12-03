-- Agarperioder for delagare som fatt sin andel vid olika tillfallen
-- (src/doman/agarperioder.ts, branchen delagare-olika-kopdatum).
--
-- Additiv: en ny enum och en ny tabell. Inga befintliga kolumner andras och
-- inga rader skrivs – befintliga medlemmar saknar perioder och raknas exakt
-- som forut ("samma dag"). Gammal kod laser inte tabellen.
--
-- Driftsattningen kor inga migreringar: tabellen maste in FORE koden som
-- laser den, annars faller exportvyn, inbjudan och aterkallelsen.
--
-- RLS slas pa direkt – Postgres standard ar avslaget, och utan policyer
-- nekas allt via PostgREST. Appen gar forbi med sin egen anslutning.

-- CreateEnum
CREATE TYPE "forvarvssatt" AS ENUM ('samma_dag', 'kop', 'salde_del');

-- CreateTable
CREATE TABLE "agarperiod" (
    "id" UUID NOT NULL,
    "bostad_id" UUID NOT NULL,
    "anvandare_id" UUID,
    "inbjudan_id" UUID,
    "fran" DATE NOT NULL,
    "andel" DECIMAL(5,2) NOT NULL,
    "forvarvssatt" "forvarvssatt" NOT NULL,
    "inkopspris" BIGINT,
    "skapad_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "agarperiod_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "agarperiod_bostad_id_anvandare_id_idx" ON "agarperiod"("bostad_id", "anvandare_id");

-- CreateIndex
CREATE INDEX "agarperiod_inbjudan_id_idx" ON "agarperiod"("inbjudan_id");

-- AddForeignKey
ALTER TABLE "agarperiod" ADD CONSTRAINT "agarperiod_bostad_id_fkey" FOREIGN KEY ("bostad_id") REFERENCES "bostad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agarperiod" ADD CONSTRAINT "agarperiod_anvandare_id_fkey" FOREIGN KEY ("anvandare_id") REFERENCES "anvandare"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agarperiod" ADD CONSTRAINT "agarperiod_inbjudan_id_fkey" FOREIGN KEY ("inbjudan_id") REFERENCES "inbjudan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RLS
ALTER TABLE "agarperiod" ENABLE ROW LEVEL SECURITY;
