# Arquitectura de Mi Música (Android)

Mi Música combina React Native y TypeScript con módulos Kotlin para Android. La raíz
contiene únicamente puntos de entrada, configuración y carpetas con responsabilidades
claras. La reorganización no cambia las funciones, dependencias ni el motor de audio.

## Estructura

```text
App.tsx                      composición y puntos de entrada de UI
index.js                     registro de aplicación y de servicio
version.json                 versión Android y contador de actualización
src/
  domain/                    reglas puras, sin UI ni Android
  services/
    playback/                servicio, sesión, temporizador y reproducción
  state/
    music/                   biblioteca, historial, listas, archivos y sonido
  native/                    puente JavaScript hacia Kotlin
  features/                  funciones autocontenidas
    listeningStats/
    playerPreferences/
    smartPlaylists/
    updates/                   aviso, preferencias y pantalla de actualizaciones
  screens/
    home/
    library/
    search/
    settings/
    listening/
  navigation/                navegación y pestañas
  player/
    window/                  contenedor, ventana, mini y selector de reproductor
    controls/                progreso, seek, cola y botones
    dialogs/                 menús, diálogo de listas y estilos
    appearance/              fondo, movimiento, configuración visual
    sheets/                  paneles de funciones
    kit/                     API, ArtworkLyrics, UpNext y animaciones compartidas por los temas
  theme/                     contrato, estilos, movimiento y motor de temas
  themes/                    catálogo + 12 carpetas independientes
  ui/                        componentes de interfaz reutilizables
  hooks/                     hooks comunes
  types/                     contratos de datos
  utils/                     formateadores pequeños
android/
  app/                       integración React Native, biblioteca, datos, widget y actualizador
  kotlin-audio/              motor KotlinAudio y procesamiento de audio
__tests__/
  domain/                    reglas de música
  services/                  reproducción, letras y temporización
  player/                    apariencia, movimiento y escenas
  themes/                    catálogo, contraste y escenas
  ui/                        componentes y accesibilidad
  features/                  pruebas de cada función
  integration/               composición y flujos de aplicación
scripts/                     compilación, medición y control de versiones
.github/workflows/            comprobaciones y publicación de versiones
docs/                        documentación y evidencias de trabajo local
artifacts/
  apk/
    current/                 versión refinada actual y compilaciones recientes
    archive/                 APK históricos opcionales; no se versionan
```

## Límites de responsabilidad

- Los módulos de dominio no deben depender de las pantallas ni del reproductor visual.
- Las pantallas usan el estado compartido y los servicios; no duplican el motor.
- Un tema nuevo implementa su propia carpeta en `src/themes/`, se registra en
  `catalog.ts` y reutiliza `player/kit/`. Paletas y diseño se mantienen separados
  de la lógica de reproducción; las animaciones se detienen cuando no son necesarias.
- Los componentes visuales compartidos se ubican en `ui/` o en la subcarpeta
  correspondiente de `player/`, según su alcance.
- Cada función con lógica y pantalla propias va en `features/`; no se mezclan
  archivos específicos de esa función con los componentes genéricos.
- Las pruebas reflejan la responsabilidad que validan. Los flujos que combinan
  múltiples componentes y servicios pertenecen a `integration/`.
- Android conserva la estructura Gradle y el paquete Kotlin nativo. No se mueven
  configuraciones, recursos, dependencias, firma ni herramientas imprescindibles.
- Compilaciones, cachés, instaladores y evidencias locales no se incorporan a Git.
  El archivo de arquitectura sí se versiona; las demás evidencias locales en
  `docs/` se conservan, sin publicarlas automáticamente.


## Reproductores integrados y mantenimiento en segundo plano

- Los 12 reproductores conservan su identidad y comparten 85 paletas. `IntegratedPlayer.tsx` integra las letras sobre la portada o la escena y muestra el siguiente audio. La cola se presenta a pantalla completa desde el reproductor, Biblioteca o el mini-reproductor (pulsación larga).
- La velocidad, el ecualizador y el temporizador siguen disponibles en Ajustes; se conserva el servicio de reproducción y la lógica de la cola.
- El servicio mantiene los eventos de progreso de cinco segundos para el temporizador, pero agrupa los guardados de progreso normal cada 30 segundos. Al pausar y cambiar de pista se guarda la información necesaria; los saltos se detectan sin esperar el intervalo.
- Las actualizaciones periódicas del widget solo se solicitan cuando la pantalla está interactiva. Los cambios de reproducción mantienen sus actualizaciones; las consultas de biblioteca e historial se evitan en segundo plano y se reanudan al volver a la app.
- Se optimizó el procesador PCM del ecualizador de cinco bandas sin cambiar sus muestras de salida en las pruebas de regresión.
- Antes de publicar una nueva versión se debe validar visualmente la compilación firmada en un dispositivo real. El APK de pruebas y los prototipos HTML no forman parte de los archivos de entrega de Git.
## Verificación

Desde la raíz: `npx tsc --noEmit`, `npx eslint App.tsx src __tests__ --ext
.ts,.tsx` y `npx jest --silent --runInBand`. Para Android, usa los comandos Gradle
en [AGENTS.md](../AGENTS.md). El script `scripts/build-apk.ps1` deposita el APK
personal en `artifacts/apk/current/MiMusica.apk`.

Antes de cambiar rutas, actualiza importaciones y documentación; no cambies
comportamiento como parte de una reorganización puramente estructural.

## Estado de la reorganización (26 de diciembre de 2026)

- 51 archivos TypeScript/JavaScript movidos, 245 referencias de importación
  actualizadas; se corrigieron dos rutas de archivos de prueba basadas en
  `__dirname`.
- 26 suites Jest, 293 pruebas aprobadas; 32 pruebas Kotlin sin errores.
- TypeScript y ESLint sin errores, compilación Gradle release correcta.
- El APK rehecho coincide byte a byte con el refinado anterior:
  `8F52DCDEB4FA33E0B9BB923171DAB4430B9777F9CF55A4D34F0AA7E249676399`.
- El APK refinado está en `artifacts/apk/current/MiMusica-12-temas-refinado.apk`
  y los ocho instaladores históricos fueron eliminados a petición de Sergio.
- Se eliminaron 4.234 archivos regenerables (1,49 GiB de tamaño lógico)
  conservando el APK actual, todo el código y las dependencias instaladas.
- La reorganización forma parte de los cambios preparados para la versión 1.0.0.

## Versiones y distribución

[Guía de releases](releases.md). Gradle lee `version.json`; las etiquetas de
Git deben coincidir con la versión declarada. El actualizador directo de GitHub vive en el módulo nativo `updates/`; la interfaz en `features/updates/`. El permiso de instalación y el proveedor de APK se añaden solo en la variante release del canal GitHub. El archivo de firma se almacena
fuera de Git; el flujo de release oficial rechaza el certificado público de
depuración. Ni la compilación ni la limpieza eliminan una identidad de firma
existente. Los APK distribuibles no se versionan dentro del código fuente.
