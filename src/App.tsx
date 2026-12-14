import { eventCompleted, matchesEventOnDate } from './utils/dateUtils';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  Calendar,
  ChevronDown,
  Star,
  CalendarDays,
  Home,
  Moon,
  Pill,
  Plus,
  Sun,
} from 'lucide-react';
import { ActiveAlertBanner } from './components/ActiveAlertBanner';
import { CalendarView } from './components/CalendarView';
import { EditingTarget, EntryModal } from './components/EntryModal';
import { MedicationsView } from './components/MedicationsView';
import { NotificationsView } from './components/NotificationsView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { TodayView } from './components/TodayView';
import { useAgendaStorage } from './hooks/useAgendaStorage';
import { useNotificationScheduler } from './hooks/useNotificationScheduler';
import {
  ActiveView,
  AgendaOccurrence,
  EntryType, DeleteScope,
} from './types/agenda';
import { getTodayISO } from './utils/dateUtils';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('today');
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayISO());

  const [programOpen, setProgramOpen] = useState(false);
  const programRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!programOpen) return;
    const outside = (e: PointerEvent) => { if (!programRef.current?.contains(e.target as Node)) setProgramOpen(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") { setProgramOpen(false); programRef.current?.querySelector("button")?.focus(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, [programOpen]);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalInitialType, setModalInitialType] = useState<EntryType>('appointment');
  const [modalInitialDate, setModalInitialDate] = useState<string>(() => getTodayISO());
  const [editingTarget, setEditingTarget] = useState<EditingTarget>(null);

  const storage = useAgendaStorage();
  const [saveNotice, setSaveNotice] = useState('');
  const [saveNoticeRevision, setSaveNoticeRevision] = useState(0);
  const showSavedNotice = () => {
    setSaveNotice('Registro guardado correctamente.');
    setSaveNoticeRevision(revision => revision + 1);
  };
  useEffect(() => {
    if (saveNotice !== 'Registro guardado correctamente.') return;
    const timer = window.setTimeout(() => setSaveNotice(''), 3000);
    return () => window.clearTimeout(timer);
  }, [saveNotice, saveNoticeRevision]);
  const [deleteTarget, setDeleteTarget] = useState<{type: EntryType; id: string; occurrence?: AgendaOccurrence} | null>(null);
  const [deleteScope, setDeleteScope] = useState<DeleteScope>('single');
  const [deleteError, setDeleteError] = useState('');
  const [undoDelete, setUndoDelete] = useState<(() => void) | null>(null);
  const [editOccurrence, setEditOccurrence] = useState<AgendaOccurrence | undefined>();
  const [diagnostic, setDiagnostic] = useState('Sin operaciones en esta sesión.');

  const handleConfirmOccurrence = useCallback(
    (itemType: EntryType, itemId: string, date: string, time: string) => {
      if (itemType === 'medication') {
        storage.setDoseStatus(itemId, date, time, 'taken');
      } else if (itemType === 'appointment') {
        const appt = storage.appointments.find((a) => a.id === itemId);
        if (appt && !appt.completed) {
          storage.toggleAppointmentComplete(itemId);
        }
      } else {
        const ev = storage.events.find((e) => e.id === itemId);
        if (ev && matchesEventOnDate(ev,date) && !eventCompleted(ev, date)) {
          storage.toggleEventComplete(itemId, date);
        }
      }
    },
    [storage]
  );

  const scheduler = useNotificationScheduler({
    enabled: storage.ready,
    appointments: storage.appointments,
    medications: storage.medications,
    events: storage.events,
    doseLogs: storage.doseLogs,
    snoozes: storage.snoozes,
    triggeredKeys: storage.triggeredKeys,
    settings: storage.settings,
    markTriggered: storage.markTriggered,
    addNotificationLog: storage.addNotificationLog,
    addSnooze: storage.addSnooze,
    removeSnooze: storage.removeSnooze,
    onConfirmOccurrence: handleConfirmOccurrence,
    setDoseStatus: storage.setDoseStatus,
  });

  const openCreateModal = useCallback(
    (type: EntryType = 'appointment', dateISO?: string) => {
      setProgramOpen(false);
      setDiagnostic('Formulario abierto: ' + type);
      setSaveNotice('');
      setEditingTarget(null); setEditOccurrence(undefined);
      setModalInitialType(type);
      setModalInitialDate(dateISO || selectedDate);
      setModalOpen(true);
    },
    [selectedDate]
  );

  const handleEditOccurrence = useCallback(
    (occ: AgendaOccurrence) => {
      setEditOccurrence(occ);
      if (occ.itemType === 'appointment') {
        const found = storage.appointments.find((a) => a.id === occ.itemId);
        if (found) {
          setEditingTarget({ type: 'appointment', entry: found });
          setModalOpen(true);
        }
      } else if (occ.itemType === 'medication') {
        const found = storage.medications.find((m) => m.id === occ.itemId);
        if (found) {
          setEditingTarget({ type: 'medication', entry: found });
          setModalOpen(true);
        }
      } else {
        const found = storage.events.find((e) => e.id === occ.itemId);
        if (found) {
          setEditingTarget({ type: 'event', entry: found });
          setModalOpen(true);
        }
      }
    },
    [storage.appointments, storage.medications, storage.events]
  );

  const handleDeleteEntry = (type: EntryType, id: string, occurrence?: AgendaOccurrence) => {
    const recurring = type === 'medication' || (type === 'event' && storage.events.some(e => e.id === id && (e.repeat ?? (e.repeatYearly ? 'yearly' : 'none')) !== 'none'));
    setDeleteTarget({type, id, occurrence: recurring ? occurrence : undefined});
    setDeleteScope(recurring && occurrence ? 'single' : 'all'); setDeleteError('');
  };
  const confirmDelete = () => {
    if (!deleteTarget) return;
    try {
      const undo = storage.deleteScoped(deleteTarget.type, deleteTarget.id, deleteScope, deleteTarget.occurrence);
      setUndoDelete(() => undo); setDeleteTarget(null); setModalOpen(false); setSaveNotice('Registro eliminado.');
    } catch (e) { setDeleteError(String(e)); }
  };

  const navItems: { id: ActiveView; label: string; mobileLabel: string; Icon: React.FC<{ className?: string }> }[] = [
    { id: 'today', label: 'Hoy', mobileLabel: 'Hoy', Icon: Home },
    { id: 'calendar', label: 'Calendario', mobileLabel: 'Calendario', Icon: CalendarDays },
    { id: 'medications', label: 'Medicamentos', mobileLabel: 'Botiquín', Icon: Pill },
    { id: 'notifications', label: 'Notificaciones', mobileLabel: 'Avisos', Icon: Bell },
  ];

  if (!storage.ready) return <main role="status" className="p-8">Cargando agenda…</main>;

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f7f9] dark:bg-[#0b1120] text-slate-900 dark:text-slate-100">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 h-12 md:h-16 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveView('today')}
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 text-left"
          >
            MiAgenda <span className="text-[10px] font-normal text-slate-500">v1.1.4</span>
          </button>

          {/* Zone 2: 4 clean single-line text nav links (Desktop) */}
          <nav
            aria-label="Navegación principal"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {navItems.map(({ id, label }) => {
              const active = activeView === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveView(id)}
                  className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                    active
                      ? 'border-teal-700 dark:border-teal-400 text-slate-900 dark:text-white'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div ref={programRef} className="relative flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setProgramOpen(v => !v)}
              aria-expanded={programOpen} aria-controls="program-options"
              className="min-h-[36px] sm:min-h-[40px] inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Programar</span><ChevronDown className="w-4 h-4" />
            </button>
            {programOpen && <div id="program-options" className="absolute right-0 top-full mt-2 w-56 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg p-1.5 z-50">
              {([{type:'appointment', label:'Nueva cita', Icon:Calendar}, {type:'medication', label:'Nuevo medicamento', Icon:Pill}, {type:'event', label:'Nuevo evento', Icon:Star}] as const).map(({type,label,Icon}) => <button key={type} type="button" onClick={() => openCreateModal(type)} className="w-full flex items-center gap-2 px-3 py-3 rounded-lg text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-2"><Icon className="w-4 h-4 text-teal-700 dark:text-teal-400" />{label}</button>)}
            </div>}
          </div>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-24 md:pb-12 space-y-6">
        {/* Contextual Workspace Utility Strip (PWA Install, Push Permission, Quick Theme) */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/70 dark:border-slate-800/80">
          <div className="flex flex-wrap items-center gap-2.5">
            {scheduler.permission === 'default' && (
              <button
                type="button"
                onClick={() => {
                  void scheduler.requestPermission();
                }}
                className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-teal-600 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap"
              >
                <Bell className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                <span>Activar notificaciones locales</span>
              </button>
            )}

            {scheduler.permission === 'granted' && (
              <span role="status"
                className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap"
              >
                <Bell className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                <span>Notificaciones locales activas</span>
              </span>
            )}

            {scheduler.permission === 'denied' && (
              <span role="status"
                className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 text-xs sm:text-sm font-medium text-amber-800 dark:text-amber-300 transition-colors whitespace-nowrap"
              >
                <Bell className="w-4 h-4 shrink-0" />
                <span>Avisos bloqueados</span>
              </span>
            )}

            <PWAInstallButton variant="toolbar" />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                storage.setSettings((prev) => ({
                  ...prev,
                  theme: prev.theme === 'light' ? 'dark' : 'light',
                }))
              }
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
              aria-label={
                storage.settings.theme === 'light'
                  ? 'Cambiar a tema oscuro'
                  : 'Cambiar a tema claro'
              }
            >
              {storage.settings.theme === 'light' ? (
                <Moon className="w-4 h-4" />
              ) : (
                <Sun className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        <p className="text-xs text-slate-500 mb-2">Registros guardados (todas las fechas): {storage.appointments.length} citas · {storage.events.length} eventos · {storage.medications.length} medicamentos</p>
        {saveNotice && <div role="status" className="fixed top-16 right-3 left-3 sm:left-auto z-[60] p-4 rounded-xl shadow-lg bg-teal-800 text-white">{saveNotice} <button onClick={() => setSaveNotice('')} aria-label="Cerrar mensaje">×</button></div>}
        <details className="text-xs text-slate-500 mb-2"><summary>Diagnóstico de guardado · v1.1.4</summary><p role="status">{diagnostic}</p><p>Registros en memoria: {storage.appointments.length} / {storage.events.length} / {storage.medications.length} (citas / eventos / medicamentos).</p></details>
        {/* Active View */}
        {activeView === 'today' && (
          <TodayView
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            appointments={storage.appointments}
            medications={storage.medications}
            events={storage.events}
            doseLogs={storage.doseLogs}
            onToggleAppointmentComplete={storage.toggleAppointmentComplete}
            onToggleEventComplete={storage.toggleEventComplete}
            onSetDoseStatus={storage.setDoseStatus}
            onEditOccurrence={handleEditOccurrence}
            onDeleteEntry={handleDeleteEntry}

          />
        )}

        {activeView === 'calendar' && (
          <CalendarView
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            appointments={storage.appointments}
            medications={storage.medications}
            events={storage.events}
            doseLogs={storage.doseLogs}
            onToggleAppointmentComplete={storage.toggleAppointmentComplete}
            onToggleEventComplete={storage.toggleEventComplete}
            onSetDoseStatus={storage.setDoseStatus}
            onEditOccurrence={handleEditOccurrence}

          />
        )}

        {activeView === 'medications' && (
          <MedicationsView
            medications={storage.medications}
            doseLogs={storage.doseLogs}
            onSetDoseStatus={storage.setDoseStatus}
            onToggleMedicationActive={storage.toggleMedicationActive}
            onEditMedication={(med) => {
              setEditOccurrence(undefined); setEditingTarget({ type: 'medication', entry: med });
              setModalOpen(true);
            }}

          />
        )}

        {activeView === 'notifications' && (
          <NotificationsView
            permission={scheduler.permission}
            swReady={scheduler.swReady}
            settings={storage.settings}
            storageInfo={storage.storageInfo}
            notificationLogs={storage.notificationLogs}
            onUpdateSettings={storage.setSettings}

            onSendTestNotification={scheduler.sendTestNotification}
            onRequestPersistence={storage.requestDevicePersistence}
            onClearLogs={storage.clearNotificationLogs}
            onExportBackup={storage.exportBackupJSON}
            onImportBackup={storage.importBackupJSON}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Navegación móvil"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
      >
        <div className="grid grid-cols-4 h-14 items-center">
          {navItems.map(({ id, mobileLabel, Icon }) => {
            const active = activeView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveView(id)}
                className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? 'text-teal-700 dark:text-teal-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium tracking-tight">
                  {mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals & Floating Notifications */}
      <EntryModal
        isOpen={modalOpen}
        initialType={modalInitialType}
        initialDate={modalInitialDate}
        defaultReminderMinutes={storage.settings.defaultReminderMinutes}
        editingTarget={editingTarget}
        onClose={() => setModalOpen(false)}
        onSaveAppointment={async (entry) => { setDiagnostic('Guardando: ' + entry.type); try { await storage.upsertAppointment(entry); setDiagnostic('Escritura verificada: ' + entry.type + ' · ' + entry.id); } catch (error) { setDiagnostic('Error: ' + String(error)); throw error; } setSelectedDate(entry.date); setActiveView('today'); showSavedNotice(); }}
        onSaveMedication={async (entry) => { setDiagnostic('Guardando: ' + entry.type); try { await storage.upsertMedication(entry); setDiagnostic('Escritura verificada: ' + entry.type + ' · ' + entry.id); } catch (error) { setDiagnostic('Error: ' + String(error)); throw error; } setSelectedDate(entry.startDate); setActiveView('today'); showSavedNotice(); }}
        onSaveEvent={async (entry) => { setDiagnostic('Guardando: ' + entry.type); try { await storage.upsertEvent(entry); setDiagnostic('Escritura verificada: ' + entry.type + ' · ' + entry.id); } catch (error) { setDiagnostic('Error: ' + String(error)); throw error; } setSelectedDate(entry.date); setActiveView('today'); showSavedNotice(); }}
        onDelete={(type,id) => handleDeleteEntry(type,id,editOccurrence)}
      />

      {deleteTarget && <div role="dialog" aria-modal="true" aria-label="Confirmar eliminación" className="fixed inset-0 z-[120] bg-black/50 flex items-center justify-center p-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 w-full max-w-md space-y-4 max-h-[90vh] overflow-auto">
          <h2 className="text-lg font-bold">Eliminar {deleteTarget.type === 'medication' ? 'medicamento' : 'actividad'}</h2>
          {deleteTarget.occurrence && <p>{deleteTarget.occurrence.title} · {deleteTarget.occurrence.date} · {deleteTarget.occurrence.allDay ? 'Todo el día' : deleteTarget.occurrence.time}</p>}
          {deleteTarget.occurrence ? <fieldset className="space-y-3"><legend>¿Qué deseas eliminar?</legend>{(['single','future','all'] as const).map(scope => <label key={scope} className="flex gap-3 items-center p-2 border rounded-xl"><input type="radio" name="deleteScope" checked={deleteScope === scope} onChange={() => setDeleteScope(scope)}/>{scope === 'single' ? (deleteTarget.type === 'medication' ? 'Solo esta dosis' : 'Solo este evento') : scope === 'future' ? 'Esta y las siguientes' : deleteTarget.type === 'medication' ? 'Todo el tratamiento' : 'Toda la serie'}</label>)}</fieldset> : <p>Se eliminará el registro completo y sus recordatorios asociados.</p>}
          {deleteScope === 'all' && <p className="text-red-600">Se eliminará también el historial asociado al registro.</p>}
          {deleteError && <p role="alert" className="text-red-600">{deleteError}</p>}
          <div className="flex justify-end gap-3"><button className="p-3 border rounded-xl" onClick={() => setDeleteTarget(null)}>Cancelar</button><button className="p-3 bg-red-700 text-white rounded-xl" onClick={confirmDelete}>Eliminar</button></div>
        </div></div>}
      {undoDelete && !modalOpen && !deleteTarget && <div role="status" className="fixed bottom-20 md:bottom-4 left-4 z-[90] bg-slate-900 text-white rounded-xl p-3 flex gap-3 items-center shadow-lg"><span>Registro eliminado</span><button className="underline" onClick={() => {try {undoDelete(); setUndoDelete(null); setSaveNotice('Eliminación deshecha.');} catch(e) {setSaveNotice(String(e)); setUndoDelete(null);}}}>Deshacer</button><button aria-label="Cerrar" onClick={() => setUndoDelete(null)}>×</button></div>}
      {!modalOpen && <ActiveAlertBanner
        alerts={scheduler.activeAlerts}
        snoozeMinutes={storage.settings.snoozeMinutes}
        onConfirm={scheduler.confirmAlert}
        onSnooze={scheduler.snoozeAlert}
        onDismiss={scheduler.dismissAlert}
      />}

      <OfflineIndicator />
    </div>
  );
}
