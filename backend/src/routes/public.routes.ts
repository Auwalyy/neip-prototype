import { Router } from 'express';
import * as c from '../controllers/public.controller';
import { validate } from '../middleware/validate';
import { idParam } from '../validators/common';
import * as v from '../validators/public.validators';

export const publicRouter = Router();

publicRouter.get('/meta', c.getMeta);
publicRouter.get('/meta/data-dictionary', c.dataDictionary);
publicRouter.get('/dashboard/overview', validate('query', v.overviewQuery), c.overview);
publicRouter.get('/regions', c.regions);
publicRouter.get('/insights', validate('query', v.insightsQuery), c.getInsights);

publicRouter.get('/states', validate('query', v.statesQuery), c.listStates);
publicRouter.get('/states/:id', validate('params', idParam), validate('query', v.stateDetailQuery), c.getState);
publicRouter.get('/states/:id/indicators', validate('params', idParam), c.getStateIndicators);

publicRouter.get('/indicators', validate('query', v.indicatorsQuery), c.listIndicators);
publicRouter.get('/indicators/comparison', validate('query', v.comparisonQuery), c.compare);

publicRouter.get('/projects', validate('query', v.projectsQuery), c.listProjects);
publicRouter.get('/projects/facets', c.projectFacets);
publicRouter.get('/projects/:id', validate('params', v.projectIdParam), c.getProject);

publicRouter.get('/map/states', c.mapStates);
publicRouter.get('/map/indicators', validate('query', v.mapIndicatorsQuery), c.mapIndicators);
publicRouter.get('/map/projects', validate('query', v.mapProjectsQuery), c.mapProjects);
