-- Bidrag från stat eller kommun för ett arbete (CLAUDE.md, "Bidraget hör
-- till projektet", beslutat av Kristoffer 2027-01-01). Två nya kolumner som
-- får vara tomma och inget annat: ingen befintlig rad ändras, och ingen
-- tabell skapas, så RLS är oförändrat.
ALTER TABLE "projekt" ADD COLUMN "erhallet_bidrag" INTEGER;
ALTER TABLE "projekt" ADD COLUMN "erhallet_bidrag_bas" INTEGER;
