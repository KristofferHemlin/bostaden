# Design

**Tal ur regelregistret skrivs ut här bara som en del av en skärmtext.** Tröskelbeloppet, årtalen för den bakre gränsen och femårsfönstrets längd har sin enda definition i `CLAUDE.md`. Den här filen citerar lydelser som användaren ska möta, och de innehåller ibland ett tal – men **koden hämtar talet ur regelparametern och sätter in det**, som exportvyns tröskelruta redan gör. Ändras en parameter faller testet som jämför skärmtexten med den här filen, och då uppdateras filen först och koden sedan. Det är rätt ordning och den enda som inte tyst glider isär.

**Och filen beskriver hur appen ser ut, inte vad som är byggt.** Står något som ett krav utan att finnas är det ett önskemål, och det ska stå i klartext i samma stycke. En designfil som i tysthet samlar ofyllda löften blir en kravlista ingen beslutat om.

*Genomgången mot koden 2026-10-27: tjugotvå ställen rättade — ett dubblerat avsnitt och ett borttaget gränssnitt som levde kvar, sex påståenden om appen som inte stämde, fyra önskemål som stod som krav, och elva lydelser eller hänvisningar som pekade fel. Den gamla texten står kvar bara där den är lockande att skriva tillbaka; i övrigt är rättelsen ren, och `git log` bär historiken.*

## Datumen, sedan 2026-12-21

**Beslutat av Kristoffer 2026-12-21, se *Datumen* i `CLAUDE.md`.** Ett kvitto har ett enda datum, kvittots eller fakturans, och det avgör året. Inget betaldatum frågas efter eller visas, och *obetald* finns inte. Köpet och försäljningen har köpekontraktets datum, inte tillträdets.

- Kvittots fält heter ***Datum på kvittot eller fakturan***, med hjälptexten *"Det avgör vilket år kvittot hör till."*
- Bostadens fält heter ***Datum på köpekontraktet***, med hjälptexten *"Dagen ni skrev under."* Försäljningens fält heter *Försäljningsdatum enligt köpekontraktet* sedan 2027-01-01, med samma hjälptext, så att hon inte fyller i köpets datum.

**Stycken längre ned som beskriver vad som hände före 2026-12-21 står kvar som historia.** Där de beskriver hur appen ska se ut gäller det här avsnittet.

## Känslan

Innehållet är torrt och byråkratiskt – kvitton, blanketter, skatteregler. Tjänsten ska ändå kännas som ett hem, inte som en myndighet. Det är ett arkiv över något användaren bryr sig om, inte en bokföringsapp.

Lugn, varm, ordnad. Något man öppnar utan att sucka.

Visuellt ligger referensen närmare ett bokomslag än en dashboard: platta ytor, mjukt geometriska former, tryckt snarare än renderat. Logotypen har inga konturer alls – ytorna möts direkt.

---

## Färger

Härledda ur logotypen. Använd tokens, aldrig hex direkt i komponenter.

Paletten mättes 2026-09-29 och gjordes om till ett system. Alla tal nedan är kontrastkvoter enligt WCAG; gränsen för brödtext är 4,5 och för stor text 3,0.

```css
--yta-bas:        #F0E9DF;  /* sidbakgrund – varm off-white, aldrig vit */
--yta-upphojd:    #FAF6F0;  /* kort och paneler */
--yta-nedsankt:   #E4D8CC;  /* inputfält, progressspår */

--text-primar:    #0C2430;  /* petrolblå – ersätter svart */
--text-sekundar:  #4A5C66;  /* all sekundär information, inklusive hjälptexter */
--text-dampad:    #6B7C85;  /* endast text ingen behöver läsa – se regeln nedan */

--accent:         #A94E22;  /* handling: primärknappen och allt som bär ljus text */
--accent-ljus:    #CC6631;  /* stora märken och ikoner, aldrig under brödtext */
--accent-mork:    #8B401C;  /* hover och nedtryckt */

--sand:           #D8C0A8;  /* sekundärknappens yta, förklarande rutor */
--sand-mork:      #B99A76;  /* sekundärknappens kant, progressfyllning under tröskeln */

--linje:          #D1C5B6;

--bg-klart:       #C9D1C6;  /* bekräftelser – förklaringar bär --sand */
--text-klart:     #3D5E3A;

--fel-yta:        #F3DCCB;  /* rutan för fel e-post eller lösenord, och rutan för något som fattas */

--andel-yta:      #F6E6D8;  /* endast rutan för andelar över 100 %, i inställningarna och i inbjudan */
--andel-kant:     #E7C9AF;
```

**`--fel-yta` infördes 2026-12-13**, med registrerings- och inloggningsflödet som Kristoffer godkände samma dag. Den bär en enda ruta: *"Fel e-post eller lösenord."* på inloggningen, med text i `--accent-mork` (5,59 mot ytan). Det är en ljus ton av accenten, ingen signalröd, och sedan 2027-01-01 bär den också rutan i *När något inte kom med*.

**`--andel-yta` och `--andel-kant` infördes 2026-12-14**, med inställningssidans nya form. De bär en enda ruta: meningen om att andelarna inte går ihop i kortet *Tillgång*. Texten i rutan är `--text-primar`. **Sedan 2026-12-18 bär de också samma ruta under delägarens andel i steget *Bjud in en delägare*** – beslutat av Kristoffer, samma mening om samma sak.

### Ytstegen

Tre nivåer, och bara tre: **sida, kort, nedsänkt**. En ny yta läggs aldrig in mitt emellan – hela paletten ligger inom ett smalt ljushetsspann, och ett fjärde steg skulle inte gå att uppfatta.

Att stegen är små är avsiktligt och ger det platta, tryckta uttrycket. Följden är att **ytskillnad ensam inte räcker för att bära en gräns som spelar roll**. Ett kort avgränsas av sin yta plus sin 1px `--linje`; en knapp av sin form.

### Två textfärger bär information, den tredje bär ingenting

`--text-primar` och `--text-sekundar` är de enda som får bära något användaren behöver läsa. Sekundär ligger på 6,47 mot kort och 5,78 mot sidan – den är dämpad på riktigt och ändå läsbar.

**`--text-dampad` används bara för text ingen behöver läsa.** Sidräknaren på en flersidig PDF, en etikett på en miniatyr. Aldrig hjälptexter, aldrig statusrader, aldrig förklaringar. Den ligger på 4,02 mot kort och 3,09 mot inputfält, alltså under gränsen för brödtext, och det var därför hjälptexterna var svårlästa på telefon.

**Dämpning görs med storlek och vikt, inte med en tredje färg.** En hjälptext under ett fält är `--text-sekundar` i mindre grad, inte en blekare färg. Tre dämpade nivåer får inte plats på en ljus varm bakgrund utan att den understa faller under kravet.

### Minsta textstorlek är 14 px

**Ingen text användaren kan behöva läsa går under 14 px.** Inte hjälptexter, inte statusrader, inte versala avdelningsrubriker, inte summeringsetiketter, inte friskrivningen, inte underrader som förklarar varför ett belopp är noll. "Dämpning görs med storlek" betyder 14 px mot 16, inte 12 mot 16.

Golvet gällde redan när hjälptexterna lyftes från `--text-dampad`, men det stod bara som en hänvisning på ett annat ställe och aldrig som en regel – och en regel som inte står skriven finns inte. 2026-10-06 räknades ungefär **fyrtiofem ställen under golvet**: nio versala avdelningsrubriker på 12 px, ett tiotal 10 px-texter i bilagevyn och i nytt kvitto, en på 11 px, och resten hjälptexter och förklaringar på 12 px. Fyra satt i deklarationsunderlaget, friskrivningen inräknad – den text som minst av alla ska vara svårläst.

Skälet att golvet inte är en riktlinje: produkten används av bostadsägare i alla åldrar, på telefon, ofta med kvittot i andra handen. En förklaring på 12 px som ingen läser är samma sak som ingen förklaring, och då är det bättre att stryka meningen än att krympa den.

**Ett undantag, och bara ett: en bokstav som används som ikon.** Tecknet "i" i en informationsknapp är en symbol, inte ett ord – det läses inte, det trycks på, och dess tryckyta följer 44 px-regeln som allt annat tryckbart. Allt som ser ut som ytterligare ett undantag är en mening som ska vara kortare, inte mindre.

**Versala avdelningsrubriker är 14 px med spärrningen kvar.** Versaler och spärrning är idiomet som gör dem till rubriker. Storleken är inte en del av idiomet. De låg på elva ställen som kopior av samma klassrad och bor sedan 2026-10-17 i `Avdelningsrubrik`; ett idiom upprepat elva gånger var skälet att tio av dem kunde ligga kvar på 12 px medan exportens höjdes.

**Ett ställe är kvar under golvet, med flit: sidräknaren under en PDF-miniatyr, på 9 px.** Den sitter i en remsa med fast höjd på 15 px och `overflow-hidden`, så 14 px kan klippa glyferna – bredden räcker, höjden är frågan. Att höja remsan krymper miniatyren, och ingen av oss har kunnat se komponenten: det krävs en flersidig PDF, och ingen finns i testdatan.

Här korsar två regler i den här filen varandra, och det är värt att se innan någon löser det snabbt. Stycket om `--text-dampad` räknar uttryckligen upp *"sidräknaren på en flersidig PDF"* som text ingen behöver läsa. Är det sant hör den inte under golvet alls; är det inte sant ska den vara 14 px och remsan växa. **Avgörs med en riktig PDF på en telefon, inte i en diskussion** – den dagen går det att se om siffran bär något eller bara upprepar vad bladdraren redan visar.

### Orange betyder handling, ingenting annat

Högst ett orange element per skärm, och det är primärknappen.

**Undantaget är registreringens stegprickar.** Den aktiva pricken är `--accent` på en skärm som också har en primärknapp. Det är avsiktligt: pricken är inte en handling utan en plats i ett förlopp, och den lånar accenten för att säga *här är du* på en skärm där knappen säger *gå vidare*. Regeln ovan gäller element som ser ut att gå att trycka på; en prick på fyra pixlar gör inte det. Undantaget står här för att det annars läses som ett fel varje gång någon jämför de två reglerna.

**`--accent` är knappens färg** och den enda orange som får bära ljus text: 5,13 mot `--yta-upphojd`. Den tidigare tonen `#CC6631` gav 3,54 och klarade alltså inte brödtextkravet på en knappetikett.

**`--accent-ljus` är kvar för stora märken och ikoner** där texten inte ska läsas som brödtext – ett stort tal, en ikon, en grafisk detalj. Den bär aldrig text i gränssnittsstorlek.

Orange är aldrig en statusfärg. Ett tillstånd som är avklarat sägs med ord, inte med färg – ett fullt orange progressfält bredvid en orange knapp ger två saker som skriker och ingen hierarki mellan dem.

**Tyngd på en skärm utan orange bärs av rubriken och en upphöjd yta**, aldrig av en färg som lånas in för att fylla tomrummet. En vy utan primärhandling ska vara lugn, inte livlös – och lösningen är typografisk storlek, inte kulör.

### Tryckbart och skrivbart skiljs åt med form

**Sekundärknappen har en 1px kant i `--sand-mork`.** Utan den låg den på 1,25 i kontrast mot inputfältet och lästes som ett tomt fält – det var samma fynd som att någon inte förstod att ROT-raden gick att öppna.

**Inputfält har ingen kant.** Fylld yta med kant betyder tryck; fylld yta utan kant betyder skriv. Regeln är formen, inte färgen, och den håller även för den som inte skiljer färgerna åt.

### Meddelanderutor

**Formen:** `--sand` som bakgrund för en förklaring, `--text-primar` som text, samma hörnradie som inputfält, ingen ram och ingen ikon.

**En förklaring bärs av sand, en bekräftelse av grönt.** Skillnaden är inte hur viktig rutan är utan vad den är: en förklaring hör till sidan och har stått där hela tiden, medan en bekräftelse är en händelse som just inträffat. "Sammanställningen följer Skatteverkets hjälpblankett" är det förra. "Belopp, datum och leverantör är ifyllda från kvittot" är det senare.

**Sparsamt, men ingen hård gräns per skärm.** Filen hade till 2026-10-27 ett andra avsnitt med samma namn som sa *högst en per skärm*, och den regeln går inte att följa på exportvyn, som har tre rutor med tre olika ärenden. Gränsen är att varje ruta ska ha ett eget ärende som läsaren kan handla på — två rutor som säger samma sak i olika ord är en för mycket, tre som säger tre saker är rätt.

Förklaringsrutan är därför `--sand` mot kortets yta, och bekräftelserutan `--bg-klart` med `--text-klart`.

**Blått finns inte i paletten.** Det var den enda kalla tonen i en genomgående varm palett och den lästes som en främling. `--bg-info` och `--text-info` ströks 2026-09-29, efter att det visat sig att koden redan använde sand och att filen sagt emot sig själv på den punkten en tid.

**En händelse som inte är en framgång bär sand, inte grönt.** "Bilagan är sparad, men den gick inte att läsa av" är en händelse, men budskapet är att något inte fungerade och att användaren får göra jobbet. En grön ruta hade sagt att det gick bra. Sand är det neutrala svaret, och appen har medvetet ingen varningsfärg att ta till.

**Exemplet löd till 2026-10-26 "Kvittot är sparat. Vi kunde inte läsa av det automatiskt – fyll i uppgifterna nedan själv".** Båda halvorna var fel, och koden förbjuder dem med ett test: i det läget är bara *bilagan* sparad, inte kvittot, och appen säger aldrig *vi*. Exemplet i den här filen var alltså en färdig bugg att kopiera. Ett exempel på en lydelse ska hämtas ur den lydelse som gäller, aldrig skrivas fritt för att illustrera en färgregel.

`--bg-klart` mörknades samtidigt från 1,17 mot kortet, där den var nästan osynlig, till 1,45. Texten i den ligger kvar över kravet. Hämta aldrig in signalgrönt från ett standardbibliotek.

De används **aldrig** i tröskelfältet, i listor, på knappar eller som textfärg utanför sina rutor. Tröskelfältet är alltid `--sand-mork` mot `--yta-nedsankt`, oavsett hur fullt det är.

Rött som signalfärg förekommer inte. Formulärfel visas med `--accent` och en tydlig text – appen har inga tillstånd som är farliga nog att kräva en varningsfärg.

**Ett undantag, infört 2026-11-11: bilagemärket i kvittolistan bär två toner.** Här stod till den dagen att *rött förekommer inte alls*. Det gäller fortfarande signalrött — undantaget är två dämpade toner i paletten egen familj, en grön och en tegelröd, och de används **bara** i det märket. Aldrig på en knapp, aldrig som textfärg, aldrig för ett fel, aldrig för ett tillstånd som kräver åtgärd — det är `--accent` som betyder att något behöver göras, och det ska inte behöva konkurrera.

**Tonerna är dämpade, inte signalfärger.** Hämtas en standardröd eller standardgrön ur ett bibliotek hamnar de utanför paletten och börjar läsa som varning respektive godkännande, vilket är precis det appen inte gör.

### Regler som gäller oavsett palett

**Bakgrunden är aldrig vit.** Det är det enskilt viktigaste beslutet och det som gör att appen inte ser ut som alla andra.

**Svart förekommer inte.** Petrolblå är textfärgen.

**Opacitetsmodifieraren fungerar inte mot de här färgerna.** `bg-text-primar/90` och liknande genererar **ingen CSS alls** – tyst, utan varning. Tailwinds `/NN` kräver separata kanalvärden för att kunna bygga `rgb(var(--x) / 90%)`, och variablerna här innehåller hela hex-strängar. Klassen ser rätt ut i koden, men regeln existerar inte i den byggda stilmallen.

Det här har redan orsakat två buggar som såg ut att vara något annat: ett helskärmsöverlägg som verkade vara instängt i sitt kort men i själva verket var helt genomskinligt, och en platta bakom en ikon som såg ut att vara för svagt tonad men aldrig ritades.

Behövs en genomskinlig variant av en token skrivs den ut:

```css
bg-[color-mix(in_srgb,var(--text-primar)_90%,transparent)]
```

Misstänker du att något inte syns som borde: läs av `getComputedStyle(el).backgroundColor` i webbläsaren. Får du `rgba(0, 0, 0, 0)` är det här orsaken, inte layouten.

**Inget mörkt läge i v1.** Varma cremepaletter inverterar illa och kräver en egen färguppsättning. Skjut upp det.

**En ny färg läggs inte till utan att kontrasten räknas.** Varje ton i listan ovan har ett uppmätt tal mot de ytor den används på. En färg som väljs för att den ser bra ut i en komponent, utan att prövas mot kravet, är hur den förra paletten hamnade under gränsen på tre ställen utan att någon märkte det.

---

## Typografi

| Roll | Typsnitt |
|---|---|
| Rubriker och belopp | Fraunces |
| Gränssnittstext | Instrument Sans |

Båda finns på Google Fonts. Fraunces mjuka serif matchar logotypens geometri; Instrument Sans håller gränssnittet neutralt så att rubrikerna får bära karaktären.

**Mellanrummen i ett belopp är hårda mellanslag, inte vanliga.** Det gäller både tusentalsavgränsaren och mellanrummet före "kr". Skillnaden syns inte men avgör om texten kan radbrytas, och den har redan lurat en mätning: ett prov med vanliga mellanslag visade att långa belopp bryts i två rader, medan de i verkligheten svämmar över kanten. Mät alltid med det formaterade beloppet, aldrig med en sträng man skrivit för hand.

**Belopp sätts alltid med tabulära siffror** (`font-variant-numeric: tabular-nums`). Utan det hoppar kolumner när summan ändras, och den här appen visar belopp överallt.

**Men Fraunces har inga tabulära siffror.** Uppmätt 2026-10-01 i den körande appen: `font-variant-numeric: tabular-nums` ger exakt samma bredd med och utan, och sexsiffriga tal skiljer sig 16,8 px beroende på vilka siffror de innehåller – en etta är 6,3 px, en åtta 8,1 px. Deklarationen står i CSS:en och gör ingenting. Det är samma slags fel som opacitetsmodifieraren under *Färger*: angivet, verkningslöst, tyst. Instrument Sans har siffrorna och de fungerar – samma prov ger 0 px skillnad med `tabular-nums` och 25 px utan.

Följden är att belopp i Fraunces inte kan rättas in i en kolumn. Och det är värre än ojämnt: med proportionella siffror kan ett större belopp bli kortare än ett mindre – `111 111` är smalare än `99 999` – så längden slutar betyda storlek, vilket är precis vad blicken läser i en kolumn.

**Därför: belopp som står i en kolumn sätts i Instrument Sans med tabulära siffror.** Det gäller exportvyns tabeller och kvittolistans beloppskolumn. Belopp som står för sig själva behåller Fraunces – metrikrutorna, ett enskilt kvittos summa – eftersom det inte finns någon kolumn att rätta in dem i och serifen hör till produktens karaktär där.

Lägg aldrig tillbaka `tabular-nums` på Fraunces i tron att det hjälper. Behövs tabulära siffror är svaret att byta typsnitt för just det talet, inte att upprepa deklarationen.

Svensk formatering genomgående: `1 020,95 kr` med hårt mellanslag som tusentalsavgränsare och komma som decimaltecken.

**Öre visas bara när de är skilda från noll.** `7 925,90 kr` behåller sina, men ett jämnt belopp skrivs `1 200 kr` och inte `1 200,00 kr`. Två nollor efter ett jämnt belopp är brus, och de gör dessutom att blicken letar efter en decimal som inte finns. Gäller all utskrift av belopp, inte bara tröskeln.

**Det gäller även medan man skriver.** Ett beloppsfält formaterar löpande: `4000000` blir `4 000 000` under inmatningen. Långa siffersträngar utan avgränsare går inte att läsa av, och just i den här appen är det belopp man ska kontrollera mot ett kvitto – en nolla för mycket ska synas direkt, inte upptäckas i deklarationen. **Punkten är ett decimaltecken också när hon skriver den:** `1020.95` skrivet tecken för tecken blir `1 020,95`, aldrig `102 095`. Rättat 2027-01-01. Till dess hamnade markören före kommat, och beloppet sparades hundra gånger för stort. **Ett belopp skrivet tecken för tecken tolkas som samma belopp inklistrat:** `1.020,95` blir `1 020,95` och `1.000.000` blir `1 000 000`, också när fältet på vägen visat `1,02`.

**Är beloppet otydligt gissar appen aldrig.** Beslutat av Kristoffer 2027-01-01. Tydligt är ett enda komma eller en enda punkt med högst två siffror efter, och punkter mellan hela grupper om tre. Allt annat är otydligt, till exempel `1,020.95`, `10.20,95` och `1,020`. Till dess blev `1,020.95` tyst 1,02 kr. Det hon skrev står kvar i fältet, fältet blir rött, och inget i formuläret sparas förrän det är rättat. Mitt i `1.000.000` väntar meningen tills hon lämnar fältet. Servern avvisar samma belopp.

| Text | Lydelse |
|---|---|
| Under ett otydligt belopp | *"Skriv ören med komma, till exempel 1 020,95."* |
 Ett decimaltecken först ger en nolla före: `.50` blir `0,50`.

Formateringen får aldrig störa inmatningen: markören ska stanna där användaren har den, det ska gå att radera bakåt genom avgränsarna, och klistrar man in ett belopp från annat håll ska både `4000000`, `4 000 000` och `4.000.000` tolkas rätt. Fälten använder numeriskt tangentbord på mobil.

Gäller alla beloppsfält: köpeskilling, totalbelopp, uppdelningens rader, och allt som tillkommer senare.

---

## Form

Platta ytor. Inga skuggor, inga gradienter, inga glaseffekter.

Hörnradier är generösa: 12px på kort och paneler, 8px på inputfält, helt rundade primärknappar. Logotypens former är mjuka och ingenting i gränssnittet ska vara skarpare än den.

Avgränsa med ytskillnad före linjer. Behövs en linje är den 1px `--linje`, aldrig kraftigare.

Ikoner sparsamt och tunna. Undantaget är flikraden på mobil, där varje flik bär både ikon och etikett – skälen står under Navigation.

---

## Navigation

**På mobil ligger navigationen fast i skärmens nederkant.** Två flikar, eller tre när något är sålt, i lika breda fält, förankrade mot underkanten, alltid synliga. Toppmeny på mobil kräver att tummen sträcker sig över hela skärmen och ska inte användas.

Ovanför innehållet står då bara en enkel rad med logotypen och bostadens adress.

**Undantag sedan 2026-12-31:** *Markera som såld* har *← Översikt*, eftersom den nås från en rad där och ingen flik hör till den. **En tillbakalänk visas annars bara när den leder någon annanstans än en flik gör.** "← Kvitton" på ett kvittos skärm är rätt – den har ingen egen flik. "← Översikt" är det inte, oavsett vilken sida den står på: Översikt är en flik, och flikraden ligger alltid inom räckhåll. Regeln gäller alltså också sidor som inte själva är flikar, som inställningarna och nytt kvitto.

Den kostar dessutom yta i överkanten, där den är som dyrast – uppmätt till 28 px på inmatningsskärmen, på en sida där kvittot redan börjar en tredjedel ner.

**På skrivbord ligger logotyp, bostadsnamn och flikar på en och samma rad.** Inte logotyp på en våning och menyn på nästa – det ger tre horisontella band innan innehållet börjar och gör sidan tung i överkant.

**Sidrubriken upprepar aldrig bostadens adress.** Det står redan i toppraden. Sidrubriken säger vad sidan visar: "Kvitton", "Sortera kvittona", "Deklarationsunderlag".

Startskärmen är undantaget: den har ingen sidrubrik alls, eftersom den aktiva fliken redan heter "Översikt".

Aktiv flik markeras med ytskillnad, aldrig med orange.

**Inställningar är inte en likvärdig flik.** Den är en plats man besöker sällan och ska inte konkurrera med de tre som används dagligen. Den visas som ett tunt kugghjul i `--text-sekundar` längst till höger i toppraden – på både mobil och skrivbord.

Kugghjulet hör aldrig hemma i bottenraden. Etiketten "Inställningar" är dubbelt så bred som de andra fliktexterna och gör raden ojämn, och en fjärde flik tar plats från de andra på en smal skärm. Bottenraden är två eller tre jämnbreda flikar, ingenting annat. I toppraden balanserar kugghjulet dessutom logotypen på motsatt sida.

**Flikordningen är Översikt, Kvitton, Underlag – beslutat av Kristoffer 2026-12-31.** *Underlag* finns bara i en bostad där något är sålt, hela bostaden eller en andel. Före det finns två flikar. Antalet följer den bostad hon har öppen: den som äger en såld och en osåld bostad ser tre flikar i den ena och två i den andra. Aldrig fler än tre. Försäljningens sidor, sorteringen och deklarationsförslaget hör till fliken Underlag, och ett arbetes egen sida till Kvitton. Fliken Högar togs bort 2026-12-21, och fliken *Deklaration* hette så till 2026-12-31.

**Bottenraden har ikon och etikett på varje flik.** Det är den etablerade mobilkonventionen och den användare känner igen från alla andra appar. Ikonen gör att man hittar rätt utan att läsa; etiketten gör att man förstår vad man hittat.

Ikonerna är tunna linjeikoner i samma vikt som kugghjulet, aldrig fyllda.

Raden blir högre med två våningar, och det är accepterat. Igenkänningen är värd ytan.

**Ikonen måste bära sin flik.** En symbol som kräver att man redan vet vad fliken heter tillför ingenting. Har en flik ingen begriplig symbol är det ett tecken på att flikens namn är otydligt, inte att ikonen ska hittas på.

På skrivbord ligger flikarna kvar som ren text i toppraden – där finns ingen tumme att spara och ingen konvention att följa.

---

## Skrivbordsvyn

Innehållet centreras i en kolumn på högst 680px under toppraden.

**En bredd, inga undantag.** Allt innehåll ligger i samma kolumn: metrikraden, korten, formulären, listorna och exportens tabeller. Två bredder prövades 2026-09-29 – 620 för text och 820 för tabeller – och resultatet var koncentriskt men ojämnt. Ögat läser ojämna kanter som slarv även när talen är medvetna, och en jämn stapel är lugnare än en stapel med ett motiverat undantag.

680 är en kompromiss med två skäl. Under den blir exportens tabell trång: åtgärd, år och belopp på samma rad kräver plats när åtgärden är en hel mening. Över den blir brödtexten längre än åttio tecken per rad, vilket är för långt att läsa bekvämt. Appen har inga långa stycken, så åttio tecken håller.

**Inloggning och registrering är undantagna.** De ligger på 430 px och ska göra det. De är ett formulärkort utan topprad, vertikalt centrerat, med ett fält i taget – inte en innehållskolumn. Ett 680 px brett inloggningskort ser tomt ut. Skillnaden är alltså avsiktlig och inte ett ställe som missats.

**Om stapeln ändå känns lös efter användartestet** är nästa sak att pröva att göra sidan till ett enda ark: en yta, en kant, och sektioner avdelade med tunna linjer i stället för mellanrum mellan fristående kort. Det skulle läsas som ett dokument i stället för som en instrumentpanel, vilket är närmare det produkten är. Men det ritar om varje skärm, så det görs inte på misstanke – det görs om fem personer bekräftar att den nuvarande stapeln ser ofärdig ut.

**Kolumnen gäller innehållet, aldrig toppraden.** Toppraden spänner hela skärmbredden med adressen längst till vänster och flikarna plus kugghjulet till höger. Ges toppraden samma 680px klumpar logotyp, adress, flikar och kugghjul ihop sig mitt på en bred skärm, och adressen kapas trots att det finns hundratals pixlar tomma på båda sidor. Det är den vanligaste orsaken till att raden ser trång ut på en skärm som inte är det.

Utan toppraden svävar kortet ensamt i en tom yta – det är vad som händer om skrivbordsvyn lämnas ospecificerad.

På skrivbord ökar basstorleken på text ett steg och kortets innerpadding blir generösare. Layouten är fortfarande en enda kolumn – bygg aldrig sidofält eller rutnät. Appen har för lite innehåll för det och ska kännas som samma produkt på båda ställena.

Logotypen syns i toppraden på skrivbord och som en liten markering till vänster om bostadsnamnet i mobil.

**Toppraden visar bara adressen.** Ingen andrarad med upplåtelseform och tillträdesår – de är uppgifter man sätter en gång och sedan aldrig behöver se. De hör hemma i inställningarna.

Adressen är obligatorisk sedan 2026-10-01, just för att den här raden aldrig ska stå tom. **Kravet gäller överallt adressen sätts** – registreringen och inställningarna. Går den att tömma i inställningarna är hålet öppet igen, och då för någon som redan hade en adress. **Men bostäder som skapades före det kan sakna adress**, och ett nytt krav fyller inte i gamla rader. Är adressen tom står upplåtelseformen där i stället – *Lägenheten* eller *Huset*. Det är ett skyddsnät för de raderna, inte ett alternativ att designa för: toppraden får aldrig vara tom och får aldrig visa ett bindestreck.

**Toppraden läser adressen, ingenting annat.** Kolumnen `bostad.namn` finns i schemat och ingenting skriver till den. Den får inte gå före adressen "i fall den fylls" – ett fält som är tomt i dag och tyst har företräde är en ändring som sker utan att någon beslutar den, den dag något börjar skriva till det. Ska bostaden kunna heta något annat än sin adress är det ett beslut som fattas då, och design.md ändras först.

**Logotypen och adressen är en länk till översikten.** Standardkonvention och gratis.

**Sidrubriken upprepar aldrig adressen.** Står "Ulriksborgsgatan 7" i toppraden ska sidan under heta "Kvitton", inte samma adress en gång till. Adressen ligger alltid i toppraden och aldrig i sidan, på varenda skärm.

**Bostadsnamnet får den plats det behöver på bred skärm.** Att kapa "Ulriksborgsgatan 7" till "Ulriksborgsga…" på en skrivbordsskärm är bakvänt – utrymmet finns. Avkortning hör hemma på smala skärmar, inte breda.

Men det får inte radbrytas. Toppraden är en rad, alltid – namnet ska ligga på en linje med flikarna och kugghjulet. Ge rubriken utrymme att växa i bredd i stället för att låta den vika ner sig och trycka isär raden.

---

## Mobilt först

Designa mot 390px bredd. Allt annat är anpassning.

- Tryckytor minst 44px – se regeln nedan om vad som räknas
- En primär åtgärd per skärm
- Primärknappar förankrade i nederkant på inmatningsskärmar, inom tummens räckvidd
- Inmatning ska gå att slutföra med en hand

### Vad 44 px-regeln gäller

Regeln stod länge som tre ord och lämnade varje gränsfall öppet. En genomsökning 2026-10-17 hittade ett tjugotal tryckytor under 44 px, de flesta textknappar och textlänkar på 20–24 px höjd, och frågan blev vilka av dem som är fel. Det här är svaret.

**Ordningen avgörs av vad det kostar att missa.** Trycker man fel på *Ändra* öppnas ett formulär med en avbrytknapp. Trycker man fel på krysset i hörnet av en bilaga försvinner bilagan, eller också öppnas den när man ville ta bort den. Samma mått, olika allvar, och det är allvaret som sätter turordningen.

**En ikonkontroll – ett tecken utan ord – har alltid 44 × 44 px.** Den är liten, den är tolkad och inte läst, och den sitter nästan alltid intill något annat tryckbart. Inga undantag. Ytan läggs utanför det synliga tecknet, med negativ marginal, så att tecknet behåller sin storlek i layouten; tekniken finns i `kategori-info.tsx`.

**En fristående textkontroll får 44 px höjd.** *Ändra*, *Visa alla*, *Lägg till rad*, en tillbakalänk, en kvittolänk i ett projektkort. Bredden ger texten redan; det är höjden som fattas, och 20 px är en halv fingertopp. Höjden läggs som padding med negativ marginal så att raden inte växer – **men bara där ytan inte börjar överlappa en annan kontroll.** Två staplade länkar som båda sträcks till 44 px tar varandras tryckningar, och det är värre än en liten yta. Går det inte utan överlapp är det radens avstånd som ska ändras, och det är en layoutfråga som tas för sig.

**En länk mitt i en mening är undantagen.** *"…godkänner du integritetspolicyn"* kan inte bli 44 px hög utan att täcka raderna över och under. Meningen är målet, läsaren siktar efter att ha läst, och WCAG undantar uttryckligen länkar i löpande text. Regeln gäller fristående kontroller, inte ord i en mening.

**En liten kontroll inuti en stor klickyta räknas som ytan.** Uppmätt på kryssrutelistan: rutan är 16 × 16 px men ligger i en etikett på 356 × 79 px, och hela etiketten växlar den. Det är inte en liten tryckyta, det är en stor med en liten markör. Gäller överallt där kvitton bockas av – i dag när de väljs till ett projekt.

Kamerainmatning använder `<input type="file" accept="image/*" capture="environment">`. Ingen egen kameravy.

---

## Ordval i gränssnittet

**Användaren möter alltid ordet "kvitto".** Menyfliken, rubrikerna, knapparna. Aldrig "kostnad" och aldrig "utgift" – de låter som bokföring, och en meny som säger "Kostnader" bredvid en rubrik som säger "Senaste kvitton" får det att se ut som två olika saker.

Entiteten heter fortfarande `kostnad` i kod, tabeller och rutter. Användarens språk och kodens språk behöver inte vara samma.

**Saken användaren samlar kvitton under heter "projekt". Ett ord, inga synonymer.** Den hette 2026-10-02 fyra saker samtidigt: *projekt* i menyfliken och på sin egen sida, *hög* i genomgångens gränssnitt, *gruppering* i den här filen och i koden, och *åtgärd* i exportens kolumn. En användare tryckte alltså på fliken *Projekt*, blev ombedd att skapa *högar*, och fick ut ett papper där det stod *Åtgärd*. Det går inte att lära sig.

*Projekt* valdes för att ordet redan står i navigationen, produktens mest synliga plats, och för att en bostadsägare säger det själv: "vi gjorde ett projekt i badrummet". Ingen säger "en hög". *Hög* bär dessutom precis den bild produkten vill bort från – att sortera papper i stället för att berätta vad man gjort. *Gruppering* är utvecklarens ord. *Åtgärd* står kvar i exporten, och bara där, eftersom kolumnen speglar Skatteverkets blankett och hela poängen är att den ska stämma med pappret.

**Men ordet behöver nästan aldrig sägas.** Användaren får frågor, inte uppgifter att utföra på en datamodell. "Skapa en gruppering" kräver att hen förstår vad en gruppering är; "Hör dessa ihop?" kräver bara ett svar. Det är därför skatteorden kunde strykas utan att ersättas med något – de beskrev handlingar som inte behöver beskrivas.

**Appen klassificerar inte, den frågar.** *Klassificera*, *genomgång* och *oklassificerad* är skatteord för något som i grunden är *berätta vad du gjorde*. Produkten ger ingen skatterådgivning, och språket var det enda som fick den att låta som en.

| Nu | Blir |
|---|---|
| Klassificera det du lagt in | **Berätta vad du gjort** |
| Hög 1 av 4 | **1 av 4** |
| Ligger inte i någon hög | **Inte sorterat än** |
| Kategori | **Räknas som** |

Tabellen hade 2026-10-02 fyra rader till, alla räknare för fas 1 och fas 2 – *N kvitton kvar*, *KVITTON ATT GÅ IGENOM*, *Inget väntar på frågor*, *N projekt väntar på frågor*. De skärmarna finns inte längre. Raderna står inte kvar som lydelser att återinföra.

Kategorinamnen *Grundförbättring* och *Reparation* står kvar. De är de rättsliga kategorierna och syns på blanketten; det är etiketten ovanför dem som ändras, så att den säger följden i stället för taxonomin.

**Appen beskriver aldrig sin egen byggordning.** Formuleringar som "kommer i ett senare steg", "är inte byggt än" eller "steg 14" är utvecklarens språk och hör hemma i specen, inte på skärmen. En användare som läser att något kommer senare lär sig att produkten är ofärdig, vilket är sant för er och irrelevant för honom eller henne. Finns funktionen inte nämns den inte; behöver tillståndet förklaras beskrivs det i nutid och ur användarens perspektiv.

## Undvik

Vit bakgrund. Svart text. Skuggor och gradienter. Flera orange element på samma skärm. Rött och grönt för status. Animationer utöver enkla övergångar. Tomma tillstånd som bara säger att det är tomt.

---

## Skärmuppbyggnad

Det finns inga designfiler, mockuper eller skärmbilder. Detta dokument är den enda visuella referensen och beskrivningarna nedan är styrande.

### Genomgående struktur

Varje skärm byggs uppifrån och ned i samma ordning: toppraden enligt avsnittet Navigation, sedan sidrubriken, sedan sidans innehåll. På mobil ligger flikraden fast i nederkanten; på skrivbord ligger flikarna i toppraden och skärmen har inget bottenfält.

Toppraden bär bostadens adress och kugghjulet, ingenting mer – se Skrivbordsvyn.

Innehållet ligger i kort på `--yta-upphojd` mot sidbakgrunden, med 1px `--linje` som avdelare mellan sektioner inuti. Inga kort inuti kort.

**Innehåll av olika slag hör hemma i olika kort.** På översikten är metriken ett kort och kvittolistan ett annat, med luft emellan. Att lägga metrik, lista, primärknapp och utloggning i samma yta med bara linjer emellan gör skärmen till en vägg som är svår att skumma.

### Metrikblock

Överst på översikten står en rad med tre tal, och alla tre växer: *Utgifter totalt*, *Utgifter 2026* och *Antal kvitton*. Etiketten i dämpad text, beloppet stort under. Sedan 2026-12-13 står de i bostadskortet och inte i en rad, se *Översikten, ny form*.

Etiketten säger "Utgifter", aldrig "Underlag" eller "Avdrag". Siffran är summan av allt som lagts in, berättat om eller inte, och appen kan inte påstå mer än så innan frågorna är besvarade.

**Rutorna hette *Totalt inlagt* och *Inlagt 2026* till 2026-12-12**, beslutat av Kristoffer. "Inlagt" lät som när kvittot lades in i appen: ett kvitto daterat 2025 som lades in i år gav *Inlagt 2026 · 0 kr*, och det såg ut som ett fel. Talet är detsamma som förut – summan av kvittonas belopp, årssumman efter betaldatumets år – bara namnet är bytt. Avsnitten nedan och längre ned i filen som skrevs före bytet säger fortfarande *inlagt*; de menar samma två tal.

**Inget progressfält och ingen tröskelrad.** Båda beskrevs här till 2026-10-27, trots att tröskelrutan togs bort från startskärmen 2026-10-16 – skälen står under *Kvittolistan*. Det här är den rättelse i filen som är lättast att göra ogjord, eftersom ett progressfält mot en tröskel låter som en självklar sak att ha på en startskärm. Den är prövad och förkastad: fältet kan aldrig bli exakt före försäljningen.

**Etiketten bär inget årtal.** Den hette först *Samlat sedan 2022*, med årtalet från tillträdesdatumet. Det föll av två skäl: etiketten bröts i två rader vid 390 px, och den var inte sann för en utgift från före tillträdet eller en utan datum. Utan årtal försvinner båda problemen, och ingen ursäkt behövs för att summan räknar allt.

Livstidssumman tillkom 2026-10-01 och ersatte *Senast tillagt*. Skälet till att den finns: årssumman nollställs varje nyår, så talet som ska få någon att återvända är som minst i januari. Ett tal som bara växer är produktens enda belöning under tjugo år då ingenting annat händer – den dag underlaget används är per definition den dag man slutar använda appen.

Skälet till att *Senast tillagt* fick lämna: ett datum säger ingenting en vecka senare, och kvittolistan nedanför visar ändå vilket det senaste kvittot är och när det lades in.

**Historik, ersatt 2026-12-13 av *Översikten, ny form*.** Talen och etiketterna ovan gäller, men de står i bostadskortet och inte i tre rutor, och där bryts beloppet aldrig. **Rutorna är lika höga och beloppen ligger i underkant.** En etikett kan radbrytas, och i de här rutorna får beloppet göra det också. Ligger beloppen i överkant hamnar de på olika höjd så fort en ruta blir högre, och raden ser trasig ut fast varje ruta är riktig. Med lika höjd och beloppen i underkant står de alltid i linje.

**Historik, ersatt 2026-12-13 av *Översikten, ny form*.** **Här, och bara här, får raden brytas före "kr".** Talet hålls ihop, enheten flyttar ner, och eftersom beloppen ligger i underkant hamnar "kr"-raderna i linje med varandra. Undantaget gäller metrikrutorna och ingenting annat; överallt annars hålls belopp och enhet ihop.

Uppmätt 2026-10-01 vid 390 px: rutan är 114 px bred och har 88,9 px innanför sin padding. Det är ören som fyller den, inte miljonerna. `1 204 518,50 kr` är 98,9 px och svämmar över; samma belopp utan ören, `1 204 518 kr`, är 78,4 px och får gott och väl plats. Brytningen behövs alltså redan från `100 000,50 kr` (93,1 px), medan `99 999,50 kr` (83,2 px) klarar sig.

Exakta gränser går inte att ange, eftersom Fraunces siffror är proportionella – se *Typografi*. Ett belopp med många ettor är smalare än ett med många nollor, så vilket belopp som bryts beror på siffrorna och inte bara på antalet. Det är ett skäl till att brytningen finns som tillåtelse i stället för att layouten räknar fram en gräns.

En bostad man ägt i tjugo år har med marginal lagt in mer än en miljon. Det är alltså det förväntade läget för *Totalt inlagt*, inte ett kantfall.

**Antalet är ett antal och bär ingen enhet.** Det formateras svenskt som alla andra tal – `1 000`, inte `1000` – med hårda mellanslag, och får därför aldrig brytas alls. Uppmätt till 60,6 px för `1 204 518` i rutans 88,9 px, så utrymmet är inget problem. Det ska inte gå genom metrikrutornas beloppsformatering: den tillåter brytning före "kr", och ett antal har inget "kr". Den allmänna beloppsformateringen tillåter ingen brytning alls – se *Typografi*.

**Valt bort:** att släppa ören i rutorna, eftersom det rundar ett belopp på en skärm men inte på en annan och appen bygger på att samma tal ser likadant ut överallt. Och att låta första rutan ta hela bredden när beloppet är långt, eftersom layouten då ändrar form när ett kvitto läggs in – en skärm som rör sig av sig själv är svårare att lita på än en som är trång.

**Livstidssumman räknar allt, också det årssumman inte kan.** Kostnader utan datum ingår, liksom kostnader daterade före köpekontraktet. *Inlagt 2026* måste utesluta det första – utan datum finns inget år att höra till – men livstidssummans löfte är "allt du samlat", och ett tal som tyst utelämnar rader användaren ser i listan är värre än ett tal som är trubbigt.

Etiketten *Utgifter totalt* (till 2026-12-12 *Totalt inlagt*) är sann för alla tre fallen, vilket var skälet att årtalet ströks.

**Ett utkast med en bilaga är pengar i arkivet och ska synas i *Återstår*.** Listan i deklarationsunderlaget finns för att varje krona som lagts in ska gå att se, också den som ännu inte räknas. Den hoppade över utkast, eftersom den filtrerar på belopp och ett utkast inte har något – så ett kvitto utan betaldatum syntes där, men ett kvitto utan belopp gjorde det inte.

Felet är samma som exportvyn hade innan: **pengar som utelämnas i tysthet.** Den som fotat en faktura, fått avläsningen att falla och lagt undan telefonen ser utkastet i kvittolistan i några veckor och sedan aldrig mer – och på den skärm hon öppnar den dag hon säljer finns det inte alls.

Raden visar beskrivningen, orsaken **"Saknar belopp"** och en väg till kompletteringen, på samma sätt som *"Saknar datum"*. Den visar **inget tal**, eftersom det inte finns något. Ett utkast *utan* bilaga är ingenting och ska inte synas – skillnaden är att någon har fotat ett kvitto.

**Mellanrubriken lovar ingenting om framtiden.** Den löd *"Det här har du lagt in, men det ingår inte i talen ovan än"* fram till 2026-10-18. Ordet **än** var sant så länge varje rad bara saknade en uppgift: lägg till projektet, fyll i beloppet, och den flyttar upp. Med tillträdesgränsen rymmer listan också rader som **aldrig** kommer att ingå, och då ljuger ordet för just den användare som behöver läsa det noggrannast.

> **Det här har du lagt in, men det ingår inte i talen ovan.**

**Raden bär skälet, rubriken bär bara fakta.** Det är därför rubriken inte ska kompensera med en andra mening om att det mesta går att rätta: *"Inte sorterat än"* och *"Daterat före tillträdet"* säger redan vilket slag varje rad är, och en rubrik som sammanfattar två olika slag blir sann om inget av dem.

**En kolumn visar vad den heter.** *Belopp* är vad kvittot kostade. *Avdragsgill del* är vad som går till deklarationen. Faller en åtgärd bort — femårsregeln, tröskeln — är den avdragsgilla delen noll, men **beloppet är oförändrat och ska stå kvar**.

Uppmätt 2026-10-18: en reparation på 42 000 kr som låg utanför femårsfönstret redovisades som `0 kr | 0 kr`. Nollan var rätt i den andra kolumnen och osann i den första, och på det dokument användaren sparar åt Skatteverket stod det att arbetet kostade noll kronor.

Det är samma påhittade nolla som regeln om utkast förbjuder, fast åt andra hållet: **där hittade appen på ett tal som inte fanns, här gömmer den ett som finns.** Båda gör underlaget mindre sant än arkivet bakom det, och det är arkivet som ska bära försäljningen.

**Båda sidorna har samma två kolumner.** Sida 1 hade länge bara en, eftersom en grundförbättring sällan faller bort — men tröskeln träffar den precis som den träffar en reparation, och ett år med en enda liten förbättring under 5 000 kr är inget udda fall. Stod då `0 kr` i den enda kolumnen var beloppet borta igen.

En kolumnrubrik är ett löfte. Betyder *Belopp* "vad det kostade" på sida 2 och "vad som räknas" på sida 1, lär dokumentet läsaren en sak och motsäger den på nästa sida. Samma rubriker, samma innebörd, på båda.

**Och varje nolla har ett skäl intill sig.** Faller en grundförbättring på den bakre tidsgränsen stod det 2026-10-18 bara `0 kr`, utan en bokstav om varför — en tom nolla är sämre än inget tal alls, eftersom läsaren inte kan skilja den från ett fel.

**Regeln gäller per sida, inte per dokument.** Sidorna läses var för sig — en granskare som kontrollerar reparationerna bläddrar inte till grundförbättringarna för att hitta förklaringen till en nolla. Skrivet 2026-10-19 efter att ett takfall i produktionen gav en rad med `0 kr` på sida 2 medan skälet stod på sida 1. Talet var rätt; raden sa ingenting.

**Två nollor var länge utan skäl och har fått ett:**

- **Taket har slagit till.** Merkostnaden är större än projektets belopp, hela kostnaden hamnar på sida 1, och sida 2 får en nolla. Skälet ska säga vart beloppet tog vägen och att det är tillfälligt: *"Hela kostnaden räknas som grundförbättring på sida 1 tills merkostnaden ändrats."*
- **Försäkringsersättningen täcker hela kostnaden.** Då blir det hon betalade minus projektets ersättning noll, och raden visar `0 kr` utan ett ord — på den sida projektet hör hemma, vilken det än är. Det är ett legitimt tillstånd: har försäkringen betalat allt finns ingen egen utgift att dra av, och raden ska säga just det.

  **ROT kan däremot inte orsaka den här nollan**, sedan gränserna i `CLAUDE.md` satts: ROT är en reduktion på arbetsdelen och tillåts aldrig nå hela beloppet. Ett fall som var omöjligt behöver ingen förklaring — **spärra det som inte kan vara sant, förklara det som kan.** Den skillnaden är värd att göra varje gång en tom nolla dyker upp: är tillståndet verkligt ska det beskrivas, är det ett inmatningsfel ska det aldrig uppstå.

**Raden tas inte bort, den får ett skäl.** En borttagen rad låter sidan byta form för ett tillstånd som är övergående, och raden kommer tillbaka när svaret ändras. En rad som står kvar och förklarar sig låter läsaren se att åtgärden finns, att den är bedömd, och varför den inte bidrar med något tal just nu.

**Filnamnen i zip-arkivet hittar inte på det som saknas.** Namngivningen hoppar redan över datum och leverantör när de inte finns, och beloppet ska följa samma mönster. Ett utkast utan belopp fick 2026-10-17 heta `0 kr.jpg`, eftersom namnet räknade ett saknat belopp som noll – samma påhittade nolla som regeln ovan förbjuder, i den fil användaren sparar själv och öppnar om tio år. Arkivet är den ärligaste delen av löftet; ett filnamn som påstår att kvittot var värt noll är sämre än ett filnamn utan belopp.

**Ett namn som blir tomt får ett ord, inte ingenting.** Ett utkast utan anteckning, leverantör, datum och belopp skulle med ren utelämning heta `.jpg` – en dold fil på macOS och Linux. Kvittot hade funnits i arkivet utan att synas, vilket är värre än ett trubbigt namn. Det heter därför `Utkast.jpg`. Ordet är sant, eftersom bara ett utkast kan sakna allt, och det är samma ord kvittolistan använder. Att samma rad heter *Kvitto* på skärmen och *Utkast* i arkivet är avsiktligt: på skärmen står statusen bredvid, i ett filnamn måste ordet bära hela beskedet.

**Filnamn jämförs utan hänsyn till versaler.** `Bauhaus.jpg` och `BAUHAUS.jpg` är olika namn i arkivet men samma fil när det packas upp på macOS eller Windows, och den ena skrev över den andra. Hittat 2026-10-17 vid en kontroll av att kortare namn inte krockar; felet fanns långt tidigare och gällde ett kvitto som försvann ur användarens egen kopia. Numreringen prövar dessutom nästa lediga nummer, eftersom en leverantör kan heta något som krockar med ett numrerat namn.

**Ingen summa för det avdragsgilla.** Den går inte att veta före försäljningen – femårsfönstret, skicket och tröskeln hänger alla på försäljningsdatumet. Och ett tal för hur mycket som är beskrivet är samma påminnelse som regeln under *Kvittolistan* förbjuder på startskärmen: den som gör arkivet till en skuld man ådrar sig varje gång man sparar ett kvitto.

**Tröskelrutan är borttagen från startskärmen, och tröskeln räknas som förut.**

Rutan visade hur årets inlagda belopp låg till mot gränsen på 5 000 kr. Den togs bort 2026-10-16, efter en vecka då varje rättelse av den avslöjade nästa.

Ordningen var: två tal som var samma tal, en ruta som sade "5 000 kr kvar" på ett tomt år och därmed gjorde arkivet till en skuld, ett årtal som saknades, en informationsknapp som bara gick att nå av den som hade oordning på sitt konto, en förklaring som lovade att allt inlagt räknas – och till sist att **rutan mätte något annat än den tröskel den talade om**. Den jämförde hela årets inlagda belopp mot gränsen, medan underlaget räknar bort det som aldrig kan dras av. En nybyggd bostad med 6 000 kr i reparationer fick veta att tröskeln var passerad medan underlaget fällde året, och felet överskattade avdraget.

**Skälet att ta bort i stället för att rätta:** rutan kan aldrig bli exakt före försäljningen. Femårsfönstret beror på ett försäljningsår som inte finns än, så varje version av rutan är en gissning klädd som ett besked. En gissning hör inte på den skärm vars uppgift är att visa att kvittot kom fram och hur nästa läggs in.

**Tröskelregeln är oförändrad.** Den prövas i beräkningen som förut, den står i `CLAUDE.md` steg 4, och underlaget förklarar varje år som fallit på den. Det är där den biter, och det är där den hör hemma: bredvid följden, inte som en mätare man ska gå och hålla ögonen på.

Vad som eventuellt ska finnas i stället är obestämt och ligger i `vad-som-aterstar.md`. Mätningarna av den borttagna rutan – raden 324 px vid 390 px skärm, radhöjd 20 px för en rad vid 14 px – gäller fortfarande för vilken ensam rad som helst i ett kort på startskärmen, och står kvar här eftersom det är här de hör hemma. Hänvisningen pekade till 2026-10-27 på *Minsta textstorlek är 14 px*, där talen aldrig stod.

### Kvittolistan

**Kvittolistan ber aldrig om sortering – beslutat av Kristoffer 2026-12-31.** Kortet *N kvitton att sortera* och länken *Sortera kvittona* är borttagna, före och efter försäljningen. Sorteringen hör till deklarationsförslaget, se *Fliken Underlag och deklarationsförslaget*. Det som står nedan om ingången till sorteringen är historik.

*Historik i det som gäller raden, listan, inmatningen, kvittots sida och Dela upp, ersatt 2026-12-13 av* Kvittosidorna, ny form*. Det som inte nämns där gäller fortfarande.*

Raderna visar **anteckningen som huvudtext**, med leverantör och datum dämpat under – samma presentation som på startskärmen. **Det gäller också kursiven och bilagemärket:** fick kvittolistans rader dem 2026-11-11 ska startskärmens sex senaste ha dem också *(historik för startskärmen, ersatt 2026-12-13: där visas bilagan i en ikonruta, se* Översikten, ny form*)*, **och projektets egen kvittolista likaså** – skrivet 2026-11-17 sedan agenten frågade, eftersom regeln bara räknade upp två av tre skärmar. En rad som ser ut på två sätt läses som två sorters innehåll, och bilagemärket betyder mest just där: projektet är det som förs in i underlaget, och ett kvitto utan bilaga är det som gör underlaget svagare. Saknas anteckning används leverantören. Att samma data presenteras olika på två skärmar får listan att se ut som en annan sorts innehåll än den är.

**Primärknappen ligger överst här också, inte under listan.** Skälet är detsamma som på startskärmen – att lägga till ett kvitto är skälet att appen finns och ska inte kräva att man scrollar förbi listan – och det väger tyngre här, där listan kan vara hundratals rader och växer med åren. Regeln stod bara skriven för startskärmen och tillämpades därför inte på den här sidan. Uppmätt av den första riktiga användaren 2026-11-09.

**Sidan är två block och en knapp, inte ett kort.** Beslutat 2026-11-12, efter att ordningsändringen gjorde det uppenbart: ingången, knappen och listan låg i samma kort utan något som skilde dem åt, och tre olika saker såg ut som en. **Delarna skiljs åt av sidans bakgrund**, på samma sätt som landningssidans avsnitt — luft, inte linjer.

Blocken behåller appens ljusa yta; ingen ny yta införs.

**Knappen är inget block.** Den står direkt på sidans bakgrund mellan de två andra, som primärknappen på landningssidan. Här stod först att den var ett eget block, och det var fel: **ett kort runt en knapp är en ram runt något som redan har en egen form**, och den gräddfärgade kanten läses som ännu en avgränsning att tolka. En knapp är sin egen avgränsning.

Ingången och listan är kort som förut.

**Men ingången till projektet står före knappen när den finns** – ändrat 2026-11-12, och den är sedan 2026-11-13 ett kort och inte en rad. **Det bryter inte mot regeln ovan**, och det ska stå skrivet så att ingen "återställer" knappen till allra överst med hänvisning till den: regeln säger *inte under listan*, och ingången är ett kort, inte listan. Knappen ligger fortfarande över varje kvitto.

Skälet att den går först är att den är det enda stället i appen där vägen till projektet finns, och den är lätt att missa under en orange knapp som fyller bredden. Finns ingen sådan ingång ligger knappen överst som förut.

**Priset är två saker som drar blicken i toppen** – ingångskortet och därunder den orange knappen. Det accepteras därför att de ber om olika saker och bara den ena är orange: *ett orange element per skärm* gäller fortfarande, och det är knappen som har det.

**Utkast går att ta bort direkt.** En soptunna längst till höger i listraden, med egen tryckyta på minst 44px och luft från radens klickyta så den inte träffas av misstag. Ingen bekräftelse – ett utkast har inget belopp och inget värde, och en dialog är bara i vägen. Bekräftelse gäller fortsatt för sparade kvitton.

**Att ta bort en bilaga är två olika handlingar, och bara den ena ska bekräftas.** Skillnaden är om filen går att lägga tillbaka.

En fil som just valts ligger kvar i telefonen. Trycker man bort den av misstag väljer man den igen, och en dialog i det läget är i vägen i precis det flöde som ska vara snabbast av alla – att fota ett kvitto medan det ligger på diskbänken. **Ingen bekräftelse.**

En bilaga som redan sparats på utkastet eller kvittot raderas på servern i samma ögonblick, och det är kvittots exemplar. Pappret är ofta borta sedan länge; det är hela skälet att produkten finns. **Bekräftelse**, med en text som säger följden och inte bara ställer frågan:

> "Ta bort bilagan? Den går inte att få tillbaka."

Regeln är densamma som för utkastet, tillämpad åt andra hållet: **bekräftelsens tyngd följer vad som går förlorat.** Ett utkast har inget värde. En bilaga är beviset.

**Och därför frågar soptunnan också, när utkastet har en bilaga.** Regeln ovanför sade att ett utkast får raderas direkt eftersom det inte har något belopp och inget värde. Det stämmer för det fall den skrevs för – ett tomt utkast som ligger och skräpar i listan. Men ett utkast med ett foto *är* fotot, och soptunnan raderar filerna i lagringen med det. Utan den här raden gjorde ett tryck på soptunnan, utan fråga, exakt det som krysset bredvid frågar om.

Tomt utkast: ingen fråga, som förut. Utkast med bilaga:

> "Ta bort utkastet? Bilagan försvinner med det och går inte att få tillbaka."

I plural: *"Bilagorna försvinner med det och går inte att få tillbaka."*

**Och sedan 2026-11-18 hör frågan till raden, inte till dess bilagor.** Bekräftelsen byggdes av antalet bilagor, så ett utkast utan fil raderades utan ett ord — med allt hon skrivit. Sedan utkastet fick ett minne är det hon skrev det som kan gå förlorat, och **ett utkast som inte är tomt frågar alltid.** Ett tomt raderas direkt, som förut. Utkast utan bilaga men med ifyllda fält:

> "Ta bort utkastet? Det du skrivit försvinner med det och går inte att få tillbaka."

**Kvittots detaljvy frågar redan, men säger fel ord.** Lydelsen *"Bilden raderas och går inte att återskapa"* stämmer inte när bilagan är en PDF. Den delar nu inledning med de andra och behåller den enda upplysning som är sann just där – att kvittot självt blir kvar:

> "Ta bort bilagan? Den går inte att få tillbaka. Kvittots uppgifter ligger kvar."

De tre texterna ska inte vara identiska, men **den delen som är gemensam ska vara ordagrant densamma.** Skillnaden mellan dem är bara det som faktiskt skiljer lägena åt.

Raderingen tar med bilagorna. Ett utkast utan sin bild är ingenting.

**Ett tomt utkast finns inte.** Utkastet skapas först när det finns något att spara – en vald bilaga eller ett ifyllt fält. Den som öppnar nytt kvitto och går därifrån utan att röra något lämnar inget spår, varken i databasen eller i listorna. Har utkastet däremot ett påbörjat värde ligger det kvar och syns, eftersom det då är arbete som annars går förlorat.

Ett utkast utan både bilaga och fält räknas inte heller i ingångskortets antal, och visas inte bland de sex senaste. Uppmätt 2026-09-28 stod tre sådana rader i listan efter några avbrutna uppladdningar, två av dem helt tomma, grupperade under *Utan datum, 0 kr* – vilket är precis vad en testperson skapar de första minuterna.

**Appen fäller inga omdömen om bevisvärde.** Ingen etikett som graderar hur väl en post är underbyggd. Det som bär bevisningen är motiveringen i frågeträdet, och den hör hemma på grupperingens detaljvy, inte som en märkning i en lista.

**Att en bilaga saknas är däremot ett faktum**, i samma klass som belopp och datum, och det ska synas. Den som går igenom sitt arkiv om åtta år ska kunna se vilka poster som har något bakom sig. **Det är ett faktum, inte en varning** — märket säger att bilagan saknas, aldrig att något är fel.

Här stod till 2026-11-11 att det visas som en dämpad text *"utan ikon"*. **I kvittolistan är det numera ett märke** — se *Kvittoraden ska gå att skilja från nästa* nedan, där skälet står. På kvittots egen skärm står meningen kvar som text.

**Ingången till frågorna ligger här, och sedan 2026-12-12 också på startskärmen.** Kvittolistan är där man går för att se sina kvitton, och det är där man märker att några inte hör till något projekt. Varför samma kort nu också står överst på startskärmen står under *Ett kort i taget överst på startskärmen*.

På startskärmen finns ingen sådan sektion. Att möta en påminnelse varje gång appen öppnas gör frågorna till en skuld man ådrar sig när man sparar ett kvitto.

**Ingången är ett kort, inte en rad** – ändrat 2026-11-13. Den var en rad med åtgärdsprick, och den sa vad som väntade men inte varför någon skulle bry sig. Den första riktiga användaren la in tjugo kvitton, kände sig klar och gick aldrig vidare.

Kortet har samma form som andelskortet på startskärmen – rubrik, en dämpad mening, pil åt höger – och säger konsekvensen i stället för uppmaningen. Rubriken är *"14 kvitton att sortera"*, och meningen står under *Varför projekt, och knuffen från deklarationen*.

**Kortet räknar som knuffen på deklarationen – beslutat av Kristoffer 2026-12-20.** Talet är kvitton som varken är arkiverade, kopplade till ett projekt eller har svaret *Räkna inte med det*, och tomma utkast räknas inte – i kvittolistan, i projektlistan och på översikten. Till dess räknade kortet också kvitton med svaret *Räkna inte med det*, och samma bostad kunde visa två olika tal på två skärmar. Kortet visas från första kvittot sedan 2026-12-23 (se *Kvittolistans ingång*).

**Meningen löd till 2026-12-18 *"Tills du berättat vad de gällde är talen i ditt underlag ungefärliga."*** Den var inte sann: ett kvitto utan projekt räknas inte alls, och före en försäljning visar appen inga tal i underlaget. Styckena nedan om konsekvensen är skrivna för den meningen.

**Hela kortet är tryckytan, och det leder till *Sortera kvittona*.** Ingen egen knapp inuti – kortet har pilen, och en orange knapp här skulle konkurrera med *Lägg till kvitto* några pixlar under. Rubriken namnger dessutom ett tillstånd, inte en uppgift: kvittona *saknar* något, hon är inte skyldig appen ett svar.

**Konsekvensen är sann och står i specen:** utan projekt visar årssumman allt som lagts in, inte bara det som är avdragsgillt, och femårshorisonten går inte att skilja ut. Kortet lovar alltså inte en känsla av ordning, det säger vad talen saknar.

**Kortet finns bara när det finns något att göra.** Hör varje kvitto till ett projekt visas det inte. Är det **ett enda** kvitto utan projekt visas det inte heller — ett kort som fyller skärmens topp för en post är tyngre än vad posten är värd. Det betyder att talen kan vara ungefärliga utan att något säger det, och det är ett medvetet val: ett kvitto flyttar sällan en gräns, och priset för att nämna det varje gång är högre.

**Och åtgärdspricken per kvitto är borttagen från startskärmen.** Här stod att en rad utan projekt bland de sex senaste fick bära en diskret prick. Den säger *ogjort* till någon som känner sig färdig, utan att säga vad man ska göra — och nu finns en inbjudan som gör det, på ett ställe. **Färre signaler, inte fler:** en tydlig inbjudan där frågorna hör hemma, i stället för prickar utspridda över en skärm som inte leder någonstans.

**Kvitton grupperas per år med tydlig avdelare.** Tröskeln gäller per kalenderår och åren är helt skilda åt i underlaget – en lista där 2025 och 2026 glöser samman döljer produktens viktigaste struktur. Årsrubriken är en egen rad på `--yta-nedsankt` med årtalet och årets summa högerställd.

**Avdelaren *Utan datum* fälls som ett år.** Uppmätt 2026-11-16: de tre årsrubrikerna hade varsin pil och gick att fälla, medan avdelaren utan datum saknade pil och stod öppen. Fyra avdelare där tre beter sig lika och en inte gör det läses som att den fjärde är vald — precis den förväxling hovringsrättningen tog bort. Den följer samma regel som åren: hopfälld när det finns fler än en avdelare.

**Inom varje år sorteras raderna på datum, nyast först** – aldrig på när posten lades in. En årsrubrik lovar tidsordning, och en lista som under rubriken 2026 visar april, april, mars, augusti ser ut som en bugg även när den inte är det. Ett kvitto läggs ofta in långt efter att det betalades, och ett kvitto från 2016 som fotograferas i dag ska hamna under 2016.

**Årssektionerna är hopfällda när bostaden har fler än fyra kvitton och de ligger på mer än ett år.** I alla andra fall står de utfällda. Beslutat 2026-11-11, efter att den första riktiga användaren beskrev listan som rörig.

**Båda villkoren behövs, och vart och ett för sig vore fel.** Ett villkor bara på antal fäller ihop allt för den som lagt in tjugo kvitton från ett enda år, och då möts hon av en rubrik på en tom skärm — sämre än i dag. Ett villkor bara på antal år fäller ihop två år med tre kvitton, vilket är att gömma nästan ingenting bakom ett extra tryck.

**Alla sektioner är hopfällda, också den nyaste.** Att hålla ett år öppet vore att gissa vilket hon söker, och den som kommer hit söker ofta ett gammalt kvitto — det är därför åren är skilda åt. Den som bara har ett år möter ändå ingen hopfällning alls, vilket är det fall som annars skulle störa mest.

**En hopfälld rubrik måste säga hur mycket den döljer.** Årsrubriken bär därför antalet kvitton: *2024 · 12 kvitton* till vänster, summan högerställd som förut. Summan ensam säger vad året är värt men inte om det är ett kvitto eller trettio, och det är det senare som avgör om det är värt att öppna. Raden i sin helhet är kontrollen, med chevron enligt *Utfällbara sektioner*, och behåller sin `--yta-nedsankt`.

**Och rubriken byter inte yta när sektionen öppnas.** Samma `--yta-nedsankt` i båda lägena. Chevronen som vänder sig säger redan att sektionen är öppen, och en andra signal för samma sak gör att den öppna rubriken ser **vald** ut i stället för öppen — i en lista där ingenting går att välja. Uppmätt av Kristoffer 2026-11-12 på den driftsatta sidan.

**Antalet räknar raderna i sektionen, inte det summan räknar.** Utkast och kvitton vars hela belopp är privat ligger med i antalet, fast de inte ligger i summan. Det ser ut att bryta mot regeln att två tal bredvid varandra ska räkna samma sak — men det gör det inte, eftersom de inte är två summeringar av samma mängd. **Antalet beskriver listan, summan beskriver avdraget.** Provet är enkelt: fäller hon ut sektionen ska hon kunna räkna raderna och få talet i rubriken. Att raderna inte summerar till beloppet förklaras redan per rad, av ROT-raden och av *"X kr räknas med"*.

**Sektionen *Utan datum* är inte ett år**, och räknas därför inte in i villkoret om mer än ett år. Fyra kvitton från 2025 plus ett utan datum är fortfarande ett år, alltså utfällt. Ett saknat datum är inte en tidpunkt, det är en lucka — och `design.md` säger redan att kostnaden då inte hör till något år alls.

**Och den sektionen fälls aldrig ihop.** Den står sist, efter åren, och alltid öppen. Kvittona där räknas i ingen årssumma, och att lägga dem bakom ett tryck gör dem lättare att glömma än de redan är. Med åren hopfällda är sidan ändå kort, så den öppna sektionen sist kostar ingenting.

**Sidan öppnas i samma läge varje gång.** Vilka sektioner som var öppna sparas inte. En lista som ser olika ut vid två besök av skäl hon inte kan se är värre än ett extra tryck. **Kostnaden är känd och accepterad:** den som arbetar sig igenom ett gammalt år får fälla ut det igen varje gång hon kommer tillbaka från ett kvitto. Blir det den vanligaste invändningen är det här raden att ändra.

**Ingången till frågorna står kvar överst, utanför alla sektioner.** Den hör inte till ett år, och den får aldrig hamna bakom en hopfällning.

#### Kvittoraden ska gå att skilja från nästa

*Historik i det som gäller raden, listan, inmatningen, kvittots sida och Dela upp, ersatt 2026-12-13 av* Kvittosidorna, ny form*. Det som inte nämns där gäller fortfarande.*

**Uppmätt i produktionen 2026-11-11, på en lista med tretton kvitton i ett år.** En rad är tre till fem textrader beroende på om kvittot har ROT eller en privat del, och **fyra av de fem är dämpade i samma grå, samma storlek och samma vikt.** Ögat får ingen hjälp att se var en rad slutar och nästa börjar. Det var det den första användaren beskrev som att raderna *"flätar samman"*.

**Första raden under rubriken — leverantör och datum — sätts i kursiv.** Allt därunder är vanlig stil. Den raden är den enda som alltid finns, oavsett ROT och privat del, så den markerar var varje rad börjar och ger listan en fast rytm: rubrik, kursiv, och sedan det räkningen kräver.

Kursiv i dämpad grå i liten grad är svårare att läsa än rak stil, och raden innehåller ett datum. **Det är ett medvetet pris**: raden är kort och läses sällan ord för ord, medan rytmen den skapar gäller hela listan.

**Och *"Inget kvitto bifogat"* blir ett märke i stället för en mening.** Det är ett dämpat märke sist på den kursiva raden, och det visas **bara när kvittot saknar bilaga** — en rad med bilaga bär ingenting där.

**Märket ligger inline, inte först på raden.** Ett märke i en egen ruta längst till vänster skulle ge ojämn vänsterkant när de flesta rader saknar det, och vänsterkanten är det listan hålls samman av.

**Lydelsen försvinner inte, den flyttar.** *"Inget kvitto bifogat"* är märkets tillgänglighetsetikett och dess beskrivning vid hovring. Ett märke utan ord är en gåta för den som använder skärmläsare, och meningen står kvar på kvittots egen sida.

**Men en lydelse i en etikett finns i sidans text två gånger**, och det fällde ett test 2026-11-11: en kontroll som läste sidans text hittade meningen i märkets etikett i stället för som egen rad. Flyttas en lydelse in i en `aria-label` eller en `title` ska testerna som söker efter den göras specifika — att leta efter texten *någonstans* på sidan slutar vara ett prov så fort samma ord finns på två ställen.

**Märket syns på varje rad och har två lägen** — beslutat 2026-11-11. Formen är ett dokument i kontur, 16 px.

- **Bilaga finns:** konturen i den dämpade gröna tonen, inget snedstreck
- **Bilaga saknas:** konturen i den dämpade tegelröda tonen, med ett snedstreck tvärs över i samma ton

Här stod först att märket visas bara när bilagan saknas. Det ändrades av Kristoffer, som ville kunna läsa båda lägena på en blick.

**Etiketterna är *"Kvitto bifogat"* och *"Inget kvitto bifogat"*.** Spegelvända, så att den som hör dem upplästa efter varandra hör skillnaden och inte två olika meningar.

**Märket står inte på rader som visar ett tillstånd.** Ett utkast och ett kvitto som inte hör till bostaden bär redan *Utkast · komplettera uppgifterna* respektive *Räknas inte med* i stället för leverantör och datum. De raderna säger redan vad som gäller, och ett märke till konkurrerar med den texten och med åtgärdspricken. **Regeln stod först som "varje rad" och var för grov** — den skrevs med den vanliga raden i tanken, och agenten tillämpade den korrekt på de två som inte är det.

**De två lägena ska skilja sig i ljushet, inte bara i nyans.** Uppmätt 2026-11-11 var de första tonerna nästan lika mörka — 4,60 respektive 5,55 mot `--yta-bas` — så skillnaden låg nästan bara i mättnad, och vid 16 px blir två lika mörka toner två likadana märken. Ljushet är den egenskap som bär längst när ytan är liten, och den enda som också når den som är rödgrönblind. Båda tonerna ska ändå klara 3:1 mot varje yta en kvittorad kan ligga på.

**Och det är *saknas* som är det mörka läget, inte *finns*.** Frånvaron är det som bär information; närvaron är normalläget. Den tyngre tonen ska därför ligga på den rad där något fattas, aldrig tvärtom — ett mörkt märke på varje rad som är i ordning gör listan tung utan att säga något.

**Utfall 2026-11-11:** grön `#608A58` på 3,30 mot `--yta-bas`, tegelröd `#7C332D` på 7,36, och 2,23 mellan tonerna mot 1,21 tidigare. **Den gröna ligger nära golvet på 3:1** och tål inte att ljusas upp mer — den som vill öka skillnaden ytterligare ska mörka den röda, inte ljusa den gröna.

**Formen bär betydelsen, färgen förstärker den.** Snedstrecket finns eller finns inte, och det är den skillnaden som gäller — rött mot grönt är det vanligaste färgblindhetsparet, och ett märke som bara skiljer sig i nyans är två likadana märken för en del av användarna. **Snedstrecket får därför aldrig tas bort till förmån för enbart färg.**

**Snedstrecket behöver en bakgrundsfärgad understrykning för att synas.** Uppmätt 2026-11-11 i den driftsatta appen: med samma linjetjocklek som konturen, 1,5 i ett `viewBox` på 24 renderat i 16 px, blir strecket omkring en pixel och smälter ihop med hörnvikningen. **Jag läste märket som *ett dokument* vid dubbel förstoring** — alltså motsatsen till vad det betyder, vilket är värre än inget märke alls.

Formen som gäller: snedstrecket i tjocklek 2, lagt ovanpå ett bredare streck i radens **bakgrundsfärg**. Bakgrundsstrecket tar sin färg ur samma variabel som ytan raden ligger på — aldrig ett hårdkodat värde, eftersom märket då blir fel den dag raden byter yta. Kvittolistans rader ligger på olika band, så det här är inte hypotetiskt.

**Och varje behållare en rad kan ligga i måste sätta den variabeln.** Uppmätt 2026-11-17 av agenten: projektsidans kort satte bakgrundsfärgen men aldrig variabeln, så bakgrundsstrecket ritades i märkets egen ton. Mätningen läste **två tegelröda streck, ett 5 och ett 2 tjockt, där det ska finnas ett** — i praktiken en tjock bom i stället för ett tunt snedstreck. Den stod på en sida vi båda tittat på i flera dagar utan att se den.

**En odefinierad variabel ger inget fel, den ärver något rimligt.** Det är därför felet var osynligt: märket renderades, formen fanns, bara färgen var fel — och fel på ett sätt som ser ut som ett designval. Variabeln sätts nu av det gemensamma kortet, alltså för varje sida som använder det.

**Hovringen hör till samma regel.** Byter raden yta när muspekaren vilar på den, ska bakgrundsstrecket byta med den — annars uppstår en söm tvärs över märket just när blicken är där. Det är mätt på kvittolistan och ännu inte på projektsidan.

**Och det är en bedömning som görs med ögat, inte av ett test.** Ett test kan pröva att märket finns, vilket läge det är i, och att snedstrecket följer med; att det går att *uppfatta* kan bara avgöras genom att titta på det i verklig storlek. Den som ändrar märkets storlek, färg eller tjocklek ska titta igen.

**Den gröna tonen betyder *bilaga finns*, aldrig *klart*.** Risken skriven samma dag: en grön markering på varje rad kan läsas som att posten är färdig, och den första riktiga användaren slutade just därför att hon trodde att hon var klar. Ett kvitto med bilaga är inte klart — det är frågorna som gör att det räknas. **Därför är tonen dämpad och formen en dokumentkontur, aldrig en bock.** Visar mätningen efter lansering att folk fortfarande slutar för tidigt är det här en av kandidaterna att pröva bort.

**Märket får aldrig förväxlas med åtgärdspricken.** Den orange fyllda pricken i `--accent` betyder *något behöver göras* och står före den dämpade texten. Det här märket är dämpat, säger inget om åtgärd, och står sist. Hamnar båda på samma rad ska de gå att skilja åt på färg och placering utan att läsa dem.

**Miniatyr av bilagan övervägdes och valdes bort.** En liten bild av varje kvitto först på raden hade gett tretton olika utseenden i stället för tretton likadana, och är det enda som helt löser enformigheten. Den kräver att listan hämtar bilderna och är därför dyrare; beslutet 2026-11-11 var att börja med det billiga och se om det räcker.

**Och att para ihop bruttot med nettot är framskjutet, inte avfärdat.** I dag står kvittots belopp uppe till höger och *"X kr räknas med"* nere till vänster — de två tal som betyder något ligger diagonalt isär, och ögat måste gå i sicksack. Att flytta *räknas med*-raden under beloppet, högerställd, är nästa sak att pröva här om raderna fortfarande är svårlästa.

**Startskärmens lista är undantaget: den sorteras på när kvittot lades in.** Den har inga årsrubriker och lovar ingen tidsordning. Dess jobb är att bekräfta att det du just sparade kom med – och ett gammalt kvitto som hamnar sist i en datumsorterad lista ser ut som om det aldrig sparades. Underrubriken "Senast tillagda först" säger precis det, och inte mer – att förklara att listan gäller oavsett år besvarar en fråga ingen ställt.

### Listrader

**Det här avsnittet gäller projektlistan och projektens rader, inte kvittolistan.** Kvittoradernas innehåll står under *Kvittolistan*.

**Det förbjudna på en kvittorad är kategorin, inte tillståndet.** Formuleringen "aldrig kategori eller status" var för grov och rättades 2026-10-01. Ett normalt kvitto har leverantör och datum på andra raden och ingenting annat. Men ett utkast har ofta varken leverantör eller datum, och ett kvitto som satts åt sidan behöver säga varför – för dem är tillståndet det enda som är värt att visa: *Utkast · komplettera uppgifterna* och *Räknas inte med*. Det som aldrig får stå där är klassificeringen: *Underhåll*, *Grundförbättring* och deras släkt.

Projekt visas som rader avdelade med 1px linjer, inte som separata kort. Varje rad har namnet på första raden och en dämpad andra rad med kategori, med beloppet högerställt på samma höjd som namnet. Kvittoraderna följer regeln ovan i stället: aldrig kategori, ibland tillstånd. Rader vars status kräver åtgärd markeras med en liten fylld prick i `--accent` före den dämpade texten, inte genom att färga hela raden. Med flera rader i samma läge blir orange text en vägg av varningar, och färgen tappar sin betydelse.

**Det heter *Räknas inte med*, och bara det.** Beslutat av Kristoffer 2027-01-01. Till dess fanns två val, *Räkna inte med det* och *Hör inte till bostaden*, på samma sida. Båda gjorde att kvittot inte räknades, och skillnaden gick inte att se. Se *Räkna inte med det finns för alla kvitton*.

**Varje nytt steg i ett flerstegsflöde börjar överst.** Efter ett besvarat projekt står användaren längst ned på mobilen, och nästa öppnas där. Rulla till toppen när steget byts – annars ser det ut som om ingenting hände.

**De tre rutorna måste bära fältets namn.** Skrivet 2026-11-19. Rutorna heter *År*, *Månad* och *Dag*, och de namnen **tar över fältets etikett** — i webbläsarens tillgänglighetsträd heter rutorna bara *"År"*, *"Månad"*, *"Dag"*, ingenstans *Betaldatum*. Uppmätt två gånger oberoende: i min genomklickning 2026-11-18 och av agenten i koden dagen efter. **Sedan formuläret kan visa två datumfält samtidigt är de omöjliga att skilja åt** för den som hör skärmen i stället för att se den, och för röststyrning och ifyllnadshjälp. Varje ruta ska bära både fältets namn och sin egen del — *"Betaldatum, år"*.

**Ställena är fem, inte fyra:** registreringen, inmatningen, ändringsläget, inställningarna **och försäljningen**. Jag skrev fyra, och agenten räknade upp dem ur koden och hittade det femte. Sju fält sammanlagt, eftersom inmatningen och ändringsläget har två var. **Och uppräkningen hålls inte längre för hand:** namnet ges vidare från `Falt` till rutorna på ett enda ställe, och ett prov räknar upp filerna med datumfält ur `src/` och faller när en ny fil inte mäts. Det är den billiga varianten av regeln om listor som inte får hållas för hand — listan finns, men den vaktar sig själv.

**Rutan bär det visade namnet.** Registreringens fält heter *Datum på köpekontraktet*, så rutan heter *"Datum på köpekontraktet, år"*: **den som styr sin dator med rösten säger det som står på skärmen.** Till 2026-12-21 hette fältet *"När fick du nycklarna?"*.

**Alla datum matas in i tre fält – aldrig med den infödda datumväljaren.** År, månad, dag, med automatiskt hopp framåt när ett fält är fullt och backsteg genom tomma fält. Numeriskt tangentbord. Gäller kvittodatum, betaldatum och tillträdesdatum, i registreringen, inmatningen, redigeringen och inställningarna.

Den infödda väljaren är bättre i ett avseende: ett ifyllt datum går att läsa på en blick, medan tre rutor med siffror måste sättas ihop i huvudet. Den förlorar ändå, av tre skäl.

**Fältet ska fungera när avläsningen inte gör det.** Går modellen ner, tar kvoten slut eller är kvittot suddigt står användaren med ett tomt fält och ett gammalt kvitto. Ett datum från 2010 blir då hundratals svep i iOS hjulväljare. Det är samma tänk som de tre tillstånden efter avläsningen: det dåliga fallet ska vara uthärdligt.

**Ett fält som byter utseende är en sak som kan gå fel.** Att visa väljaren när avläsningen lyckats och tre fält annars ger två varianter att bygga, testa och förklara.

**Och den infödda väljaren ser olika ut på olika telefoner.** Safari centrerar sitt värde i hela fältets bredd medan allt annat i appen är vänsterställt, och formatet följer telefonens språkinställning – `11 nov. 2011` där appen i övrigt skriver `2011-11-11`. Ingetdera går att styra.

**Hela kortet är klickbart, inte bara rubriken.** Täcker länken bara namn, kategori och belopp men inte kvittona under ser kortet ut som en enhet medan bara övre halvan reagerar.

Lös det med en utsträckt länk: kortet får `position: relative` och länken ett `::after` som täcker hela ytan. Då finns fortfarande en enda riktig länk för skärmläsare, och kvittoraderna kan senare få egna länkar genom att lyftas ovanför med `z-index`. Att svepa hela kortet i en `<a>` stänger den dörren, eftersom länkar inte får nästlas.

Regeln gäller varje kort eller rad som leder någonstans: klickytan är det man ser, inte det som råkar vara text.

**Och markeringen ska täcka samma yta som klicket.** Ligger hovringen på en inre rad medan klickytan spänner över hela kortet lyser bara rubriken upp, och färgen säger en sak medan klicket säger en annan.

Sätt en vanlig `hover:` direkt på samma element som bär `relative` och den utsträckta länken. Inte `group-hover` – den kräver en strikt förfader och matchar aldrig när klassen sitter på samma element som `group`.

**Projektlistan visar sina kvitton.** Under varje projekts namn står de kvitton som hör dit, med leverantör och datum. Utan dem är raden ett belopp utan förklaring, och den som undrar var summan kommer ifrån måste öppna varje projekt.

De visas direkt, inte bakom en utfällning. Utfällbara sektioner är till för valfria delar; kvittona är vad raden faktiskt består av. Är de fler än fem klipps listan med en dämpad rad som säger hur många som återstår.

**Ersatt 2026-12-13 (*Projektsidorna, ny form*):** projektlistan visar inga kvitton längre, och inget antal. Kvittona står på projektets sida. Stycket ovan gällde till dess.

**Samma belopp ska se likadant ut överallt.** Kvittolistan visar en kostnad före ROT-avdrag, projektlistan efter. Samma kvitto står då som 34 425 kr på en skärm och 26 925 kr på en annan, utan att något säger vilket som är vilket.

Visa beloppet före avräkning i listor över kvitton – det är summan på pappret, och det är den användaren känner igen. Där ett avräknat belopp visas ska skillnaden framgå, på samma sätt som PDF-paketets rad "varav ROT 7 500 kr, avgår".

**Men varje summa räknar efter ROT.** Årsrubrikens summa och metrikrutornas tre tal – alla netto. ROT är pengar som redan betalats tillbaka, och just det beloppet får inte dras av som förbättringsutgift. En summa som räknar in det överskattar både vad man lagt ut och vad som kan dras av, och det är det ena talet i appen som aldrig får vara för högt.

**Historik, ersatt 2027-01-01 av *Kvittoraden är samma rad på tre skärmar*.** I kvittolistan, översikten, ett arbetes lista och valen av kvitton står bara *räknas med*. Avdragsraderna nedan gäller under *Återstår*, i underlagets fil och på kvittots egen sida.

**I listorna visar raden sedan 2027-01-01 vad som räknas med, och avdragen står på kvittots egen sida** (se *Kvittoraden är samma rad på tre skärmar*). Resten av avsnittet gäller kvittots sida, *Återstår* och underlagets fil.

**Därav följer att en rad som räknas med ett annat belopp måste visa avdraget.** Annars går rubriken inte att räkna ihop av raderna under den, och en lista vars summa inte stämmer är det snabbaste sättet att förlora användarens tillit. Raden behåller fakturans totalbelopp som sitt belopp och får en dämpad rad under: *varav ROT 11 587,50 kr, avgår*. Samma lydelse som i PDF-paketet – det är samma upplysning och ska inte ha två lydelser.

**Är en del privat får den en rad av samma form:** *varav 1 000 kr hörde inte till bostaden, avgår*.

**Finns båda på samma kvitto ska resultatet stå utskrivet, inte räknas ut av läsaren.** Två avdragsrader under varandra är appens mest felbenägna inmatning, och ordningen mellan dem är inte självklar: den privata delen räknas bort först, ROT därefter, så ROT-avdraget hör bara till det som blev kvar. Den som ser *varav 1 000 kr hörde inte till bostaden* och *varav ROT 3 000 kr* under ett belopp på 10 000 kr har ingen rimlig chans att veta om svaret är 6 000 eller 6 300. Efter de två raderna står därför en tredje, i samma dämpade form, som säger talet: *6 000 kr räknas med*.

**Villkoret är vidare än "båda", och ändrat 2026-10-20 till att gälla varje avdrag.** Regeln skrevs med två avdrag i tanken, eftersom det är det värsta fallet, men den gäller lika mycket med ett: den som skrivit arbetskostnaden i ROT-fältet i stället för avdraget ser bara sitt fel om resultatet står utskrivet. **Raden visas därför när beräkningens tal skiljer sig från kvittots belopp** – privat del, ROT eller båda – och aldrig när hela beloppet räknas med, eftersom en rad som upprepar totalbeloppet bara är brus.

**Talet hämtas från beräkningen, inte räknat som en differens på sidan.** Det är samma funktion som underlaget och årssummorna använder. En rad som räknar själv kan visa rätt tal av en slump och fel tal när reglerna ändras.

**Och den står sist bland beloppen, efter båda avdragen.** Stod den bredvid beloppet och ROT-avdraget skulle läsaren räkna 18 000 − 11 999 och tro att 6 001 var svaret. Placerad sist läses den som avdragens resultat.

Raden finns i kvittots detaljvy och i listorna sedan 2026-10-20.

**En egen rad, inte inlagd efter avdraget — och frågan är avgjord, inte öppen.** Jag föreslog 2026-10-20 att resultatet skulle ligga på den dämpade rad som redan finns, *varav ROT 11 999 kr, avgår · 1 kr räknas med*, för att spara höjd på en telefon. Två skäl fäller det.

Det sparar ingen höjd. Textkolumnen rymmer omkring trettio tecken på en telefon, så den sammanslagna raden bryts ändå — och raden om den privata delen bryts redan i dag. Först på en bred skärm vinner formen något.

Och **den läses fel i precis det fall regeln skrevs för**: står resultatet intill ROT-avdraget räknar den som läser raden för sig 18 000 − 11 999 och tror att 6 001 är svaret. Att talet står **sist, efter båda avdragen**, är inte en layoutdetalj utan hela poängen.

**Historik, ersatt 2026-12-13 av *Översikten, ny form*.** Översikten visar bara *räknas med*-raden, under beloppet. **Vilka listor som har raden:** kvittolistan och startskärmens sex senaste, som visar hela kvittot och samma avdrag. Projektlistan har den inte — raden är redan tät och är själv en länk. Underlaget har den inte, eftersom det inte listar kvitton med avdrag.

**Resultatet följer med avdragen, det hämtas inte separat.** Byggt så 2026-10-20: funktionen som ger en rad dess avdragsrader ger också resultatraden. **Därmed kan ingen lista som visar avdragen låta bli att visa vad som blir kvar** — regeln sitter i datan i stället för i varje skärms minne. Det är samma grepp som när bindningen flyttade in i `Falt` och när namnfunktionen blev obligatorisk i sin signatur.

**Projektsidan är en egen fråga, inte samma rad.** Där är beräkningens tal *projektets del* av kvittot, inte kvittots eget, och samma lydelse med ett annat tal på två skärmar är värre än ingen rad alls. Vad den raden ska heta där är obeslutat.

Skrivet 2026-10-19, efter frågan om kombinationen ROT och privat del borde förbjudas helt. Den ska inte det — skälet står i `produktspec.md` — men frågan var ställd mot en verklig otydlighet, och den otydligheten löses av att visa resultatet.

**Och de går ihop, exakt.** 10 000 kr med 3 000 kr i ROT och 1 000 kr privat räknas som 6 000 kr: båda raderna avgår rakt av. Att det inte stämde var ett beräkningsfel, inte ett presentationsproblem – den gamla regeln fördelade ROT proportionellt över hela kvittot och lade därmed 300 kr av avdraget på den privata delen, vilket gav 6 300 kr och överskattade avdraget. ROT ges på arbetskostnad för arbete på bostaden, aldrig på en privat vara, så den delen kan inte bära någon del av avdraget. Rättat i `CLAUDE.md` 2026-10-02.

En kortare lydelse – *varav 49 225 kr räknas*, ett tal i stället för en förklaring – övervägdes medan beräkningen trodde sig behöva det. Den föll när beräkningen rättades: *avgår*-raderna går ihop, och de säger dessutom varför.

**I praktiken möts de två sällan.** ROT står på en hantverkares faktura, och där finns nästan aldrig något privat. En privat del hör till ett butikskvitto – färg till huset och en trädgårdsslang till sig själv – och butikskvitton har ingen ROT. Kombinationen är inte något produkten optimeras för, bara något den räknar rätt på.

Uppmätt i appen 2026-10-01, innan regeln fanns: kvittolistans årsrubrik stod på 1 060 812,50 kr och *Totalt inlagt* på 1 049 225 kr för exakt samma två kvitton. Skillnaden var ROT-beloppet på den ena fakturan, och ingenting på någon av skärmarna sade det.

**Historik, ersatt 2026-12-13 av *Översikten, ny form*.** Översikten visar inte avdragsraderna, bara vad kvittot räknas med. **ROT-raden hör till kvittoraden, överallt den visas.** Kvittolistan, startskärmens sex senaste, projektlistans rader, projektets egen sida, exportvyn, PDF-paketet. Inga undantag per skärm: samma komponent med två beteenden är två sätt att göra fel, och den skärm som utelämnar raden är den där talen inte går att räkna ihop.

Att det inte finns någon summa på skärmen är inget skäl att utelämna den. Uppmätt samma dag på startskärmen: *Totalt inlagt* stod på 1 049 225 kr med två rader under sig på 1 000 000 kr och 60 812,50 kr, och ingenting förklarade de 11 587,50 kr som fattades. Det är den skärm användaren ser oftast.

**Raden står under namnet, bland de övriga dämpade raderna** – dämpad text i radens grå, i vanlig stil, utan ikon och utan ruta. Aldrig under beloppet: beloppskolumnen är högerställd, och ett andra högerställt tal under det första läses som ett andra belopp. Siffrorna i Fraunces är dessutom proportionella, så två staplade tal rättar inte ens in sig mot varandra – se *Typografi*.

En rad kan bära flera dämpade rader. Ett kvitto kan sakna bilaga *och* ha ROT.

**Årsrubriken och *Inlagt {år}* måste räkna samma sak.** De gjorde det inte, och att de råkade visa samma tal för två kvitton är ingen garanti. Tre skillnader fanns 2026-10-01:

- **Den privata delen räknas aldrig med.** Metrikrutorna utesluter den, årsrubriken gjorde det inte. Ett belopp som "hörde inte till bostaden" hör inte till någon summa i appen.
- **Det enda datumfältet i ett nytt kvitto är kvittots eller fakturans datum**, sedan 2026-12-21. Till dess var det betaldatumet, skrivet 2026-11-18, efter att agenten mätt hela kedjan. Formuläret hade ett fält som hette *Datum*, och det skrevs till **båda** kolumnerna. Avläsningen fyller det med fakturans datum — mätt mot den riktiga modellen, tre av tre gånger, **också när fakturan bär en stämpel med betaldagen**, eftersom instruktionen ber om *"kvittots eller fakturans datum"* och aldrig nämner betalningen. Utfallet för en faktura daterad 2025-12-28 och betald 2026-01-08: **2025 i kvittolistan, i årssumman, i tröskelprövningen och utanför femårsfönstret vid en försäljning 2031.** Reglerna nedan var alltså rätt hela tiden; det var fältet som ljög om vad det samlade in.

  **Fältet heter *Datum på kvittot eller fakturan* och säger vad det avgör:** *"Det avgör vilket år kvittot hör till."* Avläsningen ber om dokumentets eget datum, som den alltid gjort, och inget betaldatum. Att be om ett datum och sedan använda det som ett annat är samma sorts fel som en kommentar som beskriver något koden inte gör — och **en ändrad instruktion är ett påstående om modellen, så den mäts om med samma uppställning som visade felet.**

  **Och kvittots egen sida ska visa det datum som avgör året.** Den visade *Datum* och inte betaldatumet, så det tal som bestämmer vilket år kostnaden hamnar på gick inte att se någonstans efter att kvittot sparats. Etiketten är ***Datum på kvittot eller fakturan***, och det finns inget andra datum att visa.

- **Året är kvittots eller fakturans år.** Saknas datumet hör kostnaden inte till något år – den hamnar under en egen rubrik *Utan datum* i listan och räknas i ingen årssumma. Att placera den på dokumentdatumets år är en gissning appen gör tyst, och den gissningen flyttar ett belopp över en tröskel som gäller per kalenderår. Livstidssumman räknar den ändå, eftersom dess löfte är allt.
- **Försäkringsersättning avgår på samma sätt som ROT**, sedan 2026-12-09 när den går att mata in. Lydelsen står under *Försäkringsärendet*.

**Ett tillstånd är inte en kategori.** Kategorin är grundförbättring eller reparation; att svaret saknas är något annat och hör inte hemma under rubriken Kategori. Utelämna fältet tills det har ett värde, och låt tillståndet stå för sig.

**Vägen in till projektet får aldrig försvinna.** Så länge det finns kvitton som inte hör till något projekt ska kvittosidans kort visas, och det leder till *Skapa projekt*. Försvinner kortet finns ingen väg från kvittolistan till det som gör talen exakta.

**Orange markerar att man går framåt, inte att något händer.** Orange bärs av den knapp som tar användaren till nästa steg – *Skapa projekt*, nästa fråga, *Spara*. Handlingar som ändrar något på samma skärm – bocka av ett kvitto, lyfta ut ett kvitto ur ett projekt – är sekundära och bär inte orange. Regeln är densamma som på startskärmen: ett orange element per skärm.

**En åtgärd på en rad byter aldrig sida.** Raderas ett utkast, arkiveras en kostnad eller ändras något direkt i listan, uppdateras den sida man står på – man hamnar inte på en annan vy. Två saker sker då på ett klick och bara det ena var efterfrågat, och dessutom tappar man sin plats i listan.

Fällan uppstår när en kontroll återanvänds mellan skärmar: en raderingsknapp som navigerar tillbaka till kvittolistan är rätt *på* kvittolistan, men blir en omdirigering när samma knapp används på startskärmen. Kontrollen ska uppdatera, inte navigera – vart användaren vill gå härnäst bestämmer hen själv.

**Hovringen får aldrig se ut som en årsrubrik.** Fylls en hovrad med samma `--yta-nedsankt` som årsrubrikens band ser den rad muspekaren råkar vila på ut som en ny rubrik, och listans struktur verkar ändra sig när man rör musen. Hovringen ska vara märkbart svagare än rubrikbandet.

**Här stod till 2026-11-12 att det "bara gäller skrivbord – hover finns inte på telefon". Det är fel, och felet kostade oss en omgång.** På en pekskärm **blir** `:hover` kvar på det man senast tryckt på, tills man trycker någon annanstans. Årsrubriken som fälldes ut såg därför ut att vara *vald*, fast koden inte har någon stil alls för öppet läge — det var hovringsytan som låg kvar efter trycket. Vi letade efter en stil som inte fanns.

**Varje hovringsstil ligger därför bakom ett villkor om att enheten kan hovra.** Det gäller hela appen och inte bara den här raden: en hovringsstil på något tryckbart är ett kvarliggande tillstånd på en telefon, och ett kvarliggande tillstånd läses som *vald*.

**Villkoret sätts på ett ställe, inte per regel.** `hoverOnlyWhenSupported` i Tailwinds konfiguration lägger alla `hover:`-varianter bakom det. En regel som måste upprepas vid varje nytt tillfälle missas vid det fjortonde — den första handskrivna varianten på årsrubriken är borttagen och rubriken skyddas nu av samma mekanism som allt annat.

**Villkoret är `(hover: hover) and (pointer: fine)`, inte bara det första.** Det är strängare än det stod här först, och det är rätt: `hover: hover` ensamt är sant också på enheter där hovringen fastnar, och det är just det vi skyddar oss mot. En dator med pekskärm där fingret är det primära inmatningssättet får därför ingen hovring — och kopplar användaren in en mus blir pekaren fin och hovringen kommer tillbaka.

**Och ett påstående om vad en telefon visar mäts med pekskärm, inte bara med en smal skärm.** Buggen var osynlig i en vanlig webbläsarmätning vid 393 px och syntes först med emulerad pekskärm. Bredd är inte inmatningssätt.

### Tomma tillstånd

Ett tomt tillstånd säger aldrig bara att det är tomt. Det består av en rubrik som är en uppmaning, en till två rader som förklarar varför, och en primärknapp i full bredd.

**Handlingen heter "Lägg till kvitto", inte kostnad eller utgift.** Kvitto är det konkreta – det man håller i handen och det appen läser av. Utgift och kostnad låter som bokföring, och bokföring är inte vad någon vill ägna sin söndag åt.

**En enda primärknapp, och det gäller översikten och kvittolistan.** Där heter den *Lägg till kvitto*, och ingen knapp för att skapa ett projekt står bredvid: den som ännu inte lagt in ett kvitto har inget att beskriva, och två jämnstora knappar tvingar fram ett val innan användaren vet vad alternativen betyder.

**Projektsidans tomläge är undantaget**, och det är inte en motsägelse: där är *Skapa projekt* den enda handling sidan har. Regeln säger en knapp per tomt tillstånd, inte en knapp i hela appen. Till 2026-11-13 stod här att projektknappen inte hörde hemma någonstans, och det gällde en modell där projekt uppstod ur grupperingen.

**Ett tomt tillstånd får bara säga "klart" om helheten är klar.** Skriven 2026-10-20, efter att frågesidan skrev *"Inget väntar på frågor"* medan två kvitton låg kvar osorterade. Påståendet var sant om det sidan kände till och osant om det användaren menar. **En skärm som bara ser en del av arbetet ska formulera sig om sin del, inte om alltihop.**

Den skärmen finns inte längre, men regeln gäller varje sida som räknar: projektlistan vet inget om kvitton utan projekt, kvittolistan vet inget om vilka projekt som väntar på försäljningsfrågorna. Ingen av dem får säga att allt är gjort.

**Och sedan rivningen 2026-11-13 vaktas regeln inte av något test.** Elva av de borttagna testfallen prövade fas 1:s och fas 2:s tomlägen, och agenten sa till om att inget tog deras plats. **Regeln ska därför ha ett prov på en levande skärm**, och de tre som kan bryta den är:

- **Kvittolistan** när varje kvitto hör till ett projekt, men ett projekt väntar på försäljningsfrågorna
- **Projektlistan** när varje projekt är besvarat, men kvitton står utan projekt
- **Underlaget** när sida 1 är komplett men *Återstår* inte är tom

Det räcker med ett prov per skärm. Poängen är inte täckning, utan att en skärm som bara ser en del av arbetet aldrig får formulera sig om alltihop.

**I en kontroll som kapar text från höger står det som aldrig får tappas först.** Skriven 2026-10-20. I ett stängt `<select>` kortar webbläsaren texten, och stod året sist – *"Nytt kök (2025)"* – försvann just det som skiljer två annars likadana rader åt. Året ligger därför först, i varje alternativ: *"2025 · Nytt kök"*.

Leverantörslistan får däremot gärna kapas. Den är lång och varierande, dess första namn är det mest igenkännliga, och den öppna listan visar hela texten. **Att korta den med en egen regel vore att hitta på information där det räcker att visa den som finns.**

**Projektets år följer kvittonas datum, inte grupperingsetiketten.** Ändrat 2026-10-20. Projektsidan skrev tidigare `projekt.ar`, som bara är en etikett satt vid grupperingen, medan underlaget räknar på betaldatum — ett projekt med kvitton i 2023 och 2024 stod därför som *"År 2023"*. **Ett enda år kan nu skilja sig från etiketten, och det är rätt: sidan säger numera samma sak som underlaget.**

**Ett spann påstår att det finns något i varje år mellan ändpunkterna.** År i följd skrivs därför som spann, *"2023–2024"*, men år med glapp räknas upp, *"2021, 2024"*. Saknas betalt kvitto står etiketten kvar. Regeln är liten och generell: **ett intervall är ett påstående om allt som ligger emellan, och ska bara skrivas när påståendet är sant.**

**En rad som själv är en länk innehåller inga andra länkar.** Kvittoraderna på **projektsidan** länkar till kvittot, eftersom den som står där och vill rätta ett belopp annars måste gå via Kvitton och leta. Kvittoraderna i **projektlistan** gör det inte, eftersom hela projektraden redan är en länk till projektet. Två träffytor i samma rad blir ett lotteri på en telefon, och projektsidan ligger ett tryck bort. Beslutat 2026-10-20.

### Förstaskärmen för en ny användare

Den som just skapat kontot vet inte varför hen ska spara kvitton. Ingen gör det spontant – man gör det när man förstår att det är pengar den dagen bostaden säljs. Skärmen ska säga det, inte förutsätta det.

Adressen står i toppraden som vanligt.

Kortet inleds med en rubrik i stil med "Spara kvittona nu, dra av dem när du säljer" och en till två meningar om att renoveringar minskar vinstskatten och att ett kvitto är det enklaste beviset – och att kvitton bleknar och mejl försvinner. Sedan knappen.

**Inte *måste kunna styrkas*.** Så stod det här till 2026-10-27, och det bryter mot regeln under *Landningssidan*: avdraget vilar på att utgiften går att göra trolig, aldrig på att det krävs ett kvitto. Den lydelsen är lätt att skriva tillbaka eftersom den låter försiktig och ansvarsfull — den är bara inte sann, och den avskräcker den som tappat ett kvitto från att lägga in resten.

**Under knappen står två rader om hur det går till** – tre fram till 2026-11-22, se strykningen nedan. Ett kort och en knapp lämnar två tredjedelar av skärmen tom, och den som just skapat kontot vet inte att appen läser av kvittot åt en eller att inga skattefrågor kommer att ställas vid inmatningen. Det är produktens starkaste argument och det står ingenstans annars.

> **Så fungerar det**
> Fota kvittot eller ladda upp fakturan. Appen läser av belopp, datum och leverantör.
> När bostaden är såld laddar du ner ett underlag med köpet, försäljningen och alla kvitton.

**Andra raden ändrades 2026-12-31**, när sorteringen flyttade till deklarationsförslaget. Till dess löd den: "Berätta vad du gjorde när du har tid. Kvitton som hörde ihop sorteras till ett arbete, och några frågor om det gör talen i underlaget exakta." Under kortet står raden *Har du sålt bostaden?*, eftersom den som redan har sålt annars inte har någon väg vidare.

**Tredje raden är struken 2026-11-22:** *"Allt ligger kvar tills du behöver det. Även om det dröjer tjugo år."*

**Den var den enda av de tre som lovade något i stället för att beskriva något.** De två andra säger vad appen gör — den läser av kvittot, den ställer frågorna senare. Den tredje säger vad vi kommer att göra under tjugo år, och det är ett löfte en tjänst som drivs av en privatperson inte kan skriva under på en välkomstskärm. **Det gör den dessutom till den enda raden som inte går att pröva** — de andra två kan en användare se att vi håller inom en minut.

**Värdet den bar finns kvar på andra ställen där det hör hemma:** landningssidan förklarar varför kvitton försvinner och att försäljningen kan ligga tjugo år bort, och integritetspolicyns avsnitt 6 säger rakt ut att uppgifterna ligger kvar så länge kontot finns och varför. **Ett löfte om lagringstid hör hemma där det är ett åtagande, inte där det är en säljande rad.**

**Historik om andra raden. Den löd till 2026-11-16: *"Skattefrågorna kommer senare, inte nu. Du svarar på dem när du vill, och senast när du säljer."*** Den är den enskilda mening vi har starkast skäl att tro skadade oss: den första riktiga användaren la in tjugo kvitton, kände sig klar och gick aldrig vidare, och appen hade uttryckligen gett henne lov att sluta. Efter omläggningen var den dessutom inte längre sann — frågorna kommer när hon skapar ett projekt, inte vid försäljningen.

**Skillnaden är *vänta* i stället för *strunta i*.** Den nya raden skjuter fortfarande upp arbetet — inmatningen ska vara tom på frågor — men den namnger nästa steg och säger vad det ger. Den lovar inget avdrag, bara exakta tal.

Raderna är dämpad brödtext i samma kort, under knappen. Inget eget kort, ingen egen rubriknivå som konkurrerar med kortets, och framför allt ingen andra knapp.

**Avstånden avgör om det läses rätt, och regeln är skälet och inte talet.** Mellanrummet upp till rubriken *Så fungerar det* ska vara tydligt större än mellanrummet mellan raderna: ligger rubriken tätt under primärknappen läses den som knappens underrubrik, och har raderna styckesavstånd läses de som fristående påståenden i stället för som steg i en ordning.

**Här stod *"ungefär dubbelt så stort"* till 2026-11-22, och det hade aldrig stämt.** Agenten mätte i Chrome med appens riktiga stilmall vid 390 och 360 px: **32 px upp till rubriken, 6 px mellan raderna** — alltså drygt fem gånger, inte två, och samma tal med tre rader som med två. **Koden gör rätt sak; det var måttet i regeln som var fel.** Dubbelt så mycket hade varit 12 px upp till rubriken, vilket är för lite för att skilja den från knappen.

**De uppmätta talen är de som gäller.** De skrivs här som vad som faktiskt står på skärmen när skälet är uppfyllt, inte som ett krav att träffa på pixeln: ändrar någon typsnitt eller radhöjd är det de två läsfelen ovan som avgör om avståndet är rätt, inte 32 och 6.

**Ingen introduktionsrundtur och inga påhittade siffror.** Rundturer läses inte och skjuter upp det man ska göra. Löften om hur mycket just hon sparar vet vi ingenting om. Raderna beskriver vad appen gör, aldrig vad användaren tjänar — och aldrig vad vi lovar att göra i framtiden.

**Undantaget är landningssidans räknare, beslutat av Kristoffer 2026-12-12.** Den visar vad ett belopp i förbättringar *kan* sänka vinstskatten med, enligt regeln och inte enligt hennes bostad: skattesatsen gånger beloppet, med *upp till* framför talet, och villkoren direkt under räknaren – att bostaden säljs med vinst, att hela beloppet räknas som förbättringsutgift, att ROT räknas av och att reparationer har sitt tidsfönster. Skälet är att *betalar för mycket i vinstskatt* är abstrakt, och ett tal är något man vill ha. **En säljande förenkling är tillåten så länge den inte är vilseledande och följer Skatteverkets regler**: talet är ett tak och inte en prognos, och en läsare som läser villkoren förstår varför hennes tal kan bli lägre. Det som fortfarande inte får skrivas är ett tal om just hennes avdrag, ett *du sparar*, eller ett löfte utan villkor. Lydelsen står under *Landningssidan*. Förstaskärmen i appen har inget sådant tal: där har hon redan bestämt sig.

Förstaskärmen har fortfarande exakt en sak att göra. Text som förklarar är inte en andra uppgift; en andra knapp vore det.

#### Välkomstrutan efter registreringen

**Beslutat av Kristoffer 2026-12-13.** Direkt efter att *Spara bostad* lyckats, när hon landar på översikten, visas en välkomstruta ovanpå skärmen – **en enda gång**. Aldrig vid inloggning, och aldrig igen efter att den stängts eller lämnats.

Den har en mörk genomskinlig bakgrund. På telefon är den ett ark som glider upp nedifrån, på dator ett centrerat kort. Hörnradie 22 px, `--yta-upphojd`, allt centrerat:

> ✓ (en rund grön bricka med en bock)
>
> **Välkommen till Kvittobo!**
>
> Bostaden är sparad. Börja med kvittot du har närmast till hands.
>
> [Lägg till kvitto]
>
> Inte nu

*Lägg till kvitto* är primärknappen och leder dit översiktens knapp leder. *Inte nu* är en textknapp som stänger. Esc och ett tryck på bakgrunden stänger också. Rutan är en dialog med `aria-modal`, fokus står på primärknappen när den öppnas och stannar i rutan tills den stängs. Vid `prefers-reduced-motion` glider ingenting.

**Den är inte en rundtur, och den bryter inte regeln om en sak per skärm.** Den säger att det hon just gjorde gick bra och pekar på samma enda handling som förstaskärmen – en knapp och en väg bort. Det den tillför är ögonblicket: registreringen slutar annars utan ett ord om att bostaden sparades.

**Att den visats sparas inte i databasen.** Registreringen sätter en kortlivad kaka när bostaden sparats, och översikten tar bort den i samma stund rutan visas. Ingen ny kolumn behövs, och den som loggar in har aldrig kakan.

### Kvittots detaljvy

*Historik i det som gäller raden, listan, inmatningen, kvittots sida och Dela upp, ersatt 2026-12-13 av* Kvittosidorna, ny form*. Det som inte nämns där gäller fortfarande.*

**Bilagan ligger överst, i stor förhandsvisning.** Sedan sammanfattningen – anteckningen, belopp, datum och leverantör. Ingenting annat.

Privatfrågan hör inte hit. Den står i inmatningen och i ändringsläget – se *Uppdelning av kvitto*.

Skälet är att det är bilden man kommer för. Den som öppnar ett sparat kvitto vill se att det faktiskt ligger där och läsa av det, precis som i inmatningen, där bilagan redan ligger först.

**Anteckningen är ingen rubrik över bilden.** Den inleder sammanfattningen under den, tillsammans med belopp, datum och leverantör. Saknas anteckning används leverantören, som förut. Bilden säger snabbare än en textrad vilket kvitto man öppnat, och en rubrik ovanför skjuter ner den utan att tillföra något.

Det gäller varje etikett, inte bara anteckningen. Rubriken "Kvitto eller faktura" hör till uppladdningen, där den säger vad man ska välja. På detaljvyn står den över en bild som redan är vald och syns – där är den, precis som formathjälpen, brus på den skärm man gått till för att titta.

**Förhandsvisningen får hela kortets bredd, med höjden som tak.** Den håller kvittots proportioner och växer till kortets bredd eller till omkring 60 % av skärmhöjden – det som slår i taket först gäller. Ett stående kvitto begränsas i praktiken av bredden, en liggande faktura av höjden.

Skälet till breddregeln: med enbart ett höjdtak renderas ett stående kvitto smalt mitt i en bred ruta, och mer än halva ytan blir tom bakgrund. Det ser ut som ett fel och ger dessutom en bild som är mindre än den kunde ha varit utan att något vinns.

Skälet till höjdtaket: sidan ska alltid ha en synlig fortsättning, så att det framgår att sammanfattningen och åtgärderna finns under. En förhandsvisning som fyller skärmen ser ut som en återvändsgränd.

Att läsa det finstilta är fortfarande helskärmsvyns uppgift – ett tryck på bilden, och då får den hela skärmen i stället för 60 %.

**Breddregeln gäller överallt, höjdtaket skiljer sig.** I inmatningen är taket omkring 50 % av skärmhöjden, här 60 %. Ramen följer dokumentets proportioner på båda skärmarna.

**Ingen statusrad, ingen projektrad, ingen prick.** Att ännu inte ha berättat om ett kvitto är det normala tillståndet och kan vara det i åratal – att märka det som en brist motsäger hela produkten. Ord som "saknar", "oklassificerad" och "projekt" hör inte hemma på den här skärmen.

Är kvittot kopplat till ett projekt visas det som en dämpad rad med namnet. Är det inte kopplat visas ingen rad alls, inte "Inget". Är ett belopp markerat som privat visas det på samma sätt, som en dämpad rad. Saknas det står ingenting.

### Ett kvitto är en skärm, inte två

*Historik i det som gäller raden, listan, inmatningen, kvittots sida och Dela upp, ersatt 2026-12-13 av* Kvittosidorna, ny form*. Det som inte nämns där gäller fortfarande.*

**Kvittot visas, och ändras på plats.** En dämpad *Ändra* uppe till höger i kortet med uppgifterna gör sammanfattningen till ett formulär med *Spara* och *Avbryt*. Bilagan ligger kvar ovanför hela tiden. Ingen navigering, ingen egen redigeringsskärm.

Det är samma mönster som inställningssidans kort, och `design.md` har hela tiden påstått att inställningarna hämtade det från kvitton. Fram till nu var det påståendet osant: inställningarna ändrade på plats medan kvittot navigerade i väg. Nu stämmer det.

**Skälen är tre.** Bilagan ska vara synlig medan man skriver – det var hela motivet till att den egna redigeringsskärmen visade den, och på plats får man det gratis. Två skärmar där den ena är en delmängd av den andra är en skärm för mycket. Och den som rättar en siffra gör det mot kvittot, inte mot sitt minne av det.

**Men posten öppnas aldrig i redigerbart läge.** Att titta är det vanligaste skälet att öppna ett kvitto, och produkten är ett arkiv över ekonomiska handlingar. En vy som landar i ett formulär gör varje tanklös tryckning till en möjlig tyst ändring, och ett underlag som blivit fel på det viset ser inte trasigt ut. Läsläge är alltid utgångspunkten.

**Allt som ändras ändras i det läget.** Belopp, datum, leverantör, anteckning, ROT – och frågan om något på kvittot var privat. Bilagorna likaså: papperskorgen per miniatyr och `+`-rutan hör till ändringsläget och visas inte i läsläget.

**Projektkopplingen visas bara när bostaden har minst ett projekt.** En rullista vars enda alternativ är "– inte sorterat –" är en kontroll man inte kan använda, och den står i vägen för den som just vill rätta ett belopp. Finns inga projekt ännu är kopplingen inte ett val som ska erbjudas – vägen dit går via *Skapa projekt*, inte via en tom lista.

Finns det projekt står rutan där som vanligt, både för att se vilket projekt kvittot hör till och för att flytta det.

**Privatfrågan står här med sin hjälptext**, bland de andra uppgifterna. Den står också i inmatningen, med samma lydelse — **texten själv står på ett enda ställe, under *Uppdelning av kvitto***, och ska inte skrivas av hit.

**Räkna inte med det finns för alla kvitton.** Beslutat av Kristoffer 2027-01-01. Privatfältet delar ett kvitto; *Räkna inte med det* gäller hela kvittot – matbutiken som råkade fotograferas, möbeln som följde med flytten, eller en kostnad hon inte vill dra av. Valet är en rad i kvittots åtgärdskort, med valets hjälptext under, för varje kvitto: sorterat eller inte, före och efter försäljningen. Det ersätter *Hör inte till bostaden*.

- **Efteråt** står *Räknas inte med* under beloppet på kvittots sida, i listorna och i underlagets fil, och raden i åtgärdskortet heter *Räkna med det igen*. Kortet *Vad gällde kvittot?* visas inte
- **Kvittot är inte med i någon summa**: inte i årets summa i kvittolistan, inte i översiktens *Utgifter totalt* och inte i underlaget. Till 2027-01-01 räknades ett kvitto med svaret *Räkna inte med det* ändå in i kvittolistan och på översikten, medan *Hör inte till bostaden* inte gjorde det
- **Kopplingen till ett arbete lossas**, och kommer inte tillbaka med *Räkna med det igen*. Ett arbete som blir tomt tas bort
- **Ligger en del av kvittot redan i ett arbete** och hon svarar *Räkna inte med det* på frågan om resten i deklarationsförslaget, gäller svaret bara resten. Delen i arbetet räknas som förut, och kvittot bär inte märket
- **Bilden och beloppet ligger kvar**, och valet bär ingen varnande färg, eftersom det inte raderar något
- **Ett kvitto som var märkt *Hör inte till bostaden* får samma märke** och räknas som förut, alltså inte alls

**Raden visar tillståndet i stället för talet, inte utöver det.** Uppmätt 2026-11-16: ett markerat kvitto hade tre rader där andra har två, och ett belopp i full tyngd som inte ingick i någon summa på sidan. Raden bär leverantören som varje annan rad, tillståndstexten *Räknas inte med*, och beloppet dämpat. Ingen ROT-rad, ingen privatrad: när ingenting räknas finns inget att dra av från.

**Ett arbete som blir tomt tas bort.** Ett arbete skapas bara när kvitton sorteras, så ett arbete utan kvitton är aldrig något hon skapat med flit. När det sista kvittot lyfts ut, flyttas till ett annat arbete eller får svaret *Räkna inte med det* tas arbetet bort med sina svar. Beslutat av Kristoffer 2026-12-21. Detsamma gäller när det sista kvittot raderas, beslutat av Kristoffer 2026-12-22. **Frågan innan säger det**, beslutat av Kristoffer 2026-12-27: *"Ta bort kvittot och alla dess bilagor? Arbetet Fasaden försvinner också, med dina svar om det. Det går inte att ångra."* Är kvittot det sista i flera arbeten heter det *Arbetena … och …* och *om dem*. Annars är frågan som förut: *"Ta bort kvittot och alla dess bilagor? Det går inte att ångra."* Lyfts det sista kvittot ut från arbetets sida leder sidan till *Sortera kvittona*, eftersom arbetet inte finns kvar. Till 2026-12-21 stod här att ett tomt projekt inte raderas, och att hon tog bort det själv på redigeringssidan.

**Också *Räkna inte med det* frågar när kvittot är det sista i ett arbete.** Beslutat av Kristoffer 2027-01-01. Till dess försvann arbetet och svaren utan ett ord. Frågan: *"Räkna inte med kvittot? Det är det enda i arbetet Fasaden, så arbetet tas också bort med dina svar. Räknar du med kvittot igen får du svara på nytt."* Delas bostaden står sist *"Det gäller för er alla."* Svaren är *Räkna inte med det* och *Avbryt*. Har arbetet fler kvitton sparas valet direkt som förut.

**Läsläget visar aldrig ett tomt formulär.** Det var det gamla felet: varje kvitto man öppnade slutade med en obesvarad fråga, ett tomt fält och en sparaknapp utan något att spara. En post ska se ut som en post.

**Miniatyrraden i läsläget är rent visande.** Den finns bara när kvittot har fler än en bilaga, och då enbart för att växla mellan dem – ingen papperskorg, ingen `+`-ruta. Har kvittot en enda bilaga visas ingen rad alls, eftersom miniatyren då är en kopia av bilden ovanför.

I ändringsläget växer raden till sin fulla form: en ruta per bilaga med papperskorg, och `+`-rutan sist.

*(Historik, ersatt 2026-12-13: hon kommer tillbaka dit hon kom ifrån, se* Kvittosidorna, ny form*.)* **Efter att ett kvitto sparats går flödet till startskärmen**, inte till detaljvyn. Den som just sparat vill se att det kom fram och kunna lägga in nästa, inte betrakta en post. Det nyss tillagda kvittot ligger överst i listan, vilket är bekräftelse nog.

### Startskärmen med innehåll

**Startskärmen har ingen sidrubrik** – skälet står under *Navigation*. Adressen står i toppraden som på alla andra sidor, och innehållet börjar direkt under den.

Skälet är att fliken "Översikt" redan står markerad i navigationen. En rubrik som upprepar den aktiva flikens namn tillför ingenting, och gör dessutom skärmen till en rapport i stället för till användarens egen. Adressen som stor rubrik löser det problemet men skapar ett nytt: den svävar, och toppraden blir tom när adressen lyfts ur den.

På en tom startskärm bär kortets egen rubrik sidan. På en fylld gör metrikblocken det. Ingen av dem behöver en etikett ovanför sig.

En hälsning med namn vore varmare än båda, men appen samlar inte in något namn – registreringen har e-post, lösenord och bostaden, ingenting mer. Ett namnfält skulle vara ett fält till i ett flöde som medvetet är kort.

**Historik, ersatt 2026-12-13 av *Översikten, ny form*.** **Tre små nyckeltal på rad**, inte en stor siffra med en lång förklaring under. Ett block som ska bära både beloppet, tröskeln och en brasklapp blir tungt att läsa; tre korta kort går att uppfatta på en blick.

**Vilka tre talen är, och vad de heter, står under *Metrikblock*.** Upprepa dem inte här.

**Historik, ersatt 2026-12-13 av *Översikten, ny form*.** Alla tre korten är klickbara. Ett tal som visar något man vill se närmare på ska gå att trycka på.

Inget av talen heter "Totalt avdragsgillt" eller något i den stilen. Det är ett påstående appen inte kan stå för innan bostaden är såld, och att sätta det i grönt gör påståendet ännu starkare. Nyckeltalen bär inga statusfärger alls. *(Historik för färgen, ersatt 2026-12-13: efter en försäljning blir bostadskortet grönt, se* Översikten, ny form*. Etiketten är densamma.)*

**Historik, ersatt 2026-12-13 av *Översikten, ny form*.** På mobil ligger de tre korten i en rad med mindre text, inte staplade – tre staplade kort tar över hela skärmen och skjuter ner kvittolistan.

**Ingen tröskelrad under nyckeltalen.** Här stod till 2026-11-06 att den låg där, med progressfält och tröskelbelopp – trots att *Metrikblock* sedan 2026-10-27 säger att båda är borttagna. Två avsnitt i samma fil sa emot varandra i tre veckor. Skälen att den är borta står under *Kvittolistan*.

**Primärknappen ligger ovanför kvittolistan, inte under.** Att lägga till ett kvitto är skälet att appen finns och den handling som utförs oftast – den ska inte kräva att man scrollar förbi sex rader för att nås. Knappen ligger direkt under nyckeltalen, i full bredd. Sedan 2026-12-13 direkt under bostadskortet, se *Översikten, ny form*.

**Startsidan har inget kort för de sorterade kvittona – borttaget 2026-12-21, beslutat av Kristoffer.** Sorteringen nås från fliken Kvitton. Till dess stod här ett kort *Högar* mellan knappen och kvittolistan, med de tre senast skapade högarna. Styckena nedan om det kortet är historia.

Tre, inte "de senaste": ett antal som inte står skrivet glider. Ordningen är när projektet skapades, som kvittokortet ovanför, och av samma skäl – kortet bekräftar det du nyss gjorde.

**Varje sparat projekt har ett *Räknas som* att visa.** Frågeträdet besvaras när projektet skapas, och det är trädet som avgör slaget – skicket skalar bara reparationens belopp vid försäljningen. Ett projekt utan den uppgiften kan alltså inte uppstå, och raden behöver ingen tom variant.

Skälet att kortet alls finns är att startskärmen annars ser likadan ut före och efter att hon gjort arbetet. Uppmätt 2026-11-05 på ett nyskapat konto: ett kvitto in, frågorna besvarade, 18 000 kr på väg till ruta 4 – och startskärmen visade tre tal, en knapp och en kvittorad, precis som innan. **Det hon gjort ska synas där hon landar.**

**Året härleds på varje skärm som nämner det, inte bara i listan.** Uppmätt 2026-11-16: projektsidan och projektlistan sade 2024 medan kvittots rullista *Koppla till projekt* sade *"2026 · Nya fönster på framsidan"*. Ett projekt som heter två saker i samma app går inte att känna igen. Härledningen hör till projektets namnform, inte till en av sidorna.

**Året i kortet härleds som i projektlistan**, ur projektets kvitton, och **spänner de över ett årsskifte skrivs spannet: *2025–2026***. Här stod till 2026-11-19 att det skulle vara ett enda år, det tidigaste — men det skälet var att listan grupperade på år och en rad med ett spann inte gick att placera. Grupperingen är borta, och då finns ingen anledning att utelämna det andra året.

**Formen är densamma överallt projektet nämns:** listan, kortet på startskärmen, kvittots *Koppla till projekt* och *Dela upp*. Agenten såg att de hade glidit isär och frågade innan den byggde vidare. Ett projekt som heter två saker i samma app går inte att känna igen – det är samma skäl som gav härledningen från början.

**Undantaget är exportens rader, och det är inget undantag.** Där är året **radens** år, inte projektets: ett projekt som spänner över ett årsskifte ger en rad per år, eftersom tröskeln prövas per kalenderår. Den delningen ska inte slås ihop till ett spann. Agenten påpekade 2026-11-13 att kortet visade den lagrade etiketten medan listan hade bytt — och samma uppgift som ser olika ut på två skärmar läses som två olika uppgifter. Det är samma regel som gav startskärmens sex senaste kvitton kursiven och bilagemärket när kvittolistan fick dem.

**Kortet visar inga belopp som kan ändras.** Projektets namn, året och vad det räknas som, ingenting mer. Summan på sida 1 kan fortfarande falla när bostaden säljs, eftersom tröskeln prövas per år på båda slagen tillsammans – och ett tal på startskärmen som senare sjunker är värre än inget tal.

**Finns inga projekt visas kortet inte alls.** Ett tomt projektkort på startskärmen vore en påminnelse om något ogjort, och det är precis det regeln under *Kvittolistan* förbjuder.

**Historik, ersatt 2026-12-13 av *Översikten, ny form*.** **En utestående inbjudan är ett kort överst, före nyckeltalen** – samma form, yta och färg som frågekortet om ägarandelen, hela kortet tryckbart med pil till höger, och bakom pilen ligger länken och QR-koden.

Rubriken är **"Inbjudan till x@y.se väntar på svar"**, och under den en dämpad rad: *"Appen skickar ingenting – visa koden eller skicka länken själv."* Raden ersattes 2026-12-18 av översiktens rader under *Inbjudningsmejlet*.

Att vi inte skickar något är det hon minst väntar sig och det som förklarar varför ingenting hänt. Därför står det först, före vad hon kan göra åt det.

**Formen är densamma, men orden skiljer dem åt, och det är avsiktligt.** Ägarandelskortet ställer **en fråga till henne** och försvinner när hon svarat. Inbjudningskortet är **ett påstående om någon annan** – hon har redan gjort sitt. Gör vi dem identiska också i ton säger formen *här är en sak till att ta hand om*, vilket är precis det här kortet inte är. Pilen betyder *här finns mer*, inte *gör det här*.

Skrivs det inte ned glider de ihop: en gemensam komponent som heter något i stil med *frågekortet* drar inbjudan in i frågeton av sig själv. Samma sammanblandning som *kategori* och som *(inbjuden)* mot *Väntar på svar*.

**Historik, ersatt 2026-12-13 av *Översikten, ny form*.** **Kan båda visas samtidigt står ägarandelen först.** I dag krockar de aldrig, eftersom inbjudningsflödet sätter hennes andel och därmed tar bort frågekortet – men ordningen står här för den dag det ändras. Hennes egen fråga går före någon annans svar.

**Historik, ersatt 2026-12-13 av *Översikten, ny form*.** **Ingen orange.** Nyckeltalskorten är tryckbara utan att vara orange, så mönstret finns redan, och orange är kvar för *Lägg till kvitto*.

**Kortet försvinner helt när inbjudan accepteras eller återkallas**, och ingenting ersätter det – vilka som har tillgång hör hemma i inställningarna.

> **Platsen var först under primärknappen, och det blev fel.** Uppmätt på skärmen 2026-11-06: en naken textrad på bakgrunden mellan två kort, på en sida där allt annat är kort, inklämd mellan primärknappen och projektkortet – en stillsam rad på den högljuddaste platsen, med länken bruten till en egen föräldralös rad.
>
> **Felet satt i specen.** Den sa "en rad utan egen knapp". *Utan knapp* handlade om ton och inte om form, men uttrycktes som form, och formen blev ingen alls. **Och den blandade ihop placering med påträngenhet**: att ett påstående hör längre ner stämmer inte när "längre ner" är mitt i skärmens tyngsta del. Ton och plats är två val, inte ett.

**Raden finns bara medan inbjudan är utestående.** Accepteras den eller återkallas den försvinner den, och **ingenting ersätter den** – vilka som har tillgång hör hemma i inställningarna. Annars blir startskärmen en statustavla.

**Kvittolistan är ett eget kort** med rubriken "Senaste kvitton" och en länk "Visa alla" högerställd i samma rad. De sex senast tillagda, senaste först. Raderna ser ut som i kvittolistan, med beloppet högerställt. *(Historik för raderna, ersatt 2026-12-13: hur de ser ut står under* Översikten, ny form*.)*

Anteckningen som huvudtext är avsiktligt. "Målade om sovrummet" säger vad raden är; "BAUHAUS" gör det inte.

**Inga kategorimärkningar på raderna.** Ett kvitto saknar sitt svar i normalfallet, och en etikett som säger "Underhåll" antyder både att klassificering skett och att den är kvittots egenskap snarare än åtgärdens.

**Historik, borttaget 2026-12-31:** **Kortet *N kvitton utan projekt* stod överst här också från 2026-12-12** – samma kort som i kvittolistan, samma gräns, se *Ett kort i taget överst på startskärmen*. Enskilda rader bland de sex senaste bär fortfarande ingen prick; vad som får visas på en rad står under *Kvittolistan*.

### Bilagor

*Historik i det som gäller raden, listan, inmatningen, kvittots sida och Dela upp, ersatt 2026-12-13 av* Kvittosidorna, ny form*. Det som inte nämns där gäller fortfarande.*

Den markerade bilagan visas stort, med miniatyrraden under för att byta dokument och en `+`-ruta sist för att lägga till fler. Tryck på den stora bilden öppnar filen i helskärm.

Mönstret är detsamma i inmatningen och på kvittots skärm. En ensam bilaga visas alltså stor på båda. Miniatyrradens innehåll skiljer sig däremot mellan läsläge och ändringsläge – se *Ett kvitto är en skärm, inte två*.

**Ordningen är alltid stor bild först, miniatyrrad under.** Det gäller även inmatningen. Ligger raden ovanför skjuter den ner kvittot på den skärm där man just valt det, och den som går mellan inmatningen och ett sparat kvitto möter samma komponent i omvänd ordning.

**Raden har luft mot bilden.** Samma avstånd som mellan två fält. Utan det klistrar miniatyren i den stora bildens underkant och de två läses som ett enda block i stället för som en bild och en växlare.

**Förhandsvisningen ligger alltid i en ram** – 1px `--linje` och samma hörnradie som andra ytor – oavsett skärm. Utan ram svävar bilden mot kortets bakgrund, och ett foto med ljus bakgrund flyter ihop med kortet så att man inte ser var kvittot slutar. Ramen är det som gör bilden till ett dokument på skärmen i stället för en lös yta.

**Ramen har dokumentets form och är centrerad i kortet.** Den följer bildens eller sidans proportioner och sträcks aldrig ut till en form som innehållet inte fyller. Ett stående kvitto får en smal hög ram mitt i kortet med lika marginal på båda sidor, en liggande bild får hela bredden, en A4-sida den bredd höjdtaket tillåter.

Skälet är att tomheten då försvinner i stället för att fördelas. En gemensam ruta för alla dokument tvingar något att passas in i en form som inte är dess egen – ett stående kvitto och ett liggande foto kan inte båda fylla samma rektangel, och det ena får alltid sandfärgad yta på sidorna. Följer ramen dokumentet finns ingen sådan yta att fördela.

Och centreringen är inte kosmetisk: en ram som följer innehållet men ligger vänsterställd samlar all tomhet på en sida, vilket läses som ett fel även när måtten är rätt. Symmetrin är det som gör att en smal ram ser avsiktlig ut.

**Regeln gäller varje filtyp.** Bild och PDF ska bete sig likadant – det är samma komponent och samma uppgift. Renderas sidan i en bredare låda än den fyller är det den gamla fasta rutan som lever kvar på en av vägarna.

**Etiketten över raden visas bara när ingen bilaga finns.** "Kvitto eller faktura" säger vad man ska välja, och när valet är gjort och syns är den brus – samma skäl som gör att den inte står i läsläget. Är raden tom står den kvar, eftersom den då säger vad som ska hända.

**En PDF med flera sidor visas med alla sidor.** Visar förhandsbilden bara sida 1 går en faktura där det viktiga står på sida 3 inte att läsa i appen.

**Sidorna bläddras i sidled, inte uppifrån och ned.** Förhandsbilden är begränsad i höjd för att fälten ska synas. Blir den en egen vertikal rullyta hamnar användaren i en ruta som rullar inuti en sida som rullar, och tummen fastnar i fel av dem. Svep i sidled krockar inte med sidans rullning – samma mönster som ett inlägg med flera bilder.

En dämpad `2 / 3` i hörnet säger var man är. På dator finns pilar för föregående och nästa sida, eftersom svep inte är självklart med mus.

**Två nivåer, två gester.** Miniatyrraden väljer dokument, svepet väljer sida. Två PDF:er med tre sidor var fungerar utan förklaring.

**Miniatyren visar sida 1 och antalet sidor**, som en dämpad rad under: *3 sidor*. Annars finns ingenting som säger att det finns mer att se.

Gäller överallt där en bilaga visas stor: inmatningen, kvittots skärm och helskärmsvyn. Bädda inte in PDF:en i en `iframe` – Safari på iPhone visar då ofta bara första sidan, vilket är exakt det fel som ska lösas.

**Bilagan är synlig medan man ändrar.** Eftersom ändringen sker på plats ligger bilagan kvar ovanför formuläret utan att något behöver göras. Skälen står under *Ett kvitto är en skärm, inte två*.

Har kostnaden flera bilagor visas den första, med miniatyrraden under så att man kan byta.

**Bilagorna ändras i samma läge som allt annat.** Papperskorgen per miniatyr och `+`-rutan hör till ändringsläget. I läsläget finns de inte, och miniatyrraden visas bara när kvittot har fler än en bilaga att växla mellan.

Samma komponent i inmatningen och i ändringsläget. Två olika sätt att hantera bilagor i samma app är två sätt att göra fel.

**En miniatyr som laddar får aldrig se ut som en tom ruta.** Fram tills bilden är hämtad visas ett tydligt laddningsläge i rutan. En blank sandfärgad fyrkant där kvittot ska vara är exakt den signal som förstör förtroendet för ett arkiv – användaren drar slutsatsen att bilden är borta, inte att den är på väg. Samma sak gäller när en bild verkligen inte går att läsa: då står det att den inte kunde visas, aldrig ingenting.

**Miniatyren väljer dokument, den stora bilden öppnar helskärm.** Det är samma tvådelning som mellan miniatyrrad och sidbläddring i en flersidig PDF: raden väljer vilken bilaga som visas, den stora ytan är den man trycker på för att se den ordentligt. Raderingen ligger som en tunn papperskorgsikon i miniatyrens övre högra hörn – inte en emoji, se avsnittet Emoji.

Med en enda bilaga är miniatyrraden en ruta plus `+`-rutan. Den ser onödig ut och är det inte: det är där raderingen och tillägget bor, och att flytta dem till den stora bilden ger två sätt att göra samma sak.

Ikonen behöver en egen tryckyta på minst 44px och en **helt täckande** ljus platta bakom sig. En genomskinlig platta låter kvittot lysa igenom, och mot ett vitt kassakvitto med tryck blir ikonen oläslig. Ikonen sätts i `--text-primar` mot plattan, inte i `--text-sekundar` – den ligger ovanpå ett fotografi och behöver mer kontrast än en ikon på en lugn yta.

**Rutorna har fast storlek och sträcks aldrig ut för att fylla raden.** Ett kvitto med en bilaga ska visa den lika stort som ett kvitto med tre. Växer rutorna med antalet blir den ensamma bilagan minst, vilket är tvärtemot vad man vill, och papperskorgens andel av rutan ändrar sig från skärm till skärm.

Bekräftelsen säger vad som går förlorat, inte bara om man är säker. **Lydelsen står under *Att ta bort en bilaga är två olika handlingar* och bara där** – den sa *"Bilden raderas och går inte att återskapa"* här till 2026-10-27, alltså den lydelse som samma avsnitt uttryckligen ersatte för att den är fel när bilagan är en PDF. Den avslutande meningen om att kvittots uppgifter ligger kvar är inte artighet: utan den tror användaren att hela kvittot försvinner och vågar inte röra knappen alls.

Knappen som bekräftar är aldrig orange. Orange betyder handling i den här appen, och radering av bevisning är inte den handling produkten vill uppmuntra.

**Helskärmsvyn finns för att titta, ingenting annat.** Ingen raderingsåtgärd där, och inget filnamn – `IMG_9915.jpeg` säger ingenting om kvittot.

**Här finns ingen ram.** Regeln om att förhandsvisningens ram ska ha dokumentets form gäller bilder inuti ett kort. I helskärm är den mörka ytan inramningen, och att rita en ruta inuti den vore en låda i en låda.

**Men dokumentet ska fylla den plats som finns.** Så stort som höjd och bredd medger, centrerat mot den mörka ytan, oavsett filtyp. Ligger en sida i en fast ruta som är mindre än skärmen tillåter är det ett fel – helskärm är hela skälet att vyn öppnas, och den som trycker sig hit gör det för att läsa det finstilta.

Vyn ligger över en mörk halvgenomskinlig yta som täcker hela skärmen, inklusive topprad och flikrad. Utan den ser vyn ut som att sidan bytt innehåll i stället för att något öppnats ovanpå, och då finns ingenting som antyder att den går att stänga. Den mörka ytan gör samtidigt att "utanför bilden" blir en synlig och tillräckligt stor tryckyta.

Ett kryss ligger i övre högra hörnet. Klick utanför och Escape stänger också, men på telefon finns ingen Escape och ytan runt en stor bild är liten – krysset är det enda som fungerar med tummen.

**Vid radering markeras den valda bilagan.** Bekräftelsetexten ligger under raden och kan inte visa vilken ruta den gäller. Med två kvitton från samma butik bredvid varandra är det omöjligt att se vilket som ska bort. Den valda rutan markeras tydligt medan de andra dämpas – markeringen får inte bäras av att göra papperskorgen orange, både för att det är för svagt och av skälet ovan.

**Miniatyren för en PDF är en dokumentikon med etiketten "PDF" under**, centrerat i rutan. Aldrig filnamnet – ett kassasystemsgenererat namn som `Invoice_IMRInstitu_539370_Aug-2026.pdf` bryts mitt i ett ord, fyller rutan med brus och ser ut som ett fel. Vilken fil det är framgår av förhandsvisningen, som ändå visar den markerade bilagan.

Miniatyrerna har samma storlek och hörnradie oavsett filtyp, så raden ser jämn ut när bilder och PDF blandas.

**Miniatyren ska gå att skilja från sina grannar, inte att läsa.** Rutan är omkring 80px bred, stående i 3:4.

Skälet till att rutan får vara så liten är att den markerade bilagan visas stort ovanför raden överallt där bilagor förekommer – i inmatningen och på kvittots skärm. Raden har bara kvar att byta mellan dokument, och en bytesknapp behöver vara urskiljbar, inte läsbar. Att byta kostar ett tryck.

Den stora förhandsvisningen bär den visuella bekräftelsen på att kvittot sparades.

**Papperskorgen och den mindre rutan drar åt olika håll.** Tryckytan är fortfarande minst 44px, och i en ruta på 80px är det mer än halva bredden. Det är en känd spänning: antingen får rutan vara större än den behöver vara, eller så flyttar raderingen ut ur miniatyren. Storleken prövas först, eftersom den är billig att ändra tillbaka och eftersom den visar hur trång rutan faktiskt blir.

**Hela bilden visas, aldrig en beskärning.** En beskuren ruta döljer fotots brister – att kvittot är avklippt i nederkanten, att ena hörnet är suddigt – och visar en prydlig bild av mitten. I en app vars enda uppgift är att bevisningen finns kvar ska förhandsvisningen avslöja sådant, inte dölja det.

Rutan är därför stående, ungefär 3:4, med bilden centrerad och inpassad mot `--yta-nedsankt`. Ett kvitto är avlångt och fyller då rutan nästan helt, medan ett liggande foto fortfarande får gott om bredd. Tryckytan är hela rutan oavsett hur bilden ligger i den.

**Webbläsarens filknapp visas aldrig.** Ingen "Välj filer"-knapp med filnamnet i grå text bredvid – den är ostylad, bryter mot resten av formuläret och säger inget om vad som händer.

I stället är sista rutan i miniatyrraden en streckad ruta i samma storlek som miniatyrerna, med ett plustecken och texten "Lägg till". Den är hela uppladdningskontrollen: filinputen ligger dold bakom den. Under raden står en dämpad rad med tillåtna format och storleksgräns.

#### När något inte kom med

**Beslutat av Kristoffer 2027-01-01**, efter genomtestningen: beskedet stod i grått längst ned medan den gröna rutan överst sa att allt var ifyllt. **Det som fattas står vid sitt fält, och bara där.** Fältet har `--fel-yta` och en kant i `--accent`, och meningen under säger varför det är tomt och vad hon gör. Den tar hjälptextens plats i feltextens ton och bär `role="alert"`. Ordagrant: *"det räcker med att själva fältet blir rött och under står en förklaring till varför ett fel uppstår"*. Till samma kväll stod dessutom en ruta överst, *Beloppet saknas*, och samma sak sades tre gånger.

**Den gröna rutan visas först när inget fattas.** Fälten är röda tills hon fyllt i dem. Ett belopp som lämnats tomt för att avdraget var oklart har sin egen mening, se *Totalbeloppet är summan före ROT*.

**En fil som inte kom fram står vid bilagan.** Filens rad säger *Inte sparad* i stället för storleken, så att det syns vilken det gäller, och knappen försöker med samma fil igen.

| Var | Text |
|---|---|
| Vid beloppet | *"Beloppet gick inte att läsa på kvittot. Fyll i det själv."* |
| Vid datumet | *"Datumet gick inte att läsa på kvittot. Fyll i det själv."* |
| Vid leverantören | *"Leverantören gick inte att läsa på kvittot. Fyll i den själv."* |
| Filens rad | *"Inte sparad"* |
| Rubriken, en bild | *"Bilden kom inte fram"* |
| Rubriken, en annan fil | *"Filen kom inte fram"* |
| Rubriken, flera filer | *"2 filer kom inte fram"* |
| Raden under | *"Det du har fyllt i finns kvar."* |
| Knappen | *"Försök igen"* |

**Formathjälpen hör till uppladdningen, inte till visningen** – och bara till det ögonblick då valet görs. Raden med tillåtna format och storleksgräns står under den tomma rutan, i inmatningen och i kvittots ändringsläge. Så snart en bilaga finns försvinner den: valet är gjort och syns på skärmen, och en regel för vad som hade gått att välja är då samma brus som "Kvitto eller faktura" över en ifylld rad. I läsläget, dit man går för att titta, finns den aldrig.

**Samma formattext på båda ställena, och HEIC står med.** De två vägarna – formuläret för nytt kvitto och bilagevyn – hade olika lydelser, och den ena räknade inte upp HEIC. En iPhone-användares foton är HEIC, och en text som utelämnar formatet får henne att tro att kameran inte duger. Formatnamnen skrivs med versaler, som i hjälpraden under fältet.

**Avvisas filen tar felet radens plats, och säger orsaken i stället för listan.** "Bilden är 14 MB, gränsen går vid 10" och "Det formatet går inte att läsa – välj JPG, PNG, HEIC eller PDF." är två olika problem med två olika åtgärder. En upprepad uppräkning av tillåtna format lämnar användaren att själv lista ut vilken av reglerna som brast.

**Men när ingen bilaga valts än ser rutan inte ut som en knapp.** En tom streckad kvadrat bland formulärets fält lästes inte som appens viktigaste handling när någon annan än den som byggt appen provade – hen letade i flera sekunder efter var man lägger till bilden.

Så länge raden är tom ersätts rutan därför av en knapp i full bredd med en tydlig etikett: **"Välj kvitto eller ta ett foto"**. Samma höjd och form som primärknappen, men utan orange – "Spara kvitto" längre ned är sidans primära handling, och två orange knappar på samma skärm bryter mot färgregeln.

Så snart en bilaga lagts till försvinner knappen och miniatyrraden med `+`-rutan tar över. Då finns redan ett kvitto på skärmen, och den som vill lägga till fler förstår rutan eftersom den står bredvid något igenkännbart.

Rubriken över raden är "Kvitto eller faktura". Uppladdning sker via klick, inte en dra-och-släpp-yta – appen används i första hand på telefon, där dra-och-släpp inte finns. Klicket öppnar systemets filväljare, som på mobil ger både kamera och bildbibliotek.

**Ingen varning när bilaga saknas.** En kostnad utan kvitto är inget fel och ska inte markeras som ett – fri bevisning gäller. En gul varningsruta om att avdraget kan underkännas är både felaktig och skrämmande, och den drar in en varningsfärg appen inte har.

**Flera bilagor per kostnad.** En faktura och dess betalningsunderlag är två filer, och ett kvitto kan behöva fotograferas i flera delar. Miniatyrraden växer med en ruta per fil och en `+`-ruta sist. Varje miniatyr har en papperskorgsikon för att tas bort – samma ikon som i ändringsläget, se *Bilagor*. Ordet *kryss* stod här till 2026-10-27, och ett kryss betyder stäng i den här appen, aldrig radera.

**Förhandsvisning direkt vid val, innan sparning.** Så snart en fil valts renderas dokumentet stort, ovanför miniatyrraden, i en ram med tunn kant – ordningen är densamma som på ett sparat kvitto, se *Ordningen är alltid stor bild först*. Bilder visas som bild, PDF renderas som en bild av sin första sida – inte som en ikon.

**PDF renderas som bild, aldrig med webbläsarens inbyggda visare.** En inbäddad PDF-visare tar med sig mörk bakgrund, verktygsrad och nedladdningsknappar, och gör ett litet kvitto till en skärmhög svart ruta. Rendera första sidan till en bild och visa den i samma format som ett fotograferat kvitto.

**Förhandsvisningen följer dokumentets proportioner, den fyller inte en fast låda.** Ramen växer till kortets bredd eller till omkring 50 % av skärmhöjden – det som slår i taket först gäller. Finns flera bilagor visas den markerade.

Taket är något lägre än på kvittots skärm, eftersom det här finns ett formulär under bilden som ska nås. Men **bild och första fält går inte att se samtidigt på telefon, och det är ett medvetet val.** Uppmätt 2026-09-23: ett tak som sätter första fältet innanför vikningen ger en bild omkring 200 px bred, vilket är för smalt för att läsa av ett belopp mot. Då har man ett synligt fält bredvid en oläsbar bild, alltså det sämre av de två. Skärmen börjar hellre med ett kvitto som går att kontrollera mot, och man rullar.

Breddregeln är densamma som på kvittots skärm, och skälet är detsamma: en fast liggande ruta renderar ett stående dokument smalt i mitten med tom bakgrund på båda sidor. Uppmätt 2026-09-23 till drygt fyrtio procent bortkastad bredd på en A4-faktura.

Felet syns inte om man provar med ett liggande foto – det fyller ramen ändå. Det är kvitton och fakturor, alltså de stående dokumenten och därmed de flesta, som förlorar.

En ikon med filnamnet duger inte. Poängen med förhandsvisningen är att användaren ska kunna läsa av kvittot med egna ögon och jämföra mot de fält som fyllts i automatiskt. Går dokumentet inte att rendera visas ikonen som sista utväg, men det är ett undantag och inte utgångsläget.

Förhandsvisningen ligger kvar medan man fyller i fälten, så att man kan kontrollera belopp och datum mot originalet utan att scrolla bort det.

**Under uppladdning visas tydlig status**, och kostnaden sparas inte förrän servern bekräftat. En bild som tyst försvinner är det värsta som kan hända i en app vars hela syfte är att spara kvitton. Misslyckas uppladdningen visas felet med möjlighet att försöka igen, och filen släpps inte ur minnet dessförinnan.

En kostnad utan bilaga är inget fel, men det är ett faktum som ska synas – se Listrader. Markeringen är dämpad text, aldrig en varning.

### Inmatningen har fem fält, inget mer

Att lägga in ett kvitto ska ta tio sekunder och aldrig kräva ett beslut användaren inte är redo att fatta. Formuläret innehåller **bilaga, belopp, datum, leverantör och anteckning**. Ingenting annat.

Varje extra rad – också en hopfälld – säger att det finns mer att göra här. Fyra fält följda av fem valfria rader läses som nio saker att ta ställning till, och den som just handlat orkar inte det.

**Ett enda datumfält, och det är kvittots eller fakturans datum**, sedan 2026-12-21. Till dess var det betaldagen. **Fältet hette "Datum" och satte båda värdena fram till 2026-11-18** — den raden stod kvar när årsregeln ovan skrevs om, och agenten hittade motsägelsen. Så här gäller nu:

- **Etiketten är *Datum på kvittot eller fakturan*:** *"Det avgör vilket år kvittot hör till."*
- **Läser avläsningen ett dokumentdatum som skiljer sig från betaldagen följer det med dolt**, och sparas med utkastet. Det är det som sorterar inom året, prövar tillträdesgränsen och tänder notisen om kvittodatum
- **Hittar avläsningen ingen betaldag får fältet dokumentets datum.** Det är samma utfall som förut, men nu under en etikett som säger vad talet avgör. Ett tomt fält vore ärligare och kostar tio sekunder i det vanliga fallet; etiketten är priset vi valde i stället

**Fritextfältet heter "Vad gällde det?"** och är det enda som bär betydelse framåt. Hjälptexten uppmuntrar en beskrivande mening, inte ett ord: "målade om sovrummet, väggarna var slitna sedan vi flyttade in" är vad som gör klassificeringen möjlig åtta år senare. "Färg" är det inte. Fältet är inte obligatoriskt – ett kvitto utan anteckning är bättre än inget kvitto.

**Inga skattefrågor, ingen projektkoppling, inga kategorier.** Frågeträdet hör hemma i frågeflödet, som användaren startar när hen själv vill. Ordet *projekt* förekommer inte i inmatningsflödet.

**Detta hör hemma i kvittots ändringsläge, inte här:**

- Uppdelning när något var privat.
- Koppling till ett befintligt projekt. Frågorna ställs senare; en genväg här motsäger den modellen.

Allt det görs i efterhand när man har tid, och inget av det är brådskande – till skillnad från att fånga kvittot medan det finns.

**Undantag: ROT-raden.** Den visas alltid, och är utfälld när avläsningen hittat ett belopp, hopfälld annars.

Det är ingen gissning: har modellen läst ett ROT-avdrag på fakturan finns det där. Att hålla raden stängd då döljer en ifylld uppgift som kan påverka underlaget med tusentals kronor, och användaren sparar utan att ha sett den. Det är samma fel som ett tomt omärkt fält – allt avläsningen fyllt i ska synas och kontrolleras.

Hittades inget belopp är raden hopfälld. Att fälla ut den ändå kräver att appen gissar vem som har ROT, och gissar den fel möter någon som köpt en burk färg ett skattebegrepp utan anledning.

**Raden heter "Drogs ROT eller grön teknik av på fakturan?"** sedan 2027-01-01, se *ROT-avdrag*. Till dess *"Drogs ROT av på fakturan?"* – inte "Fick du ROT-avdrag?". ROT dras av direkt av hantverkaren när fakturan ställs ut, så "fick du" pekar på en ansökan som inte finns. Och en rad som heter "avdrag" är tvetydig i en app där allt handlar om avdrag: den kan läsas som att man ska fylla i vad man drar av, inte vad som ska räknas bort. Formuleringen pekar dessutom på dokumentet användaren har framför sig, där svaret faktiskt står.

Fältetiketten inuti sektionen heter *"ROT eller grön teknik"*.

**Men den måste se ut som något man kan öppna.** Raden lästes som en rubrik, och den som hade ROT på sin faktura hittade inte fältet – det är bekräftat i användning. En rubrik med en liten pil i kanten räcker inte; raden ska ha den utfällbara sektionens hela form, med tydlig träffyta och en chevron som syns.

Att dölja raden helt när ingenting lästs av vore värre. Då blir fältet onåbart när avläsningen misslyckas, när nyckeln saknas eller när kvittot är handskrivet, och användaren vet inte ens att det finns.

### Ett kvittoutkast minns det hon skrev

**Avgjort 2026-11-20, efter en mätning som började som något annat.** Utkastet sparade inga fält alls: hon fotar kvittot, modellen fyller i 61 812,50 kr och *Maskinens AB*, hon rättar till 60 812,50 kr och *Byggfirman AB*, hon stänger — och databasen har `totalbelopp null` och `leverantör null`. Både hennes rättelse och maskinens avläsning var borta.

**Vad hon mötte vid återkomsten avgjordes av en skrivning hon inte vet om.** Lyckades markeringen av bilagan som avläst: tomma fält, skriv om allt. Misslyckades den: **exakt det tal hon nyss förkastade**, förifyllt och rimligt. Regeln under *Namnfältet är tomt* gäller här med full kraft — ett rimligt men felaktigt förifyllt syns inte.

**Ett utkast ska därför bära det hon skrivit**, och det är det enda som håller löftet att kvittot kan vänta på henne. *"Fånga kvittot medan det är färskt, resten kan vänta"* är inget löfte om resten faller bort medan hon väntar.

**Det sparas i databasen, inte i webbläsaren.** Bilagan ligger redan där, och utkastet syns i kvittolistan också på en annan enhet — fält som bara fanns lokalt skulle göra raden till ett löfte om något den inte har. Det är skillnaden mot projektflödets utkast, som inte har något sparat i databasen alls.

**Att spara ett fält får inte göra utkastet till ett sparat kvitto.** Gränsen mellan de två är i dag att `totalbelopp` saknas; sparas beloppet löpande upphör utkastet att vara ett utkast utan att hon gjort något. **Den fällan avgör hur det här byggs**, och svaret ligger i koden — se prompten.

**Anteckningen sparas löpande som de andra fälten.** Den stod inte i min uppräkning 2026-11-20 och byggdes därför inte — mitt förbiseende, och det värsta fältet att tappa: *"Vad gällde det?"* är det som gör kvittot begripligt om åtta år, och hjälptexten ber uttryckligen om en beskrivande mening. Att den meningen försvinner när hon stänger är precis den förlust utkastet nu finns för att hindra.

**Ett utkast med ett datum ligger under sitt år, inte under *Utan datum*.** Raden är densamma och saknar fortfarande belopp. Den räknas i årsrubrikens antal men aldrig i dess summa — samma ordning som ett kvitto som inte hör till bostaden: **en rad är ett kvitto, ett belopp är ett belopp.**

**Avläsningen körs när bilagan är omarkerad *och* inget fält är ifyllt.** Villkoret i dag är bara det första, och kommentaren i `form.tsx` påstår felaktigt att det är fälten som avgör. Båda leden behövs: fälten hindrar att ett svar hon gett skrivs över, och markeringen hindrar att ett oläsbart kvitto läses om i all evighet, eftersom ett sådant lämnar fälten tomma hur många gånger det än försöks.

**Villkoret gäller när ett utkast öppnas igen, inte när hon väljer en fil.** Väljer hon filen efter att ha skrivit beloppet har hon just bett om en avläsning, och då ska den köras — den fyller bara tomma fält, så hennes tal står kvar. Meningen ovan är skriven generellt och ska läsas så: **det är ett sparat svar som skyddas, inte ett påbörjat formulär.**

**Ett utkast som redan är markerat men har tomma fält läses inte om.** Det är agentens fråga 2026-11-20, och det är precis de rader där hon tappade allt. **Men en regel som lagar gamla rader genom att betala för nya modellanrop har en kostnad vi inte ser** — vi vet inte hur många sådana utkast som finns. Hon möter ett tomt formulär, som i dag. Visar det sig röra många rader är det en egen åtgärd att köra medvetet, inte en bieffekt av ett villkor.

**Ett utkast utan bilaga är fortfarande ett utkast.** Skrivet 2026-11-18. Raden går att skapa i dag: hon väljer en fil, utkastet föds, och hon tar bort filen med krysset — eller uppladdningen misslyckas. Kvar blir en rad med allt hon skrivit och ingen bild. **Två ställen behandlar den som om den inte fanns, och båda ska lagas:**

- **Den saknas helt under *Återstår* i underlaget**, eftersom filtret bara släpper igenom utkast med en bekräftad bilaga. *Återstår* finns för att visa det som inte räknas med än, och en rad utan belopp är precis det. **Det är bilagan som saknas, inte kostnaden.**
- **Dess soptunna raderar utan att fråga**, eftersom bekräftelsen byggs av antalet bilagor och noll bilagor ger ingen fråga. **Det som raderas är det hon skrev**, inte en fil — och sedan utkastet fick ett minne är den frågan viktigare än den var. Bekräftelsen hör till raden, inte till dess bilagor.

Kommentarerna *"ett utkast utan bilaga är ingenting"* och *"Ett utkast utan sin bild är ingenting"* var sanna när de skrevs och är det inte längre.

**En utkastrad bär sitt bästa kännetecken, och tillståndsraden står under det.** Regeln under *Kvittolistan* säger att ett utkast visar sitt tillstånd i stället för leverantör och datum — den skrevs när ett utkast **aldrig** kunde ha något av det. Nu kan det ha båda, och ordningen är listans vanliga: **anteckningen först, leverantören när anteckning saknas.** *Utkast · komplettera uppgifterna* står kvar under endera.

**Har raden både anteckning och leverantör syns bara anteckningen, och det är rätt.** Agenten såg det 2026-11-20 och frågade var leverantören skulle ta vägen — svaret är ingenstans. *"Altanbygget, andra fakturan"* säger vad raden är; *Byggfirman AB* säger var den kom ifrån, och det står en knapptryckning bort. **Andraraden är tillståndets**, och ett namn intryckt bredvid tillståndet konkurrerar med det enda raden behöver säga: att den inte är klar. Jag skrev regeln ovan som ett mekaniskt *visar leverantören* när jag menade *bär sitt bästa kännetecken* — den läses nu som det senare.

**Men en utkastrad visar ingen ROT-rad.** *"varav ROT 11 587,50 kr, avgår"* under en rad utan belopp är en upplysning om ett tal som inte står där. Listan räknar i dag avdragen också för utkast; ett sparat ROT-svar får inte synas förrän raden har ett belopp.

**Och misslyckas markeringen rapporteras det.** Det inre catchet sväljer felet innan det yttre ser något — uppmätt: noll rapporter till Sentry. Ett tyst fel som kostar ett modellanrop och visar ett förkastat tal är inte en nedgradering, det är ett fel.

### Kvittodatum utanför innehavet

*Historik i det som gäller raden, listan, inmatningen, kvittots sida och Dela upp, ersatt 2026-12-13 av* Kvittosidorna, ny form*. Det som inte nämns där gäller fortfarande.*

Ett kvitto daterat före tillträdet eller efter försäljningen får en dämpad upplysning. **Aldrig en spärr.** Användaren äger bedömningen; appen påpekar bara att datumet ligger utanför den tid hen ägde bostaden.

**Regeln sa tidigare också "aldrig en dialog, aldrig ett extra klick". Det ändrades 2026-10-18, och bara för den undre gränsen.** Skälet är att notisens konsekvens ändrades i samma veva. När regeln skrevs hände ingenting alls om användaren läste förbi notisen — den var ren upplysning, och då är en dialog ett övergrepp mot någon som står upp i en byggvaruhandel. Nu räknas ett kvitto daterat före tillträdet **inte med i underlaget**. Då är tystnad dyrare än ett klick: ett feltypat årtal tar inte bara pengarna till fel kalenderår, det tar dem ur avdraget. En regel skriven för ett läge där notisen saknade följder styr inte ett läge där den har dem.

**Dialogen gäller bara före tillträdet.** Efter försäljningen är det vanliga fallet det korrekta — en faktura för arbete utfört innan, betald efter — och en dialog där stoppar den som har rätt. Den gränsen behåller enbart sin dämpade rad vid inmatningen.

**Men beloppet räknas inte längre med utan vidare, ändrat 2026-12-07.** Till dess stod här att det räknades *som vanligt*, och det gjorde också arbete utfört efter försäljningen – färgen till nästa bostad, inlagd på fel ställe, gick rakt in i underlaget. Beslutat av Kristoffer: **frågan ställs i slutförsäljningens checklista**, en gång per kvitto daterat efter försäljningsdatumet, och kvittot räknas med när hon svarat ja. Regeln och skälen står i `CLAUDE.md`, *Försäljningsgränsen*. Frågan kommer i deklarationen och inte vid sparandet, så att inmatningen inte får en ruta till, och så att den ställs också när det är försäljningsdatumet som flyttats förbi kvittot.

**Frågan på raden i checklistan.** Raden heter efter kvittots leverantör, belopp och datum, med frågan efter – aldrig efter kvittots anteckning, som kan bli tre rader på en telefon. Saknas leverantören står kvittots namn i dess ställe. Beslutat av Kristoffer 2026-12-09. **När frågan är öppen står anteckningen på en egen rad mellan frågan och meningen**, högst två rader, sedan 2027-01-01: två kvitton från samma företag gick annars inte att skilja åt. Saknas leverantören är anteckningen redan namnet, och då står den inte en gång till. Under frågan står en mening om varför den ställs och två val, *Ja* och *Nej*, som frågan om en redan deklarerad delförsäljning – sedan 2026-12-16 i en fråga i taget, se *Checklistan*, och till dess utfällt under raden. Raderna står i gruppen *Kvittona* – till 2026-12-16 *Försäljningen*, se *Kvittona efter försäljningen* – i kvittonas datumordning.

| Var | Lydelse |
|---|---|
| Raden, exempel | *"Fönsterfabriken, 100 000 kr, 2026-02-10: gjordes arbetet innan du sålde?"* |
| Meningen under | *"Kvittot är daterat efter försäljningen. Arbete du gjorde innan räknas med, arbete efter försäljningen gör det inte."* |
| Under *Återstår*, obesvarat | *"Daterat efter försäljningen"* |
| Under *Återstår*, svarat nej | *"Arbetet gjordes efter försäljningen"* |
| Kvittots rad i listorna, obesvarat | *"Daterat efter försäljningen"* |
| Kvittots rad i listorna, nej | *"Daterat efter försäljningen · räknas&nbsp;inte i underlaget"* |

**Ett kvitto som besvarats nej, eller inte besvarats, får aldrig raden *räknas med***, av samma skäl som ett kvitto före tillträdet – se *Ett kvitto före tillträdet räknas inte med någonstans*. Det bär i stället tillståndsraden ovan, på samma platser och i samma form som den raden: beloppet dämpat, ROT och privat del kvar. Med ja räknas kvittot som vilket annat som helst och har ingen egen rad.

**Gränserna är bostadens två datum, båda köpekontraktens.** `inkopsdatum` är obligatoriskt och finns alltid. `forsaljningsdatum` är null fram till att bostaden markeras som såld – då gäller bara den undre gränsen, och den övre kontrollen finns helt enkelt inte.

**Det är kvittots datum som prövas**, samma datum som avgör året. Sedan 2026-12-21 finns inget annat.

**Ett datum i framtiden får en egen ruta, beslutat av Kristoffer 2027-01-01.** Ett felskrivet år sparades utan ett ord. Rutan är *När något inte kom med*s, kommer medan hon skriver och går före de andra texterna. Den stoppar inte sparandet, och *i dag* är dagen i Sverige.

**Tre fall, tre texter.** De betyder olika saker och får inte dela formulering.

> I framtiden: **Datumet ligger i framtiden** / **Kontrollera året.**
>
> Före köpet: **Före köpet 2020-05-14. Kontrollera året.**
>
> Efter försäljningen: **Datumet ligger efter försäljningen 2026-09-01. Det kan stämma – en faktura för arbete du gjorde innan räknas ändå.**
>
> Efter försäljningen, besvarat ja: **Datumet ligger efter försäljningen 2026-09-01. Du har svarat att arbetet gjordes innan, så kvittot räknas med.**
>
> Efter försäljningen, besvarat nej: **Datumet ligger efter försäljningen 2026-09-01. Du har svarat att arbetet gjordes efter, så kvittot räknas inte med.**

Den första är kort och uppmanar, eftersom ett datum före tillträdet nästan alltid är ett feltypat årtal eller ett kvitto som inte är ditt. Ett fel årtal är dessutom dyrare än det ser ut: beloppet hamnar i fel kalenderår, kan fälla hela det årets avdrag under tröskeln, och faller nu dessutom ur underlaget helt.

**Följden står i rutan, inte i notisen.** Lydelsen var en kort stund längre — *"…Kontrollera året – ett sådant kvitto räknas inte med i underlaget."* — för att användaren annars kunde konstatera att årtalet stämde och aldrig få veta att pengarna står utanför avdraget. Den meningen hör hemma i upplysningen; den fick bara inte plats. **Uppmätt 2026-10-18 i den riktiga sidan:** 109 tecken blev tre rader vid 390 px mot en reserv på en, och allt under datumfältet flyttades ner 40 px i samma ögonblick som dagsiffran skrevs.

Den kortade lydelsen är **45 tecken och ryms på en rad från 360 px och uppåt** (mätt vid 320, 360, 375, 390 och 430 px; vid 320 blir den två). Inledningen *"Datumet ligger"* föll bort före uppmaningen, eftersom raden sitter direkt under datumfältet och ämnet redan är givet, medan *"Kontrollera året"* är det enda som ber om något.

Följden går inte förlorad: **rutan vid sparandet säger den, och den går inte att gå förbi.** Ett kvitto daterat före tillträdet kan inte sparas utan att frågan ställs, och där finns plats för hela meningen. Informationen kommer alltså i det ögonblick beslutet fattas i stället för medan datumet skrivs.

#### Bekräftelsen vid sparandet

**Två skäl att fråga ger en fråga, och det är den som rör talen.** Uppmätt 2026-11-19: ett kvitto daterat före tillträdet och utan bilaga ställde tillträdesfrågan och hoppade över *Inget kvitto bifogat*. **Det är rätt ordning och står här för att den ska vara avsiktlig** — tillträdesfrågan avgör om beloppet räknas med alls, bilagepåminnelsen avgör hur starkt underlaget blir. Två rutor i rad på ett sparande är dessutom en rad för mycket.

Sparas ett kvitto daterat före tillträdet ställs en fråga. En enda, med båda talen i:

> **Datumet ligger före köpet**
>
> Du köpte bostaden 2022-02-02, och kvittot är daterat 2019-05-08. Stämmer det?
>
> Utgifter från innan du ägde bostaden räknas inte med i deklarationsunderlaget. Du kan spara kvittot ändå.
>
> [ **Ändra datumet** ] [ Datumet stämmer ]

***Ändra datumet* måste leda till det datum som prövas.** Skrivet 2026-11-18. Gränsen prövar kvittots datum, inte betaldagen — och sedan formuläret bara visar betaldagen ligger det prövade talet dolt. Knappen flyttade markören till *Betaldatum*, där ingen ändring i världen släcker frågan. **Skiljer sig de två datumen ska dokumentdatumet visas och gå att ändra i formuläret**, och knappen landa där. Annars är den tunga knappen en återvändsgränd för just den användare den finns för — och värre än så: mätt i Chrome rättade hon året i *Betaldatum*, som knappen bjöd in till, varpå kvittot bytte år och frågan kom tillbaka.

**Fältet heter *Kvittots datum* överallt.** Samma dag hette *Datum* i kvittots ändringsläge och *Kvittots datum* i formuläret och på läsläget — **ett värde med två namn är två värden för den som läser skärmen.** Ändringsläget byter namn. Hjälptexten är *"Dagen på kvittot eller fakturan."*, eftersom fältet bara dyker upp när något är ovanligt och då är det inte uppenbart vad det vill ha.

**Fältet står kvar sedan det visats**, också om hon ändrar det till samma dag som betaldagen. Ett fält som försvinner medan hon skriver i det är värre än ett fält för mycket.

**Gällde till 2026-12-21, då betaldatumet togs bort.** De två datumen stod alltid intill varandra, i samma ordning på varje skärm. Beslutat 2026-11-22, efter att de i kvittots ändringsläge låg med annat emellan. **Ordningen är *Betaldatum* först och *Kvittots datum* direkt under**, både i inmatningen och i ändringsläget.

**Betaldatum går först därför att det är det som alltid finns och det som avgör året.** *Kvittots datum* dyker upp först när det skiljer sig, alltså som ett tillägg till det första — och ett tillägg står under det det hör till. **Den omvända ordningen på den ena skärmen vore två ordningar för samma par fält**, vilket är samma fel som ett värde med två namn: den som lärt sig var betaldagen står på en skärm letar efter den på samma plats på den andra.

**Båda datumen står i texten.** Den som typat fel ser felet i samma mening som frågan, utan att behöva leta tillbaka i formuläret.

***Ändra datumet* är den tunga knappen**, eftersom ett feltypat årtal är det vanliga fallet. Samma viktning som i *Inget kvitto bifogat*: appens gissning får tyngden, användarens egen väg står kvar bredvid och är lika lätt att träffa. **Den stänger aldrig utan att spara** – svarar hon *Datumet stämmer* sparas kvittot, precis som *Spara ändå* sparar.

**Att bekräfta datumet gör inte utgiften avdragsgill.** Frågan fångar feltypningen; den ändrar ingen skatteregel. Svarar hon att datumet stämmer ligger kvittot kvar i arkivet, utanför underlaget, synligt i *Återstår*.

Den andra säger uttryckligen att det kan stämma. Utan den meningen rättar användaren ett korrekt datum, och då har notisen orsakat felet den skulle fånga.

**Formen är dämpad text, ingen ikon, ingen ruta, ingen färg.** Det är ett faktum, inte en varning, och appen har ingen varningsfärg.

**Visas där datumet matas in eller visas:** inmatningen och kvittots skärm, i både läsläge och ändringsläge. Inte i kvittolistan – dess rader är redan tre till fem, och en till gör listan brusig. Listan grupperar dessutom per år, så ett årtal utanför innehavet syns där ändå.

**Notisen utvärderas först när datumet är komplett.** Fälten är tre, med automatiskt hopp framåt, och ett halvskrivet årtal är inte ett datum. Utvärderas det löpande blinkar notisen till medan användaren skriver, vilket är värre än att den kommer en sekund senare.

**Och den får inte flytta något när den dyker upp.** Ytan reserveras, så att fälten under ligger stilla. En rad som skjuter ner resten mitt i inmatningen gör att man trycker på fel sak – och det som ligger närmast under datumfältet är *Leverantör*, alltså precis det fingret är på väg mot.

**Det är den reserven som syns som ett hål, uppmätt 2026-11-22.** I inmatningen står 74 px mellan hjälptexten under *Betaldatum* och etiketten *Leverantör*, mot ungefär 22 px mellan formulärets övriga fält. Utrymmet är en tom `<p>` med `min-h` på en radhöjd, och **den är den enda i hela formuläret** – inget annat fält reserverar plats för sitt meddelande. Mellanrummet är alltså inte slarv, det är den här regeln som syns.

**Men reserven är en rad, och notisen är tre.** Mätningen 2026-10-18 gav 109 tecken i tre rader vid 390 px mot en reserv på en, alltså flyttades allt under datumfältet 40 px ändå. **En reserv som syns som ett hål och ändå inte räcker är det sämsta av två ting** – den kostar jämnheten i varje formulär och köper inte det den finns för.

**Oavgjort, och det ska inte byggas av någon som bara tycker att hålet är fult.** Tre vägar finns: låt reserven vara och acceptera hålet, reservera den uppmätta höjden och få ett större hål, eller ta bort reserven och acceptera hoppet. Den fjärde — att flytta notisen någon annanstans — löser ingenting, eftersom allt ovanför *Leverantör* skjuter *Leverantör* nedåt. **Valet avgörs på en telefon med en riktig feltypning**, inte på en skärmbild av ett tomt formulär.

**Reserven är en rad, och lydelsen ska rymmas i den.** Ändras texten ska den mätas om vid 360 px innan den går in. Att skriva en mening som är ett tecken för lång kostar inget att upptäcka och mycket att missa.

**Marginalen är 4,4 px.** Raden är 286 px vid 360 px bredd; lydelsen tar 276 px med `2022-02-02`, och det bredaste verkliga datumet, `2000-09-30`, tar 281,6 px. Alla 7 776 datum mellan 1950 och 2030 har prövats och inget bryter raden. Siffrorna i typsnittet är olika breda, så marginalen beror på vilket datum som står där — det är skälet att gränsen prövas mot flera datum och inte mot ett.

Mindre än ett tecken alltså, och det är avsiktligt knappt: alternativet var en permanent tom rad på varje kvittoformulär. **Går lydelsen sönder är priset 20 px**, inte en trasig sida, och det kan hända om typsnittet inte hinner laddas eller om användaren har förstorad text. Vid 320 px blir den två rader, vilket också ger 20 px. Acceptabelt i båda fallen.

**Efter-försäljningen-notisen spränger reserven, och det är accepterat.** Den är tre rader vid varje bredd och fyra vid 320 px – den har aldrig rymts, sedan regeln skrevs, och ingen har sett det eftersom en osåld bostad aldrig visar den. Den får stå kvar som den är: den finns bara för en bostad som är markerad som såld, och då matar ingen in kvitton stående i en byggvaruhandel. Före-tillträdet-notisen tänds för var och en som slinter på ett årtal, och det är därför bara den som måste rymmas.

#### Frågan om ett belopp över köpeskillingen

**Beslutat av Kristoffer 2027-01-01.** Är kvittot på mer än bostadens köpeskilling ställs en fråga när det sparas. Den fångar en siffra för mycket och är ingen spärr: en gammal bostad kan ha kostat mindre än renoveringen.

| Var | Text |
|---|---|
| Köpeskillingsfrågan, rubriken | *"Beloppet är högre än köpeskillingen"* |
| Köpeskillingsfrågan, exempel | *"Kvittot är på 12 000 000 kr, och bostaden köptes för 2 500 000 kr. Stämmer det?"* |
| Köpeskillingsfrågan, den tunga knappen | *"Ändra beloppet"* |
| Köpeskillingsfrågan, den dämpade | *"Beloppet stämmer"* |

*Ändra beloppet* ställer markören i fältet. *Beloppet stämmer* sparar. Svaret gäller just det beloppet: skriver hon ett annat som också är högre frågas det igen. Frågan ställs i inmatningen och när beloppet ändras på ett sparat kvitto, aldrig om det belopp som redan var sparat. Lika med köpeskillingen ger ingen fråga, och utan köpeskilling finns ingen. Den kommer efter frågan om datumet och före frågan om bilagan.

### Vad som får plats reserverad

**Plats reserveras för det som dyker upp medan användaren skriver. Inte för det som dyker upp när hon trycker på en knapp.**

Datumnotisen tänds i samma ögonblick som sista siffran skrivs, mitt i en rörelse mot nästa fält – den måste ha sin yta. Valideringsmeddelandena tänds när *Spara* trycks, och då har användaren redan stannat upp och tittar på resultatet; de får skjuta ner sidan. Att reservera plats för tre meddelanden som nästan alltid är frånvarande skulle dessutom sätta tre tomma hål i varje formulär.

Regeln gäller alla framtida meddelanden, inte bara de här två: avgör efter **om användaren är mitt i något när texten dyker upp**, inte efter om texten är viktig.

### Hjälptexter under fält

**En hjälptext ska svara på en fråga användaren faktiskt har.** Var hittar jag det här? Vad räknas hit? Vad händer om jag hoppar över?

Den ska aldrig förklara systemets logik, upprepa vad fältets tillstånd redan visar, eller finnas bara för att fältet ser tomt ut utan.

Tre exempel på texter som ska bort:

- "Valfritt." Om obligatoriska fält är markerade behövs ingen text på de andra. Fyra rader som säger valfritt gör sidan brusig utan att tillföra något.
- "Används som namn i toppen om inget annat anges." Det är vår interna logik. Ingen undrar det.
- "Alla tidsberäkningar utgår härifrån." Sant men irrelevant för den som ska fylla i ett datum.

Och en som ska vara kvar: köpeskillingens, som säger var uppgiften finns och varför den behövs – båda är verkliga frågor. Lydelsen står under *Ägarandelen frågas från startsidan*, tillsammans med regeln om vilken del som står var.

**Obligatoriskt markeras på fältet, inte i en mening under.** En liten markering vid etiketten räcker.

Håll texten till en rad. Behövs mer förklaring hör den hemma bakom en informationsknapp.

### När ett formulär vägrar

**Ett formulär som inte sparar ska säga varför, varje gång, på samma sätt.** Skriven 2026-10-18, efter att en mätning i produktionen visade tre olika beteenden i samma app.

**Ett formulär som avvisas behåller det hon skrev.** Ett `<form action={…}>` nollställs av React 19 när åtgärden är klar — **också när servern svarat med ett fel**, och då töms hela formuläret, inte bara fältet som avvisades. Uppmätt 2026-11-09: storleken avvisades och identifieringen tömdes med den. Skicka från `onSubmit` i en transition i stället, så står det inskrivna kvar.

Det är **inte** samma sak som ommonteringsfällan längre ned i det här avsnittet. Där byts DOM-noden ut; här är noden densamma och värdet återställt till `defaultValue`. Två olika mekanismer med samma symptom, och den här träffar varje okontrollerat fält i formuläret.

**En lista där varje rad har sin egen knapp har ett eget tillstånd per rad.** Väntläget, spärren mot dubbelinskick och felet hör till raden, inte till listan. Ett delat tillstånd gör att ett tryck sätter alla knappar i *Sparar…* samtidigt, och det blockerar dessutom tyst ett tryck på en annan rad medan den första sparas.

Skriven 2026-11-09, efter att den första riktiga användaren tryckte på det ena av två sammanslagningsförslag och såg båda knapparna snurra. Utfallet var rätt och beskedet fel, i precis det steg hon redan tyckte var oklart. Agenten räknade efteråt till **fem ställen till** med samma mönster.

**Och felet pekas ut vid raden.** Ett fel som gäller två kvitton hör hemma på de två kvittona, inte i en ruta överst som inte säger vilken rad den talar om. Det är samma regel som gäller fält: felet står vid det som gick fel.

**Raden säger dessutom vad som händer, den blir inte bara avstängd.** *Sparar…*, *Lägger till…*, *Tar tillbaka…* — och *Flyttar ut…*, som var den enda av de fyra som tystnade. En avstängd knapp utan ord ser ut som en knapp som slutat fungera.

Ett tomt obligatoriskt fält flyttade bara fokus och sa ingenting. Ett ogiltigt datum gav två meddelanden för samma fel, varav det ena var osant. Frågeträdet skrev en hel mening. Samma produkt, tre svar på samma fråga: *varför hände ingenting när jag tryckte?*

**Varje avvisning har en mening.** Den säger vad som saknas eller är fel, i appens vanliga ton, och den står vid det fält den gäller. *"Fyll i datumet."* när fältet är tomt; *"Ogiltig dag."* när det är ifyllt men omöjligt. Aldrig bara en flyttad markör, aldrig bara en ram som byter färg – en synlig markering utan ord lämnar användaren med att gissa.

**Ett fel ger ett meddelande.** Står det redan *"Ogiltig dag."* vid fältet får det inte också stå *"Fyll i datumet."* längre ner. Det andra är dessutom falskt – datumet *är* ifyllt – och ett falskt felmeddelande är värre än inget, eftersom användaren letar efter ett problem som inte finns.

**Meddelandet meddelas, inte bara visas.** Det bär `role="alert"`, så att det når den som inte ser skärmen. Fokus flyttas till det första fältet som är fel, aldrig till `<body>`. Fältet får `aria-invalid`, och `aria-describedby` binder det till meningen — annars hör den som använder skärmläsare ett fel utan att veta vilket fält det gäller.

**Bindningen ligger i den gemensamma fältkomponenten, inte i varje formulär.** Ett fält som visar ett fel genom `Falt` får `aria-invalid` och `aria-describedby` automatiskt. Det är där regeln ska bo: en regel som varje formulär måste komma ihåg att följa blir följd av ungefär hälften.

**Så står det, och så är det inte riktigt.** Uppmätt 2026-10-19: fälten går genom `Falt` i 11 av 13 filer, men datumfältet, adressfältet och ägarandelsfältet är egna komponenter och har var sin kopia av samma bindning. Regeln följs alltså på fyra ställen i stället för ett. Det är inte ett fel i appen — fyra kopior som gör rätt är bättre än tretton formulär som gör olika — men det är fyra ställen att glömma nästa gång något ändras.

**"Automatiskt" var inte sant, och det var inte en formulering utan en bugg.** `Falt` band meningen till fältet bara när fältet var komponentens *enda* barn. Registreringens e-postfält har en rad om inbjudan efter sig och fick därför **ingen bindning alls**. Rättat 2026-10-19: `Falt` binder det första elementet bland barnen. Felet fanns innan påståendet skrevs — så andra gången på två dagar stod det i den här filen något om koden som ingen hade kontrollerat, och båda gångerna gällde det just den här bindningen. **Ett fält som visar ett fel genom `Falt` får attributen, och ett tomt löfte om "automatiskt" ska inte stå här utan att någon prövat det på ett fält med mer än ett barn.**

**Och den rättningen gick sönder på ett annat sätt, vilket är tredje gången.** Uppmätt 2026-10-20: 19-oktoberrättningen lät `Falt` lämna ifrån sig barnen som en **lista med nyckel när ett fel fanns, och som ett ensamt element när det inte fanns**. React ser två olika former och monterar om fältet — och ett okontrollerat fält, ett som lever på `defaultValue`, tappar då sitt värde. Det var hela förklaringen till att e-postadressen suddades på inloggningen, som jag hade skrivit upp som två olika valideringar. Valideringarna var identiska. Registreringens fält är kontrollerade och klarade sig, vilket fick det att *se ut* som en skillnad mellan reglerna.

Rättat genom att barnen alltid går genom `Children.map`, så att formen är densamma med och utan fel, och bindningen är utbruten till `bindFaltet` för att gå att pröva.

**Regeln som följer, och den är inte om just den här buggen:** en ändring i `Falt` ska prövas på ett **okontrollerat** fält, inte bara på ett kontrollerat. Tre gånger har bindningen beskrivits här som färdig, och tre gånger har beskrivningen varit sann om det fall någon råkade titta på. **`Falt` sitter under nästan varje formulär i appen, så en ändring där har alltid större räckvidd än den som gör den tror.**

**Det som tappades var inte bara värden, utan fokus — och det drabbade nästan alla.** Uppmätt 2026-10-20, med räkning: **fyra** okontrollerade fält tappade sitt värde (inloggningens och *Glömt lösenordets* e-post, kvittots leverantör och projektkoppling, inställningarnas storleksfält). Men **tolv** kontrollerade fält tappade **fokus vid första tecknet efter en avvisning** — registreringen, frågeträdet, merkostnaden, samtliga beloppsfält. Ommonteringen byter ut elementet på sidan, så nästa tecken hamnar ingenstans tills man trycker i fältet igen.

**Fokusfelet är det större av de två, och det är därför ingen rapporterat det.** Den som tappar ett tecken mitt i en rättelse tror att hon slant, trycker i fältet och skriver om. Den som tappar hela sitt värde märker det och blir arg. Ett fel som användaren tar på sig själv blir aldrig anmält, och lever därför vidare — **sök efter den sortens fel aktivt, för de kommer inte till dig.**

**En fälla för nästa ändring:** elva okontrollerade fält berördes inte, eftersom de aldrig får ett fel genom `Falt` — datumfälten, ägarandelsfälten, inbjudans adressfält och *Markera som såld*. Men datum- och ägarandelsfälten håller sitt värde i eget tillstånd, så **de hade nollställts av samma mekanism den dag deras `Falt` får ett fel**. Felet ligger alltså och väntar på en helt orelaterad ändring, och det är värt att veta innan någon lägger till en validering där.

**Tre fält förblir egna, och det är ett beslut, inte en skuld.** Beslutat 2026-10-19 efter att koden lästs:

| Fält | Beslut | Skäl |
|---|---|---|
| Ägarandelsfältet | Ska gå genom `Falt` | Ett vanligt fält. Enda skälet att det är eget är att det visar sitt fel medan man skriver, och det kan det göra genom `Falt`. |
| Datumfältet | Förblir eget | Tre rutor och en mening. En `<label>` pekar på en kontroll, inte på tre, och fältets eget *"Ogiltig dag."* ska vinna över formulärets allmänna mening. |
| Adressfältet | Förblir eget | `Falt` lindar in sitt fält i en `<label>`, och adressfältets förslagslista är knappar. Knappar inuti en `<label>` är fel HTML och gör att klick hamnar i fel element. |

**Och det första barnet ska vara fältet.** `Falt` binder det första elementet bland sina barn, så en hjälptext eller en upplysning som läggs *före* inmatningen flyttar `aria-invalid` till en rad text. Det är ett av skälen att hjälptexter står under fältet och inte över — se *Hjälptexter under fält* — men regeln är värd att säga rakt ut här, eftersom den som bryter den inte får något felmeddelande, bara ett attribut på fel element.

**Det som håller kopiorna ärliga är ett test, inte en regel att komma ihåg.** Varje fältkomponent som visar ett fel ska prövas av samma delade test: meningen finns, bär `role="alert"`, fältet har `aria-invalid`, och `aria-describedby` pekar på meningen. Då är tre kopior inte tre ställen att glömma, utan tre ställen där glömskan faller ut som ett rött test. **Att skriva testet är billigare än att bygga om `Falt` till att binda grupper, och det fångar mer.**

Två fall faller utanför av skäl som inte går att bygga bort: upplåtelseformen är två knappar, inte ett fält, och `aria-invalid` hör till inmatning; skickfrågan är en egen komponent med sex steg.

**Ett avvisat fält behåller det användaren skrev.** Lösenordsfält är undantaget och får gärna tömmas. Regeln låter självklar och var ändå bruten i två led samtidigt: `Falt` monterade om fältet, och efter ett **server**svar nollställer React 19 hela formuläret eftersom actionen faktiskt körts. Det andra ledet löses av att servern skickar tillbaka adressen i sitt svar, så att den blir fältets `defaultValue` — samma mönster som *Glömt lösenordet* redan använde efter ett lyckat utskick. **Lösenordet skickas aldrig tillbaka**, och det finns ett test som letar efter det i hela svaret.

**E-postregeln har en enda källa**, `src/lib/epostfalt.ts`, sedan 2026-10-20. Den fanns i tre kopior — inloggningen, registreringen och inbjudan — med samma regex och olika meningar. Tomt och ogiltigt är två olika fel och har var sin mening överallt: *"Fyll i din e-postadress."* respektive *"Fyll i en giltig e-postadress, t.ex. du@exempel.se."* Exemplet gäller nu även registreringen, som tidigare saknade det.

**Ett serversvar som ska peka ut ett fält måste säga vilket.** En ensam text utan fältnamn kan bära `role="alert"`, så den läses upp, men `aria-invalid` och bindningen kräver att svaret namnger fältet.

**Registreringen gör det sedan 2026-10-19.** Den var det första en ny användare möter, och att fastna där är samma sak som att inte komma in – enda posten av de fem som klarade testet *hindrar det här en vän från att använda appen på riktigt*. Klient och server prövar nu med samma regler och samma meningar, i stället för var sin kopia; formuläret har `noValidate`, eftersom e-postfältet förut lät webbläsaren göra en tyst formatkontroll; och vägen till inloggningen står intill beskedet om att adressen är upptagen, där den som läser det redan tittar – sedan 2026-12-13 som en egen ruta, se *Adressen har redan ett konto*.

**Fyra återstår och får vänta:** markera som såld, bjud in en delägare, dela upp kvittot, skick vid försäljningen. De möter man efter att man redan är inne, med en mening som läses upp, och då är fältnamnet en förbättring snarare än en spärr.

**Och meningen ska synas utan att användaren behöver leta.** Hamnar fokus på fältet ska meningen rymmas på samma skärm. På ett formulär med två fält spelar det ingen roll om den står under knappen; på kvittots ändringsläge är det nära tusen pixlar och då är den borta. **Det är avståndet som är regeln, inte den exakta positionen** — men den som placerar meningen direkt under fältet behöver aldrig fundera på det.

**En varning om den här filens egna påståenden.** Här stod 2026-10-19 att merkostnadsfältet var referensimplementationen och "gör allt ovan". Det var inte sant när det skrevs: ingenting i appen hade `aria-describedby`, och merkostnadsfältets mening låg inuti fältets `<label>`, så den lästes som en del av fältets namn i stället för som en beskrivning av felet. Påståendet stämmer sedan bindningen flyttade in i `Falt`.

Lärdomen är inte om just det fältet. **Ett påstående om hur koden fungerar hör hemma i den här filen först när någon läst koden** — en prompt är en engångsinstruktion som agenten kan säga emot, men `docs/` är minnet, och ett fel här blir sant i allas ögon tills någon råkar kontrollera det.

**Dialoger som ställer en fråga om sparandet körs efter valideringen, inte före.** Frågan *"Inget kvitto bifogat"* handlar om ett kvitto som är på väg att sparas. Är formuläret ogiltigt sparas ingenting, och då är frågan ställd i onödan – användaren svarar på den, trycker *Spara ändå*, och får först då veta att datumet var fel.

**En avvisning som rör ett tal ska innehålla talet.** Merkostnadsfältet är exemplet, byggt 2026-10-18. Lydelsen löd då:

> **Ange en merkostnad mindre än 10 000 kr – det är vad ”Bytte fönster” kostade.**

Jämför med Skatteverkets egen lydelse, *"Beloppet måste vara mindre än kostnaden för hela renoveringen"* – korrekt, men den lämnar användaren att själv leta reda på vad renoveringen kostade. Vår säger vilket projekt och vilket tal det gäller, och då behöver hon inte lämna fältet för att rätta sig.

**Fältet vändes 2026-11-18, och avvisningarna med det.** Hon skriver inte längre merkostnaden utan vad ett likvärdigt byte hade kostat, så en mening om *merkostnaden* talar om ett tal hon aldrig matar in. De två felen ligger dessutom nu på var sitt håll: ett svar som är lika stort som eller större än projektets belopp ger ingen merkostnad alls, och svaret noll ger en merkostnad som är hela beloppet. **Agenten såg det och frågade i stället för att hitta på** — lydelserna är mina.

**Svaret är lika med eller större än projektets belopp.** Två lydelser, som hjälptexten, eftersom *före ROT-avdraget* är brus när det inte finns något ROT:

> **Ange ett belopp lägre än 24 000 kr – det är vad arbetet kostade. Kostade ett likvärdigt byte lika mycket är svaret på kvalitetsfrågan ”Liknande som tidigare”.**

> **Ange ett belopp lägre än 60 812,50 kr – det är vad arbetet kostade före ROT-avdraget. Kostade ett likvärdigt byte lika mycket är svaret på kvalitetsfrågan ”Liknande som tidigare”.**

Andra meningen finns därför att det här felet nästan alltid betyder att hon svarat fel på en **tidigare** fråga, inte att hon skrivit fel tal. Den visar vägen vidare i stället för att upprepa gränsen, vilket är regeln under *När ett formulär vägrar*.

**Svaret är noll eller tomt. Två lydelser, ändrat 2026-11-24**, av samma skäl som felet ovan har två: *före ROT-avdraget* är brus på ett projekt utan ROT.

**Utan ROT:**

> **Ange vad ett likvärdigt byte hade kostat, mer än 0 kr och lägre än 24 000 kr – det är vad arbetet kostade. Uppskatta om du inte vet exakt.**

**Med ROT:**

> **Ange vad ett likvärdigt byte hade kostat, mer än 0 kr och lägre än 62 287,50 kr – det är vad arbetet kostade före ROT-avdraget. Uppskatta om du inte vet exakt.**

Den argumenterar inte om att ett gratis byte vore omöjligt. Den säger vad fältet vill ha och ger lov att gissa — samma lov som hjälptexten redan ger.

**Den sa fram till 2026-11-24 bara *mer än 0 kr*, och det var ett hål.** Felet **ersätter** hjälptexten, och hjälptexten är det enda ställe som namnger projektets belopp och dess bas. Ett tomt fält gav alltså ett besked utan talet — **i precis det läge hon ännu inte skrivit något**, alltså när hon behöver det mest. Felet för ett för stort tal hade talet hela tiden.

**Talen i citaten är exempel och byts mot projektets.** Det är gränsen som är regeln, inte siffran.

**Samma regel gäller en upplysning om ett tal appen räknat om åt användaren.** Upplysningen i exporten när taket slagit till, uppmätt i produktionen 2026-10-18 och värd att behålla ordagrant:

> **Merkostnaden för ”Bytte fönster på framsidan till treglas”, 12 000 kr, är inte mindre än vad arbetet kostade, 10 000 kr. Den räknas som högst 10 000 kr tills du ändrat svaret.**

Tre tal och ett projektnamn i en mening, och sista satsen säger att det är tillfälligt och vad som avslutar det. Den som läser den vet vad som hände, varför, och vad hon ska göra – utan att öppna något.

**Den säger fortfarande *merkostnaden*, och ska göra det.** Den beskriver det lagrade talet i underlaget, inte det hon skriver in — och i underlaget heter det merkostnad, eftersom det är beräkningens begrepp. Bara inmatningens fält och dess avvisningar vändes 2026-11-18.

**Appen skriver svenska citattecken, ”så här”, och en sträng som återges i `docs/` återges ordagrant – citattecknen inräknade.** Skriven 2026-10-19, efter att agenten upptäckte att de två meningarna ovan stod med raka citattecken här medan koden skrev svenska. Den som bygger mot en sträng i den här filen ska kunna kopiera den rakt av; står det fel tecken här blir det fel i appen, eller så uppstår en fråga som kostar en runda. Löptext i `docs/` som inte citerar appen är fri.

### Utfällbara sektioner

*Historik i det som gäller raden, listan, inmatningen, kvittots sida och Dela upp, ersatt 2026-12-13 av* Kvittosidorna, ny form*. Det som inte nämns där gäller fortfarande.*

Mönstret gäller de valfria delarna där de förekommer: ROT-raden och privatfrågan i inmatningen.

**De ser ut som knappar, inte som länkar.** En understruken textrad läses som navigation – tre sådana staplade ser ut som en meny. I stället: ingen understrykning, `--text-primar` i normal vikt, och en tunn chevron till höger om texten som pekar nedåt och roterar 180 grader när sektionen är öppen. Då syns både att raden gör något och vilket läge den är i.

**Ingen toggle och ingen kryssruta.** Ett reglage antyder att man ska ta ställning, och de här frågorna ska gå att ignorera helt.

**Luft mellan raderna.** Två sådana direkt under varandra utan mellanrum läses som en lista. De behöver samma avstånd som mellan två fält.

**Samlade, inte utspridda** under det fält de råkar höra till. Samlade blir de ett litet block med valfria fördjupningar; utspridda ser varje rad ut som ett problem med fältet ovanför.

Hopfällt är alltid förvalet, utom när sektionen redan har ett värde – då öppnas den.

### ROT-avdrag

**Grön teknik hanteras som ROT, beslutat av Kristoffer 2027-01-01.** Solceller, batteri och laddbox kan ha ett avdrag på fakturan, och den delen får inte räknas med (44 kap. 14 § inkomstskattelagen). Frågan, fältet och uträkningen är desamma, och avläsningen letar efter båda. I listorna står bara vad som räknas med.

**Ett enda fält bakom raden "Drogs ROT eller grön teknik av på fakturan?"** Beloppet i kronor, ingenting annat. Radens formulering och skälen till den står under Inmatningen har fem fält, inget mer.

Arbetskostnad och materialkostnad behövs inte. Det enda som påverkar underlaget är hur mycket skattereduktion man faktiskt fick – den delen får inte dras av en gång till vid försäljningen. Detaljerna finns ändå på fakturan, som ligger sparad som bilaga.

**ROT anges i kronor, aldrig i procent.** Procentsatsen har ändrats flera gånger, men det spelar ingen roll: beloppet man fick när arbetet utfördes är historiskt och ändras inte av att reglerna gör det senare. Hjälptexten säger att beloppet står på fakturan som det avdrag som redan dragits av.

**Det gäller alla, inte bara villaägare.** En bostadsrättshavare som anlitar hantverkare för köket har exakt samma situation. Utan fältet blir underlaget för högt utan att något syns.

Raden går att lämna tom. Vet man inte beloppet just nu sparas kvittot ändå, och det kan fyllas i senare via Ändra uppgifter.

**Totalbeloppet är summan före ROT.** Underlaget räknas som totalbelopp minus ROT, alltså det man själv betalat. En faktura visar oftast "Att betala" efter att avdraget redan dragits – det talet är alltså inte totalbeloppet, och läses det in som ett sådant dras ROT två gånger. Hur talet räknas fram ur en faktura står i `CLAUDE.md` under *Avläsningen läser, den räknar aldrig*.

**Men antagandet att fakturans slutsumma alltid är efter avdraget är fel, och det kostade oss ett för högt tal.** Uppmätt av agenten 2026-11-21, tolv gånger av tolv: en faktura som trycker *TOTALT ATT BETALA 50 287,50* och **under den** raden *ROT-avdrag utnyttjat 6 480,00* visar summan **före** avdraget. Modellen läser det tryckta talet ärligt, koden lägger till ROT en gång till, och underlaget blir 6 480 kr för högt. **Fakturor skriver det på båda sätten, och ingen av dem är fel.**

**Så här avgörs det i stället, i tur och ordning:**

1. **Trycker fakturan netto och moms är summan av dem totalbeloppet.** ROT är en reduktion av vad hon betalar, aldrig av fakturans summa, så `netto + moms` är alltid beloppet före avdraget. Står de där finns ingen tvetydighet kvar
2. **Annars frågas modellen rakt ut om avdraget redan är avräknat från det tryckta talet.** Fakturor säger det nästan alltid i ord — *"att betala efter avdrag"*, *"varav ROT-avdrag"* — och det är en avläsning, inte en uträkning
3. **Går det inte att fastställa lämnas fältet tomt**, med ett besked som säger varför: *"Det gick inte att se om avdraget redan är draget från summan. Fyll i summan före avdraget."*

**För stort belopp.** Ett kvitto kan sparas med högst 21 474 836,47 kr, det största tal kolumnen rymmer. Är beloppet större står *"Beloppet är för stort. Kontrollera antalet siffror."* vid fältet, både när kvittot läggs in och när det ändras. Beslutat av Kristoffer 2027-01-01. Till dess stod det bara att något gick fel. Gränsen är inte en gissning om vad ett kvitto kan kosta: en lägre gräns kan vägra ett sant belopp.

**Står totalsumman både som *att betala* och som netto är det ett tal, inte två.** Ett butikskvitto med *"TOTALT SEK"* och *"varav moms"* lästes så tre gånger av tre 2027-01-01, och beloppet lämnades tomt. Ingår momsen i talet, räknat på 25, 12 eller 6 procent, gäller det som totalbelopp. Annars lämnas fältet tomt som förut, och med ROT gäller undantaget aldrig.

**Aldrig lägga till ROT till ett tryckt tal utan att veta att talet är nettot.** Felet går annars åt det farliga hållet: ett yrkande hon inte har rätt till, i ett dokument Skatteverket kan begära in. **Ett tomt fält kostar tio sekunder; ett för högt avdrag kostar något annat.**

**Det tomma fältet den 20 november var alltså skyddet som fungerade** — kontrollen mot netto och moms såg att talen inte gick ihop. Utan de raderna hade det stått 56 767,50 kr på skärmen, ett rimligt tal som är fel med hela ROT-beloppet.

**Svaret på frågan kräver ett citat, och ett citat är inte en tolkning.** Första bygget bad modellen om ett ja eller nej och fick `ja` av att ROT-raden fanns på fakturan — alltså en slutsats, precis det avläsningen aldrig får dra. Rättat med en uttrycklig instruktion om att en ROT-rad i sig inte säger någonting om basen, och med ett obligatoriskt fält där orden som svaret bygger på ska stå ordagrant. **Finns inget citat finns inget svar, och då är basen okänd.** Citatets innehåll tolkas aldrig; det är kravet att kunna peka som gör skillnaden, inte texten i sig.

**Modellens svar sparas med kvittot, i vår egen databas.** Beslutat 2026-11-21, efter att en avläsning den 18 november inte gick att pröva i efterhand: svaret var borta, och undersökningen fick härleda vad modellen måste ha sagt i stället för att läsa det. Det är den dyraste sortens brist, eftersom den kostar nästa undersökning också.

Villkoren är tre, och de är hela skälet att det är försvarbart: **det är samma uppgifter som redan står på kvittot** — belopp, datum, leverantör — bara i den form modellen svarade; **det lämnar aldrig appen**; och **det raderas med kvittot**, i samma operation, utan egen livslängd. Integritetspolicyn säger det i en mening, eftersom en användare som läser avsnitt 2 ska kunna se allt vi sparar om henne på ett ställe.

### Kronor antas, och det är ett beslut

**Säger kvittot ingen valuta läses beloppet som kronor.** Hittat av agenten 2026-11-21 i samma uppräkning som ROT-basen, och det hör till samma regel: ett tal vars bas tas för given. Men till skillnad från ROT-fallet är antagandet här rätt, och det ska stå att det är valt och inte glömt.

**Skälet är att svenska kvitton nästan aldrig trycker *SEK*.** Ett ICA-kvitto säger `248,50`, en hantverkarfaktura säger `50 287,50`, och båda är kronor. Ett krav på utskriven valuta hade tömt beloppsfältet på det stora flertalet riktiga kvitton — alltså en spärr som fäller det normala fallet för att skydda mot ett sällsynt.

**Det som däremot aldrig får passera är en utskriven valuta som inte är kronor.** Står det `EUR`, `NOK` eller `$` på kvittot blockeras beloppet och fylls i för hand. Felet åt det hållet är en faktor, inte en procent, och ett tal som är tio gånger för stort i ett deklarationsunderlag är värre än ett tomt fält. Spärren finns i `valutaBlockerarBelopp`.

**Gränsen går alltså mellan tyst och felaktigt, inte mellan känt och okänt.** Tystnad i Sverige betyder kronor. En utskriven annan valuta betyder att vi inte vet vad talet är värt.

**Hjälptexten under Totalbelopp ändras när ROT är ifyllt.** "Hela kvittosumman" räcker för ett butikskvitto men säger ingenting på en faktura där avdraget redan är avräknat – fakturans egen slutsumma är då inte totalbeloppet, och den som skriver in den för hand får ett underlag som är för lågt med hela ROT-beloppet. Står det ett belopp i ROT-fältet säger hjälptexten i stället att beloppet är summan innan ROT drogs av, alltså fakturans summa inklusive moms men före avdraget.

Det är det enda stället i formuläret där en hjälptext byter lydelse, och det är motiverat: fältet betyder faktiskt olika saker i de två fallen, och det är den enda punkt där en användare kan göra ett fel på tiotusen kronor utan att något ser konstigt ut.

**ROT-raden syns i läsläget när den har ett värde.** Ett kvitto på 50 000 kronor med 10 000 i ROT ger 40 000 i underlaget, och de två talen står på olika skärmar. Utan raden finns ingenstans att gå för att förstå varför de skiljer sig, och skillnaden läses då som ett räknefel. Är beloppet noll eller tomt står raden inte där – den skulle bara vara brus på det stora flertalet kvitton.

### Uppdelning av kvitto

*Historik i det som gäller raden, listan, inmatningen, kvittots sida och Dela upp, ersatt 2026-12-13 av* Kvittosidorna, ny form*. Det som inte nämns där gäller fortfarande.*

**Frågan "Var något på kvittot privat?" står på två ställen: i inmatningen och i kvittots ändringsläge.** Skälet är att säkerställa att uppgiften kommer med. En omarkerad privat del är ett tyst fel — den ger ett för högt underlag utan att något ser konstigt ut.

**Formen är densamma som ROT-frågan.** Frågan syns som text; beloppsfältet fälls ut först när svaret är ja. Inget förval, ingen tom ruta att passera, och inget svar krävs för att spara. Lydelserna är desamma på båda ställena: *"Var något på kvittot privat?"* och *"Ange beloppet som inte hörde till bostaden, inklusive moms. Resten räknas med."*

**Momsen står i hjälptexten, och det är inte en detalj.** Hittat 2026-11-21: texten sa bara *"Ange beloppet som inte hörde till bostaden"*, och kvittot hon läser av trycker ofta raderna utan moms medan totalsumman är med. Tar hon då nettoraden för en vara på 1 000 kr plus moms drar hon av 800 kr i stället för 1 000 — **och bostadens del blir för hög**, alltså felet åt det farliga hållet igen. Ett avdrag hon inte har rätt till, av ett ord som fattades i en hjälptext.

**Samma bas som totalbeloppet, av samma skäl.** Kvittots belopp är inklusive moms, så det som dras ifrån måste vara det också — två tal i samma subtraktion kan inte ha olika baser. Det gäller båda ställena frågan står på.

I inmatningen står den efter ROT-frågan och före datum. De två hör ihop: båda minskar det belopp som räknas med. Avvisar servern beloppet fälls frågan ut av sig själv, så att felet står vid sitt fält och inte bakom en hopfälld rad.

**Beloppsfältet heter "Privat del".** ROT-raden har *"ROT eller grön teknik"* inuti sig, och fältet här behöver samma sorts etikett — en substantivfras, inte en fråga till. *Del* är ordet därför att beloppet är en del av kvittot och inte ett eget belopp vid sidan av.

**Raden som fältet skapar heter "Privat", och det är inte två namn för samma sak.** Det är samma ord med och utan sitt substantiv: etiketten står över en ruta och behöver säga vad rutan är, raden står i en uppdelning där sammanhanget redan säger det. Den som vill göra dem lika ska göra det genom att ändra båda, inte genom att anta att den ena är fel.

**Och ordfamiljen är avsiktligt tvådelad.** Frågan och fältet säger *privat*, som är ordet hon tänker i. Resultatet säger *hörde inte till bostaden* — i raden *varav 1 000 kr hörde inte till bostaden, avgår* och i hjälptexten. Det vardagliga ordet frågar, det precisa redovisar.

Förvalet är **två rader** – en till projektet och en privat. En "lägg till rad"-knapp finns för de sällsynta fall där ett kvitto rör två olika åtgärder, men den syns inte förrän man behöver den.

**Inga procenttal, ingen "fördelning", ingen "andel" i gränssnittet.** Användaren anger artikel och belopp, och markerar vad som är privat. Systemet räknar ut resten. Den som ska använda appen är en person som målat sitt sovrum, inte en bokförare.

**Avläsningen får fylla i artiklar och belopp, men aldrig fördelningen.** Modellen kan läsa kvittoraderna, men den kan inte veta att ett torkställ är privat och en pensel inte – det beror på åtgärden, inte på kvittot. Ett felaktigt förval här blir tyst godkänt och ger ett för högt underlag.

### Kostnadsformulärets ordning

**Bilagan ligger först, inte sist.** Den som just handlat vill fota kvittot och få resten ifyllt, inte skriva fem fält och sedan bifoga. Ordningen är: bilaga, sedan de fält avläsningen fyllt i, sedan anteckningen, sist ROT-raden.

**Ingen projektkoppling i formuläret.** Frågorna ställs senare, och ordet *projekt* förekommer inte i inmatningsflödet – se Inmatningen har fem fält, inget mer.

När en fil valts läses den av och belopp, datum och leverantör fylls i automatiskt. En bekräftelseruta i `--bg-klart` säger att fälten fyllts i och ska granskas. Rubriken över fälten blir "Granska uppgifterna" i stället för "Fyll i uppgifter" när analysen lyckats.

**Analysen skriver aldrig över något användaren redan skrivit.** Bara tomma fält fylls. Och den blockerar aldrig: misslyckas den, tar för lång tid eller är formatet oläsbart, går formuläret att fylla i som vanligt och inga fält ser trasiga ut.

**Men den är inte tyst.** Gick avläsningen inte att genomföra står en rad om det, i sand enligt *Meddelanderutor* — bilagan är sparad, den gick inte att läsa av, fyll i själv. Raden säger aldrig *varför* och aldrig något tekniskt. **Det här stod tvärtom i filen till 2026-10-26**, där det hette att ingenting alls händer; koden har hela tiden sagt till, och koden har rätt. Att en hjälp uteblir är inte ett fel användaren behöver förklaras, men en skärm som lovat läsa av kvittot och sedan står tom utan ett ord lämnar henne att gissa om hon ska vänta.

**Två steg, inte ett – och de sker i tur och ordning.** Filen sparas först och läses av sedan. Att starta båda samtidigt skulle betyda att filens byte skickas två gånger, en gång till lagringen och en gång till avläsningen, och på en telefon över mobilnät är överföringen den långsamma delen. Parallellitet gör då totaltiden längre, inte kortare. Ordningen ligger fast av samma skäl som står i produktspecen under *Filen laddas upp en gång, inte två*.

**Men båda stegen ska synas, och de ska ha var sitt namn.** Den roterande indikatorn i förhandsvisningens övre hörn tänds när filen valts och slocknar först när avläsningen svarat, utan att blinka däremellan. Statusraden under byter text: *Sparar kvittot* medan filen går upp, *Läser av belopp och datum* medan modellen arbetar.

Indikatorn behövs för att en text under bilden är lätt att missa – utan den ser det ut som att ingenting händer. Och utan det andra namnet ser skärmen likadan ut under två väntetider i rad, så den som väntar inte kan avgöra om något går framåt eller har hängt sig. Prövat på telefon 2026-09-28: det var den enda invändningen mot inmatningsflödet, och den handlade om beskedet, inte om tiden.

Indikatorn försvinner när svaret kommit, oavsett om något fylldes i eller inte.

**Fälten är öppna hela tiden, även under uppladdningen.** Den som redan vet beloppet ska kunna skriva in det medan filen går upp. Avläsningen fyller ändå bara i det som är tomt, så ingenting av det man hinner skriva går förlorat, och den blockerar aldrig.

### Avläsningens filgräns

Uppladdningen släpper igenom 10 MiB. Avläsningens tak är 10 MB **base64-kodat**, och base64 gör filen en tredjedel större, så en bild över ungefär 7,5 MB avvisas av API:et fastän appen tog emot den. Nedskalningen fanns till 2026-10-26 bara för HEIC.

**Talet 5 MB, som stod i inventeringen 2026-10-25, var fel.** Det gäller Bedrock, inte det API vi använder. Felet spelar roll för hur stort problemet är: det är inte hälften av alla telefonfoton som faller bort, utan de största. Ett fynd som vilar på ett tal ska bära talets källa med sig.

**Gränsen hör till mottagaren, inte till filändelsen.** Det som skickas till avläsningen ska vara under avläsningens eget tak, oavsett vad filen heter. En regel som räknar upp format – HEIC ja, JPG nej – går sönder nästa gång en telefontillverkare byter format, och AVIF ligger redan i nya telefoner. Villkoret är filens storlek och ingenting annat.

**Nedskalningen kostar ingen läsbarhet, och det är skälet att alltid göra den.** Modellen skalar själv ned allt över 1 568 px längsta kant, så en större bild ger den ingenting mer att läsa. En nedskalning till den storleken är alltså ingen avvägning mellan storlek och träffsäkerhet – den tar bort byte som ändå kastas, och det enda som kan förloras är komprimeringens egen skärpa. Att varje HEIC-bild hittills gått den vägen, med fungerande avläsning, är beviset för att kvaliteten räcker.

Därför gäller nedskalningen alla bilder, inte bara de som är för stora. Vinsten på de små är inte träffsäkerhet utan tid och kostnad: en bild på 6 MB blir 8 MB på väg ut och tar motsvarande tid, varje gång, för ett resultat som är detsamma.

**Originalet skalas aldrig ned.** Kvittobilden är beviset. Hela avdraget vilar på att utgiften går att göra trolig, och frågan kan komma tio år senare – då ska den fil Skatteverket får se vara den som laddades upp, inte en komprimerad kopia vi gjorde för att spara ett API-anrop. Den nedskalade bilden finns bara på väg till avläsningen och sparas inte. En sparad kopia vore en andra fil att hålla i takt med den första, utan att någon behöver den.

**Nedskalningen sker efter att filen sparats, inte före.** Originalet måste upp ändå, så en nedskalning i webbläsaren skulle antingen betyda att filens byte skickas två gånger eller att beviset blir den mindre bilden. Ordningen är densamma som redan gäller under *Kostnadsformulärets ordning*: filen sparas först, läses av sedan, och nedskalningen hör till det andra steget.

**Mediatypen följer den fil som faktiskt skickas, inte den som laddades upp.** Nedskalningen ger JPEG tillbaka oavsett vad som kom in, och sägs det då `image/png` därför att originalet var en PNG beskriver anropet en fil som inte finns. Det är den sortens fel som uppstår när en omvandling läggs till i efterhand och den ena halvan av paret glöms.

**PDF:er har en annan gräns, och den är inte byte.** En PDF går inte att skala ned som en bild och behöver det inte: taket för hela anropet räcker gott. Det som kan slå i är antalet sidor, omkring hundra, och täta sidor tidigare. Appen räknar inga sidor före anropet, så en för lång faktura får ett fel från API:et, felet rapporteras, och användaren får raden om att bilagan är sparad men inte gick att läsa av. Det är ett acceptabelt utfall för ett sällsynt fall – en kvittobunt på hundra sidor är inte en entreprenörsfaktura – men det är ett medvetet val och inte en lucka.

**Båda talen ska stå på ett ställe i koden, med vems gräns det är och vad de gäller.** Uppladdningens tak är MiB av fil. Avläsningens är MB av base64. Att det andra bara fanns i leverantörens dokumentation är hela anledningen att de kunde glida ifrån varandra utan att något gick sönder synligt, och att enheten skiljer sig är anledningen att de inte går att jämföra i huvudet.

### Projektfrågorna

Frågeträdet avgör om ett avdrag håller, så det får inte kortas bort – men frågorna ska ställas så att man förstår dem utan att kunna skattereglerna.

Frågornas nummer följer frågeträdet i `CLAUDE.md`, där fråga 4 skiljer nytt från utbytt, fråga 5 gäller kvaliteten, fråga 6 och 7 skicket och fråga 8 motiveringen. Numrera aldrig om dem här. En egen numrering i den här filen har redan en gång levt kvar från ett tidigare, kortare frågeträd och pekat ut fel frågor som villkorade.

**Ange aldrig hur många frågorna är.** Antalet varierar mellan två och sju beroende på vilken gren användaren hamnar i – en ren grundförbättring får varken kvalitets- eller skickfrågor. En text som lovar "fyra frågor per projekt" blir fel i de flesta fall, och siffran tillför ingenting.

**Varje fråga får en hjälpruta med konkreta exempel**, på samma sätt som Skatteverkets egen tjänst: vad som räknas som ändrad planlösning, vad bättre kvalitet betyder, hur merkostnaden uppskattas. Rutan är utfälld som standard och går att stänga. Det gör skärmen lång, och det är rätt pris – frågeträdet är produktens tyngsta moment och den enda plats där skatteterminologi hör hemma.

**Ändrat 2026-12-13 för projektets frågor (*Projektsidorna, ny form*):** hjälptexten står bakom länken *Visa förklaringen* under frågan och fälls ut vid ett tryck. Texten är oförändrad. Rutan är fortfarande utfälld som standard i bostadsfrågorna och skickfrågorna vid försäljningen.

**Hjälprutan till fråga 5 måste säga att nytt inte är samma sak som bättre.** Frågan skiljer bättre kvalitet från likvärdig, och hela skillnaden mellan grundförbättring och reparation hänger på svaret. Men den som bytt oljepanna mot värmepump, eller ett gammalt kylskåp mot ett nytt, svarar *bättre kvalitet* – det är det ärliga svaret på frågan som den låter – och får ett avdrag som är för högt. Felet går mot Skatteverket, inte mot oss, så rutan ska bära regeln i stället för att lita på att användaren känner den. Rutans tre delar är:

> **Bättre:** du bytte till högre kvalitet och betalade mer för det – parkett för 8 000 kr i stället för plastmatta för 3 000 kr. Då är mellanskillnaden, 5 000 kr, grundförbättring och resten reparation.
>
> **Liknande:** du bytte till motsvarande kvalitet, till exempel en trasig blandare mot en likvärdig ny.
>
> **Och nytt är inte samma sak som bättre.** En ny värmekälla eller vitvara som är bättre bara för att tekniken gått framåt – en värmepump som drar mindre el än den gamla pannan – räknas som ett likvärdigt byte, alltså som *Liknande*.

Regeln står i `CLAUDE.md` sedan den 18 oktober och är kontrollerad mot källan den 25 oktober: Skatteverket skriver att standardförbättring av värmekälla eller vitvaror på grund av den tekniska utvecklingen räknas som underhåll. Den nådde bara aldrig hjälptexten, som är det enda stället där någon möter frågan.

**Exemplet på bättre kvalitet får inte vara en vitvara eller en värmekälla.** Rutan gav länge *en kraftigare köksfläkt*, och en köksfläkt ligger nära nog en vitvara för att dra åt tvärtemot regeln ovan. Parkett mot plastmatta är Skatteverkets eget exempel, har en uträknad mellanskillnad i sig och kan inte missförstås.

**Skickfrågorna är en skala med ord vid varje steg** – skalans ändpunkter står under *Skickskalan* i `CLAUDE.md`, inte bara siffror: 0 – mycket dåligt skick, 5 – nytt skick. De två frågorna ställs på olika skärmar vid olika tillfällen; skicket vid förvärvet när projektet skapas, skicket vid försäljningen när bostaden markeras som såld.

**Skickfrågan frågar om läsarens eget köp – beslutat av Kristoffer 2026-12-29** (`CLAUDE.md`, *Skicket när var och en köpte*). Rubriken, hjälptexten och etiketten följer köptillfället: *bostaden* för den som fick sin andel när bostaden köptes, *din andel* för den som köpt in sig senare, och *ni* när fler fick sin andel samma dag. Det ersätter texterna för flera ägare från 2026-12-05 och 2026-12-07, som jämförde med skicket före arbetet.

| Var | Text |
|---|---|
| Frågan, när bostaden köptes | *"Hur var skicket när du köpte bostaden?"* |
| Frågan, flera samma dag | *"Hur var skicket när ni köpte bostaden?"* |
| Frågan, köpte in sig | *"Hur var skicket när du köpte din andel?"* |
| Hjälptexten, när bostaden köptes | *"Svara för hur det såg ut när du köpte bostaden, inte dagen innan du åtgärdade det här. Skicket vid försäljningen jämförs mot detta värde när bostaden säljs."* |
| Hjälptexten, flera samma dag | *"Svara för hur det såg ut när ni köpte bostaden, inte dagen innan arbetet. Svaret gäller er som köpte då."* |
| Hjälptexten, köpte in sig | *"Svara för hur det såg ut när du köpte din andel, inte dagen innan arbetet. Svaret gäller bara dig."* |
| Hjälptexten vid försäljningen, när bostaden köptes | *"Jämför med hur det såg ut när du köpte bostaden, inte med hur det såg ut precis innan du gjorde det här. Ditt svar då visas ovan."* |
| Hjälptexten vid försäljningen, flera samma dag | *"Jämför med hur det såg ut när ni köpte bostaden. Ert svar då visas ovan."* |
| Hjälptexten vid försäljningen, köpte in sig | *"Jämför med hur det såg ut när du köpte din andel. Ditt svar då visas ovan."* |
| Etiketten, när bostaden köptes | *"Skick när du köpte"* |
| Etiketten, flera samma dag | *"Skick när ni köpte"* |
| Etiketten, köpte in sig | *"Skick när du köpte din andel"* |

| Tillbakalänken från frågan om försäljningen till den om köpet | *"Skicket när du köpte"* |
| Tillbakalänken, flera samma dag | *"Skicket när ni köpte"* |
| Länken som hoppar över skickfrågan | *"Svara senare"* |
| Raden under den | *"Beloppen visas när du har svarat."* |

**Saknas läsarens svar om sitt köp** frågar skickflödet efter det först, på en egen sida före frågan om försäljningen. Beslutat av Kristoffer 2027-01-01; till dess stod båda frågorna på samma kort, med samma sex svar två gånger. Alla texter är desamma. Överst på varje sida står arbetets namn och år. På sidan om försäljningen står svaret om köpet ovanför frågan, och tillbakalänken leder till den första sidan. Båda sparas när den andra är besvarad, och de är en fråga i räknaren. Etikettens värde är *"Inte besvarat"* på projektets sida.

**Har hon valt *Svara senare* på det sista leder knappen till listan över frågorna**, inte till en fråga i taget, som hade öppnat samma skickfråga igen.

**Skalan har inget förval.** Värdet har större hävstång på slutsiffran än något annat i appen, och ett förval mitt på skalan blir det svar de flesta lämnar orört.

**Friskrivningen står inte i frågeträdet, struket 2026-11-22.** Raden om att appen inte ger skatterådgivning och att Skatteverkets upplysningstjänst svarar på gränsfall stod längst ned på frågeskärmen. **Den svarade på en fråga ingen ställde sig där.** Hon beskriver vad hon gjorde i sitt kök; hon funderar inte på rådgivningsansvar, och en friskrivning i det läget läser som att något är osäkert med frågan hon just fick.

**Friskrivningen bor på exportvyn**, där talen lämnar appen och där påståendet faktiskt betyder något. Regeln står under *Deklarationsunderlaget*.

**I stället står en rad som svarar på det hon undrar: varför frågar ni det här?** Frågeträdet följer Skatteverkets regler för vad som får dras av vid en försäljning, och frågorna är ställda i samma ordning och på samma skillnader som deras egen e-tjänst – kontrollerat vid källan 2026-10-18, se *Merkostnaden* i `CLAUDE.md`. Att säga det gör frågorna till något som kommer någonstans ifrån i stället för något vi hittat på.

**Men raden påstår aldrig ett samröre.** *Frågorna följer Skatteverkets regler* är sant; *frågorna kommer från Skatteverket* antyder att de godkänt appen, och det har de inte. **Ingen myndighets namn får stå så att det läser som ett intyg** – inte i knappar, inte i rubriker, inte i märken. Reglerna är allmänna och fria att följa; det är hela produktens idé. Det vi inte gör är att skriva av deras hjälptexter ordagrant i gränssnittet: citaten i `CLAUDE.md` finns där för att belägga en regel, och det användaren läser är våra egna ord.

**Lydelsen är fastställd 2026-11-22:** *"Frågorna följer Skatteverkets regler för vad som får dras av när du säljer."*

**Inte *förbättringsutgifter*.** Agenten föreslog det ordet, och det är Skatteverkets eget — men regeln under *Språket* gäller här: frågeflödet är rensat från skatteord med flit, och *förbättringsutgifter* är ett sådant. **Raden ska säga följden, inte taxonomin**, precis som *Räknas som* i stället för *Kategori*.

**Den står en gång, ovanför den första frågan i steg 2** – flyttad dit 2026-12-18, beslutat av Kristoffer, när delarna av bostaden fick ta plats i steg 1. Frågan *varför får jag de här frågorna?* uppstår när frågorna börjar, och det är där de börjar. Flödet är linjärt så hon kan inte komma in i mitten. Samma rad på varje fråga är en rad som slutar läsas, så den står bara på den första. Till 2026-12-18 stod den längst ned i steg 1.

**Och de två skärmarna vid försäljningen tappar också friskrivningen** — skickfrågan och frågan om samma del av bostaden. Agenten hittade dem 2026-11-22 och frågade i stället för att röra dem. De bryter mot regeln ovan: exportvyn är den enda skärm där påståendet behöver stå, och vid en försäljning ligger den en skärm eller två bort i samma sittning. **Tre kopior av en friskrivning är inte tre gånger så tydligt.**

**Friskrivningen står på tre ställen, och listan vaktas av ett prov.** Uppräknat 2026-11-23: exportvyn, komponenten själv, och **bilagepaketets försättssida**. Den tredje är tillåten och hör inte till undantagen — **paketet är inte en skärm utan ett dokument som lämnar appen och sparas i åtta år**, och ett papper som ska kunna läggas fram för Skatteverket bär sitt eget förbehåll. Att exportvyns regel säger *enda skärmen* är sant och träffar inte ett papper.

**Sedan 2026-12-03 är *exportvyn* tre skärmar, och friskrivningen står på dem som visar avdragsbelopp:** slutförsäljningens klara deklaration, delförsäljningens, och kvittona bakom beloppen. Listan *Deklaration* har den inte – där står inga avdragsbelopp, och friskrivningen hör till det ögonblick talen lämnar appen.

**Texten får inte vara avskriven, och är det inte längre sedan 2026-11-23.** Lydelsen ligger i `src/lib/friskrivning.ts`, och både komponenten och PDF:en läser den därifrån — två återgivningar av en text, aldrig två texter. Det är den sortens avskrift som ruttnar i det tysta.

**Lydelsen står här, och det är först nu den går att vakta:**

> Talen bygger på dina uppgifter och är ett underlag, inte ett besked. Kontrollera dem innan du för in dem i deklarationen – det är du som ansvarar för den. Appen ger ingen skatterådgivning. Vid gränsfall svarar Skatteverkets upplysningstjänst.

**De två första meningarna kom till 2026-12-03**, när användarvillkoren infördes. Villkoren säger att underlaget är ett hjälpmedel och att hon själv ansvarar för deklarationen; raden här är samma besked i det ögonblick talen lämnar appen. **Ordet *preliminära* står inte i den, med flit:** *Preliminärt* är reserverat för tal som fortfarande kan ändras (se *Preliminärt följer bara de skäl som kan ändra talen*), och står det vid varje tal slutar det läsas. Friskrivningen säger något annat – att även ett färdigt tal ska kontrolleras – och behöver därför andra ord. Kristoffers beslut.

**Fram till dess vaktade proven att skärmen och PDF:en sa *samma* sak, aldrig att de sa *rätt* sak.** Agenten visade det med flit: en ändrad konstant gick igenom alla fem proven, eftersom ingen av dem hade något att jämföra mot. **Två kopior som följs åt är fortfarande en enda osanning om de båda är fel.** Det är samma regel som att en lydelse som ska vaktas står i regelfilen.

**Sammanställningens fyra texter har samma källa sedan 2026-11-23**, i `src/lib/sammanstallningens-sidor.ts`, och lydelserna står här av samma skäl som friskrivningens:

> Sida 1 · Grundförbättringar
> Sida 2 · Förbättrande reparationer
> Inga grundförbättringar registrerade.
> Inga förbättrande reparationer registrerade.

**De två rubrikerna vaktades redan** av `underlaget-vantar.test.ts`, som bär dem som egna strängar. **De två tomma raderna vaktades av ingenting** — agenten ändrade raden för sida 1 i konstanten och hela sviten gick igenom. Det är samma hål som friskrivningens, en vecka senare och en våning ned.

**Skärmen och PDF:en delar fler texter än den här.** Uppräknat 2026-11-23: *Sida 1 · Grundförbättringar*, *Sida 2 · Förbättrande reparationer* och de två raderna om att ingenting är registrerat står skrivna i både exportvyn och `pdf.ts`, och inget prov läser dem. **De ska ha samma källa av samma skäl som friskrivningen**, och här är skälet dessutom hennes: paketets hela poäng är att gå från ett tal i sammanställningen till rätt kvitto, och två rubriker som glidit isär bryter just den vägen.

**Landningssidans mening hör inte hit och ska inte slås ihop med den.** *"Appen ger ingen skatterådgivning och ersätter inte Skatteverkets information"* står i `landningssida.ts`, i stycket om vilka vi är, och är skriven för en besökare som ännu inte har ett konto. Den förklarar vad produkten **är**; friskrivningen förklarar vad ett **tal** är. **Den som senare vill harmonisera dem ska läsa det här stycket först** — skillnaden är inte slarv.

**Användarvillkoren nämner också upplysningstjänsten, och det är inte heller en avskrift.** Punkt 3 i `src/innehall/anvandarvillkor.md` hänvisar dit och till skattejurister och redovisningskonsulter. Villkoren är avtalet och förklarar vem som ansvarar för vad; friskrivningen förklarar vad ett **tal** är. Provet för friskrivningens ställen räknar därför villkoren som ett känt undantag, tillagt 2026-12-03.

**Och där en friskrivning ändå behövs står den avskild nederst**, aldrig direkt under ett fälts hjälptext – två dämpade rader under varandra läses som om båda gällde fältet.

**Svarsalternativ är klickbara kort med kort text, inte radioknappar.** "Jag satte in något som inte fanns" och "Jag bytte ut något som fanns". "Ja" och "Nej". Inga underrubriker i korten.

**Det finns inget *Vet inte*.** Ett sådant alternativ lämnar ett projekt i ett tillstånd beräkningen inte kan hantera, och det blir det bekväma svaret på just de frågor som avgör mest. Den som inte vet hoppar över frågan och kommer tillbaka.

Underrubriker gör alternativen till definitioner i stället för svar, och en definition läser alltid fel i det enskilda fallet – "Jag fräschade upp eller lagade något som redan var på plats" är inte något man säger om att måla sitt sovrum. Korta alternativ går att skumma på en sekund.

**Varför frågan ställs ligger bakom en informationsknapp vid frågans rubrik.** En liten cirkel som fälls ut vid klick och förklarar vad svaret får för följd: att nytt räknas som grundförbättring och därför inte faller ut med femårsfönstret, att jämförelsen görs mot tillträdesdagen, att en skada man själv orsakat inte ger avdrag.

**Säg aldrig att grundförbättringar saknar tidsgräns bakåt.** Det gör de inte: den bakre gränsen står i `CLAUDE.md` och exporten nollar rader med just den regeln. Skillnaden mot en reparation är femårsfönstret framåt, inte frånvaron av en gräns bakåt, och det är den skillnaden texten ska säga. Appen sa motsatsen till sin egen export på två skärmar till 2026-10-27.

Hjälptextens lydelse är: *"Räknas som grundförbättring och faller därför inte ut med femårsfönstret."*

**Den står ordagrant här för att den ska gå att vakta.** Filen gav till 2026-10-29 bara innebörden, och lydelsen blev därför kodens egen — utan något test som höll den mot en regel. **En mening som redan varit fel en gång ska inte vara oskyddad andra gången.** Det är samma skäl som gör att exportvyns ruta och fråga 5:s hjälpruta står ordagrant: inte varje text i appen hör hemma i den här filen, men varje text som bär en regel gör det.

**Knappen finns bara vid projektlistans rubrik, inte vid varje fråga.** Stycket ovan beskriver vad den ska göra den dag den byggs per fråga; i dag gör den det på ett ställe. Detsamma gäller *Se exempel*-länken längre ned och svarsalternativet *Vet inte* – de är önskemål, inte byggda.

Klick, aldrig hover. Hover finns inte på telefon, och det är där appen används.

**Skickfrågorna visas bara när åtgärden har en reparationsdel.** Är svaret på fråga 4 att något byttes ut ställs de. Byggde man nytt, ändrade planlösningen eller satte in något som inte fanns är det en ren grundförbättring, och skicket saknar då betydelse. Att ändå fråga gör formuläret längre och får användaren att tro att svaret spelar roll. I hälften av fallen halveras formuläret.

**En "Se exempel"-länk vid frågorna är önskad men inte byggd.** Den skulle öppna konkreta fall: målad vägg som var sliten, nytt kök, lagat hål efter egen tavla, bytt blandare som läckte. Det abstrakta blir begripligt genom exempel, inte genom bättre formuleringar – frågan måste vara generisk och blir därför alltid lite trubbig i det enskilda fallet. Hjälprutorna bär den uppgiften så länge länken saknas.

Motiveringen – fråga 8, "Hur vet du det?" – ligger sist och blockerar aldrig. Den visas bara när `skick_forvarv` är 0, 1 eller 2; se `docs/produktspec.md` avsnitt 4.1.

### Landningssidan

Den som inte är inloggad möter en sida som förklarar produkten, inte ett inloggningskort. Inloggningssidan ligger kvar som den är, på sin egen rutt.

**Sidan skrivs för en främling.** Inte för de första testpersonerna, som ändå vet vad det handlar om, utan för någon som sökt på *får man dra av renovering vid försäljning* och aldrig hört talas om Kvittobo. Den ska ensam svara på vad det här är och varför det spelar roll.

**Löftet är förlusten först, enkelheten som svar.** Att börja i vad man går miste om ger skälet att läsa vidare; att sedan visa hur lite det kostar i möda ger skälet att börja. Omvänd ordning ger en app som låter smidig utan att någon förstår varför de skulle vilja ha den.

**Sidan byggdes om 2026-12-12 efter designförslaget *Startsidan som säljer*, beslutat av Kristoffer.** Färgerna, typsnitten, rubriken och reglerna är desamma. Det som ändrades är ordningen, tonen och att sidan *visar* i stället för att beskriva: en telefon i hjälten där ett kvitto blir en rad, en räknare, tre steg med små skärmar, en tidslinje där kvittot bleknar, och frågor som fälls ut. Riktningen den pushar mot är ett konto och **ett** kvitto, inte en genomgång av allt man gjort.

Texten ovanför vikningen är:

> För dig som äger villa, radhus eller bostadsrätt
>
> **Det du gjort med bostaden sänker skatten när du säljer. Om kvittot finns kvar.**
>
> Nytt kök, omdragen el, ett nytt tak. Sådant får dras av från vinsten, men försäljningen kan ligga tjugo år bort. Kvittobo sparar kvittona åt dig och har underlaget klart den dagen.

**Rubriken står ordagrant kvar och är sidans enda `<h1>`.** Dess andra mening, *Om kvittot finns kvar.*, är understruken med en bred rand i `--sand`. Inte kursiv: appen laddar ingen kursiv Fraunces, och en kursiv som webbläsaren lutar själv ser ut som ett fel.

**Ingressen kortades 2026-12-12.** Till dess löd den: *"Nytt kök, omdragen el, ett tak – sådant får dras av från vinsten den dag bostaden säljs. Men avdraget vilar på att du kan göra utgiften trolig, och försäljningen kan ligga tjugo år bort. Ett kvitto är det enklaste beviset som finns – och det är därför de flesta betalar för mycket i vinstskatt: kvittona är borta."* Förlusten bärs nu av rubriken och räknaren, och beviset av svaret på *Måste jag ha kvar kvittot?*. Raden om vem sidan är för står först, eftersom den svarar på *gäller det här mig?* innan rubriken hunnit läsas.

**Hjältedelen kortades redan 2026-11-10, från 161 ord till omkring 60**: tre feta stycken flyttade då ned till *Så fungerar Kvittobo*, eftersom de sa samma sak en gång till där en främling har minst tålamod. Samma skäl gäller fortfarande.

Knappen och raden under den:

> Spara ditt första kvitto
>
> **Gratis.** Inget kort, ingen bindning. Kontot tar under fem minuter.

**Knappen säger vad man får, inte vad man gör.** Till 2026-12-12 hette den *Skapa konto*. Kontot är ett hinder, kvittot är målet. Den går till `/registrera`, och efter registreringen landar hon på översikten där *Lägg till kvitto* står först, så knappen håller sitt löfte. En pil efter texten, dold för uppläsare.

**Prisraden säger tre saker som är sanna i dag.** *Gratis för alltid* används inte – det är ett löfte om framtiden som ingen behöver ge för att svara på frågan. *Under fem minuter* är kontot och bostaden, de två stegen i registreringen.

Under prisraden tre rader med en bock i `--bg-klart`:

> Fota kvittot, appen läser av belopp, datum och leverantör
>
> Du behöver inte kunna en enda skatteregel
>
> Kvitton och bilder lagras inom EU

**De korta löftena säger *inom EU*, inte *Stockholm* – beslutat av Kristoffer 2026-12-15.** Gäller den här raden, rutan *Lagras inom EU* under *Vem står bakom Kvittobo* och raden nederst i registreringens mörka fält. Till dess stod det *Stockholm* på alla tre. Det var sant, men ett löfte om en stad låser regionen: byter databasen eller filerna till en annan region inom EU blir löftet osant utan att något annat ändrats. **Integritetspolicyn säger fortfarande Stockholm**, eftersom den ska säga var uppgifterna faktiskt ligger och skrivs om den dag de flyttar.

**Ordet är *lagras*, aldrig *ligger*, *stannar* eller *lämnar aldrig EU*.** Avläsningen skickar bilden till Anthropic i USA, adressökningen går till Google och mejlloggarna hos Resend ligger i USA. Det står i integritetspolicyn. Ett kort löfte om att ingenting lämnar EU vore därför osant; att kvitton, bilder och konto lagras inom EU är sant.

**Meningen om beviset lovar inte för mycket.** En tidigare lydelse sa att avdraget *kräver* att du kan visa vad du gjort. Det motsägs av appens egen hållning: fri bevisning gäller, och ett kvitto som saknas är inget fel – det står under *Bilagor*. Att sälja in produkten med ett påstående man tillbakavisar inne i den är ett trovärdighetsfel, inte ett stavfel. Kvittot är det enklaste beviset, inte det enda.

**Och påståendet har en enda lydelsefamilj i hela produkten.** Uppmätt i den driftsatta appen 2026-10-06: förstaskärmen för en ny användare sa fortfarande *"men bara om du kan visa vad de kostade"* – den hårda lydelsen, kvar på den skärm som möts först av den som just skapat ett konto. Två skärmar i samma app svarade alltså olika på samma rättsfråga.

Det som gäller, var det än står: **avdraget vilar på att du kan göra utgiften trolig, och ett kvitto är det enklaste beviset som finns.** Aldrig att det *krävs*, aldrig "bara om". Fri bevisning gäller och ett saknat kvitto är inget fel – det står under *Bilagor*, och en säljande text får inte motsäga en regel appen själv följer.

Förstaskärmens lydelse är därför: *"Renoveringar och förbättringar sänker vinstskatten den dag bostaden säljs, och ett kvitto är det enklaste beviset som finns. Kvitton bleknar och mejl försvinner – lägg in dem medan de finns kvar."*

**Regeln gäller också allt som skrivs utanför appen.** Ett utkast taget från en sidgenerator 2026-10-23 kom tillbaka med *"men bara om du kan visa vad du lagt ut"* – den förbjudna lydelsen, ordagrant, i den första meningen. Den som beställer text av någon annan måste skicka med den här regeln, annars kommer den hårda formen tillbaka varje gång: den låter bättre.

**Inget blankettnamn ovanför vikningen.** Varken K5 eller K6, och inte SKV 2197. Namnet beror på upplåtelseformen och hälften av läsarna skulle få fel – och ingen som inte redan sålt en bostad vet vad någotdera betyder. Sedan 2026-12-12 nämns de inte längre på sidan alls.

**Primärknappen är orange, tvärtemot inloggningssidan**, med *Logga in* som knapp med kant i toppraden. Det är den handling sidan finns för. Bär båda orange försvinner skillnaden och sidan tappar sitt ärende.

**Varje orange knapp på sidan leder till `/registrera`.** De är fyra: hjältens, räknarens, slutbandets och den klistrade på telefon. Aldrig två på samma skärm – hjälten, räknaren och slutet ligger långt från varandra, och den klistrade döljs medan hjältens knapp syns och när slutbandet eller sidfoten gör det. Telefonens ritade *Lägg till kvitto* är en bild av appen, inte en knapp, och är dold för uppläsare.

**Toppraden** har ordmärket – husmärket och *Kvittobo* – till vänster, och menyn och *Logga in* till höger. Menyn är tre ankarlänkar: **Vad är det värt?**, **Så fungerar det**, **Vanliga frågor**.

**Menyns uppgift är att säga att sidan har delar**, inte att vara ett sätt att ta sig fram. Därför är det bara tre, och därför får etiketten vara kortare än rubriken den pekar på — *Vad är det värt?* för räknarens rubrik — så länge den inte går att ta för något annat. Till 2026-12-12 var etiketterna *Så fungerar*, *Reglerna* och *Vanliga frågor*.

**Efter ankarlänkarna står länken *Guider***, till `/guider`, sedan 2026-12-21. Den är en vanlig länk och inte ett ankare, eftersom guiderna är egna sidor. Se *Vägen till guiderna*.

**På telefon står bara ordmärket och `Logga in`.** Toppraden rymmer två saker vid 375 px, och tre länkar till skulle antingen krympa träffytorna under det som går att träffa eller tvinga fram en rad till. Ankarlänkarna visas från surfplattans brytpunkt och uppåt. Det är den enda ytan på landningssidan där telefonen får mindre än den breda skärmen, och skälet är plats, inte prioritet.

### Tre beslut som ändrades 2026-10-23

Alla tre stod tidigare tvärtom i den här filen, och alla tre ändrades av samma skäl: sidan skrivs nu för någon som kommer från en sökmotor och inte för någon som fått länken av Kristoffer.

**Priset nämns nu.** Tidigare stod *ingenting om pris*, med den kända risken att en läsare antar prenumeration och avstår. Åtgärden som den gamla regeln pekade ut var *en rad om affärsmodellen utan siffra*, och det är precis vad som skrivs: **"Gratis att använda. Inget kort, ingen bindning."** Alla tre är sanna i dag. Formuleringen *gratis för alltid* används inte – det är ett löfte om framtiden som ingen behöver ge för att svara på frågan.

**Sidan har en bild.** Tidigare stod *inga bilder*, med skälet att vi saknar egen fotografi och att en köpt bild för in färger utanför paletten. Skälet står kvar och är fortfarande rätt – det är därför bilden visar appen själv. Till 2026-12-12 var den en skärmbild av översikten, sedan dess en telefon ritad i HTML ur appens tokens (se *Telefonen i hjälten*). Inga stockbilder och ingen genererad stämning. **Regeln gäller också guiderna**, vars bilder är ritade (se *Guiderna*).

**Sidan fortsätter under vikningen.** Tidigare stod *en skärm, ingen scrollsaga*, med skälet att det inte finns något att styrka ännu och att en tom marknadsföringsstruktur syns. Skälet står kvar: det som läggs till är **reglerna**, inte kundcitat, logotyper eller stjärnbetyg. Substans är inte samma sak som struktur, och det är substansen en främling kom för.

### Vad som står under vikningen

I den här ordningen, var och en på ett eget band. **Varje avsnitt har en `<h2>` skriven som en sökfras**, och sidan har exakt ett `<h1>` – rubriken ovanför vikningen.

**Sökfrasen är `<h2>`, den säljande raden är det inte.** Beslutat av Kristoffer 2026-12-12. Förslaget hade en liten orange överrubrik och en stor säljande rad som rubrik. För sökmotorn är det rubrikerna som säger vad sidan handlar om, så det är sökfrasen som får vara `<h2>`, ställd som den lilla överrubriken: `font-granssnitt`, versaler, `--accent` (på ett mörkt band `--sand`). Den stora raden är ett vanligt stycke i Fraunces. Där sökfrasen själv är den stora raden – reglerna, frågorna och slutet – är `<h2>` stor, och en eventuell liten rad ovanför den är ett stycke.

**Ordningen ändrades 2026-11-10, och reglerna flyttade ned.** Den första riktiga användaren sa att sidan blir *"väldigt faktatung i början"*. Uppmätt på telefon samma dag: direkt efter hjältedelen låg 853 px skatteregler, innan ett enda ord om vad appen gör. **Det konkreta kommer först, reglerna sedan** – sedan 2026-12-12 med räknaren allra först, eftersom den säger vad det hela är värt. Skälet att reglerna står på sidan alls är oförändrat – det är dem en främling kom för – men de är inte det första man läser.

**Varje avsnitts text står i citatet under dess rubrik, i den ordning den står på sidan.** Små skärmar och dekorationer som är dolda för uppläsare hör inte dit. Exempel som står som små etiketter skrivs på en rad, åtskilda av ` · `.

**1. Vad är avdraget för renoveringar värt?**

> Varje hundralapp i förbättringar kan sänka vinstskatten med upp till 22 kronor
>
> Vinsten när du säljer en bostad beskattas med 22 procent. Det du lagt på att göra bostaden bättre dras av från vinsten. Dra i reglaget och se vad som står på spel.
>
> Ungefär vad har du lagt på bostaden sedan du köpte den?
>
> Målat om · Nytt badrum · Kök och badrum · Totalrenovering
>
> Kan sänka vinstskatten med upp till
>
> Om kvittona finns kvar, och om det som gjorts räknas som förbättring.
>
> Börja spara kvitton
>
> Räkneexemplet förutsätter att bostaden säljs med vinst och att hela beloppet räknas som förbättringsutgift. Ett ROT-avdrag du fått räknas av, och reparationer räknas bara under försäljningsåret och de fem kalenderåren närmast före. Det är ett räkneexempel, inte skatterådgivning.

**Räknaren** är ett reglage från 0 till 1,5 miljoner kronor i steg om 10 000, förvalt på 300 000, och fyra snabbval: *Målat om* 60 000, *Nytt badrum* 150 000, *Kök och badrum* 300 000 och *Totalrenovering* 700 000. Utfallet är beloppet gånger 22 procent – med steg om 10 000 kr alltid ett jämnt antal hundralappar – på ett mörkt kort till höger om reglaget från 1024 px (`lg:`), och under det på smalare skärmar. **Till 2026-12-13 stod korten bredvid varandra från 768 px**, och vid 768 sträcktes det mörka kortet till reglagets höjd med ett stort tomrum. Beloppen är exempel, inte uppgifter om någons bostad. Utan JavaScript står det förvalda beloppet och dess utfall som text.

**22 procent är vinstskatten på en privatbostad:** 30 procent på 22/30 av vinsten (se *Förlustens och vinstens del* i `CLAUDE.md`). Varje krona som dras av från vinsten sänker alltså skatten med 22 öre. Vid en förlust är det mindre, och därför står det *upp till*, också i den stora raden. Förslaget hade *sänker vinstskatten med 22 kronor*, utan *upp till*.

**Villkoren står direkt under räknaren, och det räcker som friskrivning på startsidan.** Beslutat av Kristoffer 2026-12-12. Hon läser talet och dess villkor i samma blick, inte i en fotnot längst ned. Se *Förstaskärmen för en ny användare* för varför räknaren är tillåten.

**2. Så fungerar Kvittobo**

> Tio sekunder nu. Ett färdigt underlag när du säljer.
>
> Fota kvittot när du har det i handen
>
> Appen läser av belopp, datum och leverantör. Fakturor i mejlen laddar du upp som de är.
>
> Skriv vad det gällde medan du minns
>
> En mening räcker. Den är enkel i dag och omöjlig om åtta år.
>
> Underlaget är klart den dag du säljer
>
> Köpet, försäljningen och alla kvitton i en fil. Vill du ha ett deklarationsförslag kan du få det också.

**Tre steg i varsitt kort, med en liten skärm i appens eget formspråk under texten**: ett avläst kvitto, inmatningens fråga *Vad gällde det?* med ett ifyllt svar, och en rad med summan av kvitton och fakturor och *Klart att ladda ner*. **En spalt upp till 1024 px och tre i bredd därifrån**; vid 768 px blev tre kort 226 px breda, rubrikerna fyra rader och knappen i den lilla skärmen fem, uppmätt 2026-12-12. **Ett belopp i en liten skärm bryts aldrig**, inte heller mellan talet och *kr*. Stegens nummer står i en rund bricka i `--sand`. Till 2026-12-12 var avsnittet fyra punkter i en numrerad lista.

**3. Varför kvitton på renovering försvinner**

> Kvittot ska finnas den dag du säljer. Det är ofta långt dit.
>
> I dag
>
> Badrummet blir klart. Kvittot ligger på diskbänken.
>
> Om 4 år
>
> Fakturan låg i en mejlkorg du inte längre använder.
>
> Om 9 år
>
> Termopappret i lådan har bleknat.
>
> Om 15 år
>
> Ni säljer. Ingen minns vilket år badrummet gjordes, eller vad det kostade.
>
> Det enklaste beviset är det du sparar i dag.

**En tidslinje på ett mörkt band**, `--text-primar` som yta. Under varje steg samma kvittoremsa, som bleknar steg för steg tills den knappt syns. Det är sidans starkaste argument, och till 2026-12-12 stod det som ett stycke brödtext. Vågrätt från surfplattans bredd, lodrätt på telefon.

**4. Vad räknas som förbättringsutgift?**

> Reglerna, kort
>
> Grundförbättringar räknas alltid
>
> Att bygga nytt, bygga till, bygga om eller sätta in något som inte fanns.
>
> Ny altan · Tillbyggnad · Ändrad planlösning · Diskmaskin där ingen fanns
>
> Reparationer räknas i fem år
>
> Försäljningsåret och de fem kalenderåren närmast före, och bara det som gjort bostaden bättre än när du köpte den.
>
> Ommålning · Nya tapeter · Byte av golv
>
> Minst 5 000 kr per kalenderår
>
> Gränsen gäller bostaden som helhet, inte varje enskild åtgärd.
>
> Materialet räknas, inte ditt arbete
>
> Material och hyrda maskiner, men aldrig dina egna timmar.

**Fyra kort, två i bredd från surfplattans bredd.** Exemplen står som små etiketter under kortets text.

**Inget exempel får vara ett gränsfall.** Förslaget hade *Värmepump* bland grundförbättringarna, och den byttes mot *Ändrad planlösning*: en värmepump som ersätter en äldre värmekälla är ofta underhåll (se *Teknisk utveckling är inte bättre kvalitet* i `CLAUDE.md`), och ett exempel läses som ett löfte.

**Kortet om K5, K6 och ROT utgick 2026-12-12.** Blanketterna nämns inte längre på sidan, och ROT-avdraget står i räknarens villkor. Förslagets fjärde kort slutade med *"Då är kvittona allt du har."*, som svaret på *Räknas det jag gjort själv?* redan säger, och skrevs därför om enligt regeln nedan.

**Kortet säger regeln kort, frågesvaret säger den helt.** De fyra korten var tidigare 115 ord och är nu 64. Tre meningar togs bort, och alla tre av samma skäl: de stod redan ordagrant eller nästan ordagrant i ett av de sju svaren, där de måste stå eftersom varje svar ska gå att läsa ensamt. Kortet har ingen sådan plikt – det ska gå att ögna.

- *"Det finns ingen tidsgräns framåt – en ombyggnad från 2004 räknas lika fullt vid en försäljning i dag"* stod ordagrant i *Hur långt tillbaka i tiden räknas det?*
- Reparationskortets mening stod med 27 ord nästan ordagrant i *Vilka renoveringar får jag dra av?*
- *"Ett år räknas bara om utgifterna det året är minst 5 000 kr"* upprepade kortets egen ledmening

**Regeln framåt: samma mening står inte ordagrant både på ett kort och i ett svar.** Står den på båda ställena är det svaret som behåller den. Den som kortar ett svar för att det upprepar ett kort har gjort fel åt andra hållet.

**Men regeln gäller förklaringar, inte definitioner** — skärpt 2026-11-10, efter att agenten hittade ett fall som den första lydelsen förbjöd av misstag. Uppräkningen *"att bygga nytt, bygga till, bygga om eller sätta in något som inte fanns"* står på grundförbättringskortet och ordagrant som inskott i svaret på *Vilka renoveringar får jag dra av?*. **Det överlappet ska vara kvar.** Uppräkningen *är* definitionen av en grundförbättring; stryks den ur kortet står kortet kvar med en ledmening och ingenting som säger vad ordet betyder, och stryks den ur svaret kan svaret inte längre läsas ensamt. Ett begrepp får återkomma ordagrant, på samma sätt som en ordlista och ett kapitel använder samma term.

Det som inte får stå på båda ställena är **samma utläggning**: ett exempel, en följd eller en fullständig regelmening skriven en gång till. De tre meningar som togs bort var alla av det slaget — 2004-exemplet, femårsregelns fulla lydelse, och en ledmening upprepad i sin egen brödtext.

**Testet vaktar bara en del av regeln, och det ska stå här.** `tester/landningssida-kort-och-svar.test.ts` jämför hela meningar, avgränsade av skiljetecken, från fem ord och uppåt, utan hänsyn till versaler och blanksteg. Det ser därför **inte** en mening som delats av ett tankstreck, och inte en mening som är nästan men inte exakt lika. Två av de tre meningar som föranledde regeln hade alltså gått igenom testet.

Att låta testet räkna tankstreck som meningsgräns prövades och förkastades: då faller det på uppräkningen ovan, som ska vara kvar. **En grön körning betyder här att ingen hel mening dubblerats, ingenting mer.** Resten av regeln vaktas av den som läser, och det är därför den står skriven.

**5. Vem står bakom Kvittobo**

> Byggt av några som själva tappat bort kvitton
>
> Kvittobo byggs av några få personer som själva tappat bort kvitton på sådant de gjort hemma. Appen ger ingen skatterådgivning och ersätter inte Skatteverkets information – den hjälper dig att ha underlaget i ordning.
>
> Gratis
>
> Inget kort, ingen bindning.
>
> Lagras inom EU
>
> Kvitton, bilder och konto lagras inom EU.
>
> Dina uppgifter
>
> Säljs aldrig vidare. Du kan be om att kontot raderas.
>
> Inga annonser
>
> Ingen reklam i appen, och inget som säljs på dina kvitton.

**Den stora raden säger *några*, inte *någon*.** Förslaget hade *Byggt av någon som själv tappat bort kvitton*, och stycket under säger *några få personer*. Två meningar i samma band får inte svara olika på vem som bygger.

**Stycket står som förut, också friskrivningen, utom meningen om privatpersonen.** Förslagets kortare text – *"Bakom Kvittobo står en privatperson … ingen säljer dina uppgifter vidare"* – tappade meningen om skatterådgivning. Skälen till lydelsen står under *Vem står bakom* nedan.

**Fyra trygghetsrutor**, fyra i bredd från surfplattans bredd. De svarar på *vad är haken?* innan någon frågar. **Att tjänsten drivs av en privatperson står inte på landningssidan alls**, varken här eller i sidfoten. Beslutat av Kristoffer 2026-12-12. Det står i integritetspolicyn och användarvillkoren, där det säger vem som ansvarar för uppgifterna.

**6. Vanliga frågor om avdrag vid bostadsförsäljning**

**Sju frågor, var och en ett `<details>` som fälls ut.** Beslutat av Kristoffer 2026-12-12. Frågan står i `<summary>` som en `<h3>`, med ett plustecken i en rund ram till höger som vrids till ett kryss när frågan är öppen. Svaren står under *De sju svaren* nedan, ordagrant, och den strukturerade datan är densamma. Alla är stängda när sidan laddas. Svaren står i HTML även när de är stängda, så sökmotorn läser dem.

Frågorna skiljs åt av en tunn linje i `--linje`. Avsnittet står i textens mått, inte i sidans bredd.

**Frågorna kan få en egen sida, men inte ännu.** Övervägt 2026-11-10 och uppskjutet med avsikt: de sju svaren tog då 1 463 px på telefon, så en egen rutt skulle ha kortat startsidan rejält – sedan de blev fällbara är det skälet mindre. Domänen är ny, och vi vet ännu inte om sidan får visningar på frågeorden alls. **Att dela en ny domäns tyngd på två sidor innan mätningen säger vilken som drar är att gissa.** Beslutet tas om när Search Console har siffror, i god tid före deklarationssäsongen.

**7. Guider om avdrag vid bostadsförsäljning**

> Reglerna, en fråga i taget
>
> Korta guider om vad du får dra av när du säljer. Kontrollerade mot Skatteverket.
>
> Alla guider

**Ett band med guidekorten**, sedan 2026-12-21. Sökfrasen är `<h2>` som liten överrubrik, och *Reglerna, en fråga i taget* är den stora raden. Mellan ingressen och *Alla guider* står ett guidekort per guide (se *Guiderna*), under varandra på telefon och tre i rad från `md:`. *Alla guider* är en understruken textlänk till `/guider`. Se *Vägen till guiderna*.

**8. Börja med nästa kvitto**

> Inte alla gamla. Bara nästa. Resten kan du lägga in när du har tid.
>
> Spara ditt första kvitto
>
> **Gratis.** Inget kort, ingen bindning.

**Ett mörkt band, centrerat.** Det ber om en sak, inte om en vana: nästa kvitto, inte alla de gamla. Länken till integritetspolicyn flyttade 2026-12-12 till sidfoten.

**Sidfoten** står på sidans bakgrund: *© 2026 Kvittobo* till vänster, och *Guider*, *Integritetspolicy*, *Användarvillkor* och *Logga in* som understrukna länkar till höger. *Guider* kom till 2026-12-21.

**Den klistrade knappen på telefon:**

> **Gratis att börja** Inget kort, ingen bindning
>
> Spara kvitto

**Den syns bara under surfplattans bredd, och bara när hjältens knapp har rullat ut ur bilden.** Den döljs igen när slutbandet eller sidfoten syns, eftersom de har en egen knapp. Ett avlångt fält längst ned, 12 px från kanterna, på `--yta-upphojd` med kant i `--linje`: texten till vänster och en mindre orange knapp till höger. Medan den är dold är den dold också för uppläsare och tangentbord. Beslutat av Kristoffer 2026-12-12.

### Sidans sektioner ska synas som sektioner

**Uppmätt i produktionen 2026-10-24:** alla sex avsnitten under vikningen hade genomskinlig bakgrund och exakt 72 px mellan sig. Sidan läste därför som ett enda långt dokument i en spalt, inte som en sida med delar. En tunn linje mellan dem prövades och räckte inte: Kristoffer läste sidan 2026-11-10 och sa att den fortfarande var rörig, *"tydligare sektioner så man förstår att inte allt hänger samman"*. **Avsnitten har sedan dess varsitt band i fullbredd**, och sedan 2026-12-12 är banden tre ytor: `--yta-upphojd`, sidans bakgrund och mörkt, `--text-primar`.

**Ordningen är:** räknaren upphöjd, *Så fungerar Kvittobo* på bakgrunden, tidslinjen mörk, reglerna upphöjda, *Vem står bakom* på bakgrunden, frågorna upphöjda, guiderna på bakgrunden och slutet mörkt. Hjältedelen ligger på sidans bakgrund. **Två ytor som möts är aldrig samma**, och därför behövs ingen linje någonstans. Två avgränsningar på samma ställe läser som en ram, inte som en gräns.

**Det mörka bandet är två avsnitt, inte ett tema.** Appen har inget mörkt läge, och det här är inte ett: det är en yta för de två ställen sidan vill att läsaren stannar – varför det är bråttom, och vad hon ska göra. Text på det mörka bandet är `--yta-bas`, rubriker `--yta-upphojd`, brödtext `--linje` och överrubriken `--sand`. Ingen ny färg.

**Och ett kort tar alltid motsatt yta mot sitt band.** Regelkorten står på sidans bakgrund på ett upphöjt band, stegen och trygghetsrutorna upphöjda på bakgrunden, räknarens reglage på bakgrunden på ett upphöjt band. Hamnar ett kort på ett band av samma yta försvinner det in i det. Regeln gäller generellt, så att ordningen kan ändras utan att någon behöver minnas undantaget.

**Banden har sidans bredd, 1152 px, och brödtexten sin egen.** 680 px är textens mått: en ingress, ett stycke eller en överrubrik i `font-granssnitt` blir aldrig bredare än så, och frågorna och slutet står helt i den bredden. De stora raderna i Fraunces är rubriker och inte brödtext; de bryts jämnt (`text-wrap: balance`) och får ta sidans bredd. Det är korten, tidslinjen och räknaren som tar sidans bredd. 1115 px brödtext blir omkring 140 tecken per rad, ungefär dubbelt så mycket som går att läsa bekvämt.

**Spalterna är centrerade i sidan.** Uppmätt 2026-10-24 vid 1440 px: sektioner på 680 px som låg kvar vid hjältetextens vänsterkant lämnade 598 px tomt till höger, och sidan tappade sin högra halva så fort hjältedelen tog slut.

**Luften är inte lika på båda sidor om en rubrik.** Mer utrymme ovanför än under, så att rubriken binder nedåt till sitt innehåll i stället för att sväva mellan två avsnitt.

### Telefonen i hjälten

**En telefon ritad i HTML och CSS ur appens egna tokens, inte en skärmbild.** Beslutat av Kristoffer 2026-12-12. Den ersätter skärmbilden av översikten, som dessutom visade *Totalt inlagt* efter att rutan bytt namn. En skärmbild åldras varje gång appen ändras; en ritad telefon skrivs om på samma ställe som texten.

**Den visar översikten som den ser ut i appen:** adressen och *Översikt* överst, rutorna *Utgifter totalt* och *Antal kvitton*, knappen *Lägg till kvitto* och kortet *Senaste kvitton* med fyra rader. Raderna är appens kvittorader: titeln, leverantören, *… kr räknas med* och kvittots summa. På två av dem är talet lägre än summan, och det är de raderna som visar att appen räknar och inte bara lagrar. Etiketterna är appens egna, ordagrant; byter en etikett namn i appen byts den här också.

**Rörelsen:** ett kvitto glider in över telefonen, en linje i `--accent-ljus` läser av det uppifrån och ned, ett kort med *Avläst på 10 sekunder* och belopp, datum och leverantör tonar fram, och kvittot krymper ned i listan, där det står överst som en ny rad. Nio sekunder, och sedan om. Det svarar på *vad är det här?* utan text.

**Ingen rörelse för den som valt reducerad rörelse.** Då står kvittot stilla, snett över telefonens övre hörn, kortet med avläsningen syns och raden står redan i listan: samma bild, frusen.

**Telefonen är dold för uppläsare.** Allt den säger står i text bredvid den: knappen, prisraden och de tre raderna med bockar.

**Innehållet är påhittat, och det syns.** Adressen är `Kvarnvägen 12 B`, samma text som adressfältets platshållare: ingen verklig bostad, varken Kristoffers eller någon annans. Beloppen är rimliga för en bostad, inte hämtade ur någons kvitton.

**Kvittot och avläsningen sitter fast i telefonen, inte i spalten, och täcker aldrig appens innehåll.** Beslutat av Kristoffer 2026-12-13. Kvittot står snett över telefonens övre högra hörn och avläsningen hänger under dess nedre vänstra hörn. De får täcka telefonens ram, och kvittot telefonens översta rad med adressen, men aldrig rutorna, knappen eller kvittoraderna, och aldrig gå utanför fönstret. **Under 640 px visas inte kvittot alls**: telefonen är lika bred som spalten, och det finns ingen plats bredvid den. Rörelsen står kvar i den nya raden och i avläsningen.

**Till 2026-12-13 satt de i spaltens kanter.** Uppmätt i Chrome mot produktionen 2026-12-12: på telefon täckte kvittot *Antal kvitton* och *Lägg till kvitto*, och avläsningen kvittoraderna; mellan 640 och 1023 px hamnade kvittot vid fönstrets högra kant, långt från telefonen, och avläsningen sköts 7 px utanför vänsterkanten; vid 1024 täckte båda telefonens innehåll. `tester/landningssida-layout.test.ts` mäter det i sex bredder.

**På en telefon ligger den under knappen.** Aldrig över. Då kan den aldrig knuffa knappen nedanför de 700 pixlarna. **På en bred skärm står texten till vänster och telefonen till höger**, på en mjuk fläck i `--sand`.

**Delningsbilden är kvar som den är.** `/delningsbild-landningssida.jpg` är en egen fil och byts inte med telefonen. Skärmbilden `public/hero-920x780.jpg` ligger kvar som källa till delningsbilden i `scripts/skapa-ikoner.mjs`, men visas inte längre på sidan och är inte längre framsläppt i `robots.txt`.

### De sju svaren

De är sidans tyngsta innehåll. En språkmodell som får frågan *"vilka renoveringar får man dra av"* citerar ett sådant här svar om det är fristående och korrekt – därför ska varje svar gå att läsa ur sitt sammanhang utan att bli fel.

> **Vilka renoveringar får jag dra av?**
> Grundförbättringar – att bygga nytt, bygga till, bygga om eller sätta in något som inte fanns – räknas alltid. Reparationer och underhåll räknas bara om de gjorts under försäljningsåret eller de fem kalenderåren närmast före, och bara till den del bostaden blivit bättre än när du köpte den.
>
> **Hur långt tillbaka i tiden räknas det?**
> Grundförbättringar har ingen tidsgräns framåt. En ombyggnad från 2004 räknas lika fullt vid en försäljning i dag. Förbättrande reparationer räknas bara under försäljningsåret och de fem kalenderåren närmast före.
>
> **Måste jag ha kvar kvittot?**
> Kvittot är det enklaste beviset, inte det enda. Foton före och efter, bygglov, kontoutdrag och lånehandlingar räknas också. Men ju längre tiden går desto svårare blir det att visa något alls, och det är därför det är värt att spara kvittot medan du har det.
>
> **Vad händer om jag gjort om samma sak två gånger?**
> Har samma del av bostaden reparerats eller bytts flera gånger får bara den senaste utgiften dras av. Det som gjorde bostaden bättre än förut räknas ändå.
>
> **Vi är två som äger bostaden – vem får dra av vad?**
> Utgifterna fördelas normalt efter ägarandel, även om den ena betalat mer. Äger ni hälften var räknar ni alltså med halva summan var. Det finns undantag. Vill ni fördela på annat sätt, fråga Skatteverket.
>
> **Räknas det jag gjort själv?**
> Ditt eget arbete får du inte dra av. Materialet får du, och hyrde du en maskin för jobbet räknas hyran också. Gör du jobbet själv finns ingen hantverkarfaktura som minns åt dig – då är kvittona allt du har.
>
> **Vad kostar Kvittobo?**
> Ingenting. Gratis att använda, inget kort, ingen bindning.

**Svaret om eget arbete vänder en besvikelse till ett skäl.** Den som renoverar själv får höra att helgerna inte är värda något – vilket är sant – och i samma andetag att hon är den som har minst kvar att visa om tio år. Det är hennes starkaste skäl att använda appen, och det är gratis att säga.

**Svaret om två ägare kom från en testare** som frågade om den som lagt 100 000 drar av mer än den som lagt 50 000. Svaret är nej, och frågan kommer att ställas igen.

### Vem står bakom

> Kvittobo byggs av några få personer som själva tappat bort kvitton på sådant de gjort hemma. Appen ger ingen skatterådgivning och ersätter inte Skatteverkets information – den hjälper dig att ha underlaget i ordning.

**Meningen *"Bakom tjänsten står en privatperson, inte ett bolag."* är struken, beslutat av Kristoffer 2026-12-12.** Landningssidan säger vem som bygger, inte vem som ansvarar för uppgifterna; det senare står i integritetspolicyn, som säger att *"Kvittobo drivs i dag av en privatperson, inte av ett bolag"*. Stycket säger *några få personer* och inget om ett bolag, så de två motsäger inte varandra. Meningen om skatterådgivning står kvar och är landningssidans friskrivning, tillsammans med fotnoten under räknaren.

### Bilden

**Sedan 2026-12-12 en ritad telefon**, se *Telefonen i hjälten*. Till dess var bilden en skärmbild av översikten i en webbläsarram, tagen vid 920 × 780 px med verkliga men valda poster.

**Två regler från skärmbilden gäller fortfarande, för varje bild av appen i marknadsföring.** Att välja vilka poster som syns är vad varje produkt gör med sitt demokonto; att låtsas att en bild är en skärmbild när den inte är det görs inte. Och adressen ska vara **uppenbart påhittad, inte bara okänd**: en adress hämtad ur en adressökning är någons hem även om vi inte vet vems. Demobostaden heter därför `Kvarnvägen 12 B`, samma text som adressfältets egen platshållare.

### Sidans metadata

**Titel:** *Dra av renovering vid försäljning – Kvittobo*. Under 60 tecken, och skriven som det någon söker på.

**Beskrivning:** *Förbättringar sänker vinstskatten när du säljer bostaden – om kvittot finns kvar. Kvittobo sparar dem tills dagen kommer.* Under 155 tecken.

**Strukturerad data:** `FAQPage` för de sju frågorna och `WebSite` för sajten. Svaren i den strukturerade datan ska vara ordagrant samma text som på sidan.

**Delningsbild:** `/delningsbild-landningssida.jpg`, 1200 × 630, tagen ur den gamla hjältebilden. Den är kvar som den är sedan telefonen ersatte skärmbilden 2026-12-12.

`lang="sv"`. All text som riktig text i HTML – ingenting som bara finns i en bild, ingenting som bara renderas efter att JavaScript kört. Räknarens förvalda belopp och utfall står också i HTML.

### Vägen till guiderna

**Startsidan har fyra ingångar till guiderna**, beslutat av Kristoffer 2026-12-21. På telefonen syns inte menyn, så bandet och länkarna i vanliga frågor bär det mesta där. Länkarna i menyn och sidfoten hjälper också sökmotorerna att hitta guiderna.

**1. Ett eget band, avsnitt 7,** med guidekorten och länken *Alla guider*. Lydelsen står under avsnitt 7 ovan.

**Bandet står efter *Vanliga frågor*, inte före.** Designförslaget lade det före, på sidans bakgrund. Men *Vem står bakom* står redan på bakgrunden direkt före frågorna, och två ytor som möts får aldrig vara samma. Efter frågorna möter det de upphöjda frågorna och det mörka slutet, och ingen annan yta behöver ändras. Det passar också läsningen: den som läst ett svar och vill veta mer har guiderna direkt under.

**2. Länkar under svaren i *Vanliga frågor*.** Svaren står kvar som de är, också i den strukturerade datan. Under ett svar som har en guide står en understruken textlänk till den, utanför svarets stycke:

- *Vilka renoveringar får jag dra av?* → *Läs guiden om förbättringsutgifter*
- *Hur långt tillbaka i tiden räknas det?* → *Läs guiden om reparationer och underhåll*
- *Måste jag ha kvar kvittot?* → *Läs guiden om kvitton som saknas*

**3. Sidfoten** har *Guider* först (se *Sidfoten* ovan).

**4. Menyn** har *Guider* sist, efter de tre ankarlänkarna (se *Toppraden* ovan).

### Landningssidans luft

**Avsikten först, eftersom talet nedan är ett ombud för den:** läsaren ska aldrig möta en stopp-punkt som inte är knappen. Sidans ärende är förlusten först och enkelheten som svar – att knappen syns hjälper ingen som inte läst styckena. Det som förstör sidan är därför inte att man måste rulla, utan att den ser färdig ut innan den är slut.

**Hela primärknappen ska ligga inom de första 700 px vid 390 px bredd.** Underkanten, inte överkanten. En knapp vars övre hälft syns och vars nedre är avskuren läser ändå som att det inte finns någon knapp.

Skälet till just 700: på en telefon som är 844 px hög lämnar webbläsarens egna rader omkring så mycket synlig yta.

**På kortare skärmar går kravet inte att uppfylla, och ska inte försökas.** Uppmätt 2026-10-02: innehållet är 678 px från toppen till knappens underkant, medan en iPhone SE visar omkring 550 px under webbläsarens rader. Att vinna de 130 pixlarna skulle kräva att text ströks, och texten är sidans ärende.

Där gäller avsikten i stället: **vikningen ska falla mitt i ett stycke, aldrig efter det sista.** En sida som skärs mitt i en mening fortsätter uppenbart; en sida som skärs efter ett avslutat stycke ser ut att vara hela sidan, och då är knappen inte svår att nå – den finns inte.

**Mätningarna, i ordning.** 2026-09-29: "Skapa konto" låg 756 px ner på en sida som var 912 px hög – ingen knapp syntes alls. Efter att luften drogs ihop, 2026-10-02: överkanten 672 px, underkanten 722 px. Överkanten klarar gränsen, underkanten missar med 10 px.

**Sidan var vertikalt centrerad, och det var orsaken.** Knappens läge berodde därför på fönstrets höjd – uppmätt 672 px i ett 844 px högt fönster och 660 px i ett 700 px högt. En sida vars enda uppgift är att få någon till knappen ska ligga mot överkanten med avsiktliga avstånd, så att geometrin är densamma på varje telefon.

**Sikta på 680 px eller mindre, inte 699.** En regel som klaras med en pixel går sönder nästa gång ett ord läggs till.

**Och hela primärknappen ska synas utan att rulla vid 1280 × 800 synlig yta.** Talet 800 är den synliga ytan, inte skärmen – ungefär en skärm på 1440 × 900 efter webbläsarens egna rader. Rubriken är den variabel som får ge vika: en rubrik som kostar knappen har tagit betalt för energi med sidans enda ärende. Uppmätt 2026-10-24: en rubrik på 54 px i en smal spalt flyttade knappen under vikningen på en vanlig laptop.

**Rubriken växer med bredden.** 32 px på telefon, 40 px från `sm:` och 48 px från `xl:`. **Till 2026-12-13 var steget till 48 px vid `lg:`**, där hjälten delas i två spalter: vid 1024 px bröts rubriken då på fem rader med *finns kvar.* ensamt sist, uppmätt i Chrome mot produktionen 2026-12-12. Beslutat av Kristoffer 2026-12-13. Ett nytt typsnittssteg är tillåtet, och bara här: landningssidans rubrik är den enda rubrik i produkten som har en display-uppgift.

**Uppmätt 2026-12-12 i Chrome, med appens byggda CSS och typsnitt, som `tester/landningssida-layout.test.ts` mäter:** knappen ligger på 433–485 px vid 390 × 844 och på 498–550 px vid 1280 × 800, alltså 215 respektive 250 px under gränsen. Måttet är knappens `getBoundingClientRect()` plus sidans rullning, efter att typsnitten laddats, i en sida renderad på servern utan JavaScript. De tidigare mätningarna – 628–678 px 2026-10-02 och 310–360 px efter att hjältedelen kortades 2026-11-10 – gällde en hjälte med skärmbild och utan raden om vem sidan är för.

**Rör någon texten på den här sidan ska läget mätas om** – en stor marginal är inte samma sak som ingen gräns.

**Budgeten gäller allt som ligger ovanför knappen.** Ingenting får hamna mellan toppraden och knappen utom raden om vem sidan är för, rubriken och ingressen – varken telefonen, prisraden eller någon `<h2>`. **Mät om vid varje ändring av hjältedelen.**

**Regeln hör hit, inte i en prompt.** Den mättes 2026-09-29 och specificerades bara i den omgångens prompt. Tre dagar senare hänvisade `vad-som-aterstar`-arbetet till ett avsnitt i den här filen som aldrig skrevs, och agenten stannade med rätta: den vägrade rätta mot ett krav som inte fanns dokumenterat. En uppmätt regel som bara står i en prompt upphör att finnas när omgången är klar.

### Ikoner, delning och metadata

**Appen saknade ikon helt fram till 2026-10-23.** Uppmätt den morgonen: `/favicon.ico` svarade 404, det fanns ingen `<link rel="icon">`, ingen apple-touch-icon och inget manifest. En flik visade webbläsarens tomma standardikon, och den som sparade sidan på sin hemskärm fick en vit ruta. Det är inte ett skönhetsfel — en app man öppnar två gånger om året är en app man letar efter bland sina flikar. Ikonerna och manifestet byggdes samma dag; reglerna nedan är det som gäller för dem.

**Ikonen är husmärket på appens egen bakgrund.** Källan är `/kvittobo-logo.png`, som är 384 × 410 px och alltså inte kvadratisk. Märket centreras på en kvadrat i `--yta-bas` i stället för att sträckas. Formen får inte beskäras.

**Ingen bild får vara större än den visas.** Samma logotypfil är 199 kB och renderas som 22 × 24 px i toppraden. Det är tvåhundra kilobyte på varje sidvisning för ett märke på tjugotvå pixlar, och det kostar på en telefon med dålig täckning — vilket är precis den situation någon fotograferar ett kvitto i.

**Varje publik sida har en titel och en beskrivning skriven för ett sökresultat**, inte för en flik. Titeln under 60 tecken, beskrivningen under 155.

**Och varje publik sida har en delningsbild.** Utan `og:image` blir förhandsvisningen i ett sms eller en chatt en tom ruta, vilket läser som en trasig länk. Formatet är 1200 × 630.

**En inbjudningslänk är gjord för att skickas vidare.** Den går från en person till en annan, ofta i en chatt som fler kan se, och den kan vidarebefordras i flera led. Därför får dess förhandsvisning inte innehålla bostadens adress, inte den inbjudnas e-postadress, och inte vem som bjudit in. Där står `Kvittobo` och ingenting mer.

**Det är samma regel som adressen i URL:en**, beslutad 2026-10-21, tillämpad på det som webbläsaren och chattappen visar i stället för på det som står i adressraden. En personuppgift som läcker i en förhandsvisning läcker lika mycket som en som läcker i en länk, och den syns dessutom för fler.

**Ingen sida som går att nå utan inloggning får bära användarens innehåll i sin metadata.** Varken i titeln, i beskrivningen eller i delningsbilden.


**Rotlayoutens titelmall gäller inte sidan på `/`.** Next tillämpar mallen bara på sidor i segmenten under layouten, inte på den som delar segment med den. Uppmätt 2026-10-23: den inloggade översiktens flik hade därför alltid hetat bara *Översikt*, utan tjänstens namn, och landningssidans titel saknade samma tillägg. Båda sätts nu med `absolute` och skriver ut namnet själva.

**Och en bildfil i `src/app` vinner över sidans egen metadata.** Rotens delningsbild låg där, och eftersom landningssidan delar segment med roten kunde den aldrig få en egen. Filen ligger nu i `public/` i stället. Båda felen är av samma slag: ramverket tog tyst över, och ingenting i testerna sa ifrån — det var mätningen av den renderade sidan som hittade dem.

### Guiderna

**Guiderna är publika sidor under `/guider`, en fråga per sida, beslutat av Kristoffer 2026-12-21.** De är skrivna för att synas i sökresultat och i AI-tjänsters svar, och för att kunna länkas till från forum och annonser. Texten står i `src/innehall/guider.ts`. Talen i den hämtas ur regelparametrarna, skickskalan och vinstskatten och skrivs aldrig av.

**Guiderna har startsidans topprad och sidfot**, inte appens, beslutat av Kristoffer 2026-12-21. Toppraden har ordmärket till vänster och *Guider* och *Logga in* till höger; *Guider* syns från surfplattans brytpunkt, som startsidans meny. Sidfoten har samma länkar som startsidans. Guiderna är en del av sajten, inte av appen, och ska se ut så.

**Guiderna är breda på en stor skärm, och läses som en artikel**, beslutat samma dag. Sidan har startsidans bredd, 1152 px. Rubriken, det korta svaret, regelbilden och faktan står i 760 px, bilden i högst 920 och brödtexten i 680. Från `lg:` står innehållslistan i en egen spalt till vänster om avsnitten och följer med när man skrollar. **Färre rutor än i appen:** det korta svaret och faktan står utan ram, så att sidan inte ser ut som en mall där allt ligger i likadana kort.

**En guide ska gå att skumma.** Ordningen uppifrån:

1. Länken *Guider* tillbaka till listan och rubriken (h1)
2. **Det korta svaret** som ingress, i större text och utan ram. Det är det stycke en sökmotor eller AI-tjänst citerar, och det ska gå att förstå utan resten av sidan
3. Avsändaren: *Kvittobo*, lästiden och datumet då texten senast kontrollerades mot Skatteverket. Inget personnamn – att tjänsten drivs av en privatperson står inte på de publika sidorna (se *Vem står bakom*)
4. **Bilden**, se nedan
5. **Regelbilden**, se nedan
6. **Faktaraden:** tre tal eller ord som avgör mest och vad de gäller, åtskilda av tunna linjer, utan rutor
7. Innehållslistan med avsnittens rubriker, på stor skärm i spalten till vänster
8. Avsnitten, med korta stycken. Exempel står i egna rutor i andelsfärgen, med resultatet i Fraunces
9. En mörk avslutning med en orange knapp till `/registrera`. Den enda orange knappen på sidan
10. Källorna, länkade till Skatteverket, och raden om att guiden är allmän information
11. *Fler guider*, som guidekort, två i bredd från `md:`

**En ritad bild står under avsändaren**, beslutat av Kristoffer 2026-12-21 efter designförslaget *Bilder och ikoner i guiderna*. Bilden visar problemet och förklarar ingen regel: ett nybyggt badrum för förbättringsutgift, en vägg som är halvt nymålad och halvt flagnande för reparationer, en kökslåda med blekta kvitton för kvitton som saknas, och en blankett med två markerade rader, en penna och en hög kvitton för deklarationen. **Den är ritad, inte fotograferad eller genererad**, i appens färger och med samma platta former som telefonen i hjälten. Tumstocken i kökslådan är gul, eftersom en tumstock är gul. Bilderna ligger som SVG under `public/guider/`, står i sina riktiga mått så att sidan inte hoppar, och har en alt-text som säger vad de visar. **En guide utan bild visar ingenting där**, aldrig en tom ruta eller en platshållare.

**Rubriken kan avstavas i *förbättrings-utgift*.** Ordet *förbättringsutgifterna* i 30 px är bredare än spalten vid 320 px, uppmätt 2026-12-21, så rubriken får ett mjukt bindestreck i sammansättningen. Bara i rubriken på sidan, aldrig i sidans titel eller i sökresultatet.

**Lästiden räknas ur texten**, 200 ord i minuten, och skrivs aldrig för hand.

**Guidekorten står två i bredd från `md:`**, på guidelistan och i startsidans band, så att fyra guider blir två jämna rader. **Guidekortet** har guidens ikon till vänster, och guidens rubrik i Fraunces, en mening om vad den handlar om, lästiden och *Läs →*. Samma kort står på guidelistan, under *Fler guider* och på startsidan.

**Varje guide har en egen ikon**, beslutat av Kristoffer 2026-12-21: förbättringsutgift ett hus med ett plus, reparationer en målarroller, kvitton som saknas ett kvitto vars sista rad bleknar och deklarationen en blankett med två rader i tegel. Samma stil som husmärket: mörka linjer och en detalj i tegel, på en rundad ruta i andelsfärgen. Ikonen är dold för uppläsare, eftersom rubriken bredvid säger samma sak.

**Regelbilden ritar regeln, den pyntar inte**, beslutat samma dag. Den står under bilden, i en upphöjd ruta, och är ritad i HTML ur appens färger, med riktig text som går att läsa upp och söka i. Talen i den hämtas ur samma regler som texten.

- *Förbättringsutgift:* det som räknas alltid (grundförbättring, i andelsfärgen) ovanför det som räknas en tid (reparation och underhåll), och under dem meningen om ett dyrare golv
- *Reparationer:* en tidslinje där försäljningsåret och åren i femårsfönstret är markerade och äldre år bleknar, och skickskalan 0–5 med exemplet 10 000 kr från skick 1 till 4, som ger 6 000 kr
- *Kvitton saknas:* bevisen i en rad – kvitto eller faktura, foton, bygglov och ritningar, kontoutdrag och lån – med kvittot märkt som det enklaste
- *Deklarationen:* punkt 1–5 i avsnitt B på K5, med blankettens egna ord och tecken, där punkt 4 och 5 – förbättringsutgifterna – är markerade i andelsfärgen. Under dem en mening om att K6 har samma punkter och tre till. Blanketten skriver *punkt* och *p.*, men guiden säger *ruta*, som appen, beslutat av Kristoffer 2026-12-21

**Guiderna hänvisar till Skatteverkets upplysningstjänst, och det är inte en avskrift av friskrivningen.** Raden säger att guiden är allmän information. Guiderna visar inga tal ur appen, så det är inte friskrivningen om vad ett tal är. Provet för friskrivningens ställen räknar guiderna som ett känt undantag, tillagt 2026-12-21.

### Registreringsflödet

Att skapa konto är ett eget flöde, inte samma formulär som inloggningen med en extra knapp. Den som trycker "Skapa konto" ska veta vad som händer härnäst.

**Två steg, och kontot skapas i det första.** Steg 1 är e-post och lösenord tillsammans, steg 2 är bostaden. Kontot skapas när steg 1 skickas.

**När kontot är skapat finns lösenordet inte kvar i sidan.** Fältet tas bort och värdet töms. Går hon tillbaka till steg 1 står e-posten kvar men inte lösenordet, och *Nästa* går vidare utan att kontot skapas igen. Rättat 2026-12-27 efter testrundan: fältet var avstängt i steg 2 men innehöll fortfarande lösenordet.

Ordningen är avgörande. Ligger lösenordet sist får den som anger en redan registrerad e-postadress veta det först efter att ha fyllt i hela bostaden – och det är precis den situation som uppstår när någon glömt att de redan har ett konto. Med kontot i steg 1 kommer felet på första knapptrycket, efter två fält.

Vid upptaget konto visas en ruta som leder till inloggningen med e-posten förifylld – se *Adressen har redan ett konto* nedan.

**Ett steg visas i taget.** Inaktiva steg döljs helt – att rendera båda under varandra gör flödet längre än ett vanligt formulär och får förloppsindikatorn att säga emot det användaren ser. Värden bevaras mellan stegen, men bara det aktiva steget är synligt.

Förloppet visas som prickar över rubriken: den aktiva är ett avlångt streck, 22 × 8 px i `--accent`, och den andra en prick på 8 px i `--sand`. Till höger om dem, på samma rad, står "Steg 1 av 2". Inga numrerade noder med linjer emellan – det tar plats utan att säga mer.

**Strecket och raden bredvid ändrades 2026-12-13**, med designförslaget för registreringen som Kristoffer godkände samma dag. Till dess var båda prickarna lika stora och raden stod under dem. Ett streck skiljer den aktiva från den andra med formen och inte bara med färgen, och en rad i stället för två lämnar plats åt bostadssteget på telefonen.

**Sidrubriken följer steget, och det finns ingen rubrik under den.** *Skapa konto* i steg 1, *Lägg upp din bostad* i steg 2 – samma rubrik som den som loggat in utan bostad möter, så att det bara finns ett namn på steget. En h1 som säger "Skapa konto" medan man står i steg 2 är inte bara brus, den är osann: kontot är redan skapat. Och en underrubrik som upprepar sidrubriken är två namn på samma sak på samma skärm.

Förklaringsraden under rubriken är **valfri** och ritas inte som ett tomt stycke när den saknas. I steg 1 lyder den *"Sedan lägger du upp bostaden, och efter det sparar du ditt första kvitto."* – den säger vad som kommer efter kontot utan att räkna steg, och slutar i det landningssidans knapp lovade. Steg 2 har ingen. Bakåt ska alltid gå. Det aktuella stegets obligatoriska fält valideras innan man kommer vidare.

**Förloppet står på ett ställe.** Prickarna och "Steg 1 av 2" är den enda text som ändras mellan stegen, och därför den enda som behöver säga hur långt man kommit. En mening som lovar "två korta steg" säger samma sak en andra gång och står dessutom kvar i steg 2, där löftet redan är halverat.

**Appen räknar bara upp sådant den vet antalet på.** Registreringens två steg är alltid två, och får därför sägas. Bostadsfrågorna var länge "två frågor" i både genomgången och exporten, men den andra frågan – ombildningen – ställs bara till den som svarat ja på den första, och inte alls för en fastighet. För de flesta användare var "två" alltså fel redan innan någon tänkte på saken; felet syntes först när fastighetsfallet gjorde det omöjligt att blunda för. Ett antal som inte går att verifiera innan man svarat är ett löfte appen inte kan hålla, och då sägs inget antal alls. Skärmen visar ändå hur kort det är: en fråga och en knapp.

**En platshållare som visar format förtjänar sin plats. En som upprepar etiketten gör det inte.** `ÅÅÅÅ / MM / DD` visar ordningen i tre rutor, *t.ex. Kvarnvägen 12 B* visar att fritext med nummer duger, och *t.ex. 3 250 000* visar storleksordning och tusentalsformat. *du@exempel.se* i ett fält som heter E-post gör ingetdera, och **den är borttagen överallt sedan 2026-12-13** – registreringen, inloggningen och *Glömt lösenordet*. Den stod kvar i fältet trots att stycket här sa att den inte gör något.

**Bostadssteget har fem fält:** upplåtelseform, köpekontraktets datum, adress, ort och köpeskilling. Alla utom orten är obligatoriska – köpeskillingen sedan 2026-11-04, av skäl som står under *Ägarandelen frågas från startsidan*.

**Orten är inte ett eget fält på skärmen sedan 2026-12-13, bara i formuläret.** Väljer hon ett adressförslag fylls orten i av uppslagningen, och under adressen står raden *"Ort: Uppsala · Ändra"*. *Ändra* öppnar fältet och sätter markören där. Skriver hon adressen fritt utan att välja ett förslag visas fältet, som förut, när hon lämnat adressfältet. Innan adressen är skriven visas ingenting om orten. Skälet är plats: steg 2 ska rymmas med *Spara bostad* på en telefon, och ett fält som oftast fylls i av sig självt är det som kan ge plats. I inställningarnas kort *Bostaden* är orten fortfarande ett fält.

> **Adressen och köpeskillingen flyttade ut 2026-10-28 och tillbaka 2026-10-30.** Skälet att flytta ut dem var riktigt på papperet — varje fält i registreringen är ett fält mellan henne och det första kvittot — men prövat i produktionen blev det sämre, inte bättre. En registrering som säger *två steg*, tar slut, och sedan omedelbart ställer fler frågor känns längre än tre fält till i steg 2. Löftet infrias formellt och bryts i upplevelsen.
>
> **Ägarandelen stannar däremot på startsidan**, och den fungerade. Skillnaden är att andelen är en fråga man kan behöva tänka på, medan adressen är något man skriver utan att stanna upp. Det som vann på att flyttas ut var alltså den fråga som har en följd, inte de som bara är fält.
>
> **Lärdomen är att det här inte gick att avgöra från filen.** Resonemanget höll hela vägen och utfallet blev ändå fel. Den sortens beslut ska prövas på skärmen innan det skrivs som en regel.

#### Användarvillkoren godkänns med en mening, inte med en ruta

**Beslutat av Kristoffer 2026-12-03.** Tjänsten har användarvillkor, i `src/innehall/anvandarvillkor.md`, på sidan `/villkor`. De nås utan inloggning, av samma skäl som integritetspolicyn: de ska kunna läsas innan kontot skapas.

**Undertexten under knappen i steg 1, ordagrant:**

> Genom att skapa ett konto godkänner du användarvillkoren och bekräftar att du har läst integritetspolicyn.

*Användarvillkoren* och *integritetspolicyn* är länkar till sina sidor och öppnas i en ny flik, så att det påbörjade formuläret inte försvinner.

**Ingen kryssruta.** Villkoren är avtalet, och det godkänns genom att kontot skapas. Integritetspolicyn **godkänns inte, den läses** – behandlingen bygger på avtal och inte på samtycke, och en mening som sa *godkänner du integritetspolicyn* skulle påstå ett samtycke som inte är den rättsliga grunden. Därför har de två dokumenten olika verb i samma mening.

**Ingen ny kolumn.** När villkoren godkändes framgår av när kontot skapades, och vilken version som gällde av datumet längst ned i villkoren.

#### Bandet och frågan ska heta samma sak

**Uppmätt i produktionen 2026-11-24.** Deklarationsunderlaget bar bandet *"Vi vet inte om bostaden var nybyggd när du köpte den"*, medan frågan det leder till heter *"Var du första ägaren av bostaden?"* och inställningarnas rad heter *Första ägaren*.

**Bandet återupplivar alltså den lydelse vi valde bort.** Stycket nedan säger uttryckligen att vi tog Skatteverkets *"Var du första ägaren av bostaden?"* framför *"var bostaden nybyggd"* — och sedan står den bortvalda formuleringen i det enda band som pekar dit.

**Bandet ska säga:** *"Vi vet inte om du var första ägaren av bostaden."* Andra raden, om att svaret avgör om reparationer räknas med, står kvar. **Tre ställen, ett namn.**

#### Hjälptexten till första ägaren gäller båda upplåtelseformerna

**Lydelsen sa till 2026-11-24:** *"Svara ja om bostaden var nybyggd eller nyproduktion när du köpte den, eller om du köpte en tomt och byggde hus på den."* **Den sista satsen kan aldrig gälla en bostadsrätt**, och texten visas för båda formerna — på `/bostaden/fragor` och i inställningarnas *Förvärvet*.

**Den nya lydelsen är:** *"Svara ja om bostaden var nybyggd eller nyproduktion när du köpte den – alltså om ingen bott i den före dig."*

**Det löser det utan att dela texten i två.** Den som köpt en tomt och byggt hus på den är också den första som bott där, så satsen täcker fallet utan att nämna det. **En lydelse som är sann för båda formerna är bättre än två villkorade** — den kan inte glida isär.

**Fältet heter *Datum på köpekontraktet*** med hjälptexten *"Dagen ni skrev under."* under, sedan 2026-12-21. Till dess hette det *"När fick du nycklarna?"* med hjälptexten *"Motsvarar tillträdesdatum."* Versal och punkt som appens övriga hjälptexter – en glosa som sätts i småtext är ändå en mening, och en som saknar punkt bland tio som har det läses som oavslutad. Frågan ställs med de ord folk använder och bär termen bredvid för den som vill ha den – samma princip som gjorde att vi tog Skatteverkets *"Var du första ägaren av bostaden?"* framför *"var bostaden nybyggd"*.

**Och aldrig "När flyttade du in?".** De två dagarna är inte samma: man kan få nycklarna i mars och flytta in i maj, eller hyra ut och aldrig flytta in alls. Tillträdet är den dag gränsen går för vilka utgifter som är dina, och en renovering mellan nycklarna och flytten hamnar på fel sida av en fråga som ställts med fel ord.

**Steget räknar inte upp vilka fält som är obligatoriska.** Markeringen vid varje fält säger det redan, och regeln finns sedan tidigare under *Undvik*: är obligatoriska fält markerade behövs ingen text om de andra. En rad som listade dem – *"Upplåtelseform, tillträdesdatum och adress behövs"* – prövades och togs bort 2026-10-05, eftersom den sa samma sak en andra gång.

Att något går att hoppa över står där det betyder något: i hjälptexten under fältet, inte i en uppräkning. En rad som räknar upp fält måste dessutom hållas i synk med vilka som är märkta, och det är nu andra gången en sådan rad blivit osann när ett fält ändrades — senast när köpeskillingen blev obligatorisk.

#### Registreringen efter designförslaget 2026-12-13

**Beslutat av Kristoffer 2026-12-13**, efter designförslaget för registreringen, inloggningen och *Glömt lösenordet*. Stegen, ordningen, fälten, felmeddelandena och stoppet före 1974 är desamma. Det som ändrades är ramen runt dem.

**Toppraden är landningssidans.** Husmärket och *Kvittobo* i rubriktypsnittet till vänster, som en länk till `/`, och i steg 1 textlänken *Logga in* till höger. Samma ordmärke står på registreringen, inloggningen och *Glömt lösenordet*, så att den som kommer från landningssidan ser att hon är kvar på samma ställe. Den orange fyrkanten som stod framför namnet på inloggningen är borta.

**Knapparna är 50 px höga och fälten 48 px**, på de tre sidorna. Knapparna är helt rundade och fyller kortets bredd. Fälten har `--yta-nedsankt` i vila och `--yta-upphojd` med en ring på 2 px i `--text-primar` när de har fokus – det ljusaste appen har, eftersom bakgrunden aldrig är vit. Ett ogiltigt fält har fortfarande sin kant i `--accent` innanför ringen (se *Fokus är en plats, ett fel är en dom*).

**Steg 1 på telefonen, uppifrån:**

1. En rundad rad i `--bg-klart` med `--text-klart`: *"✓ Gratis. Inget kort, ingen bindning."* Samma tre påståenden som landningssidans prisrad, så att den som klickat sig hit ser att inget ändrats på vägen
2. Förloppet och *Steg 1 av 2*
3. Rubriken *Skapa konto* och förklaringsraden
4. Kortet: *E-post*, *Lösenord* med ögat, kravraden, knappen *Skapa konto* och villkorsmeningen, centrerad
5. Under kortet: *"Har du redan ett konto? Logga in"*, där *Logga in* är en fet länk som tar adressen med sig

**Sekundärknappen *Jag har redan ett konto* är borttagen.** Vägen finns kvar i två former – i toppraden och i raden under kortet – och ingen av dem konkurrerar med *Skapa konto* om att se ut som en knapp.

**Kravraden.** Under lösenordet står *"Minst 8 tecken"* med en liten rund bock framför. Bocken är en tom ring tills lösenordet har minst 8 tecken, och blir då en fylld bock i `--bg-klart` med `--text-klart` – formen bär beskedet, färgen förstärker det, och för uppläsare står det i ord om kravet är uppfyllt. Felmeddelandet vid fältet finns kvar som reserv när hon trycker med ett för kort lösenord. Kravraden ersätter hjälptexten *"Minst 8 tecken."*, och raden *"Kontot skapas när du går vidare."* över fälten är struken: kortet har bara det som behövs för att skapa kontot.

**Steg 2 på telefonen** har förloppet med *Steg 2 av 2*, och till vänster på samma rad textknappen *← Bakåt*. Bakåtknappen under *Spara bostad* är borttagen. Rubriken är *Lägg upp din bostad*, utan förklaringsrad.

**Korten för upplåtelseform** är 92 px höga och har egna ikoner i stället för emoji: ett flerbostadshus för *Bostadsrätt* – mörkt i `--text-primar`, med fönster i `--sand` och en dörr i `--accent-ljus` – och ett hus med sadeltak för *Villa eller radhus*, med kropp i `--sand`, taket som en tjock linje i `--text-primar` och en dörr i `--accent-ljus`. Ett valt kort har en ram på 2 px i `--text-primar` och `--yta-nedsankt`. Inget förval, som förut.

**Köpeskillingen har *kr* fast till höger inne i fältet**, med den löpande formateringen som förut.

**Under *Spara bostad*, efter en tunn linje**, en hopfälld utfällbar rad *"Varför frågar vi det här?"*, med en liten i-ikon framför. Utfälld:

> Datumet avgör vilka kvitton som räknas med, och köpeskillingen behövs för att räkna fram vinsten när du säljer.

**Steg 2 ska rymmas på en telefon.** Med *Spara bostad* inom de ungefär 700 px som syns på en 390 × 844-skärm, utan fel och utan att adressförslagen är öppna. Det mäts i Chrome, och talet med sin metod står i provet.

##### Adressen har redan ett konto

**Ersätter felraden under e-postfältet och knappen *Logga in i stället*, beslutat 2026-12-13.** Säger tjänsten att adressen redan har ett konto visas i stället en ruta i kortet, direkt under *E-post*: `--yta-bas`, en linje på 1 px, hörnradie 14 px, allt centrerat. I den står husmärket i en liten rund bricka, rubriken *"Du har redan ett konto"* i rubriktypsnittet och primärknappen *Logga in*. Ingen brödtext och ingen *Glömt lösenordet* – rutan har en enda sak att göra, och den som glömt sitt lösenord hittar länken på inloggningen.

**Lösenordsfältet, *Skapa konto* och villkorsmeningen döljs medan rutan visas.** Att skapa konto är inte längre det hon gör, och en orange knapp till hade gett skärmen två ärenden. Under rutan står textknappen *"Det är inte min adress – ändra"*, som tar bort rutan, visar fälten igen och sätter markören i *E-post*. Ändrar hon adressen i fältet försvinner rutan på samma sätt, eftersom den gällde den gamla adressen.

**Rutan säger ingenting tjänsten inte redan sagt.** Registreringen har alltid behövt säga att adressen är upptagen – annars går kontot inte att skapa – och det är samma uppgift som felraden gav förut. Återställningen säger fortfarande aldrig om en adress finns.

***Logga in* går till inloggningen med adressen i flikens tillstand**, som alla vägar mellan sidorna, och med en markering att hon kommer härifrån. Inloggningen visar då läget *Välkommen tillbaka* (se *Inloggningssidan*).

##### Registreringen på dator

**Från `lg` delas skärmen i två lika halvor.** Vänster är ett mörkt fält i `--text-primar` med husmärket och *Kvittobo* i ljus text överst, en stor mjuk ljus form nere till höger, och i mitten ett innehåll som byter med steget. Nederst: *"Kvitton och bilder lagras inom EU."*

Steg 1:

> **Om några minuter sparar du ditt första kvitto.**
>
> ✓ **Fota, så läser appen av det** – Belopp, datum och leverantör.
> ✓ **Inga skatteregler att kunna** – Frågorna kommer när det är dags.
> ✓ **Gratis** – Inget kort, ingen bindning.

Under raderna ett litet snett kvittokort: *Nytt golv i hallen*, *12 450 kr*, och *12 450 kr räknas med* i `--text-klart`. Det är en bild av appen och döljs för uppläsare.

Steg 2:

> **Därför frågar vi om bostaden.**
>
> ✓ **Nycklarna** – Datumet avgör vilka kvitton som räknas med.
> ✓ **Köpeskillingen** – Behövs för att räkna fram vinsten när du säljer.
> ✓ **Ingen skattefråga nu** – Ägarandelen och resten tar vi sedan, en sak i taget.

**Höger halva är formuläret utan kort**, högst 400 px brett och centrerat, och i steg 1 uppe till höger *"Har du redan ett konto? Logga in"*. Raden under kortet och den gröna raden om att det är gratis visas inte på dator – fältet till vänster säger det redan.

### Ägarandelen frågas från startsidan

**Historik sedan 2026-12-31:** startsidan frågar inte längre. Andelen frågas i deklarationsförslaget. Texterna om frågan och dess sida gäller fortfarande.

**Registreringen samlar in allt som beskriver bostaden. Kortet frågar om det som har en följd.**

Gränsen går inte vid hur viktig uppgiften är utan vid om den kräver eftertanke. Adressen och köpeskillingen skriver man utan att stanna upp, och de hör därför till registreringen. Ägarandelen ändrar varje tal i underlaget och är den enda frågan som är värd en egen skärm.

**Kortet pekar på nästa obesvarade fråga**, aldrig på en lista. Ordningen är:

| Ordning | Vad appen frågar efter |
|---|---|
| 1 | Köpeskilling, för konton som skapades innan fältet blev obligatoriskt |
| 2 | Ägarandel, och om den är under 100 % ett erbjudande om att bjuda in en delägare |

**Köpeskillingen är obligatorisk i registreringen sedan 2026-11-04.** Inget konto skapas utan ett tal.

**Det river beslutet från 2026-10-05, och motskälet ska stå kvar.** Det beslutet sa att fältet skulle vara valfritt eftersom dess svar ligger i ett papper hon kanske inte har framme, och att ett krav där blir en vägg mitt i registreringen för den som inte minns talet. Det skälet är inte fel — det är vägt mot ett annat: ett fält som går att hoppa över hoppas över, och ett underlag utan köpeskilling kan aldrig visa vad bostaden är värd eller vad avdraget är värt. Talet är dessutom ett de flesta minns.

**Vad som ska bevakas:** den som faktiskt inte vet talet kommer inte in alls. Syns det — registreringar som börjar och inte slutar i det steget — är vägen tillbaka inte att göra fältet valfritt igen, utan att lägga till ett uttryckligt *Jag vet inte* som lagrar null och låter kortet ta upp frågan. Skillnaden mot det gamla läget är att hon då aktivt väljer bort, i stället för att tyst passera.

**Kortet behåller ändå sin fråga om köpeskillingen.** Den gäller konton som skapades före ändringen, och den gör att *Inte angiven*-kriteriet under *Inställningssidan* fortsatt stämmer: raden är en av dem appen väntar på svar om.

### Översikten, ny form (beslutat 2026-12-13)

**Ändrat 2026-12-31, beslutat av Kristoffer:** översikten har inga frågor och inga räknare om deklarationen, varken före eller efter försäljningen. Deklarationskorten med frågor kvar, kortet om kvitton att sortera, köpeskillingen och ägarandelen är borta härifrån. Vad som står i stället finns under *Fliken Underlag och deklarationsförslaget*. Där texten nedan beskriver de korten är den historik.

**Bostadskortet ersätter de tre metrikrutorna.** Samma tre tal och samma etiketter, men i ett kort i text-primar med ljus text: "Utgifter totalt" som etikett och beloppet stort i Fraunces (omkring 34 px på telefon, får aldrig brytas), under en tunn linje "Utgifter {år}" och "Antal kvitton" bredvid varandra, och "Visa alla →" nere till höger. Hela kortet leder till /kostnad som förut. En mjuk ljus form i övre högra hörnet, som på landningssidans mörka band. Skälet: det stora talet är det man öppnar appen för att se, och tre lika rutor gjorde att "kr" bröts på egen rad.

**Efter en försäljning blir bostadskortet grönt** (text-klart som yta) och etiketten blir "Såld {datum} · Utgifter totalt", med datumet fetstilt. Under linjen står då bara "Antal kvitton", inte "Utgifter {år}": efter försäljningsåret kan det talet bara bli 0 kr. Beslutat av Kristoffer 2026-12-23, efter testrundan där en bostad såld 2025 visade "Utgifter 2026: 0 kr". Det löser förbättringslistans punkt 5. När deklarationsförslaget är klart visar dess kort, *Ditt deklarationsförslag* med märket *Beta*, talen att föra in (förbättringsutgifter och vinst eller förlust, ur beräkningen) och knappen "Öppna deklarationsförslaget" som skärmens orange element. Kortet visas bara för den som har valt ett deklarationsförslag. Lägg till kvitto står då inte på översikten (se *En såld bostad* nedan).

**Lägg till kvitto har en kameraikon** och står direkt under bostadskortet. Den är skärmens enda orange element. **En såld bostad har ingen sådan knapp på översikten** (nedan). Till 2026-12-15 stod här *utom i läget ovan*, alltså först när deklarationen var klar, och 2026-12-15–16 blev knappen en sandknapp efter försäljningen.

**En såld bostad – beslutat av Kristoffer 2026-12-15.** Efter försäljningen är det hon ska göra att deklarera, inte att samla kvitton. Därför:

- **Översikten har ingen Lägg till kvitto när bostaden är såld – beslutat av Kristoffer 2026-12-16.** Knappen är borta under bostadskortet och i kortet nedan; bostadskortet, projekten och kvittolistan står kvar. En faktura som kommer efter försäljningen läggs in från fliken *Kvitton*, som behåller sin knapp, och checklistan frågar om kvitton daterade efter försäljningen. Från 2026-12-15 till 2026-12-16 var knappen en sandknapp efter försäljningen, och dessförinnan först när deklarationen var klar.
- *Historik sedan 2026-12-31:* **Skärmens orange element är deklarationens.** Står slutförsäljningens deklarationskort ensamt med frågor kvar, har det sist en primärknapp, **"Svara på frågorna"**, som leder till checklistan. **Finns kvitton kvar att sortera heter knappen "Fortsätt med kvittona"** och leder till *Sortera kvittona* – beslutat av Kristoffer 2026-12-21. När deklarationen är klar är det *Öppna underlaget*, som ovan. Är korten kompakta har skärmen inget orange element: ett kompakt kort har ingen knapp. Ett kort för en delförsäljning får aldrig knappen. Det gäller sålda bostäder med och utan kvitton.
- **En såld bostad visar aldrig förstaskärmen.** Den är skriven för den som ska börja samla kvitton, och *"Spara kvittona nu, dra av dem när du säljer"* är fel besked till den som redan har sålt. Saknar en såld bostad kvitton, och är inget deklarationsförslag klart, står i stället ett kort med rubriken i rubrikstil och en rad i dämpad text, utan knapp:

| Del | Text |
|---|---|
| Rubrik | Inga kvitton på {adress} |
| Rad | Då finns bara köpet och försäljningen i underlaget. |

**Skälet är den som köpt, inte gjort något och sålt.** Hon har inga kvitton och behöver inga, och appen ska säga att det är rätt i stället för att be henne om något hon inte har.

**När deklarationsförslaget är klart visas kortet inte – beslutat av Kristoffer 2026-12-16.** Då säger deklarationskortet samma sak under talen (se *Den klara deklarationen*), och två kort med samma besked under varandra är ett för mycket. Kortet hade till dess *Lägg till kvitto* som sandknapp och stod kvar också när deklarationen var klar.

**Högst två kort ovanför bostadskortet.** Ordningen avgör vilka två: 1) inbjudan till mig; 2) nästa steg, som sedan 2026-12-31 bara är N kvitton som saknar belopp, och bara före försäljningen; 3) mina väntande inbjudningar. Bekräftelsen efter anslutning räknas inte, den är tillfällig och går att stänga.

*Historik sedan 2026-12-31:* **Efter försäljningen är kvitton utan projekt inget nästa steg – beslutat av Kristoffer 2026-12-21.** De är frågor i slutförsäljningens deklaration och sorteras i *Sortera kvittona*, och deklarationens kort leder dit. Två kort om samma kvitton är ett för mycket. Före försäljningen står kortet kvar tills vidare.

**Finns fler än två visas en samlad rad** efter de två: en mörk rund bricka med antalet, "N saker till" i fetstil och under det vad de är, åtskilda med " · " (till exempel "Inbjudan från Sara · 4 kvitton utan projekt · Ali har inte svarat"), och en nedåtpil. Yta yta-nedsankt, rundad 14 px. Ett tryck fäller ut korten på plats i samma ordning, och raden blir "Visa färre". Ingenting försvinner, det fälls bara ihop.

**Är det fler än ett kort ovanför bostadskortet blir alla kompakta:** ikon i en rundad ruta, rubrik i Fraunces, en sekundär rad och en pil. Ett deklarationskort blir då "Bostaden ni sålde 2026" / "3 frågor kvar · 5 av 8 besvarade" och leder till sin egen checklista. Har deklarationen kvitton kvar att sortera är raden i stället *"3 kvitton kvar att sortera"*, och kortet leder till dess *Sortera kvittona*. Står ett deklarationskort ensamt visar det framstegslinjen, "{n} av {m} besvarade. Beloppen räknas fram när frågorna är besvarade.", högst tre frågor med "Svara →" och "Alla frågor", som förut.

**Nästa steg får etiketten "NÄSTA STEG"** (liten versal rubrik i text-sekundar) ovanför kortet och en ikon: ett dokument för kvitton som saknar belopp, en mapp med plus för kvitton utan projekt, ett hus med kronor för köpeskillingen, ett cirkeldiagram för andelen. Kortets texter är oförändrade.

**Kvitton som saknar belopp går först i nästa steg – beslutat av Kristoffer 2026-12-15.** Det är fotade kvitton som aldrig fyllts i, och entreprenörsfakturor där avläsningen lämnade beloppet tomt för att talen inte gick ihop. De räknas inte med i någonting, och en sådan faktura kan vara det största avdraget hon har. Kortet visas **från ett kvitto**, inte från två som kvitton utan projekt, av just det skälet. Ett tomt utkast räknas inte, samma regel som överallt annars.

Rubriken och raden, ordagrant:

| Antal | Rubrik | Rad |
|---|---|---|
| Ett | 1 kvitto saknar belopp | Det räknas inte med förrän beloppet är ifyllt. |
| Flera | {n} kvitton saknar belopp | De räknas inte med förrän beloppen är ifyllda. |

**Ett kvitto med svaret *Räkna inte med det* räknas inte heller.** Rättat 2026-12-31.

**Ett kvitto leder direkt till det**, där uppgifterna fylls i. Flera leder till kvittolistan, där varje sådant kvitto har sin rad. I den samlade raden heter kortet som sin rubrik.

**Det är en påminnelse, ingen spärr.** Efter försäljningen står sådana kvitton i underlaget i stället, med *Fyll i*. Ingen deklaration väntar på ett belopp, och kvittot kan också tas bort om det inte hör till bostaden. Kristoffer övervägde 2026-12-15 att göra beloppet till en fråga i deklarationen och valde påminnelsen.

**Inbjudan till mig** får en rund avatar med avsändarens initialer. Texten och sekundärknappen "Anslut till bostaden" är oförändrade. **Min väntande inbjudan** står kvar högt upp så att man minns att påminna, men som en kompakt rad med streckad kant, avatar med initialer, "Inbjudan till {epost} väntar på svar", den sekundära raden som förut och "Visa →". Ett tryck fäller ut koden och länken som i dag. *(Sedan 2026-12-18 öppnar trycket ett ark, se* Väntande inbjudan i ett ark*.)*

**Kvittoraderna på översikten blir två rader.** Till vänster en ikon i en rundad ruta som visar bilagan: ett dokument i grön kontur på yta-nedsankt när kvittot är bifogat, ett dokument med snedstreck på ljust tegel (#F3DCCB) när det saknas. Mitt och höger: samma rad som i kvittolistan, se *Kvittoraden är samma rad på tre skärmar*. Tillståndsraderna (före köpet, efter försäljningen) dämpar beloppet. Utkast: orange prick i ikonrutan, "Komplettera uppgifterna" och soptunnan som förut. *(Till 2027-01-01 stod datumet efter leverantören och *räknas med* under beloppet, bara när något dragits av.)*

**Projekt står kvar som lista**, de tre senaste med år och åtgärdstyp, inga belopp. Svepbara kort prövas om listan inte fungerar.

**En spalt på dator, som förut.**

**Bostadsväljaren** blir ett ark nedifrån på telefon med rubriken "Dina bostäder", husikonerna från registreringen (bostadsrätt och villa), adress och upplåtelseform och en grön bock på den aktiva. På dator som förut. "Lägg till en bostad" kommer med förbättringslistans punkt 40 och byggs inte nu. *(Byggd 2026-12-14, se* Att lägga till en bostad*.)*

**Förstaskärmen** behåller sina texter ordagrant. Kortet får överst en liten bild (ett kvitto på yta-bas med en mjuk sandform) och raderna under "Så fungerar det" numreras med små sandfärgade cirklar.

### Kvittosidorna, ny form (beslutat 2026-12-13)

Beslutat av Kristoffer 2026-12-13, efter designförslaget för kvittosidorna. Avsnittet gäller kvittolistan, inmatningen, kvittots sida, ändringsläget och Dela upp. Där det säger något annat än de äldre avsnitten om samma skärmar gäller det här, och de äldre är märkta med historik.

#### Kvittoraden är samma rad på tre skärmar

Kvittolistan, översiktens sex senaste och projektets egen kvittolista visar ett kvitto med samma rad. Skälet är att samma kvitto ska se likadant ut var hon än möter det.

- **Till vänster en rundad ikonruta** som visar bilagan: ett dokument i grön kontur på `--yta-nedsankt` när kvittot är bifogat, ett dokument med snedstreck på `--fel-yta` när det saknas. Ett utkast har en orange prick i rutan i stället. Ett kvitto som inte hör till bostaden visar sin bilaga som varje annat, eftersom att det inte hör till bostaden inte ändrar om det är bifogat.
- **Första raden** är vad kvittot gällde – anteckningen, annars leverantören – på högst två rader.
- **Andra raden** är leverantören, i rak stil. Är leverantören redan namnet finns ingen andra rad. Datumet står på kvittots egen sida, inte i listorna.
- **Sista raden är *{belopp} räknas med***, i `--text-klart`, på varje kvitto som räknas, också när inget dragits av. Talet är efter alla avdrag: ROT och grön teknik, försäkringen och den privata delen. Momsen är med, eftersom den ingår i det hon betalat. *Räknas med* bryts aldrig mitt i beloppet.
- **Till höger står kvittots summa**, den på pappret.
- **Vad som dragits av står på kvittots egen sida**, inte i listorna. Beslutat av Kristoffer 2027-01-01: *"titeln, leverantör, och hur mycket som räknas med (den summan är efter alla avdrag) och sen har vi kvittots totala summa till höger"*, och *"när man går in på kvittot så kommer man ju kunna se förklaringen"*. Till dess hade listorna raderna *varav ROT … avgår* och *varav … hörde inte till bostaden* och datumet.
- **I ett arbetes lista gäller båda talen arbetets del av kvittot**, så att de går ihop med summan överst på sidan.
- **Ett kvitto som inte räknas säger det i stället för talet**, och beloppet dämpas: före köpet, efter försäljningen och *Räknas inte med*. Ett kvitto utan datum har inget tal; i ett arbetes lista står *"Saknar datum – räknas när datumet är ifyllt"* med en orange prick.
- **Ett kvitto som inte är sorterat ser ut som varje annat.** Till 2027-01-01 bar det märket *Inte sorterat* i stället för *räknas med* (Kristoffer 2026-12-23). Det sägs i sorteringen och på kvittots egen sida, och ingen text säger längre att kvittot räknas först när det är sorterat, eftersom raden då sa emot den.

- Tillstånden och deras texter är oförändrade.

Den kursiva andra raden och märket sist på den är borta: ikonrutan bär bilagan.

#### Kvittolistan

*Kortet för kvitton utan projekt är borttaget 2026-12-31, se* Fliken Underlag och deklarationsförslaget*.*

Rubriken *Kvitton* med antalet till höger, och under den den orange knappen *Lägg till kvitto* med kameraikon. Knappen står alltså först, före kortet för kvitton utan projekt – ordningen från 2026-11-12, kortet före knappen, är ersatt. Kortet för kvitton utan projekt har en ikon och ingen etikett *Nästa steg*. Årsavdelningarna fungerar som förut. **Ett hopfällt år har `--yta-upphojd` och en öppen årsrubrik `--yta-nedsankt`**, så att det öppna läget syns och inte förväxlas med hovringen. Det ersätter regeln att rubriken har samma yta öppen som stängd.

Kolumnen har samma bredd som resten av appen, 680 px på dator – regeln om en bredd gäller också här.

#### Tillbaka dit hon kom ifrån

**Efter Spara kommer hon tillbaka till den sida hon kom ifrån**: översikten, kvittolistan eller projektets sida. Okänt ursprung ger översikten. Ursprunget följer med i adressen och godtas bara om det är en av de tre, eftersom det styr en omdirigering. Avbryt i inmatningen leder också dit, och ett utkast vars bilaga redan sparats ligger kvar.

På sidan hon kommer till står en grön bekräftelserad: **"Kvittot är sparat."**, följt av vad kvittot gällde och beloppet, en länk *Visa kvittot* och ett kryss som stänger raden. Raden visas bara för ett kvitto i en bostad hon är med i.

**Har hon bytt bostad i en annan flik medan hon fyllde i kvittot säger raden vilken bostad det sparades i** – tillagt 2027-01-02. Kvittot sparas i den bostad formuläret visades för, men hon kommer till den som är öppen nu, och där finns det inte. Raden börjar då med *"Kvittot är sparat i Provgatan 1."*, med den bostadens adress, och har ingen länk, eftersom kvittot bara går att öppna när bostaden är öppen. Kom hon från ett projekts sida leder sparandet till översikten, eftersom projektet inte finns i den öppna bostaden.

Kvittots tillbakalänk leder dit hon kom ifrån – *Översikt*, *Projektet* eller *Kvitton*. Från Dela upp leder den till *Kvitton*.

#### Inmatningen och ändringsläget

- **Topprad** med *Avbryt* till vänster och titeln i mitten, ingen flikrad. Under den en stegindikator med två steg: *Bilaga* och *Uppgifter*.
- **Spara står fast i foten** och syns alltid: *Spara kvitto* i inmatningen, *Spara ändringarna* i ändringsläget.
- **En knapp med kameraikon** för bilagan; telefonen erbjuder själv kamera, bibliotek och filer.
- **Bilagan visas som en rad**: miniatyr, filnamn, storlek och *Byt*. Krysset står kvar bredvid, så att en av flera bilagor går att ta bort. Ett tryck på miniatyren öppnar bilagan i helskärm på mörk bakgrund med *Stäng*.
- **Avläsningen är oförändrad**, men statusen är text med en tunn förloppslinje under bilagans rad, inte en markering i en förhandsvisning. De fält avläsningen fyllt i märks vid etiketten med **"Avläst"**, och märkningen försvinner så snart hon ändrar fältet – då är talet hennes.
- **ROT-frågan och privatfrågan är Ja/Nej-val med Nej förvalt.** Ja visar fältet direkt under. Har fältet redan ett värde är Ja valt. Nej skickar inget belopp, också när ett utkast sparas.
- **Notisen om kvittodatum utanför innehavet har ingen reserverad yta.** Den skjuter ned fälten under bara när den visas.
- Etiketter och hjälptexter är desamma som förut, utom exemplet i leverantörsfältet: *"t.ex. Bygghandeln Bromma"*. Frågorna i dialogerna är oförändrade.

#### Kvittots sida

**Arbetet och sorteringen syns bara medan hon har ett deklarationsförslag på gång – 2026-12-31.** Annars visas varken *Hör till*, kortet *Vad gällde kvittot?* eller valet *Arbete* i ändringsläget, och kopplingen som redan finns står kvar orörd. *Dela upp* kan då bara dela mot bostaden och det privata. Se *Fliken Underlag och deklarationsförslaget*.

- Ett huvudkort: leverantör och datum, rubriken, beloppet stort i Fraunces och under det *räknas med* i `--text-klart`. *Räknas med* står bara där, inte också bland raderna under.
- En rad för bilagan: miniatyr, *Kvittot* och antalet bilder. Ett tryck öppnar helskärm på mörk bakgrund med *Stäng*, och flera bilder bläddras med svep.
- Uppgiftsraderna och de dämpade meningarna som förut. I raden *Hör till* är arbetets namn en länk till arbetet, beslutat av Kristoffer 2026-12-27.
- Ett åtgärdskort: *Ändra uppgifterna*, *Dela upp kvittot*, *Räkna inte med det* med sin hjälptext, och *Ta bort kvittot*, den sista i `--accent-mork`.
- Varje kort har sin egen ram, och ingen ram går runt dem. Beslutat av Kristoffer 2027-01-01; till dess låg två kanter tätt intill varandra.
- Ingen stor bild, en kolumn.

**Dela upp** får samma topprad och en fast fot med *Spara uppdelningen*, och en summarad som är grön när allt är fördelat och sand när något återstår.

#### En orange knapp per skärm

Varje skärm har högst en orange knapp: den som gör det skärmen är till för.

### Projektsidorna, ny form (beslutat 2026-12-13)

Beslutat av Kristoffer 2026-12-13, efter designförslaget för projektsidorna. Avsnittet gäller projektlistan, projektets sida, *Berätta vad du gjort*, *Frågorna*, *Välj bland dina kvitton* och *Kvittona*. Där det säger något annat än de äldre avsnitten om samma skärmar gäller det här, och de äldre är märkta med historik. **Frågorna, svarsalternativen, hjälptexterna och när en fråga ställs är oförändrade** – det som ändras är hur de visas.

#### Projektlistan

- Rubriken *Projekt* med antalet projekt till höger, och under den den orange knappen *Skapa projekt* med ett plustecken. Under knappen *"Vad betyder grundförbättring och reparation?"* med informationsknappen, som fälls ut som förut.
- **Kortet för kvitton utan projekt står överst när det gäller**, i samma form och med samma villkor som i kvittolistan.
- Sedan projekten, nyast skapade först, i ett kort. **Varje projekt är en rad** som leder till projektet:
  - namnet i Fraunces och summan till höger i Fraunces. Aldrig *0 kr*: utan kvitton står **"Inga kvitton än"** dämpat i beloppets plats
  - under namnet *varav … räknas inte* när det gäller, dämpat
  - sist *{år} · {räknas som}* som ren dämpad text, utan etikett, färg eller prick
- **Listan visar inga kvitton under projekten, och inget antal kvitton.** Det ersätter regeln *Projektlistan visar sina kvitton* under *Listrader*. Kvittona står på projektets sida.
- **Ett projekt som väntar på ett svar har den orange pricken och skälet på sin rad**, i stället för vad det räknas som: *Väntar på frågor* för ett projekt utan svar, **"Merkostnaden behöver ett svar"** när merkostnaden ska besvaras eller besvaras igen, och **"Försäkringen behöver ett svar"** när försäkringsfrågan ska besvaras igen. Det är listans enda signal. Projekt-fliken får ingen prick.
- Ingen gruppering på år och inga ikoner för delen av bostaden – reglerna under *Projektlistan* står kvar.
- **Tomläget** har dagens texter i kvittolistans form: ett kort med rubriken, texten och den orange knappen. Sedan 2026-12-18 står en mening till efter texten, om vad frågorna avgör – se *Varför projekt, och knuffen från deklarationen*.

#### Projektets sida

- **← Projekt** överst, tillbaka dit hon kom ifrån som förut.
- **Ett huvudkort** i stället för faktarutan: överst vad projektet räknas som, som dämpad text utan etikett och utan *Ändra*. Under det namnet som sidans rubrik, och under namnet *{delen av bostaden} · {år} · {antal kvitton}* – delen utelämnas när den inte är vald. Efter en linje summan stort i Fraunces med **"räknas med i underlaget"** under. **Ett projekt utan svar har i stället **"på kvittona"** under summan**, eftersom det inte räknas med förrän frågorna är besvarade – *räknas med i underlaget* där vore motsatsen till det rutan under säger. Beslutat 2026-12-13, efter att bygget visade motsägelsen. *Varav … räknas inte* står på en egen rad under det när det gäller. Ett projekt utan kvitton har **"Inga kvitton än"** dämpat i summans plats.
- **Har bostaden flera ägare står *räknas med i underlaget, för hela bostaden***, eftersom summan är hela bostadens och inte läsarens del. Ensam ägare ser raden som förut. Inget tal ändras, och ingen del räknas ut här: före försäljningen visas inga avdragsbelopp, och läsarens del per kvitto står i underlaget. Beslutat av Kristoffer 2026-12-23, efter webbgenomgången där Saras fasad stod som 60 000 kr fast hennes andel är hälften.
- **Under *räknas med i underlaget* står talet på kvittona och vad som avgår**, när ROT eller försäkringen gör att summan är lägre än kvittona: *"{belopp} på kvittona, varav ROT {belopp} avgår"*, *"… varav försäkringen {belopp} avgår"* eller *"… varav ROT {belopp} och försäkringen {belopp} avgår"*. Talet på kvittona är utan det som inte hörde till bostaden, samma tal som sorteringen och ändringen av arbetets kvitton visar. Utan avdrag står ingen rad. Beslutat av Kristoffer 2026-12-23, efter att badrummet i testrundan stod med tre olika belopp och ingen förklaring. Bara visning: inget tal räknas annorlunda.
- **Behöver något ett svar står det i en enda ruta direkt under huvudkortet**, på ljust orange bakgrund med den orange pricken, med dagens text och dagens länk. Ett projekt utan svar har texten *"Frågorna om det här är inte besvarade än. Det tas med i underlaget när du svarat på dem."* och den orange knappen *Svara på frågorna* i rutan; knappen *Lägg till kvitto* är då sandfärgad. **Samma fråga märks bara där**, inte också med en prick under *Frågorna*.
- Sedan delarna i ordningen **Frågorna, Kvittona, Vad och var**, var och en ett eget kort med rubrik och *Ändra* till höger. Det ersätter ordningen *Vad och var, Frågorna, Kvittona*.

**Frågorna** visar tre svar: *Vad gjordes*, *Kvalitet* och skicket när hon köpte, med etiketten under *Skickfrågan frågar om läsarens eget köp*. Resten står bakom **"Visa alla svar"**, som fälls ut på plats och då heter **"Visa färre"**. *Skick vid försäljningen* före försäljningen står som dämpad text **"Frågas när du sålt"**, utan orange prick: frågan kan inte besvaras förrän då, och en prick ber om något hon inte kan göra. Efter försäljningen som förut.

**Ändras ett svar så att något följer av det visar Frågorna ett ark innan något sparas – beslutat av Kristoffer 2026-12-21.** Rubriken är *"Det här ändras om du sparar"*. Raderna säger bara det sparandet gör, och aldrig ett avdragsbelopp: beloppet är kvittonas, före ROT. *"Spara ändringen"* sparar, och *"Behåll som det var"* går tillbaka utan att spara. Följer ingenting av ändringen sparas den direkt. Ändras ett svar medan arket är öppet stängs arket.

| Var | Text |
|---|---|
| Kategorin byts | *"Arbetets kvitton, 24 000 kr, flyttar från Förbättring och reparation till Reparation och underhåll."* |
| Merkostnaden tas bort | *"Merkostnaden: ditt svar 15 000 kr tas bort."* |
| Skicket vid köpet tas bort | *"Skicket vid köpet: ditt svar 2 tas bort."* |
| Skicket vid försäljningen används inte längre | *"Skicket när du sålde används inte längre. Ditt svar 4 står kvar ifall du ändrar tillbaka."* |

**Kvittona** har rubriken *Kvittona* med summan som förut och *Ändra*. Kvittoraderna har samma form som överallt (*Kvittoraden är samma rad på tre skärmar*). **Högst fyra syns**; fler fälls ut med **"Visa {n} till"**. Sist två knappar bredvid varandra: den orange *Lägg till kvitto* med kameraikon och konturknappen **"Välj bland dina"**, den senare bara när det finns kvitton att välja – annars tar *Lägg till kvitto* hela bredden. Utan kvitton står **"Inga kvitton i arbetet än."**

**En svarsrad som inte ryms på en rad har etiketten överst och svaret under, med *Ändra* efter svaret.** Varken etiketten eller svaret bryts mitt i, och *Ändra* står aldrig mellan dem. Det gäller varje svarsrad, också i sammanfattningen när ett projekt skapas. Beslutat 2026-12-14, efter att *Skick vid försäljningen* setts hopträngd vid 375 px.

**Vad och var** har inte längre raden *Namn*: namnet är sidans rubrik. *Arbetet rörde* står kvar. *Ändra* ändrar namn och del som förut. *Ta bort projektet* finns inte sedan 2026-12-21: ett arbete som blir tomt tas bort av sig självt.

En kolumn också på datorn, med samma bredd som andra sidor, 680 px.

#### Berätta vad du gjort och Frågorna

- **Topprad** med *Avbryt* till vänster och titeln i mitten, ingen flikrad. *Avbryt* leder dit hon kom ifrån, som tillbakalänken gjorde. Det ersätter, för de här skärmarna, regeln att utgången inuti ett flöde inte heter *Avbryt*: inmatningen av kvitton har haft *Avbryt* i toppraden sedan samma dag, och två flöden ska lämnas på samma sätt.
- **Stegindikator** med tre streck: *Vad du gjorde*, *Frågorna* och *Kvittona*. Den ersätter räknaren *1 av 3*. Knapparna står **fast i foten**.

**Steg 1** har *Vad gjorde du?* med dagens hjälptext. **Valen för vad projektet rörde står direkt under frågan – ändrat 2026-12-18, beslutat av Kristoffer.** Till dess låg de bakom ett fält, *"Välj del av bostaden"*, som öppnade ett ark nedifrån som stängdes efter varje tryck. Han ville se delarna direkt, så att det blir enklare att välja, och flera delar fick då väljas med ett nytt ark för varje.

- **Etiketten** är frågan med en dämpad tillsats bredvid, i vanlig vikt: **"Valfritt, välj gärna flera"**. Den ersätter, i steg 1, raden *"Valfritt – du kan lägga till det senare."* under valen
- **Valen är små valknappar som radbryts**, i dagens två grupper *Rum och platser* och *Delar och system* med samma etiketter, ordning och val per upplåtelseform som förut, och *Annat* för sig sist med samma avstånd till grupperna som under *Vad projektet rörde*
- **Ett tryck väljer, ett till tar bort**, och flera går att välja i följd. Ett valt val har mörk kant, nedsänkt yta och en bock före ordet, så att valet inte bärs bara av färg
- **Annat** öppnar fritextfältet under sig, som förut
- **Raden om Skatteverket står inte längre i steg 1** utan i början av steg 2 (se *Friskrivningen står inte i frågeträdet*)

Foten har *Nästa*. *Vad och var*, där ett befintligt projekt ändras, har kvar sina kort i två kolumner och raden under dem.

**Steg 2 ställer en fråga per skärm**, i ett frågekort. Frågor hon redan svarat på samlas i en kompakt ruta överst, en rad per fråga: *{frågan kort}: {svaret} · Ändra*. De korta namnen är *Byggde nytt*, *Ändrad planlösning*, *Nytt eller bytt*, *Kvalitet* och skicket när hon köpte, med etiketten under *Skickfrågan frågar om läsarens eget köp*. Svaren skrivs *Ja*, *Nej*, *Nytt*, *Bytt*, *Bättre*, *Liknande* och skicket som siffran och ordet.

- **Hjälptexten står bakom en länk under frågan**, **"Visa förklaringen"**, och fälls ut vid ett tryck; utfälld heter länken **"Dölj förklaringen"**. Texten är ordagrant dagens. Det ersätter, för projektets frågor, regeln att hjälprutan är utfälld som standard.
- **En fråga har sin förklaring alltid synlig: *Satte du in något nytt, eller bytte du ut något som fanns?*** Beslutat av Kristoffer 2027-01-01. Den som bytt badrum har ett nytt badrum och svarade *Det är nytt*, och då blev avdraget för högt. Frågan är Skatteverkets och ändras inte. Förklaringen går inte att fälla ihop, och svaren säger vad som hände:

| Var | Text |
|---|---|
| Nytt eller bytt, förklaringen | *"Fanns samma sak på samma plats förut har du bytt ut den, även om det nya är helt nytt. Ett extra badrum, eller ett kök i ett rum som inte hade något, är nytt."* |
| Nytt eller bytt, första svaret | *"Jag satte in något som inte fanns"* |
| Nytt eller bytt, andra svaret | *"Jag bytte ut något som fanns"* |

- **En valfråga går vidare av sig själv**: ett tryck markerar svaret, och efter ett kort ögonblick, så att markeringen hinner synas, kommer nästa fråga. Är det den sista frågan går flödet till steg 3. En obesvarad valfråga har bara *Tillbaka* i foten.
- **Går hon tillbaka står svaret markerat**, och foten har *Tillbaka* och *Nästa*; *Nästa* går vidare utan att ändra något. Ett tryck på ett annat svar byter svaret och går vidare.
- **Frågor där hon skriver något har alltid *Nästa*** – merkostnaden, *Hur vet du det?* och försäkringens belopp.
- Skickfrågan visar sina sex val som stora rader.

**Steg 3** har sammanfattningen, *Vilka kvitton hörde till ”{namn}”?* med dagens text, kvittona i den nya radformen med kryssrutor, och merkostnads- och försäkringsfrågan som förut. Foten har *Tillbaka* och *Spara projektet*. Utkastet, *Börja om* och vart hon kommer efter sparandet är som förut.

**Frågorna** – att ändra svaren på ett befintligt projekt – får samma topprad med *Avbryt* och titeln, *Spara ändringar* fast i foten, och hjälptexterna bakom samma länk. Frågorna står där kvar under varandra: hon ändrar ett svar, och en fråga per skärm hade tvingat henne att stega sig fram till det.

#### Välj bland dina kvitton och Kvittona

**Välj bland dina kvitton** har toppraden med *Avbryt* och titeln, dagens text, kvittoraderna i den nya formen med kryssrutor och dagens rad för ett delvis kopplat kvitto. Foten har **"Lägg till {n} kvitton"** – *"Lägg till 1 kvitto"* för ett, och *"Lägg till"* när inget är valt.

**Kvittona** har samma rad med dagens *Lyft ut…*-länkar under, och toppraden med en väg tillbaka till projektet.

#### En orange knapp per skärm

Regeln från kvittosidorna gäller också här: varje skärm har högst en orange knapp.

### Sortera kvittona – beslutat av Kristoffer 2026-12-21

**Sorteringen nås bara i ett deklarationsförslag, efter försäljningen – beslutat av Kristoffer 2026-12-31.** Hans skäl: hon ska inte göra ett onödigt jobb medan hon äger, eftersom många deklarerar på annat sätt och aldrig behöver det. Frågorna är desamma, och de svar som redan finns står kvar. Hur ingången ser ut står under *Fliken Underlag och deklarationsförslaget*. Kvittolistans ingång nedan är historik.

*Sortera kvittona* nås från kvittolistan och från deklarationen, före och efter försäljningen. Där väljer hon ett eller flera kvitton som gäller samma arbete och svarar på frågorna för dem på en gång. Frågorna är projektflödets, och skicket när hon köpte frågas där, tidigt, som förut. Projektlistan och *Nytt projekt* är inte längre egna ingångar, och deras adresser leder till sorteringen. Ett projekt i databasen är ett sorterat arbete. Ingenting raderas och inga regler ändras. Där den här filen beskriver projektlistan, *Nytt projekt* eller valet av projekt på kvittots sida gäller sedan 2026-12-21 sorteringen.

**Ordet hög står inte i något hon läser – beslutat av Kristoffer 2026-12-21.** Hon *sorterar* kvitton, och en sorterad grupp heter *arbete* där appen måste tala om den. Kategorierna heter *Förbättring*, *Förbättring och reparation* och *Reparation och underhåll*, på sorteringen och överst på ett arbetes egen sida. Deklarationen och underlaget behåller sina ord.

**Sidan är en lista.** Överst, när kvitton inte är sorterade, ett kort med raden, meningen och den orange knappen. Knappen öppnar valet av kvitton, första skärmen i flödet, och därefter frågorna. Ett arbete vars frågor väntar står i ett eget kort med pricken och *"Frågorna väntar på svar"*. Sedan ett kort per kategori, i ordningen ovan, med kategorin som rubrik och en rad per arbete med namnet hon gav det, året och beloppet. Kvitton som saknar belopp eller datum kompletteras från kvittolistan och deklarationens frågor. Överst står *← Kvitton*.

**Kvittolistans ingång.** Kortet *N kvitton att sortera* leder till sorteringen från första kvittot, och med ett kvitto heter det *1 kvitto att sortera*. Ett utkast räknas inte, eftersom det inte går att sortera förrän det har ett belopp; utkasten har sin egen rad i listan. Gränsen var två till 2026-12-23, och då sa kvittolistan ingenting medan deklarationen sa *1 kvitto att sortera* (testrundan 2026-12-21, beslutat av Kristoffer 2026-12-23). Utan kvitton att sortera står länken *"Sortera kvittona"* ovanför listan, dämpad och högerställd. Den rör inte raderna.

| Var | Text |
|---|---|
| Sorteringens rubrik | *"Sortera kvittona"* |
| Raden överst, ett kvitto | *"1 kvitto är inte sorterat."* |
| Raden överst, flera, exempel | *"3 kvitton är inte sorterade."* |
| Raden överst, meningen | *"Svaren avgör om det är en förbättring eller en reparation."* |
| Raden överst, knappen | *"Sortera"* |
| Tom sida | *"Här står kvittona när du sorterat dem."* |
| Flödets titel | *"Sortera kvitton"* |
| Flödets sista knapp | *"Spara"* |
| Flödets rad om kategorin | *"Sorteras under"* |
| Steget efter skicket, frågan | *"Vad rörde arbetet?"* |
| Steget efter skicket, hjälptexten | *"Frivilligt. Svarar du kan appen fråga om du gjort samma sak förut."* |
| Under flödets rad om de valda kvittona, när en del inte hörde till bostaden | *"utan {belopp} som inte hörde till bostaden"* |
| Arbetets sida, under det som räknas med, exempel | *"65 090 kr på kvittona, varav ROT 12 000 kr avgår"* |
| Arbetets sida, under summan, när bostaden har flera ägare | *"räknas med i underlaget, för hela bostaden"* |
| Ett arbetes sida, kategorin överst, exempel | *"Förbättring och reparation"* |
| Bakåtlänken på sorteringen och på ett arbetes sida | *"← Kvitton"* |

#### En faktura för flera arbeten

**Beslutat av Kristoffer 2027-01-01.** En hantverkare har målat hallen och byggt ett staket, och allt står på samma faktura. Fakturan gick att dela, men bara från kvittots egen sida, och den som sorterar fick aldrig veta det.

**Under den första frågan i sorteringen står länken**, när hon svarar för ett enda kvitto som inte redan är delat. Den leder till *Dela upp kvittot*, där varje del har två fält: vad den gällde och beloppet. Fälten är tomma, och firmans namn står aldrig där. Raden längst ner säger vad som är kvar och blir grön när delarna går ihop. Vilket arbete en del hör till frågas inte här, det svarar hon på i sorteringen.

**Sedan kommer hon till *Vilka hör ihop?*, där varje del är en egen rad** med delens namn, *Del av {kvittot}* och delens belopp. Hon svarar för en del i taget, eller för en del tillsammans med andra kvitton. En del som är sorterad försvinner ur listan. ROT fördelas mellan delarna efter belopp, som i beräkningen. *Räkna inte med det* för en del betyder att bara den inte hörde till bostaden, och resten ligger kvar.

| Var | Text |
|---|---|
| Länken under den första frågan | *"Gällde kvittot flera saker? Dela upp det"* |
| Första delens fält | *"Vad gällde den första delen?"* |
| Andra delens fält | *"Vad gällde den andra delen?"* |
| Raden längst ner, exempel | *"12 000 kr kvar att fördela"* |
| Raden längst ner, för mycket, exempel | *"500 kr för mycket"* |
| Raden längst ner, när det går ihop | *"Delarna går ihop med totalbeloppet."* |
| Länken för en del till | *"Lägg till en del"* |
| Felet när en del saknar namn | *"Del 2: skriv vad delen gäller."* |
| Felet när delarna inte går ihop, exempel | *"Delarna blir 7 000 kr, men kvittot är på 10 000 kr. Ändra beloppen så att de går ihop."* |
| En dels rad i listan, exempel | *"Del av Blandad faktura"* |

**Arbetet heter efter sitt största kvitto**, inte efter det äldsta, när kvittona har olika namn. En del heter som delen.

**Frågan i deklarationen om ett osorterat kvitto leder direkt till sorteringen av just det kvittot när bostaden inte har något arbete**, inte till listan. Där finns båda vägarna: frågorna, och sist på första frågan *Räkna inte med det* med valets hjälptext under – samma ord och samma hjälptext som på kvittots sida och i en fråga i taget. Till 2026-12-23 ledde frågan till listan, två steg från valet, och valet hette *Det hör inte till bostaden* i sorteringen. Beslutat av Kristoffer 2026-12-23, efter testrundan. **Svaret leder tillbaka dit hon kom från**, checklistan eller frågorna i taget, både *Räkna inte med det* och ett sparat svar. Till 2026-12-27 ledde *Räkna inte med det* till sorteringen. Beslutat av Kristoffer 2026-12-27, efter testrundan.

**Har bostaden arbeten visar frågan i stället valen:** arbetena som valrader, *+ Ett nytt arbete*, som öppnar sorteringen av kvittot, och *Räkna inte med det*. Sorteringen kan bara skapa ett nytt arbete, så den som ville lägga kvittot i ett arbete hon redan hade kom inte vidare. **Tillbakalänken i sorteringen, till 2026-12-31 *Stäng*, leder till deklarationen och aldrig till en fråga i taget**, eftersom frågan i taget öppnar sorteringen igen så länge frågan är obesvarad. Ett sparat svar leder fortfarande tillbaka dit hon kom från. Rättat 2026-12-27 efter testrundan: Linas elfaktura från efter försäljningen gick inte att lägga i Köket, och *Stäng* ledde i en slinga tillbaka till samma sortering.

**Flödet visar namnet arbetet får, från första frågan – beslutat av Kristoffer 2026-12-23.** Överst står *"Arbetet kommer att heta"* och under det namnet appen föreslår, ur kvittonas anteckningar eller leverantör som förut, med länken *"Byt namn"*. Länken öppnar ett fält med namnet ifyllt, och det hon skriver där är det namn som sparas. Ett tomt fält är inget namn, och då sparas förslaget. Under namnet står antalet kvitton och beloppet. Någon egen fråga om namnet ställs inte. Till 2026-12-23 visade raden *"{första kvittot} och {n} till"*, och arbetet fick ett annat namn när det sparades. På arbetets sida står *"Byt namn"* under rubriken och leder till *Vad och var*, där namnet ändras.

| Var | Text |
|---|---|
| Flödet, ovanför namnet | *"Arbetet kommer att heta"* |
| Flödet och arbetets sida, länken vid namnet | *"Byt namn"* |

**Flödet frågar vad arbetet rörde när något byttes ut – beslutat av Kristoffer 2026-12-26.** Efter skicket vid förvärvet kommer ett eget steg, *"Vad rörde arbetet?"*, med samma knappar som på arbetets sida, under *Rum och platser* och *Delar och system*. *Annat* öppnar fritext, och flera går att välja. Steget är frivilligt: *Nästa* fungerar utan val. Hjälptexten under frågan säger att den är frivillig, och därför står raden *"Valfritt – du kan lägga till det senare."* inte där. Steget finns bara när svaret är att något byttes ut, eftersom det bara är då arbetet har en reparationsdel som frågan om samma del kan gälla. Svaret sparas på arbetet, som från *Vad och var*. Det ordnar listan i frågan om samma del, i sorteringen och vid försäljningen, och ändrar inget tal. Direkt efter steget kommer frågan om samma del, när den ställs. Till 2026-12-26 ställdes frågan bara på arbetets sida, bakom *Vad och var → Ändra*.

#### Frågan om samma del i sorteringen – beslutat av Kristoffer 2026-12-29

Steget kommer direkt efter *Vad rörde arbetet?*, i samma frågekort. Det finns när arbetet har en reparationsdel och hon äger något av minst ett annat arbete med en reparationsdel. *Nästa* fungerar utan svar. Svarar hon *Ja* visas de andra arbetena med en reparationsdel som hon äger något av, med kryssrutor, ordnade som frågan vid försäljningen: en enda lista, det senaste först, med månaden under namnet. Raden under listan ändras medan hon bockar, så att hon ser följden innan hon sparar. Inga belopp visas. Har två arbeten samma senaste datum frågar raden vilket som var senast.

| Var | Text |
|---|---|
| Frågan | *"Har du gjort det här förut?"* |
| Hjälptexten | *"Har samma del av bostaden reparerats eller bytts tidigare räknas bara den senaste gången. Vet du inte, kan du svara när du säljer."* |
| Svaren | *"Ja"*, *"Nej"* |
| Efter Ja, rubriken | *"Vilket arbete gällde samma sak?"* |
| Efter Ja, under rubriken | *"Välj ett eller flera."* |
| Raden, det nya arbetet är senast, exempel | *"Köksfirman 2022 räknas då inte. Bara det här arbetet räknas."* |
| Raden, flera, exempel | *"Köksfirman 2022 och Snickarn 2023 räknas då inte. Bara det här arbetet räknas."* |
| Raden, det äldre har en merkostnad, exempel | *"Köksfirman 2022 räknas då bara med merkostnaden. Bara det här arbetet räknas."* |
| Raden, det nya arbetet är äldst, exempel | *"Det här arbetet räknas då inte. Bara Kökshuset 2025 räknas."* |
| Raden, samma datum | *"Vilket gjordes senast?"* med arbetena som val |
| Sammanfattningen och arbetets sida, etiketten | *"Gjort förut"* |
| Värdet på det senare arbetet, exempel | *"Ersätter Köksfirman 2022"* |
| Värdet på det äldre arbetet, exempel | *"Gjordes om 2025 – räknas inte"* |
| Värdet på det äldre, med merkostnad, exempel | *"Gjordes om 2025 – bara merkostnaden räknas"* |
| Värdet när det senare arbetet är borttaget | *"Räknas inte"* |
| Värdet vid Nej | *"Nej"* |

Raden står inte i sammanfattningen när frågan inte ställts eller lämnats obesvarad. På arbetets sida har raden *Ändra*, som öppnar listan med bockarna ifyllda.

**Beloppet på flödets rad om de valda kvittona är det frågorna räknar med** – kvittona utan det som inte hörde till bostaden, före ROT – och inte kvittonas totalsumma. Det är samma tal som merkostnadsfrågan jämför med och som ändringen av arbetets kvitton visar. Skiljer det sig från kvittona står skälet på raden under. Beslutat av Kristoffer 2026-12-23; till dess visade raden totalsumman, och badrummet stod som 66 380 kr där och 65 090 kr i frågan.

**Texten överst på valet av kvitton var till 2026-12-31:** *"Välj ett eller flera kvitton som gäller samma arbete och svara för dem på en gång. Inget sparas förrän du trycker Spara. Lämnar du mitt i finns dina svar kvar i den här webbläsaren."* Godkänt av Kristoffer 2026-12-21. Arbetet sparas först när hon trycker *Spara*, och svaren dessförinnan ligger kvar i webbläsaren tills dess eller tills hon trycker *Börja om*.

### Ett kort i taget överst på startskärmen

**Korten är borttagna från översikten 2026-12-31**, beslutat av Kristoffer. Köpeskillingen och ägarandelen frågas i deklarationsförslaget och står under *Inställningar*. Köpeskillingen är obligatorisk i registreringen sedan 2026-11-04, så den saknas bara för äldre konton.

**Historik, ersatt 2026-12-13 av *Översikten, ny form* ovan**, i det som gäller hur många kort som står överst och i vilken ordning: högst två kort ovanför bostadskortet, i den ordning som står där. Beslutet nedan och dess skäl står kvar som det skrevs. Det som följer längre ned om köpeskillingens och andelens texter gäller fortfarande.

**Beslutat av Kristoffer 2026-12-12**, efter en genomgång av hur en ny användare vet vad hon ska göra härnäst. Ett sparat kvitto leder till översikten, och där nämndes projekt inte alls förrän hon själv skapat ett. Ingången fanns bara i kvittolistan. **Den första riktiga användaren la in tjugo kvitton, kände sig klar och gick aldrig vidare** – och den som bara rör sig mellan *Lägg till kvitto* och översikten möter aldrig kvittolistans kort.

**Överst på startskärmen står ett kort, aldrig två, i den här ordningen:**

1. **Kvitton utan projekt** – *N kvitton utan projekt*: det visas vid två eller fler. I kvittolistan visas samma kort från första kvittot sedan 2026-12-23, men här står det i tur med köpeskillingen och andelen, och ett kvitto ska inte skjuta undan dem.
2. **Frågan om bostaden** – köpeskillingen om den saknas, annars ägarandelen. Den visas när kvittokortet inte gör det, **också på en tom startskärm**, ovanför välkomstkortet.

Kortet om kvittona går först eftersom det är det som gör talen rätt för det hon redan lagt in. Andelsfrågan väntar inte för att den är mindre viktig, utan för att två kort i rad på skärmens topp drar blicken från *Lägg till kvitto* och läses som en att-göra-lista.

**Det river regeln från 2026-11-16 nedan**, att kort som rör talen inte visas innan det finns tal. Den ska stå kvar som historik, och motskälet är verkligt: andelskortets rad säger *"Talen i ditt underlag gäller hela bostaden …"* till någon som ännu inte har något underlag. Kristoffers bedömning är att frågan om andelen är rätt sak att möta när kontot är nytt – den är lätt att svara på, och hon vet svaret. **Vad som ska bevakas:** att den nya användaren svarar på andelen och sedan inte lägger till något kvitto. Syns det i främlingstestet är det kortets plats som ska prövas först.

Inbjudningskort, deklarationer och väntande inbjudningar är inte frågor till henne och omfattas inte av regeln.

**Historik, ersatt 2026-12-12 av *Ett kort i taget överst på startskärmen* ovan.** **Ett kort som frågar efter något som rör talen visas inte innan det finns tal.** Uppmätt 2026-11-16 på ett nyskapat konto: det allra första som mötte henne var *"Hur stor del av bostaden äger du?"* med motiveringen *"Talen i ditt underlag gäller hela bostaden tills du säger vilken andel du äger"* — till någon som hade noll kvitton och inget underlag. Kortet står över kortet som berättar vad appen är till för.

Det är samma fel som att fråga efter andelar vid inbjudan: ett besked om något som ännu inte hänt. **Korten av det slaget visas först när bostaden har minst ett kvitto**, och aldrig över välkomstkortet på en tom startskärm.

**Det gäller båda korten: ägarandelen och köpeskillingen.** Jag namngav bara andelskortet i prompten 2026-11-16 och trodde därför länge att köpeskillingskortet stod kvar på den tomma startskärmen. **Uppmätt 2026-11-22: det gör det inte.** Spärren gäller båda frågorna, ett prov fanns redan för köpeskillingen, och när spärren togs bort med flit föll båda proven. Agenten byggde alltså regeln och inte prompten — och meningen här stod kvar och anklagade koden i sex dagar.

**Ett arkiverat kvitto räknas som innehåll, och det är avsiktligt.** En bostad vars enda kvitton är märkta *Räknas inte med* har noll i underlaget men är inte ny: hon vet vad appen är, och ett välkomstkort vore det tomma svaret på fel fråga. **Kriteriet är *har hon lagt in något*, inte *finns det ett underlag*** — det första beskriver var hon är, det andra beskriver talen.

**Kortet säger vad som är nästa, inte *Fortsätt*.** *Lägg till köpeskillingen*, *Hur stor del av bostaden äger du?*. Ett generiskt *Fortsätt* tvingar användaren att klicka för att få veta vad appen vill, och det är en klickning för att läsa en fråga.

**Kortets underrubrik för köpeskillingen är:** *"Du för in den på K5 eller K6 den dag du säljer."*

**Verbet bär hela meningen.** *Du för in den* säger att talet ska till blanketten. Underrubriken sa till 2026-11-03 att köpeskillingen *står på* K5 och K6, vilket är motsatt håll — blanketten är tom tills hon fyller i den, och den som läser bokstavligt tror att talet går att slå upp där. Ett fel som är lätt att göra och svårt att se, eftersom meningen låter riktig.

**Underrubriken upprepar inte frågesidans hjälptext.** Kortet är en hänvisning, inte ett fält: det säger varför frågan är värd ett klick, och sidan bakom säger var talet finns. Samma innebörd, inte samma ord — och *du* gör i kortet det jobb *själv* gör i hjälptexten.

**Varje svar sparas när det ges.** Den som svarar på köpeskillingen och kliver ur har lagt till en köpeskilling – inte avbrutit något. Sparas allt först när flödet är klart är det inte att kliva ur utan att förlora sitt arbete, och det är den detaljen som är lättast att bygga fel.

**Att kliva ur är ett normalt sätt att använda flödet**, inte ett avbrott som ska varnas för. Nästa gång pekar kortet på samma ställe.

**Kortet försvinner när inget är obesvarat**, och kommer inte tillbaka. Det är skillnaden mot en ifyllnadsmätare: det här har ett slut.

**Inbjudan räknas inte som en fråga.** Den är ett erbjudande som dyker upp i samma stund andelen är under 100 %, och hoppar man över den kommer kortet inte tillbaka för det. Kortet håller reda på svar appen behöver för att räkna rätt, inte på erbjudanden.

**Kortet är inget steg i onboardingen.** Registreringen är två steg och slutar där. Inga stegnummer på startsidan, ingen fortsättning på en räknare som redan sagt *av 2*.

**Och att appen frågar är poängen, inte bara ett sätt att samla in ett fält.** En app som står tom efter registreringen ser ut att vänta på användaren. En som säger vad den vill veta – och vad svaret låser upp – ser ut att vara i gång.

**Ingen ifyllnadsmätare.** Varken *3 av 7 klart* eller en ring som fylls. Vi tog bort tröskelrutan därför att den gjorde arkivet till en skuld man ådrar sig, och en procentmätare över onboardingen är samma mönster i annan form. Kortet säger i stället vad nästa fråga är och vad svaret låser upp.

**Adressen är obligatorisk i registreringen.** Skälet är toppraden: den visar adressen på varenda skärm, och var fältet frivilligt satt den som hoppade över det en tom rad i appens mest synliga yta. Kravet är att något står där, inte att det är en riktig adress — fritext duger, och *Skogsstigen, torpet* är ett giltigt svar.

Att adressen alltid finns gör också att erbjudandet om att bjuda in alltid går att visa, eftersom en inbjudan matchas mot adressen.

**Köpeskillingens hjälptext säger varför fältet finns:** *"Står på köpekontraktet eller överlåtelseavtalet. Du behöver talet själv på blankett K5 eller K6 den dag du säljer."*

**Ordet *själv* bär meningen.** Utan det låter raden som att vi vill ha talet; med det säger den att hon kommer att behöva det oavsett. Det är skillnaden mellan ett fält som kräver något och ett som påminner om något.

**Satsen *", men det går att fylla i senare."* är struken 2026-11-04**, i samma beslut som gjorde fältet obligatoriskt. Den stod bara i registreringen och var sann bara där. Nu går det inte att fylla i senare, och en kvarlämnad sats hade varit en osanning på den enda plats där den fanns.

**Och varje plats använder de delar som är sanna och användbara där.** Hjälptexten byggs av två meningar:

| Del | Var |
|---|---|
| *Står på köpekontraktet eller överlåtelseavtalet.* | Inställningarna och kortet – frågan *var hittar jag talet?* gäller där hon är inne med avsikt |
| *Du behöver talet själv på blankett K5 eller K6 den dag du säljer.* | Kortet på startskärmen |
| *(ingen hjälptext alls)* | **Registreringen**, struket 2026-11-22 |

Den som ändrar köpeskillingen i inställningarna är där med avsikt och behöver inte höra skälet igen. Att upprepa det är brus på den skärm vars hela poäng är att visa värden i lugn och ro.

**Ett tomt fält ändrar ingenting, också för köpeskillingen.** Beslutat 2026-11-23, efter att agenten läste att inställningarna skriver `null` när fältet töms — **ett svar som är obligatoriskt i registreringen gick alltså att radera i inställningarna**, varpå kortet på startskärmen började fråga igen.

**Ägarandelen i samma formulär följer redan regeln**, och två fält bredvid varandra som behandlar ett tomt fält olika är inte en nyans, det är ett formulär som gör olika saker beroende på vilken rad man står på. **Tomt betyder *jag ändrade inget här***, aldrig *radera det jag sagt*.

**Regeln gäller hela kortet *Förvärvet*, inte bara köpeskillingen.** Utvidgat 2026-11-23, efter att agenten påpekade att köpkostnaderna i samma kort fortfarande skrivs som `null` när fältet töms. Det är samma fråga, och att svara på den ett fält i taget är hur ett formulär slutar vara ett formulär och blir sju. **Tomt betyder *jag ändrade inget här*, på varje rad i kortet.**

**Har något fält ett skäl att göra tvärtom ska skälet stå här**, och fältet ska i så fall ha ett uttryckligt sätt att nollställa — en knapp eller ett val, aldrig ett tomt fält som råkar betyda radera.

**Två fält hade ett skrivet skäl, och båda är ändrade 2026-11-23.** Tillträdesdatumet och ägarandelen raderades inte av ett tomt fält — de **stoppade hela kortet**, alltså också de ändringar hon gjort på andra rader. Agenten lämnade dem och pekade på skälen i `CLAUDE.md` i stället för att välja, vilket var rätt.

**Kravet gäller värdet, inte sparandet.** Att ett fält inte får bli tomt betyder att det sparade värdet står kvar, inte att resten av formuläret ska vägra. **Och min mening här om att *ägarandelen följer redan regeln* var bara halvsann** — andelen raderades inte, men kortet sparades inte heller, och med en sparad andel gjorde formuläret dessutom tvärtom mot utan.

**Vill hon ändra talet skriver hon ett nytt.** Vägen till *inget svar* finns inte, och ska inte uppfinnas nu: den dag någon faktiskt inte vet talet är åtgärden det uttryckliga *Jag vet inte* som står beskrivet ovan, ett aktivt val som lagrar null — inte ett tomt fält som råkar göra det tyst.

**Registreringen tappade hela hjälptexten 2026-11-22, och skälet är var hon befinner sig.** I registreringen svarar hon på frågor i följd för att komma in, och två meningar om en blankett hon aldrig sett är den enda texten i hela flödet som handlar om något annat än att komma igång. **Det är dessutom det enda stället där texten inte kan göra sin nytta:** den som inte minns köpeskillingen kan inte gå och hämta kontraktet mitt i en registrering — hon skriver ett tal eller vänder.

**Det river delvis regeln *Ett fält utan uttalat syfte ska inte efterfrågas alls***, och det ska stå skrivet. Skälet finns kvar på kortet och i inställningarna, alltså överallt där hon möter fältet igen — men i registreringen frågar appen nu efter ett tal utan att säga varför. **Det som ska bevakas är detsamma som när fältet blev obligatoriskt:** registreringar som börjar och inte slutar i det steget. Händer det är första åtgärden att pröva skälet som en kort rad igen, inte att göra fältet valfritt.

**Det är alltså inte två lydelser utan en text i delar.** Den som senare vill harmonisera dem ska läsa tabellen först: skillnaden är inte slarv, den är villkorad av var fältet står.

**Ett fält utan uttalat syfte ska inte efterfrågas alls.** Köpeskillingen frågades till 2026-10-28 utan att något läste den och utan att något sa varför, vilket är tveksamt mot dataminimering och den sortens fråga folk svarar fel på för att bli klara. Raden under fältet är det som gör frågan legitim, och den är sann även innan appen räknar något med talet.

**Andelen är den fråga som har en följd.** Den multiplicerar hela underlaget, och det är följden som får henne att svara – inte en mätare. Lydelsen är densamma som bekräftelsen vid försäljningen använder: talen i ditt underlag gäller hela bostaden tills du säger vilken andel du äger.

**Skriver hon mindre än 100 % kommer följdfrågan om att bjuda in.** Det ögonblicket är det enda i hela appen då *vem äger den andra halvan?* är en självklar fråga.

**Inställningarna är vägen tillbaka, inte vägen in.** Kortet *Tillgång* har knappen *Bjud in någon till bostaden* och visas alltid. Meningen här sa till 2026-11-04 att delningen ligger *"i inställningarna, där ingen letar"* – sant när den skrevs, eftersom det då var enda stället. Nu finns ögonblicket, och inställningarna bär det som den som ändrat sig går och hämtar. **Erbjudandet ska ändå inte komma tillbaka av sig självt.** Att hoppa över är ett svar, och ett erbjudande som återkommer är ett krav i förklädnad.

**Frågan är ett erbjudande och får aldrig bli ett krav.** Resten ägs ofta av någon som aldrig kommer att använda appen. Att hoppa över ska inte lämna något halvt, och **underlaget är riktigt ändå**: skriver hon 50 och stannar där visar underlaget hennes halva, vilket är precis rätt. Övriga delägare är inte användare, och deras andel ska inte representeras. Utan den meningen läses den uteblivna inbjudan som en lucka.

#### Appen räknar aldrig de andra delägarna

**Ingen text får säga *den andra delägaren*.** Bestämd form i singular påstår att det finns precis en till, och det vet appen inte: hon kan äga 60 % medan tre personer delar på resten. Det är samma regel som gäller antal överallt annars – appen räknar bara upp sådant den vet antalet på.

**Lydelserna är:**

| Var | Text |
|---|---|
| Underlaget vid andel under 100 % | *"Din ägarandel är under 100 %. Sammanställningen visar både hela bostadens belopp och din andel, så att övriga delägare kan använda samma underlag."* |

**Meningen om underlaget vid andel under 100 % visas inte när delägarna fick sina andelar vid olika tillfällen.** Ändrat 2026-12-05, efter testet med Sara och Ali: där visas bara egna belopp, och kortet *Det här förs till* säger att var och en fyller i sina. En mening om att *"övriga delägare kan använda samma underlag"* säger då motsatsen, och den som tror den för in en annan delägares tal. Sidan visar i stället samma inledning som för en ensam ägare.

*Övriga delägare* och *en delägare* är sanna vare sig de är en eller fyra. **Kortet *Tillgång* behåller sitt *Bjud in någon till bostaden*** – den raden gäller åtkomst till ett arkiv och inte ägande, och ska därför inte heller säga *delägare*.

Knappens och rubrikens lydelse stod inte i den här filen förrän 2026-11-09 och vaktades därför inte av något test. Det är samma lucka som lät kortets underrubrik glida i tre veckor.

**Erbjudandets text och sidans rubrik står sedan 2026-12-18 under *Steget Bjud in en delägare*.** Erbjudandet är inte längre en knapp på andelsskärmen utan ett eget steg, och meningen *"Ditt underlag visar din del."* bär det som erbjudandets text bar: att underlaget är riktigt utan inbjudan.

#### Andelsskärmen svarar medan hon skriver

Skärmen bestod till 2026-11-04 av ett fält, en hjälptext och en knapp, med tom yta under. **Den gjorde ingenting när hon skrev.** Talet kvitterades först efter att hon sparat, i ett eget steg efteråt, och däremellan såg kortet likadant ut vad hon än skrev. Erbjudandet om att bjuda in flyttar därför in i samma kort.

**Fältet bär sin enhet.** Platshållaren *t.ex. 50* säger inte femtio vad. Ett `%` i fältet gör det, och etiketten behöver då inte bära enheten.

**Talet ekas tillbaka under fältet:** *"Du äger 50 %."* Det är det billigaste sättet att få kortet att svara, och det är kvittot hon annars fick vänta på till nästa skärm.

**Är andelen under 100 % följer erbjudandet direkt under ekot**, i samma kort. *"Spara ägarandelen"* förblir primärknappen och inbjudan en sekundär – erbjudandet får inte ta över vägen framåt, eftersom det inte är en fråga appen behöver svar på.

**Men inte vid varje tangenttryck.** Den som skriver 100 passerar 1 och 10 på vägen, och ett block som visas på tecken skulle blinka fram två gånger innan det försvinner. Ekot och erbjudandet visas när talet stått stilla en stund – aldrig mitt i en inmatning.

**Inte heller när fältet tappar fokus.** Så stod det till 2026-12-09, och det gjorde knappen omöjlig att träffa: fokus lämnar fältet när fingret trycks ned på *Spara ägarandelen*, ekot och erbjudandet skjuter då ned knappen, och släppet landar bredvid. Ingenting sparades och sidan stod kvar utan besked. Uppmätt i produktionen med riktiga klick. Den som trycker Spara innan talet stått stilla sparar direkt och ser andelen på nästa skärm. Beslutat av Kristoffer 2026-12-09.

**Ett fel från ett tidigare försök försvinner när hon ändrar talet.** Har hon tryckt Spara med ett tomt fält står meningen om det tomma svaret under fältet; den gäller inte talet hon skriver sedan. Är det nya talet ogiltigt visar fältet sitt eget fel. Beslutat av Kristoffer 2026-12-09; till dess låg det gamla felet kvar under ett giltigt tal.

**Detsamma gäller varje andelsfält:** kortet *Förvärvet* i inställningarna, bekräftelsen av andelen vid försäljningen, inbjudan och frågan före en återkallelse. Ett fel servern gav vid förra försöket försvinner när hon ändrar i formuläret – i Förvärvet och inbjudan vilket fält som helst, i de andra två andelen, som är det enda fältet. Beslutat av Kristoffer 2026-12-09; till dess låg det kvar i de tre sista.

**0 avvisas.** Regeln i `CLAUDE.md` säger att ett lagrat 0 ska avbryta beräkningen, eftersom ett nollvärde som nått fram betyder att en null lästs som tal. Fältet får därför aldrig släppa igenom ett 0.

**Lydelsen är:** *"Ägarandelen måste vara mer än 0 %, t.ex. 50 eller 100."*

Meddelandet säger vad som gäller och visar vad hon ska skriva i stället. Ett avvisande utan exempel lämnar henne med frågan vad appen då vill ha — och just här är den frågan rimlig, eftersom 0 inte är ett orimligt svar för den som lagts in för att hjälpa till. Att det ändå inte går är vårt skäl och inte hennes, så raden argumenterar inte, den visar vägen vidare.

### Ägarandelen har inget förval

**Fältet är tomt tills användaren svarat.** `agarandel` är nullbar utan förval, och null betyder *inte angiven* – inte 100 %.

Så länge fältet har förvalet 100 finns inget sätt att skilja *hon äger allt* från *hon har inte svarat*, och allt som byggs ovanpå blir en flagga som håller reda på vad en annan flagga betyder. Den som äger halva sin bostad och registrerat sig ensam har aldrig haft anledning att röra fältet, och hennes underlag är därför dubbelt så stort som det ska vara – ända till försäljningen. Felet går åt det höga hållet och syns inte förrän det räknas.

**Samma sak gäller `nybyggd_vid_forvarv`.** Den styr hela reparationsgrenen och har förvalet nej, skyddat av en extra flagga för vem som faktiskt svarat. Den ska också bli nullbar. Det är bara förvalet som ska bort, och flaggan med det. **Byggt:** båda bostadsfrågorna är nullbara utan förval, och flaggan är borta. Frågan ställs sedan 2026-12-03 direkt efter det första projektet med ett byte, med deklarationens checklista och försäljningen som reserv – se *Skickskalan* i CLAUDE.md.

**Sedan 2026-12-03 når det här läget aldrig deklarationen.** Ägarandelen är en obligatorisk fråga där, och inga belopp visas förrän den är besvarad (CLAUDE.md, *Deklarationerna*). De fem styckena nedan, till och med *Men deklarationssidan spärras aldrig*, beskriver vyn före det beslutet och är historik.

**Ett tal som hänger på en obesvarad andel säger det, intill talet.** Raden *Ägarandel* bär tillägget *Inte angiven* med en länk till steget, och **raden som bär *Förs till*-talet säger att det gäller hela bostaden** – inte i en ruta ovanför, utan där ögat landar när det läser av siffran.

Lydelsen är: *"Talet gäller hela bostaden, eftersom din ägarandel inte är angiven."* Ett led och inte två — orsaken hänger på påståendet i stället för att stå bredvid det som en andra upplysning. Raden *Ägarandel* bär handlingen, *Ange ägarandelen*, och den ska inte sägas två gånger på samma skärm.

Skälet är att det här läget annars är oskiljaktigt från ett bekräftat helägande. Hon får hela bostadens tal märkt med den ruta det ska föras till, vilket är rätt om hon äger allt och dubbelt för mycket om hon äger halva. En ruta högst upp läses en gång och glöms; raden intill talet läses varje gång talet läses.

**Talet självt ändras inte.** Samma avrundning uppåt, samma etikett, samma siffra som om hon angett 100 %. Att ge henne ören i stället för kronor, eller att plocka bort etiketten, vore att straffa henne för en obesvarad fråga i samma stund vi bestämt att inte spärra. **Det är ett annat läge än när andelarna inte går ihop** – då vet appen inte vems talet är, och då faller etiketten bort.

**Men deklarationssidan spärras aldrig.** Den som öppnar den gör det för att få sina två tal, ofta med deklarationen framför sig, och att vägra visa dem för att ett fält är obesvarat är en spärr i produktens sämsta ögonblick. Spärren hör hemma i bilagepaketets kompletteringssteg, där den redan är beslutad och där användaren begär ett färdigt dokument.

**Migreringen hör till det här beslutet och inte till en senare städning.** Varje befintlig rad måste få svaret på frågan *var 100 ett svar eller en gissning?*, och det går inte att veta i efterhand. Så länge all data är testdata är svaret gratis: allt sätts till null. Efter lansering finns inget riktigt svar alls.

Storlek hör hemma i inställningar, inte här. Den används inte i någon beräkning och behövs inte för att komma igång.

**Adressfältet är alltid ett vanligt textfält.** När en adresstjänst är inkopplad visas förslag under fältet medan man skriver, och väljer man ett förslag fylls ort, `place_id` och koordinater i automatiskt. Men fältet får aldrig kräva ett valt förslag: nybyggda adresser, fritidshus och lantliga lägen saknas ofta i registren, och ett fält som bara accepterar träffar låser ute dem. Skriver användaren fritext sparas texten och koordinatfälten lämnas null.

**Uppslagningen fyller i orten, men skriver aldrig över det användaren skrivit.** Ändrat 2026-10-20, efter att *Enköping* blev *Älta* utan ett ord. Den fyller i när fältet är tomt, och när det som står där kom från en tidigare uppslagning — annars skulle ett andra adressval behålla den första adressens ort. Uppslagningen är asynkron, så fältet läses när svaret kommer och inte när adressen valdes; en ort som skrivs medan svaret är på väg överlever också.

**En sparad ort ersätts när hon väljer ett förslag, en ort hon skrivit nu gör det inte.** Beslutat av Kristoffer 2026-12-23, efter att Svartbäcksgatan 15 i Uppsala fick stå kvar med orten Borås i inställningarnas kort *Bostaden*. Att välja ett förslag är att välja en adress i en ort, och en sparad ort som står kvar ger en bostad med två orter. Det hon skrivit i ortfältet sedan sidan öppnades rör uppslagningen fortfarande aldrig, och skriver hon adressen fritt rörs orten inte alls. När uppslagningen bytt en ort som stod där står en mening under ortfältet. Till 2026-12-23 räknades en sparad ort som hennes, och den som bytte till en adress i en annan ort fick byta orten själv.

**Förslagslistan öppnas bara medan adressfältet har fokus.** Ett svar som kommer efter att hon lämnat fältet öppnar den inte, och en sökning som väntar avbryts när hon lämnar det. Till 2026-12-23 kunde ett sent svar öppna listan över nästa fält, i registreringen över datumfältet (testrundan 2026-12-21). Listan stängs av Escape, av att hon lämnar fältet och av att hon väljer, i registreringen och i inställningarna.

| Var | Text |
|---|---|
| Under ortfältet, när ett valt förslag bytt orten | *"Orten är ifylld från förslaget du valde."* |

**En flytande lista får aldrig täcka en knapp som utför något.** Förslagslistan ligger `absolute` och utanför flödet, så den flyttar ingenting när den stängs — men med fyra eller fem förslag är den hög nog att lägga sig över *Spara bostad*. Ett tryck där **väljer ett förslag i stället för att spara**, och eftersom adressen byts och listan stängs ser det ut som att ingenting hände. Nästa tryck sparar, och användaren har lärt sig att appen behöver två tryck.

Listan har därför en egen höjdgräns med egen skroll, satt så att den inte når ned till knappen som sparar: **tre förslag.** I registreringen är marginalen ett fyrtiotal pixlar, i inställningarna flera hundra. Allt som kan variera — ett felmeddelande, en hjälptext som bryts på fler rader, ett extra fält för bostadsrätt — gör avståndet **större**, och måtten är i `rem`, så förstorad text skalar listan och avstånden lika mycket.

**Uppmätt i produktionen 2026-10-20**, i inställningarnas kort: listan slutar vid 523 px och *Spara* börjar vid 842 px, alltså 319 px fritt. Listan **täcker däremot upplåtelseformens knappar nästan helt** (471–525 px). Det är tillåtet av regeln ovan — de är ett fält i samma steg och en felträff där byter adressen synligt — men det är mätt och inte uppskattat, och värt att veta om någon senare trycker fel där. **Registreringen är uppmätt samma dag på ett nytt konto:** listan slutar vid 723 px och *Spara bostad* börjar vid 797 px, alltså **74 px fritt** — mot de 46 px som räknats fram ur klasserna. Uppskattningen låg åt det försiktiga hållet, vilket är rätt håll. Och knappen sparade på **första** trycket med listan öppen.

**Det som kan bryta den är en ändring av formuläret, inte en felräkning.** Flyttas eller tas Ort eller Köpeskilling bort i registreringen försvinner marginalen.

**Det hände 2026-12-13, och i registreringen öppnas listan därför uppåt.** När orten slutade vara ett fält under adressen (se *Registreringsflödet*) slutade listan 76 px nedanför överkanten på *Spara bostad* vid 390 × 844, uppmätt i Chrome av provet för listan. Den lägger sig nu över tillträdesdatumet och upplåtelseformen – fält i samma steg – och provet mäter att den varken når knappen under eller rubriken över, ovanför vilken *← Bakåt* och toppradens länk står. Med tangentbordet uppe på en telefon är det dessutom ovanför fältet det finns plats. I inställningarnas kort öppnas den nedåt som förut. Regeln och talet står därför i en kommentar vid höjdkonstanten, så att den som ändrar formuläret ser att höjden måste prövas om. **En regel som bara bor i `docs/` skyddar inte den som aldrig öppnar `docs/`** — den som bor intill talet den gäller gör det. **Att i stället lägga listan i flödet löser fel problem** — då flyttar knappen sig när listan stängs, vilket är den mekanism vi först trodde på och som koden friade. Och att stänga listan på `mousedown` hjälper inte: trycket har redan landat på ett förslag.

**Regeln bakom, i sin rättade form.** Här stod först att ett flytande lager får skymma text men aldrig en träffyta. **Den regeln går inte att uppfylla och ska inte stå kvar som ett mål**: en lista under ett fält ligger alltid över nästa fält — ortfältet börjar ett tjugotal pixlar ned — så redan första förslaget bryter mot den. En regel som förbjuder ett helt vedertaget mönster lär bara läsaren att regler går att strunta i.

Så här lyder den i stället:

> **Ett flytande lager får täcka fälten i samma steg. Det får aldrig täcka kontrollen som avslutar eller lämnar steget.**

Skillnaden är vad en felträff ser ut som. Trycker du där ortfältet borde vara och får ett förslag valt, byts adressen synligt och listan stängs — du ser vad som hände och kan ångra det. Trycker du på *Spara* och får ett förslag valt **händer ingenting du väntade dig**, och slutsatsen blir att appen inte svarade. Det är den tysta felträffen, och den lär användaren att appen behöver två tryck.

Skriven 2026-10-20 efter att den första lydelsen visade sig omöjlig. **Jag skrev en absolut regel om en layout jag inte sett**, och det är samma fel som att påstå något om kod ingen läst — bara att det här gick att upptäcka på en gång.

Tjänsten får inte heller blockera. Svarar den inte, eller saknas nyckel, fungerar fältet som vanlig fritext utan felmeddelande – förslagen är en hjälp, inte ett krav.

**Inget förval på en uppgift som styr beräkningen och sätts en gång.** Upplåtelseformen var förvald som bostadsrätt. Den som äger ett hus och inte trycker på kortet registrerade alltså en bostadsrätt – och det styr den bakre tidsgränsen (1974 i stället för 1952), vilken blankett underlaget pekar mot, och om kapitaltillskott är relevant. Upptäckt 2026-10-02.

Regeln är bredare än fältet: **ett förval är ett svar användaren inte gav.** Det är acceptabelt när valet är lätt att ändra och syns igen – men upplåtelseformen sätts en gång, i registreringen, och visas sedan bara i inställningarna. Felet är osynligt tills den dag underlaget är fel, vilket kan vara tjugo år senare. Då ska fältet inte ha något förval, och steget ska inte gå att passera utan ett val.

**Två fält bröt mot regeln till beslutet 2026-10-28.** Ägarandelen hade förvalet 100 % i schemat, och *nybyggd vid förvärvet* förvalet nej, det andra skyddat av en flagga för vem som faktiskt svarat. Båda är nullbara utan förval sedan dess, och flaggan är borta (se *Ägarandelen har inget förval* ovan, och CLAUDE.md, *Andelen är null tills den besvarats*).

Följden är att upplåtelseformen bär samma markering för obligatoriskt som de andra obligatoriska fälten. Att den saknade markeringen var en följd av förvalet, inte ett eget beslut.

Upplåtelseform väljs med klickbara kort i rad, inte radioknappar. Korten är lättare att träffa på mobil och tydligare att avläsa. **Två kort: Bostadsrätt och Villa eller radhus.** Fritidshus är skattemässigt en fastighet och behöver inget eget val – ett tredje kort måste ändå mappa till samma värde och skapar en distinktion som modellen inte har.

### Inloggningssidan

**Ramen ändrades 2026-12-13**, beslutat av Kristoffer med designförslaget för registreringen. Inloggningen ser likadan ut på telefon och dator: ett centrerat kort, ingen delad skärm. Uppe till vänster textlänken *"← Till startsidan"*. Centrerat ovanför kortet husmärket i 52 px, rubriken *Kvittobo* i 28 px och raden om vad appen är. I kortet, uppifrån: *E-post*, *Lösenord* med ögat, primärknappen *Logga in*, den centrerade länken *Glömt lösenordet?*, en avdelare med texten *Ny här?* i mitten, och sandknappen *Skapa konto*. Den orange fyrkanten framför namnet är borta, och namnet har landningssidans husmärke i stället.

**Läget *Välkommen tillbaka*.** Kommer hon från rutan *Du har redan ett konto* i registreringen blir rubriken *"Välkommen tillbaka"* och raden under *"Skriv ditt lösenord, så kommer du till dina kvitton."* E-posten står ifylld i ett vanligt fält som går att ändra, och markören står i lösenordsfältet. Avdelaren och *Skapa konto* visas inte i det läget – hon har just fått veta att hon har ett konto. Markeringen bärs i flikens tillstand, som adressen, och läses en gång.

**Fel e-post eller lösenord står i en egen ruta ovanför knappen**, med bakgrund `--fel-yta` och text i `--accent-mork`, och med länken *Glömt lösenordet?* i samma ruta – det är i det ögonblicket hon behöver den. Rutan är fortfarande inte kopplad till något fält, av skälet längre ned. Övriga fel står som förut.

Kortet ligger vertikalt centrerat i sidan. Klistrat mot överkanten med en halv skärm tomhet under ser sidan ut som en tom vy som inte hunnit ladda klart.

**Raden under logotypen säger vad appen är**, inte "Logga in för att fortsätta". Den som landar här utan konto ska förstå vad Kvittobo gör innan hen bestämmer sig – en mening räcker: spara kvittona på det du gör med bostaden, dra av dem den dag du säljer.

**Lösenordet töms bara när det kan ha varit fel.** Alltså vid *"Fel e-post eller lösenord."* — där är det rimligt att skriva om. Vid allt annat, och tydligast när inloggningstjänsten inte svarar, är tömningen ren förlust: lösenordet var sannolikt rätt och felet låg någon annanstans.

**Och vilket fel det var ska komma som en kod, inte utläsas ur meningen.** Servern svarar i dag med en färdig svensk mening och ingenting annat, så det enda sättet att skilja fallen åt är att jämföra text — vilket går sönder första gången någon skriver om en formulering. Svaret bär därför en orsak: *uppgifter*, *kontakt* eller *annat*.

**Ingen engelska når användaren.** Översättningen av inloggningstjänstens fel föll igenom till leverantörens råa text för allt oväntat. Det som inte är översatt får en svensk reservmening, och originalet loggas med namn, status och kod i stället för att visas:

> *"Det gick inte att logga in just nu. Försök igen om en stund."*

**För många försök översätts med avsikt**, eftersom det är det enda av de oväntade felen en vanlig användare faktiskt kan råka ut för:

> *"För många försök. Vänta en stund och försök igen."*

Orsaken är *annat*, så lösenordet står kvar — hon har inte skrivit fel, hon har skrivit för ofta.

**Och felet känns igen på sin klass, inte på sin text.** Ett 5xx-svar utan JSON fick statusraden som meddelande och visades rått som *"Bad Gateway"*, eftersom kontrollen letade efter ordet *fetch*.

**De två vägarna in har olika tyngd, och hjälplänken en tredje.** Att ge dem samma utseende gör att den som ska skapa konto inte hittar dit.

| Väg | Utseende |
|---|---|
| Logga in | Primärknapp, orange, full bredd |
| Glömt lösenordet? | Textlänk i `--text-sekundar`, centrerad under *Logga in* |
| Skapa konto | Sekundärknapp i `--sand` med `--text-primar`, full bredd, under avdelaren *Ny här?* |

**Glömt lösenordet? flyttade upp över avdelaren 2026-12-13.** Till dess stod den under båda knapparna. Den hör till inloggningen – det är den som inte kommer in som behöver den – och avdelaren skiljer nu det som gäller ett konto hon har från vägen till ett nytt.

**Textlänken är dämpad med storlek, inte med färg.** Den stod först i `--text-dampad`, vilket bröt mot regeln under *Färger*: den tonen bär bara text ingen behöver läsa. Den här är vägen ut ur ett låst läge och är precis den text som måste gå att läsa av den som redan är frustrerad.

Sekundärknappen har samma form och höjd som primärknappen. Att skapa konto är en väg in i produkten, inte en fotnot – men den är inte handlingen den här sidan finns för, och därför bär den inte orange.

**Den som glömt sitt lösenord måste se en väg som säger det.** Länken heter *Glömt lösenordet?* och ligger under *Logga in*. En app man loggar in i två gånger om året är den app där lösenordet oftast är borta.

**Inloggning med e-postlänk är borttagen ur gränssnittet 2026-10-01.** Den fungerade inte – utgående mejl var inte uppsatt då – och en väg in som inte fungerar är sämre än ingen väg alls: den ser ut som räddningen för den som inte kommer in, och lämnar hen sedan utan besked. Den var dessutom aldrig det rätta svaret på ett glömt lösenord; ingen som står och inte minns sitt lösenord läser "Logga in med e-postlänk i stället" som lösningen på just det. Den kan komma tillbaka senare, som en bekvämlighet och inte som en reservväg.

**Borttagandet gäller gränssnittet, inte rutten som tar emot länken.** Återställningsmejlet landar på samma ställe, så den som river ut e-postinloggningen och tar rutten med sig har tagit bort återställningen också, utan att det syns på inloggningssidan.

**Det minskar inte beroendet av mejl, det ökar det.** E-postlänken var i praktiken den enda väg tillbaka in som inte krävde ett minne av lösenordet. Utan den är återställningsmejlet den enda, och det måste alltså fungera på releasedagen – inte strax efter.

**Återställningen säger aldrig om adressen finns.** Oavsett vad som skrivs in står samma besked: att om adressen finns hos oss är ett mejl på väg. Att svara olika vore att låta vem som helst ta reda på om en viss person använder tjänsten, och det är en uppgift om någon annan som vi inte har rätt att lämna ut.

Beskedet säger också vad man ska göra om inget kommer – titta i skräpposten, och kontrollera att adressen stavades rätt – eftersom det är den vanligaste orsaken och den enda användaren kan åtgärda.

**Glömt lösenordet har samma ram som inloggningen sedan 2026-12-13**, med *"← Tillbaka till inloggningen"* uppe till vänster, rubriken *Glömt lösenordet* och raden *"Vi skickar en länk där du väljer ett nytt lösenord."* E-posten är ifylld om den finns i flikens tillstand. *Nytt lösenord* har samma ram.

**När länken skickats ersätts formuläret av en bekräftelse**, centrerad: en rund grön bricka med en mejlikon, rubriken *"Kolla mejlen"*, beskedet ovan ordagrant, och sandknappen *"Skicka igen om 42 s"* som räknar ned de sextio sekunderna och sedan heter *Skicka igen*. Under den står textknappen *Ändra adressen*, som tar tillbaka formuläret med adressen ifylld – beskedet ber henne kontrollera stavningen, och det måste då gå att rätta den.

**Länken i mejlet leder till en sida som bara sätter ett nytt lösenord**, och loggar in personen när det är gjort. **Startskärmen säger då *"Ditt nya lösenord är sparat."*** i en grön rad överst, med samma form och samma kryss som *Kvittot är sparat*. Beslutat av Kristoffer 2027-01-01. Är länken använd eller för gammal säger sidan det i klartext och erbjuder att skicka en ny, i stället för att visa ett formulär som inte kan fungera.

**Kommer en oanvändbar länk in mot inloggningssidan** står det på samma plats som inloggningens övriga fel: *"Länken gick inte att använda – den kan redan vara använd eller för gammal. Logga in med ditt lösenord, eller välj Glömt lösenordet? för att få en ny."* Ett nyare inloggningsfel tar över platsen. Beskedet nämner båda vägarna vidare, eftersom den som klickat på en död länk inte vet vilken av dem som gäller för just hen.

**Adressen följer med mellan vägarna in.** Beslutat 2026-10-21. Den som skrivit sin adress på inloggningen och sedan inser att hon behöver skapa ett konto ska hitta adressen ifylld i registreringen — och tvärtom, och likaså på vägen till *Glömt lösenordet*. Uppmätt samma dag: i dag följer ingenting med, fältet står tomt på andra sidan.

**Det gäller alla fyra övergångarna**, och den mest uppenbara är den vi själva byggt: *Logga in i stället*, som visas när adressen redan finns. Appen har just sagt *"den här adressen har ett konto"* — att då möta ett tomt fält är nästan en förolämpning.

**Lösenordet följer aldrig med.** Bara adressen.

**Och adressen ligger aldrig i en URL.** Inte som frågeparameter, inte i en länk. En adress i en adressrad hamnar i webbläsarhistoriken, i serverloggar och i referrer-huvuden, och det är en personuppgift på tre ställen den inte hör hemma. Den bärs i `sessionStorage` och försvinner när fliken stängs.

**Och den glöms när hon loggar ut.** Beslutat av Kristoffer 2026-12-08, efter en genomklickning där *Glömt lösenordet* fylldes i med adressen till kontot som just loggats ut. Fliken är inte personens: den som loggar in efter henne i samma flik ska inte mötas av hennes adress.

**Regeln skrevs som ett villkor för nytt arbete och visade sig vara en rättelse.** Uppmätt 2026-10-21: appen skickade redan adressen i URL:en på **två** ställen — *Logga in i stället* gick till `/login?epost=…`, och det gjorde även *Logga in för att ansluta* på inbjudningssidan. Den andra är värre: en inbjudningslänk är gjord för att skickas vidare, och den bar mottagarens adress i klartext i adressraden. Båda är borta, och inloggningen läser inte längre parametern.

**Lärdomen om `docs/`:** en regel om vad som *ska* gälla säger ingenting om vad som gäller. Den här stod i filen i ett dygn som ett krav på framtida arbete medan appen bröt mot den på två ställen — och det var en läsning av koden, inte regeln, som hittade dem.

**Nedräkningen till en ny länk räknas i webbläsaren, inte efter serverns svar.** Supabases minutspärr slår bara till för adresser som **har** ett konto. Ett besked byggt på serversvaret skulle därför säga en sak för befintliga adresser och en annan för okända — och därmed avslöja vilka adresser som finns hos oss, vilket är precis det återställningssidan i övrigt vägrar göra. Knappen är i stället overksam i sextio sekunder efter ett utskick, och inget felmeddelande: den som trycker igen har inte gjort fel, hon är otålig. I bekräftelsen räknar knappen själv ned. Står hon i formuläret medan spärren gäller – efter en omladdning, eller med samma adress efter *Ändra adressen* – är knappen overksam med den dämpade raden *"Du kan be om en ny länk om en stund."*

**Ändras adressen i fältet går knappen att trycka direkt**, så att en felstavning kan rättas utan att vänta ut en spärr som inte gällde henne.

**Spärren håller efter en omladdning**, beslutat av Kristoffer 2026-12-09. Den bärs i flikens tillstand, som adressen mellan vägarna in, och räknas från utskicket, inte från omladdningen. Står samma adress i fältet efter omladdningen är knappen overksam med samma rad. Beskedet om utskicket visas inte igen, och spärren glöms när hon loggar ut, som adressen.

**De tre sidorna på vägen in avvisar med egna meningar, inte med webbläsarens.** Byggt 2026-10-19: inloggningen, *Glömt lösenordet* och *Nytt lösenord* validerar själva, med samma regler för alla tre, och följer *När ett formulär vägrar* – mening vid fältet, `role="alert"`, `aria-invalid`, bindning, fokus på första felet. Innan dess lät de webbläsaren sköta `required`, och den flyttar ibland bara fokus utan ett ord. Det är sämre här än någon annanstans i appen: den som inte kommer in kan inte be om hjälp inifrån produkten.

**Ett lösenord skrivs en gång, och går att se.** Beslutat 2026-10-21, efter att Kristoffer märkte att nypa-lösenordssidan saknar bekräftelsefält och tyckte att det var skönt.

Han har rätt, men inte av det skäl som ligger närmast. **Ett bekräftelsefält finns inte för säkerhets skull — det finns för att man inte kan se vad man skrivit.** Det ber användaren göra samma sak blint två gånger, och fångar inte ens fallet där hon råkar skriva samma fel båda gångerna. Den bättre lösningen på samma problem är att låta henne se lösenordet: ett öga i fältet som växlar mellan prickar och text. Det löser felskrivningen direkt, kostar ingen extra inmatning, och är bättre på en telefon där tangentbordet gör fler fel.

**Det är samma mönster som produkten landat i tre gånger förut** — visa det riktiga talet i stället för att sätta en spärr, skriv ut talet i avvisningen i stället för att gissa en gräns. Nu: visa lösenordet i stället för att be om det två gånger.

Växlingen är avstängd från början, är en egen knapp som aldrig skickar formuläret, och finns på både nypa-lösenordssidan och inloggningen — **den som just satt ett lösenord är samma person som strax ska skriva in det igen.**

**Ett lösenord återges aldrig.** Inte i ett felmeddelande, inte i ett tomt-fält-besked, inte i felrapporteringen. Meningen säger att fältet saknas eller är för kort, aldrig vad som står i det.

**Och ett fel som gäller själva inloggningen pekar inte ut ett fält.** *"Fel e-post eller lösenord."* är med flit obunden: att lägga den vid e-postfältet vore att säga att adressen är fel, alltså att en adress finns eller inte finns hos oss. Det är samma uppgift om någon annan som återställningen vägrar lämna ut två stycken upp.

**Vägen tillbaka in i sitt konto är inte en bekvämlighet.** Ett arkiv man inte kommer in i är borta för sin ägare, oavsett att raderna finns kvar i databasen. Det är skälet att den här sidan måste vara byggd före release och inte efter.

### Emoji

**Emoji används inte någonstans sedan 2026-12-13.** Till dess var korten för upplåtelseform i registreringen det enda stället, för att valet skulle gå snabbare att avläsa och värma ett torrt formulär. Korten har nu egna ikoner ritade i appens tokens (se *Registreringsflödet*), som gör samma jobb och går att färgsätta – vilket var det skäl emojin aldrig klarade.

Inte heller någon annanstans. Inte i rubriker, knappar, meddelanderutor, tomma tillstånd eller notiser. Emoji renderas olika mellan plattformar, går inte att färgsätta och drar in ett uttryck som ligger utanför paletten – ett par stycken på ett ställe är en accent, spridda genom appen blir de brus.

Behövs symboler någon annanstans används tunna ikoner i `--text-sekundar`.

### Att skapa ett projekt

Skärmens rubrik är **"Berätta vad du gjort"**. Flödet är **tre steg**: *vad gjorde du och vad det rörde* → frågeträdet → välj kvitton och spara. Det går att avbryta när som helst; det som skrivits ligger kvar.

**Ny form 2026-12-13 (*Projektsidorna, ny form*):** topprad med *Avbryt*, en stegindikator med tre streck i stället för räknaren *1 av 3*, knapparna fast i foten, delen av bostaden i ett ark nedifrån och en fråga per skärm i steg 2. Där styckena nedan säger något annat om formen gäller det avsnittet; om frågornas innehåll och ordning gäller de som förut.

**Namnet och delen av bostaden står på samma skärm.** Slaget ihop 2026-11-19. De var två steg med ett fält respektive en knapprad, och båda svarar på samma sak: *vad gjorde du, och var*. Ett eget steg för en enda rad knappar är ett steg som bara kostar ett tryck.

**Frågan om vad projektet rörde är fortfarande frivillig**, och ligger under namnfältet. Att hoppa över den ska gå utan att först trycka sig förbi den.

**Och att den är frivillig måste synas.** Som eget steg kunde hon trycka *Nästa* förbi den; under ett fält med stjärna ser de två ut som ett set, och uppmätt på skärmen 2026-11-19 finns ingenting som säger att knappraden går att lämna. Under knapparna står därför en dämpad rad: **"Valfritt – du kan lägga till det senare."** Samma form som motiveringsfältets *"Valfritt, men bär bevisningen om kvitto saknas."*

**Namnet ställs först, och det är frågeträdets första fråga.** Skälet att namnet betyder något är att det hamnar i deklarationsunderlagets åtgärdskolumn. En rad som säger "K-Bygg Sverige AB" i stället för "Ny köksfläkt" är inte begriplig för någon som inte var där – och det är just därför frågan ställs där användaren tänker på vad hen gjorde.

**Kvittona väljs sist, inte först.** När projektet är beskrivet visas de kvitton som har något kvar att koppla, och hon väljer vilka som hörde hit. Vad *kvar att koppla* betyder står under *Ett delvis kopplat kvitto* nedan. Frågan är då *"vilka av de här hörde till badrummet?"* — hon vet vad hon letar efter, eftersom hon just skrivit namnet.

**Sista steget sammanfattar innan det sparar.** Ändrat 2026-11-18. Knappen hette *Spara* och stod under en kryssrutelista, alltså under det enda på skärmen som inte var det hon sparade. Ovanför listan står därför en sammanfattning av vad hon svarat — namnet, delen av bostaden, vad som gjordes, kvaliteten, skicket — och **vad det räknas som**, vilket är appens omdöme och det enda hon inte kunde förutse. Knappen heter **"Spara projektet"**.

**Och sparandet leder till projektlistan, inte till projektets egen sida.** Ändrat 2026-11-19. Sammanfattningen hon just läste är bekräftelsen; projektsidan hade visat samma uppgifter en gång till, vilket är den andra skärmen som visar samma sak. Listan svarar i stället på frågan hon har härnäst — *vad har jag nu?* — och är dessutom varifrån nästa projekt skapas.

**Inget femte steg.** Granskningen ligger i steg fyra, inte i en egen vy som ser ut som projektsidan. Två skärmar som visar samma sak är en skärm för mycket, och den regeln står redan under *Kvittots detaljvy*. Projektsidan efter sparandet är bekräftelsen.

**Sammanfattningen ligger på kortets egen yta, inte på `--yta-nedsankt`.** Den nedsänkta ytan är årsrubrikernas band, och ett band betyder *här börjar en ny grupp*. Sammanfattningen är innehåll, och den ska dessutom se ut som projektsidans faktaruta — det är samma uppgifter med samma etiketter, och likheten är hela poängen med att visa dem före sparandet.

**"Hur vet du det?" hör inte till flödet.** Fältet under skickfrågan bär bevisningen när kvitto saknas, och skicket är det mjukaste talet i hela beräkningen — det skalar hela reparationsdelen. **Men det är inte brådskande**, och ett fritextfält mitt i ett flöde kostar mer uppmärksamhet än det är värt där.

Det är samma princip som att uppdelning och projektkoppling görs i efterhand från kvittots detaljvy: det som inte måste fångas medan det går, fångas inte i inmatningen.

**Det hör hemma i *Ändra projektet*, inte som ett fält på projektsidan.** Jag skrev *"projektets egen sida"* 2026-11-18 och agenten byggde det ordagrant: ett redigerbart fält med en egen *Spara*-knapp mitt i en sida som annars bara visar. **Det bryter samma regel som kvittots detaljvy lyder under** – *allt som ändras ändras i ändringsläget* – och lär användaren att sidan ibland går att skriva i, utan att hon kan se när.

Fältet står därför i projektets redigering, direkt under skickfrågan där det hörde hemma i flödet. **Projektsidan visar motiveringen som en rad**, direkt efter *Skick vid förvärvet*, när den är besvarad – och inte alls när den inte är det, eftersom ett tomt valfritt fält som syns blir en påminnelse om något ogjort.

**Raden heter *"Hur vet du det?"*, alltså exakt som fältet.** Agentens val 2026-11-18, och rätt: en etikett som är en fråga besvaras av sitt värde, vilket är regeln här, och samma ord på båda ställena gör att hon känner igen sitt eget svar. Ett *Motivering* eller *Underlag* vore två namn på en sak, och det senare krockar dessutom med deklarationsunderlaget.

**Frågan ställs bara när skicket vid förvärvet är 0–2.** Agentens val, och det är rätt: ett lågt skick vid förvärvet är det som **ökar** avdraget, alltså det påstående som behöver bäras av något. Ett högt skick hjälper henne inte, och då är bevisningen ingen hon behöver. Finns redan ett svar visas fältet oavsett, så att ingenting hon skrivit blir oåtkomligt.

**En räknare säger var hon är, inte hur mycket som är kvar.** Uppmätt 2026-11-19 i skickflödet vid försäljningen: det stod *1 AV 8*, och efter ett besvarat prov *1 AV 7*, sedan *1 AV 6*. Siffran före *AV* stod stilla medan den efter krympte. **Att svara såg ut som att ingenting hände** — och den som räknar fel på det slutar räkna. Räknaren ska gå *1 av 8*, *2 av 8*, *3 av 8*: nämnaren ligger still, täljaren rör sig. **I skickflödet är nämnaren de åtgärder som saknade svar när hon började**, inte alla som frågan gäller. Med ett av tre besvarat går den *1 av 2*, *2 av 2*. Beslutat av Kristoffer 2026-12-27. **Sedan 2027-01-01 har skickfrågorna ingen egen räknare i deklarationsförslaget** (se *En räknare på alla frågor*).

**Framsteget räknas i steg, inte i frågor och inte i kvitton.** *"1 av 3"* räcker, utan ordet före. Stegen är alltid tre; frågorna inuti steg två varierar med grenen, och **det antalet sägs aldrig** – regeln under *Frågeträdet* gäller oförändrad. Rättat 2026-11-13 efter att agenten såg att orden sa *frågor* medan räknaren räknade steg, och minskat från fyra till tre 2026-11-19.

Här stod tidigare att skärmen också skulle säga *"N kvitton kvar"* och *"N projekt väntar på frågor"* — två räknare för två faser, från en modell som inte finns längre.

**Ersatt 2026-12-13 (*Projektsidorna, ny form*):** räknaren *1 av 3* är en stegindikator med tre namngivna streck. Regeln att antalet frågor aldrig sägs står kvar.

**Årtalet bredvid en åtgärd räknas ur dess kvitton, varje gång det visas.** Uppmätt 2026-11-19: skickflödet visade *Slipade golven · 2026* fast kvittot är från 2020, och *Målade om vardagsrummet · 2020* fast kvittot är från 2019. Projektlistan visade samtidigt rätt år för samma projekt. **Talet räknas alltså om på ett ställe och ligger lagrat på ett annat**, och det lagrade följer inte med när kvitton flyttas in eller ut.

Det är inte en prydnad: årtalet står bredvid frågan *"hur var skicket när du sålde?"* och är det enda som placerar åtgärden i tiden när hon ska minnas den. **Ett fel årtal där ber om ett svar på fel fråga.**

**Ordningen kommer ur samma tal som visas.** Skrivet 2026-11-20, sedan agenten sett att skickflödet och frågan om samma del **sorterade** på det lagrade året medan de **visade** kvittonas. Då kan en lista stå i en ordning som motsäger årtalen bredvid raderna, och den som läser tror att sorteringen är sönder. Båda är ändrade, och projekt utan kvitton hamnar sist. **Samma krav gäller varje annan lista som sorterar på ett projektår** — talet och ordningen får inte komma ur olika källor.

**Och ett projekt utan kvitton visar inget år alls**, inte innevarande. Ett projekt utan kvitton har inget belopp, och av samma skäl har det inget år. Sedan 2026-12-21 tas ett arbete som blir tomt bort, så stycket gäller bara ett tomt projekt från tiden före det. *2026* på ett nyskapat tomt projekt är ett påstående appen inte har täckning för.

**Ett arbete har ett eller flera kvitton, aldrig inget.** Allt man gör består inte av flera inköp, och ordet får inte göra ett bytt blandare till något större än det var, så ett arbete kan ha ett enda kvitto. Det skapas när kvitton sorteras, och blir det tomt tas det bort (se *Ett arbete som blir tomt tas bort*). Summan är kvittonas. Till 2026-12-21 stod här att ett projekt skulle gå att skapa av inget kvitto alls.

**Skickfrågan vid förvärvet måste dyka upp när svaret på fråga 4 är att något byttes ut.** Den är villkorad, inte borttagen – utan den kan en reparations avdragsrätt inte avgöras, och det är hela skälet till att frågorna ställs.

**Och den ställs nu utan att först veta om bostaden var nybyggd.** Till 2026-11-13 släcktes hela reparationsgrenen av ett nej på bostadsfrågan, som ställdes före. Nu ställs bostadsfrågorna vid försäljningen, så frågan om skicket kommer först. **Det är avsiktligt och ändrar inget tal:** var bostaden nybyggd vid förvärvet nollas reparationsunderlaget ändå i steg 3 av beräkningen, oavsett vad skicket säger. Priset är en fråga som visar sig ha varit onödig för de få som köpt nyproduktion. Alternativet vore att dra tillbaka en bostadsfråga in i projektflödet, vilket är precis det omläggningen gjorde sig av med.

**Sedan 2026-12-03 kommer frågan om första ägaren direkt efter det första bytet**, beslutat av Kristoffer. Den ställs inte i flödet utan efter sparandet: är bostadens frågor obesvarade leder *Spara* för ett projekt där något byttes ut till *Frågor om bostaden* i stället för till projektlistan, och samma sak gäller när ett projekt ändras till ett byte. Skickfrågan kan därför bara visa sig onödig i det första projektet med ett byte. Regeln står i `CLAUDE.md` under *Skickskalan*.

**Merkostnaden är den enda fråga i trädet som behöver ett belopp**, och den ställs därför bara när det finns ett. Spärren `0 < merkostnad < belopp` är Skatteverkets gräns och lättas inte – men på ett projekt utan kvitton finns inget belopp att väga mot, och en avvisning som säger *mindre än 0 kr* är en uppmaning ingen kan följa.

Frågan skjuts då upp i stället för att stoppa sparandet. Projektet sparas med sitt slag — *bättre kvalitet* betyder grundförbättring och reparation oavsett hur de två delarna fördelas — och **en upplysning på projektets sida bär sanningen tills frågan besvarats**, på samma sätt som när ett projekt krymper efter att svaret getts (`CLAUDE.md`, *Spärren och taket*).

**Fältet ligger därför i kvittosteget, inte i frågeträdet.** Agenten flyttade det dit 2026-11-13 och frågade om det var rätt läst. Det var det, och skälet är starkare än ordningen: svaret går inte att ge utan beloppet, och avvisningen ska skriva ut det riktiga talet i stället för att gissa en gräns. Fältet visas när ett valt kvitto har ett belopp.

**Och frågan ställs bakvänt mot hur den löstes till 2026-11-18.** Fältet hette *"Merkostnaden för den högre kvaliteten"* och bad om en **skillnad mot något som aldrig hände** – en motfaktisk uppskattning, svår även för den som vet exakt vad hon köpte. Uppmätt av Kristoffer på skärmen: frågan gick inte att förstå.

**Den andra halvan av samma räknesak är lätt att svara på.** Etiketten lyder därför **"Vad hade ett likvärdigt byte kostat?"**, och appen drar själv ifrån. Ett enklare kök, plastmatta i stället för parkett — den siffran kan en människa uppskatta. Skatteverkets eget exempel är dessutom formulerat precis så, som två priser och inte som en differens.

**Felet för ett tomt fält ska bära samma tal som felet för ett för stort.** Uppmätt 2026-11-24: skrivs ett belopp över gränsen lyder felet *"Ange ett belopp lägre än 62 287,50 kr – det är vad arbetet kostade före ROT-avdraget…"*, men lämnas fältet tomt lyder det *"Ange vad ett likvärdigt byte hade kostat, mer än 0 kr."* — **utan talet.**

**Och felet tar hjälptextens plats.** Hjälptexten namnger både talet och basen; felet som ersätter den gör det inte. **Siffran försvinner alltså i precis det läge hon ännu inte skrivit något**, vilket är när hon behöver den mest. Det tomma fältets fel ska därför namnge projektets belopp på samma sätt.

**~~Och det talet räknas på de kvitton som faktiskt ingår~~ — struket samma dag det skrevs, 2026-11-25.**

**Jag skrev att spärrens tal ska räknas på de kvitton som räknas. Det är fel, och agenten vägrade bygga det med rätt skäl:** regeln *Kostnader som faller bort senare får ändå sin del* i `CLAUDE.md` säger uttryckligen motsatsen. **62 287,50 kr är fördelningens bas, och den basen är hela projektet.** Ett kvitto daterat före tillträdet får sin andel av merkostnaden, och den andelen nollas sedan med resten av kostnaden — *premien hänger på utgiften, och en utgift som inte var din bär en premie som inte heller var din.*

**Hade förslaget byggts hade talen gått åt det farliga hållet.** Agenten räknade: en merkostnad på 11 000 kr skulle med min ändring hamna **helt** på det kvitto som ingår i stället för att fördelas, alltså ett större avdrag på samma utgift. Det är precis vad regeln finns för att hindra.

**Det som var sant i fyndet är något annat: ingenting säger henne det.** Projektsidan visade *Kvittona 55 807,50 kr* och lät raden för det utelämnade kvittot stå som alla andra, medan underlaget gav 3 853,10. **Två skärmar, samma projekt, inget som binder ihop dem.**

#### Ett arkiverat kvitto i ett projekt säger ingenting om att det är arkiverat

**Mätt av agenten 2026-11-25, utanför det jag bett om.** Ett kvitto som är markerat *Hör inte till bostaden* men fortfarande kopplat till ett projekt visas på projektsidan som **"Obetald – räknas i underlaget när den är betald"**, med **odämpat** belopp, och utan att någonstans säga att det är arkiverat.

**Tre fel i en rad.** Det räknas aldrig; det ingår inte i summan ovanför; och raden lovar motsatsen till båda.

**Raden ska säga *Räknas inte med*, med dämpat belopp**, precis som på kvittolistan — regeln finns redan, den når bara inte hit. **Och den hör inte till *varav*:** beloppet är inte med i summan, så det finns inget av summan att dra av.

**Ordningen mellan tillstånden är densamma som för tillträdet:** det som gör kvittot permanent utanför vinner över det som bara dröjer. Arkiverat slår obetald, tillträdet slår obetald.

#### Tillträdesraden bryter på negationen

**Uppmätt 2026-11-25, vid 360 px på både projektsidan och Kvittona:**

> Daterat före tillträdet · räknas
> **inte i underlaget**

**Första raden slutar på *räknas*, bredvid ett belopp på 50 287,50 kr.** Den som skummar läser att kvittot räknas, och det är motsatsen. Samma fel som i summan, i en rad som står tätare intill ett tal.

**Ett hårt mellanslag i *räknas inte*** — samma remedium, samma skäl. Raden står ensam i sin `<p>` och delar inte plats med någon knapp, så den tränger inte undan något. **Men det ska mätas efteråt**, eftersom det var grannen som fällde avgörandet i summan.

#### Nybyggd-förklaringen håller ihop av en slump

**Uppmätt samma dag:** *"Allt var nytt vid tillträdet, så reparationer räknas inte."* bryts över fem rader i en spalt på omkring 113 px, och **räknas inte.** hamnar ihop — men bara för att orden råkar falla så. **Ingenting håller dem.**

**En slump är inte en design.** Ett hårt mellanslag kostar ett tecken och gör utfallet avsiktligt. Ändras ett ord i meningen, eller typsnittet, faller det annars isär utan att någon rör raden.

#### Obetald lovar något den inte kan hålla

**Avgjort 2026-12-21: *obetald* finns inte längre**, så raden nedan visas aldrig. Stycket står kvar som historia.

**Hittat av agenten 2026-11-25, läst i koden.** Ett kvitto som är daterat **före tillträdet** och saknar betaldatum visar raden *"Obetald – räknas i underlaget när den är betald"*.

**Det är inte sant.** Tillträdesgränsen prövar kvittots datum, inte betaldagen — regeln står under *Datum*. Kvittot räknas alltså **aldrig**, hur den än betalas.

**Och det är en osanning av det slag som kostar.** Hon lämnar det i tron att en sak återstår, och den saken finns inte. Raden ska i det läget säga vad som faktiskt gäller:

> **Daterat före köpet · räknas&nbsp;inte i underlaget**

**Alltså samma rad som ovan, och det är rätt att de blir lika**: båda säger att kvittot inte räknas, och det ena skälet är starkare än det andra. **Tillträdet avgör först; betalningen spelar ingen roll när datumet redan är utanför.**

#### Ett kvitto som ingår i basen men inte i avdraget säger det på sin rad

**~~Raden bär tillståndet i stället för leverantör och datum~~ — rättat 2026-11-25, jag läste min egen fil fel.** Raderna för *Räknas inte med* **behåller** leverantör och datum sedan 2026-11-16; det var just det fyndet den gången. Och här är datumet dessutom hela skälet.

**Raden ser alltså ut som varje annan rad, plus tillståndstexten, med beloppet dämpat:**

> nytt klinkergolv i badrummet, det gamla var sprucket sedan vi flyttade in
> SNICKERI NORD AB
> **Daterat före köpet · räknas&nbsp;inte i underlaget**
> *50 287,50 kr* (dämpat)

**Historik: ROT-raden stod kvar till 2027-01-01**, då avdragsraderna och datumet lämnade listorna. Skälet var detta. För *Hör inte till bostaden* togs den bort eftersom ingenting räknas och det då inte finns något att dra av från. **Här är kvittot med i summan ovanför**, och utan ROT-raden går 55 807,50 kr inte att stämma av mot raderna. **Skillnaden mellan de två fallen är om beloppet ingår i en summa på samma skärm**, och den skillnaden är skälet — inte en glömska.

**Och summan säger vad den innehåller**, i samma form som kvittoradens *räknas med*-rad:

> **55 807,50 kr** · varav&nbsp;43 807,50 kr räknas&nbsp;inte

**Två hårda mellanslag: ett mellan *varav* och talet, ett inuti *räknas inte*.** Lagda till 2026-11-25, var och ett efter en mätning, och skälen står nedan.

**Det första:** utan det bröts raden som *"55 807,50 kr · varav"* / *"43 807,50 kr räknas inte"* — **ordet hamnade sist på första raden, skilt från sitt tal.** Med mellanslaget bryts den efter punkten i stället, och *varav* följer med sitt belopp.

**Beloppen håller redan ihop av sina egna hårda mellanslag.** *Ett avslutande *·* läses som att något följer; ett ensamt *varav* läses som ett avbrutet ord* — det är hela skälet, och det kostar ett tecken.

**Och ett andra mellanslag, inuti *räknas inte*, tillagt 2026-11-25.** Agenten mätte om efter det första och hittade något nytt: i tre fall av fyra blir raden tre rader, och **två gånger hamnar ordet *inte* ensamt sist.**

> varav 43 807,50 kr räknas
> **inte**

**Den som skummar läser *"43 807,50 kr räknas"*.** Negationen är hela meningen, och den ligger på nästa rad — **en radbrytning som vänder på innebörden.**

**Regeln: en negation står aldrig ensam på en rad**, och en rad får aldrig sluta så att den läses som sin egen motsats. Det gäller *inte*, *aldrig*, *utan* och deras släkt, var de än står i appen.

**Två mellanslag, inte tre — och skälet är mätt 2026-11-25, efter att mitt första var fel två gånger.**

**Jag skrev att hela satsen är 241 px och kan svämma över.** Båda halvorna var fel. Satsen är **190 px**, mätt på elementet på sidan, och den rinner aldrig ut — mina 241 kom ur en påhittad `<span>`, se *En mätning av en kopia är inte en mätning* i `CLAUDE.md`.

**Det som faktiskt går sönder är grannen.** Vid **320 px** på projektsidan ryms den hopbundna satsen i sin spalt, men den trycker **Ändra** 49 px åt höger — från 247–287 till **312–352**, medan kortet slutar vid 303 och skärmen vid 320. **Knappen klipps.** Sidan rullar inte i sidled; den går bara inte att se.

| | Två mellanslag | Tre mellanslag |
|---|---|---|
| projekt 320 | tre rader, *Ändra* vid 247–287 | två rader, ***Ändra* vid 312–352, utanför kortet** |
| Kvittona 320 | tre rader | två rader, ryms |
| 390 och 360 | — | ryms på båda skärmarna |

**Alltså: ett hårt mellanslag vägs mot vad det tränger undan, inte bara mot om texten får plats.** En sats som håller ihop tar sin bredd från något annat på raden, och det andra kan vara en knapp.

***inte* står aldrig ensamt i något av fallen**, med vare sig två eller tre. Det var det andra mellanslaget som löste det, och det står kvar av det skälet.

**Och *varav* namnger det som aldrig kommer att räknas, inte det som inte räknas i dag.** Avgjort 2026-11-25. Ett obetalt kvitto **före tillträdet** hör dit: det ligger i summan, som räknar oavsett betaldatum, och det får aldrig avdrag. Ett obetalt kvitto **innanför** tillträdet hör inte dit — det räknas den dag det betalas, och *Obetald*-raden säger redan det.

**Summan minus *varav* är alltså inte det som räknas**, och ska inte läsas så. Raden svarar på en smalare fråga: hur mycket av den här summan är borta för gott.

**Skälet att summan inte bara krymper är regeln ovan.** Beloppet är kvar i fördelningens bas, så en summa som utelämnade det skulle göra hjälptextens 62 287,50 obegriplig. **Talet ska stämma med basen och raden ska säga vad som inte ger avdrag** — det är två olika upplysningar och båda behövs.

**~~Det gäller varje skäl som nollar ett kvitto i steg 3~~ — också fel, och agenten läste koden.** Den bakre tidsgränsen nollar **grundförbättringsdelen**, inte kvittot: reparationsdelen lever vidare tills femårsfönstret prövas vid försäljningen. Det är alltså en nollad **del**, samma sort som femårsfönstret och nybyggd-regeln, och raden gäller den inte.

**Raden gäller i dag bara ett kvitto daterat före tillträdet.** Vill vi ha något för en nollad del behövs både beslutet och en egen lydelse, och den säger något annat: *delen* räknas inte, inte kvittot. Skälen som redan håller kvittot utanför *projektetsBelopp* — arkiverat, utkast, utan betaldatum — rör inte den här raden, eftersom de aldrig kom in i basen.

**Talet som visas och dras ifrån är spärrens tal: projektets belopp före ROT, utan en privat del.** Här stod först *"efter ROT"*, och det var fel — agenten såg motsägelsen och frågade innan den byggde. **Fördelningens bas är brutto**, eftersom reduktionsfaktorn bär ROT och minskar båda delarna i efterhand; se *Spärren och taket* i `CLAUDE.md`. Ett svar draget från nettot hade lagrats som ett nettotal och sedan reducerats för ROT en gång till.

**Och det är också rätt fråga att ställa.** Hon jämför med vad arbetet hade kostat, och det står på fakturan. Ett pris mot ett ROT-reducerat tal är två olika sorters tal. Den privata delen är däremot aldrig med, eftersom den aldrig var ett arbete på bostaden.

Hjälptexten har två lydelser, eftersom *före ROT* är brus när ROT inte finns:

> **Vad hade ett likvärdigt byte kostat?**
> Uppskatta vad samma arbete hade kostat utan den högre kvaliteten. Arbetet kostade 24 000 kr, och mellanskillnaden är den del som räknas som grundförbättring.

> **Vad hade ett likvärdigt byte kostat?**
> Uppskatta vad samma arbete hade kostat utan den högre kvaliteten. Jämför med vad arbetet kostade före ROT-avdraget, 60 812,50 kr – mellanskillnaden är den del som räknas som grundförbättring. ROT-avdraget minskar sedan båda delarna lika mycket.

**Den sista meningen finns för att talet annars säger emot sidan.** Under *Kvittona* står *49 225 kr räknas med*, och två olika tal om samma projekt utan förklaring läses som ett fel.

**Spärren är oförändrad, uttryckt i det nya fältet:** svaret måste vara större än noll och mindre än projektets belopp, vilket är exakt `0 < merkostnad < belopp` sett från andra hållet. **Det lagrade värdet är fortfarande merkostnaden**, alltså beloppet minus svaret; det är beräkningens begrepp och det ändras inte av att inmatningen gör det.

Upplysningens två lydelser delar första meningen:

> Hur mycket som var merkostnad är inte angivet än. Frågan kommer när arbetet har ett belopp.

> Hur mycket som var merkostnad är inte angivet än. **Svara på frågan**

**Villkoret är att projektet har ett belopp, inte att ett kvitto är kopplat.** Den första lydelsen sa till 2026-11-13 *"koppla ett kvitto"*, och agenten hittade kantfallet: ett projekt vars enda kvitton saknar betaldatum har ett kopplat kvitto och ändå inget belopp, och fick då en uppmaning den redan följt.

**Och underlaget får ingen egen rad för det.** Varningen överst säger redan att merkostnaden inte är ifylld. Samma sak sägs en gång.

#### Försäkringsärendet

**Beslutat av Kristoffer 2026-12-09.** Regeln för hur ersättningen fördelas och dras av står i `CLAUDE.md`. Här står hur frågan ser ut.

**Frågan står i flödets sista steg, under kvittona och merkostnaden, och bara när de valda kvittona har något hon betalat.** Samma skäl som för merkostnaden: gränsen är vad hon betalade, och utan ett belopp finns inget att väga svaret mot. Utan kvitton ställs frågan i *Frågorna* när projektet fått ett belopp. Där står den sist, under skicket, och med det gamla svaret förifyllt.

**Den har inget förval, och den är inte obligatorisk.** Obesvarat räknas som nej. Frågan och dess hjälpruta, i samma form som frågeträdets frågor:

> **Är det här ett försäkringsärende?**
> Betalade ett försäkringsbolag något av kostnaderna, till exempel efter en vattenskada eller ett inbrott? Har du inte fått någon ersättning är svaret nej.

Alternativen är **"Ja, försäkringen betalade"** och **"Nej"**. Ja fäller ut beloppsfältet:

> **Hur mycket betalade försäkringen?**
> Beloppet står i ersättningsbeskedet. Självrisken räknas inte – den betalade du själv. Har skadan delats på flera arbeten: skriv den del av ersättningen som gäller det här.

**Under fältet står vad som blir kvar**, så snart talet går att läsa: *"Du betalade själv 120 000 kr. 40 000 kr räknas med."* Det första talet är vad hon betalade för projektet efter ROT, alltså gränsen. Raden visar resultatet i stället för att gissa en gräns, som ROT-raden.

**Ett tomt fält eller noll med Ja avvisas:**

> Ange hur mycket försäkringen betalade, mer än 0 kr. Betalade den ingenting är svaret Nej.

**Ett belopp större än det hon betalade avvisas**, och meningen säger först det vanligaste skälet, sedan det ovanliga:

> Det är mer än du betalade för arbetet, 120 000 kr. Har skadan delats på flera arbeten: skriv den del av ersättningen som gäller det här. Betalade försäkringen mer än arbetet kostade, skriv 120 000 kr – det som blev över minskar bostadens inköpspris när du säljer, och det räknar appen inte ut.

**På projektsidan står svaret under *Frågorna*, på raden *Försäkringen*:** *"Betalade 80 000 kr"* eller *"Nej"*. Obesvarat ger ingen rad.

**Ändras projektets kvitton efter svaret ställs frågan igen**, med samma form som merkostnadens upplysning, på projektsidan och överst i *Frågorna*:

> Arbetet har ändrats sedan du svarade. Stämmer försäkringsersättningen fortfarande? **Svara på frågan**

Länken står bara på projektsidan; i *Frågorna* står frågan redan nedanför. Att spara räknas som svaret, även om ingenting ändrades.

**Under en kvittorad avgår ersättningen som ROT:** *"varav försäkringen 48 000 kr, avgår"*, efter ROT-raden och före raden om privat del. På projektsidan är talet kvittots del av projektets ersättning; i kvittolistan och på kvittots sida är det summan av kvittots delar i alla projekt.

**Ett formulär i ett steg är inget flöde, och behåller *Spara* och *Avbryt*.** Gränsen är agentens, dragen 2026-11-20 när den räknade upp appens flöden: *Vad och var*, *Frågorna*, kvitton till ett projekt, uppdelningen av ett kvitto och kvittots ändringsläge är formulär — en skärm, ett sparande, och *Avbryt* som ångrar det hon skrivit i just den. **Där är *Avbryt* inte en utgång utan en motsats till *Spara***, och den regeln står redan på tre ställen i den här filen.

Ett flöde har steg, en räknare och ett sparande i slutet. Det är där nedanstående gäller.

**Ett flöde har två sorters kontroller, inte tre.** Omlagt 2026-11-20 efter att Kristoffer såg att *Fortsätt senare* och *Tillbaka* ligger bredvid varandra och ser likadana ut, med *← Projekt* en bit bort i toppen.

**Att röra sig i flödet** är *Nästa* med *Tillbaka* som en stillsam länk under — de hör ihop och ska stå ihop. **Att lämna flödet** är tillbakalänken i huvudet, som varje annan skärm i appen.

***Fortsätt senare* tas bort.** Utkastet sparas oavsett hur hon lämnar sidan, så kontrollen är en tredje dörr till samma rum — och två dörrar som ser lika ut bredvid varandra kostar mer uppmärksamhet än den tredje dörren är värd. **Ett löfte som hålls är bättre än ett löfte som sägs:** hon får beskedet när hon kommer tillbaka, där det betyder något, i stället för när hon går.

**Regeln gäller varje flöde, inte bara det här.** Agenten hittade samma mönster i försäljningens skickfråga 2026-11-20: *Hoppa över* och *Avbryt* står som likadana länkar under varandra. De är inte samma sort — *Hoppa över* går vidare utan att svara och hör alltså till *Nästa*, medan *Avbryt* lämnar flödet. **Den som lämnar hör hemma i huvudet**, namngiven efter sin destination, som på varje annan skärm.

**Och undantaget som inte är ett: *Börja om* står kvar** när ett utkast öppnats, eftersom regeln om att ett utkast alltid ska gå att kasta väger tyngre. Den rör inte flödet och lämnar det inte — den river det hon står i, och det är en tredje sorts handling med ett eget skäl.

**Utkastet lever i webbläsaren, och säger inte mer än det kan hålla.** Det som skrivits ligger kvar mellan besöken, men bara i den webbläsaren och på den enheten — börjar hon på telefonen och öppnar datorn finns det inte. **Därför lovar ingen kontroll någonting om var**; beskedet kommer när hon är tillbaka, i raden om att det finns ett påbörjat utkast. Här stod till 2026-11-20 att länken *"heter därför Fortsätt senare"*, kvar från innan den togs bort — agenten såg motsägelsen och lät filen vara. Ingenting halvfärdigt sparas i databasen; projektet, bostadsdelen och kvittokopplingarna skrivs i en transaktion eller inte alls.

**Och ett utkast går alltid att kasta.** Möts hon av ett påbörjat projekt hon inte minns ska skärmen säga att det är ett utkast och erbjuda **"Börja om"** bredvid. Ett utkast som bara går att slutföra är inte ett utkast, det är en skärm man sitter fast i.

**ÅÄÖ i all text som användaren ser.** ASCII-translitterering gäller identifierare i koden, aldrig meddelanden. "battre skick vid forsaljningen ar inte bekraftat" ser ut som ett fel, för det är det.

#### Ett kvitto före tillträdet räknas inte med någonstans

**Beslutat av Kristoffer 2026-11-27, efter agentens test i produktionen 2026-11-26.** Ett kvitto daterat före tillträdet stod som *Daterat före köpet* under *Återstår* och samtidigt med raden *"… räknas med"* under sig. Samma sak på kvittolistan, startskärmens sex senaste, kvittosidan och listan att välja kvitton till ett projekt. **Två rader på samma kvitto som säger emot varandra.** Talen i underlaget var rätta; det var raden som ljög.

**Ett kvitto daterat före tillträdet får aldrig raden *räknas med*.** Det räknas inte i deklarationsunderlaget, hur det än betalas och vilket projekt det än ligger i. Utgiften gjordes innan bostaden var hennes.

**På kvittolistan och startskärmen bär raden i stället tillståndet, med beloppet dämpat**, samma rad som projektsidan:

> nytt klinkergolv i badrummet, det gamla var sprucket sedan vi flyttade in
> SNICKERI NORD AB
> **Daterat före köpet · räknas&nbsp;inte i underlaget**
> *50 287,50 kr* (dämpat)

**I listan att välja kvitton till ett projekt står tillståndet i stället för *räknas med***. Hon ska se det innan hon kryssar i, inte efter.

**Under *Återstår* räcker skälet.** Raden *Daterat före köpet* säger redan samma sak, så där tas bara *räknas med* bort. **Kvittosidan** visar sin egen notis om datumet och tappar likaså bara raden.

**Det går fortfarande att lägga ett sådant kvitto i ett projekt**, valt av Kristoffer 2026-11-27 framför en spärr. Regeln *Aldrig en spärr* under *Datum* står kvar, och ett tillträdesdatum som ändras i inställningarna gör gamla kvitton till sådana i efterhand, vilket ingen spärr fångar.

#### Ett kvitto från före ditt köp räknas inte för dig

**Beslutat av Kristoffer 2027-01-01.** Den som köpt in sig har 0 % av ett kvitto från före sin andel. Kvittolistan, översiktens *Senaste kvitton* och kvittots sida säger det: *"Från före ditt köp, räknas inte för dig"*, i stället för raden *räknas med*. Till dess stod *100 000 kr räknas med* på ett kvitto som aldrig räknades för henne. Är kvittot också daterat före bostadens köp, eller bortvalt, vinner den raden. Årets summa gäller hela bostaden och ändras inte.

#### Årsrubriken säger vad som inte räknas

**Beslutat 2026-11-27, på agentens förslag.** Årsrubriken räknar kvitton daterade före tillträdet, och det ska den fortsätta göra: den räknar samma sak som *Inlagt {år}* (se *Årsrubriken och Inlagt {år} måste räkna samma sak*), och de kvittona är inlagda. **Men den sa ingenting om att en del av summan aldrig räknas**, och för ett år som ligger helt före tillträdet stod hela summan där som om den gällde.

**Rubriken får därför samma *varav* som projektlistan, under etiketten:**

> 2019 · 2 kvitton                    163 807,50 kr ⌄
> varav&nbsp;163 807,50 kr räknas&nbsp;inte

**Talet är i summans eget mått**, utan privat del och efter ROT, så att *varav* är en del av talet bredvid. **Samma funktion för texten som projektlistan**, med samma två hårda mellanslag och samma skäl. Raden syns också när året är hopfällt, eftersom rubriken då är allt hon ser. *Utan betaldatum* får ingen sådan rad: den har ingen årssumma att vara en del av.

**Bara det som är avgjort räknas i varav.** Ett kvitto daterat efter försäljningen räknas där när svaret är att arbetet gjordes efter, men inte medan frågan är obesvarad. Det är en öppen fråga, som ett osorterat kvitto. Beslutat av Kristoffer 2026-12-27, efter testrundan.

*Totalt inlagt* på startskärmen ändras inte. Den heter *inlagt*, inte *avdrag*, och regeln *Livstidssumman räknar allt* står kvar.

#### Namnfältet är tomt, och föreslår ingenting

**Anteckningen och namnet svarar på olika frågor.** Anteckningen svarar på *"Vad gällde det?"* för ett kvitto och får vara en mening med detaljer och skäl. Namnet är en etikett för ett helt projekt, ofta flera kvitton, och hamnar i deklarationsunderlagets *Åtgärd*-kolumn. Det ena går inte att härleda ur det andra, och **fältet är därför tomt** med platshållaren som redan står där.

Till 2026-11-04 var det förifyllt med anteckningen fram till första skiljetecknet. Tre skäl tog bort det:

**Förslaget blir nästan aldrig ett namn.** Vi ber uttryckligen om *"en beskrivande mening, inte ett ord"*, så anteckningen är en mening – och en mening som klipps mitt i är ingen etikett. Mätt mot fem riktiga fall gav ingen teckengräns mer än ett av fem. Två av dem var dessutom omskrivna från verbfras till substantivfras, *"Bytte tre fönster…"* till *"Nya fönster mot gatan"*, vilket ingen gräns når fram till.

**Ett ifyllt fält ser färdigt ut och godkänns utan eftertanke.** Det skälet stod redan i koden, som skäl till att lämna fältet tomt när anteckning saknas. Det gäller lika mycket ett avklippt förslag — och det som godkänns utan eftertanke hamnar i Skatteverkets blankett.

**Och anteckningen syns ändå.** Kvittolistan står ovanför frågorna på samma skärm. Förslaget upprepade något hon redan läste.

**Det som hände på vägen är värt att minnas.** Fem projekt i testkontot fick namn som *"Totalrenovering av badrummet – nNytt badrumytt tätskikt"*: namnet skrevs in på den teckenposition där markören hamnade vid klicket, eftersom fältet inte tömdes först. Ingenting i koden var fel. Vi byggde först en markering av hela texten vid första fokus, och tog sedan bort förifyllningen som markeringen fanns till för. **Rättningen beställdes före frågan om saken skulle finnas alls**, och det är ordningen som ska vändas nästa gång.

**Inget annat fält i appen är ett förslag.** De andra förifyllda fälten är sparade svar eller avläsningar, och båda ska stå kvar som de är: ett avläst belopp som markeras vid första klicket kan ersättas av en enda siffra.

#### Vad projektet rörde

I sorteringen kommer **"Vad rörde arbetet?"** efter skicket vid förvärvet, när något byttes ut, och på arbetets sida under *Vad och var* – knappar att trycka på, flera går att välja, och *Annat* öppnar ett fritextfält.

**Frågan hette *"Vilken del av bostaden?"* till 2026-11-20, och det namnet var två fel i ett.**

**Det första: knapparna blandar två axlar utan att säga det.** *Kök* och *Badrum* är platser; *Golv*, *El*, *VVS* och *Fönster* är delar och system. Ett kök innehåller golv, el och VVS, så ett köksprojekt hör hemma på fem knappar samtidigt – och hon letar efter ett rätt svar på en fråga som har flera. Uppmätt av Kristoffer på skärmen.

**Lösningen är att namnge axlarna, inte att välja en.** Folk säger båda: *"vi gjorde om badrummet"* och *"vi bytte fönster"* är lika naturliga, och tvingas det ena in i det andra tappar vi det hon menade. Knapparna står därför under två rubriker:

> **Rum och platser** · Kök, Badrum, Balkong eller uteplats, Förvaring — och för en fastighet Altan, Garage eller förråd, Tomt
>
> **Delar och system** · Golv, Ytskikt, El, VVS, Dörrar, Vitvaror, Fönster — och för en fastighet Tak, Fasad, Värme, Dränering

*Annat* står för sig under båda, eftersom det inte tillhör någondera. **Inga knappar tillkommer och inga försvinner**, och inget sparat svar ändrar betydelse – grupperingen finns bara där hon väljer.

**Det andra felet: namnet krockade med försäljningens fråga.** Vid försäljningen frågar appen *"har du gjort om samma del av bostaden mer än en gång?"* – och `CLAUDE.md` säger uttryckligen att vi **inte** bygger något begrepp för byggnadsdel, eftersom en lista vi hittat på kan ta bort ett avdrag hon har rätt till, och ett borttaget avdrag syns inte. Därför frågar vi henne i stället.

**Ett fält som heter samma sak som den frågan antyder att appen redan vet.** Försäljningens lydelse speglar Skatteverkets regel och står kvar ordagrant; det är vårt eget fält som byter namn.

**Frågan är frivillig.** Ett obesvarat projekt sparas ändå. Flödet har redan upp till sex frågor per projekt, och en sjunde som stoppar det vore en ny spärr i precis den väg som ska vara kort. Knappar kostar ett tryck för den som vill svara och ingenting för den som inte vill.

**Vilka knappar som visas beror på upplåtelseformen, och bara på vad bostaden fysiskt har.** En lägenhet har inget eget tak, ingen fasad, ingen dränering och ingen tomt – de tillhör huset. Det är ett påstående om byggnaden, inte om avdragsrätten. `docs/regelkallor.md` säger att ansvarsfördelningen mellan förening och medlem varierar och att ingen generell regel går att koda, så **knapparna får aldrig bli ett omdöme om vad som är avdragsgillt**. Betalade hon för fönsterbytet själv är det hennes, oavsett vad stadgarna borde ha sagt.

| | Rum och platser | Delar och system |
|---|---|---|
| Bostadsrätt | Kök, Badrum, Balkong eller uteplats, Förvaring | Golv, Ytskikt, El, VVS, Dörrar, Vitvaror, Fönster |
| Fastighet | Alla ovan, plus Altan, Garage eller förråd, Tomt | Alla ovan, plus Tak, Fasad, Värme, Dränering |

***Annat* står efter båda grupperna och utanför dem.** Uppmätt på skärmen 2026-11-20: knappen hamnade i samma rutnät som *Delar och system*, direkt under *Fönster* och med samma avstånd som mellan två knappar i gruppen — alltså omöjlig att skilja från en medlem i den. **Det är precis det grupperingen finns för att undvika**, eftersom *Annat* hör till ingendera.

**Avståndet mäts mot gruppgränsen, inte mot en grupprubriks egen luft.** Agenten visade 2026-11-20 att *Annat* redan låg utanför rutnätet med 12 px ovanför sig — alltså lika mycket som en grupprubrik har — och ändå såg ut som en medlem, eftersom knapparna i gruppen ligger 8 px isär. **Fyra pixlars skillnad är ingen gräns.** Min regel var uppfylld av precis det som såg fel ut.

Regeln lyder därför: ***Annat* skiljs från den sista gruppen minst lika starkt som grupperna skiljs från varandra** — alltså hela avståndet från en grupps sista knapp till nästa grupprubrik, uppmätt till 38 px. **Det är en relation och inte ett tal**, så den överlever en ändrad avståndsskala; ett prov ska mäta relationen.

Här stod först bara att den *"står under båda grupperna"*, vilket går att läsa som *längst ned*, och det var min formulering som lämnade utrymmet. **Väljs *Annat* får fritextfältet den tillgängliga etiketten "Annat som projektet rörde"** – inte *"Vad mer rörde projektet"*, eftersom *mer* är fel när *Annat* är det enda hon valt.

**Grupprubrikerna är etiketter, inte rubriker.** Dämpade och utan versaler, i samma storlek som brödtexten – **aldrig under golvet på 14 px**, som agenten föreslog genom att göra dem ett steg mindre än frågan. Regeln i den här filen räknar upp fyrtiofem ställen som en gång låg under golvet; den här skulle ha blivit nummer fyrtiosex.

**Ordningen bärs av avståndet, inte av vikten.** Här stod först *"frågan står över dem genom sin vikt"*, och agenten såg att det inte går ihop: frågan *"Vad rörde arbetet?"* är själv en fältetikett i samma stil, så en vikt som skiljer den från grupperna skiljer den också från *"Vad gjorde du?"* en rad upp. **Två fältetiketter på samma skärm får inte väga olika**, och att göra varje etikett i appen halvfet är en ommålning ingen bett om för att lösa ett avstånd.

Grupprubriken sitter därför **tätt mot sina knappar och har luft ovanför** – samma grepp som under *Så fungerar det* på startskärmen, där mellanrummet upp till rubriken är ungefär dubbelt så stort som mellanrummet mellan raderna. **Närhet gör grupperna till grupper utan att något byter storlek, vikt eller färg.** Uppmätt 2026-11-20 vid 393 px: 12 px ovanför varje grupprubrik, 6 px under.

**Frågan har samma mellanrum ned till första gruppen som grupperna har till varandra, och det är avsiktligt.** Agenten tog bort frågans egen nederkantsmarginal för att de två grupperna skulle få lika mycket luft, vilket var rätt — men det gör också att frågan inte skiljs ut av avståndet. **Den skiljs ut av att den är en fråga.** *"Vad rörde arbetet?"* slutar med frågetecken och står först; grupperna är substantiv. Att i stället ge frågan mer luft hade gjort den till en rubrik över två jämnstora grupper, och då hade den första gruppen sett ut att höra till något annat än den andra.

**Att varje knapp måste tillhöra en grupp är en kompilatorsak, inte en lista.** Agentens lösning: varje kod utom *Annat* kräver en grupp, och en ny kod utan grupp går inte att bygga. **Det är uppräkningsregeln löst i typsystemet** i stället för i ett test — det billigaste stället av alla, eftersom felet då aldrig hinner existera.

**Svaret syns på projektets egen sida**, som raden **"Arbetet rörde"** bredvid *Räknas som*. **En rad, inte två** – grupperingen hjälper när hon väljer och är brus när hon läser, och en rad som heter *Delar och system* skulle bära tillbaka precis den antydan namnbytet tog bort. Ett fält som samlas in och visas ingenstans är precis det regeln under *Hjälptexter under fält* förbjuder – och raden gör frågan till något hon kan rätta i stället för något hon bara matat in.

**Frågan finns därför också i projektets redigering.** Ett sparat svar som ligger utanför upplåtelseformens knappar visas ändå där – annars försvinner det tyst nästa gång hon sparar något helt annat. En bostad kan ha bytt form i registreringen, och ett svar hon gett ska inte raderas av en lista hon aldrig såg.

**Men inte i deklarationsunderlaget och inte i något tal.** Svaret rör ingen beräkning, ingen tröskel och ingen blankett. Den dagen vi visar *hur mycket som lagts på köket* är det en egen sak att bestämma, och den vilar på data vi ännu inte har.

#### Vad svaret får göra senare, och vad det aldrig får göra

**Frågan ställd 2026-11-22: listan känns inte färdig, och syftet är framtiden** — att se när någon gjort om samma sak två gånger, och att veta vad folk faktiskt gör i sina bostäder. De två syftena drar åt olika håll, och det är därför listan känns ofärdig.

**Det andra syftet är listan redan bra nog för.** *Vad folk gör* kräver inga skarpa gränser, bara att samma sak hamnar på samma ställe hos olika användare. Grovt och konsekvent slår fint och olika. Men det är en användning av hennes uppgifter som inte finns i dag, och **den dagen den byggs ska integritetspolicyn säga det innan den gör det** – avsnitt 3 har *förbättra och utveckla tjänsten* som ändamål, och aggregerad statistik ryms där; en text som beskriver det gör det inte förrän någon skriver den.

**Det första syftet går inte att lösa med en bättre lista, och det är det viktiga svaret.** Regeln det handlar om står i `CLAUDE.md` under *Samma byggnadsdel reparerad två gånger*: har samma byggnadsdel reparerats flera gånger får bara den senaste utgiften dras av. **Beslutet där, fattat 2026-10-21, är att appen inte bygger något begrepp för byggnadsdel** – Skatteverket definierar inte termen, varje gräns vi drar är vår egen uppfinning, och **en felaktig gruppering tar bort ett avdrag hon har rätt till utan att det syns.**

**Och flervalet kan inte uttrycka det som behövs.** *Nytt kök* kryssar i Kök och Ytskikt; ett annat köksprojekt kryssar Kök och Vitvaror. Överlappet säger att båda rörde köket – det säger ingenting om huruvida det som gjordes andra gången tog bort det som gjordes första. **En lista över delar kan uttrycka *överlappande*, aldrig *samma*.** Fler alternativ gör den distinktionen finare, inte möjlig.

**Det svaret får alltså göra en sak, och den är värd mycket:** göra frågan vid försäljningen kortare och konkretare. I dag frågas hon *har du gjort om samma del av bostaden mer än en gång?* och får sin egen lista att gå igenom. Med bostadsdelen kan de åtgärder som delar en del ställas först, med sina årtal — *de här två rörde båda köket* — och frågan blir en hon kan svara på utan att läsa hela arkivet. **Appen sorterar; hon avgör.**

**Gränsen är alltså inte var listan går, utan vad listan får göra.** Den får aldrig sortera bort en åtgärd, aldrig varna av sig själv, och aldrig stå för ett svar hon inte gett. Så länge den bara ordnar en fråga kostar en ofullkomlig lista ingenting; i samma sekund den drar en slutsats kostar den ett avdrag.

**I koden heter den fortfarande `bostadsdel`, aldrig `kategori`.** Ordet kategori betyder redan grundförbättring och reparation i den här appen, och ett borttaget fält hette `kategori`. Två betydelser av samma ord i samma produkt är hur en vecka av motsägelser börjar. **Namnbytet 2026-11-20 gäller det användaren ser**, inte kolumnen – användarens språk och kodens språk behöver inte vara samma, och en migrering för ett fält som inte rör ett tal vore fel pris.

#### Frågan om samma del vid försäljningen — på prov

**Sedan 2026-12-29 är frågan en kontroll.** Den ställs när hon inte svarat i sorteringen för alla arbeten hon ser, till exempel ett som en annan delägare lagt in, och markeringarna står då ifyllda. Lydelserna nedan är oförändrade.

**Förslag 2 prövas sedan 2026-12-26**, beslutat av Kristoffer: *"Vi testar att köra förslag 2 så kan vi utvärdera om det är tydligt för användaren."* Lydelserna nedan är på prov. Står frågan sig, tas den här raden bort. Gör den inte det, skrivs avsnittet om.

| Plats | Lydelse |
|---|---|
| Rubriken | *"Gjort om något?"* |
| Frågan | *"Har du renoverat samma sak mer än en gång?"* |
| Hjälptexten | *"Bara den senaste gången räknas. Har du gjort köket 2022 och igen 2025 räknas bara 2025."* |
| Över listan | *"Bocka för de äldre gångerna. Den senaste ska stå kvar."* |
| Under ett arbete, exempel | *"maj 2022"* |
| Efter månaden, arbete med bock | *"räknas inte, gjordes om senare"* |

**Alla arbeten står i en enda lista, det senaste först.** Beslutat av Kristoffer 2027-01-01: *"Här funderar jag om vi bara ska sortera alla sorteringar/projekt baserat på datum. Just för att vi inte helt fått till det med projekt och områden i boendet."* Datumet är arbetets senaste kvitto. Listan har inga rubriker för rum eller områden, och svaret på *Vad rörde arbetet?* påverkar den inte. Till dess stod arbeten som rörde samma del tillsammans överst.

**Varje arbete har en ruta att bocka i**, namnet och månaden under. En bock lägger till vad den gör efter månaden, så att hon ser följden innan hon sparar. Ingenting är förvalt.

#### Anteckningen får två rader där den är radens huvudtext

**Kvittoraden klipper anteckningen till en rad.** `white-space: nowrap` med `text-overflow: ellipsis` ger alltid en rad oavsett skärmbredd – ungefär 60 tecken på en dator, hälften på en telefon. **Den ska i stället rymma två rader och klippas först därefter.**

Det gäller där anteckningen är radens huvudtext: **kryssrutelistan där kvitton väljs till ett projekt**, kvittolistan, *Senaste kvitton* på översikten, projektets egen kvittolista, och **skärmen *Kvittona***. Är leverantören huvudtext stannar raden på en rad, och deklarationsunderlaget rörs inte: det visar projektets namn, som är en etikett och kort av konstruktion.

**Kryssrutelistan är den viktigaste av dem.** Det är där hon avgör vilka kvitton som hörde till det hon just beskrivit, och det avgörandet går inte att göra på en tredjedel av varje mening.

**Skälet är att vi ber om meningen och sedan döljer den.** Hjälptexten säger *"en beskrivande mening, inte ett ord – det är den som gör kvittot begripligt om flera år"*, och på telefonen visas en tredjedel. Det som klipps bort är ofta det som skiljer ett kvitto från ett annat: *"…det gamla var uppsvallat."*

Två rader, inte obegränsat: nästan varje anteckning ryms, och listan är fortfarande en lista.

### Projektlistan

Varje rad visar projektets namn, år, belopp och vad det räknas som. Etiketten heter **Räknas som**, inte *Kategori* – den säger följden i stället för taxonomin.

**Ny form 2026-12-13 (*Projektsidorna, ny form*):** raden är namnet och summan i Fraunces, *varav … räknas inte* under namnet, och *{år} · {räknas som}* som ren dämpad text. Ett projekt som väntar på ett svar har pricken och skälet på raden. Rubriken har antalet projekt, och kortet för kvitton utan projekt står överst när det gäller.

**Listan grupperas inte på år, och året står på raden.** Omlagt 2026-11-19. Rubrikerna sade emot raderna under sig: *Måla badrum* låg under **2025** med ett kvitto daterat **2026-09-12** synligt direkt under, och samma projekt ger två rader i underlaget, en per år. **Ett projekt hör inte till ett år** – det är kvittona som gör det.

**Gruppera på år det som tillhör ett år.** Kvitton har ett datum och hör till precis ett år, så kvittolistan grupperas. Ett projekt kan spänna över ett årsskifte, och då är varje rubrik ett påstående som raden motsäger. Spänner projektet över två år står båda på raden: *2025–2026*.

**Ordningen är nyast skapade först.** Det som just sparats ligger överst, och det är den enda bekräftelsen hon får — sparandet leder hit, och en rad som hamnar längst ned i en lista säger inte att något gick vägen. Samma skäl som ordnar startskärmens projektkort.

**Och listan får inga årsflikar, nu eller senare.** Frågan ställdes 2026-11-20, dagen efter att grupperingen togs bort, och svaret är detsamma som dagen innan: **ett projekt hör inte till ett år.** En flik tvingar fram ett val mellan 2025 och 2026 för ett projekt som är båda, och det är exakt det som gjorde rubrikerna fel. Att det fungerar på kvittosidan beror på att ett kvitto har ett betaldatum och hör till precis ett år.

**Skalan skiljer dem dessutom åt.** Kvittona räknas i hundratal över ett ägande; projekten i tiotal. Det kvittolistan löser med hopfällning har projektlistan inte problemet att lösa. **Blir listan lång är svaret en summa och ett antal överst, inte en uppdelning** – men det byggs den dag någon faktiskt har tjugo projekt, inte innan.

**Inga ikoner för delen av bostaden.** Också föreslaget 2026-11-20, och det är en bättre idé än den verkar tåla. Tre saker fäller den:

- **Delen är frivillig.** Några rader får en ikon och andra inte, och en ragglig kolumn är sämre än ingen
- **Flera delar går att välja**, och *Annat* är fritext. Vilken ikon ett kök-och-badrum-projekt får är en fråga utan bra svar
- **Hälften av delarna går inte att teckna.** *Kök* och *Badrum* är lätta; *Ytskikt*, *Förvaring* och *VVS* är det inte, och en uppsättning där hälften gissas rätt är brus

**Och det ikonen skulle lösa är redan löst.** Raden bär projektets namn, skrivet av henne — *"Nytt klinkergolv i hallen"* är mer sökbart för ögat än någon symbol. Det är därför namnet är radens huvudtext.

Regeln om tunna ikoner i `--text-sekundar` står kvar och gäller där en symbol bär något text inte kan. **Den dagen en uppsättning övervägs måste den vara komplett och entydig i 16 px** – halva vägen är det värsta läget.

**Ett projekt utan kvitton visar inget belopp, och aldrig *0 kr*.** Hittat av agenten 2026-11-13; raden har sagt *0 kr* sedan projektflödet byggdes. Noll kronor är ett mätt tal och påstår att åtgärden inte kostade något. Sanningen är att vi inte har kvittona. I beloppets plats står en dämpad **"Inga kvitton än"**, som säger vad som fattas och vad hon kan göra åt det.

Det är samma regel som *Ett tillstånd är inte en kategori*, en rad längre ner i samma lista: ett fält med etikett måste besvaras av sitt värde, och ett belopp som inte finns utelämnas i stället för att skrivas som en nolla.

**Summan säger vad den innehåller också här, sedan 2026-11-26.** Projektsidan och skärmen *Kvittona* visade *55 807,50 kr · varav 43 807,50 kr räknas inte*, och projektlistan samma summa utan *varav* — tre skärmar med samma tal och bara två som sa att en del av det aldrig ger avdrag. **Regeln under *Och summan säger vad den innehåller* gäller alltså projektlistan också**, med samma tal och samma lydelse, ur samma funktion, så att de tre inte kan glida isär.

**Men *varav* står under namnet, inte efter beloppet.** På projektsidan delar summan rad med en kort rubrik; i listan delar beloppet rad med projektets namn, och beloppets spalt får inte växa på namnets bekostnad. Raden står därför bland de dämpade raderna under namnet, som varje annan upplysning om radens belopp — se *Listrader*, *aldrig under beloppet*:

> Nytt klinkergolv i badrummet          55 807,50 kr
> 2026 · Grundförbättring
> varav 43 807,50 kr räknas inte

**Uppmätt 2026-11-26 i Chrome med appens CSS och emulerad telefon**, med ett ord per Range mellan vanliga mellanslag: en rad vid 390 och 360 px, två vid 320 px (*varav 43 807,50 kr* / *räknas inte*), inget tal brutet, ingen sidledsrullning, beloppet inom kortet. **De hårda mellanslagen bär inte här:** byts de mot vanliga bryts raden ändå efter *kr* vid alla tre bredderna. De står kvar eftersom lydelsen är projektsidans, där de bär.

**Och året i raden härleds ur kvittona när det finns några.** Det tidigaste kvittodatumet avgör, inte den lagrade etiketten `ar`. Agenten hittade fallet: det gamla projektet låg under 2026 medan dess kvitton är från 2025, eftersom etiketten sätts till innevarande år för ett projekt som skapas fristående. `ar` är fortfarande etiketten och fortfarande förvalet — men en etikett som säger emot raderna under sig är värre än ingen etikett. Allt som räknas utgår sedan tidigare från betaldatumen.

**Varje projekt har ett värde att visa**, eftersom frågeträdet besvaras när projektet skapas. Här stod till 2026-11-13 hur fältet skulle bete sig medan svaren saknades – det tillståndet finns inte längre.

Regeln det gav upphov till gäller fortfarande och avgör fler fall än det: **ett fält med etikett måste besvaras av sitt värde. En dämpad rad utan etikett får bära vad som helst som är sant om raden.** "Räknas som" är en fråga, och ett tillstånd svarar inte på den. En dämpad andra rad ställer ingen fråga. Värdet står som ren text – "Grundförbättring" eller "Reparation" – utan färg, prick eller etikett.

**En informationsknapp vid listans rubrik förklarar vad kategorierna betyder.** Grundförbättring: något tillfördes eller standarden höjdes, och den faller inte ut med tiden på samma sätt som en reparation. Reparation: något fräschades upp eller lagades, avdragsgill bara under försäljningsåret och de fem kalenderåren närmast före, och bara om bostaden är i bättre skick än vid tillträdet.

Förklaringen ligger bakom knappen, inte som brödtext ovanför listan. Den som redan vet ska inte behöva läsa förbi den varje gång.

**Primärknappen heter *Skapa projekt*, och den står både i listan och i det tomma tillståndet.** Omlagt 2026-11-13. Här stod att sidan inte skulle ha någon knapp alls, med skälet att projekt uppstod ur grupperingen och inte som en egen uppgift. Nu är det precis tvärtom: projektsidan **är** vägen in, och ett tomt tillstånd utan knapp vore en skärm som beskriver en handling man inte kan utföra därifrån.

Tomläget är alltså det vanliga: en rubrik som är en uppmaning, en till två rader om varför, och knappen i full bredd.

**Sedan 2026-12-13 (*Projektsidorna, ny form*)** står tomläget i ett kort i kvittolistans form, med samma texter.

#### Projektsidan ändras i delar, inte i ett formulär

**Att ändra ett projekt är i dag en enda lång skärm.** Namnet, delen av bostaden, hela frågeträdet, merkostnaden och kvittona ligger på rad, och den som vill rätta ett ord scrollar förbi allt annat. Uppmätt av Kristoffer på skärmen 2026-11-19: *"väldigt stökigt"*.

**Projektsidan blir i stället en läsvy med tre delar, var och en med sin egen *Ändra*.** Det är samma form som inställningssidan redan har – *Bostaden* och *Förvärvet* med var sin länk – och den formen finns just för att en sida med många uppgifter inte ska bli ett formulär man måste ta sig igenom.

**De tre delarnas rubriker ser likadana ut.** *KVITTONA* ritades 2026-11-19 som liten spärrad versal medan de andra två var vanliga rubriker — den gamla sektionsetiketten som överlevde delningen. Tre delar av samma rang har samma form.

**Ändrat 2026-12-13 (*Projektsidorna, ny form*):** delarna står i ordningen *Frågorna, Kvittona, Vad och var*, var och en i ett eget kort. *Vad och var* har inte längre raden *Namn*, och faktarutan med *Räknas som* och *År* är ersatt av ett huvudkort överst. Tabellen nedan gäller fortfarande vad varje del innehåller och var den ändras.

| Del | Innehåller | Ändras i |
|---|---|---|
| **Vad och var** | Namnet, delen av bostaden | Ett fält och en knapprad |
| **Frågorna** | Vad gjordes, kvaliteten, det likvärdiga bytet, skicket vid förvärvet, *Hur vet du det?* | Frågeträdet, som i skapandet |
| **Kvittona** | Kvittoraderna och projektets summa | Välja till och lyfta ut |

**Varje *Ändra* leder till en kort skärm med bara sin del**, och tillbaka till projektsidan. Ingen av dem är flödet från början; den som vill rätta ett namn ska inte gå igenom tre steg för det.

**Skärmen heter samma sak som delen den ändrar.** *Vad och var*, *Frågorna*, *Kvittona*. Rubriken *Ändra projekt* gällde när redigeringen var en enda skärm; med tre stycken skulle den stå på alla tre och säga lika lite om var och en. Formen är inställningssidans: en del på läsvyn och en skärm med samma namn bakom dess *Ändra*.

**Undantaget är ett projekt utan svar.** Då heter skärmen fortfarande **"Berätta vad du gjort"** och bär hela trädet med namnfrågan först, eftersom trädet aldrig besvarats. Namnet går att ändra också från *Vad och var*; två vägar till ett fält är inte ett problem så länge båda är ärliga.

**Varje del sparar bara sina egna fält, också på servern.** Att *Frågorna* inte skriver namnet är inte en följd av att skärmen saknar fältet — det ska gälla även om fältet skulle skickas med. En skärm som kan skriva något den inte visar är en skärm som skriver i blindo.

***Ta bort projektet* stod till 2026-12-21 på *Vad och var*.** Knappen är borttagen: ett arbete som blir tomt tas bort av sig självt (se *Ett arbete som blir tomt tas bort*).

**Summan står kvar i *Kvittona*s rubrik, med *Ändra* högerställd i samma rad.** Samma form som projektkortets *Visa alla* på startskärmen.

**Det likvärdiga bytet får ingen egen rad på läsvyn.** Merkostnaden står som i dag på raden *Kvalitet*. Agenten såg skälet: det likvärdiga bytets pris är **härlett** ur beloppet minus merkostnaden, och ändras projektets belopp räknas det inte längre fram ur samma tal. **Läsvyn visar det lagrade, inte ett härlett som kan bli inaktuellt** — det är samma regel som gör att *Räknas som* står utanför delarna.

***Räknas som* står kvar på läsvyn och är inte en del.** Det är härlett ur svaren och går inte att ändra direkt — att ge det en *Ändra* vore att påstå att det är en inställning.

**Att välja till kvitton slutar på projektsidan, men bara när något sparats.** *Välj bland dina kvitton* nås från *Kvittona* och går ett steg längre tillbaka än man kom ifrån — och det är rätt efter ett sparande, eftersom det hon vill se då är projektets nya summa i sitt sammanhang. **Efter *Avbryt* går hon tillbaka dit hon kom ifrån.**

**Och bakåtlänken följer samma ursprung som *Avbryt*.** Agentens tillägg 2026-11-19, och rätt: båda lämnar skärmen utan att spara, och två vägar ut som landar olika är två olika löften om samma handling.

### Avbryt lämnar henne där hon stod

**Ett avbrott ska lämna henne där hon stod; ett sparande får flytta henne dit resultatet syns.** Det är hela regeln, och den gäller varje skärm som går att nå från mer än ett håll.

**Nås en skärm från flera ställen måste den veta varifrån**, och ursprunget skickas då med i adressen. **Bara de värden skärmen känner igen godtas** – allt annat faller tillbaka på den vanliga destinationen, så att en parameter aldrig kan peka någon annanstans. Agentens lösning 2026-11-19, och den ska se likadan ut nästa gång.

**Inuti ett flöde heter utgången inte *Avbryt* alls.** Den ligger i huvudet och bär sin destination — *← Deklaration* ur försäljningens skickfråga, *← Projekt* ur projektflödet — och leder dit flödet startades, aldrig till föregående steg. Det är *Tillbaka* som flyttar ett steg.

**Ändrat 2026-12-13:** inmatningen av kvitton (*Kvittosidorna, ny form*) och projektflödet, *Frågorna* och *Välj bland dina kvitton* (*Projektsidorna, ny form*) har *Avbryt* i en topprad. Den leder dit flödet startades, som huvudets länk gjorde. Övriga flöden har länken i huvudet som förut.

Här stod till 2026-11-20 att *Avbryt* i ett flöde betyder att lämna det, med skickfrågan som exempel. **Den kontrollen finns inte längre där**: agenten tog bort den som en andra väg till samma ställe och sa till om att raden blivit inaktuell. Regeln är densamma, men ordet behövdes aldrig — huvudets länk gjorde redan det *Avbryt* skulle göra.

**Och *Frågorna* nådd från underlagets *Återstår* ska återvända dit.** I dag leder *Avbryt* till projektsidan oavsett varifrån hon kom. Det är samma brist som *Välj bland dina kvitton* hade, och den rättas på samma sätt.

**Kvittoraden ser likadan ut på *Kvittona* som på projektsidan.** Uppmätt 2026-11-19: raden tappade kursiven och bilagemärket en skärm bort. **Uppräkningen står på ett ställe, under *Anteckningen får två rader*, och räknas inte om här.** Jag skrev *fyra* i det här stycket och *fem* i listan samma dag; agenten mätte alla fem och sa till. En regel som räknar upp ställen får inte ha en andra uppräkning någon annanstans — då är det bara en tidsfråga innan de säger olika.

**En skärm har en väg ut, och den heter samma sak hela vägen.** *Kvittona* hade både *← Renovering kök* i huvudet och *Tillbaka till projektet* längst ned. Två utgångar är i sin ordning på en lång skärm; **två olika ord för samma destination är det inte.** Båda bär projektets namn.

**Att lyfta ut ett kvitto hör till *Kvittona*.** Det går redan från kvittots egen sida, via projektvalet, och det här är den andra riktningen av samma sak — precis som att välja till finns på båda hållen. **Kvittot lossas, det raderas inte**, och raden säger vart det tar vägen: tillbaka till kvitton utan projekt.

#### Att lägga kvitton till ett projekt som redan finns

**Ett projekt är inte färdigt när det sparas.** Hon skapar *Badrum 2022*, hittar tre kvitton till en vecka senare, och ska kunna lägga dit dem i ett svep. Att göra det ett kvitto i taget från varje kvittos egen sida är tre besök för en handling.

**Kontrollen heter "Välj bland dina kvitton" och står under rubriken *Kvittona* på projektets sida.** Den öppnar samma kryssrutelista som sista steget i projektskapandet, med samma två rader anteckning och samma urval: de kvitton som har något kvar att koppla, utom de som redan hör till just det här projektet (se *Ett delvis kopplat kvitto* nedan). **Sidan den leder till bär samma rubrik** – agentens val 2026-11-16, och rätt: en kontroll och dess destination som heter olika tvingar läsaren att kontrollera att hon hamnade rätt.

**Ändrat 2026-12-13 (*Projektsidorna, ny form*):** kontrollen är en konturknapp sist i *Kvittona*, bredvid *Lägg till kvitto*, och heter där *Välj bland dina*. Sidan heter fortfarande *Välj bland dina kvitton*.

Här stod till 2026-11-16 *Lägg till kvitton*, en bokstav från *Lägg till kvitto* på samma skärm. Jag skrev om namnet på ett ställe och lät det gamla stå kvar här.

**Kryssrutelistan visar vad som räknas, inte bara vad som står på kvittot.** Uppmätt 2026-11-16: listan gav *Bytte avloppsstammen under köksbänken · 28 500 kr*, medan projektet sedan räknade 20 000 kr. Hon väljer kvitton efter beloppet, så det är i listan skillnaden betyder mest. Raden är därför samma rad som i kvittolistan: titeln, leverantören och *20 000 kr räknas med*, med kvittots summa till höger. Till 2027-01-01 stod avdragen på egna rader.

##### Ett delvis kopplat kvitto

**Beslutat av Kristoffer 2026-12-09.** Ett kvitto vars rader bara delvis hör till ett projekt har en del kvar som inte hör till något. Till dess visade listan bara kvitton som var helt okopplade, så den delen gick inte att lägga på ett annat projekt därifrån – kvittot syntes inte alls.

**Har kvittot delats upp i flera rader är varje rad som är kvar en egen rad i listan**, sedan 2027-01-01 (*En faktura för flera arbeten*). Då står *Del av {kvittot}* under delens namn, och den går att lägga i samma arbete som en annan del. Det här avsnittet gäller alltså ett kvitto där en andel av en enda rad redan hör till ett projekt.

**Listan visar varje kvitto som har något kvar att koppla.** Kvar att koppla är den del av en rad som varken hör till ett projekt eller är privat. En privat del är aldrig fri. Ett kvitto som redan hör till projektet hon står i visas inte i det projektets lista, och ett kvitto där ingenting är kvar visas inte alls.

**Ett helt okopplat kvitto ser ut som varje annan kvittorad.** Raden nedan ersätter *räknas med* bara när något av kvittot redan hör till ett projekt.

**Beloppet till höger är kvittots belopp på pappret**, som överallt annars, så att hon känner igen kvittot. **Under leverantören står en dämpad rad som säger vad som händer om hon väljer det:**

> 6 000 kr hör redan till Badrum · 4 000 kr läggs till

Hör det till flera projekt står de med *och*, och ett gemensamt belopp: *"6 000 kr hör redan till Badrum och Altan · 4 000 kr läggs till"*. Tre eller fler skrivs *"Badrum, Altan och Kök"*.

**Båda talen är radernas belopp före ROT**, samma bas som projektets belopp och merkostnadens gräns. Det första är det som redan hör till andra projekt, det andra det som blir det här projektets. Den privata delen ingår i ingetdera.

**Raden ersätter *… räknas med* på ett delvis kopplat kvitto.** Det talet gäller hela kvittot, och står det bredvid *4 000 kr läggs till* säger skärmen två olika tal om vad som räknas. Räknas kvittot inte alls, till exempel före köpet, står det i stället.

**Kryssar hon i kvittot kopplas bara det som är kvar.** En rad som inte hör till något får hela sin andel i projektet; en rad som till 60 % hör till Badrum får sina återstående 40 %. Det som redan hör till andra projekt rörs inte. Kvittots egen sida säger sedan att det hör till båda.

**Samma urval gäller sista steget när ett projekt skapas**, eftersom det är samma lista.

**Texten ovanför listan säger vad urvalet är** – beslutat av Kristoffer 2026-12-09. Till dess stod där *"Kvitton som inte hör till något projekt än."*, och det sa emot raden under ett delvis kopplat kvitto. Både på *Välj bland dina kvitton* och i sista steget när ett projekt skapas står:

> Kvitton som inte är helt kopplade.

I sista steget följs den av meningen om att hon kan spara utan att välja något, som förut.

**Och två kontroller på samma skärm får inte skilja sig på en bokstav.** *Lägg till kvitto* (ett nytt kvitto) och *Lägg till kvitton* (välj bland befintliga) står båda på projektets sida. Den som läser snabbt ser samma ord. Den som väljer bland befintliga heter **"Välj bland dina kvitton"**.

**Vägen från kvittot finns kvar och är den andra riktningen av samma sak.** Ett kvitto öppnas, kopplas till ett projekt ur rullistan. Den passar när hon står vid kvittot; listan passar när hon står vid projektet. Båda skriver samma koppling.

**Och den här kontrollen är skälet till att fas 1 går att riva.** Den var det enda stället där flera kvitton kunde kopplas i ett svep.

#### Projekt som skapades före omläggningen

**Ett projekt utan svar på frågeträdet kan bara vara gammalt.** Den nya vägen besvarar trädet innan projektet sparas, så `atgardstyp` null betyder *skapad före 2026-11-13*. Agenten läste databasen och hittade ett sådant projekt, utan namn men med kvitton. **Det ska inte röras i databasen** – det är en riktig rad i en riktig bostad, och gränssnittet får klara den.

**Vägen in är projektets redigering, inte en egen skärm.** Redigeringen ställer redan hela trädet och klassificerar ett sådant projekt rätt. Projektsidans *Svara på frågorna* och underlagets *Återstår* pekar dit.

**Rubriken följer vad som saknas.** Har projektet inget svar heter skärmen **"Berätta vad du gjort"**; har det ett heter den **"Frågorna"**, som varje annan del. En rubrik som säger *ändra* om något som aldrig besvarats påstår att det finns ett svar.

Här stod *"Ändra projekt"* till 2026-11-19, kvar från när redigeringen var en enda skärm. **Agenten följde det nyare stycket, lät den gamla raden vara och sa till** – vilket är rätt ordning, eftersom filen är min. Ett test läste dessutom rubriken härifrån och läser den nu där regeln faktiskt står.

**Och ett projekt utan namn visas som sina kvitton.** *"2 kvitton · BAUHAUS, Byggmax"*, leverantörerna i datumordning, året först där texten kan kapas. Regeln stod här till 2026-11-13 och ströks som överflödig eftersom nya projekt alltid har ett namn. Den gäller fortfarande – för de gamla raderna, och bara för dem. Ett tomt namn skrivs aldrig ut rakt av.

**Årsetiketten sätts när svaren ges**, till det tidigaste kvittodatumet bland projektets kvitton, som den gamla genomgången gjorde. `ar` är en etikett och allt som räknas utgår från betaldatumen, men en etikett som saknas syns i sorteringen.

**Och *Väntar på frågor* finns kvar i projektlistan, bara för dem.** Jag skrev 2026-11-13 att tillståndet inte finns längre, och det var sant om nya projekt och osant om de gamla. Raden behåller sin text och sin åtgärdsprick så länge någon rad faktiskt väntar — det är så man ser vilka som återstår. Det är ett tillstånd på väg ut, inte ett tillstånd som ska byggas vidare på.

### Inställningssidan, ny form (beslutat 2026-12-14)

**Beslutat av Kristoffer 2026-12-14**, efter designförslaget för inställningssidan. Avsnittet ersätter det som står om utseendet under *Inställningssidan* nedan; där ett äldre stycke ersätts står det vid stycket. **Ingenting i det här avsnittet ändrar vad som sparas, vad som räknas eller vem som får ändra vad.** Fälten, hjälptexterna, felen, spärrarna och beskeden om underlaget är desamma, bara deras plats och form är ny.

**Rubriken säger vilken bostad sidan gäller.** Under *Inställningar* står en dämpad rad med den aktiva bostadens adress, så att den som har flera bostäder ser vilken hon ändrar utan att läsa toppraden. Tillbakalänken ovanför rubriken är densamma som förut.

**En såld bostad säger det överst.** Ovanför korten står en grön rad i `--bg-klart` med text i `--text-klart`, och hela raden leder till *Deklaration*. Det är det andra stället `--bg-klart` får stå utanför en bekräftelseruta, och skälet är detsamma som för bostadskortet på översikten: sålt är ett avslutat läge, inte en händelse. I kortet *Bostaden* står under upplåtelseformen en dämpad rad om att den är låst. Låsningen i ändringsläget och dess hjälptext är som förut.

**Ett värde appen väntar på syns som en fråga.** *Inte angiven* står i `--accent-mork`, halvfet, med samma orange prick före som en åtgärdsrad. *Inte ifyllt* är dämpat som förut. Kriteriet för vilket av de två en tom rad får är detsamma som under *Inställningssidan*, och det är härlett, inte en lista. Regeln *Två ord som ser likadana ut i småtext får inte stå för två så olika tillstånd* gäller nu också formen, inte bara orden.

**Andelar som inte går ihop står i en ruta.** När summan är över 100 % står kortet *Tillgång*s mening om det under *Summa*, i en ruta i `--andel-yta` med kant i `--andel-kant` och en orange prick, med den första meningen i fetstil. Raden *Ägarandel* i *Förvärvet* får då prickformen ovan, eftersom det är där var och en ändrar sin egen andel. Under 100 % är meningen en dämpad rad som förut – det är inget fel.

**Varje person i *Tillgång* har en rund ruta med initialer och en dämpad rad om hur hon fick sin andel.** Raden räknas fram ur ägarperioderna och inbjudningarna, aldrig ur något nytt svar. Den som fick sin andel vid tillträdet, på annat sätt än genom köp eller saknar ägarperiod står som *från tillträdet*. Den som köpt in sig står med vem som sålde och året. **En väntande inbjudan har en streckad ruta**, och under adressen står *Väntar på svar* och, på en egen rad, de två länkarna som förut med en punkt mellan. Länkarna står på egen rad för att raden inte ryms vid 390 px, och en bruten rad skulle börja med punkten. *Summa* och knappen *Bjud in någon till bostaden* är som förut.

**Förvärvets ingress visas bara när bostaden delas**, alltså när den har fler än en medlem eller en väntande inbjudan. Ensam ägare har ingen annan att dela uppgifterna med, och meningen sa ingenting. Ingressen för den som köpt in sig är som förut. Ägarandelen står kvar i *Förvärvet*.

**Ändra öppnar kortet som en egen skärm.** Den har samma form som *Nytt kvitto*: en topprad med *Avbryt* till vänster och kortets namn som titel, ingen flikrad på telefon, fälten med sina etiketter, hjälptexter och fel, och en fast fot med en orange *Spara*. Spara leder tillbaka till inställningarna, och *Avbryt* gör det utan att spara. Har hon ändrat något frågar rutan *Osparade ändringar* först. Rutan om att ändringen påverkar underlaget och frågan innan upplåtelseformen byts står kvar i skärmen som förut. Att bara ett kort kan vara öppet i taget följer av att skärmen täcker de andra.

**Skärmen är ett lager över sidan, inte en egen adress.** Det rubbar minst: tillbakaparametern och sidans data ligger kvar, och det som sparas går samma väg som förut. Webbläsarens bakåtknapp lämnar därför inställningarna, inte bara lagret.

**Ditt konto är två rader, inte två knappar.** Varje rad har en ikonruta i samma form som kvittoradens och en pil till höger. Zip-raden har en dämpad underrad som säger vilken bostad arkivet gäller, och förloppet och felen står på raden som förut. Under raderna står integritetspolicyn och texten om att radera kontot.

**Att bjuda in är en egen sida med samma form som steget** *Bjud in en delägare*, på `/installningar/bjud-in` – beslutat av Kristoffer 2026-12-18, se *Bjud in från Inställningar*. Till dess var det en helskärm i två steg, *Andelarna* och *Tillträdet*, med en fast fot.

**På datorn står etiketten i en fast kolumn.** Spalten är 680 px som förut. Läsraderna har etiketten i en kolumn på 210 px och värdet direkt bredvid, vänsterställt, i stället för etiketten längst till vänster och värdet längst till höger. På telefon är raderna som förut.

**En orange knapp per skärm.** Inställningssidan har ingen orange knapp alls. Kortets skärm har *Spara*, och inbjudans sida har *Skapa inbjudan*.

| Var | Text |
|---|---|
| Raden under rubriken | *"Gäller {adress}"* |
| Den gröna raden, fetstil | *"Såld {datum}"* |
| Den gröna raden, efter datumet | *"Försäljningen och alla kvitton finns under Underlag."* |
| Under upplåtelseformen efter försäljningen | *"Låst efter försäljningen"* |
| Personens rad, andelen sedan tillträdet | *"Från köpet"* |
| Personens rad, köpt av läsaren | *"Köpte av dig {år}"* |
| Personens rad, köpt av någon annan | *"Köpte av {e-postadress} {år}"* |
| Personens rad, köpt av den som inte går att veta | *"Köpte {år}"* |
| Zip-raden | *"Ladda ner bilagorna (zip)"* |
| Zip-radens underrad | *"Alla kvitton och fakturor för {adress} – ditt eget exemplar."* |

### Inställningssidan

Här ligger allt som beskriver bostaden. Sidan ska aldrig kännas som ett formulär man måste fylla i, men tre uppgifter är obligatoriska och valideras: adressen, tillträdesdatumet och ägarandelen. De två första är grunden för alla tidsberäkningar, den tredje multiplicerar hela underlaget. Resten är valfritt.

**Ändrat 2026-12-14** (*Inställningssidan, ny form*): på datorn står etiketten i en fast kolumn och värdet direkt bredvid, och *Inte angiven* har en egen form. **Sidan visar värden, inte fält.** Den besöks oftast för att kontrollera en enda uppgift, och en lång rad öppna inmatningsfält med hjälptext under vart och ett gör den övermäktig. Uppgifterna visas därför i läsläge – etikett till vänster, värde till höger, samma form som kvittots detaljvy. Ett tomt värde står som ett dämpat *Inte ifyllt*.

**Utom där appen väntar på ett svar. Då står det *Inte angiven*.**

| Rad | Tomt värde säger | Varför |
|---|---|---|
| Ägarandel | *Inte angiven* | Kortet frågar efter den, och obesvarad är en fråga kvar i deklarationen |
| Köpeskilling | *Inte angiven* | Kortet frågar efter den |
| Första ägaren | *Inte angiven* | Frågas efter det första bytet, och i deklarationen när det finns en reparation. Obesvarad blockerar hela reparationsgrenen |
| Ombildning från hyresrätt | *Inte angiven* | Försäljningen frågar efter den – men bara när raden alls visas, alltså för en bostadsrätt där första ägaren är ja |
| Köpkostnader | *Inte angiven* | Deklarationen frågar efter dem, sedan 2026-12-04 |
| Allt annat | *Inte ifyllt* | Storlek och identifiering efterfrågas ingenstans |

**Kriteriet är om någon väntar, inte om ett tal ändras.** Det stod *om tomheten gör något* till 2026-11-04, vilket lästes som *om en beräkning läser fältet* — rimligt, och det placerade köpeskillingen bland de frivilliga. Men startsidan frågar aktivt efter den medan inställningarna sa *Inte ifyllt*: två motsatta besked om samma fält på samma konto.

**Och kriteriet är därmed härlett, inte en lista att hålla i synk.** Raderna med *Inte angiven* är precis de som kortet eller försäljningen frågar efter. Byggs en ny fråga in i något av dem hör dess rad automatiskt dit — och den dag köpeskillingen börjar räknas med ändras ingenting, eftersom den redan är med på rätt grund.

*Storlek: Inte ifyllt* betyder att en valfri uppgift saknas och att ingen efterfrågar den. Två ord som ser likadana ut i småtext får inte stå för två så olika tillstånd.

**Och *Inte angiven* får aldrig stå där svaret inte spelar roll.** Ombildningsraden visas bara när frågan är aktuell; dyker den upp för någon som aldrig kommer att få frågan är ordet en flagga för ett problem som inte finns.

Regeln skrevs 2026-11-03, efter att den byggts från en prompt och alltså en tid levt i koden utan att stå i någon fil. **Agenten sa till om det**, vilket är rätt ordning: en regel som bara finns i en prompt finns inte.

**Storleken får aldrig tiodubblas tyst.** Fältet avvisade inte *72,5* – det sparade **725 m²**. Tolkningen tog bort allt som inte var en siffra, och kommatecknet försvann med den. Uppmätt 2026-11-09 av agenten; en enda bostad i produktionen har storleken ifylld, och värdet är 36, så ingenting är förstört.

**Och *72 m2* blev 722.** Enheten räknades in som en siffra. Tre olika inmatningar gav alltså tyst fel tal i samma fält.

**Fältet tar ett positivt tal med högst en decimal.** Boarean anges med en decimal i svenska bostadsuppgifter, och *36,5* ska gå igenom.

| Tas emot | Avvisas |
|---|---|
| `36`, `36,5`, `36.5`, `1 200` | `-3`, `0`, `35,23`, `kkgkg`, `72 m2`, `ca 72` |

Både komma och punkt är decimaltecken, mellanslag är tusentalsavgränsare. Allt annat avvisas med ett besked vid fältet.

**Lydelsen när fältet avvisar:**

> *"Skriv boarean i kvadratmeter, med högst en decimal – till exempel 72 eller 72,5."*

Den säger vad som går att skriva, inte bara vad som inte gör det. Talet visas med decimalkomma: *72,5 m²*.

**Fältet är `inputMode="decimal"`.** Med `numeric` saknar telefonens tangentbord decimaltecken, så *36,5* gick inte att skriva alls. Ett fält som tar decimaler och ett tangentbord utan komma är en regel som bara gäller på datorn.

**Och det hon skrev står kvar när fältet avvisar.** Ett fel som pekar på ett värde som inte längre syns är ett fel hon inte kan rätta. Uppmätt 2026-11-09: fältet visade det lagrade värdet igen i stället för det hon just skrivit.

Beslutet att ta emot decimaler togs 2026-11-09 och kräver att kolumnen byter typ. Att storleken ännu inte läses av någonting är inget skäl att låta den vara fel — **ett fält som finns ska stämma**, och den här har gett tre olika tysta feltal.

**Att lämna inställningarna leder tillbaka dit man kom ifrån.** Sidan nås från kugghjulet på varje skärm, och den som går dit för att kontrollera en uppgift vill tillbaka till det hon höll på med. Kugghjulet skickar med vilken flik hon stod i, och bakåtlänken namnger den: *← Kvitton*, *← Projekt*, *← Deklaration*. Att destinationen växlar bryter inte namnregeln, den uppfyller den.

**Kommer hon från översikten visas ingen länk alls.** Regeln ovan under *Navigation* gäller: Översikt är en flik, flikraden ligger alltid inom räckhåll, och *← Översikt* är därför aldrig rätt. Den här raden räknade upp den som ett giltigt mål till 2026-11-09 och sa då emot regeln tolv hundra rader tidigare i samma fil. **Agenten hittade motsägelsen och frågade i stället för att välja.**

**Från en sida längre in leder länken till fliken, inte till sidan.** Står hon på ett enskilt kvitto och går till inställningarna är vägen tillbaka *← Kvitton*. Ett steg från där hon var, med ett namn som är sant – mot ett *← Tillbaka* som är exakt men namnlöst, eller ett kvittos egen rubrik som är för lång för en länk.

**Fyra kort med rubrik:**

| Kort | Innehåll |
|---|---|
| Bostaden | Adress, ort, upplåtelseform, föreningens namn eller fastighetsbeteckning, storlek |
| Förvärvet | Köpekontraktets datum, köpeskilling, köpkostnader, ägarandel, första ägaren, ombildning från hyresrätt |
| Tillgång | Vilka som har bostaden, deras andelar och summan, bjud in någon |
| Ditt konto | Ladda ner bilagorna, logga ut, integritetspolicy, hur man begär radering |

**Inget kort försvinner beroende på upplåtelseform.** Föreningens namn finns bara för bostadsrätt, men det är en rad som byter till fastighetsbeteckning – inte ett kort. Ett kort som finns för den ena formen och inte för den andra är en regel man måste minnas, och föreningens namn är en uppgift om objektet.

**Gränsen mellan korten är vem uppgiften handlar om, inte vad den beskriver.** *Bostaden* beskriver objektet och är samma för alla som delar det. *Förvärvet* beskriver hur bostaden blev någons, och det är där två delägare i princip kan ha olika svar.

**Ändrat 2026-12-14** (*Inställningssidan, ny form*): meningen om att uppgifterna gäller bostaden står bara när bostaden delas. **I princip, inte i praktiken – ännu.** Fyra av fälten under *Förvärvet* ligger på bostaden och delas av båda: tillträdesdatum, köpeskilling, köpkostnader och första ägaren. Bara ägarandelen ligger på medlemskapet och är personlig. Kortet heter därför *Förvärvet* och inte *Ditt förvärv*, och det säger i klartext att uppgifterna gäller bostaden och att var och en bekräftar sina egna när bostaden säljs.

**Delägare som fick sina andelar vid olika tillfällen har sitt datum och pris i ägarperioden** (CLAUDE.md, *Delägare som fick sina andelar vid olika tillfällen*, 2026-12-03). Fälten på bostaden gäller den som tillträdde först.

**Den som köpt in sig ser sitt eget köp först.** Beslutat av Kristoffer 2026-12-05, efter testet med Sara och Ali: Ali såg Saras tillträde, köpeskilling och köpkostnader i kortet som om de vore hans. För den som köpt in sig börjar kortet med hennes köp – datumet, priset för andelen och hennes köpkostnader – och därefter bostadens tillträdesdatum och köpeskilling, märkta som bostadens. **Bostadens köpkostnader visas inte för henne**: de är den andras, och hennes egna står ovanför. Hennes köpkostnader ändras i kortet och sparas på hennes köp, aldrig på bostaden.

**Datumet och priset för hennes köp ändras bara av den som sålde andelen.** Beslutat av Kristoffer 2026-12-05. De är samma uppgift som den andras delförsäljning – ett datum och ett pris, två deklarationer – och ändras där, i delförsäljningens deklaration (se *Delförsäljningens datum och pris* under *Delägare som fick sina andelar vid olika tillfällen*). I hennes kort står de som rader utan fält, också när kortet ändras, och under dem en mening som säger vem som kan ändra dem.

**Bostadens tillträde och köpeskilling ändras bara av den som fick sin andel vid tillträdet.** Beslutat av Kristoffer 2026-12-05. För den som köpt in sig står de som rader utan fält när kortet ändras, med en mening som säger varför. Servern avvisar en ändring från henne, också när den kommer någon annan väg än kortet.

**Känd lucka, noterad 2026-12-05:** saknar bostaden köpeskilling – ett konto från före kravet i registreringen – frågar startsidans kort också den som köpt in sig, och servern avvisar hennes svar med meningen nedan. Fallet kräver en bostad registrerad före 2026-11-04 med en delägare som köpt in sig.

| Var | Text |
|---|---|
| Kortets ingress, den som köpt in sig | *"Ditt köp gäller bara dig. Bostadens köpekontrakt och köpeskilling gäller den som köpte först, och delas av alla som har tillgång till bostaden."* |
| Raden om hennes köp | *"Ditt köp"* |
| Raden om hennes pris | *"Ditt pris för andelen"* |
| Raden om hennes köpkostnader | *"Dina köpkostnader"* |
| Raden om bostadens tillträde, den som köpt in sig | *"Köpekontrakt när bostaden köptes"* |
| Raden om bostadens köpeskilling, den som köpt in sig | *"Köpeskilling när bostaden köptes"* |
| Meningen under hennes köp | *"Datumet och priset kan bara sara@exempel.se ändra, eftersom det var den som sålde andelen."* |
| Samma mening utan säljarens adress | *"Datumet och priset kan bara den som sålde andelen ändra."* |
| Meningen under bostadens tillträde och köpeskilling när kortet ändras, den som köpt in sig | *"Köpekontraktet och köpeskillingen kan bara ändras av den som ägde bostaden från köpet."* |

Att flytta de fyra till medlemskapet är rätt på sikt men ändrar vad beräkningen läser – tillträdesdatum är baslinjen för hela skickbedömningen – och det hänger på den öppna rättsfrågan om delägare som tillträtt vid olika tidpunkter i `docs/regelkallor.md`. Det görs med försäljningssteget, inte före.

**Ombildning från hyresrätt står bredvid första ägaren**, trots att den strikt sett är en uppgift om huset. Fältet har en enda uppgift i appen: att upphäva första ägaren, och det visas bara när den är ja. Ett villkorat fält som bor i ett annat kort än sitt villkor är obegripligt både för den som läser skärmen och för den som läser koden. Närheten väger tyngre än renheten här.

Att sätta första ägaren till nej nollställer inte ombildningen. Ett kvarlämnat ja påverkar ingen uträkning – villkoret prövas bara när bostaden var nybyggd vid förvärvet.

**Första ägaren måste gå att rätta.** Den nollar reparationsavdrag, alltså kan ett felaktigt svar tyst kosta tiotusentals kronor. Samma skäl som gör att tillträdesdatum är obligatoriskt och ändringsbart här.

**Ersatt 2026-12-14** (*Inställningssidan, ny form*): kortet öppnas som en egen skärm med *Avbryt* i toppraden och *Spara* i en fast fot, och rutan *Osparade ändringar* frågar när hon lämnar den. Stycket nedan är historik. **Varje kort ändras för sig.** En dämpad *Ändra* i kortets hörn öppnar just det kortet som formulär, med fält och hjälptexter, och med *Spara* och *Avbryt*. Övriga kort ligger kvar i läsläge. Ett öppet kort i taget; öppnas ett annat medan det första har osparade ändringar ska användaren få frågan om de ska sparas eller kastas.

Hjälptexterna syns bara i redigeringsläget. Det är där de behövs, och det är där sidans mesta text försvinner.

**Ersatt 2026-12-14** (*Inställningssidan, ny form*): zip-exporten och utloggningen är rader med ikonruta och pil, inte sekundärknappar. Stycket nedan är historik. **Ditt konto har inget läsläge** – det är handlingar, inte uppgifter. Zip-exporten och utloggningen som sekundärknappar. Sist, på en egen dämpad rad, integritetspolicyn som länk och under den en kort text om hur man begär att kontot raderas. Ingen raderingsknapp – skälet står under *Samägande – medlemskapet*.

Mönstret är detsamma som för kvitton: först visas det, sedan ändras det. Sidan behöver ingen egen logik för det.

**Köpekontraktets datum är obligatoriskt här**, till skillnad från sidans övriga fält, och upplåtelseformen kräver en bekräftelse för att bytas. Se CLAUDE.md respektive `docs/produktspec.md` avsnitt 4.8 för skälen.

**Upplåtelseform och köpekontraktets datum måste gå att se och ändra här.** De sätts vid registreringen och visas medvetet inte i toppraden, men de får inte bli oåtkomliga. Köpekontraktets datum är baslinjen för hela skickbedömningen och gränsen för vilka utgifter som är dina – skrivs det fel vid registreringen och inte går att rätta blir underlaget fel utan att något ser trasigt ut.

**Hjälptexten för köpkostnader skiljer sig mellan upplåtelseformerna**, och är samma mening som i deklarationens checklista: *"Lagfart (stämpelskatt), pantbrev och provision."* för ett småhus, *"Pantbrev, provision, upplåtelse- eller inträdesavgift och ersättning för utrustning."* för en bostadsrätt. Vad som räknas står i CLAUDE.md, under *Köpkostnaderna*. Till 2026-12-04 bad den om överlåtelseavgiften för en bostadsrätt, som inte är en köpkostnad hos Skatteverket.

**Kapitaltillskott frågar appen inte efter**, sedan 2026-12-11. Föreningen lämnar dem i sin kontrolluppgift och Skatteverket förifyller dem; se *Föreningens tal* under *Deklarationsresan*.

**Storlek används inte i någon beräkning i dag**, men ligger kvar avsiktligt: den behövs för en framtida värdering av bostaden, och den är lätt att svara på. Ta inte bort den som ett oanvänt fält.

**Ändrat 2026-12-14** (*Inställningssidan, ny form*): utloggningen är en rad, inte en knapp, och skälet nedan gäller fortfarande. **Utloggningen ligger i kortet Ditt konto**, som en sekundärknapp. Inte en primärknapp – utloggning är ingen huvudhandling och ska inte dra blicken från det man kom hit för. Den hör inte hemma på startskärmen.

Sidan ska gå att lämna halvfylld i allt utom de tre obligatoriska uppgifterna ovan. I övrigt valideras bara att angivna belopp är tolkbara.

### Samägande – medlemskapet

**Allt hänger på bostaden, ingenting på personen.** Kostnader, projekt och bilagor pekar på `bostad_id`, och kopplingen mellan användare och bostad går via medlemskapet – se `CLAUDE.md`. Åtkomstkontrollen ska därför pröva medlemskapet, aldrig anta att en bostad har exakt en ägare. Bilagornas sökvägar är gissningsbara med flit, vilket gör kontrollen till enda skyddet.

**Kvittot visar vem som lade in det.** En dämpad rad i läsläget: *Tillagt av dig* för egna poster, och för den andras det som identifierar henne. Användare har i dag ingen namnuppgift, så där står e-postadressen – ett namnfält som ingenting skriver till är sämre än en adress som stämmer. Om ett förnamn ska efterfrågas vid registreringen avgörs i inbjudningsomgången, och raden byter då till namnet med adressen som reserv.

Med två delägare är "vem la in de här 40 000?" en fråga som kommer att ställas, och utan raden är den obesvarbar. Samma sak för klassificeringssvaren, eftersom den som svarar först bestämmer och den andra ska kunna se vem det var. Raden visas bara när bostaden har fler än en medlem – ensam är den brus.

**Frågorna om vad som gjorts besvaras gemensamt.** Den som svarar först bestämmer. Skickbedömningen är subjektiv och två delägare kan tycka olika, men de deklarerar samma åtgärd på samma bostad – två olika underlag för samma renovering är svårare att försvara än ett.

**Fördelningen efter ägarandel är inget val.** Avdragen hör till bostaden, inte till personen, och fördelas efter ägarandel oavsett vem som betalade fakturan. Appen erbjuder därför ingen möjlighet för en delägare att ta hela beloppet – ett sådant val vore en inbjudan till en position Skatteverkets huvudregel inte accepterar. Källan står i `docs/regelkallor.md`.

**Exportvyn sa till 2026-10-20 vems underlag det var:** att sammanställningen gällde **hela bostaden**, och att var och en för in sin andel. Meningen är borttagen av skälet nedan, och vems talet är står i dag i kortet *Det här förs till* (se *Två sätt att redovisa*).

Skillnaden mot en ren upplysning är liten men avgörande: den som får veta vad hen ska göra gör det, medan den som påminns om att någon ska göra något ofta inte gör det.

**Och när talet rättades blev raden fel i andra riktningen.** Uppmätt i produktionen 2026-10-20, efter att multiplikationen börjat fungera. Högst upp i underlaget står nu två meningar:

> Sammanställningen gäller hela bostaden. Du äger 50 % – det är den andelen du för in i din deklaration.
> Din ägarandel är under 100 %. Sammanställningen visar både hela bostadens belopp och din andel, så att övriga delägare kan använda samma underlag.

Den andra är sann. **Den första är kvar från tiden då talet var hela bostadens**, och den ber nu läsaren ta 50 % av ett tal som redan *är* hennes 50 %. Den som följer den för in 51 493 kr i stället för 102 986,71.

**Felet har alltså bytt riktning, inte försvunnit.** Förut fick två delägare var sitt dubbelt yrkande; nu riskerar den noggranne att yrka hälften av sin andel. En mening som skrevs för att kompensera ett trasigt tal blir farlig i samma stund talet lagas, och ingenting kopplar de två. **Den som rättar en beräkning ska leta efter texten som bar sanningen under tiden.**

Den första meningen ska bort. Den andra räcker, och säger dessutom varför båda talen visas. Borttagen 2026-10-20.

**Talet i *Förs till*-raden är hela kronor, och raden säger varför.** Blanketten tar inte ören, så siffran som ska skrivas av avrundas uppåt sist av allt, efter ägarandelen. Raderna, kolumnen *Din andel* och foten behåller sina exakta belopp, eftersom de är dokumentation och inte ska skrivas av. Meningen visas bara när avrundningen faktiskt ändrade talet:

> **Avrundat uppåt till hela kronor – blanketten tar inte ören. Raderna ovan är exakta, så summan av dem kan sluta några ören lägre.**

Sista satsen finns för att den som lägger ihop raderna annars tror att något är fel. **Ett tal som avsiktligt skiljer sig från summan ovanför ska säga att det gör det**, av samma skäl som en nolla ska bära sitt skäl.

**Men raden är inte det som står mellan två personer och att båda för in hela beloppet — det gör talet.** Så stod det här fram till 2026-10-19, och verifieringen visade varför det var fel att lita på: meningen bad läsaren ta sin andel medan etiketten *Förs till K5, ruta 4* pekade på hela bostadens tal två skärmlängder ner. **Den som läser en siffra bredvid en instruktion följer siffran, inte en mening längre upp.** En förklarande rad kan inte bära en sanning som talet motsäger.

Utan den raden ser båda delägarna samma summa, tror att den är deras, och för in hela beloppet var. Att varje delägare deklarerar sin egen andel är bekräftat – se `docs/regelkallor.md`.

**Ägarandelen visas inte i en delad bostad förrän den är satt.** Har bostaden fler än en medlem och inga andelar är angivna finns varken raden *Ägarandel* eller rutan om den egna andelen i exportvyn. Två rader som säger emot varandra på samma skärm är värre än en rad för lite.

**Beloppen multipliceras med andelen så snart andelarna går ihop.** Omskrivet 2026-10-19, efter att den stora verifieringen visade vad den gamla regeln gjorde i praktiken.

Här stod tidigare att andelarna inte ska röra underlaget så länge bostaden delas, med motiveringen att den som satt 50 % som ensam ägare annars skulle se sina belopp halveras under en rubrik som säger "hela bostaden". **Den motiveringen vilade på att andelarna inte var satta förrän vid försäljningen, och det stämmer inte längre:** inbjudningssteget sätter båda andelarna, och servern vägrar en summa över 100 %.

Vad regeln kostade, uppmätt i produktionen 2026-10-19 med två delägare på 50/50: raden **Förs till K5, ruta 4** stod bredvid 205 973,42 kr hos båda, alltså hela bostadens tal, medan meningen överst bad var och en att föra in sin andel. Två delägare som följer etiketten yrkar tillsammans dubbelt avdrag.

**Det avgörande argumentet är riktningen på felet.** Summan är spärrad till högst 100 % på servern, så andelar som appen själv satt kan aldrig få två delägare att tillsammans yrka mer än bostadens hela underlag. Utan multiplikationen kan de yrka dubbelt. En andel som är osäker ger ett tal som kan vara något fel; ingen andel alls ger ett tal som är fel för alla.

**Etiketten *Förs till K5, ruta x* får bara stå bredvid ett tal som är läsarens eget.** Går andelen inte att fastställa visas hela bostadens belopp under sitt eget namn, utan den etiketten. Det är etiketten som är instruktionen, och en instruktion bredvid ett tal som inte är någons är det farligaste underlaget kan göra.

**Ett undantag, beslutat av Kristoffer 2026-12-01: hela bostadens tal i kortet *Det här förs till K6*, tillsammans med andelen i procent.** Där är talet inte läsarens, men sättet att redovisa är det – Skatteverket räknar ut hennes del. Se *Två sätt att redovisa* under Exportvyn. Undantaget gäller bara när andelen är angiven och andelarna går ihop.

**Skickbedömningen vid försäljningen räknas som ett svar.** Den sätter *Besvarat av* på samma sätt som klassificeringen och projektets redigering. "Var badrummet slitet innan?" är en åsikt, och med två delägare är frågan om vem som tyckte det lika befogad som vid klassificeringen.

**Kontoradering sker inte i appen, utan på begäran.** Beslutat 2026-10-02. Inställningssidan har ingen raderingsknapp; den har i stället en rad om hur man begär radering och vad som händer sedan. Begäran uppfylls utan onödigt dröjsmål – det är rätten att bli raderad som ska vara uppfylld, inte en knapp som ska finnas.

**Skälet är att det var produktens farligaste kodväg, och att den ska byggas om ändå.** Uppmätt i koden 2026-10-02: raderingen gick igenom *alla* användarens medlemskap och raderade varje bostad där hon var ensam medlem – medan beskedet och zip-knappen bara gällde den **aktiva** bostaden. En användare med sin egen lägenhet och tillgång till någon annans hus kunde läsa att kvittona ligger kvar hos de andra delägarna, ladda ner en zip som bara innehöll husets filer, radera kontot, och förlora hela lägenheten. Ingenting sa det, och bilagorna fanns ingen annanstans.

Felet var inte nåbart så länge appen tillät en bostad per person, och blev nåbart i samma stund inbjudningsspärren skulle tas bort. Att ta bort vägen i stället för att rätta den tar bort hela felklassen – och sammanslagning av arkiv, säljläge och att lämna en bostad ändrar var och en vad en radering borde göra, så vägen skulle byggas om en gång till ändå.

**Logiken stannar i koden, utan väg in i gränssnittet.** `raderaKonto` är riktig i sak: ensam medlem raderar bostaden med allt som hänger på den, fler medlemmar tar bara bort medlemskapet, och en separation får aldrig radera den andras arkiv. Den nås av ett kommando som **först skriver ut vad som kommer att raderas och kräver bekräftelse**. Uppräkningen är alltså inte borta – den har flyttat från användaren till den som svarar på mejlet, och logiken fortsätter täckas av tester i stället för att ruttna.

**Raderingen lämnar ingen e-postadress kvar i en bostad hon lämnat.** Uppmätt 2026-10-02: främmande nycklar nollar `kostnad.skapad_av`, `projekt.klassificerad_av` och `inbjudan.inbjuden_av`, så raderna "Tillagt av" och "Besvarat av" försvinner av sig själva. Men den accepterade inbjudan står kvar i bostadens data med hennes adress i `inbjudan.epost`. Den visas ingenstans – inställningarna listar bara utestående inbjudningar – men den är lagrad, och policyn lovar att kontot tas bort. Accepterade inbjudningar med den raderade adressen ska därför tas bort med kontot.

Fritext hon själv skrivit – anteckningen på ett kvitto, ett originalfilnamn – ligger kvar och ska göra det. Den följer kvittot, och kvittot dokumenterar bostaden och inte henne. Det är samma skäl som policyn anger för att arkivet ligger kvar hos de andra.

**Policyn måste säga samma sak som appen.** Beskriver den en självbetjäning som inte finns är policyn ett falskt påstående, vilket är sämre än en klumpig knapp. Texten ändras i samma commit som knappen försvinner.

**Zip-exporten blir viktigare av det här.** Den är det enda användaren själv kan göra direkt, och den ska därför inte ligga som en fotnot till en radering som inte längre finns. Den gäller en bostad i taget, och etiketten säger vilken.

**Att ta bort knappen är inte att ta bort funktionen.** Det ska stå i klartext var den finns, och svaret ska komma från en människa inom rimlig tid. Ett löfte utan procedur är sämre än ingen knapp.

**Tas en delägare bort stannar allt i bostaden.** Kvittona dokumenterar bostaden, inte personen, och ett underlag med hål i är farligt just för att hålen inte syns. Den som lämnar ska kunna ladda ner sitt zip-arkiv först.

### Att bjuda in en delägare

**Inbjudan ger tillgång till ett arkiv, ingenting mer.** Den säger ingenting om ägande, andelar eller vem som ska deklarera vad. Två personer ser samma bostad, samma kvitton, samma översikt, och båda kan lägga in nya.

Det är en omläggning gjord 2026-09-29, efter att den första modellen visat sig kräva svar på frågor som inte spelar roll förrän långt senare. Appen är ett arkiv i tjugo år och en deklaration i en vecka. Andelar, anskaffningsdatum och inköpspris hör till den veckan, och att fråga efter dem vid inbjudan är att kräva besked om något som ännu inte hänt – precis det *fakta tidigt, domen sent* finns för att undvika.

**Andelen frågas på startsidan, vid inbjudan och i deklarationens checklista, och bekräftas när bostaden markeras som såld.** Stycket sa till 2026-12-03 att den ställs när bostaden markeras som såld.

**Anskaffningsdatum och inköpspris per delägare är byggda sedan 2026-12-03**, i ägarperioden: inbjudan frågar när och hur delägaren fick sin andel och vad den kostade (CLAUDE.md, *Delägare som fick sina andelar vid olika tillfällen*). Vinsten räknar appen bara för en delförsäljning. Stycket sa till dess att de inte var byggda, eftersom de hörde till en vinstberäkning appen inte gjorde.

**Andelen sätts dessutom redan vid inbjudan**, av den som bjuder in, och bekräftas vid försäljningen. *"Först då"* stämde när det skrevs och inte efter att inbjudningssteget byggdes. Det är också då de öppna rättsfrågorna i `docs/regelkallor.md` måste vara besvarade – inte innan någon bjuder in.

**Så länge andelarna inte går ihop är underlaget för hela bostaden.** Det står med de orden i exportvyn, utan etiketten *Förs till K5*. Går de ihop – summan är högst 100 % – är underlaget läsarens eget och multiplicerat med hennes andel. Vad raden hindrar, och varför den är den enda som gör det, står under *Samägande – medlemskapet*.

**Summan får gärna vara under 100 %, och det ändrar ingenting här.** Två syskon av tre som använder appen äger en fjärdedel var, och var och en ska se sin fjärdedel. Det är bara summor **över** 100 % som gör andelen omöjlig att lita på, och dem vägrar servern att skapa.

En ensam ägare berörs inte. Den som äger halva sin bostad och använder appen själv anger sin andel i kortet Förvärvet, och får ett underlag för sin del.

**Frågan ställs där ägandet ändå beskrivs**, i kortet Tillgång i inställningarna. Kortet visar vilka som har tillgång till bostaden, hos båda, och en utestående inbjudan med den adress den ställts till.

**Den som bjuder in anger den inbjudnas ägarandel.** Den som bjuder in vet nästan alltid hur de äger, och utan ett tal blir kortet Tillgång en lista med namn utan innebörd.

Men andelen är ett **utgångsvärde, inte ett facit**. Den syns och går att ändra i *Förvärvet*, och den ska bekräftas när bostaden markeras som såld. Då blir frågan "ni har angett 50/50 – stämmer det?" i stället för ett tomt fält, vilket är mycket lättare att svara rätt på. Fältet multiplicerar hela underlaget, och ett tal som satts slarvigt vid en inbjudan för åtta år sedan ska inte få passera oläst.

**Inbjudningskortets text säger nu båda sakerna.** Den skrev *"Andelarna är ett utgångsvärde. Var och en bekräftar sin när bostaden markeras som såld."* Andra meningen blev sann när bekräftelsesteget byggdes 2026-10-20, men första undervärderade andelen: den avgör talet bredvid *Förs till* direkt och inte först vid försäljningen. Lydelsen är därför:

> **Andelen avgör vad som står i ditt deklarationsunderlag, och bekräftas när bostaden markeras som såld.**

En anteckning om hur den här raden blev fel i `docs/`: filen sa att texten skulle ändras i samma omgång som steget byggs, och **prompten till agenten sa att den kunde stå kvar**. Agenten byggde ingetdera och frågade vilken som gällde, vilket var rätt. Men motsägelsen var min — jag skrev en regel här och det motsatta i en prompt två dagar senare utan att läsa om den. **Det är samma fel som två kopior av en regel i samma fil, bara utspritt över två dokument som inte går att söka igenom tillsammans.**

**Steget är byggt 2026-10-20, och det frågar också den som äger ensam.** Frågan lyder *"Ni har angett 50/50 – stämmer det?"* med de andras andelar listade, fältet förifyllt och summan synlig medan man skriver; för en ensam ägare *"Du har angett att du äger 100 % av bostaden – stämmer det?"*.

**Men en bekräftelse förutsätter att något är angivet.** Är den egna andelen obesvarad är det ingen bekräftelse utan en fråga, och den ska se ut som en: rubriken lyder *"Hur stor del av bostaden äger du?"* och knappen *Spara ägarandelen*, inte *Bekräfta*. Hjälptexten är densamma – andelen står i köpekontraktet, och den avgör talen som förs in i deklarationen.

Är den egna andelen angiven men någon annans inte, är det fortfarande en bekräftelse: *"Du har angett att du äger 50 % – stämmer det?"*, med den andra listad som *Inte angiven*. Det hennes delägare inte svarat på är inte hennes fråga, och ett underlag som väntar på någon annan vore en spärr hon inte kan lyda.

**Att svara på frågan räknas som att bekräfta.** Talet sparas som både andelen och den bekräftade andelen, vilket följer av att bekräftelsen lagras som ett tal och inte som en flagga – se nedan.

**Att ensamägaren får frågan är inte en formalitet.** Det är precis där *Två personer, ett hus* fångas: den som äger halva sin bostad men registrerat sig ensam har aldrig haft anledning att röra andelsfältet, och hennes underlag är därför dubbelt så stort som det ska vara. Frågan ställs den enda vecka då hon har köpekontraktet framme. Hjälptexten säger var svaret finns och varför det spelar roll: *"Andelen står i köpekontraktet, eller i avtalet när du köpte din andel. Den avgör talen du för in i deklarationen."*

**Sedan 2026-12-03 är bekräftelsen en fråga i slutförsäljningens checklista** (CLAUDE.md, *Deklarationerna*), och läsarens deklaration visar inga belopp förrän hon bekräftat, när bostaden delas. En ensam ägare får frågan i försäljningsflödet, men den stoppar inte hennes deklaration. Det är bara hennes egen bekräftelse som krävs: en annan delägare som inte svarat stoppar inte hennes deklaration, så skälet i stycket nedan står kvar. Raden *"Inte bekräftad"* i underlaget går inte längre att nå och är borttagen; stycket nedan är historik.

**Den som inte bekräftat stoppas inte.** Underlaget räknas med den lagrade andelen och raden *Ägarandel* bär tillägget *"Inte bekräftad"* med en länk till steget, men bara efter försäljningen. Ett underlag som vägrar visa sig för att en annan delägare inte svarat vore en spärr den ena inte kan lyda.

**Bekräftelsen lagras som ett tal, inte som en flagga.** Det som sparas är den andel som bekräftades, och den räknas som bekräftad bara så länge den är lika med den aktuella andelen. Ändras andelen i *Förvärvet* efteråt räknas bekräftelsen som obesvarad i checklistan igen, utan att någon kod nollställer något. **Ett tillstånd som följer av en jämförelse kan inte bli inaktuellt; en flagga som någon måste komma ihåg att släcka kan det.** Samma mönster som `merkostnad_bas`.

**Summan prövas på ett ställe, med ett undantag som inte gäller här.** *Förvärvet* släpper igenom en ändring som sänker en redan för hög summa, eftersom vägen ut ur ett trasigt läge annars vore spärrad. Bekräftelsen gör det inte — annars kunde två medlemmar på 100 % var bekräfta 100 % och ge en *bekräftad* summa på 200 %, vilket är värre än en obekräftad.

**Men steget bär inte längre riktigheten, bara kontrollen.** Sedan underlaget multiplicerar med andelen är talet rätt så snart andelarna är rimliga; bekräftelsen finns för att användaren ska *titta* på andelen den dag den betyder något. Det gör steget viktigt men inte brådskande, och det ska byggas för sig — inte klämmas in i rättningen av multiplikationen.

**Steget sätter båda andelarna, inte bara den inbjudnas.** `medlemskap.agarandel` hade förvalet 100 när steget byggdes, så den som registrerat sin bostad ägde hela den i databasen; i dag är den null tills den besvarats, och skälet står kvar för den som angett 100 %. Ett steg som bara frågar efter den inbjudnas andel kan därför inte ge henne något alls utan att summan spränger 100 %. Steget visar vad den som bjuder in själv äger, låter hen ändra det, och sätter den inbjudnas – med summan synlig medan man skriver.

**Summan får aldrig överstiga 100 %**, prövat på servern och inte bara i formuläret. Den får däremot gärna vara under: det finns delägare som inte använder appen, och syskon som ärvt en fjärdedel var. Kortet Tillgång visar summan och säger det när den inte går ihop, utan att kalla det ett fel.

**Andelen multiplicerar underlaget, också när bostaden delas.** Exportvyn visar läsarens egen andel så snart andelarna går ihop – se *Samägande – medlemskapet*. Andelen är alltså både synlig, rättbar **och** verksam.

Här stod motsatsen fram till 2026-10-20: *"Andelarna ändrar ingenting i underlaget så länge bostaden delas."* Den meningen revs under *Samägande – medlemskapet* den 19:e, men **den här kopian blev kvar ett dygn** – filen sa två saker om samma tal, och agenten hittade det i stället för jag. Det är exakt det `docs/` är till för att inte göra, och det är andra gången på en månad den här bindningen står skriven på fler ställen än den borde. **En regel som står på två ställen kommer förr eller senare att säga olika; den som river den ena ska söka efter den andra.**

**Raden finns oavsett ägarandel.** Den villkorades tidigare på att andelen var under 100 %, vilket var rimligt när inbjudan handlade om ägande. Nu handlar den om åtkomst till ett arkiv, och den som äger sin bostad helt kan mycket väl vilja dela det med någon som bor där. Appen ska inte ha en åsikt om vem som får se ens egna kvitton.

**Och den försvinner när inbjudan är skapad.** Texten är en upplysning *före* ett beslut. När QR-koden visas är beslutet fattat, och då konkurrerar den med det enda den skärmen ska säga: visa koden eller skicka länken. Gäller på båda ställena – inbjudningsformuläret och erbjudandet på startsidan.

#### Inbjudningsmejlet

**Skapa inbjudan skickar ett mejl med länken till den inbjudna** – beslutat av Kristoffer 2026-12-18, och ersätter att appen inte skickar något. Koden och länken står kvar efter mejlet, för den som sitter bredvid eller vill skicka länken i ett eget meddelande. Det gäller i steget efter ägarandelen och i Inställningar.

**Inbjudan sparas före mejlet, och ett mejl som inte går fram stoppar ingenting.** Skärmen säger att mejlet inte kunde skickas, och koden och länken räcker. Felet rapporteras till Sentry med vilket anrop det gällde, aldrig med adressen. Saknas nyckeln till Resend i miljön är det samma läge.

**Högst fem inbjudningsmejl per bostad och dygn**, räknat i svensk tid från midnatt. Därefter skapas inbjudan som vanligt men utan mejl, och skärmen säger det. Spärren hindrar att appen används för att skicka mejl till vem som helst från kvittobo.com. Den räknar skickade mejl och inte inbjudningar, eftersom en ny inbjudan till samma adress ersätter den gamla och kan skickas igen. Mejl som inte gick fram räknas inte.

**Mejlet innehåller bara vem som bjuder in, bostadens namn och länken** – aldrig andelen, belopp eller kvitton. Avsändaren är Kvittobo, och svar går till den som bjöd in. Ämnesraden nämner inte bostaden: skrivs adressen fel hamnar ämnet i en främlings inkorg, och en gatuadress hör inte hemma där. Mejlet skickas också som ren text med samma innehåll.

**Skärmen efter Skapa inbjudan har rubriken *Inbjudan är skapad*, och raden om mejlet står överst**, före koden och länken. Skickat mejl får en bock och raden nedan. Ett mejl som inte gick fram och spärren får var sin ruta i samma form som rutan för andelar som inte går ihop: det är ett besked, inte ett fel hon gjort.

**När länken visas igen** – *Visa länken igen* i Inställningar och raden på översikten – säger raden om ett mejl gått fram till adressen. Har inget gjort det säger den att koden och länken är vägen.

| Var | Lydelse |
|---|---|
| Rubriken efter Skapa inbjudan | *"Inbjudan är skapad"* |
| Raden när mejlet är skickat | *"Vi har mejlat länken till ali@exempel.se. Hamnar mejlet inte i inkorgen kan det ligga i skräpposten."* |
| Raden under, när mejlet är skickat | *"Sitter ni bredvid varandra går det fortare att visa koden."* |
| Rutan när mejlet inte gick fram | *"Mejlet kunde inte skickas. Inbjudan finns ändå – visa koden eller skicka länken själv."* |
| Rutan vid spärren | *"Inget mejl skickades den här gången. Bostaden har skickat fem inbjudningsmejl i dag. Inbjudan finns ändå – visa koden eller skicka länken själv."* |
| Raden när länken visas igen, mejlat | *"Vi har mejlat länken till ali@exempel.se. Du kan också visa koden eller skicka länken själv."* |
| Raden när länken visas igen, inte mejlat | *"Visa koden för ali@exempel.se, eller skicka länken själv."* |
| Översiktens rad, mejlat | *"Vi har mejlat länken – du kan också visa koden eller skicka den själv."* |
| Översiktens rad, inte mejlat | *"Inget mejl har gått fram – visa koden eller skicka länken själv."* |
| Mejlets avsändare | *"Kvittobo <inbjudan@kvittobo.com>"* |
| Mejlets ämne | *"Du är inbjuden till en bostad i Kvittobo"* |
| Mejlets rubrik | *"Du är inbjuden till Exempelgatan"* |
| Mejlets första stycke | *"anna@exempel.se vill dela arkivet för bostaden med dig i Kvittobo, appen som samlar kvitton på det som gjorts i bostaden inför en framtida försäljning."* |
| Mejlets andra stycke | *"Ni ser samma kvitton och underlag, och båda kan lägga in nya."* |
| Mejlets knapp | *"Öppna inbjudan"* |
| Raden under knappen | *"Fungerar inte knappen? Kopiera länken:"* |
| Mejlets fot | *"Du får mejlet för att anna@exempel.se skrev in din adress i Kvittobo. Känner du inte igen avsändaren kan du strunta i det – ingenting händer förrän du själv öppnar inbjudan. Vi sparar adressen tills inbjudan har besvarats eller återkallats."* |

Adresserna och bostaden är exempel och byts mot de verkliga: *ali@exempel.se* mot den inbjudna, *anna@exempel.se* mot den som bjuder in och *Exempelgatan* mot bostadens namn som i toppraden.

#### Väntande inbjudan i ett ark

**Ett tryck på en väntande inbjudan öppnar koden och länken i ett ark ovanpå sidan** – på översikten och med *Visa länken igen* i Inställningar. Beslutat av Kristoffer 2026-12-18. Till dess fälldes de ut på platsen där raden stod, och raden eller länken visade *Hämtar…* medan de hämtades.

**Arket har samma form som välkomstrutan:** mörk genomskinlig bakgrund, på telefon ett ark som glider upp nedifrån, på dator ett centrerat kort. Hörnradie 22 px, `--yta-upphojd`. Vid `prefers-reduced-motion` glider ingenting. Sidan bakom står still och rullar inte medan arket är öppet.

**Arket öppnas i samma ögonblick som hon trycker.** Rubriken står på plats direkt, och där koden och länken ska stå visas grå ytor tills de är hämtade. Raden och länken byter aldrig text medan det hämtas. Går hämtningen inte att göra står felet i arket, där koden annars står.

**Innehållet är detsamma som när länken visas igen:** raden om mejlet, QR-koden, länken, *Kopiera länken* och raden om startsidan. Sist står textknappen *Stäng*. Krysset uppe till höger, Esc och ett tryck på bakgrunden stänger också. Arket är en dialog med `aria-modal`. Fokus står i arket medan det är öppet och går tillbaka till det hon tryckte på när det stängs.

**Återkalla ligger kvar i Inställningar**, under raden, och inte i arket.

| Var | Lydelse |
|---|---|
| Arkets rubrik | *"Inbjudan till ali@exempel.se"* |
| Arkets stängknapp | *"Stäng"* |

#### Fokus är en plats, ett fel är en dom

**Uppräknat av agenten 2026-11-24, läst i koden.** Fälten får en **orange ring när de har fokus**, i samma ton som feltexterna, och har **ingen stil alls för ogiltigt**. Ett fält som bara är markerat ser alltså felaktigt ut, och ett fält som verkligen är fel ser ut som vilket markerat fält som helst.

**Det bevisas av att jag själv gick på det.** Jag rapporterade *"röd ram"* vid 110 % som en del av fyndet, och såg samma ram vid 100 % — där ingenting var fel. **Tittade jag noga och kunde inte skilja dem åt, kan ingen det.**

**Regeln: fokus och fel delar aldrig färg.** Fokus säger *här står du*, felet säger *det här går inte*. Den ena följer markören och betyder ingenting om innehållet; den andra är en bedömning av det hon skrivit. **Att ge dem samma ton gör den ena till brus och den andra till en falsk varning.**

**Och ett ogiltigt fält ska ha en egen stil**, som finns samtidigt med fokus — hon står ofta i fältet som är fel.

#### Summan av andelarna får inte överstiga 100 %

**Uppmätt i produktionen 2026-11-24.** Din andel 50 och den inbjudnas 60 ger raden *Tillsammans 110 %*. Talet blir rött och fältet får röd ram — **och det är allt som händer.** Ingen mening säger vad som är fel, fältet är inte märkt som ogiltigt, och **knappen *Skapa inbjudan* är tänd.**

**Tre saker ska gälla, och ingen av dem är en färg:**

1. **En mening säger vad som är fel**, vid fältet, och det är serverns egen så att de två sidorna inte kan vägra olika:

   > **Tillsammans blir andelarna 110 %. En bostad kan inte ägas till mer än 100 %.**

   Talet är exempel och byts mot det verkliga. **Båda procenttecknen föregås av ett hårt mellanslag** — den gamla lydelsen hade det bara på det ena, och kunde brytas mellan *100* och *%*
2. **Fältet märks ogiltigt**, så att den som lyssnar på sidan hör det
3. **Inbjudan går inte att skapa.** Och servern vägrar den också — en spärr som bara finns i webbläsaren är ingen spärr

**Skälet är inte det jag först skrev, och agenten mätte det.** Jag antog att 110 % ger någon ett **för stort** underlag. **Det stämmer inte.** Med spärren tillfälligt borttagen skapades inbjudan, accepterades, och databasen bar 50 och 60 — men underlaget blåstes inte upp: **båda såg hela bostadens tal**, utan *Förs till*, med raden *Sammanställningen gäller hela bostaden*. **Skadan är alltså inte ett uppblåst yrkande utan ett underlag ingen av dem kan använda** — och en bostad som i databasen ägs till 110 %, vilket inget senare steg kan reda ut.

**Det är fortfarande skäl nog**, men det är ett annat skäl, och det ska stå rätt. **Serverns spärr har funnits hela tiden** — det som saknades var att beskedet nådde fram före trycket.

**Summan får däremot gärna vara under 100 %.** Resten kan ägas av någon som aldrig kommer att använda appen, och det är ett riktigt och vanligt fall. **Det är bara taket som är en gräns.**

**Vid försäljningen räcker det inte alltid att ändra sitt eget fält.** Där bekräftar varje medlem sin egen andel, och summan räknas över alla medlemmar, utestående inbjudningar och det hon skriver. **Är de andras andelar redan 100 % finns inget tal hon kan skriva** — knappen är avstängd vad hon än gör, och den vanliga meningen säger inte att det är någon annans andel som måste ändras.

**Det läget har en egen lydelse:**

> **Övriga andelar är redan 100 % tillsammans, så det finns inget kvar att ange. Någon av dem behöver ändra sin först.**

**Inte *den andra delägaren*.** Appen vet inte hur många de är — regeln under *Appen räknar aldrig de andra delägarna* gäller här som överallt annars.

**Varningen står i formuläret, inte före det.** Att bjuda in kräver i dag två tryck innan man kan skriva något: ett på *Bjud in någon till bostaden*, ett på *Fortsätt* förbi texten om vad den inbjudna får se. **Texten ska vara kvar** – att dela hela sitt arkiv med en annan person är ett beslut som förtjänar att sägas rakt ut – men den hör hemma ovanför fälten på samma skärm, inte som ett eget steg. Då läses den fortfarande före man skickar, och vägen in är ett tryck.

**En utestående inbjudan bär sin länk och sin QR-kod.** Kortet *Tillgång* visar den med adressen den ställts till och en väg tillbaka till samma länk och kod – och ett sätt att återkalla den.

Skälet var att inget mejl skickades. Sedan 2026-12-18 skickas ett (se *Inbjudningsmejlet*), men vägen tillbaka står kvar: mejlet kan ha hamnat fel eller inte gått fram, och länken kan behöva skickas på annat sätt. Före mejlet gick länken från hand till hand, och den som stänger fliken innan hon hunnit skicka den har en inbjudan som finns i databasen och ingenstans på hennes skärm. Enda utvägen i dag är att bjuda in samma adress igen, vilket fungerar – den nya ersätter den gamla – men det är en omväg runt något som borde stå kvar.

**Återkallelsen frågar först.** Beslutat av Kristoffer 2026-12-08. Länken kan redan ha skickats, och den slutar fungera i samma ögonblick – den som fått den får då veta det först när hon försöker.

**Frågan står i ett ark**, samma ark som *Visa länken igen* (se *Väntande inbjudan i ett ark*): mot underkanten på telefon, ett centrerat kort på datorn, och ✕, *Avbryt*, Esc och ett tryck på bakgrunden stänger. Beslutat av Kristoffer 2026-12-18. Till dess stod frågan som text under raden, med *Ja, återkalla* som understruken text. Arket har ovanifrån:

- **Frågan som rubrik**, med inbjudans adress
- **Meningen om länken** under rubriken
- **Listan *Andelarna efter återkallelsen*:** en rad per person – du först, sedan de andra delägarna och väntande inbjudningar, sist den inbjudan som återkallas. Din rad visar din andel nu och, när den ändras, pilen och talet i fältet: *50 % → 100 %*. Den återkallade inbjudans andel är överstruken, med *ingen andel* efter. De andras andelar står som de är. Listan följer fältet medan hon skriver
- **Fältet för din andel**, med sin etikett och hjälptext
- **En orange *Återkalla inbjudan*** och under den textknappen *Avbryt*, också på datorn

**Och frågan tar med din andel.** Beslutat av Kristoffer 2026-12-09. När inbjudan skapades skrevs din nya andel in direkt – från 100 till 50, till exempel – och en återkallelse lämnade den där, fast ingen annan fick den andra halvan. Därför står fältet i arket.

**Fältet är förifyllt med din andel plus den andel inbjudan skulle ha gett**, när det var du som bjöd in: 50 och 50 ger 100. Talet får aldrig göra summan av bostadens andelar större än 100 %; då förifylls det som ryms. Bjöd någon annan in, eller saknar inbjudan en andel, förifylls din nuvarande andel. Är din andel inte angiven är fältet tomt.

**Hjälptexten säger varför talet står där.** När förslaget är större än din andel nu säger den vad inbjudan skulle ha gett och att det läggs tillbaka på din andel. Annars säger den bara att fältet går att ändra.

**Talet är ett förslag, inte ett svar.** Hon ser det innan hon svarar och rättar det om det är fel. Appen sparar inte vad andelen var före inbjudan, så förslaget räknas fram ur det som finns – och en andel hon ändrat själv sedan dess syns i fältet och kan rättas där.

**Ett tomt fält är ett fel här**, till skillnad från andra andelsfält – beslutat av Kristoffer 2026-12-18, med förslaget. Fältet är förifyllt, och svaret är hennes andel efter återkallelsen, så det finns inget tomt svar att spara. Ett tomt eller ogiltigt tal står som fel vid fältet, och en summa över 100 % står i samma ruta som i inbjudan; i båda fallen är *Återkalla inbjudan* avstängd. Servern prövar samma gränser, och ett fel därifrån står i arket, så att inbjudan ligger kvar tills svaret går att spara. Hur förslaget räknas fram ändras inte.

**Efteråt stängs arket**, och överst i kortet *Tillgång* står en grön rad som säger vad som hände och hennes andel.

| Var | Text |
|---|---|
| Återkallelsens rubrik | *"Återkalla inbjudan till anna@exempel.se?"* |
| Återkallelsens mening om länken | *"Länken och QR-koden slutar fungera. Vill du bjuda in igen skapar du en ny inbjudan."* |
| Återkallelsens lista | *"Andelarna efter återkallelsen"* |
| Återkallelsens rad för dig | *"Du"* |
| Återkallelsens rad för inbjudan | *"ingen andel"* |
| Återkallelsens fält | *"Din andel efter återkallelsen"* |
| Återkallelsens hjälptext, med andelen tillbaka | *"anna@exempel.se skulle ha fått 50 %. Den läggs tillbaka på din andel – ändra om ni äger bostaden på annat sätt."* |
| Återkallelsens hjälptext, utan | *"Ändra den om ni äger bostaden på annat sätt."* |
| Återkallelsens knapp | *"Återkalla inbjudan"* |
| Återkallelsens textknapp | *"Avbryt"* |
| Den gröna raden efter återkallelsen | *"Inbjudan till anna@exempel.se är återkallad. Din andel är 100 %."* |

**Och den ska gå att skilja från ett medlemskap vid en blick.** En rad som bara säger en adress betyder två helt olika saker beroende på om personen har tillgång eller bara blivit tillfrågad. *Väntar på svar* säger vilket, och knappen tillbaka till länken heter **"Visa länken igen"**.

**Länken hämtas, den skapas inte om.** Samma inbjudan, samma kod. En ny länk varje gång vore en ny post, och regeln om högst en utestående inbjudan per adress finns just för att slippa två koder som pekar på samma sak.

**Högst en inbjudan ligger ute per adress och bostad.** Bjuds samma adress in igen till samma bostad **ersätter** den nya inbjudan den gamla i stället för att läggas till, och skriver då den nya andelen.

Regeln har gällt sedan 2026-09-30 men stod inte skriven. Den skrevs in 2026-10-02 som om den var ny, efter att både agenten och jag trott att en andra inbjudan kunde skapas – agenten rättade det själv och regeln fick då sitt första test. Ett kvarliggande kort kan alltså bara komma från data som är äldre än regeln, eller från en adress som bytts.

Skälen regeln vilar på: ligger två inbjudningar ute och den ena löses in blir den andra ett kort som pekar på en bostad man redan är medlem i – och att bjuda in samma adress igen är sättet att ändra andelen, så en blank vägran skulle ta bort den möjligheten medan en ersättning bevarar den.

Att bli medlem i samma bostad två gånger är redan omöjligt – medlemskapet är unikt per person och bostad, och `skapaInbjudan` vägrar redan bjuda in någon som redan är medlem. Den här regeln stänger det som återstod.

**Att samma hus läggs in två gånger är något annat och går inte att hindra här.** Två delägare som registrerar sig var för sig skapar två bostäder som råkar beskriva samma hus, och appen kan inte veta att de är samma. Det förebyggs av raden i registreringen, inte av en kontroll i inbjudan – se *Två personer, ett hus*.

**Inbjudan är en post, inte en länk.** Den ställs till en e-postadress och ligger kvar tills den accepteras eller återkallas. Loggar någon in med den adressen visas den på startskärmen, oavsett hur hen kom dit. QR-koden och länken är genvägar till samma post.

Posten valdes framför en ren länk därför att den överlever ett glömt lösenord, en stängd flik och ett byte från telefon till dator. Den som återställer sitt lösenord loggar in och hittar inbjudan där, utan att behöva leta rätt på koden igen.

**Länken är ingen nyckel.** Den pekar bara ut vilken inbjudan det gäller; för att lösa in den måste man vara inloggad som just den adressen. Någon som hittar koden kan därför inte göra något med den. Giltighetstiden är städning, inte skydd.

**Ett informationssteg före koden säger vad som delas: allt.** Varje kvitto, varje belopp, hela historiken och underlaget. Den som bjuder in delar sin renoveringshistorik med någon annan, och det ska stå innan koden skapas, inte efteråt.

**Sidan bakom koden måste bevisa vem den kommer från**, innan det finns ett fält att fylla i: vem som bjudit in, vilken adress bostaden har, och vad åtkomsten innebär. En kod som leder rakt till ett lösenordsfält har formen av ett nätfiskeflöde.

**En och samma länk, med två utgångar.** Vilken som visas avgörs när den öppnas, inte när den skapas – annars blir koden fel byggd om den inbjudna hinner skapa konto under tiden. Har adressen ett konto står det *Logga in för att ansluta*, annars *Skapa konto*.

**Den som bjuder in får ändå veta.** När adressen angetts kan appen säga att personen redan har ett konto och att inbjudan dyker upp på hennes startsida nästa gång hon loggar in. Uppslagningen sker på servern och informerar bara – den förgrenar ingenting.

**Den som redan har en bostad kan ansluta.** Växlaren finns sedan 2026-10-02 och anslutningen fungerar; se *Att äga flera bostäder* nedan. **Ingen bostad tas bort**, inte ens en tom. *(Sedan 2026-12-14 kan hon själv ta bort en bostad utan kvitton som bara hon har tillgång till, se* Att lägga till en bostad*. Anslutningen tar fortfarande inte bort någon.)* Den vanliga vägen berörs inte: en partner som aldrig använt appen registrerar sig och ansluts till den befintliga bostaden i stället för att skapa en egen.

**Fel adress ger ett begripligt besked.** Försöker någon lösa in en inbjudan som inloggad med en annan adress ska det stå varför det inte går, inte ett generiskt fel. Beskedet säger också att adressen måste vara exakt den som inbjudan skickades till: *"Inbjudan gäller doris@exempel.se, men du är inloggad med en annan adress. Logga ut och logga in med doris@exempel.se. Adressen måste vara exakt den som inbjudan skickades till, också punkter och plustecken."* Jämförelsen är fortfarande exakt. Beslutat av Kristoffer 2026-12-27.

### Att äga flera bostäder

**Appen kan hamna här utan att någon valt det.** Inbjudan ger medlemskap i en bostad, och den som redan äger sin egen lägenhet och bjuds in till sin partners hus har två medlemskap samma dag. Det är därför det här inte är en funktion som saknas utan ett tillstånd som måste hanteras – och det värsta utfallet är inte ett trasigt gränssnitt, utan att hennes egna kvitton tycks vara borta, eller att ett kvitto sparas på fel bostad.

**En bostad är aktiv i taget. Ingen sammanslagen vy.** Tröskeln gäller per kalenderår **per bostad** och underlaget är per bostad, så en summa över flera bostäder är inte bara meningslös – den antyder att tröskeln räknas på summan, vilket är fel åt det farliga hållet.

**Adressen i toppraden är växlaren.** *(Sedan 2026-12-14 är den tryckbar och har pilen också med en enda bostad, se* Att lägga till en bostad*.)* Finns fler än en bostad blir den tryckbar och får en liten nedåtpil; finns bara en är den oförändrad. Växlaren bor alltså inuti adressen i stället för bredvid den, så att regeln under *Skrivbordsvyn* fortsätter gälla: toppraden bär adressen och kugghjulet, ingenting mer. Inget nytt orange – orange hör till primärknappen.

**Listan visar adress och upplåtelseform, den aktiva markerad. Inga belopp.** Ett tal per bostad inbjuder till en jämförelse som inte betyder något och gör växlaren till en instrumentpanel.

**Kontrollens mekanik.** *(På telefon ett ark nedifrån sedan 2026-12-13, se* Översikten, ny form*.)* Tryckytan är minst 44px som alla andra, och varje rad i listan minst 56px. Listan är omkring 360px bred från adressens kant, läggs ovanpå med `absolute` och ärver alltså inte innehållets kolumn. Sidan bakom dämpas lätt, omkring 20 % – tillräckligt för att "klicka utanför" ska synas som en möjlighet, men inte så mycket att en liten lista känns som en helskärmsvy. Fokus hamnar på den aktiva raden när listan öppnas, piltangenterna flyttar mellan rader, och Escape stänger och lämnar tillbaka fokus. Listan går att nå med tangentbord, stängs med Escape och med ett klick utanför, och den får aldrig öppna en webbläsardialog. Den fäller inte heller ihop toppraden eller flyttar innehållet under sig – den läggs ovanpå, som helskärmsvyn gör, så att sidan bakom står still.

**Bytet skriver valet och laddar om.** Det är en serveråtgärd som sätter användarens aktiva bostad och leder till översikten. Eftersom valet ligger på användaren och inte på fliken följer en öppen flik med vid nästa sidladdning – det är avsiktligt, och skälet står under *Att äga flera bostäder*.

**Valet sparas på användaren, inte i webbläsaren.** En app man öppnar två gånger om året är en app där webbläsaren hunnit rensas, och telefonen och datorn ska visa samma bostad. Är valet tomt, eller pekar på en bostad användaren inte längre är medlem i, faller appen tillbaka deterministiskt – det enda medlemskapet, annars det äldsta. Aldrig på "någon av dem".

**Varje sida och serveråtgärd prövar medlemskap i den aktiva bostaden, inte medlemskap i allmänhet.** Det är omgångens risk, och den är känd: medlemskapsrundan gjorde samma genomgång. Skillnaden är att en användare nu kan vara medlem i två bostäder, så "är du medlem" räcker inte som villkor. Ett fel här visar en bostads kvitton under en annan bostads adress – och det ser riktigt ut.

**Bilagornas vägar är undantaget, och det är avsiktligt.** De prövar medlemskap i **bilagans egen** bostad, inte i den aktiva. Det är tillräckligt: ingen kan nå en bostad hon inte är medlem i, vilket är det skyddet finns för. Att dessutom kräva att bilagan hör till den aktiva bostaden skulle göra en legitim begäran till ett fel – samma användare kan ha två flikar öppna på två bostäder, och eftersom det aktiva valet ligger på användaren och inte på fliken skulle den ena flikens bilder sluta laddas när hon växlar i den andra.

Regeln som gäller är alltså: **sidor och åtgärder följer den aktiva bostaden, bilagor följer sitt eget medlemskap.** Formuleringen "varje väg prövar den aktiva bostaden" var för grov och rättades 2026-10-02.

**Ett formulär sparar aldrig på en annan bostad än den sidan visade – tillagt 2027-01-01.** Byter hon bostad i en annan flik och sparar sedan i den gamla, skulle försäljningspriset, köpeskillingen eller en inbjudan annars hamna på fel bostad utan att något syns. Formuläret skickar därför bostaden sidan laddades för, och servern avvisar med samma mening som underlaget har, under *Fel, bostaden är bytt i en annan flik*. Det hon skrev sparas då inte. Formulär som skickar ett kvittos eller ett arbetes id behöver det inte, eftersom det bara hittas i sin egen bostad.

**Det farligaste felet är ett kvitto som sparas på fel bostad.** Har användaren fler än en bostad namnger därför inmatningsformuläret bostaden kvittot sparas till. En dämpad rad, inte en varning – den som fotograferar ett kvitto tittar på kvittot, inte på toppraden.

**Utkastet bär sin bostad från den stund det skapas.** Byter man bostad mitt i en inmatning flyttar utkastet inte med. Ett halvfärdigt kvitto som byter bostad under handen är tyst datafel.

**Ett byte landar alltid på översikten.** Står man på ett kvitto i den ena bostaden och byter till den andra finns kvittot inte där, och en sida som tappar sitt innehåll vid ett byte ser ut som ett fel. Översikten är den enda sidan som alltid är sann för varje bostad.

**En accepterad inbjudan gör den nya bostaden aktiv**, och appen säger vilken bostad man nu tittar på. Annars accepterar man en inbjudan och ingenting syns hända.

**Knappen som ansluter är sekundär, inte orange.** Väntar en inbjudan står den på startskärmen tillsammans med "Lägg till kvitto", och bara en av dem får bära orange. Den som behåller den är den som alltid finns där: att lägga till ett kvitto är skälet att appen finns, och en skärm vars primärhandling byter plats beroende på tillstånd är svårare att lita på än en som står still. Inbjudningskortet har en egen rubrik och egen text och syns utan färg – och inbjudan går inte förlorad av att man väntar, den ligger kvar på startskärmen.

**Med en enda bostad ska ingenting vara annorlunda.** Det är den vanligaste användaren och hon ska inte märka någonting av det här. *(Ersatt 2026-12-14: adressen öppnar väljaren också med en bostad, så att* Lägg till en bostad *går att hitta. Allt annat i det här avsnittet gäller henne som förut. Se* Att lägga till en bostad*.)*

**Växlaren byggs utan "Lägg till bostad", och sålda bostäder behöver ingen särbehandling förrän någon sålt.** *(Ersatt 2026-12-14 av* Att lägga till en bostad*: raden finns, sålda bostäder står sist med sitt datum, och vägen in är en egen adress, `/bostader/ny`. Registreringens spärr står kvar – stycket nedan om den halvöppna dörren gällde att ta bort den, och det behövdes inte.)* "Lägg till en bostad" är nästa byggsteg, förbättringslistans punkt 40. Att själv lägga till en bostad man äger kräver att registreringens spärr tas bort, och den ska inte tas bort förrän det finns en väg in i gränssnittet som leder dit – en halvöppen dörr, där `/registrera` går att nå men ingenting länkar till den, är sämre än en stängd.

**Ordningen det byggs i, och skälet.** Först allt som inte syns: den aktiva bostaden, det deterministiska återfallet, och att varje sida och åtgärd går mot den aktiva bostaden. Spärrarna står kvar under den omgången, så ingen användare kan nå det nya läget och ingenting ändras för den som har en bostad – riktigheten bevisas av tester som skapar två medlemskap direkt i testdatabasen.

Sedan allt som syns: växlaren, att inbjudningsspärren tas bort, och att en accepterad inbjudan gör den nya bostaden aktiv.

Skälet till uppdelningen är inte försiktighet för sin egen skull. Den första omgången rör varje väg som läser eller skriver bostadens data, och det är där ett fel visar en bostads kvitton under en annan bostads adress. Ligger den i samma omgång som spärrarna tas bort dyker ett sådant fel upp i samma stund som läget blir nåbart, och då går det inte att säga vilken ändring som orsakade det. Samma uppdelning som samägandet gjordes i, två gånger – och andra gången hittades en lucka i den första delen som hade varit osynlig om allt kommit samtidigt.

### Att lägga till en bostad (beslutat 2026-12-14)

**Beslutat av Kristoffer 2026-12-14**, efter designförslaget för förbättringslistans punkt 40. Avsnittet ersätter två stycken under *Att äga flera bostäder* – det om att växlaren byggs utan *Lägg till bostad* och det om att en enda bostad inte märker något – och det står vid dem. **Ingenting i det här avsnittet ändrar hur något räknas.** En ny bostad är en bostad som vilken annan: egna kvitton, egen tröskel, egna deklarationer. Uppskov ingår inte, och ingen bostad kopplas till en annan.

**Adressen i toppraden öppnar alltid väljaren**, också med en enda bostad. Den har alltid nedåtpilen, och listan ser ut som förut: ett ark *Dina bostäder* på telefon, listan under adressen på dator. Skälet är att *Lägg till en bostad* ska gå att hitta för den som har en, och det är just hon som köper en ny.

**Sist i listan står raden *Lägg till en bostad*** med underraden *Till exempel om du har köpt en ny* och en ikonruta med streckad kant och ett plus. Raden leder till formuläret. Den är ingen knapp och inte orange.

**Sålda bostäder står sist bland bostäderna**, före raden *Lägg till en bostad*, och har *Såld {datum}* i stället för upplåtelseformen. De osålda står i samma ordning som förut, äldsta medlemskapet först. Inga belopp, som förut.

**Inställningarna har ett kort överst, *Dina bostäder*.** Det har ingen *Ändra*. En rad per bostad med husikonen, adressen och en dämpad underrad: upplåtelseformen och *visas nu* för den aktiva, *Såld {datum}* för en såld, och båda för en såld som är aktiv. Ett tryck på en annan bostad byter som väljaren gör, och landar på översikten. Den aktiva raden är ingen knapp. Sist står samma rad *Lägg till en bostad* som i väljaren. Raden *Gäller {adress}* under rubriken står kvar.

**Formuläret är registreringens steg för bostaden**, med samma fyra frågor, samma fält och husikoner, samma hjälptexter, samma fel och samma *Spara bostad* i kortet, och *Varför frågar vi det här?* under det. Det har en egen adress, `/bostader/ny`, och spärren för en inloggad på `/registrera` står kvar. Tre saker skiljer:

- **Ramen har *Avbryt* i stället för ordmärket.** På telefon står den till vänster i en topprad utan flikrad, på dator överst i den högra halvan. Den leder tillbaka till fliken hon kom från, till inställningarna om hon kom därifrån, och annars till översikten. Det mörka fältet på datorn har samma texter som i registreringen.
- **Rubriken och raden under den är andra**, se tabellen. Raden nämner den bostad som är aktiv när formuläret öppnas.
- **Under adressfältet står en hjälptext** om att den som bor med någon som redan lagt upp bostaden ska be om en inbjudan. Registreringen har den inte: där nämns inte inbjudan, och skälet står under *Två personer, ett hus*.

**Är adressen redan en av hennes bostäder säger formuläret det under fältet**, i en ruta med en länk som byter till den. *Spara bostad* är då avstängd, och servern vägrar samma sak med samma ord. Adressen räknas som densamma när båda har samma Google-id, eller när delen före första kommatecknet är lika sedan versaler, kommatecken och mellanslag räknats bort. Det jämförs bara med hennes egna bostäder, aldrig med andras – appen vet inte om andra och ska inte låta någon pröva vilka adresser som finns.

**Det som sparas är detsamma som i registreringen**: adress, ort, Google-id och koordinater, upplåtelseform, köpekontraktets datum och köpeskilling, och ett medlemskap utan ägarandel. **Den nya bostaden blir aktiv**, som efter en accepterad inbjudan, och sparandet leder till översikten. **Välkomstrutan visas inte** – den är skriven för den som just skapat sitt konto.

**Översikten säger vad som hände**, i en grön rad med ett kryss överst, i samma form som raden efter ett sparat kvitto. Den nämner den bostad som var aktiv innan. Under den visas förstaskärmen och kortet *Nästa steg* som för vilken ny bostad som helst – ägarandelen frågas där.

**En bostad kan tas bort för alltid**, men bara när ingenting kan gå förlorat för någon annan än henne själv och ingenting av värde i den. Raden står sist i kortet *Bostaden* i inställningarna, och den visas bara när alla fyra villkoren gäller:

- bostaden har inga kvitton, i något tillstånd – inte utkast och inte arkiverade
- ingen annan är medlem
- ingen inbjudan väntar på svar
- hon har minst en bostad till, så att ett konto aldrig blir utan bostad

**Raden är ingen knapp i orange.** Den har texten i `--accent-mork` och en dämpad underrad om villkoren. Ett tryck öppnar en bekräftelse med rubrik, en text som säger att det inte går att ångra och vilken bostad hon kommer tillbaka till, och två svar som delar raden: *Ta bort för alltid* i `--accent-mork` och *Avbryt*. **Servern prövar alla fyra villkoren igen** innan något tas bort, och en annan användares bostad kan aldrig tas bort. Bostaden tas bort med allt som hör till den – projekt, ägarperioder och besvarade inbjudningar – och en annan av hennes bostäder blir aktiv, varefter hon landar på översikten.

**Varför villkoren är så snäva:** en bostad med kvitton är ett arkiv, och ett arkiv som försvinner tar bevisningen med sig. Den som vill bli av med en bostad med kvitton har en annan väg, radering av kontot på begäran. **En bostad någon annan har tillgång till är inte hennes att ta bort**, och att lämna en sådan är en annan funktion som inte är byggd.

**På översikten för en såld bostad står frågan om en ny bostad** – en rad med streckad kant i den samlade radens form, utan orange knapp, med en pil och **utan kryss**. Den står under deklarationskortet och räknas inte till de högst två korten ovanför bostadskortet. Den visas bara när allt detta gäller:

- deklarationen för slutförsäljningen är klar, alltså varje fråga besvarad – före det har översikten nog att visa
- hon har ingen annan bostad som inte är såld

**Raden försvinner av sig själv när en ny bostad läggs till**, eftersom hon då har en bostad som inte är såld. Säljer hon nästa bostad kommer frågan där.

**Raden har inget kryss, för nu – beslutat av Kristoffer 2026-12-15.** Beslutet 2026-12-14 gav den ett kryss som sparades per bostad och person, i en ny kolumn på medlemskapet. Ett kryss som ska hålla mellan enheter kräver en kolumn i databasen, och ett kryss som sparas i webbläsaren kommer tillbaka på nästa enhet. Raden står därför kvar tills en ny bostad läggs till. Ingen kolumn finns för den.

**En orange knapp per skärm.** Formuläret har *Spara bostad*. Väljaren, kortet *Dina bostäder*, raden efter försäljningen och bekräftelsen att ta bort har ingen.

| Var | Text |
|---|---|
| Väljarens rad för en ny bostad | *"Lägg till en bostad"* |
| Väljarens rad för en ny bostad, underrad | *"Till exempel om du har köpt en ny"* |
| En såld bostad i väljaren och i Dina bostäder | *"Såld {datum}"* |
| Den aktiva bostaden i Dina bostäder, efter upplåtelseformen | *"visas nu"* |
| Inställningarnas kort med bostäderna | *"Dina bostäder"* |
| Den nya bostadens rubrik | *"Lägg upp din nya bostad"* |
| Den nya bostadens rad under rubriken | *"Den får egna kvitton och ett eget underlag. {adress} ligger kvar, och du byter mellan dem genom att trycka på adressen högst upp."* |
| Hjälptexten under adressen för en ny bostad | *"Bor du med någon som redan lagt upp bostaden? Be dem bjuda in dig i stället, så delar ni samma arkiv."* |
| Rutan när adressen redan är hennes, rubrik | *"Du har redan {adress}"* |
| Rutan när adressen redan är hennes, text | *"Den finns i dina bostäder. Vill du byta till den i stället?"* |
| Rutan när adressen redan är hennes, länken | *"Byt till {adress} →"* |
| Den nya bostadens sidtitel | *"Ny bostad"* |
| Bekräftelsen på översikten | *"{ny adress} är tillagd. {adress} når du genom att trycka på adressen högst upp."* |
| Raden som tar bort en bostad | *"Ta bort bostaden för alltid"* |
| Raden som tar bort en bostad, underrad | *"Går bara medan den saknar kvitton och ingen annan har tillgång."* |
| Bekräftelsen att ta bort, rubrik | *"Ta bort {adress} för alltid?"* |
| Bekräftelsen att ta bort, text | *"Det går inte att ångra. Bostaden och allt du fyllt i om den försvinner för alltid, och den går inte att få tillbaka. Du kommer tillbaka till {adress}."* |
| Bekräftelsen att ta bort, svaret | *"Ta bort för alltid"* |
| När servern vägrar ta bort | *"Bostaden går inte att ta bort: den har kvitton, någon annan har tillgång eller den är din enda bostad."* |
| Raden efter försäljningen | *"Har du köpt en ny bostad?"* |
| Raden efter försäljningen, underrad | *"Lägg till den, så får den ett eget arkiv."* |

**Agentens val, som ska ändras här om de inte håller:** att *Avbryt* leder till fliken hon kom från, hur adressen jämförs, att en såld aktiv bostad har både *Såld* och *visas nu*, sidtiteln, att bekräftelsen efter sparandet har ett kryss och nämner den bostad som var aktiv innan, och meningen när servern vägrar ta bort. Det mörka fältet på datorn behåller registreringens texter, eftersom *Ingen skattefråga nu* stämmer också här: ägarandelen frågas efteråt.

### Bostadstips efter försäljningen (beslutat 2026-12-16)

**Skrivet av agenten på Kristoffers uppdrag och godkänt av Kristoffer 2026-12-16**, efter designförslaget *Efter försäljningen: köpt nytt eller letar* och beslutet att fråga efter kommun. **Ingenting i avsnittet ändrar hur något räknas.**

**Den som sålt och letar efter nästa bostad får en sökning förifylld hos Hemnet, Booli och Boneo.** Appen visar inga bostäder och inga bilder från sajterna. Den räknar fram tre länkar ur fyra svar och öppnar dem hos sajten när hon trycker.

**Raden på översikten.** Under raden *Har du köpt en ny bostad?* står en rad till, i exakt samma form: streckad kant, ikon i en rundad ruta, rubrik, underrad och en pil, utan kryss och utan orange. Den visas och försvinner med raden ovanför, alltså när slutförsäljningens deklaration är klar och hon inte har någon annan bostad som inte är såld. **Skärmens orange element är fortfarande *Öppna underlaget*.**

**Frågorna** ligger på en egen sida i samma ram som *Lägg upp din nya bostad*: *Avbryt* överst, rubrik, rad under rubriken och ett kort, utan flikar. Avbryt leder till översikten. Fyra frågor, i den här ordningen:

1. **Var vill du bo?** Ett sökfält bland Sveriges 290 kommuner. En vald kommun blir en bricka med kryss. Högst tre. **Ingen kommun är förvald**, eftersom appen inte vet vilken kommun den sålda bostaden ligger i och hon kanske flyttar till en annan. Det är den enda obligatoriska frågan.
2. **Vad vill du köpa?** Tre rutor i samma form som registreringens husikoner: Bostadsrätt, Villa, Radhus. **Flera får vara valda** och betyder någon av dem, som hos alla tre sajterna. Ingen vald betyder alla typer. Ett nytt tryck tar bort valet.
3. **Antal rum.** Två val bredvid varandra, *Minst* och *Högst*, i samma form som Hemnets och Boolis filter. Var och ett är *Valfritt* eller 1–5 rum. Båda får vara tomma. Står minst högre än högst vänds de, som priset.
4. **Ungefärligt pris.** Två fält i kronor, från och till, med samma formatering som köpeskillingen. Båda får vara tomma. Under fälten står vad den sålda bostaden såldes för, som hjälp. **Fälten är inte förifyllda med det priset**, av samma skäl som andelen saknar förval: ett förval är ett svar ingen gav.

**Visa sökningen** är sidans primärknapp och dess enda orange element. Utan kommun avvisas sändningen vid fältet, med en mening i ord.

**Förslagssidan** har *← Översikt* överst, en rubrik och ett kort som sammanfattar sökningen: kommunerna i rubrikstil, åtskilda med komma och *och* före den sista, och på raden under typ, rum och pris åtskilda med " · ". Utan typ, rum och pris står raden *Alla bostäder till salu*. Under kortet står tre sekundärknappar i en kolumn, en per sajt, med en pil som visar att länken lämnar appen. Sist står *Ändra svaren*, som leder tillbaka till frågorna med svaren ifyllda. **Sidan har ingen orange knapp**, eftersom ingen av sajterna är den rätta.

**Flera typer och ett intervall av rum — beslutat av Kristoffer 2026-12-16.** Mätt samma dag i Stockholms kommun: flera typer ger summan av typerna var för sig hos alla tre sajterna, alltså *någon av dem*, och rummen är ett intervall som tar med gränserna. Hur det blir parametrar står i `src/lib/bostadstips/lankar.ts`. Svar sparade före ändringen har en enda typ och läses som en lista med den.

**Svaren sparas, men inget skickas — beslutat av Kristoffer 2026-12-16, samma dag som första versionen.** Första versionen sparade ingenting. Nu sparas två saker, båda för att tjänsten ska bli bättre för henne:

- **Hennes svar**, ett per användare och bostad, i `bostadstips_svar`. De sparas när hon trycker *Visa sökningen*, och frågorna är förifyllda med dem nästa gång. Svarar hon igen skrivs de över.
- **Varje klick på en sajtknapp**, i `bostadstips_klick`: vem, vilken sajt, när, och sökningen som den såg ut då. Knapparna leder därför först till en adress i appen, som sparar klicket och skickar henne vidare till sajten. Klicken används per användare för att förstå vad hon letar efter, och **delas aldrig annat än som summor över alla användare.**

**Ingenting om henne skickas till sajterna.** Länkarna innehåller bara sökningen, och de öppnas med `rel="noopener noreferrer"` och utan hänvisning från vidarebefordran.

**Inget samtyckesark — beslutat av Kristoffer 2026-12-16.** Svaren sparas för hennes egen skull, som en del av tjänsten, och klicken för att förbättra den. Det står i integritetspolicyn. Ska uppgifterna någon gång användas till något annat, till exempel delas med en mäklare, behövs ett samtycke först, och det ska beslutas här.

**Raden på översikten byter namn när svaren finns.** Har hon sparade svar för bostaden heter raden *Dina sökförslag* och leder direkt till förslagssidan. Annars heter den *Letar du efter nästa bostad?* och leder till frågorna. Formen är densamma.

**Förslagssidan utan svar i adressen visar de sparade.** Finns inga sparade svar leder den till frågorna. *Ändra svaren* leder till frågorna med svaren ifyllda, som förut.

**Hon kan radera allt under Inställningar.** I kortet *Ditt konto* står en rad till, under zip-raden och före *Logga ut*, men bara när hon har sparade svar eller klick. Ett tryck frågar först, i raden, och *Radera* tar bort hennes svar och klick i alla bostäder. Därefter försvinner raden. Svaren och klicken raderas också med kontot och med bostaden.

**Länkarna räknas fram, de frågar aldrig sajterna.** Kommunernas id ligger i en tabell i koden, inläst 2026-12-16 ur sajternas publika sitemaps. Hur varje svar blir en parameter står i `soklankar-hemnet-booli.md` i projektets filer och i `src/lib/bostadstips/lankar.ts`. Booli har ingen typ för bostadsrätt, så där söks *Lägenhet*.

**Agentens val, som ska ändras här om de inte håller:** knappens text *Visa sökningen*, att förslagssidan har en enda sökning och inte tre som i designförslaget, att raderingen ligger i *Ditt konto* och gäller alla bostäder, att sajterna står i ordningen Hemnet, Booli, Boneo, att sökfältet visar högst åtta träffar och hittar *Lulea* för *Luleå*, sammanfattningens form, och att förslagssidan har flikarna som andra undersidor medan frågorna saknar dem.

| Var | Text |
|---|---|
| Raden på översikten | *"Letar du efter nästa bostad?"* |
| Raden på översikten, underrad | *"Få en sökning förifylld hos Hemnet, Booli och Boneo."* |
| Frågornas sidtitel | *"Nästa bostad"* |
| Frågornas rubrik | *"Vad letar du efter?"* |
| Raden under rubriken | *"Vi fyller i sökningen åt dig och sparar svaren till nästa gång."* |
| Första frågan | *"Var vill du bo?"* |
| Sökfältets etikett | *"Lägg till kommun"* |
| Hjälptexten under kommunerna | *"Du kan välja upp till tre kommuner."* |
| När ingen kommun är vald | *"Välj minst en kommun."* |
| Andra frågan | *"Vad vill du köpa?"* |
| Rutorna | *"Bostadsrätt"*, *"Villa"*, *"Radhus"* |
| Tredje frågan | *"Antal rum"* |
| Hjälptexten under typerna | *"Välj en eller flera. Ingen vald betyder alla."* |
| Hjälptexten under rummen | *"Välj det minsta, det högsta eller båda."* |
| Rumsvalens etiketter | *"Minst"*, *"Högst"* |
| Rumsvalens tomma alternativ | *"Valfritt"* |
| Fjärde frågan | *"Ungefärligt pris"* |
| Prisfältens etiketter | *"Från"*, *"Till"* |
| Hjälptexten under priset | *"{adress} såldes för {pris}."* |
| Primärknappen | *"Visa sökningen"* |
| När svaren inte gick att spara | *"Svaren kunde inte sparas. Försök igen."* |
| Förslagssidans rubrik | *"Din sökning"* |
| Knapparna | *"Sök på Hemnet"*, *"Sök på Booli"*, *"Sök på Boneo"* |
| Raden under knapparna | *"Öppnas hos sajten."* |
| Raden på översikten när svaren finns | *"Dina sökförslag"* |
| Raden på översikten när svaren finns, underrad | *"Din sökning hos Hemnet, Booli och Boneo."* |
| Raden i Ditt konto | *"Radera mina bostadstips"* |
| Raden i Ditt konto, underrad | *"Dina svar, vilka sökningar du har öppnat och när du har tittat på tipsen."* |
| Frågan i raden | *"Radera dina svar och klick? Det går inte att ångra."* |
| Knapparna i raden | *"Radera"*, *"Avbryt"* |
| När det är raderat | *"Dina bostadstips är raderade."* |
| När raderingen inte gick | *"Det gick inte att radera. Försök igen."* |
| Länken tillbaka | *"Ändra svaren"* |
| Sökningens rad, rum | *"minst {n} rum"* |
| Sökningens rad, bara högst antal rum | *"högst {n} rum"* |
| Sökningens rad, båda rumsgränserna | *"{minst}–{högst} rum"* |
| Sökningens rad, samma antal rum i båda | *"{n} rum"* |
| Sökningens rad, flera typer | *"{typ}, {typ} eller {typ}"* |
| Sökningens rad, pris med båda gränserna | *"{från}–{till}"* |
| Sökningens rad, bara pris från | *"från {från}"* |
| Sökningens rad, bara pris till | *"upp till {till}"* |
| Sökningens rad utan typ, rum och pris | *"Alla bostäder till salu"* |

### Två personer, ett hus

**Fallet:** båda delägarna får länken till tjänsten samma dag, båda registrerar sig, och båda skapar huset. Nu finns två bostäder för ett hus och kvittona hamnar i två arkiv.

**Växlaren löser det inte.** Den visar samma adress två gånger, och vad paret vill är inte att växla mellan sina kopior – det är att ha en enda.

**Beslutat 2026-10-02 att leva med det, med en känd väg ut.** Dubbletten är synlig, ingenting är förlorat och ingenting är fel – det är två arkiv där ett hade räckt. Tre funktioner löser det ordentligt när de finns: att slå ihop två arkiv, att sätta en bostad i säljläge, och att radera eller lämna en bostad man inte vill ha kvar. *(Sedan 2026-12-14 går en dubblett utan kvitton att ta bort, och formuläret för en ny bostad säger till när adressen redan är hennes. Att slå ihop och att lämna finns inte, se* Att lägga till en bostad*.)* Ingen av dem är en nödåtgärd, och ingen av dem hör i samma omgång som växlaren.

**Registreringen nämner ingenting om att bjuda in.** Beslutat 2026-10-05. Onboardingens enda uppgift är att få användaren in i produkten, och en möjlighet hon inte kan använda än är brus. En rad om att dela bostaden prövades i bostadssteget och togs bort.

Förebyggandet hör i stället till **meddelandet som delar tjänsten**: *"Äger ni bostaden tillsammans, låt en av er lägga upp den och bjuda in den andra."* Den som står i sista steget med adressen halvskriven pausar inte för att ringa sin partner – de som behöver veta det har inte börjat än.

Det är en allmän regel värd att minnas: **en instruktion som kräver att någon pausar och pratar med en annan människa fungerar inte mitt i ett flöde.** Den måste komma före flödet börjat.

**Det som däremot ska stå** är vilken bostad man ansluter till, för den som registrerar sig via en inbjudan. Det är inte en möjlighet som nämns, det är vad som händer.

**Ett konto har alltid minst en bostad.** Beslutat 2026-10-02 som en avsiktlig regel, inte som en följd. Appen upprätthåller den redan: registreringen skapar alltid en bostad, och den som saknar medlemskap skickas till registreringen.

Tre följder, och de gäller funktioner som inte finns än:

**Att lämna en bostad avvisas om det är den enda.** Funktionen byggs senare – den som bjudits in till ett hus hon flyttar ifrån ska kunna gå ur – men den får aldrig lämna ett konto utan bostad. Vill man ut ur produkten är vägen radering av kontot, inte noll bostäder.

**Detsamma gäller om en delägare någon gång kan tas bort av en annan.** Den vägen finns inte, och byggs den får den inte kunna nolla någon annans konto.

**En såld bostad räknas.** Den ligger kvar, går att nå, och håller invarianten uppfylld för den som sålt och väntar på att deklarera året efter.

Vinsten är att appen alltid har något att handla om. Det finns inget tomt tillstånd där produkten saknar ett ämne, och omdirigeringen till registreringen är ett skyddsnät som aldrig ska behöva fånga någon.

### Varför projekt, och knuffen från deklarationen

**Historik sedan 2026-12-31**, se *Fliken Underlag och deklarationsförslaget*: kortet, knuffen och sidan före försäljningen finns inte längre.

**Beslutat av Kristoffer 2026-12-18**, efter hans egen manuella testning: det var tydligt att appen knuffade från kvitton till projekt, men inte varför. Ingenting sa att det är projektet som avgör hur ett kvitto räknas, och kortet om kvitton utan projekt lovade tal som inte visas före en försäljning. Deklarationssidan visade, före försäljningen, en ruta om vem som svarar på frågor som inte fanns än.

**Ett kvitto utan projekt räknas inte med**, före eller efter försäljningen (`CLAUDE.md`, *Kvittona efter försäljningen*). Texterna säger det, och säger vad svaret avgör. Kvittots egen sida ändras inte – den säger redan samma sak.

**Kortet i kvittolistan och på översikten har den långa meningen, kortet på projektlistan den korta.** På projektlistan står tomlägets mening om frågorna strax under, så den andra halvan skulle stå två gånger.

| Var | Text |
|---|---|
| Kortet om kvitton utan projekt, kvittolistan och översikten | *"Ett kvitto räknas med först när du sorterat det och svarat på vad det gällde. Byggde du nytt eller bytte ut något? Svaret avgör hur mycket som får dras av när du säljer."* |
| Deklarationen före försäljningen, ensam ägare | *"Du har inte sålt bostaden, så det finns ingen deklaration här än. Här ser du det du samlat och vad som behövs när det blir dags."* |
| Deklarationen före försäljningen, delägare | *"Du har inte sålt bostaden, så det finns ingen deklaration här än. Här ser du det du samlat och vad som behövs när det blir dags."* |
| Knuffen på deklarationen, rubrik, ett kvitto | *"1 kvitto att sortera"* |
| Knuffen på deklarationen, rubrik, flera, exempel | *"2 kvitton att sortera"* |
| Knuffen på deklarationen, ett kvitto | *"Det räknas inte med i deklarationen förrän du berättat vad det gällde."* |
| Knuffen på deklarationen, flera | *"De räknas inte med i deklarationen förrän du berättat vad de gällde."* |

### Fliken Underlag och deklarationsförslaget

**Beslutat av Kristoffer 2026-12-31**, efter hans fråga om den som deklarerar utanför appen och bara vill ha sitt underlag. Appen är först och främst platsen där kvittona finns. När bostaden är såld får hon allt samlat i en fil, och det är klart utan en enda fråga. Ett deklarationsförslag är ett val därefter. Regeln står i `CLAUDE.md`, *Deklarationsförslaget är ett val*.

**Före försäljningen** har översikten raden *Har du sålt bostaden?* under *Lägg till kvitto*, i samma streckade form som *Har du köpt en ny bostad?*, utan orange. Den leder till *Markera som såld*, som bara frågar om dagen köpekontraktet skrevs under. Priset och resten frågas i deklarationsförslaget. Efter knappen öppnas Underlag.

**Underlag** är fliken när något är sålt. Direkt efter *Markera som såld* står en grön rad överst som säger att allt finns kvar; den visas en gång, eftersom grönt betyder något som just hänt. Sedan ett kort med *Köpt* och *Såld*, datum och pris, och *Ändra*. Sedan *Kvitton och fakturor*: en rad per år med antalet och summan, och *Totalt*. Summan är densamma som i kvittolistan, efter ROT och utan det som inte hör till bostaden. Kvitton som inte är med i summan står i en egen rad med antalet. Ett tryck på raden öppnar dem, vart och ett med namn, butik och datum, beloppet och skälet, och namnet leder till kvittot. Har hon öppnat listan är den öppen när hon kommer tillbaka från kvittot, också beslutat 2027-01-01; det minns fliken i webbläsaren och ingen annan. Beslutat av Kristoffer 2027-01-01: *"skriva x antal kvitton räknas inte med och de kan gå till de och få förklaringen"*. Till dess sa raden antal och summa och hänvisade till filen. Kvitton daterade efter försäljningen, där frågan om arbetet är obesvarad, är med i summan och har en egen rad. Delas bostaden säger en rad att kostnaderna gäller hela bostaden. Har hon mer än en försäljning är sidans rubrik försäljningens namn. Knappen *Ladda ner underlaget* är skärmens orange element. Den ger en zip med en sammanställning som pdf och alla filer, sorterade per år. Ingenting på sidan väntar på svar.

**Är en fil trasig laddas ingenting ner.** Skärmen säger hur många filer som saknas och vilka, ovanför knappen, som då heter *Försök igen*. Felet rullas fram så att det inte hamnar bakom flikraden. En fil som ser hel ut men inte är det upptäcks först när Skatteverket frågar.

**Efter nedladdningen** säger skärmen vad filen innehåller, att appen inte har räknat ut vad hon får dra av, och att filen ska sparas.

**Under underlaget står kortet *Få ett deklarationsförslag*** med märket *Beta* och sekundärknappen *Kom igång*. Den leder till en sida som säger hur det går till, vad beloppen bygger på och att hon kan avbryta. Först *Börja* startar förslaget. Har hon börjat heter kortet *Ditt deklarationsförslag* och knappen *Fortsätt*, och är allt besvarat *Visa beloppen*. Har hon valt *Jag deklarerar på annat sätt* heter kortet också *Ditt deklarationsförslag*, och raden säger att svaren är sparade. Har hon svarat att en såld andel redan är deklarerad säger kortet det, med *Ändra svaret*. Utan kvitton nämns ingen sortering.

**Förslaget tar vid där hon är.** Först *Vilka hör ihop?*, där hon väljer kvitton från samma arbete och svarar för dem tillsammans, sedan frågorna en i taget, sedan beloppen. Så snart ett kvitto är valt ligger antalet, summan och knappen fast över flikraden, så att den som har många kvitton inte behöver rulla till slutet. På en fråga i taget står det som återstår i kortet *Sedan frågar vi om*. Flikarna syns hela vägen.

**Märket *Beta*** står på deklarationsförslaget och bara där: kant i `--sand-mork`, ingen fyllning. Resultatet bär dessutom meningen om att kontrollera beloppen mot Skatteverket.

***Jag deklarerar på annat sätt*** står på underlaget, på *Vilka hör ihop?* och på förslagets egen sida, sist. På en fråga i taget står den inte: där är vägen ut tillbakalänken. Den avslutar förslaget för henne. Svaren finns kvar, och *Kom igång* tar vid där hon var. Valet är var och ens och gäller en försäljning. Svaren om kvittona är gemensamma för bostaden, som förut.

**Ångrar hon sig fortsätter hon där hon var.** Beslutat av Kristoffer 2027-01-01. *Fortsätt* på ett avslutat förslag startar det igen och öppnar den första obesvarade frågan, sorteringen om kvitton är kvar, eller beloppen när allt är besvarat. Till dess kom hon till förslagets första sida med *Börja*.

**Översikten efter försäljningen** är densamma vare sig hon laddat ner eller inte: kortet om deklarationen tills hon valt, raderna om en ny bostad, det gröna bostadskortet och *Senaste kvitton*. Bara den som har ett förslag på gång har raden *Fortsätt med deklarationsförslaget*. Har hon två förslag på gång står försäljningens namn först i raden under. Raderna om en ny bostad visas från försäljningen, inte först när en deklaration är klar.

**Kortet *Bostaden du sålde ska deklareras*** står överst på översikten från försäljningen tills hon har valt, beslutat av Kristoffer 2027-01-01. Det är hennes val som avgör om det syns, inte datumet och inte om hon får mejlen. Det försvinner när hon börjar på ett deklarationsförslag eller väljer *Jag deklarerar på annat sätt*, i kortet eller på underlaget. *Öppna underlaget* är inget val. Har hon flera sålda bostäder visas en i taget, den öppna först, och är det en annan än den öppna står adressen i raden. Till 2027-01-01 syntes kortet bara 15 mars till 4 maj året efter försäljningen, för den som inte hade mejlen.

**Mejlet *Dags att deklarera bostaden du sålde*** går på våren till den som sagt ja till mejlen, och leder till underlaget.

| Var | Text |
|---|---|
| Fliken | *"Underlag"* |
| Översikten före försäljningen, rubrik | *"Har du sålt bostaden?"* |
| Översikten före försäljningen, rad | *"Markera den som såld, så samlar vi underlaget."* |
| Markera som såld, fältet | *"Försäljningsdatum enligt köpekontraktet"*, blankettens ord (2027-01-01) |
| Underlag, gröna raden | *"Bostaden är markerad som såld. Allt du har sparat finns kvar."* |
| Underlag för en såld andel, köparen, exempel | *"Till ali@exempel.se"* |
| Underlag, kortets rader | *"Köpt"*, *"Såld"*, *"Andelen såld"* |
| Underlag, när köpeskillingen saknas | *"Lägg till priset"* |
| Underlag, kvittokortet | *"Kvitton och fakturor"* och *"Visa alla"* |
| Underlag, summan | *"Totalt"* |
| Underlag, sista gruppen | *"Utan datum"* |
| Underlag, utan kvitton | *"Inga kvitton. Då finns bara köpet och försäljningen i underlaget."* |
| Underlag, kvitton utanför summan, exempel | *"2 kvitton räknas inte med"*, *"1 kvitto räknas inte med"* |
| Underlag, kvitton utan belopp, exempel | *"1 kvitto saknar belopp och är inte med i summan."* och länken *"Fyll i"* |
| Underlag, daterat efter försäljningen, exempel | *"Stängsel, 2 500 kr, är daterat efter försäljningen. Det är med i summan, men ger bara avdrag om arbetet gjordes före försäljningen."*, *"2 kvitton är daterade efter försäljningen. De är med i summan, men ger bara avdrag om arbetet gjordes före försäljningen."* |
| Underlag, när bostaden delas | *"Kostnaderna gäller hela bostaden, inte bara din andel."* |
| Underlag, den som köpt in sig, exempel | *"Kvitton från före ditt köp 2024-01-01 är inte med."* |
| Knappen | *"Ladda ner underlaget"* |
| Knappen medan filen görs | *"Förbereder…"*, *"Hämtar fil 3 av 20…"*, *"Packar filen…"* |
| Fel, exempel | *"1 av 20 filer kunde inte hämtas, så ingenting laddades ner."* och *"Försök igen"* |
| Fel, den enda filen | *"Filen kunde inte hämtas, så ingenting laddades ner."* |
| Fel, bostaden är bytt i en annan flik | *"Du har bytt bostad i en annan flik. Ladda om sidan."* |
| Fel, ingen kontakt | *"Det gick inte att nå servern. Försök igen."* |
| Fel, servern kunde inte göra filen | *"Underlaget kunde inte laddas ner. Försök igen om en liten stund."* |
| Efter nedladdningen | *"Underlaget är nedladdat."* |
| Efter nedladdningen, rubrik | *"Det här finns i filen"* |
| Efter nedladdningen, pdf:en | *"Sammanställning"*, *"En pdf med köp, försäljning och alla kostnader"* |
| Efter nedladdningen, filerna, exempel | *"20 filer, sorterade per år"*, *"1 fil"* |
| Efter nedladdningen, förbehållet | *"Vi har inte räknat ut vad du får dra av."* |
| Efter nedladdningen, rådet | *"Spara filen. Du kan behöva visa kvittona om Skatteverket frågar."* |
| Efter nedladdningen, knappen | *"Ladda ner igen"* |
| Förslaget, namnet och märket | *"Deklarationsförslag"*, *"Beta"* |
| Kortet före | *"Få ett deklarationsförslag"* |
| Kortet före, rad | *"Sortera kvittona och svara på några frågor, så räknar vi fram beloppen. Du kan börja när du vill."* |
| Kortet före, rad utan kvitton | *"Svara på några frågor, så räknar vi fram beloppen. Du kan börja när du vill."* |
| Kortet före, knapp | *"Kom igång"* |
| Kortet när hon börjat | *"Ditt deklarationsförslag"*, *"Dina svar är sparade."*, *"Fortsätt"* |
| Kortet när hon valt att deklarera på annat sätt | *"Dina svar är sparade. Du kan fortsätta när du vill."* |
| Kortet när andelen redan är deklarerad | *"Du har svarat att försäljningen redan är deklarerad."*, *"Ändra svaret"* |
| Kortet när allt är besvarat | *"Alla frågor är besvarade."*, *"Visa beloppen"* |
| Sidan före, rubrik | *"Så går det till"* |
| Sidan före, steg 1 | *"Du sorterar kvittona och svarar på vad som gjordes."* |
| Sidan före, steg 2 | *"Du svarar på frågor om köpet och försäljningen."* |
| Sidan före, steg 3, exempel | *"Du får beloppen för köpet, försäljningen och förbättringarna på K5."* |
| Sidan före, förbehållet | *"Beloppen bygger på dina svar. Kontrollera dem mot Skatteverket innan du deklarerar."* |
| Sidan före, knappen | *"Börja"* |
| Sidan före, under knappen | *"Du kan avbryta när du vill. Svaren sparas."* |
| Checklistan, flera kvitton att sortera, exempel | *"24 kvitton att sortera"* |
| Sorteringen | *"Vilka hör ihop?"* |
| Sorteringen, rad | *"Välj kvitton från samma arbete, så svarar du bara en gång."* |
| Sorteringen, knappen | *"Välj kvitton"*, exempel med val *"Svara för 2 kvitton"* |
| Frågan om priset | *"Vad såldes bostaden för?"* |
| Frågan om priset, när hon också sålt en andel | *"Vad såldes bostaden för 2026?"* |
| En fråga i taget, kortet | *"Sedan frågar vi om"* |
| Resultatet | *"Kontrollera beloppen mot Skatteverket innan du deklarerar."* |
| Avsluta | *"Jag deklarerar på annat sätt"* |
| Översikten, förslag på gång | *"Fortsätt med deklarationsförslaget"* |
| Översikten, förslag på gång, flera försäljningar | *"Fortsätt med förslaget. Dina svar är sparade."* |
| Tillbakalänken i en fråga som öppnat en egen sida | *"Till deklarationsförslaget"* |
| Översikten, knappen när det är klart | *"Öppna deklarationsförslaget"* |
| Vårens mejl, rubrik | *"Dags att deklarera bostaden du sålde"* |
| Vårens mejl | *"Försäljningen ska med i årets deklaration. Det du har sparat finns samlat i Kvittobo."* |
| Kortet om deklarationen och vårens mejl | *"Deklarerar du själv laddar du ner underlaget. Vill du ha ett deklarationsförslag kan du få det också."* |
| Kortet om deklarationen och vårens mejl, knappen | *"Öppna underlaget"* |
| Kortet om deklarationen, rubrik | *"Bostaden du sålde ska deklareras"* |
| Kortet om deklarationen, exempel | *"Försäljningen deklareras våren 2027. Allt du har sparat finns samlat i Kvittobo."* |
| Kortet om deklarationen, en annan bostad än den öppna, exempel | *"Provgatan 1 deklareras våren 2027. Allt du har sparat finns samlat i Kvittobo."* |
| Kortet om deklarationen, länken | *"Jag deklarerar på annat sätt"* |

**Kvittot som är daterat efter försäljningen nämns vid namn** – beslutat av Kristoffer 2027-01-01. Är det ett är namnet och beloppet en länk till kvittot. Är de flera står en rad att fälla ut, med en länk per kvitto. Raden visas medan frågan om arbetet är obesvarad.

**Kryssrutorna i bidragsfrågan är mörkblå**, som alla andra kryssrutor. Beslutat av Kristoffer 2027-01-01. Till dess var de orange.

### Deklarationsresan

**Sedan 2026-12-31 är deklarationsresan det som händer i ett deklarationsförslag**, se *Fliken Underlag och deklarationsförslaget* ovan. Fliken *Deklaration* och sidan *Före försäljningen* finns inte längre. Checklistan, frågorna och den klara deklarationen är desamma, med *← Underlag* överst, märket *Beta* och *Jag deklarerar på annat sätt* sist. Frågan om datum och försäljningspris är delad: datumet ges när bostaden markeras som såld, och priset är den första frågan om försäljningen.

**Beslutat av Kristoffer 2026-12-03.** Regeln – en deklaration per försäljning, obligatoriska frågor, inga belopp före svaren och inga före försäljningen – står i `CLAUDE.md` under *Deklarationerna*. Här står hur det ser ut. Det ersätter det som står under *Exportvyn* om vad sidan visar innan bostaden är såld och medan bostadsfrågorna väntar. *Exportvyn* gäller sedan dess underlaget bakom en klar deklaration, alltså sidan bakom *Visa kvittona bakom beloppen*.

**Navigeringens flik heter fortfarande *Deklaration*.** Sidan har tre lägen: listan, checklistan och den klara deklarationen. Före all försäljning är listan i stället det hon samlat.

#### Listan

**Listan visas bara när bostaden har mer än en försäljning – 2026-12-31.** Annars öppnar fliken underlaget direkt. Raden leder till underlaget för försäljningen.

Rubriken är *Underlag* och bostadens adress står i sidhuvudet, som på varje annan skärm. Under rubriken en ruta med streckad kant i `--linje` och ingen yta, när rutan visas, och under den en rad per försäljning, nyast först.

Raden är en länk till underlaget och följer *Listrader*: rubriken till vänster, en pil till höger, undertexten under rubriken i sekundär ton. **Raden visar inget läge sedan 2026-12-31**: deklarationsförslaget är ett val, och en rad som säger *Frågor kvar* ber om något hon kanske inte vill ha. Att en andel redan är deklarerad står i undertexten.

**Rutan förklarar varför listan ser ut som den gör.** Den visas bara i de två lägena tabellen nämner, och bara när det finns en deklaration: *köpte samma dag* och *den som sålt en andel*. Den som köpt in sig får ingen, och inte heller den som sålt en andel innan hela bostaden är såld.

**Före all försäljning finns ingen ruta – ändrat 2026-12-18, beslutat av Kristoffer.** Där stod till dess, för den som köpt samma dag, meningen om att den som svarar svarar för båda – om frågor som inte finns förrän bostaden är såld – och för en ensam ägare samma mening som nu, i den streckade rutan. Den streckade kanten läste han som en tom plats. Vad som står i stället står under *Före försäljningen*.

#### Före försäljningen

**Historik sedan 2026-12-31:** en bostad där inget är sålt har ingen flik Underlag, och sidan leder till översikten.

**Finns ingen deklaration alls står en mening direkt under rubriken**, som vanlig text utan ram, för alla, i du-form. Till 2026-12-27 skrevs den i ni-form för delägare. Den säger varför sidan inte visar någon deklaration. Har hon sålt en andel finns en deklaration, och då står ingen mening. Lydelserna står under *Varför projekt, och knuffen från deklarationen*.

**Finns kvitton utan projekt står en knuff ovanför *Det du har samlat*** – samma kort som *N kvitton utan projekt* i kvittolistan, med ikon, rubrik, en mening och pil, och samma mål. Den räknar kvitton som varken är arkiverade, kopplade till ett projekt eller har svaret *Räkna inte med det*, och tomma utkast räknas inte. Den visas från ett kvitto, eftersom deklarationen är det ställe där ett kvitto som inte räknas ska synas. Hör varje kvitto till ett projekt syns ingen knuff. Efter försäljningen är sådana kvitton frågor i checklistan, och knuffen behövs inte.

**Finns ingen försäljning alls visar sidan det hon samlat, och inga avdragsbelopp.** Ett kort med antalet projekt och kvitton, och vad hon betalat per år – betaldatumets år, nyast först, och en sista rad för kvitton utan betaldatum. Under det en rad om vad som behövs vid försäljningen, och knappen *Markera som såld* som primärknapp.

**Summan per år är vad hon betalat, inte vad hon får dra av.** Raden heter därför *Betalt*, aldrig *Underlag* eller *Avdrag*. Privata delar och arkiverade kvitton räknas inte med, eftersom de inte hör till bostaden. Utkast räknas inte heller.

**Summan är efter ROT och försäkringsersättning, som kvittolistan och översikten.** Beslutat av Kristoffer 2026-12-07. Till dess räknades den före ROT, och ett fönsterbyte på 100 000 kr med 18 000 kr i ROT och 10 000 kr privat stod som 90 000 kr här och 72 000 kr i kvittolistan – samma kvitto, två tal, och inget sa varför. ROT betalade hon aldrig. Vill hon se hur talet kommer fram står bruttot och ROT-raden på kvittots sida.

Har hon sålt en andel men inte hela bostaden visas listan med delförsäljningen överst och det hon samlat under den.

**Finns inga kvitton och ingen deklaration** står meningen under rubriken som vanligt, och kortet *Det du har samlat* likaså. I kortet står *"Inga kvitton än."* där antalet annars står. Under den står raden om kvittona i sekundär ton och sekundärknappen *Lägg till kvitto*. Sist kommer raden om försäljningen och primärknappen *Markera som såld*, som när det finns kvitton. Beslutat av Kristoffer 2026-12-26, efter testrundan. Till dess visades det tomma tillståndet från *Exportvyn*. Det saknade *Markera som såld*, så en bostad utan kvitton gick inte att sälja härifrån. Kvitton är inget krav. Har hon sålt en andel men inte lagt in något kvitto visas listan, och kortet säger 0 projekt och 0 kvitton.

#### Checklistan

**En deklaration med obesvarade frågor visar bara frågorna – ny form, beslutat av Kristoffer 2026-12-16.** Frågorna, när de ställs, vad de sparar och när deklarationen är klar är oförändrade; det som ändrades är hur de visas och besvaras. Skälet var testet på Villagatan samma dag: den enda öppna frågan låg utfälld mitt bland elva besvarade, tre rader öppnades med en triangel och de andra med en länk, kortet upprepade sidans rubrik, och sist stod en blek orange knapp som inte gick att trycka på.

**En rubrik.** Sidans rubrik är deklarationens; kortet har ingen egen. Under rubriken räknaren *N av M besvarade*, samma räkning som översiktens deklarationskort, med en mätare bredvid: spåret i `--yta-nedsankt`, fyllningen i `--sand-mork` för det som är besvarat. Under det ingressen.

**Det som återstår står överst**, i en ruta med kant i `--sand-mork`: rubriken *Att svara på* i rubrikstil, antalet frågor under i sekundär ton, en rad per obesvarad fråga med en tom ring med kant i `--sand-mork`, och sist primärknappen *Svara på frågorna*, skärmens enda orange element. Raderna i rutan är inga länkar; knappen är vägen in. **Två eller fler kvitton att sortera är en rad**, *24 kvitton att sortera*, och räknas som en fråga i räknaren. Till 2027-01-01 var det en rad per kvitto, och den som hade 24 kvitton såg *1 av 29 besvarade* fast sorteringen tar några få svar. Räknaren kan därför växa när kvittona är sorterade, eftersom arbetena ger frågor om skicket. Ordningen är listans: gruppernas ordning och frågornas ordning inom gruppen. **Är allt besvarat finns ingen ruta.**

**Under rutan det som är besvarat**, i grupper med `Avdelningsrubrik`. En rad per fråga: en bock i `--text-klart`, frågan, svaret under i sekundär ton, och *Ändra* som länk till höger. **Varje rad har samma form**; ingen fälls ut och ingen har en triangel. En grupp utan besvarade frågor visas inte.

**Svaret under frågan** är det som sparats, kort:

- Köpekontrakt och köpeskilling: *"{datum} · {belopp}"*. För den som har köpt in sig visas hennes eget köp: överlåtelseavtalets datum och priset hon betalade för andelen, till exempel *2024-01-01 · 500 000 kr*. Till 2026-12-26 visades bostadens köp, som är en annan delägares. Hittat i testrundan 2026-12-26 och beslutat av Kristoffer samma dag.
- Köpkostnaderna, försäljningsutgifterna: beloppet
- Första ägaren, samma del, redan deklarerad, arbetet före försäljningen: *Ja* eller *Nej*
- Ägarandelen: läsarens andel, *"{andel} %"*
- Ägarandelen i en delförsäljning: vad hon ägde före och vad hon sålde, till vem och vilken dag, *"Du ägde {före} och sålde {såld} till {köpare} {datum}"*, till exempel *Du ägde 100 % och sålde 50 % till ali@exempel.se 2024-01-01*. Till 2026-12-23 stod bara *50 %*, som kunde läsas som att hon sålde en del av sin halva (testrundan 2026-12-21, beslutat av Kristoffer 2026-12-23)
- Datum och försäljningspris: *"{datum} · {belopp}"*
- Skicket vid slutförsäljningen: *"{före} {ord} → {efter} {ord}"*, med skalans ord, till exempel *1 Dåligt skick → 4 Nästan nytt skick*; saknas skicket när hon köpte bara det efter
- Skicket när andelen såldes: *"{skick} {ord}"*

Finns inget att visa står bara frågan.

**En fråga i taget.** *Svara på frågorna* öppnar de obesvarade frågorna en i taget, i rutans ordning, på en egen sida med deklarationens rubrik som tillbakalänk. Överst *Fråga N av M*, där M är antalet som återstod när hon började. Frågan står i rubrikstil, och under den samma fält, hjälptexter och svar som förut, sparade med samma serveråtgärder. **En valfråga går vidare av sig själv**: ett tryck på *Ja* eller *Nej* sparar och visar nästa fråga, som i projektets frågeflöde. **En beloppsfråga har *Nästa*** som primärknapp. En fråga med en egen sida – tillträdet, första ägaren och datum och pris – står som de andra, med primärknappen *Svara* under, som öppnar den sidan. **Andelen, samma del och skicket vid slutförsäljningen öppnas direkt**, utan ett extra *Svara*. Beslutat av Kristoffer 2026-12-27, efter testrundan. Deras tillbakalänk leder till deklarationen, inte till flödet, så att flödet inte skickar henne tillbaka dit igen. De sidor som redan leder tillbaka till checklistan leder då vidare i flödet; tillträdet och en obesvarad andel sparas i inställningarna, som förut. Skicket när andelen såldes har sex kortval och går vidare av sig själv. När ingen fråga återstår leder flödet till deklarationen.

**En räknare på alla frågor.** Beslutat av Kristoffer 2027-01-01. *Fråga N av M* och en stapel står direkt under tillbakalänken på varje fråga i förslaget, också på de sidor som öppnas för andelen, första ägaren, samma del, skicket och sorteringen av ett kvitto. Till dess började skickfrågorna om på *1 av 4*, och de andra sidorna hade ingen räknare alls, så att det såg ut som att hon hade lämnat förslaget. **Ett svar flyttar alltid numret framåt.** Ger svaret nya frågor, som när ett sorterat kvitto ger frågan om skicket, växer M i stället för att N står stilla. Kommer hon till en sida från *Ändra* finns ingen räknare, eftersom det är en enda fråga.

**Ändra öppnar samma vy för just den frågan**, med svaret ifyllt eller markerat, och sparandet leder tillbaka till deklarationen. En fråga med en egen sida öppnar den sidan, som förut.

**Ändra vid skicket vid slutförsäljningen** öppnar skickfrågan för just det arbetet – samma skärm som när skicket var obesvarat, med svaret markerat – och knappen *"Spara och gå tillbaka"* sparar och leder tillbaka dit hon tryckte på Ändra: till frågelistan när deklarationen är klar och frågorna visas med *Ändra svaren*, annars till deklarationen. Detsamma gäller varje fråga med en egen sida som öppnas därifrån. Till 2026-12-23 ledde sparandet i en klar deklaration till beloppen, och hon fick trycka på *Ändra svaren* igen. *Hoppa över* och räknaren *1 av N* finns inte där. Till 2026-12-23 ledde Ändra till arbetets sida, där skicket låg bakom *Visa alla svar* och sparandet stannade kvar. Svaret står fortfarande också på arbetets sida. Beslutat av Kristoffer 2026-12-23, efter testrundan.

**Kvittona är ingen fråga.** De står sist i kortet under rubriken *Förslaget bygger på*: en kvittoikon i sekundär ton, *Kvitton och projekt*, antalet projekt och kvitton under, och *Visa* till höger som leder till kvittolistan. Raden har ingen bock och räknas inte i *N av M*. **I en delförsäljning räknas bara kvitton daterade fram till och med delförsäljningen**, och kvitton utan datum, samma kvitton som dess frågor. Beslutat av Kristoffer 2026-12-27. Inga tal ändras. Utan kvitton står *"0 kvitton."* och raden *Rad* i tabellen under *En såld bostad*, och ingen *Visa*. Till 2026-12-16 var raden en bockad fråga, *"Kvitton och projekt (N st)"*, för att visa att kvitton inte krävs; meningen säger det nu i ord där det behövs.

**Antalet räknar bara kvitton som räknas med.** Beslutat av Kristoffer 2027-01-01. Ett kvitto med svaret *Räkna inte med det* är inte med i det.

**Ingen tom skärm mellan två frågor.** Beslutat av Kristoffer 2027-01-01. *Svara på frågorna* leder direkt till den sida där första frågan besvaras. Till dess gick knappen via en omdirigering, och skärmen var tom i 0,2 till 0,3 sekunder medan nästa sida hämtades.

**Ingen avstängd knapp.** Återstår något står sist en rad i sekundär ton, centrerad: *"Beloppen räknas fram när N fråga till är besvarad."* När allt är besvarat visas den klara deklarationen i stället för checklistan. Till 2026-12-16 stod här en avstängd primärknapp, *"Beloppen visas när allt är besvarat"*, som såg trasig ut.

Köpkostnaderna går också att ändra i inställningarna, under *Förvärvet* – den som köpt in sig ändrar där sina egna, sedan 2026-12-05. Köpkostnadernas hjälptext är två meningar: vad som räknas för upplåtelseformen, sedan vems de är.

*Historik:* till 2026-12-16 besvarades försäljningsutgifterna, köpkostnaderna, frågan om delförsäljningen redan är deklarerad, arbetet före försäljningen och skicket när andelen såldes på checklistans rad, utfällda när de var obesvarade och bakom en triangel när de var besvarade, och räknaren sa *N av M kvar*.

**I *Ändra svaren* är allt redan besvarat, och då är knappen en länk tillbaka till beloppen.** Beslutat av Kristoffer 2026-12-07, efter testet på Hammartallen: listan sa *0 av 11 kvar* med bock vid varje rad, och knappen under sa ändå att beloppen visas när allt är besvarat. **En avstängd knapp som lovar något som redan är uppfyllt är ett löfte som bryts.** Länken leder till samma deklaration utan checklistan.

**En rad som leder till en egen sida leder tillbaka till checklistan.** Beslutat 2026-12-05, efter testet med Sara: från delförsäljningens checklista ledde *Var du första ägaren?* tillbaka till listan över deklarationer, och från slutförsäljningens ledde en skickfråga vidare genom samma del av bostaden och andelen – frågor hon redan svarat på. **Hon gick in för att svara på en fråga, och efter svaret står hon där hon var**, i den deklaration hon kom från. Sidans tillbakalänk leder dit också, och heter *Deklaration* som förut. **På *Frågor om bostaden* heter den som deklarationen hon kom från**, *Försäljningen {år}* eller *Delförsäljningen {år}*. Före försäljningen heter den *Deklaration*. Beslutat av Kristoffer 2026-12-27. **Försäljningspriset är hela bostadens**, och har bostaden fler än en medlem säger fältet det: Ali visste inte om han skulle skriva hela priset eller sin del. Appen räknar själv ut var och ens del. Försäljningsflödets ordning gäller fortfarande när hon kommer från *Markera som såld*.

**Den klara deklarationen har en länk *Ändra svaren***, som visar checklistan med alla rader bockade. Ett svar ska alltid gå att ändra.

#### Kvittona efter försäljningen

**Beslutat av Kristoffer 2026-12-16.** Regeln står i `CLAUDE.md`, *Kvittona efter försäljningen*: efter en försäljning är varje kvitto som saknar projekt, belopp eller betaldatum, och varje projekt som väntar på sina frågor, en fråga i deklarationen. Här står hur det ser ut.

**En egen grupp, *Kvittona*, mellan *Försäljningen* och *Skicket*.** Frågan om arbetet före försäljningen flyttade dit från *Försäljningen*, så att allt om ett kvitto står på ett ställe. Kvittofrågorna kommer före skicket, så att ett nytt projekt får sin skickfråga i samma svep.

| Läge | Frågans rad |
|---|---|
| Utan projekt | *"{kvittot}, {belopp}: vilket arbete hör kvittot till?"* |
| Utan belopp, eller ett utkast | *"{kvittot}, {datum}: vad kostade det?"* |
| Utan datum | *"{kvittot}, {belopp}: vilket datum står på kvittot?"* |
| Projektet väntar på sina frågor | *"{projekt}: arbetet väntar på sina frågor"* |
| Svaret ska kontrolleras | *"{projekt}: stämmer ditt svar fortfarande?"* |

***{kvittot}* är det hon skrev om kvittot, annars butiken.** Beslutat av Kristoffer 2027-01-01. Till dess stod alltid butiken, och två kvitton från samma butik gick inte att skilja åt. Frågan om arbetet sa *vad gällde kvittot?*, vilket inte sa vad hon skulle göra.

**I en fråga i taget** står hjälptexten under frågan, och sedan valen:

- **Utan projekt:** projekten som valrader, med namnet och raden under som projektlistan visar, sist en streckad rad *"+ Ett nytt arbete"*. Ett tryck på ett projekt lägger kvittot där och går vidare av sig själv. *Ett nytt projekt* öppnar projektets frågor med kvittot valt, och sparandet leder tillbaka till nästa fråga
- **Utan belopp eller datum:** primärknappen *Fyll i kvittot*, som öppnar kvittot där uppgiften fylls i
- **Projektet väntar på sina frågor:** primärknappen *Svara på arbetets frågor*, och inget annat val. Sparandet leder tillbaka till nästa fråga, och *Avbryt* dit hon kom ifrån – inte till projektets sida (beslutat av Kristoffer 2026-12-16)
- **Svaret ska kontrolleras:** primärknappen *Kontrollera svaret*, som öppnar arbetets frågor med det gamla svaret ifyllt och leder tillbaka som ovan. När frågan ställs står i `CLAUDE.md`. Tillagt 2027-01-01
- Under de tre första ett dämpat *eller* och valraden *Räkna inte med det*, med sin hjälptext under

| Text | Lydelse |
|---|---|
| Hjälptext, utan projekt | *"Kvittot är inte sorterat än. Det är svaren som avgör om det är en förbättring eller en reparation."* |
| Hjälptext, utan belopp | *"Kvittot saknar belopp och räknas inte. Fyll i det, eller välj att inte räkna med det."* |
| Hjälptext, utan datum | *"Året bestäms av kvittots datum, och utan det räknas kvittot inte. Fyll i det, eller välj att inte räkna med det."* |
| Hjälptext, projektet väntar | *"Arbetet räknas när du har svarat på dess frågor."* |
| Hjälptext, svaret ska kontrolleras | *"Kvittona i arbetet har ändrats sedan du svarade. Kontrollera svaret, så räknar appen rätt."* |
| Valet | *"Räkna inte med det"* |
| Valet, flera kvitton på en gång | *"Räkna inte med de 6 kvittona"* |
| Hjälptexten, flera kvitton på en gång | *"De hörde inte till bostaden, eller du vill inte dra av dem. Kvittona ligger kvar och svaret går att ändra."* |
| Valets hjälptext | *"Det hörde inte till bostaden, eller du vill inte dra av det. Kvittot ligger kvar och svaret går att ändra."* |
| Svaret under frågan i checklistan | *"Räknas inte med"* |
| Kvittots rad i listorna, svarat Räkna inte med det | *"Räknas inte med"* |
| Projektet väntar på merkostnaden | *"Arbetet väntar på svaret om merkostnaden. Lägg till kvittot från arbetets sida, så frågas det där."* |

**Väljer hon ett projekt vars merkostnad ändras av kvittot kopplas ingenting**, och meningen om merkostnaden står under valen. Frågan om merkostnaden ställs på projektets sida, mot projektets nya belopp, som när ett kvitto läggs till där.

**Ett kvitto med svaret *Räkna inte med det* står inte under Återstår.** Det står i en egen dämpad rad efter. Till vänster står *Räknas inte med*, och till höger står antalet och summan med en pil, till exempel *"1 kvitto · 2 500 kr"*. Beslutat av Kristoffer 2026-12-26: *"att det bara står summan och man kan klicka in sig"*. Ett tryck fäller ut kvittona på samma ställe, under meningen *"Du har valt att inte räkna med de här kvittona."* För varje kvitto står namnet som länk till kvittot, under det leverantören och datumet, och sedan länken *Räkna med det igen*. Beloppet står till höger. Har ett kvitto inget belopp står bara antalet. Till 2026-12-26 stod kvittot kvar under Återstår, med sitt skäl och svaret efter, till exempel *"Inte sorterat än · räknas inte med"*. **Svaret släcker *Preliminärt*, beslutat av Kristoffer 2026-12-16.** Att inte räkna med ett kvitto är ett aktivt val, och talen är därmed färdiga: inget ord, ingen dämpning och ingen rad om varför på översiktens kort. Talen ändras inte av svaret. Det gäller också ett kvitto daterat efter försäljningen, tillagt 2027-01-01: checklistan frågar inte när arbetet gjordes för ett kvitto hon valt bort, så till dess kunde *Klar* och *Preliminärt* stå på samma sida. Till 2026-12-16 stod ordet kvar, och den här meningen sa att frågan inte var avgjord.

**På kvittots sida.** Ett kvitto som inte ligger i något projekt, och som inte redan hålls utanför underlaget av tillträdet eller försäljningen, har under beloppet märket *"Inte sorterat"* i sekundär ton i stället för den gröna raden *räknas med*, före och efter försäljningen. Under huvudkortet står ett kort:

| Text | Lydelse |
|---|---|
| Rubrik | *"Vad gällde kvittot?"* |
| Primärknapp | *"Sortera kvittot"* – visar arbetena som valrader och *"+ Ett nytt arbete"* |

***Ett nytt projekt* från kvittots sida leder tillbaka till kvittot**, efter sparandet och vid *Avbryt* – beslutat av Kristoffer 2026-12-16, till dess ledde sparandet till projektlistan. Hon började vid kvittot och ska se det i sitt projekt. Går sparandet till frågorna om bostaden går de först, som efter varje byte.

**Det andra svaret, *Räkna inte med det*, står i åtgärdskortet** som för alla kvitton (se *Räkna inte med det finns för alla kvitton*). Har hon valt det står märket *"Räknas inte med"* och inget kort, och åtgärdskortet har *"Räkna med det igen"*. Då kommer kortet tillbaka.

**I listorna bär ett kvitto med svaret *Räkna inte med det* tillståndet *"Räknas inte med"* i stället för raden *räknas med*** – beslutat av Kristoffer 2026-12-17. Det gäller kvittolistan och översiktens *Senaste kvitton*. Raden har samma form som ett kvitto före tillträdet: tillståndet i sekundär ton under leverantören, och beloppet dämpat. Ligger kvittot också utanför innehavet vinner den raden. Till 2026-12-16 ändrades listan inte alls, och översikten visade *"43 807,50 kr räknas med"* under ett kvitto vars sida sa *Räknas inte med*.

#### Frågan om bidrag

**Beslutat av Kristoffer 2027-01-01.** Regeln står i `CLAUDE.md`, *Bidraget hör till projektet*. Frågan är den sista i förslaget och ställs när minst ett arbete räknas. Den har inget förval.

**Ett svar per skärm, i samma ruta.** *Nej* sparas av sig självt. *Ja* leder till vilket arbete det gällde, där flera går att välja, och sedan till ett belopp per valt arbete. Har hon ett enda arbete som räknas hoppas valet av arbete över. Inget sparas förrän det sista beloppet, och *Tillbaka* under knappen leder till steget före. Räknaren *Fråga N av M* står stilla under stegen, eftersom det är en fråga.

**Inget sparas förrän hon trycker på knappen under beloppet.** Går hon tillbaka och svarar ja igen står beloppet kvar i fältet, men det är inte sparat och ändrar inget avdrag. Kristoffer 2027-01-01.

**Under beloppet står vad hon betalade, bidraget och vad som är kvar**, så snart beloppet går att läsa. Vad hon betalade är efter ROT och försäkringen. Ett för högt belopp får ett besked vid fältet. *Ni* när bostaden delas, annars *du*.

**Under en kvittorad och på kvittots sida avgår bidraget som försäkringen:** *"varav bidrag 20 000 kr, avgår"*. Under *räknas med i underlaget* på arbetets sida står det med bland det som avgår, och ett bidrag har en egen rad bland svaren.

| Var | Text |
|---|---|
| Bidraget, frågan | *"Har du fått bidrag för något av arbetena?"* |
| Bidraget, frågan, delad bostad | *"Har ni fått bidrag för något av arbetena?"* |
| Bidraget, hjälpen | *"Till exempel statligt bidrag för energieffektivisering, radon eller solceller, eller kommunens bostadsanpassningsbidrag. Räkna också med bidrag som är beviljat men inte utbetalt än. ROT och grön teknik räknas inte hit."* |
| Bidraget, hjälpen, tillägg för en bostadsrätt | *"Bidrag till föreningen räknas inte hit."* |
| Bidraget, när arbetet ändrats sedan svaret | *"Arbetet har ändrats sedan du svarade. Stämmer bidraget fortfarande?"* |
| Bidraget, vilket arbete | *"Vilket arbete gällde bidraget?"* |
| Bidraget, vilket arbete, under rubriken | *"Du kan välja flera."* |
| Bidraget, inget arbete valt | *"Välj minst ett arbete."* |
| Bidraget, beloppet | *"Hur mycket fick du i bidrag?"* |
| Bidraget, beloppet, delad bostad | *"Hur mycket fick ni i bidrag?"* |
| Bidraget, fältets hjälp | *"Står i beslutet om utbetalning. Gällde bidraget flera arbeten, skriv den del som gäller det här."* |
| Bidraget, pdf:ens förklaring av Kostnad | *"Kostnad är kvittots summa utan ROT, grön teknik, försäkringsersättning, bidrag du har skrivit in i appen och det som inte hörde till bostaden. Har du fått något annat bidrag från stat eller kommun ska det också räknas bort."* |
| Bidraget, raden om det betalda | *"Du betalade"* |
| Bidraget, raden om det betalda, delad bostad | *"Ni betalade"* |
| Bidraget, summan | *"Kvar efter bidraget"* |
| Bidraget, beloppet saknas | *"Skriv hur mycket du fick, mer än 0 kr. Fick du inget är svaret Nej."* |
| Bidraget, beloppet saknas, delad bostad | *"Skriv hur mycket ni fick, mer än 0 kr. Fick ni inget är svaret Nej."* |
| Bidraget, för högt, exempel | *"Det är mer än du betalade för arbetet, 80 000 kr. Gällde bidraget flera arbeten, skriv den del som gäller det här."* |
| Bidraget, för högt, delad bostad, exempel | *"Det är mer än ni betalade för arbetet, 80 000 kr. Gällde bidraget flera arbeten, skriv den del som gäller det här."* |
| Bidraget, raden som avgår, exempel | *"varav bidrag 20 000 kr, avgår"* |
| Bidraget täckte allt | *"Bidraget täckte hela kostnaden, så det finns ingen egen utgift att dra av."* |
| Försäkringen och bidraget täckte allt | *"Försäkringen och bidraget täckte hela kostnaden, så det finns ingen egen utgift att dra av."* |

#### Den klara deklarationen

**Ser ut som underlaget gjorde före 2026-12-03, med kortet *Det här förs till* överst.** Märket *Klar* står ovanför rubriken, i `--text-klart` på `--bg-klart`. Kortet har tre rader före ruta 4 och ruta 5: försäljningspriset, försäljningsutgifterna och inköpspriset. De följer växeln där den finns. Under kortet meningen om när den deklareras, och knappen *Visa kvittona bakom beloppen* som sekundärknapp. Den leder till sidan som beskrivs under *Exportvyn*.

**Utan kvitton säger den klara deklarationen att 0 kr är rätt – beslutat av Kristoffer 2026-12-15.** Har bostaden inga kvitton står en rad i dämpad text under förbättringstalen, i kortet *Det här förs till* och i översiktens deklarationskort:

> Inga förbättringar registrerade, så 0 kr är rätt.

Raden står bara när bostaden saknar kvitton helt, inte när kvitton finns men inget räknas med: då vore *inga registrerade* osant. **Knappen *Visa kvittona bakom beloppen* visas inte heller då**, eftersom den bara leder till två sidor med 0 kr. Sidan finns kvar för den som har kvitton.

**Kortet har resultatet sist, efter rutorna och andelen**, beslutat av Kristoffer 2026-12-05: *Vinst* eller *Förlust* med etiketten i primär ton och beloppet i rubrikstil, som delförsäljningens sista rad. Det följer växeln som raderna ovanför, och saknas ett av talen står strecket. Hur det räknas står i `CLAUDE.md` under *Deklarationerna*.

**En klar deklaration bär *Preliminärt* när något under *Återstår* kan ändra talen**, på samma villkor som underlaget (se *Exportvyn*). Frågorna är besvarade, men kvitton är aldrig ett krav, och ett kvitto utan projekt eller betaldatum kan ändra ett tal. Stycket sa till 2026-12-03 *"Ingen Preliminärt och ingen dämpning i en klar deklaration"*; koden byggdes som nu, och skälet är att ett tal som kan ändras inte ska se färdigt ut.

**På översikten säger kortet också varför – beslutat av Kristoffer 2026-12-15.** Översiktens deklarationskort visade *Klar* och *Preliminärt* bredvid varandra utan att säga vad som fattades, och det som fattades stod bara under *Återstår* i underlaget. När talen bär *Preliminärt* står nu under dem en rad per skäl, i dämpad text, följd av länken *Visa* till *Återstår*. *Preliminärt* och dämpningen står kvar, på samma villkor som förut. **Raderna är samma villkor i ord:** ett skäl som inte kan ändra talen ger ingen rad, och utan rader står inte ordet.

Raderna, ordagrant, i den här ordningen:

| Skäl | Ett | Flera |
|---|---|---|
| Väntar på frågor | 1 arbete väntar på frågor och räknas inte | {n} arbeten väntar på frågor och räknas inte |
| Saknar belopp | 1 kvitto saknar belopp och räknas inte | {n} kvitton saknar belopp och räknas inte |
| Saknar datum | 1 kvitto saknar datum och räknas inte | {n} kvitton saknar datum och räknas inte |
| Inte sorterat än | 1 kvitto är inte sorterat och räknas inte | {n} kvitton är inte sorterade och räknas inte |
| Daterat efter försäljningen, obesvarat | 1 kvitto daterat efter försäljningen väntar på ditt svar | {n} kvitton daterade efter försäljningen väntar på ditt svar |

Antalet är antalet kvitton, eller projekt, inte antalet rader under *Återstår*. Det sista skälet kan inte stå i en klar deklaration, eftersom frågan är obligatorisk, men raden finns så att varje skäl som ger ordet också har ord.

**Delförsäljningens klara deklaration är kortet beskrivet under *Delägare som fick sina andelar vid olika tillfällen***, utan skickfrågan – den står i checklistan. **En redan deklarerad delförsäljning visar inga belopp och inga andra frågor:** raden i listan leder bara till frågan om den redan är deklarerad, så att svaret går att ändra.

**Försäljningens namn står på varje sida som hör till den – beslutat av Kristoffer 2027-01-01.** Den som sålt en andel och sedan hela bostaden har två underlag och två förslag, och frågorna sa inte vilken försäljning de gällde. Namnen är *Andelen du sålde 2024* och *Bostaden ni sålde 2026*. Har hon flera försäljningar står namnet på översiktens rad, på sidan, på tillbakalänken i stället för *Deklarationsförslag*, och i frågorna om försäljningen. Har hon en enda står tillbakalänken och frågorna som förut. *Ni* när bostaden har eller har haft flera ägare, annars *du*.

Texter med tal står här med räkneexemplets tal ur `CLAUDE.md` – Sara som sålt hälften 2024 till Ali, och bostaden, en fastighet, såld 2026.

| Var | Text |
|---|---|
| Listans rubrik | *"Deklaration"* |
| Slutförsäljningens rubrik | *"Bostaden ni sålde 2026"* |
| Slutförsäljningens rubrik, ensam ägare | *"Bostaden du sålde 2026"* |
| Läget med en fråga kvar | *"1 fråga kvar"* |
| Läget med flera frågor kvar | *"3 frågor kvar"* |
| Läget klar | *"Klar"* |
| Läget redan deklarerad | *"Redan deklarerad"* |
| Undertexten, ensam ägare | *"Hela bostaden · K5 · deklareras våren 2027"* |
| Undertexten, köpte samma dag | *"Din andel 50 % · K5 · gemensamma eller egna belopp · deklareras våren 2027"* |
| Undertexten, olika tillfällen | *"Din andel 50 % · K5 · egna belopp · deklareras våren 2027"* |
| Delförsäljningens undertext, Sara | *"50 % till ali@exempel.se för 500 000 kr · K5 · deklareras våren 2025"* |
| Delförsäljningens undertext redan deklarerad, Sara | *"50 % till ali@exempel.se för 500 000 kr · deklarerad våren 2025"* |
| Köparen när e-posten saknas | *"delägaren"* |
| Rutan, köpte samma dag | *"Ni köpte samma dag, så ni har samma underlag. Den som svarar på en fråga om bostaden svarar för båda."* |
| Rutan, den som sålt en andel, Sara | *"Du har två deklarationer: andelen du sålde 2024 och bostaden ni sålde 2026. ali@exempel.se har bara den senare."* |
| Det samlade kortets rubrik | *"Det du har samlat"* |
| Antalet, exempel | *"2 arbeten · 5 kvitton"* |
| Kolumnen per år | *"Betalt"* |
| Raden utan datum | *"Utan datum"* |
| Raden om försäljningen | *"När du säljer frågar appen om datum och pris, försäljningsutgifter och skicket på det du renoverat. Först då räknas beloppen fram."* |
| Antalet utan kvitton | *"Inga kvitton än."* |
| Raden om kvittona utan kvitton | *"Lägg in kvitton och berätta vad de gällde, så räknas de med när du säljer. Kvitton är inget krav – har du inte förbättrat något blir avdraget 0 kr."* |
| Checklistans räknare, exempel | *"4 av 7 besvarade"* |
| Rutan med det som återstår | *"Att svara på"* |
| Antalet i rutan, en | *"1 fråga"* |
| Antalet i rutan, flera, exempel | *"3 frågor"* |
| En fråga i taget, räknaren, exempel | *"Fråga 1 av 3"* |
| En fråga i taget, beloppsfrågans knapp | *"Nästa"* |
| Checklistans ingress | *"Svara på frågorna, så räknar appen fram det du ska föra in på K5."* |
| Knappen med en fråga kvar | *"Svara på frågan"* |
| Gruppen om bostaden | *"Bostaden"* |
| Gruppen om försäljningen | *"Försäljningen"* |
| Gruppen om skicket vid slutförsäljningen | *"Skicket när bostaden såldes"* |
| Gruppen om skicket vid en delförsäljning | *"Skicket när du sålde andelen"* |
| Frågan om tillträdet | *"Köpekontrakt och köpeskilling"* |
| Frågan om köpkostnaderna | *"Köpkostnader när du köpte"* |
| Frågan om första ägaren | *"Var du första ägaren?"* |
| Raden om ombildningen, under första ägaren | *"Köpte du vid ombildning från hyresrätt?"* |
| Skickfrågans rad, exempel | *"Fasaden: hur var skicket?"* |
| Frågan om andelarna, delad bostad | *"Ägarandelar och när ni fick dem"* |
| Frågan om andelen, ensam ägare | *"Din ägarandel"* |
| Frågan om datum och pris | *"Datum och försäljningspris"* |
| Samma fråga när bara priset saknas | *"Försäljningspris"* |
| Hjälptexten till försäljningspriset, delad bostad | *"Hela bostadens pris, också om ni är flera som säljer."* |
| Frågan om försäljningsutgifter | *"Mäklararvode och andra försäljningsutgifter"* |
| Frågan om samma del | *"Har du renoverat samma sak mer än en gång?"* |
| Frågan om redan deklarerad | *"Har du redan deklarerat den försäljningen?"* |
| Frågan om försäljningsutgifter, en såld andel | *"Vad kostade det att sälja andelen 2024?"* |
| Frågan om försäljningsutgifter, bostaden när hon också sålt en andel | *"Vad kostade det att sälja bostaden 2026?"* |
| Frågan om redan deklarerad, med försäljningen | *"Har du redan deklarerat andelen du sålde 2024?"* |
| Fältet för försäljningsutgifterna | *"Belopp i kronor"* |
| Hjälptexten till försäljningsutgifterna | *"Till exempel mäklararvode, energideklaration och styling, men inte städning, flytt eller köpta möbler. Hade du inga, skriv 0."* |
| Hjälptexten till försäljningsutgifterna, slutförsäljningen när bostaden delas: fler än en medlem, eller en egen andel under 100 % | *"Ange beloppet för hela bostaden, till exempel mäklararvode och styling men inte städning, flytt eller köpta möbler, så räknar appen ut din del. Hade ni inga, skriv 0."* |
| När försäljningsutgifterna saknas | *"Ange försäljningsutgifterna i kronor. Hade du inga, skriv 0."* |
| Köpkostnaderna, vad, småhus | *"Lagfart (stämpelskatt), pantbrev och provision."* |
| Köpkostnaderna, vad, bostadsrätt | *"Pantbrev, provision, upplåtelse- eller inträdesavgift och ersättning för utrustning."* |
| Köpkostnaderna, vems, ensam ägare | *"Det du betalade när du köpte. Hade du inga, skriv 0."* |
| Köpkostnaderna, vems, köpte samma dag eller en egen andel under 100 % utan att ha köpt in sig | *"Hela bostadens, som ni betalade när ni köpte. Hade ni inga, skriv 0."* |
| Köpkostnaderna, vems, köpte in sig | *"Det du betalade när du köpte din andel. Hade du inga, skriv 0."* |
| När köpkostnaderna saknas | *"Ange köpkostnaderna i kronor. Hade du inga, skriv 0."* |
| Rubriken över kvittona | *"Förslaget bygger på"* |
| Raden om kvitton | *"Kvitton och arbeten"* |
| Under raden, exempel | *"3 arbeten · 6 kvitton"* |
| Under raden, ett kvitto, exempel | *"1 arbete · 1 kvitto"* |
| Länken på kvittoraden | *"Visa"* |
| Länken på en obesvarad rad | *"Svara"* |
| Länken på en besvarad rad | *"Ändra"* |
| Raden när en fråga återstår | *"Beloppen räknas fram när 1 fråga till är besvarad."* |
| Raden när flera återstår, exempel | *"Beloppen räknas fram när 3 frågor till är besvarade."* |
| Knappen till beloppen, allt besvarat | *"Visa beloppen"* |
| Märket på en klar deklaration | *"Klar"* |
| Raden om försäljningspriset | *"Försäljningspris"* |
| Raden om försäljningsutgifterna | *"Försäljningsutgifter"* |
| Raden om inköpspriset | *"Inköpspris"* |
| Resultatet, vinst | *"Vinst"* |
| Resultatet, förlust | *"Förlust"* |
| När den deklareras, exempel | *"Deklareras våren 2027, för inkomståret 2026."* |
| Knappen till kvittona | *"Visa kvittona bakom beloppen"* |
| Länken till checklistan | *"Ändra svaren"* |

**Våren efter försäljningsåret** är det år deklarationen lämnas, och inkomståret är försäljningsåret. Båda räknas ur försäljningens datum.

**Antalet frågor sägs bara i läget och i räknaren**, aldrig i förväg i en mening – samma regel som för bandet om bostadsfrågorna.

#### Föreningens tal

**Appen frågar inte efter dem, beslutat av Kristoffer 2026-12-11.** Regeln står i `CLAUDE.md` under *Bostadsrättens föreningstal*. Försäljningsflödet har inget steg *Föreningen*, checklistan och startsidan har inga frågor om fonderna eller tillskotten, och inställningarna har varken raden *Kapitaltillskott* eller fältet för fonden vid köpet.

**Kortet *Det här förs till*** har för en bostadsrätt samma rader som för en fastighet. Resultatraden har sin etikett i primär ton som förut, men med orden *före föreningens tal*. Under kortet står meningen nedan i sekundär ton, där fondmeningen stod. Delförsäljningens kort för en bostadsrätt gör likadant.

**Förklaringskortet *Så räknar Skatteverket vinsten* visas inte för en bostadsrätt.** Det ber henne föra in ett tal, och för en bostadsrätt är det talet inte det hon ska föra in.

**Meningen under kortet sa *vinsten* till 2026-12-12**, också när raden ovanför var en förlust. Beslutat av Kristoffer samma dag: *resultatet*, som gäller båda.

| Var | Text |
|---|---|
| Resultatet, vinst, bostadsrätt | *"Vinst före föreningens tal"* |
| Resultatet, förlust, bostadsrätt | *"Förlust före föreningens tal"* |
| Under kortet, bostadsrätt | *"Skatteverket räknar också med kapitaltillskott och inre reparationsfond. Föreningen lämnar dem i sin kontrolluppgift, och de står förifyllda i e-tjänsten. Därför kan resultatet där skilja sig från den här. Kontrollera att de står där – saknas de, be föreningen om beloppen."* |

#### Startsidans kort för deklarationer

**Borttaget 2026-12-31**, beslutat av Kristoffer. Det som står här är historik.

**Startsidan har ett kort överst för varje deklaration med frågor kvar.** Vit yta, tunn kant i `--linje`, ingen orange yta. Rubriken är deklarationens rubrik och läget står till höger i `--accent`, som i listan över deklarationer. Under rubriken en rad i sekundär ton, och sedan en rad per obesvarad fråga med *Svara* till höger, högst tre; finns fler leder en sista rad till checklistan. Varje rad leder dit frågan besvaras. Kortet visar inga belopp och försvinner när deklarationen är klar. Det står efter kortet om ägarandelen och före inbjudningskortet. *(Historik för ordningen och formen, ersatt 2026-12-13: se* Översikten, ny form*.)*

**Kvitton att sortera blir en enda rad – beslutat av Kristoffer 2026-12-21.** I stället för en rad per kvitto står *"N kvitton kvar att sortera"* med *Svara*, och raden leder till deklarationens *Sortera kvittona* – slutförsäljningens eller delförsäljningens. Den räknas som en av de tre raderna och står där det första av kvittona stod i checklistans ordning.

| Var | Text |
|---|---|
| Startsidans rad under rubriken | *"Beloppen räknas fram när frågorna är besvarade."* |
| Startsidans sista rad vid fler än tre | *"Alla frågor"* |
| Startsidans rad för kvitton att sortera | *"3 kvitton kvar att sortera"*, och vid ett *"1 kvitto kvar att sortera"* |
| Knappen när kvitton är kvar att sortera | *"Fortsätt med kvittona"* |

#### Så räknar Skatteverket resultatet

**Beslutat av Kristoffer 2026-12-09.** Under kortet *Det här förs till* står ett andra kort som förklarar vad Skatteverket gör med vinsten eller förlusten. Kortet ovanför är oförändrat och har resultatet sist som förut. Regeln står i `CLAUDE.md` under *Förlustens och vinstens del*.

**Kortet har samma yta och kant som *Det här förs till*.** Det har en rubrik i fet stil, tre numrerade steg och en hjälptext i sekundär ton. Numren står i cirklar med `--accent` som yta och vit siffra. Talen i stegen är feta. Inga andra tal finns i kortet, och ingen *Förs till*.

**Talen följer växeln.** Vid *Bara min andel* är de läsarens del, och vid *Gemensamma belopp* är de hela bostadens, och steg 1 säger att andelen i procent också fylls i och att Skatteverket räknar ut hennes del. Bara den delen förs vidare till rutan. Har kortet ovanför ingen växel, eftersom andelarna fåtts vid olika tillfällen, är talen hennes egna.

**Vid *Gemensamma belopp* säger en mening överst vems beloppen är**, beslutat av Kristoffer 2027-01-01. Testet den dagen visade att hela bostadens vinst lästes som den egna. Beloppen i stegen är oförändrade.

**Steg 2 avrundas till hela kronor i hennes favör:** halva förlusten uppåt, och vinsten × 22/30 nedåt.

**Kortet visas inte** när resultatet är 0 kr, och inte när resultatet står med streck för att ett tal saknas. *Preliminärt* och dämpningen gäller kortet på samma villkor som kortet ovanför.

**Delförsäljningens kort får samma förklaring** under sig, med delförsäljningens resultat.

**Vid *Bara min andel*, och vid egna belopp när andelarna kom vid olika tillfällen, börjar steg 1 med *Skriv din*.** *Hela* kunde läsas som hela bostadens. Beslutat av Kristoffer 2026-12-27.

| Var | Text |
|---|---|
| Rubriken, förlust | *"Så räknar Skatteverket förlusten"* |
| Steg 1, förlust | *"Skriv hela förlusten, 500 000 kr, på blanketten K5. Den förs vidare till ruta 8.5 i deklarationen."* |
| Steg 2, förlust | *"Skatteverket drar själv av hälften: 250 000 kr."* |
| Steg 3, förlust | *"Avdraget sänker skatten med 30 % på de första 100 000 kr och 21 % på resten. Hur mycket det blir för dig beror på resten av din deklaration, och Skatteverket räknar ut det."* |
| Hjälptexten, förlust | *"Sänkningen kan inte bli större än den skatt du betalar samma år, och det som blir över går förlorat. Har du ränteavdrag blir den lägre. Har du kapitalvinster samma år, till exempel på aktier, dras avdraget från dem i stället."* |
| Rubriken, vinst | *"Så räknar Skatteverket vinsten"* |
| Steg 1, vinst | *"Skriv hela vinsten, 150 000 kr, på blanketten K5. Den förs vidare till ruta 7.6 i deklarationen."* |
| Steg 2, vinst | *"Skatteverket beskattar själv 22/30 av den: 110 000 kr."* |
| Steg 3, vinst | *"Skatten är 30 % av den delen. Har du förluster eller ränteutgifter samma år blir den lägre, och Skatteverket räknar ut det."* |
| Hjälptexten, vinst | *"Begär du uppskov med vinsten räknas den på ett annat sätt, som appen inte räknar ut."* |
| Överst vid gemensamma belopp, förlust | *"Beloppen gäller hela bostaden. Du får bara göra avdrag för din del, 50 %."* |
| Överst vid gemensamma belopp, vinst | *"Beloppen gäller hela bostaden. Du betalar bara skatt för din del, 50 %."* |
| Steg 1 vid gemensamma belopp, förlust | *"Skriv hela förlusten, 500 000 kr, och din andel i procent på blanketten K5. Skatteverket räknar ut din del, och den förs vidare till ruta 8.5."* |
| Steg 1 vid gemensamma belopp, vinst | *"Skriv hela vinsten, 150 000 kr, och din andel i procent på blanketten K5. Skatteverket räknar ut din del, och den förs vidare till ruta 7.6."* |
| Steg 1 vid bara min andel, förlust | *"Skriv din förlust, 500 000 kr, på blanketten K5. Den förs vidare till ruta 8.5 i deklarationen."* |
| Steg 1 vid bara min andel, vinst | *"Skriv din vinst, 150 000 kr, på blanketten K5. Den förs vidare till ruta 7.6 i deklarationen."* |

Talen i tabellen är exempel. Förlusten 500 000 kr är designförslagets, och vinsten 150 000 kr är Skatteverkets eget exempel på sidan *Räkna ut vinst, förlust och skatt*.

### Exportvyn

**Sedan 2026-12-03 beskriver det här avsnittet underlaget bakom en klar deklaration.** Vad sidan visar före försäljningen och medan frågor saknas står under *Deklarationsresan* ovan, och det som står nedan om de lägena är historik.

**Sidan går alltid att öppna, också innan bostaden är såld.** Att kräva ett försäljningsdatum för att ens få titta lär användaren att sidan inte är för honom eller henne, och nyfikenheten på vad man samlat ihop är både legitim och nyttig – den är hela skälet att fortsätta lägga in kvitton.

Utan försäljningsdatum visas:

- **Sida 1 med sina rader, men summan är inte slutgiltig.** Grundförbättringar har ingen egen tidsgräns, så raderna står kvar. Men **tröskeln prövas per kalenderår på båda slagen tillsammans**, och före försäljningen hoppas femårsfönstret över — alltså räknas reparationer med i tröskelprövningen som senare kan falla ur fönstret. Ett år som passerar i dag kan därför falla under 5 000 kr när försäljningen registreras, och då nollas även grundförbättringen det året.

  **Det här stod tvärtom i filen till 2026-10-25**, och meningen *"Sida 1 påverkas inte"* fanns i appens egen ruta. Felet är lätt att göra eftersom grundförbättringens *egen* regel saknar tidsgräns — det är tröskeln, inte tidsgränsen, som binder ihop de två slagen.
- **Sida 2 med sina rader men utan avdragsgill kolumn**, och en förklaring. Rutans lydelse är: *"Femårsfönstret räknas från försäljningsåret och förslitningen bedöms vid försäljningen, så den avdragsgilla delen på sida 2 går inte att beräkna förrän bostaden är markerad som såld. Också sida 1 kan ändras då: tröskeln på 5 000 kr prövas per år på båda slagen tillsammans, så ett år som passerar i dag kan falla under gränsen när reparationen räknas bort."*

**Lydelsen *"räknas bakåt från försäljningsdatumet"* används inte.** Den säger inte *inom fem år*, men den går att läsa som samma rullande period, och sidan ska inte lämna kvar den bilden sedan vi rättat den överallt annars. Fönstret räknas från försäljnings**året**; det är datumet som avgör vilket år det blir.

**Och rutan ska säga vad som inte går att räkna ut, och när det går.** Min första rättelse 2026-10-23 bytte *"bakåt från försäljningsdatumet"* mot *"så det går inte att räkna ut ännu"* — precist om fönstret, men den tappade både vad det är som inte går att beräkna och vad som krävs för att det ska gå. **En rättelse av ett ord får inte kosta en mening.** Rutan säger därför båda sakerna, och den andra meningen om sida 1 hör till lydelsen och står med här i stället för att bara finnas i koden.
- **Kvitton som inte hör till något projekt** som vanligt, under *Återstår*, med sitt skäl per rad.

**Och sidan väntar på bostadsfrågorna också före försäljningen.** Hittat av agenten 2026-11-13, efter att frågorna flyttat till försäljningen: beräkningen kräver `nybyggd_vid_forvarv` oavsett om bostaden är såld, eftersom tröskeln prövas på båda slagen tillsammans och reparationsdelen nollas av nybyggd-regeln innan tröskeln. Den som aldrig svarat möter därför ett underlag som inte går att göra — **under ägandet, i precis den väg lanseringsvillkoret beskriver.**

**Det löses inte genom att gissa.** Att räkna som om bostaden inte var nybyggd låter reparationsbeloppen lyfta år över tröskeln som inte skulle passera, och felet går mot ett för högt tal. Att hoppa över reparationerna i tröskelprövningen ändrar vad talet på sida 1 betyder. Båda vägarna byter ett väntande tillstånd mot ett osant tal.

**Underlaget frågar i stället, på sitt eget sätt.** Raderna visas med vad de kostade, och de tal svaret skulle ha ändrat står som ett dämpat **–** utan *Förs till*.

**Bandet syns bara när svaret ändrar något.** Beslutat av Kristoffer 2026-11-27. Agentens test i produktionen 2026-11-26: ett konto med ett enda projekt, en ren grundförbättring, fick bandet *"Vi vet inte om du var första ägaren"*. Svaret nollar bara reparationsdelar, så det kunde inte ändra något tal på sidan, och tröskeln prövar då bara grundförbättringar. **Underlaget väntar därför bara när en reparationsdel räknas efter resten av steg 3.** Ett byte vars kvitton alla ligger före tillträdet, eller vars reparation har fallit ur femårsfönstret, väntar inte. Finns ingen sådan reparationsdel görs underlaget som vanligt, utan band. Vid försäljningen ställs frågan också bara när svaret kan ändra en reparationsdel, sedan 2026-12-22.

**Beskedet står i ett band överst, inte under *Återstår*.** Flyttat 2026-11-18. Raden låg bland kvittona i *Återstår* och såg ut som dem — men varje annan rad där är något hon **lagt in**, och den här är något hon **inte svarat på**. En fråga bland kvitton läses som ett kvitto.

Bandet ligger ovanför tabellerna, alltså ovanför de tal det handlar om, och i samma form som varningen om merkostnaden som redan står där:

> **Vi vet inte om du var första ägaren av bostaden**
> Svaret avgör om reparationer räknas med. **Svara på frågan**

**Lydelsen ändrades 2026-11-24**, och den gamla — *"Vi vet inte om bostaden var nybyggd när du köpte den"* — står beskriven under *Bandet och frågan ska heta samma ting*. Ingen punkt på slutet, som varje annat band.

**Bandet lovar inget antal.** Det stod *Svara på två frågor* till 2026-11-20, och uppmätt samma dag ställdes **en**: svaret *Nej* på första ägaren gör ombildningsfrågan onödig. Det är rätt att hoppa över den, men lydelsen hade räknat frågor den inte kunde garantera. **Regeln under *Frågeträdet* säger redan att antalet frågor aldrig sägs i förväg**, eftersom det beror på svaren — och den gäller här lika mycket som där.

**Men det är ett band och inte en spärr.** Sidan går fortfarande alltid att öppna, raderna visas, och den som bara vill se vad hon samlat ihop får göra det. Skälet står två stycken upp och gäller oförändrat: att kräva ett svar för att ens få titta lär användaren att sidan inte är för henne.

**Och vilka tal som hålls tillbaka avgörs genom att räkna, inte genom att bedöma.** Agentens lösning 2026-11-13, och den är bättre än regeln jag skrev. Underlaget räknas **en gång för varje möjligt svar**, och visas bara där svaren ger samma tal. Där de skiljer sig står strecket.

Det är starkare än att hålla tillbaka hela summan: en grundförbättring vars år passerar tröskeln oavsett svaret är sann redan nu, och hon får se den. **Ingenting gissas, och ingenting döljs i onödan.** Regeln generaliserar — se *Ett okänt svar döljer bara det det ändrar* i `CLAUDE.md`.

**Men ett väntläge tar bort det som är ovisst, aldrig sidans ram.** Uppmätt 2026-11-16 på ett nyskapat konto: med bostadsfrågorna obesvarade började underlaget rakt på SIDA 1. Borta var *Försäljningsdatum*, *Ägarandel · Ange ägarandelen*, meningen om SKV 2197 och sida 2:s förklaringsruta. Svaret på frågan tog tillbaka alla fyra, så det var väntläget som släckte dem.

Två av dem var inte bara utsmyckning. **Raden med ägarandelen är den enda vägen till att ange den**, och under summan stod samtidigt *"Talet gäller hela bostaden, eftersom din ägarandel inte är angiven"* — en mening som pekar på en rad som inte finns. **Och förklaringsrutan är det enda stället som säger varför sida 2 saknar avdragsgill kolumn.**

Utfallet är bakvänt: **den som har minst sammanhang får minst sammanhang.** Rubriker, ram, försäljningsdatum, ägarandel och förklaringar hör till dokumentet och står alltid. Det som väntar är ett tal, och det är talet som blir ett streck.

**Och ett underlag utan en enda post skriver ingen nolla.** Samma mätning: ett tomt konto fick *"Förs till K6, ruta 4 — 0 kr"*. Noll kronor är ett räknat svar på en fråga ingen ställt, och det får ett dokument att se färdigt och tomt ut i stället för outnyttjat.

**Det tomma tillståndet är borttaget sedan 2026-12-26**, beslutat av Kristoffer. När listan *Deklaration* varken har kvitton eller en deklaration visar den kortet *Det du har samlat*, se *Före försäljningen*. Till dess hade den rubriken *Här blir ditt deklarationsunderlag*, en rad om SKV 2197 och knappen *Lägg till kvitto*, men ingen *Markera som såld*.

**Inga summor, ingen K6-rad, inga sidrubriker.** En tom tabell med sina kolumnnamn är fortfarande ett påstående om att det finns något att redovisa. Raden om kvittona säger *0 kr* i en mening om vad avdraget blir utan förbättringar. Det är en förklaring och inget tal i ett underlag.

Byggt 2026-11-13 i `522fd8b`: avdragsgill del, *Din andel*, förklaringen under raden och båda summorna visas där de blir lika. En summa som visas bär *Förs till* och är dämpad.

**Men dämpningen är ett ord som fattas, hittat 2026-11-24.** När något ligger under *Återstår* eller bostadsfrågorna saknas sätts *Förs till*-talet i dämpad färg — **och det är allt som säger att talet inte är färdigt.** Orden finns, men längre ned under *Återstår* eller uppe i bandet, inte vid talet. **Den som lyssnar på sidan hör ett belopp som låter klart.**

**Talet bär därför ordet självt:** *Förs till K6, ruta 4* följs av **Preliminärt** i samma element, så att det läses tillsammans med beloppet och inte som en upplysning bredvid. Bandet och *Återstår* säger fortfarande **varför**; det här säger bara **att**.

**Och det här är det allvarligaste av färgfallen**, eftersom det är ett tal och inte ett tillstånd. Ett dämpat tal som kopieras till en blankett är fel på ett sätt inget senare steg fångar.

**Och lydelsen *"Sammanställningen går inte att göra"* används inte.** Den säger att appen misslyckades. Appen väntar på ett svar, och ett väntande tillstånd namnger det som fattas — regeln står under *Ett tillstånd är inte en kategori*.

**Frågorna ligger på en egen sida, inte i försäljningsflödet.** Samma två frågor, samma lydelser, nådd från fyra ställen: först av allt när bostaden markeras som såld, från deklarationens checklista, **direkt efter ägarandelen**, och **direkt efter det första projektet där något byttes ut** (2026-12-03). Vid försäljningen och i checklistan ställs de bara när det finns en reparation som svaret kan ändra (beslutat av Kristoffer 2026-12-22). Sidans rubrik är **"Frågor om bostaden"** – en sida som heter *försäljning* och frågar den som inte sålt säger fel sak om varför den finns.

**Att de följer på ägarandelen är det som gör dem besvarade.** Beslutat 2026-11-18. Alla tre är frågor om bostaden och ingen av dem om ett kvitto; ställda var för sig blir de tre avbrott, ställda i följd blir de ett ärende. Hon har dessutom just svarat på något av exakt samma slag, så sammanhanget bär.

**Efter ett projekt leder sidan tillbaka dit hon kom ifrån.** Bakåtlänken heter *Projekt* och leder till projektlistan, och efter svaret hamnar hon där sparandet annars hade lett: projektlistan när projektet skapades, projektets sida när det ändrades. Projektet är sparat redan, så att gå därifrån utan svar tappar ingenting.

**Kedjan avbryts när som helst, och ägarandelen är sparad redan.** Svaret på den första frågan får aldrig hänga på att hon orkar svara på de två följande — det vore att göra en sparad uppgift beroende av en annan.

"Markera som såld" ligger som en knapp längst ned på sidan, aldrig som en spärr framför den.

Poängen är att sidan ska vara meningsfull under hela ägandet i stället för en tom skärm i tio år som plötsligt blir viktig.

**Här slutar det som är historik om sidan före försäljningen och medan frågorna väntade.** Det som följer gäller underlaget bakom en klar deklaration.

**Knappen under *Återstår* heter *Sortera kvitton*, och den visas bara när ett kvitto behöver sorteras.** Beslutat av Kristoffer 2026-12-26. Knappen leder till sorteringen, som har hetat *Sortera kvitton* sedan högarna ersatte projektlistan 2026-12-21. Till dess hette knappen *Skapa projekt*, och före 2026-11-16 hette den *Berätta vad du gjort*. Ett kvitto med svaret *Räkna inte med det* behöver inte sorteras. Talen ändras inte.

**Kvittoraderna under *Återstår* står i årsordning, inte i inläggningsordning.** Funnet av agenten 2026-11-20: högarna står i årsordning men raderna inom dem i den ordning de lades in, med årtalet bredvid — alltså 2025, 2019, 2024 under varandra. **Det bryter mot regeln att talet och ordningen ska komma ur samma källa**, och den regeln gäller inte bara projektår. En lista som visar ett tal per rad sorteras på det talet.

**Och inledningsmeningen gäller inte varje rad.** *"Det här har du lagt in, men det ingår inte i talen ovan"* stämmer för ett kvitto och inte för raden om bostadsfrågorna, som är något hon **inte** lagt in.

**Ordet *än* är struket 2026-11-24, och det är samma fynd som Preliminärt.** *Återstår* blandar två sorters rader: sådant som **kan börja räknas** när hon gör något, och sådant som **aldrig kommer att räknas.** Ett kvitto utan projekt är det första; ett kvitto daterat före tillträdet, med datumet bekräftat, är det andra. **För den andra sorten är *än* en osanning**, och den lovar en förändring som inte kommer.

**Meningen lyder därför *"Det här ingår inte i talen ovan."*** Varje rad bär redan sitt eget skäl, och det är skälet som säger om det någonsin ändras — inte en gemensam inledning som gissar åt båda hållen.

#### En försäljning går att ta bort

**Beslutat av Kristoffer 2026-11-27, efter agentens test i produktionen 2026-11-26.** En bostad som markerats som såld gick inte att ta tillbaka. Under *Försäljningsuppgifter* gick bara datum och pris att ändra. Ett felklick, ett test eller en affär som sprack före tillträdet lämnade alltså bostaden såld för gott, och bara supporten kunde rätta det.

**Längst ned under *Försäljningsuppgifter* står en dämpad länk:**

> Bostaden är inte såld

**Den frågar innan något händer**, i flödet under länken, som när ett kvitto tas bort:

> Ta bort försäljningen? Försäljningsdatum, pris och försäljningsutgifter försvinner, liksom skicket vid försäljningen och svaren om samma del av bostaden och om kvitton daterade efter försäljningen. Varje delägare får bekräfta sin andel på nytt om bostaden markeras som såld igen. Kvitton, arbeten och ägarandelen påverkas inte.

> **Ja, ta bort försäljningen** · Avbryt

**Allt som sparades för försäljningen tas bort, och bara det:** datum, pris och försäljningsutgifter, skicket vid försäljningen och svaret om samma del på varje projekt, svaret på varje kvitto daterat efter försäljningen om arbetet gjordes före den, och varje delägares bekräftade andel. **Frågan räknade till 2026-12-08 inte upp försäljningsutgifterna och svaren om kvittona**, fast de töms – hittat vid en genomklickning. Ägarandelen och frågan om första ägaren står kvar, eftersom de gäller bostaden och inte försäljningen. Efteråt hamnar hon på *Markera som såld*, som visar att bostaden inte längre är såld.

#### Ändrade försäljningsuppgifter leder tillbaka till deklarationen

**Beslutat av Kristoffer 2026-12-12, efter agentens prov med förlusten på Villagatan.** **Sedan 2026-12-31 leder sparandet till underlaget**, eller till frågan hon kom ifrån. Den som ändrar datum eller pris för en såld bostad under *Försäljningsuppgifter* och sparar hamnade till dess på deklarationen, *Försäljningen [år]*. Till dess ledde sparandet vidare i försäljningsflödet, till frågan om samma del av bostaden, också när hon bara rättat priset.

**Frågor som ändringen öppnar står i deklarationens checklista**, till exempel skicket för en reparation som kommit inom femårsfönstret eller ett kvitto som hamnat efter försäljningsdatumet, och inga belopp visas förrän de är besvarade. Kom hon från en rad i checklistan leder sparandet dit, som förut. Tillbakalänken överst leder också till deklarationen.

**Första gången, under *Markera som såld*, öppnas Underlag** och inget mer frågas – ändrat 2026-12-31.

Meddelanderutan överst under *Försäljningsuppgifter* lovar därför bara datum och pris:

| Var | Text |
|---|---|
| Försäljningsuppgifter, meddelanderutan | *"Bostaden är markerad som såld. Här ändrar du datum och pris."* |

#### Namnet under Återstår kapas aldrig

**Uppmätt i produktionen 2026-11-27, beslutat av Kristoffer samma dag.** Vid 320 px stod *"K-Bygg Sverige AB"* under *Återstår* som *"K-Bygg Sverige …"*. Namnet är det som säger vilket kvitto raden gäller, och det kapades för att år och belopp skulle få plats bredvid.

**Namnet bryts till en andra rad i stället**, och pricken står vid första raden. Att trycka upp mer information om raden valdes bort: den som skriver av underlaget ska se allt utan att öppna varje rad, och raden går redan att trycka på för att öppna kvittot.

#### Nettot under Återstår

**Skrivet 2026-11-26, uppmätt 2026-11-24.** SNICKERI NORD AB stod på kvittolistan som **50 287,50 kr** med *varav ROT 6 480 kr, avgår* och *43 807,50 kr räknas med*, men under *Återstår* bara som **43 807,50 kr**, utan rader. Samma kvitto med två belopp och ingenting som sa varför — precis det *Samma belopp ska se likadant ut överallt* finns för att hindra.

**En kvittorad under *Återstår* som gäller hela kvittot visar kvittots totalbelopp**, med dämpade rader under skälet som kvittots egen sida: ROT-raden, den privata delen och *… räknas med*, i den ordningen. Samma funktion som på kvittots sida ger raderna, så att de inte kan få två lydelser. Det gäller ett kvitto utan betaldatum, ett daterat före tillträdet och ett som inte hör till något projekt alls.

> SNICKERI NORD AB · 2026 · 50 287,50 kr
> Inte sorterat än
> varav ROT 6 480 kr, avgår
> 43 807,50 kr räknas med

**Ett kvitto daterat före tillträdet får ingen *räknas med*-rad**, rättat 2026-11-27 — se *Ett kvitto före tillträdet räknas inte med någonstans*. Exemplet ovan visade först ett sådant kvitto med raden kvar, och det var just den motsägelse som testet i produktionen hittade.

**När bara en del av kvittot saknar projekt visar raden den delen, före ROT, och delens ROT** — samma form som projektlistan använder för en del av ett kvitto. Ett kvitto på 10 000 kr med 3 000 kr ROT, där 6 000 kr ligger i ett projekt, står som **4 000 kr** med *varav ROT 1 200 kr, avgår*. Valt så för att det är den form appen redan använder när en rad är en del av ett kvitto, och för att kvittots totalbelopp på 10 000 kr hade påstått att hela kvittot saknar projekt.

**Den raden får ingen *räknas med*-rad.** Den raden är kvittots, och samma lydelse med en dels tal är värre än ingen rad — se *Projektsidan är en egen fråga* under *Listrader*. Vad en del av ett kvitto räknas med är fortfarande obeslutat.

**Exportvyn och PDF:en visar samma rader med samma ord**, i vanliga underlaget och medan bostadsfrågorna väntar. Högarna som väntar på frågor rörs inte: de är inget kvitto och har inget belopp på papper att visa före avräkning.

#### Tabellen rullar aldrig i sidled

**Beslutat av Kristoffer 2026-11-26.** Enligt arbetslistans mätning 2026-11-25 var sidornas tabeller 381–402 px breda i en ram på 303–373 px vid 390, 360 och 320 px, och fick dras i sidled inuti sin ram. Agentens mätning 2026-11-26, med ören i varje belopp och två delägare: 412–533 px i en ram på 286–356 px. Med två delägare och en såld bostad har en rad tre belopp, och tre belopp med ören ryms inte bredvid varandra på den minsta telefonen hur tätt cellerna än packas. **Uppmätt 2026-11-26 i Chrome med appens CSS:** ett belopp som *205 973,42 kr* är 89 px brett i 14 px, tre är 267 px, och ramen är 286 px vid 320 px.

**Under 640 px blir varje rad ett block:** åtgärden överst, med varningar och förklaring under sig som förut, och därefter *År*, *Belopp*, *Avdragsgill del* och *Din andel* som etikett och värde på var sin rad – etiketten till vänster i radens grå, värdet till höger. Rubrikraden visas inte, eftersom varje rad bär sina egna etiketter. Kolumner som inte visas i tabellen visas inte i blocket heller.

> Byggde ett uterum mot trädgården
> År                        2024
> Belopp           205 973,42 kr
> Avdragsgill del  205 973,42 kr
> Din andel        102 986,71 kr

**Från 640 px är det tabellen som förut**, med rubrikrad och kolumner. Samma innehåll i båda lägena och ingenting bakom ett tryck: underlaget ska gå att läsa uppifrån och ned och skrivas av rad för rad.

**Att göra texten mindre övervägdes och föll**, eftersom ingen text får vara under 14 px och det ändå inte hade räckt. **Att låta varje åtgärd öppnas för sina detaljer föll också**: den som skriver av talen till deklarationen hade fått ett tryck in och ett tillbaka per rad.

#### Rutans nummer står aldrig ensamt

**Uppmätt i produktionen 2026-11-26, beslutat av Kristoffer 2026-11-27.** Vid 390 och 320 px bröts etiketten bredvid talet som *"Förs till K6, ruta"* / *"4"*. Siffran är det hon ska leta upp på blanketten, och den stod ensam på en egen rad.

**"ruta 4" och "ruta 5" hålls ihop på skärmen**, så att hela "ruta 4" flyttar ner när etiketten inte ryms. Texten själv är densamma i PDF:en; det är bara skärmen som bryter raden.

#### Två sätt att redovisa

**Beslutat av Kristoffer 2026-12-01.** Skatteverket låter delägare fylla i blanketten på två sätt: gemensamma belopp och sin andel i procent, eller bara sin egen del. Underlaget visade bara läsarens del märkt *Förs till*. Den som valde gemensamma belopp och förde in det talet fick sin andel avdragen två gånger. Regeln och källan står i `CLAUDE.md`, under *Två sätt att redovisa*.

**Ett kort överst i exportvyn visar båda.** Över det står bara varningarna och bandet om bostadsfrågorna, som förklarar hur talen ska läsas. Kortet har rubriken, en rad, en växel med två knappar, ruta 4 och ruta 5, andelen och ett tips.

| Var | Text |
|---|---|
| Rubriken | *"Det här förs till K6"* |
| Raden under rubriken | *"Välj samma sätt som du väljer i deklarationen."* |
| Växelns första knapp, förvald | *"Gemensamma belopp"* |
| Växelns andra knapp | *"Bara min andel"* |
| Ruta 4 | *"Ruta 4 · grundförbättringar"* |
| Ruta 5 | *"Ruta 5 · förbättrande reparationer"* |
| Andelsraden, bara vid gemensamma belopp | *"Din andel att fylla i"* |
| Tipset vid gemensamma belopp | *"Skatteverket räknar ut din del av vinsten. Skriv inte in bara din del här, för då räknas andelen två gånger. Väljer du individuella belopp i deklarationen, tryck på Bara min andel."* |
| Tipset vid bara min andel | *"Försäljningspris, försäljningsutgifter och inköpspris ska då också vara din del, inte hela bostadens."* |
| När avrundningen ändrat något av talen i kortet | *"Avrundat uppåt till hela kronor – blanketten tar inte ören."* |

**Tipset vid gemensamma belopp varnar åt båda hållen**, ändrat av Kristoffer 2026-12-01. *Bara din del* ersatte en lydelse om en halverad summa, som bara stämde vid 50 %. Sista meningen finns för den som redovisar individuellt och annars för in det förvalda talet, alltså hela bostadens, och yrkar för mycket.

Rubriken säger K5 för en fastighet. Meningen om avrundningen är första halvan av den som står under sidorna: i kortet finns inga rader ovanför att jämföra med.

**Kortet visas bara när läsarens andel är angiven och under 100 %, och andelarna går ihop.** Äger hon allt finns ett enda tal. Är andelen obesvarad finns inget procenttal att fylla i. Går andelarna inte ihop finns ingen andel att lita på. I de tre lägena är vyn som förut.

**Talet under sidan heter då *Din andel*, och *Förs till* står bara i kortet.** Samma ruta får inte stå märkt med två olika tal på samma skärm. Talet under sidan är oförändrat, och det är samma tal som kortet visar vid *Bara min andel*. Raderna och kolumnerna ändras inte, och PDF:en rörs inte.

**Båda talen avrundas uppåt till hela kronor**, hela bostadens lika väl som läsarens. 45 333,33 kr blir 45 334 kr, och hälften, 22 666,67 kr, blir 22 667 kr.

**På telefon står talet under sin etikett, på varje rad i kortet**, beslutat av Kristoffer 2026-12-01. Ett belopp som 10 000 000 kr ryms inte bredvid *Ruta 5 · förbättrande reparationer*, och rader som bryts olika blir ojämna. Uppmätt i produktionen samma dag vid 390 och 360 px: ruta 4 stod på en rad och ruta 5 på två. Från 640 px står tal och etikett bredvid varandra.

**Kortet följer talens övriga regler.** *Preliminärt* och dämpningen står i kortet på samma villkor som under sidorna. Kortet visas bara i en klar deklaration. Stycket beskrev till 2026-12-03 också kortet före försäljningen och medan underlaget väntade på bostadsfrågorna.

**Fick delägarna sina andelar vid olika tillfällen har kortet ingen växel**, beslutat av Kristoffer 2026-12-03. Det visar bara läsarens egna belopp. Se *Delägare som fick sina andelar vid olika tillfällen* nedan.

**Den sålda andelens kort är samma kort, sedan 2027-01-01.** Det har rubriken *Det här förs till K5* (K6 för en bostadsrätt), en rad om vilken blankett det är, och rutornas nummer vid förbättringsraderna. Påminnelsen om när den deklareras är borttagen ur det kortet. Beslutat av Kristoffer.

**Växeln är två kort med kant, som andra val mellan två svar**, och den valda har `--text-primar` som kant och `--yta-nedsankt` som yta. Inget orange: att byta visning är ingen handling. Knapparna är minst 44 px höga, har `aria-pressed` och en egen fokusring utanför kanten. Valet sparas inte, **men det följer med till *Visa kvittona bakom beloppen***: har hon valt *Bara min andel* i deklarationen står kortet där på samma sätt. Beslutat av Kristoffer 2026-12-09; till dess återgick det till *Gemensamma belopp*. **Och det följer med tillbaka**: väljer hon *Bara min andel* på kvittonas sida och går tillbaka till deklarationen står den på samma sätt. Beslutat av Kristoffer 2026-12-09.

#### Delägare som fick sina andelar vid olika tillfällen

**Beslutat av Kristoffer 2026-12-03.** Regeln för hur talen räknas står i `CLAUDE.md`, under samma rubrik. Här står hur det ser ut.

**Inbjudan frågar när delägaren fick sin andel**, under de två andelsfälten. **Frågan har inget förval** – beslutat av Kristoffer 2026-12-18, och ersätter förvalet *Ja, samma dag*. Ett förval är ett svar ingen gav, och den som köpt in sig senare skulle annars räknas som om hon ägt från tillträdet utan att någon tagit ställning. *Ja, samma dag* beter sig exakt som innan frågan fanns. Är svaret *Nej, senare* har inte heller frågan om hur något förval. *På annat sätt* visar en mening och räknas som samma dag, och meningen säger det – beslutat av Kristoffer 2026-12-09. Svaren är två knappar sida vid sida med kant, minst 44 px höga och med `aria-pressed`; den valda har `--text-primar` som kant och `--yta-nedsankt` som yta. Inget orange. Inga stjärnor vid fälten.

**Ett datum på eller före ditt tillträde säger det vid fältet så snart det är ifyllt**, och Skapa inbjudan är avstängd så länge – beslutat av Kristoffer 2026-12-18, efter att det i produktionen inte syntes något förrän efter trycket. Samma dag som tillträdet är *Ja, samma dag*, och meningen säger det. Servern prövar samma sak.

**Underlaget för den som sålt en andel** har överst ett kort med sand som yta: rubriken, beloppet som är kvar, en mening per åtgärd och en liten tidslinje med vilken andel hon ägde vilka år. Raderna på sidorna säger vilken andel de räknas med, under åtgärdens namn, när andelen på kvittots datum skiljer sig från andelen nu.

**Underlaget för den som köpt in sig** visar kvitton från före hennes tillträde dämpade, under en egen rubrik på sidan de hör till, med 0 kr.

**Kortet *Det här förs till* har ingen växel** när andelarna fåtts vid olika tillfällen. Det visar läsarens egna belopp och ett tips som säger hennes inköpspris, i stället för tipsen i *Två sätt att redovisa*.

**Raden *Hela bostaden … · din andel …* under ruta 4 och 5 visas inte när andelarna fåtts vid olika tillfällen.** Andelen gäller då inte varje kvitto lika, och hela bostadens tal gånger andelen ger ett annat tal än det som står ovanför. För den som köpt in sig står i stället en mening om varför talet är hennes eget; för den som sålt en andel står ingen rad. Meningen gäller båda rutorna och står en gång, under den sista summan – sida 2 när bostaden är såld. Till 2026-12-23 stod den under båda summorna. Beslutat av Kristoffer 2026-12-23, efter testrundan där Ali såg *Hela bostaden 190 000 kr · din andel 50 %* under 45 000 kr.

| Var | Text |
|---|---|
| Under den sista summan, den som köpt in sig | *"Din del av kvittona från när du ägde en andel. Kvitton från före ditt köp räknas inte för dig."* |

**Den som köpt in sig svarar om skicket när hon köpte sin andel**, beslutat av Kristoffer 2026-12-29. Skicket vid försäljningen är fortfarande ett svar per projekt för alla. Skickflödet visar bara projekt med ett kvitto från hennes tid, som förut.

**Delförsäljningen är en egen deklaration** (se *Deklarationsresan*), och när den är klar är den ett kort. Vit yta, rubriken, en ingress, och en lista med sex rader: belopp till höger med tabulära siffror, etiketten till vänster i sekundär ton, tunna linjer emellan. Raderna står i Skatteverkets ordning – försäljningspris, försäljningsutgifter, inköpspris, grundförbättringar, förbättrande reparationer – och den sista raden, *Förlust* eller *Vinst*, har etiketten i primär ton och beloppet i rubrikstil. Sist meningen om deklarationen i en ruta med sand som yta. Ett belopp som saknas står som *saknas*, aldrig som 0 kr.

**Frågan om skicket när hon sålde andelen står i delförsäljningens checklista**, en per åtgärd: åtgärdens namn, samma sex kortval och hjälpruta som i skickflödet, och knappen *Spara skicket* som sekundärknapp. Ett svar som redan finns är förvalt och går att ändra; knappen är avstängd tills ett annat svar är valt.

**Delförsäljningens datum och pris.** Beslutat av Kristoffer 2026-12-05. Raden *Datum och försäljningspris* i delförsäljningens checklista leder till en egen sida, och **bara den som sålde andelen har den deklarationen** – köparen når aldrig sidan. Sidan har rubriken *Datum och försäljningspris*, en mening om att det som ändras också gäller köparen, ett datumfält och ett beloppsfält med den sparade uppgiften förifylld, och *Spara* som primärknapp. Efter sparandet leder den tillbaka till deklarationen, och tillbakalänken heter *Deklaration*.

**Ändras något visas en bekräftelseruta innan det sparas**, i samma form som beskedet när ett värde ändrar vilka kvitton som räknas: rubrik, en mening per ändrat värde, *Spara ändå* som primärknapp och *Avbryt* under. Rutan är kort och säger två saker: att ett nytt datum flyttar kvitton mellan hennes två deklarationer och köparens, och att priset också är köparens inköpspris. **Den säger inga kronor**: beskedet i kronor räknar kvittona för hela bostaden före ägarandelen, och den summan ändras inte av att en andel bytte ägare en annan dag – det som ändras är vems del av varje kvitto det är.

**Servern prövar svaret som vid inbjudan:** datumet ligger efter tillträdet, inte i framtiden, före bostadens försäljning när den är såld, och mellan ägandets andra ändringar för både säljaren och köparen; priset är större än noll. Ett svar från någon annan än den som sålde andelen avvisas. Hennes svar om skicket den dag hon sålde följer med till det nya datumet.

| Var | Text |
|---|---|
| Sidans rubrik | *"Datum och försäljningspris"* |
| Meningen överst, Sara | *"Det du ändrar här gäller också ali@exempel.se, som köpte andelen."* |
| Fältet datum | *"Datum för försäljningen"* |
| Fältet pris | *"Pris för andelen"* |
| Knappen | *"Spara"* |
| Rutans rubrik, Sara | *"Ändringen gäller också ali@exempel.se"* |
| Rutans mening om datumet | *"Kvitton från tiden mellan det gamla och det nya datumet byter deklaration, för er båda."* |
| Rutans mening om priset | *"Priset är också inköpspriset i köparens deklaration."* |
| Felet utan datum | *"Ange datumet för försäljningen."* |
| Felet före tillträdet | *"Datumet måste ligga efter köpet."* |
| Felet i framtiden | *"Datumet kan inte ligga i framtiden."* |
| Felet efter försäljningen | *"Datumet måste ligga före försäljningen av bostaden."* |
| Felet mot ägandets andra ändringar | *"Datumet måste ligga mellan de andra ändringarna av ägandet."* |
| Felet utan pris | *"Ange priset för andelen."* |
| Felet från någon annan än säljaren | *"Det här kan bara den som sålde andelen ändra."* |

**Till 2026-12-03 stod kortet i underlaget ovanför sidorna, med fem rader, en mening om att resultatet var före försäljningsutgifterna och en rad per obesvarad reparation om att den räknades med 0 kr.** Sedan resultatet räknas som Skatteverket gör och inga belopp visas före svaren behövs ingen av meningarna.

**Försäljningens namn står på varje sida som hör till den – beslutat av Kristoffer 2027-01-01.** Den som sålt en andel och sedan hela bostaden har två underlag och två förslag, och frågorna sa inte vilken försäljning de gällde. Namnen är *Andelen du sålde 2024* och *Bostaden ni sålde 2026*. Har hon flera försäljningar står namnet på översiktens rad, på sidan, på tillbakalänken i stället för *Deklarationsförslag*, och i frågorna om försäljningen. Har hon en enda står tillbakalänken och frågorna som förut. *Ni* när bostaden har eller har haft flera ägare, annars *du*.

Texter med tal står här med räkneexemplets tal ur `CLAUDE.md` – Sara som sålt hälften 2024, Ali som köpt den.

| Var | Text |
|---|---|
| Frågan om nycklarna | *"Fick delägaren sin andel samma dag som du köpte?"* |
| Svaret samma dag | *"Ja, samma dag"* |
| Svaret senare | *"Nej, senare"* |
| Frågan om hur | *"Hur fick delägaren sin andel?"* |
| Svaret köp | *"Köpte av mig"* |
| Svaret annat | *"På annat sätt"* |
| Meningen vid annat | *"Bodelning, gåva och arv stöds inte än. Andelen räknas då som om delägaren hade den från köpet."* |
| Frågan om datum | *"När fick delägaren sin andel?"* |
| Hjälptexten till datum | *"Dagen ni skrev under."* |
| Frågan om pris | *"Vad betalade delägaren för sin andel?"* |
| Förklaringen bakom informationsknappen vid nycklarna | *"Samma dag: ni köpte tillsammans och har samma inköp och samma deklaration. Senare: delägaren fick sin andel efter att du köpte."* |
| Förklaringen bakom informationsknappen vid hur | *"Köpte delägaren andelen av dig blir det en egen försäljning för dig, med ett eget år att deklarera."* |
| Informationsknappens namn vid nycklarna | *"Om frågan om samma dag"* |
| Informationsknappens namn vid hur | *"Om frågan om hur delägaren fick sin andel"* |
| Felet utan svar om nycklarna | *"Välj om delägaren fick sin andel samma dag som du köpte."* |
| Felet utan svar om hur | *"Välj hur delägaren fick sin andel."* |
| Felet när datumet inte ligger efter tillträdet | *"Datumet måste ligga efter ditt köp. Var det samma dag, välj Ja, samma dag."* |
| Kortets rubrik | *"Kvar att dra av från tiden innan du sålde en andel"* |
| Kortets mening per åtgärd, Sara | *"Badrum 2023 kostade 100 000 kr. När du sålde hälften av bostaden 2024 hörde den delen till den försäljningen. Resten drar du av nu."* |
| Andelen på raden, Sara | *"du ägde 100 %, äger 50 % nu → 50 %"* |
| Rubriken före tillträdet | *"Före din tid"* |
| Raden före tillträdet | *"ingår i priset du betalade för din andel"* |
| Tipset i kortet Det här förs till, Ali | *"Ni fick era andelar vid olika tillfällen, så här står dina egna belopp."* |
| Delförsäljningens rubrik, Sara | *"Andelen du sålde 2024"* |
| Delförsäljningens kort, under rubriken, villa | *"Skatteverkets blankett för en såld villa. Fyll i dina egna belopp."* |
| Delförsäljningens kort, under rubriken, bostadsrätt | *"Skatteverkets blankett för en såld bostadsrätt. Fyll i dina egna belopp."* |
| Delförsäljningens rad 1 | *"Försäljningspris"* |
| Delförsäljningens rad om försäljningsutgifter | *"Försäljningsutgifter"* |
| Delförsäljningens rad 2 | *"Inköpspris"* |
| Delförsäljningens resultat, vinst | *"Vinst"* |
| Delförsäljningens resultat, förlust | *"Förlust"* |
| Ett belopp som saknas | *"saknas"* |
| Frågan om skicket när andelen såldes | *"Hur var skicket när du sålde andelen 2024?"* |
| Svaret från köpet, under frågan | *"När du köpte:"* och svaret, till exempel *1 – Dåligt skick* |
| Hjälpen till skicket när andelen såldes, Sara | *"Jämför med hur det såg ut när du köpte bostaden. Svaret gäller bara försäljningen 2024."* |
| Hjälpen till skicket när andelen såldes, köpte själv in sig | *"Jämför med hur det såg ut när du köpte din andel. Svaret gäller bara försäljningen {år}."* |

**Hjälpen säger *när du köpte*, sedan 2026-12-29.** En delförsäljning räknar skickfaktorn från skicket när säljaren köpte (CLAUDE.md, *Delförsäljningen*). Till dess sa den *innan arbetet*.

**Andelen sägs i ord när den är ett vanligt bråk** – hälften, en fjärdedel, tre fjärdedelar, en tredjedel, två tredjedelar – och annars i procent. *Den andra hälften* står bara när båda delarna är hälften.

#### Informationsknappen vid en fråga

**Beslutat av Kristoffer 2026-12-18.** En förklaring som bara hjälper den som undrar ligger bakom en informationsknapp vid frågans etikett, inte som en hjälptext som alltid syns – en text som står där för alla tar plats för alla.

**Knappen står direkt efter etikettens sista ord**, på samma rad och följer med när etiketten bryts. Den är en cirkel på 20 px med ett *i*, kant och tecken i `--text-sekundar`, och tryckytan är 44 × 44 px. Den fälls ut vid tryck, aldrig vid hovring, och fälls ihop av ett nytt tryck. Förklaringen står i en ruta med `--sand` som yta under etiketten, i 14 px och `--text-primar`. Aldrig en popup. Knappen bär `aria-expanded` och ett namn som säger vad den förklarar.

**Tre saker ligger aldrig bakom knappen:** ett felmeddelande, en mening som säger att appen räknar annorlunda än hon kan tro – som meningen om bodelning, gåva och arv – och en text utan vilken hon inte kan svara rätt.

**Inte varje fråga får en knapp.** Den står där frågan går att missförstå. I inbjudan står den bara vid frågan om samma dag och frågan om hur delägaren fick sin andel. E-post, andel, datum och pris har ingen, och ingen hjälptext heller.

#### Steget Bjud in en delägare

**Beslutat av Kristoffer 2026-12-18.** Steget kommer efter *Spara ägarandelen* när andelen är under 100 % och ingen annan har bostaden. Andelen är redan sparad. Ovanifrån:

- **Ett kort med andelen:** en cirkel på 64 px där den mörka delen är hennes andel (`--text-primar`, resten `--yta-nedsankt`), talet i rubrikstil och meningen *Din andel är sparad.* under. Cirkeln följer talet och döljs för uppläsare – talet bredvid säger samma sak
- **Rubriken** *Vill ni dela arkivet?*, sidans enda `h1`, och under den en rad med en bock: *Ni ser samma kvitton och underlag, och båda kan lägga in nya.*
- **Formuläret i ett kort:** delägarens e-post, delägarens andel och frågan om samma dag, utan förval. Under det tomma andelsfältet står ett märke med det som är kvar, *Resten: 50 %*; det försvinner när hon skriver. Vid *Nej, senare* frågan om hur, och vid *Köpte av mig* datum och pris. Hennes egen andel är inget fält här – den skickas med som den sparades
- **Knapparna sist i formuläret:** en orange *Skapa inbjudan* och under den textknappen *Inte nu*, som leder dit *Spara ägarandelen* annars leder. De står inte i en fast fot, eftersom menyn ligger i nederkanten på telefonen

**Skapa inbjudan är avstängd tills varje fråga som syns är besvarad** och andelarna tillsammans är högst 100 %. Frågorna som saknar svar syns ovanför knappen, så knappen behöver ingen egen förklaring. Servern prövar samma sak och avvisar med felen i tabellen under *Delägare som fick sina andelar vid olika tillfällen*.

**Andelar över 100 % står i en ruta under delägarens andel** medan hon skriver: `--andel-yta` med kant i `--andel-kant`, en orange prick, och meningen *"Tillsammans blir andelarna 110 %. En bostad kan inte ägas till mer än 100 %."* med den första meningen i fetstil. Fältet märks ogiltigt. Det är samma mening som i kortet *Tillgång*.

**Priset har en platshållare räknad ur köpet:** köpeskillingen gånger delägarens andel, avrundad till hela tusental kronor – *t.ex. 500 000* för hälften av 1 000 000 kr och *t.ex. 100 000* för 10 %. Den följer andelsfältet medan hon skriver, är grå och sparas aldrig. Saknar bostaden köpeskilling, eller är delägarens andel inte ifylld eller ogiltig, står *t.ex. 500 000*. Platshållaren gäller också inbjudan i inställningarna.

**Ingen mening under priset om vad köpet betyder.** Den stod där till 2026-12-18. Det den sa – att hon sålt en andel och har en egen försäljning att deklarera – står i delförsäljningens deklaration, och en mening till i varje steg gör formuläret rörigt. Gäller också inbjudan i inställningarna.

**Ingen mening om att andelen avgör underlaget** i steget. Kortet överst säger det redan.

| Var | Text |
|---|---|
| Inbjudningssidans rubrik | *"Vill ni dela arkivet?"* |
| Meningen under andelen | *"Din andel är sparad."* |
| Raden om vad som delas | *"Ni ser samma kvitton och underlag, och båda kan lägga in nya."* |
| Fältet e-post | *"Delägarens e-post"* |
| Fältet andel | *"Delägarens andel"* |
| Märket under andelen, 50 % | *"Resten: 50 %"* |
| Knappen | *"Skapa inbjudan"* |
| Textknappen | *"Inte nu"* |

#### Bjud in från Inställningar

**Beslutat av Kristoffer 2026-12-18.** *Bjud in någon till bostaden* i kortet *Tillgång* leder till en egen sida, `/installningar/bjud-in`, med samma form som steget *Bjud in en delägare*: kortet med cirkeln överst, rubriken, bockraden, formuläret i ett kort med samma fält och frågor, och knapparna sist i formuläret. Det som skiljer:

- **Vägen tillbaka** är *← Inställningar*, och textknappen under *Skapa inbjudan* är *Avbryt*. Båda leder tillbaka till inställningarna utan att spara. Här har hon själv valt att bjuda in, så det är ett avbrott och inget erbjudande hon tackar nej till
- **Rubriken** är *Bjud in någon till bostaden*, samma ord som knappen
- **Hennes egen andel är ett fält**, *Din andel*, först bland andelarna och förifyllt med andelen ur *Förvärvet*, med hjälptexten *Ändra den om ni delar på ägandet.* Är andelen inte angiven är fältet tomt. Den ändrade andelen sparas när inbjudan skapas, som förut
- **Cirkeln följer fälten medan hon skriver:** hennes del i `--text-primar`, delägarens i en ljusare ton av samma färg, övriga delägares och väntande inbjudningars i en ännu ljusare, och resten `--yta-nedsankt`. Talet bredvid är hennes andel som den står i fältet, och under det står *Din andel*. Är fältet tomt eller ogiltigt står i stället för talet en uppmaning i brödtextens storlek, *Fyll i andelarna nedan*. Till 2026-12-23 stod där ett ensamt *–* i rubrikens storlek, som lästes som en rubrik (testrundan 2026-12-21, beslutat av Kristoffer 2026-12-23)
- **Övriga delägare och väntande inbjudningar räknas in** i märket *Resten* och i rutan vid över 100 %, som i kortet *Tillgång*

**Efter Skapa inbjudan** visar sidan koden och länken med rubriken *Inbjudan är skapad*, som steget, och textknappen *Klar* leder tillbaka till inställningarna. Sidan skickar aldrig vidare för att en inbjudan finns – det är den som visar koden för den inbjudan hon just skapade.

| Var | Text |
|---|---|
| Inställningarnas inbjudningssida, rubrik | *"Bjud in någon till bostaden"* |
| Inställningarnas inbjudningssida, raden under andelen | *"Din andel"* |
| Inställningarnas inbjudningssida, i stället för talet när andelen saknas | *"Fyll i andelarna nedan"* |
| Inställningarnas inbjudningssida, fältet för den egna andelen | *"Din andel"* |
| Inställningarnas inbjudningssida, hjälptexten under den egna andelen | *"Ändra den om ni delar på ägandet."* |
| Inställningarnas inbjudningssida, textknappen | *"Avbryt"* |

**När bostaden redan har andra delägare** – beslutat av Kristoffer 2026-12-18, efter att sidan med tre delägare var svår att läsa:

- **En rad per person under talet i kortet överst:** *Du*, varje annan delägare och väntande inbjudan med sin adress, och sist *Ny delägare*. Varje rad har en prick i samma ton som sin del av cirkeln och sin andel till höger; den nya delägarens andel står som *–* tills hon skriver ett tal. Raderna visas bara när någon annan har bostaden – ensam ägare har kortet som förut
- **Cirkelns toner:** hennes del i `--text-primar`, de andras i en ljus blandning av `--text-primar` och `--yta-nedsankt`, och den nya delägarens i `--accent`, så att den syns som det som tillkommer
- **När inget är kvar att ge**, alltså när hennes andel och de andras redan är 100 % eller mer, står i stället för märket *Resten* en ruta under delägarens andel, i samma form som rutan för över 100 %. Den står direkt, innan hon skrivit något
- **Platshållaren i delägarens andel** är det som är kvar – *t.ex. 25* – och ingen alls när ingenting är kvar
- **Bockraden** säger *alla* i stället för *båda*
- **Hjälptexten vid *Din andel*** säger att den nya delägarens del tas från hennes

**På datorn** står cirkeln och raderna bredvid varandra i kortet, och *Din andel* och *Delägarens andel* på samma rad. *Avbryt* står under *Skapa inbjudan*, som på telefonen.

| Var | Text |
|---|---|
| Inställningarnas inbjudningssida, raden för den nya | *"Ny delägare"* |
| Inställningarnas inbjudningssida, rutan när inget är kvar | *"Andelarna är redan 100 %. Vill du ge den nya delägaren något, sänk din andel ovan. De andras andelar ändrar de själva."* |
| Inställningarnas inbjudningssida, bockraden med fler delägare | *"Ni ser samma kvitton och underlag, och alla kan lägga in nya."* |
| Inställningarnas inbjudningssida, hjälptexten med fler delägare | *"Ändra den om den nya delägaren får en del av din."* |

#### Gränsen vid 1974 är ett produktbeslut

**Beslutat av Kristoffer 2026-12-12, och det ersätter gränsen vid 1970 från 2026-11-25.** Appen tar inte emot en bostad med tillträde före 1974, oavsett upplåtelseform. **Det är ett val och inte en lucka.** Skälet är schablonen för inköpspriset vid mycket gamla köp (före 1952 för småhus, före 1974 för bostadsrätt), som appen inte bygger. En gemensam gräns vid 1974 täcker båda formerna.

**Arv och gåva stöds inte i dag**, och de scenarierna är därmed utanför. **Gränsen gäller även den dag de stöds.**

**Och gränsen sägs på ett enda ställe: vid fältet, när hon försöker sätta ett tidigare datum.** Ingen hjälptext, ingen rad i någon annan vy, inget i onboardingen. Vid tillträdet, i registreringen och i kortet Förvärvet, står *"Appen kan inte hantera bostäder som köptes före 1974."* Den säger vad gränsen betyder för bostaden, inte bara att datumet är fel. Betaldatum och försäljningsdatum har samma gräns och behåller sin egen mening, till exempel *"Betaldatum före 1974 stöds inte."*

#### De bakre gränserna 1952 och 1974 går inte att nå

**Sedan 2026-12-12** avvisas ett köpekontrakt före 1974, och samma gräns gäller kvittots datum. **Ingen utgift i appen kan därför ligga före 1974**, och varken småhusens bakre gräns vid **1952** eller bostadsrättens vid **1974** kan bita. Till 2026-12-12 gick bostadsrättens gräns att nå med tillträde 1970–1973; den mättes 2026-11-25, 20 000 kr blev 0.

**Regeln står kvar i koden, och det är rätt.** Den dag `TIDIGASTE_DATUM` flyttas bakåt vaknar gränserna. **Men ett prov för den kan inte falla i dag**, och den som skriver ett ska veta det innan — annars ser ett grönt prov ut som ett bevis för något som aldrig prövades.

#### Att flytta tillträdet

**Mätt 2026-11-25, och det är värre än gissningen.** Tillträdet flyttades två månader framåt på en villa. **Sparandet svarade `{}`, sidan visade det nya datumet, och ingenting mer sades** — men sida 1 gick från **16 000 till 10 000 kr**.

**Kvittot som föll ut var på 2 000 kr.** De andra 4 000 försvann för att årets kostnader då blev 4 000 totalt och **tröskeln vände**. Altanen står kvar på sida 1 med 0 kr och skälet *Årets kostnader blev sammanlagt mindre än 5 000 kr*.

**Åt andra hållet är det lika tyst:** tillbaka till det gamla datumet gav `{}`, kvittot kom in igen, och summan blev 16 000 kr.

**Och efter att *Preliminärt* smalnade ser det nya talet färdigt ut.** Det är rätt — ett kvitto före tillträdet ändrar inte talet — men hon har aldrig bekräftat det här kvittots datum. **Vår egen förbättring tog bort det sista spåret.**

#### Beskedet när ett värde ändrar vilka kvitton som räknas

**Fyra värden gör det.** Tabellen nedan är mätningen från när inget av dem sa något; beskedet är byggt sedan dess:

| Värde | Vad det gör | Mätt? |
|---|---|---|
| Köpekontraktets datum | Kvitton in eller ut under *Återstår*, och tröskeln kan vända | **ja** – 16 000 → 10 000 kr |
| Försäljningsdatum, ändrat efter försäljningen | Flyttar femårsfönstret | **ja** – en målning från 2020 gick 0 → 6 000 kr |
| Upplåtelseform, före försäljningen | Flyttar den bakre gränsen, **och nollställer bostadsfrågorna** | **ja** – en tillbyggnad från 1972 gick 20 000 → 0 kr |
| Första ägaren / ombildning | Nollar alla reparationsdelar; kan vända tröskeln | läst, inte mätt |

**Formen är en fråga före sparandet, i samma form som *Inget kvitto bifogat*:**

> **Ändringen påverkar ditt underlag**
>
> Kvitton för **6 000 kr** slutar räknas med.
>
> Ett kvitto hamnar utanför ditt innehav, och ett år faller under 5 000-gränsen.
>
> [ **Spara ändå** ]  ·  Avbryt

**Talet är det som slutar räknas med, inte bara det flyttade kvittot.** Ändrat 2026-12-04, beslutat av Kristoffer: beskedet säger vilka kvitton ändringen påverkar, i kronor, och varför – aldrig ett avdragsbelopp. Till dess stod här *"Sida 1 blir 10 000 kr i stället för 16 000 kr"*, ett avdragsbelopp, också före försäljningen. Hur talet räknas står i CLAUDE.md, under *Ett fält som ändrar vilka kvitton som räknas ska säga vad det kostar*. **Det var hela fyndet att 2 000 kr i kvitton gav 6 000 kr i skillnad**, och därför är talet i citatet 6 000 kr: året föll under gränsen, och då slutade hela årets kvitton räknas med.

**Samma besked före och efter försäljningen**, eftersom talet inte är ett avdragsbelopp utan vad kvittona är värda i underlaget innan skicket och andelen räknas in. Sjunker något och växer något annat i samma ändring står båda raderna, sjunkande först.

**Lydelserna i sin helhet, skrivna 2026-11-25 efter att agenten byggt tre av dem och sagt att de inte stod här:**

| Läge | Orsaksrad |
|---|---|
| Ett kvitto, ett år | *Ett kvitto hamnar utanför ditt innehav, och ett år faller under 5 000-gränsen.* |
| Flera | *Två kvitton hamnar utanför ditt innehav, och två år faller under 5 000-gränsen.* |
| Bara kvitton, inget år vänder | *Ett kvitto hamnar utanför ditt innehav.* |
| Bara tröskeln vänder | *Ett år faller under 5 000-gränsen.* |
| Underlaget **växer** | *Ett kvitto kommer innanför ditt innehav, och ett år når över 5 000-gränsen.* |
| Upplåtelseformen byts | raden ovan, plus *Frågorna om bostaden behöver besvaras igen.* |
| Talet, när något slutar räknas | *Kvitton för 6 000 kr slutar räknas med.* |
| Talet, när något börjar räknas | *Kvitton för 6 000 kr börjar räknas med.* |
| Försäljningsdatumet flyttas | *Reparationer räknas bara försäljningsåret och de fem åren före.* |
| Upplåtelseformen byts, gränsen | *Grundförbättringar räknas från olika år för ett småhus och en bostadsrätt.* |
| Första ägaren eller ombildningen ändras | *Svaret avgör om reparationer räknas med.* |

**Meningen om värdet står först på orsaksraden**, före kvittona och åren, och bara när det värdet faktiskt ändrats. Tillträdesdatumet har ingen egen mening – *hamnar utanför ditt innehav* säger redan varför. Ändras två värden i samma sparande står båda meningarna, i tabellens ordning.

**Antalet skrivs med bokstäver till och med tolv.** *Två kvitton*, inte *2 kvitton* — raden är en mening och inte en tabell, och siffror i löpande text läses som tal man ska räkna med. Talet i raden ovanför är det enda som ska läsas som ett belopp.

**Och orsaksraden finns också när underlaget växer.** Agenten lät den vara borta där, eftersom den här filen bara hade orsakerna för när något faller bort — rätt läst, och ändå fel utfall. **Ett växande underlag är den farliga riktningen**, och det är just då hon behöver se *varför* för att kunna tänka *vänta, det där ska väl inte räknas*. Ett ensamt tal som blivit större ser ut som goda nyheter.

**Andra raden namnger orsakerna, inte kvittona.** *Ett kvitto hamnar utanför ditt innehav* och *ett år faller under 5 000-gränsen* är två olika saker som hänt, och den som ser bara den första förstår inte talet. Listan på enskilda kvitton hör hemma i *Återstår*, där den redan står.

**Ett kvitto med svaret *Räkna inte med det* nämns inte i beskedet**, åt något håll. Det räknades inte före ändringen heller. Rättat 2026-12-31.

**Beskedet visas åt båda hållen.** Ett underlag som **växer** av en ändring är den farliga riktningen i en deklaration, och det är precis vad ett felflyttat försäljningsdatum gör. **Att bara varna för förluster vore att vakta fel håll.**

***Spara ändå* är den tunga knappen.** Hon har gått till inställningarna, öppnat ändringsläget, skrivit ett datum och tryckt spara — fyra avsiktliga handlingar. **Beskedet finns för att hon ska se priset, inte för att vi ska tvivla på henne**, och ändringen stoppas aldrig.

**Upplåtelseformen säger en sak till:** att bostadsfrågorna nollställs. Det är en andra förlust i samma tryck, och den syns inte i talet.

#### Vad som inte behöver beskedet

**Ett kvitto som faller ut av försäljningsdatumet eller upplåtelseformen hamnar inte under *Återstår*** — det står kvar på sin sida med 0 kr och skälet på raden. **Raden förklarar sig alltså själv efteråt.** Beskedet behövs ändå, eftersom hon inte går till underlaget efter varje inställningsändring.

**Och *samma del gjord om* behöver inget besked.** Frågan visar redan vilka åtgärder den gäller, i samma ögonblick som hon svarar.

#### Preliminärt följer bara de skäl som kan ändra talen

**Avgjort 2026-11-24, efter att agenten såg följden på facits egen bostad:** kvittot från 2019 ligger under *Återstår* för att det är daterat före tillträdet, och ordet **Preliminärt** hamnade därmed vid 99 560 kr — ett tal som i själva verket är färdigt.

**Regeln: ordet följer det som kan ändra talet, aldrig det som är avgjort.**

**Och *bekräftat* står inte i tabellen, eftersom bekräftelsen inte lagras.** *Datumet stämmer* är en fråga innan kvittot sparas, inte ett sparat svar — agenten läste det i koden 2026-11-24. Varje kvitto före tillträdet ger alltså inget ord, också ett som hamnat där först när tillträdesdatumet flyttades i inställningarna, vilket ingen fått frågan om.

**Det är rätt för det här talet och fel ställe att laga det på.** Flyttas tillträdet försvinner kvitton ur underlaget, och det är **den ändringen** som ska säga ifrån, inte ett ord på en annan skärm. Se *Att flytta tillträdet* nedan.

| Skäl att ligga under *Återstår* | Preliminärt |
|---|---|
| Kvitto utan projekt | **ja** – det räknas så snart hon berättar vad det gällde |
| Kvitto utan datum | **ja** |
| Utkast | **ja** |
| Obesvarade bostadsfrågor | **ja** – svaret avgör om reparationer räknas med |
| Kvitto daterat före tillträdet | **nej** – det kommer aldrig att räknas |
| Projekt som väntar på frågor | **ja** – svaret ändrar talet |
| Kvitto från före läsarens köp, för den som köpt in sig | **nej** – hon räknar det med 0 %. Undantaget är ett kvitto från samma år som köpet när året ligger under tröskeln, eftersom det kan lyfta året. Rättat 2026-12-31 |
| Kvitto utan projekt, utan datum eller utkast, med svaret *Räkna inte med det* | **nej** – hon har valt bort det, och talet är färdigt. Beslutat av Kristoffer 2026-12-16, se *Kvittona efter försäljningen* |
| ~~Kvitto markerat *Hör inte till bostaden*~~ | **finns inte** – ett sådant kvitto är arkiverat och ligger inte under *Återstår* alls. Raden stod här på min gissning; agenten visade med ett prov att läget inte går att nå |

**Skälet är att ordet är ett löfte om rörelse.** *Preliminärt* säger *det här kan bli ett annat tal*. Står det vid ett tal som är färdigt lär det henne att ordet inte betyder något, och då är det borta den dag talet verkligen är preliminärt. **En varning som står där för ofta slutar bli läst** — samma regel som spärren som fäller det normala fallet.

**Och det går åt det ofarliga hållet att ha fel här**, vilket är precis därför det är värt att göra rätt: ingen räknar fel av ett ord för mycket, men ingen läser heller ett ord de vant sig vid.

**Dämpningen följer samma villkor som ordet, ändrat 2026-11-24.** Agenten byggde regeln ovan och rapporterade följden: ett kvitto före tillträdet gav ett **dämpat tal utan ordet**, alltså ett besked som bara bärs av en färg — **precis det regeln om färg förbjuder.** Den såg motsägelsen i sitt eget bygge och lämnade den som ett fynd.

**Lösningen är inte ett andra ord utan ett smalare villkor.** Talet dämpas när det kan ändras, och då står också *Preliminärt* där. Kan det inte ändras är talet färdigt och ser färdigt ut. **Färgen och ordet säger samma sak, och det är hela poängen med båda:** formen bär betydelsen, färgen förstärker den.

**Att något ändå ligger utanför talen säger *Återstår* själv**, med sitt eget skäl per rad, på samma skärm. Det behöver inte sägas en andra gång av en nyans på ett tal.

**Samma information står aldrig två gånger.** Det som inte räknas med redovisas i en enda lista med namn, år och belopp, en åtgärdsprick och vägen dit. Ingen andra lista som upprepar samma rader i längre meningar – konsekvensen sägs en gång, i en rad ovanför listan.

En varning per projekt som fyller fyra rader var gör skärmen till en vägg av text, och läsaren slutar läsa vid den andra punkten.

**En rad som ger 0 kr måste säga varför**, och skälen betyder helt olika saker för användaren:

| Orsak | Vad raden säger |
|---|---|
| Året nådde inte tröskeln | Utgifterna för året understeg tröskeln, så inget avdrag medges för året |
| Reparationen ligger utanför femårsfönstret | Åtgärden ligger utanför femårsfönstret, som är försäljningsåret och de fem kalenderåren närmast före |
| Skicket förbättrades inte | Det du bytte ut var i samma eller sämre skick vid försäljningen än vid förvärvet |
| Bostaden var nybyggd vid förvärvet | Allt var nytt när du köpte, så reparationer räknas&nbsp;inte |
| Åtgärden ligger före den bakre gränsen | Grundförbättringar före gränsen för upplåtelseformen är inte avdragsgilla |
| Samma byggnadsdel är åtgärdad senare | Bara den senaste utgiften på samma byggnadsdel får dras av |
| Merkostnadens tak har slagit till | Hela kostnaden räknas som grundförbättring på sida 1 tills merkostnaden ändrats |
| Bidraget täckte hela kostnaden | Har ett bidrag från stat eller kommun betalat allt finns ingen egen utgift att dra av |
| Försäkringen täckte hela kostnaden | Har försäkringen betalat allt finns ingen egen utgift att dra av |

**Och nybyggd-raden bär sitt hårda mellanslag här, i tabellen.** Lagt till 2026-11-25: lydelsen i koden har det, och ett prov som vaktade mellanslaget med en konstant i provfilen vaktade provets kopia och inte regeln. **En lydelse som ska vaktas står i regelfilen**, med tecknet och allt — annars finns samma text i två former och bara en av dem är den som gäller.

**Tabellen ändras i sin rad, aldrig genom ett stycke inuti den**, och den ska hållas lika med skälen i koden. Den sa *tre olika regler* ovanför fyra rader till 2026-10-27, och saknade de fyra sista – som alla fanns i koden.

**Skälets lydelse rättad 2026-10-23.** Den sa tidigare *"Åtgärden utfördes mer än fem år före försäljningen"*. Meningen är alltid sann på de rader där den visas — en utesluten rad ligger alltid minst fem år och en dag före — men den beskriver fel form på regeln. Fönstret är **försäljningsåret plus de fem närmast föregående kalenderåren**, och den som läser skälet och drar slutsatsen att gränsen är rullande planerar fel nästa gång.

**Och rättelsen skrevs först in mitt i tabellen**, som ett stycke mellan två rader. Det delade tabellen i två och de sista raderna slutade renderas som tabell. En rättelse som förstör filen den står i är ingen rättelse — **en tabell ändras i sin rad, aldrig genom ett stycke inuti den**.

Förklaringen står **under sin egen rad**, inte samlad per år. Raderna i sammanställningen står i en lång lista och är inte grupperade visuellt; en förklaring långt från sin rad går inte att koppla ihop. Det blir repetitivt när flera rader delar orsak, och det priset är värt att betala.

Tröskelfallet är det viktigaste. De flesta har ett eller två kvitton ett enskilt år och når inte 5 000 kr – det är det vanligaste tillståndet av alla. Utan förklaringen ser appen ut att räkna fel just när den räknar rätt, och användaren får dessutom inte veta att ett kvitto till samma år hade gjort båda avdragsgilla.

Formuleringen följer Skatteverkets egen: *"Kostnaden för det året som åtgärden utfördes behöver sammanlagt uppgå till minst 5 000 kronor."*

**Exportvyn hänvisar inte till zip-arkivet.** Raden om att kvittona går att ladda ner från inställningarna ströks 2026-09-29. Den sa något sant och viktigt – att bevisningen finns kvar om Skatteverket frågar – men på fel skärm. Exportvyns uppgift är två tal, och varje mening som inte är de talen eller deras förklaring konkurrerar med dem. Zip-arkivet har sin egen förklaring i inställningarna, där den som behöver det letar.

**Beloppet i den texten skrivs aldrig som en bokstavlig siffra i koden.** Det hämtas ur regelparametern för det år raden gäller, precis som beräkningen gör. Tröskeln är ett nominellt belopp utan indexering och har ändrats förr; en hårdkodad siffra i en förklaring blir då en text som säger emot uträkningen strax intill, och det är den sortens fel ingen letar efter. Samma sak gäller varje annan skärmtext som nämner en gräns eller ett årtal ur domänreglerna.

**Nollraden får ingen orange prick.** Pricken betyder att något kräver åtgärd, och en rad som föll på en regel kräver ingenting – den är slutgiltig. Förklaringen under raden bär beskedet ensam. En prick här skulle lära användaren att pricken ibland betyder "titta" och ibland "gör något", och då slutar den betyda någonting.

**Exportvyn redovisar varje krona som lagts in.** Det som inte står på sida 1 eller sida 2 ska synas som det som återstår – oavsett skäl. Uppmätt 2026-10-02: startskärmen sade *Totalt inlagt 1 049 225 kr* medan exportvyns enda summa var 49 225 kr, och de miljoner som fattades syntes ingenstans på sidan. Ett underlag som tyst utelämnar det mesta av beloppet är värre än inget underlag, eftersom det ser färdigt ut.

**Summorna dämpas när de är ofullständiga.** Två stora nollor på en skärm som heter Deklarationsunderlag ser trasigt ut. Återstår något sätts talen i `--text-sekundar` i stället för `--text-primar`, så att blicken går till listan över det som återstår. När ingenting återstår får de full tyngd.

**Varningslistan står överst i exportvyn och på PDF:ens försättssida.** Byggd 2026-10-19. Rubriken *Att se över* hör till PDF:en; i exportvyn står listan som en ruta utan rubrik. I exportvyn går den före talen, eftersom en varning om varför ett tal är ofullständigt måste läsas före talet. I PDF:en hör den till försättssidan av samma skäl, och den tillåts fortsätta på en ny sida hellre än att trängas ihop över friskrivningen.

**Listan tar bara upp det som inte redan står någon annanstans.** Det som står under *Återstår* i exportvyn ska inte också stå i listan; en varning som står på projektets egen rad likaså. Upplysningen om ett ändrat projekt bor kvar på raden, där talet den handlar om står, och inte i listan. Skälet är att två formuleringar av samma sak läses som två problem, och den som räknar fel antal problem slutar lita på båda.

Det här var ett verkligt hål, men ett annat än det jag trodde: av listans fyra varningar syntes tre redan, och den fjärde kunde knappt inträffa. **Det som faktiskt försvann tyst var det som stod under *Återstår* — och bara i PDF:en**, som saknar den rubriken helt. Se den kända luckan i `produktspec.md`.

**Friskrivningen står på den här sidan.** En dämpad rad om att talen är ett underlag som hon själv kontrollerar och ansvarar för, att appen inte ger skatterådgivning och att Skatteverkets upplysningstjänst svarar på gränsfall. Lydelsen står under *Projektfrågorna*. Exportvyn är den enda skärm där användaren tar med sig siffror ut ur appen, och därmed den enda där påståendet behöver stå. **Frågeträdet har den inte, struket 2026-11-22** – där står i stället en rad om att frågorna följer Skatteverkets regler, vilket är det hon undrar i det läget. Skälet står under *Projektfrågorna*.

### Sidan finns inte, och när något gick fel

**404-sidan är appens egen och på svenska.** Uppmätt 2026-10-02 stod ramverkets standardsida där: *"404 – This page could not be found."* På engelska, i en svensk app, för en användare som klickat på en gammal länk eller skrivit fel.

Sidan säger att sidan inte finns, att ingenting gått förlorat, och leder till översikten. Samma röst som felgränsen.

**Felgränsen lovar bara det som är sparat**, sedan 2027-01-01. Till dess sa den att ingenting du gjort har försvunnit, men det som var ifyllt och inte sparat är borta när den visas. Sett på kvittobo.com när en ny version lades ut mitt i ett formulär. Servern känner sedan dess igen en sida från den förra versionen. Går det ändå inte säger sidan vad som hänt:

| När | Lydelse | Knapp |
|---|---|---|
| Något gick fel | *"Något gick fel. Allt du har sparat finns kvar. Försök igen."* | *Försök igen* |
| En ny version har lagts ut | *"Kvittobo har uppdaterats medan du hade sidan öppen. Allt du har sparat finns kvar, men det du höll på att fylla i behöver du skriva igen."* | *Ladda om sidan* |

**En sak som inte finns är inte ett fel.** Ett projekt eller kvitto med ett id som inte finns ska säga att det inte finns, inte att något gick fel. Ett fel får användaren att tro att appen är trasig; ett saknat objekt säger bara att länken är gammal.

**En inloggad användare som når inloggningssidan skickas till översikten.** Uppmätt samma dag: `/login` renderade en helt tom sida för en inloggad användare. En vit skärm är det enda tillstånd en app aldrig får visa – den säger varken vad som hänt eller vad man kan göra.

---

## Referens

Logotypen ligger i `docs/`. Den ska inte ritas om eller färgas om, och den används inte som ikon **inuti** gränssnittet – inte som knappikon, listikon eller statusmarkör. Husmärket som appens ikon i webbläsarfliken, på hemskärmen och i delningsbilder är något annat och är beslutat under *Ikoner, delning och metadata*.