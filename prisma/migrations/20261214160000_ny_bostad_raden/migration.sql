-- Raden "Har du köpt en ny bostad?" pa oversikten efter en forsaljning
-- (docs/design.md, "Att lägga till en bostad", beslutat 2026-12-14). Krysset
-- sparas per bostad och anvandare, alltsa pa medlemskapet: tidpunkten hon
-- stangde raden, null tills hon gjort det.
--
-- Additiv och nullbar: inga rader andras. Kolumnen ska in FORE koden som laser
-- den driftsatts – Prisma laser alla kolumner, och utan den gar varje sida som
-- ror medlemskapet sonder (CLAUDE.md, "Kolumnen in före koden").

ALTER TABLE "medlemskap" ADD COLUMN "ny_bostad_raden_stangd" TIMESTAMP(3);
