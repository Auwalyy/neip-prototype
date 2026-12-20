import type { Request, Response } from 'express';
import type { z } from 'zod';
import { ApiError, sendData } from '../utils/http';
import * as datasets from '../services/dataset.service';
import { COLUMN_SPECS } from '../services/dataset-validation';
import type * as v from '../validators/admin.validators';
import type { idParam } from '../validators/common';

type Q<T extends z.ZodTypeAny> = z.infer<T>;
const idOf = (res: Response) => (res.locals.params as Q<typeof idParam>).id;

export async function dashboard(_req: Request, res: Response) {
  sendData(res, await datasets.adminDashboard());
}

export async function list(_req: Request, res: Response) {
  const result = await datasets.listDatasets(res.locals.query as Q<typeof v.datasetsQuery>);
  sendData(res, result.items, result.meta);
}

export async function upload(req: Request, res: Response) {
  if (!req.file) throw ApiError.badRequest('Attach a file in the "file" field.');
  const body = res.locals.body as Q<typeof v.uploadBody>;
  const detail = await datasets.uploadDataset({
    buffer: req.file.buffer,
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    datasetType: body.datasetType,
    sheetName: body.sheetName,
    metadata: {
      description: body.description,
      reportingYear: body.reportingYear,
      source: body.source,
      methodology: body.methodology,
      geographicLevel: body.geographicLevel,
      provenance: body.provenance,
      provenanceClass: body.provenanceClass,
    },
    uploadedById: req.admin!.id,
  });
  sendData(res, detail, undefined, 201);
}

export async function detail(_req: Request, res: Response) {
  sendData(res, await datasets.getDatasetDetail(idOf(res)));
}

export async function revalidate(_req: Request, res: Response) {
  sendData(res, await datasets.revalidateDataset(idOf(res), res.locals.body as Q<typeof v.revalidateBody>));
}

export async function importDataset(req: Request, res: Response) {
  sendData(res, await datasets.importDataset(idOf(res), res.locals.body as Q<typeof v.importBody>, req.admin!.id));
}

export async function errors(_req: Request, res: Response) {
  const q = res.locals.query as Q<typeof v.issuesQuery>;
  if (q.format === 'csv') {
    const { filename, csv } = await datasets.issuesCsv(idOf(res));
    res.set('Content-Type', 'text/csv; charset=utf-8');
    res.set('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(`\uFEFF${csv}`);
    return;
  }
  const result = await datasets.listIssues(idOf(res), q);
  sendData(res, result.items, result.meta);
}

export async function remove(req: Request, res: Response) {
  sendData(res, await datasets.deleteDataset(idOf(res), req.admin!.id));
}

export async function importLogs(_req: Request, res: Response) {
  const result = await datasets.listImportLogs(res.locals.query as Q<typeof v.importLogsQuery>);
  sendData(res, result.items, result.meta);
}

/** A CSV template with the expected header row for each dataset type. */
export async function template(_req: Request, res: Response) {
  const { type } = res.locals.query as Q<typeof v.templateQuery>;
  const headers = COLUMN_SPECS[type].map((c) => c.key).join(',');
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', `attachment; filename="neip-${type.toLowerCase().replace('_', '-')}-template.csv"`);
  res.send(`${headers}\r\n`);
}

export async function columnSpecs(_req: Request, res: Response) {
  sendData(res, COLUMN_SPECS);
}
