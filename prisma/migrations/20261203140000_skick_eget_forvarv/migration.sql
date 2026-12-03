-- Tva additiva tabeller. Forst: skicket vid en delagares eget forvarv, per atgard (CLAUDE.md, "Delägare
-- som fick sina andelar vid olika tillfällen"). Den som kopt in sig efter
-- tilltradet raknar sin skickfaktor fran skicket den dag hon kopte.
--
-- Additiv: en ny tabell. Inga befintliga kolumner andras och inga rader
-- skrivs. Gammal kod laser inte tabellen.
--
-- Driftsattningen kor inga migreringar: tabellen maste in FORE koden som
-- laser den, annars faller exportvyn och skickflodet vid forsaljningen.
--
-- RLS slas pa direkt – Postgres standard ar avslaget, och utan policyer
-- nekas allt via PostgREST. Appen gar forbi med sin egen anslutning.

-- CreateTable
CREATE TABLE "skick_eget_forvarv" (
    "id" UUID NOT NULL,
    "projekt_id" UUID NOT NULL,
    "anvandare_id" UUID NOT NULL,
    "skick" SMALLINT NOT NULL,
    "skapad_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "skick_eget_forvarv_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "skick_eget_forvarv_projekt_id_anvandare_id_key" ON "skick_eget_forvarv"("projekt_id", "anvandare_id");

-- CreateIndex
CREATE INDEX "skick_eget_forvarv_anvandare_id_idx" ON "skick_eget_forvarv"("anvandare_id");

-- AddForeignKey
ALTER TABLE "skick_eget_forvarv" ADD CONSTRAINT "skick_eget_forvarv_projekt_id_fkey" FOREIGN KEY ("projekt_id") REFERENCES "projekt"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skick_eget_forvarv" ADD CONSTRAINT "skick_eget_forvarv_anvandare_id_fkey" FOREIGN KEY ("anvandare_id") REFERENCES "anvandare"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RLS
ALTER TABLE "skick_eget_forvarv" ENABLE ROW LEVEL SECURITY;

-- Skicket den dag en delagare salde en andel, per atgard (CLAUDE.md,
-- "Delförsäljningen"). Samma villkor som ovan: additiv, RLS pa direkt.

-- CreateTable
CREATE TABLE "skick_delforsaljning" (
    "id" UUID NOT NULL,
    "projekt_id" UUID NOT NULL,
    "anvandare_id" UUID NOT NULL,
    "datum" DATE NOT NULL,
    "skick" SMALLINT NOT NULL,
    "skapad_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "skick_delforsaljning_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "skick_delforsaljning_projekt_id_anvandare_id_datum_key" ON "skick_delforsaljning"("projekt_id", "anvandare_id", "datum");

-- CreateIndex
CREATE INDEX "skick_delforsaljning_anvandare_id_idx" ON "skick_delforsaljning"("anvandare_id");

-- AddForeignKey
ALTER TABLE "skick_delforsaljning" ADD CONSTRAINT "skick_delforsaljning_projekt_id_fkey" FOREIGN KEY ("projekt_id") REFERENCES "projekt"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skick_delforsaljning" ADD CONSTRAINT "skick_delforsaljning_anvandare_id_fkey" FOREIGN KEY ("anvandare_id") REFERENCES "anvandare"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RLS
ALTER TABLE "skick_delforsaljning" ENABLE ROW LEVEL SECURITY;
