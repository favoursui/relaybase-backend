import { Prisma } from '@prisma/client';

// Database messages and metadata can contain private endpoint or connection data.
export function workerError(error: unknown): string {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    const hint = error.code === 'P2021' || error.code === 'P2022'
      ? ' (check DATABASE_URL and run npm run db:deploy)'
      : '';
    return error.name + ' ' + error.code + hint;
  }
  return error instanceof Error ? error.name : 'Unknown error';
}
