# BabelSeeker — beta privată, separată de Babel.Travel

Acest pachet este pentru proprietarul jocului. Nu îl trimite testerilor.
Testerii primesc doar adresa publicată a jocului și parola de beta.

## Import și publicare

1. Creează un proiect Replit NOU și PRIVAT, separat de proiectul Babel.Travel.
   Folosește https://replit.com/import → ZIP și încarcă babelseeker-beta.zip.
   Nu importa pachetul peste Babel.Travel și nu invita testerii în editor.
2. În Secrets ale NOULUI proiect adaugă:
   - GEOBABELSEEKER_API_KEY: cheia Gemini dedicată jocului.
   - BABELSEEKER_BETA_PASSWORD: o parolă unică de test, de minimum 12 caractere.
   - SESSION_SECRET: un secret stabil, de minimum 32 de caractere, comun tuturor instanțelor.
   Cheile și parolele nu sunt incluse în arhivă. Nu le pune în conversație sau în fișiere.
3. În baza PostgreSQL a proiectului beta, aplică schema din `preview/beta-session-schema.sql`.
   Nu conecta niciodată baza de date Babel.Travel. `DATABASE_URL` este furnizat proiectului Replit.
4. Comenzile proiectului:
   - instalare: pnpm install
   - compilare: pnpm run build
   - pornire: pnpm start
   - verificări: pnpm run typecheck și pnpm test
5. Publică NUMAI noul proiect. Pentru jocul multiplayer actual, păstrează o singură instanță Node:
   camerele jocului sunt încă locale procesului, chiar dacă sesiunile beta sunt partajate.
   Build: pnpm run build
   Run: pnpm start
   Port: PORT din mediul Replit (implicit local 3000).
6. La publicare, Replit atribuie o adresă .replit.app. Aceasta este adresa de test.
   Nu este necesar un domeniu cumpărat. Poți lega ulterior un domeniu al tău.
   Nu există încă o adresă beta publicată doar prin crearea acestei arhive.

Pagina jocului este protejată de parola beta. Inclusiv fișierele JS, API-urile
și înregistrările audio necesită o sesiune validă. Parola nu acordă acces
la editor sau codul serverului. Dacă sunt disponibile, poți adăuga și
restricțiile de acces ale publicării Replit.

## Test fizic: tu și încă 4–5 persoane

Această beta nu are autentificare de cont verificată: parola de acces și codul
camerei nu sunt identitate SSO. Jocul este antrenament, fără recompense, clasament
competitiv oficial, reduceri sau sincronizare automată Babel.Travel. Istoricul și
insignele din browser sunt numai previzualizări de antrenament, nu dovezi pentru
drepturi. Rundele de antrenament validate pe server sunt temporare și dispar la
repornirea procesului; nu reprezintă un registru persistent de recompense.

1. Fiecare deschide adresa beta pe propriul telefon/calculator și introduce parola.
2. Alegeți Limba Zapi. Înregistrările existente sunt păstrate exact.
   Replicile fără înregistrare sunt generate pe server cu vocea Zephyr, în limba
   selectată, folosind exclusiv cheia dedicată jocului. Sunt conectate toate cele
   24 de limbi din selector; nu sunt necesare voci instalate pe dispozitiv.
   Generarea necesită acces Gemini TTS și cotă disponibilă la Google. Cererile
   identice sunt reutilizate din cache; erorile nu declanșează altă limbă.
3. Deschideți Meniu → Camere Live / Echipe.
4. Gazda creează o cameră în modul grup / open_party, capacitate cel puțin 6.
   Modul 1v1 are 2 locuri, iar 2v2 are 4; nu le folosiți pentru testul cu 5–6 oameni.
5. Gazda distribuie codul camerei, ceilalți intră în aceeași cameră.
6. Verificați lista celor 5–6 participanți, pornirea aceleiași runde, imaginile,
   pinii, expirarea timpului, rezultatele, chatul, o rundă nouă și reconectarea.
7. Notați telefonul/browserul, limba și pașii exacți pentru fiecare problemă.
   Verificările automate nu înlocuiesc acest test fizic.

## Limite și siguranță

- Este o beta de test, nu lansare comercială sau cont comun Babel.Travel.
- Nu conectați baza de date, cheile, plățile sau administrarea Babel.Travel. Baza PostgreSQL a proiectului beta este folosită numai pentru revocările sesiunilor beta.
- Camerele există în memoria unui singur proces. Restartul pierde camerele și
  participanții trebuie să intre din nou; sesiunile beta și logout-urile persistă în baza proiectului.
- Sesiunile beta expiră după 8 ore. Schimbarea parolei împiedică logările noi,
  dar nu invalidează sesiunile deja deschise; pentru asta rotește `SESSION_SECRET`.
  Opriți publicarea după test dacă nu mai e necesară.
- Gemini este facturat de Google. Limitele actuale sunt pentru test, în memoria
  procesului: 60 cereri/oră, maximum 2 simultane. Nu sunt plafon financiar garantat.
- Scorurile nu trebuie folosite pentru premii, reduceri sau beneficii plătite
  înaintea validării autoritare și a conectării aprobate a conturilor.
- Codul serverului și secretele nu sunt servite. Ca în orice aplicație web,
  JavaScript-ul livrat unui browser autentificat poate fi inspectat.
- Testul nu configurează Google Play, abonamente sau sincronizarea cu Babel.Travel.
- Gazda nu trebuie să aleagă modul Google Maps pentru acest test: folosiți harta
  existentă gratuită. Cheia Gemini nu ține locul unei chei browser Google Maps.
- Fișierele audio sunt resurse statice incluse în pachetul de test.
  Nu există generare automată sau preîncălzire plătită a vocilor.

## Surse oficiale

- https://docs.replit.com/build/import-from-providers
- https://docs.replit.com/features/publishing/overview
- https://docs.replit.com/features/publishing/private-deployments
- https://docs.replit.com/features/publishing/deployment-types
