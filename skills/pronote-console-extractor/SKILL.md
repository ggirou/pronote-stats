---
name: pronote-console-extractor
description: Maintain the Pronote console extractor for timetable, replacements, and homework.
---

# Pronote console extractor

## Files and distinction
- pronote-extracteur-console.js defines window.extractPronoteData without making a request when loaded. After pasting in the authenticated Pronote tab console, the user invokes it explicitly.
- pronote-extract.js is a separate diagnostic limited to one PageEmploiDuTemps request based on an API exchange supplied by the user. Do not replace it with the extractor.

## Observed application flows
- The authenticated page exposes require, GParametres, GEtatUtilisateur, and IE.Cycles.
- Available modules: objetrequetepageemploidutemps.js, objetrequetepagecahierdetexte.js, and @scolys/espace/script/requete/ObjetRequetePageRemplacements.js.
- Use these existing consultation classes; do not construct authentication markers.
- Timetable: ObjetRequetePageEmploiDuTemps.lancerRequete({dateDebut,dateFin,estEDTAnnuel:false}), with Pronote dates {_T:7,V:"DD/MM/YYYY"}. Raw response ListeCours is an array; parsed listeCours.ListeElements has deserialized courses. duree is in half-hour slots.
- Replacements: lancerRequete(119, undefined, domain) selects table mode. Success callback has three arguments: uncovered duration, replaced duration, and event list. Events include date, times, subject, and ListeRemplacements.
- Homework: ObjetRequetePageCahierDeTexte.lancerRequete({date:null,domaine,eleve:GEtatUtilisateur.Identification,ressource:null,estRequeteRP:false,sansRequeteRP:true}). Parsed result has listeTAF; PourLe is due date and DonneLe is assigned date.
- Create a cycle domain with new GEtatUtilisateur.DomaineSelectionne.constructor(), then setValeur(true,startCycle,endCycle). IE.Cycles.cycleDeLaDate(date) returns cycle number.
- GParametres.listeJoursFeries.ListeElements has labels and date ranges. Exclude vacation labels; normalize ISO timestamps into local dates before comparisons.
- with options avecRefreshHTML:false and sansBlocageInterface:true, observed requests do not refresh/block the UI. Extractor calls are sequential.

## Calculation contract
- Filter homework inclusively by PourLe; retain DonneLe for calendar-day delays.
- Compare theoretical hours only for complete Monday-Friday weeks fully in range and not overlapping school vacation.
- Ignore vacation date ranges when identifying holidays. Estimate a holiday affected schedule from the same weekday and same cycle parity around that date. Cycle parity handles lessons alternating every other week. Include reference dates and confidence; do not invent hours if data is insufficient.
- User-provided grade 6 weekly baseline: French 4.5 h, Math 4.5 h, History-Geography-EMC 3 h, LV1 4 h, Visual arts 1 h, Music 1 h, PE 4 h, Biology 1.5 h, Physics-Chemistry 1.5 h. Total 25 h. Count Devoirs faits as actual hours only.
- Absence/cancellation and replacement are distinct. Preserve replacement raw events; precise linkage to lessons may depend on Pronote schema drift. Timetable hours do not prove attendance.

## Safety and maintenance
- Pronote schema is private and may change. Preserve unknown JSON fields and report unsupported response shapes clearly.
- Do not record cookies, tokens, session no values, resource IDs, or real school data in notes/logs.
- JSON exports contain personal school data: do not commit them or send them to external services.
- A previous multi-request script was followed by a logout; cause is unknown. Require explicit user authorization in the current turn before any live test. Never test automatically on load.