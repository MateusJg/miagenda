import { formatTime12, addDaysISO } from '../utils/dateUtils';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActiveAlert,
  AppointmentEntry,
  AppSettings,
  DoseLogsMap,
  DoseStatus,
  EntryType,
  EventEntry,
  MedicationEntry,
  NotificationLogItem,
  SnoozeItem,
} from '../types/agenda';
import {
  combineDateAndTime,
  getOccurrencesForDate,
  getTodayISO,
} from '../utils/dateUtils';
import { playReminderChime } from '../utils/soundUtils';

export type NotificationPermissionState = 'default' | 'granted' | 'denied' | 'unsupported';

interface UseNotificationSchedulerProps {
  enabled: boolean;
  appointments: AppointmentEntry[];
  medications: MedicationEntry[];
  events: EventEntry[];
  doseLogs: DoseLogsMap;
  snoozes: SnoozeItem[];
  triggeredKeys: Record<string, number>;
  settings: AppSettings;
  markTriggered: (key: string) => void;
  addNotificationLog: (item: NotificationLogItem) => void;
  addSnooze: (snooze: SnoozeItem) => void;
  removeSnooze: (id: string) => void;
  onConfirmOccurrence: (itemType: EntryType, itemId: string, date: string, time: string) => void;
  setDoseStatus?: (medId: string, date: string, time: string, status: DoseStatus) => void;
}

export function useNotificationScheduler({
  enabled,
  appointments,
  medications,
  events,
  doseLogs,
  snoozes,
  triggeredKeys,
  settings,
  markTriggered,
  addNotificationLog,
  addSnooze,
  removeSnooze,
  onConfirmOccurrence,
}: UseNotificationSchedulerProps) {
  const [permission, setPermission] = useState<NotificationPermissionState>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    return Notification.permission as NotificationPermissionState;
  });

  const firedInSession = useRef(new Set<string>());
  const [activeAlerts, setActiveAlerts] = useState<ActiveAlert[]>([]);
  const [swReady, setSwReady] = useState(false);

  useEffect(() => {
    if ('Notification' in window) {
      setPermission(Notification.permission as NotificationPermissionState);
    }
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready
        .then(() => setSwReady(true))
        .catch(() => setSwReady(false));
    }
  }, []);

  const requestPermission = useCallback(async (): Promise<NotificationPermissionState> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermission('unsupported');
      return 'unsupported';
    }
    try {
      const result = await Notification.requestPermission();
      const state = result as NotificationPermissionState;
      setPermission(state);
      return state;
    } catch {
      return permission;
    }
  }, [permission]);

  const dispatchSystemNotification = useCallback(
    async (payload: {
      title: string;
      body: string;
      tag: string;
      data?: Record<string, unknown>;
    }) => {
      if (settings.soundEnabled) {
        playReminderChime();
      }

      if (typeof window === 'undefined' || !('Notification' in window)) return;
      if (Notification.permission !== 'granted') return;

      try {
        if ('serviceWorker' in navigator) {
          const registration = await navigator.serviceWorker.getRegistration();
          if (registration && 'showNotification' in registration) {
            await registration.showNotification(payload.title, {
              body: payload.body,
              icon: import.meta.env.BASE_URL + 'pwa-192x192.png',
              badge: import.meta.env.BASE_URL + 'pwa-192x192.png',
              tag: payload.tag,
              requireInteraction: true,
              data: payload.data || {},
              // Open the app to confirm or snooze; closed pages cannot process actions.
              actions: [],
            } as NotificationOptions);
            return;
          }
        }
        new Notification(payload.title, {
          body: payload.body,
          icon: import.meta.env.BASE_URL + 'pwa-192x192.png',
          tag: payload.tag,
        });
      } catch {
        try {
          new Notification(payload.title, {
            body: payload.body,
            icon: import.meta.env.BASE_URL + 'pwa-192x192.png',
            tag: payload.tag,
          });
        } catch {
          // Ignore if browser restricts Notification constructor inside iframe
        }
      }
    },
    [settings.soundEnabled, settings.snoozeMinutes]
  );

  const triggerAlert = useCallback(
    (alert: ActiveAlert) => {
      if (firedInSession.current.has(alert.key)) return;
      firedInSession.current.add(alert.key);
      setActiveAlerts((prev) => {
        if (prev.some((a) => a.key === alert.key)) return prev;
        return [alert, ...prev].slice(0, 4);
      });

      addNotificationLog({
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: alert.title,
        body: alert.body,
        itemType: alert.itemType,
        firedAt: alert.firedAt,
        status: 'sent',
      });

      void dispatchSystemNotification({
        title: alert.title,
        body: alert.body,
        tag: alert.key,
        data: {
          key: alert.key,
          itemType: alert.itemType,
          itemId: alert.itemId,
          date: alert.date,
          time: alert.time,
          title: alert.title,
          body: alert.body,
        },
      });
    },
    [addNotificationLog, dispatchSystemNotification]
  );

  const dismissAlert = useCallback((key: string) => {
    setActiveAlerts((prev) => prev.filter((a) => a.key !== key));
  }, []);

  const confirmAlert = useCallback(
    (alert: ActiveAlert) => {
      if (alert.itemId !== 'test') onConfirmOccurrence(alert.itemType, alert.itemId, alert.date, alert.time);
      setActiveAlerts((prev) => prev.filter((a) => a.key !== alert.key));
    },
    [onConfirmOccurrence]
  );

  const snoozeAlert = useCallback(
    (alert: ActiveAlert) => {
      if (alert.itemId === 'test') {
        setActiveAlerts((prev) => prev.filter((a) => a.key !== alert.key));
        return;
      }
      const minutes = settings.snoozeMinutes || 10;
      addSnooze({
        id: `snz-${Date.now()}`,
        key: `${alert.key}::snooze::${Date.now()}`,
        title: alert.title,
        body: `${alert.body} (Pospuesto ${minutes} min)`,
        itemType: alert.itemType,
        itemId: alert.itemId,
        date: alert.date,
        time: alert.time,
        triggerAt: Date.now() + minutes * 60 * 1000,
      });
      setActiveAlerts((prev) => prev.filter((a) => a.key !== alert.key));
    },
    [addSnooze, settings.snoozeMinutes]
  );

  // Listen to actions clicked directly inside OS Push Notification
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    const handleMessage = (event: MessageEvent) => {
      if (!event.data || event.data.type !== 'NOTIFICATION_ACTION') return;
      const { action, data } = event.data as {
        action: string;
        data?: {
          key?: string;
          itemType?: EntryType;
          itemId?: string;
          date?: string;
          time?: string;
          title?: string;
          body?: string;
        };
      };

      if (!data || data.itemId === 'test' || !data.itemType || !data.itemId || !data.date) return;

      if (action === 'confirm') {
        onConfirmOccurrence(data.itemType, data.itemId, data.date, data.time || '09:00');
        if (data.key) dismissAlert(data.key);
      } else if (action === 'snooze') {
        snoozeAlert({
          key: data.key || `${data.itemId}::${data.date}`,
          title: data.title || 'Recordatorio',
          body: data.body || '',
          itemType: data.itemType,
          itemId: data.itemId,
          date: data.date,
          time: data.time || '09:00',
          firedAt: new Date().toISOString(),
        });
      }
    };

    navigator.serviceWorker.addEventListener('message', handleMessage);
    return () => navigator.serviceWorker.removeEventListener('message', handleMessage);
  }, [dismissAlert, onConfirmOccurrence, snoozeAlert]);

  const isPending = (item: {itemType: EntryType; itemId: string; date: string; time: string}) => item.itemId === 'test' || getOccurrencesForDate(item.date, appointments, medications, events, doseLogs).some(o => o.itemType === item.itemType && o.itemId === item.itemId && o.time === item.time && !o.completed && o.doseStatus !== 'skipped');
  useEffect(() => {
    setActiveAlerts(prev => prev.filter(isPending));
    if ('serviceWorker' in navigator) void navigator.serviceWorker.getRegistration().then(r => r?.getNotifications()).then(items => items?.forEach(n => {if(n.data?.itemId && !isPending(n.data)) n.close();})).catch(() => {});
  }, [appointments, medications, events, doseLogs]);
  // Real-time scheduler loop (checks every 10s)
  useEffect(() => {
    if (!enabled) return;
    const evaluateDueReminders = () => {
      const now = Date.now();
      const todayISO = getTodayISO();

      // 1. Check scheduled snoozes
      for (const snz of snoozes) {
        if (!isPending(snz)) { removeSnooze(snz.id); continue; }
        if (now >= snz.triggerAt) {
          removeSnooze(snz.id);
          triggerAlert({
            key: snz.key,
            title: snz.title,
            body: snz.body,
            itemType: snz.itemType,
            itemId: snz.itemId,
            date: snz.date,
            time: snz.time,
            firedAt: new Date().toISOString(),
          });
        }
      }

      // Include the full supported reminder horizon.
      const datesToCheck = Array.from({length: 31}, (_, i) => addDaysISO(todayISO, i));
      for (const dateISO of datesToCheck) {
        const occurrences = getOccurrencesForDate(
          dateISO,
          appointments,
          medications,
          events,
          doseLogs
        );

        for (const occ of occurrences) {
          if (occ.completed || occ.doseStatus === 'skipped') continue;

          const targetTime = occ.allDay ? (occ.reminderTime || '09:00') : occ.time;
          const eventDt = combineDateAndTime(occ.date, targetTime).getTime();
          const reminderTriggerAt = eventDt - occ.reminderMinutes * 60 * 1000;
          const trigKey = `${occ.occurrenceKey}::rem${occ.reminderMinutes}`;

          // Fire if within [reminderTriggerAt, reminderTriggerAt + 20 minutes]
          // so freshly opened sessions still catch recent reminders without spamming ancient ones
          const windowMs = 20 * 60 * 1000;
          if (
            now >= reminderTriggerAt &&
            now <= reminderTriggerAt + windowMs &&
            !triggeredKeys[trigKey]
          ) {
            markTriggered(trigKey);

            const typePrefix =
              occ.itemType === 'medication'
                ? 'Hora de tu medicamento'
                : occ.itemType === 'appointment'
                ? 'Recordatorio de cita'
                : 'Evento importante';

            const bodyParts = [
              occ.allDay ? 'Todo el día' : formatTime12(occ.time),
              occ.subtitle,
            ].filter(Boolean);

            triggerAlert({
              key: trigKey,
              title: `${typePrefix}: ${occ.title}`,
              body: bodyParts.join(' · '),
              itemType: occ.itemType,
              itemId: occ.itemId,
              date: occ.date,
              time: occ.time,
              firedAt: new Date().toISOString(),
            });
          }
        }
      }
    };

    evaluateDueReminders();
    const interval = window.setInterval(evaluateDueReminders, 10000);
    window.addEventListener('focus', evaluateDueReminders);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', evaluateDueReminders);
    };
  }, [
    enabled,
    appointments,
    medications,
    events,
    doseLogs,
    snoozes,
    triggeredKeys,
    markTriggered,
    removeSnooze,
    triggerAlert,
  ]);

  const sendTestNotification = useCallback(async () => {
    const currentPerm =
      permission === 'default' ? await requestPermission() : permission;

    const testAlert: ActiveAlert = {
      key: `test-${Date.now()}`,
      title: 'Prueba de recordatorio · MiAgenda',
      body: 'Alerta de prueba local. Comprueba si también aparece en el sistema.',
      itemType: 'medication',
      itemId: 'test',
      date: getTodayISO(),
      time: new Date().toTimeString().slice(0, 5),
      firedAt: new Date().toISOString(),
    };

    triggerAlert(testAlert);
    return currentPerm;
  }, [permission, requestPermission, triggerAlert]);

  return {
    permission,
    swReady,
    activeAlerts: activeAlerts.filter(isPending),
    requestPermission,
    dismissAlert,
    confirmAlert,
    snoozeAlert,
    sendTestNotification,
  };
}
