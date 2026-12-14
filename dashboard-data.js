export const names = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
export const weekdays = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
export const baseline = {
    "FRANÇAIS": 4.5, "MATHÉMATIQUES": 4.5, "HISTOIRE-GÉOGRAPHIE-EMC": 3,
    "LV1": 4, "ARTS PLASTIQUES": 1, "ÉDUCATION MUSICALE": 1,
    "EPS": 4, "SVT": 1.5, "PHYSIQUE-CHIMIE": 1.5
  };
export const cleanSubject = value => String(value ?? "").replace(/&amp;|&#0*38;|&#x0*26;/gi, "&")
    .replace(/&amp;|&#0*38;|&#x0*26;/gi, "&").replace(/\s+/g, " ").trim();
export const normalize = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
export const isOfficialSubject = name => !!subjectKey(name);
export const dateValue = value => {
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
export const localDate = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
export const lastFriday = () => {
    const d = new Date();
    d.setDate(d.getDate() - ((d.getDay() + 2) % 7));
    return localDate(d);
  };
export const dateObj = s => s ? new Date(s + "T12:00:00") : null;
export const formatDate = s => {
    const d = dateObj(s);
    return d ? new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" }).format(d) : "—";
  };
export const escapeHtml = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const toArray = v => {
    if (Array.isArray(v)) return v;
    if (Array.isArray(v?.ListeElements)) return v.ListeElements;
    if (Array.isArray(v?.listeElements)) return v.listeElements;
    return [];
  };
export const unwrap = v => v?.dataSec?.data ?? v?.Donnees ?? v?.donnees ?? v;
export const getList = (v, keys) => {
    v = unwrap(v);
    for (const key of keys) {
      const row = toArray(v?.[key]);
      if (row.length || Array.isArray(v?.[key]) || Array.isArray(v?.[key]?.ListeElements)) return row;
    }
    return [];
  };
export const bool = v => v === true || v === 1 || v === "1" || String(v).toLowerCase() === "true" || String(v).toLowerCase() === "oui";
export const durationHours = v => {
    if (typeof v === "number") return v > 0 ? v / 2 : 0;
    const s = String(v ?? "");
    const h = s.match(/(\d+)\s*h\s*(\d{1,2})?/i);
    if (h) return +h[1] + (+h[2] || 0) / 60;
    const clock = s.match(/^(\d{1,2}):(\d{2})$/);
    if (clock) return +clock[1] + (+clock[2] / 60);
    const n = Number(s);
    return Number.isFinite(n) ? n : 0;
  };
export const courseHours = c => {
    const n = Number(c?.duree);
    return Number.isFinite(n) && n > 0 ? n / 2 : durationHours(c?.Duree);
  };
export const subjectOf = row => {
    const direct = row?.matiere?.Libelle || row?.Matiere?.Libelle || row?.Matiere || row?.matiere;
    if (typeof direct === "string" && direct) return cleanSubject(direct);
    const content = toArray(row?.ListeContenus || row?.listeContenus);
    const matter = content.find(x => Number(x?.Genre ?? x?.G) === 16) || content.find(x => x?.Numero || x?.N) || content[0];
    return cleanSubject(matter?.Libelle || matter?.L || "Matière inconnue");
  };
export const peopleFrom = (row, genre) => {
    const list = toArray(row?.ListeContenus || row?.listeContenus);
    return list.filter(x => Number(x?.Genre ?? x?.G) === genre).map(x => x?.Libelle || x?.L).filter(Boolean).join(", ");
  };
export const subjectKey = name => {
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
export const subjectId = name => subjectKey(name) || normalize(cleanSubject(name));
export const subjectLabel = name => subjectKey(name) || cleanSubject(name || "Matière inconnue");
export const getPayloadArrays = data => {
    const raw = data?.rawResponses || {};
    const courses = getList(raw.timetable, ["ListeCours", "listeCours", "Cours"]);
    const homework = getList(raw.homework, ["ListeTravauxAFaire", "listeTAF", "ListeDevoirs", "ListeTravaux"]);
    const replacements = getList(raw.replacements, ["listeCours", "ListeCours", "ListeRemplacements"]);
    return { courses, homework, replacements };
  };
export const getCalendar = data => {
    const c = data?.schoolCalendar ?? data?.calendrierScolaire ?? data?.calendar;
    return toArray(c?.ListeElements ? c : c?.listeJoursFeries ?? c);
  };
export const getRange = (data, rows) => {
    const m = data?.metadata || data?.meta || {};
    const requested = m.requestedPeriodInclusive || m.periodeInclusive || {};
    let start = dateValue(requested.start ?? requested.debut), end = dateValue(requested.end ?? requested.fin);
    const dates = rows.flatMap(group => group.map(r => dateValue(r.DateDuCours ?? r.PourLe ?? r.Date ?? r.date)).filter(Boolean)).sort();
    if (!start) start = dates[0] || "";
    if (!end) end = dates[dates.length - 1] || start;
    return { start, end };
  };
export const toCourse = raw => {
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
export const toHomework = raw => {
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
export const replacementCovered = r => toArray(r.ListeRemplacements || r.listeRemplacements).length > 0;
export const toReplacement = raw => {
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

export const dayDifference = (a, b) => {
  if (!a || !b) return null;
  const [ay, am, ad] = a.split("-").map(Number), [by, bm, bd] = b.split("-").map(Number);
  return Math.round((Date.UTC(ay, am - 1, ad) - Date.UTC(by, bm - 1, bd)) / 86400000);
};
export const displayHtmlText = value => {
  if (value == null) return "";
  const div = document.createElement("div");
  div.innerHTML = String(value);
  return (div.textContent || div.innerText || "").replace(/\s+/g, " ").trim();
};
export const isCanceled = c => bool(c?.estAnnule ?? c?.annule) || /annul|prof\.?\s*absent|enseignant absent/i.test(String(c?.Statut?.Libelle || c?.Statut || c?.statut || ""));
export const isRecoveryStatus = status => /^(REMPLACEMENT|REMPLACE|RATTRAPAGE)(\b|$)/.test(normalize(status));
export const dateWithin = (date, start, end) => !!date && date >= start && date <= end;
