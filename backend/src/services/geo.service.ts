/**
 * PostGIS access. Prisma cannot model geometry columns, so spatial reads and
 * writes go through parameterised raw SQL here (never string-concatenated).
 */
import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import type { Issue } from './dataset-validation';

type Db = Prisma.TransactionClient | typeof prisma;

/** Tolerance before a point counts as outside its state (simplified boundaries are coarse at edges). */
const BOUNDARY_TOLERANCE_METRES = 5000;

export interface PointCheck {
  rowNumber: number;
  stateId: number;
  stateName: string;
  lat: number;
  lng: number;
  column?: string;
}

/**
 * Flag coordinates that fall outside the boundary of the state they reference,
 * or outside Nigeria altogether. Findings are warnings: coordinates are kept.
 */
export async function checkPointsAgainstBoundaries(points: PointCheck[]): Promise<Issue[]> {
  if (points.length === 0) return [];
  const rows = await prisma.$queryRaw<{ row_number: number; in_state: boolean | null; in_nigeria: boolean }[]>`
    WITH pts AS (
      SELECT v.row_number, v.state_id, ST_SetSRID(ST_MakePoint(v.lng, v.lat), 4326) AS geom
      FROM unnest(${points.map((p) => p.rowNumber)}::int[], ${points.map((p) => p.stateId)}::int[],
                  ${points.map((p) => p.lat)}::float8[], ${points.map((p) => p.lng)}::float8[])
           AS v(row_number, state_id, lat, lng)
    )
    SELECT pts.row_number,
           CASE WHEN s.boundary_geometry IS NULL THEN NULL
                ELSE ST_DWithin(s.boundary_geometry::geography, pts.geom::geography, ${BOUNDARY_TOLERANCE_METRES})
           END AS in_state,
           EXISTS (SELECT 1 FROM states n WHERE ST_Intersects(n.boundary_geometry, pts.geom)) AS in_nigeria
    FROM pts JOIN states s ON s.id = pts.state_id`;

  const byRow = new Map(points.map((p) => [p.rowNumber, p]));
  const issues: Issue[] = [];
  for (const r of rows) {
    const p = byRow.get(r.row_number)!;
    const value = `${p.lat}, ${p.lng}`;
    if (!r.in_nigeria) {
      issues.push({ rowNumber: r.row_number, column: p.column ?? 'latitude', value, severity: 'WARNING', code: 'OUTSIDE_NIGERIA',
        message: 'Coordinates fall outside Nigeria\'s state boundaries. Check for swapped latitude/longitude.' });
    } else if (r.in_state === false) {
      issues.push({ rowNumber: r.row_number, column: p.column ?? 'latitude', value, severity: 'WARNING', code: 'OUTSIDE_STATE_BOUNDARY',
        message: `Coordinates fall more than ${BOUNDARY_TOLERANCE_METRES / 1000} km outside the boundary of ${p.stateName}.` });
    }
  }
  return issues;
}

/** Populate PostGIS points from the numeric coordinates of a dataset's projects. */
export async function syncProjectLocations(db: Db, datasetId: number): Promise<number> {
  return db.$executeRaw`
    UPDATE energy_projects
    SET location = CASE WHEN latitude IS NULL OR longitude IS NULL THEN NULL
                        ELSE ST_SetSRID(ST_MakePoint(longitude::float8, latitude::float8), 4326) END
    WHERE dataset_id = ${datasetId}`;
}

export async function setStateBoundary(db: Db, stateId: number, geojson: string, source: string): Promise<void> {
  await db.$executeRaw`
    UPDATE states
    SET boundary_geometry = ST_Multi(ST_CollectionExtract(ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON(${geojson}), 4326)), 3)),
        boundary_source = ${source},
        updated_at = now()
    WHERE id = ${stateId}`;
}

export interface StateBoundaryRow {
  id: number;
  name: string;
  state_code: string;
  iso_code: string | null;
  region_code: string;
  region_name: string;
  geometry: string | null;
}

/** State boundaries as GeoJSON, simplified for web display (~100 m tolerance). */
export async function getStateBoundaries(): Promise<StateBoundaryRow[]> {
  return prisma.$queryRaw<StateBoundaryRow[]>`
    SELECT s.id, s.name, s.state_code, s.iso_code, r.code AS region_code, r.name AS region_name,
           ST_AsGeoJSON(ST_SimplifyPreserveTopology(s.boundary_geometry, 0.001), 5) AS geometry
    FROM states s JOIN regions r ON r.id = s.region_id
    ORDER BY s.name`;
}

export interface StateGeoFacts {
  area_km2: number | null;
  bbox: string | null;
  boundary_source: string | null;
  geometry: string | null;
}

export async function getStateGeoFacts(stateId: number): Promise<StateGeoFacts | null> {
  const rows = await prisma.$queryRaw<StateGeoFacts[]>`
    SELECT ROUND((ST_Area(boundary_geometry::geography) / 1e6)::numeric, 0)::float8 AS area_km2,
           ST_AsGeoJSON(ST_Envelope(boundary_geometry), 5) AS bbox,
           boundary_source,
           ST_AsGeoJSON(ST_SimplifyPreserveTopology(boundary_geometry, 0.0005), 5) AS geometry
    FROM states WHERE id = ${stateId}`;
  return rows[0] ?? null;
}

export interface ProjectPointRow {
  id: number;
  project_id: string;
  project_name: string;
  project_type: string;
  status: string;
  state_name: string;
  capacity_kw: number | null;
  lat: number;
  lng: number;
}

export interface ProjectPointFilter {
  bbox?: [number, number, number, number];
  withinStateId?: number;
  projectType?: string;
  status?: string;
}

/**
 * Project points selected spatially: by bounding box (map viewport) and/or by
 * true containment in a state's boundary geometry (not just the state_id label).
 */
export async function getProjectPoints(filter: ProjectPointFilter): Promise<ProjectPointRow[]> {
  const conditions: Prisma.Sql[] = [Prisma.sql`p.location IS NOT NULL`];
  if (filter.bbox) {
    const [minLng, minLat, maxLng, maxLat] = filter.bbox;
    conditions.push(Prisma.sql`p.location && ST_MakeEnvelope(${minLng}, ${minLat}, ${maxLng}, ${maxLat}, 4326)`);
  }
  if (filter.withinStateId !== undefined) {
    conditions.push(Prisma.sql`ST_Intersects(p.location, (SELECT boundary_geometry FROM states WHERE id = ${filter.withinStateId}))`);
  }
  if (filter.projectType) conditions.push(Prisma.sql`p.project_type = ${filter.projectType}`);
  if (filter.status) conditions.push(Prisma.sql`p.status = ${filter.status}`);

  return prisma.$queryRaw<ProjectPointRow[]>`
    SELECT p.id, p.project_id, p.project_name, p.project_type, p.status, s.name AS state_name,
           p.capacity_kw::float8 AS capacity_kw, ST_Y(p.location) AS lat, ST_X(p.location) AS lng
    FROM energy_projects p JOIN states s ON s.id = p.state_id
    WHERE ${Prisma.join(conditions, ' AND ')}
    ORDER BY p.project_id`;
}

/** Name of the state whose boundary actually contains a point (may differ from the recorded state). */
export async function stateContainingPoint(lat: number, lng: number): Promise<string | null> {
  const rows = await prisma.$queryRaw<{ name: string }[]>`
    SELECT name FROM states WHERE ST_Intersects(boundary_geometry, ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)) LIMIT 1`;
  return rows[0]?.name ?? null;
}

export async function postgisVersion(): Promise<string | null> {
  try {
    const rows = await prisma.$queryRaw<{ v: string }[]>`SELECT postgis_lib_version() AS v`;
    return rows[0]?.v ?? null;
  } catch {
    return null;
  }
}
