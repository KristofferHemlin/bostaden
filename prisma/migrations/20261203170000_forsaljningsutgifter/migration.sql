-- Forsaljningsutgifterna for slutforsaljningen och for varje delforsaljning,
-- och svaret pa om en delforsaljning redan ar deklarerad (CLAUDE.md,
-- "Deklarationerna", beslutat 2026-12-03).
--
-- Additiv: tre nullbara kolumner utan forval. Null betyder obesvarad, och
-- 0 kr ar ett svar. Inga rader skrivs och inga befintliga kolumner andras.
--
-- Driftsattningen kor inga migreringar: kolumnerna maste in FORE koden som
-- laser dem. Prisma laser alla kolumner, sa utan dem faller varje sida som
-- ror bostad eller agarperiod.
--
-- RLS ar redan pa for bada tabellerna; ALTER TABLE ADD COLUMN andrar det inte.

-- AlterTable
ALTER TABLE "bostad" ADD COLUMN "forsaljningsutgifter" BIGINT;

-- AlterTable
ALTER TABLE "agarperiod" ADD COLUMN "forsaljningsutgifter" BIGINT;
ALTER TABLE "agarperiod" ADD COLUMN "redan_deklarerad" BOOLEAN;
