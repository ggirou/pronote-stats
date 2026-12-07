/*
 * Safe, explicit one-week API diagnostic.
 *
 * Paste this in the console of the authenticated Pronote tab. It defines
 * window.testPronoteWeek; it does not call Pronote until you invoke it.
 */
(function installPronoteWeekTest() {
  "use strict";

  window.testPronoteWeek = async function testPronoteWeek(options) {
    options = options || window.PRONOTE_API_TEST_CONFIG || {};
    const spaceId = Number(options.spaceId);
    const sessionId = Number(options.sessionId);
    const week = Number(options.week);
    const resource = options.resource;
    if (!Number.isInteger(spaceId) || spaceId < 1) throw new Error("Fournis spaceId.");
    if (!Number.isInteger(sessionId) || sessionId < 1) throw new Error("Fournis sessionId.");
    if (!Number.isInteger(week) || week < 1) throw new Error("Fournis un numéro de semaine valide.");
    if (!resource || !resource.N || !resource.G) throw new Error("Fournis resource avec ses champs N, G et L.");
    if (location.protocol !== "https:" && location.hostname !== "localhost") {
      throw new Error("Ouvre Pronote en HTTPS avant le test.");
    }

    // The test intentionally makes exactly one API request. It does not call
    // FonctionParametres, ParametresUtilisateur, PageAccueil, or run requests
    // concurrently with the live Pronote client.
    const no = options.no;
    if (!no) throw new Error("Fournis un no hexadécimal frais issu de la dernière réponse API Pronote.");
    if (!/^[0-9a-fA-F]{32}$/.test(no)) throw new Error("no doit contenir 32 caractères hexadécimaux.");

    const root = options.apiRoot ? new URL(options.apiRoot, location.href) : new URL(".", location.href);
    if (root.origin !== location.origin) throw new Error("apiRoot doit rester sur l'origine de l'onglet Pronote.");
    if (!root.pathname.endsWith("/")) root.pathname += "/";
    const url = new URL(
      "appelfonction/" + spaceId + "/" + sessionId + "/" + no,
      root
    );
    const membre = { N: resource.N, G: resource.G };
    const payload = {
      session: sessionId,
      no: no,
      id: "PageEmploiDuTemps",
      dataSec: {
        Signature: { membre: membre, onglet: 16 },
        data: {
          ressource: resource,
          numeroSemaine: week,
          avecAbsencesEleve: false,
          avecConseilDeClasse: true,
          avecRetenuesEleve: true,
          estEDTPermanence: false,
          avecAbsencesRessource: true,
          avecCoursSortiePeda: true,
          avecDisponibilites: true,
          avecRessourcesLibrePiedHoraire: false,
          avecInfosPrefsGrille: true,
          Ressource: resource,
          NumeroSemaine: week
        }
      }
    };

    const response = await fetch(url.href, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const text = await response.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      return {
        ok: false,
        httpStatus: response.status,
        message: "La réponse n'est pas du JSON. Vérifie que la session est toujours active.",
        rawResponse: text
      };
    }

    const apiError = json.erreur || json.error || json.dataSec?.erreur || json.dataSec?.error;
    const data = json.dataSec?.data;
    const courses = data?.ListeCours;
    const result = {
      ok: response.ok && !apiError && Array.isArray(courses),
      httpStatus: response.status,
      request: { id: payload.id, spaceId: spaceId, week: week, no: no },
      responseId: json.id || null,
      courseCount: Array.isArray(courses) ? courses.length : null,
      apiError: apiError || null,
      response: json
    };
    window.PRONOTE_WEEK_TEST_RESULT = result;
    if (result.ok) {
      console.info("Test API Pronote réussi : " + courses.length + " cours reçus pour la semaine " + week + ".");
    } else {
      console.error("Test API Pronote non confirmé. Voir window.PRONOTE_WEEK_TEST_RESULT.", result);
    }
    return result;
  };

  console.info("Fonction de test installée. Aucun appel n'a été lancé. Utilise window.testPronoteWeek({...}) une seule fois.");
})();
