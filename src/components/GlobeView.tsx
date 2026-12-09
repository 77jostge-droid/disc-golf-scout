import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import Globe, { type GlobeMethods } from 'react-globe.gl';
import Supercluster from 'supercluster';
import type { DiscGolfCourse } from '../types/course';
import { COURSE_TYPE_META, escapeHtml } from '../utils/geo';

interface GlobeViewProps {
  courses: DiscGolfCourse[];
  selectedCourse: DiscGolfCourse | null;
  onSelectCourse: (course: DiscGolfCourse) => void;
  focusTarget: { lat: number; lng: number; altitude?: number; ts: number } | null;
  userLocation: { lat: number; lng: number } | null;
  autoRotate: boolean;
  isDark: boolean;
}

interface GlobePointItem {
  id: string;
  lat: number;
  lng: number;
  isCluster: boolean;
  pointCount: number;
  clusterId?: number;
  course?: DiscGolfCourse;
  color: string;
  size: number;
  altitude: number;
}

export const GlobeView: React.FC<GlobeViewProps> = ({
  courses,
  selectedCourse,
  onSelectCourse,
  focusTarget,
  userLocation,
  autoRotate,
  isDark,
}) => {
  const globeRef = useRef<GlobeMethods | undefined>(undefined);
  const [dimensions, setDimensions] = useState({
    width: typeof window !== 'undefined' ? window.innerWidth : 1200,
    height: typeof window !== 'undefined' ? window.innerHeight : 800,
  });
  const [zoomLevel, setZoomLevel] = useState<number>(2);

  useEffect(() => {
    const handleResize = () =>
      setDimensions({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const applyOrbitControls = useCallback(() => {
    const controls = globeRef.current?.controls();
    if (!controls) return;
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 0.45;
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
  }, [autoRotate]);

  useEffect(() => {
    applyOrbitControls();
  }, [applyOrbitControls]);

  useEffect(() => {
    if (!focusTarget || !globeRef.current) return;
    globeRef.current.pointOfView(
      {
        lat: focusTarget.lat,
        lng: focusTarget.lng,
        altitude: focusTarget.altitude ?? 0.45,
      },
      1000
    );
  }, [focusTarget]);

  const clusterIndex = useMemo(() => {
    const sc = new Supercluster<{ course: DiscGolfCourse }>({
      radius: 42,
      maxZoom: 8,
      minPoints: 3,
    });
    const features = courses.map((course) => ({
      type: 'Feature' as const,
      properties: { course },
      geometry: {
        type: 'Point' as const,
        coordinates: [course.lng, course.lat] as [number, number],
      },
    }));
    sc.load(features);
    return sc;
  }, [courses]);

  const renderItems: GlobePointItem[] = useMemo(() => {
    if (zoomLevel >= 7) {
      return courses.map((course) => {
        const isSelected = selectedCourse?.id === course.id;
        return {
          id: course.id,
          lat: course.lat,
          lng: course.lng,
          isCluster: false,
          pointCount: 1,
          course,
          color: isSelected
            ? isDark
              ? '#ffffff'
              : '#0f172a'
            : COURSE_TYPE_META[course.course_type].color,
          size: isSelected ? 0.55 : 0.24,
          altitude: isSelected ? 0.06 : 0.012,
        };
      });
    }

    const clusters = clusterIndex.getClusters([-180, -85, 180, 85], zoomLevel);
    return clusters.map((feature) => {
      const [lng, lat] = feature.geometry.coordinates;
      const props = feature.properties as {
        cluster?: boolean;
        cluster_id?: number;
        point_count?: number;
        course?: DiscGolfCourse;
      };

      if (props.cluster && props.point_count) {
        const count = props.point_count;
        const size = Math.min(1.4, 0.32 + Math.log10(count) * 0.34);
        return {
          id: `cluster-${props.cluster_id}`,
          lat,
          lng,
          isCluster: true,
          pointCount: count,
          clusterId: props.cluster_id,
          color: count > 200 ? '#ec4899' : count > 40 ? '#8b5cf6' : '#06b6d4',
          size,
          altitude: 0.02 + Math.min(0.08, Math.log10(count) * 0.02),
        };
      }

      const course = props.course!;
      const isSelected = selectedCourse?.id === course.id;
      return {
        id: course.id,
        lat: course.lat,
        lng: course.lng,
        isCluster: false,
        pointCount: 1,
        course,
        color: isSelected
          ? isDark
            ? '#ffffff'
            : '#0f172a'
          : COURSE_TYPE_META[course.course_type].color,
        size: isSelected ? 0.5 : 0.26,
        altitude: isSelected ? 0.06 : 0.015,
      };
    });
  }, [clusterIndex, courses, zoomLevel, selectedCourse, isDark]);

  const ringsData = useMemo(() => {
    const rings: Array<{ lat: number; lng: number; color: string; maxR: number }> = [];
    if (selectedCourse) {
      rings.push({
        lat: selectedCourse.lat,
        lng: selectedCourse.lng,
        color: '#34d399',
        maxR: 3.5,
      });
    }
    if (userLocation) {
      rings.push({
        lat: userLocation.lat,
        lng: userLocation.lng,
        color: '#38bdf8',
        maxR: 2.5,
      });
    }
    return rings;
  }, [selectedCourse, userLocation]);

  const handleZoom = useCallback((pov: { lat: number; lng: number; altitude: number }) => {
    const alt = Math.max(0.08, pov.altitude);
    let nextZoom = 2;
    if (alt < 0.25) nextZoom = 8;
    else if (alt < 0.45) nextZoom = 6;
    else if (alt < 0.8) nextZoom = 5;
    else if (alt < 1.3) nextZoom = 4;
    else if (alt < 1.9) nextZoom = 3;
    setZoomLevel((prev) => (prev === nextZoom ? prev : nextZoom));
  }, []);

  const handlePointClick = useCallback(
    (obj: object) => {
      const item = obj as GlobePointItem;
      if (item.isCluster && item.clusterId !== undefined) {
        const expansionZoom = Math.min(8, clusterIndex.getClusterExpansionZoom(item.clusterId));
        const targetAlt = Math.max(0.18, 2.2 / Math.pow(1.45, expansionZoom - 1));
        globeRef.current?.pointOfView({ lat: item.lat, lng: item.lng, altitude: targetAlt }, 800);
      } else if (item.course) {
        onSelectCourse(item.course);
      }
    },
    [clusterIndex, onSelectCourse]
  );

  const formatTooltip = useCallback((obj: object) => {
    const item = obj as GlobePointItem;
    if (item.isCluster) {
      return `
        <div style="background:rgba(15,23,42,0.92);color:#f8fafc;padding:6px 10px;border-radius:8px;border:1px solid rgba(148,163,184,0.3);font-size:12px;">
          <strong>${item.pointCount.toLocaleString('de-DE')} Disc-Golf-Plätze</strong><br/>
          <span style="color:#94a3b8;">Klicken zum Hineinzoomen</span>
        </div>`;
    }
    const c = item.course!;
    const meta = COURSE_TYPE_META[c.course_type];
    const safeName = escapeHtml(c.name);
    const safeLocation = escapeHtml(`${c.city ? `${c.city}, ` : ''}${c.country}`);
    const safeTypeLabel = escapeHtml(meta.label);

    return `
      <div style="background:rgba(15,23,42,0.94);color:#f8fafc;padding:8px 12px;border-radius:10px;border:1px solid rgba(148,163,184,0.28);font-size:12px;max-width:240px;">
        <div style="font-weight:600;margin-bottom:2px;">${safeName}</div>
        <div style="color:#94a3b8;font-size:11px;">${safeLocation}</div>
        <div style="margin-top:4px;display:flex;gap:6px;align-items:center;font-size:11px;">
          <span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:${meta.color};"></span>
          <span>${safeTypeLabel}</span>
          ${c.holes ? `<span>• ${c.holes} Bahnen</span>` : ''}
        </div>
      </div>`;
  }, []);

  return (
    <div className="fixed inset-0 z-0">
      <Globe
        ref={globeRef}
        width={dimensions.width}
        height={dimensions.height}
        onGlobeReady={applyOrbitControls}
        globeImageUrl={
          isDark
            ? 'https://cdn.jsdelivr.net/npm/three-globe/example/img/earth-night.jpg'
            : 'https://cdn.jsdelivr.net/npm/three-globe/example/img/earth-blue-marble.jpg'
        }
        bumpImageUrl="https://cdn.jsdelivr.net/npm/three-globe/example/img/earth-topology.png"
        backgroundImageUrl={
          isDark
            ? 'https://cdn.jsdelivr.net/npm/three-globe/example/img/night-sky.png'
            : undefined
        }
        backgroundColor={isDark ? '#020617' : '#dbeafe'}
        atmosphereColor={isDark ? '#38bdf8' : '#60a5fa'}
        atmosphereAltitude={0.18}
        pointsData={renderItems}
        pointLat="lat"
        pointLng="lng"
        pointColor="color"
        pointRadius="size"
        pointAltitude="altitude"
        pointsTransitionDuration={250}
        pointLabel={formatTooltip}
        onPointClick={handlePointClick}
        ringsData={ringsData}
        ringLat="lat"
        ringLng="lng"
        ringColor="color"
        ringMaxRadius="maxR"
        ringPropagationSpeed={2.5}
        ringRepeatPeriod={900}
        onZoom={handleZoom}
      />
    </div>
  );
};
