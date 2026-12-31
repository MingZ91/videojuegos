import { fetchWithTimeout } from './http.js';
import type { CoverCandidate } from '../shared/types.js';

export type { CoverCandidate };

const FETCH_TIMEOUT_MS = 4000;
const USER_AGENT = 'VideojuegosArchive/1.0 (local personal library)';
const IDEAL_RATIO = 2 / 3; // 0.667 (marco 2:3)
const MIN_VERTICAL_RATIO = 0.55;
const MAX_VERTICAL_RATIO = 0.85;

const EXCLUDED_TITLE_RE =
  /^list of\b|soundtrack|original soundtrack|\bost\b|\(franchise\)|\(series\)|pre-release community/i;
const EXCLUDED_STEAM_EXTRA_RE =
  /\b(soundtrack|original soundtrack|ost|disfraz|paquete de|actualizaci[oó]n de la edici[oó]n|upgrade|artbook)\b/i;
const SVG_URL_RE = /\.svg(?:\.png)?(?:$|\?)/i;

interface ScoredCoverCandidate extends CoverCandidate {
  aspectRatio?: number;
  isVertical: boolean;
  titleRelevance: number;
  qualityBonus: number;
}

function fetchCoverResource(
  url: string,
  init?: RequestInit,
  timeoutMs = FETCH_TIMEOUT_MS,
): Promise<Response> {
  return fetchWithTimeout(url, { ...init, userAgent: USER_AGENT }, timeoutMs);
}

function normalizeTitle(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function computeTitleRelevance(query: string, title: string): number {
  const qNorm = normalizeTitle(query);
  const tNorm = normalizeTitle(title);
  if (!qNorm || !tNorm) return 0;
  if (qNorm === tNorm) return 1;

  const qTokens = qNorm.split(' ').filter(Boolean);
  const tTokenSet = new Set(tNorm.split(' ').filter(Boolean));
  if (qTokens.length === 0 || tTokenSet.size === 0) return 0;

  let matched = 0;
  for (const token of qTokens) {
    if (tTokenSet.has(token)) matched += 1;
  }
  if (matched === 0) return 0;

  const coverage = matched / qTokens.length;
  const precision = matched / tTokenSet.size;
  return coverage * 0.7 + precision * 0.3;
}

function isVerticalRatio(ratio?: number): boolean {
  return (
    typeof ratio === 'number' &&
    Number.isFinite(ratio) &&
    ratio >= MIN_VERTICAL_RATIO &&
    ratio <= MAX_VERTICAL_RATIO
  );
}

function getFramingTier(candidate: ScoredCoverCandidate): number {
  if (candidate.isVertical) return 0;
  if (
    typeof candidate.aspectRatio === 'number' &&
    candidate.aspectRatio > MAX_VERTICAL_RATIO &&
    candidate.aspectRatio <= 1.1
  ) {
    return 1;
  }
  if (candidate.aspectRatio === undefined) return 1;
  return 2;
}

function computeCandidateScore(candidate: ScoredCoverCandidate): number {
  const ratioPenalty =
    typeof candidate.aspectRatio === 'number'
      ? Math.abs(candidate.aspectRatio - IDEAL_RATIO) * 1.5
      : 0.4;
  return candidate.titleRelevance * 2.0 - ratioPenalty + candidate.qualityBonus;
}

async function resolveSteamVerticalCover(appId: number, fallbackUrl: string): Promise<string> {
  const candidates = [
    `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appId}/library_600x900_2x.jpg`,
    `https://cdn.akamai.steamstatic.com/steam/apps/${appId}/library_600x900.jpg`,
  ];

  for (const url of candidates) {
    try {
      const res = await fetchCoverResource(url, { method: 'HEAD' }, 2500);
      if (res.ok) return url;
    } catch {
      // Try next candidate
    }
  }
  return fallbackUrl;
}

async function searchSteamCovers(query: string): Promise<ScoredCoverCandidate[]> {
  try {
    const url = `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(query)}&l=spanish&cc=ES`;
    const res = await fetchCoverResource(url);
    if (!res.ok) return [];

    const data = (await res.json()) as {
      items?: Array<{ id: number; name: string; tiny_image?: string }>;
    };
    const queryWantsExtra = EXCLUDED_STEAM_EXTRA_RE.test(query);
    const items = (data.items ?? [])
      .filter((item) => queryWantsExtra || !EXCLUDED_STEAM_EXTRA_RE.test(item.name))
      .slice(0, 5);

    const resolved = await Promise.all(
      items.map(async (item): Promise<ScoredCoverCandidate> => {
        const fallback =
          item.tiny_image ??
          `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${item.id}/header.jpg`;
        const coverUrl = await resolveSteamVerticalCover(item.id, fallback);
        const isVertical = coverUrl.includes('library_600x900');
        const aspectRatio = isVertical ? IDEAL_RATIO : 460 / 215;
        return {
          title: item.name,
          coverUrl,
          source: 'Steam',
          aspectRatio,
          isVertical,
          titleRelevance: computeTitleRelevance(query, item.name),
          qualityBonus: isVertical ? 0.25 : 0,
        };
      }),
    );

    const verticals = resolved.filter((r) => r.isVertical);
    return verticals.length > 0 ? verticals : resolved;
  } catch {
    return [];
  }
}

function estimateNintendoAspectRatio(imageUrl: string): number | undefined {
  if (/\/05_packshots\/.*\/PS_NSwitch/i.test(imageUrl)) return 500 / 809;
  if (/\/05_packshots\/.*\/PS_(WiiU|Wii|GC)_/i.test(imageUrl)) return 500 / 705;
  if (/\/11_square_images\/|\/(SQ|1x1)_|\/PS_(GBA|NDS|3DS|GB|GBC)_/i.test(imageUrl)) return 1.0;
  if (/\/10_share_images\/|\/H2x1_/i.test(imageUrl)) return 2.0;
  return undefined;
}

async function searchNintendoCovers(query: string): Promise<ScoredCoverCandidate[]> {
  try {
    const url =
      `https://searching.nintendo-europe.com/es/select` +
      `?q=${encodeURIComponent(query)}&fq=type:GAME&rows=6&wt=json`;
    const res = await fetchCoverResource(url, undefined, 3500);
    if (!res.ok) return [];

    const data = (await res.json()) as {
      response?: {
        docs?: Array<{
          title?: string;
          image_url?: string;
        }>;
      };
    };

    const docs = data.response?.docs ?? [];
    const candidates: ScoredCoverCandidate[] = [];

    for (const doc of docs) {
      const title = doc.title?.trim();
      const imageUrl = doc.image_url?.trim();
      if (!title || !imageUrl) continue;
      if (EXCLUDED_TITLE_RE.test(title)) continue;

      const titleRelevance = computeTitleRelevance(query, title);
      if (titleRelevance < 0.45) continue;

      const aspectRatio = estimateNintendoAspectRatio(imageUrl);
      const isVertical = isVerticalRatio(aspectRatio);
      if (aspectRatio !== undefined && aspectRatio > 1.1) continue;

      candidates.push({
        title,
        coverUrl: imageUrl,
        source: 'Nintendo',
        aspectRatio,
        isVertical,
        titleRelevance,
        qualityBonus: isVertical ? 0.18 : 0,
      });
    }

    return candidates;
  } catch {
    return [];
  }
}

interface WikiImageAsset {
  source: string;
  width?: number;
  height?: number;
}

function pickBestWikiImage(
  original?: WikiImageAsset,
  thumbnail?: WikiImageAsset,
): { url: string; aspectRatio?: number; width?: number } | null {
  const validAssets = [original, thumbnail].filter(
    (asset): asset is WikiImageAsset =>
      Boolean(asset?.source) && !SVG_URL_RE.test(asset!.source),
  );
  if (validAssets.length === 0) return null;

  const orig = validAssets.find((a) => a === original);
  const thumb = validAssets.find((a) => a === thumbnail);

  const origRatio = orig?.width && orig?.height ? orig.width / orig.height : undefined;
  const thumbRatio = thumb?.width && thumb?.height ? thumb.width / thumb.height : undefined;

  if (orig && isVerticalRatio(origRatio) && (orig.width ?? 0) <= 1600) {
    return { url: orig.source, aspectRatio: origRatio, width: orig.width };
  }
  if (thumb && isVerticalRatio(thumbRatio)) {
    return { url: thumb.source, aspectRatio: thumbRatio, width: thumb.width };
  }
  if (orig && (orig.width ?? 0) <= 1600) {
    return { url: orig.source, aspectRatio: origRatio, width: orig.width };
  }
  const chosen = thumb ?? orig!;
  const chosenRatio =
    chosen.width && chosen.height ? chosen.width / chosen.height : undefined;
  return { url: chosen.source, aspectRatio: chosenRatio, width: chosen.width };
}

async function searchWikipediaCovers(query: string): Promise<ScoredCoverCandidate[]> {
  try {
    const searchTerm = `${query} video game`;
    const url =
      `https://en.wikipedia.org/w/api.php?action=query&generator=search` +
      `&gsrsearch=${encodeURIComponent(searchTerm)}&gsrlimit=6` +
      `&prop=pageimages&piprop=thumbnail|original&pithumbsize=600&pilicense=any&format=json&origin=*`;

    const res = await fetchCoverResource(url);
    if (!res.ok) return [];

    const data = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            title: string;
            index?: number;
            thumbnail?: WikiImageAsset;
            original?: WikiImageAsset;
          }
        >;
      };
    };

    const pages = Object.values(data.query?.pages ?? {}).sort(
      (a, b) => (a.index ?? 99) - (b.index ?? 99),
    );

    const candidates: ScoredCoverCandidate[] = [];
    for (const page of pages) {
      if (EXCLUDED_TITLE_RE.test(page.title)) continue;
      const cleanTitle = page.title.replace(/\s*\([^)]*video game\)$/i, '').trim();
      const titleRelevance = computeTitleRelevance(query, cleanTitle);
      if (titleRelevance < 0.35) continue;

      const bestImage = pickBestWikiImage(page.original, page.thumbnail);
      if (!bestImage) continue;

      const isVertical = isVerticalRatio(bestImage.aspectRatio);
      candidates.push({
        title: cleanTitle,
        coverUrl: bestImage.url,
        source: 'Wikipedia',
        aspectRatio: bestImage.aspectRatio,
        isVertical,
        titleRelevance,
        qualityBonus: bestImage.width && bestImage.width >= 400 ? 0.08 : 0,
      });
    }
    return candidates;
  } catch {
    return [];
  }
}

export async function searchGameCovers(query: string): Promise<CoverCandidate[]> {
  const cleaned = query.trim();
  if (cleaned.length < 2) return [];

  const [steam, nintendo, wiki] = await Promise.all([
    searchSteamCovers(cleaned),
    searchNintendoCovers(cleaned),
    searchWikipediaCovers(cleaned),
  ]);

  const ranked = [...steam, ...nintendo, ...wiki].sort((a, b) => {
    const tierDiff = getFramingTier(a) - getFramingTier(b);
    if (tierDiff !== 0) return tierDiff;
    return computeCandidateScore(b) - computeCandidateScore(a);
  });

  const seen = new Set<string>();
  const combined: CoverCandidate[] = [];

  for (const item of ranked) {
    if (seen.has(item.coverUrl)) continue;
    seen.add(item.coverUrl);
    combined.push({
      title: item.title,
      coverUrl: item.coverUrl,
      source: item.source,
    });
  }

  return combined.slice(0, 8);
}
