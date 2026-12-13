import type {
  AgendaOccurrence,
  AppointmentEntry,
  DoseLogsMap,
  DoseStatus,
  EventEntry,
  MedicationEntry,
  ReminderOffset,
  OccurrenceExceptions, DeleteScope,
} from '../types/agenda';

const WEEKDAYS_SHORT_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const WEEKDAYS_LONG_ES = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];
const MONTHS_ES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayISO(): string {
  return formatDateISO(new Date());
}

export function parseDateISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

export function addDaysISO(iso: string, days: number): string {
  const dt = parseDateISO(iso);
  dt.setDate(dt.getDate() + days);
  return formatDateISO(dt);
}

export function formatLongDateES(iso: string): string {
  const dt = parseDateISO(iso);
  const wd = WEEKDAYS_LONG_ES[dt.getDay()];
  const day = dt.getDate();
  const month = MONTHS_ES[dt.getMonth()];
  const year = dt.getFullYear();
  return `${wd}, ${day} de ${month} de ${year}`;
}

export function formatShortDateES(iso: string): string {
  const dt = parseDateISO(iso);
  const day = dt.getDate();
  const month = MONTHS_ES[dt.getMonth()].slice(0, 3);
  return `${day} ${month}`;
}

export function formatMonthYearES(year: number, monthIndex: number): string {
  const month = MONTHS_ES[monthIndex];
  return `${month.charAt(0).toUpperCase() + month.slice(1)} ${year}`;
}

export function getWeekStrip(selectedISO: string) {
  const todayISO = getTodayISO();
  const center = parseDateISO(selectedISO);
  // Start strip on Monday of selectedISO's week
  const dayOfWeek = center.getDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(center);
  monday.setDate(center.getDate() + mondayOffset);

  return Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(monday);
    dt.setDate(monday.getDate() + i);
    const iso = formatDateISO(dt);
    return {
      iso,
      weekdayShort: WEEKDAYS_SHORT_ES[dt.getDay()],
      dayNumber: dt.getDate(),
      isToday: iso === todayISO,
    };
  });
}

export interface CalendarCell {
  iso: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
}

export function getMonthCalendarGrid(year: number, monthIndex: number): CalendarCell[] {
  const todayISO = getTodayISO();
  const firstDay = new Date(year, monthIndex, 1);
  const startDayOfWeek = firstDay.getDay(); // 0=Sun..6=Sat
  const leadingDays = startDayOfWeek === 0 ? 6 : startDayOfWeek - 1; // Monday start

  const gridStart = new Date(year, monthIndex, 1 - leadingDays);
  const cells: CalendarCell[] = [];

  for (let i = 0; i < 42; i++) {
    const dt = new Date(gridStart);
    dt.setDate(gridStart.getDate() + i);
    const iso = formatDateISO(dt);
    cells.push({
      iso,
      dayNumber: dt.getDate(),
      inCurrentMonth: dt.getMonth() === monthIndex,
      isToday: iso === todayISO,
    });
  }

  return cells;
}

export function makeDoseKey(medId: string, dateISO: string, time: string): string {
  return `${medId}::${dateISO}::${time}`;
}

export function occurrenceAllowed(entry: OccurrenceExceptions, key: string): boolean {
  return !(entry.excludedOccurrences ?? []).includes(key) && (!entry.stopBefore || key < entry.stopBefore);
}
export function excludeOccurrence<T extends OccurrenceExceptions>(entry: T, key: string, scope: Exclude<DeleteScope, 'all'>): T {
  return scope === 'single' ? {...entry, excludedOccurrences: [...new Set([...(entry.excludedOccurrences ?? []), key])]} : {...entry, stopBefore: entry.stopBefore && entry.stopBefore < key ? entry.stopBefore : key};
}
export function getMedicationDoseTimesForDate(
  med: MedicationEntry,
  dateISO: string
): string[] {
  if (!med.active) return [];
  if (dateISO < med.startDate) return [];
  if (med.endDate && dateISO > med.endDate) return [];

  const dt = parseDateISO(dateISO);
  if (med.weekdays.length > 0 && !med.weekdays.includes(dt.getDay())) {
    return [];
  }

  if (med.scheduleMode === 'fixed_times') {
    return Array.from(new Set(med.times.filter(Boolean))).sort().filter(t => occurrenceAllowed(med, `${dateISO}T${t}`));
  }

  // Interval mode
  const interval = Math.max(1, Math.min(24, Math.round(med.intervalHours || 8)));
  const [startH, startM] = (med.startTime || '08:00').split(':').map(Number);
  const startTotal = (startH || 0) * 60 + (startM || 0);
  const times: string[] = [];
  // Preserve the interval across midnight, anchored to the first treatment day.
  const dayIndex = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86400000;
  const elapsed = (dayIndex(dateISO) - dayIndex(med.startDate)) * 1440;
  const step = interval * 60;
  let current = elapsed === 0 ? startTotal : ((startTotal - elapsed) % step + step) % step;
  while (current < 24 * 60) {
    const hh = String(Math.floor(current / 60)).padStart(2, '0');
    const mm = String(current % 60).padStart(2, '0');
    times.push(`${hh}:${mm}`);
    current += interval * 60;
  }
  return times.filter(t => occurrenceAllowed(med, `${dateISO}T${t}`));
}

export function eventRepeat(event: EventEntry) { return event.repeat ?? (event.repeatYearly ? 'yearly' : 'none'); }
export function eventCompleted(event: EventEntry, date: string) { return eventRepeat(event) === 'none' ? event.completed : (event.completedDates ?? (event.completed ? [event.date] : [])).includes(date); }
export function matchesEventOnDate(event: EventEntry, dateISO: string): boolean {
  if (dateISO < event.date || !occurrenceAllowed(event, dateISO)) return false;
  if (event.date === dateISO) return true;
  switch (eventRepeat(event)) {
    case 'daily': return true;
    case 'weekly': return (Date.parse(dateISO+'T00:00:00Z')-Date.parse(event.date+'T00:00:00Z')) % (7*86400000) === 0;
    case 'monthly': return event.date.slice(8) === dateISO.slice(8);
    case 'yearly': return event.date.slice(5) === dateISO.slice(5);
    default: return false;
  }
}

export function getOccurrencesForDate(
  dateISO: string,
  appointments: AppointmentEntry[],
  medications: MedicationEntry[],
  events: EventEntry[],
  doseLogs: DoseLogsMap
): AgendaOccurrence[] {
  const list: AgendaOccurrence[] = [];

  for (const appt of appointments) {
    if (appt.date !== dateISO) continue;
    const metaParts: string[] = ['Cita'];
    if (appt.durationMinutes) metaParts.push(`${appt.durationMinutes} min`);
    if (appt.specialist) metaParts.push(appt.specialist);
    if (appt.location) metaParts.push(appt.location);

    list.push({
      occurrenceKey: `appt::${appt.id}::${dateISO}`,
      itemType: 'appointment',
      itemId: appt.id,
      date: dateISO,
      time: appt.time,
      title: appt.title,
      subtitle: appt.specialist || appt.location || 'Cita programada',
      metaParts,
      notes: appt.notes,
      completed: appt.completed,
      reminderMinutes: appt.reminderMinutes,
    });
  }

  for (const med of medications) {
    const times = getMedicationDoseTimesForDate(med, dateISO);
    for (const time of times) {
      const doseKey = makeDoseKey(med.id, dateISO, time);
      const log = doseLogs[doseKey];
      const doseStatus: DoseStatus = log ? log.status : 'pending';
      const metaParts = ['Medicamento', med.dosage];
      if (med.instructions) metaParts.push(med.instructions);

      list.push({
        occurrenceKey: doseKey,
        itemType: 'medication',
        itemId: med.id,
        date: dateISO,
        time,
        title: med.name,
        subtitle: med.dosage,
        metaParts,
        notes: med.notes,
        completed: doseStatus === 'taken',
        doseStatus,
        reminderMinutes: med.reminderMinutes,
      });
    }
  }

  for (const ev of events) {
    if (!matchesEventOnDate(ev, dateISO)) continue;
    const metaParts = [ev.priority === 'high' ? 'Evento prioritario' : 'Evento'];
    if (ev.allDay) metaParts.push('Todo el día');
    if (ev.location) metaParts.push(ev.location);
    if (eventRepeat(ev) !== 'none') metaParts.push(({none:'',daily:'Diario',weekly:'Semanal',monthly:'Mensual',yearly:'Anual'})[eventRepeat(ev)]);

    list.push({
      occurrenceKey: `event::${ev.id}::${dateISO}`,
      itemType: 'event',
      itemId: ev.id,
      date: dateISO,
      time: ev.allDay ? '00:00' : ev.time || '09:00',
      allDay: ev.allDay,
      title: ev.title,
      subtitle: ev.location || (ev.allDay ? 'Todo el día' : 'Recordatorio'),
      metaParts,
      notes: ev.notes,
      completed: eventCompleted(ev, dateISO),
      reminderTime: ev.reminderTime,
      priority: ev.priority,
      reminderMinutes: ev.reminderMinutes,
    });
  }

  list.sort((a, b) => {
    if (a.allDay && !b.allDay) return -1;
    if (!a.allDay && b.allDay) return 1;
    return a.time.localeCompare(b.time);
  });

  return list;
}

export function formatReminderLabel(minutes: ReminderOffset): string {
  switch (minutes) {
    case 0:
      return 'A la hora exacta';
    case 5:
      return '5 min antes';
    case 10:
      return '10 min antes';
    case 15:
      return '15 min antes';
    case 30:
      return '30 min antes';
    case 60:
      return '1 hora antes';
    case 1440: return '1 día antes';
    case 4320: return '3 días antes';
    case 10080: return '1 semana antes';
    case 43200: return '1 mes antes (30 días)';
    default:
      return `${minutes} min antes`;
  }
}

export function combineDateAndTime(dateISO: string, timeHHMM: string): Date {
  const [y, m, d] = dateISO.split('-').map(Number);
  const [hh, mm] = (timeHHMM || '09:00').split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0);
}

export function formatTime12(time: string): string {
  const [h, m] = time.split(':').map(Number);
  if (!/^\d{2}:\d{2}$/.test(time) || h > 23 || m > 59) return time;
  return `${String(h % 12 || 12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}


export type AgendaPeriod = 'day' | 'week' | 'month' | 'year' | 'all';
export function getPeriodBounds(date: string, period: AgendaPeriod): [string, string] {
  const d = parseDateISO(date);
  if (period === 'week') { const week = getWeekStrip(date); return [week[0].iso, week[6].iso]; }
  if (period === 'month') return [formatDateISO(new Date(d.getFullYear(), d.getMonth(), 1)), formatDateISO(new Date(d.getFullYear(), d.getMonth()+1, 0))];
  if (period === 'year') return [`${d.getFullYear()}-01-01`, `${d.getFullYear()}-12-31`];
  return [date, date];
}
export function getOccurrencesForPeriod(date: string, period: AgendaPeriod, appointments: AppointmentEntry[], medications: MedicationEntry[], events: EventEntry[], doseLogs: DoseLogsMap, today = getTodayISO()): AgendaOccurrence[] {
  let [start, end] = getPeriodBounds(date, period);
  if (period === 'all') {
    const dates = [date, today, ...appointments.map(a=>a.date), ...events.map(e=>e.date), ...medications.flatMap(m=>[m.startDate, m.endDate]), ...Object.keys(doseLogs).map(k=>k.split('::')[1])].filter((d): d is string => Boolean(d) && /^\d{4}-\d{2}-\d{2}$/.test(d!)).sort();
    start = dates[0]; end = dates[dates.length-1];
  }
  const result: AgendaOccurrence[] = [];
  for (let day = start; day <= end; day = addDaysISO(day, 1)) {
    result.push(...getOccurrencesForDate(day, appointments, medications, events, doseLogs));
  }
  return result;
}
