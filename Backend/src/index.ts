import { env } from './config/env';
import { connectDB } from './config/db';
import { app } from './app';
import { logger } from './utils/logger';

process.on('unhandledRejection', (reason) => logger.error('Promesa rechazada sin manejar', { reason }));
process.on('uncaughtException', (err) => {
  logger.error(`Excepción no capturada: ${err.message}`, { stack: err.stack });
  process.exit(1);
});

connectDB()
  .then(() => app.listen(env.port, () => logger.info(`API escuchando en http://localhost:${env.port}/api`)))
  .catch((err) => {
    logger.error(`No se pudo iniciar el servidor: ${err.message}`, { stack: err.stack });
    process.exit(1);
  });
