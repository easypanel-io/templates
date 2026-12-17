import { type CatalogEntry, templatesCatalog } from "./templates";

export interface SearchResult {
  entry: CatalogEntry;
  score: number;
  /** Character indices in `entry.name` that matched the query (for highlighting). */
  matches: number[];
}

interface IndexedEntry {
  entry: CatalogEntry;
  name: string;
  slug: string;
  tags: string[];
  desc: string;
}

const index: IndexedEntry[] = templatesCatalog.map((entry) => ({
  entry,
  name: entry.name.toLowerCase(),
  slug: entry.slug.toLowerCase(),
  tags: entry.tags.map((t) => t.toLowerCase()),
  desc: entry.description.toLowerCase(),
}));

const BOUNDARY = /[\s\-_./:()]/;

function isBoundary(text: string, i: number): boolean {
  return i === 0 || BOUNDARY.test(text[i - 1]);
}

function range(start: number, length: number): number[] {
  return Array.from({ length }, (_, i) => start + i);
}

/** Finds the best substring occurrence, preferring word boundaries. */
function findSubstring(text: string, q: string): { at: number; boundary: boolean } | null {
  let first = -1;
  let from = 0;
  while (true) {
    const at = text.indexOf(q, from);
    if (at === -1) break;
    if (first === -1) first = at;
    if (isBoundary(text, at)) return { at, boundary: true };
    from = at + 1;
  }
  return first === -1 ? null : { at: first, boundary: false };
}

/**
 * Subsequence match. Rewards consecutive runs and word-boundary hits,
 * penalizes gaps. Returns null when chars don't appear in order or the
 * match is too scattered to be meaningful.
 */
function fuzzy(text: string, q: string): { score: number; indices: number[] } | null {
  const indices: number[] = [];
  let score = 0;
  let ti = 0;
  let prev = -2;

  for (const ch of q) {
    if (ch === " ") continue;
    // Prefer a boundary occurrence if one exists shortly ahead.
    let found = text.indexOf(ch, ti);
    if (found === -1) return null;
    if (found !== prev + 1 && !isBoundary(text, found)) {
      for (let j = found + 1; j < Math.min(text.length, found + 12); j++) {
        if (text[j] === ch && isBoundary(text, j)) {
          found = j;
          break;
        }
      }
    }

    if (found === prev + 1) score += 8;
    else if (prev >= 0) score -= Math.min(found - prev, 8);
    if (isBoundary(text, found)) score += 10;

    indices.push(found);
    prev = found;
    ti = found + 1;
  }

  const span = indices[indices.length - 1] - indices[0] + 1;
  if (span > Math.max(indices.length * 3, indices.length + 8)) return null;

  return { score: score - (text.length - indices.length) * 0.2, indices };
}

function rank(item: IndexedEntry, q: string, tokens: string[]): SearchResult | null {
  const { name, slug } = item;

  if (name === q || slug === q) {
    return { entry: item.entry, score: 1000, matches: range(0, name.length) };
  }

  if (name.startsWith(q)) {
    return {
      entry: item.entry,
      score: 900 - Math.min(name.length - q.length, 50),
      matches: range(0, q.length),
    };
  }

  if (slug.startsWith(q)) {
    const sub = findSubstring(name, q);
    return {
      entry: item.entry,
      score: 860 - Math.min(slug.length - q.length, 50),
      matches: sub ? range(sub.at, q.length) : [],
    };
  }

  const nameSub = findSubstring(name, q);
  if (nameSub) {
    return {
      entry: item.entry,
      score: (nameSub.boundary ? 780 : 680) - Math.min(nameSub.at, 40),
      matches: range(nameSub.at, q.length),
    };
  }

  const slugSub = findSubstring(slug, q);
  if (slugSub) {
    return {
      entry: item.entry,
      score: (slugSub.boundary ? 650 : 600) - Math.min(slugSub.at, 40),
      matches: [],
    };
  }

  if (q.length >= 2) {
    const fName = fuzzy(name, q);
    if (fName) {
      return {
        entry: item.entry,
        score: 450 + Math.max(-100, Math.min(100, fName.score)),
        matches: fName.indices,
      };
    }
    const fSlug = fuzzy(slug, q);
    if (fSlug) {
      return {
        entry: item.entry,
        score: 400 + Math.max(-100, Math.min(100, fSlug.score)),
        matches: [],
      };
    }
  }

  // Tag / description matching
  let score = 0;
  if (item.tags.some((t) => t === q)) score = 300;
  else if (item.tags.some((t) => t.startsWith(q))) score = 260;
  else if (item.tags.some((t) => t.includes(q))) score = 220;
  else {
    const d = findSubstring(item.desc, q);
    if (d) score = d.boundary ? 160 : 120;
  }

  // Multi-word: every token must appear somewhere
  if (!score && tokens.length > 1) {
    const hay = `${name} ${slug} ${item.tags.join(" ")} ${item.desc}`;
    if (tokens.every((t) => hay.includes(t))) {
      const inName = tokens.filter((t) => name.includes(t)).length;
      score = 180 + inName * 40;
    }
  }

  if (!score) return null;

  const matches: number[] = [];
  for (const t of tokens) {
    const at = name.indexOf(t);
    if (at !== -1) matches.push(...range(at, t.length));
  }
  return { entry: item.entry, score, matches };
}

export function searchTemplates(query: string): SearchResult[] {
  const q = query.trim().toLowerCase().replace(/\s+/g, " ");
  if (!q) {
    return index.map((item) => ({ entry: item.entry, score: 0, matches: [] }));
  }

  const tokens = q.split(" ").filter(Boolean);
  const results: SearchResult[] = [];
  for (const item of index) {
    const r = rank(item, q, tokens);
    if (r) results.push(r);
  }

  results.sort(
    (a, b) =>
      b.score - a.score ||
      a.entry.name.length - b.entry.name.length ||
      a.entry.name.localeCompare(b.entry.name, undefined, { sensitivity: "base" })
  );
  return results;
}
