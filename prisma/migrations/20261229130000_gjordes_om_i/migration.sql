-- Det senare arbetet som gjorde om samma del (CLAUDE.md, 2026-12-29).
-- Additiv: en nullbar kolumn, inga rader andras. RLS ar redan pa for projekt.
ALTER TABLE "projekt" ADD COLUMN "gjordes_om_i" UUID;

ALTER TABLE "projekt" ADD CONSTRAINT "projekt_gjordes_om_i_fkey"
  FOREIGN KEY ("gjordes_om_i") REFERENCES "projekt"("id") ON DELETE SET NULL ON UPDATE CASCADE;
