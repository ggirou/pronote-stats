---
name: pronote-api
description: Analyze the observed Pronote appelfonction API format and maintain consultation calls in the local console extractor.
---

# Pronote API notes

Use this skill when changing Pronote request handling in the console extractor or analyzing the supplied PageEmploiDuTemps API exchange.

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

The user reported that an earlier script disconnected their Pronote session. The exact server-side cause is not established. Keep live consultations opt-in, same-origin, read-only, and sequential. Do not call login/authentication operations, repeat initialization calls, run multiple requests concurrently, or assume a live request cannot affect the session. Never send live requests unless the user explicitly asks for them in the current turn.

The local extractor invokes the application consultation classes only after the user explicitly calls its exported function. Keep its three consultations sequential, and do not generate, persist, or silently reuse request values. Do not add a retry loop.

## Data handling

Session IDs, no values, resource identifiers, names, and returned course payloads are account data. Keep real values out of committed examples and logs. Use placeholders in documentation. Do not read, print, or export cookies. The current-page cookies are sent by the browser's credentials: same-origin behavior.

The request/response format above is based on one user-provided successful exchange, not a stable public contract. Preserve unknown fields and report unsupported response shapes instead of silently normalizing them away.
