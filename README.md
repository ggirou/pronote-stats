# Pronote : extraction et tableau de bord local

Ce dépôt contient un extracteur manuel de données Pronote et un tableau de bord autonome. L’extracteur télécharge les réponses brutes au format JSON ; le tableau de bord les analyse localement dans le navigateur.

## Utilisation

1. Démarrez le serveur local depuis le dossier du projet : `bash serve-dashboard.sh` (Bash), puis ouvrez `http://127.0.0.1:8000`. Sans Bash, exécutez `python3 -m http.server --bind 127.0.0.1 8000` dans ce dossier.
2. Faites glisser le lien « Exporter l’année scolaire » dans la barre des favoris.
3. Connectez-vous à Pronote, puis cliquez sur ce favori. L’extracteur prend les dates de début et de fin de l’année scolaire indiquées par Pronote, sans demander de dates.
4. Les consultations de l’emploi du temps, des remplacements et du cahier de texte se font successivement. Un export JSON est téléchargé; le calendrier scolaire est inclus s’il est disponible.
5. Revenez au tableau de bord et choisissez le JSON téléchargé. Le panneau d’aide du tableau de bord illustre les étapes.

Le dashboard charge ses modules ES locaux et `pronote-extracteur-console.js` depuis le même dossier et construit le favori à partir de la fonction chargée, sans copie encodée du script. Ouvrez-le via le serveur HTTP local; le double-clic `file://` ne charge pas les modules ES. Le favori est utilisable seulement sur Pronote authentifié. Son clic démarre l’extraction annuelle. Pour un lancement manuel, collez le script dans la console développeur de Pronote; il démarre aussi directement.

Sur ordinateur, faites glisser le lien vers les favoris ou utilisez le clic droit pour l’ajouter. Sur iPhone/iPad, créez un favori puis modifiez son adresse avec le code copié depuis le panneau d’aide. L’exécution de bookmarklets sur Android dépend du navigateur et peut être bloquée.

## Hébergement GitHub Pages

`index.html` et ses fichiers CSS/JavaScript sont à la racine du dépôt. Pour publier le dashboard, configurez GitHub Pages sur la branche souhaitée et le dossier `/ (root)`. L’export Pronote reste sélectionné et analysé localement dans le navigateur.

## Tableau de bord

Le tableau de bord ne dépend d’aucune bibliothèque et n’envoie pas de données sur Internet. Il accepte les extractions au format `rawResponses`.

- Le filtre de programme affiche par défaut les matières officielles du référentiel de 6e défini dans le projet. Il peut aussi afficher les matières hors programme ou toutes les matières. Les variantes de libellés, dont `ENS. MORAL & CIVIQUE` (EMC), sont regroupées dans les statistiques.
- La période, les matières, le statut EDT et la recherche mettent à jour les tableaux et les indicateurs concernés. Les filtres de matière et de statut acceptent plusieurs choix.
- Les colonnes des tableaux permettent le tri. Le tableau des devoirs affiche l’échéance, la matière, le devoir, la date d’attribution et le délai.
- Le graphique des devoirs bascule entre une répartition par jour d’échéance et par matière.
- Les heures EDT, la référence théorique et les heures annulées sont affichées séparément. Les cours assurés par une autre matière sont repérés comme rattrapages.

La référence théorique est définie dans `dashboard-data.js` et calculée dans `dashboard-render.js` à partir des horaires hebdomadaires de 6e fournis par l’utilisateur. Elle est calculée sur les semaines complètes de lundi à vendredi, hors vacances scolaires. Le calcul des jours fériés utilise les jours habituels de la semaine et l’alternance des cycles lorsqu’elle peut être déduite des données.

## Développement et données

Lancez `bash serve-dashboard.sh` (port 8000; personnalisez avec `PORT=8080 bash serve-dashboard.sh`) ou, sans Bash, `python3 -m http.server --bind 127.0.0.1 8000`.

- L’extracteur collecte les réponses Pronote ; les transformations et statistiques appartiennent au tableau de bord.
- L’extracteur n’envoie ses trois consultations qu’après invocation explicite et les exécute séquentiellement.
- Les exports contiennent des données scolaires personnelles. Gardez-les localement et ne les ajoutez pas au dépôt, aux exemples ou aux journaux partagés.
- N’enregistrez pas d’identifiants de session, de valeurs de requête, d’identifiants de ressource ou de cookies. Ne lisez ni n’exportez les cookies.
- L’extraction et le tableau de bord doivent rester utilisables sans dépendance distante. Le tableau de bord lit seulement le JSON que l’utilisateur sélectionne.

Pour les détails du protocole observé, consultez `skills/pronote-api/SKILL.md` et `references/reverse-engineering.md`. Pour modifier l’extracteur, le format d’export ou les calculs du tableau de bord, consultez `skills/pronote-console-extractor/SKILL.md`.
