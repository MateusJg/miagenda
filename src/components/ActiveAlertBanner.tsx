import React from 'react';
import { BellRing, Calendar, Check, Clock, Pill, Star, X } from 'lucide-react';
import { ActiveAlert } from '../types/agenda';

interface ActiveAlertBannerProps {
  alerts: ActiveAlert[];
  snoozeMinutes: number;
  onConfirm: (alert: ActiveAlert) => void;
  onSnooze: (alert: ActiveAlert) => void;
  onDismiss: (key: string) => void;
}

export const ActiveAlertBanner: React.FC<ActiveAlertBannerProps> = ({
  alerts,
  snoozeMinutes,
  onConfirm,
  onSnooze,
  onDismiss,
}) => {
  if (alerts.length === 0) return null;

  return (
    <div
      className="fixed bottom-20 md:bottom-6 right-4 left-4 md:left-auto md:w-96 z-50 flex flex-col gap-3"
      role="region"
      aria-label="Recordatorios activos"
    >
      {alerts.map((alert) => {
        const Icon =
          alert.itemType === 'medication'
            ? Pill
            : alert.itemType === 'appointment'
            ? Calendar
            : Star;

        const iconTone =
          alert.itemType === 'medication'
            ? 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300'
            : alert.itemType === 'appointment'
            ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
            : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300';

        return (
          <div
            key={alert.key}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl p-4"
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconTone}`}
              >
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <BellRing className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                  <span>Recordatorio ahora</span>
                </div>
                <h4 className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                  {alert.title}
                </h4>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                  {alert.body}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onDismiss(alert.key)}
                className="p-1.5 -m-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
                aria-label="Cerrar recordatorio"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {alert.itemId !== 'test' && (
              <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onConfirm(alert)}
                  className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium transition-colors"
                >
                  <Check className="w-4 h-4" />
                  <span>
                    {alert.itemType === 'medication' ? 'Marcar tomada' : 'Confirmar'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onSnooze(alert)}
                  className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors whitespace-nowrap"
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Posponer {snoozeMinutes} min</span>
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
