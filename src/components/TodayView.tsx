import { formatTime12 } from '../utils/dateUtils';
import React, { useMemo, useState } from 'react';
import {
  Bell,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Pencil,
  Pill,
  RotateCcw,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import {
  AgendaOccurrence,
  AppointmentEntry,
  DoseLogsMap,
  DoseStatus,
  EntryType,
  EventEntry,
  MedicationEntry,
  TypeFilter,
} from '../types/agenda';
import {
  addDaysISO,
  formatLongDateES,
  formatReminderLabel,
  getOccurrencesForDate,
  getOccurrencesForPeriod,
  type AgendaPeriod,
  getTodayISO,
  getWeekStrip,
  getMonthCalendarGrid,
  formatMonthYearES,
  parseDateISO,
} from '../utils/dateUtils';

interface TodayViewProps {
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
  onDeleteEntry: (type: EntryType, id: string) => void;
}

export const TodayView: React.FC<TodayViewProps> = ({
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
  onDeleteEntry,
}) => {
  const [filter, setFilter] = useState<TypeFilter>('all');
  const [monthly, setMonthly] = useState(false);
  const [period, setPeriod] = useState<AgendaPeriod>('day');
  const periodLabels = {day:'Día',week:'Semana',month:'Mes',year:'Año',all:'Todas las fechas'};
  const [status, setStatus] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const todayISO = getTodayISO();
  const weekStrip = useMemo(() => getWeekStrip(selectedDate), [selectedDate]);

  const monthDate = parseDateISO(selectedDate);
  const monthGrid = useMemo(() => getMonthCalendarGrid(monthDate.getFullYear(), monthDate.getMonth()), [selectedDate]);
  const changeMonth = (delta: number) => {
    const d = new Date(monthDate.getFullYear(), monthDate.getMonth() + delta, 1);
    onSelectDate(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-01`);
  };
  const allDayOccurrences = useMemo(
    () =>
      getOccurrencesForPeriod(
        selectedDate, period,
        appointments,
        medications,
        events,
        doseLogs
      ),
    [selectedDate, period, appointments, medications, events, doseLogs]
  );

  const filteredOccurrences = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allDayOccurrences.filter((occ) => {
      if (filter !== 'all' && occ.itemType !== filter) return false;
      if (status === 'pending' && (occ.completed || occ.doseStatus === 'skipped')) return false;
      if (status === 'completed' && !occ.completed) return false;
      if (status === 'skipped' && occ.doseStatus !== 'skipped') return false;
      if (!q) return true;
      return (
        occ.title.toLowerCase().includes(q) ||
        occ.subtitle.toLowerCase().includes(q) ||
        (occ.notes || '').toLowerCase().includes(q)
      );
    });
  }, [allDayOccurrences, filter, searchQuery, status]);

  const stats = useMemo(() => {
    const pending = allDayOccurrences.filter(
      (o) => !o.completed && o.doseStatus !== 'skipped'
    ).length;
    const medDoses = allDayOccurrences.filter((o) => o.itemType === 'medication');
    const medTaken = medDoses.filter((o) => o.doseStatus === 'taken').length;
    const nowTime = new Date().toTimeString().slice(0, 5);
    const nextPending = allDayOccurrences.find(
      (o) =>
        !o.completed &&
        o.doseStatus !== 'skipped' &&
        (o.date > todayISO || (o.date === todayISO && (o.allDay || o.time >= nowTime)))
    );
    return {
      total: allDayOccurrences.length,
      pending,
      completed: allDayOccurrences.filter(o => o.completed).length,
      skipped: allDayOccurrences.filter(o => o.doseStatus === "skipped").length,
      medTotal: medDoses.length,
      medTaken,
      nextPending,
    };
  }, [allDayOccurrences, selectedDate, todayISO]);

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <section aria-label="Resumen del período" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
              {period === 'day' && selectedDate === todayISO ? 'Agenda de hoy' : `Vista: ${periodLabels[period]}`}
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
              {period === "all" ? "Todas las fechas" : period === "year" ? monthDate.getFullYear() : period === "month" ? formatMonthYearES(monthDate.getFullYear(), monthDate.getMonth()) : period === "week" ? `${weekStrip[0].iso} — ${weekStrip[6].iso}` : formatLongDateES(selectedDate)}
            </h1>
          </div>

          {selectedDate !== todayISO && (
            <button
              type="button"
              onClick={() => onSelectDate(todayISO)}
              className="self-start sm:self-auto min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              Volver a hoy
            </button>
          )}
        </div>

        <div role="group" aria-label="Período de consulta" className="flex flex-wrap gap-2">
          {(Object.keys(periodLabels) as AgendaPeriod[]).map(p => <button key={p} type="button" aria-pressed={period === p} onClick={()=>setPeriod(p)} className={`px-3 py-2 rounded-xl border text-sm ${period === p ? 'bg-teal-700 text-white' : 'border-slate-300 dark:border-slate-700'}`}>{periodLabels[p]}</button>)}
        </div>
        {period === 'all' && <p className="text-xs text-slate-500">Incluye todas las fechas registradas. Las recurrencias sin fin se muestran hasta la última fecha registrada, hoy o la fecha seleccionada, la que sea posterior.</p>}
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          {[
            ['Actividades programadas', stats.total],
            ['Actividades pendientes', stats.pending],
            ['Actividades completadas', stats.completed],
            ['Cumplimiento del período', stats.total ? `${Math.round(stats.completed / stats.total * 100)}%` : '—'],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-5 py-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
              <p className="mt-1 text-2xl font-semibold">{value}</p>
              {label === 'Actividades pendientes' && stats.total > 0 && stats.pending === 0 && <p className="text-xs text-teal-600">{stats.skipped ? `Sin pendientes · ${stats.skipped} omitidas` : 'Todo completado'}</p>}
            </div>
          ))}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 px-5 py-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tomas de medicamentos
            </p>
            <p className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white font-mono-tabular">
              {stats.medTaken}{' '}
              <span className="text-sm font-normal text-slate-400">
                / {stats.medTotal} completadas
              </span>
            </p>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 px-5 py-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Siguiente recordatorio
            </p>
            {stats.nextPending ? (
              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white truncate">
                <span className="font-mono-tabular text-teal-700 dark:text-teal-400 mr-2">
                  {stats.nextPending.date !== todayISO && `${stats.nextPending.date} · `}{stats.nextPending.allDay ? 'Todo el día' : formatTime12(stats.nextPending.time)}
                </span>
                {stats.nextPending.title}
              </p>
            ) : (
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Sin pendientes próximos
              </p>
            )}
          </div>
        </div>
      </section>

      <div className="flex items-center justify-between gap-2">
        <button type="button" className="rounded-xl border border-slate-300 px-4 py-2" aria-expanded={monthly} onClick={() => setMonthly(v => !v)}>{monthly ? 'Minimizar · Semana' : 'Desplegar calendario · Mes'}</button>
        <button type="button" className="rounded-xl border border-slate-300 px-4 py-2" onClick={() => onSelectDate(todayISO)}>Hoy</button>
      </div>
      {monthly ? <section aria-label="Calendario mensual" className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3">
        <div className="flex items-center justify-between mb-3">
          <button aria-label="Mes anterior" className="p-2" onClick={() => changeMonth(-1)}><ChevronLeft /></button>
          <strong>{formatMonthYearES(monthDate.getFullYear(), monthDate.getMonth())}</strong>
          <button aria-label="Mes siguiente" className="p-2" onClick={() => changeMonth(1)}><ChevronRight /></button>
        </div>
        <div className="grid grid-cols-7 gap-1">
          {['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'].map(d => <span key={d} className="text-center text-xs">{d}</span>)}
          {monthGrid.map(cell => {
            const occs = getOccurrencesForDate(cell.iso, appointments, medications, events, doseLogs);
            const types = ['appointment','medication','event'] as const;
            return <button key={cell.iso} aria-pressed={cell.iso === selectedDate} aria-label={`${cell.iso}: ${occs.length} actividades`} onClick={() => onSelectDate(cell.iso)} className={`min-h-14 rounded-lg border border-slate-200 dark:border-slate-700 ${cell.iso === selectedDate ? 'bg-teal-700 text-white' : cell.iso.slice(0,7) !== selectedDate.slice(0,7) ? 'opacity-50' : ''}`}>
              <span>{Number(cell.iso.slice(-2))}</span><div className="flex justify-center gap-1 mt-1 flex-wrap">{types.map((t,i) => occs.some(o => o.itemType === t) && <span key={t} className={`w-2 h-2 rounded-full ${['bg-blue-500','bg-teal-400','bg-amber-500'][i]}`} />)}{occs.length > 0 && occs.every(o => o.completed) && <span className="text-green-500 text-xs">✓</span>}{cell.iso < todayISO && occs.some(o => !o.completed && o.doseStatus !== 'skipped') && <span className="text-red-500 text-xs">!</span>}</div>
            </button>;
          })}
        </div><button type="button" onClick={()=>setMonthly(false)} className="mt-3 rounded-xl border px-4 py-2">Minimizar calendario</button><p className="text-xs mt-3 text-slate-500">🔵 Citas · 🟢 Medicamentos · 🟠 Eventos · ✓ Completadas · ! Vencidas</p>
      </section> : (
      <section
        aria-label="Selector semanal de fechas"
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-3"
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectDate(addDaysISO(selectedDate, -7))}
            className="min-h-[44px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            aria-label="Semana anterior"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="grid grid-cols-7 gap-1.5 flex-1">
            {weekStrip.map((day) => {
              const isSelected = day.iso === selectedDate;
              return (
                <button
                  key={day.iso}
                  type="button"
                  onClick={() => onSelectDate(day.iso)}
                  className={`min-h-[54px] flex flex-col items-center justify-center rounded-xl px-1 py-1.5 transition-colors ${
                    isSelected
                      ? 'bg-teal-700 text-white'
                      : day.isToday
                      ? 'bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/50'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span
                    className={`text-[11px] font-medium ${
                      isSelected
                        ? 'text-teal-100'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {day.weekdayShort}
                  </span>
                  <span className="mt-0.5 text-sm sm:text-base font-semibold font-mono-tabular">
                    {day.dayNumber}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onSelectDate(addDaysISO(selectedDate, 7))}
            className="min-h-[44px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            aria-label="Semana siguiente"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </section>

      )}
      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 overflow-x-auto"
          role="tablist"
          aria-label="Filtrar por tipo de registro"
        >
          {(
            [
              { id: 'all', label: 'Todos' },
              { id: 'appointment', label: 'Citas' },
              { id: 'medication', label: 'Medicamentos' },
              { id: 'event', label: 'Eventos' },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <select aria-label="Filtrar por estado" value={status} onChange={e => setStatus(e.target.value)} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2"><option value="all">Todos los estados</option><option value="pending">Pendientes</option><option value="completed">Completadas</option><option value="skipped">Omitidas</option></select>
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar cita, dosis o evento..."
            aria-label="Buscar en la agenda del período"
            className="w-full min-h-[42px] pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-2 focus:outline-teal-600"
          />
        </div>
      </div>

      {/* Chronological Agenda List */}
      <section
        aria-label="Lista cronológica del período"
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 overflow-hidden"
      >
        {filteredOccurrences.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-base font-medium text-slate-900 dark:text-white">
              No hay registros programados para esta vista
            </p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Utiliza Programar para agregar una actividad o cambia los filtros de esta vista.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {filteredOccurrences.map((occ, index) => {
              const Icon =
                occ.itemType === 'medication'
                  ? Pill
                  : occ.itemType === 'appointment'
                  ? Calendar
                  : Star;

              const iconBoxClass =
                occ.itemType === 'medication'
                  ? 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300'
                  : occ.itemType === 'appointment'
                  ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                  : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300';

              const isSkipped = occ.doseStatus === 'skipped';
              const isDone = occ.completed || isSkipped;

              return (
                <React.Fragment key={occ.occurrenceKey}>
                {(index === 0 || filteredOccurrences[index-1].date !== occ.date) && <li className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-sm font-semibold">{formatLongDateES(occ.date)}</li>}
                <li
                  className={`px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/30 ${
                    isDone ? 'opacity-65' : ''
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-24 shrink-0 pt-0.5 whitespace-nowrap">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white font-mono-tabular">
                        {occ.allDay ? 'Día' : formatTime12(occ.time)}
                      </span>
                    </div>

                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${iconBoxClass}`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3
                        className={`text-sm sm:text-base font-semibold text-slate-900 dark:text-white leading-snug ${
                          occ.completed ? 'line-through' : ''
                        }`}
                      >
                        {occ.title}
                      </h3>

                      {/* Clean unboxed metadata with typographic separators */}
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {occ.metaParts.map((part, idx) => (
                          <React.Fragment key={idx}>
                            {idx > 0 && <span aria-hidden="true">·</span>}
                            <span>{part}</span>
                          </React.Fragment>
                        ))}
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Bell className="w-3 h-3" />
                          <span>{formatReminderLabel(occ.reminderMinutes)}</span>
                        </span>
                        {occ.doseStatus === 'taken' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-teal-700 dark:text-teal-400 font-medium">
                              Tomado
                            </span>
                          </>
                        )}
                        {occ.doseStatus === 'skipped' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-700 dark:text-amber-400 font-medium">
                              Omitido
                            </span>
                          </>
                        )}
                      </div>

                      {occ.notes && (
                        <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                          {occ.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Interactive Actions */}
                  <div className="flex items-center justify-end gap-2 shrink-0 pl-16 sm:pl-0">
                    {occ.itemType === 'medication' ? (
                      <>
                        {occ.doseStatus === 'pending' ? (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                onSetDoseStatus(
                                  occ.itemId,
                                  occ.date,
                                  occ.time,
                                  'taken'
                                )
                              }
                              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium transition-colors whitespace-nowrap"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Tomada</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onSetDoseStatus(
                                  occ.itemId,
                                  occ.date,
                                  occ.time,
                                  'skipped'
                                )
                              }
                              className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition-colors whitespace-nowrap"
                            >
                              Omitir
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              onSetDoseStatus(
                                occ.itemId,
                                occ.date,
                                occ.time,
                                'pending'
                              )
                            }
                            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition-colors whitespace-nowrap"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Deshacer</span>
                          </button>
                        )}
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          occ.itemType === 'appointment'
                            ? onToggleAppointmentComplete(occ.itemId)
                            : onToggleEventComplete(occ.itemId, occ.date)
                        }
                        className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                          occ.completed
                            ? 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                            : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{occ.completed ? 'Reabrir' : 'Completar'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onEditOccurrence(occ)}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                      aria-label={`Editar ${occ.title}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button type="button" aria-label={`Eliminar ${occ.title}`} className="p-2 text-red-600" onClick={() => { if (window.confirm(occ.itemType === "medication" ? "¿Eliminar todo el tratamiento y sus recordatorios futuros?" : "¿Eliminar esta actividad?")) onDeleteEntry(occ.itemType, occ.itemId); }}><Trash2 className="w-4 h-4" /></button>
                  </div>
                </li>
                </React.Fragment>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};
