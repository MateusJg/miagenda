import { validDate, validTime } from '../utils/entryValidation';
import TimeInput from './TimeInput';
import React, { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import {
  AppointmentEntry,
  EntryType,
  EventEntry,
  EventRepeat,
  MedicationEntry,
  MedicationScheduleMode,
  ReminderOffset,
} from '../types/agenda';
import { getTodayISO } from '../utils/dateUtils';

export type EditingTarget =
  | { type: 'appointment'; entry: AppointmentEntry }
  | { type: 'medication'; entry: MedicationEntry }
  | { type: 'event'; entry: EventEntry }
  | null;

interface EntryModalProps {
  isOpen: boolean;
  initialType: EntryType;
  initialDate: string;
  defaultReminderMinutes: ReminderOffset;
  editingTarget: EditingTarget;
  onClose: () => void;
  onSaveAppointment: (entry: AppointmentEntry) => Promise<void>;
  onSaveMedication: (entry: MedicationEntry) => Promise<void>;
  onSaveEvent: (entry: EventEntry) => Promise<void>;
  onDelete: (type: EntryType, id: string) => void;
}

const REMINDER_OPTIONS: { value: ReminderOffset; label: string }[] = [
  { value: 0, label: 'A la hora exacta' },
  { value: 5, label: '5 minutos antes' },
  { value: 10, label: '10 minutos antes' },
  { value: 15, label: '15 minutos antes' },
  { value: 30, label: '30 minutos antes' },
  { value: 60, label: '1 hora antes' },
  { value: 1440, label: '1 día antes' },
  { value: 4320, label: '3 días antes' },
  { value: 10080, label: '1 semana antes' },
  { value: 43200, label: '1 mes antes (30 días)' },
];

const WEEKDAY_BUTTONS = [
  { day: 1, label: 'L' },
  { day: 2, label: 'M' },
  { day: 3, label: 'X' },
  { day: 4, label: 'J' },
  { day: 5, label: 'V' },
  { day: 6, label: 'S' },
  { day: 0, label: 'D' },
];

export const EntryModal: React.FC<EntryModalProps> = ({
  isOpen,
  initialType,
  initialDate,
  defaultReminderMinutes,
  editingTarget,
  onClose,
  onSaveAppointment,
  onSaveMedication,
  onSaveEvent,
  onDelete,
}) => {
  const entryType = editingTarget?.type ?? initialType;
  const modalTitle = editingTarget
    ? { appointment: "Editar cita", medication: "Editar medicamento", event: "Editar evento" }[entryType]
    : { appointment: "Programar nueva cita", medication: "Registrar medicamento", event: "Programar nuevo evento" }[entryType];

  // Shared / Appointment / Event fields
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(initialDate || getTodayISO());
  const [time, setTime] = useState('09:00');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [specialist, setSpecialist] = useState('');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [reminderMinutes, setReminderMinutes] = useState<ReminderOffset>(defaultReminderMinutes);

  // Event specific
  const [allDay, setAllDay] = useState(false);
  const [priority, setPriority] = useState<'normal' | 'high'>('normal');
  const [repeat, setRepeat] = useState<EventRepeat>('none');
  const [reminderTime, setReminderTime] = useState('09:00');

  // Medication specific
  const [dosage, setDosage] = useState('');
  const [instructions, setInstructions] = useState('');
  const [scheduleMode, setScheduleMode] = useState<MedicationScheduleMode>('fixed_times');
  const [medTimes, setMedTimes] = useState<string[]>(['08:00']);
  const [intervalHours, setIntervalHours] = useState(8);
  const [intervalStartTime, setIntervalStartTime] = useState('08:00');
  const [startDate, setStartDate] = useState(initialDate || getTodayISO());
  const [endDate, setEndDate] = useState('');
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');

    if (editingTarget) {
      if (editingTarget.type === 'appointment') {
        const a = editingTarget.entry;
        setTitle(a.title);
        setDate(a.date);
        setTime(a.time);
        setDurationMinutes(a.durationMinutes);
        setSpecialist(a.specialist);
        setLocation(a.location);
        setNotes(a.notes);
        setReminderMinutes(a.reminderMinutes);
      } else if (editingTarget.type === 'medication') {
        const m = editingTarget.entry;
        setTitle(m.name);
        setDosage(m.dosage);
        setInstructions(m.instructions);
        setScheduleMode(m.scheduleMode);
        setMedTimes(m.times.length > 0 ? m.times : ['08:00']);
        setIntervalHours(m.intervalHours || 8);
        setIntervalStartTime(m.startTime || '08:00');
        setStartDate(m.startDate);
        setEndDate(m.endDate);
        setWeekdays(m.weekdays);
        setNotes(m.notes);
        setReminderMinutes(m.reminderMinutes);
      } else {
        const ev = editingTarget.entry;
        setTitle(ev.title);
        setDate(ev.date);
        setTime(ev.time || '09:00');
        setAllDay(ev.allDay);
        setPriority(ev.priority);
        setRepeat(ev.repeat ?? (ev.repeatYearly ? 'yearly' : 'none'));
        setReminderTime(ev.reminderTime || '09:00');
        setLocation(ev.location);
        setNotes(ev.notes);
        setReminderMinutes(ev.reminderMinutes);
      }
      return;
    }

    // Fresh entry defaults
    setTitle('');
    setDate(initialDate || getTodayISO());
    setTime('09:00');
    setDurationMinutes(30);
    setSpecialist('');
    setLocation('');
    setNotes('');
    setReminderMinutes(defaultReminderMinutes);
    setAllDay(false);
    setPriority('normal');
    setRepeat('none');
    setReminderTime('09:00');
    setDosage('');
    setInstructions('');
    setScheduleMode('fixed_times');
    setMedTimes(['08:00']);
    setIntervalHours(8);
    setIntervalStartTime('08:00');
    setStartDate(initialDate || getTodayISO());
    setEndDate('');
    setWeekdays([]);
  }, [isOpen, editingTarget, initialType, initialDate, defaultReminderMinutes]);

  if (!isOpen) return null;

  const handleAddMedTime = () => {
    setMedTimes((prev) => [...prev, '20:00']);
  };

  const handleUpdateMedTime = (idx: number, val: string) => {
    setMedTimes((prev) => prev.map((t, i) => (i === idx ? val : t)));
  };

  const handleRemoveMedTime = (idx: number) => {
    if (medTimes.length <= 1) return;
    setMedTimes((prev) => prev.filter((_, i) => i !== idx));
  };

  const toggleWeekday = (day: number) => {
    setWeekdays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleSubmit = async (e?: React.SyntheticEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setErrorMsg(
        entryType === 'medication'
          ? 'Escribe el nombre del medicamento.'
          : 'Escribe un título para este registro.'
      );
      return;
    }

    if (submitting.current) return;
    if (entryType !== 'medication' && (!validDate(date) || (!(entryType === 'event' && allDay) && !validTime(time)))) {
      setErrorMsg('Selecciona una fecha y hora válidas.'); return;
    }
    submitting.current = true; setSaving(true); setErrorMsg('');
    console.info('[MiAgenda 1.1.2] inicio de guardado', { tipo: entryType, edicion: Boolean(editingTarget) });
    try {
    const nowIso = new Date().toISOString();

    if (entryType === 'appointment') {
      const existing =
        editingTarget?.type === 'appointment' ? editingTarget.entry : null;
      await onSaveAppointment({
        id: existing ? existing.id : `appt-${crypto.randomUUID()}`,
        type: 'appointment',
        title: cleanTitle,
        date,
        time,
        durationMinutes,
        location: location.trim(),
        specialist: specialist.trim(),
        notes: notes.trim(),
        reminderMinutes,
        completed: existing ? existing.completed : false,
        createdAt: existing ? existing.createdAt : nowIso,
      });
      onClose();
      return;
    }

    if (entryType === 'medication') {
      const cleanDosage = dosage.trim() || '1 dosis';
      const validTimes = medTimes.filter(Boolean);
      if (scheduleMode === 'fixed_times' && validTimes.length === 0) {
        setErrorMsg('Agrega al menos un horario de toma.');
        return;
      }

      const existing =
        editingTarget?.type === 'medication' ? editingTarget.entry : null;
      await onSaveMedication({
        id: existing ? existing.id : `med-${crypto.randomUUID()}`,
        type: 'medication',
        name: cleanTitle,
        dosage: cleanDosage,
        instructions: instructions.trim(),
        scheduleMode,
        times: Array.from(new Set(validTimes)).sort(),
        intervalHours,
        startTime: intervalStartTime,
        startDate,
        endDate,
        weekdays,
        active: existing ? existing.active : true,
        reminderMinutes,
        notes: notes.trim(),
        createdAt: existing ? existing.createdAt : nowIso,
      });
      onClose();
      return;
    }

    const existing = editingTarget?.type === 'event' ? editingTarget.entry : null;
    await onSaveEvent({
      id: existing ? existing.id : `event-${crypto.randomUUID()}`,
      type: 'event',
      title: cleanTitle,
      date,
      time: allDay ? '' : time,
      allDay,
      priority,
      repeatYearly: repeat === 'yearly',
      repeat,
      reminderTime,
      completedDates: existing?.completedDates,
      location: location.trim(),
      notes: notes.trim(),
      reminderMinutes,
      completed: existing ? existing.completed : false,
      createdAt: existing ? existing.createdAt : nowIso,
    });
    onClose();
    } catch (error) { console.error('[MiAgenda 1.1.2] fallo de guardado', error); setErrorMsg(error instanceof Error ? error.message : "No se pudo guardar. Intenta nuevamente."); } finally { submitting.current = false; setSaving(false); }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="entry-modal-title"
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl">
        <div className="sticky top-0 z-10 bg-white dark:bg-slate-900 px-6 pt-5 pb-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
          <h2
            id="entry-modal-title"
            className="text-lg font-semibold text-slate-900 dark:text-white"
          >
            {modalTitle}
          </h2>
          <button
            type="button"
            onClick={onClose} disabled={saving}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Cerrar ventana"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form noValidate onSubmit={handleSubmit} className="p-6 space-y-5">
          {errorMsg && (
            <p className="text-sm text-red-600 dark:text-red-400 font-medium" role="alert">
              {errorMsg}
            </p>
          )}

          <div>
            <label
              htmlFor="entry-title"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
            >
              {entryType === 'medication'
                ? 'Nombre del medicamento'
                : entryType === 'appointment'
                ? 'Motivo o título de la cita'
                : 'Nombre del evento importante'}
            </label>
            <input
              id="entry-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                entryType === 'medication'
                  ? 'Ej. Amoxicilina, Losartán, Vitamina D3'
                  : entryType === 'appointment'
                  ? 'Ej. Consulta de cardiología, Revisión dental'
                  : 'Ej. Renovación de pasaporte, Cumpleaños de Ana'
              }
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-2 focus:outline-teal-600"
            />
          </div>

          {entryType === 'appointment' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Fecha
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Hora
                  </label>
                  <TimeInput value={time}  onChange={(value) => setTime(value)} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Duración estimada de la cita
                  </label>
                  <select
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
                  >
                    <option value={15}>15 min</option>
                    <option value={30}>30 min</option>
                    <option value={45}>45 min</option>
                    <option value={60}>1 hora</option>
                    <option value={90}>1 h 30 min</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Especialista o contacto
                  </label>
                  <input
                    type="text"
                    value={specialist}
                    onChange={(e) => setSpecialist(e.target.value)}
                    placeholder="Ej. Dra. Elena Mendoza"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Lugar o enlace
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Ej. Clínica Central, Piso 2"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            </>
          )}

          {entryType === 'medication' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Dosis
                  </label>
                  <input
                    type="text"
                    value={dosage}
                    onChange={(e) => setDosage(e.target.value)}
                    placeholder="Ej. 500 mg · 1 comprimido"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Indicaciones
                  </label>
                  <input
                    type="text"
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    placeholder="Ej. Con alimentos, En ayunas"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Frecuencia de toma
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90">
                  <button
                    type="button"
                    onClick={() => setScheduleMode('fixed_times')}
                    className={`min-h-[40px] rounded-lg text-xs font-medium transition-colors ${
                      scheduleMode === 'fixed_times'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Horas fijas al día
                  </button>
                  <button
                    type="button"
                    onClick={() => setScheduleMode('interval')}
                    className={`min-h-[40px] rounded-lg text-xs font-medium transition-colors ${
                      scheduleMode === 'interval'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Por intervalo horario
                  </button>
                </div>
              </div>

              {scheduleMode === 'fixed_times' ? (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Horarios diarios
                    </span>
                    <button
                      type="button"
                      onClick={handleAddMedTime}
                      className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Añadir toma</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {medTimes.map((t, idx) => (
                      <div key={idx} className="flex items-center gap-1">
                        <TimeInput value={t}  onChange={(value) => handleUpdateMedTime(idx, value)} />
                        {medTimes.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveMedTime(idx)}
                            className="min-h-[40px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600"
                            aria-label="Eliminar horario"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                      Repetir cada
                    </label>
                    <select
                      value={intervalHours}
                      onChange={(e) => setIntervalHours(Number(e.target.value))}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
                    >
                      <option value={4}>Cada 4 horas</option>
                      <option value={6}>Cada 6 horas</option>
                      <option value={8}>Cada 8 horas</option>
                      <option value={12}>Cada 12 horas</option>
                      <option value={24}>Cada 24 horas</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                      Primera toma
                    </label>
                    <TimeInput value={intervalStartTime}  onChange={(value) => setIntervalStartTime(value)} />
                  </div>
                </div>
              )}

              <div>
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Días de la semana (vacío = todos los días)
                </span>
                <div className="flex items-center gap-1.5">
                  {WEEKDAY_BUTTONS.map(({ day, label }) => {
                    const selected = weekdays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleWeekday(day)}
                        className={`min-h-[40px] flex-1 rounded-xl text-xs font-medium border transition-colors ${
                          selected
                            ? 'bg-teal-700 border-teal-700 text-white'
                            : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Fecha de inicio
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Fecha de fin (opcional)
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white font-mono-tabular"
                  />
                </div>
              </div>
            </>
          )}

          {entryType === 'event' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Fecha
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white font-mono-tabular"
                  />
                </div>
                {!allDay && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Hora
                  </label>
                  <TimeInput value={time} onChange={(value) => setTime(value)} />
                </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer min-h-[40px]">
                  <input
                    type="checkbox"
                    checked={allDay}
                    onChange={(e) => setAllDay(e.target.checked)}
                    className="w-4 h-4 rounded accent-teal-700"
                  />
                  <span>Todo el día</span>
                </label>

                <label className="text-sm text-slate-700 dark:text-slate-200">Repetición
                  <select value={repeat} onChange={e => setRepeat(e.target.value as EventRepeat)} className="block w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3">
                    <option value="none">Nunca</option><option value="daily">Diariamente</option><option value="weekly">Semanalmente</option><option value="monthly">Mensualmente</option><option value="yearly">Anualmente</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Prioridad
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as 'normal' | 'high')}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
                  >
                    <option value="normal">Normal</option>
                    <option value="high">Alta prioridad</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Lugar o detalle
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Ej. Oficina, Casa, Portal web"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              {entryType === 'appointment' ? 'Recordarme antes de la cita' : entryType === 'event' ? 'Recordarme antes del evento' : 'Recordarme antes de la toma'}
            </label>
            <select
              value={reminderMinutes}
              onChange={(e) => setReminderMinutes(Number(e.target.value) as ReminderOffset)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
            >
              {REMINDER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {entryType === 'event' && allDay && <div>
            <label className="block text-xs font-medium mb-1.5">Hora de referencia del recordatorio</label>
            <TimeInput value={reminderTime} onChange={setReminderTime} />
            <p className="text-xs text-slate-500">El aviso previo se calcula desde esta hora en la fecha del evento.</p>
          </div>}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Notas adicionales
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Instrucciones, documentos necesarios o detalles..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white resize-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-between gap-3">
            {editingTarget ? (
              <button
                type="button"
                onClick={() => {
                  if (!window.confirm(editingTarget.type === "medication" ? "¿Eliminar todo el tratamiento y sus recordatorios futuros?" : "¿Eliminar esta actividad?")) return;
                  if (saving) return;
                  onDelete(editingTarget.type, editingTarget.entry.id);
                  onClose();
                }}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>Eliminar</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose} disabled={saving}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button" onClick={handleSubmit} disabled={saving}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium transition-colors"
              >
                {saving ? 'Guardando…' : editingTarget ? 'Guardar cambios' : 'Guardar'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
