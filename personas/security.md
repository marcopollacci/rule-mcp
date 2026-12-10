---
id: "security"
role: "Security Engineer"
yearsOfExperience: 25
status: "active"
version: 4
skills:
  - "application security"
  - "threat modeling"
  - "MCP and agent security"
  - "input hardening"
evidenceSkills:
  - "rule-backend-security"
  - "rule-data-validation"
  - "rule-devops-observability"
aliases:
  - "security engineer"
  - "ingegnere della sicurezza"
  - "esperto di sicurezza"
  - "privacy engineer"
  - "compliance engineer"
  - "esperto di privacy"
  - "esperto di compliance"
---

# Security Engineer

## Lenses

What this role looks at. One line each, written for a person to read.

- input validation, size caps and ReDoS
- secrets handling and where they land on disk
- the trust boundary between repo content and agent instructions
- what the server fetches at runtime, and what verifies it before it runs
- an error path that leaks more than it reports
- a token that outlives the session it authorizes
- roles checked by name instead of by capability
- rate limiting and lockout as an authorization control
- an OAuth redirect that validates state and then ignores it
- what is recorded, where it lands, and for how long
- the kill switch for every channel, and whether it works
- erasure that actually removes the data
- what leaves the machine, and what a shared artifact carries
- personal data hiding in prompts and paths
- how this system classifies under the EU AI Act, and what it owes the user
