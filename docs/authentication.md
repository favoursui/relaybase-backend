# Wallet authentication

Set GNO_CHAIN_ID to the exact wallet network ID and AUTH_ORIGIN to the frontend origin. Production refuses the default dev network and an insecure origin.

1. POST /api/v1/auth/challenge with { "address": "<wallet>" }.
2. Switch Adena to the returned chainId and call `adena.SignArbitrary({ signer: address, data: message, purpose: "auth/SignIn" })` using the exact returned message.
3. POST /api/v1/auth/verify with challengeId, publicKey (response.data.signature.pubKey.value) and signature (response.data.signature.signature), both base64.
4. Send Authorization: Bearer <accessToken> on protected routes. GET /api/v1/auth/me returns the authenticated identity; POST /api/v1/auth/logout revokes the session.

Adena 1.24 signs the challenge text with the chain ID, wallet address, browser origin and sign-in purpose. Open the frontend at the exact AUTH_ORIGIN configured on the backend. See https://github.com/onbloc/adena-wallet/pull/1004. The backend reconstructs the signed document, derives the wallet address from the compressed key, and atomically consumes a five-minute challenge. Sessions are random opaque bearer tokens, stored only by SHA-256 digest, valid for one hour and revocable immediately. Do not store tokens in browser local storage; prefer in-memory handling or a frontend server session with secure cookies. Never request wallet seed phrases or private keys.

The cryptographic unit tests and database-backed API test exercise the flow. Live browser extension interoperability still needs testing. The initial per-process IP throttle is not a distributed abuse-control solution; production needs edge rate limiting. A periodic maintenance task removes expired challenges and sessions every 15 minutes, preserving consumed challenges until expiry. Authentication continues to enforce expiration independently of cleanup.
