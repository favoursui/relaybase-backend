import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { fixture } from '../auth/wallet-fixture';
import { decodeRender, GnoRpcService, IndexedEvent } from '../blockchain/gno-rpc.service';
import { parseRegistryEvent } from './registry-protocol';
import { RegistryService } from './registry.service';

describe('Registry integration', () => {
  const address = fixture().address;
  const path = 'gno.land/r/test/relaybase';
  const target = 'gno.land/r/test/demo';
  const config = new ConfigService({ GNO_CHAIN_ID: 'onyx-1', REGISTRY_PATH: path });
  const event: IndexedEvent = { chainId: 'onyx-1', realmPath: path, txHash: 'ABCD', blockHeight: 7n, eventIndex: 0,
    eventType: 'ProjectRegistered', attributes: [{ key: 'projectId', value: '1' }, { key: 'owner', value: address }, { key: 'name', value: 'Demo' }] };

  it('rejects duplicate or malformed registry attributes', () => {
    expect(parseRegistryEvent(event).type).toBe('ProjectRegistered');
    expect(() => parseRegistryEvent({ ...event, attributes: [...event.attributes, event.attributes[0]] })).toThrow();
    expect(() => parseRegistryEvent({ ...event, attributes: [] })).toThrow();
  });

  it('trusts only the configured registry emitter', async () => {
    const create = jest.fn();
    const service = new RegistryService(config, {} as GnoRpcService);
    const tx = { project: { create } } as unknown as Prisma.TransactionClient;
    await expect(service.apply(tx, { ...event, realmPath: target })).rejects.toThrow();
    expect(create).not.toHaveBeenCalled();
    await service.apply(tx, event);
    expect(create).toHaveBeenCalledWith({ data: { chainId: 'onyx-1', registryPath: path, onchainId: '1', ownerAddress: address, name: 'Demo' } });
  });

  it('rechecks live state and refuses an altered monitor', async () => {
    const render = jest.fn().mockResolvedValue('RB1|' + address + '|1|' + target + '|Swap|ACTIVE|true');
    const rpc = { render, latestHeight: jest.fn().mockResolvedValue(7n) };
    const service = new RegistryService(config, rpc as unknown as GnoRpcService);
    const check = { chainId: 'onyx-1', registryPath: path, projectOnchainId: '1', monitorOnchainId: '2', ownerAddress: address, monitorVersion: 1, realmPath: target, eventType: 'Swap' };
    expect(await service.verify(check)).toBe(true);
    expect(render).toHaveBeenCalledWith(path, 'api/monitor/1/2');
    expect(await service.verify({ ...check, monitorVersion: 2 })).toBe(false);
    render.mockResolvedValue('RB1|NOT_FOUND');
    expect(await service.verify(check)).toBe(false);
    render.mockResolvedValue('broken');
    await expect(service.verify(check)).rejects.toThrow();
  });

  it('decodes the nested ABCI response and rejects query failures', () => {
    const Data = Buffer.from('RB1|NOT_FOUND').toString('base64');
    expect(decodeRender({ response: { ResponseBase: { Error: null, Data } } })).toBe('RB1|NOT_FOUND');
    expect(() => decodeRender({ response: { ResponseBase: { Error: {}, Data } } })).toThrow();
  });
});
