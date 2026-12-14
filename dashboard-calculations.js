import { dateValue, dateObj, localDate, normalize, dayDifference, dateWithin, names, subjectKey } from './dashboard-data.js';
export const holidayEvents = calendar => calendar.map(x => ({
    label: x.Libelle || x.libelle || x.label || "Férié / fermeture",
    start: dateValue(x.start ?? x.dateDebut ?? x.DateDebut ?? x.debut),
    end: dateValue(x.end ?? x.dateFin ?? x.DateFin ?? x.fin)
  })).filter(x => x.start && x.end);
export const isoWeek = d => {
    const u = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    u.setUTCDate(u.getUTCDate() + 4 - (u.getUTCDay() || 7));
    return Math.ceil((((u - new Date(Date.UTC(u.getUTCFullYear(), 0, 1))) / 86400000) + 1) / 7);
  };
export const buildWeeks = (start, end, holidays, calendarAvailable) => {
    if (!start || !end) return [];
    const vacations = holidays.filter(x => /vacance/i.test(x.label));
    if (!calendarAvailable) return [];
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
export const calculateHolidayImpacts = (courses, calendar, start, end) => {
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
export const calculateEvents = (courses, calendar, impacts, start, end) => {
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
