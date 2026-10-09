import mongoose from 'mongoose';
import { env } from './env';
import { logger } from '../utils/logger';

export async function connectDB(): Promise<void> {
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.mongoUri);
  logger.info('Conectado a MongoDB');
  mongoose.connection.on('error', (err) => logger.error('Error de conexión a MongoDB', { err }));
}
