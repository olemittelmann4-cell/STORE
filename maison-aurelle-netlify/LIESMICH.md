# Maison Aurelle – Netlify (kostenlos, kommerziell erlaubt)

1. Dieses Projekt in ein GitHub-Repository hochladen (auf github.com: "New repository" -> "uploading an existing file" -> alle Dateien hineinziehen -> "Commit").
2. Auf netlify.com: "Add new project" -> "Import an existing project" -> GitHub -> Repository wählen -> "Deploy".
3. In Netlify: Site configuration -> Environment variables -> "Add a variable":
   - Key: STRIPE_SECRET_KEY
   - Value: dein Stripe-Schlüssel (sk_test_... zum Testen, sk_live_... live)
   Danach: Deploys -> "Trigger deploy" -> "Deploy site".
4. Testen mit der Karte 4242 4242 4242 4242.

Den Schlüssel NIEMALS in eine Datei oder in einen Chat schreiben.

Produkte: Im Admin-Bereich (Passwort sicher aufbewahren) hochladen, dann "produkte.json exportieren", die Datei im Projekt ersetzen und neu hochladen.
Der Server nimmt Preise nur aus produkte.json, nie vom Browser.
