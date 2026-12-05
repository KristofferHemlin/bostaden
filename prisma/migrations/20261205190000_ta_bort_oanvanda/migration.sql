-- Tar bort tva delar av databasen som ingen kod laser eller skriver
-- (godkant av Kristoffer 2026-12-05):
--
--  * tabellen skick_eget_forvarv, skapad av 20261203140000_skick_eget_forvarv
--    for ett beslut som ersattes samma dag (CLAUDE.md, "Skicket gäller alla
--    som ägde bostaden när arbetet gjordes"). Tom, kontrollerat fore
--    korningen: 0 rader, inga vyer och inga främmande nycklar mot den.
--  * kolumnen bostad.samma_del_besvarad_for, ersatt av
--    medlemskap.samma_del_besvarad_for (20261205150000). Prisma-schemat
--    saknar den sedan b182188, sa den driftsatta koden laser den inte.
--
-- Inte additiv: kraver godkannande, som gavs.

-- DropTable
DROP TABLE "skick_eget_forvarv";

-- AlterTable
ALTER TABLE "bostad" DROP COLUMN "samma_del_besvarad_for";
