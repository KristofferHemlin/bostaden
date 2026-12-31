-- Den som valt "Kom igång" med ett deklarationsförslag (beslutat av
-- Kristoffer 2026-12-31). En ny tabell och inget annat: ingen befintlig
-- tabell ändras och ingen befintlig rad skrivs.
--
-- Den som redan börjat svara på frågorna om en försäljning får en rad här,
-- så att hon fortsätter där hon var. Alla andra saknar rad och får inga
-- frågor. Raderna läses ur svaren som finns; svaren rörs inte.

CREATE TABLE "deklarationsforslag" (
    "id" UUID NOT NULL,
    "anvandare_id" UUID NOT NULL,
    "bostad_id" UUID NOT NULL,
    "forsaljning" TEXT NOT NULL,
    "paborjat_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "avslutat_at" TIMESTAMP(3),

    CONSTRAINT "deklarationsforslag_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "deklarationsforslag_anvandare_id_bostad_id_forsaljning_key" ON "deklarationsforslag"("anvandare_id", "bostad_id", "forsaljning");
CREATE INDEX "deklarationsforslag_bostad_id_idx" ON "deklarationsforslag"("bostad_id");

ALTER TABLE "deklarationsforslag" ADD CONSTRAINT "deklarationsforslag_anvandare_id_fkey" FOREIGN KEY ("anvandare_id") REFERENCES "anvandare"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "deklarationsforslag" ADD CONSTRAINT "deklarationsforslag_bostad_id_fkey" FOREIGN KEY ("bostad_id") REFERENCES "bostad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "deklarationsforslag" ENABLE ROW LEVEL SECURITY;

-- Slutförsäljningen: försäljningsutgifterna, ett skick vid försäljningen
-- eller en bekräftad andel är svar som bara frågorna gett. Priset räknas
-- inte: det skrevs tillsammans med datumet när bostaden markerades som såld.
-- Andelen och svaren om samma del är personens egna; de andra är
-- bostadens och gäller varje medlem.
INSERT INTO "deklarationsforslag" ("id", "anvandare_id", "bostad_id", "forsaljning")
SELECT gen_random_uuid(), m."anvandare_id", m."bostad_id", 'slut'
FROM "medlemskap" m
JOIN "bostad" b ON b."id" = m."bostad_id"
WHERE b."forsaljningsdatum" IS NOT NULL
  AND (
    b."forsaljningsutgifter" IS NOT NULL
    OR m."bekraftad_andel" IS NOT NULL
    OR cardinality(m."samma_del_besvarad_for") > 0
    OR EXISTS (SELECT 1 FROM "projekt" p WHERE p."bostad_id" = b."id" AND p."skick_forsaljning" IS NOT NULL)
  );

-- En delförsäljning: säljarens egna svar på sin period. En redan deklarerad
-- delförsäljning har inga frågor och får ingen rad.
INSERT INTO "deklarationsforslag" ("id", "anvandare_id", "bostad_id", "forsaljning")
SELECT gen_random_uuid(), a."anvandare_id", a."bostad_id", a."id"::text
FROM "agarperiod" a
WHERE a."forvarvssatt" = 'salde_del'
  AND a."anvandare_id" IS NOT NULL
  AND (a."forsaljningsutgifter" IS NOT NULL OR a."redan_deklarerad" = false);
