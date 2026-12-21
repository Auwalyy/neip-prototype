'use client';

import type { FeatureCollection, Geometry, Point } from 'geojson';
import L from 'leaflet';
import { useEffect } from 'react';
import { CircleMarker, GeoJSON, MapContainer, TileLayer, Tooltip, useMap } from 'react-leaflet';
import { fmtKw } from '@/lib/format';
import { STATUS_COLORS } from '@/lib/metrics';
import { NIGERIA_BOUNDS } from './ChoroplethMap';

export interface ProjectPointProps {
  id: number;
  projectId: string;
  projectName: string;
  projectType: string;
  status: string;
  stateName: string;
  capacityKw: number | null;
}

interface Props {
  points: FeatureCollection<Point, ProjectPointProps>;
  /** Optional outline (e.g. a state boundary) to draw and zoom to. */
  outline?: Geometry | null;
  /** Context outlines drawn faintly (e.g. all state boundaries). */
  context?: FeatureCollection | null;
  highlightId?: number;
  onSelect?: (p: ProjectPointProps) => void;
  height?: number | string;
}

function FitBounds({ outline, points }: { outline?: Geometry | null; points: Props['points'] }) {
  const map = useMap();
  useEffect(() => {
    let bounds: L.LatLngBounds | null = null;
    if (outline) bounds = L.geoJSON(outline as GeoJSON.GeoJsonObject).getBounds();
    else if (points.features.length === 1) {
      const [lng, lat] = points.features[0].geometry.coordinates;
      map.setView([lat, lng], 8);
      return;
    }
    map.fitBounds(bounds && bounds.isValid() ? bounds : NIGERIA_BOUNDS, { padding: [16, 16] });
  }, [map, outline, points]);
  return null;
}

const contextStyle = { color: '#9aa5b4', weight: 0.7, fill: false };
const outlineStyle = { color: '#0b1f3a', weight: 2, fillColor: '#2563a8', fillOpacity: 0.06 };

/** Project locations as circle markers, coloured by status (status is also in each tooltip). */
export default function PointMap({ points, outline, context, highlightId, onSelect, height = 360 }: Props) {
  return (
    <MapContainer bounds={NIGERIA_BOUNDS} minZoom={5} maxZoom={13} scrollWheelZoom={false} style={{ height, width: '100%' }}>
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
        subdomains="abcd"
      />
      {context && <GeoJSON data={context} style={contextStyle} interactive={false} />}
      {outline && <GeoJSON key={JSON.stringify(outline).length} data={outline as GeoJSON.GeoJsonObject} style={outlineStyle} interactive={false} />}
      {points.features.map((f) => {
        const [lng, lat] = f.geometry.coordinates;
        const p = f.properties;
        const active = p.id === highlightId;
        return (
          <CircleMarker
            key={p.id}
            center={[lat, lng]}
            radius={active ? 9 : 6}
            pathOptions={{ color: '#ffffff', weight: 1.5, fillColor: STATUS_COLORS[p.status] ?? '#8792a2', fillOpacity: 0.95 }}
            eventHandlers={onSelect ? { click: () => onSelect(p) } : undefined}
          >
            <Tooltip className="neip-tooltip" direction="top" offset={[0, -6]}>
              <div className="text-xs">
                <div className="font-semibold">{p.projectId}</div>
                <div>{p.projectType} · {p.status}</div>
                <div className="text-[#5b6676]">{p.stateName} · {fmtKw(p.capacityKw)}</div>
              </div>
            </Tooltip>
          </CircleMarker>
        );
      })}
      <FitBounds outline={outline} points={points} />
    </MapContainer>
  );
}
