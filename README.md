# Test API Pronote

Le fichier pronote-extract.js installe une fonction de diagnostic et ne lance aucun appel automatiquement. Dans la console de l'onglet Pronote déjà connecté :

    const freshNo = "REMPLACER_PAR_LE_NO_HEXADECIMAL_FRAIS_DE_LA_DERNIERE_REPONSE";
    await window.testPronoteWeek({
      spaceId: 2,
      sessionId: 1234567,
      week: 15,
      no: freshNo,
      resource: { N: "IDENTIFIANT_RESSOURCE", G: 4, L: "Élève" }
    });

Remplace les valeurs par celles de ta session courante, notamment la chaîne freshNo par le champ no de la réponse API la plus récente. Ne réutilise pas un no consommé. La fonction envoie exactement un POST vers appelfonction avec credentials same-origin. Elle n'appelle pas FonctionParametres, ParametresUtilisateur ou PageAccueil, ne fait pas de requêtes parallèles et ne change pas de page.

Un résultat réussi contient ok: true, le nombre de cours et la réponse brute. Le résultat est aussi accessible via window.PRONOTE_WEEK_TEST_RESULT. Une erreur HTTP, une réponse non JSON ou l'absence de dataSec.data.ListeCours produit ok: false ou un message explicite.

Le test utilise l'API interne de Pronote et ne peut pas garantir le comportement du serveur sur chaque compte. Il ne faut pas fournir un identifiant no déjà utilisé ni partager les paramètres de session.


## Flux extraction et analyse
1. Dans la console de l’onglet Pronote authentifié, colle pronote-extracteur-console.js puis lance await window.extractPronoteData(). Le script ne calcule aucune statistique : il télécharge les réponses brutes et le calendrier scolaire dans un JSON.
2. Ouvre dashboard.html dans Firefox et sélectionne ce fichier JSON. Les statistiques sont calculées localement, sans dépendance ni requête réseau.
3. Utilise les filtres de dates, matière et recherche, puis les onglets Statistiques, Cours, Devoirs et Remplacements.

Le dashboard accepte aussi les anciens exports contenant donneesBrutes. Les fichiers JSON contiennent des données scolaires personnelles : garde-les localement et ne les committe pas.

Le diagnostic séparé pronote-extract.js reste limité à un appel EDT manuel. Lire skills/pronote-console-extractor/SKILL.md et references/reverse-engineering.md avant de modifier le format ou les calculs. Les essais live nécessitent une demande explicite dans le tour courant.