import {
  AppointmentEntry,
  AppSettings,
  EventEntry,
  MedicationEntry,
} from '../types/agenda';
export function createInitialSeedData(): {
  appointments: AppointmentEntry[];
  medications: MedicationEntry[];
  events: EventEntry[];
} {
  return { appointments: [], medications: [], events: [] };
}

export const DEFAULT_SETTINGS: AppSettings = {
  soundEnabled: true,
  defaultReminderMinutes: 15,
  snoozeMinutes: 10,
  theme: 'light',
};
