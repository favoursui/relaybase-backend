import { classifyResponse, retryDelay } from './retry-policy';

describe('Delivery retry policy', () => {
  it.each([200, 204, 299])('accepts HTTP %s', (code) => expect(classifyResponse(code)).toBe('SUCCEEDED'));
  it.each([408, 425, 429, 500, 503])('retries HTTP %s', (code) => expect(classifyResponse(code)).toBe('RETRYING'));
  it.each([301, 400, 401, 404])('does not retry HTTP %s', (code) => expect(classifyResponse(code)).toBe('FAILED'));
  it('backs off exponentially', () => expect([1, 2, 3, 4].map(retryDelay)).toEqual([15000, 30000, 60000, 120000]));
});
