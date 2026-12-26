// Picks the full-screen player of the active theme (colors.design.player).
// Each player lives in src/themes/<id>/ and only draws: data and actions come
// from usePlayerKit in src/player/kit/playerKit.tsx.
import { View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../ui/Buttons';
import { useApp } from '../../state/AppContext';
import { jumpSeconds } from '../../services/playback/player';
import { useMemo } from 'react';
import { usePlayerPreferences } from '../../features/playerPreferences/PlayerPreferencesContext';
import { PlayerAppearance, playerPalette } from '../appearance/playerAppearance';
import { ColorsContext, useColors } from '../../theme/theme';
import { NowPlaying } from '../../themes/estandar/NowPlaying';
import { BrutalPlayer } from '../../themes/brutalista/BrutalPlayer';
import { ConstelacionPlayer } from '../../themes/constelacion/ConstelacionPlayer';
import { CyberpunkPlayer } from '../../themes/cyberpunk/CyberpunkPlayer';
import { KawaiiPlayer } from '../../themes/kawaii/KawaiiPlayer';
import { MixtapePlayer } from '../../themes/mixtape/MixtapePlayer';
import { NaveEspacialPlayer } from '../../themes/naveespacial/NaveEspacialPlayer';
import { PixelPlayer } from '../../themes/pixel/PixelPlayer';
import { TerminalPlayer } from '../../themes/terminal/TerminalPlayer';
import { TerrorPlayer } from '../../themes/terror/TerrorPlayer';
import { TurntablePlayer } from '../../themes/tornamesa/TurntablePlayer';
import { VaporwavePlayer } from '../../themes/vaporwave/VaporwavePlayer';
import type { SkinProps } from '../kit/playerKit';

const players = {
  kawaii: KawaiiPlayer,
  brutalista: BrutalPlayer,
  terminal: TerminalPlayer,
  tornamesa: TurntablePlayer,
  mixtape: MixtapePlayer,
  pixel: PixelPlayer,
  vaporwave: VaporwavePlayer,
  naveespacial: NaveEspacialPlayer,
  constelacion: ConstelacionPlayer,
  cyberpunk: CyberpunkPlayer,
  terror: TerrorPlayer,
};

/** The full player of the active theme. */
export function ThemedPlayer(props: SkinProps) {
  const { colors } = useColors();
  const style = colors.design.player;
  const { preferences } = usePlayerPreferences();
  const palette = useMemo(
    () => playerPalette(colors, preferences),
    [colors, preferences],
  );
  const Player = style === 'estandar' ? NowPlaying : players[style];
  return (
    <PlayerAppearance.Provider value={preferences}>
      <ColorsContext.Provider value={palette}>
        <Player {...props} />
        {preferences.showJumps && <JumpControls />}
      </ColorsContext.Provider>
    </PlayerAppearance.Provider>
  );
}

function JumpControls() {
  const { music } = useApp();
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={[jumpStyles.row, { paddingBottom: bottom }]}>
      {[-jumpSeconds, jumpSeconds].map(seconds => (
        <Button
          key={seconds}
          style={jumpStyles.button}
          variant="tonal"
          accessibilityLabel={
            seconds < 0 ? 'Retroceder 10 segundos' : 'Avanzar 10 segundos'
          }
          label={seconds < 0 ? '−10 s' : '+10 s'}
          disabled={!music.playerReady || music.queueUpdating}
          onPress={() => music.jumpBy(seconds)}
        />
      ))}
    </View>
  );
}
const jumpStyles = StyleSheet.create({
  row: { flexDirection: 'row', paddingHorizontal: 16, gap: 8 },
  button: { flex: 1 },
});
