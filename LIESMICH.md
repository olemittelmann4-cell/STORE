# Maison Aurelle – Netlify (kostenlos, kommerziell erlaubt)

1. Das vollständige Projekt mit der vorhandenen Ordnerstruktur in ein GitHub-Repository hochladen. `netlify.toml` gehört ins Stammverzeichnis des Repositorys.
2. Auf netlify.com: "Add new project" -> "Import an existing project" -> GitHub -> Repository wählen -> "Deploy".
3. Alle Zahlungen laufen über `/api/checkout`. Die Netlify-Funktion liest `STRIPE_SECRET_KEY` ausschließlich serverseitig.
4. Für Testzahlungen im Deploy Preview einen Stripe-Sandbox-Schlüssel verwenden; für echte Zahlungen in Produktion einen Live-Schlüssel verwenden.

Den Schlüssel NIEMALS in eine Datei oder in einen Chat schreiben.

Produkte: Im Admin-Bereich (Passwort sicher aufbewahren) hochladen, dann "produkte.json exportieren", die Datei `maison-aurelle-netlify/produkte.json` ersetzen und neu hochladen.
Der Server nimmt Preise nur aus der mit der Funktion veröffentlichten `produkte.json`, nie vom Browser.
