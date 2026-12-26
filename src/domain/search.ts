import { normalizeText } from './collections';

export type SearchFields = {
  title?: string;
  artist?: string;
  album?: string;
};

export type SearchDocument<T> = SearchFields & { item: T; index: number };

function normalizeSearchValue(value: string) {
  return normalizeText(value).trim().replace(/\s+/g, ' ');
}

/** Scores a result when every query word appears in at least one field. */
export function indexSearchItems<T>(
  items: T[],
  fieldsFor: (item: T) => SearchFields,
): SearchDocument<T>[] {
  return items.map((item, index) => {
    const fields = fieldsFor(item);
    return {
      item,
      index,
      title: normalizeSearchValue(fields.title ?? ''),
      artist: normalizeSearchValue(fields.artist ?? ''),
      album: normalizeSearchValue(fields.album ?? ''),
    };
  });
}

function scoreNormalizedMatch(fields: SearchFields, normalizedQuery: string) {
  const terms = normalizedQuery.split(' ').filter(Boolean);
  if (terms.length === 0) return null;

  const normalizedFields = [
    fields.title ?? '',
    fields.artist ?? '',
    fields.album ?? '',
  ];
  let score = normalizedFields[0] === normalizedQuery ? -100 : 0;

  for (const term of terms) {
    let best = Number.POSITIVE_INFINITY;
    normalizedFields.forEach((value, index) => {
      const position = value.indexOf(term);
      if (position < 0) return;
      const weight = [0, 20, 40][index];
      const exact = value === term ? -8 : 0;
      const positionCost = position === 0 ? 0 : 3;
      best = Math.min(best, weight + positionCost + exact);
    });
    if (!Number.isFinite(best)) return null;
    score += best;
  }

  return score;
}

export function scoreSearchMatch(fields: SearchFields, query: string) {
  return scoreNormalizedMatch(
    {
      title: normalizeSearchValue(fields.title ?? ''),
      artist: normalizeSearchValue(fields.artist ?? ''),
      album: normalizeSearchValue(fields.album ?? ''),
    },
    normalizeSearchValue(query),
  );
}

export function rankSearchItems<T>(
  documents: SearchDocument<T>[],
  query: string,
) {
  const normalizedQuery = normalizeSearchValue(query);
  return documents
    .map(document => ({
      document,
      score: scoreNormalizedMatch(document, normalizedQuery),
    }))
    .filter(
      (result): result is typeof result & { score: number } =>
        result.score !== null,
    )
    .sort(
      (first, second) =>
        first.score - second.score ||
        first.document.index - second.document.index,
    )
    .map(result => result.document.item);
}
