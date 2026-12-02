import { validateEnvironment } from './environment';

describe('environment configuration', () => {
  it('provides safe development defaults', () => {
    expect(validateEnvironment({}).PORT).toBe(3001);
  });

  it('rejects invalid ports and wildcard origins', () => {
    expect(() => validateEnvironment({ PORT: '70000' })).toThrow();
    expect(() => validateEnvironment({ CORS_ORIGINS: '*' })).toThrow();
  });

  it('accepts multiple explicit origins', () => {
    expect(validateEnvironment({ CORS_ORIGINS: 'https://example.com, http://localhost:3000' }).CORS_ORIGINS)
      .toEqual(['https://example.com', 'http://localhost:3000']);
  });
});
