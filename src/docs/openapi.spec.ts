import { openapi } from './openapi';

describe('OpenAPI contract', () => {
  it('documents separate wallet and machine authentication', () => {
    expect(openapi.paths['/machine/events'].get?.security).toEqual([{ apiKey: [] }]);
    expect(openapi.paths['/deliveries/{id}/replay'].post?.security).toEqual([{ wallet: [] }]);
    expect(openapi.paths['/auth/challenge'].post?.security).toEqual([]);
    expect(openapi.paths['/deliveries/{id}/replay'].post?.parameters).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: 'Idempotency-Key', in: 'header', required: true }),
    ]));
  });
});
