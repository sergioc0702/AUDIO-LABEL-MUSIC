import {
  mergeCorrections,
  packCorrections,
} from '../../src/domain/backupCorrections';
import type { Track } from '../../src/types/Track';
const track = {
  id: '5',
  title: 'First',
  artist: 'Second',
  album: 'Third',
} as Track;
const other = { ...track, id: '62' };
const packed = packCorrections(
  [track],
  JSON.stringify({ '5': { title: 'Updated', year: 2001, uri: 'invalid' } }),
);
test('corrections follow the original tags across devices and preserve local edits', () => {
  expect(JSON.parse(mergeCorrections([other], packed, null)!)).toEqual({
    '62': { title: 'Updated', year: 2001 },
  });
  expect(
    mergeCorrections([other], packed, '{"62":{"title":"Local"}}'),
  ).toBeNull();
});
test('corrections ignore ambiguous and malformed imports', () => {
  expect(mergeCorrections([track, other], packed, null)).toBeNull();
  expect(mergeCorrections([track], '{', null)).toBeNull();
  expect(packCorrections([track, other], '{"5":{"title":"No"}}')).toBe('[]');
});
