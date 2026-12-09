import { useEffect, useMemo } from 'react';
import L from 'leaflet';
import {
  MapContainer,
  TileLayer,
  Marker,
  Polyline,
  useMap,
} from 'react-leaflet';
import type { Hole, GeoPoint } from '../types/hole';

interface HoleMapProps {
  hole: Hole;
}

function isValidPoint(point: GeoPoint | null | undefined): point is GeoPoint {
  return (
    point !== null &&
    point !== undefined &&
    Number.isFinite(point.lat) &&
    Number.isFinite(point.lng) &&
    point.lat >= -90 &&
    point.lat <= 90 &&
    point.lng >= -180 &&
    point.lng <= 180
  );
}

function createMarker(color: string, label: string) {
  return L.divIcon({
    className: '',
    html: `
      <div style="
        width:30px;
        height:30px;
        border:3px solid white;
        border-radius:50%;
        background:${color};
        color:white;
        display:flex;
        align-items:center;
        justify-content:center;
        font-size:11px;
        font-weight:bold;
        box-shadow:0 2px 8px rgba(0,0,0,.4);
      ">${label}</div>
    `,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

const teeIcon = createMarker('#16a34a', 'T');
const basketIcon = createMarker('#dc2626', 'K');

function calculateDistance(a: GeoPoint, b: GeoPoint): number {
  const R = 6371000;
  const toRad = (value: number) => (value * Math.PI) / 180;

  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const deltaLat = toRad(b.lat - a.lat);
  const deltaLng = toRad(b.lng - a.lng);

  const h =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(lat1) *
      Math.cos(lat2) *
      Math.sin(deltaLng / 2) ** 2;

  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function FitHoleBounds({
  positions,
}: {
  positions: L.LatLngExpression[];
}) {
  const map = useMap();

  useEffect(() => {
    if (positions.length === 1) {
      map.setView(positions[0], 17);
    } else if (positions.length > 1) {
      map.fitBounds(L.latLngBounds(positions), {
        padding: [35, 35],
        maxZoom: 18,
      });
    }
  }, [map, positions]);

  return null;
}

const sourceLabels: Record<string, string> = {
  gps_measurement: 'GPS-Messung',
  operator: 'Betreiberangabe',
  openstreetmap: 'OpenStreetMap',
  user_input: 'Nutzereingabe',
  udisc: 'UDisc',
  prototype: 'Prototyp / Demo',
};

export function HoleMap({ hole }: HoleMapProps) {
  const tee = isValidPoint(hole.tee) ? hole.tee : null;
  const basket = isValidPoint(hole.basket) ? hole.basket : null;

  const fairway = useMemo(
    () => (hole.fairway ?? []).filter(isValidPoint),
    [hole.fairway]
  );

  const linePositions = useMemo(() => {
    const points: GeoPoint[] = [];

    if (tee) points.push(tee);

    fairway.forEach((point) => {
      const previous = points[points.length - 1];

      if (
        !previous ||
        previous.lat !== point.lat ||
        previous.lng !== point.lng
      ) {
        points.push(point);
      }
    });

    if (basket) {
      const previous = points[points.length - 1];

      if (
        !previous ||
        previous.lat !== basket.lat ||
        previous.lng !== basket.lng
      ) {
        points.push(basket);
      }
    }

    return points;
  }, [tee, basket, fairway]);

  const positions = useMemo(
    () =>
      [
        ...(tee ? [[tee.lat, tee.lng] as L.LatLngExpression] : []),
        ...(basket ? [[basket.lat, basket.lng] as L.LatLngExpression] : []),
        ...fairway.map(
          (point) => [point.lat, point.lng] as L.LatLngExpression
        ),
      ],
    [tee, basket, fairway]
  );

  const center: L.LatLngExpression =
    tee
      ? [tee.lat, tee.lng]
      : basket
        ? [basket.lat, basket.lng]
        : [50, 10];

  const distance =
    tee && basket ? calculateDistance(tee, basket) : null;

  const sourceLabel =
    sourceLabels[hole.data_source] ?? 'Unbekannte Datenquelle';

  const hasCoordinates = positions.length > 0;

  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
      <div className="relative">
        {hasCoordinates ? (
          <MapContainer
            center={center}
            zoom={16}
            scrollWheelZoom={false}
            className="h-64 w-full z-0"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            <FitHoleBounds positions={positions} />

            {tee && (
              <Marker position={[tee.lat, tee.lng]} icon={teeIcon}>
              </Marker>
            )}

            {basket && (
              <Marker
                position={[basket.lat, basket.lng]}
                icon={basketIcon}
              />
            )}

            {linePositions.length >= 2 && (
              <Polyline
                positions={linePositions.map(
                  (point) => [point.lat, point.lng] as L.LatLngExpression
                )}
                pathOptions={{
                  color: '#16a34a',
                  weight: 5,
                  opacity: 0.85,
                  dashArray: fairway.length >= 2 ? undefined : '8 8',
                }}
              />
            )}
          </MapContainer>
        ) : (
          <div className="h-64 flex items-center justify-center bg-slate-100 dark:bg-slate-800 p-5 text-center">
            <div>
              <p className="font-semibold text-slate-700 dark:text-slate-200">
                Keine GPS-Daten vorhanden
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Für diese Bahn wurden noch keine gültigen Koordinaten hinterlegt.
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 bg-white p-3 text-xs dark:bg-slate-900">
        <div>
          <p className="font-semibold text-green-600 dark:text-green-400">
            T – Tee
          </p>
          <p className="mt-1 text-slate-500">
            {tee
              ? `${tee.lat.toFixed(5)}, ${tee.lng.toFixed(5)}`
              : 'Nicht vorhanden'}
          </p>
        </div>

        <div>
          <p className="font-semibold text-red-600 dark:text-red-400">
            K – Korb
          </p>
          <p className="mt-1 text-slate-500">
            {basket
              ? `${basket.lat.toFixed(5)}, ${basket.lng.toFixed(5)}`
              : 'Nicht vorhanden'}
          </p>
        </div>

        <div>
          <p className="text-slate-500">Entfernung Tee–Korb</p>
          <p className="mt-1 font-bold text-slate-800 dark:text-white">
            {distance !== null
              ? `${Math.round(distance)} m (Luftlinie)`
              : 'Nicht berechenbar'}
          </p>
        </div>

        <div>
          <p className="text-slate-500">Fairway</p>
          <p className="mt-1 font-bold text-slate-800 dark:text-white">
            {fairway.length} GPS-Punkte
          </p>
        </div>
      </div>

      <div className="border-t border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
        <div className="flex flex-wrap justify-between gap-2">
          <span className="text-slate-600 dark:text-slate-300">
            Datenquelle: {sourceLabel}
          </span>

          {hole.source_accuracy_m != null && (
            <span className="text-slate-500">
              Angegebene Genauigkeit: ±{hole.source_accuracy_m} m
            </span>
          )}
        </div>

        {hole.source_url && /^https?:\/\//i.test(hole.source_url) && (
          <a
            href={hole.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-block text-sky-600 hover:underline dark:text-sky-400"
          >
            Originalquelle öffnen ↗
          </a>
        )}
      </div>
    </div>
  );
}
