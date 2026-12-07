---
name: pronote-console-extractor
description: Maintain the raw Pronote console extractor and its local statistics dashboard.
---

# Pronote extractor and local dashboard

## Architecture
- pronote-extracteur-console.js is pasted into the authenticated Pronote tab. It defines window.extractPronoteData without calling it; invocation is explicit: await window.extractPronoteData().
- The extractor makes three consultation requests sequentially and downloads a JSON containing request metadata, raw timetable/replacement/homework responses, and the school-calendar payload. It does not filter records or calculate statistics.
- dashboard.html, dashboard.css, and dashboard.js form a dependency-free local dashboard. The user opens dashboard.html and selects the downloaded JSON. All calculations run in the page; no data is sent to a server.
- dashboard.js accepts the current raw-extraction schema and the earlier schema with donneesBrutes arrays. Keep compatibility when practical.
- pronote-extract.js remains a separate opt-in diagnostic limited to one PageEmploiDuTemps request. Do not mix it with the extractor.

## Observed application flows
- The authenticated page exposes require, GParametres, GEtatUtilisateur, and IE.Cycles.
- Modules: objetrequetepageemploidutemps.js, objetrequetepagecahierdetexte.js, and @scolys/espace/script/requete/ObjetRequetePageRemplacements.js.
- Use application consultation classes; do not construct authentication markers.
- Timetable query: ObjetRequetePageEmploiDuTemps.lancerRequete({dateDebut,dateFin,estEDTAnnuel:false}), dates {_T:7,V:"DD/MM/YYYY"}. Raw response ListeCours is an array; parsed listeCours.ListeElements has deserialized courses. duree is in half-hour slots.
- Replacements: lancerRequete(119, undefined, domain) is table mode. Success callback supplies uncovered duration, replaced duration, and events. Events include date, times, subject, and ListeRemplacements.
- Homework: ObjetRequetePageCahierDeTexte.lancerRequete({date:null,domaine,eleve:GEtatUtilisateur.Identification,ressource:null,estRequeteRP:false,sansRequeteRP:true}). Raw response contains ListeTravauxAFaire; PourLe is due date and DonneLe is assigned date.
- Create a cycle domain with new GEtatUtilisateur.DomaineSelectionne.constructor(), then setValeur(true,startCycle,endCycle). IE.Cycles.cycleDeLaDate(date) returns cycle number.
- GParametres.listeJoursFeries.ListeElements contains calendar labels and date ranges. Vacation entries are included and must not be interpreted as holidays.

## Dashboard calculations and behavior
- Filter homework inclusively by PourLe; retain DonneLe for calendar-day delay analysis.
- Compare theoretical hours only for complete Monday-Friday weeks fully in range and not overlapping vacations.
- Ignore vacation ranges when identifying weekday holiday closures. Estimate affected lessons from the same weekday and same cycle parity; parity handles every-other-week classes. Show reference dates and confidence rather than inventing missing hours.
- Grade 6 weekly baseline supplied by the user: French 4.5 h, Math 4.5 h, History-Geography-EMC 3 h, LV1 4 h, Visual arts 1 h, Music 1 h, PE 4 h, Biology 1.5 h, Physics-Chemistry 1.5 h. Total 25 h. Count Devoirs faits as actual hours only.
- Absence/cancellation and replacement are distinct. EDT hours are scheduled hours, not proof of attendance.
- Dashboard date, subject, and text filters must affect relevant summaries/tables. Tables should show a concise set of useful fields while raw source JSON remains unchanged.

## Data handling and live tests
- Preserve unknown response fields in the raw export. Remove only app-internal non-JSON structures and authentication secrets required to serialize safely.
- Session IDs, no values, resource IDs, cookies, names, and school data are sensitive. Do not store actual exports or live response payloads in the repository.
- An older multi-request script was followed by logout (cause unknown). Requests must remain sequential and opt-in. Never run a live account test unless the user explicitly asks in the current turn; no automatic test on load, no parallel calls, no retries.