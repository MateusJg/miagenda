import { useCallback, useEffect, useRef, useState } from 'react';
import { createInitialSeedData, DEFAULT_SETTINGS } from '../data/defaultData';
import {
  AppointmentEntry,
  AppSettings,
  DoseLogsMap,
  DoseStatus,
  EventEntry,
  MedicationEntry,
  NotificationLogItem,
  SnoozeItem,
} from '../types/agenda';
import { isValidBackup } from '../utils/backupValidation';
import { makeDoseKey } from '../utils/dateUtils';
import {
  DeviceStorageInfo,
  getDeviceStorageMetrics,
  idbGetAll,
  idbSet,
  idbSetMany,
  requestPersistentDeviceStorage,
} from '../utils/localDb';

const KEYS = {
  SEEDED: 'claria_seeded_v1',
  APPOINTMENTS: 'claria_appointments_v1',
  MEDICATIONS: 'claria_medications_v1',
  EVENTS: 'claria_events_v1',
  DOSE_LOGS: 'claria_dose_logs_v1',
  SNOOZES: 'claria_snoozes_v1',
  NOTIF_LOGS: 'claria_notif_logs_v1',
  TRIGGERED: 'claria_triggered_keys_v1',
  SETTINGS: 'claria_settings_v1',
};

const ALL_KEYS = Object.values(KEYS);

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

const demoIds = new Set(['appt-seed-1', 'appt-seed-2', 'med-seed-1', 'med-seed-2', 'event-seed-1']);
function withoutExamples<T extends { id: string }>(items: T[]): T[] {
  return items.filter(item => !demoIds.has(item.id));
}

function initializeData() {
  let alreadySeeded: string | null = null;
  try { alreadySeeded = localStorage.getItem(KEYS.SEEDED); } catch { /* storage unavailable */ }
  if (!alreadySeeded) {
    const seed = createInitialSeedData();
    writeStorage(KEYS.APPOINTMENTS, seed.appointments);
    writeStorage(KEYS.MEDICATIONS, seed.medications);
    writeStorage(KEYS.EVENTS, seed.events);
    try {
      localStorage.setItem(KEYS.SEEDED, '1');
    } catch {
      // Ignore
    }
    return { ...seed, wasSeededNow: true };
  }
  return {
    appointments: withoutExamples(readStorage<AppointmentEntry[]>(KEYS.APPOINTMENTS, [])),
    medications: withoutExamples(readStorage<MedicationEntry[]>(KEYS.MEDICATIONS, [])),
    events: withoutExamples(readStorage<EventEntry[]>(KEYS.EVENTS, [])),
    wasSeededNow: false,
  };
}

export function useAgendaStorage() {
  const [initial] = useState(initializeData);
  const [appointments, setAppointments] = useState<AppointmentEntry[]>(initial.appointments);
  const [medications, setMedications] = useState<MedicationEntry[]>(initial.medications);
  const [events, setEvents] = useState<EventEntry[]>(initial.events);
  const [doseLogs, setDoseLogs] = useState<DoseLogsMap>(() =>
    readStorage<DoseLogsMap>(KEYS.DOSE_LOGS, {})
  );
  const [snoozes, setSnoozes] = useState<SnoozeItem[]>(() =>
    readStorage<SnoozeItem[]>(KEYS.SNOOZES, [])
  );
  const [notificationLogs, setNotificationLogs] = useState<NotificationLogItem[]>(() =>
    readStorage<NotificationLogItem[]>(KEYS.NOTIF_LOGS, [])
  );
  const [triggeredKeys, setTriggeredKeys] = useState<Record<string, number>>(() =>
    readStorage<Record<string, number>>(KEYS.TRIGGERED, {})
  );
  const [settings, setSettings] = useState<AppSettings>(() =>
    readStorage<AppSettings>(KEYS.SETTINGS, DEFAULT_SETTINGS)
  );

  const [storageInfo, setStorageInfo] = useState<DeviceStorageInfo>({
    idbActive: false,
    supportedPersist: false,
    persisted: false,
    usageBytes: null,
    quotaBytes: null,
    lastSavedAt: null,
  });

  const idbReadyRef = useRef(false);
  const [ready, setReady] = useState(false);

  const refreshMetrics = useCallback(async (idbActive: boolean, savedAt?: string) => {
    const metrics = await getDeviceStorageMetrics();
    setStorageInfo((prev) => ({
      ...metrics,
      idbActive,
      lastSavedAt: savedAt ?? prev.lastSavedAt,
    }));
  }, []);

  // Hydrate from IndexedDB on startup (protects against iOS Safari 7-day localStorage eviction)
  useEffect(() => {
    let cancelled = false;

    const hydrate = async () => {
      const idbData = await idbGetAll(ALL_KEYS);
      if (cancelled) return;

      const idbAvailable = idbData !== null;

      if (idbData && idbData[KEYS.SEEDED] && initial.wasSeededNow) {
        // localStorage was wiped while IndexedDB survived -> restore from IndexedDB
        if (Array.isArray(idbData[KEYS.APPOINTMENTS])) {
          const appts = withoutExamples(idbData[KEYS.APPOINTMENTS] as AppointmentEntry[]);
          setAppointments(appts);
          writeStorage(KEYS.APPOINTMENTS, appts);
        }
        if (Array.isArray(idbData[KEYS.MEDICATIONS])) {
          const meds = withoutExamples(idbData[KEYS.MEDICATIONS] as MedicationEntry[]);
          setMedications(meds);
          writeStorage(KEYS.MEDICATIONS, meds);
        }
        if (Array.isArray(idbData[KEYS.EVENTS])) {
          const evs = withoutExamples(idbData[KEYS.EVENTS] as EventEntry[]);
          setEvents(evs);
          writeStorage(KEYS.EVENTS, evs);
        }
        if (idbData[KEYS.DOSE_LOGS] && typeof idbData[KEYS.DOSE_LOGS] === 'object') {
          const logs = idbData[KEYS.DOSE_LOGS] as DoseLogsMap;
          setDoseLogs(logs);
          writeStorage(KEYS.DOSE_LOGS, logs);
        }
        if (Array.isArray(idbData[KEYS.SNOOZES])) {
          const snz = idbData[KEYS.SNOOZES] as SnoozeItem[];
          setSnoozes(snz);
          writeStorage(KEYS.SNOOZES, snz);
        }
        if (Array.isArray(idbData[KEYS.NOTIF_LOGS])) {
          const nlogs = idbData[KEYS.NOTIF_LOGS] as NotificationLogItem[];
          setNotificationLogs(nlogs);
          writeStorage(KEYS.NOTIF_LOGS, nlogs);
        }
        if (idbData[KEYS.TRIGGERED] && typeof idbData[KEYS.TRIGGERED] === 'object') {
          const trig = idbData[KEYS.TRIGGERED] as Record<string, number>;
          setTriggeredKeys(trig);
          writeStorage(KEYS.TRIGGERED, trig);
        }
        if (idbData[KEYS.SETTINGS] && typeof idbData[KEYS.SETTINGS] === 'object') {
          const st = idbData[KEYS.SETTINGS] as AppSettings;
          setSettings(st);
          writeStorage(KEYS.SETTINGS, st);
        }
      } else if (idbAvailable) {
        // Sync initial state into IndexedDB
        await idbSetMany({
          [KEYS.SEEDED]: '1',
          [KEYS.APPOINTMENTS]: initial.appointments,
          [KEYS.MEDICATIONS]: initial.medications,
          [KEYS.EVENTS]: initial.events,
          [KEYS.DOSE_LOGS]: readStorage<DoseLogsMap>(KEYS.DOSE_LOGS, {}),
          [KEYS.SNOOZES]: readStorage<SnoozeItem[]>(KEYS.SNOOZES, []),
          [KEYS.NOTIF_LOGS]: readStorage<NotificationLogItem[]>(KEYS.NOTIF_LOGS, []),
          [KEYS.TRIGGERED]: readStorage<Record<string, number>>(KEYS.TRIGGERED, {}),
          [KEYS.SETTINGS]: readStorage<AppSettings>(KEYS.SETTINGS, DEFAULT_SETTINGS),
        });
      }

      if (cancelled) return;
      idbReadyRef.current = true;
      try { localStorage.setItem(KEYS.SEEDED, '1'); } catch { /* unavailable */ }
      setReady(true);
      await refreshMetrics(idbAvailable, new Date().toISOString());
    };

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [initial, refreshMetrics]);

  const persistKey = useCallback(
    <T,>(key: string, value: T) => {
      if (!idbReadyRef.current) return;
      writeStorage(key, value);
      if (idbReadyRef.current) {
        void idbSet(key, value).then((ok) => {
          if (ok) {
            void refreshMetrics(true, new Date().toISOString());
          }
        });
      }
    },
    [refreshMetrics, ready]
  );

  useEffect(() => persistKey(KEYS.APPOINTMENTS, appointments), [appointments, persistKey, ready]);
  useEffect(() => persistKey(KEYS.MEDICATIONS, medications), [medications, persistKey, ready]);
  useEffect(() => persistKey(KEYS.EVENTS, events), [events, persistKey, ready]);
  useEffect(() => persistKey(KEYS.DOSE_LOGS, doseLogs), [doseLogs, persistKey]);
  useEffect(() => persistKey(KEYS.SNOOZES, snoozes), [snoozes, persistKey]);
  useEffect(() => persistKey(KEYS.NOTIF_LOGS, notificationLogs), [notificationLogs, persistKey]);
  useEffect(() => persistKey(KEYS.TRIGGERED, triggeredKeys), [triggeredKeys, persistKey]);

  useEffect(() => {
    persistKey(KEYS.SETTINGS, settings);
    if (settings.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [settings, persistKey]);

  const requestDevicePersistence = useCallback(async () => {
    const granted = await requestPersistentDeviceStorage();
    await refreshMetrics(storageInfo.idbActive);
    return granted;
  }, [refreshMetrics, storageInfo.idbActive]);

  const upsertAppointment = useCallback((entry: AppointmentEntry) => {
    setAppointments((prev) => {
      const exists = prev.some((a) => a.id === entry.id);
      return exists ? prev.map((a) => (a.id === entry.id ? entry : a)) : [entry, ...prev];
    });
  }, []);

  const deleteAppointment = useCallback((id: string) => {
    setAppointments((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const toggleAppointmentComplete = useCallback((id: string) => {
    setAppointments((prev) =>
      prev.map((a) => (a.id === id ? { ...a, completed: !a.completed } : a))
    );
  }, []);

  const upsertMedication = useCallback((entry: MedicationEntry) => {
    setMedications((prev) => {
      const exists = prev.some((m) => m.id === entry.id);
      return exists ? prev.map((m) => (m.id === entry.id ? entry : m)) : [entry, ...prev];
    });
  }, []);

  const deleteMedication = useCallback((id: string) => {
    setMedications((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const toggleMedicationActive = useCallback((id: string) => {
    setMedications((prev) =>
      prev.map((m) => (m.id === id ? { ...m, active: !m.active } : m))
    );
  }, []);

  const setDoseStatus = useCallback(
    (medId: string, dateISO: string, time: string, status: DoseStatus) => {
      const key = makeDoseKey(medId, dateISO, time);
      if (medId === 'test') return;
      setDoseLogs((prev) => {
        const next = { ...prev };
        if (status === 'pending') {
          delete next[key];
        } else {
          next[key] = { status, timestamp: new Date().toISOString() };
        }
        return next;
      });
    },
    []
  );

  const upsertEvent = useCallback((entry: EventEntry) => {
    setEvents((prev) => {
      const exists = prev.some((e) => e.id === entry.id);
      return exists ? prev.map((e) => (e.id === entry.id ? entry : e)) : [entry, ...prev];
    });
  }, []);

  const deleteEvent = useCallback((id: string) => {
    setEvents((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const toggleEventComplete = useCallback((id: string) => {
    setEvents((prev) =>
      prev.map((e) => (e.id === id ? { ...e, completed: !e.completed } : e))
    );
  }, []);

  const markTriggered = useCallback((key: string) => {
    setTriggeredKeys((prev) => {
      const next = { ...prev, [key]: Date.now() };
      const cutoff = Date.now() - 14 * 24 * 60 * 60 * 1000;
      for (const k of Object.keys(next)) {
        if (next[k] < cutoff) delete next[k];
      }
      return next;
    });
  }, []);

  const addNotificationLog = useCallback((item: NotificationLogItem) => {
    setNotificationLogs((prev) => [item, ...prev].slice(0, 60));
  }, []);

  const updateNotificationLogStatus = useCallback(
    (id: string, status: NotificationLogItem['status']) => {
      setNotificationLogs((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status } : item))
      );
    },
    []
  );

  const addSnooze = useCallback((snooze: SnoozeItem) => {
    setSnoozes((prev) => [...prev.filter((s) => s.key !== snooze.key), snooze]);
  }, []);

  const removeSnooze = useCallback((id: string) => {
    setSnoozes((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const clearNotificationLogs = useCallback(() => {
    setNotificationLogs([]);
  }, []);

  const exportBackupJSON = useCallback(() => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      appointments,
      medications,
      events,
      doseLogs,
      settings,
    };
    return JSON.stringify(payload, null, 2);
  }, [appointments, medications, events, doseLogs, settings]);

  const importBackupJSON = useCallback((rawJson: string): boolean => {
    try {
      const parsed = JSON.parse(rawJson);
      if (!isValidBackup(parsed)) return false;
      setSnoozes([]);
      setTriggeredKeys({});
      setNotificationLogs([]);
      if (Array.isArray(parsed.appointments)) setAppointments(parsed.appointments);
      if (Array.isArray(parsed.medications)) setMedications(parsed.medications);
      if (Array.isArray(parsed.events)) setEvents(parsed.events);
      if (parsed.doseLogs && typeof parsed.doseLogs === 'object') {
        setDoseLogs(parsed.doseLogs);
      }
      if (parsed.settings && typeof parsed.settings === 'object') {
        setSettings((prev) => ({ ...prev, ...parsed.settings }));
      }
      return true;
    } catch {
      return false;
    }
  }, []);

  return {
    ready,
    appointments,
    medications,
    events,
    doseLogs,
    snoozes,
    notificationLogs,
    triggeredKeys,
    settings,
    storageInfo,
    setSettings,
    requestDevicePersistence,
    upsertAppointment,
    deleteAppointment,
    toggleAppointmentComplete,
    upsertMedication,
    deleteMedication,
    toggleMedicationActive,
    setDoseStatus,
    upsertEvent,
    deleteEvent,
    toggleEventComplete,
    markTriggered,
    addNotificationLog,
    updateNotificationLogStatus,
    addSnooze,
    removeSnooze,
    clearNotificationLogs,
    exportBackupJSON,
    importBackupJSON,
  };
}
