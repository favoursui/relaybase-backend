import { DeliveryWorkerService, VerifyRegistry } from './delivery-worker.service';
import { DeliveryQueueService } from './delivery-queue.service';
import { PrismaService } from '../database/prisma.service';
import { WebhookCryptoService } from '../webhooks/webhook-crypto.service';
import { WebhookTransportService } from '../webhooks/webhook-transport.service';

describe('Delivery worker authorization', () => {
  function setup() {
    const now = new Date();
    const delivery = {
      id: 'delivery', ownerAddress: 'owner', monitorVersion: 1, endpointUpdatedAt: now,
      event: { id: 'event', chainId: 'chain', txHash: 'ABC', eventIndex: 0, blockHeight: 123n, realmPath: 'realm', eventType: 'Swap', attributes: [] },
      endpoint: { id: 'endpoint', enabled: true, updatedAt: now, keyVersion: 1, urlCiphertext: 'url', secretCiphertext: 'secret',
        monitor: { status: 'ACTIVE', version: 1, onchainId: '1', realmPath: 'realm', eventType: 'Swap',
          project: { active: true, chainId: 'chain', ownerAddress: 'owner', registryPath: 'registry', onchainId: '1' } } },
    };
    const claim = { id: delivery.id, attempt: 1, leaseUntil: new Date(Date.now() + 60_000) };
    const db = { delivery: { findUniqueOrThrow: jest.fn().mockResolvedValue(delivery), findFirst: jest.fn().mockResolvedValue({ id: delivery.id }) } };
    const queue = { claim: jest.fn().mockResolvedValue(claim), finish: jest.fn().mockResolvedValue(true) };
    const crypto = { open: jest.fn().mockImplementation((_id, field) => field === 'url' ? 'https://example.com/hook' : 'secret') };
    const transport = { send: jest.fn().mockResolvedValue(204) };
    const worker = new DeliveryWorkerService(db as unknown as PrismaService, queue as unknown as DeliveryQueueService, crypto as unknown as WebhookCryptoService, transport as unknown as WebhookTransportService);
    return { worker, delivery, queue, crypto, transport };
  }

  it('does not send if authoritative verification rejects the configuration', async () => {
    const { worker, queue, transport, crypto } = setup();
    await worker.runOnce('chain', async () => false);
    expect(transport.send).not.toHaveBeenCalled();
    expect(crypto.open).not.toHaveBeenCalled();
    expect(queue.finish).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ status: 'CANCELED' }));
  });
  it('rejects a changed owner without calling the registry', async () => {
    const { worker, delivery, transport } = setup();
    delivery.endpoint.monitor.project.ownerAddress = 'different';
    const verify: VerifyRegistry = jest.fn().mockResolvedValue(true);
    await worker.runOnce('chain', verify);
    expect(verify).not.toHaveBeenCalled();
    expect(transport.send).not.toHaveBeenCalled();
  });
  it('sends decimal block height only after successful verification', async () => {
    const { worker, transport, queue } = setup();
    await worker.runOnce('chain', async () => true);
    const body = transport.send.mock.calls[0][3] as Buffer;
    expect(JSON.parse(body.toString()).blockHeight).toBe('123');
    expect(queue.finish).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ status: 'SUCCEEDED', responseCode: 204 }));
  });
});
