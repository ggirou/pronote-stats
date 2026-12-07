/* Pronote — extracteur console v1.0.0
   À coller dans la console de la page PRONOTE authentifiée.
   Requêtes de consultation uniquement ; export JSON local.
*/
window.extractPronoteData = async function extractPronoteData() {
  "use strict";
  const VERSION = "1.0.0", TYPE_REMPLACEMENTS_TABLEAU = 119;
  const BASE = {
    "FRANÇAIS": 4.5, "MATHÉMATIQUES": 4.5, "HISTOIRE-GÉOGRAPHIE-EMC": 3,
    "LV1": 4, "ARTS PLASTIQUES": 1, "ÉDUCATION MUSICALE": 1,
    "EPS": 4, "SVT": 1.5, "PHYSIQUE-CHIMIE": 1.5
  };
  const pad = n => String(n).padStart(2, "0");
  const ymd = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const dmy = d => pad(d.getDate()) + "/" + pad(d.getMonth() + 1) + "/" + d.getFullYear();
  const shift = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const dateInput = s => {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(s || "").trim());
    if (!m) throw Error("Date invalide (format attendu JJ/MM/AAAA).");
    const d = new Date(+m[3], +m[2] - 1, +m[1], 12);
    if (dmy(d) !== String(s).trim()) throw Error("Date invalide : " + s);
    return d;
  };
  const dateVal = v => {
    if (v == null || v === "") return null;
    if (v instanceof Date) return Number.isNaN(+v) ? null : ymd(v);
    if (typeof v === "object") return dateVal(v.V ?? v.Date ?? v._V ?? null);
    if (typeof v !== "string") return null;
    const fr = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(v);
    if (fr) return fr[3] + "-" + fr[2] + "-" + fr[1];
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
    const d = new Date(v);
    return Number.isNaN(+d) ? null : ymd(d);
  };
  const asDate = s => new Date(s + "T12:00:00");
  const inRange = (v, a, b) => { const s = dateVal(v); return !!s && s >= ymd(a) && s <= ymd(b); };
  const items = v => Array.isArray(v) ? v : (Array.isArray(v?.ListeElements) ? v.ListeElements : []);
  const clean = (v, seen = new WeakSet(), depth = 0) => {
    if (v == null || ["string", "number", "boolean"].includes(typeof v)) return v;
    if (typeof v === "function" || typeof v === "symbol") return undefined;
    if (v instanceof Date) return Number.isNaN(+v) ? null : v.toISOString();
    if (depth > 14) return "[profondeur maximale]";
    if (typeof v !== "object") return String(v);
    if (seen.has(v)) return "[référence circulaire]";
    seen.add(v);
    if (Array.isArray(v)) return v.map(x => clean(x, seen, depth + 1));
    const o = {};
    for (const k of Object.keys(v)) {
      if (/^(cache|_tris|serialisateurJSON)$/i.test(k) || /(?:token|jeton|cookie|mot.?de.?passe|password|signature|session.?id|identrequete)/i.test(k)) continue;
      const x = clean(v[k], seen, depth + 1);
      if (x !== undefined) o[k] = x;
    }
    return o;
  };
  const norm = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
  const subject = c => {
    const m = c?.matiere || c?.Matiere;
    if (typeof m === "string") return m;
    if (m?.Libelle) return m.Libelle;
    const contents = items(c?.ListeContenus || c?.listeContenus);
    return (contents.find(x => x?.Genre === 16) || contents[0])?.Libelle || "Matière inconnue";
  };
  const baseKey = s => {
    s = norm(s);
    if (/^FRANCAIS/.test(s)) return "FRANÇAIS";
    if (/^MATHEMATIQUES?$/.test(s)) return "MATHÉMATIQUES";
    if (/^(HISTOIRE|GEOGRAPHIE|EMC)/.test(s)) return "HISTOIRE-GÉOGRAPHIE-EMC";
    if (/^(ANGLAIS|LV1|LANGUE VIVANTE 1)/.test(s)) return "LV1";
    if (/ARTS? PLASTIQUES?/.test(s)) return "ARTS PLASTIQUES";
    if (/^(EDUCATION MUSICALE|MUSIQUE)/.test(s)) return "ÉDUCATION MUSICALE";
    if (/^(EPS|EDUCATION PHYSIQUE|SPORT)/.test(s)) return "EPS";
    if (/^(SVT|SCIENCES DE LA VIE)/.test(s)) return "SVT";
    if (/^(PHYSIQUE|SCIENCES PHYSIQUES)/.test(s)) return "PHYSIQUE-CHIMIE";
    return null;
  };
  const duration = c => Number(c?.duree) > 0 ? Number(c.duree) / 2 : 0;
  const signature = c => norm(subject(c)) + "|" + Number(c?.place ?? c?.Debut ?? 0) + "|" + Number(c?.duree ?? 0);
  const isoWeek = d => {
    const u = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    u.setUTCDate(u.getUTCDate() + 4 - (u.getUTCDay() || 7));
    return Math.ceil((((u - new Date(Date.UTC(u.getUTCFullYear(), 0, 1))) / 86400000) + 1) / 7);
  };
  const durationLabel = s => {
    const m = String(s || "").match(/(\d+)\s*h\s*(\d{1,2})?/i);
    return m ? +m[1] + (+m[2] || 0) / 60 : (Number(s) || 0);
  };
  const request = (Ctor, launch) => new Promise((resolve, reject) => {
    let settled = false;
    const finish = (fn, v) => { if (!settled) { settled = true; clearTimeout(timer); fn(v); } };
    const timer = setTimeout(() => finish(reject, Error("Délai dépassé pendant une requête Pronote.")), 30000);
    try {
      const q = new Ctor(null,
        (...values) => finish(resolve, { value: values.length === 1 ? values[0] : values, raw: q.JSONReponse }),
        e => finish(reject, e));
      q.setOptions({ avecRefreshHTML: false, sansBlocageInterface: true });
      Promise.resolve(launch(q)).catch(e => finish(reject, e));
    } catch (e) { finish(reject, e); }
  });

  try {
    if (!/index-education\.net\/pronote\//i.test(location.href) ||
        typeof window.require !== "function" || !window.GParametres || !window.GEtatUtilisateur || !window.IE?.Cycles) {
      throw Error("Ouvrez la page PRONOTE authentifiée avant d’exécuter ce script.");
    }
    const schoolStart = new Date(GParametres.PremiereDate), schoolEnd = new Date(GParametres.DerniereDate);
    const now = new Date(), defaultEnd = now > schoolEnd ? schoolEnd : (now < schoolStart ? schoolStart : now);
    const start = dateInput(prompt("Date de début incluse (JJ/MM/AAAA)", dmy(schoolStart)));
    const end = dateInput(prompt("Date de fin incluse (JJ/MM/AAAA)", dmy(defaultEnd)));
    if (end < start) throw Error("La date de fin précède la date de début.");
    if (start < new Date(schoolStart.getFullYear(), schoolStart.getMonth(), schoolStart.getDate()) ||
        end > new Date(schoolEnd.getFullYear(), schoolEnd.getMonth(), schoolEnd.getDate(), 23, 59, 59)) {
      throw Error("Choisissez une période située dans l’année scolaire Pronote.");
    }
    const c1 = IE.Cycles.cycleDeLaDate(start), c2 = IE.Cycles.cycleDeLaDate(end);
    if (!c1 || !c2) throw Error("Pronote n’a pas pu associer les dates aux cycles scolaires.");
    const Domain = GEtatUtilisateur.DomaineSelectionne.constructor, domain = new Domain();
    domain.setValeur(true, Math.min(c1, c2), Math.max(c1, c2));
    const edtStart = new Date(Math.max(+new Date(schoolStart.getFullYear(), schoolStart.getMonth(), schoolStart.getDate()), +shift(start, -42)));
    const edtEnd = new Date(Math.min(+new Date(schoolEnd.getFullYear(), schoolEnd.getMonth(), schoolEnd.getDate()), +shift(end, 42)));
    const E = require("objetrequetepageemploidutemps.js").ObjetRequetePageEmploiDuTemps;
    const T = require("objetrequetepagecahierdetexte.js").ObjetRequetePageCahierDeTexte;
    const R = require("@scolys/espace/script/requete/ObjetRequetePageRemplacements.js").ObjetRequetePageRemplacements;
    const typedDate = d => ({ _T: 7, V: dmy(d) });

    console.info("[Pronote] Lecture de l’emploi du temps…");
    const er = await request(E, q => q.lancerRequete({
      dateDebut: typedDate(edtStart), dateFin: typedDate(edtEnd), estEDTAnnuel: false,
      avecAbsencesEleve: false, avecConseilDeClasse: false, avecRetenuesEleve: false
    }));
    const edt = items(er.value?.listeCours);
    const edtRaw = Array.isArray(er.raw?.ListeCours) ? er.raw.ListeCours : [];

    console.info("[Pronote] Lecture des remplacements…");
    const rr = await request(R, q => q.lancerRequete(TYPE_REMPLACEMENTS_TABLEAU, undefined, domain));
    const ra = Array.isArray(rr.value) ? rr.value : [];
    const replacements = items(ra[2]);

    console.info("[Pronote] Lecture des devoirs…");
    const tr = await request(T, q => q.lancerRequete({
      date: null, domaine: domain, eleve: GEtatUtilisateur.Identification,
      ressource: null, estRequeteRP: false, sansRequeteRP: true
    }));
    const allHomework = items(tr.value?.listeTAF);
    const homeworkRows = allHomework.filter(t => inRange(t.PourLe, start, end));
    const courses = edt.filter(c => inRange(c.DateDuCours, start, end));
    const rawCourses = edtRaw.filter(c => inRange(c.DateDuCours, start, end));

    // Les périodes libellées « Vacances » sont ignorées, même si Pronote les range sous « Férié ».
    const calendar = items(GParametres.listeJoursFeries).map(x => ({
      label: x.Libelle || "Férié / fermeture", start: dateVal(x.dateDebut), end: dateVal(x.dateFin),
      vacation: /vacance/i.test(String(x.Libelle || ""))
    })).filter(x => x.start && x.end);
    const vacations = calendar.filter(x => x.vacation);
    const inVacation = day => vacations.some(v => day >= v.start && day <= v.end);
    const holidays = new Map();
    for (const e of calendar.filter(x => !x.vacation)) {
      for (let d = asDate(e.start); ymd(d) <= e.end; d = shift(d, 1)) {
        const key = ymd(d);
        if (d.getDay() >= 1 && d.getDay() <= 5 && d >= start && d <= end && !inVacation(key)) holidays.set(key, e.label);
      }
    }

    // Référence uniquement pour les semaines complètes (lun.-ven.) hors vacances.
    const weeks = [], firstMonday = shift(start, -((start.getDay() + 6) % 7));
    for (let m = firstMonday; m <= end; m = shift(m, 7)) {
      const friday = shift(m, 4);
      if (m < start || friday > end || vacations.some(v => v.start <= ymd(friday) && v.end >= ymd(m))) continue;
      const days = Array.from({ length: 5 }, (_, i) => shift(m, i));
      weeks.push({
        debut: ymd(m), fin: ymd(friday), numeroISO: isoWeek(m),
        joursFeries: days.filter(d => holidays.has(ymd(d))).map(d => ({ date: ymd(d), libelle: holidays.get(ymd(d)) }))
      });
    }

    // Heures touchées par un jour férié selon le même jour et la même alternance de cycle.
    const holidayImpact = [];
    for (const [day, label] of holidays) {
      const d = asDate(day), cycle = IE.Cycles.cycleDeLaDate(d);
      const comparable = edt.filter(c => {
        const ds = dateVal(c.DateDuCours);
        if (!ds || ds === day || c.estAnnule === true || c.estAnnule === 1 || inVacation(ds)) return false;
        const other = asDate(ds);
        return other.getDay() === d.getDay() && IE.Cycles.cycleDeLaDate(other) % 2 === cycle % 2;
      });
      const refDates = [...new Set(comparable.map(c => dateVal(c.DateDuCours)))];
      const groups = new Map();
      for (const c of comparable) {
        const sig = signature(c), row = groups.get(sig) || { course: c, dates: new Set() };
        row.dates.add(dateVal(c.DateDuCours)); groups.set(sig, row);
      }
      const minCount = Math.floor(refDates.length / 2) + 1;
      const usual = [...groups.values()].filter(x => x.dates.size >= minCount);
      const byMatter = {};
      for (const x of usual) byMatter[subject(x.course)] = (byMatter[subject(x.course)] || 0) + duration(x.course);
      holidayImpact.push({
        date: day, libelle: label,
        jour: ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"][d.getDay()],
        cycle: cycle, joursComparables: refDates.length,
        heuresTheoriquesImpactees: +Object.values(byMatter).reduce((a, b) => a + b, 0).toFixed(2),
        parMatiere: Object.fromEntries(Object.entries(byMatter).map(([k, v]) => [k, +v.toFixed(2)])),
        fiabilite: refDates.length >= 2 ? "majorité des occurrences comparables" : "faible : moins de deux occurrences",
        coursReference: usual.map(x => ({ dateReference: [...x.dates][0], matiere: subject(x.course), debutSlot: x.course.place, dureeHeures: duration(x.course) }))
      });
    }

    const byMatter = {}; let totalHours = 0, canceledHours = 0;
    for (const c of courses) {
      const s = subject(c), h = duration(c), key = baseKey(s);
      const row = byMatter[s] ||= { nombreCours: 0, heuresEDT: 0, heuresAnnuleesEDT: 0, reference: key || "matière locale / non mappée" };
      row.nombreCours++; row.heuresEDT += h; totalHours += h;
      if (c.estAnnule === true || c.estAnnule === 1) { row.heuresAnnuleesEDT += h; canceledHours += h; }
    }
    for (const x of Object.values(byMatter)) {
      x.heuresEDT = +x.heuresEDT.toFixed(2); x.heuresAnnuleesEDT = +x.heuresAnnuleesEDT.toFixed(2);
    }

    const dayNames = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
    const perWeekday = Object.fromEntries(dayNames.map(x => [x, { nombre: 0, faits: 0, nonFaits: 0 }]));
    const homework = homeworkRows.map(t => {
      const due = dateVal(t.PourLe), given = dateVal(t.DonneLe);
      const delay = due && given ? Math.round((asDate(due) - asDate(given)) / 86400000) : null;
      const dow = due ? dayNames[asDate(due).getDay()] : "inconnu";
      const done = t.TAFFait === true || t.TAFFait === 1 || t.TAFFait === "1";
      if (perWeekday[dow]) {
        perWeekday[dow].nombre++;
        if (done) perWeekday[dow].faits++; else perWeekday[dow].nonFaits++;
      }
      return {
        dateEcheance: due, dateDonne: given, joursPourFaire: delay, donneLaVeillePourLeLendemain: delay === 1,
        jourSemaineEcheance: dow, fait: done, matiere: t.Matiere?.Libelle || t.Matiere || null, devoir: clean(t)
      };
    });

    const theoretical = {};
    for (const w of weeks) for (const [s, h] of Object.entries(BASE)) theoretical[s] = (theoretical[s] || 0) + h;
    for (const impact of holidayImpact) {
      if (!weeks.some(w => impact.date >= w.debut && impact.date <= w.fin)) continue;
      for (const [s, h] of Object.entries(impact.parMatiere)) {
        const k = baseKey(s);
        if (k && theoretical[k] !== undefined) theoretical[k] = Math.max(0, theoretical[k] - h);
      }
    }
    for (const k of Object.keys(theoretical)) theoretical[k] = +theoretical[k].toFixed(2);

    const replacementEvents = replacements.map(x => clean(x));
    const report = {
      meta: {
        outil: "Pronote Extracteur Console", version: VERSION, genereLe: new Date().toISOString(),
        fuseau: Intl.DateTimeFormat().resolvedOptions().timeZone, etablissement: GParametres.NomEtablissement || null,
        periodeInclusive: { debut: ymd(start), fin: ymd(end) }, filtreDevoirs: "date d’échéance PourLe",
        semainesComparees: weeks, vacancesIgnorees: vacations.map(v => ({ debut: v.start, fin: v.end, libelle: v.label })),
        referenceHeuresParSemaine: BASE, totalReferenceHebdomadaire: Object.values(BASE).reduce((a, b) => a + b, 0),
        referenceTheoriqueApresFeries: theoretical,
        EDTObservePourRythmeHabituel: { debut: ymd(edtStart), fin: ymd(edtEnd) },
        limites: ["Les heures reflètent l’EDT et les remplacements Pronote, pas une présence constatée.", "Le calcul des jours fériés utilise le même jour et la même alternance de cycle."]
      },
      statistiques: {
        emploiDuTemps: {
          nombreCours: courses.length, heuresEDT: +totalHours.toFixed(2), heuresAnnuleesEDT: +canceledHours.toFixed(2),
          heuresParMatiere: byMatter, impactJoursFeries: holidayImpact,
          remplacements: {
            heuresNonAssureesPronote: durationLabel(ra[0]), heuresRemplaceesPronote: durationLabel(ra[1]),
            evenements: replacementEvents
          }
        },
        devoirs: {
          nombre: homework.length, parJourSemaine: perWeekday,
          donnesLaVeillePourLeLendemain: homework.filter(x => x.donneLaVeillePourLeLendemain).length,
          delaiMoyenJours: (() => { const a = homework.map(x => x.joursPourFaire).filter(Number.isFinite); return a.length ? +((a.reduce((p, n) => p + n, 0) / a.length).toFixed(2)) : null; })(),
          elements: homework
        }
      },
      donneesBrutes: {
        emploiDuTemps: rawCourses.map(x => clean(x)), remplacements: replacementEvents, devoirs: homeworkRows.map(x => clean(x))
      }
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json;charset=utf-8" });
    const objectUrl = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = objectUrl; a.download = "pronote-" + ymd(start) + "-" + ymd(end) + ".json";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
    console.info("[Pronote] Export terminé", {
      fichier: a.download, cours: courses.length, heuresEDT: +totalHours.toFixed(2),
      remplacements: replacements.length, devoirs: homework.length, semainesCompletes: weeks.length,
      joursFeries: holidayImpact.length
    });
    alert("Extraction terminée : " + courses.length + " cours, " + replacements.length +
      " événements de remplacement et " + homework.length + " devoirs. Le JSON a été téléchargé.");
  } catch (e) {
    console.error("[Pronote] Extraction interrompue :", e);
    alert("Extraction Pronote interrompue : " + (e?.message || e));
  }
};
console.info("[Pronote] Script loaded without requests. Run await window.extractPronoteData() to start.");