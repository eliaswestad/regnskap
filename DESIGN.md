# Design og utforming

Regler for alt du bygger av brukergrensesnitt i dette prosjektet. Målet er at hvert designvalg er tatt bevisst, ikke fylt med din mest sannsynlige standard.

## Før du skriver UI-kode

1. Se etter eksisterende designvalg: tokens, tema-fil, Tailwind-config, komponentbibliotek, merkevare. Finnes de, følger du dem og finner ikke på nye.
2. Finnes de ikke, foreslår du en retning og får den bekreftet før du bygger: skrift (overskrift og brødtekst), palett (bakgrunn, tekst, én aksentfarge, tilstandsfarger), skala for avstand og radius, og tone i tekst.
3. Lagre valgene som tokens på ett sted (CSS-variabler eller tema-config). Komponenter refererer til tokens, aldri til løse hex-koder eller tilfeldige pikselverdier.
4. Får du referanser (skjermbilder, navngitt estetikk, eksisterende nettsted), bygger du etter dem fremfor egne antakelser.

## Standarder du ikke skal falle tilbake på

Disse er lov når de er valgt med vilje, men aldri som utgangspunkt:

- Inter, Roboto eller systemskrift som eneste typografi
- Lilla/indigo-til-blå gradient, gradienttekst på overskrifter
- Sentrert hero med én knapp, fulgt av tre like kort med ikon over overskrift
- Samme radius, skygge og avstand på alt
- Mørk bakgrunn med neon-glød og glasspaneler
- Emoji som ikoner
- Animasjon, glød og skygger uten funksjon

Å unngå listen er ikke nok. Bytter du bare til nest mest sannsynlige valg, er resultatet like generisk. Begrunn valget ut fra produktet og målgruppen.

## Hierarki og layout

- Én primærhandling per skjerm. Øvrige knapper er sekundære eller tekstlenker.
- Varier størrelse og vekt etter viktighet; ikke gi alle elementer lik plass.
- Bruk avstandsskalaen konsekvent. Luft grupperer; rammer og skygger er siste utvei.
- Tema komponentbiblioteket (shadcn/Tailwind) med prosjektets tokens. Ikke send ut standardutseendet.
- Bygg mobil først, og sjekk 375 px, nettbrett og desktop.

## Innhold og tekst

- Skriv overskrifter for den faktiske målgruppen og det faktiske produktet. Kunne setningen stått på et hvilket som helst nettsted, skriv den om.
- Aldri dikt opp kundesitater, logoer, tall, statistikk eller anmeldelser. Mangler ekte innhold, spør du eller utelater seksjonen.
- Ingen «Coming soon», lorem ipsum eller plassholdere i ferdig arbeid. Merk tydelig det som gjenstår.
- Varier knappetekster etter hva de gjør; ikke «Kom i gang» og «Les mer» overalt.
- Norsk tekst skal være norsk: riktige æ, ø, å, norske anførselstegn og datoformat.

## Tilstander

Hver visning som henter eller sender data, skal ha alle disse, ikke bare «lykkestien»:

- Laster
- Tom (ingen data ennå), med forklaring og neste steg
- Feil, med hva som gikk galt og hva brukeren kan gjøre
- Validering i skjema, ved feltet, med konkret melding
- Ingen treff ved søk og filter
- Deaktivert og «sender …» på knapper

Ingen døde knapper eller lenker til `#`. Fungerer noe ikke ennå, skal det ikke se klikkbart ut.

## Tilgjengelighet

Norske krav til universell utforming gjelder private nettsteder og apper. Å skrive «tilgjengelig» i koden gjør den ikke tilgjengelig; det må kontrolleres.

- Kontrast minst 4,5:1 for brødtekst og 3:1 for stor tekst og UI-elementer. Sjekk særlig grå tekst, tekst på farget bakgrunn og tekst på bilder.
- Alt skal kunne brukes med tastatur, med synlig fokusmarkering og logisk rekkefølge.
- Semantisk HTML: riktige overskriftsnivåer uten hopp, `button` for handlinger, `a` for navigasjon, `label` på alle skjemafelt.
- Alt-tekst på meningsbærende bilder, tom `alt` på pynt.
- Ikke formidle informasjon med farge alene.
- Respekter `prefers-reduced-motion`.
- Trykkflater minst 44 × 44 px på mobil.

## Før du sier at noe er ferdig

- Åpne siden og se på den, i både smal og bred visning.
- Klikk hver knapp og lenke.
- Fremkall tom-, laste- og feiltilstand og se at de finnes.
- Tab gjennom siden med tastatur.
- Kjør axe eller Lighthouse, rett funnene, og test funksjonen på nytt etterpå, siden rettinger kan ødelegge noe annet.
- Sjekk favicon, sidetittel, metabeskrivelse og OG-bilde, og at årstall og plattformmerker er riktige eller fjernet.

Si fra om det du ikke har fått kontrollert, i stedet for å kalle det ferdig.
