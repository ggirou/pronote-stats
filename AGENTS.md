# Instructions du dépôt

## API Pronote

La référence locale du protocole observé est le skill pronote-api dans skills/pronote-api/SKILL.md. Lire ce fichier avant de modifier les appels Pronote.

Pour un diagnostic, utiliser la fonction explicite window.testPronoteWeek dans pronote-extract.js. Elle doit rester opt-in et envoyer une seule requête PageEmploiDuTemps à la fois. Ne pas lancer automatiquement des appels d'initialisation, des appels parallèles ou des appels de connexion : l'utilisateur a signalé que l'ancien script multi-requêtes le déconnectait.

Ne pas enregistrer dans le dépôt les identifiants réels de session, les identifiants de ressource ou les réponses scolaires personnelles. Ne pas lire ni exporter les cookies.

## Period extractor
- Read skills/pronote-console-extractor/SKILL.md and references/reverse-engineering.md before editing pronote-extracteur-console.js.
- pronote-extract.js remains the manual single-request diagnostic. pronote-extracteur-console.js is the three-request sequential extractor; it defines window.extractPronoteData without invoking it on load.
- Do not send requests to the real Pronote account unless the user explicitly asks in the current turn. No parallel requests, initialization/authentication calls, retries, or reuse of a no value.
- Exports contain personal school data. Do not add them to the repo, examples, shared logs, or notes.
## Local dashboard
- The console extractor only collects raw Pronote responses and school-calendar data. Statistics belong in dashboard.js.
- Keep dashboard.html, dashboard.css, and dashboard.js dependency-free and usable from a local file; do not add network calls.
- The dashboard must load a user-selected JSON locally, never read cookies or write extracted school data into the repository.
- Read skills/pronote-console-extractor/SKILL.md before changing the extraction/dashboard data contract.