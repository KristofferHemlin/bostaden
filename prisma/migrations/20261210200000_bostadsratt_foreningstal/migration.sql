-- Bostadsrattens foreningstal (CLAUDE.md, "Bostadsrättens föreningstal",
-- beslutat av Kristoffer 2026-12-10): den inre reparationsfonden vid kopet och
-- vid forsaljningen, och kapitaltillskotten som poster med betaldag.
--
-- Additiv: nya kolumner som far vara tomma och en ny tabell. Inga befintliga
-- rader andras. bostad.kapitaltillskott rors inte; den lases inte langre.
--
-- Driftsattningen kor inga migreringar: det har maste in FORE koden.
--
-- RLS: ALTER TABLE ADD COLUMN andrar den inte. Den nya tabellen far RLS
-- pa direkt, utan policyer, som varje annan tabell i public.

ALTER TABLE "bostad" ADD COLUMN "inre_fond_kop" BIGINT,
ADD COLUMN "inre_fond_forsaljning" BIGINT,
ADD COLUMN "kapitaltillskott_komplett_till" DATE;

ALTER TABLE "agarperiod" ADD COLUMN "inre_fond_kop" BIGINT;

CREATE TABLE "kapitaltillskott" (
    "id" UUID NOT NULL,
    "bostad_id" UUID NOT NULL,
    "belopp" BIGINT NOT NULL,
    "betaldag" DATE NOT NULL,
    "skapad_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kapitaltillskott_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "kapitaltillskott_bostad_id_idx" ON "kapitaltillskott"("bostad_id");

ALTER TABLE "kapitaltillskott" ADD CONSTRAINT "kapitaltillskott_bostad_id_fkey" FOREIGN KEY ("bostad_id") REFERENCES "bostad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "kapitaltillskott" ENABLE ROW LEVEL SECURITY;
