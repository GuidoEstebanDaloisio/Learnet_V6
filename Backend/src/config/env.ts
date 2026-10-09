import dotenv from 'dotenv';

dotenv.config({ quiet: true } as dotenv.DotenvConfigOptions);

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Falta la variable de entorno ${name} (ver .env.example)`);
  return value;
}

export const env = {
  port: Number(process.env.PORT ?? 4000),
  mongoUri: required('MONGODB_URI'),
  jwtSecret: required('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '1d',
  clientUrl: process.env.CLIENT_URL ?? 'http://localhost:5173',
  sessionDurationMin: Number(process.env.SESSION_DURATION_MIN ?? 60),
  timezone: process.env.APP_TIMEZONE ?? 'America/Argentina/Buenos_Aires',
  maxAvatarMb: Number(process.env.MAX_AVATAR_MB ?? 2),
};

// Todas las fechas "locales" (horarios de mentores, días) se calculan en esta zona horaria
process.env.TZ = env.timezone;
