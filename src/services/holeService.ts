import { supabase } from '../lib/supabase'
import { Hole, MOCK_HOLE_1 } from '../types/hole'

export async function getHolesByCourse(courseId: string, courseName?: string): Promise<Hole[]> {
  try {
    const { data, error } = await supabase
      .from('disc_golf_holes')
      .select('*')
      .eq('course_id', courseId)
      .order('hole_number')
    if (error) throw error
    if (data && data.length > 0) {
      return data.map((row: any) => ({
        id: row.id,
        course_id: row.course_id,
        hole_number: row.hole_number,
        par: row.par,
        distance_m: row.distance_m,
        tee: row.tee_lat && row.tee_lng ? { lat: row.tee_lat, lng: row.tee_lng } : null,
        basket: row.basket_lat && row.basket_lng ? { lat: row.basket_lat, lng: row.basket_lng } : null,
        fairway: row.fairway_geojson?.coordinates ? row.fairway_geojson.coordinates.map((c: number[]) => ({ lng: c[0], lat: c[1] })) : null,
        data_source: row.data_source,
        source_url: row.source_url,
        source_accuracy_m: row.source_accuracy_m,
        notes: row.notes,
      }))
    }
  } catch (e) {
    console.warn('holes load failed', e)
  }
  // Fallback Prototyp für Skippervik wenn Tabelle noch leer
  const name = (courseName || '').toLowerCase()
  if (name.includes('skippervik') || courseId.toLowerCase().includes('skippervik')) {
    return [{ ...MOCK_HOLE_1, id: 'mock-skippervik-1' } as Hole]
  }
  return []
}
