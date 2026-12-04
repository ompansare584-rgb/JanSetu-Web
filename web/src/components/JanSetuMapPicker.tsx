import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  ExternalLink,
  Info,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Search,
} from 'lucide-react';
import {
  CATEGORY_META,
  type Complaint,
  getEffectivePriority,
  type IssueCluster,
  PriorityLevel,
} from '../types/complaint';

export enum LocationSource {
  UNSET = 'UNSET',
  GPS_DEVICE = 'GPS_DEVICE',
  GEOCODED_ADDRESS = 'GEOCODED_ADDRESS',
  MANUAL_CANVAS_PIN = 'MANUAL_CANVAS_PIN',
  MUNICIPAL_PRESET = 'MUNICIPAL_PRESET',
}

export const LOCATION_SOURCE_META: Record<
  LocationSource,
  { displayLabel: string; detailHint: string; isHighAccuracy: boolean }
> = {
  [LocationSource.UNSET]: {
    displayLabel: 'No Coordinates Captured Yet',
    detailHint: 'Use GPS, search an address, select a municipal zone, or tap the schematic board.',
    isHighAccuracy: false,
  },
  [LocationSource.GPS_DEVICE]: {
    displayLabel: 'Real GPS Fix',
    detailHint: 'Captured from browser geolocation API.',
    isHighAccuracy: true,
  },
  [LocationSource.GEOCODED_ADDRESS]: {
    displayLabel: 'Geocoded Address',
    detailHint: 'Resolved via OpenStreetMap Nominatim geocoding.',
    isHighAccuracy: true,
  },
  [LocationSource.MANUAL_CANVAS_PIN]: {
    displayLabel: 'Manual Schematic Pin (Approx.)',
    detailHint: 'Estimated relative to central zone grid — verify in Google Maps if needed.',
    isHighAccuracy: false,
  },
  [LocationSource.MUNICIPAL_PRESET]: {
    displayLabel: 'City Zone Preset (Approx.)',
    detailHint: 'Preset municipal zone reference coordinates.',
    isHighAccuracy: false,
  },
};

export interface CivicLandmark {
  name: string;
  ward: string;
  latitude: number;
  longitude: number;
  description: string;
}

export const POPULAR_CIVIC_LANDMARKS: CivicLandmark[] = [
  {
    name: 'Central Bus Stand Road',
    ward: 'Ward 7 - Central',
    latitude: 18.5204,
    longitude: 73.8567,
    description: 'Central municipal transit corridor',
  },
  {
    name: 'Market Square Main Road',
    ward: 'Ward 12 - East',
    latitude: 18.5314,
    longitude: 73.8446,
    description: 'Market and residential avenue',
  },
  {
    name: 'Civic Center & Municipal Gate',
    ward: 'Ward 1 - Head Office',
    latitude: 18.5167,
    longitude: 73.8562,
    description: 'City administrative zone',
  },
  {
    name: 'Civil Hospital Chowk',
    ward: 'Ward 4 - Health Zone',
    latitude: 18.528,
    longitude: 73.874,
    description: 'Emergency route & junction',
  },
  {
    name: 'Lake View Colony Main Drain',
    ward: 'Ward 9 - South Zone',
    latitude: 18.5089,
    longitude: 73.834,
    description: 'Drainage & water works',
  },
];

const CENTER_LAT = 18.5204;
const CENTER_LNG = 73.8567;
const GEO_SPAN = 0.04;

function drawCivicSchematicCanvas(
  canvas: HTMLCanvasElement,
  pins: Array<{
    x: number;
    y: number;
    color: string;
    label?: string;
    ring?: boolean;
  }>,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#F1EFE8';
  ctx.fillRect(0, 0, w, h);

  // Subtle city blocks
  ctx.fillStyle = '#E5E3DF';
  const blocks = [
    [0.06, 0.08, 0.22, 0.25],
    [0.34, 0.08, 0.28, 0.22],
    [0.68, 0.08, 0.25, 0.28],
    [0.06, 0.42, 0.24, 0.22],
    [0.36, 0.38, 0.26, 0.24],
    [0.68, 0.44, 0.24, 0.22],
    [0.08, 0.72, 0.28, 0.2],
    [0.42, 0.7, 0.24, 0.22],
    [0.72, 0.74, 0.2, 0.18],
  ];
  for (const [bx, by, bw, bh] of blocks) {
    ctx.beginPath();
    ctx.roundRect(w * bx, h * by, w * bw, h * bh, 6);
    ctx.fill();
  }

  // Park zone
  ctx.fillStyle = '#D4E7D0';
  ctx.beginPath();
  ctx.roundRect(w * 0.68, h * 0.44, w * 0.24, h * 0.22, 8);
  ctx.fill();

  // River / lake strip
  ctx.strokeStyle = '#BCE0FD';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.88);
  ctx.quadraticCurveTo(w * 0.45, h * 0.82, w, h * 0.92);
  ctx.stroke();

  // Roads
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.36);
  ctx.lineTo(w, h * 0.36);
  ctx.moveTo(0, h * 0.66);
  ctx.lineTo(w, h * 0.66);
  ctx.moveTo(w * 0.32, 0);
  ctx.lineTo(w * 0.32, h);
  ctx.moveTo(w * 0.65, 0);
  ctx.lineTo(w * 0.65, h);
  ctx.stroke();

  // Primary arterial highway
  ctx.strokeStyle = '#FFD54F';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(w * 0.05, h * 0.15);
  ctx.lineTo(w * 0.95, h * 0.82);
  ctx.stroke();

  // Pins
  for (const pin of pins) {
    const px = Math.max(12, Math.min(w - 12, pin.x * w));
    const py = Math.max(12, Math.min(h - 12, pin.y * h));
    if (pin.ring) {
      ctx.fillStyle = 'rgba(2, 136, 209, 0.18)';
      ctx.beginPath();
      ctx.arc(px, py, 16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(px, py, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pin.color;
    ctx.beginPath();
    ctx.arc(px, py, 6, 0, Math.PI * 2);
    ctx.fill();

    if (pin.label) {
      ctx.font = 'bold 10px sans-serif';
      ctx.fillStyle = '#172033';
      ctx.fillText(pin.label, Math.min(px + 10, w - 70), py + 3);
    }
  }
}

export function JanSetuMapPicker({
  locality,
  ward,
  latitude,
  longitude,
  locationSource,
  onLocationPicked,
}: {
  locality: string;
  ward: string;
  latitude: number | null;
  longitude: number | null;
  locationSource: LocationSource;
  onLocationPicked: (
    locality: string,
    ward: string,
    lat: number,
    lng: number,
    source: LocationSource,
  ) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [isFetchingGps, setIsFetchingGps] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const pinPos = React.useMemo(() => {
    if (latitude !== null && longitude !== null) {
      const nx = 0.5 + ((longitude - CENTER_LNG) / GEO_SPAN) * 0.4;
      const ny = 0.5 - ((latitude - CENTER_LAT) / GEO_SPAN) * 0.4;
      return {
        x: Math.min(0.92, Math.max(0.08, nx)),
        y: Math.min(0.9, Math.max(0.1, ny)),
      };
    }
    return { x: 0.5, y: 0.5 };
  }, [latitude, longitude]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pins = POPULAR_CIVIC_LANDMARKS.map((lm) => ({
      x: Math.min(0.92, Math.max(0.08, 0.5 + ((lm.longitude - CENTER_LNG) / GEO_SPAN) * 0.4)),
      y: Math.min(0.9, Math.max(0.1, 0.5 - ((lm.latitude - CENTER_LAT) / GEO_SPAN) * 0.4)),
      color: '#667085',
    }));
    pins.push({
      x: pinPos.x,
      y: pinPos.y,
      color: '#0288D1',
      ring: true,
    } as { x: number; y: number; color: string; ring?: boolean });
    drawCivicSchematicCanvas(canvas, pins);
  }, [pinPos]);

  async function reverseGeocodeAndEmit(
    lat: number,
    lng: number,
    source: LocationSource,
    fallbackLocality: string,
    fallbackWard: string,
  ) {
    try {
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`,
        { headers: { Accept: 'application/json' } },
      );
      if (resp.ok) {
        const data = (await resp.json()) as {
          display_name?: string;
          address?: {
            road?: string;
            suburb?: string;
            neighbourhood?: string;
            city_district?: string;
            city?: string;
          };
        };
        const addr = data.address;
        const resolvedLocality =
          [addr?.road, addr?.neighbourhood || addr?.suburb].filter(Boolean).join(', ') ||
          data.display_name?.split(',').slice(0, 2).join(', ') ||
          fallbackLocality;
        const resolvedWard =
          addr?.city_district || addr?.suburb || addr?.city || fallbackWard;
        onLocationPicked(resolvedLocality, resolvedWard, lat, lng, source);
        return;
      }
    } catch {
      // Fallback cleanly to provided locality/ward
    }
    onLocationPicked(fallbackLocality, fallbackWard, lat, lng, source);
  }

  async function handleAddressSearch() {
    const queryText = searchQuery.trim();
    if (!queryText) return;
    setIsGeocoding(true);
    setStatusMessage(null);

    try {
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(queryText)}`,
        { headers: { Accept: 'application/json' } },
      );
      if (resp.ok) {
        const results = (await resp.json()) as Array<{
          lat: string;
          lon: string;
          display_name?: string;
        }>;
        if (results.length > 0) {
          const hit = results[0];
          const lat = Number(hit.lat);
          const lng = Number(hit.lon);
          const shortName =
            hit.display_name?.split(',').slice(0, 2).join(', ').trim() || queryText;
          onLocationPicked(
            shortName,
            ward || 'Civic Geocoded Zone',
            lat,
            lng,
            LocationSource.GEOCODED_ADDRESS,
          );
          setStatusMessage(`Geocoded location: ${shortName}`);
          setIsGeocoding(false);
          return;
        }
      }
    } catch {
      // Fall back to municipal landmark match below
    }

    const landmarkMatch = POPULAR_CIVIC_LANDMARKS.find(
      (lm) =>
        lm.name.toLowerCase().includes(queryText.toLowerCase()) ||
        lm.ward.toLowerCase().includes(queryText.toLowerCase()),
    );
    if (landmarkMatch) {
      onLocationPicked(
        landmarkMatch.name,
        landmarkMatch.ward,
        landmarkMatch.latitude,
        landmarkMatch.longitude,
        LocationSource.MUNICIPAL_PRESET,
      );
      setStatusMessage(`Matched municipal landmark: ${landmarkMatch.name}`);
    } else {
      setStatusMessage(`Could not geocode '${queryText}'. Tap the pinboard or select a preset zone.`);
    }
    setIsGeocoding(false);
  }

  function handleUseGps() {
    if (!navigator.geolocation) {
      setStatusMessage('Geolocation is not supported in this browser.');
      return;
    }
    setIsFetchingGps(true);
    setStatusMessage(null);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        await reverseGeocodeAndEmit(
          lat,
          lng,
          LocationSource.GPS_DEVICE,
          locality || `GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
          ward || 'Current GPS Area',
        );
        setStatusMessage(`GPS location captured (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
        setIsFetchingGps(false);
      },
      (err) => {
        setStatusMessage(
          err.message || 'Location permission denied or GPS signal unavailable.',
        );
        setIsFetchingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  function handleCanvasClick(e: React.MouseEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = Math.min(0.92, Math.max(0.08, (e.clientX - rect.left) / rect.width));
    const ny = Math.min(0.9, Math.max(0.1, (e.clientY - rect.top) / rect.height));
    const lat = CENTER_LAT + ((0.5 - ny) / 0.4) * GEO_SPAN;
    const lng = CENTER_LNG + ((nx - 0.5) / 0.4) * GEO_SPAN;

    const nearest = POPULAR_CIVIC_LANDMARKS.reduce((best, curr) => {
      const distCurr = Math.hypot(curr.latitude - lat, curr.longitude - lng);
      const distBest = Math.hypot(best.latitude - lat, best.longitude - lng);
      return distCurr < distBest ? curr : best;
    }, POPULAR_CIVIC_LANDMARKS[0]);

    onLocationPicked(
      locality.trim() || `Near ${nearest.name}`,
      ward.trim() || nearest.ward,
      lat,
      lng,
      LocationSource.MANUAL_CANVAS_PIN,
    );
    setStatusMessage(`Schematic pin placed (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
  }

  const sourceInfo = LOCATION_SOURCE_META[locationSource];
  const hasCoords = latitude !== null && longitude !== null;

  return (
    <div className="space-y-2.5">
      {/* Address Search Row */}
      <div className="flex gap-2">
        <div className="relative flex-1 flex items-center bg-white border border-borderLight rounded-xl px-3 h-11 focus-within:border-primary">
          <Search className="w-4 h-4 text-textSecondary mr-2 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddressSearch();
              }
            }}
            placeholder="Search street, landmark, or area..."
            data-testid="map_search_input"
            className="w-full text-sm bg-transparent text-textPrimary placeholder:text-textSecondary focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={handleAddressSearch}
          disabled={isGeocoding}
          data-testid="btn_geocode_search"
          className="px-4 h-11 rounded-xl bg-primary text-white text-xs font-bold hover:bg-[#1E4AC0] disabled:opacity-60 transition-colors shrink-0"
        >
          {isGeocoding ? '...' : 'Find'}
        </button>
      </div>

      {/* Municipal Zone Presets */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {POPULAR_CIVIC_LANDMARKS.map((lm) => {
          const isSelected = locality === lm.name && hasCoords;
          return (
            <button
              key={lm.name}
              type="button"
              onClick={() => {
                onLocationPicked(
                  lm.name,
                  lm.ward,
                  lm.latitude,
                  lm.longitude,
                  LocationSource.MUNICIPAL_PRESET,
                );
                setStatusMessage(`Zone selected: ${lm.name}`);
              }}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                isSelected
                  ? 'bg-blueTint border-primary text-primary'
                  : 'bg-white border-borderLight text-textSecondary hover:text-textPrimary'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              {lm.name}
            </button>
          );
        })}
      </div>

      {/* Schematic Interactive Canvas Pinboard */}
      <div className="relative rounded-2xl border border-borderLight overflow-hidden bg-[#F1EFE8]">
        <canvas
          ref={canvasRef}
          width={640}
          height={230}
          onClick={handleCanvasClick}
          data-testid="map_schematic_canvas"
          className="w-full h-48 cursor-crosshair block"
        />

        <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-white/90 border border-borderLight text-[10px] font-semibold text-deepBlue flex items-center gap-1">
          <MapIcon className="w-3 h-3 text-primary" />
          Tap pinboard or choose preset
        </div>

        <button
          type="button"
          onClick={handleUseGps}
          disabled={isFetchingGps}
          data-testid="btn_gps_location"
          className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-bold shadow hover:bg-[#1E4AC0] disabled:opacity-60 transition-colors"
        >
          <LocateFixed className={`w-3.5 h-3.5 ${isFetchingGps ? 'animate-spin' : ''}`} />
          {isFetchingGps ? 'Locating...' : 'GPS'}
        </button>
      </div>

      {/* Provenance & Google Maps Verification */}
      <div className="rounded-xl bg-slateTint border border-borderLight p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0">
          {sourceInfo.isHighAccuracy ? (
            <CheckCircle2 className="w-4 h-4 text-greenText shrink-0 mt-0.5" />
          ) : (
            <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
          )}
          <div className="min-w-0">
            <p className="text-xs font-bold text-deepBlue">
              {sourceInfo.displayLabel}
              {hasCoords ? ` • ${latitude!.toFixed(4)}, ${longitude!.toFixed(4)}` : ''}
            </p>
            <p className="text-[11px] text-textSecondary">
              {statusMessage || sourceInfo.detailHint}
            </p>
          </div>
        </div>

        {hasCoords && (
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline shrink-0"
          >
            <Compass className="w-3.5 h-3.5" />
            Google Maps
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>
    </div>
  );
}

export function CivicIssueMapView({
  complaints,
  clusters,
  onSelectComplaint,
}: {
  complaints: Complaint[];
  clusters: IssueCluster[];
  onSelectComplaint: (id: string) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pinnedComplaints = complaints.filter(
    (c) => c.latitude !== null && c.longitude !== null,
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pins = pinnedComplaints.slice(0, 25).map((c) => {
      const prio = getEffectivePriority(c);
      const color =
        prio === PriorityLevel.CRITICAL || prio === PriorityLevel.HIGH
          ? '#DC2626'
          : prio === PriorityLevel.MEDIUM
            ? '#D97706'
            : '#2457D6';
      return {
        x: Math.min(0.92, Math.max(0.08, 0.5 + (((c.longitude ?? CENTER_LNG) - CENTER_LNG) / GEO_SPAN) * 0.4)),
        y: Math.min(0.9, Math.max(0.1, 0.5 - (((c.latitude ?? CENTER_LAT) - CENTER_LAT) / GEO_SPAN) * 0.4)),
        color,
        label: c.id,
      };
    });
    drawCivicSchematicCanvas(canvas, pins);
  }, [pinnedComplaints]);

  return (
    <div className="jansetu-card p-3.5 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MapIcon className="w-4 h-4 text-primary" />
          <span className="text-sm font-bold text-deepBlue">
            Civic Geospatial Overview ({pinnedComplaints.length} pinned • {clusters.length} clusters)
          </span>
        </div>
        <div className="flex items-center gap-2 text-[10px] font-semibold">
          <span className="text-redText">● Urgent</span>
          <span className="text-amberText">● Medium</span>
          <span className="text-primary">● Low</span>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={640}
        height={220}
        className="w-full h-44 rounded-xl border border-borderLight block"
      />

      {pinnedComplaints.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {pinnedComplaints.slice(0, 6).map((c) => (
            <button
              key={c.docId || c.id}
              type="button"
              onClick={() => onSelectComplaint(c.id)}
              className="shrink-0 px-2.5 py-1.5 rounded-lg bg-slateTint border border-borderLight text-left hover:bg-blueTint transition-colors"
            >
              <p className="text-[11px] font-bold text-deepBlue">{c.id}</p>
              <p className="text-[11px] text-textSecondary truncate max-w-[140px]">
                {CATEGORY_META[c.category].displayName} • {c.locality}
              </p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
