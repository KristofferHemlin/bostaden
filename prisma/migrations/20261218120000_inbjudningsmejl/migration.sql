-- Inbjudningsmejlet (docs/design.md, "Inbjudningsmejlet"; beslutat av
-- Kristoffer 2026-12-18). En rad per skickat mejl: sparren, hogst fem per
-- bostad och dygn i svensk tid, raknar dem, och "Visa länken igen" sager om
-- lanken har mejlats. Ingen adress och inget innehall sparas har.
--
-- Additiv: en ny tabell. Inga befintliga rader andras.
-- Driftsattningen kor inga migreringar: det har maste in FORE koden.
-- ON DELETE CASCADE fran bostaden och inbjudan.
-- RLS pa direkt, utan policyer, som varje annan tabell i public.

CREATE TABLE "inbjudningsmejl" (
    "id" UUID NOT NULL,
    "bostad_id" UUID NOT NULL,
    "inbjudan_id" UUID NOT NULL,
    "skickat_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inbjudningsmejl_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "inbjudningsmejl_bostad_id_skickat_at_idx" ON "inbjudningsmejl"("bostad_id", "skickat_at");
CREATE INDEX "inbjudningsmejl_inbjudan_id_idx" ON "inbjudningsmejl"("inbjudan_id");

ALTER TABLE "inbjudningsmejl" ADD CONSTRAINT "inbjudningsmejl_bostad_id_fkey" FOREIGN KEY ("bostad_id") REFERENCES "bostad"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "inbjudningsmejl" ADD CONSTRAINT "inbjudningsmejl_inbjudan_id_fkey" FOREIGN KEY ("inbjudan_id") REFERENCES "inbjudan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "inbjudningsmejl" ENABLE ROW LEVEL SECURITY;
