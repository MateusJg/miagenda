# MiAgenda

**Versión 1.1.1** · Agenda personal instalable en español para citas, medicamentos y eventos.

[Abre MiAgenda en GitHub Pages](https://mateusjg.github.io/miagenda/). No requiere una cuenta ni un servidor de aplicación.

## Uso

- En **Programar**, elige el tipo de registro. Para medicamentos, utiliza la pauta indicada por tu profesional. Puedes programar horas fijas o intervalos y registrar cada toma.
- En **Hoy**, elige **Día**, **Semana**, **Mes**, **Año** o **Todas las fechas**. El filtro **Todos** muestra todos los tipos de registro del período elegido; los filtros de estado y búsqueda se aplican por separado.
- En **Hoy** y **Calendario**, puedes desplegar el mes y volver a la semana con **Minimizar · Semana**. Puedes seleccionar una fecha para consultar sus actividades.
- **Todas las fechas** muestra desde la primera fecha registrada hasta la más tardía entre hoy, la fecha seleccionada y las fechas registradas. Las recurrencias indefinidas no se expanden infinitamente.
- En **Avisos** puedes probar una notificación local y exportar o importar respaldos JSON. También puedes posponer o confirmar los avisos desde la agenda.
- La versión 1.1.1 verifica el guardado antes de cerrar el formulario y oculta las alertas mientras editas. Si guardas desde **Hoy**, el período se mantiene y la selección salta a la fecha del registro.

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
