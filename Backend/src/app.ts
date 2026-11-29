import express from 'express';
import cors from 'cors';
import { env } from './config/env';
import routes from './routes';
import { UPLOAD_DIR } from './middlewares/upload';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';
import { logger } from './utils/logger';
import { safeUrl } from './utils/helpers';

export const app = express();

app.use(cors({ origin: env.clientUrl.split(',') }));
app.use(express.json({ limit: '1mb' }));
app.use((req, _res, next) => {
  logger.info(`${req.method} ${safeUrl(req.originalUrl)}`);
  next();
});

app.use('/uploads', express.static(UPLOAD_DIR));
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});
app.use('/api', routes);

app.use(notFoundHandler);
app.use(errorHandler);
