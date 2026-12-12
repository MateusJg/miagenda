import { formatTime12 } from '../utils/dateUtils';
import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Pill,
  Star,
} from 'lucide-react';
import {
  AgendaOccurrence,
  AppointmentEntry,
  DoseLogsMap,
  DoseStatus,
  EventEntry,
  MedicationEntry,
} from '../types/agenda';
import {
  formatLongDateES,
  formatMonthYearES,
  getMonthCalendarGrid,
  getWeekStrip,
  addDaysISO,
  getOccurrencesForDate,
  getTodayISO,
  parseDateISO,
} from '../utils/dateUtils';

interface CalendarViewProps {
  selectedDate: string;
  onSelectDate: (iso: string) => void;
  appointments: AppointmentEntry[];
  medications: MedicationEntry[];
  events: EventEntry[];
  doseLogs: DoseLogsMap;
  onToggleAppointmentComplete: (id: string) => void;
  onToggleEventComplete: (id: string, date: string) => void;
  onSetDoseStatus: (medId: string, date: string, time: string, status: DoseStatus) => void;
  onEditOccurrence: (occ: AgendaOccurrence) => void;
}

const WEEKDAY_HEADERS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export const CalendarView: React.FC<CalendarViewProps> = ({
  selectedDate,
  onSelectDate,
  appointments,
  medications,
  events,
  doseLogs,
  onToggleAppointmentComplete,
  onToggleEventComplete,
  onSetDoseStatus,
  onEditOccurrence,
}) => {
  const [monthly, setMonthly] = useState(true);
  const initialDt = parseDateISO(selectedDate);
  const [viewYear, setViewYear] = useState(initialDt.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDt.getMonth());

  const grid = useMemo(
    () => monthly ? getMonthCalendarGrid(viewYear, viewMonth) : getWeekStrip(selectedDate).map(d=>({...d,inCurrentMonth:true})),
    [viewYear, viewMonth, monthly, selectedDate]
  );

  const dayCounts = useMemo(() => {
    const map: Record<
      string,
      { appointments: number; medications: number; events: number }
    > = {};

    for (const cell of grid) {
      const occs = getOccurrencesForDate(
        cell.iso,
        appointments,
        medications,
        events,
        doseLogs
      );
      if (occs.length > 0) {
        map[cell.iso] = {
          appointments: occs.filter((o) => o.itemType === 'appointment').length,
          medications: occs.filter((o) => o.itemType === 'medication').length,
          events: occs.filter((o) => o.itemType === 'event').length,
        };
      }
    }
    return map;
  }, [grid, appointments, medications, events, doseLogs]);

  const selectedOccurrences = useMemo(
    () =>
      getOccurrencesForDate(
        selectedDate,
        appointments,
        medications,
        events,
        doseLogs
      ),
    [selectedDate, appointments, medications, events, doseLogs]
  );

  const goPrevMonth = () => {
    if (!monthly) { onSelectDate(addDaysISO(selectedDate,-7)); return; }
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (!monthly) { onSelectDate(addDaysISO(selectedDate,7)); return; }
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    const today = getTodayISO();
    const dt = parseDateISO(today);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
    onSelectDate(today);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
            {monthly ? "Vista mensual" : "Vista semanal"}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
            {monthly ? formatMonthYearES(viewYear, viewMonth) : formatLongDateES(selectedDate)}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" aria-expanded={monthly} onClick={()=>{setViewYear(initialDt.getFullYear()); setViewMonth(initialDt.getMonth()); setMonthly(v=>!v);}} className="rounded-xl border px-3 py-2">{monthly ? "Minimizar · Semana" : "Desplegar · Mes"}</button>
          <button
            type="button"
            onClick={goPrevMonth}
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            aria-label={monthly ? "Mes anterior" : "Semana anterior"}
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={goToday}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Hoy
          </button>
          <button
            type="button"
            onClick={goNextMonth}
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            aria-label={monthly ? "Mes siguiente" : "Semana siguiente"}
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Monthly Grid */}
        <section
          aria-label="Calendario mensual"
          className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5"
        >
          <div className="grid grid-cols-7 gap-1 mb-2">
            {WEEKDAY_HEADERS.map((wd) => (
              <div
                key={wd}
                className="text-center text-xs font-medium text-slate-500 dark:text-slate-400 py-1.5"
              >
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {grid.map((cell) => {
              const counts = dayCounts[cell.iso];
              const isSelected = cell.iso === selectedDate;
              const totalCount = counts
                ? counts.appointments + counts.medications + counts.events
                : 0;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => onSelectDate(cell.iso)}
                  aria-label={`${cell.iso}${
                    totalCount > 0 ? `, ${totalCount} registros` : ''
                  }`}
                  className={`min-h-[56px] sm:min-h-[68px] p-1.5 rounded-xl flex flex-col items-center justify-between border transition-colors ${
                    isSelected
                      ? 'bg-teal-700 border-teal-700 text-white'
                      : cell.isToday
                      ? 'bg-teal-50/70 dark:bg-teal-950/40 border-teal-200 dark:border-teal-800 text-slate-900 dark:text-white'
                      : cell.inCurrentMonth
                      ? 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800/80 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      : 'bg-slate-50/50 dark:bg-slate-950/40 border-transparent text-slate-400 dark:text-slate-600'
                  }`}
                >
                  <span className="text-xs sm:text-sm font-medium font-mono-tabular">
                    {cell.dayNumber}
                  </span>

                  {counts && (
                    <div className="flex items-center gap-1 pb-0.5">
                      {counts.appointments > 0 && (
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isSelected ? 'bg-blue-200' : 'bg-blue-600'
                          }`}
                          title={`${counts.appointments} cita(s)`}
                        />
                      )}
                      {counts.medications > 0 && (
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isSelected ? 'bg-teal-200' : 'bg-teal-600'
                          }`}
                          title={`${counts.medications} toma(s)`}
                        />
                      )}
                      {counts.events > 0 && (
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isSelected ? 'bg-amber-200' : 'bg-amber-500'
                          }`}
                          title={`${counts.events} evento(s)`}
                        />
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
              <span>Citas</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-teal-600" />
              <span>Medicamentos</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              <span>Eventos importantes</span>
            </span>
          </div>
        </section>

        {/* Selected Day Detail */}
        <section
          aria-label="Detalle de fecha seleccionada"
          className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Fecha seleccionada
              </p>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white truncate">
                {formatLongDateES(selectedDate)}
              </h2>
            </div>
          </div>

          {selectedOccurrences.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Día libre de compromisos
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                No tienes actividades para esta fecha. Utiliza Programar para agregar una.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {selectedOccurrences.map((occ) => {
                const Icon =
                  occ.itemType === 'medication'
                    ? Pill
                    : occ.itemType === 'appointment'
                    ? CalendarIcon
                    : Star;

                return (
                  <li
                    key={occ.occurrenceKey}
                    className="px-5 py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 font-mono-tabular pt-1 w-24 shrink-0 whitespace-nowrap">
                        {occ.allDay ? 'Día' : formatTime12(occ.time)}
                      </span>
                      <Icon className="w-4 h-4 mt-1 shrink-0 text-slate-500 dark:text-slate-400" />
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-medium text-slate-900 dark:text-white truncate ${
                            occ.completed ? 'line-through opacity-60' : ''
                          }`}
                        >
                          {occ.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {occ.metaParts.join(' · ')}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (occ.itemType === 'medication') {
                            onSetDoseStatus(
                              occ.itemId,
                              occ.date,
                              occ.time,
                              occ.doseStatus === 'taken' ? 'pending' : 'taken'
                            );
                          } else if (occ.itemType === 'appointment') {
                            onToggleAppointmentComplete(occ.itemId);
                          } else {
                            onToggleEventComplete(occ.itemId, occ.date);
                          }
                        }}
                        className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border transition-colors ${
                          occ.completed
                            ? 'bg-teal-700 border-teal-700 text-white'
                            : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white'
                        }`}
                        aria-label={
                          occ.completed ? 'Marcar como pendiente' : 'Completar'
                        }
                      >
                        <Check className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onEditOccurrence(occ)}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                        aria-label={`Editar ${occ.title}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
