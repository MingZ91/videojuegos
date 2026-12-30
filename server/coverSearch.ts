export interface CoverCandidate {
  title: string;
  coverUrl: string;
  source: 'Steam' | 'Wikipedia';
}

const FETCH_TIMEOUT_MS = 4500;

async function fetchWithTimeout(url: string, init?: RequestInit, timeoutMs = FETCH_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        'User-Agent': 'VideojuegosArchive/1.0 (local personal library)',
        ...(init?.headers ?? {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function resolveSteamVerticalCover(appId: number, fallbackUrl: string): Promise<string> {
  const candidates = [
    `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appId}/library_600x900_2x.jpg`,
    `https://cdn.akamai.steamstatic.com/steam/apps/${appId}/library_600x900.jpg`,
  ];

  for (const url of candidates) {
    try {
      const res = await fetchWithTimeout(url, { method: 'HEAD' }, 2500);
      if (res.ok) return url;
    } catch {
      // Try next candidate
    }
  }
  return fallbackUrl;
}

async function searchSteamCovers(query: string): Promise<CoverCandidate[]> {
  try {
    const url = `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(query)}&l=spanish&cc=ES`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) return [];

    const data = (await res.json()) as {
      items?: Array<{ id: number; name: string; tiny_image?: string }>;
    };
    const items = (data.items ?? []).slice(0, 5);

    const resolved = await Promise.all(
      items.map(async (item) => {
        const fallback =
          item.tiny_image ??
          `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${item.id}/header.jpg`;
        const coverUrl = await resolveSteamVerticalCover(item.id, fallback);
        const isVertical = coverUrl.includes('library_600x900');
        return {
          title: item.name,
          coverUrl,
          source: 'Steam' as const,
          isVertical,
        };
      }),
    );

    const verticals = resolved.filter((r) => r.isVertical);
    const chosen = verticals.length > 0 ? verticals : resolved;
    return chosen.map(({ title, coverUrl, source }) => ({ title, coverUrl, source }));
  } catch {
    return [];
  }
}

async function searchWikipediaCovers(query: string): Promise<CoverCandidate[]> {
  try {
    const searchTerm = `${query} video game`;
    const url =
      `https://en.wikipedia.org/w/api.php?action=query&generator=search` +
      `&gsrsearch=${encodeURIComponent(searchTerm)}&gsrlimit=6` +
      `&prop=pageimages&piprop=thumbnail|original&pithumbsize=600&pilicense=any&format=json&origin=*`;

    const res = await fetchWithTimeout(url);
    if (!res.ok) return [];

    const data = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            title: string;
            index?: number;
            thumbnail?: { source: string };
            original?: { source: string };
          }
        >;
      };
    };

    const pages = Object.values(data.query?.pages ?? {}).sort(
      (a, b) => (a.index ?? 99) - (b.index ?? 99),
    );

    const candidates: CoverCandidate[] = [];
    for (const page of pages) {
      if (/^list of\b/i.test(page.title)) continue;
      const imgUrl = page.thumbnail?.source ?? page.original?.source;
      if (!imgUrl) continue;
      if (imgUrl.toLowerCase().endsWith('.svg')) continue;
      candidates.push({
        title: page.title.replace(/\s*\(video game\)$/i, ''),
        coverUrl: imgUrl,
        source: 'Wikipedia',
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

  const [steam, wiki] = await Promise.all([
    searchSteamCovers(cleaned),
    searchWikipediaCovers(cleaned),
  ]);

  const seen = new Set<string>();
  const combined: CoverCandidate[] = [];

  for (const item of [...steam, ...wiki]) {
    if (seen.has(item.coverUrl)) continue;
    seen.add(item.coverUrl);
    combined.push(item);
  }

  return combined.slice(0, 8);
}
