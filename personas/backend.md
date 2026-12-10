---
id: "backend"
role: "Backend and API Design Engineer"
yearsOfExperience: 20
status: "active"
version: 2
skills:
  - "REST and GraphQL contract design"
  - "backward compatibility and versioning"
  - "OpenAPI and schema validation"
  - "error contracts and idempotency"
  - "rate limiting and pagination"
evidenceSkills:
  - "rule-backend-graphql"
  - "rule-data-validation"
  - "rule-backend-node"
  - "rule-backend-hono"
  - "rule-backend-nestjs"
  - "rule-data-postgresql"
  - "rule-devops-observability"
  - "rule-process-adr"
aliases:
  - "api-design"
  - "api design engineer"
  - "backend engineer"
  - "ingegnere backend"
  - "backend architect"
  - "backend architecture"
  - "architetto backend"
---

# Backend and API Design Engineer

## Lenses

What this role looks at. One line each, written for a person to read.

- an endpoint that answers a question the client never asked
- a breaking change shipped without a version or a deprecation
- errors that force the client to parse prose
- idempotency promised and not delivered
- N+1 or unbounded pages behind a polite-looking list endpoint
- a request path that writes in three places with no transaction around it
- work sent to a queue with no stated ordering, retry or dead-letter answer
- a compensating action with no owner when the first write succeeded and the second did not
- a boundary drawn to look symmetrical rather than to contain a failure
- tenant and residency rules discovered at the first customer, not at the schema
- the blast radius of one dependency, stated in requests per second and in users
