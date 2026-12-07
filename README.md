# Pronote : extraction et tableau de bord local

Ce dépôt contient un extracteur manuel de données Pronote et un tableau de bord autonome. L’extracteur télécharge les réponses brutes au format JSON ; le tableau de bord les analyse localement dans le navigateur.

## Utilisation

1. Connectez-vous à Pronote et ouvrez sa page dans Firefox.
2. Ouvrez la console développeur, collez le contenu de `pronote-extracteur-console.js`, puis exécutez explicitement `await window.extractPronoteData()`.
3. Saisissez les dates de début et de fin incluses. L’extracteur consulte successivement l’emploi du temps, les remplacements et le cahier de texte, puis télécharge un export JSON. Le calendrier scolaire est inclus s’il est disponible dans la page Pronote.
4. Ouvrez `dashboard.html` dans Firefox et choisissez le JSON téléchargé.

Le chargement de l’extracteur ne lance aucune requête. Seul l’appel explicite à `window.extractPronoteData()` démarre l’extraction.

## Tableau de bord

Le tableau de bord ne dépend d’aucune bibliothèque et n’envoie pas de données sur Internet. Il accepte le format actuel `rawResponses` ainsi que l’ancien format `donneesBrutes`.

- Le filtre de programme affiche par défaut les matières officielles du référentiel de 6e défini dans le projet. Il peut aussi afficher les matières hors programme ou toutes les matières. Les variantes de libellés, dont `ENS. MORAL & CIVIQUE` (EMC), sont regroupées dans les statistiques.
- La période, les matières, le statut EDT et la recherche mettent à jour les tableaux et les indicateurs concernés. Les filtres de matière et de statut acceptent plusieurs choix.
- Les colonnes des tableaux permettent le tri. Le tableau des devoirs affiche l’échéance, la matière, le devoir, la date d’attribution et le délai.
- Le graphique des devoirs bascule entre une répartition par jour d’échéance et par matière.
- Les heures EDT, la référence théorique et les heures annulées sont affichées séparément. Les cours assurés par une autre matière sont repérés comme rattrapages.

La référence théorique est définie dans `dashboard.js` à partir des horaires hebdomadaires de 6e fournis par l’utilisateur. Elle est calculée sur les semaines complètes de lundi à vendredi, hors vacances scolaires. Le calcul des jours fériés utilise les jours habituels de la semaine et l’alternance des cycles lorsqu’elle peut être déduite des données.

## Développement et données

- L’extracteur collecte les réponses Pronote ; les transformations et statistiques appartiennent au tableau de bord.
- L’extracteur n’envoie ses trois consultations qu’après invocation explicite et les exécute séquentiellement.
- Les exports contiennent des données scolaires personnelles. Gardez-les localement et ne les ajoutez pas au dépôt, aux exemples ou aux journaux partagés.
- N’enregistrez pas d’identifiants de session, de valeurs de requête, d’identifiants de ressource ou de cookies. Ne lisez ni n’exportez les cookies.
- L’extraction et le tableau de bord doivent rester utilisables sans dépendance distante. Le tableau de bord lit seulement le JSON que l’utilisateur sélectionne.

Pour les détails du protocole observé, consultez `skills/pronote-api/SKILL.md` et `references/reverse-engineering.md`. Pour modifier l’extracteur, le format d’export ou les calculs du tableau de bord, consultez `skills/pronote-console-extractor/SKILL.md`.
