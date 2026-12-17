/** Search over the PRs already loaded for one repository: typing filters, it never fetches.
 *  Order: the exact number, then title matches (whole title, title start, word start, anywhere,
 *  every word), then numbers that start with the typed digits. Ties keep the list order (most recent first). */
export type SearchablePullRequest = { number: number; title: string };
export type PullRequestSearch<T extends SearchablePullRequest> = {
  matches: T[];
  /** A typed number that is not in the loaded list: offered as a lookup result. */
  lookupNumber?: number;
  /** A GitHub PR URL for a different repository. */
  otherRepository?: string;
};

const URL_PATTERN = /^https?:\/\/(?:www\.)?github\.com\/([\w.-]+\/[\w.-]+)\/pull\/([1-9]\d*)\/?(?:[?#].*)?$/i;

export function searchPullRequests<T extends SearchablePullRequest>(items: readonly T[], query: string, repositoryFullName: string): PullRequestSearch<T> {
  const raw = query.trim();
  if (!raw) return { matches: [...items] };
  const url = raw.match(URL_PATTERN);
  if (url && url[1]!.toLowerCase() !== repositoryFullName.toLowerCase()) return { matches: [], otherRepository: url[1]! };
  const digits = url ? url[2]! : /^#?\d+$/.test(raw) ? raw.replace("#", "") : "";
  const exact = /^[1-9]\d*$/.test(digits) && Number.isSafeInteger(Number(digits)) ? Number(digits) : undefined;
  const text = url ? "" : raw.toLowerCase().replace(/\s+/g, " ");
  const tokens = text.split(" ").filter(Boolean);
  const wordStart = text ? new RegExp(`(?:^|[^\\p{L}\\p{N}])${escapeRegExp(text)}`, "u") : null;
  const ranked: Array<{ item: T; rank: number; index: number }> = [];
  items.forEach((item, index) => {
    const title = item.title.toLowerCase();
    let rank = -1;
    if (exact !== undefined && item.number === exact) rank = 0;
    else if (text && title === text) rank = 1;
    else if (text && title.startsWith(text)) rank = 2;
    else if (wordStart?.test(title)) rank = 3;
    else if (text && title.includes(text)) rank = 4;
    else if (tokens.length > 1 && tokens.every(token => title.includes(token))) rank = 5;
    else if (digits && !url && String(item.number).startsWith(digits)) rank = 6;
    if (rank >= 0) ranked.push({ item, rank, index });
  });
  ranked.sort((a, b) => a.rank - b.rank || a.index - b.index);
  return {
    matches: ranked.map(entry => entry.item),
    ...(exact !== undefined && !items.some(item => item.number === exact) ? { lookupNumber: exact } : {})
  };
}

function escapeRegExp(value: string) { return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
