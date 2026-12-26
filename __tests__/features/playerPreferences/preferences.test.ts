jest.mock('../../../src/state/AppContext', () => ({ useApp: jest.fn() }));

import {
  defaultPlayerPreferences,
  parsePlayerPreferences,
} from '../../../src/features/playerPreferences/PlayerPreferencesContext';

describe('player preferences', () => {
  test('uses the theme design by default', () => {
    expect(defaultPlayerPreferences).toEqual({
      coverSize: 'medium',
      coverShape: 'theme',
      animationIntensity: 'normal',
      background: 'theme',
      fontFamily: 'theme',
      textSize: 'normal',
      showJumps: false,
      controlsLayout: 'standard',
    });
  });

  test('jump controls are opt-in and require a boolean', () => {
    expect(parsePlayerPreferences('{"showJumps":true}').showJumps).toBe(true);
    expect(parsePlayerPreferences('{"showJumps":"false"}').showJumps).toBe(
      false,
    );
  });

  test('loads valid preferences and fills fields added later', () => {
    expect(
      parsePlayerPreferences(
        JSON.stringify({ coverShape: 'circle', textSize: 'large' }),
      ),
    ).toEqual({
      ...defaultPlayerPreferences,
      coverShape: 'circle',
      textSize: 'large',
    });
  });

  test('ignores invalid or malformed stored values', () => {
    expect(parsePlayerPreferences('{')).toEqual(defaultPlayerPreferences);
    expect(
      parsePlayerPreferences(
        JSON.stringify({ coverSize: 'huge', background: 'dynamic-colors' }),
      ),
    ).toEqual(defaultPlayerPreferences);
  });
});
