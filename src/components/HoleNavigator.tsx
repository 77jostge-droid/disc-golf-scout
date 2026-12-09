export function HoleNavigator({total,active,onSelect}:{total:number;active:number;onSelect:(n:number)=>void}){
 return <div className="flex gap-1 overflow-x-auto py-2">{Array.from({length:total},(_,i)=>i+1).map(n=><button key={n} onClick={()=>onSelect(n)} className={`px-3 py-1 rounded text-sm border ${active===n?'bg-black text-white':'bg-white'}`}>Bahn {n}</button>)}</div>
}
