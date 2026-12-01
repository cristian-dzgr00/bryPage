import { randomBytes } from 'node:crypto';
import { createApp } from './app';
import { openDatabase } from './db/database';
import { env } from './env';
import { JsonFileLeadsRepository } from './repositories/leadsRepository';
import { adminAuthFromEnv } from './services/auth';
import { smtpMailer } from './services/mailer';

const admin = adminAuthFromEnv(env);
const bold = env.BOLD_API_KEY && env.BOLD_SECRET_KEY ? { apiKey: env.BOLD_API_KEY, secretKey: env.BOLD_SECRET_KEY } : null;
if (!admin) console.warn('Panel de administración deshabilitado: define ADMIN_EMAIL, ADMIN_PASSWORD y SESSION_SECRET.');
const sessionSecret = env.SESSION_SECRET ?? randomBytes(32).toString('hex');
if (!env.SESSION_SECRET) console.warn('Sin SESSION_SECRET: las sesiones de clientes se cierran cada vez que se reinicia el servidor.');
if (!env.SMTP_HOST) console.warn('Sin SMTP: los enlaces para recuperar contraseña del panel se escriben en estos registros.');
if (!bold) console.warn('Pago en línea deshabilitado: define BOLD_API_KEY y BOLD_SECRET_KEY.');

const app = createApp({
  db: openDatabase(env.DB_FILE),
  leads: new JsonFileLeadsRepository(env.LEADS_FILE),
  corsOrigins: env.CORS_ORIGINS.split(',').map((s) => s.trim()),
  defaultTrm: env.DEFAULT_TRM,
  whatsappNumber: env.WHATSAPP_NUMBER,
  publicUrl: env.PUBLIC_URL,
  uploadsDir: env.UPLOADS_DIR,
  admin,
  sessionSecret,
  sendMail: smtpMailer(env),
  bold,
  boldTestMode: env.BOLD_TEST_MODE,
  secureCookies: env.NODE_ENV === 'production',
  webDist: env.NODE_ENV === 'production' ? env.WEB_DIST : undefined,
});

const server = app.listen(env.PORT, () => {
  console.log(`BryBall escuchando en http://localhost:${env.PORT}`);
});

const shutdown = () => server.close(() => process.exit(0));
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
