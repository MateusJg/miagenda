import { eventRepeat, eventCompleted, getTodayISO as todayForEvent } from '../utils/dateUtils';
import { createAgendaStore, chooseSnapshot, SNAPSHOT_KEY, type Snapshot } from '../utils/agendaStore';
import { upsertEntry } from '../utils/entryValidation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createInitialSeedData, DEFAULT_SETTINGS } from '../data/defaultData';
import {
  AppointmentEntry, AgendaOccurrence, DeleteScope, EntryType,
  AppSettings,
  DoseLogsMap,
  DoseStatus,
  EventEntry,
  MedicationEntry,
  NotificationLogItem,
  SnoozeItem,
} from '../types/agenda';
import { isValidBackup } from '../utils/backupValidation';
import { excludeOccurrence, getOccurrencesForDate, makeDoseKey } from '../utils/dateUtils';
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
const defaults: Snapshot = {
  [KEYS.SEEDED]: '1', [KEYS.APPOINTMENTS]: [], [KEYS.MEDICATIONS]: [], [KEYS.EVENTS]: [],
  [KEYS.DOSE_LOGS]: {}, [KEYS.SNOOZES]: [], [KEYS.NOTIF_LOGS]: [], [KEYS.TRIGGERED]: {}, [KEYS.SETTINGS]: DEFAULT_SETTINGS,
};
function readLocal(key: string): unknown {
  try { const raw = localStorage.getItem(key); return raw === null ? undefined : JSON.parse(raw); } catch { return undefined; }
}
export function useAgendaStorage() {
  const [snapshot, setSnapshot] = useState<Snapshot>(defaults);
  const store = useRef<ReturnType<typeof createAgendaStore> | null>(null);
  const [ready, setReady] = useState(false);
  const [storageInfo, setStorageInfo] = useState<DeviceStorageInfo>({idbActive:false,supportedPersist:false,persisted:false,usageBytes:null,quotaBytes:null,lastSavedAt:null});
  const refreshMetrics = useCallback(async (idbActive: boolean, savedAt?: string) => {
    const metrics = await getDeviceStorageMetrics();
    setStorageInfo(prev => ({...metrics,idbActive,lastSavedAt:savedAt ?? prev.lastSavedAt}));
  }, []);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const remote = await idbGetAll([...ALL_KEYS, SNAPSHOT_KEY]);
      if (cancelled) return;
      const local = Object.fromEntries(ALL_KEYS.map(k => [k,readLocal(k)]));
      const existing = readLocal(SNAPSHOT_KEY) as Snapshot | undefined;
      const remoteSnapshot = remote?.[SNAPSHOT_KEY] as Snapshot | undefined;
      const migrated = {...defaults,...chooseSnapshot(existing ?? (remoteSnapshot ? {} : local), remoteSnapshot ?? remote ?? {}, ALL_KEYS)};
      for (const k of ALL_KEYS) if (migrated[k] == null) migrated[k] = defaults[k];
      for (const k of [KEYS.APPOINTMENTS,KEYS.MEDICATIONS,KEYS.EVENTS]) {
        migrated[k] = Array.isArray(migrated[k]) ? (migrated[k] as {id:string}[]).filter(x => x && !['appt-seed-1','appt-seed-2','med-seed-1','med-seed-2','event-seed-1'].includes(x.id)) : [];
      }
      const engine = createAgendaStore(migrated, localStorage, async next => {
        const ok = await idbSetMany({...next,[SNAPSHOT_KEY]:next});
        if (!cancelled) void refreshMetrics(ok,new Date().toISOString());
        return ok;
      });
      store.current = engine;
      setSnapshot(migrated); setReady(true);
      void refreshMetrics(remote !== null);
    })().catch(error => { console.error('MiAgenda: almacenamiento',error); });
    return () => { cancelled = true; };
  }, [refreshMetrics]);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === SNAPSHOT_KEY && event.newValue && store.current) {
        try { setSnapshot({...store.current.get()}); } catch (error) { console.error('[MiAgenda 1.1.4] sincronización', error); }
      }
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  const commit = useCallback((patch: Snapshot) => {
    if (!store.current) throw new Error('El almacenamiento aún no está listo.');
    const next = store.current.commit(patch); setSnapshot(next);
    console.info('[MiAgenda 1.1.4] escritura verificada', { claves: Object.keys(patch), citas: (next[KEYS.APPOINTMENTS] as unknown[]).length, eventos: (next[KEYS.EVENTS] as unknown[]).length, medicamentos: (next[KEYS.MEDICATIONS] as unknown[]).length });
  }, []);
  function setter<T>(key: string) {
    return (value: T | ((prev:T)=>T)) => {
      if (!store.current) throw new Error('El almacenamiento aún no está listo.');
      const prev = store.current.get()[key] as T;
      commit({[key]: typeof value === 'function' ? (value as (p:T)=>T)(prev) : value});
    };
  }
  const appointments = snapshot[KEYS.APPOINTMENTS] as AppointmentEntry[];
  const setAppointments = useCallback(setter<AppointmentEntry[]>(KEYS.APPOINTMENTS), [commit]);
  const medications = snapshot[KEYS.MEDICATIONS] as MedicationEntry[];
  const setMedications = useCallback(setter<MedicationEntry[]>(KEYS.MEDICATIONS), [commit]);
  const events = snapshot[KEYS.EVENTS] as EventEntry[];
  const setEvents = useCallback(setter<EventEntry[]>(KEYS.EVENTS), [commit]);
  const doseLogs = snapshot[KEYS.DOSE_LOGS] as DoseLogsMap;
  const setDoseLogs = useCallback(setter<DoseLogsMap>(KEYS.DOSE_LOGS), [commit]);
  const snoozes = snapshot[KEYS.SNOOZES] as SnoozeItem[];
  const setSnoozes = useCallback(setter<SnoozeItem[]>(KEYS.SNOOZES), [commit]);
  const notificationLogs = snapshot[KEYS.NOTIF_LOGS] as NotificationLogItem[];
  const setNotificationLogs = useCallback(setter<NotificationLogItem[]>(KEYS.NOTIF_LOGS), [commit]);
  const triggeredKeys = snapshot[KEYS.TRIGGERED] as Record<string, number>;
  const setTriggeredKeys = useCallback(setter<Record<string, number>>(KEYS.TRIGGERED), [commit]);
  const settings = snapshot[KEYS.SETTINGS] as AppSettings;
  const setSettings = useCallback(setter<AppSettings>(KEYS.SETTINGS), [commit]);
  useEffect(() => { document.documentElement.classList.toggle('dark', settings.theme === 'dark'); }, [settings.theme]);
  const requestDevicePersistence = useCallback(async () => {
    const granted = await requestPersistentDeviceStorage();
    await refreshMetrics(storageInfo.idbActive);
    return granted;
  }, [refreshMetrics, storageInfo.idbActive]);

  const upsertAppointment = useCallback(async (entry: AppointmentEntry) => {
    setAppointments(prev => upsertEntry(prev, entry));
    if (!(store.current?.get()[KEYS.APPOINTMENTS] as {id:string}[] | undefined)?.some(item => item.id === entry.id)) throw new Error("No se encontró el registro después de guardar.");
  }, [setAppointments]);

  const deleteAppointment = useCallback((id: string) => {
    setAppointments((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const toggleAppointmentComplete = useCallback((id: string) => {
    setAppointments((prev) =>
      prev.map((a) => (a.id === id ? { ...a, completed: !a.completed } : a))
    );
  }, []);

  const upsertMedication = useCallback(async (entry: MedicationEntry) => {
    setMedications(prev => upsertEntry(prev, entry));
    if (!(store.current?.get()[KEYS.MEDICATIONS] as {id:string}[] | undefined)?.some(item => item.id === entry.id)) throw new Error("No se encontró el registro después de guardar.");
  }, [setMedications]);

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
      if (medId === 'test' || !store.current || !getOccurrencesForDate(dateISO, [], store.current.get()[KEYS.MEDICATIONS] as MedicationEntry[], [], {}).some(o => o.occurrenceKey === key)) return;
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

  const upsertEvent = useCallback(async (entry: EventEntry) => {
    setEvents(prev => upsertEntry(prev, entry));
    if (!(store.current?.get()[KEYS.EVENTS] as {id:string}[] | undefined)?.some(item => item.id === entry.id)) throw new Error("No se encontró el registro después de guardar.");
  }, [setEvents]);

  const deleteEvent = useCallback((id: string) => {
    setEvents((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const deleteScoped = useCallback((type: EntryType, id: string, scope: DeleteScope, occurrence?: AgendaOccurrence) => {
    if (!store.current) throw new Error('Almacenamiento no disponible');
    const current = store.current.get();
    const key = type === 'medication' ? KEYS.MEDICATIONS : type === 'event' ? KEYS.EVENTS : KEYS.APPOINTMENTS;
    const entries = current[key] as (MedicationEntry | EventEntry | AppointmentEntry)[];
    const original = entries.find(e => e.id === id);
    if (!original) throw new Error('Registro no encontrado');
    if (scope !== 'all' && (!occurrence || type === 'appointment')) throw new Error('Selecciona una ocurrencia');
    const cutoff = occurrence ? (type === 'medication' ? `${occurrence.date}T${occurrence.time}` : occurrence.date) : '';
    const matches = (date: string, time: string) => { const k = type === 'medication' ? `${date}T${time}` : date; return scope === 'all' || (scope === 'single' ? k === cutoff : k >= cutoff); };
    const updated = scope === 'all' ? undefined : excludeOccurrence(original as MedicationEntry | EventEntry, cutoff, scope);
    const logs = current[KEYS.DOSE_LOGS] as DoseLogsMap;
    const removedLogs = Object.fromEntries(Object.entries(logs).filter(([k]) => {const [mid,d,t] = k.split('::'); return type === 'medication' && mid === id && matches(d,t); }));
    const nextLogs = Object.fromEntries(Object.entries(logs).filter(([k]) => !(k in removedLogs)));
    const snoozes = current[KEYS.SNOOZES] as SnoozeItem[];
    const removedSnoozes = snoozes.filter(s => s.itemType === type && s.itemId === id && matches(s.date,s.time));
    commit({[key]: entries.flatMap(e => e.id !== id ? [e] : updated ? [updated] : []), [KEYS.DOSE_LOGS]: nextLogs, [KEYS.SNOOZES]: snoozes.filter(s => !removedSnoozes.includes(s))});
    return () => {
      const latest = store.current!.get();
      const list = latest[key] as typeof entries;
      const found = list.find(e => e.id === id);
      if (JSON.stringify(found) !== JSON.stringify(updated)) throw new Error('El registro cambió después de eliminarlo. No se puede deshacer sin sobrescribir cambios.');
      commit({[key]: upsertEntry(list, original), [KEYS.DOSE_LOGS]: {...removedLogs, ...(latest[KEYS.DOSE_LOGS] as DoseLogsMap)}, [KEYS.SNOOZES]: [...(latest[KEYS.SNOOZES] as SnoozeItem[]), ...removedSnoozes.filter(s => s.triggerAt > Date.now())]});
    };
  }, [commit]);

  const toggleEventComplete = useCallback((id: string, date = todayForEvent()) => {
    setEvents((prev) =>
      prev.map(e => { if(e.id !== id) return e; if(eventRepeat(e) === 'none') return {...e, completed: !e.completed}; const dates = e.completedDates ?? (e.completed ? [e.date] : []); return {...e, completedDates: eventCompleted(e,date) ? dates.filter(d=>d!==date) : [...dates,date]}; })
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
      commit({[KEYS.SNOOZES]: [], [KEYS.TRIGGERED]: {}, [KEYS.NOTIF_LOGS]: [],
        [KEYS.APPOINTMENTS]: parsed.appointments, [KEYS.MEDICATIONS]: parsed.medications,
        [KEYS.EVENTS]: parsed.events, [KEYS.DOSE_LOGS]: parsed.doseLogs,
        [KEYS.SETTINGS]: {...DEFAULT_SETTINGS,...parsed.settings}});
      return true;
    } catch {
      return false;
    }
  }, [commit]);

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
    deleteAppointment, deleteScoped,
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
