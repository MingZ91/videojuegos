import { useCallback, useEffect, useRef, useState } from 'react';
import { searchCoversApi } from '../api/gamesApi';
import type { CoverCandidate } from '../types';

interface UseCoverSearchOptions {
  title: string;
  autoSearch: boolean;
  initialManualCoverTouched: boolean;
  onAutoSelectCover: (coverUrl: string) => void;
  onAutoGenre?: (genre: string) => void;
}

export function useCoverSearch({
  title,
  autoSearch,
  initialManualCoverTouched,
  onAutoSelectCover,
  onAutoGenre,
}: UseCoverSearchOptions) {
  const [candidates, setCandidates] = useState<CoverCandidate[]>([]);
  const [searchingCovers, setSearchingCovers] = useState(false);
  const [coverStatus, setCoverStatus] = useState('');

  const manualCoverTouchedRef = useRef<boolean>(initialManualCoverTouched);
  const abortRef = useRef<AbortController | null>(null);
  const onAutoSelectRef = useRef(onAutoSelectCover);
  onAutoSelectRef.current = onAutoSelectCover;
  const onAutoGenreRef = useRef(onAutoGenre);
  onAutoGenreRef.current = onAutoGenre;

  const markCoverTouched = useCallback(() => {
    manualCoverTouchedRef.current = true;
  }, []);

  const runCoverSearch = useCallback(async (query: string, autoPickFirst: boolean) => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setCandidates([]);
      setCoverStatus('');
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setSearchingCovers(true);
    setCoverStatus('Buscando portadas...');
    try {
      const results = await searchCoversApi(trimmed, controller.signal);
      setCandidates(results);
      if (results.length === 0) {
        setCoverStatus('No se encontraron portadas automáticas. Puedes pegar una URL abajo.');
      } else {
        setCoverStatus(`Se encontraron ${results.length} portadas. Pulsa una para elegirla.`);
        if (autoPickFirst && !manualCoverTouchedRef.current) {
          onAutoSelectRef.current(results[0].coverUrl);
        }
        const detectedGenre = results[0]?.genre || results.find((r) => r.genre)?.genre;
        if (detectedGenre) {
          onAutoGenreRef.current?.(detectedGenre);
        }
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      setCoverStatus('No se pudo conectar con el buscador de portadas.');
    } finally {
      if (abortRef.current === controller) {
        setSearchingCovers(false);
      }
    }
  }, []);

  // Automatic cover lookup while typing a new game title
  useEffect(() => {
    if (!autoSearch) return;
    const trimmed = title.trim();
    if (trimmed.length < 3) return;

    const timer = window.setTimeout(() => {
      void runCoverSearch(trimmed, true);
    }, 550);

    return () => window.clearTimeout(timer);
  }, [title, autoSearch, runCoverSearch]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  return {
    candidates,
    searchingCovers,
    coverStatus,
    runCoverSearch,
    markCoverTouched,
  };
}
