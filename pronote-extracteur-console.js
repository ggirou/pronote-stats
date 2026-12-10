/* Pronote - extraction brute de toute l'annee scolaire.
   A coller dans la console d'une page Pronote authentifiee. L'extraction demarre
   immediatement, comme avec le bookmarklet du tableau de bord.
   Les statistiques sont calculees dans dashboard.js.
*/
window.extractPronoteData = async function extractPronoteData() {
  "use strict";
  const VERSION = "3.0.0";
  const REPLACEMENTS_TABLEAU = 119;
  const pad = n => String(n).padStart(2, "0");
  const ymd = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const dmy = d => pad(d.getDate()) + "/" + pad(d.getMonth() + 1) + "/" + d.getFullYear();
  const shift = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const clean = (v, seen = new WeakSet(), depth = 0) => {
    if (v == null || ["string", "number", "boolean"].includes(typeof v)) return v;
    if (typeof v === "function" || typeof v === "symbol") return undefined;
    if (v instanceof Date) return Number.isNaN(+v) ? null : v.toISOString();
    if (depth > 18) return "[profondeur maximale]";
    if (typeof v !== "object") return String(v);
    if (seen.has(v)) return "[reference circulaire]";
    seen.add(v);
    if (Array.isArray(v)) { const a = v.map(x => clean(x, seen, depth + 1)); seen.delete(v); return a; }
    const o = {};
    for (const k of Object.keys(v)) {
      if (/^(cache|_tris|serialisateurJSON)$/i.test(k)) continue;
      if (/(?:token|jeton|cookie|mot.?de.?passe|password|signature|session.?id|identrequete)/i.test(k)) continue;
      const x = clean(v[k], seen, depth + 1);
      if (x !== undefined) o[k] = x;
    }
    seen.delete(v);
    return o;
  };
  const request = (Ctor, launch) => new Promise((resolve, reject) => {
    let settled = false;
    const finish = (fn, value) => {
      if (!settled) { settled = true; clearTimeout(timer); fn(value); }
    };
    const timer = setTimeout(() => finish(reject, Error("Delai depasse pendant une requete Pronote.")), 30000);
    try {
      const q = new Ctor(null,
        (...values) => finish(resolve, { values: values, rawResponse: q.JSONReponse }),
        error => finish(reject, error));
      q.setOptions({ avecRefreshHTML: false, sansBlocageInterface: true });
      Promise.resolve(launch(q)).catch(error => finish(reject, error));
    } catch (error) { finish(reject, error); }
  });

  try {
    if (!/index-education\.net\/pronote\//i.test(location.href) ||
        typeof window.require !== "function" || !window.GParametres || !window.GEtatUtilisateur || !window.IE?.Cycles) {
      throw Error("Ouvrez d'abord la page Pronote authentifiee.");
    }
    const schoolStart = new Date(GParametres.PremiereDate);
    const schoolEnd = new Date(GParametres.DerniereDate);
    const start = new Date(schoolStart.getFullYear(), schoolStart.getMonth(), schoolStart.getDate(), 12);
    const end = new Date(schoolEnd.getFullYear(), schoolEnd.getMonth(), schoolEnd.getDate(), 12);
    const firstCycle = IE.Cycles.cycleDeLaDate(start);
    const lastCycle = IE.Cycles.cycleDeLaDate(end);
    if (!firstCycle || !lastCycle) throw Error("Pronote n'a pas associe les dates aux cycles scolaires.");
    const Domain = GEtatUtilisateur.DomaineSelectionne.constructor;
    const domain = new Domain();
    domain.setValeur(true, Math.min(firstCycle, lastCycle), Math.max(firstCycle, lastCycle));

    // Les six semaines de contexte permettent au dashboard de retrouver le rythme EDT
    // normal aux jours feries, y compris les cours alternes une semaine sur deux.
    const edtStart = new Date(Math.max(+new Date(schoolStart.getFullYear(), schoolStart.getMonth(), schoolStart.getDate()), +shift(start, -42)));
    const edtEnd = new Date(Math.min(+new Date(schoolEnd.getFullYear(), schoolEnd.getMonth(), schoolEnd.getDate()), +shift(end, 42)));
    const E = require("objetrequetepageemploidutemps.js").ObjetRequetePageEmploiDuTemps;
    const T = require("objetrequetepagecahierdetexte.js").ObjetRequetePageCahierDeTexte;
    const R = require("@scolys/espace/script/requete/ObjetRequetePageRemplacements.js").ObjetRequetePageRemplacements;
    const typedDate = d => ({ _T: 7, V: dmy(d) });

    console.info("[Pronote] Extraction EDT...");
    const edt = await request(E, q => q.lancerRequete({
      dateDebut: typedDate(edtStart), dateFin: typedDate(edtEnd), estEDTAnnuel: false,
      avecAbsencesEleve: false, avecConseilDeClasse: false, avecRetenuesEleve: false
    }));
    console.info("[Pronote] Extraction des remplacements...");
    const replacements = await request(R, q => q.lancerRequete(REPLACEMENTS_TABLEAU, undefined, domain));
    console.info("[Pronote] Extraction du cahier de texte...");
    const homework = await request(T, q => q.lancerRequete({
      date: null, domaine: domain, eleve: GEtatUtilisateur.Identification,
      ressource: null, estRequeteRP: false, sansRequeteRP: true
    }));

    const exportData = {
      format: "pronote-raw-extraction",
      formatVersion: 2,
      metadata: {
        extractedAt: new Date().toISOString(),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        requestedPeriodInclusive: { start: ymd(start), end: ymd(end) },
        timetableQueryPeriod: { start: ymd(edtStart), end: ymd(edtEnd) },
        cycleRange: { first: Math.min(firstCycle, lastCycle), last: Math.max(firstCycle, lastCycle) },
        notes: [
          "All statistics and date filtering are intentionally left to the dashboard.",
          "Timetable query includes context before and after the requested period for holiday schedule analysis.",
          "Homework query is cycle-based and may include due dates outside the requested period."
        ]
      },
      schoolCalendar: clean(GParametres.listeJoursFeries),
      timetableConfig: clean({
        labels: GParametres.LibellesHeures,
        endLabels: GParametres.LibellesHeuresFin,
        slotsPerHour: GParametres.PlacesParHeure
      }),
      rawResponses: {
        timetable: clean(edt.rawResponse),
        replacements: clean(replacements.rawResponse),
        homework: clean(homework.rawResponse)
      }
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json;charset=utf-8" });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = "pronote-raw-" + ymd(start) + "-" + ymd(end) + ".json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
    console.info("[Pronote] Export brut telecharge :", link.download);
    alert("Extraction brute terminee. Le fichier JSON est telecharge; ouvrez ensuite dashboard.html pour analyser les donnees.");
  } catch (error) {
    console.error("[Pronote] Extraction interrompue :", error);
    alert("Extraction Pronote interrompue : " + (error?.message || error));
  }
};
if (/index-education\.net\/pronote\//i.test(location.href)) {
  window.extractPronoteData();
} else {
  console.info("[Pronote] Extracteur charge. Il demarrera sur une page Pronote authentifiee.");
}
