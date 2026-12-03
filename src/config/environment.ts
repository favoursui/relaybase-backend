import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  CORS_ORIGINS: z.string().default('http://localhost:3000').transform((value) =>
    value.split(',').map((origin) => origin.trim()).filter(Boolean),
  ).refine((origins) => origins.length > 0 && origins.every((origin) => {
    try {
      const url = new URL(origin);
      return ['http:', 'https:'].includes(url.protocol) && url.origin === origin;
    } catch {
      return false;
    }
  }), 'Provide valid HTTP origins without paths or wildcards'),
  DATABASE_URL: z.string().url().refine((value) => /^(postgresql|postgres):\/\//.test(value), 'Use a PostgreSQL connection URL'),
  REDIS_URL: z.string().url().optional(),
});

export function validateEnvironment(input: Record<string, unknown>) {
  return schema.parse(input);
}
