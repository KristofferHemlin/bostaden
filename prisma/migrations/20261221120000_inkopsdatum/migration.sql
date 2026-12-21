-- Byter namn på bostad.tilltradesdatum till bostad.inkopsdatum.
-- Beslutat av Kristoffer 2026-12-21: datumet är köpekontraktets, som
-- Skatteverkets "Inköpsdatum enligt köpekontrakt" på K5 och K6.
-- Bara ett namnbyte: inga värden ändras eller raderas, typen är kvar.
-- Körs inte förrän koden som läser kolumnen är omdöpt och Kristoffer säger till.
ALTER TABLE "bostad" RENAME COLUMN "tilltradesdatum" TO "inkopsdatum";
