# plan-of-plans - level-0 orchestration on `main`

Status: `in-progress`. This file is the **only unprefixed plan** under `docs/plans/`: it is the index that coordinates every other plan. Every subordinate plan file starts with `_` (top-level and `skills/**`) so a reader can tell the coordinator from the work it orders. It plans no skill, and it never touches `main`.

Format: the contract of ADR 146 (status line, `## Dependency graph`, checkbox steps), in its **four-line in-branch form** (ADR 172).

Topology: **`main` is the only branch.** The cutover of 2026-11-06 replaced it with the history that was on `rel/v0.1.0` and deleted the old branch (ADR 205). After the repository goes public there is no rewrite and no force-push.

## 0 - Naming convention

| Path pattern                                                       | Role                                                           |
| ------------------------------------------------------------------ | -------------------------------------------------------------- |
| `docs/plans/plan-of-plans.md`                                      | level-0 index (this file); the only plan without a leading `_` |
| `docs/plans/_*.md`                                                 | non-skill subordinate plans                                    |
| `docs/plans/skills/<area>/_*.md`                                   | skill and cross-skill subordinate plans                        |
| `docs/plans/skills/_skills-plan.md`                                | level-1 catalog orchestrator                                   |
| `docs/plans/skills/README.md`, `docs/plans/skills/DEPENDENCIES.md` | indexes, not executable plans (no `_`)                         |

Node ids in graph lines stay skill names (`rule-process-ai`), not filenames. Filenames carry `_` + the prior stem (`_rule-mcp-process-ai.md`).

## 1 - Snapshot (2026-11-05)

| Group                                                                                | Path                               | Status          | Open work                                                                                             |
| ------------------------------------------------------------------------------------ | ---------------------------------- | --------------- | ----------------------------------------------------------------------------------------------------- |
| this index                                                                           | `plan-of-plans.md`                 | `in-progress`   | workstream ordering + owner merge gate                                                                |
| GitHub backlog: a green main, three external PRs and the TokenSave hardening issue   | `_github-backlog.md`               | `in-progress`   | WS1-T1..T4, WS2-T1..T4, WS4-T1..T6, WS5-T1, WS5-T3, WS6-T1, WS7-T1 (WS1-T1 BLOCKED on the #17 author) |
| Dependency sweep closeout: the tail of the 2026-12-05 bump                           | `_dependency-sweep-closeout.md`    | `in-progress`   | WS4-T4 open (tag observation)                                                                         |
| Uninstall completeness: no file rule-mcp wrote outlives it                           | `_uninstall-completeness.md`       | `planned`       | WS1-T1..T3, WS2-T1..T4, WS3-T1..T3, WS4-T1..T3, WS5-T1..T3, WS6-T1                                    |
| Distribute through Homebrew and the Windows channels                                 | `_package-manager-distribution.md` | `planned`       | WS1-T1..T2, WS2-T1..T3, WS3-T1..T3, WS4-T1..T3, WS5-T1..T2, WS6-T1..T2, WS7-T1                        |
| The sidecar: evidence for every channel, then a peer the command can trust           | `_intercom-sidecar.md`             | `in-progress`   | WS1-T3..T5, WS6-T1..T3, WS7-T1                                                                        |
| Intercom adapters: one contract per host, Claude first, pi moved onto it             | `_intercom-adapters.md`            | `in-progress`   | WS4-T1, WS4-T10, WS7-T3..T4, WS9-T9, WS11-T9, WS11-T10, WS13-T9, WS13-T10, WS14-T1                    |
| Intercom team: a lead, workers with a perimeter, and a ledger every harness can pull | `_intercom-team.md`                | `in-progress`   | WS0-T2, WS3-T7, WS5-T1, WS6-T5, WS7-T3, WS10-T1..T8, WS11-T1..T7, WS12-T1..T7, WS13-T1..T8, WS14-T1   |
| catalog orchestrator                                                                 | `skills/_skills-plan.md`           | `in-progress`   | 3 release nodes done; remaining leaves per its stages                                                 |
| host integration                                                                     | _(retired)_                        | done -> ADR 191 | 37/37; per-host tokens deferred (pending ADR close-host-...)                                          |
| launcher                                                                             | _(retired)_                        | done -> ADR 192 | Phase 4 closed 2026-10-30 (pending ADR the-launcher-owns-...)                                         |
| port / installer scope                                                               | _(retired)_                        | done -> ADR 189 | file gone; HARD edge to host plan satisfied                                                           |
| export                                                                               | _(retired)_                        | done -> ADR 190 | Steps 0-8 complete 2026-10-31; review/audit -> ADR 193/203                                            |
| scripts layout                                                                       | _(retired)_                        | done -> ADR 196 | WS0-WS7 closed 2026-11-01; product ADR pending land                                                   |
| decision models                                                                      | _(retired)_                        | done -> ADR 200 | own graph                                                                                             |
| ASD-STE100 writing + plan shape                                                      | _(retired)_                        | done -> ADR 195 | WS-G closed 2026-10-31; product pending ADR mcp-authored-markdown-uses-asd-ste100...                  |
| plan-graph audit                                                                     | _(retired)_                        | done -> ADR 204 | history (ADR 162)                                                                                     |
| Pi integration and catalog debt                                                      | _(retired)_                        | done -> ADR 242 | WS1 installed-skill verification; WS2 catalog debt                                                    |
| OSS readiness and repo health                                                        | _(retired)_                        | done -> ADR 208 | WS1 records four decisions; serialize ADR writes with the surface audit                               |
| tool and skill surface audit                                                         | _(retired)_                        | done -> ADR 209 | closed 2026-11-06: counts guarded, catalog refreshed, ADRs decided                                    |
| publication cutover                                                                  | _(retired)_                        | done -> ADR 243 | HARD-waits for the OSS and surface plans, then fixes tests, CI, secrets and cutover                   |
| Deepseek audit runbook                                                               | _(retired)_                        | done 2026-11-06 | served OSS (ADR 208) and surface (ADR 209); file deleted                                              |
| Secrets guardrails                                                                   | _(retired)_                        | done -> ADR 203 | closeout recorded                                                                                     |
| Installer: remove the pnpm global link, fix the launcher deploy                      | _(retired)_                        | done -> ADR 207 | scaffold shape check                                                                                  |
| Remove the minimal surface, clarify the depth step, gate the skill writes            | _(retired)_                        | done -> ADR 248 | W1 remove the minimal surface; W2 rename the depth step; W3 gate the skill writes                     |
| Collapse the area and persona command families                                       | _(retired)_                        | done -> ADR 252 | WS1-T1..T7 open                                                                                       |
| Engineering plan from the prompt corpus                                              | _(retired)_                        | done -> ADR 252 | WS0-T1..T2, WS1-T1..T4, WS2-T1..T4, WS3-T1..T3, WS4-T1..T3, WS5-T1..T3                                |
| Guided team setup from lead commands and CLI                                         | _(retired)_                        | done -> ADR 268 | no open steps                                                                                         |

Branch history that motivated stages 1-5 (2026-10-21) lives in git and in ADR 172; it is not re-executed. The remote `feat/*` refs carry no content this tree lacks.

## 2 - What this file is not

`docs/plans/skills/_skills-plan.md` is the level-1 orchestrator of the catalog: ~87 nodes, stages 0-10, edge taxonomy, precedence policies, human gates (ADR 146/175/181). This file **delegates to it** for skill plans and does not restate its order.

| Group                                      | Orchestrator                      | State                                                                            |
| ------------------------------------------ | --------------------------------- | -------------------------------------------------------------------------------- |
| skills catalog                             | `skills/_skills-plan.md`          | in progress: npm/uv/cargo-release retired (ADR 197-208)                          |
| host + launcher (installer infrastructure) | this file, workstreams A-B        | both done                                                                        |
| single-document tracks                     | each plan's `## Dependency graph` | Pi, OSS readiness and surface audit can start; publication waits for both audits |
| audit execution runbook                    | none                              | retired 2026-11-06: both audits it served are closed                             |
| repository policy / OSS Stage 0            | ADR 127 + handoff 27              | closed                                                                           |

## 3 - Edges (in-branch)

| Kind       | Meaning                                        | Executor rule       |
| ---------- | ---------------------------------------------- | ------------------- |
| `HARD`     | B cannot start before A is closed              | block               |
| `ORDER`    | B can start, but after A avoids churn          | warn                |
| `CONFLICT` | A and B edit the same shared file              | serialize           |
| `CONTRACT` | A exports a surface B consumes, named by phase | block on that phase |

Cross-branch kinds (`MERGE`, `REBASE`, `DIVERGENCE`, `SUPERSEDES`) are retired with ADR 172.

## 4 - Dependency graph (level 0)

```text
main
├── plan-of-plans.md .................... this index (unprefixed)
├── WS-A  host closeout ................. done -> ADR 191 (HARD<- ADR 189)
├── WS-B  launcher Phase 4 .............. done -> ADR 192
├── WS-D  rollout order (groups A-F)
│   ├── 1. _github-backlog.md ........... `in-progress`; group A; release 1 (WS7-T1)
│   │   └── WS2-T4 flaky decision client fix is part of group A
│   ├── 2. _dependency-sweep-closeout.md `in-progress`; verification only; WS4-T4 closes after group A release
│   ├── 3. _uninstall-completeness.md ... `planned`; group B; release 2 (WS6-T1)
│   ├── 4. _package-manager-distribution.md `planned`; group C; release 3 (WS7-T1)
│   ├── 5. _intercom-sidecar.md ......... `in-progress`; group D; release 4 (WS7-T1)
│   ├── 6. _intercom-adapters.md ........ `in-progress`; group E; release 5 (WS14-T1); CONFLICT<- sidecar
│   └── 7. _intercom-team.md ............ `in-progress`; group F; release 6 (WS14-T1); HARD<- adapters, ORDER<- sidecar
├── WS-G  ASD-STE100 writing + plan shape
│   └── _asd-ste100.md ................. done -> ADR 195
├── WS-E  superseded / historical ........ no execution
├── WS-F  owner merge to main ........... human gate only
└── WS-C  skills catalog ................ last and separate
    └── skills/_skills-plan.md ......... stages 0-10; 3 release nodes done; catalog runs after group F
```

| From                             | To                                    | Kind                | Why                                                               |
| -------------------------------- | ------------------------------------- | ------------------- | ----------------------------------------------------------------- |
| installer-scope (ADR 189)        | `_mcp-host-integration-depth`         | `HARD`              | host path table consumed by host Phase 1+; **satisfied**          |
| `skills/_skills-plan` catalog    | host / launcher                       | `ORDER`             | avoid re-testing install against a moving catalog                 |
| WS-A, WS-B                       | WS-D tracks                           | _(none)_            | no shared-file conflict with the remaining active tracks          |
| `_intercom-sidecar`              | `_intercom-adapters`                  | `CONFLICT`          | both edit the sidecar body and the channel table                  |
| `_intercom-sidecar`              | `_intercom-team`                      | `ORDER`             | team reuses the verdict shape the sidecar plan defines            |
| `_intercom-adapters`             | `_intercom-team`                      | `HARD`              | team uses the adapter contract, session key and turn ledger       |
| WS-G (`_asd-ste100`)             | WS-D decision-models / scripts-layout | `ORDER`             | writing rules land before new prose-heavy plan work when possible |
| `_pi-integration-and-debt`       | `_tool-and-skill-surface-audit`       | `ORDER`             | finish Pi WS2 before the audit edits the same catalog rows        |
| `_oss-readiness-and-repo-health` | `_tool-and-skill-surface-audit`       | `CONFLICT`          | both write ADR indexes and repository-level documentation         |
| OSS readiness + surface audit    | `_publication-cutover`                | `HARD`              | cutover rewrites and publishes only after both audits close       |
| catalog leaves                   | area routers                          | `HARD` / `CONTRACT` | owned inside `_skills-plan.md`                                    |

## 5 - Workstreams (linear, conflict-free)

Execute one workstream at a time when it touches shared files (section 8). Otherwise WS-A, WS-B, WS-D and WS-G may proceed in parallel when they do not share files. WS-C serializes on the five shared catalog files named in `_skills-plan.md`. Prefer WS-G (STE100 writing) before new prose-heavy plan work on WS-D.

### WS-A - Host integration closeout

Plan: retired -> [ADR 191](../adr/191-close-out-plan-mcp-host-integration-depth.md)

- [x] Port plan closed (ADR 189); HARD edge satisfied.
- [x] Phases 0-5 of the host plan (35/37 checkboxes).
- [x] Close or explicitly defer the two remaining boxes (per-host token measurement / E2E host driver). Hook cost closed by ADR 178-189; per-host tokens deferred until an in-repo E2E driver exists (pending ADR `close-host-integration-depth-with-deferred-per-host-token-measurement`).
- [x] Mark the plan `done` and fold residual decisions into an ADR at handoff.

### WS-B - Launcher Phase 4

Plan: retired -> [ADR 192](../adr/192-close-out-plan-stable-launcher-outside-the-checkout.md)

- [x] Phases 1-3: deploy-based copy, resolution order, skip recording (handoff 36).
- [x] Phase 4: `setup --uninstall` removes `~/.rule-mcp/launcher/` then the shim; `docs/04-operations.md`; pending ADR `the-launcher-owns-a-copy-outside-the-checkout`.
- [x] Mark the plan `done`.

### WS-C - Skills catalog (delegated)

Orchestrator: [`skills/_skills-plan.md`](skills/_skills-plan.md)

- [x] Format contract on every skill node (ADR 146); Stage 7 id-mismatch finding owned by that test.
- [x] Three release nodes done (`rule-process-npm/uv/cargo-release`); retired -> [ADR 197](../adr/197-close-out-plan-rule-mcp-process-cargo-release.md), [ADR 198](../adr/198-close-out-plan-rule-mcp-process-npm-release.md), [ADR 199](../adr/199-close-out-plan-rule-mcp-process-uv-release.md).
- [ ] Take the first node whose edges are closed in the current `_skills-plan` stage; one commit per stage; human gates as that file lists.
- [ ] Exhaust stages 0-10 until every catalog node is `done` or `superseded`.

### WS-D - Single-document tracks and publication preparation

Run only when WS-A/B/C are idle on the shared files in section 8. The OSS and surface plans can advance independently, but serialize their ADR and repository-document writes. The publication cutover cannot start until both close.

- [x] export - Steps 0-8 complete; retired -> [ADR 190](../adr/190-close-out-plan-export.md) (review ADR 193, audit ADR 194).
- [x] scripts-layout - WS0-WS7 complete; retired -> [ADR 196](../adr/196-close-out-plan-scripts-mcp-layout.md); product ADR pending `docs/adr/231-pnpm-workspace-with-packages-mcp-shared-docs-and-publish-from-packages-mcp.md`.
- [x] decision models - DM-04 closed by its kill criterion: the harness and the registry ship, the Italian routing claim is dropped; retired -> [ADR 200](../adr/200-close-out-plan-decision-models.md).
- [x] [`_pi-integration-and-debt.md`](_pi-integration-and-debt.md) - WS1 installed-skill verification and WS2 catalog debt remain; retired -> [ADR 242](../adr/242-close-out-plan-pi-integration-and-debt.md).
- [x] [`_oss-readiness-and-repo-health.md`](_oss-readiness-and-repo-health.md) - registration is complete. WS1 records the four repository decisions; retired -> [ADR 208](../adr/208-close-out-plan-oss-readiness-and-repo-health.md).
- [x] [`_tool-and-skill-surface-audit.md`](_tool-and-skill-surface-audit.md) - closed 2026-11-06: counts guarded by a test, catalog documents refreshed, proposed ADRs decided, orchestrator deduplicated.
- [x] [`_publication-cutover.md`](_publication-cutover.md) - the history rewrite and the branch cutover landed 2026-11-06; the lint and coverage debt it records stays open; retired -> [ADR 243](../adr/243-close-out-plan-publication-cutover.md).
- [x] [`_deepseek-prompts.md`](_deepseek-prompts.md) - retired 2026-11-06: every block served a workstream that closed (ADR 208, ADR 209); file deleted, the prompts stay in git history.
- [x] Secret guardrails - WS1-WS3 complete; retired to [ADR 203](../adr/203-close-out-plan-secrets-guardrails.md).
- [x] [`_installer-global-link-and-launcher-deploy.md`](_installer-global-link-and-launcher-deploy.md) - scaffold shape check; retired -> [ADR 207](../adr/207-close-out-plan-installer-global-link-and-launcher-deploy.md).
- [x] [`_install-surface-depth-skills.md`](_install-surface-depth-skills.md) - W1 remove the minimal surface; W2 rename the depth step; W3 gate the skill writes; retired -> [ADR 248](../adr/248-close-out-plan-install-surface-depth-skills.md).
- [x] [`_command-surface-collapse.md`](_command-surface-collapse.md) - WS1-T1..T7 open; retired -> [ADR 252](../adr/252-close-out-plan-command-surface-collapse.md).
- [x] [`_prompt-corpus-engineering.md`](_prompt-corpus-engineering.md) - WS0-T1..T2, WS1-T1..T4, WS2-T1..T4, WS3-T1..T3, WS4-T1..T3, WS5-T1..T3; retired -> [ADR 252](../adr/252-close-out-plan-prompt-corpus-engineering.md).
- [ ] [`_package-manager-distribution.md`](_package-manager-distribution.md) - WS1-T1..T2, WS2-T1..T3, WS3-T1..T3, WS4-T1..T3, WS5-T1..T2, WS6-T1..T2, WS7-T1.
- [ ] [`_github-backlog.md`](_github-backlog.md) - WS0-T1..T4 green main, WS1-T1..T4 three PRs (WS1-T1 BLOCKED on the #17 author), WS2-T1..T3 fork CI, WS3-T1..T3 dependabot closed, WS4-T1..T6 TokenSave, WS5-T1..T2 closeout.
- [ ] [`_uninstall-completeness.md`](_uninstall-completeness.md) - WS1-T1..T3 owned-path list, WS2-T1..T4 sweep, WS3-T1..T3 doctor row, WS4-T1..T3 labels and scope, WS5-T1..T3 tests.
- [ ] [`_dependency-sweep-closeout.md`](_dependency-sweep-closeout.md) - WS1-T1..T2 residues, WS2-T1..T3 plan truth, WS3-T1..T2 scanner pin, WS4-T1..T3/T5 local proof, WS5-T1..T2 ADRs; WS4-T4 open (tag observation).
- [ ] [`_intercom-sidecar.md`](_intercom-sidecar.md) - WS1-T3..T5 evidence sweep, WS6-T1..T3 ADR and docs.
- [ ] [`_intercom-adapters.md`](_intercom-adapters.md) - WS4-T1 and WS4-T10 live spikes, WS7-T3..T4 gated off by WS7-T2, WS9-T9 and WS11-T10 and WS13-T10 real pairs, WS11-T9 remote matrix, WS13-T9 rows after conformance.
- [ ] [`_intercom-team.md`](_intercom-team.md) - WS0-T2 wait and declare, WS3-T7 ask-in-worker spike, WS5-T1 Claude spawn spike, WS6-T5 worktree merges, WS7-T3 waiting event, WS10-T1..T8 Codex CLI gates, WS11-T1..T7 OpenCode CLI gates, WS12-T1..T7 pi runtime gates, WS13-T1..T8 Copilot CLI gates.
- [x] [`_team-setup-interview.md`](_team-setup-interview.md) - no open steps; retire at handoff.

### WS-G - ASD-STE100 writing and AI plan shape

Retired -> [ADR 195](../adr/195-close-out-plan-asd-ste100.md). Product decision pending: `docs/adr/230-mcp-authored-markdown-uses-asd-ste100-at-about-80-percent.md`.

- [x] WS1 writing standard (STE100~80 profile + shared directive).
- [x] WS2 generators + impersonation (ADR, handoff, review/audit, personas).
- [x] WS3 development-plan shape: `WSn` / `WSn-Tx.y`, edge list + diagram, conflict-free AI execution.
- [x] WS4 evaluate (then implement) which tools/skills must honor `.gitignore`.
- [x] WS5 docs, census, ADR, handoff closeout.

### WS-E - Superseded / historical (no execution)

- [x] Six area guardrail plans retired after their 76 rule IDs moved to owning skill plans.
- [x] [`_plan-of-plans-reference.md`](_plan-of-plans-reference.md) retired (ADR 162).
- [x] Cross-branch stages 3-5 retired (ADR 172).

### WS-F - Owner merge to `main`

- [x] Owner merged to `main` on 2026-11-06 by the cutover itself (ADR 205). There is no merge request: the branch is the history.

## 6 - Protocol: how the agent picks the next node

1. Read section 5; take the first open checkbox whose edges in section 4 are closed.
2. If the node is a skill plan, open `skills/_skills-plan.md` and take its next node - do not invent order here.
3. Work on `main` only; it is the only branch (ADR 205).
4. Close the node's own checkboxes; run its gates plus section 8 shared gates.
5. Commit `type(scope): subject`; docs in their own commit when possible; push only when the owner asks.
6. Update the matching workstream row here (or the catalog progress table) before the next node.

A node that cannot finish is marked `blocked` with the blocking edge, never moved to another workstream.

## 7 - Historical stages (record)

Kept so the fold and retirement remain auditable. Not a queue.

### Stage 0 - Project policy - done 2026-10-22

- [x] ADR 127 + OSS-01..08 closed with tests.

### Stage 1 - Fold `dm` - done 2026-10-22

- [x] `decision-models` folded; `feat/decision-models` retired as plan owner.

### Stage 2 - Retrofit `ex` and `nyx` - done 2026-10-22

- [x] `_export.md` and `_2026-10-01-scripts-mcp-layout.md` carry graph lines.

### Stages 3-5 - Merges into `feat/evolution` - retired 2026-10-25

- [x] Recorded as retired (ADR 172); content already in this tree.

### Stage 6 - Hand over to the owner

- [ ] Same as WS-F.

### Stage 7 - Format on every plan

- [x] ADR 146 contract on catalog nodes.
- [ ] Skills-plan test id sweep if any assertion still mismatches after the `_` rename (strip leading `_` then `rule-mcp-` -> `rule-`).

### Stage 8-10 - Catalog / installer / launcher

Superseded as an execution queue by workstreams A-C above; checkbox progress lives there.

## 8 - Shared files (serialize)

| File                                                                | Who touches it              | Resolution                            |
| ------------------------------------------------------------------- | --------------------------- | ------------------------------------- |
| `scripts/__tests__/fixtures/guardrail-corpus.mjs`                   | every plan that adds a rule | append-only, one plan at a time       |
| `scripts/__tests__/fixtures/census.json`                            | surface changes             | `pnpm census`, never by hand          |
| generated `docs/0*.md`, `docs/16-*.md`, `docs/17-*.md`, `README.md` | same                        | regenerate; README accuracy tests     |
| `docs/adr/ADR.md` and ADR numbering                                 | ADR writers                 | `rule_tool_process_adr`               |
| `docs/handoff/HANDOFF.md`                                           | handoff writers             | regenerate index                      |
| `skills/rule-process/SKILL.md`                                      | process skill plans         | one row per skill, one plan at a time |

## 9 - Gates

Automatic: corpus/router suites, `census:check`, lint, the node's own verification.

Human only:

| Gate                         | Where          | Why                                    |
| ---------------------------- | -------------- | -------------------------------------- |
| Anything that touches `main` | WS-F           | owner merge request                    |
| Generated documents          | census surface | hand-edited generated files fail tests |
| Destructive skill removals   | ADR 143/152    | one-way in review                      |
| Changes to this graph        | this file      | the graph is the contract              |

## 10 - Verification

- `scripts/__tests__/plans/skills-plan.test.mjs` over catalog nodes (paths may start with `_`).
- `pnpm census:check`, `scripts/__tests__/docs/docs-accuracy.test.mjs`.
- Section 5 workstreams and `_skills-plan.md` stage tables agree on ownership.

## 13 - Rollout order and release groups

| Order | Plan                               | Depends on                                               | Release group         | Open steps                                                                                          | Release step                         |
| ----- | ---------------------------------- | -------------------------------------------------------- | --------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------ |
| 1     | `_github-backlog.md`               | none                                                     | A / release 1         | WS1-T1..T4, WS2-T1..T4, WS4-T1..T6, WS5-T1, WS5-T3, WS6-T1                                          | WS7-T1                               |
| 2     | `_dependency-sweep-closeout.md`    | group A release                                          | verification only     | WS4-T4                                                                                              | none (tag observation after group A) |
| 3     | `_uninstall-completeness.md`       | none                                                     | B / release 2         | WS1-T1..T3, WS2-T1..T4, WS3-T1..T3, WS4-T1..T3, WS5-T1..T3, WS6-T1                                  | WS6-T1                               |
| 4     | `_package-manager-distribution.md` | none                                                     | C / release 3         | WS1-T1..T2, WS2-T1..T3, WS3-T1..T3, WS4-T1..T3, WS5-T1..T2, WS6-T1..T2, WS7-T1                      | WS7-T1                               |
| 5     | `_intercom-sidecar.md`             | none                                                     | D / release 4         | WS1-T3..T5, WS6-T1..T3, WS7-T1                                                                      | WS7-T1                               |
| 6     | `_intercom-adapters.md`            | `_intercom-sidecar` (CONFLICT)                           | E / release 5         | WS4-T1, WS4-T10, WS7-T3..T4, WS9-T9, WS11-T9, WS11-T10, WS13-T9, WS13-T10, WS14-T1                  | WS14-T1                              |
| 7     | `_intercom-team.md`                | `_intercom-adapters` (HARD), `_intercom-sidecar` (ORDER) | F / release 6         | WS0-T2, WS3-T7, WS5-T1, WS6-T5, WS7-T3, WS10-T1..T8, WS11-T1..T7, WS12-T1..T7, WS13-T1..T8, WS14-T1 | WS14-T1                              |
| 8     | `skills/_skills-plan.md`           | last and separate                                        | catalog after group F | existing catalog stages                                                                             | none (own graph)                     |

Each open step carries `files`, `failing test first`, `gate` and `commit` metadata in its plan. Each shippable group has one release step: run `pnpm release --dry-run`, then `pnpm release`, and report the tag, release commit and CI run ids. Group A folds in the `_client.test.mjs` 20 ms timeout race fix.

## Dependency graph

Depends on: ADR 146 (format), ADR 172 (one-branch orchestration), ADR 166 (catalog edges), ADR 189 (installer-scope closed).

Feeds: every subordinate `_*.md` plan; WS-A through WS-F; `skills/_skills-plan.md` for catalog leaves.

Shared files: `docs/plans/plan-of-plans.md` only. Generated documents belong to the nodes that touch them.

## 11 - Open notes and risks

- **Underscore index rule.** Only this file is an unprefixed executable plan. A new plan under `docs/plans/` must start with `_` and be registered in section 1 and the matching workstream. The support-runbook exception was `_deepseek-prompts.md`, retired 2026-11-06; a new support runbook needs its own entry in section 1.
- **ASD-STE100 (~80%).** New product prose from this server follows ADR 195 closeout + pending product ADR (`mcp-authored-markdown-uses-asd-ste100...`): short, direct, same word for the same thing, still slightly natural. Development plans use `WSn` / `WSn-Tx.y` with a dependency list **and** a diagram (ADR 146 amendment).
- **Host plan almost done.** Do not reopen closed host phases; close the two open boxes or defer with an ADR.
- **Launcher Phase 4 is the last launcher work.** Phases 1-3 already shipped (handoff 36); measurement chose `pnpm deploy --prod --legacy`, not `pnpm pack`.
- **`main` diverged ~870 commits.** Merge is a review, not a cherry-pick.
- **Remote `feat/*` still exist.** Deleting them is a repository decision, not this plan's.
- **Prettier debt (~74 files)** can fail `pre-push` independently of launcher health; reformatting is a separate decision.

## 12 - Model assignment

Classes and evidence: historical section retained in git history through 2026-10-22. Current default for this file's remaining steps:

| Step                 | Class                  | Notes                                 |
| -------------------- | ---------------------- | ------------------------------------- |
| WS-A / WS-B closeout | `T1-plan` / `T3-rules` | product + installer code              |
| WS-C catalog leaves  | per node               | see each plan's `## Model assignment` |
| WS-D single tracks   | per plan               | see each plan                         |
| WS-F owner summary   | `T1-plan`              | human gate                            |
