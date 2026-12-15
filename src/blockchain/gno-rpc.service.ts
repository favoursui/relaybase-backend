import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { z } from 'zod';

const heightSchema = z.string().regex(/^(0|[1-9][0-9]*)$/).transform(BigInt);
const blockSchema = z.object({
  block: z.object({
    header: z.object({ chain_id: z.string(), height: heightSchema }),
    data: z.object({ txs: z.array(z.string()).nullish() }),
  }),
});
const txResultSchema = z.object({
  error: z.unknown().optional(),
  events: z.array(z.unknown()).nullish(),
}).passthrough();
const resultsSchema = z.object({
  height: heightSchema,
  results: z.object({ deliver_tx: z.array(txResultSchema).nullish() }),
});
const contractEventType = z.enum(['/tm.Event', '/tm.gnoEvent']);
const eventSchema = z.object({
  type: z.string().min(1),
  pkg_path: z.string().min(1),
  func: z.string().optional(),
  attrs: z.array(z.object({ key: z.string(), value: z.string() })).nullish(),
});
export interface IndexedEvent {
  chainId: string;
  txHash: string;
  eventIndex: number;
  blockHeight: bigint;
  realmPath: string;
  eventType: string;
  attributes: { key: string; value: string }[];
}

export function decodeBlock(chainId: string, expectedHeight: bigint, rawBlock: unknown, rawResults: unknown): IndexedEvent[] {
  const { block } = blockSchema.parse(rawBlock);
  const response = resultsSchema.parse(rawResults);
  if (block.header.chain_id !== chainId || block.header.height !== expectedHeight || response.height !== expectedHeight) {
    throw new Error('RPC chain or block height mismatch');
  }
  const txs = block.data.txs ?? [];
  const results = response.results.deliver_tx ?? [];
  if (txs.length !== results.length) throw new Error('RPC transaction results do not match block');
  const indexed: IndexedEvent[] = [];
  txs.forEach((encoded, txIndex) => {
    const bytes = Buffer.from(encoded, 'base64');
    if (!bytes.length || bytes.toString('base64') !== encoded) throw new Error('Invalid transaction encoding');
    const result = results[txIndex];
    // The current Amino format uses lower-case fields; support older ABCI field casing.
    const failure = result.error ?? result.Error ?? (typeof result.ResponseBase === 'object' && result.ResponseBase !== null
      ? (result.ResponseBase as Record<string, unknown>).Error : undefined);
    if (failure != null) return;
    if (result.code !== undefined && result.code !== 0 && result.code !== '0') return;
    const legacyBase = typeof result.ResponseBase === 'object' && result.ResponseBase !== null
      ? result.ResponseBase as Record<string, unknown> : undefined;
    const events = z.array(z.unknown()).nullish().parse(result.events ?? result.Events ?? legacyBase?.Events) ?? [];
    const txHash = createHash('sha256').update(bytes).digest('hex').toUpperCase();
    events.forEach((raw, eventIndex) => {
      if (typeof raw !== 'object' || raw === null || !('@type' in raw)) throw new Error('Unexpected ABCI event format');
      if (!contractEventType.safeParse(raw['@type']).success) return;
      const event = eventSchema.parse(raw);
      indexed.push({
        chainId, txHash, eventIndex, blockHeight: expectedHeight,
        realmPath: event.pkg_path, eventType: event.type, attributes: event.attrs ?? [],
      });
    });
  });
  return indexed;
}

@Injectable()
export class GnoRpcService {
  constructor(private readonly config: ConfigService) {}

  async latestHeight(): Promise<bigint> {
    const { block } = blockSchema.parse(await this.request('block', {}));
    if (block.header.chain_id !== this.config.getOrThrow<string>('GNO_CHAIN_ID')) throw new Error('RPC chain mismatch');
    return block.header.height;
  }

  async eventsAt(height: bigint): Promise<IndexedEvent[]> {
    if (height < 1n) throw new Error('Block height must be positive');
    const params = { height: height.toString() };
    const [block, results] = await Promise.all([this.request('block', params), this.request('block_results', params)]);
    return decodeBlock(this.config.getOrThrow<string>('GNO_CHAIN_ID'), height, block, results);
  }

  async render(path: string, renderPath: string): Promise<string> {
    const raw = await this.request('abci_query', {
      path: 'vm/qrender', data: Buffer.from(path + ':' + renderPath, 'utf8').toString('base64'),
      height: '0', prove: false,
    });
    return decodeRender(raw);
  }

  private async request(method: string, params: Record<string, string | boolean>): Promise<unknown> {
    const url = this.config.getOrThrow<string>('GNO_RPC_URL');
    const response = await fetch(url, {
      method: 'POST', redirect: 'error', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 'relaybase', method, params }),
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok || !response.body) throw new Error('RPC HTTP failure');
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        size += chunk.value.byteLength;
        if (size > 32 * 1024 * 1024) throw new Error('RPC response too large');
        chunks.push(chunk.value);
      }
    } finally {
      await reader.cancel().catch(() => undefined);
    }
    const envelope = z.object({
      jsonrpc: z.literal('2.0'),
      id: z.literal('relaybase'),
      result: z.unknown().optional(),
      error: z.unknown().optional(),
    }).parse(JSON.parse(Buffer.concat(chunks).toString('utf8')));
    if (envelope.error != null || envelope.result == null) throw new Error('RPC returned an error or empty result');
    return envelope.result;
  }
}

export function decodeRender(raw: unknown): string {
  const { response } = z.object({ response: z.object({ ResponseBase: z.object({
    Error: z.unknown(), Data: z.string().max(16384),
  }).passthrough() }) }).parse(raw);
  if (response.ResponseBase.Error !== null) throw new Error('Registry query failed');
  const encoded = response.ResponseBase.Data;
  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.toString('base64') !== encoded) throw new Error('Invalid registry response encoding');
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}
