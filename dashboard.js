import { names, weekdays, baseline, cleanSubject, normalize, isOfficialSubject, dateValue, localDate, lastFriday, dateObj, formatDate, escapeHtml, toArray, bool, durationHours, courseHours, subjectOf, peopleFrom, subjectKey, subjectId, subjectLabel, getPayloadArrays, getCalendar, getRange, toCourse, toHomework, toReplacement } from './dashboard-data.js';
import { holidayEvents } from './dashboard-calculations.js';
import { createRenderer } from './dashboard-render.js';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const state = { source: null, fileName: "", rows: { courses: [], homework: [], replacements: [] }, calendar: [], calendarAvailable: false, period: null, courseStatusMode: null };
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
  const hoursText = n => new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(n || 0) + " h";
  const delayText = n => n == null ? "—" : (n === 1 ? "1 jour" : n + " jours");
  const listFind = (obj, path) => path.reduce((v, k) => v?.[k], obj);
  const displayHtmlText = value => {
    if (value == null) return "";
    const div = document.createElement("div");
    div.innerHTML = String(value);
    return (div.textContent || div.innerText || "").replace(/\s+/g, " ").trim();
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
        renderer.render();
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
  const renderer = createRenderer({ $, state, formatDate, escapeHtml, normalize, subjectKey, subjectId, subjectLabel, hoursText, delayText, dateObj, names, weekdays, baseline, selectedValues, sorted, filtered, filteredCourses, filteredHomework, setError });

  $("#choose-file").addEventListener("click", () => $("#file-input").click());
  $("#replace-file").addEventListener("click", () => $("#file-input").click());
  $("#file-input").addEventListener("change", e => loadFile(e.target.files?.[0]));
  const zone = $("#drop-zone");
  for (const event of ["dragenter", "dragover"]) zone.addEventListener(event, e => { e.preventDefault(); zone.classList.add("drag-over"); });
  for (const event of ["dragleave", "drop"]) zone.addEventListener(event, e => { e.preventDefault(); zone.classList.remove("drag-over"); });
  zone.addEventListener("drop", e => loadFile(e.dataTransfer?.files?.[0]));
  for (const event of ["dragenter", "dragover"]) document.addEventListener(event, e => { if ([...(e.dataTransfer?.types || [])].includes("Files")) e.preventDefault(); });
  $("#filter-start").addEventListener("change", renderer.render);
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
  $("#filter-end").addEventListener("change", renderer.render);
  $("#filter-program").addEventListener("change", renderer.render);
  $("#filter-subject").addEventListener("change", renderer.render);
  $("#filter-status").addEventListener("change", () => { state.courseStatusMode = null; renderer.render(); });
  $("#filter-search").addEventListener("input", renderer.render);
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
    renderer.render();
  };
  $("#subject-chart").addEventListener("click", e => {
    const link = e.target.closest("[data-course-subject]");
    if (link) openCourseStats(link.dataset.courseSubject, link.dataset.courseExceptions === "true" ? "exceptions" : link.dataset.courseRecovered === "true" ? "recovered" : link.dataset.courseAssured === "true" ? "assured" : "all");
  });
  $("#kpi-hours").addEventListener("click", () => {
    openCourseStats(null, "assured");
  });
  $("#homework-chart-mode").addEventListener("change", renderer.render);
  $$("th[data-sort]").forEach(th => th.addEventListener("click", () => {
    const table = th.closest("#view-courses, #view-homework, #view-replacements")?.id.replace("view-", "");
    if (!table || !sortState[table]) return;
    const key = th.dataset.sort;
    sortState[table].direction = sortState[table].key === key ? -sortState[table].direction : 1;
    sortState[table].key = key;
    th.setAttribute("aria-sort", sortState[table].direction === 1 ? "ascending" : "descending");
    renderer.render();
  }));
  $("#reset-filters").addEventListener("click", () => {
    state.courseStatusMode = null;
    $("#filter-start").value = state.period?.start || "";
    $("#filter-end").value = lastFriday();
    $("#filter-program").value = "official";
    [...$("#filter-subject").options, ...$("#filter-status").options].forEach(option => { option.selected = false; });
    $("#filter-search").value = ""; $("#homework-chart-mode").value = "weekday"; renderer.render();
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
