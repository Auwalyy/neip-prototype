'use client';

import type { Feature, FeatureCollection, Geometry } from 'geojson';
import L, { type Layer, type LeafletMouseEvent, type Path } from 'leaflet';
import { useEffect, useMemo, useRef } from 'react';
import { GeoJSON, MapContainer, TileLayer, useMap } from 'react-leaflet';
import { fmtPct } from '@/lib/format';
import { colorFor, metricDef, type MapMetric } from '@/lib/metrics';
import type { MapIndicator, StateFeatureProps } from '@/types/api';

export const NIGERIA_BOUNDS: L.LatLngBoundsExpression = [
  [4.1, 2.6],
  [13.95, 14.75],
];

interface Props {
  boundaries: FeatureCollection<Geometry, StateFeatureProps>;
  values: Map<number, MapIndicator>;
  metric: MapMetric;
  selectedStateId: number | null;
  onSelect: (stateId: number) => void;
  height?: number | string;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

function tooltipHtml(props: StateFeatureProps, value: MapIndicator | undefined, metric: MapMetric) {
  const def = metricDef(metric);
  const v = value?.[metric] ?? null;
  return `<div style="min-width:140px"><div style="font-weight:600;font-size:13px">${escapeHtml(props.name)}</div>
    <div style="font-size:12px;color:#5b6676">${escapeHtml(props.regionName)}</div>
    <div style="margin-top:4px;font-size:12px">${escapeHtml(def.label)}: <strong>${v === null ? 'No data' : fmtPct(v, 0)}</strong></div></div>`;
}

/** Keeps the map fitted to Nigeria when the container resizes (e.g. mobile rotation). */
function FitToNigeria() {
  const map = useMap();
  useEffect(() => {
    const fit = () => map.fitBounds(NIGERIA_BOUNDS, { padding: [8, 8] });
    fit();
    const observer = new ResizeObserver(() => {
      map.invalidateSize();
      fit();
    });
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  return null;
}

export default function ChoroplethMap({ boundaries, values, metric, selectedStateId, onSelect, height = 520 }: Props) {
  const layerRef = useRef<L.GeoJSON | null>(null);
  const selectRef = useRef(onSelect);
  selectRef.current = onSelect;

  const styleFor = useMemo(
    () => (feature?: Feature<Geometry, StateFeatureProps>): L.PathOptions => {
      const id = feature?.properties.stateId ?? -1;
      const value = values.get(id)?.[metric] ?? null;
      const selected = id === selectedStateId;
      return {
        fillColor: colorFor(value),
        fillOpacity: value === null ? 0.55 : 0.92,
        color: selected ? '#0b1f3a' : '#ffffff',
        weight: selected ? 2.5 : 0.8,
        dashArray: value === null && !selected ? '3 3' : undefined,
      };
    },
    [values, metric, selectedStateId],
  );

  // Restyle and refresh tooltips in place when the metric, year or selection changes.
  useEffect(() => {
    const group = layerRef.current;
    if (!group) return;
    group.eachLayer((layer) => {
      const path = layer as Path & { feature?: Feature<Geometry, StateFeatureProps> };
      if (!path.feature) return;
      path.setStyle(styleFor(path.feature));
      path.setTooltipContent(tooltipHtml(path.feature.properties, values.get(path.feature.properties.stateId), metric));
      if (path.feature.properties.stateId === selectedStateId) path.bringToFront();
    });
  }, [styleFor, values, metric, selectedStateId]);

  const onEachFeature = (feature: Feature<Geometry, StateFeatureProps>, layer: Layer) => {
    const path = layer as Path;
    path.bindTooltip(tooltipHtml(feature.properties, values.get(feature.properties.stateId), metric), { sticky: true, className: 'neip-tooltip', direction: 'top', offset: [0, -6] });
    path.on({
      click: () => selectRef.current(feature.properties.stateId),
      mouseover: (e: LeafletMouseEvent) => {
        (e.target as Path).setStyle({ weight: 2, color: '#12305a' });
        (e.target as Path).bringToFront();
      },
      mouseout: (e: LeafletMouseEvent) => {
        const target = e.target as Path & { feature?: Feature<Geometry, StateFeatureProps> };
        if (target.feature) target.setStyle(styleFor(target.feature));
      },
    });
  };

  return (
    <MapContainer
      bounds={NIGERIA_BOUNDS}
      maxBounds={[[1.5, -1.5], [16.5, 18.5]]}
      minZoom={5}
      maxZoom={10}
      zoomSnap={0.25}
      scrollWheelZoom={false}
      style={{ height, width: '100%' }}
      attributionControl
    >
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}{r}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a> · Boundaries: geoBoundaries (GRID3), CC BY 4.0'
        subdomains="abcd"
      />
      <GeoJSON ref={layerRef} data={boundaries} style={styleFor as L.StyleFunction} onEachFeature={onEachFeature as (f: Feature, l: Layer) => void} />
      <FitToNigeria />
    </MapContainer>
  );
}
