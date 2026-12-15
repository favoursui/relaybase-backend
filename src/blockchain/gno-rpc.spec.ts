import { createHash } from 'node:crypto';
import { decodeBlock } from './gno-rpc.service';

describe('Gno block decoding', () => {
  const chain = 'test-chain';
  const tx = Buffer.from('tx');
  const event = { '@type': '/tm.gnoEvent', type: 'Transfer', pkg_path: 'gno.land/r/demo/token', attrs: [{ key: 'amount', value: '10' }, { key: 'amount', value: '20' }] };
  const block = { block: { header: { chain_id: chain, height: '7' }, data: { txs: [tx.toString('base64'), Buffer.from('failed').toString('base64')] } } };
  const results = { height: '7', results: { deliver_tx: [
    { error: null, events: [{ '@type': '/tm.otherEvent' }, event] },
    { error: { '@type': '/std.Error' }, events: [event] },
  ] } };

  it('keeps original event positions and ignores failed transactions', () => {
    expect(decodeBlock(chain, 7n, block, results)).toEqual([{
      chainId: chain, txHash: createHash('sha256').update(tx).digest('hex').toUpperCase(),
      eventIndex: 1, blockHeight: 7n, realmPath: event.pkg_path, eventType: event.type, attributes: event.attrs,
    }]);
  });

  it('decodes Onyx contract events in ResponseBase alongside storage events', () => {
    const onyx = { ...event, '@type': '/tm.Event' };
    const response = { height: '7', results: { deliver_tx: [
      { ResponseBase: { Error: null, Events: [{ '@type': '/tm.StorageDepositEvent' }, onyx] } },
      { ResponseBase: { Error: { '@type': '/std.Error' }, Events: [onyx] } },
    ] } };
    expect(decodeBlock(chain, 7n, block, response)).toEqual([
      expect.objectContaining({ eventIndex: 1, realmPath: event.pkg_path, eventType: event.type, attributes: event.attrs }),
    ]);
  });

  it('rejects mismatched blocks, chains and result counts', () => {
    expect(() => decodeBlock(chain, 8n, block, results)).toThrow();
    expect(() => decodeBlock('other', 7n, block, results)).toThrow();
    expect(() => decodeBlock(chain, 7n, block, { height: '7', results: { deliver_tx: [] } })).toThrow();
  });

  it('accepts empty blocks', () => {
    expect(decodeBlock(chain, 7n, { block: { header: block.block.header, data: { txs: null } } },
      { height: '7', results: { deliver_tx: null } })).toEqual([]);
  });

  it('rejects a malformed Gno event instead of silently skipping it', () => {
    const bad = { height: '7', results: { deliver_tx: [
      { events: [{ '@type': '/tm.gnoEvent', type: 'Broken' }] }, { error: {} },
    ] } };
    expect(() => decodeBlock(chain, 7n, block, bad)).toThrow();
  });
});
