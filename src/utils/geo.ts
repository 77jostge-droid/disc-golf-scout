import type { CourseType } from '../types/course';

export const COURSE_TYPE_META: Record<
  CourseType,
  { label: string; color: string; badgeClass: string }
> = {
  permanent: {
    label: 'Permanent',
    color: '#10b981',
    badgeClass:
      'bg-emerald-500/15 text-emerald-700 border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-300',
  },
  free: {
    label: 'Kostenlos',
    color: '#38bdf8',
    badgeClass:
      'bg-sky-500/15 text-sky-700 border-sky-500/40 dark:bg-sky-500/20 dark:text-sky-300',
  },
  seasonal: {
    label: 'Saisonal',
    color: '#f59e0b',
    badgeClass:
      'bg-amber-500/15 text-amber-700 border-amber-500/40 dark:bg-amber-500/20 dark:text-amber-300',
  },
  pay_to_play: {
    label: 'Pay-to-Play',
    color: '#f43f5e',
    badgeClass:
      'bg-rose-500/15 text-rose-700 border-rose-500/40 dark:bg-rose-500/20 dark:text-rose-300',
  },
};

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;

  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function getOsmUrl(course: {
  osm_id: number | null;
  osm_type: string | null;
  lat: number;
  lng: number;
}): string {
  if (course.osm_id && course.osm_type) {
    return `https://www.openstreetmap.org/${course.osm_type}/${course.osm_id}`;
  }
  return `https://www.openstreetmap.org/?mlat=${course.lat}&mlon=${course.lng}#map=16/${course.lat}/${course.lng}`;
}

export function getGoogleMapsDirectionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

export function getDiscGolfSceneSearchUrl(name: string): string {
  return `https://www.discgolfscene.com/courses?q=${encodeURIComponent(name)}`;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
