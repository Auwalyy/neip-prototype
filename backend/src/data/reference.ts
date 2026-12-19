/**
 * Reference geography for Nigeria.
 *
 * - Regions are the six geopolitical zones.
 * - `stateCode` is the identifier used in the supplied NEIP workbook (NG-01 … NG-37).
 *   It is synthetic and is NOT an official government code.
 * - `isoCode` is the ISO 3166-2:NG subdivision code, used to join boundary geometries.
 * - `lat`/`lng` are the approximate reference points from the workbook. They are used
 *   for labelling only; boundaries come from geoBoundaries (see docs/database-schema.md).
 */
export interface RegionRef {
  code: string;
  name: string;
}

export interface StateRef {
  name: string;
  stateCode: string;
  isoCode: string;
  region: string;
  lat: number;
  lng: number;
  aliases?: string[];
}

export const REGIONS: RegionRef[] = [
  { code: 'NC', name: 'North Central' },
  { code: 'NE', name: 'North East' },
  { code: 'NW', name: 'North West' },
  { code: 'SE', name: 'South East' },
  { code: 'SS', name: 'South South' },
  { code: 'SW', name: 'South West' },
];

export const STATES: StateRef[] = [
  { name: 'Abia', stateCode: 'NG-01', isoCode: 'NG-AB', region: 'SE', lat: 5.4309, lng: 7.5247 },
  { name: 'Adamawa', stateCode: 'NG-02', isoCode: 'NG-AD', region: 'NE', lat: 9.3265, lng: 12.3984 },
  { name: 'Akwa Ibom', stateCode: 'NG-03', isoCode: 'NG-AK', region: 'SS', lat: 5.0513, lng: 7.9335 },
  { name: 'Anambra', stateCode: 'NG-04', isoCode: 'NG-AN', region: 'SE', lat: 6.2209, lng: 7.0679 },
  { name: 'Bauchi', stateCode: 'NG-05', isoCode: 'NG-BA', region: 'NE', lat: 10.3158, lng: 9.8442 },
  { name: 'Bayelsa', stateCode: 'NG-06', isoCode: 'NG-BY', region: 'SS', lat: 4.8678, lng: 5.8987 },
  { name: 'Benue', stateCode: 'NG-07', isoCode: 'NG-BE', region: 'NC', lat: 7.3369, lng: 8.7404 },
  { name: 'Borno', stateCode: 'NG-08', isoCode: 'NG-BO', region: 'NE', lat: 11.8333, lng: 13.15 },
  { name: 'Cross River', stateCode: 'NG-09', isoCode: 'NG-CR', region: 'SS', lat: 5.9631, lng: 8.33 },
  { name: 'Delta', stateCode: 'NG-10', isoCode: 'NG-DE', region: 'SS', lat: 5.5325, lng: 5.8987 },
  { name: 'Ebonyi', stateCode: 'NG-11', isoCode: 'NG-EB', region: 'SE', lat: 6.2649, lng: 8.0137 },
  { name: 'Edo', stateCode: 'NG-12', isoCode: 'NG-ED', region: 'SS', lat: 6.5244, lng: 5.8987 },
  { name: 'Ekiti', stateCode: 'NG-13', isoCode: 'NG-EK', region: 'SW', lat: 7.7188, lng: 5.31 },
  { name: 'Enugu', stateCode: 'NG-14', isoCode: 'NG-EN', region: 'SE', lat: 6.4584, lng: 7.5464 },
  { name: 'Gombe', stateCode: 'NG-15', isoCode: 'NG-GO', region: 'NE', lat: 10.2897, lng: 11.1673 },
  { name: 'Imo', stateCode: 'NG-16', isoCode: 'NG-IM', region: 'SE', lat: 5.572, lng: 7.0588 },
  { name: 'Jigawa', stateCode: 'NG-17', isoCode: 'NG-JI', region: 'NW', lat: 12.228, lng: 9.5616 },
  { name: 'Kaduna', stateCode: 'NG-18', isoCode: 'NG-KD', region: 'NW', lat: 10.5105, lng: 7.4165 },
  { name: 'Kano', stateCode: 'NG-19', isoCode: 'NG-KN', region: 'NW', lat: 12.0022, lng: 8.5919 },
  { name: 'Katsina', stateCode: 'NG-20', isoCode: 'NG-KT', region: 'NW', lat: 12.9908, lng: 7.6018 },
  { name: 'Kebbi', stateCode: 'NG-21', isoCode: 'NG-KE', region: 'NW', lat: 12.4539, lng: 4.1975 },
  { name: 'Kogi', stateCode: 'NG-22', isoCode: 'NG-KO', region: 'NC', lat: 7.8, lng: 6.7333 },
  { name: 'Kwara', stateCode: 'NG-23', isoCode: 'NG-KW', region: 'NC', lat: 8.9669, lng: 4.3874 },
  { name: 'Lagos', stateCode: 'NG-24', isoCode: 'NG-LA', region: 'SW', lat: 6.5244, lng: 3.3792 },
  { name: 'Nasarawa', stateCode: 'NG-25', isoCode: 'NG-NA', region: 'NC', lat: 8.5378, lng: 8.3, aliases: ['Nassarawa'] },
  { name: 'Niger', stateCode: 'NG-26', isoCode: 'NG-NI', region: 'NC', lat: 9.9309, lng: 5.5983 },
  { name: 'Ogun', stateCode: 'NG-27', isoCode: 'NG-OG', region: 'SW', lat: 7.1475, lng: 3.3619 },
  { name: 'Ondo', stateCode: 'NG-28', isoCode: 'NG-ON', region: 'SW', lat: 7.2508, lng: 5.2103 },
  { name: 'Osun', stateCode: 'NG-29', isoCode: 'NG-OS', region: 'SW', lat: 7.5629, lng: 4.52 },
  { name: 'Oyo', stateCode: 'NG-30', isoCode: 'NG-OY', region: 'SW', lat: 7.3775, lng: 3.947 },
  { name: 'Plateau', stateCode: 'NG-31', isoCode: 'NG-PL', region: 'NC', lat: 9.2182, lng: 9.5179 },
  { name: 'Rivers', stateCode: 'NG-32', isoCode: 'NG-RI', region: 'SS', lat: 4.8156, lng: 7.0498 },
  { name: 'Sokoto', stateCode: 'NG-33', isoCode: 'NG-SO', region: 'NW', lat: 13.0059, lng: 5.2476 },
  { name: 'Taraba', stateCode: 'NG-34', isoCode: 'NG-TA', region: 'NE', lat: 8.8932, lng: 11.3596 },
  { name: 'Yobe', stateCode: 'NG-35', isoCode: 'NG-YO', region: 'NE', lat: 12.2939, lng: 11.966 },
  { name: 'Zamfara', stateCode: 'NG-36', isoCode: 'NG-ZA', region: 'NW', lat: 12.1704, lng: 6.6641 },
  {
    name: 'FCT',
    stateCode: 'NG-37',
    isoCode: 'NG-FC',
    region: 'NC',
    lat: 9.0765,
    lng: 7.3986,
    aliases: ['Federal Capital Territory', 'Abuja', 'Abuja Federal Capital Territory', 'FCT Abuja'],
  },
];

/** Normalise a state name for matching: case-, whitespace- and punctuation-insensitive. */
export function normaliseStateName(value: string): string {
  return value
    .toLowerCase()
    .replace(/\bstate\b/g, '')
    .replace(/[^a-z]/g, '');
}

/** Boundary dataset metadata (also documented in docs/database-schema.md). */
export const BOUNDARY_SOURCE =
  'geoBoundaries gbOpen NGA ADM1 (source: GRID3 Nigeria State Boundaries, 2022) — CC BY 4.0';

/** Known categorical values; unknown values are accepted with a warning. */
export const PROJECT_TYPES = ['Solar mini-grid', 'Public facility solar', 'Grid extension', 'Clean cooking pilot'];
export const PROJECT_STATUSES = ['Planned', 'Under construction', 'Operational', 'Needs verification', 'Decommissioned'];
