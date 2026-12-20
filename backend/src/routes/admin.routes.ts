import { Router } from 'express';
import multer from 'multer';
import { env } from '../config/env';
import * as c from '../controllers/admin.controller';
import { requireAuth, requireRole } from '../middleware/auth';
import { uploadLimiter } from '../middleware/security';
import { validate } from '../middleware/validate';
import { ApiError } from '../utils/http';
import { idParam } from '../validators/common';
import * as v from '../validators/admin.validators';

/** Files are kept in memory, size-capped, and restricted to .xlsx/.csv (content is verified later). */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxUploadBytes, files: 1, fields: 20 },
  fileFilter: (_req, file, cb) => {
    if (/\.(xlsx|csv)$/i.test(file.originalname)) cb(null, true);
    else cb(ApiError.badRequest('Unsupported file type. Upload an .xlsx workbook or a .csv file.'));
  },
});

export const adminRouter = Router();
adminRouter.use(requireAuth);

const writer = requireRole('ADMIN');

adminRouter.get('/dashboard', c.dashboard);
adminRouter.get('/datasets', validate('query', v.datasetsQuery), c.list);
adminRouter.get('/datasets/template', validate('query', v.templateQuery), c.template);
adminRouter.get('/datasets/columns', c.columnSpecs);
adminRouter.post('/datasets/upload', writer, uploadLimiter, upload.single('file'), validate('body', v.uploadBody), c.upload);
adminRouter.get('/datasets/:id', validate('params', idParam), c.detail);
adminRouter.get('/datasets/:id/errors', validate('params', idParam), validate('query', v.issuesQuery), c.errors);
adminRouter.post('/datasets/:id/revalidate', writer, validate('params', idParam), validate('body', v.revalidateBody), c.revalidate);
adminRouter.post('/datasets/:id/import', writer, validate('params', idParam), validate('body', v.importBody), c.importDataset);
adminRouter.delete('/datasets/:id', writer, validate('params', idParam), c.remove);
adminRouter.get('/import-logs', validate('query', v.importLogsQuery), c.importLogs);
