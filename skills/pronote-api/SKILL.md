---
name: pronote-api
description: Work with the authenticated Pronote appelfonction API using the request and response format supplied for this repository.
---

# Pronote API notes

Use this skill when changing the console diagnostic or analyzing the supplied Pronote PageEmploiDuTemps API exchange.

## Observed request shape

The user supplied a successful same-origin POST to:

    /pronote/appelfonction/{spaceId}/{sessionId}/{no}

Its JSON body has session, no, id, and dataSec. For a timetable request:

- id is PageEmploiDuTemps.
- dataSec.Signature contains membre with resource N and G, plus onglet: 16.
- dataSec.data contains ressource and Ressource (the same {N,G,L} resource), numeroSemaine and NumeroSemaine, and timetable flags such as avecAbsencesRessource, avecDisponibilites, and avecInfosPrefsGrille.
- The request's no is a 32-character hexadecimal value and is repeated in the URL and body. A successful response may return a different no.

The response envelope uses id, session, no, and dataSec. The timetable is at dataSec.data.ListeCours. Each course may contain DateDuCours.V, duree, Statut, estAnnule, ListeContenus.V, and AvecTafPublie; some entries also have cahierDeTextes. Preserve the raw response when users want offline analysis instead of assuming every optional field exists.

## Session safety

The user reported that the earlier script disconnected their Pronote session. The exact server-side cause is not established. Keep diagnostics opt-in, same-origin, read-only, sequential, and limited to the requested call. Do not call login/authentication operations, repeat initialization calls, run multiple requests concurrently, or assume a test cannot affect the live session. Never test against the live account unless the user explicitly asks for a live test.

pronote-extract.js defines window.testPronoteWeek but does not invoke it. It makes one PageEmploiDuTemps POST only when called, does not navigate the UI, requires a fresh 32-character hexadecimal no from Pronote, and returns both a success summary and raw response. Do not generate or silently reuse a no, and do not add a retry loop.

## Data handling

Session IDs, no values, resource identifiers, names, and returned course payloads are account data. Keep real values out of committed examples and logs. Use placeholders in documentation. Do not read, print, or export cookies. The current-page cookies are sent by the browser's credentials: same-origin behavior.

The request/response format above is based on one user-provided successful exchange, not a stable public contract. Preserve unknown fields and report unsupported response shapes instead of silently normalizing them away.
