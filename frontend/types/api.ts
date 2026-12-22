/** Types for the NEIP REST API (see docs/api-documentation.md). */

export type ProvenanceClass = 'DEMO' | 'VERIFIED';
export type DatasetType = 'STATE_INDICATORS' | 'ENERGY_PROJECTS';
export type UploadStatus = 'VALIDATED' | 'VALIDATION_FAILED' | 'IMPORTED' | 'PARTIALLY_IMPORTED' | 'IMPORT_FAILED';
export type AdminRole = 'ADMIN' | 'ANALYST';

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface Measured {
  value: number | null;
  coverage: number;
}

export interface IndicatorRow {
  stateId: number;
  stateName: string;
  regionId: number;
  regionCode: string;
  regionName: string;
  reportingYear: number;
  populationMillions: number | null;
  electricityAccessPct: number | null;
  gridSupplyReliabilityPct: number | null;
  cleanCookingAccessPct: number | null;
  miniGridSites: number | null;
  solarPublicFacilityProjects: number | null;
  averageTariffNgnKwh: number | null;
  dataStatus: string;
  datasetId: number;
}

export interface PublicDataset {
  id: number;
  datasetType: DatasetType;
  description: string | null;
  reportingYear: number | null;
  source: string;
  methodology: string | null;
  geographicLevel: string;
  provenance: string;
  provenanceClass: ProvenanceClass;
  successfulRecords: number;
  importedAt: string | null;
}

export interface Provenance {
  containsDemoData: boolean;
  datasets: PublicDataset[];
  dataStatusLabels: string[];
}

export interface Meta {
  reportingYears: number[];
  latestYear: number | null;
  containsDemoData: boolean;
  lastUpdated: string | null;
  datasets: PublicDataset[];
  projectDataStatusLabels: string[];
  boundarySource: { name: string; url: string; licence: string };
}

export interface RegionSummary {
  regionId: number;
  code: string;
  name: string;
  statesInRegion: number;
  statesCovered: number;
  populationMillions: number | null;
  populationWithoutAccessMillions: number | null;
  electricityAccessPct: number | null;
  gridSupplyReliabilityPct: number | null;
  cleanCookingAccessPct: number | null;
  miniGridSites: number | null;
  solarPublicFacilityProjects: number | null;
}

export interface RankedState {
  stateId: number;
  stateName: string;
  regionCode: string;
  value: number;
}

export interface Project {
  id: number;
  projectId: string;
  projectName: string;
  projectType: string;
  status: string;
  capacityKw: number | null;
  beneficiariesEstimate: number | null;
  latitude: number | null;
  longitude: number | null;
  commissioningYear: number | null;
  dataStatus: string;
  datasetId: number;
  provenanceClass: ProvenanceClass;
  state: { id: number; name: string; regionCode: string; regionName: string };
}

export interface ProjectDetail extends Project {
  createdAt: string;
  updatedAt: string;
  dataset: { id: number; provenanceClass: ProvenanceClass; source: string; provenance: string; importedAt: string | null; originalFilename: string };
  spatial: { containingState: string | null; matchesRecordedState: boolean | null };
}

export interface ProjectSummary {
  total: number;
  totalCapacityKw: number | null;
  totalBeneficiaries: number;
  byType: { projectType: string; count: number; capacityKw: number | null }[];
  byStatus: { status: string; count: number }[];
}

export interface Overview {
  year: number | null;
  availableYears: number[];
  regionId: number | null;
  kpis: {
    statesCovered: number;
    totalStates: number;
    electricityAccessPct: Measured;
    electricityAccessSimpleAvgPct: Measured;
    populationMillions: Measured;
    populationWithoutAccessMillions: Measured;
    gridSupplyReliabilityPct: Measured;
    gridSupplyReliabilitySimpleAvgPct: Measured;
    cleanCookingAccessPct: Measured;
    miniGridSites: Measured;
    solarPublicFacilityProjects: Measured;
    averageTariffNgnKwh: Measured;
  };
  regions: RegionSummary[];
  accessDistribution: { bands: { label: string; min: number; max: number; states: number; stateNames: string[] }[]; missing: number };
  electricityAccessRanking: { highest: RankedState[]; lowest: RankedState[] };
  gridReliabilityRanking: { highest: RankedState[]; lowest: RankedState[] };
  cleanCookingRanking: { highest: RankedState[]; lowest: RankedState[] };
  missingStates: { id: number; name: string }[];
  projects: ProjectSummary;
  recentProjects: Project[];
  provenance: Provenance;
}

export interface Region {
  id: number;
  code: string;
  name: string;
  stateCount: number;
  states: { id: number; name: string }[];
}

export interface StateListItem {
  id: number;
  name: string;
  stateCode: string;
  isoCode: string | null;
  latitude: number;
  longitude: number;
  region: { id: number; code: string; name: string };
  indicators: IndicatorRow | null;
}

export interface Rank {
  position: number;
  of: number;
}

export interface StateHistoryRow {
  id: number;
  reportingYear: number;
  populationMillions: number | null;
  electricityAccessPct: number | null;
  gridSupplyReliabilityPct: number | null;
  cleanCookingAccessPct: number | null;
  miniGridSites: number | null;
  solarPublicFacilityProjects: number | null;
  averageTariffNgnKwh: number | null;
  dataStatus: string;
  datasetId: number;
  provenanceClass: ProvenanceClass;
  source: string;
  updatedAt: string;
}

export interface StateDetail {
  id: number;
  name: string;
  stateCode: string;
  isoCode: string | null;
  latitude: number;
  longitude: number;
  region: { id: number; code: string; name: string };
  year: number | null;
  areaKm2: number | null;
  boundarySource: string | null;
  boundary: GeoJSON.Geometry | null;
  bbox: GeoJSON.Polygon | null;
  indicators: StateHistoryRow | null;
  ranks: Record<'electricityAccessPct' | 'gridSupplyReliabilityPct' | 'cleanCookingAccessPct', Rank | null>;
  projects: ProjectSummary;
  provenance: Provenance;
}

export interface Comparison {
  year: number;
  states: {
    stateId: number;
    stateName: string;
    stateCode: string;
    regionCode: string;
    regionName: string;
    indicators: IndicatorRow | null;
    projectCount: number;
    projectCapacityKw: number | null;
  }[];
  national: { electricityAccessPct: number | null; gridSupplyReliabilityPct: number | null; cleanCookingAccessPct: number | null; averageTariffNgnKwh: number | null };
}

export interface MapIndicator {
  stateId: number;
  name: string;
  regionCode: string;
  hasData: boolean;
  populationMillions: number | null;
  electricityAccessPct: number | null;
  gridSupplyReliabilityPct: number | null;
  cleanCookingAccessPct: number | null;
  miniGridSites: number | null;
  solarPublicFacilityProjects: number | null;
  averageTariffNgnKwh: number | null;
  dataStatus: string | null;
  datasetId: number | null;
}

export interface StateFeatureProps {
  stateId: number;
  name: string;
  stateCode: string;
  isoCode: string | null;
  regionCode: string;
  regionName: string;
}

export interface ProjectFacets {
  projectTypes: { value: string; count: number }[];
  statuses: { value: string; count: number }[];
  commissioningYears: { value: number; count: number }[];
  states: { id: number; name: string }[];
}

export interface DataDictionaryEntry {
  id: number;
  field: string;
  description: string;
  unitOrType: string;
  notes: string | null;
}

// ─── Admin ────────────────────────────────────────────────────────────────

export interface AdminUser {
  id: number;
  name: string;
  email: string;
  role: AdminRole;
}

export interface DatasetListItem {
  id: number;
  originalFilename: string;
  fileType: string;
  fileSizeBytes: number;
  datasetType: DatasetType;
  sheetName: string | null;
  reportingYear: number | null;
  source: string;
  provenanceClass: ProvenanceClass;
  recordsCount: number;
  successfulRecords: number;
  failedRecords: number;
  uploadStatus: UploadStatus;
  uploadedAt: string;
  importedAt: string | null;
  uploadedBy: { name: string } | null;
}

export interface ImportLog {
  id: number;
  datasetId: number | null;
  datasetLabel: string;
  action: 'IMPORT' | 'DELETE';
  status: 'SUCCESS' | 'PARTIAL' | 'FAILED';
  totalRecords: number;
  successfulRecords: number;
  failedRecords: number;
  skippedRecords: number;
  options: Record<string, unknown> | null;
  errorDetails: { reason?: string; errorCount?: number; error?: string } | null;
  performedBy: { name: string } | null;
  createdAt: string;
}

export interface ColumnMapping {
  mapped: Record<string, string>;
  missing: string[];
  unknown: string[];
}

export interface DatasetDetail extends Omit<DatasetListItem, 'uploadedBy'> {
  description: string | null;
  methodology: string | null;
  geographicLevel: string;
  provenance: string;
  sha256: string;
  uploadedBy: { id: number; name: string; email: string } | null;
  hasStoredFile: boolean;
  importedRecords: number;
  importLogs: ImportLog[];
  validation: { errorCount: number; warningCount: number; existingDuplicates: number; validRows: number; invalidRows: number; totalRows: number };
  preview: { sheets: string[]; sheetName: string | null; headers: string[]; rows: Record<string, string | number | null>[]; mapping: ColumnMapping } | null;
}

export interface ValidationIssue {
  id: number;
  rowNumber: number | null;
  column: string | null;
  value: string | null;
  message: string;
  severity: 'ERROR' | 'WARNING';
  code: string;
}

export interface AdminDashboard {
  totalDatasets: number;
  totalImportedRecords: number;
  indicatorRecords: number;
  projectRecords: number;
  successfulImports: number;
  failedImports: number;
  datasetsByStatus: Partial<Record<UploadStatus, number>>;
  datasetsByType: Partial<Record<DatasetType, number>>;
  latestUploads: (Pick<DatasetListItem, 'id' | 'originalFilename' | 'datasetType' | 'sheetName' | 'uploadStatus' | 'provenanceClass' | 'recordsCount' | 'successfulRecords' | 'failedRecords' | 'uploadedAt' | 'uploadedBy'>)[];
}

export interface ImportResult {
  datasetId: number;
  totalRows: number;
  created: number;
  overwritten: number;
  skipped: number;
  failed: number;
  warnings: number;
  status: UploadStatus;
}

// ─── Insights ────────────────────────────────────────────────────────────────

export type InsightSegment = 'OFF_GRID_FIRST' | 'EXTEND_GRID' | 'IMPROVE_RELIABILITY' | 'SUSTAIN' | 'INSUFFICIENT_DATA';
export type PriorityTier = 'VERY_HIGH' | 'HIGH' | 'MODERATE' | 'LOWER';
export type InsightSeverity = 'critical' | 'warning' | 'info';

export interface InsightAction {
  id: string;
  title: string;
  rationale: string;
  severity: InsightSeverity;
}

export interface StateInsight {
  stateId: number;
  stateName: string;
  regionId: number;
  regionCode: string;
  regionName: string;
  rank: number;
  score: number | null;
  tier: PriorityTier | null;
  components: { scale: number | null; access: number | null; reliability: number | null; cooking: number | null; infrastructure: number | null };
  populationMillions: number | null;
  unservedMillions: number | null;
  electricityAccessPct: number | null;
  gridSupplyReliabilityPct: number | null;
  cleanCookingAccessPct: number | null;
  averageTariffNgnKwh: number | null;
  infraPerMillionUnserved: number | null;
  segment: InsightSegment;
  actions: InsightAction[];
  projects: { total: number; operational: number; underConstruction: number; planned: number; needsVerification: number };
  completeness: number;
}

export interface InsightFinding {
  id: string;
  kind: 'concentration' | 'regional' | 'segment' | 'reliability' | 'cooking' | 'investment' | 'pipeline';
  severity: InsightSeverity;
  headline: string;
  detail: string;
  recommendation: string;
  metric: { label: string; value: string };
  link: { href: string; label: string };
}

export interface Insights {
  year: number;
  regionId: number | null;
  scope: string;
  rankedStates: number;
  benchmarks: {
    electricityAccessPct: number | null;
    gridSupplyReliabilityPct: number | null;
    cleanCookingAccessPct: number | null;
    averageTariffNgnKwh: number | null;
    infraPerMillionUnserved: number | null;
    unservedMillions: number;
  };
  findings: InsightFinding[];
  segments: { segment: InsightSegment; label: string; description: string; stateCount: number; unservedMillions: number; states: string[] }[];
  states: StateInsight[];
  method: { priorityScore: string; weights: Record<string, number>; tiers: string; segments: string; caveat: string };
  provenance: { containsDemoData: boolean; dataStatusLabels: string[] };
}
