import { useEffect, useMemo, useState, useCallback } from 'react';
import { BarChart3, Disc, Moon, Pause, Play, Sun } from 'lucide-react';
import { GlobeView } from './components/GlobeView';
import { SearchFilterBar } from './components/SearchFilterBar';
import { CourseDetailPanel } from './components/CourseDetailPanel';
import { StatsModal } from './components/StatsModal';
import { loadCourses } from './services/courseService';
import type { DiscGolfCourse, FilterState } from './types/course';
import { COURSE_TYPE_META, haversineDistanceKm } from './utils/geo';

const FAVORITES_KEY = 'discgolf_scout_favorites_v1';

export default function App() {
  const [courses, setCourses] = useState<DiscGolfCourse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [sourceLabel, setSourceLabel] = useState('');

  const [selectedCourse, setSelectedCourse] = useState<DiscGolfCourse | null>(null);
  const [focusTarget, setFocusTarget] = useState<{
    lat: number;
    lng: number;
    altitude?: number;
    ts: number;
  } | null>(null);

  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [isLocating, setIsLocating] = useState(false);

  const [autoRotate, setAutoRotate] = useState(true);
  const [isDark, setIsDark] = useState(true);
  const [statsOpen, setStatsOpen] = useState(false);

  const [favorites, setFavorites] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem(FAVORITES_KEY);
      return saved ? new Set(JSON.parse(saved) as string[]) : new Set();
    } catch {
      return new Set();
    }
  });

  const [filters, setFilters] = useState<FilterState>({
    query: '',
    continent: 'all',
    country: 'all',
    holesFilter: 'all',
    priceFilter: 'all',
    courseType: 'all',
    minRating: 0,
    onlyFavorites: false,
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  useEffect(() => {
    let active = true;
    loadCourses().then(({ courses: data, sourceLabel: label }) => {
      if (!active) return;
      setCourses(data);
      setSourceLabel(label);
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const toggleFavorite = useCallback((id: string) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(Array.from(next)));
      } catch {
        // Speicherfehler ignorieren
      }
      return next;
    });
  }, []);

  const filteredCourses = useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    return courses.filter((c) => {
      if (filters.onlyFavorites && !favorites.has(c.id)) return false;
      if (filters.continent !== 'all' && c.continent !== filters.continent) return false;
      if (filters.country !== 'all' && c.country !== filters.country) return false;
      if (filters.courseType !== 'all' && c.course_type !== filters.courseType) return false;
      if (filters.priceFilter === 'free' && !c.is_free) return false;
      if (filters.priceFilter === 'paid' && c.is_free) return false;
      if (filters.minRating > 0 && c.rating < filters.minRating) return false;

      if (filters.holesFilter !== 'all') {
        if (!c.holes) return false;
        if (filters.holesFilter === '9' && c.holes > 9) return false;
        if (filters.holesFilter === '18' && (c.holes < 10 || c.holes > 18)) return false;
        if (filters.holesFilter === '27+' && c.holes < 19) return false;
      }

      if (q) {
        const hit =
          c.name.toLowerCase().includes(q) ||
          (c.city && c.city.toLowerCase().includes(q)) ||
          c.country.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [courses, filters, favorites]);

  const handleSelectCourse = useCallback(
    (course: DiscGolfCourse) => {
      setAutoRotate(false);
      const withDistance =
        userLocation !== null
          ? {
              ...course,
              distanceKm: haversineDistanceKm(
                userLocation.lat,
                userLocation.lng,
                course.lat,
                course.lng
              ),
            }
          : course;
      setSelectedCourse(withDistance);
      setFocusTarget({ lat: course.lat, lng: course.lng, altitude: 0.35, ts: Date.now() });
    },
    [userLocation]
  );

  const handleLocateMe = useCallback(() => {
    if (!navigator.geolocation) {
      alert('Geolocation wird von diesem Browser nicht unterstützt.');
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        setUserLocation({ lat, lng });
        setAutoRotate(false);
        setFocusTarget({ lat, lng, altitude: 0.25, ts: Date.now() });

        let nearest: DiscGolfCourse | null = null;
        let minDist = Infinity;
        for (const c of filteredCourses) {
          const d = haversineDistanceKm(lat, lng, c.lat, c.lng);
          if (d < minDist) {
            minDist = d;
            nearest = { ...c, distanceKm: d };
          }
        }
        if (nearest) setSelectedCourse(nearest);
        setIsLocating(false);
      },
      () => {
        alert('Standortabfrage wurde abgelehnt oder ist fehlgeschlagen.');
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }, [filteredCourses]);

  return (
    <div className="relative h-screen w-screen select-none overflow-hidden">
      <GlobeView
        courses={filteredCourses}
        selectedCourse={selectedCourse}
        onSelectCourse={handleSelectCourse}
        focusTarget={focusTarget}
        userLocation={userLocation}
        autoRotate={autoRotate}
        isDark={isDark}
      />

      <header className="pointer-events-none fixed left-0 right-0 top-0 z-20 flex flex-col gap-3 p-3 sm:flex-row sm:items-start sm:justify-between sm:p-5">
        <div className="pointer-events-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 rounded-2xl border border-slate-300/80 bg-white/85 px-3.5 py-2 shadow-xl backdrop-blur-xl dark:border-slate-700/60 dark:bg-slate-900/80">
            <Disc
              className="h-6 w-6 animate-spin text-emerald-500 dark:text-emerald-400"
              style={{ animationDuration: '14s' }}
            />
            <div>
              <h1 className="text-sm font-bold tracking-tight text-slate-900 dark:text-white sm:text-base">
                Disc-Golf-Scout
              </h1>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                {isLoading
                  ? 'Lade Weltkarte…'
                  : `${filteredCourses.length.toLocaleString('de-DE')} Plätze • ${sourceLabel}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:hidden">
            <button
              type="button"
              onClick={() => setAutoRotate((r) => !r)}
              className="rounded-xl border border-slate-300/80 bg-white/85 p-2.5 text-slate-700 backdrop-blur-xl dark:border-slate-700/60 dark:bg-slate-900/80 dark:text-slate-200"
              aria-label={autoRotate ? 'Rotation pausieren' : 'Rotation starten'}
            >
              {autoRotate ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setStatsOpen(true)}
              className="rounded-xl border border-slate-300/80 bg-white/85 p-2.5 text-slate-700 backdrop-blur-xl dark:border-slate-700/60 dark:bg-slate-900/80 dark:text-slate-200"
              aria-label="Statistiken"
            >
              <BarChart3 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setIsDark((d) => !d)}
              className="rounded-xl border border-slate-300/80 bg-white/85 p-2.5 text-slate-700 backdrop-blur-xl dark:border-slate-700/60 dark:bg-slate-900/80 dark:text-slate-200"
              aria-label="Theme wechseln"
            >
              {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-sky-600" />}
            </button>
          </div>
        </div>

        <div className="pointer-events-auto flex w-full justify-center sm:max-w-md">
          <SearchFilterBar
            allCourses={courses}
            filteredCount={filteredCourses.length}
            filters={filters}
            onChangeFilters={setFilters}
            onSelectSuggestion={handleSelectCourse}
            onLocateMe={handleLocateMe}
            isLocating={isLocating}
          />
        </div>

        <div className="pointer-events-auto hidden items-center gap-2 sm:flex">
          <button
            type="button"
            onClick={() => setAutoRotate((r) => !r)}
            title={autoRotate ? 'Rotation pausieren' : 'Auto-Rotation starten'}
            className="flex items-center gap-1.5 rounded-xl border border-slate-300/80 bg-white/85 px-3 py-2 text-xs font-medium text-slate-700 backdrop-blur-xl transition hover:bg-white dark:border-slate-700/60 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {autoRotate ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {autoRotate ? 'Pause' : 'Rotate'}
          </button>

          <button
            type="button"
            onClick={() => setStatsOpen(true)}
            className="flex items-center gap-1.5 rounded-xl border border-slate-300/80 bg-white/85 px-3 py-2 text-xs font-medium text-slate-700 backdrop-blur-xl transition hover:bg-white dark:border-slate-700/60 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <BarChart3 className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400" />
            Statistik
          </button>

          <button
            type="button"
            onClick={() => setIsDark((d) => !d)}
            className="rounded-xl border border-slate-300/80 bg-white/85 p-2 text-slate-700 backdrop-blur-xl transition hover:bg-white dark:border-slate-700/60 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800"
            aria-label="Dark/Light Mode"
          >
            {isDark ? (
              <Sun className="h-4 w-4 text-amber-300" />
            ) : (
              <Moon className="h-4 w-4 text-sky-600" />
            )}
          </button>
        </div>
      </header>

      <div className="pointer-events-none fixed bottom-4 left-4 z-10 hidden flex-wrap gap-3 rounded-2xl border border-slate-300/80 bg-white/80 px-3.5 py-2 text-[11px] text-slate-700 backdrop-blur-xl dark:border-slate-700/60 dark:bg-slate-900/75 dark:text-slate-300 sm:flex">
        {Object.entries(COURSE_TYPE_META).map(([key, meta]) => (
          <div key={key} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: meta.color }} />
            <span>{meta.label}</span>
          </div>
        ))}
      </div>

      <CourseDetailPanel
        course={selectedCourse}
        isFavorite={selectedCourse ? favorites.has(selectedCourse.id) : false}
        onToggleFavorite={toggleFavorite}
        onClose={() => setSelectedCourse(null)}
      />

      <StatsModal
        isOpen={statsOpen}
        onClose={() => setStatsOpen(false)}
        courses={courses}
        onSelectCountry={(country) => setFilters((f) => ({ ...f, country }))}
      />
    </div>
  );
}
