import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Heart,
  Navigation,
  ExternalLink,
  MapPin,
  Clock,
  Coins,
  Star,
  Flag,
  Copy,
  Check,
  AlertCircle,
  Globe,
  Info,
} from 'lucide-react';

import type { DiscGolfCourse } from '../types/course';
import {
  COURSE_TYPE_META,
  getDiscGolfSceneSearchUrl,
  getGoogleMapsDirectionsUrl,
  getOsmUrl,
} from '../utils/geo';
import { getHolesByCourse } from '../services/holeService';
import { Hole } from '../types/hole';
import { HoleDetail } from './HoleDetail';
import { HoleNavigator } from './HoleNavigator';

interface CourseDetailPanelProps {
  course: DiscGolfCourse | null;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onClose: () => void;
}

function getSafeHttpUrl(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : trimmed.includes('://')
      ? trimmed
      : `https://${trimmed}`;

  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export const CourseDetailPanel: React.FC<CourseDetailPanelProps> = ({
  course,
  isFavorite,
  onToggleFavorite,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [holes, setHoles] = useState<Hole[]>([]);
  const [activeHole, setActiveHole] = useState<number>(1);
  const [holesLoading, setHolesLoading] = useState<boolean>(false);

  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
    };
  }, []);

  useEffect(() => {
    setCopied(false);
    setCopyError(false);
    setImageFailed(false);

    if (copyTimer.current) {
      clearTimeout(copyTimer.current);
      copyTimer.current = null;
    }
  }, [course?.id]);

  useEffect(() => {
    if (!course?.id) {
      setHoles([]);
      return;
    }
    setHolesLoading(true);
    getHolesByCourse(course.id, course.name).then((h) => {
      setHoles(h);
      if (h.length > 0) setActiveHole(h[0].hole_number);
      setHolesLoading(false);
    });
  }, [course?.id, course?.name]);

  useEffect(() => {
    if (!course) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [course, onClose]);

  const handleCopyCoords = async (lat: number, lng: number) => {
    const coords = `${lat}, ${lng}`;
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Zwischenablage nicht verfügbar');
      }
      await navigator.clipboard.writeText(coords);

      setCopied(true);
      setCopyError(false);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => {
        setCopied(false);
        copyTimer.current = null;
      }, 2000);
    } catch (error) {
      console.error('Koordinaten konnten nicht kopiert werden:', error);
      setCopied(false);
      setCopyError(true);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => {
        setCopyError(false);
        copyTimer.current = null;
      }, 3000);
    }
  };

  const courseTypeMeta = course ? COURSE_TYPE_META[course.course_type] : undefined;
  const courseTypeLabel = courseTypeMeta?.label ?? 'Disc-Golf-Platz';

  const rating =
    course && typeof course.rating === 'number' && Number.isFinite(course.rating)
      ? course.rating.toFixed(1)
      : 'k. A.';

  const address = course
    ? course.address || course.city || course.country || 'Adresse nicht verfügbar'
    : '';

  const coordinates = course
    ? `${course.lat.toFixed(5)}, ${course.lng.toFixed(5)}`
    : '';

  const distance =
    course &&
    typeof course.distanceKm === 'number' &&
    Number.isFinite(course.distanceKm)
      ? `${course.distanceKm.toFixed(1)} km entfernt`
      : null;

  const fee = course
    ? course.fee_description || (course.is_free ? 'Kostenlos' : 'Kostenpflichtig')
    : '';

  const safeWebsiteUrl = course ? getSafeHttpUrl(course.website) : null;

  return (
    <AnimatePresence mode="wait">
      {course && (
        <motion.aside
          key={course.id}
          role="dialog"
          aria-modal="false"
          aria-labelledby="course-detail-title"
          initial={{ opacity: 0, x: 40, y: 20 }}
          animate={{ opacity: 1, x: 0, y: 0 }}
          exit={{ opacity: 0, x: 40, y: 20 }}
          transition={{ type: 'spring', damping: 26, stiffness: 280 }}
          className="fixed bottom-3 left-3 right-3 z-30 max-h-[78vh] overflow-y-auto rounded-3xl border border-slate-200 bg-white/95 p-5 text-slate-800 shadow-2xl backdrop-blur-2xl dark:border-slate-700/70 dark:bg-slate-900/95 dark:text-slate-100 sm:bottom-6 sm:left-auto sm:right-6 sm:top-20 sm:max-h-[calc(100vh-6.5rem)] sm:w-96"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                  courseTypeMeta?.badgeClass ??
                  'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {courseTypeLabel}
              </span>

              <h2
                id="course-detail-title"
                className="mt-2 text-lg font-bold leading-snug text-slate-900 dark:text-white"
              >
                {course.name}
              </h2>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => onToggleFavorite(course.id)}
                title={isFavorite ? 'Aus Favoriten entfernen' : 'Zu Favoriten hinzufügen'}
                aria-label={isFavorite ? 'Aus Favoriten entfernen' : 'Zu Favoriten hinzufügen'}
                aria-pressed={isFavorite}
                className={`rounded-xl p-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 ${
                  isFavorite
                    ? 'bg-rose-500/15 text-rose-500 dark:bg-rose-500/20 dark:text-rose-400'
                    : 'bg-slate-100 text-slate-500 hover:text-rose-500 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-rose-300'
                }`}
              >
                <Heart className={`h-4 w-4 ${isFavorite ? 'fill-rose-500 dark:fill-rose-400' : ''}`} />
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="Detailansicht schließen"
                className="rounded-xl bg-slate-100 p-2 text-slate-500 transition hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {course.image_url && !imageFailed && (
            <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800">
              <img
                src={course.image_url}
                alt={`Ansicht des Disc-Golf-Platzes ${course.name}`}
                loading="lazy"
                className="h-40 w-full object-cover transition duration-500 hover:scale-105"
                onError={() => setImageFailed(true)}
              />
            </div>
          )}

          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="flex items-center justify-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                <Flag className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400" />
                Bahnen
              </div>
              <div className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                {course.holes ?? 'k. A.'}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="text-xs text-slate-500 dark:text-slate-400">Par</div>
              <div className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                {course.par ?? 'k. A.'}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="flex items-center justify-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                Rating
              </div>
              <div className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                {rating}
              </div>
            </div>
          </div>

          <div className="mt-5 space-y-3 text-sm">
            <div className="flex items-start gap-2.5 text-slate-700 dark:text-slate-300">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-sky-500 dark:text-sky-400" />
              <div className="min-w-0">
                <p className="font-medium text-slate-900 dark:text-white">{address}</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {[course.country, course.continent, distance].filter(Boolean).join(' • ')}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950/50">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-500">GPS-Koordinaten</p>
                  <p className="mt-0.5 break-all font-mono text-xs text-slate-700 dark:text-slate-300">
                    {coordinates}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopyCoords(course.lat, course.lng)}
                  aria-label="GPS-Koordinaten kopieren"
                  className="flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-sky-600 transition hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 dark:text-sky-400 dark:hover:bg-slate-800"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copied ? 'Kopiert' : 'Kopieren'}
                </button>
              </div>

              {copyError && (
                <p role="alert" className="mt-2 flex items-center gap-1.5 text-xs text-rose-500 dark:text-rose-400">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  Kopieren nicht möglich. Bitte HTTPS prüfen.
                </p>
              )}
            </div>

            <div className="flex items-start gap-2.5 text-slate-700 dark:text-slate-300">
              <Coins className="mt-0.5 h-4 w-4 shrink-0 text-amber-500 dark:text-amber-400" />
              <div>
                <p className="text-xs text-slate-500">Eintritt / Gebühren</p>
                <p className="mt-0.5">{fee}</p>
              </div>
            </div>

            {course.opening_hours && (
              <div className="flex items-start gap-2.5 text-slate-700 dark:text-slate-300">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500 dark:text-emerald-400" />
                <div>
                  <p className="text-xs text-slate-500">Öffnungszeiten</p>
                  <p className="mt-0.5">{course.opening_hours}</p>
                </div>
              </div>
            )}

            {safeWebsiteUrl && (
              <div className="flex items-start gap-2.5 text-slate-700 dark:text-slate-300">
                <Globe className="mt-0.5 h-4 w-4 shrink-0 text-sky-500 dark:text-sky-400" />
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">Internetauftritt</p>
                  <a
                    href={safeWebsiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-0.5 block break-all text-sky-600 hover:underline dark:text-sky-300"
                  >
                    {safeWebsiteUrl}
                  </a>
                </div>
              </div>
            )}

            <div className="flex items-start gap-2 rounded-xl bg-slate-100 p-3 text-xs text-slate-600 dark:bg-slate-800/50 dark:text-slate-400">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-500 dark:text-sky-400" />
              <p>
                Platzinformationen können sich ändern. Bitte prüfe Gebühren und
                Öffnungszeiten vor deinem Besuch beim Betreiber.
              </p>
            </div>
          </div>

          <a
            href={getGoogleMapsDirectionsUrl(course.lat, course.lng)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Route zu ${course.name} mit Google Maps planen`}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 active:scale-[0.98]"
          >
            <Navigation className="h-4 w-4" />
            Route planen
            <ExternalLink className="h-3.5 w-3.5" />
          </a>

          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <a
              href={getOsmUrl(course)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-100 py-3 text-slate-800 transition hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              OpenStreetMap
              <ExternalLink className="h-3 w-3" />
            </a>

            <a
              href={getDiscGolfSceneSearchUrl(course.name)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-100 py-3 text-slate-800 transition hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              DiscGolfScene
              <ExternalLink className="h-3 w-3" />
            </a>

            {safeWebsiteUrl && (
              <a
                href={safeWebsiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="col-span-2 flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-100 py-3 text-sky-700 transition hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800/70 dark:text-sky-300 dark:hover:bg-slate-800"
              >
                Offizielle Website
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>

          {/* === BAHNANSICHT - Tee / Korb / Fairway getrennt + Herkunft === */}
          <div className="mt-6 border-t border-slate-200 pt-4 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Flag className="h-4 w-4 text-emerald-500" />
              Bahnansicht
            </h3>
            {holesLoading && <p className="mt-3 text-xs text-slate-500">Bahnen laden...</p>}
            {!holesLoading && holes.length === 0 && (
              <p className="mt-3 text-xs text-slate-500">Noch keine Bahndaten für diesen Platz. Für Skippervik wird Bahn 1 als Prototyp angezeigt.</p>
            )}
            {holes.length > 0 && (
              <>
                <HoleNavigator total={holes.length} active={activeHole} onSelect={setActiveHole} />
                {holes.filter(h => h.hole_number === activeHole).map(h => (
                  <HoleDetail key={h.id} hole={h} />
                ))}
              </>
            )}
          </div>

          <div className="mt-4 border-t border-slate-200 pt-3 text-center dark:border-slate-800">
            <p className="text-[10px] text-slate-500">Disc-Golf-Scout · Platzdetails</p>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
