# Maison Aurelle – Netlify (kostenlos, kommerziell erlaubt)

1. Das vollständige Projekt mit der vorhandenen Ordnerstruktur in ein GitHub-Repository hochladen. `netlify.toml` gehört ins Stammverzeichnis des Repositorys.
2. Auf netlify.com: "Add new project" -> "Import an existing project" -> GitHub -> Repository wählen -> "Deploy".
3. Alle Zahlungen laufen über `/api/checkout`. Die Netlify-Funktion liest `STRIPE_SECRET_KEY` ausschließlich serverseitig.
4. Für Testzahlungen im Deploy Preview einen Stripe-Sandbox-Schlüssel verwenden; für echte Zahlungen in Produktion einen Live-Schlüssel verwenden.

Den Schlüssel NIEMALS in eine Datei oder in einen Chat schreiben.

Produkte und Marken (neu):
- Alles wird im Admin-Bereich (`/#admin`) verwaltet: Produkte hochladen, bearbeiten, löschen und Marken umbenennen oder mit neuem Bild versehen.
- Alles wird serverseitig in Netlify Blobs gespeichert. Änderungen sind sofort für alle Kunden sichtbar, und jedes dort angelegte Produkt ist auch kaufbar. Ein Export oder erneutes Hochladen von `produkte.json` ist nicht mehr nötig. Die Datei dient nur als Startbestand beim allerersten Aufruf.
- Der Server nimmt Preise und Größen immer aus diesem Katalog, nie vom Browser.
- Produkte, die früher nur lokal im Browser lagen, erscheinen im Admin-Bereich mit dem Button "In den Shop übernehmen" (nur auf dem Gerät, auf dem sie angelegt wurden).
- Das Admin-Passwort bleibt wie bisher. Zum Ändern in Netlify die Umgebungsvariable `ADMIN_PW_HASH` setzen (PBKDF2-SHA256, 200000 Runden, Salt `36764b32c05340f6553b26949423430e`, hex).
- Mindestpreis pro Produkt: 0,50 € (Stripe-Minimum).

Zahlungsarten (neu):
- Der Checkout nutzt die "dynamischen Zahlungsmethoden" von Stripe. Welche Zahlarten Kunden wirklich sehen, stellst du im Stripe-Dashboard unter Einstellungen > Zahlungsmethoden ein (Karten, Apple Pay, Google Pay, PayPal, Klarna, SEPA-Lastschrift, Link, Revolut Pay, EPS). Manche davon musst du dort erst aktivieren oder freischalten lassen (zum Beispiel PayPal und Klarna).
- Die Seite zeigt die Zahlarten im Footer, im Warenkorb und auf jeder Produktseite. Die Funktion `/api/zahlarten` fragt dafür bei Stripe nach, welche Zahlarten in deinem Konto aktiv sind, und zeigt nur diese. Ist keine Abfrage möglich (zum Beispiel ohne Schlüssel oder in der lokalen Vorschau), erscheint eine Standardauswahl.

Die Logos der Zahlarten stammen aus einer MIT-lizenzierten Sammlung (siehe LOGOS-LIZENZ.txt). Das Logo von "Link" ist nicht enthalten, dafür zeigt die Seite einen Text. Das offizielle Link-Logo findest du bei Stripe.

Seriöser Look, Rechtliches und Schriften (neu):
- Alle Firmenangaben stehen zentral oben im Skript in der Konstante `FIRMA` in `index.html` (Name, Adresse, E-Mail, Telefon, Geschäftsführer, Register, USt-IdNr.). Sie gelten für Footer, Impressum, Kontakt, Rechtsseiten und den Kassenbon. Bitte hier die echten Daten eintragen, vor allem die E-Mail-Adresse.
- Neue Seiten: AGB, Datenschutz, Widerrufsbelehrung (mit Muster-Widerrufsformular), FAQ, Kontakt. Das sind Mustertexte. Lass sie vor dem Livegang von einem Anwalt oder einer Rechtsschutz-Dienstleistung (zum Beispiel IT-Recht-Kanzlei) prüfen und an euer Geschäft anpassen.
- Im Warenkorb muss man jetzt AGB und Widerrufsbelehrung akzeptieren. Der Button heißt „Zahlungspflichtig bestellen“. Im Stripe-Checkout steht ein entsprechender Hinweis. Bitte hinterlege in Stripe unter Einstellungen > Öffentliche Angaben außerdem deine Links zu AGB und Datenschutz.
- Lieferung in die Schweiz: Prüfe mit deinem Steuerberater die Umsatzsteuer und Zollfragen. Wenn du das nicht möchtest, entferne 'CH' in `netlify/functions/checkout.mjs` und im Text der Seite.
- Die Schriftarten liegen jetzt im Ordner `fonts/` und werden von deinem eigenen Server ausgeliefert, nicht mehr von Google. Das ist datenschutzfreundlicher. Lizenz: SIL Open Font License (siehe `fonts/LIZENZ.txt`).
- Den Link zur Verwaltung gibt es jetzt nur noch klein im Footer. Er ist weiter passwortgeschützt.

Einkaufserlebnis (neu, bewusst ohne Druck):
- Beim Hinzufügen fliegt das Produktbild in den Warenkorb, ein kleiner Mini-Warenkorb zeigt den echten Fortschritt bis zum kostenlosen Versand (ab 150 €). Beim Überschreiten gibt es Konfetti.
- Merkliste mit Herz auf Karten und Produktseiten (nur im Browser gespeichert), „Zuletzt angesehen“ und eine animierte Bestellbestätigung.
- Es gibt keine erfundenen Countdowns, keine falsche Knappheit und keine versteckten Tricks. Das ist Absicht und schützt vor Abmahnungen.
