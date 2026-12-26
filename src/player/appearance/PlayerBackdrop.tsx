import { Image, StyleSheet, type ImageProps, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useColors } from '../../theme/theme';
import { artworkStyle, usePlayerAppearance } from './playerAppearance';

export function PlayerArtwork({ style, ...props }: ImageProps) {
  const prefs = usePlayerAppearance();
  const width = StyleSheet.flatten(style)?.width;
  const custom = artworkStyle(prefs, typeof width === 'number' ? width : 360);
  return (
    <Image
      resizeMethod="resize"
      {...props}
      style={custom ? [style, custom] : style}
    />
  );
}

export function PlayerBackdrop() {
  const { colors } = useColors();
  const prefs = usePlayerAppearance();
  if (!prefs || prefs.background === 'theme') return null;
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]}
    >
      {prefs.background === 'gradient' && (
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="playerWash" x1="0" y1="0" x2="0.7" y2="1">
              <Stop offset="0" stopColor={colors.accent} stopOpacity={0.18} />
              <Stop offset="0.65" stopColor={colors.accent} stopOpacity={0} />
              <Stop offset="1" stopColor={colors.accent} stopOpacity={0.07} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#playerWash)" />
        </Svg>
      )}
    </View>
  );
}
