import type { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ApiError, pageMeta } from '../utils/http';
import { num } from '../utils/numbers';
import { stateContainingPoint } from './geo.service';

export const PROJECT_SORT_KEYS = ['projectId', 'projectName', 'capacityKw', 'beneficiariesEstimate', 'commissioningYear', 'state'] as const;
export type ProjectSortKey = (typeof PROJECT_SORT_KEYS)[number];

export interface ProjectListQuery {
  search?: string;
  stateId?: number;
  regionId?: number;
  projectType?: string;
  status?: string;
  commissioningYear?: number;
  yearFrom?: number;
  yearTo?: number;
  page: number;
  pageSize: number;
  sort: ProjectSortKey;
  order: 'asc' | 'desc';
}

const projectSelect = {
  id: true,
  projectId: true,
  projectName: true,
  projectType: true,
  status: true,
  capacityKw: true,
  beneficiariesEstimate: true,
  latitude: true,
  longitude: true,
  commissioningYear: true,
  dataStatus: true,
  datasetId: true,
  state: { select: { id: true, name: true, region: { select: { code: true, name: true } } } },
  dataset: { select: { provenanceClass: true, source: true } },
} satisfies Prisma.EnergyProjectSelect;

type ProjectRow = Prisma.EnergyProjectGetPayload<{ select: typeof projectSelect }>;

function serialise(p: ProjectRow) {
  return {
    id: p.id,
    projectId: p.projectId,
    projectName: p.projectName,
    projectType: p.projectType,
    status: p.status,
    capacityKw: num(p.capacityKw),
    beneficiariesEstimate: p.beneficiariesEstimate,
    latitude: num(p.latitude),
    longitude: num(p.longitude),
    commissioningYear: p.commissioningYear,
    dataStatus: p.dataStatus,
    datasetId: p.datasetId,
    provenanceClass: p.dataset.provenanceClass,
    state: { id: p.state.id, name: p.state.name, regionCode: p.state.region.code, regionName: p.state.region.name },
  };
}

function buildWhere(q: Partial<ProjectListQuery>): Prisma.EnergyProjectWhereInput {
  const year: Prisma.IntNullableFilter = {};
  if (q.commissioningYear) year.equals = q.commissioningYear;
  if (q.yearFrom) year.gte = q.yearFrom;
  if (q.yearTo) year.lte = q.yearTo;
  return {
    ...(q.stateId && { stateId: q.stateId }),
    ...(q.regionId && { state: { regionId: q.regionId } }),
    ...(q.projectType && { projectType: q.projectType }),
    ...(q.status && { status: q.status }),
    ...(Object.keys(year).length && { commissioningYear: year }),
    ...(q.search && {
      OR: [
        { projectId: { contains: q.search, mode: 'insensitive' } },
        { projectName: { contains: q.search, mode: 'insensitive' } },
        { state: { name: { contains: q.search, mode: 'insensitive' } } },
      ],
    }),
  };
}

function orderBy(sort: ProjectSortKey, order: 'asc' | 'desc'): Prisma.EnergyProjectOrderByWithRelationInput[] {
  const primary: Prisma.EnergyProjectOrderByWithRelationInput =
    sort === 'state' ? { state: { name: order } }
      : sort === 'capacityKw' || sort === 'beneficiariesEstimate' || sort === 'commissioningYear'
        ? { [sort]: { sort: order, nulls: 'last' } }
        : { [sort]: order };
  return [primary, { projectId: 'asc' }];
}

export async function listProjects(q: ProjectListQuery) {
  const where = buildWhere(q);
  const [total, items, agg] = await Promise.all([
    prisma.energyProject.count({ where }),
    prisma.energyProject.findMany({
      where,
      select: projectSelect,
      orderBy: orderBy(q.sort, q.order),
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
    }),
    prisma.energyProject.aggregate({ where, _sum: { capacityKw: true, beneficiariesEstimate: true } }),
  ]);
  return {
    items: items.map(serialise),
    meta: {
      ...pageMeta(q.page, q.pageSize, total),
      totalCapacityKw: num(agg._sum.capacityKw),
      totalBeneficiaries: agg._sum.beneficiariesEstimate ?? 0,
    },
  };
}

export async function getProject(idOrCode: string) {
  const isNumeric = /^\d+$/.test(idOrCode);
  const project = await prisma.energyProject.findFirst({
    where: isNumeric ? { id: Number(idOrCode) } : { projectId: { equals: idOrCode, mode: 'insensitive' } },
    select: {
      ...projectSelect,
      createdAt: true,
      updatedAt: true,
      dataset: { select: { id: true, provenanceClass: true, source: true, provenance: true, importedAt: true, originalFilename: true } },
    },
  });
  if (!project) throw ApiError.notFound('Project');
  const lat = num(project.latitude);
  const lng = num(project.longitude);
  // Spatial cross-check: which state boundary actually contains the point?
  const containingState = lat !== null && lng !== null ? await stateContainingPoint(lat, lng) : null;
  return {
    ...serialise(project),
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
    dataset: project.dataset,
    spatial: {
      containingState,
      matchesRecordedState: containingState === null ? null : containingState === project.state.name,
    },
  };
}

/** Distinct values present in the data, used to populate filter controls. */
export async function projectFacets() {
  const [types, statuses, years, states] = await Promise.all([
    prisma.energyProject.groupBy({ by: ['projectType'], _count: { _all: true }, orderBy: { projectType: 'asc' } }),
    prisma.energyProject.groupBy({ by: ['status'], _count: { _all: true }, orderBy: { status: 'asc' } }),
    prisma.energyProject.groupBy({ by: ['commissioningYear'], _count: { _all: true }, orderBy: { commissioningYear: 'desc' } }),
    prisma.state.findMany({ where: { projects: { some: {} } }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
  ]);
  return {
    projectTypes: types.map((t) => ({ value: t.projectType, count: t._count._all })),
    statuses: statuses.map((s) => ({ value: s.status, count: s._count._all })),
    commissioningYears: years.filter((y) => y.commissioningYear !== null).map((y) => ({ value: y.commissioningYear as number, count: y._count._all })),
    states,
  };
}

export async function projectSummary(filter: { regionId?: number; stateId?: number }) {
  const where = buildWhere(filter);
  const [agg, byType, byStatus] = await Promise.all([
    prisma.energyProject.aggregate({ where, _count: { _all: true }, _sum: { capacityKw: true, beneficiariesEstimate: true } }),
    prisma.energyProject.groupBy({ by: ['projectType'], where, _count: { _all: true }, _sum: { capacityKw: true }, orderBy: { projectType: 'asc' } }),
    prisma.energyProject.groupBy({ by: ['status'], where, _count: { _all: true }, orderBy: { status: 'asc' } }),
  ]);
  return {
    total: agg._count._all,
    totalCapacityKw: num(agg._sum.capacityKw),
    totalBeneficiaries: agg._sum.beneficiariesEstimate ?? 0,
    byType: byType.map((t) => ({ projectType: t.projectType, count: t._count._all, capacityKw: num(t._sum.capacityKw) })),
    byStatus: byStatus.map((s) => ({ status: s.status, count: s._count._all })),
  };
}

/** Most recent records: latest commissioning year first, then most recently imported. */
export async function recentProjects(limit: number, regionId?: number) {
  const items = await prisma.energyProject.findMany({
    where: buildWhere({ regionId }),
    select: projectSelect,
    orderBy: [{ commissioningYear: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }, { projectId: 'desc' }],
    take: limit,
  });
  return items.map(serialise);
}
