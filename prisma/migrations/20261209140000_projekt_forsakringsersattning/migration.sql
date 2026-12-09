-- Forsakringsersattningen hor till projektet, inte till kvittot (CLAUDE.md,
-- beslutat av Kristoffer 2026-12-09). Projektflodet fragar "Är det här ett
-- försäkringsärende?" och svaret ar ett belopp for hela projektet, i oren.
-- Null ar obesvarat och raknas som nej; 0 ar ett nej.
--
-- forsakringsersattning_bas ar vad hon betalade for projektet (efter ROT) nar
-- fragan besvarades. Skiljer det sig i dag stalls fragan igen, som for
-- merkostnad_bas.
--
-- Additiv: tva nya kolumner som far vara tomma. Befintliga rader far null.
-- kostnad.forsakringsersattning rors inte; den skrivs aldrig och lases inte.
--
-- Driftsattningen kor inga migreringar: kolumnerna maste in FORE koden som
-- laser dem. Prisma laser alla kolumner, sa utan dem faller varje sida som
-- ror projekt.
--
-- RLS ar redan pa for tabellen; ALTER TABLE ADD COLUMN andrar det inte.

-- AlterTable
ALTER TABLE "projekt" ADD COLUMN "forsakringsersattning" INTEGER,
ADD COLUMN "forsakringsersattning_bas" INTEGER;
