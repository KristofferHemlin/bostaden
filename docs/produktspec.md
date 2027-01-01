# Kvittobo – produktspecifikation

En app som samlar och klassificerar kostnader nedlagda på den egna bostaden, så att avdragsgilla förbättringsutgifter finns dokumenterade och sammanställda den dag bostaden säljs.

Detta dokument är skrivet som byggunderlag för en kodagent. Avsnittet **Domänregler** förklarar skattereglerna men innehåller dem inte – de står i `CLAUDE.md` och ingen annanstans. Fel i dem ger felaktiga deklarationsunderlag, och det är därför de bara får finnas på ett ställe.

> **Filen gicks igenom mot koden 2026-10-27**, efter en granskning av alla fyra dokumenten dagen innan. Tjugosex ställen rättades: sju kopior av regler som bara får stå i `CLAUDE.md`, en regel som bara stod här och flyttade dit, sju påståenden om appen som inte stämde, sex krav som skrivits som *ska* utan att byggas eller beslutas bort, tre dubbletter inom filen och två hänvisningar som pekade fel. Ingen regel har ändrat innebörd.
>
> **Rättelserna är rena, och historiken ligger i `git log`.** Den gamla lydelsen står kvar bara där den är lockande att skriva tillbaka. En notering per rättelse gör på ett år filen till mest anteckningar om vad som stod förr — och den läses av agenten varje omgång.
>
> **Regeln som gäller framåt:** skriv aldrig här vad appen gör utan att sätta datum i samma mening, och skriv aldrig *ska* om något som inte är beslutat och byggt. Krav bor i `CLAUDE.md` och `docs/design.md`. Den här filen förklarar varför, och beskriver läget en bestämd dag.

---

## 1. Problemet

När en bostad säljs beskattas vinsten. Vinsten kan minskas med förbättringsutgifter, men bara om de är korrekt klassificerade, ligger inom rätt tidsfönster, överstiger en årlig tröskel och kan styrkas. I praktiken tappar de flesta bort både kvitton och resonemang under ett ägande som sträcker sig över tio–tjugo år.

Det svåra är inte att spara kvitton. Det svåra är att avgörandet om avdragsgillhet kräver information som inte står på kvittot – hur bostaden såg ut vid tillträdet – och att den informationen bara går att samla in medan den fortfarande finns.

## 2. Vad produkten gör

1. Samlar kostnader (kvitton och fakturor) med bild eller PDF som permanent arkiv
2. Bevakar den årliga tröskeln medan året fortfarande går att påverka
3. Ger henne allt samlat i en fil när bostaden är såld, och räknar fram ett deklarationsförslag om hon vill ha det
4. Producerar ett deklarationsunderlag i hjälpblankett SKV 2197:s form

## 2b. Fakta tidigt, domen sent

Detta är produktens viktigaste designbeslut och det som skiljer den från en kvittoapp med kategorier.

**Under ägandet gör inmatningen en enda sak: sparar kvittot.** Fota eller ladda upp, låt avläsningen fylla i belopp och datum, skriv en rad om vad det gällde. Klart på tio sekunder. Inga kategorier, inga skattefrågor, inget som måste bli rätt.

Konsekvensen av att fråga för tidigt **där** är inte att svaren blir fel. Konsekvensen är att kvittot aldrig läggs in. En app som fångar allt oklassificerat är oändligt mycket mer värd än en app som klassificerar perfekt men används tre gånger.

**Omlagt 2026-12-31: sorteringen och frågorna finns bara i deklarationsförslaget, efter försäljningen**, och förslaget är ett val. Under ägandet samlar hon kvitton, inget mer. Regeln står i `CLAUDE.md`, *Deklarationsförslaget är ett val*, och utseendet i `docs/design.md`, *Fliken Underlag och deklarationsförslaget*. Det som står nedan om att beskriva under ägandet är historik.

**Men det hon gjorde beskriver hon när hon vill, i ett projekt.** Omlagt 2026-11-13. Här stod till dess att *all* klassificering hör till försäljningen, och det visade sig vara två olika saker hopslagna:

**Fakta** – vad gjorde du, byggde du något nytt, ändrade du planlösningen, var det bättre kvalitet, hur var skicket innan. Det vet hon **nu**, och det är precis det som blir omöjligt att minnas. Avsnitt 4.1 har alltid sagt det om skicket vid förvärvet: *det ska fångas medan det går.*

**Domen** – är det avdragsgillt, faller det ut med femårsfönstret, passerar året tröskeln. Det **går inte** att räkna förrän bostaden är såld, eftersom allt hänger på försäljningsåret.

**Det gamla skälet gällde butiken, inte skrivbordet.** Argumentet mot att fråga tidigt var att användaren står i en affär och bara vill bli klar. Det är fortfarande sant om inmatningen. Men den första riktiga användaren la in tjugo kvitton i en sittning vid ett skrivbord, kände sig klar och hittade aldrig vidare — och då är en modell som sparar alla frågor till försäljningen inte skonsam, den är tom.

**Och en retroaktiv sortering är det dyraste sättet att fråga.** Till 2026-11-13 fanns en genomgång i två faser: först lägga ihop kvitton i högar, sedan svara per hög. Att be någon hitta grupperna i en lista med fjorton rader är att be henne minnas vad varje kvitto gällde, långt efteråt. **Projektet skapas i stället direkt, och kvittona hämtas till det** — då är frågan *"vilka av de här hörde till badrummet?"* i stället för *"vilka av de här hör ihop?"*, och den första går att svara på.

**Att beskriva är alltid möjligt, aldrig obligatoriskt.** Den som vill skapa projekt och svara på frågorna under ägandet kan göra det när som helst, och får då exakta siffror så snart bostaden är såld. Under ägandet visas inga avdragsbelopp för någon, bara det hon samlat och vad hon betalat per år (`docs/design.md`, *Deklarationsresan*). Vid försäljningen står kvittona utan projekt kvar som det som återstår.

**Vad som blir ungefärligt utan projekt:** årssumman visar allt som lagts in, inte bara det som är avdragsgillt, och femårshorisonten kan inte skiljas ut. Gränssnittet ska vara ärligt med det – "du har lagt in 4 210 kr i år" är ett annat påstående än "4 210 kr är avdragsgilla", och raden ska säga att beloppet är preliminärt tills varje kvitto hör till ett projekt.

### Projektet, och frågorna

Skattefrågorna hör till åtgärden, inte till kvittot – med hundra kvitton och tio åtgärder ska de ställas tio gånger, inte hundra. **Det uppnås genom att projektet skapas först och kvittona hämtas till det**, inte genom att kvitton sorteras i högar i efterhand.

**Ett projekt skapas direkt, från projektsidan.** Omlagt 2026-11-13; dessförinnan kunde ett projekt bara uppstå ur en gruppering. Flödet är tre steg och ett enda sparande: *vad gjorde du och vad det rörde* → frågeträdet → **vilka kvitton hörde hit, med en sammanfattning av svaren ovanför** → spara. Sparandet leder till projektlistan.

**Hela frågeträdet besvaras här, utom det som kräver försäljningen.** Byggde du något nytt, ändrade du planlösningen, satte du in något som aldrig funnits eller bytte du ut något, var det nya av bättre kvalitet, hur var skicket vid förvärvet — allt är fakta om vad hon gjorde. **Följdfrågorna gäller fullt ut:** trädet grenar som förut, och ett *nej* leder vidare precis som i dag.

**Kvar till försäljningen:** skicket vid försäljningen, motiveringen när gapet mellan skickvärdena är stort, frågorna om bostaden om de inte redan är besvarade, och själva räkningen — femårsfönstret och tröskeln per år.

**Kvittona hämtas till projektet, inte tvärtom.** I sista steget, innan projektet sparas, visas de kvitton som har något kvar att koppla, och hon väljer vilka som hörde hit. Ett kvitto som delvis hör till ett annat projekt finns med, och bara den del som är kvar kopplas – se *Ett delvis kopplat kvitto* i `docs/design.md`. Frågan är då *"vilka av de här hörde till badrummet?"* — till skillnad från den gamla grupperingens *"vilka av de här hör ihop?"*, som krävde att hon hittade grupperna själv ur en lista.

Två andra vägar in är beslutade men byggs senare: en överblick på kvittosidan över kvitton utan projekt, och möjligheten att välja projekt när ett kvitto läggs in.

**Ett arbete har alltid minst ett kvitto.** Det skapas när kvitton sorteras, och blir det tomt tas det bort – se *Ett arbete som blir tomt tas bort* i `docs/design.md`. Summan är kvittonas. Till 2026-12-21 stod här att ett projekt utan kvitton var ett namn, ett år och en beskrivning, så att *kök 2022* kunde skrivas upp innan kvittona var framletade. Det går inte längre. Den retroaktiva listan, en fråga appen ställer, ligger fortfarande efter lansering.

**Därför ställs merkostnadsfrågan bara när det finns ett belopp.** Den är den enda frågan i trädet som väger ett svar mot en summa, och spärren `0 < merkostnad < belopp` går inte att pröva mot noll. Utan kvitton skjuts frågan upp och bärs av en upplysning tills ett kvitto kopplas till projektet — se `docs/design.md` under *Att skapa ett projekt*. Spärren lättas inte.

**"Räknas inte" är inte ett projekt.** Ett kvitto som var privat eller av annat skäl inte hör till underlaget markeras på kvittot självt – se *Uppdelning av kvitto* i `design.md`. Bilaga och belopp ligger kvar i arkivet; det är en klassificering, inte en radering.

**Frågeträdet har inget förval alls.** Fältet är tomt, och skälen står i `docs/design.md` under *Namnfältet är tomt, och föreslår ingenting*.

Till 2026-11-04 hämtades förvalet ur första kvittots anteckning, men bara när det fanns en – fanns bara en leverantör lämnades fältet tomt, eftersom "JANS MÅLERI AB" i åtgärdskolumnen inte säger vad som gjordes och ett ifyllt fält ser färdigt ut och godkänns utan eftertanke. **Det skälet visade sig gälla anteckningen lika mycket**, eftersom vi ber om en beskrivande mening och en avklippt mening inte är ett namn.

Namnet hamnar i underlagets åtgärdskolumn, så det ska vara begripligt för någon som inte var där. Etiketten säger det: *namnet hamnar i ditt deklarationsunderlag – skriv så att någon annan förstår.*

**Att skapa ett projekt går att avbryta när som helst.** Det som skrivits sparas; kvitton som inte kopplats ligger kvar utan projekt. Hundra kvitton ska inte kräva en obruten session.

**Arbetet sker på användarens initiativ.** Appen bestämmer inte när hon ska beskriva något. Kvitton och projekt spärrar ingenting: det som inte hunnit beskrivas listas under *Återstår*, med sitt skäl per rad. **Deklarationens obligatoriska frågor gör det däremot** – inga belopp visas förrän de är besvarade (`CLAUDE.md`, *Deklarationerna*). Stycket sa till 2026-12-03 att frågorna vid försäljningen inte spärrar underlaget.

Appen påminner inte om klassificeringen enligt något schema, och att lägga in kvitton ska aldrig kännas som att man ådragit sig en skuld.

**Men den bjuder in en gång, på ett ställe.** Ändrat 2026-11-13. Här stod att appen inte påminner alls, och det blev fel i verkligheten: den första riktiga användaren la in tjugo kvitton, kände sig klar och hittade aldrig vidare. En regel vars utfall är att ingen når frågorna skyddar ingenting. **Inbjudan ligger på kvittolistan, säger vad det är värt att göra, och finns bara när det finns något att göra** – aldrig på översikten, aldrig efter ett schema, och aldrig som en prick per kvitto.

**Anteckningen bär minnet.** Fältet "Vad gällde det?" är fritext och det enda som krävs utöver belopp och datum. Åtta år senare är det den raden plus bilden som gör klassificeringen möjlig, så gränssnittet ska uppmuntra en beskrivande mening snarare än ett ord: "målade om sovrummet, väggarna var slitna sedan vi flyttade in" är guld vid försäljningen.

## 3. Avgränsning för första versionen

**Målgrupp:** privatpersoner som äger sin bostad – bostadsrätt eller fastighet. Hyresrätt stöds inte och ska inte modelleras: utan ägande finns ingen kapitalvinst och inget avdrag. `upplatelseform` har därför exakt två värden.

Båda stöds fullt ut. Beräkningsreglerna är identiska så när som på den bakre tidsgränsen; skillnaderna räknas upp i **4.9**.

Modellera upplåtelseform som ett riktigt fält från start. Hårdkoda aldrig bostadsrättsantaganden i schemat.

---

## 4. Domänregler

**Reglerna står i `CLAUDE.md`, inte här.** Frågeträdet, beräkningens steg och deras ordning, tröskeln, tidsgränserna, skickskalan och vad som inte får räknas med – allt som avgör ett tal – har sin enda beskrivning under *Domänregler* i `CLAUDE.md`. Det här avsnittet förklarar varför de ser ut som de gör och vad de betyder för produkten, men definierar ingenting och återger inga av deras tal.

Ordningen är medveten. `CLAUDE.md` läses in i varje session; den här filen öppnas när ett byggsteg kräver den. Reglerna hör därför hemma i den fil som alltid är närvarande, och beskrivningen av produkten i den som läses när något ska byggas.

Reglerna stod en gång i båda filerna. De gled isär, och den felaktiga versionen låg kvar tills någon råkade jämföra – se ändringsloggen i `docs/regelkallor.md`. Skriv därför aldrig tillbaka ett belopp, ett årtal eller ett beräkningssteg i den här filen, inte ens som exempel. Behöver du ett tal för att göra en förklaring begriplig är det ett tecken på att förklaringen hör hemma i `CLAUDE.md` bredvid regeln.

**Varför modellen speglar Skatteverkets e-tjänst exakt.** Deras verktyg ställer sina frågor i deklarationsögonblicket, när ingen längre minns hur badrummet såg ut vid inflyttningen. Samma frågor ställda samma vecka som arbetet utfördes får sanna svar i stället för rekonstruerade. Produkten är inte en kopia av deras tjänst – den är deras tjänst flyttad till den tidpunkt då den fungerar.

### 4.1 Frågeträdet

Trädet står under *Frågeträdet per åtgärd* i `CLAUDE.md`. Här står varför det ser ut som det gör.

**Frågorna hör till åtgärden, inte till kvittot.** Det är hela skälet till att projektet skapas först och kvittona hämtas till det; räkneexemplet står i 2b och upprepas inte här.

**Skicket vid förvärvet fångas tidigt, skicket vid försäljningen sent.** Det förstnämnda är det som blir omöjligt att minnas och ska fångas medan det går; det andra handlar om hur något ser ut efter års användning och kan inte besvaras i förväg. Samma tidsdelning som produktens två faser i övrigt.

**Motiveringen är inte pynt.** Reparationsavdraget hänger helt på två subjektiva skattningar – samma kvitto kan ge noll eller hela beloppet beroende på skickbedömningen. Ingen annan del av beräkningen har den hävstången. Motiveringen är det som gör en sådan siffra möjlig att försvara, och när kvitto saknas är den dessutom en del av bevisningen.

Att den bara efterfrågas i den nedre delen av skickskalan är ett gränssnittsbeslut med samma skäl: att beskriva ett projekt är produktens tyngsta moment, ett tomt textfält efter sex frågor är där folk ger upp, och ett fält som bara syns när det spelar roll blir också ett fält man faktiskt fyller i. Villkoret står hos regeln.

**Gränsen ska läsas som aritmetik, inte som en beskrivning.** Sedan skalan fick Skatteverkets ord 2026-10-19 heter ett av stegen i intervallet *Ganska bra skick*, vilket inte låter som något att försvara — men ett lågt tal vid förvärvet är just det som gör skillnaden mot försäljningen stor, och därmed avdraget stort. Det är beloppet som avgör behovet av en motivering, inte etiketten. **Vilka steg som ingår och vilka faktorer de ger står i `CLAUDE.md`.**

**Registreringen frågar inte efter identifieringen.** Föreningens namn respektive fastighetsbeteckningen finns bara i inställningarna.

Skälet är att uppgiften behövs först på bilagepaketets försättssida, där en granskare ska kunna se vilket objekt underlaget gäller. Den påverkar ingen beräkning och syns inte i något flöde. Att lägga den i registreringen gör steg två längre för att lösa ett problem som uppstår långt senare.

Fältet har därför ingen synlig efterfrågan just nu – paketet är dolt, och kompletteringssteget som annars skulle fråga körs aldrig. Det är avsiktligt. Kravet vaknar samma dag som paketet slås på, eftersom kompletteringssteget redan är byggt och redan frågar efter identifieringen när den saknas.

**Frågorna om bostaden ställs en gång per bostad**: direkt efter det första projektet med ett byte, efter ägarandelen, från deklarationens checklista, eller som reserv vid försäljningen. `nybyggd_vid_forvarv` och `ombildning_fran_hyresratt` hör till bostaden, inte till åtgärden. Flyttade hit 2026-11-13; de ställdes tidigare i genomgången och blockerade den.

**Sedan 2026-12-03 ställs de också direkt efter det första projektet där något byttes ut**, beslutat av Kristoffer. Det är första gången svaret kan ändra ett tal, eftersom det bara nollar reparationsdelar. De ställs efter sparandet och inte i projektflödet, så stycket nedan om projektskapandet står kvar. Försäljningen är reserven för den som aldrig fått dem. Regeln står i `CLAUDE.md` under *Skickskalan*.

De hör inte hemma i registreringen. Den är avsiktligt kort, frågorna är svåra att svara på innan man vet varför de ställs, och de påverkar ingenting förrän något ska räknas. **Och de hör inte heller hemma i projektskapandet** — de gäller bostaden, inte åtgärden, och en fråga om bostaden mitt i en beskrivning av ett badrum är på fel ställe.

**Vid försäljningen är de obligatoriska.** Utan svaret går reparationsdelen inte att räkna, och där är sammanhanget uppenbart: hon har just sagt att hon sålt. Det är rätt plats för ett krav; inmatningen och projektskapandet är det inte.

**Under ägandet är de inte ett krav.** Sedan 2026-12-03 visas inga avdragsbelopp före försäljningen, så det finns inget underlag som väntar på dem. Stycket beskrev till dess ett väntande tillstånd där raderna visades och summorna hölls tillbaka.

Frågorna ska gå att ändra i inställningarna efteråt, som allt annat om bostaden.

**De ställs i följd efter ägarandelen, och de krävs vid försäljningen.** Beslutat 2026-11-18: tre frågor om bostaden ställda var för sig är tre avbrott, ställda i följd är de ett ärende. Den som hoppar över dem möter dem igen i deklarationens checklista och vid försäljningen. Till 2026-12-03 sa underlaget under tiden med ett band överst att de fattas.

**De ställs när ett tal kräver dem, och det är alltid vid försäljningen — men inte bara då.** Rättat 2026-11-13, samma dag som flytten, efter att agenten såg konsekvensen: beräkningen kräver `nybyggd_vid_forvarv` oavsett om bostaden är såld, eftersom tröskeln prövas på båda slagen tillsammans och nybyggd-regeln nollar reparationsdelen innan tröskeln. Den som aldrig svarat fick alltså inget underlag under ägandet heller. Sedan 2026-12-03 får ingen ett underlag under ägandet.

Frågorna ligger därför på **en egen sida med rubriken "Frågor om bostaden"**, nådd från försäljningsflödet, där de ställs först av allt, från deklarationens checklista, efter ägarandelen och efter det första projektet med ett byte. Vid försäljningen och i checklistan ställs de bara när det finns en reparation. De hör fortfarande inte hemma i registreringen, och inte inne i projektflödet, av skälen ovan.

**Vid försäljningen är ordningen härledd.** Är svaret att bostaden var nybyggd släcks hela reparationsgrenen, och då ska skickfrågan vid försäljningen inte ställas alls. Att fråga om skicket först och sedan upptäcka att svaret saknar verkan är att be om arbete i onödan. Sekvensen är därför, sedan 2026-12-31 inne i deklarationsförslaget och en fråga i taget. Bara försäljningsdatumet frågas när bostaden markeras som såld:

1. Försäljningsdatumet
2. **Bostadsfrågorna** — första ägaren, och ombildningen när den är aktuell
3. Skicket vid försäljningen per åtgärd med en reparationsdel, och motiveringen när gapet är stort — hoppas över helt när bostaden var nybyggd
4. Frågan om samma byggnadsdel gjorts om mer än en gång, på villkoret i `CLAUDE.md`
5. Ägarandelen bekräftas
6. Deklarationen – checklistan med det som fortfarande saknas, till exempel försäljningsutgifterna, och när allt är besvarat den klara deklarationen

**Föreningens tal frågas inte efter**, varken här eller någon annanstans, sedan 2026-12-11. Steget *Föreningen* fanns mellan andelen och deklarationen 2026-12-10–11 (`CLAUDE.md`, *Bostadsrättens föreningstal*).

**Skicket vid förvärvet frågas inte här.** Det hör till åtgärden och fångades när projektet skapades, medan hon mindes det.

Formuleringarna följer Skatteverkets:

> **Var du första ägaren av bostaden?**
> *(hjälptexten står ordagrant i `docs/design.md` under* Hjälptexten till första ägaren gäller båda upplåtelseformerna*, och bara där)*
>
> **Köpte du bostaden i samband med ombildning från hyresrätt?**
> Visas bara när svaret ovan är ja.

### 4.2 Beräkningen

Kedjan och dess bindande ordning står under *Beräkningen* i `CLAUDE.md`. Här står vad ordningen betyder.

**Var ett bortfall räknas av spelar roll för summan.** Att en utgift faller bort före tröskelprövningen är något annat än att den faller bort efter: i det första fallet kan den inte längre hjälpa årets andra utgifter över gränsen, i det andra räknas den med i prövningen men ger själv lite eller inget avdrag. Skillnaden syns bara när samma år innehåller både en grundförbättring och en utgift som faller.

Det är den enskilt lättaste delen av modellen att få fel, och felet ger ett underlag som ser rimligt ut. Kedjans ordning är därför bindande och står på ett enda ställe.

**Avrundningen har sin regel i `CLAUDE.md`** – riktningen, vad som avrundas och när. Här står bara varför den ligger sist: avrundas ett tal mitt i kedjan ackumuleras felet över många åtgärder.

### 4.3 Tröskeln

Beloppet och villkoret står under *Tröskeln* i `CLAUDE.md`.

Tröskeln räknas per bostad, inte per delägare, vilket är den vanligare tolkningen och den mer generösa för användaren. Rättsläget är inte helt avgjort – se *Öppna rättsfrågor* i `docs/regelkallor.md`, där frågan står i sin helhet.

**Upplysningen om att bedömningen kan gå åt andra hållet är inte byggd**, och ingen har beslutat att släppa den. Vill vi ha den skrivs den i `docs/design.md`.

Tröskeln är också produktens vanligaste besked. De flesta har ett eller två kvitton ett enskilt år och når inte över den, vilket gör förklaringen av varför ett år ger noll till en av de viktigaste texterna i hela appen – se Exportvyn i `docs/design.md`.

### 4.4 Skickskalan

Skalan och faktorn står under *Skickskalan* i `CLAUDE.md`.

Den är Skatteverkets egen konstruktion och inte en lagregel. Appen använder den ändå, så att siffrorna stämmer med vad användaren senare möter i deklarationen – produkten ska kunna ställas bredvid Skatteverkets verktyg utan att de säger emot varandra.

Skattningen är användarens, aldrig appens. Appen tar emot två observationer och räknar; den härleder dem inte ur avskrivningstider eller artikeltexter. Se *Bedömningar som appen inte ska göra* i `docs/regelkallor.md`.

`skick_forsaljning` saknas fram till försäljningen och blockerar ingen inmatning. Efter försäljningen är det en obligatorisk fråga i deklarationen för varje projekt läsaren ägde något av (`CLAUDE.md`, *Deklarationerna*). Stycket sa till 2026-12-03 att exportvyn gick att öppna hela tiden och att saknat skick gav en varning.

### 4.5 Tidsgränser

Femårsfönstret, den bakre gränsen per upplåtelseform och regeln om att året bestäms av kvittots eller fakturans datum står under *Bortfall*, *Bakre tidsgräns för grundförbättringar* och *Datumen* i `CLAUDE.md`.

Gränserna lagras som regelparametrar med giltighetsperiod, aldrig som konstanter i koden. Historiska poster ska räknas enligt reglerna som gällde vid utgiftstillfället, inte enligt de nya.

Att året bestäms av kvittots eller fakturans datum följer lagen (45 kap. 11 § och 46 kap. 8 § inkomstskattelagen). Till 2026-12-21 bestämdes året av betaldatumet; den öppna frågan i `docs/regelkallor.md` är därmed avgjord.

### 4.6 Vad som inte får räknas med

Listan står under *Räknas inte med* i `CLAUDE.md`.

**Ombildning från hyresrätt är undantaget som är värt att förstå.** Den som köpte sin hyresrätt när föreningen ombildades är formellt första ägaren av bostadsrätten, men lägenheten fanns och var använd. Då gäller vanliga regler.

Det är en av få regler där ett för hårt villkor kostar användaren pengar hen har rätt till, och ombildningar är vanliga i storstäderna. Verifierat mot Skatteverkets e-tjänst vid genomgången 2026-09-15.

Flera av punkterna i listan går inte att avgöra ur ett kvitto – om en garderob följer med vid flytt, vad föreningens stadgar lägger på medlemmen. Avgörandet är användarens, aldrig appens; se *Bedömningar som appen inte ska göra* i `docs/regelkallor.md`. **Appen ställer ingen fråga om lös inredning.**

### 4.7 Bevisning

Formellt råder fri bevisning. Skatteverket medger avdrag med skäligt belopp även utan kvitto, om annat underlag visar att en förbättring skett, arbetets omfattning och när det utfördes – foton, ritningar, kontoutdrag, lånehandlingar, bygglovshandlingar.

Ett kontoutdrag ensamt räcker inte. Det visar belopp, datum och butik, men inte vad som köptes eller att en förbättring skett.

**Därför är en samtida anteckning en del av bevisningen**, inte bara ett minnesstöd. "Målade om sovrummet, väggarna var slitna sedan vi flyttade in", skriven samma vecka, säger något om omfattning och tidpunkt som samma mening skriven femton år senare inte gör.

Appen ska tillåta utgifter utan kvitto, och då säga vad som stöder dem. Gränssnittet ska aldrig påstå att avdrag är omöjligt utan kvitto – bara att underlaget är svagare. Skatteverket noterar samtidigt att skattetillägg kan utgå för avdrag man inte haft utgifter för; det är ett skäl att upplysa, inte att avråda.

**Sparas en kostnad helt utan bilaga visas en dialog innan den sparas.** Den som glömt bifoga upptäcker det annars aldrig – sparaknappen fungerar ju – och en ruta längre ned i formuläret scrollas förbi. Dialogen fångar båda fallen: den som glömde och den som verkligen saknar kvittot.

Den hindrar aldrig. Två vägar ut, och den som sparar ändå ska inte behöva leta efter knappen.

> **Inget kvitto bifogat**
>
> Kostnaden sparas ändå. Men om Skatteverket frågar är underlaget svagare utan något som styrker vad du köpte och när.
>
> Foton före och efter, bygglov, kontoutdrag eller lånehandlingar räknas också. Har du inget av det blir din beskrivning i "Vad gällde det?" viktigare – skriv vad som gjordes och när.
>
> **Bifoga något** · Spara ändå

Primärknappen återvänder till formuläret med filväljaren öppen. "Spara ändå" är en dämpad textlänk bredvid.

Dialogen visas bara när bilagor saknas helt, och bara en gång per formulär – har användaren valt att spara ändå ska den inte återkomma för att något annat fält ändrats.

### 4.8 Ägarandel

Förbättringsutgifterna fördelas mellan delägarna efter ägarandel. Hur talen visas – gemensamma belopp eller bara min andel – och hur andelen räknas per kvitto när delägarna fick sina andelar vid olika tillfällen står i `CLAUDE.md`, *Två sätt att redovisa* och *Delägare som fick sina andelar vid olika tillfällen*. Detta gäller även när bara den ena personen använder appen.

Ägarandelen tillhör relationen mellan person och bostad, inte bostaden i sig, och lagras därför på medlemskapstabellen.

Andelens tillåtna intervall och valideringen av den står under *Ägarandel* i `CLAUDE.md`. Skälet att den valideras hårt är att fältet multiplicerar hela underlaget – en felskrivning där ger ett avdrag som är flera gånger för stort utan att något ser konstigt ut.

Exporten ska hantera båda varianterna: antingen anges beloppen för hela bostaden med markering att de är gemensamma, eller så anges den egna andelen. Appen räknar fram individuella belopp och visar samtidigt beloppet för hela bostaden.

### 4.9 Skillnader mellan upplåtelseformerna

Beräkningsreglerna är identiska. `upplatelseform` styr fyra saker:

- **Blankettnamnet i exporten.** K5 för fastighet, K6 för bostadsrätt
- **Den bakre tidsgränsen**, som skiljer sig mellan formerna – årtalen står under *Bakre tidsgräns för grundförbättringar* i `CLAUDE.md`
- **Resultatraden.** För en bostadsrätt är vinsten eller förlusten före föreningens tal, som Skatteverket förifyller ur föreningens kontrolluppgift (`CLAUDE.md`, *Bostadsrättens föreningstal*)
- **Köpkostnadernas hjälptext och identifieringsfältet.** Föreningens namn respektive fastighetsbeteckning

Ett paritetstest låser fast att samma indata ger samma resultat för båda formerna, med undantag för den bakre tidsgränsen. `husform` är rent informativt.

**Upplåtelseformen går att byta fram till försäljningen, men aldrig efter.** Ett byte kräver en bekräftelse som säger vilka fält som töms och vad som behöver skrivas om. Efter att bostaden markerats som såld är formen låst – då är blanketten vald och underlaget framtaget, och ett byte gör dokumentationen osann i efterhand.

### 4.10 Utanför modellen

**Försäkringsersättningen matas in per projekt sedan 2026-12-09.** Projektflödet frågar sist om det är ett försäkringsärende, och svaret är ett belopp för hela projektet, som det står i ersättningsbeskedet. Regeln för hur det fördelas och dras av står i `CLAUDE.md`.

Skälet att fältet byggdes står kvar: en vattenskada där försäkringen betalade 80 000 av 100 000 lämnar annars användaren att antingen skriva 100 000, vilket ger ett för högt avdrag, eller skriva 20 000, vilket gör att beloppet inte stämmer med bilagan. **Ett fält som saknas tvingar fram ett av två felaktiga tal, på samma sätt som en spärr som inte går att lyda.**

**Ett överskott räknas inte.** Betalade försäkringen mer än arbetet kostade minskar överskottet inköpspriset. Appen säger det vid fältet men räknar det inte, och inköpspriset i deklarationen tar inte med det.

**Arv, gåva och bodelning.** Skatteverket frågar om detta och säger att den tidigare ägarens utgifter ska läggas till. Appen hanterar det inte. Hur tröskeln och femårsfönstret då räknas är en obesvarad fråga – se `docs/regelkallor.md`.

**Men tystnaden är struken 2026-10-18.** Att inte hantera ett fall är ett val; att inte berätta det är ett fel, och det här fallet är inte sällsynt – många ärver ett föräldrahem. Felet går dessutom åt det låga hållet, så den som drabbas märker aldrig att något saknas.

**Vid registreringen av bostaden ställs därför frågan, och svaret ger en upplysning i stället för en beräkning.** Lydelsen får utformas mot `design.md`, men innehållet är bestämt: fick användaren bostaden i arv, gåva eller bodelning ska även den tidigare ägarens förbättringsutgifter med i deklarationen, och dem kan appen inte räkna – de får läggas till för hand. Upplysningen hör hemma både vid registreringen och på deklarationsunderlaget, eftersom underlaget är det som lämnar appen.

**Frågan ställs bara när användaren inte var första ägaren**, på samma grund som Skatteverkets egen ordning: man ärver inte ett hus man själv byggt.

**Men då kan den inte ställas vid registreringen, och ingenting av det här är byggt.** Frågan om första ägaren ställs inte vid registreringen utan efter det första bytet, i deklarationen eller vid försäljningen – se 4.1 – så villkoret går inte att pröva där stycket ovan placerar frågan. Arvsfrågan, upplysningen och placeringen är alltså ett öppet krav, inte ett genomfört val.

**Kartlagt, inte gissat.** Skatteverkets modell för fallet är kontinuitet, och deras enda följdfråga är *"Var den tidigare ägaren den första ägaren av bostaden?"* – nybyggd-testet flyttas alltså bakåt i arvsledet. Det är den form en framtida implementation ska ha. Se ändringsloggen i `docs/regelkallor.md` 2026-10-18.

---

## 5. Datamodell

### Bostad
| Fält | Typ | Not |
|---|---|---|
| namn | string? | visas i headern; faller tillbaka på adress |
| adress | string | **obligatorisk** – fritext eller vald från adresstjänst |
| ort | string? | från adresstjänsten; står på bilagepaketets försättssida |
| storlek | int? | kvadratmeter, informativt |
| place_id | string? | Google Places-id, null vid fritext |
| latitud | decimal? | |
| longitud | decimal? | |
| upplatelseform | enum | `bostadsratt` \| `fastighet` – styr regelmotorn |
| husform | enum? | villa/radhus/kedjehus, endast informativt |
| identifiering | string? | föreningens namn för bostadsrätt, fastighetsbeteckning för fastighet – etikett och hjälptext följer `upplatelseform` |
| inkopsdatum | date | köpekontraktets datum, obligatoriskt, alla tidsberäkningar utgår härifrån. Hette `tilltradesdatum` till 2026-12-21 |
| kopeskilling | int? | kompletteras senare |
| kopkostnader | int? | ören, köpkostnaderna vid tillträdet för hela bostaden; null är obesvarat. Vad som räknas står i `CLAUDE.md`, *Köpkostnaderna* |
| uppskov_tidigare | int? | påverkar vinstberäkning, inte avdrag |
| nybyggd_vid_forvarv | bool? | var du första ägaren av en nyproduktion? Se 4.6. Null är obesvarad, inget förval |
| ombildning_fran_hyresratt | bool? | köptes bostaden vid en ombildning? Upphäver villkoret ovan. Null är obesvarad, inget förval |
| forsaljningsdatum | date? | sätts när bostaden markeras som såld |
| forsaljningspris | int? | |
| forsaljningsutgifter | int? | slutförsäljningens utgifter, till exempel mäklararvode, för hela bostaden. Null är obesvarat, 0 är ett svar. Se *Deklarationerna* i `CLAUDE.md` |

En delförsäljnings försäljningsutgifter och svaret på om den redan är deklarerad ligger på säljarens ägarperiod för försäljningen (`agarperiod.forsaljningsutgifter`, `agarperiod.redan_deklarerad`), eftersom den raden är försäljningen: datum, andel och pris står redan där och på köparens rad.

Obligatoriskt vid registrering: `upplatelseform`, `inkopsdatum` och `adress`. Allt annat ska gå att fylla i senare. Onboardingen måste vara avbrytbar.

> **Rättat:** `nybyggd_vid_forvarv` och `ombildning_fran_hyresratt` hade förvalet nej och skyddades av flaggan `bostadsfragor_besvarade`. Båda är nullbara utan förval sedan beslutet 2026-10-28, och flaggan är borta (`CLAUDE.md`, *Andelen är null tills den besvarats*).

### Medlemskap
Kopplingen mellan användare och bostad. Finns från början även om det bara någonsin blir en rad per bostad i v1.

| Fält | Typ | Not |
|---|---|---|
| anvandare_id | fk | |
| bostad_id | fk | |
| agarandel | decimal? | procent – intervall och validering står i `CLAUDE.md`, se 4.8. Null är inte angiven, inget förval |
| bekraftad_andel | decimal? | den andel som bekräftades vid försäljningen; bekräftad så länge den är lika med `agarandel` |
| samma_del_besvarad_for | uuid[] | de projekt hon såg när hon senast besvarade frågan om samma del av bostaden; tom när hon aldrig svarat eller när någon annans svar ändrat en markering hon såg |

### Ägarperiod
När och hur en delägare fick eller lämnade en andel (`CLAUDE.md`, *Delägare som fick sina andelar vid olika tillfällen*). Utan ägarperioder räknas varje medlem som om hen var med från tillträdet.

| Fält | Typ | Not |
|---|---|---|
| bostad_id | fk | |
| anvandare_id | fk? | |
| inbjudan_id | fk? | knyter säljarens rad till köparens |
| fran | date | |
| andel | decimal | procent |
| forvarvssatt | enum | `samma_dag` \| `kop` \| `salde_del` |
| inkopspris | int? | ören, bara för köp |
| kopkostnader | int? | ören, bara för köp: köparens egna köpkostnader för andelen; null är obesvarat |
| forsaljningsutgifter | int? | ören, delförsäljningens egna utgifter; null är obesvarat |
| redan_deklarerad | bool? | delförsäljningen är redan deklarerad; null är obesvarat |

Projekt och kostnader hänger på `bostad_id`, aldrig direkt på användaren. Flera bostäder per användare och två personer per hushåll ska kunna läggas till utan migrering.

### Deklarationsförslag

En rad per person, bostad och försäljning som har ett förslag. Finns ingen rad har hon inte börjat. Se `CLAUDE.md`, *Deklarationsförslaget är ett val*.

| Fält | Typ | Kommentar |
|---|---|---|
| anvandare_id, bostad_id | uuid | vems, och för vilken bostad |
| forsaljning | text | `slut`, eller id:t på säljarens ägarperiod för en delförsäljning |
| paborjat_at | timestamp | när hon började |
| avslutat_at | timestamp? | när hon valde *Jag deklarerar på annat sätt*; null när förslaget pågår |

### Projekt
En åtgärd. Klassificeringen sitter här, inte på kostnaden.

| Fält | Typ | Not |
|---|---|---|
| bostad_id | fk | |
| namn | string | fritext, svaret på fråga 1 |
| ar | int | etikett för gruppering; auktoritativt år kommer från kvittots datum |
| atgardstyp | enum | `nybyggnad` \| `planlosning` \| `nytt_tillagg` \| `utbytt` – resultatet av frågeträdets steg 2–4 |
| battre_kvalitet | bool? | endast när `atgardstyp` är `utbytt`; svaret på fråga 5 |
| merkostnad | int? | ören, obligatorisk när `battre_kvalitet` är true; gränserna står i `CLAUDE.md` |
| merkostnad_bas | int? | ören, projektets belopp när merkostnaden besvarades; tom för svar från före 2026-10-18, och de raderas vid lanseringen |
| forsakringsersattning | int? | ören, vad försäkringen betalade för projektet; null = obesvarat, räknas som nej. Fördelningen och gränsen står i `CLAUDE.md` |
| erhallet_bidrag | int? | ören, bidrag från stat eller kommun för projektet; null = obesvarat, 0 = inget. Regeln står i `CLAUDE.md` |
| erhallet_bidrag_bas | int? | ören, vad hon betalade för projektet när bidragsfrågan besvarades; skiljer det sig i dag ställs frågan igen |
| forsakringsersattning_bas | int? | ören, vad hon betalade för projektet när försäkringsfrågan besvarades; skiljer det sig i dag ställs frågan igen |
| skick_forvarv | int? | skickskalan, se `CLAUDE.md`; ställs i klassificeringen |
| skick_forsaljning | int? | skickskalan, se `CLAUDE.md`; null fram till försäljningen |
| motivering | text? | svaret på fråga 8 |
| tidigare_gang_samma_del | bool? | markerar att samma byggnadsdel åtgärdats tidigare; nollar reparationsdelen |

### Projektets bostadsdel

Svaret på *"Vad rörde projektet?"* när projektet skapas — frågan hette *"Vilken del av bostaden?"* till 2026-11-20. Lydelser, grupperingen i *Rum och platser* respektive *Delar och system*, och vilka knappar som visas står i `docs/design.md`.

**Egen tabell, inte en kolumn.** Ett projekt kan röra flera delar – ett kök och elen till det – och en kolumn med kommatecken i går inte att fråga på.

| Fält | Typ | Not |
|---|---|---|
| projekt_id | fk | |
| del | enum | `KOK`, `BADRUM`, `GOLV`, `YTSKIKT`, `EL`, `VVS`, `DORRAR`, `FORVARING`, `VITVAROR`, `FONSTER`, `BALKONG`, `TAK`, `FASAD`, `VARME`, `DRANERING`, `ALTAN`, `GARAGE`, `TOMT`, `ANNAT` |
| fritext | text? | bara när `del` är `ANNAT`; aldrig som värde i `del` |

**Koden ändras aldrig, etiketten får ändras.** Byter vi ord på knappen ska gamla rader följa med.

**Fritext lagras aldrig som `del`.** Annars är summeringen oanvändbar inom en månad.

**Alla koder är alltid lagringsbara.** Vilka knappar som visas per upplåtelseform avgörs i gränssnittet. Bakas regeln in i datan sitter dagens version fastgjuten i gamla rader den dag den ändras.

**Inga rader betyder *inte tillfrågad*, inte *ingen del*.** Projekt som skapats före det här har inga rader, och frågan är dessutom frivillig. Samma fälla som `agarandel` och `Number(null)`.

**Och flervalet gör summering per del omöjlig.** Ett projekt på 200 000 kr som är både `KOK` och `EL` ligger i båda. Summerar man delarna får man mer än vad som lagts ut. Frågan *hur mycket på köket* kan därför bara besvaras som **projekt som rörde köket**, aldrig som kronor som tillhör kök. Skrivs det inte ned här bygger någon ett diagram som går till 130 %.

**Ordet *kategori* är upptaget** och betyder grundförbättring respektive reparation – se nästa stycke. Kolumnen heter `bostadsdel` överallt i koden, också efter att frågan bytt namn på skärmen.

**Kategorierna är härledda, inte lagrade.** En åtgärd kan bidra till både grundförbättring och reparation samtidigt – ett exklusivare kök är merkostnaden i den ena kategorin och resten i den andra. Ett lagrat `kategori`-fält kan inte uttrycka det och glider dessutom isär från frågeträdets svar vid varje redigering.

De tidigare fälten `kategori`, `slitet_vid_tilltrade`, `battre_skick_vid_forsaljning` och `kvarvarande_andel` är borttagna. De två sista ersätts av `skick_forvarv` och `skick_forsaljning`: i stället för att be användaren uppskatta en andel ber appen om två observationer vid tidpunkter då de går att göra.

**Året är en etikett, inte en sanning.** `ar` sätts som förval till kvittodatumets år för den kostnad som skapade projektet, och till innevarande år om projektet skapas fristående. Allt som räknas – tröskeln, femårsfönstret, exportens rader – utgår från kvittonas datum.

**Och i gränssnittet visas året ur kvittona när det finns några**, alltså det tidigaste kvittodatumet, inte den lagrade etiketten. Ändrat 2026-11-13 efter att agenten hittade ett projekt som låg under 2026 medan dess kvitton var från 2025. Etiketten är kvar som förval och som året för ett projekt utan kvitton; en etikett som säger emot raderna under sig är värre än ingen. Ett projekt vars kostnader spänner över ett årsskifte ger därför automatiskt två rader i exporten utan att användaren behöver dela projektet.

**Ingen upplysning visas när ett kvittos datum avviker från projektets år.** Eftersom året härleds ur kvittonas datum och projektets `ar` bara är en etikett finns det ingen avvikelse att varna för.

**Ingen baslinje, ingen underlagsstyrka.** En tidigare version av modellen hade en `baslinjepost` med foton och besiktningsprotokoll från tillträdet, och en härledd `underlagsstyrka` som visade om ett projekt hade den kopplingen.

Den är borttagen. Skälet är inte att bevisning saknar betydelse, utan att ingen fotograferar sin lägenhet innan de renoverar. Den som får en fråga från Skatteverket berättar hur det såg ut, och fri bevisning gäller. `motivering` – fritextsvaret på fråga 8 – är den realistiska versionen av samma sak, och den kostar användaren en mening i stället för en fotosession.

Bevisfrågan gäller åtgärden, inte artikeln. En pensel har inte en egen bevissituation skild från färgen.

### Kostnad
Ett kvitto eller en faktura.

| Fält | Typ | Not |
|---|---|---|
| bilagor | file[] | kvittobild/PDF **och** betalningsunderlag |
| leverantor | string | |
| totalbelopp | int | |
| dokumentdatum | date | |
| betaldatum | – | tas bort, beslutat 2026-12-21: inget tal hänger på betalningen och det finns inget obetalt tillstånd. Året kommer från `dokumentdatum` |
| rot_utnyttjat | int? | dras bort från underlaget; anges i kronor, aldrig i procent. Gränserna står i `CLAUDE.md` |
| arkiverad | bool | användarens val, default false |
| klassificerad_av | fk? | vilken medlem som kopplade kostnaden till ett projekt |
| anteckning | text? | "Vad gällde det?" – bär minnet till klassificeringen
| utkast_belopp | int? | beloppet hon skrivit i ett **utkast**, i ören. Läses bara av utkastformuläret, töms när kostnaden sparas på riktigt

**`totalbelopp` är tomt i ett utkast, och det är själva definitionen.** `arUtkast` returnerar `totalbelopp === null`, och fjorton ställen i koden hänger på den gränsen — kvittolistans utkastrad, startskärmens sex senaste, årssummorna, tröskeln, projektets belopp, merkostnadens bas och underlagets *Återstår*.

**Därför bär `utkast_belopp` beloppet medan det är ett utkast.** Tillagd 2026-11-20, efter en mätning som visade att ett utkast inte sparade någonting av det hon skrev. **Kolumnen är additiv och får vara tom** — den ändrar ingen befintlig rads betydelse, till skillnad från en `utkast`-flagga, som hade krävt att varje existerande rad fylldes och att definitionen skrevs om på alla fjorton ställena.

**De tre andra fälten behöver ingen ny kolumn.** `leverantor`, `dokumentdatum` och `rot_utnyttjat` kan sparas på ett utkast som de är; ingenting tar dem för tecken på att utkastet är klart.

**Tillstånden är härledda, inte lagrade.** Endast `arkiverad` är ett fält, eftersom det är ett aktivt användarval. Övriga tillstånd beräknas:

- *okopplad* = ingen kostnadsrad har en fördelning till ett projekt
- *kopplad* = minst en rad är fördelad till ett projekt

Obetald finns inte sedan 2026-12-21: appen antar att en faktura som lagts in är betald, och det är användarens sak att betala den. Lagrade tillstånd som kan härledas glider dessutom isär från verkligheten vid varje redigering.

**Två summor, inte en.** *Inlagt* på startskärmen visar allt som lagts in, klassificerat eller ej – det är hela poängen med namnet, se avsnitt 2b och Översikt. Först i exportens underlag krävs både betaldatum och projektkoppling, och att kostnaden inte är arkiverad.

**Begränsningen för ROT och försäkringsersättning är struken 2026-10-18.** Den löd att en kostnad med `rot_utnyttjat` eller `forsakringsersattning` bara fick fördelas till ett enda projekt, och kallade det en medveten förenkling "för ett sällsynt fall".

**Båda premisserna visade sig falska.** Fallet är inte sällsynt: en entreprenörsfaktura som täcker flera sorters arbete – en flyttad vägg, utbytta luckor, en diskmaskin där ingen fanns – är den vanligaste formen en renovering har, och en faktura från en firma har nästan alltid ROT. Begränsningen stoppade alltså precis det fall uppdelningen finns till för. Och den komplicerar inte modellen: beräkningen fördelar redan ROT proportionellt över kostnadens rader, och det är testat.

`CLAUDE.md` har hela tiden utgått från att ROT fördelas mellan åtgärder, och har testfallet som visar det. De två dokumenten sa emot varandra, och `CLAUDE.md` gäller.

**Spärren togs bort i koden först 2026-10-26**, åtta dagar efter att de här raderna skrevs. Till dess stod beslutet i två filer medan koden vägrade, och ett test höll den gamla regeln på plats.

### Kostnadsrad
Möjliggör att ett kvitto delas mellan projekt eller mellan projekt och privat.

| Fält | Typ |
|---|---|
| kostnad_id | fk |
| artikel | string |
| belopp | int |
| fordelning | { projekt_id \| `privat`, andel }[] |

Radnivå är obligatoriskt, inte en finess. Ett typiskt byggvarukvitto innehåller både projektmaterial och privata inköp.

**Men det vanliga fallet får inte kräva bokföring.** Att markera att 400 kr av ett kvitto var privat kräver i dag två rader, två namn, två belopp, en projektkoppling och en procentandel – sex fält och två begrepp för uppgiften *det här var inte bostaden*.

Appen behöver inte veta vad som köptes, bara hur mycket som inte räknas. Kvittots detaljvy får därför ett enda fält:

> **Var något på kvittot privat?**
> *(hjälptexten står ordagrant i `docs/design.md` under* Uppdelning av kvitto*, och bara där)*

Fältet skapar de två raderna i bakgrunden: en privat rad med det angivna beloppet, och en rad med resten som ärver kvittots projektkoppling. Datamodellen är oförändrad, beräkningen likaså, och den som vill se detaljerna kan öppna uppdelningen.

Töms fältet försvinner raderna och kvittot räknas i sin helhet igen. Gränsen för det privata beloppet står i `CLAUDE.md` tillsammans med de andra avdragens – är allt privat hör kvittot hemma i "Räknas inte".

**En privat del får kombineras med ROT, och den kombinationen ska inte spärras.** Frågan ställdes 2026-10-19: vore det inte enklare att förbjuda en privat del på ett kvitto som har ROT, och därmed bli av med en hel klass av kantfall? Svaret är nej, och skälet är inte att kombinationen är vanlig – den är ovanlig – utan vad en spärr skulle göra med den som ändå har en sådan faktura.

Hon har ett papper från en firma där arbetet i bostaden gav ROT och en post inte hörde till bostaden. Spärras kombinationen kan hon inte registrera det hon faktiskt har, och de två utvägarna är att stryka den privata markeringen, vilket ger ett för högt avdrag, eller att stryka ROT, vilket ger ett för lågt. **En spärr som inte går att lyda driver fram ett felaktigt tal, inte ett uteblivet.** Det är sämre än kantfallet den tar bort, och det bryter mot regeln att inga flöden får blockera.

Aritmetiken är dessutom redan avgjord och testad: den privata delen räknas bort först, ROT därefter, med räkneexemplet i `CLAUDE.md` under *Räknas inte med*. Och kantfallet som väckte frågan löses av gränsen mot bostadens del, inte av en spärr.

**Det finns en riktig kärna i frågan, och den är ett gränssnittsproblem.** Ett kvitto med både ROT och en privat del är appens mest felbenägna inmatning, och ordningen mellan de två är inte självklar för den som fyller i. Svaret är att visa vad som blir kvar, inte att förbjuda läget. Se `docs/design.md`.

**Uppdelningsvyn finns kvar** för det den är byggd för: en entreprenörsfaktura med flera poster som ska fördelas mellan olika projekt. Det är ett annat och ovanligare behov, och det motiverar sin komplexitet. Privatfältet gör det inte.

**Fältet finns bara i efterhand**, inte i inmatningen. Den ska vara kort, och man vet oftast först senare att något på kvittot var privat.

**Och det bor i kvittots ändringsläge**, bland de andra uppgifterna om kvittot – inte i läsläget. Uppgiften är sällan aktuell, och ett fält som alltid står öppet gör att varje kvitto man öppnar slutar med en obesvarad fråga och en sparaknapp utan något att spara.

Att avgöra vad som var privat kräver dessutom att man läser kvittoraderna, och ändringsläget är den enda plats där beloppet skrivs in med bilagan uppslagen ovanför. Se *Ett kvitto är en skärm, inte två* i `docs/design.md`.

Finns ett privat belopp visas det i läsläget som en dämpad rad, på samma sätt som grupperingen. Saknas det står ingenting.

Sparaknappen är sekundär. Skärmens orange hör till den huvudsakliga handlingen, och det är inte att markera ett privat belopp.

**En rad skapas alltid.** Registreras en kostnad utan artikelspecifikation skapas automatiskt en enda rad på hela totalbeloppet, med artikelnamnet satt till leverantören. "Dela upp" ersätter den raden med flera. Kostnad och rader har alltså aldrig olika totaler – summan av radernas belopp ska alltid vara lika med `totalbelopp`, och det valideras.

**Fördelningen behöver inte vara fullständig.** Andelarna på en rad får summera till mindre än 100 %. Endast den fördelade delen räknas in i årssumman; resten ligger kvar som okopplat belopp och visas i den separata raden på översikten. Det gör att en delvis klassificerad kostnad aldrig blockerar och aldrig räknas dubbelt.

---

## 6. Flöden

### 6.1 Lägg till kostnad

```
Lägg till kvitto (foto / PDF / manuellt)
  → Bilaga väljs först; utkast skapas, filen laddas upp, avläsningen körs
  → Granska belopp, datum, leverantör
  → "Vad gällde det?"     fritext, valfritt
  → ROT-raden             utfälld om ett belopp lästs av, annars hopfälld
  → Spara                 → tillbaka till startskärmen
```

Ingången är alltid en och samma knapp. Fråga aldrig användaren om dokumenttypen.

**Flödet har fem fält och ingenting mer:** bilaga, belopp, datum, leverantör, anteckning. ROT-raden är det enda undantaget och innehåller ett enda fält, beloppet i kronor – se `docs/design.md`. Arbetskostnad och materialkostnad efterfrågas inte; det enda som påverkar underlaget är hur stor skattereduktion som faktiskt utnyttjats, och detaljerna finns på fakturan som ligger sparad som bilaga.

**Ingen projektkoppling sker här.** Kopplingen görs från projektet, som användaren skapar när hen själv vill. Ett kvitto som just sparats är oklassificerat, och det är det normala tillståndet.

**Datumfältet heter "Datum" överallt.** I inmatningen finns ett fält, i redigeringsvyn två – men det gemensamma fältet ska ha samma etikett på båda ställena, annars undrar användaren vilket av dem hen fyllde i.

Inte "Kvittots datum": rutan ovanför heter "Kvitto eller faktura" just för att båda ska rymmas, och en fakturas datum är inte ett kvittos. Sedan 2026-12-21 finns bara det datumet, och det avgör året.

Uppdelning och koppling till en gruppering görs i efterhand från kvittots detaljvy. Inget av det är brådskande – till skillnad från att fånga kvittot medan det finns.

### 6.2 Frågeträdet

Ställs en gång per åtgärd, aldrig per kvitto. Trädet självt står under *Frågeträdet per åtgärd* i `CLAUDE.md`; 4.1 i den här filen förklarar varför det ser ut som det gör.

Formuleringarna följer Skatteverkets egna, av två skäl: de är prövade på riktiga användare, och den som sedan öppnar Skatteverkets verktyg möter samma frågor och kan jämföra.

**Var inte rädd för att förklara.** Skatteverket lägger en hjälpruta med konkreta exempel vid varje fråga – vad som räknas som ändrad planlösning, vad bättre kvalitet betyder, hur merkostnaden uppskattas. Det gör frågorna långa men begripliga. Frågeträdet är produktens tyngsta moment och tål det; inmatningen gör det inte.

**Tidsankaret i skickfrågorna är kritiskt.** "Hur var skicket?" utan "när du köpte bostaden" ger fel svar, eftersom användare annars jämför med hur det såg ut dagen innan åtgärden.

Fråga 8 blockerar aldrig och påverkar ingen beräkning. Den bevarar resonemanget, och är en del av bevisningen när kvitto saknas – se 4.7.

### 6.3 Inkorg för okopplade kostnader

Att fånga kostnaden är brådskande, att klassificera den är det inte. Kostnader ska kunna sparas utan projekt.

- Okopplade kostnader ingår i *Inlagt* men inte i exportens underlag – se *Kostnad* ovan
- Utgången "räknas inte" måste finnas, annars växer inkorgen tills användaren slutar titta
- Att lägga något där är inte att radera – bilagan ligger kvar som bevis
- "Dela upp" är endast tillgängligt vid öppnad enskild post

Kvittots datum styr året även om klassificeringen sker senare.

> **Inkorgen är inte byggd.** Svepning i klump, senast använda projekt som förval och raden *"4 210 kr klart, 792 kr oklassificerat"* finns inte; det som finns är projektflödet i avsnitt 2b. Steg 11 i byggordningen är alltså inte gjort.

### 6.4 Rättning i efterhand

Måste finnas från början: omklassificera projekt, dela upp ett kvitto som lagts helt på ett projekt, ändra kvittots datum, flytta en kostnad mellan projekt.

---

## 7. Skärmar

### Tomt tillstånd
Rubrik som inbjuder, en rad förklaring, en knapp. Ingenting annat.

### Översikt
- Årssumma mot årets tröskel med progressfält
- Progressfältet är **sand under tröskeln, orange över** – under tröskeln är läget inte bra, det är oavslutat. Inför inte rött eller grönt; se `docs/design.md`
- Siffran heter **"Utgifter 2026"** (till 2026-12-12 "Inlagt 2026"), aldrig "underlag" och aldrig "avdrag". Den visar summan av allt som lagts in, klassificerat eller ej. Att kalla den något annat vore ett påstående appen inte kan stå för innan klassificeringen är gjord
- Under progressfältet en rad som förklarar tröskeln och att beloppet är preliminärt tills allt klassificerats. När inget oklassificerat återstår faller den bort
- Lista över det som lagts in, senaste först, med anteckningen som radtext
- Kostnader som hör till ett projekt visas grupperade under det, med kategori. Ingen markering av underlagsstyrka

**Skärmen har ingen klassificeringssektion och ingen tröskelruta.** Vägen vidare går via kvittosidans kort *N kvitton utan projekt* och dess knapp *Skapa projekt*; tröskelrutan togs bort 2026-10-16. Skälen står i `docs/design.md`.

### Notiser

**Inga notiser är byggda, och två av de tre nedan är beslutade bort.** Avsnitt 2b säger att appen inte påminner om klassificering enligt något schema – *att lägga in kvitton ska aldrig kännas som att man ådragit sig en skuld*. Det beslutet är senare än listan och gäller.

Det som kan bli aktuellt är påminnelsen i mitten av oktober, medan året fortfarande går att påverka – den handlar om pengar som annars försvinner tyst, inte om att städa en inkorg. Den dagen den byggs skrivs den i `docs/design.md`.

Bygg inte tips, inspiration eller veckosammanfattningar. Femton öppningar om året är ett rimligt resultat. Måttet som betyder något är andelen av årets relevanta kvitton som hamnar i appen, inte öppningsfrekvensen.

---

## 8. Export

**Sedan 2026-12-31 är underlaget det första hon får efter försäljningen**, i fliken *Underlag*: köpet, försäljningen och alla kvitton i en zip, med en sammanställning som pdf och filerna sorterade per år. Det är inget räknat avdrag, och det kräver inga svar. Deklarationen nedan är deklarationsförslaget, som hon väljer till. Se `CLAUDE.md`, *Deklarationsförslaget är ett val*.

**Sedan 2026-12-03 är exportvyn en lista med en deklaration per försäljning.** Varje deklaration har obligatoriska frågor och visar inga belopp förrän de är besvarade, och före all försäljning visas bara det hon samlat. Regeln står i `CLAUDE.md` under *Deklarationerna* och utseendet i `docs/design.md` under *Deklarationsresan*. Sida 1 och sida 2 nedan är underlaget bakom en klar deklaration.

Målformatet är hjälpblankett SKV 2197 (K6A). Den lämnas inte in till Skatteverket, men ska sparas eftersom Skatteverket kan begära in en redogörelse. Appen ska alltså inte bygga någon inlämningsintegration – den ska producera två tal att skriva av, plus ett arkiv som ligger redo.

**Sida 1 – grundförbättringar.** Rader: åtgärd, år, belopp. Summan förs till K6 ruta 4.

**Sida 2 – förbättrande reparationer.** Rader: åtgärd, år, belopp i vänster kolumn, avdragsgill del efter förslitning i höger kolumn. Summan förs till K6 ruta 5.

Rader grupperas per åtgärd och år, aldrig per kvitto. Kvittona ligger under som underlag men syns inte i sammanställningen.

### Bilagepaketet som PDF

**Dolt i gränssnittet tills vidare.** Funktionen är byggd och testad, men knappen visas inte. Skälet är att den behövs först om Skatteverket begär in en redogörelse, och det gör de sällan – medan varje knapp som inte fungerar perfekt kostar förtroende för allt annat.

**Så här är det dolt, uppmätt 2026-10-19:** flaggan `BILAGEPAKET_SYNLIGT` är `false`, och `/export/paket` skickar vidare till `/export`. **Ingenting i paketet är alltså ett fel för någon användare förrän flaggan slås på.** Det står här med flaggans namn eftersom jag två gånger drivit arbete i paketet som brådskande – en gång kompletteringsflödet, en gång *Återstår* i PDF:en – fast det redan stod en rad ovanför att knappen inte visas.

**Koden ligger kvar och testerna fortsätter köras.** Att ta bort den vore att kasta det största enskilda byggsteget i projektet, och att återinföra det skulle bli en vecka i stället för en rad. Testerna gör dessutom att en framtida ändring i beräkningen säger till om paketet slutar stämma.

**Deklarationsvyn säger vad som gäller i stället för ingenting.** Den som fått sina två tal undrar rimligen vad hen visar om Skatteverket frågar. Det är ett undantag från regeln om att appen aldrig beskriver sin egen byggordning: den regeln finns för att slippa berätta om sådant användaren inte efterfrågat, och här står hen inför en verklig fråga.

**Hur det sägs bestäms i `docs/design.md`, och där finns ingen rad om zip-arkivet i exportvyn.** Zip-arkivet nås från inställningarna; vad exportvyn säger om bevisningen är en designfråga och inte en specfråga.

**Talen är leveransen, paketet är försäkringen.** Talen behövs av alla som säljer, en bestämd månad. Paketet behövs sällan, men skyddar avdraget när det behövs. Att det kan vänta beror på att det bara är en presentation av data som redan samlats in – kvittona, klassificeringen och kopplingen mellan belopp och bilaga finns på plats långt innan frågan kommer.

---

**Vad det är:** ett enda PDF-dokument som utgör den redogörelse Skatteverket kan begära in. Inte en zip, inte en skärmbild av exportvyn. Ett dokument man kan mejla eller skriva ut och som står på egna ben utan appen.

**Vad det inte är:** ingen kopia av blanketternas grafiska form. Blanketternas numrering och layout ändras mellan år – paketet följer blankettens *innehåll*, och pekar ut vilka tal som förs till vilken ruta. Det är inte heller något som lämnas in, och det är inte skatterådgivning.

**Ordningen i dokumentet:**

1. **Försättssida.** Bostadens identifiering – adress och ort, upplåtelseform, föreningens namn för bostadsrätt eller fastighetsbeteckning för fastighet. Köpekontraktets datum för köpet och för försäljningen, ägarandel. Vilken blankett beloppen förs till, K5 eller K6. Datum då paketet skapades. **Avsnittet *Att se över*** med varningslistan, och – när något återstår – en mening som pekar vidare dit det står. Friskrivningen, i sin helhet.
2. **Sammanställningen, sida 1 – grundförbättringar.** Åtgärd, år, belopp. Summan utpekad: detta förs till ruta 4.
3. **Sammanställningen, sida 2 – förbättrande reparationer.** Åtgärd, år, hel utgift, avdragsgill del efter förslitning. Summan utpekad: detta förs till ruta 5.
4. **Bilageförteckning.** En numrerad lista som kopplar varje bilaga till sin rad. Den som får paketet ska kunna gå från ett belopp i sammanställningen till rätt kvitto utan att bläddra.

   Namnet står en gång. Är åtgärdens namn och leverantören samma ord – "JANS MÅLERI AB · 2016 · JANS MÅLERI AB 34 425 kr" – skrivs det inte två gånger. Samma regel gäller bilagornas sidhuvudsrader.
5. **Bilagorna, en per sida**, i samma ordning som raderna. Varje sida har en sidhuvudsrad som säger vilken post bilagan hör till: `Bilaga 7 · Omstrukturera lägenhet · 2026 · BAUHAUS 1 997,05 kr`. Utan den raden är en lös kvittobild i ett fyrtiosidigt dokument obrukbar som bevis.

**Vad som ingår.** Bara det som ingår i underlaget. Arkiverade och privatmarkerade kvitton följer inte med – det är skillnaden mot zip-exporten, som tar allt användaren laddat upp. Bilagorna följer de kostnader som bidrar med ett belopp större än noll. En rad som redovisas med 0 kr står kvar i sammanställningen med sin förklaring, men har ingen bevisbörda och därmed inga bilagor.

**PDF:en har en egen *Återstår*, byggd 2026-10-19.** Den saknades helt fram till dess: exportvyn redovisade varje krona som lagts in — kvitton utan projekt, kvitton daterade före tillträdet, kvitton utan betaldatum, utkast med bilaga — medan PDF:en teg om allt det. Det var alltså **det dokument som sparas i åtta år** som utelämnade det som inte räknats med, medan skärmen man tittar på en gång berättade det. Hittat av agenten, i förbigående, under arbetet med varningslistan.

Regeln som gäller står längre ned om bilagepaketets hål: *ett paket med ett tyst hål är värre än ett paket som säger var hålet finns.* Ett underlag som ser komplett ut är dessutom farligare än ett som är synligt ofullständigt, eftersom ingen går tillbaka för att leta efter det som inte syns saknas.

**Den ligger på en egen sida efter sammanställningen, inte på försättssidan.** Då står PDF:en i samma ordning som exportvyn – varningar, sida 1, sida 2, *Återstår* – och den som läst det ena känner igen det andra. Det som återstår flyttade dit från försättssidan och står därmed på ett enda ställe i dokumentet.

**Raderna, rubriken, inledningen och skälen kommer från en gemensam modul** som både exportvyn och PDF:en använder. Samma upplysning kan alltså inte få två lydelser – samma skäl som ROT-raden har en lydelse och inte två.

**Skillnaden mellan raden och bilagan måste förklaras i dokumentet.** Har ROT-avdrag eller försäkringsersättning dragits av står beloppet i sammanställningen lägre än summan på kvittot, och en granskare som jämför ser ett glapp utan förklaring. Under beloppet står därför en dämpad rad: *"varav ROT 7 500 kr, avgår"*. Att fakturan ofta skriver ut skattereduktionen själv räcker inte – det gör inte alla, och dokumentet ska vara självförklarande.

**Paketet kräver ett försäljningsdatum.** Utan det går sida 2 inte att räkna, och exportvyn visar redan sida 1 utan det. Knappen ligger på exportvyn under summorna och är otillgänglig tills bostaden är markerad som såld.

**Ett kompletteringssteg ligger före genereringen.** Saknas någon av de uppgifter som står på försättssidan visas de som ett kort formulär innan paketet byggs: ifyllda där svar redan finns, tomma där de saknas. Ingen uppgift efterfrågas två gånger.

Här är det rätt att kräva något. Regeln om att inget får blockera gäller inmatningen – kvittot ska sparas även när allt inte är känt, annars läggs det aldrig in. Här är läget det motsatta: användaren sitter med deklarationen framför sig och vill ha ett riktigt underlag.

**Det är inte den enda punkten i appen där något krävs.** Bostadsfrågorna krävs vid försäljningen, tillträdet och adressen krävs vid registreringen, och andelen måste bekräftas vid försäljningen. Alla fyra är medvetna och står beskrivna i den här filen eller i `docs/design.md`.

**Gränsen går mellan uppgifter som ändrar talen och uppgifter som beskriver objektet.**

*Hårda krav – går inte att hoppa över:*

- **Ägarandel.** Fel andel ger fel belopp. Fältet hade förval 100 % när stycket skrevs, och är i dag null tills det besvarats; det visas ändå **varje gång** som en bekräftelse, inte bara när det är tomt. En delägare som aldrig rört inställningarna får annars ett paket som påstår att hen äger hela bostaden utan att någonsin ha blivit tillfrågad.
- **Köpekontraktets datum.** Utan det saknar skickbedömningen baslinje och gränsen för vilka utgifter som är dina blir godtycklig.

*Mjukt – går att hoppa över med en dämpad länk:*

- **Identifiering**, alltså föreningens namn eller fastighetsbeteckningen. Den ändrar inget tal. Saknas den blir dokumentet sämre att visa upp, men underlaget är lika riktigt. Att hindra någon från att få ut sina två siffror för att hen inte minns vad föreningen heter löser fel problem. Är fältet tomt utelämnas raden på försättssidan helt – ingen platshållare.

**Listan är kort.** Köpeskilling och köpkostnader hör till vinstberäkningen och inte till underlaget för förbättringsutgifter – de ska inte in i kontrollen. Annars blir steget en tiofältsguide framför en knapp.

**Det som gör en deklaration fel är en obesvarad skickfråga, inte ett tomt fält på en försättssida.**

**Kvitton utan projekt spärrar ingenting – de listas under *Återstår*.** Försäljningsflödet går andel, skick, samma byggnadsdel och deklarationen. **Deklarationens obligatoriska frågor spärrar däremot beloppen** (`CLAUDE.md`, *Deklarationerna*), och checklistan säger vad som fattas. Stycket sa till 2026-12-03 att frågorna inte spärrar underlaget.

**Byggs i webbläsaren**, av samma skäl som zip-arkivet: en serverfunktion som drar alla bilagor genom sig slår i storleks- och tidsgränser. `pdfjs-dist` tål inte webpack och laddas som ren ES-modul från `public/`.

**Bilagor som redan är PDF fogas in som sidor**, aldrig som inbäddade bilder – en faktura som rastrerats till en bild blir oläsbar vid utskrift. Bilder placeras skalade på A4 med marginal, med hänsyn till orientering, så att ett stående kvitto inte hamnar liggande.

**En bilaga som saknas eller inte går att läsa ger en platshållarsida** som säger vilken post den hörde till och att filen inte kunde läsas. Ett paket med ett tyst hål är värre än ett paket som säger var hålet finns, eftersom det första upptäcks av Skatteverket och det andra av användaren.

**Upplösningen på HEIC-bilagor är avgjord** – se avsnittet Visningsversion nedan. Versionen måste finnas innan paketet kan byggas.

**Filnamn:** `Deklarationsunderlag Ulriksborgsgatan 7 2026.pdf` – adress och försäljningsår, så att dokumentet går att hitta i en nedladdningsmapp åtta år senare. **Filen heter vad den är, inte var den kom ifrån.** Den som öppnar den 2034 letar efter sitt deklarationsunderlag och minns kanske inte vilken app som gjorde det; tjänstens namn hör hemma på försättssidan, där det går att läsa i sitt sammanhang.

Levereras som nedladdning. Ingen integration behövs.

**Delägarvarianten** står beskriven i 4.8 och upprepas inte här.

**Lås exportens fältlista först.** Detta är vad steg 1 i byggordningen betyder: bestäm exakt vilka fält sammanställningen behöver och låt datamodellen följa av det. Själva PDF-genereringen är steg 13. Låser man inte fältlistan tidigt upptäcks saknade uppgifter när det är för sent att samla in dem.

---

## 9. Uttryckligen utanför scope

- Ingen integration mot Skatteverket – e-tjänsten har ingen import
- Ingen OCR i klassisk mening. Dokumentavläsning sker via språkmodell på hela dokumentet – se avsnittet Dokumentavläsning nedan
- Ingen automatisk produktkategorisering av kvittorader. Volymen är fel för det (~20 relevanta inköp per år) och felaktiga förval blir tyst godkända, vilket producerar fel underlag med självförtroende
- Ingen automatisk uppdelning av entreprenörsfakturor i arbets- och materialkostnad – appen efterfrågar inte den uppdelningen alls
- Ingen värderingsintegration i v1. Lägg ett värderingsfält per tidpunkt i modellen och fyll det manuellt tills användarvolymen motiverar ett leverantörsavtal
- Appen ger inte skatterådgivning. Vid gränsfall ska den hänvisa till Skatteverkets upplysningstjänst

### Dokumentavläsning

**Modellen läser hela dokumentet, inte första sidan.** En flersidig PDF skickas som dokument i sin helhet, aldrig som en bild av sida 1. Fakturor har nästan alltid totalbeloppet sist; läses bara första sidan hamnar specifikationens första rad i totalbeloppsfältet, och felet syns inte förrän någon jämför med papperet.


När en bilaga valts skickas den till en språkmodell. Ingen egen OCR, ingen artikelkategorisering.

**Svaret bär fler fält än de tre som syns tydligast.** Datum, totalbelopp inklusive moms och leverantör är de som fyller formulärets huvudfält, men modellen svarar också om ROT – och är det beloppet ifyllt fälls ROT-raden ut, enligt flödet i 6.1.

**Kostnaden skapas som utkast så snart en fil valts.** Då finns ett `kostnad_id`, filen laddas upp direkt till sin riktiga plats i lagringen, och analysen läser den därifrån. Filen laddas upp en gång, inte två.

Alternativet – en tillfällig plats som städas i efterhand – ger dubbel uppladdning på mobil och föräldralösa filer varje gång någon stänger fliken mitt i. Ett utkast i databasen är ett bättre problem: det är synligt, det tillhör en användare, och det går att rensa eller fylla i.

**Utkastet är en verklig funktion, inte en teknisk biprodukt.** Avbryter användaren mitt i inmatningen ligger kvittot kvar med sin bild. Att fånga kvittot är det brådskande; belopp och anteckning kan fyllas i senare. Ett utkast utan belopp visas i listan med sin bild och en uppmaning att komplettera, och räknas inte in i någon summa.

Utkast som blivit liggande utan att kompletteras hör hemma i kvittolistan som allt annat – de är kostnader som saknar uppgifter, inte skräp att rensa bort automatiskt.

**HEIC måste konverteras före analys.** Språkmodellen kan inte läsa formatet, och det är standardformatet på iPhone – alltså exakt de bilder produkten finns till för. Samma konvertering som används för miniatyrer körs i minnet före anropet. Att hoppa över HEIC tyst innebär att funktionen inte fungerar för majoriteten av kvittofoton.

**Svaret sparas på bilagan, i en egen kolumn.** Tillagd 2026-11-21, nullbar, och den bär modellens svar som det kom – inklusive fältet om ROT-basen och dess citat. Skälet är att en avläsning annars inte går att pröva i efterhand: när totalbeloppet uteblev den 18 november fick undersökningen **härleda** vad modellen måste ha svarat, eftersom svaret var borta. En härledning är ett sämre bevis än en avläsning, och den kostar varje gång.

**Tre villkor gör det försvarbart**, och de hör ihop: kolumnen innehåller **samma uppgifter som redan står på kvittot** – belopp, datum, leverantör – bara i svarets form; den **lämnar aldrig appen**; och den **raderas med kvittot**, i samma operation som bilagan och filerna, utan egen livslängd. Den är därmed inte en ny sorts uppgift om användaren, bara en ny plats för den hon redan lämnat.

**Integritetspolicyn säger det i avsnitt 2**, under kvitton och fakturor. En användare som vill veta vad vi sparar om henne ska kunna se allt på ett ställe; en kolumn som bara står i en migrering är ett löfte som inte hålls.

**Kolumnen är additiv och får vara tom.** Befintliga bilagor saknar svaret och ska inte fyllas i efterhand – det fanns inte att spara. Tomt betyder *vet inte*, aldrig *inget svar gavs*.

### Visningsversion

Varje bildbilaga lagras i tre former:

| Form | Används till | Anmärkning |
|---|---|---|
| Original | Bevisning, zip-arkivet | Rörs aldrig. HEIC sparas som HEIC |
| Visningsversion | Helskärm, PDF-paketet | JPG, längsta sidan omkring 2 000 px |
| Miniatyr | Listor och miniatyrrad | JPG, liten |

**Visningsversionen skapas vid uppladdningen**, inte när den behövs. Konverteringen sker ändå redan i det ögonblicket – HEIC måste konverteras före dokumentavläsningen, och den fullstora bilden finns alltså i minnet men kastas bort. Att spara den är nästan inget extra arbete.

Alternativet, att konvertera originalet när PDF-paketet byggs, lägger den tyngsta och mest felbenägna operationen i produktens sämsta ögonblick: användaren ska deklarera, har fyrtio bilagor, och ett konverteringsbibliotek som inte laddar gör paketet obrukbart just då. Samma princip som gäller uppladdningar gäller här – det riskabla görs medan användaren är kvar och kan försöka igen.

**Versionen gäller alla bildbilagor, inte bara HEIC.** Ett vanligt telefonfoto är flera megabyte, och fyrtio av dem ger ett PDF-paket på över hundra megabyte som inte går att mejla. Nedskalningen håller paketet hanterbart utan att göra texten på ett kvitto oläslig.

PDF-bilagor har ingen visningsversion. De fogas in som sidor i original.

**Befintliga bilagor saknar versionen** och behöver fyllas på i efterhand. Det ska ske som ett engångsjobb med logg, inte tyst vid första visning – en bilaga som inte gick att konvertera måste synas, inte försvinna.

**Misslyckas konverteringen blockerar den aldrig uppladdningen.** Originalet är sparat, och det är det som är bevisningen. Saknas visningsversionen får bilagan en platshållarsida i PDF-paketet, precis som en bilaga som inte gick att läsa.

**Avläsningen blockerar aldrig, men den är aldrig tyst.** Nätverksfel, oläsbart dokument, timeout, saknad nyckel, slut kvot – inget av det får hindra användaren från att spara. Formuläret fungerar exakt som utan analys.

Men "sväljs" får inte betyda att användaren inget får veta. Ett formulär som ser likadant ut vare sig avläsningen lyckades, misslyckades eller aldrig kördes gör att tomma fält sparas utan att någon märker det – det är det som hände när appen testades av någon annan än den som byggt den.

Efter att bilagan laddats upp har fältgruppen därför tre tillstånd:

| Läge | Vad användaren ser |
|---|---|
| Allt avläst | "Belopp, datum och leverantör är ifyllda från kvittot – kontrollera att de stämmer." Inga rader under fälten |
| Något fält kunde inte läsas | En ruta överst som säger vad som saknas, och en mening **endast** vid de fält som saknas. Se `docs/design.md`, *När något inte kom med* |
| Avläsningen kördes inte | Ett meddelande över hela fältgruppen: kvittot är sparat, uppgifterna får fyllas i själv |

**Säg inte samma sak två gånger.** Ett meddelande över gruppen och sedan en identisk rad under varje fält gör ett kort formulär till en vägg av text, och då slutar raderna betyda något. Lyckades allt bär gruppmeddelandet beskedet ensamt. Lyckades två av tre är det den tredje som ska ha text – den raden betyder då något, just för att den är den enda.

**Och texten får inte antyda ett fel som inte finns.** "Fälten som kunde läsas är ifyllda" låter som om något misslyckats, och skapar oro när allt gick igenom. Lyckades alla tre ska meddelandet säga det rakt ut.

Gränsen går vid uppladdningen. Innan bilagan är uppe är ingenting sagt om fälten, eftersom det brådskande – att fånga kvittot – inte är klart. Efteråt handlar allt om vem som fyller i, och då ska det synas.

Det tredje läget täcker felen som inte är modellens: API:et svarar inte, nyckeln saknas, kvoten är slut. Meddelandet ska aldrig vara tekniskt – användaren behöver veta att kvittot är sparat och att fälten står tomma, inte varför.

**Endast belopp i svenska kronor fylls i.** Är dokumentet i annan valuta returneras beloppet som null. All beräkning i appen antar kronor, och ett eurobelopp som hamnar i ett kronfält ger ett felaktigt underlag utan att något ser konstigt ut. Modellen ska uttryckligen instrueras att returnera null när valutan inte är SEK.

**Värdena är förslag som ska granskas.** Ett belopp som lästs fel och sparats utan att någon tittat är värre än ett tomt fält, eftersom det ser rätt ut i underlaget flera år senare. Gränssnittet ska säga att fälten fyllts i automatiskt och behöver kontrolleras.

**Modellvalet ska stå i proportion till uppgiften.** Att läsa ett par fält ur ett kvitto är enkelt; använd den minsta modell som klarar det tillförlitligt och byt uppåt bara om träffsäkerheten visar sig otillräcklig. Kostnaden per anrop skiljer en storleksordning mellan modellerna, och kvaliteten på just den här uppgiften gör det inte.

---

## 10. Byggordning

Byggordningen är en **tunn skiva genom hela produkten först**, inte lager för lager. Målet med etapp A är att kunna gå från konto till färdigt deklarationsunderlag utan att någon del är polerad. Först när flödet går att använda hela vägen är det meningsfullt att fördjupa enskilda delar.

### Etapp A – genomgående flöde

**Listan beskriver ordningen, inte läget.** 2026-10-27 var allt till och med steg 14 byggt och synligt i koden utom steg 11, inkorgen, som ersattes av flödet i avsnitt 2b. Vad som är gjort syns i koden och i `docs/design.md`.

1. **Datamodell och exportformat** – definiera K6A-utdata först, låt schemat följa
2. **Inloggning** – Supabase Auth med e-post, ingen registreringsdesign, bara fungerande
3. **Onboarding** – skapa bostad med upplåtelseform och köpekontraktets datum
4. **Projekt** – skapa med frågeträdet, lista, öppna
5. **Kostnad** – manuell inmatning av belopp, datum, leverantör, koppling till projekt
6. **Översikt** – årssumma mot tröskeln, projektlista
7. **Exportvy** – K6A-sammanställningen på skärm med de två summorna. Ingen PDF, inga bilagor, bara talen och raderna

Efter steg 7 finns en app du kan använda på riktigt med ditt eget kvitto, hela vägen till ett underlag. Det är den punkt där produkten går att bedöma.

### Etapp B – gör den bra

8. Design och skrivbordsvy
9. Filbilagor och arkiv
10. Uppdelning av kvitton på radnivå
11. Inkorg för okopplade kostnader
12. Entreprenörsgrenen med ROT
13. PDF-export med bilagepaket
14. Arkivexport som zip
15. Notiser

Ordningen inom etapp B styrs av vad som skaver när du använt etapp A, inte av listan ovan.

---

## 11. Testdata

Seeda från ett riktigt kvitto. Detta är hämtat från Bauhaus, Bromma, 2026-08-22, betalt med kort, totalt 1 020,95 kr inklusive 25 % moms.

| Artikel | Belopp | Fördelning |
|---|---|---|
| XT KORT VINKELPENSEL | 179,00 | projekt |
| ELITE ROLLERSET 18 C | 169,00 | projekt |
| PRECISION INOMHUS PR | 94,95 | projekt |
| LIVING VÄGGFÄRG HE | 349,00 | projekt |
| TORKSTATIV SUSSI BLA | 229,00 | privat |

Projektsumma 791,95 kr, privat 229,00 kr.

Kvittot är valt för att det innehåller de tre saker som gör inmatningen svår: avkortade artikelnamn från kassasystemet, en privat artikel bland projektmaterialet, och belopp med både tusentalsavgränsare och decimaler.

Seeda även ett projekt kopplat till kvittot ("måla sovrum", 2026) och två fiktiva projekt så att årssumman hamnar under tröskeln – det är det tillstånd flest användare befinner sig i och det som är svårast att formulera i gränssnittet.

Projektet seedas med frågeträdets svar, inte med en kategori: **fältet `kategori` är borttaget** – se *Projekt* ovan.

---

## 12. Fastställda tekniska val

| Område | Val |
|---|---|
| Ramverk | Next.js (App Router), mobilanpassad webb |
| Databas | Supabase Postgres |
| Auth | Supabase Auth, enkel inloggning från start |
| Filer | Supabase Storage |
| Namngivning | Svenska genomgående, ASCII-translittererat |
| Tester | Domänregler + nödvändiga flöden |
| Export | Ingår i v1, hela vägen till PDF |
| PDF-sidor | Renderas i webbläsaren med pdf.js; serversidan läser bara sidantalet |

Supabase valdes för att databas, auth och filhantering ska komma från samma leverantör. Alternativet Vercel Postgres plus Blob saknar auth och hade krävt en fjärde tjänst.

Kostnadsinmatning sker manuellt, via filuppladdning och via kamera. På mobil webb räcker `<input type="file" accept="image/*" capture="environment">` – inget kamera-API behövs.

Fillagringen är värd särskild omsorg. Bilagorna är produktens mest långlivade värde: de ska överleva tio–tjugo år och en eventuell nedläggning av tjänsten. Bygg export av hela arkivet som en tidig funktion, inte en sen.

### PDF-sidor renderas i webbläsaren

Flersidiga PDF:er visas sida för sida, och sidorna ritas i användarens webbläsare med pdf.js. Serversidan läser bara hur många sidor filen har, lagrat i `bilaga.sidantal`, så att bläddraren vet hur många sidor som finns innan filen laddats ned.

**Bildens mått lagras av samma skäl.** `bilaga.bredd` och `bilaga.hojd` sätts vid uppladdningen, när bilden ändå finns i minnet för konverteringen och miniatyren. Utan dem vet sidan inte hur hög förhandsvisningen blir förrän filen hämtats, och reserverar då för lite yta: allt under hoppar nedåt när bilden landar. Uppmätt 2026-09-23 till 357 px, alltså en halv telefonskärm som rör sig under tummen precis när man ska trycka.

Måtten gäller bildbilagor. För en PDF ger första sidans proportioner samma sak och läses när sidantalet läses.

**Befintliga bilagor saknar måtten** och fylls på med ett engångsjobb med logg, samma mönster som visningsversionen. Tills dess reserveras ytan efter ett stående format, eftersom ett kvitto oftast är avlångt – det ger ett mindre hopp än att reservera för lite.

**Rendera inte på serversidan.** Det prövades 2026-09-18 och misslyckades: pdf.js ritar mot en canvas som Node saknar, och både `@napi-rs/canvas` och `node-canvas` kastar fel i pdf.js egen ritkod på vanliga fakturor med logotyp eller inbäddade bilder – oberoende av vilken canvas som används. Webbläsaren har en riktig canvas, och samma fil renderades där korrekt.

**Inte MuPDF.** Det renderade samma fil felfritt, men är AGPL. För en tjänst som tar betalt innebär det antingen att publicera hela källkoden för varje nätverksanvändare, eller att köpa en kommersiell licens. Det beslutet ska inte smyga in via ett renderingsbibliotek.

Bara den visade sidan och dess grannar ritas, eftersom bläddraren visar en sida i taget. En inskannad faktura på tjugo sidor ska inte fylla minnet på en äldre telefon. Går en PDF inte att rendera visas den generiska ikonen med en länk till filen.

Förhandsvisningen före uppladdning och bläddraren delar samma kod i `src/lib/pdfjs-klient.ts`.

### Bilagor och lagring

**Bucketen är privat. Alltid.** Bilagorna är kvitton och fakturor med belopp, leverantörer och datum – ekonomiska handlingar som aldrig får ligga på en publik URL. En publik bucket innebär att vem som helst med länken kan läsa filen, för alltid, utan inloggning.

**Åtkomst sker via signerade URL:er med kort livslängd**, genererade på servern efter att behörigheten kontrollerats mot medlemskapet. Klienten får aldrig en permanent länk, och servern litar aldrig på en sökväg som kommit från klienten – den härleds alltid från kostnadens id och användarens behörighet.

**Sökvägsmönster:** `{bostad_id}/{kostnad_id}/{slumpat_filnamn}`. Användarens ursprungliga filnamn sparas i databasen, inte i sökvägen – filnamn från telefoner kan innehålla tecken som bryter sökvägar, och ett gissningsbart mönster gör åtkomstkontrollen till enda skyddet.

**Tillåtna format:** JPG, PNG, HEIC och PDF. Max 10 MB per fil.

**HEIC kräver särskild hantering.** Det är standardformatet på iPhone och kan inte visas av någon webbläsare. Filen ska sparas i original – det är originalhandlingen – men en visningsbar miniatyr i JPG genereras vid uppladdningen. Utan det ser användaren ett tomt fält där kvittot borde vara, vilket är precis det fel som förstör förtroendet för ett arkiv.

**Bilagor raderas aldrig automatiskt.** Arkiveras eller avklassificeras en kostnad ligger filen kvar. Radering sker endast på uttrycklig begäran från användaren, och då tas både fil och databaspost bort.

**Arkivexport tidigt.** En funktion som laddar ner samtliga bilagor som ett zip-arkiv med begripliga filnamn. Den ska finnas långt innan användaren behöver den, eftersom hela produktens löfte är att dokumentationen finns kvar.

Exporten innehåller **bara bilagorna**, ingen databasfil. Den finns för den som vill lämna tjänsten och ta med sig sina kvitton, och för den användaren är en JSON-fil inte till någon hjälp. Det innebär att filnamnet och mappstrukturen måste bära hela betydelsen – en zip full av `a3f9-2.jpg` uppfyller inte löftet, den bara ser ut att göra det.

Mapp per kalenderår enligt kvittots datum, och `utan-datum` för kostnader som saknar det:

```
2026/2026-04-14 BAUHAUS 1997,05 kr.jpg
2026/2026-04-18 JULA Bromma 248,90 kr.pdf
2025/2025-03-05 K-Bygg Sverige AB 4659 kr.jpg
utan-datum/Jans Maleri AB 34425 kr.jpg
```

Saknas leverantör används anteckningen, och saknas båda skrivs bara datum och belopp. Har en kostnad flera bilagor numreras de `-2`, `-3` efter beloppet. Tecken som är otillåtna i filnamn på Windows ersätts med bindestreck, och zip-filen märks som UTF-8 så att åäö överlever.

**Bygg zip-filen i webbläsaren, inte i serverfunktionen.** Bilagorna går redan direkt mellan webbläsare och lagring via signerad URL, av samma skäl: en serverfunktion som drar hela arkivet genom sig slår i storleks- och tidsgränser så snart arkivet blir stort, och det blir det med tiden. Servern producerar listan med signerade URL:er och filnamn; webbläsaren hämtar och packar.

**En ofullständig zip får aldrig levereras tyst.** Misslyckas en nedladdning ska användaren få veta vilka filer som saknas, av exakt samma skäl som en uppladdning alltid bekräftas. En arkivexport som tyst tappar tre kvitton är värre än ingen arkivexport alls, eftersom användaren tror sig ha allt.

---

## 13. Drift och felrapportering

**Målet är inte att undvika fel, utan att veta om dem.** Hittills har varje fel i appen upptäckts genom att en person klickat runt och tagit skärmbilder. Det fungerar så länge den personen är den enda användaren. I samma sekund som någon annan loggar in slutar det fungera: de allra flesta som stöter på något trasigt berättar det inte, de slutar använda appen och drar slutsatsen att den inte höll vad den lovade.

Tre saker ska uppnås, i fallande ordning av betydelse.

**1. Du får veta att något gick sönder, och för vem.** Ett fel i webbläsaren eller på servern ska landa någonstans där det går att läsa i efterhand, med tillräckligt sammanhang för att gå att återskapa: vilken sida, vilket anrop, vilken användare. Tystnad ska aldrig vara den normala responsen på ett fel.

**2. Användaren ser något begripligt i stället för ingenting.** Ett fel som bara försvinner är värre än ett felmeddelande. Särskilt gäller det uppladdningen, där hela produktlöftet är att kvittot faktiskt sparades – ett tyst misslyckande där är det värsta som kan hända i den här appen.

**3. Den sovande databasen ser inte ut som en trasig app.** Gratisnivån i Supabase pausar databasen efter en veckas inaktivitet, vilket är exakt den här appens rytm: man lägger in ett kvitto och återkommer om tre månader. Den som loggar in efter uppehållet får i dag ett anslutningsfel. Antingen hålls databasen vaken, eller så känns läget igen och förklaras i klartext.

**Ingen personlig information i felrapporterna.** Kvittobilder, belopp, leverantörer och adresser ska aldrig följa med. Ett användar-id räcker för att kunna koppla ett fel till en person. Rapporteringen är ett driftverktyg, inte en andra kopia av databasen.

Att felsammanhanget bara innehåller sida, anrop och användar-id är ett medvetet vägval, inte en tillfällig begränsning – det ska inte utökas. Varje fält utöver dessa tre är en väg tillbaka till kvittobilder, belopp eller andra personliga uppgifter.

**Användaren sätts på scopet, aldrig per fångstplats.** `Sentry.setUser({ id })` anropas tidigt i begäran, i `hamtaAnvandare()`, och en gång på klienten nära rot-layouten. Skälet är att de flesta fel fångas automatiskt – av Next-integrationens egen krok eller av `error.tsx` – och de vägarna vet ingenting om sessionen. Sätts användaren bara där koden själv rapporterar blir de allvarligaste felen, de oväntade, just de som saknar avsändare.

Bara id:t. Aldrig e-post, aldrig namn.

**Ingen URL som bär en nyckel får lagras.** Query-strängen strippas ur alla fetch- och xhr-breadcrumbs, oavsett domän. En signerad länk mot lagringen bär en token som ger åtkomst till en privat kvittobild utan inloggning – det är samma sorts hemlighet som en `Authorization`-header, bara i annan form, och filtreringen missar den om den letar efter förbjudna fältnamn i stället för efter mönster i strängvärden.

**Sökvägen mot lagringen stryks också.** En länk till en bilaga innehåller `bostad_id` och `kostnad_id`. Var för sig är de bara främmande nycklar, men tillsammans med användar-id:t blir breadcrumb-spåret en logg över vilka kvitton en viss person öppnat. Det är precis vad regeln ovan menar med en andra kopia av databasen. Felsökningsvärdet går inte förlorat: att ett bilageanrop misslyckades och med vilken status syns fortfarande, bara inte vilket kvitto det gällde.

**Filtreringen i koden är inte heltäckande, och det går inte att göra den heltäckande.** Sentry härleder geografisk plats – ort, region, land – ur IP-adressen på den anslutning som levererar händelsen. Det sker hos Sentry, efter att eventet lämnat servern, och kan därför inte stoppas av `beforeSend` eller någon annan inställning i koden. Varken `sendDefaultPii: false` eller "Prevent Storing of IP Addresses" räcker; den senare tar bort adressen men lämnar den härledda platsen kvar.

Inställningen "Prevent Storing of IP Addresses" har dessutom en bekräftad bugg: adressen scrubbas, men geo-datat räknas ut dessförinnan och blir kvar. Det som fungerar är en regel under Advanced Data Scrubbing i organisationens inställningar: `[Remove] [Anything] from [$user.geo.**]`. Den är satt på organisationsnivå, så den gäller även framtida projekt. Den som en dag läser filtreringskoden och drar slutsatsen att allt skydd ligger där har fel – en del av det ligger i ett kontogränssnitt hos en leverantör, och följer inte med repot.

**Regeln om bekräftad uppladdning saknar testtäckning.** De tysta fel som hittades i uppladdningsflödet visar att en formulering i en fil inte räcker. Det behövs ett test som fångar en misslyckad uppladdning som ändå tolkas som lyckad.

---

## 14. Konto och integritet

### Integritetspolicyn

Texten ligger i `src/innehall/integritetspolicy.md` och visas på en egen sida, `/integritetspolicy`, som går att nå utan inloggning – den ska kunna läsas innan kontot skapas.

**Appen ändrar aldrig i policytexten.** Den renderas som den står. Ändringar görs i filen av den som ansvarar för policyn, och datumet i slutet uppdateras samtidigt.

**Registreringens steg 1 har en undertext** under knappen, som länkar till både användarvillkoren och integritetspolicyn. Lydelsen står i `docs/design.md` under *Användarvillkoren godkänns med en mening, inte med en ruta*.

**Ingen kryssruta.** Behandlingen bygger på avtal, inte samtycke – kravet är att informera, inte att be om lov. En kryssruta signalerar ett samtycke som inte är den rättsliga grunden, och den gör registreringen ett steg längre utan att ge något. Villkoren godkänns genom att kontot skapas.

Länken finns också i inställningarna, med raden om hur man begär radering under den.

### Användarvillkoren

**Infört 2026-12-03, beslutat av Kristoffer.** Till dess stod här att tjänsten inte har några villkor, bara integritetspolicyn. Det ändrades för att produkten räknar fram tal som förs in i en deklaration: villkoren säger att appen inte ger skatte- eller juridisk rådgivning, att användaren själv ansvarar för sin deklaration och för att kontrollera talen, och begränsar ansvaret för fel i beräkningen.

Texten ligger i `src/innehall/anvandarvillkor.md` och visas på `/villkor`, som går att nå utan inloggning. Den renderas som den står, på samma sätt som integritetspolicyn, och datumet i slutet uppdateras när texten ändras. Integritetspolicyns avsnitt 3 säger att avtalet den bygger på är användarvillkoren.

**Villkoren ska läsas av en jurist före lansering**, särskilt ansvarsbegränsningen: mot konsumenter kan en för bred friskrivning jämkas enligt 36 § avtalslagen.

### Kontoradering

**Raderingen görs inte i appen. Den begärs.** Beslutat 2026-10-02. Inställningssidan har ingen raderingsknapp; den har i stället en kort text om vilken adress man mejlar och att svaret kommer från en människa. Skälen, och felet som avgjorde det, står i `docs/design.md` under *Samägande – medlemskapet*.

**Policyn måste säga samma sak.** Lovar den en självbetjäning som inte finns är löftet osant – och det var just det argumentet som gjorde att den här funktionen byggdes först. Policyn ändras i samma commit som gränssnittet.

**Logiken finns kvar och ska inte ruttna.** `raderaKonto` nås av ett kommando, inte av en serveråtgärd, och är oförändrad i sak:

1. Filerna i lagringen – original, visningsversion och miniatyr för varje bilaga
2. Databasposterna – kostnadsrader, bilagor, kostnader, projekt, medlemskap, bostad
3. Användarkontot i Supabase Auth

Filerna först, eftersom en databaspost som raderats utan sin fil lämnar en föräldralös bilaga i lagringen som ingen längre vet om. Det är exakt det policyn säger inte ska hända.

**Är användaren ensam medlem** i en bostad raderas bostaden med allt som hänger på den. **Finns fler medlemmar** tas bara medlemskapet bort, och arkivet ligger kvar hos de andra. En separation får aldrig radera den andras arkiv.

**Kommandot skriver ut vad som kommer att raderas innan det frågar.** En rad per bostad, med antal kvitton. Det tar också en kopia av bilagorna i de bostäder som ska raderas och stannar innan frågan om en enda fil saknas. Uppräkningen som annars hade stått i gränssnittet har alltså flyttat till den som svarar på mejlet – den är inte borta.

**Misslyckas något ska det synas** i utskriften. Ingenting får vara halvraderat utan att någon vet om det.