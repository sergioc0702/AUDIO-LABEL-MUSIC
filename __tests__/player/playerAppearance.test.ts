import { resolveAppearance } from '../../src/themes/catalog';
import { playerPalette, artworkStyle } from '../../src/player/appearance/playerAppearance';
import { defaultPlayerPreferences as defaults } from '../../src/features/playerPreferences/PlayerPreferencesContext';

jest.mock('../../src/state/AppContext', () => ({}));

test('player defaults preserve theme identity and native cover geometry', () => {
  const { palette } = resolveAppearance(null);
  expect(playerPalette(palette, defaults)).toBe(palette);
  expect(artworkStyle(defaults, 200)).toBeUndefined();
});
test('scoped player overrides leave the library and other themes intact', () => {
  const { palette } = resolveAppearance({ themeId: 'kawaii' });
  const custom = playerPalette(palette, {
    ...defaults,
    fontFamily: 'mono',
    textSize: 'large',
  });
  expect(custom.design.fonts.headline).toBe('monospace');
  expect(palette.design.fonts.headline).not.toBe('monospace');
  expect(custom.design.scale.headline).toBeGreaterThan(
    palette.design.scale.headline ?? 1,
  );
  expect(
    artworkStyle({ ...defaults, coverShape: 'circle' }, 200)?.borderRadius,
  ).toBe(100);
});
