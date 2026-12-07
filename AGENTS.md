# Instructions du dépôt

## Pronote API and extractor
- Read skills/pronote-api/SKILL.md before changing Pronote request handling. Read skills/pronote-console-extractor/SKILL.md and references/reverse-engineering.md before editing pronote-extracteur-console.js or its export format.
- pronote-extracteur-console.js defines window.extractPronoteData but does not invoke it when loaded. It performs the timetable, replacements, and homework consultations sequentially after explicit invocation.
- Never send requests to a real Pronote account unless the user explicitly asks in the current turn. Do not add automatic requests, parallel requests, retries, or login/authentication calls.
- Never store real session identifiers, request values, resource identifiers, cookies, or personal school exports in the repository. Do not read or export cookies.
## Local dashboard
- The console extractor only collects raw Pronote responses and school-calendar data. Statistics belong in dashboard.js.
- Keep dashboard.html, dashboard.css, and dashboard.js dependency-free and usable from a local file; do not add network calls.
- The dashboard must load a user-selected JSON locally, never read cookies or write extracted school data into the repository.
- Read skills/pronote-console-extractor/SKILL.md before changing the extraction/dashboard data contract.
- The default program filter shows the project's user-provided Grade 6 official-subject reference; preserve support for official, out-of-program, and all-subject views.
