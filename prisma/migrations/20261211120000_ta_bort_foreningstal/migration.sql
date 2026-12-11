-- Tar bort foreningens tal och kvittots forsakringsersattning (godkant av
-- Kristoffer 2026-12-11):
--
--  * bostad.kapitaltillskott, bostad.kapitaltillskott_komplett_till,
--    bostad.inre_fond_kop, bostad.inre_fond_forsaljning,
--    agarperiod.inre_fond_kop och tabellen kapitaltillskott. Appen fragar
--    inte efter foreningens tal sedan 2026-12-11 (CLAUDE.md, "Bostadsrättens
--    föreningstal").
--  * kostnad.forsakringsersattning, som skrivs aldrig och lases inte sedan
--    2026-12-09: ersattningen ligger pa projektet.
--
-- Kontrollerat fore korningen: bara Villagatan, en testbostad med ett
-- testkonto skapat 2026-12-09, har varden – fonderna, listans datum och ett
-- tillskott. Ingen agarperiod och inget kvitto har nagot.
--
-- Prisma-schemat saknar kolumnerna och tabellen sedan koden som kors fore den
-- har migreringen, sa den driftsatta koden laser dem inte.
--
-- Inte additiv: kraver godkannande, som gavs.

DROP TABLE "kapitaltillskott";

ALTER TABLE "bostad" DROP COLUMN "kapitaltillskott",
DROP COLUMN "kapitaltillskott_komplett_till",
DROP COLUMN "inre_fond_kop",
DROP COLUMN "inre_fond_forsaljning";

ALTER TABLE "agarperiod" DROP COLUMN "inre_fond_kop";

ALTER TABLE "kostnad" DROP COLUMN "forsakringsersattning";
