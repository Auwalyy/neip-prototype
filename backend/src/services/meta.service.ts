import { prisma } from '../config/prisma';
import { BOUNDARY_SOURCE } from '../data/reference';

const IMPORTED = { in: ['IMPORTED', 'PARTIALLY_IMPORTED'] as ('IMPORTED' | 'PARTIALLY_IMPORTED')[] };

/** Public-safe dataset fields: no uploader identity, no file contents. */
const publicDatasetSelect = {
  id: true,
  datasetType: true,
  description: true,
  reportingYear: true,
  source: true,
  methodology: true,
  geographicLevel: true,
  provenance: true,
  provenanceClass: true,
  successfulRecords: true,
  importedAt: true,
} as const;

/** Provenance of the datasets behind a set of displayed records. */
export async function provenanceSummary(datasetIds: number[]) {
  const datasets = datasetIds.length
    ? await prisma.dataset.findMany({ where: { id: { in: datasetIds } }, select: publicDatasetSelect, orderBy: { importedAt: 'desc' } })
    : [];
  const statuses = datasetIds.length
    ? await prisma.energyIndicator.groupBy({ by: ['dataStatus'], where: { datasetId: { in: datasetIds } } })
    : [];
  return {
    containsDemoData: datasets.some((d) => d.provenanceClass === 'DEMO'),
    datasets,
    dataStatusLabels: statuses.map((s) => s.dataStatus),
  };
}

export async function getMeta() {
  const [years, datasets, projectDemo, lastImport] = await Promise.all([
    prisma.energyIndicator.groupBy({ by: ['reportingYear'], orderBy: { reportingYear: 'desc' } }),
    prisma.dataset.findMany({ where: { uploadStatus: IMPORTED }, select: publicDatasetSelect, orderBy: { importedAt: 'desc' } }),
    prisma.energyProject.groupBy({ by: ['dataStatus'] }),
    prisma.dataset.findFirst({ where: { uploadStatus: IMPORTED }, orderBy: { importedAt: 'desc' }, select: { importedAt: true } }),
  ]);
  return {
    reportingYears: years.map((y) => y.reportingYear),
    latestYear: years[0]?.reportingYear ?? null,
    containsDemoData: datasets.some((d) => d.provenanceClass === 'DEMO'),
    lastUpdated: lastImport?.importedAt ?? null,
    datasets,
    projectDataStatusLabels: projectDemo.map((p) => p.dataStatus),
    boundarySource: {
      name: BOUNDARY_SOURCE,
      url: 'https://www.geoboundaries.org/countryDownloads.html',
      licence: 'Creative Commons Attribution 4.0 International (CC BY 4.0)',
    },
  };
}

export async function getDataDictionary() {
  return prisma.dataDictionaryEntry.findMany({ orderBy: { sortOrder: 'asc' } });
}

export async function listRegions() {
  const regions = await prisma.region.findMany({
    orderBy: { name: 'asc' },
    include: { states: { select: { id: true, name: true }, orderBy: { name: 'asc' } } },
  });
  return regions.map((r) => ({ id: r.id, code: r.code, name: r.name, stateCount: r.states.length, states: r.states }));
}
