# PROJECT_OVERVIEW.md — DeployWatch

## 1. Problem Statement
Teams ship software often, but deployment history, failures and production incidents live in scattered chat threads and spreadsheets. DeployWatch is a single place to record deployments, link failures to incidents, and see project health at a glance.

## 2. Scope Philosophy (72-hour assessment)
| Principle | Decision |
|---|---|
| Depth over breadth | Fewer features, each fully working, tested and explainable |
| Manual data entry | No CI/CD webhooks or integrations; deployments are logged via UI/API |
| Single tenant | One organisation per deployment of the app; no multi-org model |
| No realtime | Plain REST + refetch; no WebSockets |
| No file uploads, email or notifications | Out of scope |

## 3. Users and Roles
| Role | Who | Capabilities |
|---|---|---|
| `admin` | Team lead | Everything, incl. user role management and deleting projects |
| `developer` | Engineer | Create/update projects they belong to, log deployments, raise/update incidents |
| `viewer` | Stakeholder | Read-only on projects they belong to |

The first registered user becomes `admin` (bootstrap rule); later registrations default to `developer`. Admin can change roles.

## 4. Core Modules
| # | Module | Summary |
|---|---|---|
| 1 | Authentication | Register, login, refresh, logout, me. JWT + bcrypt |
| 2 | Dashboard | Aggregated KPIs and recent activity across the user's projects |
| 3 | Project Management | CRUD projects, environments, membership |
| 4 | Deployment Tracking | Log deployments per project/environment with status lifecycle |
| 5 | Incident Management | Raise, triage, resolve incidents; optional link to a deployment; timeline updates |
| 6 | Analytics | Deployment frequency, success rate, MTTR, incidents by severity |
| 7 | Activity Logs | Append-only audit trail of key actions |

## 5. Feature Tiers (cut-line for time pressure)
| Tier | Features | Rule |
|---|---|---|
| **P0 – Must** | Auth + RBAC, Projects CRUD, Deployments CRUD + status, Incidents CRUD + status, Dashboard KPIs, Activity log (write + list), backend tests on auth/deployments/incidents | Assessment fails without these |
| **P1 – Should** | Analytics charts (Recharts), project membership management, filters/pagination/search, incident timeline updates, frontend polish | Build if P0 is done by hour ~48 |
| **P2 – Nice** | Refresh-token rotation, rate-limit tuning, CSV export, dark mode, Docker compose | Only if time remains; never at the cost of P0/P1 tests |

## 6. Domain Rules (business logic to be defended in interview)
1. A deployment belongs to exactly one project and one environment (`development | staging | production`).
2. Deployment status lifecycle: `pending → in_progress → success | failed | rolled_back`. Terminal states cannot move back to `pending`/`in_progress`. `finishedAt` is set automatically on a terminal state.
3. An incident belongs to one project and may reference one deployment (`deploymentId`, optional, must be in same project).
4. Incident status lifecycle: `open → investigating → mitigated → resolved`. `resolvedAt` is set on `resolved`; MTTR = `resolvedAt − createdAt`.
5. A `failed` production deployment does **not** auto-create an incident (explicit user action keeps behaviour predictable and simple).
6. Every mutating action on projects, deployments, incidents and memberships writes an `ActivityLog` entry.
7. Soft-delete is **not** used except for projects (`isArchived`); deployments and incidents are retained for history. Hard deletion is admin-only.
8. Users see only projects they own or are members of (admin sees all).

## 7. Non-Functional Requirements
| Area | Target |
|---|---|
| Security | bcrypt (cost 12), JWT, helmet, CORS allow-list, input validation on every route, Mongo query sanitisation, rate limiting on auth routes |
| Performance | List endpoints paginated (default 10, max 50); indexes on all filter fields |
| Reliability | Centralised error handler, consistent error envelope, graceful shutdown |
| Maintainability | Strict TS (`strict: true`), layered backend, one responsibility per file |
| Testability | Services unit-testable; controllers covered by Supertest against in-memory MongoDB |
| Explainability | Every architectural decision recorded as an ADR in SYSTEM_ARCHITECTURE.md |

## 8. Technology Stack (locked)
| Layer | Tech |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, shadcn/ui, React Router, Axios, Recharts |
| Backend | Node.js, Express.js, TypeScript |
| Database | MongoDB, Mongoose |
| Auth | JWT, bcrypt |
| Testing | Jest, Supertest (+ `mongodb-memory-server`, + `ts-jest`) |

**Approved supporting dependencies** (anything else needs justification): `zod` (validation), `helmet`, `cors`, `cookie-parser`, `dotenv`, `express-rate-limit`, `morgan`, `mongodb-memory-server` (dev), `ts-node-dev` or `tsx` (dev), `@testing-library/react` + `vitest` is **not** used — frontend testing is optional (P2).

## 9. Definition of Done (project level)
- [ ] All P0 features work end-to-end in the browser
- [ ] `npm test` passes in `server/` with coverage report committed or screenshot saved
- [ ] No `any` in committed code unless justified in a comment
- [ ] README explains setup in under 5 commands, including seed script
- [ ] Every phase has a verified git checkpoint (see roadmap)
- [ ] Developer can explain every file and architectural decision without AI help

## 10. Repository Layout (top level)
```
deploywatch/
├── client/            # React + Vite app
├── server/            # Express + Mongoose API
├── docs/              # These 8 documents
├── .github/
│   └── copilot-instructions.md
├── .gitignore
└── README.md
```
Single repo, two independent `package.json` files (no workspaces — avoids tooling overhead).

## 11. Assumptions
1. MongoDB runs locally or via Atlas free tier; connection string in `.env`.
2. Reviewers will run the app locally, so a seed script with demo data is part of deliverables.
3. No deployment of DeployWatch itself is required; if time permits, it may be hosted (P2).
