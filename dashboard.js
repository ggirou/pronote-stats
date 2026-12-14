(() => {
  "use strict";
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const state = { source: null, fileName: "", rows: { courses: [], homework: [], replacements: [] }, calendar: [], calendarAvailable: false, period: null, courseStatusMode: null };
  const names = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
  const weekdays = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
  const baseline = {
    "FRANÇAIS": 4.5, "MATHÉMATIQUES": 4.5, "HISTOIRE-GÉOGRAPHIE-EMC": 3,
    "LV1": 4, "ARTS PLASTIQUES": 1, "ÉDUCATION MUSICALE": 1,
    "EPS": 4, "SVT": 1.5, "PHYSIQUE-CHIMIE": 1.5
  };
  const cleanSubject = value => String(value ?? "").replace(/&amp;|&#0*38;|&#x0*26;/gi, "&")
    .replace(/&amp;|&#0*38;|&#x0*26;/gi, "&").replace(/\s+/g, " ").trim();
  const normalize = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
  const isOfficialSubject = name => !!subjectKey(name);
  const dateValue = value => {
    if (value == null || value === "") return null;
    if (value instanceof Date) return Number.isNaN(+value) ? null : localDate(value);
    if (typeof value === "object") return dateValue(value.V ?? value.Date ?? value._V ?? value.valeur ?? null);
    if (typeof value !== "string") return null;
    const fr = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(value);
    if (fr) return fr[3] + "-" + fr[2] + "-" + fr[1];
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    const d = new Date(value);
    return Number.isNaN(+d) ? null : localDate(d);
  };
  const localDate = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const lastFriday = () => {
    const d = new Date();
    d.setDate(d.getDate() - ((d.getDay() + 2) % 7));
    return localDate(d);
  };
  const dateObj = s => s ? new Date(s + "T12:00:00") : null;
  const formatDate = s => {
    const d = dateObj(s);
    return d ? new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" }).format(d) : "—";
  };
  const escapeHtml = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const toArray = v => {
    if (Array.isArray(v)) return v;
    if (Array.isArray(v?.ListeElements)) return v.ListeElements;
    if (Array.isArray(v?.listeElements)) return v.listeElements;
    return [];
  };
  const unwrap = v => v?.dataSec?.data ?? v?.Donnees ?? v?.donnees ?? v;
  const getList = (v, keys) => {
    v = unwrap(v);
    for (const key of keys) {
      const row = toArray(v?.[key]);
      if (row.length || Array.isArray(v?.[key]) || Array.isArray(v?.[key]?.ListeElements)) return row;
    }
    return [];
  };
  const bool = v => v === true || v === 1 || v === "1" || String(v).toLowerCase() === "true" || String(v).toLowerCase() === "oui";
  const durationHours = v => {
    if (typeof v === "number") return v > 0 ? v / 2 : 0;
    const s = String(v ?? "");
    const h = s.match(/(\d+)\s*h\s*(\d{1,2})?/i);
    if (h) return +h[1] + (+h[2] || 0) / 60;
    const clock = s.match(/^(\d{1,2}):(\d{2})$/);
    if (clock) return +clock[1] + (+clock[2] / 60);
    const n = Number(s);
    return Number.isFinite(n) ? n : 0;
  };
  const courseHours = c => {
    const n = Number(c?.duree);
    return Number.isFinite(n) && n > 0 ? n / 2 : durationHours(c?.Duree);
  };
  const subjectOf = row => {
    const direct = row?.matiere?.Libelle || row?.Matiere?.Libelle || row?.Matiere || row?.matiere;
    if (typeof direct === "string" && direct) return cleanSubject(direct);
    const content = toArray(row?.ListeContenus || row?.listeContenus);
    const matter = content.find(x => Number(x?.Genre ?? x?.G) === 16) || content.find(x => x?.Numero || x?.N) || content[0];
    return cleanSubject(matter?.Libelle || matter?.L || "Matière inconnue");
  };
  const peopleFrom = (row, genre) => {
    const list = toArray(row?.ListeContenus || row?.listeContenus);
    return list.filter(x => Number(x?.Genre ?? x?.G) === genre).map(x => x?.Libelle || x?.L).filter(Boolean).join(", ");
  };
  const subjectKey = name => {
    const s = normalize(cleanSubject(name));
    if (/^AP\s+SVT\b/.test(s)) return "SVT";
    if (/^AP\s+MATHS?\b/.test(s)) return "MATHÉMATIQUES";
    if (/^AP\s+FRANCAIS\b/.test(s)) return "FRANÇAIS";
    if (/^AP\s+H\s*&\s*G\b/.test(s)) return "HISTOIRE-GÉOGRAPHIE-EMC";
    if (/^FRANCAIS/.test(s)) return "FRANÇAIS";
    if (/^MATHEMATIQUES?$/.test(s)) return "MATHÉMATIQUES";
    if (/^(HISTOIRE|GEOGRAPHIE|EMC|ENS\.? MORAL|ENSEIGNEMENT MORAL)/.test(s)) return "HISTOIRE-GÉOGRAPHIE-EMC";
    if (/^(ANGLAIS|LV1|LANGUE VIVANTE 1)/.test(s)) return "LV1";
    if (/ARTS? PLASTIQUES?/.test(s)) return "ARTS PLASTIQUES";
    if (/^(EDUCATION MUSICALE|MUSIQUE)/.test(s)) return "ÉDUCATION MUSICALE";
    if (/^(EPS|EDUCATION PHYSIQUE|ED\.? PHYSIQUE|ED\.PHYSIQUE|SPORT)/.test(s)) return "EPS";
    if (/^(SVT|SCIENCES (DE LA )?VIE)/.test(s)) return "SVT";
    if (/^(PHYSIQUE|SCIENCES PHYSIQUES)/.test(s)) return "PHYSIQUE-CHIMIE";
    return null;
  };
  const subjectId = name => subjectKey(name) || normalize(cleanSubject(name));
  const subjectLabel = name => subjectKey(name) || cleanSubject(name || "Matière inconnue");
  const selectedValues = selector => [...$(selector).selectedOptions].map(x => x.value).filter(Boolean);
  const sortState = { courses: { key: "date", direction: 1 }, homework: { key: "due", direction: 1 }, replacements: { key: "date", direction: 1 } };
  const sorted = (rows, table) => {
    const { key, direction } = sortState[table];
    return [...rows].sort((a, b) => {
      const value = row => key === "replacement" && table === "courses"
        ? state.rows.replacements.some(r => r.date === row.date && subjectId(r.subject) === subjectId(row.subject)) ? 1 : 0
        : key === "startTime" && table === "courses" ? row.startMinute : row[key];
      const av = value(a) ?? "", bv = value(b) ?? "";
      const result = (typeof av === "number" && typeof bv === "number" ? av - bv : String(av).localeCompare(String(bv), "fr", { numeric: true, sensitivity: "base" })) * direction;
      if (result || table !== "courses" || key !== "date") return result;
      return ((a.startMinute ?? Number.MAX_SAFE_INTEGER) - (b.startMinute ?? Number.MAX_SAFE_INTEGER)) * direction;
    });
  };
  const isCanceled = c => bool(c?.estAnnule ?? c?.annule) || /annul|prof\.?\s*absent|enseignant absent/i.test(String(c?.Statut?.Libelle || c?.Statut || c?.statut || ""));
  const isRecoveryStatus = status => /^(REMPLACEMENT|REMPLACE|RATTRAPAGE)(\b|$)/.test(normalize(status));
  const dateWithin = (date, start, end) => !!date && date >= start && date <= end;
  const hoursText = n => new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(n || 0) + " h";
  const delayText = n => n == null ? "—" : (n === 1 ? "1 jour" : n + " jours");
  const dayDifference = (a, b) => {
    if (!a || !b) return null;
    const [ay, am, ad] = a.split("-").map(Number), [by, bm, bd] = b.split("-").map(Number);
    return Math.round((Date.UTC(ay, am - 1, ad) - Date.UTC(by, bm - 1, bd)) / 86400000);
  };
  const listFind = (obj, path) => path.reduce((v, k) => v?.[k], obj);
  const displayHtmlText = value => {
    if (value == null) return "";
    const div = document.createElement("div");
    div.innerHTML = String(value);
    return (div.textContent || div.innerText || "").replace(/\s+/g, " ").trim();
  };
  const getPayloadArrays = data => {
    const legacy = data?.donneesBrutes || {};
    const raw = data?.rawResponses || {};
    const courses = Array.isArray(legacy.emploiDuTemps) ? legacy.emploiDuTemps :
      getList(raw.timetable, ["ListeCours", "listeCours", "Cours"]);
    const homework = Array.isArray(legacy.devoirs) ? legacy.devoirs :
      getList(raw.homework, ["ListeTravauxAFaire", "listeTAF", "ListeDevoirs", "ListeTravaux"]);
    const replacements = Array.isArray(legacy.remplacements) ? legacy.remplacements :
      getList(raw.replacements, ["listeCours", "ListeCours", "ListeRemplacements"]);
    return { courses, homework, replacements };
  };
  const getCalendar = data => {
    const c = data?.schoolCalendar ?? data?.calendrierScolaire ?? data?.calendar;
    return toArray(c?.ListeElements ? c : c?.listeJoursFeries ?? c);
  };
  const getRange = (data, rows) => {
    const m = data?.metadata || data?.meta || {};
    const requested = m.requestedPeriodInclusive || m.periodeInclusive || {};
    let start = dateValue(requested.start ?? requested.debut), end = dateValue(requested.end ?? requested.fin);
    const dates = rows.flatMap(group => group.map(r => dateValue(r.DateDuCours ?? r.PourLe ?? r.Date ?? r.date)).filter(Boolean)).sort();
    if (!start) start = dates[0] || "";
    if (!end) end = dates[dates.length - 1] || start;
    return { start, end };
  };
  const toCourse = raw => {
    const date = dateValue(raw.DateDuCours ?? raw.date);
    const subject = subjectOf(raw);
    const rawStatus = raw.Statut?.Libelle || raw.Statut || raw.statut || "";
    const canceled = isCanceled(raw);
    const place = Number(raw.place ?? raw.P);
    return {
      raw, date, subject, hours: courseHours(raw), canceled, recovered: isRecoveryStatus(rawStatus),
      status: String(rawStatus || (canceled ? "Annulé / absence" : "Planifié")),
      teacher: raw.professeur?.Libelle || raw.Professeur?.Libelle || peopleFrom(raw, 3) || "",
      room: raw.salle?.Libelle || raw.Salle?.Libelle || peopleFrom(raw, 17) || "",
      slot: Number.isFinite(place) ? place : null,
      startMinute: (() => { const v = raw.DateDuCours; const d = v instanceof Date ? v : (typeof v === "string" && v.includes("T") ? new Date(v) : null); return d && !Number.isNaN(+d) ? d.getHours() * 60 + d.getMinutes() : null; })(),
    };
  };
  const toHomework = raw => {
    const due = dateValue(raw.PourLe ?? raw.pourLe), assigned = dateValue(raw.DonneLe ?? raw.donneLe);
    const subject = raw.Matiere?.Libelle || raw.matiere?.Libelle || raw.Matiere || raw.matiere || "Matière inconnue";
    const title = raw.nomPublic || raw.Libelle || raw.titre || "Devoir";
    const detail = displayHtmlText(raw.descriptif || raw.Description || raw.commentaire || raw.consigne || "");
    const done = bool(raw.TAFFait ?? raw.tafFait ?? raw.fait);
    return {
      raw, due, assigned, delay: dayDifference(due, assigned),
      subject: cleanSubject(typeof subject === "string" ? subject : subject?.Libelle || "Matière inconnue"),
      title, detail, done,
      attachments: toArray(raw.ListePieceJointe || raw.piecesJointes).length
    };
  };
  const replacementCovered = r => toArray(r.ListeRemplacements || r.listeRemplacements).length > 0;
  const toReplacement = raw => {
    const replacements = toArray(raw.ListeRemplacements || raw.listeRemplacements);
    const replacementSubjects = replacements.map(x => cleanSubject(x?.Matiere?.Libelle || x?.matiere?.Libelle ||
      (subjectKey(x?.Libelle || x?.L) ? (x?.Libelle || x?.L) : ""))).filter(Boolean);
    const teachers = replacements.map(x => x?.Professeur?.Libelle || x?.professeur?.Libelle ||
      (x?.Nom ? [x.Nom, x.Prenom].filter(Boolean).join(" ") : "") ||
      ((x?.Matiere?.Libelle || x?.matiere?.Libelle || subjectKey(x?.Libelle || x?.L)) ? "" : (x?.Libelle || x?.L))).filter(Boolean);
    const explicitRecovery = bool(raw.estRattrape ?? raw.estRattrapage ?? raw.rattrape) ||
      /rattrap/i.test(String(raw.Statut?.Libelle || raw.Statut || raw.libelle || raw.Libelle || ""));
    return {
      raw, date: dateValue(raw.Date ?? raw.date),
      subject: cleanSubject(raw.Matiere?.Libelle || raw.matiere?.Libelle || raw.Matiere || "Matière inconnue"),
      start: raw.HeureDebut ?? raw.heureDebut ?? "",
      end: raw.HeureFin ?? raw.heureFin ?? "",
      hours: durationHours(raw.Duree ?? raw.duree),
      covered: replacementCovered(raw),
      replacementSubjects: [...new Set(replacementSubjects)],
      rattrapage: explicitRecovery,
      teachers: teachers.join(", ")
        || toArray(raw.ListeProfesseurs || raw.listeProfesseurs)
          .map(x => x?.Professeur?.Libelle || x?.Libelle || x?.Nom)
          .filter(name => name && !subjectKey(name)).join(", ")
    };
  };
  const holidayEvents = calendar => calendar.map(x => ({
    label: x.Libelle || x.libelle || x.label || "Férié / fermeture",
    start: dateValue(x.start ?? x.dateDebut ?? x.DateDebut ?? x.debut),
    end: dateValue(x.end ?? x.dateFin ?? x.DateFin ?? x.fin)
  })).filter(x => x.start && x.end);
  const isoWeek = d => {
    const u = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    u.setUTCDate(u.getUTCDate() + 4 - (u.getUTCDay() || 7));
    return Math.ceil((((u - new Date(Date.UTC(u.getUTCFullYear(), 0, 1))) / 86400000) + 1) / 7);
  };
  const buildWeeks = (start, end, holidays) => {
    if (!start || !end) return [];
    const vacations = holidays.filter(x => /vacance/i.test(x.label));
    if (!state.calendarAvailable) return [];
    const first = dateObj(start), last = dateObj(end);
    const monday = d => { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
    const weeks = [];
    for (let m = monday(first); m <= last; m.setDate(m.getDate() + 7)) {
      const friday = new Date(m); friday.setDate(friday.getDate() + 4);
      const mKey = localDate(m), fKey = localDate(friday);
      if (fKey < start || mKey > end) continue;
      if (vacations.some(v => v.start <= fKey && v.end >= mKey)) continue;
      const days = Array.from({ length: 5 }, (_, i) => { const d = new Date(m); d.setDate(d.getDate() + i); return d; });
      weeks.push({ start: mKey, end: fKey, number: isoWeek(m), holidays: days.flatMap(d => {
        const key = localDate(d);
        return holidays.filter(h => !/vacance/i.test(h.label) && h.start <= key && h.end >= key).map(h => ({ date: key, label: h.label }));
      }) });
    }
    return weeks;
  };
  const calculateHolidayImpacts = (courses, calendar, start, end) => {
    const vacation = calendar.filter(x => /vacance/i.test(x.label));
    const insideVacation = key => vacation.some(v => v.start <= key && v.end >= key);
    const impacts = [];
    for (const event of calendar.filter(x => !/vacance/i.test(x.label))) {
      for (let d = dateObj(event.start); localDate(d) <= event.end; d.setDate(d.getDate() + 1)) {
        const key = localDate(d);
        if (d.getDay() === 0 || d.getDay() === 6 || key < start || key > end || insideVacation(key)) continue;
        const cycleParity = isoWeek(d) % 2;
        const comparable = courses.filter(c => {
          if (!c.date || c.date === key || Math.abs(dayDifference(c.date, key)) > 42 || c.canceled || insideVacation(c.date)) return false;
          const other = dateObj(c.date);
          return other.getDay() === d.getDay() && isoWeek(other) % 2 === cycleParity &&
            !calendar.some(h => !/vacance/i.test(h.label) && h.start <= c.date && h.end >= c.date);
        });
        const observed = [...new Set(comparable.map(c => c.date))];
        const groups = new Map();
        for (const c of comparable) {
          const sig = normalize(c.subject) + "|" + c.slot + "|" + c.hours;
          const row = groups.get(sig) || { course: c, dates: new Set() };
          row.dates.add(c.date); groups.set(sig, row);
        }
        const threshold = Math.floor(observed.length / 2) + 1;
        const usual = [...groups.values()].filter(x => x.dates.size >= threshold);
        const bySubject = {};
        for (const x of usual) bySubject[x.course.subject] = (bySubject[x.course.subject] || 0) + x.course.hours;
        impacts.push({
          date: key, label: event.label, weekday: names[d.getDay()], observedWeeks: observed.length,
          confidence: observed.length >= 2 ? "Rythme majoritaire" : "Peu de semaines de référence",
          hours: Object.values(bySubject).reduce((a, b) => a + b, 0), bySubject,
          referenceDates: observed
        });
      }
    }
    return impacts;
  };
  const calculateEvents = (courses, calendar, impacts, start, end) => {
    const excluded = /^(VIE DE CLASSE|CDI|EMI|PERMANENCE|DEVOIRS FAITS)(\b|$)/;
    const isEducationalOuting = course => normalize(course.status) === "SORTIE PEDAGOGIQUE";
    const lessonEvents = courses.filter(c => dateWithin(c.date, start, end) &&
      (isEducationalOuting(c) || (!subjectKey(c.subject) && !excluded.test(normalize(c.subject)))))
      .sort((a, b) => a.date.localeCompare(b.date) || (a.startMinute ?? -1) - (b.startMinute ?? -1));
    const grouped = [];
    for (const course of lessonEvents) {
      const endMinute = course.startMinute == null ? null : course.startMinute + course.hours * 60;
      const previous = grouped[grouped.length - 1];
      const label = isEducationalOuting(course) ? "Sortie pédagogique" : course.subject;
      if (previous && previous.date === course.date && previous.label === label && previous.endMinute != null &&
          course.startMinute != null && course.startMinute <= previous.endMinute) {
        previous.endMinute = Math.max(previous.endMinute, endMinute);
        previous.hours += course.hours;
        if (isEducationalOuting(course)) previous.replacedSubjects.push(course.subject);
      } else grouped.push({ type: "course-event", date: course.date, label, hours: course.hours,
        startMinute: course.startMinute, endMinute, replacedSubjects: isEducationalOuting(course) ? [course.subject] : [],
        educationalOuting: isEducationalOuting(course) });
    }
    const vacations = calendar.filter(x => /vacance/i.test(x.label));
    const insideVacation = key => vacations.some(v => v.start <= key && v.end >= key);
    for (const event of grouped) {
      const canceledCourses = courses.filter(course => course.date === event.date && course.canceled && !isEducationalOuting(course) &&
        event.startMinute != null && event.endMinute != null && course.startMinute != null &&
        course.startMinute < event.endMinute && course.startMinute + course.hours * 60 > event.startMinute);
      const date = dateObj(event.date), parity = isoWeek(date) % 2;
      const comparable = courses.filter(c => {
        if (!c.date || c.date === event.date || Math.abs(dayDifference(c.date, event.date)) > 42 || c.canceled || insideVacation(c.date)) return false;
        const other = dateObj(c.date);
        if (other.getDay() !== date.getDay() || isoWeek(other) % 2 !== parity ||
            calendar.some(h => !/vacance/i.test(h.label) && h.start <= c.date && h.end >= c.date)) return false;
        if (event.startMinute == null || event.endMinute == null || c.startMinute == null) return false;
        return c.startMinute < event.endMinute && c.startMinute + c.hours * 60 > event.startMinute;
      });
      const observed = [...new Set(comparable.map(c => c.date))];
      const groupsByCourse = new Map();
      for (const course of comparable) {
        const signature = normalize(course.subject) + "|" + course.slot + "|" + course.hours;
        const match = groupsByCourse.get(signature) || { course, dates: new Set() };
        match.dates.add(course.date);
        groupsByCourse.set(signature, match);
      }
      const threshold = Math.floor(observed.length / 2) + 1;
      const usualSubjects = [...new Set([...groupsByCourse.values()]
        .filter(group => group.dates.size >= threshold).map(group => group.course.subject))]
        .sort((a, b) => a.localeCompare(b, "fr"));
      event.replacedSubjects = [...new Set([...event.replacedSubjects, ...canceledCourses.map(course => course.subject)])]
        .sort((a, b) => a.localeCompare(b, "fr"));
      if (!event.replacedSubjects.length) event.replacedSubjects = usualSubjects;
      event.referenceDates = observed.sort();
      event.canceledSubjects = [...new Set(canceledCourses.map(course => course.subject))];
    }
    const impactByDay = new Map(impacts.map(x => [x.date, x]));
    const calendarEvents = [];
    for (const event of holidayEvents(calendar).filter(x => !/vacance/i.test(x.label))) {
      for (let date = dateObj(event.start); localDate(date) <= event.end; date.setDate(date.getDate() + 1)) {
        const key = localDate(date);
        if (date.getDay() === 0 || date.getDay() === 6 || !dateWithin(key, start, end)) continue;
        const impact = impactByDay.get(key);
        calendarEvents.push({ ...(impact || { date: key, hours: null, bySubject: {}, referenceDates: [], confidence: "" }),
          estimated: !!impact, type: "calendar-event", label: event.label });
      }
    }
    return [...calendarEvents, ...grouped]
      .sort((a, b) => a.date.localeCompare(b.date) || a.label.localeCompare(b.label, "fr"));
  };
  const setError = message => {
    const box = $("#error-message");
    box.textContent = message;
    box.hidden = false;
  };
  let toastTimer;
  const toast = message => {
    const el = $("#toast"); el.textContent = message; el.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2800);
  };
  const setFileName = name => { $("#file-label").textContent = name || "Aucun fichier chargé"; };
  const loadFile = file => {
    if (!file) return;
    if (!/\.json$/i.test(file.name) && file.type !== "application/json") {
      setError("Choisissez un fichier JSON d’extraction Pronote."); return;
    }
    const reader = new FileReader();
    reader.onerror = () => setError("Le fichier n’a pas pu être lu.");
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        const arrays = getPayloadArrays(data);
        if (!arrays.courses.length && !arrays.homework.length && !arrays.replacements.length) {
          throw Error("Aucun cours, devoir ou remplacement reconnu dans ce JSON.");
        }
        state.source = data;
        state.fileName = file.name;
        const calendarSource = getCalendar(data);
        state.calendarAvailable = calendarSource.length > 0;
        state.calendar = holidayEvents(calendarSource);
        state.rows = {
          courses: arrays.courses.map(toCourse).filter(x => x.date),
          homework: arrays.homework.map(toHomework),
          replacements: arrays.replacements.map(toReplacement).filter(x => x.date)
        };
        state.period = getRange(data, [arrays.courses, arrays.homework, arrays.replacements]);
        if (!state.period.start) throw Error("La période de l’extraction est introuvable.");
        const meta = data.metadata || data.meta || {};
        state.school = meta.etablissement || meta.school || "";
        $("#error-message").hidden = true;
        $("#dashboard").hidden = false;
        $("#drop-zone").classList.add("has-file");
        $(".bookmarklet-guide").open = false;
        setFileName(file.name);
        initializeFilters();
        render();
        toast("Extraction chargée localement.");
      } catch (error) {
        setError("JSON non reconnu : " + error.message);
      }
    };
    reader.readAsText(file);
  };
  const initializeFilters = () => {
    state.courseStatusMode = null;
    const start = $("#filter-start"), end = $("#filter-end");
    $("#filter-program").value = "official";
    start.value = state.period.start; end.value = lastFriday();
    $("#period-title").textContent = formatDate(state.period.start) + " — " + formatDate(state.period.end);
    $("#school-label").textContent = (state.school ? state.school + " · " : "") + state.fileName;
    const subjects = [...new Set([
      ...state.rows.courses.map(x => x.subject),
      ...state.rows.homework.map(x => x.subject),
      ...state.rows.replacements.map(x => x.subject)
    ].map(cleanSubject).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr"));
    $("#filter-subject").innerHTML = subjects.map(s => '<option value="' + escapeHtml(s) + '">' + escapeHtml(s) + "</option>").join("");
    const statuses = [...new Set(state.rows.courses.map(x => x.status).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr"));
    $("#filter-status").innerHTML = statuses.map(s => '<option value="' + escapeHtml(s) + '">' + escapeHtml(s) + "</option>").join("");
  };
  const filtered = list => {
    const start = $("#filter-start").value, end = $("#filter-end").value, subjectFilters = selectedValues("#filter-subject"), query = normalize($("#filter-search").value);
    const program = $("#filter-program").value;
    if (start && end && start > end) return [];
    return list.filter(x => (!start || !x.date || x.date >= start) && (!end || !x.date || x.date <= end) &&
      (!subjectFilters.length || subjectFilters.some(s => subjectId(s) === subjectId(x.subject))) &&
      (program === "all" || (program === "official" ? isOfficialSubject(x.subject) : !isOfficialSubject(x.subject))) &&
      (!query || normalize([x.subject, x.status, x.teacher, x.room, x.teachers, x.replacementSubjects?.join(" "), x.title, x.detail, x.raw?.Libelle].join(" ")).includes(query)));
  };
  const filteredCourses = (applyStatus = true) => {
    if (applyStatus && state.courseStatusMode === "assured") return filtered(state.rows.courses).filter(x => !x.canceled);
    const statuses = selectedValues("#filter-status");
    return filtered(state.rows.courses).filter(x => !applyStatus || !statuses.length || statuses.includes(x.status));
  };
  const filteredHomework = () => {
    const start = $("#filter-start").value, end = $("#filter-end").value, subjectFilters = selectedValues("#filter-subject"), query = normalize($("#filter-search").value);
    const program = $("#filter-program").value;
    if (start && end && start > end) return [];
    return state.rows.homework.filter(x => (!start || !x.due || x.due >= start) && (!end || !x.due || x.due <= end) &&
      (!subjectFilters.length || subjectFilters.some(s => subjectId(s) === subjectId(x.subject))) &&
      (program === "all" || (program === "official" ? isOfficialSubject(x.subject) : !isOfficialSubject(x.subject))) &&
      (!query || normalize([x.subject, x.title, x.detail].join(" ")).includes(query)));
  };
  const currentHolidayImpacts = courses => calculateHolidayImpacts(courses, state.calendar, $("#filter-start").value, $("#filter-end").value);
  const currentWeeks = () => buildWeeks($("#filter-start").value, $("#filter-end").value, state.calendar);
  const renderStats = () => {
    const courses = filteredCourses(), scheduleCandidates = filteredCourses(false), homework = filteredHomework();
    const weeks = currentWeeks(), impacts = currentHolidayImpacts(state.rows.courses);
    const events = calculateEvents(state.rows.courses, state.calendar,
      impacts.filter(x => weeks.some(w => x.date >= w.start && x.date <= w.end)),
      $("#filter-start").value, $("#filter-end").value);
    $("#calendar-warning").hidden = state.calendarAvailable;
    const theory = { ...baseline };
    for (const k of Object.keys(baseline)) theory[k] = baseline[k] * weeks.length;
    for (const impact of impacts) {
      if (!weeks.some(w => impact.date >= w.start && impact.date <= w.end)) continue;
      for (const [s, h] of Object.entries(impact.bySubject)) {
        const key = subjectKey(s);
        if (key && theory[key] != null) theory[key] = Math.max(0, theory[key] - h);
      }
    }
    let scheduled = 0, recovered = 0;
    const perSubject = {};
    const hasAssuredOverlap = course => scheduleCandidates.some(other => {
      if (other.canceled || other.date !== course.date) return false;
      if (course.slot != null && other.slot != null && course.slot === other.slot) return true;
      const courseStart = course.startMinute, otherStart = other.startMinute;
      if (courseStart != null && otherStart != null) {
        const timeOverlaps = courseStart < otherStart + other.hours * 60 && otherStart < courseStart + course.hours * 60;
        if (timeOverlaps && subjectId(other.subject) === subjectId(course.subject)) return true;
      }
      return false;
    });
    for (const c of courses) {
      const id = subjectId(c.subject), row = perSubject[id] ||= { name: subjectLabel(c.subject), actual: 0, canceled: 0, recovered: 0, theory: 0, key: subjectKey(c.subject) };
      if (!c.canceled) { row.actual += c.hours; scheduled += c.hours; }
      else if (!hasAssuredOverlap(c)) row.canceled += c.hours;
      if (c.recovered) { row.recovered += c.hours; recovered += c.hours; }
    }
    for (const row of Object.values(perSubject)) if (row.key) row.theory = theory[row.key] || 0;
    const unassured = Object.values(perSubject).reduce((sum, row) => sum + Math.max(0, row.canceled - row.recovered), 0);
    const nextDay = homework.filter(x => x.delay === 1).length;
    const selectedSubjects = selectedValues("#filter-subject"), selectedKeys = [...new Set(selectedSubjects.map(subjectKey).filter(Boolean))];
    const program = $("#filter-program").value;
    const theoreticalShown = program === "other" ? 0 : selectedSubjects.length
      ? selectedKeys.reduce((n, k) => n + (theory[k] || 0), 0)
      : Object.values(theory).reduce((a, b) => a + b, 0);
    $("#kpi-hours").textContent = hoursText(scheduled);
    $("#kpi-courses").textContent = courses.filter(c => !c.canceled).length + " cours assurés";
    $("#kpi-theory").textContent = hoursText(theoreticalShown);
    $("#kpi-weeks").textContent = weeks.length + " semaines complètes hors vacances";
    $("#kpi-cancelled").textContent = hoursText(unassured);
    $("#kpi-homework").textContent = homework.length;
    $("#kpi-nextday").textContent = nextDay + " donnés la veille pour le lendemain";
    $("#subject-chart").innerHTML = renderSubjectChart(perSubject, theory);
    const chartMode = $("#homework-chart-mode").value;
    $("#homework-chart-title").textContent = chartMode === "subject" ? "Devoirs par matière" : "Devoirs par jour d’échéance";
    $("#weekday-chart").innerHTML = renderHomeworkChart(homework, chartMode);
    $("#homework-delay-chart").innerHTML = renderHomeworkDelayChart(homework);
    $("#homework-nextday-chart").innerHTML = renderNextDayChart(homework);
    const validDelays = homework.map(x => x.delay).filter(Number.isFinite);
    const avg = validDelays.length ? validDelays.reduce((a, b) => a + b, 0) / validDelays.length : null;
    $("#homework-delay-note").textContent = "Délai moyen attribution → échéance : " + (avg == null ? "indisponible" : delayText(+avg.toFixed(1))) + ".";
    $("#holiday-summary").innerHTML = renderHolidayList(events);
  };
  const renderSubjectChart = (actual, theory) => {
    const selectedSubjects = selectedValues("#filter-subject");
    const program = $("#filter-program").value;
    const namesList = [...new Set([...Object.keys(theory), ...Object.keys(actual)])]
      .filter(id => (program === "all" || (program === "official"
        ? Object.prototype.hasOwnProperty.call(baseline, id)
        : !Object.prototype.hasOwnProperty.call(baseline, id))) &&
        (!selectedSubjects.length || selectedSubjects.some(s => subjectId(s) === id)));
    const max = Math.max(1, ...namesList.map(id => {
      const row = actual[id] || {};
      return Math.max(row.theory || 0, (row.actual || 0) + Math.max(0, (row.canceled || 0) - (row.recovered || 0)));
    }));
    if (!namesList.length) return '<p class="holiday-empty">Aucune séance pour les filtres choisis.</p>';
    return namesList.map(id => {
      const row = actual[id] || { name: id, actual: 0, canceled: 0, recovered: 0, key: subjectKey(id) }, name = row.name;
      const target = row.key ? theory[row.key] || 0 : 0;
      const actualWidth = Math.max(0, (row.actual / max) * 100), theoryWidth = Math.max(0, (target / max) * 100);
      const replacementWidth = Math.max(0, (Math.min(row.recovered, row.actual) / max) * 100);
      const unassuredHours = Math.max(0, row.canceled - row.recovered);
      const canceledNetWidth = Math.max(0, (unassuredHours / max) * 100);
      return '<div class="subject-row"><button type="button" class="subject-name subject-name-link" data-course-subject="' + escapeHtml(name) + '" title="Afficher tous les cours de ' + escapeHtml(name) + '">' + escapeHtml(name) + '</button>' +
        '<div class="bar-pair" title="' + hoursText(target) + ' de référence; ' + hoursText(row.actual) + ' assurées; dont ' + hoursText(row.recovered) + ' replanifiées; ' + hoursText(unassuredHours) + ' non assurées = max(0, ' + hoursText(row.canceled) + ' annulées − ' + hoursText(row.recovered) + ' replanifiées)"><div class="bar-track" title="' + hoursText(target) + ' de référence"><div class="bar-fill theory" style="width:' + theoryWidth + '%"></div></div>' +
        '<div class="bar-track subject-hours-track" title="' + hoursText(row.actual) + ' assurées' + (row.recovered ? ' dont ' + hoursText(row.recovered) + ' replanifiées' : '') + '"><div class="bar-segment assured-segment" style="width:' + actualWidth + '%"><span class="bar-segment replacement-segment" title="' + hoursText(row.recovered) + ' replanifiées, incluses dans les heures assurées" style="width:' + (actualWidth ? replacementWidth / actualWidth * 100 : 0) + '%"></span></div>' +
        '<div class="bar-segment canceled-segment" title="' + hoursText(unassuredHours) + ' non assurées = max(0, ' + hoursText(row.canceled) + ' annulées − ' + hoursText(row.recovered) + ' replanifiées)" style="width:' + canceledNetWidth + '%"></div></div></div>' +
        '<div class="subject-values"><span class="subject-reference">' + (row.key ? hoursText(target) + ' référence' : "hors référence") + '</span>' +
        '<button type="button" class="stat-link subject-actual" data-course-subject="' + escapeHtml(name) + '" data-course-assured="true"><strong>' + hoursText(row.actual) + '</strong><span> assurées</span></button>' +
        (row.recovered ? '<button type="button" class="stat-link subject-recovered" data-course-subject="' + escapeHtml(name) + '" data-course-recovered="true">dont ' + hoursText(row.recovered) + ' replanifiées</button>' : "") +
        (row.canceled ? '<button type="button" class="stat-link subject-canceled" data-course-subject="' + escapeHtml(name) + '" data-course-exceptions="true">' + hoursText(unassuredHours) + ' non assurées</button>' : "") + '</div></div>';
    }).join("");
  };
  const renderHomeworkDelayChart = homework => {
    const buckets = [
      { key: "negative", label: "Avant attribution", test: n => n < 0 },
      { key: "same", label: "Même jour", test: n => n === 0 },
      { key: "one", label: "1 jour", test: n => n === 1 },
      { key: "short", label: "2–3 jours", test: n => n >= 2 && n <= 3 },
      { key: "week", label: "4–7 jours", test: n => n >= 4 && n <= 7 },
      { key: "long", label: "> 7 jours", test: n => n > 7 },
      { key: "unknown", label: "Inconnu", test: n => !Number.isFinite(n) }
    ];
    const groups = new Map();
    for (const h of homework) {
      const label = subjectLabel(h.subject);
      const counts = groups.get(label) || Object.fromEntries(buckets.map(b => [b.key, 0]));
      const bucket = buckets.find(b => b.test(h.delay));
      counts[bucket.key]++; groups.set(label, counts);
    }
    if (!groups.size) return '<p class="holiday-empty">Aucun devoir pour ces filtres.</p>';
    const colors = { negative: "#8795a8", same: "#2874d0", one: "#13a58d", short: "#66b97a", week: "#d7a640", long: "#d47c44", unknown: "#d8dee8" };
    const legend = buckets.map(b => '<span><i style="background:' + colors[b.key] + '"></i>' + b.label + '</span>').join("");
    const rows = [...groups].sort((a, b) => a[0].localeCompare(b[0], "fr")).map(([subject, counts]) => {
      const total = Object.values(counts).reduce((a, b) => a + b, 0);
      const segments = buckets.filter(b => counts[b.key]).map(b => '<span class="delay-segment" style="width:' + (counts[b.key] / total * 100) + "%;background:" + colors[b.key] + '" title="' + escapeHtml(b.label + " : " + counts[b.key]) + '"></span>').join("");
      return '<div class="delay-row"><span class="delay-subject">' + escapeHtml(subject) + '</span><div class="delay-track">' + segments + '</div><strong>' + total + '</strong></div>';
    }).join("");
    return '<div class="delay-legend">' + legend + '</div>' + rows;
  };
  const renderNextDayChart = homework => {
    const rows = weekdays.map(day => ({ day, counts: {} }));
    const subjects = [...new Set(homework.filter(h => h.delay === 1).map(h => subjectLabel(h.subject)))].sort((a, b) => a.localeCompare(b, "fr"));
    if (!subjects.length) return '<p class="holiday-empty">Aucun devoir donné la veille pour le lendemain sur cette période.</p>';
    const byDay = new Map(rows.map(row => [row.day, row.counts]));
    for (const h of homework) if (h.delay === 1 && h.assigned) {
      const day = names[dateObj(h.assigned).getDay()], counts = byDay.get(day), subject = subjectLabel(h.subject);
      counts[subject] = (counts[subject] || 0) + 1;
    }
    const max = Math.max(1, ...rows.flatMap(row => subjects.map(subject => row.counts[subject] || 0)));
    const head = subjects.map(subject => '<th scope="col" title="' + escapeHtml(subject) + '">' + escapeHtml(subject) + '</th>').join("");
    const body = rows.map(row => '<tr><th scope="row">' + row.day + '</th>' + subjects.map(subject => {
      const n = row.counts[subject] || 0, level = n ? Math.max(1, Math.ceil(n / max * 5)) : 0;
      return '<td><span class="heat-cell heat-' + level + '" title="' + escapeHtml(row.day + " · " + subject + " : " + n) + '">' + (n || "—") + '</span></td>';
    }).join("") + '</tr>').join("");
    return '<div class="nextday-scroll"><table class="nextday-table"><thead><tr><th scope="col">Jour</th>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>';
  };
  const renderHomeworkChart = (homework, mode) => {
    if (mode === "subject") {
      const counts = {};
      for (const h of homework) counts[subjectLabel(h.subject)] = (counts[subjectLabel(h.subject)] || 0) + 1;
      const rows = Object.entries(counts).sort((a, b) => a[0].localeCompare(b[0], "fr"));
      const max = Math.max(1, ...rows.map(x => x[1]));
      return rows.length ? rows.map(([label, count]) => '<div class="weekday-row"><span title="' + escapeHtml(label) + '">' + escapeHtml(label) + '</span><div class="weekday-track"><div class="weekday-fill" style="width:' + (count / max * 100) + '%"></div></div><span class="weekday-count">' + count + '</span></div>').join("") : '<p class="holiday-empty">Aucun devoir pour ces filtres.</p>';
    }
    const counts = Object.fromEntries(weekdays.map(x => [x, 0]));
    for (const h of homework) if (h.due) counts[names[dateObj(h.due).getDay()]]++;
    const max = Math.max(1, ...Object.values(counts));
    return weekdays.map(day => '<div class="weekday-row"><span>' + day + '</span><div class="weekday-track"><div class="weekday-fill" style="width:' +
      (counts[day] / max * 100) + '%"></div></div><span class="weekday-count">' + counts[day] + '</span></div>').join("");
  };
  const renderHolidayList = impacts => {
    if (!impacts.length) return '<p class="holiday-empty">Aucun événement sur cette période.</p>';
    return impacts.map(x => {
      if (x.type === "course-event") {
        const time = minute => minute == null ? "" : String(Math.floor(minute / 60)).padStart(2, "0") + " h " + String(minute % 60).padStart(2, "0");
        const span = x.startMinute == null ? "" : time(x.startMinute) + (x.endMinute == null ? "" : "–" + time(x.endMinute));
        const references = x.canceledSubjects.length
          ? "Cours annulés correspondants : " + x.canceledSubjects.join(", ")
          : x.referenceDates.length ? "Dates de référence : " + x.referenceDates.map(formatDate).join(", ") : "Aucune date de référence comparable";
        const replaced = x.replacedSubjects.length ? "Matières habituelles : " + x.replacedSubjects.join(", ") : "Aucune matière habituelle identifiée";
        const hoverText = x.canceledSubjects.length ? references : replaced + " · " + references;
        return '<div class="holiday-item" title="' + escapeHtml(hoverText) + '"><span class="holiday-date">' + formatDate(x.date) +
          (span ? '<span class="secondary">' + escapeHtml(span) + '</span>' : '') + '</span><span class="holiday-name"><span>' + escapeHtml(x.label) + '</span><span class="secondary">' + escapeHtml(x.replacedSubjects.length ? "Remplace : " + x.replacedSubjects.join(", ") : "Matières habituelles non identifiées") + '</span></span><strong class="holiday-hours">' + hoursText(x.hours) + '</strong></div>';
      }
      const replacedSubjects = Object.keys(x.bySubject || {});
      const references = x.referenceDates?.length ? "Références : " + x.referenceDates.map(formatDate).join(", ") : "Aucune date de référence comparable";
      const replaced = replacedSubjects.length ? "Matières habituelles : " + replacedSubjects.join(", ") : "Aucune matière habituelle identifiée";
      return '<div class="holiday-item" title="' + escapeHtml(replaced + " · " + references) + '"><span class="holiday-date">' + formatDate(x.date) +
        '</span><span class="holiday-name"><span>' + escapeHtml(x.label) + '</span><span class="secondary">' + escapeHtml(x.estimated && replacedSubjects.length ? "Remplace : " + replacedSubjects.join(", ") : x.confidence || "Matières habituelles non identifiées") + '</span></span>' +
        '<strong class="holiday-hours">' + (x.estimated ? hoursText(x.hours) : "—") + '</strong></div>';
    }).join("");
  };
  const renderCoursesTable = () => {
    const rows = sorted(filteredCourses(), "courses");
    $("#courses-count").textContent = rows.length + " cours";
    $("#courses-body").innerHTML = rows.length ? rows.map(c => {
      const related = state.rows.replacements.filter(r => r.date === c.date && subjectId(r.subject) === subjectId(c.subject));
      const replacementLabel = related.length ? related.map(r => r.covered ? "Remplacé" : "Non assuré").join(", ") : "—";
      const time = c.startMinute == null ? "Horaire inconnu" : String(Math.floor(c.startMinute / 60)).padStart(2, "0") + ":" + String(c.startMinute % 60).padStart(2, "0");
      return '<tr><td>' + formatDate(c.date) + '<span class="secondary">' + time + '</span></td><td>' +
        hoursText(c.hours) + '</td><td><strong>' + escapeHtml(c.subject) + '</strong>' +
        (c.room ? '<span class="secondary">' + escapeHtml(c.room) + '</span>' : "") + '</td><td>' +
        escapeHtml(c.teacher || "—") + '</td><td><span class="pill ' + (c.canceled ? "bad" : "good") + '">' +
        escapeHtml(c.status) + '</span></td><td>' + escapeHtml(replacementLabel) + '</td></tr>';
    }).join("") : '<tr><td colspan="6" class="empty-row">Aucun cours pour ces filtres.</td></tr>';
  };
  const renderHomeworkTable = () => {
    const rows = sorted(filteredHomework(), "homework");
    $("#homework-count").textContent = rows.length + " devoirs";
    $("#homework-body").innerHTML = rows.length ? rows.map(h => '<tr><td>' + formatDate(h.due) + '</td><td><strong>' +
      escapeHtml(h.subject) + '</strong></td><td><strong>' + escapeHtml(h.title) + '</strong>' +
      (h.detail ? '<span class="secondary">' + escapeHtml(h.detail.slice(0, 300)) + '</span>' : "") +
      (h.attachments ? '<span class="secondary">' + h.attachments + ' pièce(s) jointe(s)</span>' : "") + '</td><td>' +
      formatDate(h.assigned) + '</td><td>' + delayText(h.delay) + (h.delay === 1 ? '<span class="pill warn">veille → lendemain</span>' : "") +
      '</td></tr>').join("") :
      '<tr><td colspan="5" class="empty-row">Aucun devoir pour ces filtres.</td></tr>';
  };
  const renderReplacementsTable = () => {
    const rows = sorted(filtered(state.rows.replacements), "replacements");
    $("#replacements-count").textContent = rows.length + " événements";
    $("#replacements-body").innerHTML = rows.length ? rows.map(r => '<tr><td>' + formatDate(r.date) + '</td><td><strong>' +
      escapeHtml(r.subject) + '</strong></td><td>' + escapeHtml(String(r.start || "—")) + ' – ' + escapeHtml(String(r.end || "—")) +
      '</td><td>' + hoursText(r.hours) + '</td><td>' + escapeHtml(r.teachers || "—") + '</td><td><span class="pill ' +
      (r.rattrapage ? "warn" : (r.covered ? "good" : "bad")) + '">' + (r.rattrapage ? "Rattrapage" + (r.replacementSubjects.length ? " · " + r.replacementSubjects.join(", ") : "") : (r.covered ? "Remplacé" : "Non assuré")) + '</span></td></tr>').join("") :
      '<tr><td colspan="6" class="empty-row">Aucun événement pour ces filtres.</td></tr>';
  };
  const render = () => {
    if (!state.source) return;
    const start = $("#filter-start").value, end = $("#filter-end").value;
    if (start && end && start > end) {
      setError("La date de début doit précéder la date de fin.");
      return;
    }
    $("#error-message").hidden = true;
    $("#period-title").textContent = (start ? formatDate(start) : "Début") + " — " + (end ? formatDate(end) : "Fin");
    renderStats(); renderCoursesTable(); renderHomeworkTable(); renderReplacementsTable();
  };
  $("#choose-file").addEventListener("click", () => $("#file-input").click());
  $("#replace-file").addEventListener("click", () => $("#file-input").click());
  $("#file-input").addEventListener("change", e => loadFile(e.target.files?.[0]));
  const zone = $("#drop-zone");
  for (const event of ["dragenter", "dragover"]) zone.addEventListener(event, e => { e.preventDefault(); zone.classList.add("drag-over"); });
  for (const event of ["dragleave", "drop"]) zone.addEventListener(event, e => { e.preventDefault(); zone.classList.remove("drag-over"); });
  zone.addEventListener("drop", e => loadFile(e.dataTransfer?.files?.[0]));
  for (const event of ["dragenter", "dragover"]) document.addEventListener(event, e => { if ([...(e.dataTransfer?.types || [])].includes("Files")) e.preventDefault(); });
  $("#filter-start").addEventListener("change", render);
  $("#filter-toggle").addEventListener("click", () => {
    const sidebar = $("#filter-sidebar"), narrow = matchMedia("(max-width: 960px)").matches;
    const stateClass = narrow ? "is-open" : "is-collapsed";
    const opened = !sidebar.classList.contains(stateClass);
    sidebar.classList.toggle(stateClass, opened);
    $("#filter-toggle").setAttribute("aria-expanded", String(opened));
    $("#filter-toggle").setAttribute("aria-label", opened ? "Réduire les filtres" : "Ouvrir les filtres");
    $("#filter-toggle").title = opened ? "Réduire les filtres" : "Ouvrir les filtres";
    $("#filter-toggle").textContent = opened ? "‹" : "›";
  });
  if (matchMedia("(max-width: 960px)").matches) {
    $("#filter-toggle").setAttribute("aria-expanded", "false");
    $("#filter-toggle").setAttribute("aria-label", "Ouvrir les filtres");
    $("#filter-toggle").title = "Ouvrir les filtres";
    $("#filter-toggle").textContent = "›";
  }
  $("#filter-end").addEventListener("change", render);
  $("#filter-program").addEventListener("change", render);
  $("#filter-subject").addEventListener("change", render);
  $("#filter-status").addEventListener("change", () => { state.courseStatusMode = null; render(); });
  $("#filter-search").addEventListener("input", render);
  const openCourseStats = (subject, mode = "all") => {
    state.courseStatusMode = mode === "assured" ? "assured" : null;
    [...$("#filter-subject").options].forEach(option => { option.selected = !!subject && subjectId(option.value) === subjectId(subject); });
    [...$("#filter-status").options].forEach(option => {
      const key = normalize(option.value);
      const isRedStatus = state.rows.courses.some(course => course.status === option.value && course.canceled);
      option.selected = mode === "exceptions" ? isRedStatus && !/planifi|changement de salle/.test(key) :
        mode === "recovered" ? /^(REMPLACEMENT|REMPLACE|RATTRAPAGE)(\b|$)/.test(key) :
        mode === "assured" && state.rows.courses.some(course => course.status === option.value && !course.canceled);
    });
    $$(".tab").forEach(tab => tab.classList.toggle("active", tab.dataset.view === "courses"));
    $$(".view").forEach(view => view.classList.toggle("active", view.id === "view-courses"));
    render();
  };
  $("#subject-chart").addEventListener("click", e => {
    const link = e.target.closest("[data-course-subject]");
    if (link) openCourseStats(link.dataset.courseSubject, link.dataset.courseExceptions === "true" ? "exceptions" : link.dataset.courseRecovered === "true" ? "recovered" : link.dataset.courseAssured === "true" ? "assured" : "all");
  });
  $("#kpi-hours").addEventListener("click", () => {
    openCourseStats(null, "assured");
  });
  $("#homework-chart-mode").addEventListener("change", render);
  $$("th[data-sort]").forEach(th => th.addEventListener("click", () => {
    const table = th.closest("#view-courses, #view-homework, #view-replacements")?.id.replace("view-", "");
    if (!table || !sortState[table]) return;
    const key = th.dataset.sort;
    sortState[table].direction = sortState[table].key === key ? -sortState[table].direction : 1;
    sortState[table].key = key;
    th.setAttribute("aria-sort", sortState[table].direction === 1 ? "ascending" : "descending");
    render();
  }));
  $("#reset-filters").addEventListener("click", () => {
    state.courseStatusMode = null;
    $("#filter-start").value = state.period?.start || "";
    $("#filter-end").value = lastFriday();
    $("#filter-program").value = "official";
    [...$("#filter-subject").options, ...$("#filter-status").options].forEach(option => { option.selected = false; });
    $("#filter-search").value = ""; $("#homework-chart-mode").value = "weekday"; render();
  });
  $$(".tab").forEach(tab => tab.addEventListener("click", () => {
    $$(".tab").forEach(x => x.classList.toggle("active", x === tab));
    $$(".view").forEach(x => x.classList.toggle("active", x.id === "view-" + tab.dataset.view));
  }));
  const bookmarkletLink = $("#bookmarklet-link");
  const mobileBookmarkletCode = $("#bookmarklet-code");
  const sourceScript = document.createElement("script");
  sourceScript.src = new URL("pronote-extracteur-console.js", document.baseURI).href;
  sourceScript.onload = () => {
    if (typeof window.extractPronoteData !== "function") {
      bookmarkletLink.textContent = "Script d’export introuvable";
      bookmarkletLink.setAttribute("aria-disabled", "true");
      return;
    }
    const bookmarklet = "javascript:(" + window.extractPronoteData.toString() + ")()";
    bookmarkletLink.setAttribute("href", bookmarklet);
    bookmarkletLink.textContent = "Exporter l’année scolaire";
    bookmarkletLink.removeAttribute("aria-disabled");
    mobileBookmarkletCode.value = bookmarklet;
  };
  sourceScript.onerror = () => {
    bookmarkletLink.textContent = "Script d’export introuvable";
    bookmarkletLink.setAttribute("aria-disabled", "true");
    $("#bookmarklet-load-error").hidden = false;
  };
  document.head.appendChild(sourceScript);
  bookmarkletLink.addEventListener("click", event => {
    event.preventDefault();
    toast("Ajoutez ce lien aux favoris, puis cliquez dessus depuis Pronote.");
  });
  $("#copy-bookmarklet").addEventListener("click", async () => {
    mobileBookmarkletCode.focus();
    mobileBookmarkletCode.select();
    try {
      await navigator.clipboard.writeText(mobileBookmarkletCode.value);
      toast("Code copié. Collez-le dans l’adresse du favori sur mobile.");
    } catch {
      toast("Code sélectionné : utilisez Copier dans le menu du navigateur.");
    }
  });
})();
