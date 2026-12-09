CREATE TABLE IF NOT EXISTS public.disc_golf_courses (
  id TEXT PRIMARY KEY,
  osm_id BIGINT,
  osm_type TEXT CHECK (osm_type IN ('node', 'way', 'relation')),
  name TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  country_code TEXT NOT NULL DEFAULT 'XX',
  country TEXT NOT NULL DEFAULT 'Unbekannt',
  continent TEXT NOT NULL DEFAULT 'Other',
  city TEXT,
  address TEXT,
  holes INTEGER,
  par INTEGER,
  course_type TEXT NOT NULL CHECK (course_type IN ('permanent', 'seasonal', 'pay_to_play', 'free')),
  is_free BOOLEAN NOT NULL DEFAULT true,
  fee_description TEXT,
  opening_hours TEXT,
  website TEXT,
  image_url TEXT,
  rating NUMERIC(2,1) DEFAULT 4.0,
  source TEXT NOT NULL DEFAULT 'osm',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_courses_country ON public.disc_golf_courses (country_code);
CREATE INDEX IF NOT EXISTS idx_courses_continent ON public.disc_golf_courses (continent);
CREATE INDEX IF NOT EXISTS idx_courses_type ON public.disc_golf_courses (course_type);
CREATE INDEX IF NOT EXISTS idx_courses_coords ON public.disc_golf_courses (lat, lng);

ALTER TABLE public.disc_golf_courses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read access"
  ON public.disc_golf_courses
  FOR SELECT
  USING (true);
