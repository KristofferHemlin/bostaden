-- Bostadstipsen sparas (docs/design.md, "Bostadstips efter försäljningen",
-- beslutat av Kristoffer 2026-12-16): hennes svar pa fragorna, sa att de ar
-- forifyllda nasta gang, och varje klick pa en sajtknapp, sa att det gar att
-- se vad en anvandare sokt efter. Klicken delas aldrig annat an som summor.
--
-- Additiv: tva nya tabeller. Inga befintliga rader andras.
--
-- Driftsattningen kor inga migreringar: det har maste in FORE koden.
--
-- Bada tabellerna hanger pa anvandaren och bostaden med ON DELETE CASCADE,
-- sa att en kontoradering (src/lib/konto/radera.ts) och en raderad bostad tar
-- dem med sig. RLS pa direkt, utan policyer, som varje annan tabell i public.

CREATE TABLE "bostadstips_svar" (
    "id" UUID NOT NULL,
    "anvandare_id" UUID NOT NULL,
    "bostad_id" UUID NOT NULL,
    "kommunkoder" TEXT[] NOT NULL,
    "typ" TEXT,
    "rum_min" INTEGER,
    "pris_fran" BIGINT,
    "pris_till" BIGINT,
    "skapad_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "andrad_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bostadstips_svar_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "bostadstips_svar_anvandare_id_bostad_id_key" ON "bostadstips_svar"("anvandare_id", "bostad_id");
CREATE INDEX "bostadstips_svar_bostad_id_idx" ON "bostadstips_svar"("bostad_id");

ALTER TABLE "bostadstips_svar" ADD CONSTRAINT "bostadstips_svar_anvandare_id_fkey" FOREIGN KEY ("anvandare_id") REFERENCES "anvandare"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "bostadstips_svar" ADD CONSTRAINT "bostadstips_svar_bostad_id_fkey" FOREIGN KEY ("bostad_id") REFERENCES "bostad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "bostadstips_klick" (
    "id" UUID NOT NULL,
    "anvandare_id" UUID NOT NULL,
    "bostad_id" UUID NOT NULL,
    "sajt" TEXT NOT NULL,
    "kommunkoder" TEXT[] NOT NULL,
    "typ" TEXT,
    "rum_min" INTEGER,
    "pris_fran" BIGINT,
    "pris_till" BIGINT,
    "klickad_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bostadstips_klick_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "bostadstips_klick_anvandare_id_idx" ON "bostadstips_klick"("anvandare_id");
CREATE INDEX "bostadstips_klick_bostad_id_idx" ON "bostadstips_klick"("bostad_id");

ALTER TABLE "bostadstips_klick" ADD CONSTRAINT "bostadstips_klick_anvandare_id_fkey" FOREIGN KEY ("anvandare_id") REFERENCES "anvandare"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "bostadstips_klick" ADD CONSTRAINT "bostadstips_klick_bostad_id_fkey" FOREIGN KEY ("bostad_id") REFERENCES "bostad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "bostadstips_svar" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "bostadstips_klick" ENABLE ROW LEVEL SECURITY;
