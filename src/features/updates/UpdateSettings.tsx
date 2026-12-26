import { Download, RefreshCw, ShieldCheck, X } from 'lucide-react-native';
import { Text, View } from 'react-native';
import { useApp } from '../../state/AppContext';
import {
  createStyles,
  screenPadding,
  spacing,
  useColors,
} from '../../theme/theme';
import { Button, IconButton } from '../../ui/Buttons';
import { ListRow, SquareIcon } from '../../ui/Rows';
import { Tap } from '../../ui/Tap';
import { useUpdates } from './UpdatesContext';

export function UpdateSettings() {
  const update = useUpdates();
  const styles = useStyles();
  const { colors, type } = useColors();
  if (!update.info?.enabled) {
    return null;
  }

  const busy = update.operation !== null;
  const { official, automatic, installedVersion } = update.info;
  const result = update.result;
  const version = result?.version;
  const size =
    result?.bytes == null ? '' : ` · ${Math.round(result.bytes / 1048576)} MiB`;
  const state =
    result?.status === 'up_to_date'
      ? 'Tu versión está al día.'
      : result?.status === 'no_release'
      ? 'Aún no hay versiones oficiales publicadas.'
      : result?.status === 'ready'
      ? `Versión ${version} descargada y preparada para instalar.`
      : result?.status === 'available'
      ? `Versión ${version} disponible${size}.`
      : 'Consulta las nuevas versiones oficiales publicadas en GitHub.';
  const icon = { color: colors.textSecondary, size: 22 };

  return (
    <View>
      <Text style={[type.label, styles.heading]}>Actualizaciones</Text>
      <View style={styles.card}>
        <View style={styles.titleRow}>
          <ShieldCheck color={colors.accent} size={24} />
          <View style={styles.flex}>
            <Text style={type.title}>Versión {installedVersion}</Text>
            <Text style={type.secondary}>
              {official ? 'Canal oficial · GitHub' : 'Firma de pruebas'}
            </Text>
          </View>
        </View>
        {!official ? (
          <Text style={[type.body, styles.paragraph]}>
            Esta instalación usa una firma distinta de la oficial. Debes
            respaldar tus datos y migrar una única vez antes de poder recibir
            actualizaciones desde la app. No se borrará ni desinstalará nada
            automáticamente.
          </Text>
        ) : (
          <>
            <Text
              accessibilityLiveRegion="polite"
              style={[type.secondary, styles.paragraph]}
            >
              {update.operation === 'checking'
                ? 'Buscando actualizaciones…'
                : update.operation === 'downloading'
                ? `Descargando actualización… ${update.progress}%`
                : update.operation === 'installing'
                ? 'Verificando firma y preparando Android…'
                : state}
            </Text>
            {update.operation === 'downloading' ? (
              <View
                accessibilityRole="progressbar"
                accessibilityValue={{ min: 0, max: 100, now: update.progress }}
                style={styles.progressTrack}
              >
                <View
                  style={[
                    styles.progressFill,
                    { width: `${update.progress}%` },
                  ]}
                />
              </View>
            ) : null}
            <View style={styles.actions}>
              {update.operation === 'downloading' ? (
                <Button
                  label="Cancelar descarga"
                  multiline
                  variant="tonal"
                  onPress={update.cancelDownload}
                />
              ) : result?.status === 'available' ? (
                <Button
                  label="Descargar actualización"
                  multiline
                  icon={<Download color={colors.onAccent} size={20} />}
                  disabled={busy}
                  onPress={update.download}
                />
              ) : result?.status === 'ready' ? (
                <Button
                  label="Instalar actualización"
                  multiline
                  disabled={busy}
                  onPress={update.install}
                />
              ) : null}
              <Button
                label="Buscar actualizaciones"
                multiline
                variant="tonal"
                icon={<RefreshCw {...icon} />}
                disabled={busy}
                onPress={() => update.check(true)}
              />
            </View>
            {update.installMessage === 'permission_required' ? (
              <Text style={[type.body, styles.paragraph]}>
                Permite la instalación desde Mi Música en Ajustes de Android,
                regresa y pulsa Instalar.
              </Text>
            ) : update.installMessage === 'installer_opened' ? (
              <Text style={[type.body, styles.paragraph]}>
                Confirma la actualización en el instalador de Android.
              </Text>
            ) : null}
            {update.error ? (
              <Text
                accessibilityLiveRegion="polite"
                style={[type.body, styles.paragraph]}
              >
                {update.error}
              </Text>
            ) : null}
          </>
        )}
      </View>
      {official ? (
        <ListRow
          leading={
            <SquareIcon>
              <RefreshCw {...icon} />
            </SquareIcon>
          }
          title="Comprobar automáticamente"
          subtitle={
            automatic
              ? 'Una vez al día al abrir la app'
              : 'Solo cuando lo solicites'
          }
          accessibilityLabel={`Comprobación automática, ${
            automatic ? 'activada' : 'desactivada'
          }`}
          showChevron={false}
          onPress={() => update.setAutomatic(!automatic)}
          trailing={
            <Text
              style={[
                type.bodyStrong,
                { color: automatic ? colors.accent : colors.textSecondary },
              ]}
            >
              {automatic ? 'Sí' : 'No'}
            </Text>
          }
        />
      ) : null}
    </View>
  );
}

export function UpdateBanner() {
  const update = useUpdates();
  const { music, nav } = useApp();
  const { colors, type } = useColors();
  const styles = useStyles();
  if (
    !update.noticeVisible ||
    music.playerExpanded ||
    nav.route?.name === 'settings'
  ) {
    return null;
  }
  return (
    <View accessibilityLiveRegion="polite" style={styles.banner}>
      <ShieldCheck size={22} color={colors.accent} />
      <Tap
        accessibilityRole="button"
        accessibilityLabel="Ver nueva actualización"
        onPress={() => nav.push({ name: 'settings' })}
        style={styles.flex}
      >
        <Text style={type.bodyStrong}>Actualización disponible</Text>
        <Text style={type.secondary}>
          Versión {update.result?.version} · Ver detalles
        </Text>
      </Tap>
      <IconButton
        label="Ocultar aviso de actualización"
        onPress={update.dismissNotice}
      >
        <X size={20} color={colors.textSecondary} />
      </IconButton>
    </View>
  );
}

const useStyles = createStyles(colors => ({
  heading: {
    color: colors.textSecondary,
    paddingHorizontal: screenPadding,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xs,
  },
  card: {
    backgroundColor: colors.surfaceHigh,
    borderRadius: colors.design.radius.md,
    marginHorizontal: screenPadding,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  flex: { flex: 1 },
  paragraph: { flexShrink: 1 },
  actions: { gap: spacing.sm },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  progressFill: { height: 6, borderRadius: 3, backgroundColor: colors.accent },
  banner: {
    backgroundColor: colors.surfaceHigh,
    borderRadius: colors.design.radius.md,
    marginHorizontal: screenPadding,
    marginVertical: spacing.xs,
    paddingLeft: spacing.md,
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
    minHeight: 56,
  },
}));
