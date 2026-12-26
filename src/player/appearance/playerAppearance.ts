import { createContext, useContext } from 'react';
import type { ImageStyle } from 'react-native';
import type { Palette, TextRole } from '../../theme/types';
import type { PlayerPreferences } from '../../features/playerPreferences/PlayerPreferencesContext';

// The scope ends at the full-screen player's boundary. Library covers and
// settings use the theme's original typography and geometry.
export const PlayerAppearance = createContext<PlayerPreferences | null>(null);
export const usePlayerAppearance = () => useContext(PlayerAppearance);

export function playerPalette(
  palette: Palette,
  prefs: PlayerPreferences,
): Palette {
  if (prefs.fontFamily === 'theme' && prefs.textSize === 'normal')
    return palette;
  const design = palette.design;
  const fonts = { ...design.fonts };
  const scale = { ...design.scale };
  const roles: TextRole[] = [
    'display',
    'headline',
    'title',
    'body',
    'bodyStrong',
    'secondary',
    'label',
    'caption',
  ];
  for (const role of roles) {
    if (prefs.fontFamily !== 'theme')
      fonts[role] = prefs.fontFamily === 'mono' ? 'monospace' : 'serif';
    const factor =
      prefs.textSize === 'large' ? 1.12 : prefs.textSize === 'small' ? 0.91 : 1;
    scale[role] = (design.scale[role] ?? 1) * factor;
  }
  return { ...palette, design: { ...design, fonts, scale } };
}

export function artworkStyle(
  prefs: PlayerPreferences | null,
  size: number,
  resize = true,
): ImageStyle | undefined {
  if (!prefs) return;
  const { coverShape, coverSize } = prefs;
  if (coverShape === 'theme' && (!resize || coverSize === 'medium')) return;
  const shape: { borderRadius?: number; transform?: ImageStyle['transform'] } =
    {};
  if (coverShape !== 'theme')
    shape.borderRadius =
      coverShape === 'circle'
        ? size / 2
        : coverShape === 'rounded'
        ? size * 0.15
        : 0;
  if (resize && coverSize !== 'medium')
    shape.transform = [{ scale: coverSize === 'small' ? 0.82 : 1.07 }];
  return shape;
}
