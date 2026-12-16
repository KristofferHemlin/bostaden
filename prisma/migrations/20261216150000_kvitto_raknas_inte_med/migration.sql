-- Svaret "Räkna inte med det" pa ett kvitto efter forsaljningen (CLAUDE.md,
-- "Kvittona efter försäljningen", beslutat av Kristoffer 2026-12-16).
--
-- Additiv: en ny kolumn som far vara tom, utan forval. Inga rader rors.
-- Kolumnen maste finnas i databasen innan koden som laser den driftsatts –
-- Prisma laser alla kolumner, och utan den slutar varje sida som ror
-- kostnad att fungera (CLAUDE.md, "Kolumnen in före koden").
--
-- RLS ar redan pa for kostnad och galler tabellen, inte kolumnen; den har
-- andringen ror den inte.

ALTER TABLE "kostnad" ADD COLUMN "raknas_inte_med" BOOLEAN;
