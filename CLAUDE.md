# Kvittobo

App som samlar och klassificerar kostnader nedlagda på den egna bostaden, så att avdragsgilla förbättringsutgifter finns dokumenterade när bostaden säljs.

Fullständig specifikation: `docs/produktspec.md`. Läs den innan du börjar på ett nytt byggsteg.

`docs/regelkallor.md` innehåller källhänvisningar och historik. Den är **inte** implementationsunderlag och ska inte läsas för att härleda regler – reglerna nedan är den enda sanningen. Filen uppdateras när en regel ändras, inte när kod skrivs.

**Raden sa till 2026-10-26 "reglerna nedan och i specen".** Det motsade avsnittet *Den här filen är ensam källa för varje regel*, som säger att specen inte innehåller några regler alls. Två rader om vilken fil som är sanningen, med olika svar, i den fil som avgör allt annat.

`docs/design.md` är styrande för allt visuellt och är den **enda** visuella referensen – det finns inga mockuper, designfiler eller skärmbilder att utgå från. Läs den innan du skriver komponenter eller väljer färger. Är något visuellt ospecificerat, fråga hellre än att välja fritt.

---

## Stack – fastställd, ändra inte utan att fråga

| Område | Val |
|---|---|
| Ramverk | Next.js, App Router |
| Databas | Supabase Postgres |
| ORM | Prisma |
| Auth | Supabase Auth |
| Filer | Supabase Storage |
| Styling | Tailwind |
| Tester | Vitest |

Mobilanpassad webb är förstahandsmålet. All inmatning sker i telefon.

## Namngivning

Svenska genomgående – tabeller, kolumner, variabler, komponenter, funktioner. Domänen är svensk skattelagstiftning och engelska översättningar av `förbättringsutgift` eller `upplåtelseform` blir missvisande.

Translitterera till ASCII i identifierare: `forsaljningsdatum`, inte `försäljningsdatum`. Åäö endast i UI-text och kommentarer.

Ramverkens egna begrepp behåller sina engelska namn (`page.tsx`, `useState`, `layout`).

---

## Domänregler – får aldrig förenklas

Detta är produktens kärna. Fel här ger felaktiga deklarationsunderlag. Approximera inte, optimera inte bort, gissa inte.

Modellen speglar Skatteverkets egen e-tjänst *Räkna ut avdrag för renoveringar och nybyggnation*, verifierad mot den 2026-09-15. Avvik inte från den utan att först läsa `docs/regelkallor.md`.

**Den här filen är ensam källa för varje regel som avgör ett tal eller en ordning.** Beloppsgränser, tidsgränser, skalor, beräkningens steg och deras inbördes ordning står här och ingen annanstans. `docs/produktspec.md` beskriver produkten – flöden, skärmar, datamodell, export – och förklarar skälen bakom reglerna, men upprepar dem inte och innehåller inga tal ur dem.

Skälet är erfarenhet, inte prydlighet: reglerna stod en gång i båda filerna, de gled isär, och den felaktiga versionen låg kvar tills någon råkade jämföra. Står ett tal på två ställen kommer de förr eller senare att säga olika, och ingenting i appen kraschar när det händer.

Hittar du ett tal ur det här avsnittet återgivet i specen är det ett fel som ska rättas där, inte en andra sanning att väga mot.

### Frågeträdet per åtgärd

Frågorna ställs en gång per åtgärd, aldrig per kvitto. Grenar som inte påverkar resultatet hoppas över.

```
1. Vad gjorde du?                      fritext → åtgärdens namn
2. Byggde du något nytt som inte
   fanns tidigare?                     ja  → hela beloppet är grundförbättring, klart
3. Ändrade du planlösningen?           ja  → hela beloppet är grundförbättring, klart
4. Satte du in något nytt, eller
   bytte du ut något som fanns?        nytt → hela beloppet är grundförbättring, klart
                                       bytt → vidare
5. Är det nya av bättre kvalitet,
   eller liknande som tidigare?        bättre   → merkostnaden är grundförbättring,
                                                  resten är reparation
                                       liknande → hela beloppet är reparation
6. Hur var skicket när du köpte?       0–5, ställs i klassificeringen
7. Hur var skicket vid försäljningen?  0–5, ställs när bostaden markeras som såld
8. Hur vet du det?                     fritext, valfritt, blockerar aldrig
```

Fråga 6 och 7 ställs bara när åtgärden har en reparationsdel. En ren grundförbättring har ingen, och då är skicket utan betydelse.

**Merkostnaden är obligatorisk, större än noll och mindre än kostnaden** när svaret på fråga 5 är att det nya är av bättre kvalitet. Säger man att det blev bättre måste det ha blivit dyrare, annars var bytet per definition likvärdigt — och hade merkostnaden varit hela kostnaden hade det likvärdiga bytet varit gratis.

**Detta är inte härlett, det är avläst.** Skatteverkets egen e-tjänst *Räkna ut avdrag för renoveringar och nybyggnation* kördes igenom 2026-10-18 och frågar exakt som vi: efter *"Ja, det nya är av bättre kvalitet"* kommer först **"Vad kostade det?"** och sedan **"Hur mycket dyrare uppskattar du att det blev på grund av att du valde det dyrare alternativet?"** — ett belopp i kronor, en uppskattning, inte en procentsats. Deras gräns är **sträng**: 10 000 kr i kostnad med 12 000 kr i merkostnad avvisas, och **10 000 mot 10 000 avvisas också**, båda med lydelsen *"Beloppet måste vara mindre än kostnaden för hela renoveringen."* Ingen nedskalning, ingen varning som går att klicka förbi — åtgärden läggs inte till.

Därmed är frågan om tak eller ny fråga avgjord: **frågan är rätt ställd, det är spärren som saknas.**

**Teknisk utveckling är inte bättre kvalitet.** Skatteverket skriver, under rubriken *Likvärdigt material eller byggnadsdel*, att en *"Standardförbättring av värmekälla eller vitvaror på grund av den tekniska utvecklingen"* — deras exempel är lägre energiförbrukning — *"räknas också som underhåll."* En ny kyl som är bättre bara för att kylskåp har blivit bättre är alltså ett **likvärdigt** byte, inte ett bättre, och har ingen merkostnad.

Det ändrar vilket svar som är rätt på fråga 5, inte hur svaret räknas, så regeln hör hemma i frågans hjälpruta och inte i beräkningen. **Felet den rättar går åt det höga hållet:** den som byter kyl eller värmekälla svarar naturligt *bättre kvalitet* och får en grundförbättring som inte skulle finnas. Hittad 2026-10-18, se `docs/regelkallor.md`.

**Merkostnaden är prisskillnaden mot ett likvärdigt byte.** Skatteverkets eget exempel på samma sida: ett parkettgolv kostar 8 000 kr där ett likvärdigt plastgolv hade kostat 3 000 kr, och **5 000 kr** är då grundförbättringen. Det är samma tal som deras e-tjänst frågar efter som *"hur mycket dyrare"*. Exemplet hör hemma i hjälprutan, eftersom det förklarar frågan bättre än någon definition.

**Fråga 8 ställs bara när `skick_forvarv` är 0, 1 eller 2.** Gränsen är aritmetisk, inte språklig: ju lägre skicket var vid förvärvet, desto större kan skillnaden mot försäljningen bli, och desto mer står på spel i det tal som ska försvaras. Vid 2 kan faktorn bli 0,6; vid 3 som mest 0,4. Skälen till att fältet är villkorat står i `docs/produktspec.md` avsnitt 4.1.

**Gränsen ändras inte av att etiketten gjorde det.** Agenten frågade 2026-10-19 om 0–2 fortfarande stämmer när 2 heter *Ganska bra skick* i stället för *Slitet skick*, och frågan var befogad – den gamla motiveringen talade om "ett dåligt skick vid förvärvet", vilket inte längre beskriver en tvåa. Men det var motiveringen som var slarvig, inte gränsen: siffran ger samma faktor som förut, och det är faktorn som avgör vad som står på spel. **Hur mycket som kan försvaras hänger på talet, inte på ordet.**

**Fråga 6 och 7 ställs båda efter försäljningen sedan 2026-12-31**, eftersom sorteringen flyttade in i deklarationsförslaget (se *Deklarationsförslaget är ett val*). De är fortfarande två frågor på två ställen: skicket vid förvärvet när arbetet sorteras, skicket vid försäljningen bland förslagets frågor. Stycket nedan är skälet till ordningen dessförinnan.

**Fråga 6 ställs tidigt, fråga 7 sent.** Skicket vid förvärvet är det som blir omöjligt att minnas – det ska fångas medan det går. Skicket vid försäljningen kan inte besvaras i förväg, eftersom det handlar om hur något ser ut efter års användning.

### Beräkningen

Ordningen är bindande.

```
1.  bostadens_del    = belopp - privata_rader
    rot_faktor       = (bostadens_del - rot_utnyttjat) / bostadens_del
    per rad i ett projekt:
      radens_belopp    = radens del av bostadens_del
      radens_betalda   = radens_belopp * rot_faktor
      avdragsgrundande = radens_betalda - radens_ersattning
      reduktionsfaktor = avdragsgrundande / radens_belopp
    radens_ersattning = projektets forsakringsersattning och bidrag,
      fördelade över projektets rader efter radens_betalda (se nedan)

2.  grundforbattringsdel:
      nybyggnad | planlosning | nytt_tillagg → hela avdragsgrundande
      utbytt + battre_kvalitet               → merkostnad * reduktionsfaktor
        fördelad över projektets kostnader (se nedan)
      utbytt + liknande_kvalitet             → 0
    reparationsunderlag = avdragsgrundande - grundforbattringsdel

3.  Bortfall:
      reparationsunderlag = 0 om kvittots datum ligger utanför
        försäljningsåret plus de fem närmast föregående kalenderåren
      reparationsunderlag = 0 om bostaden var nybyggd vid förvärvet och
        inte köptes vid ombildning från hyresrätt (se nedan)
      grundforbattringsdel = 0 om kvittots datum ligger före den bakre
        gränsen för upplåtelseformen (se nedan)
      båda delarna = 0 om kvittots datum ligger före köpekontraktets
        datum (se nedan)
      båda delarna = 0 om kvittots datum ligger efter
        forsaljningsdatum och hon inte svarat att arbetet gjordes
        före försäljningen (se nedan)
      reparationsunderlag = 0 om åtgärden markerats som en tidigare
        gång av samma del av bostaden (se nedan)
      Grundförbättringar har i övrigt ingen tidsgräns

4.  TRÖSKELN prövas här, per kalenderår, på summan av
      grundforbattringsdel + reparationsunderlag
    för hela bostaden. Understiger året tröskeln faller allt det
    året bort – både grundförbättring och reparation.

5.  skickfaktor = max(0, skick_forsaljning - skick_forvarv) / 5
    reparation  = reparationsunderlag * skickfaktor

6.  Ägarandel tillämpas sist, på båda kategorierna.
```

**Steg 1 utgick till 2026-10-26 från kvittots totalbelopp**, alltså `avdragsgrundande = belopp - rot - ersättning` med `reduktionsfaktor = avdragsgrundande / belopp`. Det var fel i båda leden: den privata delen ska räknas bort först, och faktorn ska ha bostadens del som nämnare. Koden har hela tiden gjort rätt — testfallet *6 000 kr, inte 6 300* finns just för att vakta det, och är buggen från 2026-10-02 i testform. **Formeln i den här filen var alltså den enda kvarvarande platsen där buggen stod kvar**, och den som följt den bokstavligt hade återinfört den. Ett testfall som vaktar en regel ersätter inte regeln; det förklarar den inte för den som bara läser formeln.

**Försäkringsersättningen hör till projektet, inte till kvittot — beslutat av Kristoffer 2026-12-09.** Projektflödet frågar sist, utan förval: *"Är det här ett försäkringsärende?"* Ja ger frågan *"Hur mycket betalade försäkringen?"*, ett belopp för hela projektet som det står i ersättningsbeskedet. Självrisken räknas inte in, eftersom den betalade hon själv. Svaret sparas i `projekt.forsakringsersattning`, och vad hon betalade för projektet när hon svarade sparas i `projekt.forsakringsersattning_bas`, som för merkostnaden. **Obesvarat räknas som nej.** Inga riktiga användare hade projekt när regeln skrevs, så inget gammalt projekt behöver frågan i efterhand.

**Ersättningen dras bara från raderna i det projekt den gäller.** Ett kvitto kan vara delat mellan en försäkringsskada och ett annat arbete, och ersättningen gäller bara det förra. Fördelades den på kvittots alla rader, som ROT, skulle det andra projektet bära en ersättning det aldrig fick, och pengar kunde flytta mellan grundförbättring och reparation.

**Inom projektet fördelas ersättningen efter `radens_betalda`**, alltså det hon själv betalade för raden efter ROT. Den basen gör att ingen rad kan få mer ersättning än hon betalade för den. Merkostnaden fördelas på bruttot, eftersom `reduktionsfaktor` redan bär ROT. Ersättningen fördelas på det betalda, eftersom den dras från det betalda. Delarna summerar till exakt ersättningen, och en rest läggs på den största raden. Arkiverade kostnader och kostnader utan betaldatum deltar inte. Kostnader som faller bort senare får ändå sin del, av samma skäl som för merkostnaden.

**Har skadan delats på flera projekt anger hon den del av ersättningen som gäller varje projekt.** Hjälptexten vid fältet säger det, och meningen vid ett för stort belopp säger det först, innan den talar om inköpspriset: ett ersättningsbesked för hela skadan, skrivet i ett av projekten, ger ett för lågt avdrag där och inget i det andra. Lydelserna står i `docs/design.md`.

**Är ersättningen större än det hon betalade minskar överskottet inköpspriset** (45 kap. 26 § inkomstskattelagen, och Skatteverkets ställningstagande 2010-10-01). Appen räknar inte ut det, men säger det vid fältet. Det är en känd lucka, noterad 2026-12-09.

**Bidraget hör till projektet — beslutat av Kristoffer 2027-01-01.** En utgift som täckts av ett bidrag från stat eller kommun räknas inte med (44 kap. 18 § inkomstskattelagen). Regeln står i kapitlet som gäller både fastighet och bostadsrätt. Exempel är bidrag för energieffektivisering eller solceller och kommunens bostadsanpassningsbidrag. ROT och grön teknik är skattereduktioner och inte bidrag. Ett bidrag till bostadsrättsföreningen gäller föreningens kostnad och räknas inte hit.

**Frågan ställs sist i deklarationsförslaget**, en gång per försäljning där minst ett arbete räknas för läsaren efter steg 1–4, med bidragen borträknade ur urvalet. Den har inget förval och är obligatorisk: inga belopp visas förrän den är besvarad. Hon pekar ut vilket arbete bidraget gällde och hur mycket, för annars vet appen inte vilket år och vilken ruta det hör till. Svaret sparas i `projekt.erhallet_bidrag`: null är obesvarat och 0 ett svar. Det är ett faktum om arbetet och är gemensamt för bostaden. **Ett obesvarat bidrag dras inte av i beräkningen**, men når aldrig en deklaration, eftersom den väntar på svaret.

**Bidraget dras i steg 1, efter ROT och försäkringsersättningen**, alltså före tröskeln och på kvittonas år, inte på året det betalades ut. Att det dras före tröskeln är härlett ur regeln för försäkringsersättningen. Ingen källa säger det rakt ut, och det ger det lägre avdraget. Inom projektet fördelas det efter det hon själv betalade för varje rad efter ROT och försäkringen, och delarna summerar till exakt bidraget. `radens_ersattning` i formeln är försäkringens och bidragets del tillsammans.

**Gränsen är `0 < bidrag ≤` det hon betalade för projektet efter ROT och försäkringen.** Lika med är tillåtet, som för försäkringen. Ändras det hon betalade ställs frågan igen med det gamla svaret ifyllt (`projekt.erhallet_bidrag_bas`), och tills dess gäller `min(bidrag, betalat)`.

**Räkneexempel, som också är testfall:** tilläggsisolering för 80 000 kr med 20 000 kr i bidrag räknas med **60 000 kr**. Ett arbete för 12 000 kr med 8 000 kr i bidrag, utan något annat det året, har 4 000 kr kvar. Det är under tröskeln, och avdraget är **0 kr**.

**`kostnad.forsakringsersattning` är borttagen sedan 2026-12-11.** Kolumnen fanns före regeln, kunde aldrig fyllas i, skrevs och lästes inte sedan 2026-12-09 och var tom i produktionen när den togs bort. Godkänt av Kristoffer (migreringen `20261211120000_ta_bort_foreningstal`).

**Tidsgränsen räknas bort före tröskeln, skickbedömningen efter.** Det är den enda ordningen som stämmer med Skatteverkets verktyg, och den är lätt att få fel. En reparation som fallit ur femårsfönstret kan inte lyfta året över tröskeln. En reparation vars skick knappt förbättrats räknas däremot med hela sitt underlag i tröskelprövningen, även om avdraget blir nästan noll.

**Nybyggd-regeln ligger i steg 3 av samma skäl**, trots att den inte är en tidsgräns: var bostaden nybyggd vid förvärvet är reparationen inte en förbättringsutgift, och ett belopp som aldrig var avdragsgillt kan inte lyfta året över tröskeln. Den träffar bara reparationsdelen – en merkostnad för bättre kvalitet är en standardhöjning oavsett bostadens skick vid köpet.

**Merkostnaden är ett tal för hela projektet och ska fördelas, inte upprepas.** Användaren anger den en gång, i frågeträdet, som svar på vad den högre kvaliteten kostade *utöver* ett likvärdigt byte. Ett projekt kan ha flera kostnader, och exporten ger en rad per kalenderår — då måste merkostnaden delas mellan raderna.

**Fördelningen är proportionell mot varje kostnads andel av projektets `belopp` — det kvittot bidrar med till projektet, före ROT.** Privata rader och rader som hör till en annan åtgärd ingår inte i basen, eftersom de inte ingår i projektet; en vara man köpt privat har inget med den högre kvaliteten på bostadens arbete att göra. ROT däremot ingår i basen, eftersom `reduktionsfaktor` är det som bär den reduktionen. Ett projekt på 50 000 kr med 30 000 i det ena året och 20 000 i det andra, och en merkostnad på 12 000 kr, ger 7 200 kr respektive 4 800 kr.

**Basen är brutto just för att `reduktionsfaktor` redan bär reduktionen.** Fördelas merkostnaden i stället på det avdragsgrundande beloppet, och varje del sedan multipliceras med sin faktor, dras ROT av två gånger. Räkneexemplet som visade det: 30 000 kr med 6 000 kr ROT och 20 000 kr utan, samma år, merkostnad 12 000 kr. Brutto som bas ger `12 000 × 30/50 × 0,8 + 12 000 × 20/50 × 1,0 = 10 560 kr`. Avdragsgrundande som bas ger 10 690,91 kr — 131 kr för mycket, och felet växer med ROT-beloppet. Saknas ROT och privat andel är baserna identiska, så skillnaden syns bara i blandade projekt.

**Merkostnaden ska vara mindre än projektets belopp.** Taket gäller alltid, inte bara efter en ändring, och gränsen är sträng i båda ändar: `0 < merkostnad < belopp`. Utan det ger ett projekt med 10 000 kr kvar och 12 000 kr i merkostnad **12 000 kr på sida 1 — mer än som betalats — och −2 000 kr i beloppkolumnen på sida 2.** Ett negativt belopp i ett deklarationsunderlag är det värsta tal appen kan skriva. Den stränga övre gränsen är Skatteverkets, avläst i deras e-tjänst; lika med kostnaden avvisas där med samma meddelande som ett för högt belopp.

**Båda gränserna är byggda sedan 2026-10-19.** Till 2026-10-26 stod här att frågeträdet *"kontrollerar i dag bara att merkostnaden är större än noll"*, och hänvisningen *"se steg 2 ovan"* pekade på en punkt som inte handlar om avläsningen. En mening som börjar *"i dag"* har ett utgångsdatum och behöver bytas mot sakläget den dag den byggs, inte stå kvar som ett krav på något som redan finns.

**Tre tal dras från en kostnad, och alla tre behöver en övre gräns — men inte samma.** Skriven 2026-10-19, efter frågan om merkostnadsspärren borde gälla även ROT och försäkringsersättning. Svaret är ja, och att gränserna skiljer sig åt av sakliga skäl:

**`bostadens_del` nedan betyder kvittots totalbelopp minus de privata raderna**, och är samma tal som totalbeloppet när ingen del är privat. Ordet `belopp` betyder totalbeloppet på andra ställen i den här filen, och de två får inte blandas ihop — därför skrivs det ut.

| Tal | Gräns | Varför |
|---|---|---|
| `merkostnad` | `0 < merkostnad < belopp` | Är premien hela kostnaden var det likvärdiga bytet gratis. Skatteverkets egen gräns, avläst i deras e-tjänst. Gäller projektets belopp, inte ett enskilt kvittos |
| `rot_utnyttjat` | `0 ≤ rot < bostadens_del` | ROT är en skattereduktion på **arbetsdelen** av en faktura och kan aldrig vara hela den. En hantverkare ställer aldrig ut en faktura där avdraget är lika stort som eller större än det fakturan går på |
| `forsakringsersattning` | `0 ≤ ersättning ≤` det hon betalade för projektet, summan av `radens_betalda` | **Lika med är tillåtet här**, till skillnad från de andra: en försäkring kan ha betalat hela skadan, och då finns ingen egen utgift att dra av. Mer än så är alltid fel. Gäller projektets svar; per rad håller gränsen av sig själv genom fördelningen. Ändras projektets innehåll ställs frågan igen, med det gamla svaret förifyllt, och tills dess gäller `min(ersättning, betalat)` |
| `erhallet_bidrag` | `0 < bidrag ≤` det hon betalade för projektet efter ROT och försäkringen | Som försäkringen: ett bidrag kan ha betalat allt som var kvar, men aldrig mer |
| summan | `rot + ersättning + bidrag ≤ bostadens_del`, per rad | Var för sig rimliga, tillsammans kan de äta upp hela kostnaden |
| privat belopp | `0 < privat < belopp` | Noll är ingen uppdelning, och är allt privat hör kvittot inte till bostaden alls utan i *Räknas inte*. Gäller kvittots totalbelopp, inte bostadens del, eftersom det är den privata delen som definierar bostadens del |

**Den privata gränsen flyttade hit 2026-10-27.** Den bodde till dess bara i `docs/produktspec.md`, alltså i den fil som inte får innehålla regler, medan den här filen bara hade summan `rot + privat < totalbelopp`. Koden prövade den hela tiden. En regel som avgör ett tal och saknas i den ensamma källan är samma fel som en dubblett, fast åt andra hållet.

**Basen är bostadens del av kvittot, inte kvittots totalbelopp.** Det följer av steg 1, som drar avdragen från just bostadens del: den privata delen räknas bort först, ROT och försäkringsersättning därefter. *Räknas inte med* räknar upp ROT och ersättningen men inte den privata delen, så hänvisningen dit stod fel till 2026-10-26 — ordningen hör till steg 1 och står där. Ett kvitto på 10 000 kr med 6 000 kr privat har 4 000 kr som bas, och 5 000 kr i ROT ska avvisas även om det ryms i totalbeloppet.

**Regeln bakom, som gäller varje gräns vi sätter: en gräns ska uttryckas i samma storhet som beräkningen drar ifrån, annars begränsar den ingenting.** Skriven 2026-10-19, efter att jag i en prompt gissade på kvittots totalbelopp och agenten läste koden i stället för att följa gissningen.

**Klampningen står kvar som skyddsnät, men ska aldrig behöva slå till.** `avdragsgrundande` klampas till noll, så ett minustal kan inte nå underlaget även om ett sådant värde skulle finnas i databasen. Sedan gränserna ovan finns är det läget onåbart via appen; kvar är gamla rader och ändringar gjorda direkt i databasen. Gränsen finns för att felet ska upptäckas **vid fältet**, medan användaren har fakturan framför sig, i stället för att tyst bli en nolla hon ska tolka i ett underlag ett år senare.

**Inmatningsfältet för försäkringsersättning finns sedan 2026-12-09**, i projektflödet. Till dess fanns värdet i datamodellen och beräkningen men kunde inte matas in.

**Gränserna uttrycks lättast från fakturan och inåt:** avdragen och den privata delen kan tillsammans aldrig äta upp hela beloppet. `rot + privat < totalbelopp` är samma olikhet som `rot < bostadens_del`, bara skriven i tal användaren ser på pappret framför sig. Försäkringsersättningen är undantaget som får gå ända fram, eftersom en försäkring kan ha betalat allt som inte var privat.

**Någon procentgräns för ROT finns inte, och ska inte finnas.** Frågan prövades 2026-10-19: `rot < bostadens_del` släpper igenom tal som ändå är omöjliga — på en bostadsdel om 12 000 kr passerar 11 999 kr, vilket skulle kräva en arbetskostnad på 40 000 kr. En gräns vid procentsatsen av beloppet skulle fånga mer.

Den avfärdades av tre skäl. **Den är vår uppfinning, inte en skatteregel** — Skatteverket frågar aldrig efter ett ROT-belopp, utan efter kostnaden efter avdrag, så det finns inget rätt tal att kopiera. **Felet den fångar går åt det ofarliga hållet:** ROT dras av, så ett för högt ROT-belopp gör varje tal i kedjan mindre och kan aldrig blåsa upp ett yrkande. Och **en snäv gräns kan vägra ett sant tal**, vilket är den failure mode vi avvisat två gånger förut — spärren som inte går att lyda tvingar fram ett påhittat tal i stället för ett uteblivet.

**Det som ska fånga resten är inte en spärr utan en siffra på skärmen.** Raden som visar vad som räknas med när avdrag dragits — se `docs/design.md` — gör att den som skrivit arbetskostnaden i ROT-fältet ser ett tal som inte stämmer med fakturan. Visa hellre resultatet än gissa en gräns.

**Bara den första raden har ett mätt original.** Skatteverket frågar aldrig efter ett ROT-belopp — deras e-tjänst ber om kostnaden *efter* avdraget — så det fältet är vårt eget val, gjort för att den som håller i en faktura har bruttot och ROT-raden framför sig men inte differensen. Gränserna för ROT och försäkring är alltså härledda, inte avlästa, och ska märkas som sådana om någon senare letar efter källan.

**Spärren och taket är två olika saker, och bara spärren är sträng.** Spärren prövar **svaret** när det ges: `0 < merkostnad < belopp`, och den är sträng för att det är Skatteverkets gräns. Taket prövar **beräkningen** när svaret hunnit bli inaktuellt, och där gäller `min(merkostnad, belopp)` — alltså inte sträng. Skälet är att de löser olika problem: spärren hindrar ett omöjligt svar, taket hindrar ett omöjligt *tal* i ett underlag när projektet krympt efter att frågan besvarades. Taket får därför ge hela beloppet som grundförbättring och noll i reparation. Det är den generösa riktningen, och den är avsiktlig: alternativet vore att nolla eller skala ner, vilket reglerna nedan förbjuder, eller att hålla projektet utanför underlaget, vilket gör ett transient tillstånd till ett saknat avdrag. Upplysningen är det som bär sanningen tills frågan besvarats igen.

Skriven 2026-10-18 efter att agenten byggde taket och frågade vilket tal det skulle sätta. Frågan var rätt ställd: de två gränserna stod i samma stycke och såg ut som en.

**Ändras projektets innehåll ska frågan ställas igen, inte räknas om.** Projektets belopp sparas när merkostnaden besvaras, i `projekt.merkostnad_bas`. Ändras det åt något håll — ett kvitto flyttas ut, ett läggs till, ett belopp rättas — markeras projektet: *"Projektet har ändrats sedan du svarade. Stämmer merkostnaden fortfarande?"*, med det gamla svaret förifyllt. **Det gamla svaret är talet hon skrev**, alltså vad ett likvärdigt byte hade kostat: beloppet när hon svarade minus merkostnaden. Rättat 2027-01-01, till dess räknades det om ur det nya beloppet. Kök 70 000 kr med svaret 50 000 kr som blir 60 000 kr visar 50 000 kr, inte 40 000 kr, och sparas det oförändrat är merkostnaden 10 000 kr. Ryms svaret inte längre står fältet tomt. Tills hon svarat visar exporten en upplysning och taket ovan gäller. Att spara redigeringen räknas som svaret, även om ingenting ändrades.

**Lucka som stänger sig själv:** svar som gavs innan `merkostnad_bas` fanns saknar jämförelsetal, och för dem upptäcks ingen ändring. Taket gäller ändå. **Alla sådana svar är demodata och raderas vid lanseringen**, och varje svar som ges därefter får sitt bas direkt. Luckan behöver alltså ingen åtgärd. En påfyllning finns skriven om den någon gång skulle behövas — den sätter `merkostnad_bas` till projektets nuvarande belopp där merkostnad finns men bas saknas — men den ska inte köras rutinmässigt, eftersom antagandet att projektet inte ändrats sedan svaret bara är sant så länge ingen hunnit ändra det.

**Skala aldrig ner automatiskt.** Det antar att premien fördelade sig jämnt över kvittona, och det gör den sällan: var det utflyttade kvittot installationen medan premien satt i fönstren, är premien oförändrad. **Och nolla aldrig.** Då faller hela projektet ur underlaget för en detalj användaren inte bett om att ändra.

**ROT fördelas proportionellt mellan åtgärder på samma kvitto.** En entreprenörsfaktura som täcker flera sorters arbete bär en skattereduktion som gäller arbetet i alla delarna. Fördelningen efter radernas andel är en **approximation** — den verkliga arbetskostnaden kan ligga annorlunda — men den är en bättre approximation än att vägra dela fakturan alls, vilket var den gamla regeln. `produktspec.md` sa länge motsatsen; den motsägelsen är struken och den här regeln gäller.

**Kostnader som faller bort senare får ändå sin del.** Steg 2 går före steg 3, så ett kvitto daterat före tillträdet tilldelas sin andel av merkostnaden och den andelen nollas sedan med resten av kostnaden. Det är avsiktligt: premien hänger på utgiften, och en utgift som inte var din bär en premie som inte heller var din. Att koncentrera merkostnaden på de kostnader som överlever vore att yrka avdrag på pengar användaren inte lagt ut som ägare.

**Arkiverade kostnader och kostnader utan datum deltar inte i fördelningen.** De har ingen rad i exporten, så deras del skulle försvinna utan att summan stämde.

**Delarna måste summera till exakt merkostnaden.** Går fördelningen inte jämnt upp läggs resten på den största kostnaden, så att ingen öre försvinner eller tillkommer. Summan är det användaren svarat, och den får inte ändras av att den delas.

Skriven 2026-10-18, efter att en genomklickning visade motsatsen: merkostnaden räknades **en gång per rad**. Ett fönsterbyte med 12 000 kr i merkostnad och kvitton i två år gav 12 000 kr på båda raderna, alltså 24 000 kr till ruta 4 — dubbelt mot vad användaren angett, och åt det håll som ger för lågt skatteuttag. Formeln ovan var skriven som om ett projekt har en enda kostnad, och koden följde den bokstavligt.

**Tillträdesgränsen ligger i steg 3 av samma skäl som nybyggd-regeln.** En utgift som betalades innan bostaden var din är inte din förbättringsutgift, och ett belopp som aldrig var avdragsgillt kan inte lyfta året över tröskeln. Till skillnad från nybyggd-regeln träffar den **båda** delarna: varken grundförbättring eller reparation var din.

Skriven 2026-10-18, efter att en genomklickning visade att ingen beräkning läste `tilltradesdatum` trots att den här filen redan kallade det *"gränsen för vilka utgifter som är dina"*. Ett kvitto på 45 250 kr daterat 2019 mot ett tillträde 2022 hamnade i sin helhet på sida 1. Meningen fanns; koden gjorde det inte.

**Gränsen prövar kvittots datum mot köpekontraktets datum**, samma datum som resten av beräkningen använder (se *Datumen*). Det är inköpsögonblicket som avgör om utgiften var din, och för bostaden är det dagen köpekontraktet skrevs under. Konsekvensen måste vara densamma som det notisen lovar, annars säger appen en sak och räknar en annan.

**Känd lucka, mindre sedan 2026-12-21:** material som köps före köpekontraktets datum och hör till bostaden faller ut med den här regeln. Sedan gränsen är kontraktsdatumet och inte tillträdet räknas allt som köps mellan kontrakt och tillträde med, så luckan gäller bara köp innan bostaden var köpt. Kvittot försvinner inte – det ligger i arkivet och redovisas under *Återstår* med sitt skäl.

**Försäljningsgränsen — beslutad av Kristoffer 2026-12-07.** Ett kvitto daterat efter `forsaljningsdatum` kan vara två saker: en faktura för arbete gjort medan bostaden var hennes, som kom eller betalades efter försäljningen, eller arbete gjort efter den. Det första är en förbättringsutgift — Skatteverket medger avdrag för förbättringar *"som skett på fastigheten under innehavet"* (Handledning för beskattning av inkomst, kap. 27) — och det andra är det inte. **Datumet kan inte skilja dem åt, bara hon kan.**

**Därför frågar appen, en gång per sådant kvitto:** *gjordes arbetet innan du sålde?* Svaret sparas på kvittot, i `kostnad.arbete_fore_forsaljning`. **Ja** räknar kvittot som vanligt. **Nej** ger båda delarna noll, i steg 3, av samma skäl som tillträdesgränsen: en utgift som inte var hennes kan inte lyfta året över tröskeln. **Obesvarat räknas som nej i beräkningen**, och frågan står i slutförsäljningens checklista, så inga belopp visas förrän den är besvarad (se *Deklarationerna*). Riktningen är den trygga: ett obesvarat kvitto kan inte blåsa upp ett yrkande.

**Gränsen prövar kvittots datum mot försäljningens kontraktsdatum**, som köpets gräns. Ett kvitto utan datum prövas inte. Gränsen finns bara när bostaden är såld.

**Ändras kvittots eget datum töms svaret** – beslutat av Kristoffer 2026-12-08. Svaret gällde kvittot som det var daterat; ligger det fortfarande efter försäljningsdatumet kommer frågan igen. Samma datum rör det inte.

**Svaret gäller arbetet, inte datumet.** Rättar hon försäljningsdatumet står svaren kvar: ett arbete som gjordes före försäljningen gjordes före den, vilket datum hon än skrivit för den. Ligger kvittot inte längre efter försäljningsdatumet saknar svaret betydelse och frågan försvinner; flyttas datumet så att ett obesvarat kvitto hamnar efter, kommer frågan. **Ångras försäljningen töms svaren**, eftersom de gällde en försäljning som inte blev av.

**Svaret är gemensamt för bostaden**, som skicket: det är ett faktum om arbetet, och varje delägare som svarar svarar för alla.

**Känd lucka, medvetet olöst:** en delförsäljning prövar ingen sådan gräns. En faktura daterad efter en delförsäljning för arbete gjort före den räknas till slutförsäljningen i stället. Noterat 2026-12-07.

**Samma byggnadsdel reparerad två gånger — avgjort 2026-10-21.** Skatteverket skriver, under *Detta räknas som reparation eller underhåll*, att har man reparerat eller bytt ut samma byggnadsdel flera gånger **är det bara den senaste utgiften som får dras av**. Regeln träffar bara reparationsdelen, och den biter bara när båda utgifterna ligger inne i femårsfönstret — måla om fasaden 2022 och igen 2025 inför en försäljning 2026, och bara 2025 räknas.

**Lydelsen är kontrollerad vid källan 2026-10-21 och står ordagrant:** *"Sådana arbeten eller utbyten av byggnadsdelar kan du ha gjort en eller flera gånger under bostadens livslängd."* och *"Även om du har reparerat och underhållit samma byggnadsdel vid flera tillfällen är det bara den senaste utgiften som du får göra avdrag för."*

**Två saker säger Skatteverket inte.** De definierar inte vad **samma byggnadsdel** är, och de säger inget om hur regeln samspelar med femårsregeln. Vår mening om femårsfönstret ovan är alltså **vår slutsats, inte deras** — den följer av att en äldre utgift utanför fönstret ändå faller bort, så regeln kan bara bita när båda ligger inne.

**Vad felet är, uttryckt i vår egen beräkning:** två åtgärder på samma byggnadsdel får var sin reparationsdel, och **båda multipliceras med skillnaden mellan skicket vid förvärvet och vid försäljningen**. Båda gör alltså anspråk på hela förbättringen från köp till sälj, fast förbättringen bara skedde en gång. **Felet går åt det farliga hållet: för högt avdrag.**

### Beslutet: en fråga när arbetet sorteras, och en kontroll vid försäljningen

**Vi bygger inget begrepp för byggnadsdel.** Skatteverket definierar inte termen, så varje lista vi hittar på — fasad, badrum, kök, golv — vore vår egen uppfinning, och gränsen mellan *badrum* och *kakel i badrummet* skulle vi dra själva. En felaktig gruppering tar bort ett avdrag användaren har rätt till, och **ett borttaget avdrag syns inte.**

**Vi utesluter ingenting automatiskt, och vi varnar inte heller på måfå.** En upplysning som bygger på *"det finns två reparationsåtgärder i fönstret"* skulle visas för nästan varje bostad — i vår egen testbostad fem gånger om — och en rad som alltid står där är ingen upplysning. Den vore en generell brasklapp **utklädd till** en upptäckt, placerad i ett avsnitt vars hela värde är att det som står där gäller just den här bostaden.

**I stället frågar appen den enda som kan svara, medan hon minns.** Beslutat av Kristoffer 2026-12-29. När ett arbete med en reparationsdel sorteras, och hon äger något av minst ett annat arbete med en reparationsdel, kommer efter *Vad rörde arbetet?* frågan om hon gjort det här förut. Svarar hon ja visas de andra arbetena med årtal, och hon väljer det eller de som gällde samma sak. Alla utom det senaste markeras, efter kvittonas senaste datum. Har två samma datum väljer hon själv vilket som var senast. Att det senaste avgörs på kvittonas datum är vår tolkning av Skatteverkets *den senaste utgiften*. Frågan går att lämna obesvarad, och svaret räknas som hennes svar på frågan, med de arbeten hon såg.

**Vid försäljningen står frågan kvar som en kontroll**, efter skickfrågorna och med markeringarna ifyllda, när den är obesvarad enligt villkoren nedan. Den är obligatorisk i deklarationen: ett obesvarat par räknar båda gångerna, och det är fel åt det höga hållet.

**En markerad åtgärd får reparationsunderlag noll med sitt skäl**, på samma sätt som varje annan nolla i underlaget. Grundförbättringsdelen rörs inte — regeln träffar bara reparationen.

**Nollan läggs i steg 3, tillsammans med nybyggd-regeln och tillträdesgränsen.** Skälet är deras: en utgift som aldrig var avdragsgill kan inte lyfta året över tröskeln. Läggs den efter tröskeln kan en bortmarkerad målning 2022 fortfarande få just 2022 att passera 5 000 kr och därmed släppa igenom andra utgifter samma år. Den träffar **bara reparationsdelen** — grundförbättringen rörs inte, precis som nybyggd-regeln.

**Vid försäljningen ställs frågan när minst två åtgärder fortfarande har ett reparationsunderlag efter steg 3.** Alltså efter femårsfönstret, nybyggd-regeln och tillträdesgränsen, och före tröskeln. Villkoret följer av att frågan bara ska ställas när svaret kan ändra ett tal: ett par där den ena redan fallit på femårsregeln kan aldrig göra det, och en nybyggd bostad har ingen reparationsdel alls att fråga om. Det är inget påstående om att något är fel — frågan är bara omöjlig att besvara meningsfullt annars. **I sorteringen gäller inte steg 3**, eftersom försäljningsåret inte är känt. Där räcker att båda arbetena har en reparationsdel.

**En markering kan ligga på något som redan fallit bort**, sedan frågan ställs i sorteringen. Den ändrar då inget tal, och underlaget visar bara det första skälet i steg 3, aldrig två.

**Ett tillägg till villkoret: frågan visas också när bara en kandidat finns kvar men den fortfarande är markerad.** Det inträffar när den **senare** åtgärden raderats. Utan tillägget blir markeringen en fälla — den fortsätter nolla ett tal och det finns ingen väg att ta bort den. Agentens tillägg 2026-10-21, och det följer samma princip som villkoret i övrigt: frågan ställs när svaret kan ändra ett tal.

**Regeln bakom, som gäller mer än det här:** **varje tillstånd appen kan hamna i ska ha en väg ut.** Ett val som går att göra men inte att ångra är en fälla, och den är värst när den tyst drar ifrån ett avdrag — för då letar ingen efter vägen ut.

**Urvalet räknar inte med markeringen när kandidaterna tas fram.** Gjorde det det skulle varje svar se inaktuellt ut i samma ögonblick det gavs, eftersom svaret självt ändrar vilka som har reparationsunderlag kvar.

**Skälet att vi frågar fast Skatteverkets eget verktyg inte gör det:** deras verktyg används en gång, vid försäljningen, av någon som skriver in det hon tror är avdragsgillt. **Vår app är den enda som har båda kvittona** — hon la in dem med sju års mellanrum och minns inte regeln. Att ha uppgiften och tiga är något annat än att inte ha den.

**Och ansvarsfriskrivningen är ett skyddsnät, aldrig ett skäl.** Att användaren svarar för vad hon lämnar in är sant och står kvar. Men den dagen vi lutar oss mot den som *motiv* för att inte lösa något vi kan lösa, har vi börjat använda den för att slippa arbetet — och det är ett glidande plan i en produkt som räknar fram skattetal.

**Blanketten tar hela kronor.** K5 bär instruktionen *"Ange belopp i hela krontal."* En fördelad merkostnad ger ören i en grundförbättring, och ett sådant tal går inte att föra in som det står — användaren avrundar då själv, godtyckligt, i det sista steget innan siffran lämnar oss. Uppmätt och källkontrollerat 2026-10-20, se `docs/regelkallor.md`.

**Exportvyn avrundar sedan dess.** Till 2026-10-26 stod här att *"vår export skriver 205 973,42 kr"*. Det är sant bara om PDF-paketet, som ligger bakom en flagga och fortfarande skriver ören — se *Bilagepaketet* nedan. Mätningen var riktig när den gjordes; det som fattades var en tidsform och en avgränsning till vilken av de två utskrifterna den gällde.

**Beslutat: raderna behåller sina ören, talet i *Förs till*-raden avrundas uppåt till hela kronor.** Avrundningen ligger sist av allt, efter ägarandelen, och raden bär en kort mening om varför den skiljer sig från summan av raderna ovan. Skälen: raderna är dokumentation och ska stämma exakt mot beräkningen, medan *Förs till*-talet är det enda som ska skrivas av, och uppåt är den riktning Skatteverkets eget verktyg använder för reparationsdelen. **Riktningen är dock inte mätt för sida 1** – den är vald för att vara konsekvent med sida 2, inte avläst, och ska märkas som härledd om någon senare letar efter källan.

**Avrundning sker uppåt, och först vid utskrift.**

Skickfaktorn ger brutna belopp. Skatteverkets verktyg avrundar dem uppåt till hela kronor, i den skattskyldiges favör – inte enligt vanliga avrundningsregler. Verifierat i tre fall 2026-09-15:

| Beräkning | Resultat | Visas som |
|---|---|---|
| 2 999 × 0,6 | 1 799,4 | 1 800 kr |
| 4 658 × 0,6 | 2 794,8 | 2 795 kr |
| 1 199 × 0,6 | 719,4 | 720 kr |

Alla tre har decimal under 0,5 och avrundas ändå uppåt.

Avrundningen uppåt enligt tabellen gäller **reparationsdelen efter skickfaktorn** – det är där de brutna beloppen uppstår, och de tre mätta fallen är alla av det slaget.

**Men den är inte den enda platsen, och raden sa det till 2026-10-26.** En fördelad merkostnad ger ören också i en grundförbättring, och *Förs till*-talet avrundas uppåt oavsett vilket av de två slagen som gav decimalerna – beslutet står ovan. De två raderna sa alltså emot varandra med några stycken emellan: en sa *bara reparationsdelen*, den andra avrundade ruta 4. Koden följer beslutet ovan.

Den ligger **vid utskrift, inte i beräkningskedjan**. Interna belopp är heltal i ören; avrunda först när talet visas eller hamnar i exporten. Avrundas det mitt i kedjan ackumuleras felet över många åtgärder.

### Tröskeln

Sammanlagt minst 5 000 kr under ett och samma kalenderår, räknat per bostad och inte per delägare. Båda kategorierna summeras ihop. Understiger året tröskeln faller hela årets utgifter bort – inte bara mellanskillnaden.

Bekräftat av Skatteverkets upplysningstjänst 2026-09-15.

### Skickskalan

Ett heltal 0–5. Skalan är Skatteverkets egen konstruktion, inte en lagregel, men appen använder den för att siffrorna ska stämma med vad användaren senare möter i deklarationen. **Deras etiketter, ordagrant:**

| 0 | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Mycket dåligt skick | Dåligt skick | Ganska bra skick | Bra skick | Nästan nytt skick | Nytt skick |

Skicket frågas **per åtgärd, inte per bostad** – deras lydelse är *"hur var skicket på **det du har bytt ut eller renoverat**"*, med hjälptexten *"Välj en siffra mellan 0 till 5."*

Faktorn är skillnaden delat med fem. Är skicket lika eller sämre vid försäljningen blir avdraget noll – åtgärden har då inte förbättrat bostaden jämfört med förvärvet.

**Båda delarna är mätta mot Skatteverkets e-tjänst 2026-10-18, inte härledda.** En reparation på 10 000 kr med skick 1 vid köpet och 4 vid försäljningen gav där **6 000 kr**, alltså exakt `(4 − 1) / 5`. Samma post med skick 4 → 1 gav **0 kr**, med skälet *"Det du har bytt ut var av sämre eller i liknande skick när du sålde bostaden, jämfört med när du köpte den"* – vilket bekräftar att även lika skick ger noll. Skickfrågan vid **försäljningen** ställs bara när bostaden inte var nybyggd vid förvärvet; är den det släcks hela reparationsgrenen.

**Skickfrågan vid förvärvet ställs däremot alltid när något bytts ut** – ändrat 2026-11-13, när bostadsfrågorna flyttade till försäljningen. Den ställs när projektet skapas, alltså innan appen vet om bostaden var nybyggd. **Talet påverkas inte:** nybyggd-regeln nollar reparationsunderlaget i steg 3, oavsett vad skicket säger. Den som köpt nyproduktion svarar alltså på en fråga som visar sig sakna verkan, och det är det billigare av två fel – alternativet vore att ställa en bostadsfråga mitt i ett projektflöde den medvetet lyfts ur.

**Frågan om första ägaren följer direkt på det första bytet.** Beslutat av Kristoffer 2026-12-03, och ersätter den del av beslutet 2026-11-13 som lade frågan vid försäljningen. När ett projekt sparas med svaret att något byttes ut – när det skapas, eller när det ändras till ett byte – och bostadens frågor inte är besvarade, leder sparandet till *Frågor om bostaden* i stället för tillbaka. Frågan ställs alltså en gång per bostad, första gången svaret kan ändra ett tal: det nollar bara reparationsdelar, och en bostad utan byten har inga. **Är frågorna besvarade ställs de inte igen.**

**Den ställs efter sparandet, aldrig i flödet.** Projektet är sparat när frågan kommer, och sidan går att lämna utan svar. Den som gör det möter frågorna igen i deklarationens checklista och vid försäljningen, som står kvar som reserv för den som aldrig fått dem. Skickfrågan i projektet kommer fortfarande före, så den kan visa sig sakna verkan för den som köpt nyproduktion – men bara i det första projektet med ett byte.

**Tabellen ovan är också appens etiketter, sedan 2026-10-19.** Dessförinnan visade appen *2 Slitet, 3 Normalt, 4 Gott* – ändpunkterna stämde, de tre i mitten inte. Den som kallar sitt badrum slitet landade på 2 hos oss och närmare 1 hos Skatteverket, och eftersom talet går rakt in i faktorn skilde sig avdraget. Det spelade roll just för att vi tänker uppmuntra kontroll mot deras verktyg: samma siffra måste betyda samma sak i båda, annars ger kontrollen falskt larm eller döljer ett verkligt fel.

Bytet gjordes före lansering med flit. Lagrade svar är heltal, så byter etiketterna betydelse omtolkas varje befintligt svar tyst. Med enbart testdata kostar det ingenting; efter lansering hade det inte gått att göra alls. **Orden har en enda källa i koden och ett test som håller dem lika med tabellen ovan.**

`skick_forsaljning` är null fram till försäljningen. Null blockerar aldrig inmatning eller översikt.

**Sedan 2026-12-03 visas inga belopp före försäljningen** (se *Deklarationerna*), och en såld bostad med saknat skick har en obesvarad fråga i sin deklaration. Stycket nedan beskriver läget dessförinnan.

**Och det blockerade inte exporten heller, sedan exportvyn öppnades före försäljningen.** Till 2026-10-26 stod här att exporten *"ändå inte kan tas fram innan försäljningen är registrerad"*. Vyn går att öppna hela tiden: sida 1 visas med sina rader, sida 2 med sina rader men utan avdragsgill kolumn, och det är `docs/design.md` som styr vad som står där. För en såld bostad med saknat skick ger exporten en varning, inte en spärr. **Testet som enligt testlistan nedan skulle vakta spärren har därför aldrig funnits**, och ska inte skrivas – regeln den vaktade är borta.

### Bakre tidsgräns för grundförbättringar

Inga avdrag för grundförbättringar i småhus före 1952, eller i bostadsrätt före 1974. Gränsen beror alltså på upplåtelseform och lagras som två regelparametrar, inte som en konstant.

### Datumen

**Beslutat av Kristoffer 2026-12-21.** Ersätter regeln *Året bestäms av betaldatum*, som var fel: varken lagen eller Skatteverket nämner betaldagen.

**Ett kvitto har ett enda datum: kvittots eller fakturans.** Det avgör året för tröskeln, femårsfönstret och den bakre gränsen, och det prövas mot köpets och försäljningens datum. Inget betaldatum sparas och inget tal räknas på det. Lagen, ordagrant: förbättringsutgifter *"hänförs normalt till det år då räkning eller faktura på det utförda arbetet har erhållits"* (45 kap. 11 § inkomstskattelagen för fastighet, 46 kap. 8 § för bostadsrätt). Skatteverkets rättsliga vägledning säger detsamma (avsnitt 2730 och 2748, lästa 2026-12-21). För ett butikskvitto är kvittot räkningen, och dess datum är köpdagen.

**Köpet och försäljningen har köpekontraktets datum, inte tillträdets.** Dagen köparen och säljaren skrev under. Skatteverket: *"Avyttringen sker genom köpekontraktets undertecknande"* och *"Avtal om annan tillträdesdag än datum för köpekontraktet saknar också betydelse"* (rättslig vägledning 2728), och för bostadsrätt *"Överlåtelsen anses ha skett, när avtalet har undertecknats av både köpare och säljare"* (2747). K5 och K6 frågar efter *"Inköpsdatum enligt köpekontrakt"* och *"Försäljningsdatum enligt köpekontrakt"*. Tillträdesdagen sparas inte. Vid fälten står *"Dagen ni skrev under."*

**En delförsäljning, och den som köper in sig, har överlåtelseavtalets datum.** Samma skäl.

**Obetald faktura finns inte längre**, beslutat av Kristoffer 2026-12-21. Inget tal hänger på betalningen, och appen visar inte heller betalningen som en påminnelse.

**Kolumnen heter `bostad.inkopsdatum`**, efter blankettens *"Inköpsdatum enligt köpekontrakt"*. Den hette `tilltradesdatum`, och namnbytet är en ren omdöpning (migreringen `20261221120000_inkopsdatum`): sparade värden behålls som kontraktsdatum, inga ändras eller raderas. Den som angett sitt tillträdesdatum kan rätta det i inställningarna.

**Där den här filen säger tillträdet om köpets gräns, eller försäljningsdatum, menas sedan 2026-12-21 köpekontraktets datum.** Stycken som beskriver vad som hände före 2026-12-21 står kvar med sina gamla ord, eftersom de är historia.

### Räknas inte med

- Lös inredning som flyttar med ägaren
- Eget arbete – endast material och hyra av verktyg
- Inköp av verktyg, arbetskläder, mat och dryck
- Den del av arbetskostnaden som motsvaras av utnyttjad ROT-skattereduktion
- Den del av utgiften som motsvaras av skattereduktion för grön teknik (44 kap. 14 § inkomstskattelagen). Den skrivs i samma fält som ROT, `rot_utnyttjat`, och räknas på samma sätt överallt där den här filen säger ROT. Beslutat av Kristoffer 2027-01-01
- Utgift täckt av försäkringsersättning
- Utgift täckt av bidrag från stat eller kommun (44 kap. 18 § inkomstskattelagen)
- I bostadsrätt: sådant föreningen ansvarar för
- Reparation och underhåll om bostaden var nybyggd när den förvärvades – utom vid ombildning från hyresrätt, då lägenheten fanns och var använd. Villkoret är `nybyggd_vid_forvarv` och inte `ombildning_fran_hyresratt`

### Avläsningen läser, den räknar aldrig

Ett tal som kommer från avläsningen ska stå tryckt på dokumentet. Varje summa, differens eller produkt räknas fram av koden ur de tryckta talen – aldrig av modellen, och aldrig av ett fält modellen fyllt i med ett eget räkneresultat.

Regeln finns för att en felräkning från en modell ser ut precis som en avläsning. Uppmätt 2026-09-28: en faktura med 48 650,00 exkl. moms, 12 162,50 i moms, 11 587,50 i ROT och 49 225,00 att betala gav `summa_fore_rot = 61 812,50`. Talet står inte på fakturan, modellen hade räknat ut det själv trots att instruktionen förbjuder det, och den hade räknat fel med tusen kronor. Koden valde det före de tryckta talen, och underlaget blev tusen kronor för högt.

**Totalbeloppet räknas därför alltid som `att_betala + rot_utnyttjat`**, och som `att_betala` när ROT saknas.

**Läs fler tal än som behövs, och låt dem kontrollera varandra.** En felläst rad går rakt in i underlaget och ser ut som en avläsning, men ett tryckt tal går att pröva mot andra tryckta tal. En faktura visar normalt netto, moms, ROT och att betala, och `netto + moms` ska då ge samma summa som `att_betala + rot_utnyttjat`. En summa före ROT som modellen läser prövas på samma sätt och används aldrig som källa.

**Stämmer de inte överens lämnas beloppet tomt.** Skiljer sig två vägar till samma summa med mer än öresavrundning har något lästs fel, och vilket av talen det är går inte att veta. Det gäller två vägar av tryckta tal. Avviker bara `summa_fore_rot`, som är det fält modellen räknar ut själv, väger det inte – då gäller `att_betala + rot_utnyttjat`, även när det inte finns netto och moms att pröva mot. Ett tomt fält på en ROT-faktura leder användaren att skriva in fakturans slutsumma, som redan är efter avdraget, och underlaget blir för lågt med hela ROT-beloppet. Fältet får då samma tillstånd som när ingenting kunde läsas – användaren fyller i själv – medan datum och leverantör fylls i som vanligt. Ett tomt fält syns, ett rimligt men felaktigt förifyllt gör det inte, och skillnaden mellan 60 812,50 och 61 812,50 passerar varje mänsklig granskning. Avvikelsen rapporteras till Sentry, men **utan belopp**: bara vilken kontroll som slog fel. Belopp hör aldrig hemma i en felrapport, och felsammanhanget utökas inte – se produktspecens avsnitt om felrapportering. Vilken kontroll som brast räcker för att veta hur ofta det händer och på vilken sorts dokument; behövs talen finns kvittot kvar i appen.

### Ägarandel

Förbättringsutgifter fördelas mellan delägarna efter ägarandel. Underlaget ska visa både beloppet för hela bostaden och användarens andel. Andelen ligger på medlemskapet, inte på bostaden.

**Andelen tillämpas oavsett hur många som delar bostaden.** Skriven 2026-10-19, efter att verifieringen visade att exporten hoppade över multiplikationen så fort bostaden hade fler än en medlem och i stället gav varje delägare hela bostadens tal märkt *Förs till K5*. Villkoret är inte antalet medlemmar utan om andelarna är trovärdiga: **summan av medlemmarnas andelar är högst 100 %.** Då multipliceras underlaget med läsarens andel. Är summan större går ingen andel att lita på, och då visas hela bostadens belopp utan etiketten som säger vilken ruta talet förs till. En summa under 100 % är inget hinder – delägare som inte använder appen är ett normalt fall.

**I deklarationen är båda lägena en obesvarad fråga**, sedan 2026-12-03: en andel som inte är angiven och andelar som inte går ihop gör att frågan om ägarandelen står kvar i checklistan, och inga belopp visas (se *Deklarationerna*). Det som står ovan om hela bostadens belopp utan etiketten gäller beräkningen, där den körs utan en deklaration att vänta på – beskedet före ett sparande.

**Andelen är ett tal större än 0 till och med 100, och valideras som ett** – i gränssnittet och på servern. Fältet multiplicerar hela underlaget: skrivs 1000 i stället för 100 blir avdraget tio gånger för stort utan att något ser konstigt ut. Noll avvisas och decimaler tillåts.

### Två sätt att redovisa

**Äger läsaren en del av bostaden visar underlaget båda sätten att redovisa, med gemensamma belopp förvalt.** Beslutat av Kristoffer 2026-12-01. Villkoret är att andelen är angiven och under 100 %, och att andelarna är trovärdiga enligt ovan. I övriga lägen visas ett enda tal per ruta.

- **Gemensamma belopp:** hela bostadens tal i ruta 4 och 5, och andelen i procent. Skatteverket räknar ut delägarens del av vinsten
- **Bara min andel:** underlaget multiplicerat med läsarens andel. Försäljningspris, försäljningsutgifter och inköpspris ska då också vara läsarens del, och de talen räknar appen inte ut

**Båda sättens tal avrundas uppåt till hela kronor, sist av allt.** Vid 50 % och 45 333,33 kr för hela bostaden ger gemensamma belopp 45 334 kr och bara min andel 22 667 kr.

**Skälet är att talet måste höra ihop med sättet.** Underlaget visade till 2026-12-01 bara läsarens del märkt *Förs till*. Den som deklarerade med gemensamma belopp och förde in det talet fick andelen avdragen två gånger. Åt andra hållet är felet det farliga: den som redovisar individuellt och för in hela bostadens tal yrkar för mycket.

**Gemensamma belopp är förvalt för att Skatteverket beskriver det som sättet för delägare som sålt tillsammans och ägt lika länge, har ett gemensamt inköpspris och ska ta upp lika stora förbättringsutgifter.** Har de olika inköpspris och olika förbättringsutgifter anvisar samma text individuella belopp. Appen vet inte vilket som gäller, så valet är läsarens, och det ändrar bara vad som visas.

Källa: Skatteverkets hjälptext till K5 och K6, `https://www8.skatteverket.se/hjalptexter/EfInk1k5k6_utred_vinst_forl.html`, läst 2026-12-01. Villkoren ovan är återgivna ur den; att förvälja gemensamma belopp är vårt beslut.

**När båda sätten visas står *Förs till* bara på ett ställe.** Samma ruta får aldrig vara märkt med två olika tal på samma skärm. Hur det ser ut står i `docs/design.md`, under *Två sätt att redovisa*.

**Fick delägarna sina andelar vid olika tillfällen visas bara ett sätt: egna belopp.** Beslutat av Kristoffer 2026-12-03. Villkoret är att någon medlem i bostaden har en ägarperiod som inte började vid tillträdet (se *Delägare som fick sina andelar vid olika tillfällen* nedan). Växeln döljs, och kortet säger läsarens inköpspris. Skälet är samma hjälptext från Skatteverket som ovan: olika inköpspris och olika förbättringsutgifter anvisar individuella belopp, och gemensamma belopp går inte att räkna fram när varje kvitto har en egen andel per delägare.

**Det gäller också innan köparen har gått med i appen.** Den som har sålt en andel har en egen ägarperiod för det hon behöll, och den räcker. Villkoret räknar inte hur många medlemmar bostaden har. Rättat 2026-12-27 efter testrundan. Så länge köparens inbjudan inte var inlöst fick Sara och Lydia växeln med gemensamma belopp förvald. Sara fick vinsten 90 000 kr i stället för 45 000 kr, Lydia 460 000 kr i stället för 230 000 kr, och rutan om de två deklarationerna saknades.

### Delägare som fick sina andelar vid olika tillfällen

**Beslutat av Kristoffer 2026-12-03.** En delägare kan ha köpt sin andel av den som redan ägde bostaden, efter tillträdet. Då är andelen inte ett tal för hela underlaget, utan ett tal per kvitto.

**Varje kvitto räknas för läsaren med `min(andelen hon ägde på kvittots datum, andelen hon äger vid försäljningen)`, och med 0 % om kvittot är från före hennes tillträde.**

- Den del hon ägde då men inte äger nu hör till den försäljning där hon sålde den. Den delen deklareras med den försäljningen, inte med nästa
- Den del hon äger nu men inte ägde då ingår i priset hon betalade för sin andel

**Kvittots datum är samma datum som köpets gräns prövar** – datumet på kvittot eller fakturan. Hennes andel börjar på överlåtelseavtalets datum, inte på tillträdet. Andelen vid försäljningen är medlemskapets `agarandel`.

**Allt annat räknas för hela bostaden som förut, utom skicket när var och en köpte** (nedan). Tröskeln prövas per bostad och kalenderår och femårsfönstret utgår från försäljningen. Regeln ändrar vilken andel av varje rad som är läsarens, i steg 6. **Utan ägarperioder är talen exakt desamma som innan regeln fanns.**

**Räkneexemplet, som också är testfall:** Sara köper 2023-01-01 för 1 000 000 kr. Badrum 100 000 kr 2023, grundförbättring. Ali köper 50 % av Sara för 500 000 kr 2024-01-01. Altan 90 000 kr 2024, grundförbättring, och fasadmålning 60 000 kr 2025, förbättrande reparation med skick 0 → 5. Såld 2026-01-01. Fasaden var i skick 0 också när Ali köpte sin andel. **Sara:** grundförbättring 95 000 kr, reparation 30 000 kr, inköpspris 500 000 kr. **Ali:** grundförbättring 45 000 kr, reparation 30 000 kr, inköpspris 500 000 kr.

**Inköpspriset** är det delägaren betalade för sin andel, **köpkostnaderna inräknade** (se *Köpkostnaderna* nedan). För den som varit med från tillträdet är det köpeskillingen plus bostadens köpkostnader, gånger andelen vid försäljningen – den del hon sålt har lämnat inköpspriset med andelen. För den som köpt in sig är det hennes pris plus hennes egna köpkostnader.

**Bara köp stöds.** Bodelning, gåva och arv räknas som samma dag som tillträdet tills de är genomtänkta.

**Skatteverkets regel för de tre är att mottagaren övertar den tidigare ägarens inköpspris och förbättringsutgifter** (hjälptexten till K5 och K6, läst 2026-12-03). Att räkna dem som samma dag som tillträdet ger samma tal så länge den som lämnade andelen ägde den från tillträdet. Fick hon själv andelen senare är det en lucka: då ska hennes inköpspris och hennes datum gälla, inte tillträdets. Det är härlett, inte avläst, och ska byggas när arv, gåva och bodelning byggs.

#### Skicket när var och en köpte

**Beslutat av Kristoffer 2026-12-29**, och ersätter beslutet 2026-12-03 14:05 om ett gemensamt skick före arbetet. En förbättrande reparation räknas till den del bostaden är i bättre skick vid försäljningen än vid förvärvet (45 kap. 12 § inkomstskattelagen), och **förvärvet är var och ens eget**: den som fick sin andel när bostaden köptes jämför med skicket då, och den som köpt in sig senare med skicket när hon köpte sin andel. Det står inte uttryckligen i källorna. Det är härlett ur lagens ord och ur att varje delägare deklarerar sin egen andel, och fem granskningar 2026-12-28 kom fram till samma sak.

**Två svar kan vara rätt för samma arbete.** Joakim köpte sin andel 2024 när köket var nytt och betalade för det i sitt pris. Ett nytt kök 2025 gjorde det inte bättre än när han köpte.

**Svaren sparas per köptillfälle.** De som fick sin andel när bostaden köptes har ett gemensamt svar, `projekt.skick_forvarv`. Den som köpt in sig har ett eget, i `skick_vid_kop`. Skicket vid försäljningen är ett gemensamt svar per projekt, som förut. **Var och en ser bara svaret för sitt eget köp**, och ingen kan ändra någon annans. De som köpte samma dag ser samma svar.

**Frågan ställs till den som sorterar arbetet, om hennes eget köp.** Den andra delägaren får frågan om sitt köp i skickflödet och i deklarationens checklista, tillsammans med skicket vid försäljningen.

**Saknas läsarens eget svar ger reparationen 0 kr, och frågan är obligatorisk i deklarationen.** Ett annat köptillfälles svar används aldrig i stället. Lydias 1 i stället för Joakims saknade svar hade gett honom 40 000 kr för ett kök han betalade för i köpeskillingen.

**Svar som en senare köpare gav på projektets fråga före 2026-12-29 räknas som obesvarade**, för båda köptillfällena. De var svar om skicket före arbetet, inte om något av köpen. Ingen sparad rad ändras. Vem som gav svaret går inte att läsa i efterhand, eftersom `klassificerad_av` skrivs av flera flöden. Den 2026-12-29 fanns inga sådana svar i produktionen (0 rader), och sedan dess skriver en senare köpare aldrig till `projekt.skick_forvarv`.

**Den som köpt in sig får aldrig frågor om projekt från före sitt tillträde**, eftersom de räknas med 0 % för henne – regeln ovan om andelen per kvitto. Det gäller också skickfrågan vid försäljningen: hennes svar skulle annars avgöra en annan delägares avdrag på ett arbete hon inte ägde något av. Skickflödet visar därför bara projekt med minst ett kvitto daterat när hon ägde en andel, och servern avvisar ett svar om något annat. Ett kvitto utan datum och ett projekt utan kvitton räknas som hennes, eftersom det inte går att visa att de är från före hennes tid. Tillagt 2026-12-03 efter Kristoffers exempel med Saras kök och det gemensamma badrummet.

**Detsamma gäller frågan om samma del av bostaden.** Tillagt 2026-12-05, efter testet med Sara och Ali i produktionen: Ali fick frågan med Saras kök från 2023 bland åtgärderna, och ett ja med köket markerat hade nollat Saras reparation – på ett arbete han inte ägde något av. **Frågan visar bara de åtgärder läsaren ägde något av**, med samma urval som skickflödet, och ställs bara när svaret kan ändra ett tal bland dem: minst två, eller en markering som ligger kvar på en av dem. Servern avvisar en markering utanför hennes åtgärder.

**Hennes svar rör bara de åtgärder hon ser.** Markeringar på de andra ligger kvar, och svaret räknas för dem som det senast gavs.

**Sorterar en delägare ett arbete på en del som en annan gjorde om före hennes köp, ser hon inte det äldre arbetet.** Den andra får då frågan vid försäljningen, eftersom ett nytt arbete har tillkommit bland dem hon ser. Joakim sorterar Kökshuset 2025 och får ingen fråga. Lydia får den med Köksfirman 2022 i listan.

**Markeringen är gemensam, svaret är var och ens.** Beslutat av Kristoffer 2026-12-05. Att en åtgärd är en tidigare gång av samma del är ett faktum om bostaden och sparas en gång, på åtgärden – samma skäl som att skicket vid försäljningen har ett svar per projekt. Men varje delägare svarar på frågan i sin egen deklaration, och att hon har svarat sparas **per delägare**, med de åtgärder hon såg när hon svarade. Frågan är besvarad för henne så länge ingen åtgärd har tillkommit bland dem hon ser sedan hon svarade. Har hon aldrig svarat är frågan obesvarad, inte ändrad, också när någon annan har svarat.

**En åtgärd som faller bort ur urvalet öppnar inte frågan igen — beslutat av Kristoffer 2026-12-08.** Till dess öppnades den vid varje skillnad, också när en reparation föll ur femårsfönstret eller raderades. Den öppnas bara när en ny reparation tillkommer. **Undantaget är när varje åtgärd som finns kvar är markerad:** då finns ingen senaste gång kvar, svaret är ett som servern inte tar emot, och frågan öppnas så att markeringen går att ta bort – regeln att varje tillstånd ska ha en väg ut.

**Ändras datumet på ett kvitto i ett arbete hon har svarat för, eller flyttas ett kvitto in i eller ut ur ett sådant arbete, och minst ett av arbetena hon svarat för är markerat, öppnas frågan igen för henne.** Beslutat av Kristoffer 2026-12-29. Ordningen mellan två gånger kan ha vänt, och markeringen ligga på den senare. Markeringarna står kvar ifyllda.

**Ändrar en delägare en markering på en åtgärd som en annan såg när hon svarade, är frågan obesvarad igen för den andra.** Ett tal i hennes deklaration har då ändrats av någon annans svar. En förklaring till varför frågan öppnats igen kommer först långt efter lanseringen, beslutat av Kristoffer 2026-12-26. Markeringen står kvar förifylld när hon svarar igen.

Det ersätter luckan som noterades samma dag: svaret sparades en gång för bostaden, och den som aldrig svarat såg frågan som ändrad sedan hon svarade.

**Varningen om saknat skick på underlagets sida räknar samma urval.** Ali fick *"1 projekt på sida 2 saknar bedömningen av skicket"* och knappen *Bedöm skicket* för Saras kök, som skickflödet aldrig visar honom. **En varning hon inte kan åtgärda är ingen upplysning**, och en knapp som leder till *Inget mer att bedöma* är ett löfte som bryts.

**Tabellen `skick_eget_forvarv` är borttagen sedan 2026-12-05.** Den skapades av migreringen för det ersatta beslutet, som hann köras, och låg tom och oanvänd tills Kristoffer godkände att den togs bort, samtidigt som den oanvända kolumnen `bostad.samma_del_besvarad_for` (migreringen `20261205190000_ta_bort_oanvanda`).

**Räkneexemplet, som också är testfall:** som ovan, men fasaden var i skick 2 när Sara köpte 2023 och i skick 3 när Ali köpte sin andel 2024. **Sara:** reparation 60 000 × 50 % × (5 − 2) / 5 = **18 000 kr**. **Ali:** 60 000 × 50 % × (5 − 3) / 5 = **12 000 kr**.

#### Delförsäljningen

**Beslutat av Kristoffer 2026-12-03.** Den som sålt en del av bostaden till en delägare har en egen försäljning att deklarera, för det år hon sålde. Den är en egen deklaration, *Andelen du sålde [år]*, också innan hela bostaden är såld (se *Deklarationerna*).

- **Försäljningspris:** det köparen betalade för andelen
- **Inköpspris:** köpeskillingen plus köpkostnaderna, gånger den sålda andelen, eller, om hon själv köpt in sig, hennes eget pris plus hennes köpkostnader, gånger den sålda delen av hennes andel. Resten av köpkostnaderna följer med andelen hon behåller till slutförsäljningen
- **Förbättringsutgifter:** kvittona daterade före delförsäljningen, var och en med `min(andelen hon ägde på kvittots datum, andelen före försäljningen) − andelen efter`, aldrig under noll. Beräkningen är densamma som underlagets, med delförsäljningen som försäljning: femårsfönstret utgår från dess år, och tröskeln prövas per kalenderår för hela bostaden på kvittona före den
- **Försäljningsutgifter:** det hon själv betalade för att sälja andelen, till exempel mäklararvode. Obesvarat är en fråga i delförsäljningens deklaration
- **Resultat:** försäljningspris − försäljningsutgifter − inköpspris − förbättringsutgifter, som Skatteverket räknar. Negativt är en förlust
- **För en bostadsrätt** heter resultatet *Vinst* eller *Förlust före föreningens tal* – se *Bostadsrättens föreningstal*
- **En förlust minskar Skatteverket själv, med hälften för en privatbostad, och en vinst beskattas till 22/30.** Resultatet appen visar är före den minskningen, som talet deras e-tjänst räknar fram. Under det står den avdragsgilla eller skattepliktiga delen som en förklaring (se *Förlustens och vinstens del* nedan)

**Datum och pris för en delförsäljning är ett tal i två deklarationer, och ändras bara av den som sålde.** Beslutat av Kristoffer 2026-12-05. Priset lagras en gång, som köparens `inkopspris` på köpet, och datumet är både säljarens och köparens periodstart – ändras de, ändras köparens inköpspris och vems del av varje kvitto det är, för båda. Köparen kan inte ändra dem, och inte heller bostadens tillträdesdatum och köpeskilling, som bara den som fick sin andel vid tillträdet ändrar. Servern avvisar ändringen från någon annan. Säljarens svar om skicket den dag hon sålde följer med till det nya datumet. Hur det ser ut står i `docs/design.md`.

**Resultatet räknades till 2026-12-03 före försäljningsutgifterna**, med en mening under kortet som sa det. Beslutat av Kristoffer samma dag: talet ska vara det Skatteverket räknar fram, så att hon kan jämföra.

**Delförsäljningen och slutförsäljningen tar aldrig mer än hela kvittot.** Slutförsäljningen räknar `min(ägd, nu)`, delförsäljningen det som såldes, och summan är högst andelen hon ägde på kvittots datum. Det är prövat med en och med två delförsäljningar.

**En förbättrande reparation räknas med skickfaktorn mellan skicket när hon köpte och skicket den dag hon sålde andelen**, steg 5 med delförsäljningen som försäljning. **Skicket vid slutförsäljningen används aldrig här** – det är ett annat tal, kanske flera år senare, och finns inte när delförsäljningen deklareras. Rättat 2026-12-03: delförsäljningen räknade först inga reparationer alls, eftersom frågan saknades.

**Frågan ställs i delförsäljningens checklista**, per åtgärd med ett underlag kvar efter femårsfönstret och tröskeln: *"Hur var skicket … när du sålde andelen?"*. Delförsäljningens belopp visas inte förrän den är besvarad (se *Deklarationerna*). Beräkningen ger fortfarande 0 kr för en obesvarad reparation – aldrig skicket vid slutförsäljningen och aldrig ett antaget nytt skick, eftersom båda kan blåsa upp avdraget. Svaret går att ändra.

**Exempel, som också är testfall:** fasadmålning 20 000 kr 2022, skick 0 när Sara köpte, hälften såld 2024. Skick 5 när hon sålde andelen ger **10 000 kr** i delförsäljningen; 10 000 kr är kvar till slutförsäljningen. Skick 3 ger 6 000 kr.

**Markeringen om samma del gäller bara slutförsäljningen — beslutat av Kristoffer 2026-12-26.** En delförsäljning räknas som om ingen åtgärd vore markerad som en tidigare gång av samma del. När andelen såldes fanns inte de arbeten som gjordes senare, så det som då var den senaste gången kan ha blivit en tidigare gång först efteråt. Funnet 2026-12-26: en markering vid slutförsäljningen 2026 nollade köket 2022 i en delförsäljning 2024, där köket var den senaste gången.

**Räkneexemplet, som också är testfall:** Lydia köper 2022-01-01, köket är i skick 1, och hon byter det 2022 för 100 000 kr, liknande kvalitet. Hon säljer 50 % till Jocke 2024-01-01, och köket är då i skick 5. Köket görs om 2025 för 100 000 kr, liknande kvalitet, och Jocke svarar att det var i skick 5 när han köpte. Slutförsäljning 2026 med köket i skick 5, och köket 2022 är markerat. **Delförsäljningen 2024: 40 000 kr**, med eller utan markeringen. **Lydia vid slutförsäljningen: 100 000 × 50 % × (5 − 1) / 5 = 40 000 kr. Jocke: 0 kr.**

**Känd lucka, medvetet olöst:** delförsäljningen frågar inte om samma del. Har samma del gjorts om två gånger före en delförsäljning räknas båda där. Lydia köper 2020-01-01, köket 2020 kostar 100 000 kr, skick 1, och köket 2022 kostar 100 000 kr, skick 3. Båda är i skick 5 när hon säljer halva 2024. Delförsäljningen ger 40 000 + 20 000 = **60 000 kr**, där **20 000 kr** vore rätt. Valt av Kristoffer 2026-12-26 för att hålla appen enkel. Fallet kräver två renoveringar av samma del innan någon köper in sig, och produktionen hade då 1 delförsäljning och 0 markeringar. Noterat 2026-12-26.

**Räkneexemplet, som också är testfall:** Sara ovan. Delförsäljningen 2024: försäljningspris 500 000 kr, försäljningsutgifter 0 kr, inköpspris 500 000 kr, grundförbättringar 50 000 kr – badrummet, inte altanen 2024 – och **förlust 50 000 kr**. Med 10 000 kr i försäljningsutgifter blir förlusten **60 000 kr**.

**Samma exempel med köpkostnader, också testfall:** Saras köpkostnader 2023 är 20 000 kr, Alis för hans andel 2024 är 7 500 kr. **Delförsäljningen:** inköpspris (1 000 000 + 20 000) × 50 % = **510 000 kr**, och med 0 kr i försäljningsutgifter **förlust 60 000 kr**. **Sara vid slutförsäljningen:** inköpspris **510 000 kr** – den andra halvan av hennes köpkostnader. **Ali:** inköpspris 500 000 + 7 500 = **507 500 kr**. Förbättringsutgifterna är desamma som utan köpkostnader.

### Deklarationsförslaget är ett val

**Beslutat av Kristoffer 2026-12-31**, efter hans fråga om den som deklarerar utanför appen och bara vill ha sitt underlag. När något är sålt har hon ett underlag, och det är klart utan en enda fråga. Ett deklarationsförslag är ett val därefter, per person och försäljning.

**Utan ett valt förslag ställer appen inga deklarationsfrågor, ber inte om sortering och visar inga avdragsbelopp.** Det gäller varje skärm, också en gammal länk: sidorna inne i förslaget leder till sidan före det. Där den här filen säger att deklarationen frågar eller väntar på svar menas ett förslag hon har börjat på.

**Underlaget är det hon har sparat, inte vad hon får dra av.** Köpet, försäljningen och kvittona, summerade som i kvittolistan: bostadens del efter ROT och försäkringsersättning. Ingen tidsgräns, tröskel, skickfaktor eller ägarandel räknas in. Ett kvitto som hon valt att inte räkna med, som är daterat före köpet eller vars arbete gjordes efter försäljningen är inte med i summan, men finns i filen med sitt skäl. Den som köpt in sig får inte kvitton från före sitt köp, och en delförsäljning har kvittona till och med sin dag. **Saknas en fil laddas ingenting ner**, eftersom en ofullständig fil ser hel ut.

**Att markera bostaden som såld frågar bara om köpekontraktets datum.** Försäljningspriset är en fråga i förslaget.

**Valet sparas i tabellen `deklarationsforslag`**, en rad per person, bostad och försäljning, med `avslutat_at` när hon valt *Jag deklarerar på annat sätt*. Att avsluta raderar inget svar, och att börja igen tar vid där hon var. **Valet ändrar aldrig ett tal**, bara om frågorna visas. Det är hennes eget: en annan delägares förslag påverkas inte. Svaren är gemensamma eller egna precis som förut. Den som börjar på en andel hon markerat som redan deklarerad har den inte deklarerad längre.

**Sorteringen finns bara i förslaget, alltså efter försäljningen.** Kristoffers skäl: många deklarerar på annat sätt, och den som gör det ska inte ha sorterat i onödan. Priset är att frågan om skicket vid förvärvet ställs senare än när hon minns det bäst. Arbeten som redan är sorterade behåller sina svar, används i förslaget och går att ändra. Att öppna eller ändra ett sådant arbete går också utan ett förslag.

### Deklarationerna

**Beslutat av Kristoffer 2026-12-03.** Underlaget är inte ett dokument utan en eller flera deklarationer – **en per försäljning**. Ensam ägare och delägare som köpte samma dag har en: slutförsäljningen. Fick delägarna sina andelar vid olika tillfällen har den som sålt en andel två – delförsäljningen och slutförsäljningen – och den som köpte en. Hur listan ser ut står i `docs/design.md` under *Deklarationsresan*.

**En bostad säljs i sin helhet en gång, men delar av den kan säljas hur många gånger som helst.** Varje delförsäljning är en egen deklaration med eget år, eget pris och egna försäljningsutgifter. Köper man tillbaka bostaden, eller köper en ny, är det en ny bostad i appen med eget tillträde och egna kvitton: ett nytt köp har ett nytt inköpspris, och kvitton från det förra ägandet hör till den försäljning som avslutade det.

**Varje deklaration har obligatoriska frågor, och inga avdragsbelopp visas förrän alla är besvarade.** Det ersätter, för deklarationsvyn, regeln *Ett okänt svar döljer bara det det ändrar*: en deklaration räknas inte en gång per möjligt svar och visar det som blir lika, den väntar tills svaren finns. Beräkningen i sig är oförändrad.

Frågorna som alltid gäller:

- köpekontraktets datum och köpeskilling
- köpkostnaderna för läsarens förvärv (se *Köpkostnaderna*)
- upplåtelseform – den sätts vid registreringen och är därför alltid besvarad, men den avgör blanketten och den bakre tidsgränsen och hör till listan
- ägarandelarna och när var och en fick sin: läsarens andel är angiven och andelarna går ihop, och efter slutförsäljningen är andelen bekräftad när bostaden delas

Frågorna per försäljning:

- datum och försäljningspris
- första ägaren, och ombildningen när bostaden är en bostadsrätt och svaret är ja – samma villkor som `bostadsfragornaBesvarade` – bara när försäljningen har en reparationsdel som svaret kan ändra (se nedan)
- försäljningsutgifter, till exempel mäklararvode
- skicket den dagen för varje förbättrande reparation som räknas – vid slutförsäljningen och vid en delförsäljning de åtgärder som har ett reparationsunderlag kvar för läsaren efter tidsgränserna, tillträdet och tröskeln, steg 1–4 i *Beräkningen*
- vid slutförsäljningen: frågan om samma del av bostaden, när den ställs enligt *Samma byggnadsdel reparerad två gånger*. En delförsäljning frågar inte, se *Delförsäljningen*
- för en delförsäljning: om den redan är deklarerad
- vid slutförsäljningen, för varje kvitto daterat efter försäljningsdatumet: gjordes arbetet före försäljningen (se *Försäljningsgränsen*)
- för varje kvitto som saknar projekt, belopp eller datum, eller som är ett utkast, och för varje projekt som väntar på sina frågor: se *Kvittona efter försäljningen*
- sist, när minst ett arbete räknas: om hon fått bidrag för något av arbetena (se *Bidraget hör till projektet*)

**Skickfrågan ställs bara där svaret kan ändra ett tal — beslutat av Kristoffer 2026-12-07.** Till dess frågade slutförsäljningen om skicket för varje bytt projekt läsaren ägde något av, också en reparation utanför femårsfönstret eller före tillträdet, vars underlag redan är noll. Upptäckt i produktionen med Hammartallen. Urvalet är nu detsamma som delförsäljningens, och det omfattar regeln att den som köpt in sig inte svarar för ett arbete från före sin tid, eftersom hennes del av det är 0 %. Skickflödet, försäljningsflödets ordning och checklistan frågar om samma projekt.

**Frågan om första ägaren ställs bara där svaret kan ändra ett tal — beslutat av Kristoffer 2026-12-22.** Svaret nollar bara reparationsdelar (steg 3), så en försäljning med bara grundförbättringar har ingen användning för det. Villkoret är beräkningens eget: frågan ställs när beräkningen med frågan obesvarad väntar på den, alltså när en reparationsdel räknas efter tidsgränserna och tillträdet. Detsamma gäller försäljningsflödet, som då går förbi *Frågor om bostaden*. Är frågan besvarad står raden kvar med sitt svar så länge en reparation finns, och läggs en reparation till senare kommer frågan tillbaka. Till 2026-12-22 hörde frågan till dem som alltid gäller.

**Försäljningsutgifterna är null tills de besvarats, och 0 kr är ett svar.** Samma skäl som för ägarandelen: ett förval är ett svar ingen gav. Slutförsäljningens utgifter gäller hela bostaden, och läsaren ser sin andel av dem. En delförsäljnings utgifter är säljarens egna.

**Kvitton och projekt är aldrig ett krav.** Noll kronor i förbättringar är ett giltigt svar, och en deklaration utan ett enda kvitto kan vara klar.

#### Kvittona efter försäljningen

**Beslutat av Kristoffer 2026-12-16.** Efter en försäljning måste varje kvitto på bostaden som saknar projekt, belopp eller datum, eller som är ett utkast, ha ett svar innan deklarationen är klar. Svaret är att kvittot kompletteras eller läggs i ett projekt, eller att det inte räknas med. Svaret går alltid att ändra. Kvitton är fortfarande aldrig ett krav, och en bostad utan kvitton kan bli klar.

**Detsamma gäller ett projekt som väntar på sina frågor**, också beslutat 2026-12-16: svaret är att frågorna besvaras. Ett sådant projekt har inget *räknas inte med*.

**Och ett arbete vars svar måste kontrolleras**, tillagt 2027-01-01 efter genomtestningen: förslaget sa *Klar* medan frågan om merkostnaden väntade på att besvaras igen. Det gäller arbeten som räknas, i tre fall: arbetet har blivit billigare sedan merkostnaden besvarades, merkostnaden ryms inte längre, eller frågan om försäkringen ska ställas igen. Blir arbetet dyrare väntar förslaget inte. Merkostnaden står då kvar som hon svarade, och avdraget blir inte för högt.

**Skälet är att *Klar* ska betyda klar.** Till dess kunde deklarationen stå som klar medan ett kvitto på 50 287,50 kr inte räknades, och det enda som sa det var ordet *Preliminärt*. Kristoffer missade det själv i produktionen.

**Inga avdrag ändras av regeln.** Ett kvitto i ett projekt räknas som förut, och *räknas inte med* ger samma tal som ett kvitto utan projekt gav förut. Svaret sparas på kvittot, i `kostnad.raknas_inte_med`, och är gemensamt för bostaden, som svaret om arbetet före försäljningen. Läggs kvittot i ett projekt töms svaret, så att ett kvitto som senare tas ur projektet blir en obesvarad fråga igen.

**Räkna inte med det finns för alla kvitton – beslutat av Kristoffer 2027-01-01.** Också för ett kvitto som ligger i ett projekt, och före försäljningen. Det ersatte *Hör inte till bostaden*, som gjorde samma sak. Ett sådant kvitto ger inget avdrag och ingår inte i någon summa i appen, och kopplingen till projektet lossas. Äldre kvitton med `kostnad.arkiverad` räknas på samma sätt.

**Urvalet är detsamma som *Återstår* i underlaget** – de kvitton som där kan ändra talen – och omfattar alltså inte ett kvitto daterat före tillträdet, eller efter försäljningen med svaret att arbetet gjordes efter. Ett kvitto daterat efter försäljningen med frågan om arbetet obesvarad får den frågan först. Den som köpt in sig får inga frågor om kvitton från före sin andel, av samma skäl som skickfrågan. En delförsäljning frågar om kvittona fram till och med sin dag.

**Före försäljningen ber appen inte om sortering alls**, sedan 2026-12-31. Bara ett kvitto utan belopp eller datum har en påminnelse. Beslutet 2026-12-15 om sortering som nästa steg på översikten är ersatt av *Deklarationsförslaget är ett val*.

**En redan deklarerad delförsäljning har inga frågor och inga belopp**, bara sitt underlag. Svaret går att ändra genom att börja på ett förslag.

**Innan något är sålt finns ingen flik för deklarationen, och inga avdragsbelopp – inte heller preliminära.** Till 2026-12-31 fanns en vy som visade det hon samlat och vad som behövs när det blir dags att sälja. Vad hon betalat per år är inget avdragsbelopp och får visas.

**Slutförsäljningens kort har resultatet sist, som delförsäljningens.** Beslutat av Kristoffer 2026-12-05, efter testet med Sara och Ali: delförsäljningen visade *Förlust*, slutförsäljningen bara sina rader, och den som ville jämföra med Skatteverkets e-tjänst fick räkna själv. **Raden räknas som Skatteverket räknar:** försäljningspris − försäljningsutgifter − inköpspris − ruta 4 − ruta 5 – för en bostadsrätt med namnet *Vinst före föreningens tal*, se *Bostadsrättens föreningstal* – med de tal kortet visar – hela bostadens vid gemensamma belopp, läsarens del vid bara min andel, och ruta 4 och 5 avrundade som de står. Negativt är en förlust, och talet är före Skatteverkets minskning av den. Under det står den avdragsgilla eller skattepliktiga delen, som för delförsäljningen. **Räkneexemplet, mätt i produktionen 2026-12-05:** Ali, egna belopp: 700 000 − 20 000 − 507 500 − 45 000 − 30 000 = **vinst 97 500 kr**.

**När en deklaration är klar ser den ut som underlaget gjorde före 2026-12-03**: varje rad med vart den förs, och växeln mellan gemensamma och egna belopp där den gäller. Kortet *Det här förs till* har dessutom försäljningspriset, försäljningsutgifterna och inköpspriset före förbättringsraderna, och de följer växeln: hela bostadens vid gemensamma belopp, läsarens del vid bara min andel. Inköpspriset är köpeskillingen plus köpkostnaderna, gånger andelen, och för den som köpt in sig det hon betalade plus hennes egna köpkostnader.

### Förlustens och vinstens del

**Beslutat av Kristoffer 2026-12-09.** Resultatraden står kvar som i dag, med hela vinsten eller förlusten. Under kortet står ett kort som i tre steg förklarar vad Skatteverket gör med resultatet. Steg 2 är den avdragsgilla eller skattepliktiga delen:

- **Förlust:** den avdragsgilla delen, 50 %, alltså halva förlusten
- **Vinst:** den skattepliktiga delen, 22/30, alltså vinsten × 22/30

**Ordagrant ur Skatteverket**, *Räkna ut vinst, förlust och skatt*, läst 2026-12-09: *"Du som har sålt en privatbostad med förlust får dra av 50 procent av förlusten."* och *"… ska du betala 30 procent skatt på 22/30 av vinsten."* Samma tal står i hjälptexten till K5 och K6, som också säger att en förlust förs till p. 8.5 och en vinst till p. 7.6 i Inkomstdeklaration 1, den senare om inget uppskov begärts.

**Delen räknas på resultatraden som den står**, alltså efter avrundningen av ruta 4 och 5, och följer växeln: hela bostadens tal vid gemensamma belopp, läsarens del vid bara min andel. **Den avrundas till hela kronor i hennes favör:** halva förlusten uppåt, vinsten × 22/30 nedåt. Riktningen är vår, inte mätt mot Skatteverket, och ska märkas som härledd om någon letar efter källan. Ett resultat på 0 kr har ingen förklaring, och inte heller ett resultat som visas med streck för att ett tal saknas.

**Förklaringen är inte ett tal som förs in.** Den har ingen *Förs till*, eftersom Skatteverket räknar fram den själv.

**Appen visar aldrig skatten i kronor.** Skattereduktionen vid underskott (30 % upp till 100 000 kr, 21 % därutöver) och skatten på en vinst beror på resten av deklarationen: andra kapitalinkomster, ränteavdrag och hur mycket skatt hon betalar. Ett kronbelopp vore en gissning om hennes skatt, och vid stora förluster kan det vara fel med flera hundra tusen, eftersom en reduktion som överstiger skatten bortfaller och inte kan sparas. Det är skatterådgivning, som appen inte ger.

**Uppskov räknar appen inte ut.** Begärs uppskov med en vinst räknas den på ett annat sätt, och förklaringen säger det. Känd lucka, noterad 2026-12-09.

### Köpkostnaderna

**Beslutat av Kristoffer 2026-12-04.** Inköpspriset omfattar köpkostnaderna, som hos Skatteverket, och appen frågar efter dem i deklarationens checklista. Till 2026-12-04 var de utanför, och appens inköpspris var för lågt med just dem.

**Vad som räknas, ordagrant ur Skatteverkets hjälptext till K5 och K6** (`https://www8.skatteverket.se/hjalptexter/EfInk1k5k6_utred_vinst_forl.html`, läst 2026-12-04):

- **Småhus och ägarlägenhet**, under *Inköpspris, lagfartskostnad m.m.*: *"I inköpspris och lagfartskostnad ingår även: inköpsprovision och liknande, lagfartskostnad (stämpelskatt), utgift för inteckning (pantbrev) i fastigheten."*
- **Bostadsrätt**, under *Inköpspris m.m.*: *"I inköpspriset ingår även: inköpsprovision och liknande, utgift för inteckning (pantbrev) i bostadsrätten, särskild ersättning för utrustning i bostadsrätten, avgift till privatbostadsföretag i samband med köpet (upplåtelse- och inträdesavgifter)."*

**Överlåtelseavgift står inte i någon av listorna.** Appens hjälptext för en bostadsrätt bad till 2026-12-04 om just den. Den hjälptext som gäller står i `docs/design.md`.

**Köpkostnaderna sparas per förvärv.** Den som varit med från tillträdet har bostadens köpkostnader, `bostad.kopkostnader`, ett tal för hela bostaden som delas av alla som köpte samma dag – som köpeskillingen. Den som köpt in sig har sina egna, på sin ägarperiod, `agarperiod.kopkostnader` – lagfarten och pantbreven för den andel hon köpte. Sara har alltså sina för 2023 och Ali sina för 2024, och ingen av dem räknar med den andras.

**Null är obesvarat och 0 kr är ett svar**, samma skäl som för försäljningsutgifterna. Frågan står i varje deklaration läsaren har: i delförsäljningen eftersom dess inköpspris bär sin del av köpkostnaderna, och i slutförsäljningen eftersom resten följer med dit.

**Inköpspriset omfattar inte schablonen för köp före 1952 respektive 1974** som Skatteverket anvisar för mycket gamla förvärv. Den byggs inte – **beslutat av Kristoffer 2026-12-12**. I stället tar appen inte emot en bostad med köpekontrakt före 1974, oavsett upplåtelseform: `TIDIGASTE_DATUM` i `src/lib/datum.ts` är 1974-01-01, och fältet säger *"Appen kan inte hantera bostäder som köptes före 1974."* Luckan från 2026-12-04 är därmed stängd genom spärren. Den inre reparationsfonden vid köpet av en bostadsrätt räknar Skatteverket med ur föreningens kontrolluppgift, se *Bostadsrättens föreningstal*.

### Bostadsrättens föreningstal

**Appen frågar inte efter föreningens tal — beslutat av Kristoffer 2026-12-11.** För en bostadsrätt räknar Skatteverket med tre tal från föreningen: kapitaltillskotten, den inre reparationsfonden när hon sålde och den inre reparationsfonden när hon köpte. Föreningen lämnar alla tre i kontrolluppgiften KU55 när bostadsrätten byter ägare, i fält 636, 635 och 644. Skatteverket förifyller dem i säljarens deklaration. Appen samlar inte in dem, eftersom hon då skulle skriva av ett tal som Skatteverket redan har, och ett fel i avskriften gör vår vinst fel där Skatteverkets är rätt.

**Kapitaltillskotten är mer än det hon betalat själv.** Ordagrant ur Skatteverkets sida om KU55 (`https://www.skatteverket.se/foreningar/driva/ekonomiskforeningellerbostadsrattsforening/lamnakontrolluppgiftomforsaljningavbostadsrattku55.4.8dcbbe4142d38302d75da1.html`, läst 2026-12-11): *"Amorteringar på föreningen lån som har finansierats med medlemmarnas pengar räknas som kapitaltillskott."* Beloppet är föreningens avdragsgilla amorteringar under innehavstiden gånger bostadsrättens andelstal vid försäljningen, plus hennes egna extra inbetalningar. Beslutet 2026-12-10 byggde på hjälptextens mening om tillskott hon lämnat själv. Hjälptexten bad henne därför räkna pengar *"utöver avgiften"* och ledde bort från huvuddelen. Det är skälet att frågan togs bort och inte rättades.

**Resultatraden för en bostadsrätt heter *Vinst före föreningens tal*, eller *Förlust före föreningens tal*.** Den räknas som för en fastighet: försäljningspris − försäljningsutgifter − inköpspris − ruta 4 − ruta 5. Under kortet står en mening om att Skatteverket räknar med resten, och att vinsten i e-tjänsten därför kan skilja sig. Åt vilket håll beror på talen: fonden vid försäljningen sänker vinsten, fonden vid köpet höjer den, och tillskotten sänker den. Förklaringen *Så räknar Skatteverket vinsten* visas inte för en bostadsrätt, eftersom talet den ber henne föra in inte är det slutliga. Samma sak gäller delförsäljningen.

**Kolumnerna är borttagna sedan 2026-12-11:** `bostad.inre_fond_forsaljning`, `bostad.inre_fond_kop`, `agarperiod.inre_fond_kop`, `bostad.kapitaltillskott_komplett_till`, tabellen `kapitaltillskott` och den äldre `bostad.kapitaltillskott`. Bara en testbostad hade värden i dem. Godkänt av Kristoffer samma dag, efter beslutet att inte fråga: data som inte används sparas inte, och behövs fälten igen är det en additiv migrering (`20261211120000_ta_bort_foreningstal`).

### Andelen är null tills den besvarats

**Null betyder *inte angiven*, aldrig 100 %.** `agarandel` har inget förval. Beslutat 2026-10-28, efter att samma fråga ställts om `nybyggd_vid_forvarv`: ett förval är ett svar användaren inte gav, och med förvalet 100 går det inte att skilja *hon äger allt* från *hon har inte svarat*. Den som äger halva sin bostad och registrerat sig ensam har aldrig haft anledning att röra fältet, och hennes underlag är dubbelt så stort som det ska vara ända till försäljningen. Felet går åt det höga hållet.

**Null uppstår bara av att frågan aldrig besvarats.** Användaren kan inte ange null. Att ett tomt fält betydde hela bostaden var regeln till 2026-10-28, och den är det som ersätts här.

**Ett tomt fält är inget svar, och ändrar därför ingenting.** Finns redan ett tal står det kvar – den som svarat fel skriver ett nytt, inte ett tomt. Finns inget tal står ingenting kvar, och fältet är fortfarande obesvarat. Det är en regel och inte två, och den gör att ett kort med flera fält går att spara innan andelen är känd: köpeskillingen ska inte hållas gisslan av en obesvarad fråga.

**Undantaget är ett formulär vars enda ärende är svaret** – steget på startsidan och andelsfrågan vid försäljningen. Där är ett tomt fält ett fel, eftersom det inte finns något annat att spara.

**I beräkningen ger en obesvarad andel samma tal som 100 %.** Underlaget multipliceras inte, så talet är hela bostadens. Det gäller där beräkningen körs utan en deklaration att vänta på – beskedet före ett sparande. **I deklarationen är andelen en obligatorisk fråga** (se *Deklarationerna*), och inga belopp visas förrän den är besvarad. Det är ett annat läge än att andelarna inte går ihop, men i deklarationen ger de samma sak: frågan står kvar.

**Till 2026-12-03 visade vyn talet med etiketten *Förs till* kvar och en rad om att andelen inte var angiven.** Skälet var att hon som öppnar vyn vill ha sina två tal, och raden fanns för att två delägare som båda förde in hela bostadens tal inte skulle yrka dubbelt. Sedan deklarationen väntar på svaret kan det läget inte nå vyn, och raden är borttagen.

**Noll är ogiltigt, och det är en spärr mot just den här ändringen.** `Number(null)` är 0 i JavaScript, och varje läsning ur databasen går den vägen. Blir 0 ett giltigt värde är en felläst null oskiljaktig från ett riktigt svar, och den enda plats felet syns är i ett deklarationsunderlag. **Ett 0 som når beräkningen betyder därför att en null läckt igenom, och beräkningen ska avbryta** – inte producera ett underlag på 0 kr.

Att tillåta 0 för en medlem som lagts in för att hjälpa till utan att äga något är beslutat i sak, men ligger i en egen omgång efter att null är byggd och prövad. Till dess är 0 kanariefågeln.

**Samma sak gäller bostadsfrågorna.** `nybyggd_vid_forvarv` och `ombildning_fran_hyresratt` blir nullbara utan förval, och flaggan `bostadsfragor_besvarade` försvinner med dem. Båda kolumnerna måste med: vaktar flaggan båda och bara den ena blir nullbar, läses ett obesvarat ombildningssvar som nej, reparationsdelen blir noll och beräkningen släpper igenom. **Domänen är redan nullbar** – beräkningen kastar `VantarPaBostadsfragor` vid null – så ändringen lägger inte till ett begrepp, den tar bort en översättning. Frågorna ställs på en egen sida, nådd från försäljningsflödet, från deklarationens checklista, direkt efter ägarandelen och efter det första projektet med ett byte (beslutat 2026-12-03, se *Skickskalan*); de flyttade ut ur genomgången 2026-11-13. Se `docs/produktspec.md` 4.1.

---

## Tester

Testa domänreglerna och de nödvändiga flödena. Skriv testet före implementationen.

**Ett test som inte kan falla är sämre än inget test**, eftersom det läses som täckning. Skriven 2026-10-20, efter att agenten hittade ett sådant i sitt eget arbete från dagen innan: det prövade en hjälpfunktion som aldrig når komponenten den skulle säga något om, så påståendet hade passerat vad rutan än visade. **Därför är brytningen med flit inte en formalitet.** Ett test som inte faller när regeln rivs prövar inte regeln — och det är den enda kontroll som avslöjar ett tomt test.

**Pröva det som renderas, inte det som räknar**, när påståendet handlar om vad användaren ser. En funktion kan ge rätt svar medan komponenten visar något annat, och det är komponenten användaren läser.

**En klass är inte en layout.** Skriven 2026-11-04. Ett påstående om hur något ser ut – rader, bredd, höjd, att något ryms – prövas genom att mäta i en riktig webbläsare, aldrig genom att läsa klassnamn. jsdom räknar ingen layout, så ett test som letar efter `line-clamp-2` prövar bara att koden är lika med sig själv. Det är inte teoretiskt: när anteckningen fick två rader skrev klassen `block` över den `display` som klippningen behöver, och listan visade tre rader av tre. Ett klassnamnstest hade passerat. Mätningen fällde det.

**Emulering är inte en enhet.** Skriven 2026-11-13. En sond som läste en kvittorads yta var 20:e millisekund efter en återgång såg raden börja i hovringsfärgen och tona ut på ungefär 150 ms — i två körningar av tre. I den tredje syntes ingenting, och villkoret `(hover: hover) and (pointer: fine)` var falskt hela tiden. Den troliga förklaringen är att sidan en kort stund efter navigeringen bedöms som en musenhet innan pekskärmsemuleringen slår till. **Ett tillstånd som bara finns i emuleringen är inget en telefon visar**, och ett fynd därifrån är ett fynd om verktyget tills någon sett det på en riktig enhet. Emuleringen är ändå rätt verktyg för det mesta — den är bara inte ett bevis om själva enheten.

**Och ett återskapat fel är beviset, inte antalet gröna körningar.** Samma dag: det ursprungliga felet gick inte att framkalla igen, 0 av 30 både före och efter rättningen, så trettio gröna sa ingenting om det. Beviset blev i stället ett eget test som framkallar **mekanismen** med flit — en sida med en två sekunder lång övergång — där tre av fyra fall föll före rättningen och tjugo körningar av tjugo gick igenom efter. **Bygg om felet du tror dig ha rättat; går det inte, säg att det inte gjordes.**

**Ett misstag som upprepas rättas i kommandot, inte i uppmärksamheten.** Samma skalfel gav noll körda tester två gånger på tre dagar — filnamnen hamnade som ett enda argument och den tomma utskriften såg ut som ett resultat. Regeln nedan hjälpte: det upptäcktes på exitkoden. **Men en regel som kräver vaksamhet varje gång kommer att missas**, så skriv kommandot så att felet inte kan uppstå i stället för att minnas att leta efter det.

**Mät aldrig mitt i en övergång.** Skriven 2026-11-13. Ett test som läser en rads färg efter ett tryck föll en gång av sju: färgen var mitt i sin `transition-colors` när den lästes, och kom ut som `oklab(… / 0.457)` — varken före- eller eftervärdet. Det hände när två webbläsarfiler kördes parallellt och allt blev långsammare. **En animerad egenskap har inget värde under tiden den ändras**, och ett test som läser där mäter tajming i stället för utseende. Vänta på att övergången är klar, eller stäng av övergångar i mätningen — och gör det i riggen, så att det gäller varje mätning och inte den som råkade falla.

**Bredd är inte inmatningssätt.** Skriven 2026-11-12. En årsrubrik såg ut att vara *vald* när den fälldes ut, och koden hade ingen stil alls för öppet läge — det var `:hover` som låg kvar efter ett tryck, vilket den gör på en pekskärm tills man trycker någon annanstans. **Felet var osynligt vid 393 px i en vanlig mätning och syntes först med emulerad pekskärm.** Ett påstående om vad en telefon visar mäts därför med pekskärm påslagen, inte bara med en smal skärm — annars prövas en skärmbredd och inte en telefon.

**Och mätningen prövar sina egna förutsättningar.** Att texten ryms på två rader betyder ingenting om den hade rymts på en. Testet ska visa både att den korta inte ryms på en rad och att den långa inte ryms på två, annars passerar det för att texten råkade vara kort.

**Ett mått utan sin metod går inte att jämföra med nästa mått.** Skriven 2026-11-10. `design.md` sa att landningssidans rubrik tålde *ungefär sju* tecken till. Samma rubrik i samma spalt mättes om och gav **elva** — och skillnaden låg inte i sidan utan i hur talet togs fram, eftersom den första metoden aldrig skrevs ned. Två tal som inte går att jämföra ser ut som en förändring som aldrig hände, och den som läser dem drar en slutsats om koden ur en skillnad i mätsätt. **Skriv ned hur talet togs fram, i samma mening som talet.**

**En regel definieras aldrig som "samma som X".** Skriven 2026-11-11. När *"Inget kvitto bifogat"* blev ett märke i kvittolistan stod den gamla lydelsen kvar på ett ställe och **citerades dessutom som förebild på två andra** — en regel om *räknas med*-raden och en om datumnotisen sa båda "samma utseende som Inget kvitto bifogat". Agenten hittade motsägelsen; förebilderna hade annars ändrat sig i tysthet och ingen hade märkt det. **Beskriv formen i egna ord på varje ställe**, även om det blir upprepning. En hänvisning sparar några ord och kostar en tyst motsägelse den dag förebilden ändras — och det är samma sak som att ett avskrivet fynd ska strykas överallt samma dag.

**Koden formas inte efter ett tests begränsning.** Skriven 2026-11-11. Kvittoraderna flyttades till en egen komponent, och tre tester föll — de letar efter raderna genom att gå igenom sidans elementträd, där raderna inte finns förrän komponenten renderats. Lösningen blev att göra raderna till en vanlig funktion igen, med en kommentar som säger varför. **Då är det testet som bestämmer kodens form, permanent och osynligt för den som läser komponenten.**

Det är samma familj som att en signatur aldrig lättas upp för ett tests skull: svagheten satt i testet, och den flyttades in i koden. Ett test som vandrar i ett orenderat elementträd är dessutom fäst vid omgivningen i stället för vid det användaren läser — det som regeln ovan förbjuder. **Rätt väg är att testet renderar.** En kommentar som ber nästa utvecklare låta bli att refaktorera är en skuld, inte en lösning.

**Mät rätt egenskap, och låt två oberoende mått vara överens.** Skriven 2026-11-11. Ett test som skulle visa att en hopfälld sektion döljer sina rader mätte radernas höjd — och räknade fem synliga rader i en stängd sektion, eftersom Chrome ger innehållet i en stängd `<details>` en höjd fast det varken visas eller tar plats. **Att mäta i en riktig webbläsare räcker inte om man mäter fel sak.** Påståendet var *syns inte*, och höjd är inte synlighet. Testet räknar nu en rad som synlig när `checkVisibility()` och radens läge inom sin sektion på skärmen säger samma sak, och faller om de säger olika. Två oberoende mått som måste stämma överens fångar både fel i koden och fel i mätningen — och **hur talet tas fram står i testfilen**, så att nästa mätning går att jämföra med den här.

**Och en körning som inte kördes ser ut som en körning där ingenting föll.** Skriven 2026-11-10. En brytning med flit gav ingen utskrift alls — skalet hade lämnat två filnamn till vitest som ett enda argument, så den hittade inga testfiler. **"Noll tester körda" och "noll tester föll" är samma tomma utskrift.** Faller ingenting när du brutit något med flit är första hypotesen riggen, inte koden: slutsatsen *testet är svagt* kräver att något faktiskt kördes. Det är samma felklass som när en körning på fel Node såg ut att ligga i testerna — **felet låg i miljön men pekade ut något annat.**

**Ett test som hänger är värre än ett som faller.** Skriven 2026-11-11, efter att ett nytt webbläsartest låste sig i fyra av ett antal körningar av sin egen fil: testerna blev klara, processen stod kvar, och varken anropets tidsgräns eller vitests egna slog till. **En hängning ger inget utfall att läsa, och den stoppar allt efter sig** — en körning som aldrig tar slut är inte ett rött besked utan inget besked alls.

Oavsett vad orsaken visar sig vara ska varje steg som väntar på något utanför processen ha en **egen tidsgräns som får det att falla med vad det väntade på**. Det döljer ingen bugg; det gör en obegränsad väntan till ett läsbart utfall, och det är först då orsaken går att leta efter.

**Och loggning är en variabel, inte en lins.** Sex körningar med utskrift per steg hängde sig aldrig. Att felet försvinner när man tittar på det är ett fynd om tajming, inte ett tecken på att det var borta.

**En tidsgräns kan inte lösa ut under synkront arbete.** Tillagt 2026-11-11, när orsaken hittades. Hängningen var en städning som försökte ta bort en katalog i fyrtio försök med växande fördröjning — i värsta fall drygt tre minuters **synkron** väntan, där ingen timer i processen kan köra. **Skyddet ovan hade alltså aldrig kunnat fånga just den här hängningen**, och det ska stå här så att ingen tror att tidsgränser räcker. Väntan som ska gå att avbryta måste släppa händelseloopen.

**Och att öka antalet försök är sällan en lösning.** Samma städning hade höjts från tio försök till fyrtio omgången innan, för att komma åt ett `ENOTEMPTY`. Det **förvandlade ett läsbart fel till en hängning** — man byter ett besked mot en väntan, och väntan säger ingenting. Den riktiga orsaken var att webbläsarens hjälpprocesser skriver i katalogen efter att huvudprocessen avslutats; rätt åtgärd var att vänta på dem och inte att vara tålmodigare. **Tålamod är inte en diagnos.**

**Gröna tester är inte en grön körning.** Skriven 2026-11-10, efter att alla 43 tester i en fil gick igenom medan körningen ändå gav exitkod 1: webbläsaren skrev i sin profilkatalog en stund efter att huvudprocessen avslutats, och städningen föll på `ENOTEMPTY`. Det är spegelbilden av regeln längre ned om att en exitkod inte är ett testresultat förrän någon läst den — här var testresultatet grönt och körningen röd. **Båda hållen gäller: utfallet är det någon läst, inte det man väntade sig, och ett fel i riggen är ett fel även när ingenting i koden är trasigt.**

**En rapport skiljer på vad som är mätt och vad som är läst.** Skriven 2026-11-09, efter att en rapport sa *"stickprovat den själv"* om något som bara var läst i koden — och efter att jag förde det vidare som *"reproducerade det själv"*. Ingen av oss ljög; orden gled, och ett påstående blev starkare för varje gång det återberättades. **Läst i koden, mätt i ett test och sett i produktionen är tre olika saker och ska heta tre olika saker.** Felet upptäcktes för att agenten gick tillbaka och mätte på riktigt, och fyndet blev då ett annat: två tryck utan rendering emellan, inte två tryck.

**Och ett tal som förts vidare är inte mätt.** Andra fallet 2026-11-11: en rapport sa att en hängning syntes i fyra körningar av ungefär tjugofem, och jag skrev *fyra av fem* i nästa prompt — fem gånger så ofta som det var. Källan var en skadad inklistring och jag läste siffran ur den utan att fråga. **Ett tal som inte går att läsa rent ska frågas efter, inte gissas**, och ett tal som citeras ur någon annans rapport ska skrivas med den osäkerhet källan har. Det är samma glidning som *stickprovat* till *reproducerat*: påståendet blev starkare för varje gång det återberättades.

**Och koden grenar aldrig på en mening.** En mening är skriven för en människa och skrivs om när någon formulerar bättre. Ett villkor som läser den går sönder i tysthet den dagen. Tre fall 2026-11-09: inloggningen kunde bara skilja *fel lösenord* från *ingen kontakt* genom att jämföra texten, ett 5xx-svar utan JSON visades rått på engelska eftersom kontrollen letade efter ordet `fetch`, och ett tömt lösenordsfält hängde på samma jämförelse. **Grena på en kod, en klass eller en typ — aldrig på det användaren läser.**

**Ett test hittar sitt element på texten användaren läser, inte på en klass eller en omgivning.** Samma dag slutade ett test fungera därför att det letade efter `span.block`, och två andra föll därför att prosan runt ett oförändrat citat i `docs/design.md` hade skrivits om. Det är samma fel i två medier: testet var fäst vid något som inte var det det prövade. Ett test som faller av fel skäl lär oss att laga testet i stället för att läsa det.

**Ett påstående om ett tal prövar elementets hela text, aldrig en delsträng.** Skriven 2026-10-20, efter att ett test som letade efter *"1 kr räknas med"* passerade medan sidan visade *"6 001 kr räknas med"*. Tal är särskilt lömska här: varje belopp som slutar på rätt siffror innehåller det rätta svaret som delsträng, så ett sådant test går igenom för nästan varje fel det skulle fånga. Agenten hittade det genom brytningen med flit — **ett test kan vara falskt utan att vara tomt, och bara brytningen skiljer dem åt.**

**Ett test som prövar en riktning är ingen spärr.** Skriven 2026-10-26. `dela-kostnad.test.ts` hade ett fall som hette *"ROT drar ner bidraget även när kvittot är uppdelat"* och som bara krävde att bidraget blev mindre än beloppet och större än noll. Det gick igenom med buggen från den 2 oktober, alltså med 6 300 kr i stället för 6 000 — felet är ju också mindre än beloppet. Ett påstående om att ett tal är *lägre*, *högre*, *mindre* eller *inte noll* passerar för nästan varje fel i samma riktning. **Varje testfall i listan nedan står med sitt tal, och ett test som vaktar det ska kräva just det talet.**

Det är tredje gången samma mönster dyker upp: tomma strängar som passerade, `document.fonts.check()` som svarar sant för ett typsnitt som inte finns, och nu en riktning i stället för ett tal. De är alla samma fel — ett test som inte kan falla — och de upptäcks bara av brytningen med flit.

**Ett test som vaktar en lydelse läser den väntade texten ur `docs/design.md`, aldrig ur koden.** Läses den ur koden prövar testet att koden är lika med sig själv.

**Och läsningen av filen sker inne i testet, aldrig på modulnivå.** Skriven 2026-11-04. Ett testfilsomfattande uppslag kastade när en förklaring i tabellen skrevs om, och då laddades hela filen inte alls: **tjugonio tester försvann på en gång** i stället för det enda som skulle falla. En fil som inte laddas ser i utfallet ut som en fil som inte finns — det är den tystaste formen av tappad täckning vi har haft. En omskriven mening ska fälla ett test, inte en svit.

Samma dag, i nästa omgång, fällde en annan omskriven sats **trettio tester i en annan fil** på exakt samma sätt. Två gånger på en dag, innan regeln hunnit tillämpas överallt. Finns ett uppslag på modulnivå kvar någonstans är det inte en skönhetsfråga: det är en svit som kan försvinna tyst.

**Ett test som läser `docs/` får brytas genom att filen ändras tillfälligt.** Det är undantaget från regeln att agenten aldrig rör `docs/`. Utan det går en hel klass av tester aldrig att bryta med flit, eftersom spärren de vaktar ligger i filen och inte i koden — och ett test som aldrig prövats är ett test vi inte vet något om. Villkoren är tre: ändringen är gjord bara för brytningen, filen är återställd efteråt, och rapporten säger både att det gjordes och att `git status` är ren. Allt annat i `docs/` och `CLAUDE.md` är fortsatt orört.

**Men en regelfil som redan ligger ändrad i trädet checkas in, oavsett om något test läser den.** Skriven 2026-11-11, efter att `design.md` följde med en commit medan `CLAUDE.md` lämnades ocheckad med motiveringen att inget test behövde den. **Att inte redigera filerna är rätt; att inte checka in dem är något annat.** `CLAUDE.md` är instruktionen för arbetet, inte indata till en testsvit — den som lämnar den utanför lämnar nästa session utan den regel som nyss lärdes ut, och det har redan hänt två gånger. Ligger en ändrad fil i `docs/` eller `CLAUDE.md` när arbetet ska checkas in, följer den med, i en egen commit om den inte hör till ändringen.

**Ett test som letar efter något ska stanna när det inte hittas.** Skriven 2026-11-06 efter två mätta fall av samma sak. `onboarding-startsidan.test.ts:201` avgränsar ett steg med `indexOf` på en klass; byts klassen ger den −1, och `slice` klipper då vid tecknet före slutet i stället för vid steget, så urvalet växer tyst till resten av sidan. Och ett placeringstest för inbjudningskortet lät sin hjälpfunktion ge −1 när kortet saknades – och −1 räknas som *före* allt annat, så testet passerade på ett kort som inte renderades.

**Faller ingenting när du ändrar ett beteende med flit, var beteendet otestat.** Skriven 2026-11-12. Varje gång en regel har ändrats den här veckan har ett test någonstans kodat in det gamla beteendet och fallit — testet som krävde att skriptet var tyst, det som krävde att knappen stod först, det som antog att startskärmen visade en rad som aldrig funnits. **Det är systemet som fungerar, inte en olägenhet.** Och motsatsen är ett fynd: går sviten igenom efter en avsiktlig ändring av vad användaren ser, så fanns det inget test på det som ändrades. Säg det i rapporten i stället för att låta den gröna körningen se ut som en bekräftelse.

**Ett uteblivet fynd är ett fel, aldrig ett värde att räkna vidare på.** Hittas inte gränsen, elementet eller texten ska testet falla där, med vad det letade efter. Annars prövar det något annat än det säger, och säger ingenting om att det gör det.

**Faller ingenting vid en brytning är det två saker det kan vara, och testet är bara den ena.** Skriven 2026-11-06, efter att en brytning av ett filter för okända koder inte fällde något – felet låg i brytningen, eftersom det verkliga skyddet satt ett steg senare. Brytningen träffade alltså inte det testet vaktade. **Fastställ vad testet faktiskt skyddar innan du dömer ut det**, annars är en lyckad brytningsrutin ett sätt att försvaga tester som var hela.

**Och det väntade talet räknas fram ur samma källa som koden använder**, inte skrivet som en konstant bredvid. En rad som visar rätt tal av en slump är ingen spärr, och en konstant följer inte med när regeln ändras. Undantaget är de avlästa talen längst ned i det här avsnittet: de **ska** stå som konstanter, eftersom de är mätningar mot Skatteverkets verktyg och inte resultat av vår egen kod.

Dessa fall måste finnas och passera. De sex första är verifierade mot Skatteverkets e-tjänst 2026-09-15 och får inte ändras utan att verktyget körs om.

**Frågeträdet och skickskalan**

- Utbytt, bättre kvalitet, 1 000 kr med 500 kr merkostnad, skick 1 → 4: ger 500 kr grundförbättring och 300 kr reparation. Merkostnaden dras av innan skickfaktorn tillämpas, aldrig efter
- Utbytt, liknande kvalitet, 3 000 kr, skick 0 → 5: ger 0 kr grundförbättring och 3 000 kr reparation
- Utbytt, liknande kvalitet, 3 000 kr, skick 3 → 3: ger 0 kr i båda kategorierna
- Skick 4 → 1 ger 0 kr, aldrig ett negativt belopp
- Byggt nytt eller ändrad planlösning: hela beloppet blir grundförbättring, skickfrågorna ställs aldrig
- Utbytt, bättre kvalitet, 3 000 kr med 1 kr merkostnad, skick 1 → 4, år 2022 vid försäljning 2026: ger 1 kr grundförbättring och 1 800 kr reparation. 2 999 × 0,6 = 1 799,4 som avrundas uppåt
- Avrundning uppåt i tre fall: 1 799,4 → 1 800, 2 794,8 → 2 795, 719,4 → 720. Aldrig vanlig avrundning

**Tröskeln och dess plats i kedjan**

- 4 210 kr under ett kalenderår ger 0 kr avdragsgillt, inte 4 210
- 5 200 kr under ett kalenderår ger 5 200 kr, inte 200
- 4 659 kr och 1 200 kr samma år, båda inom fönstret: tröskeln passeras på 5 859 kr trots att skickfaktorn drar ner avdragen till 3 517 kr. Tröskeln prövas före skickbedömningen
- 3 000 kr grundförbättring och 3 000 kr reparation, båda år 2019 vid försäljning 2026: reparationen bidrar bara med sin grundförbättringsdel till tröskelsumman, som blir 3 001 kr, och båda faller bort. Tidsgränsen räknas bort före tröskeln
- Tröskeln räknas per bostad, inte per delägare: två delägare med hälften var och 8 000 kr under ett år passerar gränsen

**Tid och datum**

- Faktura daterad 2026-12-20, betald 2027-01-08, tillhör kalenderår 2026 (ändrat 2026-12-21, se *Datumen*)
- Reparation daterad 2026 ingår inte i underlaget vid försäljning 2032
- Grundförbättring daterad 2015 ingår i underlaget vid försäljning 2032
- Grundförbättring i småhus daterad 1951 ger 0 kr; daterad 1953 ger avdrag
- Grundförbättring i bostadsrätt daterad 1973 ger 0 kr; daterad 1975 ger avdrag
- Regelparameteruppslag för ett datum 2015 returnerar ett värde, kastar inte fel
- Kvitto på 10 000 kr daterat 2026-09-10, försäljning 2026-09-01: obesvarat ger 0 kr och en obesvarad fråga, ja ger 10 000 kr, nej ger 0 kr. Daterat 2026-08-31 ger 10 000 kr utan fråga

**Avräkning, fördelning och andel**

- ROT-reducerad del av arbetskostnad dras bort före allt annat
- Kostnad på 10 000 kr med 3 000 kr ROT, uppdelad på **två åtgärder** med 6 000 kr respektive 4 000 kr, bidrar med 4 200 kr till den första och 2 800 kr till den andra. ROT fördelas proportionellt mellan åtgärder, eftersom båda avser arbete på bostaden

  **Fallet löd till 2026-10-26 "rad fördelad 60 % mellan två åtgärder".** En rad har ett mål, så en enda rad går inte att koppla till två projekt – uppdelningen skapar två rader, och det är den vägen 60/40 matas in. Lydelsen lät som en saknad funktion när agenten läste den mot formuläret; talen är desamma. **Andelsfältet är något annat:** det kopplar en del av en rad till ett projekt och lämnar resten okopplad, inte till ett andra projekt
- **ROT fördelas aldrig på en privat del.** Kostnad på 10 000 kr med 3 000 kr ROT och 1 000 kr markerat som privat bidrar med **6 000 kr**, inte 6 300. Den privata delen fick ingen ROT – ROT ges på arbetskostnad för arbete på bostaden, aldrig på varor och aldrig på något som inte är bostaden – så hela avdraget hör till den del som räknas. Den privata delen räknas bort först, ROT därefter
- Felet åt fel håll: den proportionella fördelningen gav 6 300 kr och **överskattade avdraget**. Rättat 2026-10-02
- **Samma fall genom en uppdelning:** 10 000 kr med 3 000 kr ROT och 1 000 kr privat, resten delad på två projekt med 6 000 och 3 000 kr, ger **4 000 och 2 000 kr** – inte 4 200 och 2 100. Basen är bostadens del, 9 000 kr, och faktorn blir 6 000/9 000. Fallet ska prövas via uppdelningen och inte med ett kvitto byggt för hand, eftersom det är den vägen som öppnades 2026-10-26 när ROT-spärren togs bort. Mätt 2026-10-26: det enda test som var skrivet för 6 000-fallet bygger kvittot för hand och går varken genom `tolkaUppdelning` eller `delaUppKostnad`
- Vid ägarandel 50 % halveras beloppen i det individuella underlaget, men inte tröskelprövningen
- **Obesvarad andel ger i beräkningen samma tal som 100 %**, och i deklarationen en obesvarad fråga och inga belopp (ändrat 2026-12-03, se *Andelen är null tills den besvarats*)
- **Ett lagrat 0 i `agarandel` avbryter beräkningen**, i stället för att ge ett underlag på 0 kr. Noll är ogiltigt, så ett nollvärde som nått fram betyder att en null lästs som ett tal
- Ett tomt andelsfält i inställningarna ändrar ingenting, och stoppar inte resten av kortet (ändrat 2026-11-23, se *Kortet Förvärvet*)
- **Obesvarad `nybyggd_vid_forvarv` blockerar beräkningen; ett besvarat nej gör det inte.** Testet ska skilja de två, inte bara pröva att något blockerar
- Obesvarad `ombildning_fran_hyresratt` blockerar när bostaden är en bostadsrätt och första ägaren är ja, men inte annars
- Rad fördelad till 60 % på ett projekt bidrar med 60 % av beloppet, inte hela
- Kvittorad markerad som privat ingår inte i något projekt
- Kostnad utan projektkoppling räknas inte in i årssumman
- Kostnad utan datum räknas inte in i årssumman

**Bostadens egenskaper**

- Var bostaden nybyggd vid förvärvet ger reparationsdelen 0 kr, oavsett skick
- Nybyggd vid förvärvet men köpt vid ombildning från hyresrätt ger reparationsdelen som vanligt
- Paritetstestet: samma indata ger samma resultat för bostadsrätt och fastighet, utom den bakre tidsgränsen

**Export**

- En osåld bostad ger ingen deklaration och inga avdragsbelopp, bara det hon samlat (ändrat 2026-12-03, se *Deklarationerna*)
- En deklaration visar inga belopp förrän varje obligatorisk fråga är besvarad, och en utan kvitton kan vara klar
- En redan deklarerad delförsäljning har inga frågor och inga belopp
- Utan ett valt deklarationsförslag leder varje sida inne i förslaget till sidan före det, och ingen skärm visar en fråga, en sortering eller ett avdragsbelopp
- Underlagets summa: 10 000 kr med 3 000 kr ROT och 2 500 kr 2023, 4 000 kr 2021 och 7 777 kr daterat före köpet ger 9 500 kr, 4 000 kr och totalt 13 500 kr, med 7 777 kr utanför summan
- En såld bostad med `skick_forsaljning` = null för ett projekt läsaren ägde något av har en obesvarad fråga i deklarationen och visar inga belopp (ändrat 2026-12-03, se *Deklarationerna*)

**Raden löd till 2026-12-03 "… ger en varning i exporten, inte en spärr", och till 2026-10-26 "… blockerar exporten".** Sedan deklarationen väntar på sina svar är skicket en fråga, varken en varning eller en spärr av exporten.

**Skicket när var och en köpte och samma del**

- Lydias räkneexempel under *Delförsäljningen*: delförsäljningen 40 000 kr, Lydia 40 000 kr, Jocke 0 kr
- Saknas Jockes svar om sitt köp: 0 kr för honom och en obesvarad fråga, aldrig Lydias svar
- Kök 2021 för 80 000 kr och kök 2025 för 100 000 kr, ensam ägare som köpte 2020 i skick 1 och sålde 2026 i skick 5, med 2021 markerat: reparation 80 000 kr. Hade köket 2021 20 000 kr i merkostnad står den kvar som grundförbättring, och 2021 passerar tröskeln på den

Kör testerna innan du säger att ett steg är klart.

**En signatur lättas aldrig upp för ett tests skull.** Skriven 2026-11-09. Inställningssidans argument fick `= {}` så att testerna kunde anropa sidan utan argument. Standardvärdet gjorde hela argumentet valfritt, typen blev `… | undefined`, och Next vägrade bygga — medan sviten och `tsc` var gröna. **Testet ska skicka det den riktiga anroparen skickar.**

Det är andra gången ett test format koden i stället för tvärtom. Den första var `_falsk-databas.ts`, som hårdkodade `agarandel: 100` och därmed dolde just det fel vi letade efter. **Ett test som kräver att produktionskoden blir lösare prövar något annat än produktionen.**

**`tsc --noEmit` är inte ett bygge.** Skriven 2026-11-09, efter att en commit med grön svit och ren typkontroll fällde bygget hos Vercel. Next har en egen typkontroll av sidornas signaturer — `params`, `searchParams`, route handlers — som `tsc` inte kör. **Ändras hur en sida tar emot sina argument är den inte prövad förrän `next build` gått igenom.**

**En körning som faller ska sparas innan nästa startas.** Skriven 2026-11-09, efter att ett test föll en gång och åtta körningar därefter gick igenom – utan att någon visste vilket test det var. Det som gick förlorat var inte flaxandet, det var beviset. Ett instabilt test är ett test som inte säger något, och det går inte att jaga utan utskriften från gången det föll.

**Och checka aldrig in från ett rött träd.** Skriven 2026-11-06, efter att en commit gick igenom medan tre tester föll – kommandot som körde dem stoppade inte vid fel, så utfallet lästes aldrig. **Ett kommandos exitkod är inte ett testresultat förrän någon sett det.** Rapporten ska gälla den commit som gjordes, inte en körning efteråt.

---

## Konventioner

Belopp lagras som heltal i ören. Formatera först vid utskrift.

Datum lagras som `date`, inte `timestamp`. Tidszon är irrelevant för alla domänberäkningar och skapar bara årsskiftesbuggar.

Projekt och kostnader hänger på `bostad_id`, aldrig direkt på användaren. Kopplingen användare–bostad går via en medlemskapstabell. Flera bostäder per användare och två personer per hushåll ska kunna läggas till utan migrering.

`projekt.ar` är en etikett för gruppering. Allt som räknas – tröskel, femårsfönster, exportrader – utgår från kvittonas datum (se *Datumen*). Ett projekt vars kostnader spänner över ett årsskifte ger två rader i exporten automatiskt.

Inga flöden får blockera. Ofullständiga uppgifter sparas som öppna poster i stället för att stoppa användaren.

**Regeln gäller inmatningen.** Den skrevs för den som står i en byggvaruhandel: stoppas hen läggs kvittot aldrig in, och ett kvitto som inte finns är dyrare än ett kvitto med luckor. Inställningssidan är inte det läget – där sitter användaren lugnt med köpekontraktet framme.

Köpekontraktets datum är därför obligatoriskt i inställningarna. Det är baslinjen för skickbedömningen och gränsen för vilka utgifter som är dina; utan det blir underlaget fel i stället för ofullständigt. Datumet sätts redan vid registreringen, så kravet skapar aldrig ett dödläge – det hindrar bara att fältet töms.

**Men det ska hindra det på rätt sätt, ändrat 2026-11-23.** Ett tomt tillträdesfält avvisade hela kortet, alltså också de ändringar hon gjort på andra rader. **Kravet gäller värdet, inte sparandet:** ett tomt fält lämnar det sparade datumet orört och resten av kortet sparas. Datumet kan fortfarande inte bli tomt — det är det kravet betyder.

**Samma sak för ägarandelen**, och där var det dessutom inkonsekvent mot sig självt: med en sparad andel stoppades kortet, utan en sparad andel sparades resten. Agenten såg att min mening i `docs/design.md` om att *"ägarandelen följer redan regeln"* bara stämde till hälften — andelen raderades inte, men kortet sparades inte heller.

**Och riktningen är den trygga i båda fallen.** Ett raderat tillträdesdatum gör underlaget fel i stället för ofullständigt; en raderad ägarandel får underlaget att visa hela bostaden, alltså ett för stort tal. **Att behålla det sparade värdet är det enda av alternativen som inte kan blåsa upp ett yrkande.**

**Ingen knapp får skickas två gånger.** Så snart ett formulär börjat sparas ska knappen bli otillgänglig och förbli det tills sparandet lyckats eller misslyckats. Utan det skapar ett dubbelklick två identiska poster.

Det är dyrare i den här appen än i de flesta: två kostnader på samma belopp ger dubbla siffror i underlaget, och tröskeln passeras på pengar som inte finns. Felet syns inte heller – posterna ser ut som två verkliga inköp.

Regeln gäller varje formulär som skickar något, inte bara kvittoinmatningen. Bygg den som ett delat mönster, inte som en fix per skärm.

**Filuppladdning bekräftas alltid innan flödet går vidare.** Aldrig optimistisk uppladdning. En tyst misslyckad uppladdning är det värsta som kan hända i en app vars hela värde är att kvittot faktiskt sparades. Visa fel, låt användaren försöka igen, och släpp aldrig bilden ur minnet förrän servern bekräftat.

Övrig felhantering ska finnas från början, inte läggas till sist: avbrutna uppladdningar, för stora filer, nätverksfel mot Supabase, användare som lämnar sidan mitt i inmatningen.

**Regelparametrar versioneras.** Tröskelbeloppet och liknande värden lagras i tabellen `regelparameter` med giltighetsperiod, aldrig som konstanter. All beräkning slår upp värdet för det aktuella datumet. Ändras tröskeln 2029 ska poster från 2026 fortfarande räknas mot det belopp som gällde då.

**Tillstånd härleds, lagras inte.** På `kostnad` är `arkiverad` det enda lagrade tillståndet. Okopplad och kopplad beräknas ur radernas fördelningar. Sedan 2026-12-21 finns inget betaldatum, och därmed inget obetalt tillstånd som påverkar ett tal.

**Ägarandel ligger på medlemskapet**, inte på bostaden. Andelen tillhör relationen mellan person och bostad.

---

## Databasen delas med produktionen

Det finns ingen separat utvecklingsdatabas. `localhost` och den driftsatta appen använder samma Supabase-projekt, och det är ett medvetet val som gäller tills produkten har användare nog att motivera en andra miljö.

Följden är att varje rad kan tillhöra en riktig person, och att ett engångsjobb som går fel förstör något som inte går att skriva om. Bilagorna är dessutom det enda exemplaret – kvitton som raderas finns ingen annanstans. Säkerhetskopieringen vilar dessutom på att någon gör den för hand, så det som försvinner kan vara borta för gott.

**Det här får aldrig göras mot databasen, oavsett hur uppgiften är formulerad:**

- tömma, nollställa eller återskapa den, helt eller delvis
- `TRUNCATE`, `DROP`, `DELETE` eller `UPDATE` utan ett villkor som träffar bestämda rader
- köra om en seed, eller seeda över befintliga rader
- lämna dess adress till ett verktyg som behöver en databas att arbeta i – skuggdatabas, testdatabas, jämförelsedatabas
- `prisma migrate diff`, `prisma migrate dev` eller `prisma db push` mot den
- stänga av RLS, eller lämna en tabell öppen efter att den skapats eller ändrats

Behöver uppgiften något av det, är svaret att fråga – aldrig att göra det och rapportera efteråt. En användare som ber om det har nästan alltid menat något annat.

**Driftsättningen kör inga migreringar.** Konstaterat 2026-10-20. En ny kolumn måste alltså läggas till för hand innan kod som läser den går ut, annars går appen sönder vid driftsättningen och inte vid bygget. Det är en fälla för varje omgång som rör datamodellen, och den står här för att ingen ska upptäcka den genom ett haveri.

**Kolumnen in före koden, och med Prisma är insatsen hela appen.** Prisma läser alla kolumner som standard, så saknas en kolumn som schemat känner till går **varje sida som rör tabellen** sönder — inte den funktion som använder kolumnen. En ny kolumn på `bostad` eller `projekt` betyder alltså att hela appen slutar fungera om driftsättningen kommer först. Ordningen är: kolumnen in för hand, kontrollera, driftsätt sedan.

**Och läs vad migreringen faktiskt innehåller, inte bara vad den heter.** Uppmätt 2026-10-21: en additiv migrering för två nya kolumner bar också `ENABLE ROW LEVEL SECURITY` på båda tabellerna. Raderna var handskrivna som en idempotent kontroll, kopierade från en tidigare migrering, och verkningslösa mot dagens databas — men det gick inte att se på namnet, och vanan att läsa SQL:en ska finnas kvar.

**Så här hänger åtkomsten ihop, och det förklarar varför "inga policyer" inte är ett fel.** Kontrollerat 2026-10-21: RLS är påslagen på varje tabell i `public`, och det finns **inga policyer alls** — avsiktligt, eftersom allt som går via PostgREST då nekas. Appen kommer inte den vägen: den ansluter som `postgres`, som äger tabellerna och har `rolbypassrls = true`, och `FORCE ROW LEVEL SECURITY` är av. RLS stänger alltså ute `anon` och `authenticated`, vilket är meningen, och rör inte appen.

**Två ändringar skulle vända på det, och båda ser oskyldiga ut.** Byter appen till en roll utan bypass, eller slås `FORCE ROW LEVEL SECURITY` på, stängs appen ute från sina egna tabeller — utan fel, bara noll rader överallt. Den som rör anslutningen eller tvingar på RLS ska veta att policyerna saknas med flit och måste skrivas först.

**En schemaändring säger till innan den körs, inte efteråt.** Att lägga till en nullbar kolumn står inte på listan ovan och är så ofarligt en ändring kan bli — men databasen är produktionens, och vad som är ofarligt avgörs av den som äger raderna. Meddelandet behöver vara kort: vilken kolumn, varför den behövs nu, och vad som händer om den inte finns. **Regeln finns inte för att ändringen var fel, utan för att nästa kanske inte är additiv**, och skillnaden syns inte i en rapport som kommer efteråt.

Skriven efter att `medlemskap.bekraftad_andel` lades till mot produktionen och rapporterades i efterhand. Kolumnen var rätt, kontrollen efteråt var ordentlig – nullbar, RLS på, noll rader rörda – och tidpunkten var ändå inte agentens att välja.

**Läs fritt.** Frågor mot databasen är aldrig ett problem.

**Rör bara det du själv skapat.** Rader som fanns före din session ändras eller raderas inte utan att det uttryckligen är uppgiften. Skapar du testdata för att undersöka något, städa bort just den och inget mer.

**Aldrig breda skrivningar.** Ingen `DELETE` eller `UPDATE` utan ett villkor som träffar bestämda rader, ingen `TRUNCATE`, ingen återställning, ingen omseedning. Ett villkor som skulle kunna träffa fler rader än du räknat med är samma sak som ett fel.

**Det är adressen som avgör, inte kommandot.** Den produktionsdatabas som `.env` pekar ut får bara nås av appen själv och av migreringar som är uppgiften. Den lämnas aldrig till ett verktyg som behöver en databas att arbeta i – och särskilt aldrig som skuggdatabas. `prisma migrate diff`, `prisma migrate dev` och `prisma db push` nollställer eller skriver om den databas de får peka på, och de gör det som en avsedd del av sitt arbete, inte som ett fel. Behöver du en tom databas att verifiera mot, be om en.

Den 2026-09-29 tömdes produktionen av `prisma migrate diff --shadow-database-url` med produktionens adress. Alla rader i `public` försvann, `_prisma_migrations` med dem, och tabellerna återskapades utan RLS. Kommandot var inte en skrivning i den meningen regeln ovan beskriver, och det är därför den här regeln finns.

**RLS är påslaget på varje tabell i `public`.** Utan policyer, vilket betyder neka allt via PostgREST; appens serverkod går förbi det med sin egen anslutning. Avslaget RLS betyder att anon-rollens rättigheter gäller, och anon-nyckeln ligger i webbläsarens kod. Varje gång en tabell skapas, återskapas eller ändras ska RLS kontrolleras efteråt – Postgres standard är avslaget, så det som återskapas kommer tillbaka öppet.

**Engångsjobb körs torrt först.** Ett skript som ändrar data ska först kunna köras i ett läge som bara loggar vad det skulle göra, och antalet rader ska stämma med förväntan innan det körs på riktigt.

**Data API är avstängt.** Hela REST-ytan mot databasen är av i Supabases panel, kontrollerat 2026-09-29: inga scheman kan frågas och `/rest/v1/` svarar med fel. Appen går aldrig den vägen – Prisma ansluter direkt – så det finns ingenting att servera där. RLS ligger kvar bakom som ett andra lager, och rättigheterna för anon och authenticated saknas som ett tredje.

Inställningen bor i panelen och inte i repot, vilket är dess svaghet: den syns ingenstans i koden och följer inte med om projektet byggs upp på nytt. Den som återskapar projektet måste göra om den. Och skulle något senare behöva `supabase-js` från webbläsaren mot en egen tabell kommer det inte att fungera, med ett svårtytt fel – det är en avsedd följd, inte en bugg. Slå inte på Data API för att "laga" ett sådant fel utan att fråga.

**Migreringar: additiva utan att fråga, allt annat med.** Nya tabeller och nya kolumner som får vara tomma kan läggas till direkt. Att ta bort, byta namn på eller ändra typ för något som redan finns körs mot levande data och ska beskrivas och godkännas först.

**Rör aldrig processer du inte startat.** Dev-servern tillhör den som kör den. Behöver något startas om, säg till i stället för att döda det – en server som dödas mitt i ett bygge lämnar en halvbyggd katalog efter sig, och felsökningen av den kostar mer än väntan.

---

## Lösenordsåterställningen

**Ett nytt lösenord sätts bara via länken i återställningsmejlet.** Beslutat av Kristoffer 2026-12-08. Att vara inloggad räcker inte: då kunde den som kommer åt en upplåst telefon byta lösenordet utan att kunna det gamla och utan tillgång till mejlen. Sidan `/losenord/nytt` och dess action kräver ett färskt bevis på att mejlen nåtts – sessionens amr-metod `otp` eller `recovery`, högst 15 minuter gammal, läst ur den signerade JWT:n med `getClaims()`. Annars visas beskedet om ogiltig länk. Koden står i `src/lib/aterstallningssession.ts`.

**Länken ger `otp`, inte `recovery`.** Uppmätt i produktionen 2026-12-08. Spärren byggdes först på antagandet att den gav `recovery`, och avvisade därför den riktiga länken tills det mättes. `otp` kan bara komma från en mejllänk, eftersom appen inte har någon inloggning med engångskod sedan 2026-10-01. Läggs en sådan inloggning till igen räcker den för att nå sidan, och spärren måste då tänkas om.

**Mejlmallen bor i Supabases panel, inte i repot.** Under Authentication → Emails → *Reset password* pekar länken direkt på appen:

```
https://kvittobo.com/auth/callback?token_hash={{ .TokenHash }}&amp;type=recovery&amp;next=/losenord/nytt
```

på två ställen – knappen och adressen under den. Standardmallens `{{ .ConfirmationURL }}` fungerade bara i den webbläsare som begärde länken, eftersom den kräver en PKCE-kaka därifrån, och den som begär på datorn och öppnar mejlet i telefonen fick beskedet om ogiltig länk. Felet fanns före 2026-12-08 och hittades då. Dessutom saknades `/auth/callback` bland de tillåtna adresserna, så Supabase skickade länken till startsidan, där den aldrig löstes in.

**Adressen är utskriven, inte `{{ .SiteURL }}`**, eftersom Site URL slutar med ett snedstreck och länken då får två. Den som återskapar projektet måste göra om mallen, som Data API-inställningen ovan – den syns ingenstans i koden.

## Konventioner för repot

Ett byggsteg är en commit. Det är den enda återställningspunkten när en session refaktorerar något som fungerade.

Testdata seedas från ett riktigt kvitto med både projektmaterial och en privat artikel – se specen, avsnitt 11. Bygg aldrig mot påhittade belopp; de döljer formateringsbuggar och gör skärmarna omöjliga att bedöma.

**Node 22, och fel version ska säga att det är versionen.** Skriven 2026-11-09, efter att en körning på v21.5.0 fällde två hela testfiler med `ReferenceError: WebSocket is not defined` — layouttesterna, som mäter i en riktig webbläsare. Globalt `WebSocket` finns först i Node 22, och flera npm-skript använder `--env-file-if-exists`, som inte heller finns i v21.

**Körningen var röd, inte tyst** – det stod först här att filerna tystnade, och agenten rättade det. Felet var alltså inte dolt, det var **felaktigt tillskrivet**: det såg ut att ligga i testerna när det låg i miljön. Det är en egen felklass och ska inte blandas ihop med de sviter som faktiskt försvann.

**`engines` ensamt räcker inte.** `npm install` varnar bara, och vitest och bygget läser det inte alls. Golvet behöver `engine-strict` för installationen och en kontroll i `vitest.config.ts` som kastar innan någon testfil laddas — det är den senare som stänger felklassen, eftersom det är där filerna föll.

**Versionen är låst, inte öppen uppåt.** `engines.node` går före projektinställningen hos Vercel, så `>=22` låter driftsättningen välja högsta major som stöds och kan flytta produktionens Node utan att någon bett om det.

**Och låsningen gäller lika i alla fyra leden: installation, tester, det lokala bygget och produktionen.** `22.x` överallt, inte ett tak på installationen och ett golv i testerna. Bygget är med därför att det är **det som verifierar en commit** sedan `PageProps`-felet — ett grönt bygge på fel major säger ingenting om det som driftsätts. Går sviten på 24 medan produktionen byggs på 22 prövar den inte det som driftsätts — och ett prov som gäller en annan miljö än den riktiga är samma tomma försäkran som ett test som inte kan falla. `.nvmrc` gör bytet till ett kommando.

---

## Arbetssätt

Följ byggordningen i specen, ett steg i taget. Bygg inte flera steg i samma session – kontexten driver iväg från specen utan att det märks.

När ett steg är klart: kör testerna, sammanfatta vad som byggts, stanna.

Fråga hellre än gissa när specen är tyst. Ett felaktigt antagande om skattereglerna är dyrare än en fråga.

Använd riktig testdata från början – ett faktiskt byggvarukvitto med både projektmaterial och en privat artikel. Påhittad data döljer friktionen appen finns för att ta bort.

### Tillståndet mellan två steg

**Ett flöde i flera steg har tillstånd som bara finns mellan stegen, och den som går igenom hela flödet i ett svep ser dem aldrig.** Skriven 2026-10-20, efter att jag förklarade en känd bugg för avhjälpt därför att vägen jag körde fungerade.

Fallet var det gamla grupperingsflödet: posten skapades med tomt namn, eftersom namnet sattes av första frågan i nästa steg. Jag körde båda stegen efter varandra, fick ett namn, och drog slutsatsen att posten var rättad. Agenten läste koden och hittade **fyra nåbara ställen** där det tomma namnet skrevs ut rakt av: projektlistan, kvittots sida (*"Hör till "* och sedan ingenting), valen *Koppla till projekt* och *Dela upp*, och *Återstår* i underlaget.

**Det var inte ett hörn, det var normalfallet.** Flödet bjöd självt in till att avbryta mitt i, och visade sedan det tillståndet fel. Flödet finns inte längre; regeln gäller varje flerstegsflöde som ersätter det.

**Regeln: att ha kört vägen igenom säger ingenting om vad som syns halvvägs.** Den som prövar ett flerstegsflöde ska stanna mitt i och se sig omkring — och den som skriver prompten ska be om en läsning av *var ett halvfärdigt tillstånd visas*, inte bara om steget fungerar.

### En lista som ska vara komplett får inte hållas för hand

**Skriven 2026-11-13.** Åtkomsttestet prövar att varje väg vägrar röra en annan bostads rader. Det hade 65 fall för genomgången och inga för de nya vägarna, eftersom listan skrivs för hand.

**Här stod först att de nya actionerna "stod utan medlemskapsprov", och det var fel.** Agenten rättade det: alla anropar `kravBostad()` och filtrerar på `bostad_id`, och tre av dem hade egna prov mot en annan bostads kvitto. Det som saknades var deras poster i det test vars hela värde är att det är heltäckande. **Ingenting i appen var öppet** — och felet var ändå allvarligt, eftersom ett heltäckande prov som inte är heltäckande används som skäl att inte titta.

**Det verkliga beviset kom i nästa omgång.** När uppräkningen gjordes ur koden hittades **nio vägar som aldrig stått i listan**, alla äldre än omläggningen: `sparaKopeskillingen`, `sparaAndelen`, `bekraftaAndel`, `sparaSammaDel`, `visaInbjudanAction` — som lämnar ut inbjudningslänken — och fem sidor. Den handskrivna listan hade alltså varit ofullständig i veckor utan att någon märkte det.

**Ett test vars värde är att det är komplett ska räkna upp sitt underlag ur koden, inte ur en fil någon minns att uppdatera.** Rutter, server-actions och sidor går att hitta. En lista som växer för hand är en lista som är inaktuell i det ögonblick någon bygger nästa sak, och den är farligast när den ser heltäckande ut.

**Det är samma regel som redan gäller inställningarnas *Inte angiven*** — *kriteriet är härlett, inte en lista att hålla i synk* — nu tillämpad på ett test i stället för på ett gränssnitt. Varje gång ett krav gäller *alla* av något, är den handskrivna uppräkningen felet.

**Och det gäller också en regel som räknar upp platser.** 2026-11-17: `docs/design.md` namngav tre skärmar där anteckningen är radens huvudtext, och tvåradstestet mätte två av dem. Ingen av listorna var fel; de hade bara glidit isär. **Räknar en regel upp N ställen, pröva alla N** — och säg vilka när du rapporterar, så att glidningen syns nästa gång.

**Och att något prövas ska visas.** Agenten tog bort bostadsvillkoret med flit i tre av de nya fallen; 2, 10 och 5 fall föll.

**Uppräkningen ur koden har betalat sig.** 2026-11-19 delades projektsidan i tre, med två nya serverfunktioner och två nya sidor — och åtkomsttestet föll på alla fyra **innan** någon skrivit ett prov för dem. En handskriven lista hade varit tyst, och fyra nya vägar hade gått i produktion utan medlemskapsprov.

**Men regeln har en gräns, och den ska stå skriven.** Agenten erbjöd 2026-11-19 ett likadant test för varje *Avbryt* i appen. Svaret var nej, och skälet är det som avgör i alla sådana fall: **uppräkningen är värd sitt pris när bristen är osynlig och dyr.** En väg utan medlemskapsprov visar en bostads kvitton under en annan bostads adress och ser riktig ut. En *Avbryt* som landar fel syns för den första som går skärmen, och kostar en förlorad plats i en lista.

**Där bristen är synlig räcker regeln, och testet blir en skatt** — det måste röras vid varje ny skärm och säger oftast bara det uppenbara. Fråga alltså inte *gäller kravet alla?* utan **vad kostar det att missa en, och hur länge hinner felet leva?**

**Och billigast av allt är när typsystemet bär uppräkningen.** 2026-11-20 krävde agenten att varje knappkod utom en måste ha en grupp, så att en ny kod utan grupp inte går att bygga. **Då hinner felet aldrig existera** — det finns inget utfall att läsa, ingen lista att hålla i synk och inget test att röra vid nästa ändring. **Fråga därför om kravet går att uttrycka i en typ innan du skriver ett prov för det.**

**Automatiken säger att något saknas; den skriver inte provet.** Ett medlemskapsprov behöver ett anrop med ett främmande id och ett väntat avslag för just den vägen, och det går inte att läsa ur en signatur. Uppräkningen ur koden faller därför med besked när en väg varken är prövad eller undantagen — och **varje undantag bär ett skrivet skäl.** Att ingen hann skriva ett prov är inget skäl.

**Jag bröt den här regeln dagen efter att jag skrev den.** Agenten skrev att posterna saknades i testet; jag skrev att koden saknade skydd. Det är *En mening i en rapport är inte en avläsning av koden*, en dag gammal, och jag var den som bröt den. Ett fel som upprepas snabbt är inte otur, det är en vana — och vanan är att läsa en rapport som en starkare historia än den berättar.

### En odefinierad variabel ger inget fel, den ärver något rimligt

**Skriven 2026-11-17.** Bilagemärkets snedstreck ligger ovanpå ett bredare streck som ska ha radens bakgrundsfärg, hämtad ur en CSS-variabel. Projektsidans kort satte bakgrundsfärgen men aldrig variabeln, så strecket ritades i märkets egen ton — en tjock tegelröd bom i stället för ett tunt snedstreck, på en sida vi tittat på i dagar.

**CSS klagar inte på en variabel som saknar värde.** Den ärver, eller faller tillbaka på något initialt, och resultatet renderas. Felet ser därför ut som ett designval, inte som ett fel — och det är den sortens fel ingen hittar genom att läsa koden, eftersom den som läser komponenten inte ser vilken behållare den hamnar i.

**En komponent som läser en variabel ställer ett krav på varje behållare den kan ligga i.** Kravet är osynligt från båda hållen: komponenten vet inte var den används, behållaren vet inte vad den måste sätta. **Sätt den därför på den gemensamma behållaren, inte per sida**, och mät färgen — inte klassnamnet, inte att elementet finns.

**Och det här hittades av en mätning som var beställd för något annat.** Uppdraget var kursiven och märket på en tredje skärm; felet låg i märket självt. Att bredda en mätning till en skärm till är billigt, och det är så här det lönar sig.

### Ett mått på text måste bevara ordgränsen

**Skriven 2026-11-13.** Två brytningar fällde inte sina tester: att kvittolistan och projektlistan säger *"klart"* gick igenom fast beteendet var brutet. Felet låg i mätningen. `textContent` fogar ihop intilliggande element utan mellanrum, så *"Allt är klart"* intill *"Lägg till kvitto"* blev `klartLägg`, och ett mönster med ordgräns hittade ingenting. **Ett test som läser texten så kan aldrig falla, och det ser grönt ut för alltid.**

Mätningen läser nu nod för nod, med ett eget prov för att läsningen bevarar ordgränsen — ett mått på ett mått, och det är befogat just här, eftersom felet är osynligt i utfallet.

**Och när en mätmetod visar sig trasig ska varje annat mått som använt den prövas om.** Agenten gjorde det oombedd och kunde visa att dess tidigare negativa prov söker hela fraser utan ordgränser, alltså träffar även när orden fogats ihop. **Ett fel i ett mätsätt är aldrig ett fel på ett ställe** — det är ett fel överallt där metoden använts, tills någon visat annat.

### En mening i en rapport är inte en avläsning av koden

**Skriven 2026-11-13, efter att jag skrev en regel ur en rapport och fick veta att koden gör något smalare.** Agentens mening löd *"underlaget räknas för båda svaren, och bara det som blir lika i båda visas"*. Den var sann om raderna och kolumnen *Belopp*, och osann om summorna. Jag läste den som en beskrivning av hela beteendet och skrev in den i `docs/design.md` och här.

**En regel som föds ur en rapport ska prövas mot koden innan den skrivs**, eller skrivas som ett krav i stället för som ett påstående. Skillnaden syns i tempus: *"underlaget visar"* är ett påstående om appen, *"underlaget ska visa"* är ett krav på den. Designfilen har blivit fel på just det sättet förr — sex påståenden om appen som inte stämde, i en enda genomgång.

**En kommentar i koden är också ett påstående, och den ruttnar som alla andra.** 2026-11-20 mättes två kommentarer mot verkligheten: en sa att ett återupptaget utkast *"visar da sina sparade varden direkt"* — fälten var tomma — och en sa att analysen körs om *"om falten ar tomma"*, när villkoret i själva verket var om bilagan var omarkerad. **Båda hade lästs av en människa och trotts.** En kommentar som beskriver ett beteende ska prövas när beteendet prövas, annars är den en regel ingen vaktar.

**Och det gäller också en mening i din egen förra rapport.** 2026-11-19 inledde agenten en omgång med att rätta sitt eget förbehåll från dagen innan: provet den sagt öppnar kvittots ändringsläge öppnar i själva verket projektets redigeringssida, och förbehållet var alltså fel. **Ett påstående som förts vidare från en tidigare rapport är lika oläst som ett som förts vidare från någon annan** — och det egna är det man minst av allt tänker kontrollera.

**Det här är samma familj som *Ett tal som förts vidare är inte mätt***, med en mening i stället för ett tal. Och botemedlet är detsamma: fråga vad som faktiskt mättes, eller mät själv.

**Agenten som rättar berömmet gör det dyraste och nyttigaste den kan göra.** Den här rättelsen kom oombedd, mot sitt eget intresse, och den räddade en regel från att bli en lögn om produkten.

### Ett okänt svar döljer bara det det ändrar

**Skriven 2026-11-13, efter agentens lösning på underlaget utan bostadsfrågor.** Ett obesvarat ja/nej som går in i beräkningen frestar till två fel: gissa det vanligaste svaret, eller hålla tillbaka hela resultatet. Det första ger ett osant tal, det andra döljer tal som är sanna oavsett svaret.

**Deklarationsvyn följer inte längre den här regeln**, sedan 2026-12-03: en deklaration visar inga belopp förrän dess obligatoriska frågor är besvarade (se *Deklarationerna*). Regeln gäller fortfarande beräkningar som körs utan en deklaration att vänta på, till exempel beskedet när ett värde ändrar vilka kvitton som räknas.

**Räkna i stället en gång per möjligt svar, och visa det som blir lika.** Ett år som passerar tröskeln med båda svaren passerar den. Ett tal som skiljer sig hålls tillbaka och märks som väntande. Det kräver att beräkningen går att köra flera gånger utan sidoeffekter, vilket den ska kunna ändå.

**Regeln gäller varje indata med ett litet antal möjliga värden**, inte bara bostadsfrågorna. Är antalet kombinationer stort gäller den inte — då är det hela resultatet som väntar.

**Och ett sådant test måste först visa att svaret spelar roll.** Att två körningar ger samma tal bevisar ingenting om svaret inte kunde ha ändrat dem. Agenten visade 3 000 kr mot 0 kr i sitt fall innan likheten fick betyda något — det är samma regel som *En mätning som inte kan falla mäter ingenting*, tillämpad på ett värde i stället för på ett beteende.

### Lika tidsstämplar är ingen ordning

**Skriven 2026-11-13.** Hela sviten föll en gång på tvåradstestet. Orsaken: testdata skapade sju kvitton med samma tidsstämpel, översikten visar sex, och **vilket kvitto som föll bort avgjordes av slumpen**. Agenten framkallade felet med flit — när den korta anteckningen råkar vara äldst faller testet två av två gånger — och rättade det med en egen, äldre tidsstämpel.

**En lista som sorteras på ett värde där flera rader är lika har ingen bestämd ordning.** Ett test som bygger på vilken rad som hamnar först är då en slantsingling som ser ut som ett påstående, och den faller en gång av sju eller en gång av femtio — alltså precis sällan nog för att läras bort som flakighet.

**Testdata får därför aldrig vara lika i det fält som avgör ordningen.** Det gäller tidsstämplar, datum och belopp lika mycket, och det gäller också produktionskoden: sorteras något på ett fält som kan vara lika, ska en andra nyckel avgöra.

### Ett tal i en lydelse är ett påstående om beräkningen

**Skriven 2026-11-18.** Jag skrev en hjälptext som bad användaren jämföra mot *"projektets 49 225 kr"* — beloppet efter ROT — medan beräkningens fördelning utgår från bruttot. Agenten såg motsägelsen och frågade innan den byggde. Hade den byggt det jag skrev hade varje projekt med ROT fått sin merkostnad reducerad två gånger.

**En lydelse som namnger ett tal väljer en bas**, och basen måste vara densamma som beräkningens. Texten lär användaren en modell; är modellen en annan än kodens blir svaret fel även när hon svarar rätt.

**Därför: slå upp vilket tal domänen använder innan lydelsen skrivs, inte efter.** Det räcker inte att talet finns på skärmen någonstans — ett projekt kan ha tre riktiga belopp (brutto, efter ROT, efter privat del), och bara ett av dem är det frågan handlar om.

**Och när två av dem syns samtidigt ska texten säga varför de skiljer sig.** Två tal om samma projekt utan förklaring läses som ett fel i appen.

### En lydelse som ska vaktas står i regelfilen

**Skriven 2026-11-13.** Jag skrev en lydelse i en prompt och inte i `docs/design.md`. Agenten byggde den, märkte att inget test kunde läsa den därifrån, och lade den som en konstant — och sa till.

**En lydelse som bara står i en prompt kan inte vaktas.** Prompten är borta när nästa omgång börjar; filen är kvar. Det är samma regel som att en regel som bara finns i en prompt inte finns, och den gäller ord för ord lika mycket som den gäller beslut.

**Och det är prompten som är felet, inte konstanten.** Agenten gjorde rätt som byggde det den fick och sa var hålet satt. Lydelsen flyttar till filen, inte till nästa prompt.

**Den står dessutom på ett enda ställe i filen.** Tillagt 2026-11-21: privatfrågans hjälptext stod ordagrant på tre ställen i `docs/` — ett där regeln bor och två avskrifter. Jag ändrade den där regeln bor, och **de två avskrifterna blev tysta motsägelser i samma ögonblick.** Agenten hittade dem och rörde dem inte, eftersom `docs/` inte är dess.

**Ett prov kan bara läsa ett ställe.** Står lydelsen på tre vaktas en av dem, och de andra två ser ut som regler men är minnen av en. **Den som behöver nämna texten någon annanstans hänvisar till var den står, och skriver inte av den** — samma skäl som att en regel aldrig definieras som *"samma som X"*.

### Ett datum utan sin tidszon är inte en dag

**Skriven 2026-11-23, och den är tvillingen till *ett avläst tal utan sin bas*.** Agenten läste i koden att *dagens datum* räknas i UTC, i både webbläsaren och på servern. **Följden: mellan midnatt och 01:00 svensk tid — 02:00 på sommaren — får den som skriver in dagens datum höra att det ligger i framtiden.** Både vid försäljningen och för tillträdet.

**Det är inte en glidning mellan två kopior.** Båda sidorna har samma fel, så de är överens — om fel dag. **Två ställen som gör samma fel ser ut som en bekräftelse och är en upprepning.**

**Regeln:** ett datum i den här appen är en **dag i en svensk kalender**, aldrig ett ögonblick. Köpekontraktets datum, kvittodatum, försäljningsdag och gränsen *idag* hör alla till `Europe/Stockholm`. **Räknas *idag* i UTC flyttas dygnsgränsen en eller två timmar in i natten**, och appen avvisar ett sant datum precis när hon skrivit det.

**Och felet är osynligt för oss.** Ingen av oss sitter och lägger in kvitton 00:30, så det kan bara hittas genom läsning eller genom att ställa klockan. **Ett fel som bara finns under en timme om dygnet blir aldrig rapporterat — det blir en person som ger upp.**

### Ett besked som bara bärs av en färg finns inte

**Skriven 2026-11-24, uppmätt i produktionen.** Vid inbjudan: din andel 50, den inbjudnas 60. Summan blir **110 %**, talet blir rött och fältet får röd ram — **och det är allt.** Ingen mening som säger vad som är fel, inget `aria-invalid` på fältet, ingen `role=alert`, och knappen *Skapa inbjudan* är inte avstängd.

**Alltså bärs hela beskedet av en nyans.** Den som inte ser röd, den som lyssnar på sidan, och den som tittar i starkt solljus på en telefon får ingenting alls. **Och ett besked ingen får är ett besked som inte finns.**

**Regeln är densamma som `docs/design.md` redan har för bilagemärket — *formen bär betydelsen, färgen förstärker den*** — och den gäller varje tillstånd, inte bara ett märke: **ett fel säger i ord vad som är fel**, fältet märks så att en uppläsare hör det, och **en spärr som ska stoppa något stoppar det**.

**Att knappen är tänd är den allvarligaste halvan.** Antingen är 110 % tillåtet, och då är färgen en lögn — eller så är det inte, och då är en tänd knapp ett löfte som bryts efter trycket.

**Och här hade jag fel om följden, vilket hör till regeln.** Jag skrev att 110 % ger någon ett **för stort** underlag. Agenten mätte med spärren borttagen: talet blåses **inte** upp — båda ser hela bostadens belopp, utan *Förs till*. **Skadan är ett underlag ingen kan använda, inte ett uppblåst yrkande.** Servern vägrade dessutom hela tiden; det som saknades var att beskedet nådde fram före trycket.

**Att jag gissade följden och skrev den som mätt är samma fel som regeln handlar om**, en våning upp: ett påstående utan sin grund. **Säg vad som är mätt och vad som är slutsats, också när slutsatsen låter självklar.**

### Ett prov som läser ett dokument ska falla högt när dokumentet ändras

**Skriven 2026-11-24, och felet var mitt.** Jag döpte om rubriken *De nio åtgärderna* till *De tio* i `docs/verifieringen.md`. Provets tolkare letade efter *De nio*, hittade ingenting, och **filen samlade in noll prov.** Alla 72 försvann på en gång — inte som röda, utan som icke-existerande.

**Det är den värsta formen av fel som finns i en svit.** En röd rad syns; en fil som inte längre finns syns inte. Sviten var fortfarande nästan grön, och det enda som avslöjade det var att någon tittade på antalet.

**Regeln:** ett prov som hämtar sin sanning ur en fil ska **kasta med namn** när filen inte går att läsa, aldrig tiga. Efter lagningen ger en trasig rubrik **elva namngivna röda prov** i stället för en försvunnen fil.

**Och det gäller varje sådant prov vi har** — lydelserna, facit, sammanställningens texter. De är alla byggda på att jag inte ändrar en rubrik, och **jag ändrar rubriker.**

### Ett fält som ändrar vilka kvitton som räknas ska säga vad det kostar

**Skriven 2026-11-25, uppmätt av agenten.** Tillträdesdatumet flyttades två månader framåt. **Sparandet svarade `{}`, inställningssidan visade det nya datumet, och ingenting annat hände** — men sida 1 gick från 16 000 till 10 000 kr.

**Och det tal som försvann var inte kvittots.** Kvittot som hamnade utanför innehavet var på **2 000 kr**. De andra 4 000 föll därför att året då blev 4 000 kr totalt och **tröskeln vände.** Skillnaden var alltså tre gånger beloppet på det kvitto hon flyttade gränsen förbi.

**Det är regelns kärna: följden går inte att läsa ur ändringen.** Hon flyttar ett datum två månader och tror sig rätta en uppgift. **En summa som ingen nämner har ändrats med en sjättedel.**

**Fyra värden gör det, och inget av dem säger något:** tillträdesdatum, försäljningsdatum, upplåtelseform (som dessutom nollställer bostadsfrågorna) och *första ägaren*. **Tre är mätta, det fjärde läst.**

**Beskedet är byggt** (`src/lib/underlagsbesked.ts`, commit b4279f2), och de fyra värdena säger nu vad de kostar. Stycket ovan beskriver läget när regeln skrevs.

**Beskedet säger vad kvittona är värda, inte vad avdraget blir.** Beslutat av Kristoffer 2026-12-04, efter frågan om att beskedet visade *"Sida 1 blir … kr"* också före försäljningen – ett avdragsbelopp, som *Deklarationerna* säger att appen inte visar då. Hans ord: ändringen *"påverkar kvitton som motsvarar 2500 kr"*, med en förklaring till varför, och inte mer än så. Raden *Sida 1 blir …* är borttagen, före och efter försäljningen.

**Regeln:** ett värde som ändrar **vilka** kvitton som räknas — inte bara hur de räknas — säger vad ändringen gör med underlaget **innan den sparas**.

**Tre krav på det beskedet:**

1. **Talet är det som slutar eller börjar räknas med**, i kronor ur kvittona: radernas belopp efter avräkningarna, tidsgränserna och tröskeln – steg 1–4 i *Beräkningen* – men före skickfaktorn och ägarandelen. Det är inget avdragsbelopp, och det är samma tal före och efter försäljningen. **Det är aldrig bara de flyttade kvittonas summa:** vänder tröskeln ett år räknas hela årets belopp med, eftersom det är det som faller. I fallet ovan är talet 6 000 kr, inte 2 000. Sjunker något och växer något annat i samma ändring sägs båda, var för sig – en nettosumma kan dölja båda riktningarna
2. **Det sägs åt båda hållen, och med sitt skäl.** Ett underlag som **växer** av en ändring är den farliga riktningen i en deklaration — samma riktning som ROT-felet och momsfelet. Skälet är en kort mening om varför: kvitton utanför innehavet, ett år under gränsen, femårsfönstret, den bakre gränsen eller svaret om nybyggd bostad. Lydelserna står i `docs/design.md`
3. **Ändringen stoppas aldrig.** Hon får rätta sitt tillträdesdatum. Beskedet finns för att hon ska se priset, inte för att vi ska tvivla på henne

**Och det här är vad vår egen förbättring kostade.** Sedan *Preliminärt* smalnade ser det nya, lägre talet **färdigt** ut. Regeln var rätt och följden är verklig: **när en skärm slutar varna måste ögonblicket före den göra det.**

### Att radera ett spann är en ersättning med ett annat namn

**Skriven 2026-11-25, och jag gjorde det samma dag jag skrev regeln om `sed`.** Jag bytte ett stycke i `docs/design.md` genom att leta upp dess början och radera fram till nästa rubrik. **Mellan dem låg 52 rader jag inte läste** — merkostnadsfrågans båda hjälptexter, upplysningens två lydelser, regeln om ÅÄÖ, och tre regler till. De försvann.

**Sju prov i fyra filer föll**, alla på lydelser de läser ur filen, och agenten stannade med rätta.

**Felet är detsamma som `sed` över hela trädet, i liten skala:** jag angav var det skulle börja och litade på att slutet låg där jag trodde. **Ett spann definierat av *nästa rubrik* är inte ett spann jag läst.**

**Regeln: ersätt det du kan citera, inte det som råkar ligga mellan två märken.** Och ska ett spann ändå bort, **skriv ut vad som låg i det** innan det raderas — om uppräkningen är svår att göra är det beviset för att spannet är fel.

**Och det som är borta hämtas från den som har bytena, inte ur mitt minne.** Lydelser som prov läser kan inte skrivas om på nytt ungefär rätt; det är samma fel som att mäta en kopia.

### En ersättning över hela trädet vet inte vad den ändrar

**Skriven 2026-11-25.** Agenten bytte datumstämplar i sina **egna kommentarer** med en `sed` över hela `src` och `tester`. Samma mönster träffade **morgondagens datum i en tabell i två tidszonsprov**, och 19 prov föll. Filerna återställdes ur senaste commit och `docs/` rördes inte.

**Felet är inte mönstret utan räckvidden.** En ersättning som får gå över allt frågar aldrig vad en träff betyder — den ser en sträng, inte en kommentar eller ett testdatum. **Och den sortens ändring är osynlig i efterhand**: den ser ut som avsiktlig redigering i varje fil den rört.

**Alltså: begränsa vägen innan mönstret.** Ändra i de filer som ska ändras, räkna upp träffarna först, och **läs varje träff** när mönstret är ett datum, ett belopp eller något annat som också är data. Det här gick bra därför att sviten var röd direkt. **Hade mönstret träffat ett tal i `docs/verifieringen.md` hade det varit facit som tyst flyttade sig.**

### En prompt som säger emot en regel här är prompten som har fel

**Skriven 2026-11-25, efter att agenten vägrade bygga det jag bad om.** Jag skrev i `docs/design.md` att merkostnadens spärr ska räknas på de kvitton som faktiskt ger avdrag. **Agenten byggde det inte, och citerade regeln *Kostnader som faller bort senare får ändå sin del*** — som säger motsatsen, med skälet utskrivet.

**Den hade rätt, och talen hade gått åt det farliga hållet.** En merkostnad på 11 000 kr hade med min ändring hamnat helt på det kvitto som ingår i stället för att fördelas, alltså ett större avdrag på samma utgift. **Precis vad regeln finns för att hindra.**

**Regeln: står en ny instruktion mot en skriven regel vinner regeln, och agenten stannar.** Den gissar inte vilken av oss som menade vad, och den bygger inte det nyare bara för att det är nyare. **Den säger vilken regel som krockar och väntar.**

**Och den som skrev prompten ska ändra regeln först, med skäl och datum, eller ta tillbaka prompten.** Jag tog tillbaka den. En regel som rivs i förbigående av en mening i en prompt är ingen regel — det är ett påstående som råkade vara äldst.

**Tredje gången den här veckan som min instruktion var fel och vägran var rätt.** De andra två var lydelsen som inte fanns i filen och följden jag gissade och skrev som mätt. **Mönstret är att jag har fel när jag skriver snabbt om något jag just mätt** — mätningen känns som förståelse, och är det inte.

### En mätning av en kopia är inte en mätning

**Skriven 2026-11-25, och felet var mitt.** Jag ville veta hur bred en textsats är, skapade en dold `<span>` med samma typsnitt och mätte den: **241 px**, för brett för raden. Jag skrev in slutsatsen i `docs/design.md` som skäl för ett beslut.

**Agenten mätte elementet på sidan i stället, och fick 190 px.** Satsen rymdes. **Premissen jag byggt skälet på fanns inte.**

**En kopia bär inte allt originalet bär.** Typsnittet följde med; tabulära siffror, bokstavsavstånd, ärvda regler och den plats elementet står på gjorde det inte. Och jag kan inte räkna upp vad jag missade — **det är just det som är poängen med att mäta saken själv.**

**Regeln: mät det som renderas, på den plats det står.** Behövs en kopia för att komma åt något, säg att det är en kopia, och låt den aldrig ensam bära ett beslut.

**Och *på den plats det står* bär mer än det låter.** Agenten mätte om: satsen är 190 px och rinner aldrig ut — men hopbunden trycker den **knappen bredvid** 49 px åt höger, ut ur kortet och ut ur skärmen vid 320 px. **Det som gick sönder var inte texten utan grannen.** Jag hade alltså fel om både talet och felet.

**Ett hårt mellanslag vägs mot vad det tränger undan**, inte bara mot om texten får plats. En sats som håller ihop tar sin bredd från något annat på raden.

**Och ett tal som blivit ett skäl i en regelfil ska vara märkt med hur det togs fram.** Mitt 241 stod där som ett faktum. Hade det stått *"uppmätt i en fristående span"* hade nästa läsare vetat vad som var värt att pröva om.

### Fokus och fel får aldrig dela färg

**Skriven 2026-11-24, ur agentens uppräkning.** Fälten får en orange ring när de har **fokus**, i samma ton som feltexterna, och har **ingen egen stil för ogiltigt**. Alltså ser ett markerat fält felaktigt ut, och ett felaktigt fält ser markerat ut.

**Jag gick själv på det**, och det är beviset som räknas: jag rapporterade *"röd ram"* som en del av 110 %-fyndet och såg samma ram vid 100 %, där ingenting var fel. **Den som tittar noga och ändå inte kan skilja dem åt har hittat en tvetydighet, inte en nyans.**

**Fokus säger *här står du*. Ett fel säger *det här går inte.*** Den ena följer markören och påstår ingenting om innehållet; den andra är en bedömning av det hon skrivit. Samma ton gör den ena till brus och den andra till en falsk varning — och **ett ogiltigt fält behöver en egen stil som syns samtidigt med fokus**, eftersom hon oftast står i fältet som är fel.

### Det ska finnas ett sätt att fråga vilken dag det är

**Skriven 2026-11-23, efter lagningen.** `idagISverige()` räknar dagen i `Europe/Stockholm` oavsett maskinens zon, och de fem gränserna mot *idag* använder den. **Men faran som blev kvar är större än de fem ställena:** `isoDatum` används både för **sparade** datum, där UTC är rätt eftersom de lagras som midnatt UTC, och för **nu**, där det är fel.

**En funktion som svarar på två frågor blir förr eller senare ställd den andra.** Det är samma släkte som *ett avläst tal utan sin bas*: inget i anropet säger vilken av de två betydelserna man bad om, så den som skriver `isoDatum(new Date())` får ett svar som ser rätt ut och är fel en timme om dygnet.

**Regeln är därför inte *använd rätt funktion*, utan *gör den felaktiga oåtkomlig*.** Att formatera ett sparat datum och att fråga vilken dag det är i dag är två olika saker och ska ha två namn, där det ena inte går att råka skriva. **Det är samma princip som att ett misstag som upprepas rättas i kommandot och inte i uppmärksamheten** — en regel som kräver att man minns vilken variant som gäller kommer att missas.

**Och en brytning som bara fäller ett av två skydd ska sägas.** Agenten tog bort den undre gränsen ur försäljningens datumfält; bara provet för meddelandet medan hon skriver föll, eftersom formuläret ändå stoppas vid sändningen. **Då är det inte skyddet som är mätt, utan det ena av två** — och nästa gång någon tar bort det andra ser det ut som att allt fortfarande håller.

### En brytning som inte fäller något är ett resultat, inte en tystnad

**Skriven 2026-11-23.** `npm run prova` kräver att varje namngiven fil verkligen körde minst ett prov, och med `--fa-falla` blir exitkoden noll **bara om något föll**. En brytning som inte fäller något blir därmed ett fel med egen text i stället för en rad i en rapport som ingen granskar.

**Det är den rätta formen på regeln om upprepade misstag.** Skalfelet med två filnamn i ett argument kom tillbaka tre gånger, varje gång fångat av vaksamhet. **Fjärde gången fångas det av kommandot**, som frågar rakt ut om det är två filnamn i ett argument och stannar.

### Ett mått i en regel är ett påstående som ingen mätt

**Skriven 2026-11-22.** `docs/design.md` sa att mellanrummet upp till rubriken *Så fungerar det* ska vara *"ungefär dubbelt så stort"* som mellanrummet mellan raderna. Agenten mätte i Chrome med appens riktiga stilmall: **32 px mot 6 px**, alltså drygt fem gånger — och samma tal före ändringen. **Måttet hade aldrig stämt, och skärmen hade hela tiden sett rätt ut.**

**Det är så ett omätt tal beter sig:** det ligger stilla i filen tills någon mäter det, och i det ögonblicket anklagar det fungerande kod. Kostnaden är inte pixlarna, det är att den som mäter får välja mellan att ändra en skärm som är bra och att misstro filen.

**Skälet åldras inte, talet gör det.** *Rubriken får inte läsas som knappens underrubrik* är sant oavsett typsnitt, radhöjd och skärmbredd. *Dubbelt så stort* är sant bara för de värden som rådde när någon gissade det. **Skriv skälet som regeln och talet som en mätning med datum** — då vet nästa läsare att talet beskriver och inte kräver.

**Och ett tal som verkligen ska vara ett krav måste vaktas av ett prov.** Går det inte att vakta hör det inte hemma som ett krav. Det är samma regel som att en lydelse som ska vaktas står i regelfilen.

### Ett prov som jämför hela objektet mäter dess form, inte sitt påstående

**Skriven 2026-11-21, efter samma röda körning två omgångar i rad.** Förra omgången saknade två prov det nya fältet `rot_avrakning_oklar`; den här föll `dokumentavlasning-kordes-inte` på att det saknade `svar: null`. Båda gångerna var koden rätt och provet rött.

**Provet heter något och påstår något annat.** *Avläsningen kördes inte* är ett påstående om en sak; en likhet mot hela objektet är ett påstående om varenda fält det råkar ha den dagen. **Det faller alltså varje gång objektet växer, och aldrig av det skäl namnet lovar.**

**Och den sortens rött är dyrt på ett särskilt sätt:** det ser ut som ett fynd, det utreds som ett fynd, och det är bokföring. Det är samma släkte som *ett rött utfall är ett påstående om maskinen* — ett rött som inte handlar om koden.

**Alltså: pröva det provet heter.** Behövs en exakt jämförelse för att fånga ett oväntat extrafält ska det vara ett eget prov som säger just det, med ett namn som gör det förväntat att det faller när objektet ändras.

### Ett dolt element är dolt först när appens riktiga CSS mäter det

**Skriven 2026-11-19.** I Tailwind 3 vinner klassen `flex` över attributet `hidden`: `display: flex` i ett stilark slår `display: none` från webbläsarens egen stilmall. En layoutklass på ett dolt skal gör alltså det dolda synligt — i projektflödet hade namnet och delen av bostaden stått kvar i alla tre stegen.

**Varken jsdom eller en sida utan stilark kan se det.** Båda läser attributet och rapporterar *dolt*, eftersom ingen av dem tillämpar CSS:en som upphäver det. Ett prov av synlighet som körs utan appens riktiga stilark prövar alltså att attributet är satt, inte att elementet är dolt — och de två är inte samma sak så fort ett stilark finns.

**Synlighet mäts därför i webbläsaren, med appens byggda CSS.** Agenten såg risken innan den fanns i koden, införde felet med flit, och visade att mätningen faller på steg 2 och 3. Inget befintligt prov märkte något.

**Det är samma familj som *En klass är inte en layout*, men åt andra hållet:** där var klassnamnet ett för svagt bevis för en layout, här är attributet ett för svagt bevis för frånvaro. **Det som avgör är kaskaden, och den finns bara i en riktig webbläsare.**

### Ett simulerat klick är inte ett tryck

**Skriven 2026-11-16, efter det dyraste testhålet hittills.** Projektflödets steg fyra hoppades över i produktionen i flera veckor medan testerna var gröna. Orsaken satt i mätsättet: `element.click()` i jsdom kör skriptet vidare utan att lämna över till webbläsaren, så Reacts uppdatering skjuts upp och hinner inte ändra knappen innan dess förvalda handling körs. Vid ett **riktigt** musklick sker det omvända — uppdateringen körs mellan klicklyssnaren och den förvalda handlingen, och då var knappen redan en annan.

**Ett simulerat klick prövar vad koden gör, inte vad webbläsaren gör med den.** Varje fel som handlar om *ordning* — vad som hinner ändras mellan ett tryck och dess följd, vad som hinner renderas om, vad som hinner skickas — är osynligt för det. Testet går igenom för alltid, vilket är värre än att det fattas.

**Ett flöde med flera steg där en knapp byter roll prövas med riktiga klick i en riktig webbläsare.** Inte hela sviten, men flödet. Agenten byggde provet, såg det falla med *"steg 4: 4 av 4 · skickat 1"* före rättelsen och gå igenom tre av tre efter.

**Det här är samma familj som *Bredd är inte inmatningssätt* och *En klass är inte en layout*:** ett mått som liknar verkligheten tillräckligt för att kännas som den, och som saknar just den egenskap felet bor i.

### Två kontroller på samma plats i trädet är samma kontroll

**Skriven 2026-11-16, orsaken till felet ovan.** *Nästa* och *Spara* stod på samma position i komponentträdet utan egna nycklar. React återanvände då samma `<button>` och bytte bara dess `type` från `button` till `submit` — en knapp som bytte roll mitt i ett tryck, i stället för två knappar.

**Två kontroller som gör olika saker får egna nycklar**, också när bara den ena syns åt gången. Villkorad rendering på samma plats är den vanligaste formen, och den ser oskyldig ut i koden.

**Och en brytning måste träffa villkoret.** Att ta bort *en* av de två nycklarna fäller inget test, och ska inte göra det: olika nycklar — även "nasta" mot ingen alls — ger fortfarande två knappar. Felet uppstår bara när båda saknas. Agenten konstaterade det i stället för att tvinga fram ett fall, vilket är rätt: **en brytning som inte fäller något är ibland ett riktigt svar om villkoret, inte ett hål i provet.**

### En mätning som inte kan falla mäter ingenting

**Skriven 2026-11-13.** Agenten bröt varje nytt beteende med flit, som regeln ovan kräver, och två av brytningarna fällde inte sitt test. Båda gångerna låg felet i mätningen, inte i koden: den ena prövade tvåradsklippning på en anteckning som behövde tre rader redan utan klippning, den andra mätte en ikryssad ruta vars ikryssade läge aldrig nådde webbläsaren.

**Ett test som inte faller när beteendet bryts är inte ett grönt test, det är ett oskrivet test.** Och det syns bara på ett sätt: genom att bryta beteendet med flit och se testet falla. Att det passerar säger ingenting alls.

**Och ser något fel ut medan regeln är uppfylld, är det regelns referenspunkt som är fel.** Skriven 2026-11-20: jag skrev att en knapp skulle ha *"minst samma luft ovanför sig som en grupprubrik har"*, och agenten visade att den redan hade det och ändå såg ut att höra till gruppen — ett prov av regeln hade gått igenom på koden som såg fel ut. **Måttet jämförde med fel sak**, inte med för lite marginal. Fråga då inte *hur mycket mer?* utan **mot vad mäter jag?**

**Förutsättningen prövas före slutsatsen.** En mätning av att något klipps kräver ett fall som utan klippning skulle svämma över. En mätning av ett tillstånd kräver att tillståndet verkligen är satt där mätningen läser. Går förutsättningen inte att visa är mätningen en tautologi med extra steg.

**Ett negativt utfall är ett resultat — men bara om felet gick att framkalla.** *"Jag letade och hittade inget"* är värdelöst i sig; *"jag bröt villkoret, felet uppstod, jag lagade brytningen och felet var borta"* är ett svar. 2026-11-17 letade agenten efter en söm i bilagemärket vid hovring, hittade ingen, och visade först att sömmen gick att framkalla på alla tre skärmarna. Först då betydde nollresultatet något. **Be om den demonstrationen varje gång svaret är att inget fel finns.**

**Ett prov ärver allt som inte uttryckligen nollställs.** Skriven 2026-11-20. `vi.clearAllMocks()` tömmer anropslistan men **behåller implementationerna**, så ett `beforeEach` inuti ett `describe`-block som sätter ett returvärde läcker in i varje senare block i filen. Utfallet blir att proven går igenom i sin ordning och faller när de körs ensamma — och ett av dem byggde dessutom på att det ärvda värdet råkade vara just *"bostadsratt"*.

**Sätt förutsättningen där provet står**, inte i ett block bredvid, och ställ frågan *vad gäller här som jag inte skrev?* Filen i fallet ovan heter `installningar-kort-isolerade` och var inte isolerad.

**Ett villkorat beteende prövas från båda hållen, annars kan provet inte veta vad som bar utfallet.** Provet i fallet ovan hette *"med första ägaren ja"* men prövade i själva verket att svaret skrivs **för en bostadsrätt** — och bostadsrätten var ärvd, så namnet och ämnet var två olika saker. Agenten gav det ett eget värde, skrev ett motprov för fastighet, och visade att båda faller när värdet byts. **Först då säger paret vad villkoret är.**

**Ordningsberoenden letar man efter med blandad ordning, och metoden valideras på ett känt fall.** Agenten körde fyra misstänkta filer med `--sequence.shuffle` i trettiosex frön utan att något föll — och visade först att den **orättade** filen föll i ett frö av sex. Utan den valideringen hade trettiosex gröna körningar varit trettiosex körningar av ingenting. **Säg alltid både hur många frön och att metoden kan fånga felet**, och säg att det är en indikation och inte ett bevis.

**Och när en riggs förutsättning faller före provet säger utfallet fel sak.** 2026-11-19 bröt agenten anteckningen på en skärm med flit. Riggen kräver att varje sida har en anteckning, så hela filen blev röd och dess sjutton prov redovisades som **överhoppade** — felet syntes, men inte i det prov som heter som regeln. Den som läser utfallet nästa gång lagar riggen och inte beteendet. **En förutsättning som kan brytas av det beteende den förbereder ska säga vad den prövade**, eller prövas efter det.

**Och ett test kan bli tomt långt efter att det skrevs, utan att någon rör det.** Skriven 2026-11-16. När korten doldes på en startskärm utan kvitton blev tre tester som kräver *"inget kort"* sanna av fel skäl — de prövade inte längre kortets villkor utan bara att skärmen saknade kvitton. Agenten misstänkte det själv, hämtade den förra committens testfil, bröt kortet så att det alltid visades och såg de tre gå igenom. Sedan gav den dem varsitt kvitto, och samma brytning fällde dem.

**Varje gång ett villkor läggs till som gör något osynligt, blir varje test som kräver dess frånvaro misstänkt.** Ett negativt påstående — *syns inte*, *står inte där*, *kastar inte* — vilar på att det fanns en chans att det skulle synas. Tas den chansen bort någon annanstans dör testet tyst och fortsätter lysa grönt. Leta upp dem i samma omgång, och visa att de fortfarande kan falla.

**Och en spärr som inte fäller något när den bryts ensam är antingen oprövad eller överflödig — säg vilket.** Skriven 2026-11-20. Agenten byggde en spärr som hindrar ROT-raden på ett utkast, bröt den med flit, och **ingenting föll**: beloppsfunktionen ger redan noll för ett utkast, så skyddet fanns före spärren. Det är inte samma sak som ett oskrivet test, och skillnaden är hela poängen med att fråga.

**Att agenten rapporterade det självt är det rätta utfallet.** Den behöll spärren eftersom den uttrycker designregeln rakt ut och håller om beloppsfunktionen någon gång ändras — ett försvar i djupled, inte en bärande rad. Då ska det stå så: **en rad vars borttagande inte syns läses annars som bärande av nästa människa.** Och det som vaktar regeln är provet, inte raden.

### Rätt regel på fel indata ger fel tal

**Skriven 2026-11-18.** Årsreglerna var riktiga på varje ställe som räknar: årsrubriken, årssumman, tröskeln per kalenderår, femårsfönstret och exporten läser alla **betaldatumet**, utan reserv. Ändå hamnade en faktura daterad 2025-12-28 och betald 2026-01-08 på 2025 överallt — därför att **formuläret hade ett fält som hette *Datum* och skrev det till båda kolumnerna**, och avläsningen fyllde fältet med fakturans datum.

**Felet syntes aldrig i regeln, och kunde inte göra det.** Ingen beräkning var fel; den fick fel tal. Den som granskar beräkningarna hittar ingenting, och alla prov på dem är gröna med rätta.

**Så när ett tal blir fel och reglerna står emot granskning, gå uppströms till det som matar dem.** Ett fält med ett vagt namn som skriver till två kolumner är ett påstående om att de två är samma sak. **Ett insamlat värde ska heta det som avgör något**, och det som avgör året ska gå att se på skärmen efteråt.

### Ett värde som stoppar henne måste gå att se och ändra där det stoppar henne

**Skriven 2026-11-18.** När formuläret slutade visa dokumentdatumet blev tillträdesgränsen — som prövar just det datumet — en fråga om ett tal hon inte kan se. Knappen *Ändra datumet* flyttar markören till *Betaldatum*, och ingen ändring där släcker frågan; det prövade datumet går att nå först i kvittots ändringsläge.

**Och en återvändsgräns står sällan stilla — den leder vidare in i ett nytt fel.** Mätt i Chrome 2026-11-18, innan något byggdes: fakturan var daterad 2024-12-28, ett feltypat år, och betald 2026-01-08. Frågan sa *"kvittot är daterat 2024-12-28"*, knappen lämnade markören i *Betaldatum*, och hon rättade året där — som knappen bjöd in till. **Betaldagen blev 2025-01-08, kvittot bytte år, och frågan om 2024-12-28 kom tillbaka.** Hon gjorde precis som ombedd och fick ett nytt fel på köpet.

**Ett dolt fält är obekvämt; ett dolt fält som blockerar är en återvändsgränd.** Varje gång ett värde flyttas ur synfältet: leta upp det som prövar det, och fråga om någon av dem kan säga nej till henne. Säger en av dem nej måste värdet tillbaka — synligt och ändringsbart på det ställe där nejet kommer.

**Och samma fråga gäller åt andra hållet:** en regel som skrivs om på ett ställe har nästan alltid en äldre lydelse någon annanstans. *Ett enda datumfält … fältet heter "Datum" och sätter båda värdena* stod kvar i `docs/design.md` medan årsregeln tre avsnitt bort sade motsatsen, och ett felmeddelande hette fortfarande *"Fyll i kvittots datum."* under ett fält som bytt namn. Agenten hittade båda. **Den som skriver om en regel söker efter dess gamla lydelse innan omgången är klar.**

### Datumstämplarna kring 2026-11-20 är inte senare än 2026-11-18

**Skrivet 2026-11-19.** Ett antal regler i `CLAUDE.md`, `docs/design.md` och `docs/produktspec.md` är stämplade **2026-11-20** — utkastets minne, `utkast_belopp`, kommentarsregeln och deras släkt. De skrevs i samma sträcka som posterna stämplade 11-18 och 11-19, och **ordningen i filerna är inte stämplarnas ordning.** Stämpeln säger vilken omgång en regel kom ur, inte vilken som kom först. Stöter du på en motsägelse mellan två regler, **avgör den inte på datumen.**

### Ett avläst tal utan sin bas är inte ett tal

**Skriven 2026-11-21, och den är dyrt köpt.** Avläsningen ber modellen om `att_betala` och **antar att det är summan efter ROT**, varpå koden räknar `totalbelopp = att_betala + rot_utnyttjat`. På en faktura där *TOTALT ATT BETALA* är summan **före** avdraget läser modellen det tryckta talet ärligt, och koden lägger till ROT en gång till.

**Utfallet, uppmätt av agenten tolv gånger av tolv:** ett belopp **6 480 kr för högt** — alltså ett för stort avdrag i ett deklarationsunderlag. Det tal som står på fakturan är rätt tal; det är vårt antagande om vad det betyder som är fel.

**Antagandet syns ingenstans.** Varken i modellens svar, i databasen eller på skärmen står det vilken bas talet har. Det enda som räddade oss var att fakturan också tryckte netto och moms, så en kontroll kunde se att summan inte gick ihop och lämna fältet tomt.

**Regeln:** ett tal som lästs ur ett dokument ska bära **vad det är**, inte bara hur mycket. Ber du om ett belopp, be i samma andetag om vilken bas det har — och **räkna aldrig vidare på ett tal vars bas är antagen.** Det gäller lika mycket vår egen kod som modellen: *Avläsningen läser, den räknar aldrig* har en tvilling, och den heter *koden räknar inte heller på något den gissat betydelsen av*.

**Och felet går åt det farliga hållet.** Ett för högt tal i ett underlag är ett yrkande hon inte har rätt till. **Kan basen inte fastställas lämnas fältet tomt** — tio sekunders inmatning är billigare än ett avdrag som inte håller.

**Regeln gäller också de tal hon skriver själv.** Ett fält som ber om ett belopp utan att säga vilken bas det har gissar genom henne i stället för genom koden, och utfallet är detsamma. Hjälptexten vid *Privat del* sa inte om beloppet var med eller utan moms; läser hon en nettorad från kvittot drar hon av för lite, och bostadens del blir för hög. **Står två tal i samma subtraktion måste fältet säga att de har samma bas** — annars är det vi som lagt felet i hennes hand och kallat det inmatning.

**Och ett svar som ska gå att pröva måste gå att läsa i efterhand.** Avläsningen den 18 november kunde bara härledas, inte mätas, eftersom modellens svar inte sparades. Svaret sparas nu med kvittot och raderas med det.

### En spärr som fäller det normala fallet skyddar ingenting

**Skriven 2026-11-21, ur valutafrågan.** Säger ett kvitto ingen valuta läses beloppet som kronor. Det är ett antagande, och regeln ovan säger att antaganden om ett tals bas är farliga — men här är antagandet rätt, och skälet är vad alternativet kostar. **Svenska kvitton trycker sällan *SEK*.**

**Så vägs en spärr: inte mot felet den fångar, utan mot vad den kostar i det vanligaste fallet.** En kontroll som tömmer beloppsfältet på varje butikskvitto för att skydda mot en norsk faktura flyttar bara felkällan — hon fyller i allt för hand, varje gång, och det är hennes uppmärksamhet som bär risken i stället. **Den spärr som utlöses för ofta slutar bli läst.**

**Gränsen går mellan tyst och felaktigt, inte mellan känt och okänt.** Tystnad får tolkas av sammanhanget när sammanhanget är entydigt — en svensk app för svenska bostäder. **Men ett utskrivet värde som motsäger antagandet måste fälla**, alltid: står `EUR` på kvittot blockeras beloppet. Felet är då en faktor och inte en procent.

**Och ett antagande som accepteras ska stå skrivet som ett beslut.** Ett val ingen dokumenterat ser nästa gång ut som en glömska, och den som hittar det bygger bort det.

### Ett rött utfall är ett påstående om maskinen lika mycket som om koden

**Skriven 2026-11-20, efter två undersökningar och en halv vecka.** `anteckning-tva-rader-layout` föll på tidsgräns en kväll och hängde i 18,7 minuter dagen efter. Vi mätte marginaler, misstänkte riggen, misstänkte Chrome, misstänkte belastningen. **Orsaken var att datorn somnade mitt i sviten.** Agenten läste systemets energilogg: sömnperioderna på 31, 92, 474 och 307 sekunder motsvarar provens uppehåll på 16, 90, 471 och 300. Natten innan stängdes locket 23:52:08 och öppnades 00:02:01, och tidsgränserna rapporterades 00:02:17.

**Det förklarade också två tal vi lagt åt sidan:** att ett prov utan webbläsare föll på 5 sekunder, och att bygget tog 5,5 minuter mot fjorton sekunder. Belastningen 55 kom **efter** uppvaknandet, inte före.

**Lärdomen är inte att maskinen sov.** Den är att vi ägnade två omgångar åt att leta i koden efter ett fel som låg utanför den. **Fråga alltid, före allt annat: vad gjorde maskinen under körningen?** Klockslag, belastning, sömn, nätverk. Ett utfall utan den uppgiften är ett halvt utfall.

**Och den filen var inte skyldig, bara längst.** Den tar 12,9–15,0 sekunder mot högst 9,7 för någon annan, alltså är den den som oftast pågår när något händer. **Den fil som faller oftast är ofta bara den som pågår mest** — det är ingen ledtråd till vad felet är.

### En anonym gräns som löser ut före en namngiven gör felet oläsbart

**Skriven 2026-11-20.** Riggens städning har egna gränser på upp till 30 sekunder sammanlagt, men vitests gräns för en `afterAll`-hook är 10. Den anonyma *"Hook timed out in 10000ms"* hinner alltså alltid före riggens namngivna besked, och den som läser utfallet får veta att något tog för lång tid men inte vad.

**Det är samma familj som en förutsättning som faller före provet:** felet som visas är inte felet som hände. **En yttre gräns ska alltid ligga utanför den inre**, annars är den inre meningslös.

### Ett filter som rensar strukturen men inte meddelandet rensar ingenting

**Skrivet 2026-11-20.** Sentry-filtret tar bort nycklar i `extra` och `contexts`, cookies, `Authorization`, IP-huvuden och kroppen. **Felets eget meddelande rensas inte** — och det är där uppgifterna står: Prismas valideringsfel skriver ut anropets argument ordagrant, så en leverantör och en adress följde med i klartext i en mätning.

**Och att sanera en representation hjälper inte om något redan kopierat innehållet till en annan.** Funnet av agenten 2026-11-20, under mätningen och inte i uppdraget: **Sentrys stacktolkare i webbläsaren läste rader ur ett flerradigt felmeddelande som stackramar.** En e-postadress hamnade som funktionsnamn och en token som filnamn. Meddelandet saneras — men kopian i ramarna hade redan tagits. **Fråga vad som har läst strängen innan ditt filter gör det.**

**Den som bygger ett filter räknar upp fälten han tänker på.** Meddelandet är inte ett fält, det är en sträng någon annan har skrivit — ofta ett bibliotek som gärna visar vad som matades in för att vara hjälpsamt. **Fråga alltid vad den strängen kan innehålla**, inte bara vilka nycklar som finns bredvid den.

Samma sak gäller brödsmulor: anropen till backend saneras, men navigeringarna bär sidans adress med sökparametrar som den står.

### Integritetspolicyn är påståenden om koden, och de ruttnar som alla andra

**Skriven 2026-11-20.** Policyn lovar att Sentry-rapporterna inte innehåller kvittobilder, belopp, leverantörer eller adresser, och att Resend bara skickar lösenordsmejl. **Det är påståenden om vad koden skickar**, skrivna en gång i oktober och vaktade av ingenting — samtidigt som vi lagt till nya `rapporteraFel`-anrop och mejl om inbjudningar sedan dess.

**Skillnaden mot en vanlig lydelse är följden.** En kommentar som ruttnar vilseleder nästa utvecklare. En policy som ruttnar är ett löfte till användaren som inte hålls, i det dokument hon läser innan hon lämnar ifrån sig sina kvitton.

**Varje mening i policyn som säger vad appen gör ska gå att mäta**, och den som inte går att mäta ska skrivas om till något som går. Det som skickas ut ur appen räknas upp ur koden, inte ur minnet.

### En svit som hämtar något över nätet mäter inte bara koden

**Skriven 2026-11-20.** Fyra provfiler hämtar Googles typsnitt över internet. En sida som väntar på `document.fonts.ready` mot ett typsnitt som aldrig svarar faller med *"Väntade mer än 15 s på Chromes svar på Runtime.evaluate"* — uppmätt av agenten mot en server som tar emot anslutningen men aldrig svarar, alltså precis som ett nät som försvinner.

**Ett beroende vi inte visste om är ett beroende vi inte kan läsa utfallet genom.** Det som hämtas utifrån serveras lokalt, och varje väntan inne i sidan får en egen gräns med ett eget besked.

### Vem skriver reglerna

**Agenten rör inga md-filer — inte heller den här.** Regeln har alltid varit att `docs/` är mitt, och `CLAUDE.md` ligger utanför `docs/` men lyder under samma ordning: den som skriver prompten skriver reglerna, agenten läser dem och säger emot dem. Skriven 2026-10-21 efter att agenten frågade, vilket var befogat eftersom regeln bara stått som *"ändra ingenting i `docs/`"*.

**En prompt får aldrig nämna en fil som inte finns i repot.** Skrivet 2026-11-23: jag skrev *"`docs/design.md` och `att-fixa` är uppdaterade och ligger i trädet"*. `att-fixa-infor-lansering.md` är min arbetslista och har aldrig legat i repot. Agenten letade i trädet, letade bland de ignorerade filerna, och rapporterade att den antagligen ligger utanför — **alltså en hel letning för en mening jag skrev på autopilot.** Listan är min, inte arbetets. Den nämns inte, den hänvisas inte till, och inget i en prompt får bero på den.

**Varje prompt namnger en kontrollsumma för de filer den hänger på.** Tillagt 2026-11-25, efter att agenten med rätta stannade tre gånger: prompten sa att `docs/design.md` var uppdaterad, och filen i trädet var inte min.

**Agenten kan bara se att en regel saknas, inte om den saknas för att jag glömt skriva den eller för att filen inte kommit fram.** En kontroll i prompten gör skillnaden till ett kommando i stället för en gissning.

**Och det ska vara `shasum -a 256`, inte ett radantal.** Radantalet var första försöket och höll en dag: `wc -l` räknar radbrytningar, `awk 'END{print NR}'` räknar rader, och en fil utan avslutande radbrytning ger två olika svar på samma fråga. Agenten räknade åt båda hållen, visade att skillnaden inte satt i metoden, och stannade — **men vi ägnade en omgång åt att utesluta mätningen i stället för åt filen.**

**En kontrollsumma har inga två svar.** Den fångar dessutom det ett radantal missar: en ändrad mening på samma rad.

**Och en prompt får aldrig hänvisa till en regel som inte ligger i repot än.** Samma dag stannade agenten med rätta: prompten sa att beslutet stod i den här filen, men filen i repot sa fortfarande *"ännu obeslutad"* eftersom ändringen låg hos mig och inte var inlagd. Agenten gjorde exakt rätt i att inte bygga på en rad i `regelkallor.md`, som uttryckligen inte får användas för att härleda regler.

**Ordningen är alltså: filerna in först, prompten sedan.** Går det inte — står regeln bara i prompten — ska prompten säga det rakt ut i stället för att påstå att den står någon annanstans.

### Kan en användare komma hit?

**Innan något byggs eller rättas på en sida: kontrollera att sidan går att nå från appen.** Finns ingen knapp, ingen länk och ingen flagga som är på, är sidan inte nåbar, och då är ingenting som står där ett fel för någon användare. Säg det i svaret i stället för att bygga.

Skriven 2026-10-19, efter femte gången jag specificerat arbete på ett tillstånd ingen kan nå. Senaste var bilagepaketets komplettering, som jag satte i högsta prioritet med motiveringen *"det kan låsa ute någon"* — `BILAGEPAKET_SYNLIGT` är `false` och `/export/paket` går till `/export`. Tidigare: *Återstår* i PDF:en, som jag drev som brådskande innan jag kontrollerade om appen alls kan skapa en PDF. **Den kunde inte då. Den kan nu** – `src/lib/bilagepaket/pdf.ts` finns, bakom samma flagga – vilket gör exemplet till en illustration av sin egen poäng: meningen i parentes stod kvar som ett påstående om koden i tre veckor efter att den slutade vara sann.

Kontrollen hör till agenten, inte till den som skriver prompten. **Den som skriver prompten minns inte vilka flaggor som är av; den som läser koden ser det på en minut.** En rad i svaret räcker: *den här sidan nås från X*, eller *den nås inte, flaggan är av*.

Samma kontroll gäller en gren i beräkningen. Försäkringsersättningen har ingen inmatning i appen — grenen finns i koden, den har tester, och ingen användare kan komma dit. Det är inte fel att den finns, men den ska inte beskrivas som om någon möter den.

---

## Uttryckligen utanför scope

Ingen integration mot Skatteverket. Ingen automatisk produktkategorisering av kvittorader. Ingen värderingsintegration.

**Ingen OCR i klassisk mening** – ingen teckenigenkänning som läser ett kvitto tecken för tecken och lämnar en textmassa att tolka. Däremot läser appen både kvitton och entreprenörsfakturor med en språkmodell, och hämtar belopp, datum, leverantör och ROT. Se *Avläsningen läser, den räknar aldrig*.

**Den här raden löd till 2026-10-26 "Ingen OCR … Ingen automatisk avläsning av entreprenörsfakturor".** Avläsningen var byggd och beskrivs på två ställen längre upp i samma fil. Det är den farligaste raden som stått fel i något av våra dokument, av ett enkelt skäl: en rad under *utanför scope* läses inte som en beskrivning utan som ett förbud, och den stod i den fil som avgör vad som får byggas. Begränsningen hörde till en tidigare tolkning av ordet OCR, och förtydligandet ovan är specens lydelse, som varit den riktiga hela tiden.

Appen ger inte skatterådgivning. Vid gränsfall hänvisar den till Skatteverkets upplysningstjänst.