import { Hole } from '../types/hole'
import { HoleMap } from './HoleMap'
export function HoleDetail({hole}:{hole:Hole}){
 return <div className="space-y-3 p-4 border-t"><div className="flex justify-between"><h3 className="font-bold">Bahn {hole.hole_number}</h3><span className="text-xs px-2 py-1 rounded bg-neutral-200">{hole.data_source}</span></div><div className="grid grid-cols-2 gap-2 text-sm"><div>Par: <b>{hole.par??'offen'}</b></div><div>Länge: <b>{hole.distance_m?`${hole.distance_m} m`:'offen'}</b></div></div><HoleMap hole={hole} />{hole.notes&&<p className="text-xs opacity-70">{hole.notes}</p>}</div>
}
