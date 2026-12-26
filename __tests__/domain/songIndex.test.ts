import { songSections, sectionAt } from '../../src/domain/songIndex';
test('indexes the first song of each section in visible order', () => {
  const tracks = ['#1', '25', 'Árbol', 'Ayer', 'Noche', 'Ñandú', 'Órbita'].map(
    title => ({ title }),
  );
  expect(songSections(tracks)).toEqual([
    { letter: '#', index: 0 },
    { letter: 'A', index: 2 },
    { letter: 'N', index: 4 },
    { letter: 'Ñ', index: 5 },
    { letter: 'O', index: 6 },
  ]);
  expect(songSections(tracks.reverse()).map(item => item.letter)).toEqual([
    'O',
    'Ñ',
    'N',
    'A',
    '#',
  ]);
});
test('dragging outside the rail stays within the available letters', () => {
  expect(sectionAt(-10, 200, 4)).toBe(0);
  expect(sectionAt(101, 200, 4)).toBe(2);
  expect(sectionAt(211, 200, 4)).toBe(3);
});
