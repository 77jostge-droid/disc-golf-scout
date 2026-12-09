# Disc-Golf-Scout

Interaktive 3D-Weltkugel zur weltweiten Suche nach Disc-Golf-Plätzen auf Basis von React, TypeScript, TailwindCSS, Three.js (`react-globe.gl`) und OpenStreetMap.

## Voraussetzungen (z. B. Linux Mint 21.3)
- Node.js >= 20 LTS (z. B. via `nvm`)
- Browser mit aktiviertem WebGL

## Lokaler Start
```bash
npm install
npm run import:courses   # Erzeugt public/data/courses.json aus OpenStreetMap
npm run build            # Typprüfung + Produktions-Build
npm run dev              # Lokaler Entwicklungsserver
```

## Optional: Supabase
1. `cp .env.example .env` und Supabase-Keys eintragen.
2. `supabase/schema.sql` im Supabase SQL-Editor ausführen.
3. `npm run import:courses` erneut ausführen, um die Datenbank zu befüllen.
