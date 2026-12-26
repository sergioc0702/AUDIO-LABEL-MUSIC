// The list of themes the app offers, in the order the theme picker shows them.
// Each theme lives in its own folder: src/themes/<id>/theme.ts (design and
// palettes) next to its player. To add a theme, see AGENTS.md.
import type { AppTheme, ThemeDefinition } from '../theme/types';
import { estandarTheme } from './estandar/theme';
import { kawaiiTheme } from './kawaii/theme';
import { brutalistaTheme } from './brutalista/theme';
import { terminalTheme } from './terminal/theme';
import { tornamesaTheme } from './tornamesa/theme';
import { mixtapeTheme } from './mixtape/theme';
import { pixelTheme } from './pixel/theme';
import { vaporwaveTheme } from './vaporwave/theme';
import { naveespacialTheme } from './naveespacial/theme';
import { constelacionTheme } from './constelacion/theme';
import { cyberpunkTheme } from './cyberpunk/theme';
import { terrorTheme } from './terror/theme';

const definitions: ThemeDefinition[] = [
  estandarTheme,
  kawaiiTheme,
  brutalistaTheme,
  terminalTheme,
  tornamesaTheme,
  mixtapeTheme,
  pixelTheme,
  vaporwaveTheme,
  naveespacialTheme,
  constelacionTheme,
  cyberpunkTheme,
  terrorTheme,
];

/** Fills in what a palette may leave out and attaches the theme design. */
const toAppTheme = ({
  design: original,
  palettes,
  ...theme
}: ThemeDefinition): AppTheme => {
  // Use one navigation layout across palettes, keeping each player's design.
  const { home, tabs, mini } = estandarTheme.design;
  const design = { ...original, home, tabs, mini };
  return {
    ...theme,
    palettes: palettes.map(palette => ({
      scene: 'none',
      sceneColors: [],
      isLight: false,
      skin: {},
      ...palette,
      design,
    })),
  };
};

export const appThemes: AppTheme[] = definitions.map(toAppTheme);

export const defaultAppearance = { themeId: 'estandar', paletteId: 'clasico' };

export type Appearance = typeof defaultAppearance;

/** A saved theme or palette may no longer exist: fall back to the first one. */
export function resolveAppearance(appearance: Partial<Appearance> | null) {
  const theme =
    appThemes.find(item => item.id === appearance?.themeId) ?? appThemes[0];
  const palette =
    theme.palettes.find(item => item.id === appearance?.paletteId) ??
    theme.palettes[0];
  return { theme, palette };
}
