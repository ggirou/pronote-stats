# Pronote reverse engineering notes

## Observed session
The authenticated Firefox tab exposed the application modules listed in skills/pronote-console-extractor/SKILL.md. Test requests confirmed the response and callback shapes documented there. Account-specific course/task counts and records are intentionally not retained here because they are personal school data.

## Behaviors and pitfalls
- Annual timetable mode did not guarantee the full school year; prefer explicit dateDebut and dateFin.
- Timetable response includes raw array ListeCours and interpreted list listeCours. Parsed lessons expose subject, date, place, duration, and estAnnule.
- An absent/cancelled timetable entry alone does not say whether a lesson was covered; the Replacements page has an event and its replacement list.
- Replacements genreOnglet=119 is table mode for a cycle domain. Grid mode 118 expects a week number and does not behave the same way with a domain.
- Homework domain filters due dates, not assigned dates. Filter locally on PourLe and retain DonneLe for delay calculations.
- GParametres.listeJoursFeries also contains entries named Vacances. Exclude those ranges before identifying holidays and skip weeks overlapping vacation.
- Pronote timestamps can be ISO UTC; convert to local dates before weekday/date comparisons.
- Timetable may alternate weekly. Compare same weekday and same cycle parity around a holiday; expose reference dates and flag small samples.

## Baseline
Compare only complete Monday-Friday weeks fully in range and outside vacation. Grade 6 baseline is 25 h/week. The user-provided per-subject split is in the skill. Subtract holiday-affected hours by subject only for a holiday inside a compared week.

## Project artifacts
- pronote-extract.js: separate manual one-request diagnostic using the raw exchange supplied by the user.
- pronote-extracteur-console.js: period extractor using application request classes; explicit call await window.extractPronoteData(); local JSON export.
- skills/pronote-api/SKILL.md: supplied raw exchange format and precautions.
- skills/pronote-console-extractor/SKILL.md: extractor contract and maintenance rules.

Existing examples are not reproduced here. Review for real session values before sharing or committing them.