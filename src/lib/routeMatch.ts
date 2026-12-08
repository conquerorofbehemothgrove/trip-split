export interface RouteMatchResult {
  score: number; // 0 to 100
  sharedStops: string[];
  qualifies: boolean;
  datesOverlap: boolean | null;
}

function normalizeStop(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "");
}

/**
 * Order-aware Longest Common Subsequence (LCS) route matching for "Find Your Group".
 * Score = (LCS length / min(Route A length, Route B length)) * 100
 * Requires >= 2 shared stops and >= 75% match to qualify.
 */
export function calculateRouteMatch(
  userStops: string[],
  tripStops: string[],
  userDates?: { start?: string; end?: string },
  tripDates?: { start: string; end: string },
): RouteMatchResult {
  const a = userStops.map(normalizeStop).filter(Boolean);
  const b = tripStops.map(normalizeStop).filter(Boolean);

  if (a.length < 2 || b.length < 2) {
    return { score: 0, sharedStops: [], qualifies: false, datesOverlap: null };
  }

  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array(n + 1).fill(0),
  );

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  // Reconstruct shared stops in order
  const sharedStops: string[] = [];
  let i = m;
  let j = n;
  while (i > 0 && j > 0) {
    if (a[i - 1] === b[j - 1]) {
      sharedStops.unshift(tripStops[j - 1]);
      i--;
      j--;
    } else if (dp[i - 1][j] >= dp[i][j - 1]) {
      i--;
    } else {
      j--;
    }
  }

  const lcsLen = sharedStops.length;
  const score = Math.round((lcsLen / Math.min(m, n)) * 100);

  let datesOverlap: boolean | null = null;
  if (
    userDates?.start &&
    userDates?.end &&
    tripDates?.start &&
    tripDates?.end
  ) {
    datesOverlap =
      userDates.start <= tripDates.end && userDates.end >= tripDates.start;
  }

  return {
    score,
    sharedStops,
    qualifies: lcsLen >= 2 && score >= 75,
    datesOverlap,
  };
}
