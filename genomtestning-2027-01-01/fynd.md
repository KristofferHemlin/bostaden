# Fynd från genomtestningen 2027-01-01

Testat på https://kvittobo.com med 11 nya testkonton, i fönster på 390 px och 1440 px. Listan med varje skärm står i `checklista.md`.

**Beloppen:** alla 11 personers belopp stämde med facit till kronan. Inget fynd stoppar appen.

**Allvar:** stoppar = går inte att komma vidare eller ger fel avdrag. Stör = användaren blir osäker eller får extra arbete. Småsak = bör putsas.

## Stör

### 1. Ett vanligt butikskvitto får tomt belopp

- **Gjorde:** laddade upp ett påhittat butikskvitto med raderna "TOTALT SEK 3 038,00" och "varav moms 25% 607,60".
- **Hände:** datum och leverantör fylldes i, beloppet blev tomt. 3 försök av 3.
- **Väntade mig:** 3 038 kr.
- **Mätt orsak:** det sparade svaret har `att_betala` 3038, `netto` 3038 och `moms` 607,6. Inget netto står på kvittot. Netto plus moms blir 3 645,60 och stämmer inte med totalen, så beloppet töms.
- **Jämförelse, ett försök var:** utan momsrad, med "ATT BETALA", och med utskrivet netto fylldes beloppet i.
- **Gäller:** påhittade kvitton. Riktiga kvitton är inte provade.
- **Bild:** `bilder/01-butikskvitto.png`

### 2. "Sparar kvittot" står kvar när nätet bryts mitt i en uppladdning

- **Gjorde:** valde en bild på långsamt nät och bröt nätet efter 2,5 sekunder.
- **Hände:** inget besked på 50 sekunder, och Spara kvitto gick inte att trycka på. I ett annat försök kom nätet tillbaka efter 29 sekunder, och texten stod kvar 3 sekunder senare.
- **Väntade mig:** besked och möjlighet att försöka igen.
- **Gäller:** nätet bröts i webbläsaren, inte på en riktig telefon. Är nätet borta redan när bilden väljs kommer beskedet.
- **Bild:** `bilder/02-natet-borta.png`

### 3. Ett datum i framtiden sparas utan besked

- **Gjorde:** sparade kvitton daterade 2027-06-01 (såld bostad) och 2028-01-01 (osåld bostad).
- **Hände:** båda sparades utan fråga. Först i deklarationsfrågorna står "Datum i framtiden".
- **Väntade mig:** en upplysning vid fältet, som för datum före köpet.

### 4. Delförsäljningens lista visar arbeten från efter den

- **Gjorde:** öppnade Saras delförsäljning 2024-01-01, Ändra svaren och sedan Visa vid Kvitton och arbeten.
- **Hände:** raden säger "3 arbeten · 4 kvitton". Listan visar 8 arbeten, bland annat taket, kylen och fasaden från 2025.
- **Väntade mig:** bara de tre arbetena från före 2024-01-01.
- **Beloppen är rätt:** 56 500 kr och 11 400 kr, som facit.
- **Bild:** `bilder/04-delforsaljningens-lista.png`

## Småsaker

5. **Minustecken försvinner.** -500 sparas som 500 kr utan besked.
6. **För stort belopp.** 999 999 999 999 ger "Något gick fel och det kunde inte sparas" i stället för ett fel vid fältet.
7. **Beskedet om misslyckad uppladdning syns inte.** Det står längst ned i formuläret, utanför skärmen på telefonen, medan bilden överst ser bifogad ut.
8. **Två flikar.** Samma kvitto ändrat i två flikar: den som sparar sist vinner, utan besked.
9. **Fortsätt efter ett avslutat förslag** leder till "Så går det till" med knappen Börja, inte dit hon var. Svaren och beloppen är kvar efter Börja.
10. **Euro-faktura.** Beloppet lämnas tomt, vilket är rätt. Texten säger bara "Kunde inte läsas av kvittot", inte att valutan är skälet.
11. **Årsraden i kvittolistan.** Hos David säger 2019 "varav 9 000 kr räknas inte". 2023 säger inget om borrmaskinen på 1 290 kr, som inte heller räknas.
12. **Tom sida mellan frågorna.** I deklarationsfrågorna var sidan tom i upp till 0,86 sekunder mellan stegen.
13. **Kvitto från före eget köp.** Joakim ser "69 000 kr räknas med" på ett kvitto från före sitt köp. För Joakim räknas det med 0 kr. Beloppet i förslaget är rätt.

## Det här är inte testat

- **Mejlen, fel lösenord, nytt lösenord och Logga ut.** Testet hade inte lösenorden.
- **Riktiga kvitton och riktig telefon.** Kvittona var påhittade och fönstren låg på en dator.
- **Skärmar i listan.** Varje rad med EJ TESTAD har sitt skäl i `checklista.md`.

## Testdata som ligger kvar

- **Viktor:** utkast och kvitton från gränsproven ligger kvar, så förslaget har obesvarade frågor igen. Beloppen kontrollerades före det.
- **Lina:** kvittot Golvlister är ändrat från 1 999,90 till 2 200 kr. Beloppen är desamma.
- **Emma:** två provkvitton och ett utkast på Kungsgatan.

## Skärmar som saknas i listan

- Lyft ut till osorterade kvitton: lyfts arbetets enda kvitto ut försvinner arbetet, och kvittot blir en fråga igen. OK
- Ersättningen är större än det hon betalade: besked vid fältet, inget sparas. OK
- Ta bort bilagan: frågan "Ta bort bilagan? Den går inte att få tillbaka." OK
- Ta bort utkastet: frågan "Bilagan försvinner med det." OK
- Uppladdningen misslyckades: besked i formuläret, bilden ligger kvar. FEL (fynd 2 och 7)
- Filen är för stor, eller formatet går inte att läsa: besked vid filen. OK
- Nästa steg på översikten före försäljningen: "1 kvitto saknar belopp". OK
- Ladda ner bilagorna när det inte finns några: "Inga bilagor att ladda ner än." OK
- Radera mina bostadstips: frågan och beskedet efteråt. OK
- Inbjudan finns inte: länk med fel kod. OK
