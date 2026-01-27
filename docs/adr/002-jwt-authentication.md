# ADR-002: JWT Authentication with Refresh Token Rotation

## Status

**Accepted** - 2026-01-27

## Context

Booster 2.0 requires secure authentication for:

- Shippers (cargo generators)
- Carriers (transporters)
- Administrators

Requirements:

1. Stateless authentication for scalability
2. Protection against token theft
3. Seamless user experience (no frequent re-logins)
4. Support for mobile and web clients

## Decision

Implement **JWT-based authentication** with:

- Short-lived access tokens (15 minutes)
- Long-lived refresh tokens (30 days)
- **Refresh Token Rotation** on each refresh

### Token Structure

**Access Token Payload:**

```json
{
  "userId": "uuid",
  "username": "string",
  "role": "Shipper|Carrier|Admin"
}
```

**Refresh Token Payload:**

```json
{
  "userId": "uuid",
  "type": "refresh"
}
```

### Refresh Token Rotation

On each `/api/auth/refresh` request:

1. Validate incoming refresh token
2. Generate new access token
3. Generate **new refresh token** (rotation)
4. Return both tokens to client

**Security Benefit:** If an attacker steals a refresh token, it becomes invalid after the legitimate user refreshes, limiting the attack window.

## Consequences

### Positive

- ✅ Stateless - No server-side session storage
- ✅ Scalable - Works with multiple backend instances
- ✅ Secure - Token rotation prevents replay attacks
- ✅ Cross-platform - Works for web, mobile, API clients

### Negative

- ⚠️ Client must store and update refresh token after each refresh
- ⚠️ No server-side token revocation (would require blacklist DB)
- ⚠️ Concurrent refresh requests may invalidate tokens

### Future Improvements

- [ ] Implement token blacklist in Redis for logout
- [ ] Add device fingerprinting
- [ ] Add rate limiting per user/token

## Implementation

- Access token signing: `jwt.ts:signToken()`
- Refresh token signing: `jwt.ts:signRefreshToken()`
- Refresh endpoint: `auth.controller.ts:refresh()`
- Token rotation: Returns new `refreshToken` in response

## References

- [OWASP JWT Best Practices](https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html)
- [RFC 6749 - OAuth 2.0](https://datatracker.ietf.org/doc/html/rfc6749)
