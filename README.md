# MiAgenda

**Versión 1.1.4** · Agenda personal instalable en español para citas, medicamentos y eventos.

[Abre MiAgenda en GitHub Pages](https://mateusjg.github.io/miagenda/). No requiere una cuenta ni un servidor de aplicación.

## Uso

- En **Programar**, elige el tipo de registro. Para medicamentos, utiliza la pauta indicada por tu profesional. Puedes programar horas fijas o intervalos y registrar cada toma.
- En **Hoy**, elige **Día**, **Semana**, **Mes**, **Año** o **Todas las fechas**. El filtro **Todos** muestra todos los tipos de registro del período elegido; los filtros de estado y búsqueda se aplican por separado.
- En **Hoy** y **Calendario**, puedes desplegar el mes y volver a la semana con **Minimizar · Semana**. Puedes seleccionar una fecha para consultar sus actividades.
- **Todas las fechas** muestra desde la primera fecha registrada hasta la más tardía entre hoy, la fecha seleccionada y las fechas registradas. Las recurrencias indefinidas no se expanden infinitamente.
- En **Avisos** puedes probar una notificación local y exportar o importar respaldos JSON. También puedes posponer o confirmar los avisos desde la agenda.
- La versión 1.1.2 verifica el guardado antes de cerrar el formulario y oculta las alertas mientras editas. Si guardas desde **Hoy**, el período se mantiene y la selección salta a la fecha del registro.

## Novedades 1.1.4

- Al abrir **Hoy**, el período predeterminado es **Todas las fechas**; los filtros Día, Semana, Mes y Año siguen disponibles.
- La confirmación «Registro guardado correctamente» desaparece automáticamente después de 3 segundos; cada guardado reinicia el tiempo. El cierre manual sigue disponible. Los errores, recordatorios y la opción Deshacer no cambian.

## Novedades 1.1.3

- En **Hoy**, la papelera de una dosis muestra tres opciones: **Solo esta dosis** (predeterminada), **Esta y las siguientes** o **Todo el tratamiento**. Los eventos recurrentes tienen opciones equivalentes.
- En **Calendario**, abre una ocurrencia y pulsa **Eliminar**; en **Botiquín**, la edición del tratamiento permite eliminarlo completo.
- La eliminación individual conserva el resto del tratamiento, retira los avisos pospuestos asociados y excluye esa dosis de los indicadores. Las excepciones quedan en los respaldos JSON.
- **Deshacer** restaura la última eliminación durante la sesión si no hubo cambios posteriores al registro; no restaura avisos vencidos. Eliminar no equivale a omitir una toma ni modifica una prescripción médica.

## Novedades 1.1.2

- Duración estimada de la cita y opciones «Recordarme antes» de la cita, evento o toma, incluidos 3 días, 1 semana y 30 días.
- Eventos de todo el día: sin hora de evento, con hora de referencia configurable para calcular el aviso (09:00 por defecto).
- Repetición nunca, diaria, semanal, mensual o anual. Si un mes no tiene el día elegido, se omite esa ocurrencia; también el 29 de febrero en años no bisiestos.
- El cumplimiento de eventos recurrentes se registra por fecha. Se conservan eventos anuales anteriores y las claves de almacenamiento.

## Instalar

- **Android (Chrome):** abre la URL y elige **Instalar aplicación** o **Añadir a pantalla de inicio**.
- **iPhone/iPad (Safari):** abre la URL y elige **Compartir → Añadir a pantalla de inicio**.
- **Windows:** abre la URL en Edge o Chrome y usa el menú de instalación del navegador. Para iniciar la versión de desarrollo desde Windows también puedes usar `Iniciar_MiAgenda.cmd`.

## Desarrollo y publicación

Requisitos: Node.js 22.12 o posterior y npm.

```sh
npm ci
npm run dev
npm run lint
npm test
npm run build:pages
```

La versión de desarrollo abre en `http://localhost:3000` o en el siguiente puerto libre. `npm run build` genera `dist/` para servir desde la raíz de un sitio; `npm run build:pages` genera `docs/` para publicar desde `main` en GitHub Pages, bajo `/miagenda/`.

## Datos y recordatorios

Los registros se guardan en el navegador. No hay sincronización entre dispositivos, perfiles ni orígenes (protocolo, dominio y puerto). No borres los datos del sitio para actualizar. Si aún ves la versión anterior, cierra las ventanas de MiAgenda y vuelve a abrirla. Guarda por separado una copia JSON desde **Avisos**. El respaldo no está cifrado, puede contener datos personales y, al importarlo, reemplaza los registros de esa instalación. Otras páginas bajo el mismo origen pueden acceder al almacenamiento; para datos sensibles, utiliza una versión local en un perfil de confianza.

Sin conexión, la app requiere haber cargado los recursos antes. El planificador de avisos funciona mientras la página está activa; el sistema puede suspenderla al cerrar o dejar la app en segundo plano. No hay notificaciones push remotas ni alarmas nativas. No uses MiAgenda como único recordatorio para medicamentos críticos.
