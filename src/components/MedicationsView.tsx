import { formatTime12 } from '../utils/dateUtils';
import React, { useMemo } from 'react';
import { Bell, Check, Pause, Pencil, Pill, Play } from 'lucide-react';
import { DoseLogsMap, DoseStatus, MedicationEntry } from '../types/agenda';
import {
  addDaysISO,
  formatReminderLabel,
  getMedicationDoseTimesForDate,
  getTodayISO,
  makeDoseKey,
} from '../utils/dateUtils';

interface MedicationsViewProps {
  medications: MedicationEntry[];
  doseLogs: DoseLogsMap;
  onSetDoseStatus: (medId: string, date: string, time: string, status: DoseStatus) => void;
  onToggleMedicationActive: (id: string) => void;
  onEditMedication: (med: MedicationEntry) => void;
}

const WEEKDAY_NAMES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export const MedicationsView: React.FC<MedicationsViewProps> = ({
  medications,
  doseLogs,
  onSetDoseStatus,
  onToggleMedicationActive,
  onEditMedication,
}) => {
  const todayISO = getTodayISO();

  const summary = useMemo(() => {
    const activeCount = medications.filter((m) => m.active).length;

    let todayTotal = 0;
    let todayTaken = 0;
    for (const med of medications) {
      const times = getMedicationDoseTimesForDate(med, todayISO);
      todayTotal += times.length;
      for (const t of times) {
        if (doseLogs[makeDoseKey(med.id, todayISO, t)]?.status === 'taken') {
          todayTaken += 1;
        }
      }
    }

    let weekTotal = 0;
    let weekTaken = 0;
    for (let offset = 0; offset < 7; offset++) {
      const d = addDaysISO(todayISO, -offset);
      for (const med of medications) {
        const times = getMedicationDoseTimesForDate(med, d);
        weekTotal += times.length;
        for (const t of times) {
          if (doseLogs[makeDoseKey(med.id, d, t)]?.status === 'taken') {
            weekTaken += 1;
          }
        }
      }
    }

    const adherencePct =
      weekTotal > 0 ? Math.round((weekTaken / weekTotal) * 100) : 0;

    return { activeCount, todayTotal, todayTaken, adherencePct, weekTotal };
  }, [medications, doseLogs, todayISO]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
            Botiquín y pautas
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Control de medicamentos
          </h1>
        </div>
      </div>

      {/* Real Computed Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 px-5 py-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tratamientos activos
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white font-mono-tabular">
            {summary.activeCount}{' '}
            <span className="text-sm font-normal text-slate-400">
              / {medications.length} registrados
            </span>
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 px-5 py-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tomas de hoy
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white font-mono-tabular">
            {summary.todayTaken}{' '}
            <span className="text-sm font-normal text-slate-400">
              / {summary.todayTotal} completadas
            </span>
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 px-5 py-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Cumplimiento últimos 7 días
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white font-mono-tabular">
            {summary.weekTotal > 0 ? `${summary.adherencePct}%` : 'Sin datos'}
          </p>
        </div>
      </div>

      {/* Medication List */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 overflow-hidden">
        {medications.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-base font-medium text-slate-900 dark:text-white">
              Aún no tienes medicamentos programados
            </p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Utiliza Programar → Nuevo medicamento para registrar tus pautas y recibir recordatorios.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {medications.map((med) => {
              const todayTimes = getMedicationDoseTimesForDate(med, todayISO);
              const scheduleSummary =
                med.scheduleMode === 'fixed_times'
                  ? `Horas fijas: ${med.times.map(formatTime12).join(', ')}`
                  : `Cada ${med.intervalHours} h desde las ${formatTime12(med.startTime)}`;
              const daysSummary =
                med.weekdays.length === 0
                  ? 'Todos los días'
                  : med.weekdays.map((d) => WEEKDAY_NAMES[d]).join(', ');

              return (
                <li
                  key={med.id}
                  className={`p-5 sm:p-6 space-y-4 ${
                    !med.active ? 'opacity-65' : ''
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                        <Pill className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                            {med.name}
                          </h2>
                          {!med.active && (
                            <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                              · Pausado
                            </span>
                          )}
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                          <span>{med.dosage}</span>
                          {med.instructions && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{med.instructions}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>{scheduleSummary}</span>
                          <span aria-hidden="true">·</span>
                          <span>{daysSummary}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Bell className="w-3 h-3" />
                            <span>{formatReminderLabel(med.reminderMinutes)}</span>
                          </span>
                        </div>

                        {med.notes && (
                          <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                            {med.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleMedicationActive(med.id)}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                      >
                        {med.active ? (
                          <>
                            <Pause className="w-3.5 h-3.5" />
                            <span>Pausar</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5" />
                            <span>Reanudar</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onEditMedication(med)}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                        aria-label={`Editar ${med.name}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Today's Dose Quick Controls */}
                  {med.active && todayTimes.length > 0 && (
                    <div className="pt-2 flex flex-wrap items-center gap-2">
                      <span className="text-xs text-slate-500 dark:text-slate-400 mr-1">
                        Tomas de hoy:
                      </span>
                      {todayTimes.map((time) => {
                        const log = doseLogs[makeDoseKey(med.id, todayISO, time)];
                        const isTaken = log?.status === 'taken';
                        const isSkipped = log?.status === 'skipped';

                        return (
                          <button
                            key={time}
                            type="button"
                            onClick={() =>
                              onSetDoseStatus(
                                med.id,
                                todayISO,
                                time,
                                isTaken ? 'pending' : 'taken'
                              )
                            }
                            className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium font-mono-tabular transition-colors ${
                              isTaken
                                ? 'bg-teal-700 border-teal-700 text-white'
                                : isSkipped
                                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                                : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-teal-600'
                            }`}
                          >
                            {isTaken && <Check className="w-3.5 h-3.5" />}
                            <span>{formatTime12(time)}</span>
                            <span className="font-sans">
                              {isTaken
                                ? '· Tomada'
                                : isSkipped
                                ? '· Omitida'
                                : '· Marcar'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};
