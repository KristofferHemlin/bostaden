-- Paminnelserna via mejl (beslutat av Kristoffer 2026-12-27): vad hon svarat,
-- varje svar for sig, vilka mejl som skickats, och "Det är redan gjort" pa
-- kortet Dags att deklarera. Ingen adress och inget innehall sparas har.
--
-- Additiv: fyra nya tabeller. Inga befintliga tabeller eller rader andras.
-- Driftsattningen kor inga migreringar: det har maste in FORE koden.
-- ON DELETE CASCADE fran anvandaren och bostaden.
-- RLS pa direkt, utan policyer, som varje annan tabell i public.

CREATE TABLE "mejlval" (
    "id" UUID NOT NULL,
    "anvandare_id" UUID NOT NULL,
    "sort" TEXT NOT NULL,
    "svar" TEXT,
    "arstider" TEXT[],
    "textversion" TEXT,
    "kalla" TEXT,
    "svarad_at" TIMESTAMP(3),
    "steg3" TEXT,
    "ark_visad_at" TIMESTAMP(3),
    "skapad_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mejlval_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "mejlval_handelse" (
    "id" UUID NOT NULL,
    "anvandare_id" UUID NOT NULL,
    "sort" TEXT NOT NULL,
    "svar" TEXT NOT NULL,
    "arstider" TEXT[],
    "textversion" TEXT NOT NULL,
    "kalla" TEXT NOT NULL,
    "skapad_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mejlval_handelse_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "paminnelsemejl" (
    "id" UUID NOT NULL,
    "anvandare_id" UUID NOT NULL,
    "sort" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "nyckel" UUID NOT NULL,
    "resend_id" TEXT,
    "skickat_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "levererat_at" TIMESTAMP(3),
    "klickat_at" TIMESTAMP(3),
    "studsat_at" TIMESTAMP(3),
    "klagat_at" TIMESTAMP(3),
    "avstangt_at" TIMESTAMP(3),

    CONSTRAINT "paminnelsemejl_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "deklarationskort_klart" (
    "id" UUID NOT NULL,
    "anvandare_id" UUID NOT NULL,
    "bostad_id" UUID NOT NULL,
    "skapad_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deklarationskort_klart_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "mejlval_anvandare_id_sort_key" ON "mejlval"("anvandare_id", "sort");
CREATE INDEX "mejlval_handelse_anvandare_id_idx" ON "mejlval_handelse"("anvandare_id");
CREATE UNIQUE INDEX "paminnelsemejl_nyckel_key" ON "paminnelsemejl"("nyckel");
CREATE UNIQUE INDEX "paminnelsemejl_resend_id_key" ON "paminnelsemejl"("resend_id");
CREATE INDEX "paminnelsemejl_skickat_at_idx" ON "paminnelsemejl"("skickat_at");
CREATE UNIQUE INDEX "paminnelsemejl_anvandare_id_sort_period_key" ON "paminnelsemejl"("anvandare_id", "sort", "period");
CREATE INDEX "deklarationskort_klart_bostad_id_idx" ON "deklarationskort_klart"("bostad_id");
CREATE UNIQUE INDEX "deklarationskort_klart_anvandare_id_bostad_id_key" ON "deklarationskort_klart"("anvandare_id", "bostad_id");

ALTER TABLE "mejlval" ADD CONSTRAINT "mejlval_anvandare_id_fkey" FOREIGN KEY ("anvandare_id") REFERENCES "anvandare"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "mejlval_handelse" ADD CONSTRAINT "mejlval_handelse_anvandare_id_fkey" FOREIGN KEY ("anvandare_id") REFERENCES "anvandare"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "paminnelsemejl" ADD CONSTRAINT "paminnelsemejl_anvandare_id_fkey" FOREIGN KEY ("anvandare_id") REFERENCES "anvandare"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "deklarationskort_klart" ADD CONSTRAINT "deklarationskort_klart_anvandare_id_fkey" FOREIGN KEY ("anvandare_id") REFERENCES "anvandare"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "deklarationskort_klart" ADD CONSTRAINT "deklarationskort_klart_bostad_id_fkey" FOREIGN KEY ("bostad_id") REFERENCES "bostad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "mejlval" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "mejlval_handelse" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "paminnelsemejl" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "deklarationskort_klart" ENABLE ROW LEVEL SECURITY;
