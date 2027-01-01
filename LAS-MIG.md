# Genomtestning 2027-01-01 mot kvittobo.com

Skripten styr fönstren på port 9301–9311 (david, viktor, nora, emma, lina, maja, omar, sara, ali, lydia, joakim) och klickar som en människa. De skriver aldrig lösenord. Varje ny skärm blir en bild i $UT/<person>/ med en rad i steg.txt, och fel i konsolen hamnar i konsol.txt.

    export PW=<mappen som har node_modules>/node_modules/ PWNAMN=playwright-core EPOST='<adressmönster med NAMN>' UT=/tmp/kvittobo-test/bilder/ LOGG=/tmp/kvittobo-test/logg
    bash alla.sh            # alla, tre åt gången
    bash alla.sh nora lina  # några

Ett skript går att köra en gång per konto. OK eller FEL per person står i $LOGG. Facit: facit.md. Alla gick igenom i testmiljön först.
