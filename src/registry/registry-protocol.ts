import { z } from 'zod';
import { isGnoAddress } from '../auth/wallet-proof';
import { IndexedEvent } from '../blockchain/gno-rpc.service';

export const realmPath = z.string().max(200).regex(/^gno\.land\/r\/[a-z0-9_]+(?:\/[a-z0-9_]+)+$/);
export const registryId = z.string().regex(/^[1-9][0-9]{0,17}$/);
const owner = z.string().refine(isGnoAddress);
const version = z.string().regex(/^[1-9][0-9]{0,9}$/).transform(Number).pipe(z.number().int().max(2147483647));
const eventType = z.string().regex(/^[A-Za-z][A-Za-z0-9_]{0,63}$/);
const status = z.enum(['ACTIVE', 'PAUSED', 'DELETED']);
const projectSchema = z.object({ projectId: registryId, owner, name: z.string().min(1).max(80).regex(/^[A-Za-z0-9 _.-]+$/) }).strict();
const monitorSchema = z.object({ projectId: registryId, monitorId: registryId, owner, realmPath, eventType, version, status }).strict();

export type RegistryEvent =
  | { type: 'ProjectRegistered'; data: z.infer<typeof projectSchema> }
  | { type: 'MonitorUpdated'; data: z.infer<typeof monitorSchema> };

export function parseRegistryEvent(event: IndexedEvent): RegistryEvent {
  const attrs = Object.create(null) as Record<string, string>;
  for (const { key, value } of event.attributes) {
    if (Object.hasOwn(attrs, key)) throw new Error('Duplicate registry attribute');
    attrs[key] = value;
  }
  if (event.eventType === 'ProjectRegistered') return { type: event.eventType, data: projectSchema.parse(attrs) };
  if (event.eventType === 'MonitorUpdated') return { type: event.eventType, data: monitorSchema.parse(attrs) };
  throw new Error('Unsupported registry event');
}

// Render("api/monitor/<projectId>/<monitorId>") returns a strict versioned record.
export function parseMonitorSnapshot(raw: string) {
  if (raw === 'RB1|NOT_FOUND') return null;
  const fields = raw.split('|');
  if (fields.length !== 7 || fields[0] !== 'RB1') throw new Error('Invalid registry snapshot');
  return z.object({ owner, version, realmPath, eventType, status, active: z.enum(['true', 'false']).transform((v) => v === 'true') }).parse({
    owner: fields[1], version: fields[2], realmPath: fields[3], eventType: fields[4], status: fields[5], active: fields[6],
  });
}
