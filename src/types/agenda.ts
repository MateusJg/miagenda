export type EntryType = 'appointment' | 'medication' | 'event';

export type ReminderOffset = 0 | 5 | 10 | 15 | 30 | 60 | 1440 | 4320 | 10080 | 43200;
export type EventRepeat = "none" | "daily" | "weekly" | "monthly" | "yearly";

export type MedicationScheduleMode = 'fixed_times' | 'interval';

export interface AppointmentEntry {
  id: string;
  type: 'appointment';
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  durationMinutes: number;
  location: string;
  specialist: string;
  notes: string;
  reminderMinutes: ReminderOffset;
  completed: boolean;
  createdAt: string;
}

export type DeleteScope = "single" | "future" | "all";
export interface OccurrenceExceptions { excludedOccurrences?: string[]; stopBefore?: string; }

export interface MedicationEntry extends OccurrenceExceptions {
  id: string;
  type: 'medication';
  name: string;
  dosage: string;
  instructions: string;
  scheduleMode: MedicationScheduleMode;
  times: string[]; // HH:mm[]
  intervalHours: number;
  startTime: string; // HH:mm for interval mode
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD or ''
  weekdays: number[]; // 0..6 (empty = every day)
  active: boolean;
  reminderMinutes: ReminderOffset;
  notes: string;
  createdAt: string;
}

export interface EventEntry extends OccurrenceExceptions {
  id: string;
  type: 'event';
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm or ''
  allDay: boolean;
  priority: 'normal' | 'high';
  repeatYearly: boolean;
  repeat?: EventRepeat;
  reminderTime?: string;
  completedDates?: string[];
  location: string;
  notes: string;
  reminderMinutes: ReminderOffset;
  completed: boolean;
  createdAt: string;
}

export type AgendaEntry = AppointmentEntry | MedicationEntry | EventEntry;

export type DoseStatus = 'pending' | 'taken' | 'skipped';

export interface DoseLogRecord {
  status: 'taken' | 'skipped';
  timestamp: string;
}

export type DoseLogsMap = Record<string, DoseLogRecord>;

export interface SnoozeItem {
  id: string;
  key: string;
  title: string;
  body: string;
  itemType: EntryType;
  itemId: string;
  date: string;
  time: string;
  triggerAt: number;
}

export interface NotificationLogItem {
  id: string;
  title: string;
  body: string;
  itemType: EntryType;
  firedAt: string;
  status: 'sent' | 'confirmed' | 'snoozed';
}

export interface ActiveAlert {
  key: string;
  title: string;
  body: string;
  itemType: EntryType;
  itemId: string;
  date: string;
  time: string;
  firedAt: string;
}

export interface AppSettings {
  soundEnabled: boolean;
  defaultReminderMinutes: ReminderOffset;
  snoozeMinutes: number;
  theme: 'light' | 'dark';
}

export interface AgendaOccurrence {
  occurrenceKey: string;
  itemType: EntryType;
  itemId: string;
  date: string;
  time: string; // 'HH:mm' or '00:00' for all-day
  allDay?: boolean;
  reminderTime?: string;
  title: string;
  subtitle: string;
  metaParts: string[];
  notes?: string;
  completed: boolean;
  doseStatus?: DoseStatus;
  priority?: 'normal' | 'high';
  reminderMinutes: ReminderOffset;
}

export type ActiveView = 'today' | 'calendar' | 'medications' | 'notifications';
export type TypeFilter = 'all' | EntryType;
