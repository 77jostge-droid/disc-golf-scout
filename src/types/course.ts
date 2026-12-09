export type CourseType = 'permanent' | 'seasonal' | 'pay_to_play' | 'free';

export interface DiscGolfCourse {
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
  updated_at?: string;
  distanceKm?: number;
}

export interface FilterState {
  query: string;
  continent: string;
  country: string;
  holesFilter: 'all' | '9' | '18' | '27+';
  priceFilter: 'all' | 'free' | 'paid';
  courseType: CourseType | 'all';
  minRating: number;
  onlyFavorites: boolean;
}
