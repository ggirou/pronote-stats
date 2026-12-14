import { buildWeeks, calculateHolidayImpacts, calculateEvents } from './dashboard-calculations.js';

export const createRenderer = context => {
  const { $, state, formatDate, escapeHtml, normalize, subjectKey, subjectId, subjectLabel, hoursText, delayText, dateObj, names, weekdays, baseline, selectedValues, sorted, filtered, filteredCourses, filteredHomework, setError } = context;
  const currentHolidayImpacts = courses => calculateHolidayImpacts(courses, state.calendar, $("#filter-start").value, $("#filter-end").value);
  const currentWeeks = () => buildWeeks($("#filter-start").value, $("#filter-end").value, state.calendar, state.calendarAvailable);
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
  return { render };
};
