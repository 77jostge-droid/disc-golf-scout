import { createClient } from '@supabase/supabase-js';
import type { DiscGolfCourse } from '../types/course';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

const DEMO_FALLBACK: DiscGolfCourse[] = [
  {
    id: 'demo-potsdam',
    osm_id: 2420004,
    osm_type: 'relation',
    name: 'Discgolf-Parcours Volkspark Potsdam',
    lat: 52.4228,
    lng: 13.0588,
    country_code: 'DE',
    country: 'Deutschland',
    continent: 'Europe',
    city: 'Potsdam',
    address: 'Georg-Hermann-Allee 101, 14469 Potsdam',
    holes: 18,
    par: 54,
    course_type: 'pay_to_play',
    is_free: false,
    fee_description: 'Parkeintritt Volkspark (ca. 1,50 €)',
    opening_hours: '05:00-23:00',
    website: 'https://www.volkspark-potsdam.de',
    image_url: null,
    rating: 4.6,
    source: 'osm',
  },
  {
    id: 'demo-nokia',
    osm_id: 4100001,
    osm_type: 'node',
    name: 'Nokia DiscGolfPark (The Beast)',
    lat: 61.4772,
    lng: 23.5046,
    country_code: 'FI',
    country: 'Finnland',
    continent: 'Europe',
    city: 'Nokia',
    address: 'Hinttalankatu 6, 37100 Nokia',
    holes: 18,
    par: 64,
    course_type: 'permanent',
    is_free: true,
    fee_description: 'Kostenlos',
    opening_hours: '24/7',
    website: null,
    image_url: null,
    rating: 4.9,
    source: 'osm',
  },
  {
    id: 'demo-maple-hill',
    osm_id: 4100002,
    osm_type: 'node',
    name: 'Maple Hill Disc Golf',
    lat: 42.2647,
    lng: -71.8942,
    country_code: 'US',
    country: 'Vereinigte Staaten',
    continent: 'North America',
    city: 'Leicester',
    address: '132 Marshall St, Leicester, MA 01524',
    holes: 18,
    par: 60,
    course_type: 'pay_to_play',
    is_free: false,
    fee_description: 'Tagesgebühr (Tee-Time erforderlich)',
    opening_hours: '07:00-20:00',
    website: 'https://www.maplehilldiscgolf.com',
    image_url: null,
    rating: 5.0,
    source: 'osm',
  },
];

export async function loadCourses(): Promise<{
  courses: DiscGolfCourse[];
  sourceLabel: string;
}> {
  try {
    const res = await fetch('/data/courses.json', { cache: 'force-cache' });
    if (res.ok) {
      const data = (await res.json()) as DiscGolfCourse[];
      if (Array.isArray(data) && data.length > 0) {
        return { courses: data, sourceLabel: 'OSM-Cache' };
      }
    }
  } catch {
    // Fallback zu Supabase prüfen
  }

  if (supabaseUrl && supabaseAnonKey) {
    try {
      const supabase = createClient(supabaseUrl, supabaseAnonKey);
      const allRows: DiscGolfCourse[] = [];
      const pageSize = 1000;
      let from = 0;

      while (true) {
        const { data, error } = await supabase
          .from('disc_golf_courses')
          .select('*')
          .range(from, from + pageSize - 1);

        if (error || !data || data.length === 0) break;
        allRows.push(...(data as DiscGolfCourse[]));
        if (data.length < pageSize) break;
        from += pageSize;
      }

      if (allRows.length > 0) {
        return { courses: allRows, sourceLabel: 'Supabase Live-DB' };
      }
    } catch {
      // Weiter zum Demo-Fallback
    }
  }

  return {
    courses: DEMO_FALLBACK,
    sourceLabel: 'Demo-Daten (npm run import:courses ausführen)',
  };
}
