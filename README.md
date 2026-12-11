# MiAgenda

**Versión 1.0.6** | Agenda personal PWA en español.

[Abrir MiAgenda en GitHub Pages](https://mateusjg.github.io/miagenda/).

Gestiona citas, medicamentos, eventos, calendario y recordatorios locales desde un navegador o una aplicación instalada. No requiere cuenta, servidor de aplicación, API de Gemini ni base de datos remota.

## Funcionalidades

- Vista diaria y calendario mensual.
- Citas con fecha, hora, duración, lugar y especialista.
- Medicamentos con horarios fijos o intervalos, días de la semana, inicio y fin del tratamiento y registro de tomas.
- Eventos de día completo, prioridad y repetición anual.
- Alertas visuales, sonido, notificaciones locales y posposición.
- Tema claro/oscuro, instalación PWA y funcionamiento sin conexión después de cargar los recursos.
- Persistencia en LocalStorage e IndexedDB y exportación/importación JSON.

## Requisitos e instalación

Node.js 22.12 o superior (recomendado Node 22 LTS actualizado), npm y navegador moderno. Desde CMD, PowerShell o terminal, descomprime el ZIP y entra en la carpeta del proyecto:

```sh
npm ci
npm run dev
```

Abre http://localhost:3000. No necesitas configurar variables de entorno. La primera instalación requiere Internet. El repositorio incluye `package-lock.json`; usa `npm ci` para instalar las versiones verificadas.

## Compilación y despliegue

```sh
npm run lint
npm test
npm run build
npm run preview
```

La compilación normal genera `dist/` para alojar en la raíz de un dominio. Para actualizar GitHub Pages, ejecuta `npm run build:pages` y sube la carpeta `docs/` actualizada a `main`. Pages sirve esa carpeta bajo `/miagenda/`. No se incluye backend ni servicio push remoto.

## Instalación móvil

- Android: abre la URL HTTPS en Chrome y elige Instalar aplicación o Añadir a pantalla de inicio.
- iOS: abre la URL en Safari, Compartir > Añadir a pantalla de inicio. La disponibilidad de notificaciones depende de la versión del sistema y permisos.
- Windows: Chrome o Edge permiten instalar desde el menú del navegador cuando se cumplen los requisitos PWA.

## Uso y límites de recordatorios

En Programar, elige cita, medicamento o evento. Para medicamentos, configura la pauta indicada por tu profesional. Los intervalos se calculan desde la fecha y hora inicial y continúan después de medianoche; el filtro de días excluye los días no seleccionados. Los horarios usan la hora local del dispositivo. Confirma o pospón las alertas desde la agenda. En Avisos puedes solicitar permiso y probar la alerta local.

**Importante:** el planificador se ejecuta en la página cada 10 segundos y al recuperar el foco; solo recupera recordatorios ordinarios de los últimos 20 minutos. No hay servidor Web Push ni programación nativa de alarmas. Si se cierra la aplicación, el sistema suspende la página o restringe la actividad en segundo plano, los avisos pueden no llegar. No utilices esta aplicación como único mecanismo para recordar medicamentos críticos. Las notificaciones del sistema no prueban que exista entrega en segundo plano. El sonido depende de las políticas de reproducción del navegador.

## Datos y copias de seguridad

El sitio publica solamente la aplicación; no sube tu agenda ni sincroniza registros. Al pasar de localhost a GitHub Pages, exporta una copia JSON desde Avisos en la versión anterior e impórtala en la nueva. No subas el JSON al repositorio. El almacenamiento del navegador se comparte entre páginas del mismo dominio: usa la edición local en un perfil de confianza para información sensible.

Los datos se almacenan por origen (protocolo, dominio y puerto) y perfil del navegador. Se conservan los identificadores históricos `claria_*` para facilitar la actualización en el mismo origen. La primera ejecución comienza sin registros. Al actualizar se eliminan los cinco identificadores originales de demostración; los registros con otros identificadores se conservan. No existe sincronización entre dispositivos. La persistencia solicitada al navegador no garantiza que los datos nunca se borren. Exporta copias periódicamente desde Avisos; contienen información personal sin cifrar, guárdalas de forma segura. La importación valida la estructura versión 1 antes de reemplazar citas, medicamentos, eventos, tomas y ajustes; reinicia avisos pendientes e historial. Exporta antes de importar o actualizar. No se garantiza uso simultáneo en varias pestañas.

## Estructura

```text
src/
  components/       Vistas, formularios y alertas
  hooks/            Persistencia, instalación PWA y planificador
  types/            Tipos de dominio
  utils/            Fechas, validación JSON, sonido e IndexedDB
  data/             Agenda vacía y ajustes iniciales
public/             Iconos y manejador de notificaciones
tests/             Pruebas unitarias (Node.js)
vite.config.ts      Configuración de compilación y PWA
```

## Cambios 1.0.1

- Corrección de intervalos de medicamentos al cruzar medianoche.
- Bloqueo de edición y planificación hasta finalizar la recuperación inicial.
- Manejo de acceso restringido a LocalStorage y transacciones IndexedDB abortadas.
- Validación de respaldos antes de modificar datos.
- Control de alertas duplicadas en una sesión y aislamiento de pruebas.
- Consulta de Service Worker sin esperar indefinidamente su activación al enviar avisos.
- Confirmación y posposición desde la aplicación, en vez de acciones del sistema que podrían perderse al cerrarla.
- Eliminación de dependencias de servidor e IA sin uso, ajuste de versiones de herramientas y limpieza multiplataforma.
- Documentación y mensajes de interfaz acordes con las limitaciones de notificaciones locales.

## Estado de verificación

Cinco pruebas unitarias aprobadas en Node 22.16.0 y sintaxis del Service Worker comprobada. No se pudo completar la instalación de dependencias en el entorno de revisión; por tanto, compilación Vite, comprobación integral TypeScript, instalación PWA y pruebas reales en navegadores y teléfonos quedan pendientes. Las versiones de dependencias se ajustaron a familias compatibles previstas, pero requieren instalación y verificación. No se ha realizado auditoría de vulnerabilidades de dependencias.

## Cambios 1.0.2 y solución de pantalla en blanco

- Nombre visible unificado como MiAgenda; se conservan las claves históricas de almacenamiento.
- Registro PWA independiente del renderizado y desactivado en desarrollo.
- Mensaje inicial y límite de errores de React con diagnóstico en consola.

Si actualizas desde una versión anterior, detén Vite, ejecuta `npm install` y `npm run dev`, y abre http://localhost:3000 (no abras index.html directamente). En Edge/Chrome, F12 > Application > Service Workers > Unregister para el origen de MiAgenda, y recarga con Ctrl+F5. No uses Clear site data: eliminaría los registros locales. Si persiste, copia el primer error rojo de Console y la salida de Vite. Para probar la PWA usa `npm run build` y `npm run preview`.

La causa exacta de la pantalla en blanco no está confirmada sin la consola del navegador. La compilación y prueba visual siguen pendientes por falta de dependencias instaladas.

## Cambios 1.0.3

- Agenda inicialmente vacía, sin citas, medicamentos ni eventos de ejemplo.
- Selectores de hora, minutos y AM/PM independientes de la configuración regional de Windows. El almacenamiento sigue usando HH:mm de 24 horas.
- Lanzador `Iniciar_MiAgenda.cmd` para Windows 11: requiere Node.js (incluye npm), instala dependencias si faltan y arranca Vite.
- Se mantiene la configuración de despliegue en raíz; GitHub Pages en subcarpeta queda pendiente.
- Seis pruebas unitarias aprobadas; compilación y prueba visual pendientes.

## Cambios 1.0.4

- Calendario mensual desplegable desde Hoy, navegación y marcadores.
- Indicadores separados, cumplimiento (completadas / total), filtro de estado y eliminación confirmada. Las tomas omitidas no cuentan como completadas.
- Vite abre el navegador y busca un puerto libre desde 3000. Cada puerto tiene almacenamiento independiente; exporta una copia antes de cambiar de origen.
- Ejecuta `npm audit` y `npm audit fix` para revisar dependencias; no uses `--force` sin comprobar compatibilidad.

## Cambios 1.0.5

- Programar es el único acceso de creación: cita, medicamento o evento. Usa la fecha seleccionada. El menú se cierra al elegir, pulsar fuera o Escape.
- Eliminados accesos duplicados de Hoy, Calendario y Medicamentos.
- Activación de avisos, instalación PWA y cambio de tema centralizados en la barra superior; Notificaciones conserva prueba, preferencias y copias de seguridad.
- Se mantienen calendario mensual, filtros, edición, eliminación y almacenamiento local.
- Validación: pruebas unitarias y sintaxis; compilación completa y prueba visual requieren dependencias npm.

## Cambios 1.0.6

- El menú Programar determina el tipo de registro; se elimina el selector duplicado del formulario.
- Títulos específicos para crear y editar citas, medicamentos y eventos.
- Se conservan los campos, validaciones y almacenamiento existentes.
