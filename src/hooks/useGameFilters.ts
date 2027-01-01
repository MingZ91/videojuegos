import { useCallback, useMemo, useState } from 'react';
import {
  getAverageRating,
  type ActiveSection,
  type Game,
  type RatingFilterOption,
  type SortOption,
} from '../types';

export function useGameFilters(games: Game[]) {
  const [activeTab, setActiveTab] = useState<ActiveSection>('played');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPlatform, setSelectedPlatform] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('');
  const [selectedRating, setSelectedRating] = useState<RatingFilterOption>('');
  const [sortBy, setSortBy] = useState<SortOption>('date-desc');

  const playedGames = useMemo(
    () => games.filter((g) => g.status !== 'upcoming'),
    [games],
  );

  const upcomingGames = useMemo(
    () => games.filter((g) => g.status === 'upcoming'),
    [games],
  );

  const sectionGames = activeTab === 'upcoming' ? upcomingGames : playedGames;

  const availablePlatforms = useMemo(() => {
    const unique = new Set<string>();
    for (const g of sectionGames) {
      if (g.platform.trim()) unique.add(g.platform.trim());
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b, 'es'));
  }, [sectionGames]);

  const availableGenres = useMemo(() => {
    const unique = new Set<string>();
    for (const g of sectionGames) {
      const genre = (g.genre ?? '').trim();
      if (genre) unique.add(genre);
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b, 'es'));
  }, [sectionGames]);

  const filteredAndSortedGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = sectionGames.filter((g) => {
      const matchesName = !q || g.title.toLowerCase().includes(q);
      const matchesPlatform = !selectedPlatform || g.platform === selectedPlatform;
      const matchesGenre = !selectedGenre || (g.genre ?? '').trim() === selectedGenre;
      let matchesRating = true;
      if (activeTab === 'played' && selectedRating) {
        const avg = getAverageRating(g.ratings);
        if (avg === null) matchesRating = false;
        else if (selectedRating === '4.5') matchesRating = avg >= 4.5;
        else if (selectedRating === '4') matchesRating = avg >= 4;
        else if (selectedRating === '3') matchesRating = avg >= 3;
        else if (selectedRating === 'under-3') matchesRating = avg < 3;
      }
      return matchesName && matchesPlatform && matchesGenre && matchesRating;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'date-desc') {
        if (activeTab === 'upcoming') {
          return (
            (b.createdAt || '').localeCompare(a.createdAt || '') ||
            a.title.localeCompare(b.title, 'es')
          );
        }
        return b.playedDate.localeCompare(a.playedDate) || a.title.localeCompare(b.title, 'es');
      }
      if (sortBy === 'date-asc') {
        if (activeTab === 'upcoming') {
          return (
            (a.createdAt || '').localeCompare(b.createdAt || '') ||
            a.title.localeCompare(b.title, 'es')
          );
        }
        return a.playedDate.localeCompare(b.playedDate) || a.title.localeCompare(b.title, 'es');
      }
      if (sortBy === 'alpha-asc') {
        return a.title.localeCompare(b.title, 'es', { sensitivity: 'base' });
      }
      return b.title.localeCompare(a.title, 'es', { sensitivity: 'base' });
    });
  }, [sectionGames, searchQuery, selectedPlatform, selectedGenre, selectedRating, sortBy, activeTab]);

  const resetFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedPlatform('');
    setSelectedGenre('');
    setSelectedRating('');
  }, []);

  const handleTabChange = useCallback((nextTab: ActiveSection) => {
    setActiveTab((current) => {
      if (nextTab === current) return current;
      setSelectedPlatform('');
      setSelectedGenre('');
      setSelectedRating('');
      return nextTab;
    });
  }, []);

  return {
    activeTab,
    searchQuery,
    setSearchQuery,
    selectedPlatform,
    setSelectedPlatform,
    selectedGenre,
    setSelectedGenre,
    selectedRating,
    setSelectedRating,
    sortBy,
    setSortBy,
    resetFilters,
    handleTabChange,
    playedGames,
    upcomingGames,
    sectionGames,
    availablePlatforms,
    availableGenres,
    filteredAndSortedGames,
  };
}
