# Releases de Mi Música Android

## Fuente de verdad

El archivo [version.json](../version.json) define los dos campos de Android:

- `name`: versión visible, formato estable `X.Y.Z`.
- `code`: entero positivo de Android que aumenta con cada nueva versión.

Gradle usa esos valores. El campo de versión del paquete npm es metadato de
desarrollo, no la versión instalada. El comando `node scripts/version.cjs prepare X.Y.Z`
valida que el nombre sea estrictamente mayor e incrementa el código una vez.
El comando no crea etiquetas, no modifica Git y no publica nada.

## Preparar y lanzar una nueva versión

1. Verifica cambios, actualiza [CHANGELOG.md](../CHANGELOG.md) y prepara la versión
   con el comando anterior (por ejemplo, `node scripts/version.cjs prepare 1.0.1`).
2. Ejecuta las pruebas y revisa la diferencia de código. Integra solo los cambios
   revisados en `main`.
3. Elige **uno** de los dos mecanismos de lanzamiento:
   - Crear el commit exacto `Release v1.0.1` en `main` y subirlo a GitHub.
   - Etiquetar el commit revisado, que debe estar en `main`:
     `git tag -a v1.0.1 -m "Mi Música 1.0.1"` y `git push origin v1.0.1`.
4. El flujo [Android release](../.github/workflows/release.yml) valida la
   coincidencia entre la etiqueta y `version.json`, el incremento de nombre
   y código frente a las etiquetas previas, compila y ejecuta las pruebas.
5. Verifica la ejecución de GitHub Actions y que se haya publicado un release
   con tres archivos: APK ARM (arm64-v8a y armeabi-v7a), `version.json` y
   `SHA256SUMS.txt`. Las publicaciones existentes nunca se sobrescriben.

Un commit ordinario activa Verify, no una publicación. El actualizador integrado consulta los releases de GitHub. Google Play no se publica automáticamente con este flujo. La publicación en Google Play
requiere su propio canal, AAB, identidad de firma y configuración de Play
Console.

## Firma oficial — requisito antes del primer release

El APK de pruebas instalado utiliza la clave de depuración incluida en el
repositorio. Esa clave es pública y **no es una identidad de firma segura
para distribución oficial**. La automatización no usa esa clave ni
recurre a ella si falta configuración.

Genera o selecciona una identidad de firma privada de tu propiedad. Mantén el
archivo de firma y su copia de seguridad fuera de Git, y protege sus
contraseñas. No compartas estos valores por mensajes ni los incluyas en logs.
No regeneres o sustituyas la identidad después de publicar: perderla puede
impedir que los usuarios existentes instalen sucesivas actualizaciones.

En Settings → Secrets and variables → Actions del repositorio, configura:

| Tipo | Nombre | Contenido |
|---|---|---|
| Secret | `ANDROID_RELEASE_KEYSTORE_BASE64` | Keystore privado PKCS#12 codificado en Base64 |
| Secret | `ANDROID_RELEASE_STORE_PASSWORD` | Contraseña del almacén |
| Secret | `ANDROID_RELEASE_KEY_ALIAS` | Alias de la clave |
| Secret | `ANDROID_RELEASE_KEY_PASSWORD` | Contraseña de la clave |
| Variable | `ANDROID_RELEASE_CERT_SHA256` | Huella SHA-256 del certificado de firma, sin separadores, 64 caracteres |

La huella pública se fija también en [android/release-cert.sha256](../android/release-cert.sha256); debe coincidir con la variable y el certificado real del APK. No es una clave privada.

Los secretos se usan únicamente en la compilación de release. La clave se
decodifica en un archivo temporal de GitHub Actions con permisos restrictivos
y se elimina al terminar el paso. El APK se comprueba con `apksigner`,
verifica su versión, identidad del paquete, certificado y bundle JavaScript.
Si falta la configuración, la firma no coincide o se detecta el certificado
de depuración público, el workflow falla y **no publica**.

Las compilaciones personales se siguen preparando con
`scripts/build-apk.ps1 -UseDebugSigningForPersonalRelease`, solo para
pruebas, sin reemplazar o eliminar una identidad de firma privada ya existente.

## Actualizador integrado

- La app comprueba automáticamente releases oficiales al abrirse o volver a
  primer plano, con un límite persistente de una consulta cada 24 horas. No
  utiliza tareas periódicas, servicios permanentes, temporizadores continuos ni
  notificaciones en segundo plano.
- Ajustes → Actualizaciones permite desactivar la comprobación automática,
  buscar manualmente, descargar de forma cancelable y abrir el instalador
  cuando el archivo está listo. Las descargas no empiezan sin una acción del
  usuario.
- Se acepta únicamente la API HTTPS del repositorio, sus archivos esperados y
  redirecciones a hosts GitHub permitidos. Se limitan el tamaño de metadatos,
  tiempo de espera y tamaño del APK (100 MiB). Se descarga por bloques,
  sin cargar el instalador completo en RAM.
- Antes de ofrecer el instalador, el módulo verifica `version.json`, etiqueta,
  código creciente, sumas SHA-256, longitud, nombre real del paquete y
  certificado de firma. El archivo se revalida al instalar. Una instalación de
  pruebas detecta su firma distinta y no intenta instalar un APK incompatible.
- Android abre su propio instalador y puede solicitar al usuario el permiso
  para instalar desde Mi Música. No se saltan las protecciones del sistema,
  no se desinstala la app y no se fuerza ninguna actualización.
- Para builds destinados posteriormente a Google Play, usa
  `-PgithubUpdatesEnabled=false`: excluye el permiso y proveedor para APK
  externos y oculta el actualizador de GitHub. La integración con las
  actualizaciones oficiales de Play se aborda en su propio canal.

### Migrar una instalación de pruebas

Android solo permite la actualización directa si la firma coincide y el
código de versión no retrocede. El APK de pruebas firmado con la clave pública
no se puede sustituir directamente por el APK de release firmado con una
clave diferente.

Antes de desinstalar una instalación de pruebas, exporta y verifica las copias
de seguridad admitidas por Mi Música, comprueba la biblioteca y determina qué
preferencias, historial y listas están cubiertos. No asumas que todos los datos
se restauran automáticamente; la transición requiere una verificación y la
autorización del dueño. Después de instalar la primera versión oficial, toda
actualización debe usar la misma identidad de firma privada.

## Verificación local

```bash
node --test scripts/version.test.cjs
npx tsc --noEmit
npx eslint App.tsx src __tests__ --ext .ts,.tsx
npx jest --silent --runInBand
```

Las pruebas Kotlin se ejecutan con Gradle. Una clave descartable de prueba
puede verificar la compilación y el certificado localmente, pero no es una
identidad de distribución y el APK resultante no debe instalarse ni
publicarse. La identidad oficial y los cuatro secretos de GitHub Actions se configuraron y verificaron el 26 de diciembre de 2026. El certificado público está fijado en el repositorio; cada ejecución de GitHub verifica de nuevo el APK. La publicación debe confirmarse en GitHub Actions y Releases.
