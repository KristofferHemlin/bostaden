# Checklista: Kvittobos alla flöden

Skapad av skriptet `bygg.mjs` ur samma data som kartan "Kvittobos flöden", så listan och kartan säger alltid samma sak. Den skrivs över vid varje bygge, så fyll i resultatet i en kopia: `bostaden/flodeskarta/genomtestning-<datum>/checklista.md`.

- App-version: `f9e2104`, bilderna är tagna 2027-01-01
- Karta: https://claude.ai/artifact/QCA6eaRWd1qfYWascamUbZ
- 176 skärmar i 7 funktioner, och 12 saker som bara går att kontrollera för hand

## Så används den

1. Kontrollera först att testet körs mot samma version. Är appen nyare, kör om `alla.sh` (se `LAS-MIG.md`) så att listan följer med.
2. Gå igenom varje rad. Skriv OK, FEL eller EJ TESTAD i rutan. EJ TESTAD får inte räknas som OK.
3. FEL betyder att skärmen saknas, ser annorlunda ut än bilden eller gör något annat än det som står.
4. Möter du en skärm eller ett läge som inte finns i listan: skriv det sist, under Saknas i listan. Det är lika viktigt som ett fel.
5. Kartan visar hur appen fungerar, inte att den räknar rätt. Beloppen kontrolleras mot facit av juristen.

## 1. Konto och inloggning

Skapa konto, logga in och byta glömt lösenord.

### 1.1 Skapa konto

Tre steg: konto, bostad och frågan om mejl.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 1.1.1 | Startsidan | Det första en ny besökare ser. Därifrån skapar hen ett konto. | `/` | `karta/bilder/ensam-agare/01.jpg` |
| OK | 1.1.2 | Konto | E-post och lösenord. Kontot skapas direkt här, så att en upptagen adress märks innan bostaden är ifylld. | `/registrera` | `karta/bilder/ensam-agare/02.jpg` |
| EJ TESTAD (kräver utloggat konto) | 1.1.3 | Adressen har redan ett konto (kan hända här) | Hen skickas till inloggningen med adressen ifylld. | `/registrera` | `karta/bilder/ensam-agare/03.jpg` |
| OK | 1.1.4 | Bostaden | Typ av bostad, datum på köpekontraktet, adress och köpeskilling. Datumet avgör vilka kvitton som räknas. | `/registrera` | `karta/bilder/ensam-agare/04.jpg` |
| OK | 1.1.5 | Får vi mejla dig? | Ett ja eller nej till påminnelser. Svaret påverkar inget annat. | `/registrera/paminnelser` | `karta/bilder/ensam-agare/05.jpg` |
| EJ TESTAD (inte sedd av testet) | 1.1.6 | Välkommen | Visas en gång, när bostaden är sparad. | `/` | `karta/bilder/ensam-agare/06.jpg` |
| OK | 1.1.7 | Översikten, tom | Lägg till kvitto överst, och raden Har du sålt bostaden? under. Resten förklarar varför kvittona är värda att spara. | `/` | `karta/bilder/ensam-agare/07.jpg` |

### 1.2 Logga in

Till den bostad man senast hade öppen.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 1.2.1 | Logga in | Förstasidan för den som har ett konto. | `/login` | `karta/bilder/konto/04.jpg` |
| EJ TESTAD (kräver inloggning) | 1.2.2 | Fel lösenord (kan hända här) | Beskedet säger inte vilken av uppgifterna som är fel. | `/login` | `karta/bilder/konto/05.jpg` |

### 1.3 Glömt lösenordet

Ett nytt lösenord sätts bara via länken i mejlet.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 1.3.1 | Glömt lösenordet | Nås från inloggningen. | `/losenord/glomt` | `karta/bilder/konto/06.jpg` |
| EJ TESTAD (skickar mejl om lösenord) | 1.3.2 | Mejlet är på väg | Samma svar oavsett om adressen har ett konto. | `/losenord/glomt` | `karta/bilder/konto/07.jpg` |
| OK | 1.3.3 | Ogiltig eller gammal länk (kan hända här) | Visas också för den som är inloggad men inte kommer från mejlet. | `/losenord/nytt` | `karta/bilder/konto/08.jpg` |

### 1.4 Länken i mejlet om lösenord

Gäller en gång och en kort stund.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| EJ TESTAD (kräver mejlet) | 1.4.1 | Välj ett nytt lösenord | Nås bara från länken i mejlet. | `/losenord/nytt` | `karta/bilder/mer-konto/01.jpg` |
| EJ TESTAD (kräver nytt lösenord) | 1.4.2 | Lösenordet är bytt | Inloggad direkt. | `/` | `karta/bilder/mer-konto/02.jpg` |

### 1.5 Stänga av mejlen

Från länken längst ner i varje påminnelse, utan att logga in, eller under Inställningar.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| EJ TESTAD (kräver mejlet) | 1.5.1 | Mejlen är avstängda | Avstängningen sker när sidan öppnas. | `/avstangning/…` | `karta/bilder/mer-konto/03.jpg` |
| EJ TESTAD (kräver mejlet) | 1.5.2 | Avstängningen gick inte igenom (kan hända här) | Mejlen är inte avstängda, och hon kan försöka igen. | `/avstangning/…` | `karta/bilder/mer-konto/04.jpg` |

### 1.6 Sidor utan inloggning

Villkor, policy och guider. Öppna för alla.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 1.6.1 | Användarvillkoren | Länkas där kontot skapas. | `/villkor` | `karta/bilder/mer-konto/06.jpg` |
| OK | 1.6.2 | Integritetspolicyn | Länkas från kontot och Inställningar. | `/integritetspolicy` | `karta/bilder/mer-konto/07.jpg` |
| OK | 1.6.3 | Guiderna | Startsidan för guiderna, för den som söker svar. | `/guider` | `karta/bilder/mer-konto/08.jpg` |
| OK | 1.6.4 | Guide: förbättringsutgift | Vad som räknas. | `/guider/forbattringsutgift` | `karta/bilder/mer-konto/09.jpg` |
| OK | 1.6.5 | Guide: reparationer och underhåll | När en reparation räknas. | `/guider/reparationer-och-underhall` | `karta/bilder/mer-konto/10.jpg` |
| OK | 1.6.6 | Guide: kvitton saknas | Vad som gäller utan kvitto. | `/guider/kvitton-saknas` | `karta/bilder/mer-konto/11.jpg` |
| OK | 1.6.7 | Guide: i deklarationen | Var beloppen förs in. | `/guider/forbattringsutgifter-i-deklarationen` | `karta/bilder/mer-konto/12.jpg` |
| OK | 1.6.8 | Sidan finns inte | Visas för den som är inloggad och öppnar en trasig eller gammal länk. Utloggade kommer till inloggningen. | `/finns-inte` | `karta/bilder/mer-konto/13.jpg` |

## 2. Spara kvitton

Görs under åren. Ett kvitto sparas direkt, och ingen sortering begärs före försäljningen.

### 2.1 Spara kvitton

Görs under åren hen äger bostaden. Ett kvitto sparas direkt och sorteras först senare.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 2.1.1 | Nytt kvitto | Fota kvittot eller välj en fil. Det går också att fylla i för hand. | `/kostnad/nytt` | `karta/bilder/ensam-agare/08.jpg` |
| OK | 2.1.2 | Inget kvitto bifogat (kan hända här) | Appen varnar men stoppar inte. Hen kan spara ändå. | `/kostnad/nytt` | `karta/bilder/ensam-agare/09.jpg` |
| FEL (fynd 1) | 2.1.3 | Avläst kvitto | Appen har läst av belopp, datum och leverantör. Hen kontrollerar, drar bort det privata (grillen) och skriver vad det gällde. | `/kostnad/nytt` | `karta/bilder/ensam-agare/10.jpg` |
| OK | 2.1.4 | Kvitto med ROT | Finns ROT på fakturan visas ett fält för avdraget. Det dras bort från beloppet som räknas. | `/kostnad/nytt` | `karta/bilder/ensam-agare/11.jpg` |
| OK | 2.1.5 | Kvittot är sparat | Översikten bekräftar och visar de senaste kvittona. Ingen sortering begärs före försäljningen. | `/` | `karta/bilder/ensam-agare/12.jpg` |
| OK | 2.1.6 | Alla kvitton | Hela listan, år för år. | `/kostnad` | `karta/bilder/ensam-agare/13.jpg` |

### 2.2 När kvittot inte kan läsas av helt

Appen gissar aldrig. Det som är osäkert lämnas tomt.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 2.2.1 | Delvis avläst | Belopp, datum eller leverantör som inte gick att läsa markeras vid fältet. | `/kostnad/nytt` | `karta/bilder/avlasning/01.jpg` |
| EJ TESTAD (ingen sådan faktura provad) | 2.2.2 | Oklart om ROT redan är avdraget | Beloppet lämnas tomt, eftersom ett fel där ger fel avdrag. | `/kostnad/nytt` | `karta/bilder/avlasning/02.jpg` |
| OK | 2.2.3 | Avläsningen fungerade inte | Bilden är sparad, resten fylls i för hand. | `/kostnad/nytt` | `karta/bilder/avlasning/03.jpg` |

### 2.3 Ett kvitto som inte är klart

Bilden sparas direkt. Resten kan fyllas i senare.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 2.3.1 | Utkastet på översikten | Ett påbörjat kvitto ligger kvar tills det är ifyllt. | `/` | `karta/bilder/kvittolagen/01.jpg` |
| OK | 2.3.2 | Utkastet i listan | Trycket öppnar formuläret där hon slutade. | `/kostnad` | `karta/bilder/kvittolagen/02.jpg` |
| OK | 2.3.3 | Uppgifter som saknas (kan hända här) | Belopp, datum och leverantör behövs. Felen står vid fälten. | `/kostnad/nytt` | `karta/bilder/kvittolagen/03.jpg` |

### 2.4 Ett kvitto från före köpet

Räknas inte, eftersom bostaden inte var hennes då.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 2.4.1 | Datumet är före köpet | Upplysningen kommer medan hon skriver. | `/kostnad/nytt` | `karta/bilder/kvittolagen/04.jpg` |
| OK | 2.4.2 | Fråga innan det sparas | Datumet går att rätta. Stämmer det sparas kvittot ändå. | `/kostnad/nytt` | `karta/bilder/kvittolagen/05.jpg` |
| OK | 2.4.3 | Märkt i listan | Kvittot ligger kvar men räknas inte i underlaget. | `/kostnad` | `karta/bilder/kvittolagen/06.jpg` |

### 2.5 Kvittots bilaga

Bilden går att öppna, byta och komplettera.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 2.5.1 | Kvitto med bilaga | Bilden ligger på kvittots egen sida. | `/kostnad/…` | `karta/bilder/avlasning/04.jpg` |
| OK | 2.5.2 | Bilden i helskärm | Tryck på bilden för att läsa den. | `/kostnad/…` | `karta/bilder/avlasning/05.jpg` |

### 2.6 Ett kvitto som inte hör till bostaden

Två sätt före försäljningen: hör inte till bostaden, eller ta bort det helt. Räkna inte med det kommer i deklarationsförslaget.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 2.6.1 | Hör inte till bostaden | Kvittot arkiveras. Hör till bostaden ändå tar tillbaka det. | `/kostnad/…` | `karta/bilder/kvittolagen/07.jpg` |
| OK | 2.6.2 | Ta bort kvittot | Frågar en gång. Det går inte att ångra. | `/kostnad/…` | `karta/bilder/kvittolagen/08.jpg` |

## 3. Sälja och få underlaget

Datumet räcker. Underlaget är klart direkt, utan en enda fråga.

### 3.1 Sälja bostaden

Börjar när köpekontraktet är skrivet. Hen får sitt underlag direkt, utan en enda fråga.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 3.1.1 | Markera som såld | Bara datumet på köpekontraktet. | `/forsaljning` | `karta/bilder/ensam-agare/14.jpg` |
| OK | 3.1.2 | Underlaget | Köpet, försäljningen och kvittona år för år. Fliken Underlag kommer nu. | `/export` | `karta/bilder/ensam-agare/15.jpg` |
| EJ TESTAD (filerna kontrollerade, men inte skärmens text efteråt) | 3.1.3 | Nedladdat | Vad filen innehåller, och att inget avdrag är räknat. Den som deklarerar på annat sätt är klar här. | `/export/underlag/forsaljning` | `karta/bilder/ensam-agare/16.jpg` |
| OK | 3.1.4 | Översikten efter försäljningen | Inga frågor väntar. | `/` | `karta/bilder/ensam-agare/17.jpg` |

### 3.2 Kvitton utanför summan

Underlaget säger hur många som inte är med, och filen säger varför.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 3.2.1 | Kvitton som inte är med | Kvittot från före köpet och det utan belopp räknas inte i summan. Fyll i öppnar kvittot utan belopp. | `/export` | `karta/bilder/underlag/01.jpg` |

### 3.3 Nedladdningen misslyckas

Saknas en enda fil laddas ingenting ner, eftersom en ofullständig fil ser hel ut.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| EJ TESTAD (ej provad) | 3.3.1 | En fil kunde inte hämtas (kan hända här) | Skärmen säger vilken fil och har Försök igen. | `/export` | `karta/bilder/underlag/02.jpg` |
| OK | 3.3.2 | Ingen kontakt med servern (kan hända här) | Knappen blir Försök igen. Inget har laddats ner. | `/export` | `karta/bilder/underlag/03.jpg` |

### 3.4 Såld utan kvitton

Köpt, inget gjort, såld.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 3.4.1 | Underlag utan kvitton | Bara köpet och försäljningen finns i underlaget. | `/export` | `karta/bilder/utan-kvitton/01.jpg` |

### 3.5 Innan hela bostaden är såld

Bara den som sålt en andel har något att redovisa.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 3.5.1 | Den som köpt in sig, före försäljningen | Ingen flik Underlag. Kvittona är gemensamma. | `/` | `karta/bilder/sald-andel/01.jpg` |

### 3.6 När hela bostaden är såld

Den som sålde en andel har två försäljningar, den som köpte har en.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| EJ TESTAD (två pågående samtidigt sågs inte) | 3.6.1 | Två förslag på gång | En rad per försäljning, med försäljningens namn. | `/` | `karta/bilder/sald-andel/04.jpg` |
| OK | 3.6.2 | Underlaget för den sålda andelen | Kvittona till och med dagen andelen såldes, och priset för andelen. | `/export/underlag/…` | `karta/bilder/sald-andel/05.jpg` |
| OK | 3.6.3 | Underlaget för den som köpt in sig | Eget köp och pris. Kvitton från före köpet är inte med. | `/export` | `karta/bilder/sald-andel/06.jpg` |
| FEL (fynd 13) | 3.6.4 | Kvitto från före det egna köpet | Den som köpt in sig ser kvittot men får inga frågor om det. | `/kostnad/…` | `karta/bilder/sald-andel/07.jpg` |

### 3.7 Översikten när bostaden är såld

Densamma vare sig hon laddar ner underlaget eller tar ett förslag.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 3.7.1 | Såld, inget förslag | Inga frågor och ingen sortering. | `/` | `karta/bilder/efter-salj/01.jpg` |
| OK | 3.7.2 | Förslag på gång | Raden leder tillbaka dit hon var. | `/` | `karta/bilder/efter-salj/02.jpg` |

### 3.8 En ändring som påverkar underlaget

Appen säger vad ändringen gör innan den sparas.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 3.8.1 | Ändringen påverkar ditt underlag | Visar vilka kvitton som slutar räknas, i kronor. Spara ändå eller avbryt. | `/installningar` | `karta/bilder/efter-salj/07.jpg` |

### 3.9 Ändra eller ångra försäljningen

Nås från Ändra i underlaget.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 3.9.1 | Ändra eller ångra försäljningen | Datum och pris, eller Bostaden är inte såld. | `/forsaljning` | `karta/bilder/andrar-sig/11.jpg` |
| OK | 3.9.2 | Ångra försäljningen | Vad som händer med svaren innan det sker. | `/forsaljning` | `karta/bilder/andrar-sig/12.jpg` |

### 3.10 Tips om nästa bostad

Visas på översikten efter försäljningen. Frivilligt.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 3.10.1 | Vad letar du efter? | Kommun, typ, rum och pris. | `/bostadstips` | `karta/bilder/efter-salj/08.jpg` |
| OK | 3.10.2 | Sökningen hos Hemnet, Booli och Boneo | Knapparna öppnar sajterna med sökningen ifylld. | `/bostadstips/forslag` | `karta/bilder/efter-salj/09.jpg` |

## 4. Få ett deklarationsförslag

Frivilligt. Kvittona sorteras, och några frågor avgör om arbetet är en förbättring eller en reparation.

### 4.1 Få ett deklarationsförslag

Frivilligt. Först sorteras kvittona. Varje arbete blir en förbättring, en reparation eller båda.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 4.1.1 | Så går det till | Vad som väntar, och att hen kan avbryta. | `/export/forslag/forsaljning` | `karta/bilder/ensam-agare/18.jpg` |
| OK | 4.1.2 | Vilka hör ihop? | Flera kvitton kan väljas samtidigt när de hör till samma arbete. | `/hogar/valj` | `karta/bilder/ensam-agare/19.jpg` |
| OK | 4.1.3 | Byggde du något nytt? | Första frågan i frågeträdet. Ja ger en förbättring direkt, Nej leder till fler frågor. | `/hogar/svara` | `karta/bilder/ensam-agare/20.jpg` |
| OK | 4.1.4 | Altanen: förbättring | Sista steget visar var arbetet hamnar innan det sparas. | `/hogar/svara` | `karta/bilder/ensam-agare/21.jpg` |
| OK | 4.1.5 | Planlösningen | Andra frågan, för det som inte är helt nytt. Badrummet är ett exempel där det blir båda delarna. | `/hogar/svara` | `karta/bilder/ensam-agare/22.jpg` |
| OK | 4.1.6 | Nytt eller utbytt? | Tredje frågan. | `/hogar/svara` | `karta/bilder/ensam-agare/23.jpg` |
| OK | 4.1.7 | Bättre eller liknande? | Bättre kvalitet delar upp kostnaden i förbättring och reparation. | `/hogar/svara` | `karta/bilder/ensam-agare/24.jpg` |
| OK | 4.1.8 | Skicket vid köpet | En skala från 0 till 5. Den jämförs senare med skicket vid försäljningen. | `/hogar/svara` | `karta/bilder/ensam-agare/25.jpg` |
| OK | 4.1.9 | Vad rörde arbetet? | Frivilligt. Används för att hitta arbeten på samma del av bostaden. | `/hogar/svara` | `karta/bilder/ensam-agare/26.jpg` |
| OK | 4.1.10 | Vad hade ett likvärdigt byte kostat? | Mellanskillnaden är förbättringen, resten är reparation. | `/hogar/svara` | `karta/bilder/ensam-agare/27.jpg` |
| OK | 4.1.11 | Var du första ägaren? | Visas en gång, vid första reparationen. För den som köpte nybyggt räknas inga reparationer. | `/bostaden/fragor` | `karta/bilder/ensam-agare/28.jpg` |

### 4.2 Ett förslag på gång, och ett avslutat

Svaren finns kvar vilket hon än väljer.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 4.2.1 | Det som är sorterat | Arbetena per slag, och hur många kvitton som är kvar att sortera. | `/hogar` | `karta/bilder/underlag/04.jpg` |
| OK | 4.2.2 | Underlaget med ett förslag på gång | Kortet heter Ditt deklarationsförslag, med Fortsätt och Jag deklarerar på annat sätt. | `/export` | `karta/bilder/underlag/05.jpg` |
| OK | 4.2.3 | Vad såldes bostaden för? | Priset frågas här, inte när bostaden markeras som såld. | `/export/svara/forsaljning` | `karta/bilder/underlag/06.jpg` |
| FEL (fynd 9) | 4.2.4 | Efter Jag deklarerar på annat sätt | Tillbaka på underlaget. Fortsätt tar vid där hon var. | `/export/underlag/forsaljning` | `karta/bilder/underlag/07.jpg` |
| OK | 4.2.5 | Översikten efter ett avslutat förslag | Raden om förslaget är borta. | `/` | `karta/bilder/underlag/08.jpg` |
| OK | 4.2.6 | Valt att inte räkna med, utan förslag | Kvittots sida säger det utan att fråga något. | `/kostnad/…` | `karta/bilder/underlag/09.jpg` |
| OK | 4.2.7 | Sorterat kvitto utan förslag | Kvittot har kvar sitt arbete, och inget frågas. | `/kostnad/…` | `karta/bilder/underlag/10.jpg` |

### 4.3 Andra svar i frågorna

Vägarna som exemplet ovan inte går.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 4.3.1 | Flera kvitton, ett arbete | Kvitton som gäller samma arbete väljs tillsammans och får samma svar. | `/hogar/valj` | `karta/bilder/arbeten/01.jpg` |
| OK | 4.3.2 | Reparation: liknande kvalitet | Hela beloppet är reparation. Ingen fråga om vad ett likvärdigt byte hade kostat. | `/hogar/svara` | `karta/bilder/arbeten/02.jpg` |
| OK | 4.3.3 | Försäkringsärende | Ersättningen dras av, bara det egna betalade räknas. | `/hogar/svara` | `karta/bilder/arbeten/03.jpg` |
| OK | 4.3.4 | Satte in något nytt | Blir förbättring direkt, som ett ja på nytt eller ändrad planlösning. | `/hogar/svara` | `karta/bilder/arbeten/04.jpg` |
| OK | 4.3.5 | Har du gjort det här förut? | Finns när hon har ett annat arbete med en reparation. Bara den senaste gången räknas. | `/hogar/svara` | `karta/bilder/arbeten/05.jpg` |

### 4.4 Första ägaren av en nybyggd bostadsrätt

Svaret avgör om reparationer räknas alls.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 4.4.1 | Var du första ägaren? | Ja på en bostadsrätt ger en följdfråga om ombildning. Frågan ställs en gång, vid det första bytet. | `/bostaden/fragor` | `karta/bilder/nybyggd/01.jpg` |

### 4.5 Ett kvittos egen sida

Medan ett förslag är på gång. Här sorteras, ändras, delas eller tas kvittot bort.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 4.5.1 | Ett osorterat kvitto | Kvittots sida säger att det inte räknas med än. | `/kostnad/…` | `karta/bilder/andrar-sig/01.jpg` |
| OK | 4.5.2 | Ändra uppgifterna | Belopp, datum, leverantör och privat del. | `/kostnad/…` | `karta/bilder/andrar-sig/02.jpg` |
| OK | 4.5.3 | Dela upp kvittot | När ett kvitto gäller flera arbeten. | `/kostnad/…/dela` | `karta/bilder/andrar-sig/03.jpg` |

### 4.6 Räkna inte med ett kvitto

Ett svar som alla andra. Kvittot ligger kvar och svaret går att ändra.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 4.6.1 | Räknas inte med | Det som valts bort står sist i listan, med Ändra. | `/hogar` | `karta/bilder/andrar-sig/04.jpg` |

### 4.7 Ett arbetes egen sida

Här ändras svaren, kvittona och var arbetet gjordes.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 4.7.1 | Arbetet | Belopp, svar och kvitton. Nås från det som är sorterat i förslaget. | `/projekt/…` | `karta/bilder/arbeten/06.jpg` |
| OK | 4.7.2 | Ändra svaren | Samma frågor som när arbetet sorterades. | `/projekt/…/redigera` | `karta/bilder/arbeten/07.jpg` |
| EJ TESTAD (sidan öppnad, men inte med ifyllda bockar) | 4.7.3 | Ändra Gjort förut | Bockarna är ifyllda. | `/projekt/…/samma-del` | `karta/bilder/arbeten/08.jpg` |
| OK | 4.7.4 | Ändra vad och var | Namnet och vilken del av bostaden. | `/projekt/…/vad-och-var` | `karta/bilder/arbeten/09.jpg` |
| OK | 4.7.5 | Lägg till kvitton | Osorterade kvitton som hör till arbetet. | `/projekt/…/kvitton` | `karta/bilder/arbeten/10.jpg` |
| OK | 4.7.6 | Stämmer merkostnaden fortfarande? (kan hända här) | När kvittona ändras frågar appen igen om merkostnaden stämmer. | `/projekt/…` | `karta/bilder/arbeten/11.jpg` |
| OK | 4.7.7 | Ändra kvittona i arbetet | Ta ur eller lägga till kvitton. | `/projekt/…/kvitton/andra` | `karta/bilder/arbeten/12.jpg` |

## 5. Svara och få beloppen

Checklistan, frågorna och de färdiga beloppen, för varje typ av ägare.

### 5.1 Ensam ägare med kvitton

Checklistan samlar allt som saknas. När den är klar räknas beloppen fram.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 5.1.1 | Checklistan | Vad som är besvarat och vad som är kvar. | `/export/forsaljning` | `karta/bilder/ensam-agare/29.jpg` |
| OK | 5.1.2 | Försäljningsutgifter | Mäklararvode och andra utgifter för försäljningen. | `/export/svara/forsaljning` | `karta/bilder/ensam-agare/30.jpg` |
| OK | 5.1.3 | Köpkostnader | En fråga i taget. Lagfart, pantbrev och liknande. | `/export/svara/forsaljning` | `karta/bilder/ensam-agare/31.jpg` |
| OK | 5.1.4 | Ägarandelen | Hur stor del av bostaden hen äger. | `/bostaden/andel` | `karta/bilder/ensam-agare/32.jpg` |
| OK | 5.1.5 | Skicket vid försäljningen | Ställs för varje arbete med en reparationsdel. Skillnaden mot skicket vid köpet avgör hur stor del som räknas. | `/forsaljning/skick` | `karta/bilder/ensam-agare/33.jpg` |
| OK | 5.1.6 | Klar deklaration | Beloppen att föra in i blanketten, ruta för ruta, och vinsten eller förlusten. | `/export/forsaljning` | `karta/bilder/ensam-agare/34.jpg` |
| OK | 5.1.7 | Översikten med ett klart förslag | Beloppen går att öppna. | `/` | `karta/bilder/ensam-agare/35.jpg` |
| OK | 5.1.8 | Underlaget med ett klart förslag | Priset är ifyllt och förslaget är klart. | `/export` | `karta/bilder/ensam-agare/36.jpg` |

### 5.2 Såld utan kvitton

Ett förslag går att få ändå.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 5.2.1 | Kort checklista | Priset, ägarandelen, köpkostnaderna och försäljningsutgifterna. | `/export/forsaljning` | `karta/bilder/utan-kvitton/02.jpg` |
| OK | 5.2.2 | Klar deklaration | Inga avdrag, bara vinsten. | `/export/forsaljning` | `karta/bilder/utan-kvitton/03.jpg` |

### 5.3 Kvitton som inte är klara vid försäljningen

Varje kvitto behöver ett svar innan deklarationen är klar.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 5.3.1 | Checklistan med kvitton kvar | Osorterade kvitton och utkast står som egna frågor. | `/export/forsaljning` | `karta/bilder/efter-salj/03.jpg` |
| OK | 5.3.2 | Vad gällde kvittot? | Sorteras direkt, eller räknas inte med. Därefter kommer nästa fråga. | `/hogar/svara` | `karta/bilder/efter-salj/04.jpg` |
| EJ TESTAD (frågan sedd i checklistan, inte dess egen skärm) | 5.3.3 | Utkastet: vad kostade det? | Kvittot fylls i, eller räknas inte med. | `/export/svara/forsaljning` | `karta/bilder/efter-salj/05.jpg` |
| OK | 5.3.4 | Översikten när allt är besvarat | Beloppen är framräknade och går att öppna. | `/` | `karta/bilder/efter-salj/06.jpg` |

### 5.4 Nybyggd bostadsrätt

Bara förbättringar räknas. Vinsten är före föreningens tal, som Skatteverket fyller i.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 5.4.1 | Checklistan | Inga frågor om skick, eftersom reparationer inte räknas. | `/export/forsaljning` | `karta/bilder/nybyggd/02.jpg` |
| OK | 5.4.2 | Klar deklaration | Bara ruta 4 har ett belopp. Reparationen ger 0 kr, eftersom bostaden var ny vid köpet. | `/export/forsaljning` | `karta/bilder/nybyggd/03.jpg` |

### 5.5 Bekräfta ägarandelarna vid försäljningen

När bostaden delas bekräftas andelen innan talen räknas.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 5.5.1 | Stämmer andelen? | Andelen på köpekontraktet gäller. Frågan finns bara när bostaden delas. | `/forsaljning/andel` | `karta/bilder/tva-agare/11.jpg` |

### 5.6 Två som äger tillsammans sedan samma dag

De väljer själva hur de redovisar.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 5.6.1 | Gemensamma belopp | Förvalt. Hela bostadens tal, och Skatteverket räknar ut delen. | `/export/forsaljning` | `karta/bilder/tva-agare/12.jpg` |
| OK | 5.6.2 | Bara min andel | Växeln överst byter alla tal i kortet. | `/export/forsaljning` | `karta/bilder/tva-agare/13.jpg` |
| OK | 5.6.3 | Den andres underlag | Samma underlag. Valet av ett förslag är var och ens. | `/export` | `karta/bilder/tva-agare/14.jpg` |
| OK | 5.6.4 | Den andres deklaration | Kvittona är redan sorterade. Delägaren svarar på sina egna frågor. | `/export/forsaljning` | `karta/bilder/tva-agare/15.jpg` |

### 5.7 Delförsäljningen

Den som sålde en andel deklarerar den för sig, även innan hela bostaden är såld.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 5.7.1 | Underlag för den sålda andelen | Fliken finns för den som sålt en andel, fast bostaden inte är såld. | `/export` | `karta/bilder/kopt-in-sig/03.jpg` |
| OK | 5.7.2 | Välj kvitton till delförsäljningen | Bara kvittona från före den. | `/hogar/…/valj` | `karta/bilder/kopt-in-sig/04.jpg` |
| OK | 5.7.3 | Delförsäljningens checklista | Egna frågor, skilda från slutförsäljningen. | `/export/delforsaljning/…` | `karta/bilder/kopt-in-sig/05.jpg` |
| OK | 5.7.4 | Klar delförsäljning | Bara det som såldes räknas: hälften av badrummet, inget av altanen. | `/export/delforsaljning/…` | `karta/bilder/kopt-in-sig/06.jpg` |
| OK | 5.7.5 | Ändra datum och pris | Bara den som sålde kan ändra. Köparens inköpspris följer med. | `/export/delforsaljning/…/datum-pris` | `karta/bilder/kopt-in-sig/07.jpg` |
| OK | 5.7.6 | Redan deklarerad | Inga frågor och inga belopp. Den leder till sidan före förslaget. | `/export/underlag/…` | `karta/bilder/kopt-in-sig/08.jpg` |
| OK | 5.7.7 | Två försäljningar | Fliken visar en rad per försäljning. | `/export` | `karta/bilder/kopt-in-sig/09.jpg` |

### 5.8 Delförsäljningens förslag

Egna kvitton och egna svar, också innan hela bostaden är såld.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| FEL (fynd 4) | 5.8.1 | Sorterat i delförsäljningen | Bara kvittona fram till dagen andelen såldes. | `/hogar/…` | `karta/bilder/sald-andel/02.jpg` |
| OK | 5.8.2 | Är den redan deklarerad? | Börja har svarat Nej. Frågan öppnas från Ändra i checklistan. Ja avslutar frågorna, och inga belopp visas. | `/export/svara/…` | `karta/bilder/sald-andel/03.jpg` |

### 5.9 Delägare som köpt in sig senare

Var och en räknar med sin del av varje kvitto, och bara egna belopp visas.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 5.9.1 | Säljarens slutförsäljning | Den halva hon behöll, med sin del av köpkostnaderna. | `/export/forsaljning` | `karta/bilder/kopt-in-sig/10.jpg` |
| OK | 5.9.2 | Skicket när du köpte din andel | Köparen svarar för sitt eget köp, och för försäljningen. Fler svar kan vara rätt för samma arbete. | `/forsaljning/skick` | `karta/bilder/kopt-in-sig/11.jpg` |
| OK | 5.9.3 | Köparens slutförsäljning | Eget inköpspris. Badrummet gjordes före köpet och räknas inte. | `/export/forsaljning` | `karta/bilder/kopt-in-sig/12.jpg` |

### 5.10 Reparation före en delförsäljning

Skicket jämförs mellan köpet och dagen andelen såldes.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 5.10.1 | Skicket när andelen såldes | Ställs för varje reparation som räknas i delförsäljningen. | `/export/svara/…` | `karta/bilder/skick-per-kop/01.jpg` |
| OK | 5.10.2 | Delförsäljning med reparation | 100 000 kr, hälften såld, skick 1 till 5: 40 000 kr. | `/export/delforsaljning/…` | `karta/bilder/skick-per-kop/02.jpg` |

### 5.11 Olika skick för var och en vid slutförsäljningen

Var och en jämför med skicket vid sitt eget köp.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 5.11.1 | Köket är gjort två gånger | Lydia ser båda. Det tidigare bockas för och räknas inte i slutförsäljningen. | `/forsaljning/samma-del` | `karta/bilder/skick-per-kop/03.jpg` |
| OK | 5.11.2 | Skicket vid ditt köp och nu | Jocke har sorterat arbetet. Lydia svarar för sitt eget köp. | `/forsaljning/skick` | `karta/bilder/skick-per-kop/04.jpg` |
| OK | 5.11.3 | Lydias belopp | Köket från 2025: 100 000 kr, halva, skick 1 till 5: 40 000 kr. | `/export/forsaljning` | `karta/bilder/skick-per-kop/05.jpg` |
| OK | 5.11.4 | Jockes belopp | Köket var nytt när han köpte, så han får 0 kr för det. | `/export/forsaljning` | `karta/bilder/skick-per-kop/06.jpg` |

### 5.12 Frågor som bara vissa får

Ställs när svaret kan ändra ett tal.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 5.12.1 | Samma del gjord två gånger | Bara den senaste gången räknas. Den äldre bockas för. | `/forsaljning/samma-del` | `karta/bilder/andrar-sig/05.jpg` |
| OK | 5.12.2 | Kvitto efter försäljningen | Gjordes arbetet innan bostaden såldes? Datumet kan inte avgöra det. | `/export/svara/forsaljning` | `karta/bilder/andrar-sig/06.jpg` |
| OK | 5.12.3 | Vad gällde kvittot? | Ett kvitto till: lägg det i ett arbete som finns, eller svara på nytt. | `/export/svara/forsaljning` | `karta/bilder/andrar-sig/07.jpg` |

### 5.13 Ändra svaren

Alla svar går att ändra efteråt.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 5.13.1 | Klar, men går att ändra | Ändra svaren står under beloppen. | `/export/forsaljning` | `karta/bilder/andrar-sig/08.jpg` |
| OK | 5.13.2 | Kvittona bakom beloppen (kan hända här) | Vad som räknas, och vad som inte gör det och varför. | `/export/forsaljning/kvitton` | `karta/bilder/andrar-sig/09.jpg` |
| OK | 5.13.3 | Ändra svaren | Varje svar leder tillbaka till sin fråga. | `/export/forsaljning` | `karta/bilder/andrar-sig/10.jpg` |

## 6. Dela bostaden

Bjuda in en delägare, och vad den inbjudna möter.

### 6.1 Bjuda in från Inställningar

Samma inbjudan, med den egna andelen som ett fält.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 6.1.1 | Bjud in någon till bostaden | Nås från Tillgång i Inställningar. | `/installningar/bjud-in` | `karta/bilder/lankar/01.jpg` |
| OK | 6.1.2 | Mer än 100 % (kan hända här) | Inbjudan går inte att skapa förrän andelarna går ihop. | `/installningar/bjud-in` | `karta/bilder/lankar/02.jpg` |
| OK | 6.1.3 | Bodelning, gåva eller arv (kan hända här) | Stöds inte än. Andelen räknas som från köpet. | `/installningar/bjud-in` | `karta/bilder/lankar/03.jpg` |
| OK | 6.1.4 | Översikten medan inbjudan väntar | Visa öppnar länken och koden igen. | `/` | `karta/bilder/lankar/04.jpg` |

### 6.2 Bjuda in den man äger med

Två som köpte samma dag.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 6.2.1 | Hur stor del äger du? | Under 100 % leder vidare till inbjudan. Ingen knapp leder hit före försäljningen. | `/bostaden/andel` | `karta/bilder/tva-agare/01.jpg` |
| OK | 6.2.2 | Bjud in delägaren | Adress, andel och om ni köpte samma dag. Inte nu hoppar över. | `/bostaden/bjud-in` | `karta/bilder/tva-agare/02.jpg` |
| OK | 6.2.3 | Inbjudan är skapad | Skickas som mejl, länk eller kod. Testmiljön skickar inga mejl, därav raden om det. | `/bostaden/bjud-in` | `karta/bilder/tva-agare/03.jpg` |
| OK | 6.2.4 | Väntande inbjudan (kan hända här) | Under Tillgång syns vem som är inbjuden. Den går att återkalla. | `/installningar` | `karta/bilder/tva-agare/04.jpg` |

### 6.3 Den inbjudna ansluter

Samma länk, olika lägen beroende på vem som öppnar den.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| EJ TESTAD (inte sedd av testet) | 6.3.1 | Länken öppnad utan konto | Delägaren ser vad inbjudan gäller och skapar ett konto. | `/inbjudan/…` | `karta/bilder/tva-agare/05.jpg` |
| EJ TESTAD (inte sedd av testet) | 6.3.2 | Skapa konto från inbjudan | Adressen är ifylld och låst. Ingen bostad att fylla i, den finns redan. | `/registrera` | `karta/bilder/tva-agare/06.jpg` |
| OK | 6.3.3 | Anslut till bostaden | Samma sida med konto. Visas också på översikten för den som redan har ett konto. | `/inbjudan/…` | `karta/bilder/tva-agare/07.jpg` |
| OK | 6.3.4 | Ansluten | Delägaren ser samma arkiv direkt. | `/` | `karta/bilder/tva-agare/08.jpg` |
| OK | 6.3.5 | Två delägare | Under Tillgång står båda, med sin andel och hur de fick den. | `/installningar` | `karta/bilder/tva-agare/09.jpg` |
| EJ TESTAD (ej provad) | 6.3.6 | Länken öppnad igen (kan hända här) | En inbjudan går bara att använda en gång. | `/inbjudan/…` | `karta/bilder/tva-agare/10.jpg` |

### 6.4 Den inbjudna har redan ett konto

Inbjudan syns på översikten, och länken fungerar också.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| EJ TESTAD (kräver utloggning) | 6.4.1 | Länken öppnad utloggad | Den som har konto loggar in i stället för att skapa ett. | `/inbjudan/…` | `karta/bilder/lankar/05.jpg` |
| OK | 6.4.2 | Fel adress inloggad (kan hända här) | Inbjudan gäller bara adressen den skickades till. | `/inbjudan/…` | `karta/bilder/lankar/06.jpg` |
| OK | 6.4.3 | Inbjudan på översikten | Kortet överst leder till inbjudan. | `/` | `karta/bilder/lankar/07.jpg` |
| EJ TESTAD (ej provad) | 6.4.4 | Ansluten, med två bostäder | Den delade bostaden öppnas. Den egna finns kvar i menyn. | `/` | `karta/bilder/lankar/08.jpg` |

### 6.5 Återkalla en inbjudan

Går så länge ingen har anslutit.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 6.5.1 | Återkalla inbjudan? | Visar vad andelarna blir efteråt. | `/installningar` | `karta/bilder/lankar/09.jpg` |
| OK | 6.5.2 | Länken efter återkallelsen | Den inbjudna får veta att inbjudan inte gäller. | `/inbjudan/…` | `karta/bilder/lankar/10.jpg` |

### 6.6 Bjuda in någon som köpt in sig senare

Köpet blir en delförsäljning för den som sålde andelen.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 6.6.1 | Nej, senare | Då frågar appen hur andelen kom till. | `/bostaden/bjud-in` | `karta/bilder/kopt-in-sig/01.jpg` |
| OK | 6.6.2 | Datum och pris för köpet | Priset blir köparens inköpspris och säljarens försäljningspris. | `/bostaden/bjud-in` | `karta/bilder/kopt-in-sig/02.jpg` |

## 7. Inställningar och flera bostäder

Ändra uppgifter, lägga till en bostad och byta mellan dem.

### 7.1 Inställningar

Bostaden, förvärvet, vem som har tillgång och kontot.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 7.1.1 | Inställningar | Kort för kort. Kugghjulet uppe till höger leder hit. | `/installningar` | `karta/bilder/konto/01.jpg` |
| OK | 7.1.2 | Ändra bostaden | Kortet öppnas för ändring på plats. | `/installningar` | `karta/bilder/konto/02.jpg` |
| OK | 7.1.3 | Ändra förvärvet | Köpet, köpkostnaderna och ägarandelen. Tomma fält stoppar aldrig resten. | `/installningar` | `karta/bilder/konto/03.jpg` |

### 7.2 Köpeskillingen saknas

Bara för konton från före 2026-11-04. Nya konton anger den vid registreringen.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| EJ TESTAD (ej provad) | 7.2.1 | Vad betalade du för bostaden? | Kommer efter ägarandelen när köpeskillingen saknas. | `/bostaden/kopeskilling` | `karta/bilder/avlasning/06.jpg` |

### 7.3 Lägga till en bostad och byta mellan dem

Varje bostad har egna kvitton och egen deklaration.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 7.3.1 | Lägg till en bostad | Nås från Inställningar och från menyn vid adressen. Samma uppgifter som vid registreringen. | `/bostader/ny` | `karta/bilder/flera-bostader/01.jpg` |
| OK | 7.3.2 | Den nya bostaden visas | Den blir den aktiva bostaden direkt. | `/` | `karta/bilder/flera-bostader/02.jpg` |
| OK | 7.3.3 | Byt bostad | Menyn vid adressen, på alla sidor. | `/` | `karta/bilder/flera-bostader/03.jpg` |
| OK | 7.3.4 | Dina bostäder | Inställningarna visar vilken bostad de gäller. | `/installningar` | `karta/bilder/flera-bostader/04.jpg` |

### 7.4 En såld och en osåld bostad

Fliken Underlag hör till den bostad som är öppen.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 7.4.1 | Den sålda bostaden | Tre flikar. | `/` | `karta/bilder/flera-bostader/05.jpg` |
| OK | 7.4.2 | Den osålda bostaden | Två flikar, direkt efter bytet. | `/` | `karta/bilder/flera-bostader/06.jpg` |

### 7.5 Ta bort en bostad

Går bara när den saknar kvitton, ingen annan har tillgång och hon har en annan bostad.

| Resultat | Nr | Skärm | Det här ska gälla | Adress | Bild |
|---|---|---|---|---|---|
| OK | 7.5.1 | Ta bort bostaden? | Frågar en gång. Det går inte att ångra. | `/installningar` | `karta/bilder/mer-konto/05.jpg` |

## Frågorna i deklarationen

Varje fråga som finns i appens kod, och var den syns.

| Resultat | Fråga | Var |
|---|---|---|
| OK | Köpekontraktets datum och köpeskilling | 5.1.1 Checklistan, 5.4.1 Checklistan |
| OK | Köpkostnader | 5.1.3 Köpkostnader |
| OK | Första ägaren, och ombildning för bostadsrätt | 4.1.11 Var du första ägaren?, 4.4.1 Var du första ägaren? |
| OK | Ägarandelarna | 5.5.1 Stämmer andelen? |
| OK | Försäljningens datum och pris | 4.2.3 Vad såldes bostaden för? |
| OK | Försäljningsutgifter | 5.1.2 Försäljningsutgifter |
| OK | Samma del gjord flera gånger | 5.12.1 Samma del gjord två gånger |
| OK | Är delförsäljningen redan deklarerad? | 5.8.2 Är den redan deklarerad? |
| OK | Gjordes arbetet före försäljningen? | 5.12.2 Kvitto efter försäljningen |
| OK | Vad gällde kvittot? | 5.3.2 Vad gällde kvittot?, 5.12.3 Vad gällde kvittot? |
| OK | Skicket | 5.1.5 Skicket vid försäljningen |

## Kontrolleras för hand

De här finns inte som bilder i kartan.

| Resultat | Vad | Så här | Varför utan bild |
|---|---|---|---|
| OK | Datorvyn | Gå igenom huvudflödet i ett brett fönster. | Kartan visar mobilen, som appen är byggd för först. |
| EJ TESTAD | Mejlen | Lösenord, inbjudan, kom igång, de fyra årstidsmejlen och påminnelsen om att deklarera. Kontrollera text, länkar och avregistrering, också med ett klick i mejlprogrammet. | Testmiljön skickar inga mejl. |
| OK | Rutan om deklarationen på översikten, syns från försäljningen tills ett förslag börjats eller Jag deklarerar på annat sätt valts, oavsett datum | Markera en bostad som såld och öppna översikten. | Ny rad i stället för påminnelsen, som inte längre finns i appen. |
| FEL (fynd 2) | Uppladdning som misslyckas | Stäng av nätet under en uppladdning, och prova en för stor fil och en filtyp som inte stöds. Bilden får aldrig försvinna utan besked. | Går inte att fota pålitligt. |
| OK | Kvitto som PDF och flera bilagor | Ladda upp en PDF och flera bilder på samma kvitto. Bläddra, ta bort en och lägg till en. | Kartan visar en bild per kvitto. |
| EJ TESTAD (bara påhittade kvitton, se fynd 1) | Avläsningen av riktiga kvitton | Prova med riktiga kvitton och fakturor, med och utan ROT. Kontrollera belopp, datum och leverantör mot papperet. | Avläsningen är simulerad i kartan. |
| OK | Ladda ner arkivet | Knappen i Inställningar. Öppna filen och kontrollera att alla kvitton är med. | Resultatet är en fil. |
| OK | Rensa tipsen om nästa bostad | Raden om bostadstips i Inställningar. | Ingen egen skärm. |
| OK | Ladda ner underlaget | Ladda ner från Underlag efter en försäljning. Öppna zippen: sammanställningen som pdf, alla filer per år, och samma summor som skärmen. Kvitton utanför summan ska stå med sitt skäl. | Resultatet är en fil. |
| EJ TESTAD | Logga ut | Knappen i Inställningar. Bakåt i webbläsaren får inte visa bostaden igen. | Ingen egen skärm. |
| EJ TESTAD | Sidan när något går fel | Kontrollera texten och Försök igen om felet uppstår. Framkalla det inte i produktionen. | Kräver ett fel i databasen. |
| EJ TESTAD | Ett kvitto utan datum och ett arbete utan svar | Frågorna finns i deklarationen. Kontrollera om det finns gamla uppgifter av det slaget. | Kommer av äldre uppgifter. |

## Saknas i listan

Skriv här det du mötte som inte finns ovan.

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
