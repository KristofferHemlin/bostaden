-- Kopkostnaderna for den som kopt in sig: lagfarten och pantbreven for den
-- andel hon kopte (CLAUDE.md, "Köpkostnaderna", beslutat 2026-12-04). Den som
-- varit med fran tilltradet har bostadens, bostad.kopkostnader, som redan
-- finns.
--
-- Additiv: en nullbar kolumn utan forval. Null betyder obesvarad, och 0 kr
-- ar ett svar. Inga rader skrivs och inga befintliga kolumner andras.
--
-- Driftsattningen kor inga migreringar: kolumnen maste in FORE koden som
-- laser den. Prisma laser alla kolumner, sa utan den faller varje sida som
-- ror agarperiod.
--
-- RLS ar redan pa for tabellen; ALTER TABLE ADD COLUMN andrar det inte.

-- AlterTable
ALTER TABLE "agarperiod" ADD COLUMN "kopkostnader" BIGINT;
