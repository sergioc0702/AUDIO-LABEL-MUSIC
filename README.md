# Mi Música (Android)

Reproductor de música local hecho con React Native y TypeScript, con audio y biblioteca nativos en Kotlin. Funciona con
los archivos del teléfono, sin cuenta y sin internet. La biblioteca sale de
`MediaStore`; las etiquetas leídas se guardan en Room y cada archivo solo se
vuelve a abrir si cambia.

[Descargas oficiales en GitHub](https://github.com/sergioc0702/AUDIO-LABEL-MUSIC/releases) · [Arquitectura](docs/architecture.md) · [Proceso de releases](docs/releases.md) · [Historial de cambios](CHANGELOG.md)

## Funciones

- **Inicio:** accesos a favoritas, más escuchadas, recientes, añadidas y listas,
  mezcla de toda la biblioteca, y filas de recientes, listas, álbumes y artistas.
- **Estadísticas:** historial, tiempo de escucha y artistas/canciones frecuentes
  según los datos registrados localmente. Las listas inteligentes se calculan
  con el historial disponible y distinguen entre canciones nunca reproducidas
  y canciones sin registro reciente.
- **Listas inteligentes:** olvidadas, descubrimientos recientes, favoritas
  frecuentes, sin registro, en bucle y más de tus artistas.
- **Buscar:** resultados agrupados en canciones, artistas, álbumes y listas, sin
  distinguir acentos. Sin texto, muestra los géneros disponibles.
- **Biblioteca:** canciones, álbumes, artistas, listas y carpetas, con orden por
  nombre o por fecha de incorporación.
- **Reproductor:** cola editable con arrastre y deshacer, mezcla que conserva la
  canción actual y permite recuperar el orden, repetición, velocidad de 0,75× a
  2× y ecualizador de cinco bandas con perfiles. Se abre deslizando hacia arriba
  el mini-reproductor, se cierra deslizando hacia abajo y la carátula cambia de
  canción al deslizarla a los lados. La cola se abre a pantalla completa desde el bloque A continuación, desde Biblioteca o manteniendo pulsado el mini-reproductor. Velocidad, ecualizador y temporizador están en Ajustes.
- **Volumen parejo:** la app mide cada canción la primera vez que entra en la
  cola y baja las más fuertes para que todas suenen a un nivel parecido. Solo
  baja el volumen, nunca lo sube. Se apaga en Ajustes.
- **Fundido entre canciones:** el final de una canción se mezcla con el inicio
  de la siguiente, de 2 a 12 segundos. No se aplica al saltar de canción a mano.
- **Selección múltiple:** al mantener presionada una canción se pueden marcar
  varias y enviarlas a la cola, a una lista o a favoritas, o eliminarlas.
- **Audios largos:** los de más de 20 minutos continúan donde se dejaron, y la
  hoja de Velocidad tiene botones para saltar 10 segundos.
- **Temas y paletas de colores:** en Ajustes se elige el diseño Estándar o uno de
  once temas: Kawaii, Brutalista, Terminal, Tornamesa, Mixtape, Pixel,
  Vaporwave, Nave espacial, Constelación, Cyberpunk y Terror.
  Cada tema tiene su propio reproductor animado, sus fuentes, su inicio,
  sus pestañas, su mini-reproductor y sus paletas de colores (85 en total); la paleta colorea
  toda la app. Los diseños y paletas se resuelven por separado; las escenas
  reducen o detienen su movimiento fuera del reproductor visible, en pausa
  o cuando se usa movimiento reducido, según la escena.
- **Preferencias del reproductor:** personalización de su apariencia,
  portadas y controles; las preferencias se guardan en el dispositivo.
- **Letras sincronizadas:** al tocar la portada o escena del reproductor, se muestran las letras integradas. La app busca gratis la letra de la
  canción en LRCLIB (lrclib.net) y la guarda para usarla sin internet. Si trae
  tiempos, avanza con la música y tocar una línea salta a esa parte; también se
  puede importar un archivo LRC. Solo se envían el título, el artista, el álbum
  y la duración.
- **La sesión se recuerda:** al reabrir la app vuelven la cola, la canción, la
  posición, la mezcla y la repetición, sin que empiece a sonar sola.
- **Temporizador:** 15 a 90 minutos o al terminar la canción. Funciona en segundo
  plano porque vive en el servicio de reproducción.
- **Menú de cada canción:** reproducir a continuación, añadir a la cola o a una
  lista, favoritas, ir al álbum o al artista, compartir, editar los datos, usar
  como tono de llamada y eliminar del dispositivo. Editar los datos cambia cómo
  se ve la canción en la app; el archivo no se modifica.
- **Copia de seguridad:** guarda favoritas y listas en un archivo y las restaura en
  este u otro teléfono, buscando las canciones por título y artista. Restaurar
  añade lo guardado, sin borrar nada.
- **Biblioteca limpia:** solo muestra lo que Android marca como música, y en Ajustes
  se pueden ocultar los audios de menos de 30 segundos y las carpetas que no
  tienen música.
- **Listas:** crear, renombrar, eliminar, reordenar y guardar la cola como lista.
- Reproducción en segundo plano, notificación, botones de audífonos y paso sin
  silencios entre canciones.

## Ejecutar

1. Instala Node.js 22.11 o posterior, Android Studio, el SDK y un JDK compatible.
2. Conecta un teléfono con depuración USB o abre un emulador.
3. Ejecuta `npm install`, luego `npm start` y, en otra terminal, `npm run android`.

## Generar el APK

Para una compilación personal con la clave de depuración que acompaña al proyecto:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\build-apk.ps1 -UseDebugSigningForPersonalRelease
```

El resultado queda en `artifacts/apk/current/MiMusica.apk`. Los APK generados
se excluyen de Git. La clave de depuración del repositorio es pública y **no
debe utilizarse para distribuir versiones oficiales**.

Para compilar con una identidad de firma propia, define las variables
`MYMUSICAPP_RELEASE_STORE_FILE` (ruta absoluta), `MYMUSICAPP_RELEASE_STORE_PASSWORD`,
`MYMUSICAPP_RELEASE_KEY_ALIAS` y `MYMUSICAPP_RELEASE_KEY_PASSWORD`. Ejecuta
`npm run build:apk`. Guarda la clave y sus contraseñas fuera del repositorio.

## Actualizaciones desde la app

El canal oficial de GitHub comprueba si existe una actualización una vez al
día al abrir o volver a la app. En **Ajustes → Actualizaciones** puedes buscar
manualmente, activar/desactivar la comprobación automática y descargar una
versión disponible. La app valida el SHA-256, el paquete Android, su
`versionCode` y el certificado de firma oficial antes de abrir el instalador.
Android requiere que el usuario autorice la instalación: no se instala nada
en silencio. Las descargas son manuales, cancelables y no se ejecutan con un
servicio permanente. No se envían datos de música, historial ni cuenta.

Para una distribución distinta de GitHub, el actualizador y su permiso se
pueden excluir al compilar con `-PgithubUpdatesEnabled=false`.

## Publicación automática de versiones

La fuente de verdad es `version.json`. Para preparar una actualización:

```powershell
node scripts/version.cjs prepare 1.0.1
```

El comando valida la versión y aumenta el `versionCode`, sin crear commits
ni etiquetas. Toda publicación es deliberada: GitHub Actions publicará
el APK firmado y sus sumas SHA-256 cuando se lance una etiqueta de versión
(`vX.Y.Z` que coincida con el archivo) o un commit exacto
`Release vX.Y.Z` en `main`. Un push común solo comprueba el código.

Consulta [la guía de releases y firma](docs/releases.md) antes de la primera
publicación. Una instalación de pruebas firmada con la clave pública no se
puede actualizar directamente con una clave oficial nueva: hay que preparar
la migración de datos por separado. No se publica nada si falta la firma segura.

## Organización del código

- `App.tsx`: estructura general: pantallas, mini-reproductor, pestañas y hojas.
- `src/state/AppContext.tsx`: navegación y estado compartido.
- `src/screens/`: pantallas agrupadas en `home/`, `library/`, `search/`,
  `settings/` y `listening/`.
- `src/navigation/TabBar.tsx`: la barra de pestañas.
- `src/player/`: reproductor común, separado en `window/`, `controls/`,
  `dialogs/`, `appearance/`, `sheets/` y `kit/`.
- `src/features/`: estadísticas, preferencias del reproductor y listas inteligentes.
- `src/theme/`: el motor de temas: los tipos (`types.ts`), los ayudantes de
  diseño (`design.ts`) y `useColors` / `createStyles` (`theme.ts`).
- `src/themes/`: un tema por carpeta. Cada una tiene `theme.ts` (nombre, diseño y
  sus paletas), su reproductor y sus ayudantes. `src/themes/catalog.ts` decide
  qué temas hay y en qué orden. Cómo añadir uno: ver `AGENTS.md`.
- `src/ui/`: componentes reutilizables.
- `src/state/`: lo que la app sabe y hace, sin interfaz. `useMusicController`
  une las piezas de `src/state/music/` (biblioteca, listas, historial, sonido,
  archivos y selección) y maneja la cola y la reproducción.
- `src/domain/`: las reglas de la música, puras y con tests (copia de
  seguridad, carpetas, listas M3U, letras, mezcla, orden y datos corregidos).
- `src/services/playback/`: lo que corre aunque la app esté cerrada (el
  servicio de reproducción, la sesión guardada y el temporizador).
- `src/native/` y `android/app/`: el módulo nativo (`library/`), la base de
  datos Room (`data/`), el widget (`widget/`) y Android Auto (`auto/`).
- `android/kotlin-audio/`: copia local de KotlinAudio (licencia Apache 2.0, en su
  carpeta) con el ecualizador por software y correcciones de la cola.

- `__tests__/`: pruebas agrupadas por dominio, servicios, reproductor, temas,
  interfaz, funciones e integración.
- `artifacts/apk/`: instaladores locales, separados entre actuales y archivados.

Consulta [la arquitectura del proyecto](docs/architecture.md) para ubicar cada
responsabilidad y las reglas para agregar archivos.

## Comprobaciones

```bash
node --test scripts/version.test.cjs
npx tsc --noEmit
npx eslint App.tsx src __tests__ --ext .ts,.tsx
npx jest --silent --runInBand
```

La integración continua también ejecuta las pruebas de Kotlin de
`:app` y `:kotlin-audio`. Las comprobaciones de código no sustituyen las
pruebas reales de rendimiento, batería y compatibilidad en el teléfono.
