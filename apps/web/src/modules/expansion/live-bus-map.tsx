'use client';

import * as React from 'react';
import { motion } from 'motion/react';
import {
  Compass,
  Crosshair,
  Layers,
  MapPin,
  Minus,
  Navigation,
  Plus,
  Radio,
  RotateCcw,
} from 'lucide-react';
import {
  calculateBearingDeg,
  calculateStopEtas,
  createGeoProjector,
  easeInOutCubic,
  lerpAngleDeg,
  lerpCoord,
  type ExpansionTrip,
  type TripPingRecord,
} from '@manara/domain';
import { Button, StatusText } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

interface LiveBusMapProps {
  language: 'ar' | 'en';
  trips: ExpansionTrip[];
  pings: TripPingRecord[];
  selectedTripId: string;
  selectedStopId: string | null;
  isSimulating: boolean;
  onSelectTrip: (tripId: string) => void;
  onSelectStop: (stopId: string | null) => void;
}

interface InterpolatedBusPose {
  lat: number;
  lng: number;
  heading: number;
}

interface AnimationTrack {
  from: InterpolatedBusPose;
  to: InterpolatedBusPose;
  startMs: number;
  durationMs: number;
}

const ROUTE_COLORS: Record<string, string> = {
  'R-01': '#0a4da2',
  'R-02': '#6366f1',
  'R-03': '#0d9488',
  'R-04': '#64748b',
};

const DISTRICTS: Array<{ lat: number; lng: number; en: string; ar: string }> = [
  { lat: 24.812, lng: 46.638, en: 'AL-MALQA', ar: 'حي الملقا' },
  { lat: 24.794, lng: 46.684, en: 'AL-NARJIS', ar: 'حي النرجس' },
  { lat: 24.773, lng: 46.638, en: 'HITTIN', ar: 'حي حطين' },
  { lat: 24.748, lng: 46.695, en: 'AL-SAHAFAH', ar: 'الصحافة' },
  { lat: 24.736, lng: 46.606, en: 'AL-NAKHEEL', ar: 'النخيل' },
  { lat: 24.702, lng: 46.716, en: 'SULAIMANIYAH', ar: 'السليمانية' },
  { lat: 24.682, lng: 46.664, en: 'AL-OLAYA', ar: 'العليا' },
];

const CAMPUS_COORD = { lat: 24.7136, lng: 46.6753 };
const VIEW_W = 860;
const VIEW_H = 470;

function computeTripHeading(trip: ExpansionTrip, pings: TripPingRecord[]): number {
  const nextStop = trip.stops.find((s) => s.sequence === trip.currentStopSeq + 1);
  if (nextStop) {
    return calculateBearingDeg(trip.currentLat, trip.currentLng, nextStop.lat, nextStop.lng);
  }
  const tripPings = pings.filter((p) => p.tripId === trip.id);
  if (tripPings.length > 0) {
    const latest = [...tripPings].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0];
    return latest.heading;
  }
  return 0;
}

export function LiveBusMap({
  language,
  trips,
  pings,
  selectedTripId,
  selectedStopId,
  isSimulating,
  onSelectTrip,
  onSelectStop,
}: LiveBusMapProps) {
  const isAr = language === 'ar';
  const [scope, setScope] = React.useState<'fleet' | 'selected'>('fleet');
  const [zoom, setZoom] = React.useState<number>(1);
  const [showTrails, setShowTrails] = React.useState<boolean>(true);
  const [poses, setPoses] = React.useState<Record<string, InterpolatedBusPose>>(() => {
    const init: Record<string, InterpolatedBusPose> = {};
    for (const t of trips) {
      init[t.id] = {
        lat: t.currentLat,
        lng: t.currentLng,
        heading: computeTripHeading(t, pings),
      };
    }
    return init;
  });

  const tracksRef = React.useRef<Record<string, AnimationTrack>>({});
  const currentPosesRef = React.useRef<Record<string, InterpolatedBusPose>>(poses);
  const rafRef = React.useRef<number | null>(null);

  // Build smooth interpolation tracks whenever target GPS coordinates update
  React.useEffect(() => {
    const now = performance.now();
    let needsAnim = false;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const immediateUpdates: Record<string, InterpolatedBusPose> = {};
    let hasImmediate = false;

    for (const trip of trips) {
      const targetHeading = computeTripHeading(trip, pings);
      const target: InterpolatedBusPose = {
        lat: trip.currentLat,
        lng: trip.currentLng,
        heading: targetHeading,
      };
      const current = currentPosesRef.current[trip.id];
      if (!current || prefersReduced) {
        immediateUpdates[trip.id] = target;
        currentPosesRef.current[trip.id] = target;
        hasImmediate = true;
        delete tracksRef.current[trip.id];
        continue;
      }
      const deltaLat = Math.abs(current.lat - target.lat);
      const deltaLng = Math.abs(current.lng - target.lng);
      const deltaHeading = Math.abs(current.heading - target.heading);
      if (deltaLat > 1e-6 || deltaLng > 1e-6 || deltaHeading > 0.5) {
        tracksRef.current[trip.id] = {
          from: { ...current },
          to: target,
          startMs: now,
          durationMs: 1450,
        };
        needsAnim = true;
      }
    }

    if (!needsAnim) {
      if (hasImmediate) {
        rafRef.current = window.requestAnimationFrame(() => {
          setPoses((prev) => ({ ...prev, ...immediateUpdates }));
        });
      }
      return;
    }

    const tick = (frameNow: number) => {
      const next: Record<string, InterpolatedBusPose> = { ...currentPosesRef.current };
      let stillActive = false;
      for (const [id, track] of Object.entries(tracksRef.current)) {
        const rawT = Math.min(1, (frameNow - track.startMs) / track.durationMs);
        const eased = easeInOutCubic(rawT);
        const pt = lerpCoord(track.from, track.to, eased);
        const heading = lerpAngleDeg(track.from.heading, track.to.heading, eased);
        next[id] = { lat: pt.lat, lng: pt.lng, heading };
        if (rawT < 1) {
          stillActive = true;
        } else {
          delete tracksRef.current[id];
        }
      }
      currentPosesRef.current = next;
      setPoses(next);
      if (stillActive) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };

    if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    rafRef.current = window.requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [trips, pings]);

  const selectedTrip = trips.find((t) => t.id === selectedTripId) ?? trips[0] ?? null;
  const visibleTrips = React.useMemo(
    () => (scope === 'selected' && selectedTrip ? [selectedTrip] : trips),
    [scope, selectedTrip, trips]
  );

  const allGeoPoints = React.useMemo(() => {
    const pts: Array<{ lat: number; lng: number }> = [CAMPUS_COORD];
    for (const trip of visibleTrips) {
      for (const s of trip.stops) pts.push({ lat: s.lat, lng: s.lng });
      pts.push({ lat: trip.currentLat, lng: trip.currentLng });
    }
    return pts;
  }, [visibleTrips]);

  const projector = React.useMemo(
    () => createGeoProjector(allGeoPoints, VIEW_W, VIEW_H, scope === 'selected' ? 68 : 56),
    [allGeoPoints, scope]
  );

  // Subtle decorative road axes anchored to projected geographic coordinates
  const roadPaths = React.useMemo(() => {
    const roads = [
      // King Fahad Road corridor (north-south)
      [{ lat: 24.825, lng: 46.632 }, { lat: 24.750, lng: 46.662 }, { lat: 24.675, lng: 46.690 }],
      // Northern Ring Road (east-west)
      [{ lat: 24.758, lng: 46.590 }, { lat: 24.755, lng: 46.660 }, { lat: 24.748, lng: 46.725 }],
      // King Abdullah Road
      [{ lat: 24.718, lng: 46.600 }, { lat: 24.725, lng: 46.668 }, { lat: 24.742, lng: 46.725 }],
      // Olaya Street
      [{ lat: 24.745, lng: 46.670 }, { lat: 24.700, lng: 46.685 }, { lat: 24.675, lng: 46.694 }],
      // Makkah Highway / south artery
      [{ lat: 24.690, lng: 46.615 }, { lat: 24.694, lng: 46.680 }, { lat: 24.699, lng: 46.728 }],
    ];
    return roads.map((pts) =>
      pts
        .map((p, i) => {
          const xy = projector.project(p);
          return `${i === 0 ? 'M' : 'L'} ${xy.x.toFixed(1)} ${xy.y.toFixed(1)}`;
        })
        .join(' ')
    );
  }, [projector]);

  const activePose = selectedTrip
    ? poses[selectedTrip.id] ?? {
        lat: selectedTrip.currentLat,
        lng: selectedTrip.currentLng,
        heading: computeTripHeading(selectedTrip, pings),
      }
    : null;

  const selectedStopEtas = selectedTrip
    ? calculateStopEtas({
        stops: selectedTrip.stops,
        currentStopSeq: selectedTrip.currentStopSeq,
        currentLat: activePose?.lat ?? selectedTrip.currentLat,
        currentLng: activePose?.lng ?? selectedTrip.currentLng,
        speedKph: selectedTrip.speedKph,
      })
    : [];

  const inspectedStop =
    selectedTrip && selectedStopId
      ? selectedTrip.stops.find((s) => s.id === selectedStopId) ?? null
      : null;

  const nextStopForSelected = selectedTrip
    ? selectedTrip.stops.find((s) => s.sequence === selectedTrip.currentStopSeq + 1) ?? null
    : null;
  const nextStopEta = nextStopForSelected
    ? selectedStopEtas.find((e) => e.stopId === nextStopForSelected.id) ?? null
    : null;

  const campusXY = projector.project(CAMPUS_COORD);
  const scaleTransform = `translate(${VIEW_W / 2}, ${VIEW_H / 2}) scale(${zoom}) translate(${-VIEW_W / 2}, ${-VIEW_H / 2})`;

  return (
    <div className="rounded-lg border border-border bg-card overflow-hidden shadow-[var(--shadow-surface)]">
      {/* Map Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5 bg-card">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <Radio
              className={cn(
                'h-3.5 w-3.5',
                trips.some((t) => t.status === 'active') ? 'text-success animate-pulse' : 'text-muted-foreground'
              )}
            />
            <span>{isAr ? 'خريطة تتبع الأسطول المباشرة' : 'Live Fleet Telemetry Map'}</span>
          </div>
          {isSimulating ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-success">
              <span className="h-1.5 w-1.5 rounded-full bg-success animate-ping" />
              {isAr ? 'تحديث GPS تلقائي' : 'Auto GPS stream'}
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center rounded-md bg-muted p-0.5" role="group" aria-label={isAr ? 'نطاق الخريطة' : 'Map scope'}>
            <button
              type="button"
              onClick={() => {
                setScope('fleet');
                setZoom(1);
              }}
              className={cn(
                'rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer',
                scope === 'fleet' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {isAr ? 'كامل الأسطول' : 'Fleet View'}
            </button>
            <button
              type="button"
              onClick={() => {
                setScope('selected');
                setZoom(1);
              }}
              className={cn(
                'rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer',
                scope === 'selected' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {isAr ? 'تركيز المسار' : 'Focus Route'}
            </button>
          </div>

          <Button
            type="button"
            size="sm"
            variant={showTrails ? 'default' : 'outline'}
            className="h-7 px-2 text-[11px]"
            onClick={() => setShowTrails((v) => !v)}
            title={isAr ? 'إظهار مسار GPS' : 'Toggle GPS breadcrumb trails'}
          >
            <Layers className="h-3 w-3" />
            <span className="hidden sm:inline">{isAr ? 'المسارات' : 'Trails'}</span>
          </Button>

          <div className="inline-flex items-center rounded-md border border-border bg-card">
            <button
              type="button"
              aria-label={isAr ? 'تكبير' : 'Zoom in'}
              onClick={() => setZoom((z) => Math.min(2.2, Math.round((z + 0.25) * 100) / 100))}
              className="p-1.5 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <Plus className="h-3 w-3" />
            </button>
            <button
              type="button"
              aria-label={isAr ? 'تصغير' : 'Zoom out'}
              onClick={() => setZoom((z) => Math.max(0.85, Math.round((z - 0.25) * 100) / 100))}
              className="p-1.5 text-muted-foreground hover:text-foreground border-x border-border cursor-pointer"
            >
              <Minus className="h-3 w-3" />
            </button>
            <button
              type="button"
              aria-label={isAr ? 'إعادة ضبط العرض' : 'Reset map view'}
              onClick={() => {
                setZoom(1);
                onSelectStop(null);
              }}
              className="p-1.5 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Vector Cartographic Map Surface */}
      <div className="relative h-[420px] sm:h-[460px] w-full bg-[#eef3f8] dark:bg-[#0f172a] select-none overflow-hidden" dir="ltr">
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          className="h-full w-full"
          role="img"
          aria-label={isAr ? 'خريطة المسارات والحافلات المباشرة' : 'Interactive live school bus map'}
        >
          <defs>
            <pattern id="minor-grid" width="44" height="44" patternUnits="userSpaceOnUse">
              <path
                d="M 44 0 L 0 0 0 44"
                fill="none"
                stroke="currentColor"
                strokeOpacity="0.06"
                strokeWidth="1"
              />
            </pattern>
            <radialGradient id="campus-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#0a4da2" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#0a4da2" stopOpacity="0" />
            </radialGradient>
            <style>{`
              @keyframes bus-radar-wave {
                0% { transform: scale(0.75); opacity: 0.72; }
                100% { transform: scale(2.9); opacity: 0; }
              }
              .bus-radar-ring-a {
                transform-box: fill-box;
                transform-origin: center;
                animation: bus-radar-wave 2.4s cubic-bezier(0.16, 1, 0.3, 1) infinite;
              }
              .bus-radar-ring-b {
                transform-box: fill-box;
                transform-origin: center;
                animation: bus-radar-wave 2.4s cubic-bezier(0.16, 1, 0.3, 1) 1.2s infinite;
              }
              @media (prefers-reduced-motion: reduce) {
                .bus-radar-ring-a, .bus-radar-ring-b {
                  animation: none;
                  opacity: 0.25;
                }
              }
            `}</style>
          </defs>

          <g className="text-slate-600 dark:text-slate-300">
            <rect x="0" y="0" width={VIEW_W} height={VIEW_H} fill="url(#minor-grid)" />
          </g>

          <g transform={scaleTransform}>
            {/* Subtle Riyadh District Labels */}
            {DISTRICTS.map((d) => {
              const xy = projector.project(d);
              return (
                <text
                  key={d.en}
                  x={xy.x}
                  y={xy.y}
                  textAnchor="middle"
                  className="fill-slate-400/75 dark:fill-slate-400/75 text-[10px] font-semibold tracking-wider pointer-events-none"
                >
                  {isAr ? d.ar : d.en}
                </text>
              );
            })}

            {/* Major Artery Road Network */}
            {roadPaths.map((d, idx) => (
              <g key={idx}>
                <path
                  d={d}
                  fill="none"
                  stroke="#ffffff"
                  strokeOpacity="0.88"
                  strokeWidth={idx === 0 || idx === 1 ? 10 : 6}
                  strokeLinecap="round"
                  className="dark:stroke-slate-700/80"
                />
                <path
                  d={d}
                  fill="none"
                  stroke="#cbd5e1"
                  strokeOpacity="0.55"
                  strokeWidth="1"
                  strokeDasharray={idx === 0 ? '8 8' : undefined}
                  className="dark:stroke-slate-500/60"
                />
              </g>
            ))}

            {/* Route Polylines & GPS Breadcrumb Trails */}
            {visibleTrips.map((trip) => {
              const isSelected = trip.id === selectedTrip?.id;
              const strokeColor = ROUTE_COLORS[trip.routeCode] ?? '#0a4da2';
              const sortedStops = [...trip.stops].sort((a, b) => a.sequence - b.sequence);
              const passedPoints = sortedStops
                .filter((s) => s.sequence <= trip.currentStopSeq)
                .map((s) => projector.project(s));
              const busPose = poses[trip.id] ?? { lat: trip.currentLat, lng: trip.currentLng, heading: 0 };
              const busXY = projector.project(busPose);

              const fullPolyline = sortedStops
                .map((s, i) => {
                  const xy = projector.project(s);
                  return `${i === 0 ? 'M' : 'L'} ${xy.x.toFixed(1)} ${xy.y.toFixed(1)}`;
                })
                .join(' ');

              const completedPolyline =
                trip.status === 'completed'
                  ? fullPolyline
                  : passedPoints.length > 0
                    ? [...passedPoints, busXY]
                        .map((xy, i) => `${i === 0 ? 'M' : 'L'} ${xy.x.toFixed(1)} ${xy.y.toFixed(1)}`)
                        .join(' ')
                    : '';

              const tripPings = showTrails
                ? pings.filter((p) => p.tripId === trip.id).slice(-25)
                : [];

              return (
                <g key={trip.id} opacity={isSelected || scope === 'fleet' ? (isSelected ? 1 : 0.72) : 0.35}>
                  {/* Full planned route (dashed) */}
                  <path
                    d={fullPolyline}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={isSelected ? 3.5 : 2.2}
                    strokeDasharray="7 6"
                    strokeOpacity={isSelected ? 0.55 : 0.32}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Completed route segment (solid) */}
                  {completedPolyline ? (
                    <path
                      d={completedPolyline}
                      fill="none"
                      stroke={trip.status === 'completed' ? '#16a34a' : strokeColor}
                      strokeWidth={isSelected ? 4 : 2.6}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ) : null}

                  {/* Breadcrumb GPS ping history dots */}
                  {tripPings.map((p) => {
                    const pxy = projector.project(p);
                    return (
                      <circle
                        key={p.id}
                        cx={pxy.x}
                        cy={pxy.y}
                        r={isSelected ? 2.6 : 1.8}
                        fill={strokeColor}
                        fillOpacity="0.45"
                      />
                    );
                  })}

                  {/* Stop Markers */}
                  {sortedStops.map((stop) => {
                    const xy = projector.project(stop);
                    const isPassed = stop.sequence <= trip.currentStopSeq;
                    const isNext =
                      trip.status === 'active' && stop.sequence === trip.currentStopSeq + 1;
                    const isPicked = isSelected && selectedStopId === stop.id;
                    return (
                      <g
                        key={stop.id}
                        transform={`translate(${xy.x}, ${xy.y})`}
                        className="cursor-pointer"
                        onClick={() => {
                          onSelectTrip(trip.id);
                          onSelectStop(stop.id === selectedStopId ? null : stop.id);
                        }}
                      >
                        {isNext || isPicked ? (
                          <circle
                            r={isPicked ? 13 : 10}
                            fill={strokeColor}
                            fillOpacity="0.16"
                            stroke={strokeColor}
                            strokeWidth="1.2"
                          />
                        ) : null}
                        <circle
                          r={isSelected ? 6 : 4.5}
                          fill={isPassed ? '#16a34a' : undefined}
                          className={isPassed ? undefined : 'fill-white dark:fill-slate-900'}
                          stroke={isPassed ? '#15803d' : strokeColor}
                          strokeWidth={isSelected ? 2.2 : 1.6}
                        />
                        {isSelected ? (
                          <text
                            y={-11}
                            textAnchor="middle"
                            className="fill-slate-800 dark:fill-slate-100 text-[9.5px] font-semibold pointer-events-none"
                          >
                            #{stop.sequence}
                          </text>
                        ) : null}
                      </g>
                    );
                  })}
                </g>
              );
            })}

            {/* Momken Main Campus Landmark */}
            <g transform={`translate(${campusXY.x}, ${campusXY.y})`}>
              <circle r="28" fill="url(#campus-glow)" />
              <rect
                x="-8"
                y="-8"
                width="16"
                height="16"
                rx="4"
                fill="#0a4da2"
                strokeWidth="2"
                className="stroke-white dark:stroke-slate-900"
              />
              <text
                y="21"
                textAnchor="middle"
                className="fill-[#0a4da2] dark:fill-blue-300 text-[10px] font-bold"
              >
                {isAr ? 'الحرم المدرسي' : 'Momken Campus'}
              </text>
            </g>

            {/* Live Interpolated School Bus Markers with Dual Pulsing Radar */}
            {visibleTrips.map((trip) => {
              const pose = poses[trip.id] ?? {
                lat: trip.currentLat,
                lng: trip.currentLng,
                heading: 0,
              };
              const xy = projector.project(pose);
              const isSelected = trip.id === selectedTrip?.id;
              const isActive = trip.status === 'active';
              const accentColor = isActive
                ? '#16a34a'
                : trip.status === 'completed'
                  ? '#0a4da2'
                  : '#64748b';

              return (
                <g
                  key={`bus-${trip.id}`}
                  transform={`translate(${xy.x.toFixed(2)}, ${xy.y.toFixed(2)})`}
                  className="cursor-pointer"
                  onClick={() => {
                    onSelectTrip(trip.id);
                    onSelectStop(null);
                  }}
                >
                  {/* Dual Staggered Radar Pulses for Active Buses */}
                  {isActive ? (
                    <>
                      <circle
                        r="16"
                        fill={accentColor}
                        fillOpacity="0.22"
                        className="bus-radar-ring-a"
                      />
                      <circle
                        r="16"
                        fill="none"
                        stroke={accentColor}
                        strokeWidth="2"
                        className="bus-radar-ring-b"
                      />
                    </>
                  ) : null}

                  {/* Directional Heading Cone */}
                  {isActive ? (
                    <g transform={`rotate(${pose.heading.toFixed(1)})`}>
                      <path
                        d="M 0 -24 L -7 -10 L 7 -10 Z"
                        fill={accentColor}
                        fillOpacity="0.88"
                        stroke="#ffffff"
                        strokeWidth="1"
                      />
                    </g>
                  ) : null}

                  {/* Marker Selection Ring */}
                  {isSelected ? (
                    <circle r="18" fill="none" stroke="#0f172a" strokeWidth="1.5" strokeDasharray="3 2" className="dark:stroke-white" />
                  ) : null}

                  {/* Bus Core Beacon */}
                  <circle
                    r="13"
                    fill={accentColor}
                    stroke="#ffffff"
                    strokeWidth="2.5"
                  />
                  <text
                    y="3.5"
                    textAnchor="middle"
                    className="fill-white font-mono text-[8px] font-bold pointer-events-none"
                  >
                    {trip.routeCode.replace('R-', '')}
                  </text>

                  {/* Route + Speed Floating Pill Tag */}
                  <g transform="translate(0, 24)">
                    <rect
                      x="-41"
                      y="-9"
                      width="82"
                      height="17"
                      rx="8.5"
                      fill="#0f172a"
                      fillOpacity={isSelected ? '0.92' : '0.78'}
                      stroke="rgba(255,255,255,0.22)"
                      strokeWidth="0.8"
                    />
                    <text
                      y="3"
                      textAnchor="middle"
                      className="fill-white font-mono text-[8.5px] font-medium"
                    >
                      {trip.routeCode} · {isActive ? `${trip.speedKph} km/h` : trip.status === 'completed' ? 'Done' : trip.status === 'scheduled' ? 'Sched' : 'Cancel'}
                    </text>
                  </g>
                </g>
              );
            })}
          </g>
        </svg>

        {/* Compass Rose Overlay */}
        <div className="pointer-events-none absolute top-3 right-3 flex flex-col items-center rounded-md border border-border/80 bg-card/90 px-2 py-1.5 backdrop-blur-sm text-foreground shadow-sm">
          <Compass className="h-3.5 w-3.5 text-primary" />
          <span className="font-mono text-[9px] font-semibold">N</span>
        </div>

        {/* Floating Scale Bar */}
        <div className="pointer-events-none absolute bottom-3 right-3 hidden sm:flex items-center gap-2 rounded-md border border-border/80 bg-card/90 px-2.5 py-1 backdrop-blur-sm text-[10px] font-mono text-muted-foreground">
          <span className="inline-block h-0.5 w-12 bg-foreground/70" />
          <span>~{scope === 'selected' ? '1 km' : '2.5 km'}</span>
        </div>

        {/* Floating Selected Bus / Stop Telemetry Card */}
        {selectedTrip ? (
          <motion.div
            key={`${selectedTrip.id}-${inspectedStop?.id ?? 'bus'}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            dir={isAr ? 'rtl' : 'ltr'}
            className="absolute bottom-3 left-3 max-w-[270px] rounded-lg border border-border/90 bg-card/95 p-3 backdrop-blur-sm shadow-md text-xs"
          >
            {inspectedStop ? (
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                    <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span className="truncate">
                      {inspectedStop.sequence}. {isAr ? inspectedStop.nameAr : inspectedStop.nameEn}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectStop(null)}
                    className="text-[10px] text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    {isAr ? 'إغلاق' : 'Close'}
                  </button>
                </div>
                <p dir="ltr" className="font-mono text-[11px] text-muted-foreground tabular-nums">
                  {inspectedStop.scheduledTime} · {inspectedStop.lat.toFixed(4)}, {inspectedStop.lng.toFixed(4)}
                </p>
                {(() => {
                  const eta = selectedStopEtas.find((e) => e.stopId === inspectedStop.id);
                  const stopStudents = selectedTrip.boarding.filter((b) => b.stopSeq === inspectedStop.sequence);
                  return (
                    <div className="flex items-center justify-between gap-2 pt-1 text-[11px]">
                      <span className="text-muted-foreground">
                        {isAr ? `${stopStudents.length} طلاب بالمحطة` : `${stopStudents.length} assigned students`}
                      </span>
                      <span className="font-mono font-medium text-primary">
                        {eta?.status === 'passed'
                          ? isAr ? 'تم المرور' : 'Passed'
                          : `${eta?.etaMinutes ?? 0} ${isAr ? 'د' : 'min'}`}
                      </span>
                    </div>
                  );
                })()}
              </div>
            ) : (
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                    <Crosshair className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span dir="ltr" className="font-mono">{selectedTrip.routeCode}</span>
                    <span className="truncate">{isAr ? selectedTrip.routeNameAr : selectedTrip.routeNameEn}</span>
                  </span>
                  <StatusText
                    tone={selectedTrip.status === 'active' ? 'success' : selectedTrip.status === 'completed' ? 'primary' : 'neutral'}
                    label={selectedTrip.status === 'active' ? (isAr ? 'نشطة' : 'Live') : selectedTrip.status === 'completed' ? (isAr ? 'مكتملة' : 'Done') : (isAr ? 'مجدولة' : 'Sched')}
                  />
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {isAr ? selectedTrip.driverNameAr : selectedTrip.driverNameEn} ·{' '}
                  <span dir="ltr" className="font-mono">{selectedTrip.vehiclePlate}</span>
                </p>
                <div className="flex items-center justify-between gap-2 pt-0.5 font-mono text-[11px] text-muted-foreground tabular-nums" dir="ltr">
                  <span className="inline-flex items-center gap-1">
                    <Navigation className="h-3 w-3 text-success" />
                    {activePose ? `${activePose.lat.toFixed(4)}, ${activePose.lng.toFixed(4)}` : '—'}
                  </span>
                  <span className="font-semibold text-foreground">{selectedTrip.speedKph} km/h</span>
                </div>
                {nextStopForSelected ? (
                  <p className="pt-0.5 text-[11px] text-primary truncate">
                    {isAr ? 'التالي: ' : 'Next: '}
                    {isAr ? nextStopForSelected.nameAr : nextStopForSelected.nameEn}
                    {nextStopEta ? ` (${nextStopEta.etaMinutes} ${isAr ? 'د' : 'min'})` : ''}
                  </p>
                ) : null}
              </div>
            )}
          </motion.div>
        ) : null}
      </div>

      {/* Compact Legend Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/25 px-4 py-2 text-[11px] text-muted-foreground">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-success ring-2 ring-success/25" />
            {isAr ? 'حافلة نشطة (نبض رادار)' : 'Active bus (radar pulse)'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-primary" />
            {isAr ? 'مكتملة / الحرم المدرسي' : 'Completed / Campus'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
            {isAr ? 'رحلة مجدولة' : 'Scheduled'}
          </span>
        </div>
        <span dir="ltr" className="font-mono tabular-nums">
          {pings.length} {isAr ? 'إشارة GPS' : 'GPS pings'}
        </span>
      </div>
    </div>
  );
}
