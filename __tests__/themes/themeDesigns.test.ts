// Jest runs on Node; the app's TypeScript setup has no Node types.
declare const require: (name: string) => any;
declare const __dirname: string;
const fs = require('fs');
const path = require('path');
import { dogMood } from '../../src/themes/kawaii/dogMood';
import {
  FIGURE_STARS,
  figureIndexFor,
  starFigures,
} from '../../src/themes/constelacion/starFigures';
import { appThemes } from '../../src/themes/catalog';

const projectRoot = path.resolve(__dirname, '../..');
const fontsDir = path.join(projectRoot, 'android/app/src/main/assets/fonts');

test('there are eleven themes besides Estándar, with 85 palettes in total', () => {
  expect(appThemes.map(theme => theme.id)).toEqual([
    'estandar',
    'kawaii',
    'brutalista',
    'terminal',
    'tornamesa',
    'mixtape',
    'pixel',
    'vaporwave',
    'naveespacial',
    'constelacion',
    'cyberpunk',
    'terror',
  ]);
  expect(appThemes.flatMap(theme => theme.palettes)).toHaveLength(85);
  appThemes.forEach(theme =>
    expect(theme.palettes.length).toBeGreaterThanOrEqual(6),
  );
});

test('all palettes share the standard navigation and preserve their full player', () => {
  const { home, tabs, mini } = appThemes[0].palettes[0].design;
  for (const theme of appThemes)
    for (const { design } of theme.palettes) {
      expect(design).toMatchObject({ home, tabs, mini, player: theme.id });
    }
});

test('each theme starts on the palette Sergio chose', () => {
  const first = Object.fromEntries(
    appThemes.map(theme => [theme.id, theme.palettes[0].name]),
  );
  expect(first).toMatchObject({
    kawaii: 'Algodón',
    brutalista: 'Suizo',
    terminal: 'Ámbar',
    tornamesa: 'Nogal',
    mixtape: 'Naranja',
    pixel: 'Monocromo verde',
    vaporwave: 'Atardecer rosa',
    naveespacial: 'Hiperespacio',
    constelacion: 'Ciruela y coral',
    cyberpunk: 'Hielo eléctrico',
    terror: 'Linterna',
  });
});

test('every font a theme names ships with the app, with its license', () => {
  const families = new Set(
    appThemes.flatMap(theme => Object.values(theme.palettes[0].design.fonts)),
  );
  families.forEach(family => {
    expect(fs.existsSync(path.join(fontsDir, `${family}.ttf`))).toBe(true);
  });
  for (const file of fs.readdirSync(fontsDir) as string[]) {
    if (!file.endsWith('.ttf')) continue;
    const name = file.slice(0, -4).split('-')[0].toLowerCase();
    expect(fs.existsSync(path.join(fontsDir, 'licencias', name + '.txt'))).toBe(
      true,
    );
  }
});

test('the new theme palettes follow the approved names and order', () => {
  const expected = {
    pixel: [
      'Monocromo verde',
      'Atardecer',
      'Cartucho gris',
      'Neón',
      'Pastel',
      'Noche',
      'Bosque encantado',
    ],
    vaporwave: [
      'Atardecer rosa',
      'Menta y lila',
      'Noche púrpura',
      'Durazno',
      'Océano',
      'Cromo',
      'Miami',
    ],
    naveespacial: [
      'Hiperespacio',
      'Supernova',
      'Aurora boreal',
      'Eclipse dorado',
      'Nébula rosa',
      'Estación blanca',
      'Marte',
    ],
    constelacion: [
      'Ciruela y coral',
      'Malaquita',
      'Laca roja',
      'Bronce y turquesa',
      'Arena nocturna',
      'Nácar',
      'Espacio profundo',
    ],
    cyberpunk: [
      'Hielo eléctrico',
      'Neón rosa',
      'Akihabara',
      'Puesto de ramen',
      'Lluvia ácida',
      'Sakura digital',
      'Tokio diurno',
    ],
    terror: [
      'Linterna',
      'Luz de luna',
      'Sótano',
      'Hospital',
      'Luz negra',
      'Ceniza',
      'Sangre',
    ],
  };
  Object.entries(expected).forEach(([id, names]) => {
    const theme = appThemes.find(item => item.id === id);
    expect(theme?.palettes.map(palette => palette.name)).toEqual(names);
  });
});

test('the palettes of a theme share its design', () => {
  appThemes.forEach(theme => {
    const designs = new Set(theme.palettes.map(palette => palette.design));
    expect(designs.size).toBe(1);
  });
});

test.each([
  [false, 0.9, false, 'triste'],
  [true, 0.2, false, 'ansioso'],
  [true, 0.5, false, 'tranquilo'],
  [true, 0.8, false, 'feliz'],
  [false, 0.2, true, 'feliz'],
] as const)(
  'the dog is %s playing at %s (petted: %s) → %s',
  (playing, level, petted, mood) => {
    expect(dogMood(playing, level, petted)).toBe(mood);
  },
);

test('every song keeps the same star animal, and every animal can turn into another', () => {
  expect(figureIndexFor('42')).toBe(figureIndexFor('42'));
  expect(figureIndexFor(undefined)).toBe(0);
  const seen = new Set(
    Array.from({ length: 60 }, (_, n) => figureIndexFor(`song-${n}`)),
  );
  expect(seen.size).toBeGreaterThan(3);
  starFigures.forEach(figure => {
    expect(figure.a).toHaveLength(FIGURE_STARS);
    expect(figure.b).toHaveLength(FIGURE_STARS);
    figure.edges.flat().forEach(star => {
      expect(star).toBeGreaterThanOrEqual(0);
      expect(star).toBeLessThan(FIGURE_STARS);
    });
  });
});

test.each([
  ['terror', 'TerrorPlayer.tsx'],
  ['cyberpunk', 'CyberpunkPlayer.tsx'],
])(
  'every skin color the %s player reads exists in all of its palettes',
  (id, file) => {
    const source: string = fs.readFileSync(
      path.join(projectRoot, 'src/themes', id, file),
      'utf8',
    );
    const used = new Set(
      Array.from(source.matchAll(/\bs\.([a-zA-Z0-9]+)/g), match => match[1]),
    );
    const theme = appThemes.find(item => item.id === id);
    theme?.palettes.forEach(palette => {
      used.forEach(key => {
        expect([palette.name, key, palette.skin[key]]).toEqual([
          palette.name,
          key,
          expect.any(String),
        ]);
      });
    });
  },
);
