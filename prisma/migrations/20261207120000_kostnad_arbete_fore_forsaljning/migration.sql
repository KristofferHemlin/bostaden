-- Svaret pa fragan "gjordes arbetet innan du salde?" for ett kvitto daterat
-- efter forsaljningsdatumet (CLAUDE.md, "Försäljningsgränsen", beslutat
-- 2026-12-07). Null ar obesvarat, och utan forval: ett forval ar ett svar
-- ingen gav.
--
-- Additiv: en ny kolumn som far vara tom. Befintliga rader far null.
--
-- Driftsattningen kor inga migreringar: kolumnen maste in FORE koden som
-- laser den. Prisma laser alla kolumner, sa utan den faller varje sida som
-- ror kvitton.
--
-- RLS ar redan pa for tabellen; ALTER TABLE ADD COLUMN andrar det inte.

-- AlterTable
ALTER TABLE "kostnad" ADD COLUMN "arbete_fore_forsaljning" BOOLEAN;
