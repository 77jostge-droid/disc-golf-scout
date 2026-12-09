import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  SlidersHorizontal,
  Crosshair,
  X,
  Heart,
  MapPin,
} from 'lucide-react';
import type { CourseType, DiscGolfCourse, FilterState } from '../types/course';
import { COURSE_TYPE_META } from '../utils/geo';

interface SearchFilterBarProps {
  allCourses: DiscGolfCourse[];
  filteredCount: number;
  filters: FilterState;
  onChangeFilters: (next: FilterState) => void;
  onSelectSuggestion: (course: DiscGolfCourse) => void;
  onLocateMe: () => void;
  isLocating: boolean;
}

export const SearchFilterBar: React.FC<SearchFilterBarProps> = ({
  allCourses,
  filteredCount,
  filters,
  onChangeFilters,
  onSelectSuggestion,
  onLocateMe,
  isLocating,
}) => {
  const [showFilters, setShowFilters] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (blurTimerRef.current) {
        clearTimeout(blurTimerRef.current);
      }
    };
  }, []);

  const { continents, countries } = useMemo(() => {
    const contSet = new Set<string>();
    const countrySet = new Set<string>();
    for (const c of allCourses) {
      if (c.continent) contSet.add(c.continent);
      if (c.country) countrySet.add(c.country);
    }
    return {
      continents: Array.from(contSet).sort(),
      countries: Array.from(countrySet).sort((a, b) => a.localeCompare(b, 'de')),
    };
  }, [allCourses]);

  const suggestions = useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    if (q.length < 2) return [];
    const hits: DiscGolfCourse[] = [];
    for (const c of allCourses) {
      if (
        c.name.toLowerCase().includes(q) ||
        (c.city && c.city.toLowerCase().includes(q)) ||
        c.country.toLowerCase().includes(q)
      ) {
        hits.push(c);
        if (hits.length >= 8) break;
      }
    }
    return hits;
  }, [allCourses, filters.query]);

  const activeFilterCount =
    (filters.continent !== 'all' ? 1 : 0) +
    (filters.country !== 'all' ? 1 : 0) +
    (filters.holesFilter !== 'all' ? 1 : 0) +
    (filters.priceFilter !== 'all' ? 1 : 0) +
    (filters.courseType !== 'all' ? 1 : 0) +
    (filters.minRating > 0 ? 1 : 0) +
    (filters.onlyFavorites ? 1 : 0);

  return (
    <div className="w-full max-w-md space-y-2">
      <div className="relative flex items-center gap-2 rounded-2xl border border-slate-300/80 bg-white/90 p-1.5 shadow-2xl backdrop-blur-xl dark:border-slate-700/60 dark:bg-slate-900/85">
        <Search className="ml-2.5 h-4 w-4 shrink-0 text-slate-400" />
        <input
          type="text"
          value={filters.query}
          onFocus={() => {
            if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
            setIsFocused(true);
          }}
          onBlur={() => {
            blurTimerRef.current = setTimeout(() => setIsFocused(false), 180);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setIsFocused(false);
            } else if (e.key === 'Enter' && suggestions.length > 0) {
              onSelectSuggestion(suggestions[0]);
              setIsFocused(false);
            }
          }}
          onChange={(e) => onChangeFilters({ ...filters, query: e.target.value })}
          placeholder="Platz, Stadt oder Land suchen…"
          className="w-full bg-transparent text-sm text-slate-900 placeholder-slate-400 focus:outline-none dark:text-slate-100"
        />
        {filters.query && (
          <button
            type="button"
            onClick={() => onChangeFilters({ ...filters, query: '' })}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Suche leeren"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        <button
          type="button"
          onClick={onLocateMe}
          disabled={isLocating}
          title="In meiner Nähe"
          className="flex items-center gap-1.5 rounded-xl bg-sky-500/15 px-2.5 py-1.5 text-xs font-medium text-sky-700 transition hover:bg-sky-500/25 disabled:opacity-50 dark:bg-sky-500/20 dark:text-sky-400 dark:hover:bg-sky-500/30"
        >
          <Crosshair className={`h-4 w-4 ${isLocating ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Nähe</span>
        </button>

        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          title="Filter öffnen"
          aria-expanded={showFilters}
          className={`relative rounded-xl p-2 transition ${
            showFilters || activeFilterCount > 0
              ? 'bg-emerald-500/20 text-emerald-700 dark:bg-emerald-500/25 dark:text-emerald-400'
              : 'text-slate-500 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-800/60'
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" />
          {activeFilterCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-bold text-slate-950">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      <AnimatePresence>
        {isFocused && suggestions.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white/95 shadow-2xl backdrop-blur-xl dark:border-slate-700/70 dark:bg-slate-900/95"
          >
            {suggestions.map((course) => (
              <button
                key={course.id}
                type="button"
                onMouseDown={() => onSelectSuggestion(course)}
                className="flex w-full items-center justify-between border-b border-slate-200/80 px-3.5 py-2.5 text-left transition last:border-none hover:bg-slate-100 dark:border-slate-800/80 dark:hover:bg-slate-800/70"
              >
                <div className="min-w-0 pr-3">
                  <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                    {course.name}
                  </p>
                  <p className="flex items-center gap-1 truncate text-xs text-slate-500 dark:text-slate-400">
                    <MapPin className="h-3 w-3 shrink-0" />
                    {course.city ? `${course.city}, ` : ''}
                    {course.country}
                  </p>
                </div>
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: COURSE_TYPE_META[course.course_type].color }}
                />
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white/95 p-3.5 text-xs text-slate-700 shadow-2xl backdrop-blur-xl dark:border-slate-700/70 dark:bg-slate-900/90 dark:text-slate-200"
          >
            <div className="mb-2.5 flex items-center justify-between">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                Filter ({filteredCount.toLocaleString('de-DE')} Treffer)
              </span>
              <button
                type="button"
                onClick={() =>
                  onChangeFilters({
                    query: filters.query,
                    continent: 'all',
                    country: 'all',
                    holesFilter: 'all',
                    priceFilter: 'all',
                    courseType: 'all',
                    minRating: 0,
                    onlyFavorites: false,
                  })
                }
                className="text-sky-600 hover:underline dark:text-sky-400"
              >
                Zurücksetzen
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={filters.continent}
                onChange={(e) => onChangeFilters({ ...filters, continent: e.target.value })}
                className="rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2 focus:outline-none dark:border-slate-700 dark:bg-slate-800/90"
              >
                <option value="all">Alle Kontinente</option>
                {continents.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={filters.country}
                onChange={(e) => onChangeFilters({ ...filters, country: e.target.value })}
                className="rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2 focus:outline-none dark:border-slate-700 dark:bg-slate-800/90"
              >
                <option value="all">Alle Länder</option>
                {countries.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={filters.holesFilter}
                onChange={(e) =>
                  onChangeFilters({
                    ...filters,
                    holesFilter: e.target.value as FilterState['holesFilter'],
                  })
                }
                className="rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2 focus:outline-none dark:border-slate-700 dark:bg-slate-800/90"
              >
                <option value="all">Alle Bahnen</option>
                <option value="9">Bis 9 Bahnen</option>
                <option value="18">10 – 18 Bahnen</option>
                <option value="27+">19+ Bahnen</option>
              </select>

              <select
                value={filters.priceFilter}
                onChange={(e) =>
                  onChangeFilters({
                    ...filters,
                    priceFilter: e.target.value as FilterState['priceFilter'],
                  })
                }
                className="rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2 focus:outline-none dark:border-slate-700 dark:bg-slate-800/90"
              >
                <option value="all">Alle Preise</option>
                <option value="free">Nur kostenlos</option>
                <option value="paid">Pay-to-Play</option>
              </select>

              <select
                value={filters.courseType}
                onChange={(e) =>
                  onChangeFilters({
                    ...filters,
                    courseType: e.target.value as CourseType | 'all',
                  })
                }
                className="rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2 focus:outline-none dark:border-slate-700 dark:bg-slate-800/90"
              >
                <option value="all">Alle Platz-Typen</option>
                <option value="permanent">Permanent</option>
                <option value="free">Kostenlos (OSM)</option>
                <option value="seasonal">Saisonal</option>
                <option value="pay_to_play">Pay-to-Play</option>
              </select>

              <select
                value={filters.minRating}
                onChange={(e) =>
                  onChangeFilters({ ...filters, minRating: Number(e.target.value) })
                }
                className="rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2 focus:outline-none dark:border-slate-700 dark:bg-slate-800/90"
              >
                <option value={0}>Alle Bewertungen</option>
                <option value={4}>Ab 4.0 ★</option>
                <option value={4.5}>Ab 4.5 ★</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() =>
                onChangeFilters({ ...filters, onlyFavorites: !filters.onlyFavorites })
              }
              className={`mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl border py-2 font-medium transition ${
                filters.onlyFavorites
                  ? 'border-rose-500/50 bg-rose-500/15 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300'
                  : 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${filters.onlyFavorites ? 'fill-rose-500' : ''}`} />
              Nur meine Favoriten anzeigen
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
