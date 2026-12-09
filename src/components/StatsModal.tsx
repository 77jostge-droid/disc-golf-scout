import React, { useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BarChart3, X } from 'lucide-react';
import type { DiscGolfCourse } from '../types/course';

interface StatsModalProps {
  isOpen: boolean;
  onClose: () => void;
  courses: DiscGolfCourse[];
  onSelectCountry: (country: string) => void;
}

export const StatsModal: React.FC<StatsModalProps> = ({
  isOpen,
  onClose,
  courses,
  onSelectCountry,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const { topCountries, totalCountries, freeShare } = useMemo(() => {
    const counts = new Map<string, number>();
    let freeCount = 0;

    for (const c of courses) {
      counts.set(c.country, (counts.get(c.country) ?? 0) + 1);
      if (c.is_free) freeCount++;
    }

    const sorted = Array.from(counts.entries())
      .map(([country, count]) => ({ country, count }))
      .sort((a, b) => b.count - a.count);

    return {
      topCountries: sorted.slice(0, 12),
      totalCountries: sorted.length,
      freeShare: courses.length ? Math.round((freeCount / courses.length) * 100) : 0,
    };
  }, [courses]);

  const maxCount = topCountries[0]?.count || 1;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Globale Statistiken"
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.94, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl dark:border-slate-700/70 dark:bg-slate-900 dark:text-slate-100"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <BarChart3 className="h-5 w-5 text-emerald-500 dark:text-emerald-400" />
                <h3 className="text-lg font-bold">Globale Statistiken</h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Statistik schließen"
                className="rounded-xl bg-slate-100 p-2 text-slate-500 hover:text-slate-900 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-2xl bg-slate-100 p-3 dark:bg-slate-800/70">
                <div className="text-xs text-slate-500 dark:text-slate-400">Plätze gesamt</div>
                <div className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">
                  {courses.length.toLocaleString('de-DE')}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-100 p-3 dark:bg-slate-800/70">
                <div className="text-xs text-slate-500 dark:text-slate-400">Länder</div>
                <div className="mt-1 text-xl font-bold text-sky-600 dark:text-sky-400">
                  {totalCountries}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-100 p-3 dark:bg-slate-800/70">
                <div className="text-xs text-slate-500 dark:text-slate-400">Kostenlos</div>
                <div className="mt-1 text-xl font-bold text-amber-600 dark:text-amber-400">
                  {freeShare}%
                </div>
              </div>
            </div>

            <p className="mb-3 mt-5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Top 12 Länder nach Anzahl der Plätze (Klick filtert Globus)
            </p>

            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {topCountries.map(({ country, count }) => (
                <button
                  key={country}
                  type="button"
                  onClick={() => {
                    onSelectCountry(country);
                    onClose();
                  }}
                  className="group block w-full text-left"
                >
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-medium text-slate-800 group-hover:text-emerald-600 dark:text-slate-200 dark:group-hover:text-emerald-400">
                      {country}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {count.toLocaleString('de-DE')}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-400 transition-all group-hover:brightness-110"
                      style={{ width: `${Math.max(4, (count / maxCount) * 100)}%` }}
                    />
                  </div>
                </button>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
