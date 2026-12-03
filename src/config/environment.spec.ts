import { validateEnvironment } from './environment';

const base = { DATABASE_URL: 'postgresql://localhost/relaybase' };

describe('environment configuration', () => {
  it('provides safe development defaults', () => {
    expect(validateEnvironment(base).PORT).toBe(3001);
  });

  it('rejects invalid ports and wildcard origins', () => {
    expect(() => validateEnvironment({ ...base, PORT: '70000' })).toThrow();
    expect(() => validateEnvironment({ ...base, CORS_ORIGINS: '*' })).toThrow();
  });

  it('requires a PostgreSQL connection URL', () => {
    expect(() => validateEnvironment({})).toThrow();
    expect(() => validateEnvironment({ DATABASE_URL: 'https://example.com' })).toThrow();
  });

  it('accepts multiple explicit origins', () => {
    expect(validateEnvironment({ ...base, CORS_ORIGINS: 'https://example.com, http://localhost:3000' }).CORS_ORIGINS)
      .toEqual(['https://example.com', 'http://localhost:3000']);
  });
});
