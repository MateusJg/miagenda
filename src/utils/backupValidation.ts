import type { AppointmentEntry, MedicationEntry, EventEntry, DoseLogsMap, AppSettings } from '../types/agenda';

type Obj = Record<string, unknown>;
const obj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const strings = (v: Obj, keys: string[]) => keys.every(k => typeof v[k] === 'string');
const date = (v: unknown): boolean => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v;
const time = (v: unknown): boolean => typeof v === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v);
const integer = (v: unknown, min: number, max: number) => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
const reminder = (v: unknown) => [0,5,10,15,30,60,1440,4320,10080,43200].includes(v as number);
const exceptions = (v: Obj, check: (x: unknown)=>boolean) => (v.excludedOccurrences === undefined || (Array.isArray(v.excludedOccurrences) && v.excludedOccurrences.every(check))) && (v.stopBefore === undefined || check(v.stopBefore));
const doseDate = (v: unknown) => typeof v === "string" && date(v.slice(0,10)) && v[10] === "T" && time(v.slice(11));
const common = (v: Obj) => strings(v,['id','notes','createdAt']) && !!v.id && reminder(v.reminderMinutes);
const list = (v: unknown, check: (x: Obj) => boolean): boolean => Array.isArray(v) && v.every(x => obj(x) && common(x) && check(x)) && new Set(v.map(x => x.id)).size === v.length;
export function isValidBackup(v: unknown): v is {version: 1; appointments: AppointmentEntry[]; medications: MedicationEntry[]; events: EventEntry[]; doseLogs: DoseLogsMap; settings: AppSettings} {
  if (!obj(v) || v.version !== 1) return false;
  return list(v.appointments, x => x.type === 'appointment' && strings(x,['title','location','specialist']) && date(x.date) && time(x.time) && integer(x.durationMinutes,0,1440) && typeof x.completed === 'boolean') &&
    list(v.medications, x => x.type === 'medication' && exceptions(x,doseDate) && strings(x,['name','dosage','instructions']) && date(x.startDate) && (x.endDate === '' || (date(x.endDate) && String(x.endDate) >= String(x.startDate))) && ['fixed_times','interval'].includes(String(x.scheduleMode)) && Array.isArray(x.times) && x.times.every(time) && (x.scheduleMode !== 'fixed_times' || x.times.length > 0) && integer(x.intervalHours,1,24) && time(x.startTime) && Array.isArray(x.weekdays) && x.weekdays.every(d => integer(d,0,6)) && typeof x.active === 'boolean') &&
    list(v.events, x => x.type === 'event' && exceptions(x,date) && strings(x,['title','location']) && date(x.date) && (time(x.time) || (x.allDay === true && x.time === '')) && typeof x.allDay === 'boolean' && typeof x.repeatYearly === 'boolean' && (x.repeat === undefined || ['none','daily','weekly','monthly','yearly'].includes(String(x.repeat))) && (x.reminderTime === undefined || time(x.reminderTime)) && (x.completedDates === undefined || (Array.isArray(x.completedDates) && x.completedDates.every(date))) && typeof x.completed === 'boolean' && ['normal','high'].includes(String(x.priority))) &&
    obj(v.doseLogs) && Object.values(v.doseLogs).every(x => obj(x) && ['taken','skipped'].includes(String(x.status)) && typeof x.timestamp === 'string' && !isNaN(Date.parse(x.timestamp))) &&
    obj(v.settings) && typeof v.settings.soundEnabled === 'boolean' && reminder(v.settings.defaultReminderMinutes) && integer(v.settings.snoozeMinutes,1,1440) && ['light','dark'].includes(String(v.settings.theme));
}
