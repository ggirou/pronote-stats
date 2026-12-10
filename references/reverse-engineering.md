# Pronote reverse engineering notes

## Observed request classes
The authenticated Firefox page exposes require, GParametres, GEtatUtilisateur, and IE.Cycles. The supported extraction path uses application consultation classes rather than hand-built authentication payloads.
- Timetable: ObjetRequetePageEmploiDuTemps; explicit dateDebut/dateFin use typed date values {_T:7,V:"DD/MM/YYYY"}. Raw ListeCours is an array. Parsed listeCours contains deserialized objects. Each duree unit represents a 30-minute slot.
- Replacements: ObjetRequetePageRemplacements with table tab 119 and a TypeDomaine. Its callback supplies uncovered hours, covered hours, and an event list; event fields include date, times, duration, subject, professors, and replacement list.
- Homework: ObjetRequetePageCahierDeTexte with a cycle domain. Response list is ListeTravauxAFaire. Due date is PourLe and assigned date is DonneLe.
- Cycles: create TypeDomaine via GEtatUtilisateur.DomaineSelectionne.constructor(), mark an inclusive cycle range with setValeur, and derive cycles with IE.Cycles.cycleDeLaDate.
- Calendar: GParametres.listeJoursFeries.ListeElements has labels and date spans, including vacation periods. Convert ISO timestamps to local dates. Exclude vacation spans from holiday calculations.

## Data and analysis
- The extractor takes inclusive dates from the full school-year boundaries supplied by Pronote, requests EDT context up to six weeks around that year, queries replacements/homework by cycles, then exports the three unfiltered response payloads and calendar as JSON. Context weeks support alternating-week holiday analysis.
- Statistics now belong only in the local dashboard. It filters raw records by the selected dates and uses complete Monday-Friday weeks outside vacation for the theoretical baseline.
- Holiday impact is based on the normal timetable for the same weekday and cycle parity; the dashboard shows the example dates and confidence.
- The dashboard supports the new rawResponses format and previous donneesBrutes exports. It displays KPI cards and charts first, followed by filterable course, homework, and replacement tables.

## User-selected reference
Grade 6 benchmark per full school week: French 4.5 h; Math 4.5 h; History-Geography-EMC 3 h; LV1 4 h; visual arts 1 h; music 1 h; PE 4 h; Biology 1.5 h; Physics-Chemistry 1.5 h. Total 25 h. Devoirs faits is counted as actual hours only. These subject allocations are user-provided; the official curriculum aggregates the two science subjects.

## Safety
A previous multi-request script was followed by a logout, cause unknown. Keep all calls sequential and opt-in. Do not test against the live session without explicit authorization in the current turn. Do not store account-specific counts, records, credentials, cookies, session no values, resource IDs, or downloaded JSON in repository notes.
