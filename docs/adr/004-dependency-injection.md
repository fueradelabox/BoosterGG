# ADR-004: Lightweight Dependency Injection

## Status

**Accepted** - 2026-01-27

## Context

Booster 2.0 backend services use direct imports for dependencies:

- `import prisma from '../config/database.js'`
- `import { hashPassword } from '../utils/password.js'`

This creates tight coupling and makes testing difficult because:

1. Services can't use mock dependencies without module mocking
2. Circular dependency issues when services depend on each other
3. No centralized dependency management

Options evaluated:

- **InversifyJS** - Full-featured DI with decorators
- **TSyringe** - Microsoft's lightweight DI
- **Awilix** - Auto-wiring container
- **Custom lightweight solution** - Minimal overhead

## Decision

Implement a **custom lightweight DI container** (`container.ts`) with:

- Interface definitions for all injectable dependencies
- Singleton container pattern
- Lazy initialization to avoid circular imports
- Test context override capability

### Key Components

```typescript
// Dependency interfaces
interface ServiceContext {
    prisma: PrismaClient;
    passwordUtils: PasswordUtils;
    jwtUtils: JwtUtils;
    googleMaps?: GoogleMapsService;
    notifications?: NotificationService;
}

// Container usage
const { prisma, passwordUtils } = container.getContext();
```

### Migration Path

1. **Phase 1** (Current): Create container, no breaking changes
2. **Phase 2**: Services accept optional context parameter
3. **Phase 3**: Full migration to context-based services

## Consequences

### Positive

- ✅ Easier unit testing with mock dependencies
- ✅ Loose coupling between services
- ✅ Centralized dependency configuration
- ✅ No external library dependencies
- ✅ TypeScript type safety for dependencies

### Negative

- ⚠️ Additional abstraction layer
- ⚠️ Requires container initialization at startup
- ⚠️ Learning curve for developers

### Alternative: Keep Direct Imports

- Simpler code
- Harder to test
- Tight coupling persists

## Implementation

- Container: `config/container.ts`
- Interfaces: Defined in container for dependencies
- Initialization: Called in `index.ts` startup

## Testing Benefits

```typescript
// In tests
container.setTestContext({
    prisma: mockPrisma,
    passwordUtils: {
        hashPassword: vi.fn().mockResolvedValue('hashed'),
        comparePassword: vi.fn().mockResolvedValue(true),
    },
});
```

## References

- [Dependency Injection in TypeScript](https://www.typescriptlang.org/docs/handbook/2/classes.html)
- [IoC Containers](https://martinfowler.com/articles/injection.html)
