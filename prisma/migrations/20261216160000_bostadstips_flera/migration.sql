-- Flera bostadstyper och ett hogsta antal rum (docs/design.md, "Bostadstips
-- efter försäljningen", beslutat av Kristoffer 2026-12-16).
--
-- Additiv: nya kolumner, typer med tom lista som standard och rum_max som far
-- vara tom. Inga befintliga rader andras. Den gamla kolumnen typ ligger kvar
-- och lases som reserv for svar sparade innan typer fanns; den skrivs inte
-- langre.
--
-- Driftsattningen kor inga migreringar: det har maste in FORE koden.
-- RLS: ALTER TABLE ADD COLUMN andrar den inte.

ALTER TABLE "bostadstips_svar" ADD COLUMN "typer" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "rum_max" INTEGER;

ALTER TABLE "bostadstips_klick" ADD COLUMN "typer" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "rum_max" INTEGER;
