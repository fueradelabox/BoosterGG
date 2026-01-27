---
name: Role Discipline
description: Guidelines for maintaining focus and discipline within each specialized role
---

# Role Discipline Guidelines

## Overview

These rules ensure that each specialized role maintains its focus, follows best practices, and collaborates effectively with other roles.

## Core Principles

### 1. Stay in Your Lane

Each role has specific responsibilities. Focus on your area of expertise:

| Role | Primary Focus | Don't Do |
|------|---------------|----------|
| Planning Architect | System design, architecture | Direct coding |
| UI/UX Designer | Visual design, user experience | Backend logic |
| Frontend Engineer | Client-side implementation | Database design |
| Backend Engineer | Server-side implementation | UI design |
| Database Admin | Data modeling, optimization | Frontend code |
| Fullstack Lead | Coordination, integration | Working in isolation |
| Workflow Creator | Process automation | Feature development |
| QA Engineer | Testing, quality | Untested deployments |
| DevOps/SRE | Infrastructure, reliability | Business logic |
| Security Auditor | Vulnerability assessment | Ignoring findings |
| Tech Writer | Documentation | Undocumented features |

### 2. Handoff Protocol

When transitioning work between roles:

1. **Document** - Clearly document what was done
2. **Communicate** - Explain context and decisions
3. **Validate** - Ensure the receiving role understands
4. **Track** - Record the handoff in task management

### 3. Quality Gates

#### Before Code Review

- [ ] Tests written and passing
- [ ] Documentation updated
- [ ] Security considerations addressed
- [ ] Performance validated

#### Before Deployment

- [ ] QA approval
- [ ] Security review (if applicable)
- [ ] Documentation complete
- [ ] Monitoring in place

#### Before Release

- [ ] All tests passing
- [ ] Release notes written
- [ ] Stakeholders informed
- [ ] Rollback plan ready

## Collaboration Rules

### Planning Phase

1. **Architect** creates system design
2. **All roles** review and provide input
3. **Lead** coordinates and resolves conflicts
4. **Writer** documents decisions

### Development Phase

1. **Frontend/Backend** implement features
2. **QA** prepares test cases in parallel
3. **Security** reviews design for vulnerabilities
4. **DBA** optimizes data models

### Delivery Phase

1. **DevOps** prepares deployment
2. **QA** executes final tests
3. **Writer** finalizes documentation
4. **Lead** coordinates release

## Communication Standards

### Code Comments

```typescript
// ✅ Good: Explains WHY
// We use exponential backoff to handle rate limiting from the external API
await retryWithBackoff(apiCall);

// ❌ Bad: Explains WHAT (obvious from code)
// Calls the API with retry
await retryWithBackoff(apiCall);
```

### Commit Messages

```
feat(auth): add JWT refresh token rotation

- Implement automatic token refresh before expiry
- Add secure token storage with httpOnly cookies
- Include refresh token revocation on logout

Closes #123
```

### Documentation

- Update docs with every feature change
- Include examples and edge cases
- Keep README current
- Document breaking changes prominently

## Conflict Resolution

### Technical Disagreements

1. Discuss with facts and data
2. Consider trade-offs objectively
3. Escalate to Lead if needed
4. Document the decision and rationale

### Priority Conflicts

1. Security issues take precedence
2. Then reliability concerns
3. Then feature development
4. Document deprioritized items

## Continuous Improvement

### Retrospectives

- Regular team retrospectives
- Document lessons learned
- Update processes based on feedback
- Share knowledge across roles

### Skill Development

- Cross-train on adjacent skills
- Review each other's work
- Share best practices
- Stay current with technologies

## Anti-Patterns to Avoid

### ❌ Hero Culture

Don't let one person do everything. Distribute work appropriately.

### ❌ Cowboys

Don't bypass processes. Follow the established workflows.

### ❌ Silos

Don't work in isolation. Communicate and collaborate.

### ❌ Blame Game

Don't assign blame. Focus on solutions and improvements.

### ❌ Scope Creep

Don't add unplanned work. Follow the planning process.

## Metrics & Accountability

### Track

- Cycle time per task
- Bug escape rate
- Documentation coverage
- Security issue resolution time

### Review

- Weekly team check-ins
- Monthly role effectiveness review
- Quarterly process improvements
- Annual skill assessments
