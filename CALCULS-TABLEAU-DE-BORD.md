# Calculs du tableau de bord

Ce document décrit les critères appliqués localement par `dashboard-data.js`, `dashboard-calculations.js` et `dashboard.js`. Le fichier JSON sélectionné reste lu dans le navigateur; les calculs ci-dessous ne modifient ni n'enregistrent l'export.

## Matières et cours AP

Les libellés sont nettoyés (espaces et entités HTML) puis normalisés sans tenir compte des accents pour les comparaisons. Les cours d'AP sont regroupés avec la matière correspondante : AP SVT → SVT, AP Maths → Mathématiques, AP Français → Français et AP H&G → Histoire-Géographie-EMC. Les filtres de matière suivent ce même regroupement.

## Heures EDT, annulations et remplacements

- La durée d'un cours EDT est calculée à partir de `duree` en créneaux d'une demi-heure (`duree / 2`). Si ce champ numérique manque, le tableau de bord essaie de lire `Duree` (par exemple `1h00`).
- Les heures assurées additionnent les durées des cours EDT qui ne sont pas marqués annulés. Elles désignent les cours programmés comme assurés dans Pronote; elles ne prouvent pas qu'un cours a été suivi.
- Une séance est considérée annulée si `estAnnule`/`annule` est vrai, ou si son statut signale une annulation ou un professeur/personnel absent. Si un cours annulé et un cours assuré ont la même date et le même `place`, l'annulation est traitée comme un doublon, même si les matières ou les salles diffèrent. Si `place` n'est pas disponible, un chevauchement horaire (horaires locaux calculés depuis `DateDuCours` et durée) n'est retenu que pour la même matière. Le cours assuré reste compté. Cette règle couvre notamment le 23/09/2026 en Mathématiques et le 25/09/2026 : l'AP Maths annulé partage respectivement son créneau avec un cours de Mathématiques assuré puis avec un cours assuré de Compétences psycho-sociales.
- Les heures de remplacement sont calculées depuis les cours de l'EDT dont le statut commence par « Remplacement », « Remplacé » ou « Rattrapage » après normalisation. Leur durée est comptée une seule fois dans la matière du cours, avec les alias AP regroupés. Les statuts « Planifié », « Changement de salle », « Report » et les absences ne déclenchent pas ce calcul.
- Le total des heures replanifiées est la somme de ces cours; le détail par matière additionne leurs durées. Les deux valeurs sont filtrées selon la période, le programme, la matière, le statut EDT et la recherche en cours.
- Les heures non assurées par matière sont `max(0, heures annulées - heures replanifiées)`. Le total des heures non assurées additionne ces résultats par matière, sans compenser les annulations d'une matière par les replanifications d'une autre.
- Dans la barre par matière, la référence est affichée au-dessus des heures assurées. Les heures assurées forment le premier segment; la part replanifiée est hachurée à l'intérieur. Le segment non assuré vaut `max(0, heures annulées - heures replanifiées)`. Le survol des segments indique les heures et, pour les non assurées, le calcul détaillé.
- Les événements de la page Remplacements mesurent autre chose : « assuré/remplacé » si `ListeRemplacements` contient une personne, « non assuré » sinon. Cette liste décrit le remplacement de l'enseignant et ne suffit pas à classer un cours comme rattrapage. Seuls un indicateur explicite de rattrapage ou un statut de rattrapage dans cet événement marque l'événement lui-même comme rattrapage.
- Le total des heures assurées ouvre le tableau Cours avec les statuts des cours non annulés. Le nombre d'heures assurées par matière fait de même avec le filtre de matière; le nom d'une matière ouvre tous ses cours sans filtre de statut.
- Les chiffres d'heures replanifiées dans le graphique par matière et dans la synthèse totale sont des liens. Ils ouvrent le tableau Cours avec le statut EDT de remplacement; le lien par matière ajoute le filtre de matière.

## Référence théorique et semaines

- La référence hebdomadaire de 25 h vient du programme de 6e fourni pour ce projet : Français 4,5 h; Mathématiques 4,5 h; Histoire-Géographie-EMC 3 h; LV1 4 h; Arts plastiques 1 h; Musique 1 h; EPS 4 h; SVT 1,5 h; Physique-Chimie 1,5 h.
- Une semaine est comptée si au moins un jour du lundi au vendredi chevauche la période sélectionnée. Toute semaine de vacances qui recoupe un jour ouvré de cette semaine est exclue.
- La référence par matière est le volume hebdomadaire multiplié par le nombre de semaines touchées hors vacances.
- Les jours fériés/fermetures en semaine peuvent réduire cette référence. Le tableau de bord cherche des cours comparables le même jour de la semaine et la même parité de semaine ISO, à moins de 42 jours et hors vacances/jours déjà fermés. Une matière est retenue si elle revient sur la majorité des dates de référence; l'impact est déduit sans descendre sous zéro. Le nombre de dates de comparaison et leur liste servent à indiquer le niveau de confiance.

## Devoirs et délais

- La période filtre les devoirs inclusivement selon leur date d'échéance (`PourLe`). La date d'attribution (`DonneLe`) sert au délai et au jour de la semaine.
- Le délai est le nombre de jours calendaires `PourLe - DonneLe`. Il peut être négatif, nul ou inconnu.
- Le délai moyen est la moyenne des délais connus après les filtres actifs.
- Le graphique « Délais par matière » répartit les devoirs par délai : avant attribution, même jour, 1 jour, 2–3 jours, 4–7 jours, plus de 7 jours et inconnu. Chaque barre est une répartition au sein de la matière.
- « Donnés la veille pour le lendemain » comprend les devoirs avec exactement un jour calendaire entre attribution et échéance. Le tableau croisé compte ces devoirs par jour de la semaine de la date d'attribution et par matière.
- Le graphique existant des devoirs peut aussi compter les échéances par jour de semaine ou par matière.

## Filtres et valeur par défaut

Les résumés et graphiques concernés respectent les dates, le programme (officiel/hors programme/toutes matières), les matières, les statuts EDT et la recherche. À l'ouverture d'un export et à la réinitialisation des filtres, la date de fin est le vendredi le plus récent (aujourd'hui si nous sommes vendredi); la date de début reste celle de l'export.
