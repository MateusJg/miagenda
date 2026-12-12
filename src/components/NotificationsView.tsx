import React, { useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Download,
  HardDrive,
  ShieldCheck,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { NotificationPermissionState } from '../hooks/useNotificationScheduler';
import {
  AppSettings,
  NotificationLogItem,
  ReminderOffset,
} from '../types/agenda';
import { DeviceStorageInfo } from '../utils/localDb';

interface NotificationsViewProps {
  permission: NotificationPermissionState;
  swReady: boolean;
  settings: AppSettings;
  storageInfo: DeviceStorageInfo;
  notificationLogs: NotificationLogItem[];
  onUpdateSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  onSendTestNotification: () => Promise<NotificationPermissionState>;
  onRequestPersistence: () => Promise<boolean>;
  onClearLogs: () => void;
  onExportBackup: () => string;
  onImportBackup: (json: string) => boolean;
}

function formatBytesES(bytes: number | null): string {
  if (bytes === null) return 'Disponible';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  permission,
  swReady,
  settings,
  storageInfo,
  notificationLogs,
  onUpdateSettings,
  onSendTestNotification,
  onRequestPersistence,
  onClearLogs,
  onExportBackup,
  onImportBackup,
}) => {
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleTestPush = async () => {
    const result = await onSendTestNotification();
    if (result === 'granted') {
      setFeedbackMsg(
        'Alerta local generada. Comprueba si aparece también en el sistema.'
      );
    } else if (result === 'denied') {
      setFeedbackMsg(
        'El navegador tiene bloqueadas las notificaciones del sistema, pero la alerta visual dentro de MiAgenda se ha activado.'
      );
    } else {
      setFeedbackMsg(
        'Se mostró la alerta de prueba en pantalla.'
      );
    }
  };

  const handleEnablePersistence = async () => {
    const granted = await onRequestPersistence();
    if (granted) {
      setFeedbackMsg(
        'Almacenamiento persistente activado: el teléfono protegerá tus datos locales frente a limpiezas automáticas.'
      );
    } else {
      setFeedbackMsg(
        'Para protección total en iPhone o Android, instala MiAgenda en la pantalla de inicio desde el menú de tu navegador.'
      );
    }
  };

  const handleExport = async () => {
    const data = onExportBackup();
    const fileName = `miagenda-respaldo-${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
    const blob = new Blob([data], { type: 'application/json' });

    // Use native mobile share sheet when supported (iOS Safari / Android Chrome)
    try {
      const file = new File([blob], fileName, { type: 'application/json' });
      const navWithShare = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };
      if (
        typeof navigator.share === 'function' &&
        typeof navWithShare.canShare === 'function' &&
        navWithShare.canShare({ files: [file] })
      ) {
        await navigator.share({
          files: [file],
          title: 'Respaldo de MiAgenda',
        });
        setFeedbackMsg('Archivo de respaldo listo para guardar en tu teléfono.');
        return;
      }
    } catch {
      // User cancelled share or share failed -> fallback to direct download
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
    setFeedbackMsg('Copia de seguridad guardada en el dispositivo.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const ok = onImportBackup(text);
    setFeedbackMsg(
      ok
        ? 'Respaldo importado y guardado localmente en tu dispositivo.'
        : 'El archivo seleccionado no es un respaldo válido de MiAgenda.'
    );
    e.target.value = '';
  };

  const permissionLabel =
    permission === 'granted'
      ? 'Notificaciones locales activas'
      : permission === 'denied'
      ? 'Notificaciones bloqueadas en el navegador'
      : permission === 'unsupported'
      ? 'Navegador sin soporte de notificaciones del sistema'
      : 'Permiso pendiente de activación';

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
          Avisos locales y almacenamiento local
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
          Centro de notificaciones y ajustes
        </h1>
      </div>

      {feedbackMsg && (
        <div
          role="status"
          className="rounded-xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 px-4 py-3 text-sm text-teal-900 dark:text-teal-100"
        >
          {feedbackMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <p className="text-sm text-amber-700 dark:text-amber-300">Los recordatorios requieren que la agenda esté abierta y activa. No sustituyen una alarma médica independiente.</p>
        {/* Push Permission & Test */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-6 space-y-5">
          <div className="flex items-start gap-3.5">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                permission === 'granted'
                  ? 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300'
                  : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
              }`}
            >
              {permission === 'granted' ? (
                <BellRing className="w-5 h-5" />
              ) : permission === 'denied' ? (
                <BellOff className="w-5 h-5" />
              ) : (
                <Bell className="w-5 h-5" />
              )}
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                {permissionLabel}
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {swReady
                  ? 'Service Worker activo y listo para mostrar recordatorios interactivos con acciones rápidas («Confirmar» y «Posponer»).'
                  : 'Las alertas se mostrarán dentro de la aplicación y en tu navegador al conceder permiso.'}
              </p>
            </div>
          </div>

          {permission === 'denied' && (
            <p className="text-xs text-amber-700 dark:text-amber-400 leading-relaxed">
              Para recibir avisos del sistema, abre la configuración del sitio junto a la barra de direcciones y cambia «Notificaciones» a «Permitir».
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {permission === 'default' && <p className="text-xs text-slate-500">Activa los avisos desde la barra superior.</p>}

            <button
              type="button"
              onClick={() => {
                void handleTestPush();
              }}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium transition-colors"
            >
              <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <span>Probar notificación local</span>
            </button>
          </div>
        </section>

        {/* Preferences & PWA */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-6 space-y-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Preferencias y aplicación PWA
          </h2>

          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  Sonido en recordatorios
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Reproduce un tono suave al dispararse un aviso
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    soundEnabled: !prev.soundEnabled,
                  }))
                }
                className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors ${
                  settings.soundEnabled
                    ? 'bg-teal-700 border-teal-700 text-white'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {settings.soundEnabled ? (
                  <>
                    <Volume2 className="w-4 h-4" />
                    <span>Activado</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="w-4 h-4" />
                    <span>Silenciado</span>
                  </>
                )}
              </button>
            </div>



            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Aviso predeterminado
                </label>
                <select
                  value={settings.defaultReminderMinutes}
                  onChange={(e) =>
                    onUpdateSettings((prev) => ({
                      ...prev,
                      defaultReminderMinutes: Number(
                        e.target.value
                      ) as ReminderOffset,
                    }))
                  }
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
                >
                  <option value={0}>A la hora exacta</option>
                  <option value={5}>5 min antes</option>
                  <option value={10}>10 min antes</option>
                  <option value={15}>15 min antes</option>
                  <option value={30}>30 min antes</option>
                  <option value={60}>1 hora antes</option>
                  <option value={1440}>1 día antes</option><option value={4320}>3 días antes</option><option value={10080}>1 semana antes</option><option value={43200}>1 mes antes (30 días)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Posponer por defecto
                </label>
                <select
                  value={settings.snoozeMinutes}
                  onChange={(e) =>
                    onUpdateSettings((prev) => ({
                      ...prev,
                      snoozeMinutes: Number(e.target.value),
                    }))
                  }
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
                >
                  <option value={5}>5 minutos</option>
                  <option value={10}>10 minutos</option>
                  <option value={15}>15 minutos</option>
                  <option value={30}>30 minutos</option>
                </select>
              </div>
            </div>

            <p className="text-xs text-slate-500">La instalación y el cambio de tema están disponibles en la barra superior. También puedes instalar MiAgenda desde el menú del navegador.</p>
          </div>
        </section>
      </div>

      {/* On-Device Phone Storage (iOS & Android) + Backup */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Almacenamiento local en el teléfono (iOS y Android)
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  {storageInfo.idbActive
                    ? 'Base local IndexedDB y respaldo inmediato activos'
                    : 'Almacenamiento local del navegador activo'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  Uso: {formatBytesES(storageInfo.usageBytes)}
                </span>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    storageInfo.persisted
                      ? 'text-teal-700 dark:text-teal-400 font-medium'
                      : 'text-slate-600 dark:text-slate-300'
                  }
                >
                  {storageInfo.persisted
                    ? 'Protección permanente activa'
                    : 'Almacenamiento estándar'}
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-2xl">
                Todos tus registros se guardan directamente en tu dispositivo sin depender de internet. En iPhone/iPad (Safari) y Android (Chrome), instalar MiAgenda en la pantalla de inicio evita que el sistema borre los datos locales tras periodos sin abrirla.
              </p>
            </div>
          </div>

          {storageInfo.supportedPersist && !storageInfo.persisted && (
            <button
              type="button"
              onClick={() => {
                void handleEnablePersistence();
              }}
              className="self-start min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs sm:text-sm font-medium hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Proteger almacenamiento</span>
            </button>
          )}
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Guarda una copia en Archivos, iCloud o Descargas de tu celular, o restaura un respaldo previo.
          </p>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                void handleExport();
              }}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Guardar respaldo (.json)</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <Upload className="w-4 h-4" />
              <span>Importar respaldo</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>
        </div>
      </section>

      {/* Notification History */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Historial de avisos recientes
          </h2>
          {notificationLogs.length > 0 && (
            <button
              type="button"
              onClick={onClearLogs}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-500 hover:text-red-600 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Limpiar</span>
            </button>
          )}
        </div>

        {notificationLogs.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            Los avisos locales y recordatorios que se activen aparecerán registrados aquí.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {notificationLogs.map((log) => (
              <li
                key={log.id}
                className="px-6 py-3.5 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                    {log.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {log.body}
                  </p>
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular shrink-0">
                  {new Date(log.firedAt).toLocaleTimeString('en-US', {
                    hour: '2-digit',
                    minute: '2-digit', hour12: true,
                  })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
