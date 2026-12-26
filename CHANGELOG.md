# Historial de cambios

## 1.0.0 — primera versión oficial

### Nuevas funciones y mejoras

- Estadísticas locales de escucha y listas inteligentes basadas en biblioteca,
  favoritas y registro de reproducciones.
- Búsqueda e índice de canciones, mejora de copias de seguridad y exportación
  de copias de archivos desde el módulo nativo.
- Doce temas con seis paletas cada uno, revisión de títulos, carátulas,
  distribución, progreso y controles en los reproductores.
- Ajustes de apariencia del reproductor y preferencias persistentes.
- Reducción de animaciones y actualizaciones innecesarias fuera de la vista
  activa; no se declaran cifras de autonomía sin pruebas desconectadas del USB.

### Arquitectura y distribución

- Pantallas, reproductor, servicios y pruebas organizados por responsabilidad.
- Eliminación de cuatro temas retirados y de recursos tipográficos no usados.
- Limpieza de APK históricos y cachés, conservando el instalador actual.
- Fuente única de versión, flujo de verificación y release firmado, y
  documentación para colaboradores y futuras versiones oficiales.
- Actualizador integrado: comprobación automática al volver a primer plano,
  aviso, descarga cancelable, verificación de versión, integridad y firma,
  e instalador de Android con confirmación del usuario.

Las comprobaciones de cada release se ejecutan automáticamente antes de publicar. El instalador oficial no puede actualizar directamente una instalación de pruebas firmada con otra clave.
