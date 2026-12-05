-- Fragan om samma del av bostaden besvaras per delagare (CLAUDE.md,
-- "Markeringen är gemensam, svaret är var och ens", beslutat 2026-12-05).
-- De projekt hon sag nar hon senast svarade sparas pa hennes medlemskap.
-- Markeringarna ligger kvar pa projektet.
--
-- Additiv: en ny kolumn med tom lista som forval, som Prisma-schemat. Tom
-- betyder att hon inte svarat. Befintliga rader far tom lista, alltsa
-- obesvarad – det svar som finns i bostad.samma_del_besvarad_for gar inte
-- att knyta till en person. Den kolumnen ligger kvar och anvands inte.
--
-- Driftsattningen kor inga migreringar: kolumnen maste in FORE koden som
-- laser den. Prisma laser alla kolumner, sa utan den faller varje sida som
-- ror medlemskap.
--
-- RLS ar redan pa for tabellen; ALTER TABLE ADD COLUMN andrar det inte.

-- AlterTable
ALTER TABLE "medlemskap" ADD COLUMN "samma_del_besvarad_for" UUID[] NOT NULL DEFAULT ARRAY[]::UUID[];
