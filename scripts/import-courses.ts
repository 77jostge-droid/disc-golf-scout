import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { iso1A2Code, feature as regionFeature } from '@rapideditor/country-coder';

type CourseType = 'permanent' | 'seasonal' | 'pay_to_play' | 'free';

interface RawOverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

interface ImportedCourse {
  id: string;
  osm_id: number | null;
  osm_type: 'node' | 'way' | 'relation' | null;
  name: string;
  lat: number;
  lng: number;
  country_code: string;
  country: string;
  continent: string;
  city: string | null;
  address: string | null;
  holes: number | null;
  par: number | null;
  course_type: CourseType;
  is_free: boolean;
  fee_description: string | null;
  opening_hours: string | null;
  website: string | null;
  image_url: string | null;
  rating: number;
  source: string;
  updated_at: string;
}

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

const OVERPASS_QUERY = `
[out:json][timeout:180];
(
  nwr["leisure"="disc_golf_course"];
  nwr["sport"="disc_golf"]["leisure"!="pitch"]["disc_golf"!~"^(tee|basket|hole)$"];
);
out center tags;
`;

const regionNamesDe = new Intl.DisplayNames(['de'], { type: 'region' });

const M49_TO_CONTINENT: Record<string, string> = {
  '150': 'Europe',
  '021': 'North America',
  '013': 'North America',
  '029': 'North America',
  '005': 'South America',
  '142': 'Asia',
  '009': 'Oceania',
  '002': 'Africa',
};

function resolveContinent(lng: number, lat: number): string {
  const feature = regionFeature([lng, lat]);
  const groups = feature?.properties?.groups ?? [];
  for (const code of ['021', '013', '029', '005', '150', '142', '009', '002']) {
    if (groups.includes(code)) return M49_TO_CONTINENT[code];
  }
  return 'Other';
}

function resolveCountry(lng: number, lat: number, tagCountry?: string): { code: string; name: string } {
  const iso =
    iso1A2Code([lng, lat]) || (tagCountry?.length === 2 ? tagCountry.toUpperCase() : null);
  if (!iso) return { code: 'XX', name: tagCountry || 'International' };
  try {
    return { code: iso, name: regionNamesDe.of(iso) || iso };
  } catch {
    return { code: iso, name: iso };
  }
}

function resolveImageUrl(tags: Record<string, string>): string | null {
  const raw = tags.image || tags.wikimedia_commons;
  if (!raw) return null;
  if (raw.startsWith('http://') || raw.startsWith('https://')) {
    if (raw.includes('commons.wikimedia.org/wiki/File:')) {
      const file = raw.split('File:')[1];
      return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=800`;
    }
    return raw;
  }
  if (raw.startsWith('File:')) {
    return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(raw.slice(5))}?width=800`;
  }
  return null;
}

function classifyCourse(tags: Record<string, string>): {
  type: CourseType;
  isFree: boolean;
  feeDesc: string | null;
} {
  const fee = tags.fee?.toLowerCase();
  const seasonal = tags.seasonal?.toLowerCase();
  const access = tags.access?.toLowerCase();

  const isPaid = fee === 'yes' || fee === 'donation' || access === 'customers';
  if (seasonal === 'yes' || seasonal === 'winter' || seasonal === 'summer') {
    return {
      type: 'seasonal',
      isFree: !isPaid,
      feeDesc: tags.charge || (isPaid ? 'Kostenpflichtig (Saisonal)' : 'Saisonal kostenlos'),
    };
  }
  if (isPaid) {
    return {
      type: 'pay_to_play',
      isFree: false,
      feeDesc: tags.charge || 'Pay-to-Play / Tagesgebühr',
    };
  }
  if (fee === 'no' || access === 'yes' || access === 'public') {
    return { type: 'free', isFree: true, feeDesc: 'Kostenlos & öffentlich' };
  }
  return {
    type: 'permanent',
    isFree: true,
    feeDesc: tags.charge || 'Permanent (vermutlich kostenlos)',
  };
}

function parseInteger(val?: string): number | null {
  if (!val) return null;
  const match = val.match(/\d+/);
  if (!match) return null;
  const num = Number.parseInt(match[0], 10);
  return Number.isFinite(num) && num > 0 && num <= 72 ? num : null;
}

function computeHeuristicRating(tags: Record<string, string>, holes: number | null): number {
  let score = 3.8;
  if (holes && holes >= 18) score += 0.4;
  if (tags.website) score += 0.2;
  if (tags.opening_hours) score += 0.1;
  if (tags.image || tags.wikimedia_commons) score += 0.2;
  if (tags.operator || tags.club) score += 0.2;
  return Number(Math.min(5.0, score).toFixed(1));
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function metadataScore(c: ImportedCourse): number {
  return (
    (c.holes ? 2 : 0) +
    (c.website ? 1 : 0) +
    (c.address ? 1 : 0) +
    (c.name !== 'Disc Golf Course' ? 1 : 0)
  );
}

function deduplicateCourses(courses: ImportedCourse[]): ImportedCourse[] {
  const CELL_DEG = 0.002;
  const buckets = new Map<string, ImportedCourse[]>();
  const output: ImportedCourse[] = [];

  for (const c of courses) {
    const gx = Math.floor(c.lat / CELL_DEG);
    const gy = Math.floor(c.lng / CELL_DEG);

    let duplicateIdx = -1;
    for (let dx = -1; dx <= 1 && duplicateIdx === -1; dx++) {
      for (let dy = -1; dy <= 1 && duplicateIdx === -1; dy++) {
        const list = buckets.get(`${gx + dx}_${gy + dy}`);
        if (!list) continue;
        for (const candidate of list) {
          if (haversineMeters(c.lat, c.lng, candidate.lat, candidate.lng) < 180) {
            duplicateIdx = output.indexOf(candidate);
            break;
          }
        }
      }
    }

    if (duplicateIdx === -1) {
      output.push(c);
      const key = `${gx}_${gy}`;
      const list = buckets.get(key) ?? [];
      list.push(c);
      buckets.set(key, list);
    } else if (metadataScore(c) > metadataScore(output[duplicateIdx])) {
      output[duplicateIdx] = c;
    }
  }

  return output;
}

async function fetchOverpassData(): Promise<RawOverpassElement[]> {
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      console.log(`Frage Overpass API ab: ${endpoint}`);
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: new URLSearchParams({ data: OVERPASS_QUERY }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { elements: RawOverpassElement[] };
      console.log(`Empfangen: ${json.elements.length} Roh-Elemente.`);
      return json.elements;
    } catch (err) {
      console.warn(`Fehler bei ${endpoint}:`, (err as Error).message);
    }
  }
  throw new Error('Alle Overpass-Endpunkte sind aktuell nicht erreichbar.');
}

async function loadOptionalCsvSupplement(): Promise<ImportedCourse[]> {
  const csvPath = path.resolve(process.cwd(), 'scripts/pdga-supplement.csv');
  try {
    const raw = await fs.readFile(csvPath, 'utf-8');
    const lines = raw.split(/\r?\n/).filter(Boolean).slice(1);
    const now = new Date().toISOString();
    return lines
      .map((line, idx) => {
        const [name, latStr, lngStr, city, holesStr, isFreeStr, website] = parseCsvLine(line);
        const lat = Number.parseFloat(latStr ?? '');
        const lng = Number.parseFloat(lngStr ?? '');
        const isFree = isFreeStr !== 'false';
        const { code, name: countryName } = resolveCountry(lng, lat);
        return {
          id: `pdga-${idx}-${lat.toFixed(4)}`,
          osm_id: null,
          osm_type: null,
          name: name || 'Disc Golf Course',
          lat,
          lng,
          country_code: code,
          country: countryName,
          continent: resolveContinent(lng, lat),
          city: city || null,
          address: city || null,
          holes: parseInteger(holesStr),
          par: null,
          course_type: (isFree ? 'permanent' : 'pay_to_play') as CourseType,
          is_free: isFree,
          fee_description: isFree ? 'Kostenlos' : 'Pay-to-Play',
          opening_hours: null,
          website: website || null,
          image_url: null,
          rating: 4.2,
          source: 'pdga-csv',
          updated_at: now,
        };
      })
      .filter((c) => Number.isFinite(c.lat) && Number.isFinite(c.lng));
  } catch {
    return [];
  }
}

async function main() {
  const elements = await fetchOverpassData();
  const now = new Date().toISOString();

  const osmCourses: ImportedCourse[] = [];
  for (const el of elements) {
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (lat === undefined || lng === undefined) continue;

    const tags = el.tags ?? {};
    const { code, name: country } = resolveCountry(lng, lat, tags['addr:country']);
    const continent = resolveContinent(lng, lat);
    const holes = parseInteger(tags.holes ?? tags['disc_golf:holes']);
    const par = parseInteger(tags.par ?? tags['disc_golf:par']);
    const { type, isFree, feeDesc } = classifyCourse(tags);

    const city = tags['addr:city'] || tags['addr:town'] || tags['addr:village'] || null;
    const street = [tags['addr:street'], tags['addr:housenumber']].filter(Boolean).join(' ');
    const address = [street, tags['addr:postcode'], city].filter(Boolean).join(', ') || city;

    osmCourses.push({
      id: `osm-${el.type}-${el.id}`,
      osm_id: el.id,
      osm_type: el.type,
      name:
        tags.name ||
        tags['name:de'] ||
        tags['name:en'] ||
        (city ? `Disc Golf ${city}` : 'Disc Golf Course'),
      lat: Number(lat.toFixed(5)),
      lng: Number(lng.toFixed(5)),
      country_code: code,
      country,
      continent,
      city,
      address,
      holes,
      par,
      course_type: type,
      is_free: isFree,
      fee_description: feeDesc,
      opening_hours: tags.opening_hours || null,
      website: tags.website || tags['contact:website'] || null,
      image_url: resolveImageUrl(tags),
      rating: computeHeuristicRating(tags, holes),
      source: 'osm',
      updated_at: now,
    });
  }

  const supplement = await loadOptionalCsvSupplement();
  const merged = deduplicateCourses([...osmCourses, ...supplement]);
  console.log(`Finaler bereinigter Datensatz: ${merged.length} Disc-Golf-Plätze.`);

  const outDir = path.resolve(process.cwd(), 'public/data');
  await fs.mkdir(outDir, { recursive: true });
  await fs.writeFile(path.join(outDir, 'courses.json'), JSON.stringify(merged));
  console.log('Gespeichert: public/data/courses.json');

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && supabaseServiceKey) {
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const BATCH_SIZE = 500;
    for (let i = 0; i < merged.length; i += BATCH_SIZE) {
      const batch = merged.slice(i, i + BATCH_SIZE);
      const { error } = await supabase
        .from('disc_golf_courses')
        .upsert(batch, { onConflict: 'id' });
      if (error) {
        console.error(`Supabase-Fehler bei Batch ${i}:`, error.message);
      }
    }
    console.log('Supabase-Synchronisation abgeschlossen.');
  } else {
    console.log('Hinweis: SUPABASE_SERVICE_ROLE_KEY nicht gesetzt – nur lokales JSON aktualisiert.');
  }
}

main().catch((err) => {
  console.error('Import fehlgeschlagen:', err);
  process.exit(1);
});
