import { DEFAULT_TRM } from '@bryball/core';
import { z } from 'zod';

const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  /** URL pública del sitio (para volver desde Bold), p. ej. https://bryball.co */
  PUBLIC_URL: z.string().default('http://localhost:5173'),
  DEFAULT_TRM: z.coerce.number().positive().default(DEFAULT_TRM),
  LEADS_FILE: z.string().default('./data/leads.json'),
  DB_FILE: z.string().default('./data/bryball.db'),
  UPLOADS_DIR: z.string().default('./data/uploads'),
  WHATSAPP_NUMBER: z.string().default('573203607478'),
  WEB_DIST: z.string().default('../web/dist'),
  /** Acceso al panel. Sin estas variables el panel queda deshabilitado. */
  ADMIN_EMAIL: z.string().optional(),
  ADMIN_PASSWORD: z.string().min(10, 'ADMIN_PASSWORD debe tener al menos 10 caracteres').optional(),
  SESSION_SECRET: z.string().min(32, 'SESSION_SECRET debe tener al menos 32 caracteres').optional(),
  /** Correo para enviar los enlaces de recuperación de contraseña (opcional). */
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  MAIL_FROM: z.string().optional(),
  /** Llaves de Bold (Botón de pagos). Sin ellas el pago en línea queda deshabilitado. */
  BOLD_API_KEY: z.string().optional(),
  BOLD_SECRET_KEY: z.string().optional(),
  /** En el ambiente de pruebas de Bold los webhooks se firman con llave vacía. */
  BOLD_TEST_MODE: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
});

export type Env = z.infer<typeof EnvSchema>;
export const env: Env = EnvSchema.parse(process.env);
