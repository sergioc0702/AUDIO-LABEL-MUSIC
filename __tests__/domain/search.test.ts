import {
  rankSearchItems,
  scoreSearchMatch,
  indexSearchItems,
} from '../../src/domain/search';

test('matches normalized words across fields and spacing', () => {
  expect(
    scoreSearchMatch(
      { title: 'Canción   de Ñandú', artist: 'María López' },
      '  maria   cancion nandú ',
    ),
  ).not.toBeNull();
});

test('allows words in a different order and ranks title before artist', () => {
  const titleAndArtist = scoreSearchMatch(
    { title: 'Blue Morning', artist: 'The Band' },
    'band blue',
  );
  const titleMatch = scoreSearchMatch(
    { title: 'Blue', artist: 'Blue' },
    'blue',
  );
  const artistMatch = scoreSearchMatch({ artist: 'Blue' }, 'blue');

  expect(titleAndArtist).not.toBeNull();
  expect(titleMatch).toBeLessThan(artistMatch!);
});

test('requires every query word and ignores an empty query', () => {
  expect(
    scoreSearchMatch({ title: 'Blue Morning' }, 'blue missing'),
  ).toBeNull();
  expect(scoreSearchMatch({ title: 'Blue Morning' }, '   ')).toBeNull();
});

test('prefers a complete multiword title and preserves punctuation searches', () => {
  const songs = [
    { title: 'Love', artist: 'Story' },
    { title: 'Love Story', artist: 'Other' },
    { title: '<3', artist: '$' },
  ];
  const index = indexSearchItems(songs, song => song);

  expect(rankSearchItems(index, 'love story')[0]).toBe(songs[1]);
  expect(rankSearchItems(index, '<3')).toContain(songs[2]);
  expect(rankSearchItems(index, '$')).toContain(songs[2]);
});
