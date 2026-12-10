import { createServer } from 'node:http';
import { verifyRelaybase } from './verify.mjs';

const secret = process.env.RELAYBASE_SIGNING_SECRET;
if (!secret || Buffer.from(secret, 'base64url').length !== 32 || Buffer.from(secret, 'base64url').toString('base64url') !== secret) {
  throw new Error('Set RELAYBASE_SIGNING_SECRET to the one-time endpoint signing secret.');
}
const port = Number(process.env.PORT || 3002);
const failFirst = process.env.FAIL_FIRST === 'true';
// In-memory demonstration only. Durable consumers need transactional idempotency.
const records = new Map();
const server = createServer({ requestTimeout: 15000, headersTimeout: 10000 }, async (req, res) => {
  if (req.method === 'GET' && req.url === '/health') { res.writeHead(200).end('ok'); return; }
  if (req.method !== 'POST' || req.url !== '/webhook') { res.writeHead(404).end(); return; }
  const chunks = [];
  let size = 0;
  try {
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 512 * 1024) { res.writeHead(413).end(); return; }
      chunks.push(chunk);
    }
    const body = Buffer.concat(chunks);
    if (!verifyRelaybase({ headers: req.headers, body, secret })) { res.writeHead(401).end(); return; }
    const id = req.headers['x-relaybase-delivery-id'];
    const payload = JSON.parse(body.toString('utf8'));
    if (payload.deliveryId !== id) { res.writeHead(400).end(); return; }
    for (const [key, record] of records) {
      if (Date.now() - record.time > 24 * 60 * 60_000) records.delete(key);
    }
    const existing = records.get(id);
    if (existing?.processed) { res.writeHead(204).end(); return; }
    if (!existing && records.size >= 10000) { res.writeHead(503).end(); return; }
    if (failFirst && !existing) {
      records.set(id, { time: Date.now(), processed: false });
      console.log('Simulated retryable failure for delivery ' + id);
      res.writeHead(503).end(); return;
    }
    records.set(id, { time: Date.now(), processed: true });
    console.log('Verified delivery ' + id);
    res.writeHead(204).end();
  } catch {
    if (!res.headersSent) res.writeHead(400).end();
    else res.end();
  }
});
server.listen(port, '0.0.0.0', () => console.log('Demo receiver listening on port ' + port));
