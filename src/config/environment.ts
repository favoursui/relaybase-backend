import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_DOCS_ENABLED: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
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
  GNO_CHAIN_ID: z.string().regex(/^[A-Za-z0-9._-]{1,64}$/).default('dev'),
  AUTH_ORIGIN: z.string().url().default('http://localhost:3000').refine((value) => {
    try {
      const url = new URL(value);
      return ['http:', 'https:'].includes(url.protocol) && url.origin === value;
    } catch { return false; }
  }, 'Use an explicit application origin'),
  GNO_RPC_URL: z.string().url().refine((value) => {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password && !url.search && !url.hash;
  }, 'Use an HTTP RPC endpoint without credentials').optional(),
  REGISTRY_PATH: z.string().max(200).regex(/^gno\.land\/r\/[a-z0-9_]+(?:\/[a-z0-9_]+)+$/).optional(),
  DELIVERY_ENABLED: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
  DELIVERY_POLL_MS: z.coerce.number().int().min(500).max(60000).default(2000),
  INDEXER_ENABLED: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
  INDEXER_START_HEIGHT: z.string().regex(/^[1-9][0-9]{0,17}$/).optional(),
  INDEXER_BATCH_SIZE: z.coerce.number().int().min(1).max(100).default(10),
  INDEXER_POLL_MS: z.coerce.number().int().min(1000).max(120000).default(3000),
  WEBHOOK_ENCRYPTION_KEY: z.string().regex(/^[A-Za-z0-9_-]{43}$/).refine((value) => {
    const bytes = Buffer.from(value, 'base64url');
    return bytes.length === 32 && bytes.toString('base64url') === value;
  }, 'Use a canonical 32-byte base64url key').optional(),
  REDIS_URL: z.string().url().optional(),
}).superRefine((config, context) => {
  if (config.INDEXER_ENABLED && (!config.GNO_RPC_URL || !config.INDEXER_START_HEIGHT || config.GNO_CHAIN_ID === 'dev')) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'Indexer requires GNO_RPC_URL, INDEXER_START_HEIGHT and a real GNO_CHAIN_ID' });
  }
  if (config.DELIVERY_ENABLED && (!config.INDEXER_ENABLED || !config.REGISTRY_PATH || !config.WEBHOOK_ENCRYPTION_KEY)) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'Delivery requires registry indexing and a webhook encryption key' });
  }
  if (config.NODE_ENV === 'production' && (config.GNO_CHAIN_ID === 'dev' || !config.AUTH_ORIGIN.startsWith('https://'))) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'Production requires GNO_CHAIN_ID and an HTTPS AUTH_ORIGIN' });
  }
});

export function validateEnvironment(input: Record<string, unknown>) {
  return schema.parse(input);
}
