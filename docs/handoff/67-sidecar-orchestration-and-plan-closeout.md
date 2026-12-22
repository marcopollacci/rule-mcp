# 67 - the sidecar commands the peer, and two plans retire into ADRs

Branch: `main`
Commit range: `28735c9a..5e555d0b` (6 commits)
Date: 2026-12-21

## HANDOFF: rule-mcp-workspace

### Project Identity

- Description: RuleMCP - MCP server for rule-mcp-* skill ecosystem. Serves styleguides, component templates, framework best practices, and design system patte...
- Version: 0.6.0

### ADR Log

| #   | Status     | Title                                                        | Tags                                       | Decision                                                                                             |
| --- | ---------- | ------------------------------------------------------------ | ------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| 282 | accepted   | Close out plan _package-manager-distribution                 | docs, closeout, plan                       | Fold the record into this ADR and the session handoff, then delete the source file. The full text... |
| 281 | accepted   | Close out plan _intercom-sidecar                             | docs, closeout, plan                       | Fold the record into this ADR and the session handoff, then delete the source file. The full text... |
| 280 | accepted   | The skill sweep follows the agent selection                  | installer, skills, commands                | A skills write follows the agent selection, and so does a sweep.                                     |
| 279 | accepted   | Intercom adapter evidence stops at the owner action and s... | intercom, adapters, evidence               | The agent records the findings and the refusals instead of inventing live evidence.                  |
| 278 | accepted   | The intercom channel table is a citation table               | intercom, sidecar, channels                | The channel table is a citation table, not a compatibility claim. A `CHANNELS` row needs a page t... |
| 277 | accepted   | Every distribution channel requires Node 24 and refuses o... | distribution, node, runtime                | Every distribution channel names Node 24.0.0 as its runtime dependency and refuses to start below... |
| 276 | accepted   | Distribution channels are the Homebrew formula, the Linux... | distribution, homebrew, winget             | In scope, all free and built from the source tarball:                                                |
| 275 | accepted   | Close out plan _uninstall-completeness                       | docs, closeout, plan                       | Fold the record into this ADR and delete the source plan file. The full text stays in git history.   |
| 274 | accepted   | Purge stays state-only and uninstall sweeps the hosts        | install, uninstall, cli                    | Keep `--purge` limited to rule-mcp state: the runtime home `~/.rule-mcp/`, the legacy configurati... |
| 273 | accepted   | Close out plan _dependency-sweep-closeout                    | docs, closeout, plan                       | Fold the record into this ADR and delete the source plan file. The full text stays in git history... |
| 272 | accepted   | Close out plan _github-backlog                               | docs, closeout, plan                       | Fold the record into this ADR and delete the source plan file. The full text stays in git history... |
| 271 | accepted   | TokenSave behavior is discovered per capability and reque... | tokensave, integration, ci                 | Use the public CLI tool response as the per-capability contract. Reject a missing text item, an `... |
| 270 | accepted   | server.json names no npm package until one is published      | registry, packaging, server                | The registry entry describes the GitHub repository, not an npm package. `server.json` keeps `name... |
| 269 | accepted   | Retire the bundler family plan into the toolchain record     | plans, toolchain, bundler                  | Retire the plan into this ADR and delete the source file. The shared contract lives in the rule-t... |
| 268 | accepted   | Close out plan _team-setup-interview                         | docs, closeout, plan                       | Fold the record into this ADR and the session handoff, then delete the source file. The full text... |
| 267 | accepted   | Expose Codex commands as native skills and hide the catal... | installer, codex, skills                   | Generate the command set as `SKILL.md` files under `~/.codex/skills/rule-commands/<name>`. Manage... |
| 266 | accepted   | Guided team setup shares one interview across CLI and tool   | team, cli, commands                        | Share one interview, preview and confirmed save path between `rule-mcp team setup` and `rule_tool... |
| 265 | accepted   | Let the opencode plugin own the rule-* command names         | opencode, commands, installer              | opencode's command bodies are written to `~/.config/opencode/rule-mcp/commands` (and `<project>/`... |
| 264 | accepted   | The verdict record carries the one instruction the peer r... | intercom, team, sidecar                    | `recordVerdict` takes `next` and refuses a verdict without it. The record stores `{ outcome, gate... |
| 263 | accepted   | The pi extension is the hook: it pipes the payload, acts ... | intercom, pi, hooks                        | `installAgent({ agent: "pi" })` writes `rule-mcp-guard.js` and the uninstall removes it. The exte... |
| 262 | accepted   | The installer writes no commit attribution, and every age... | installer, attribution, cli                | The installer owns no attribution. Delete `_attribution.data.js`, `_attribution.js`, `_task-attri... |
| 261 | accepted   | OpenCode joins the peer registry only with an explicit UR... | intercom, opencode, peers                  | `RULE_MCP_OPENCODE_URL` names the server. With it, `defaultAdapterRegistry` builds the OpenCode a... |
| 260 | accepted   | One adapter contract per host, and a turn ledger that pro... | intercom, interop, sessions                | One module per host answers five questions: discover, observe, deliver, wake and capabilities. Ob... |
| 259 | accepted   | Codex reads flat custom prompts again, and no command set... | installer, commands, codex                 | Codex writes flat Markdown custom prompts in `~/.codex/prompts`, read as `/prompts:<name>`. `$HOM... |
| 258 | accepted   | A team ledger with a perimeter, pulled by the host and re... | intercom, team, guardrails                 | `.context/team.json` maps a role id to path prefixes and may carry a roster. The record lives und... |
| 257 | accepted   | A rewriter reads text only, a placeholder is not a litera... | prose, tooling, ci                         | Five rules, each with a gate. (1) House prose is ASCII: skills/rule-process-ai/references/fingerp... |
| 256 | accepted   | Every tree move syncs the tokensave graph, and a hook nev... | tokensave, git-hooks, dependencies         | Three hooks move with the tree: post-commit, post-merge and post-rewrite. Each carries one `token... |
| 255 | accepted   | The release path is proven by running its steps locally, ... | ci, release, dependencies                  | The release path is proven in two layers, and neither publishes anything: the build and verify st... |
| 254 | accepted   | A cooldown exclusion names a release the tree resolves, a... | dependencies, security, ci                 | An entry in minimumReleaseAgeExclude is legitimate only while the lockfile resolves exactly that ... |
| 253 | accepted   | The coverage gate names its files and remediation is a pi... | ci, coverage, dependencies                 | The coverage step reports twice: text-summary and text, so a red gate names the files it counted.... |
| 252 | accepted   | Close out plan _prompt-corpus-engineering                    | docs, closeout, plan                       | Fold the record into this ADR and the session handoff, then delete the source file. The full text... |
| 251 | accepted   | Signal a dev server only against a record it can prove       | cli, devserver, process                    | A start records what it launched in the runtime state directory: the port, the pid, the command l... |
| 250 | accepted   | Ship the help guard only to hosts that cannot answer help... | cli, agent-commands, surface               | The guard travels with a per-target flag. Command targets declare `helpGuard`: `block` for a host... |
| 249 | accepted   | main                                                         | agent-commands, opencode, pi               | FORMATS gains a per-format hint strategy: frontmatter writes argument-hint, description folds it ... |
| 248 | accepted   | Close out plan _install-surface-depth-skills                 | docs, closeout, plan                       | Fold the record into this ADR and the session handoff, then delete the source file. The full text... |
| 247 | accepted   | The wizard asks its questions as prompts when the rendere... | wizard, runtime, cli                       | The flow talks to a six-method port - setStep, ask, askPath, confirm, progress, close - and the r... |
| 246 | accepted   | The server floor is Node 24, and the wizard floor stays 26.4 | runtime, install, wizard                   | Two floors, two readers. NODE_FLOOR is 24.0.0 and gates the server start, the preflight row, the ... |
| 245 | accepted   | The release asset is the source tree, built with pnpm, an... | release, ci, packaging                     | scripts/package.sh writes the committed tree with git archive as rule-mcp-VERSION.tgz. The verify... |
| 244 | accepted   | The documentation holds no HTML and the census writes who... | docs, census, site                         | README.md and docs hold no raw HTML, and a parser test enforces it. The census writes whole files... |
| 243 | accepted   | Close out plan _publication-cutover                          | docs, closeout, plan                       | Fold record into this ADR and session handoff, then delete source file. full text stays in git hi... |
| 242 | accepted   | Close out plan _pi-integration-and-debt                      | docs, closeout, plan                       | Fold record into this ADR and session handoff, then delete source file. full text stays in git hi... |
| 241 | accepted   | Turn off the asterisk-prefix documentation rule              | lint, governance, comments                 | Set `unicorn/no-asterisk-prefix-in-documentation-comments` to `off` in `eslint.config.mjs`, with ... |
| 240 | accepted   | The repository stays pixu1980/rule-mcp and the registry n... | naming, release, repository                | repository stays `pixu1980/rule-mcp`. registry name in `server.json` becomes `io.github.pixu1980/... |
| 239 | accepted   | Publish an npm placeholder to reserve the rule-mcp name      | naming, legal, release                     | Publish placeholder package named `rule-mcp` that does nothing: no scripts, no dependencies, no b... |
| 238 | accepted   | An update notifies by default and upgrades only when asked   | update, release, install                   | default update mode becomes notify. tool reports available update on next tool result and names c... |
| 237 | accepted   | Retire area guardrail plans after assigning every retaine... | plans, guardrails, catalog                 | Assign all 76 retained rule IDs to explicit owning skill plans, guard mapping with plan test, the... |
| 236 | accepted   | Use offline Betterleaks scans for Git credential checks      | security, git, guardrails                  | Use Betterleaks v2 through bounded subprocess. Disable validation and analysis explicitly. Redact... |
| 235 | accepted   | Handoff proposes only the plan cascade, and every plan ca... | plans, handoff, dependency-graph           | 1. Every handoff and handon reads plan graph deterministically: all plans recursively, edges pars... |
| 234 | accepted   | The ADR guardrails are advisory with dual detection and a... | adr, guardrails, design                    | 1. Six rules, all Tier B (advisory): naming, status vocabulary, author line, ends-when, derived i... |
| 233 | accepted   | ADR conventions: real author, mandatory ends-when, three ... | adr, conventions, docs                     | Five conventions, all rules of house and not preferences:                                            |
| 232 | accepted   | Cap prose sentences at 25 words and keep identifiers dict... | guardrails, prose, ai                      | 1. ai-plain-sentence-length ships with 25-word cap. ASD-STE100 caps descriptive sentence at 25 wo... |
| 231 | accepted   | pnpm workspace with packages mcp shared docs and publish ... | architecture, workspace, packages          | Keep git root as private facade rule-mcp-workspace. Publish product as packages/mcp (name rule-mc... |
| 230 | accepted   | MCP-authored Markdown uses ASD-STE100 at about 80 percent    | writing, ste100, plans                     | Adopt ASD-STE100 style at about 80 percent for MCP-authored technical Markdown. Prefer short sent... |
| 229 | accepted   | Restore rule-adr because it binds ADR write to decision-c... | export, adr, prompts                       | Restore /rule-adr as session prompt whose body drives rule_tool_process_adr and then offers /rule... |
| 228 | accepted   | The launcher owns a copy outside the checkout                | architecture, installer, cli               | tool on PATH is installed copy under ~/.rule-mcp/launcher/, not path into any checkout. setup wri... |
| 227 | accepted   | Close host integration depth with deferred per-host token... | architecture, installer, hooks             | Mark mcp-host-integration-depth done at 37/37. Treat hook-cost checkbox as closed by daemon path ... |
| 226 | accepted   | let the environment name the client and the handshake ans... |                                            | client is `RULE_MCP_CLIENT` when environment sets it, and handshake's `clientInfo.name` otherwise... |
| 225 | proposed   | Count the cycles and the dead symbols the graph can prove... | guardrails, tokensave, imports             | Both checks now decide from source before they fail. `_circular.js` strips comments (keeping stri... |
| 224 | proposed   | Project membership is a command, and an update re-applies... | installer, project-scope, update           | Add `rule-mcp project add [path]` and `rule-mcp project remove [path]`. Add reuses agents and con... |
| 223 | proposed   | Split the files the size ratchet named, and baseline the ... | file-tree, tests, ratchet                  | Split every file that had grown past its ceiling rather than raising one: _register-setup.js (the... |
| 222 | proposed   | Uninstall reclaims the configuration it wrote, after asking  | installer, uninstall, privacy              | Uninstall gains a config step after the agent cleanup: reclaimTargets() names the four files rule... |
| 221 | proposed   | Derive the tokensave switch from the project and accept o... | installer, feature, tokensave              | Keep one canonical level list (on, autotrack, off) and treat `on+autotrack` as input alias resolv... |
| 220 | proposed   | Attribution is one table row per agent, and an undocument... | installer, hosts, attribution              | Model attribution as _attribution.data.js: one row per agent in allAgents() (23 today) carrying {... |
| 219 | proposed   | Extend the devops guardrail family with file-scoped, sour... | guardrails, devops, quality-gate           | Add twenty guardrails across five devops skills, each scoped to its target file name (Dockerfile,... |
| 218 | Accepted   | Vanilla JS over TypeScript                                   |                                            | Use **Vanilla JavaScript (ESM)** throughout.                                                         |
| 217 | accepted   | toolchain skill isolation vite                               | skills, toolchain, vite                    | Extract all Vite-related content from `rule-mcp-scaffold-frontend-react-vite` into new `rule-tool... |
| 216 | accepted   | thematic skill taxonomy rename                               | infrastructure, naming, taxonomy           | Adopt prefix-based thematic taxonomy with following categories:                                      |
| 215 | Accepted   | Official MCP SDK over Hand-Rolled Protocol                   |                                            | Replace hand-rolled protocol with `@modelcontextprotocol/sdk` v1.29.0.                               |
| 214 | accepted   | scaffold skill consolidation                                 | infrastructure, skills, scaffolding        | ### 1. Rename and absorb `scaffold-backend-node` -> `backend-node`                                   |
| 213 | accepted   | forms per framework merger and distribution                  | architecture, forms, frontend              | ### 1. Merge React forms into `rule-frontend-react`                                                  |
| 212 | Accepted   | File-Based Skill Loading over Database                       |                                            | Use **file-based skill loading** with in-memory LRU cache.                                           |
| 211 | accepted   | backend framework skills                                     | skills, backend, frameworks                | Add four backend framework skills covering major Node.js HTTP framework ecosystems:                  |
| 210 | accepted   | Keep ADR numbers stable and move gap-closing to its own c... | adr, numbering, handoff                    | Two rules. First, sweep numbers pending ADR at highest number in its family plus one and never re... |
| 209 | accepted   | Close out plan _tool-and-skill-surface-audit                 | docs, closeout, plan                       | Fold record into this ADR and session handoff, then delete source file. full text stays in git hi... |
| 208 | accepted   | Close out plan _oss-readiness-and-repo-health                | docs, closeout, plan                       | Fold record into this ADR and session handoff, then delete source file. full text stays in git hi... |
| 207 | accepted   | Close out plan _installer-global-link-and-launcher-deploy    | docs, closeout, plan                       | Fold record into this ADR and session handoff, then delete source file. full text stays in git hi... |
| 206 | accepted   | The uninstall drops the pnpm global link, and the launche... | installer, pnpm, launcher                  | uninstall owns link, and launcher names project it copies.                                           |
| 205 | accepted   | main is the only branch after one final history rewrite      | git, history, release                      | Rewrite history once, then make rel/v0.1.0 new main. filter-repo drops docs/case-studies and cove... |
| 204 | accepted   | Close out plan _plan-of-plans-reference                      | docs, closeout, plan                       | Fold record into this ADR and session handoff, then delete source file. full text stays in git hi... |
| 203 | accepted   | Close out plan _secrets-guardrails                           | docs, closeout, plan                       | Fold record into this ADR and session handoff, then delete source file. full text stays in git hi... |
| 202 | accepted   | Close out plan _rule-mcp-process-adr                         | docs, closeout, plan                       | Fold record into this ADR and session handoff, then delete source file. full text stays in git hi... |
| 201 | accepted   | Close out plan _rule-mcp-process-ai                          | docs, closeout, plan                       | Fold record into this ADR and session handoff, then delete source file. full text stays in git hi... |
| 200 | accepted   | Close out plan _decision-models                              | docs, closeout, plan                       | Fold record into this ADR and session handoff, then delete source file. full text stays in git hi... |
| 199 | accepted   | Close out plan _rule-mcp-process-uv-release                  | docs, closeout, plan                       | Fold record into this ADR and session handoff, then delete source file. full text stays in git hi... |
| 198 | accepted   | Close out plan _rule-mcp-process-npm-release                 | docs, closeout, plan                       | Fold record into this ADR and session handoff, then delete source file. full text stays in git hi... |
| 197 | accepted   | Close out plan _rule-mcp-process-cargo-release               | docs, closeout, plan                       | Fold record into this ADR and session handoff, then delete source file. full text stays in git hi... |
| 196 | accepted   | Close out plan _scripts-mcp-layout                           | docs, closeout, plan                       | Fold record into this ADR and session handoff, then delete source file. full text stays in git hi... |
| 195 | accepted   | Close out plan _asd-ste100                                   | docs, closeout, plan                       | Fold record into this ADR and session handoff, then delete source file. full text stays in git hi... |
| 194 | accepted   | Close out audit export                                       | docs, closeout, audit                      | Fold record into this ADR and session handoff, then delete source file. full text stays in git hi... |
| 193 | accepted   | Close out review export                                      | docs, closeout, review                     | Fold record into this ADR and session handoff, then delete source file. full text stays in git hi... |
| 192 | accepted   | Close out plan _stable-launcher-outside-the-checkout         | docs, closeout, plan                       | Fold record into this ADR and session handoff, then delete source file. full text stays in git hi... |
| 191 | accepted   | Close out plan _mcp-host-integration-depth                   | docs, closeout, plan                       | Fold record into this ADR and session handoff, then delete source file. full text stays in git hi... |
| 190 | accepted   | Close out plan _export                                       | docs, closeout, plan                       | Fold record into this ADR and session handoff, then delete source file. full text stays in git hi... |
| 189 | accepted   | Close out the port plan for ADR policy, project installs,... | docs, closeout, plan                       | Fold record into this ADR and delete source file. What each step landed:                             |
| 188 | accepted   | Own every user-facing switch as a feature                    | installer, features, api                   | Add src/core/runtime/features with level->env writers, persist under RULE_MCP_HOME/config/env.jso... |
| 187 | accepted   | Number pending ADRs when they land on the trunk              | architecture, docs, adr                    | Off trunk, rule_tool_process_adr writes docs/adr/_pending/`<slug>`.md referred to as ADR `<slug>`... |
| 186 | accepted   | Write ADRs when a policy says so at handoff by default       | adr, policy, architecture                  | Add core/adr-policy (words, resolve, rule). Default handoff: process_adr with moment=task answers... |
| 185 | accepted   | Follow only real renames when dating a numbered document     | docs, numbering, git                       | Pass -M70% (RENAME_SIMILARITY) before --follow in createdAt and addedBy in docs-numbering/_git.js... |
| 184 | accepted   | Setup --scope project records projects.json and wires ins... | installer, setup, projects                 | Add state/projects.json (record/forget/list). Expose setup --scope project, repeatable --project,... |
| 183 | accepted   | Project-scope host table and manifest written paths          | installer, hosts, manifest                 | Add _project-hosts.data.js (shared/local project files + dialects) and _install-project.js (share... |
| 182 | accepted   | JetBrains MCP config installs into Junie's user file         | installer, hosts, jetbrains                | Export junieConfigPath as ~/.junie/mcp/mcp.json and use it for installJetbrains and hostRecord(je... |
| 181 | accepted   | Host install and uninstall maps are lookups on the host r... | installer, hosts, architecture             | Add hosts/_writers.js as single table of install/uninstall pairs. hosts/_core.js holds path/ident... |
| 180 | accepted   | Hook install starts the guard daemon and writers use --send  | cli, installer, hooks                      | guardCommand (and OpenCode/Pi plugin snippets) emit guard --send `<kind>`. installAgent starts de... |
| 179 | accepted   | Guard daemon on a Unix socket with a thin --send client      | cli, performance, hooks                    | Add guard --daemon listening on $RULE_MCP_HOME/state/guard.sock and guard --send which forwards o... |
| 178 | accepted   | Guard skips core-tool bootstrap; optional persistent --loop  | cli, performance, hooks                    | 1. shouldBootstrapCoreTools returns false when Commander action command is named guard, so preAct... |
| 177 | accepted   | Baseline the CLI file-size debt in the ratchet               | governance, file-size, cli                 | Record 33 offenders in FILE_SIZE_RATCHET with line count cap measures, and document adoption base... |
| 176 | accepted   | Lifecycle wiring ships only where a measurement moves        | hooks, performance, hooks-lifecycle        | Measure first, with scripts/bench/hook-lifecycle.mjs, and drop what does not move. Measured media... |
| 175 | accepted   | The install manifest records a level per host                | installer, manifest, hosts                 | The manifest is v2: a hosts map carrying the level each host was installed at, beside agents[] fo... |
| 174 | accepted   | Integration depth is the second install axis, capped by a... | installer, hosts, tui                      | Every host carries levels L0..L4 - server, rules, commands, hooks, native handler - each rung sup... |
| 173 | accepted   | One host record answers for every catalog host               | installer, hosts, governance               | Every catalog host has one record, in src/cli/installers/hosts/index.js: label, kind, evidence st... |
| 172 | accepted   | Retire the cross-branch plan graph and orchestrate from r... | plans, orchestration, governance           | Retire cross-branch layer and make plan-of-plans level-0 orchestrator of one branch. Stages 3-5 (... |
| 171 | accepted   | Codex PreToolUse silent allow and ask as block               | hooks, codex, guard                        | Make ALLOW silent {} for every host. Encode Codex answers at write boundary: allow stays silent; ... |
| 170 | accepted   | Codex named hooks and Codex/Copilot command file targets     | installer, hooks, commands                 | Write statusMessage on every Codex command handler in codexHooks. Register Codex as args-format t... |
| 169 | accepted   | Surface is the only tier picker; slash commands follow it    | installer, tui, governance                 | Drop Commands step from install rail. Surface step sets both tool surface and slash-command selec... |
| 168 | accepted   | Rework the installer around one profile, a manifest and O... | installer, tui, governance                 | - **One profile** (`minimal`, `standard`, `full`, `custom`) chooses server, rules, commands, ho...   |
| 167 | accepted   | Drop the SPDX file headers                                   | legal, governance, process                 | Remove two header lines from every tracked file, delete header checker and `License headers` CI j... |
| 166 | accepted   | Orchestrate the plan catalog with a staged dependency graph  | plans, orchestration, dependency-graph     | One orchestrator at docs/plans/skills/_skills-plan.md, inside catalog it orders. Nodes are whole ... |
| 165 | accepted   | Retire the CodeQL workflow until code scanning is available  | ci, security, governance                   | Delete `.github/workflows/codeql.yml`. security surface keeps dependency audit gate, Dependabot, ... |
| 164 | accepted   | Drop the DCO sign-off requirement                            | governance, ci, process                    | Remove requirement, not check: commit-msg hook validates conventional subject only, `dco` CI job ... |
| 163 | accepted   | Retire closed plans into ADRs and one handoff                | plans, process, governance                 | Turn each closed plan into an ADR: 170 for the plan-of-plans, 171 for the reference. Add one hand... |
| 162 | accepted   | Retire the plan-graph audit reference into an ADR and a h... | plans, audit, governance                   | Record audit and eight follow-ups in this ADR and in handoff 27, then delete reference file. revi... |
| 161 | accepted   | Retire the plan-of-plans into an ADR and a handoff           | plans, orchestration, release              | Record plan-of-plans's implemented outcome in this ADR and delete plan file. Keep open child plan... |
| 160 | accepted   | Rename the server to RuleMCP                                 | architecture, naming, release              | Rename the project identity to RuleMCP: the package and binary are `rule-mcp`, the GitHub reposit... |
| 159 | accepted   | Insert a quick-start chapter and shift the handbook numbe... | docs, handbook, process                    | Create docs/07-quick-start.md as shallow entry and shift existing chapters 07-16 to 08-17. engine... |
| 158 | accepted   | Set the decision-cache replay floor to 0.70                  | decision-models, cache, routing            | Adopt symmetric gate instruction, drop queryHash from state and deps/id from candidate descriptio... |
| 157 | accepted   | Keep the third corpus slice and leave the replay off         | decision-models, cache, routing            | Keep third slice for its recall, and leave replay off. next experiment is model's choice or more ... |
| 156 | accepted   | Seed the decision-cache corpus with historical paraphrases   | decision-models, cache, routing            | Adopt 68 historical paraphrase seeds in corpus benchmark. held-out live prompts, negatives, singl... |
| 155 | accepted   | Reject the route-aware candidate filter                      | decision-models, cache, routing            | Reject route-aware candidate filter. Keep BM25 ranker, single batch and replay off. hint and its ... |
| 154 | accepted   | Exclude the multilingual model from the decision-cache gate  | decision-models, cache, routing            | Exclude multilingual model from decision-cache gate. Julia stays on routing decision and on L0/L1... |
| 153 | accepted   | Name the skill and accept paraphrase in the decision-cach... | decision-models, cache, routing            | Describe cached candidate as request/skill and ask model to accept paraphrase when skill and inte... |
| 152 | accepted   | Measure the decision-cache gate with a leave-one-out corpus  | decision-models, cache, routing            | Use leave-one-out corpus for decision-cache measurement. Each group prompt is held-out live query... |
| 151 | accepted   | Rank decision-cache candidates with BM25                     | decision-models, cache, routing            | Adopt BM25 as decision-cache candidate ranker, with existing five-candidate cap, single batch, an... |
| 150 | accepted   | Keep the single-batch decision-cache shortlist               | decision-models, cache, routing            | Revert two-batch variant and keep single five-candidate batch. replay remains off. next experimen... |
| 149 | accepted   | Replay the decision-cache gate only behind a measured thr... | decision-models, cache, routing            | Add opt-in replay behind RULE_MCP_DECISION_CACHE_REPLAY=1, off by default. It runs same determini... |
| 148 | accepted   | Shadow the decision-cache gate before replaying              | decision-models, cache, routing            | Add opt-in L3 gate built from deterministic parts: same-tool, same non-prompt args, fresh and non... |
| 147 | accepted   | Keep BM25 and gate a local decision model as a second opi... | routing, decision-models, architecture     | 1. BM25 remains router. No generative model is in request path and no endpoint but loopback is re... |
| 146 | accepted   | Every plan carries a status line, a dependency graph and ... | plans, convention, format                  | plan file carries, in this order: H1; status line with one of five values (planned, in-progress, ... |
| 145 | accepted   | Retire the rule-platform-agent skill                         | skills, platform, removal                  | Delete skills/rule-platform-agent and every live trace of it: two router rows, three dispatcher r... |
| 144 | accepted   | Retire rule-frontend-vanilla-reactive and rule-frontend-c... | skills, frontend, removal                  | Delete both skills and every live trace: 107 files, the 9 vanilla rules and their tests, the demo... |
| 143 | accepted   | Open a rule-mcp-method area with one skill per methodolog... | skills, method, bmad                       | Open new area rule-mcp-method with router skill rule-mcp-method plus one leaf per framework: rule... |
| 142 | accepted   | Remove the rule-styleguide-patterns cheat sheet              | skills, styleguide, duplication            | Delete skill. Replace its references with owner set: architect and simplicity personas carry six ... |
| 141 | superseded | Choose one SDD framework per repository instead of peer m... | skills, process, bmad                      | Keep rule-process-bmad as single methodology skill. Its body stays structurally as it is for now;... |
| 140 | accepted   | Merge simplicity, English and fingerprint into rule-proce... | skills, process, guardrails                | One skill, rule-process-ai, owns four bodies: SKILL.md keeps lifecycle, scope contract and refere... |
| 139 | accepted   | Never install commit hooks into a machine-wide core.hooks... | git, hooks, governance                     | installer reads `core.hooksPath` with `--local`, so only setting repository itself carries is tre... |
| 138 | accepted   | Merge the TypeScript compiler skill into rule-styleguide-... | skills, typescript, toolchain              | Remove rule-toolchain-typescript and move its content into skills/rule-styleguide-typescript/COMP... |
| 137 | accepted   | Move the README skill from styleguide to process             | skills, process, styleguide                | Rename rule-styleguide-readme to rule-process-readme, change tool to rule_tool_process_readme, mo... |
| 136 | accepted   | Move the validation skill from styleguide to data            | skills, data, styleguide                   | Rename rule-styleguide-validation to rule-data-validation, change tool to rule_tool_data_validati... |
| 135 | accepted   | Rename rule-toolchain-commits to rule-styleguide-git         | skills, styleguide, toolchain              | Rename directory and skill to rule-styleguide-git, change generated tool to rule_tool_styleguide_... |
| 134 | accepted   | Rename rule-toolchain-project to rule-styleguide-configur... | skills, styleguide, toolchain              | Rename directory and skill to rule-styleguide-configuration, change generated tool to rule_tool_s... |
| 133 | accepted   | Give the meta-framework area its first server and client ... | guardrails, meta, frontend                 | Create rule-meta/guardrails with seven rules. Tier A: meta-public-env-secret, meta-server-data-le... |
| 132 | accepted   | Add a shared frontend guardrail family for XSS, lists and... | guardrails, frontend, security             | Create rule-frontend/guardrails with seven rules. Tier A: xss-sink-sanitized, fe-list-key, fe-eff... |
| 131 | accepted   | Extend the data guardrail family with shared and per-engi... | guardrails, data, database                 | Add nine rules split by owner: shared in rule-data (no-select-star, query-limit, query-timeout, d... |
| 130 | accepted   | Give the AI area its first source-cited guardrail family     | guardrails, ai, agents                     | Create rule-ai/guardrails with eight rules split into Tier A (ai-tool-schema, ai-call-timeout, ai... |
| 129 | accepted   | Add a source-cited backend guardrail family and fix the s... | guardrails, backend, security              | Extend patterns of six existing backend rules to framework equivalents, then add twenty-five guar... |
| 128 | accepted   | Extend the devops guardrail family with file-scoped, sour... | guardrails, devops, quality-gate           | Add twenty guardrails across five devops skills, each scoped to its target file name (Dockerfile,... |
| 127 | accepted   | Codify Stage 0 OSS governance, signing, support, and lice... | governance, security, release              | 1. Sign release tags with dedicated Ed25519 GPG key (fingerprint `37D68446F3ADCF1C8C37C07A1557153... |
| 126 | accepted   | Close features only after persisting the final handoff an... | git, handoff, adr                          | Treat close-feature as implicit squash intent. Commit all pending work, closeout ADRs, and final ... |
| 125 | accepted   | First release is v0.1.0, then SemVer from commits            | release, versioning, semver                | 1. first cut is forced: `pnpm release --version 0.1.0` (and matching tag `v0.1.0`). empty `0.2...    |
| 124 | accepted   | Rename rule_tool_plan_docs to rule_tool_impersonation        | tools, personas, naming                    | Rename tool to `rule_tool_impersonation`. module moves to `src/tools/actions/_impersonation.js`. ... |
| 123 | accepted   | An update moves a git-clone install to the newest release... | update, release, install                   | After fetch (now `-p -P`, so withdrawn tag is never read as newest), `releaseState` compares high... |
| 122 | accepted   | This server releases itself with pnpm release, and the pu... | release, versioning, git                   | `scripts/release` plans then applies. plan fetches origin with tags and refuses, all at once, bra... |
| 121 | accepted   | A file is reported on, a task is confirmed                   | hooks, guardrails, permissions             | file is reported on. task is confirmed.                                                              |
| 120 | accepted   | Consolidate the feature ADRs and handoffs into one commit... | git, workflow, docs                        | `rule_tool_git action=squash` consolidates feature's documents before squash, behind same single ... |
| 119 | accepted   | Derive the next version and the changelog from the commit... | release, git, workflow                     | `scripts/build/version/index.mjs --next` derives bump from commits since newest tag using shared ... |
| 118 | accepted   | Close a feature with reset --soft onto the merge base and... | git, workflow, history                     | close runs `git reset --soft <merge-base>` (same deterministic boundary every other consumer read... |
| 117 | accepted   | Normalize history on the merge base and hold every rewrit... | git, workflow, history                     | Linearization runs `git rebase <merge-base>`: replaying feature commits onto fork point drops mer... |
| 116 | accepted   | Make the tool-call host a list so invocation hosts coexist   | architecture, mcp, git                     | `registerCallHost` appends to list. `hostBeforeCall(name)` runs every registered host's `beforeCa... |
| 115 | accepted   | Start the six case-study apps with one port-allocating co... | tooling, case-studies, dev-server          | Add `pnpm case-studies` (scripts/case-studies/index.mjs) as single entry point. script allocates ... |
| 114 | accepted   | The fix tool and command apply the deterministic guardrai... | tools, commands, guardrails                | 1. rule_tool_fix is registered again, through registerActionTools, with new job: apply determinis... |
| 113 | accepted   | The install reconciles the bundled skills when the step i... | installer, skills, commands                | 1. skills uninstall is real CLI action, with --scope and --dry-run, that removes only names insta... |
| 112 | accepted   | Fold the per-operation persona commands into one per role... | commands, personas, prompts                | 1. One prompt, one slash command and one skill per role: rule-persona-`<role>` (57 to 19 on each ... |
| 111 | accepted   | Close out audit ui                                           | docs, closeout, audit                      | Fold record into this ADR and session handoff, then delete source file. full text stays in git hi... |
| 110 | accepted   | Close out review ui                                          | docs, closeout, review                     | Fold record into this ADR and session handoff, then delete source file. full text stays in git hi... |
| 109 | accepted   | Area slash commands are collectors only; leaves route fro... | commands, prompts, areas                   | 1. **Slash and MCP area prompts**: emit only hub collectors (`/rule-area-ai`, `/rule-area-backend... |
| 108 | accepted   | Fold check slash siblings into the parent via keyword intent | commands, guardrails, breaking             | 1. Delete every agent slash `/rule-area-*-check` sibling. No aliases. 2. Keep `/rule-check` as ge... |
| 107 | accepted   | Map tools, slash commands, and skills into one surface       | tools, commands, skills                    | ### Keep                                                                                             |
| 106 | accepted   | Flight is process-area guidance injected on every prompt,... | commands, prompts, telemetry               | 1. Drop `/rule-process-flight` (and any `rule-mcp-flight` leftover) from MCP prompt registry and ... |
| 105 | accepted   | Rename the command surface under process and persona name... | commands, prompts, personas                | Breaking rename of public command/skill/tool surface:                                                |
| 104 | accepted   | Extend the file-size cap to the shipped skill trees          | architecture, quality-gate, file-size      | Add skills/ to size-cap roots. Exempt test files skill trees ship beside their code, since test t... |
| 103 | accepted   | Close out audit security                                     | docs, closeout, audit                      | Fold record into this ADR and session handoff, then delete source file. full text stays in git hi... |
| 102 | accepted   | Close out review security                                    | docs, closeout, review                     | Fold record into this ADR and session handoff, then delete source file. full text stays in git hi... |
| 101 | accepted   | No corepack activation and no engines field in a generate... | guardrails, pnpm, corepack                 | rule-mcp does not support either field. Two guardrails own it: `pkg-no-corepack` for `packageMana... |
| 100 | accepted   | The handoff family gets a generated index, and the root H... | handoff, docs, cli                         | docs/handoff/HANDOFF.md is generated from numbered handoff files by handoff doctor, exactly as do... |
| 099 | accepted   | The design-system persona becomes the UI/UX lead             | personas, ui, review                       | Rename role id `design-system` to `ui` and its title to UI/UX Lead. Widen its lenses from five to... |
| 098 | superseded | Check runs per area, and the general check auto-detects it   | commands, prompts, guardrails              | Remove `/rule-mcp-adr` and `/rule-process-check` from MCP prompt registry. Give agent command sur... |
| 097 | accepted   | opencode gets a dedicated installer writing its own confi... | installer, cli, opencode                   | opencode gets dedicated installer, like Pi: `upsertOpencode`/`removeOpencode` in JSON writers tra... |
| 096 | accepted   | The handoff document closes with the resume prompt           | handoff, handon, prompts                   | Every handoff document ends with `Resume Prompt` section holding fenced `prompt` block: message n... |
| 095 | accepted   | Every handoff mode sweeps completed working papers, and c... | docs, closeout, handoff                    | Both handoff modes and handon archive completed working papers by default, in src/tools/handoff/_... |
| 094 | accepted   | Reinstall is one shell script behind three entry points      | cli, installer, devx                       | `scripts/reinstall.sh` owns sequence and runs from checkout it lives in; it refuses directory wit... |
| 093 | accepted   | Accept a comma-separated agent list in agent-commands        | cli, installer, agent-commands             | `resolveCommandTargets` now parses `options.agent` as comma-separated list (arrays work too) and ... |
| 092 | accepted   | The TokenSave integration closes out: the adapter and its... | tokensave, architecture, closeout          | Fold plan record into this ADR, name it in session handoff, and delete source file; full text sta... |
| 091 | accepted   | Close out plan develop-consolidation                         | docs, closeout, plan                       | Fold record into this ADR and session handoff, then delete source file. full text stays in git hi... |
| 090 | accepted   | develop merges into main by area, and stays as an integra... | process, git, merge                        | One merge commit, resolved by area rather than by hunk, followed by reconciliation commits. OSS, ... |
| 089 | superseded | The release target is v0.1.0-beta, and the version toolin... | release, versioning, changelog             | version is 0.1.0-beta in package.json, server.json, both packaging manifests and newest CHANGELOG... |
| 088 | accepted   | TokenSave is the primary code graph, JavaScript is the fa... | tokensave, architecture, adapter           | Add src/core/tokensave/ with three modules and barrel. probe.js detects .tokensave/tokensave.db, ... |
| 087 | accepted   | Close out the install and uninstall rework plan              | docs, closeout, plan                       | Fold record into this ADR and session handoff, then delete source file. full text stays in git hi... |
| 086 | accepted   | Rename the compression subsystem and apply it to every mo... | compression, tokens, rename                | Rename code, comments and configuration to neutral compression names: `_caveman*.js` becomes `_co... |
| 085 | accepted   | Add an Open Source Steward persona for governance, contri... | personas, open-source, governance          | Add `personas/oss.md` as active persona named `Open Source Steward` with id `oss`. Its skills cov... |
| 084 | accepted   | Surface selection amends the install stack freeze with an... | install, wizard, architecture              | Amend ADR 073 narrowly: the installer writes one grammar string (RULE_MCP_SURFACE) and the loader... |
| 083 | accepted   | Install/uninstall rework keeps current stack, steps and c... | install, wizard, architecture              | install/uninstall rework changes wizard steps and contents only (order, copy, offered choices, va... |
| 082 | accepted   | The setup wizard is the installer, and it asks which comm... | installer, cli, wizard                     | wizard is installer. `src/cli/setup/` holds whole flow - preflight, agents, mode, optional steps,... |
| 081 | accepted   | Skills own their guardrails, and three layers resolve bot... | architecture, skills, guardrails           | skill owns rules that judge its subject. Guardrails move into skills/`<name>`/guardrails/*.js as ... |
| 080 | accepted   | A persona topic is the binding scope of the run              | personas, prompts, review                  | The topic becomes the binding scope everywhere the template speaks: the action line names the sco... |
| 079 | superseded | Session close archives completed audits, reviews and plans   | process, handoff, docs                     | In close-session mode only, rule_tool_process_handoff folds each completed doc into one Nygard AD... |
| 078 | accepted   | Documentation site is hand-written static HTML from docs     | docs, site                                 | documentation site is hand-written: small Node generator in scripts/docs-site/ renders docs/ Mark... |
| 077 | superseded | Reset the project version to 0.1.0, first release will be... | release, versioning                        | Reset project version to 0.1.0 in package.json, server.json (both version fields), CHANGELOG rele... |
| 076 | accepted   | Keep the name with a written posture, no npm placeholder yet | naming, legal                              | Keep rule-mcp name with written trademark posture (TRADEMARK.md) instead of filing. No npm placeh... |
| 075 | accepted   | Governance is an explicit BDFL with a path to co-maintainers | governance, community                      | Governance is explicit BDFL (pixu1980) with documented path to co-maintainers. Disputes escalate ... |
| 074 | accepted   | Release artifacts are GitHub tarballs, not registry packages | registry, release                          | Release artifacts are signed GitHub Release tarballs, not registry packages: pipeline packs tarba... |
| 073 | accepted   | MCP registry identity is the GitHub owner, not a claimed ... | registry, release                          | server.json name is io.github.pixu1980/rule, derived from repository.url. Registry publication it... |
| 072 | superseded | One installer, a Node wizard with shell bootstraps           | installer, cli, tui                        | One implementation, in Node, behind one command.                                                     |
| 071 | superseded | Add the OSS Architect review persona                         | persona, oss, open-source                  | Add OSS Architect persona (id: oss) as src/roles/oss.md, status active, layer process, 25 years, ... |
| 070 | accepted   | Compress agent command files at write time                   | token-efficiency, compression, installer   | Compress the body of every agent command file at write time: renderAgentCommandFiles() applies th... |
| 069 | accepted   | Compress every server->model list surface (prompts/list, ... | token-efficiency, compression, mcp-surface | Compress the prose fields of all three list surfaces at the protocol boundary only: prompts/list ... |
| 068 | accepted   | Coverage wave five raises the branch floor to 91             | testing, coverage, ci                      | Cover three biggest clusters that are not platform-locked and raise floor to measured integer. ge... |
| 067 | accepted   | Meta-frameworks get their own namespace and a narrow disp... | skills, taxonomy, routing                  | Rename four skills to rule-meta-astro, next, nuxt and remix, rename occupying prompt to rule-area... |
| 066 | accepted   | The CLI entry point loads no command handler it has not b... | cli, startup, performance                  | Keep command and option declarations static, and load handlers inside their actions. declarations... |
| 065 | accepted   | Compression has four levels and no LLM in the output path    | compression, tokens, determinism           | Port deterministic half and refuse LLM half. Four levels (off, lite, full, ultra) select data tab... |
| 064 | accepted   | The installer asks before copying bundled skills to the c... | installer, skills, devx                    | Add skills step to both installers that asks before copying. install.sh gains Phase 6c "Bundled S... |
| 063 | accepted   | The census generates eight numbered documents and three f... | docs, census, generator                    | `docs/08-skills.md` through `docs/15-resources.md` are whole generated files, one inventory topic... |
| 062 | accepted   | Installer mode step replaces the agent picker instead of ... | installer, tui, devx                       | Bring bash to parity with PowerShell: on entering step 2, draw_mode_panel retitles the banner to ... |
| 061 | accepted   | Coverage wave four holds the floor at 90 and fixes the da... | testing, coverage, ci                      | Hold BRANCH_FLOOR at 90: the local measure (90.74) is below 91, so a raise would gate above what ... |
| 060 | accepted   | src shared for every shareable helper                        |                                            | All cross-cutting helpers with more than one caller live in `src/shared/` with barrel (`index.js`... |
| 059 | accepted   | co locate every test with its module                         |                                            | Move every unit and integration suite from `tests/<area>/...` into `src/<area                        | <module>>/**tests**... |
| 058 | accepted   | Remove externally derived skills from the served knowledg... | skills, knowledge-base, attribution        | Remove all externally derived content from served knowledge base. Permanently deleted 8 skills: r... |
| 057 | accepted   | Coverage floor raised to 90                                  | testing, coverage, ci                      | Raise BRANCH_FLOOR from 89 to 90 in scripts/reports/coverage/_threshold.data.mjs. Ratchet mechani... |
| 056 | accepted   | Coverage floor raised to 89 toward the 95 endpoint           | testing, coverage, ci                      | Raise BRANCH_FLOOR in scripts/reports/coverage/_threshold.data.mjs from 87 to 89. ratchet mechani... |
| 055 | accepted   | Coverage floor raised to 87; 95 remains the ratchet endpoint | testing, coverage, ci                      | Raise BRANCH_FLOOR in scripts/reports/coverage/_threshold.data.mjs from 83 to 87. gate and ratche... |
| 054 | accepted   | Glob suite runner, co-located tests, and a branch-coverag... | testing, ci, coverage                      | Four pieces. (1) `scripts/ci/run-tests/index.mjs` resolves suite from glob patterns in `_suites.d... |
| 053 | accepted   | One global shim, and hermetic PNPM_HOME in script tests      | installer, cli, shim                       | Three layers. (1) Every test that spawns shell scripts sets `env.PNPM_HOME` to a sandbox director... |
| 052 | accepted   | Plans carry nested sub-steps and an exhaustiveness mandate   | documentation, personas, plans             | finding passed to `rule_tool_plan_docs` may carry `steps` array; renderer nests each entry as ` ...  |
| 051 | accepted   | Persona plans are checklists with marks that survive the ... | documentation, personas, plans             | The plan renderer emits a checklist instead of a table: one `- [ ] **Step N - <finding-id> (<sev`... |
| 050 | accepted   | One file per rule with underscore-barrel folders and a si... | architecture, refactor, structure          | Split rule catalogs one file per rule under family folders (framework/js, framework/vanilla, qual... |
| 049 | accepted   | Reorganize scripts, src and tests with 150-line code spli... | architecture, refactor, testing            | Reorganize scripts/, src/ and test/ (renamed to tests/) into thematic subfolders by feature; appl... |
| 048 | accepted   | Drop the VS Code extension and its installers                | vscode, extension, installer               | Delete extensions/ (vscode-rule-mcp source + rule-mcp-vanilla-reactive.vsix). Remove five extensi... |
| 047 | accepted   | Restructure the command surface: /rule router, rule-area-... | commands, prompts, surface                 | Restructure the command surface: router rule-mcp -> rule-mcp; area prompts become rule-area-_; de... |
| 046 | accepted   | Split review personas into per-operation commands (plan/a... | personas, commands, prompts                | Give each active role three slash commands - `rule-persona-<role>-plan`, `rule-persona-<role>-au`... |
| 045 | accepted   | Gateway as the single entrypoint with server-side receipt... | gateway, guardrails, determinism           | Gateway is single server-side orchestrating entrypoint for every implementation flow; it issues b... |
| 044 | accepted   | Pre-packaged MCP prompt registry (26 prompts, strict sche... | prompts, registry, tdd                     | Adopt 26-prompt pre-packaged registry in src/prompts/index.js with strict argument schemas, tool-... |
| 043 | accepted   | Token-efficiency pipeline (caveman aggressive + tokensave... | token-efficiency, caveman, tokensave       | 1. **Decoration lives at MCP boundary** (`src/server.js` CallToolRequestSchema handler), not i...    |
| 042 | accepted   | Round-2 hardening - cycles, daemon/commands split, diagno... | refactor, cycles, daemon                   | 1. **Break init cycles**: `getSkillMetadata` moved into skill store (`tools/router.js`) with f...    |
| 041 | accepted   | Split the hotspot modules (guardrails + installer)           | refactor, maintainability, guardrails      | 1. **Guardrails**: each family moves to `src/core/guardrails/`, `shared.js`, `file-tree.js`, `...    |
| 040 | accepted   | v1.0.0 release and the docs-accuracy guard                   | release, docs, accuracy                    | 1. Add `test/docs-accuracy.test.mjs`: it computes runtime surface (`listTools`/`listResources`/`l... |
| 039 | accepted   | rule-mcp-architect splits into a standalone web app repo ... | architect, split, repo                     | Split architect product out of rule-mcp:                                                             |
| 038 | accepted   | Installer self-heals its global shim, surfaces failures, ... | installer, cli, cross-platform             | 1. **Verify before trust.** `shim_works()` (bash) / `Test-RuleMCPCli` (PS) run `rule-mcp --ver...    |
| 037 | accepted   | Migrate repo tooling to ESLint 10 flat config with eslint... | eslint, toolchain, unicorn                 | Migrate repo to ESLint 10.8 flat config (eslint.config.mjs: @eslint/js + eslint-plugin-unicorn re... |
| 036 | accepted   | Adopt eslint-plugin-unicorn for JS/TS quality                | eslint, toolchain, unicorn                 | Update rule-toolchain-eslint to ESLint 10 flat config + eslint-plugin-unicorn (preset and high-va... |
| 035 | accepted   | Strengthen TypeScript discipline for large codebases         | typescript, toolchain, strict              | Update rule-toolchain-typescript with exactOptionalPropertyTypes, verbatimModuleSyntax, explicit ... |
| 034 | accepted   | Strengthen database relational constraint skills             | database, sql, postgresql                  | Integrate these rules into rule-data-sql, rule-data-postgresql, and rule-data-mysql skills, keepi... |
| 033 | accepted   | Lossless installer: preserve toolPrefix and normalize rul... | installer, idempotency, toolPrefix         | upsertJsonServer/upsertVscode merge existing entry with new config, preserving user keys (toolPre... |
| 032 | accepted   | Per-invocation self-update with temporal throttle and fir... | self-update, mcp-server, operational       | The check fires on every tool invocation but the actual git fetch is throttled: at most every RUL... |
| 031 | superseded | Fix VS Code extension and derivatives install/uninstall      | vscode, extension, installer               | Add `installVscodeExtension` and `uninstallVscodeExtension` functions in install.js that install/... |
| 030 | proposed   | native claude skills integration                             |                                            | installNativeSkills() now copies skills to ~/.claude/skills/`<name>`/ with Claude-compatible YARD... |
| 029 | proposed   | documentation and see also in skills                         |                                            | Added ## See also section with links to related skills in all missing skills.                        |
| 028 | proposed   | lossless idempotent installer                                |                                            | parseJson() now returns null on error, not {}. JSON file writes use atomicWrite with preventive b... |
| 027 | proposed   | sandbox timeout with abortcontroller                         |                                            | withTimeout() now uses AbortController to cancel ongoing operation when timeout fires.               |
| 026 | proposed   | sse server with bearer auth                                  |                                            | SSE server generates bearer token at startup, needs Authorization: Bearer on /sse and /message, C... |
| 025 | accepted   | Registry-driven clean slash commands for every agent and IDE | architecture, cli, agents                  | Add `src/core/agent-command-targets.js` as the **single registry** of clean-command targets. One ... |
| 024 | accepted   | The tool surface is ./skills and nothing else                | architecture                               | bundled `skills/` directory is single source of truth for tool surface.                              |
| 023 | accepted   | Pin the self-update remote and drop root in the container    | architecture                               | Verify update source before any network or merge operation. normalizeRemoteUrl() reduces remote t... |
| 022 | accepted   | Interview servers enforce same-origin and own their proce... | architecture                               | Add skills/rule-architect/http-guard.mjs - shared, pure checkLocalRequest()/denyForeignRequest() ... |
| 021 | accepted   | Bind write authorization to destinations, not just content   | architecture                               | Split write authorization into validated root, validated destination, and path-bound receipt. res... |
| 020 | accepted   | Clean /rule-mcp-* commands via user commands + prompt sup... | commands, claude, mcp                      | 1. Do NOT ship Claude plugin. 2) Generate clean command set from MCP prompt registry as single so... |
| 019 | accepted   | Add rule-toolchain-commits skill for atomic conventional ... | taxonomy, skills, routing                  | Add dedicated skill `rule-toolchain-commits` (tool `rule_tool_toolchain_commits`) in rule-toolcha... |
| 018 | accepted   | Rename rule-mcp-agents to rule-ai-agents and add rule-ai ... | taxonomy, skills, routing                  | Rename `rule-mcp-agents` to `rule-ai-agents` (tool becomes `rule_tool_ai_agents`) and add new `ru... |
| 017 | accepted   | Skill routing: pnpm package manager workspace monorepo setup | tool, auto-log, routing                    | Use `rule-toolchain-pnpm` for this task.                                                             |
| 016 | accepted   | Skill routing: Parcel bundler zero config build tool         | tool, auto-log, routing                    | Use `rule-toolchain-parcel` for this task.                                                           |
| 015 | accepted   | Skill routing: Husky git hooks pre-commit lint-staged com... | tool, auto-log, routing                    | Use `rule-toolchain-husky` for this task.                                                            |
| 014 | accepted   | Skill routing: Turborepo monorepo pipeline caching parall... | tool, auto-log, routing                    | Use `rule-toolchain-turborepo` for this task.                                                        |
| 013 | accepted   | Skill routing: ESLint flat config for TypeScript React pr... | tool, auto-log, routing                    | Use `rule-toolchain-eslint` for this task.                                                           |
| 012 | accepted   | Skill routing: TypeScript tsconfig strict mode configuration | tool, auto-log, routing                    | Use `rule-toolchain-typescript` for this task.                                                       |
| 011 | accepted   | use a persistent local bearer token for daemon transport     | architecture, security, mcp                | Store one 256-bit token at ~/.rule-mcp/state/sse-token with owner-only permissions. Daemon/SSE an... |
| 010 | accepted   | fail closed mcp enforcement and reusable agent commands      | architecture, security, mcp                | Wrap every MCP handler with mandatory preprocessing and postprocessing. Reject unsafe input and m... |
| 009 | accepted   | Database Skills                                              | skills, database, sql                      | Create four database skills spanning relational and document databases:                              |
| 008 | accepted   | Forms per Framework - Merger & Distribution                  | architecture, forms, frontend              | ### 1. Merge React forms into `rule-frontend-react`                                                  |
| 007 | accepted   | Toolchain Skill Isolation (Vite)                             | skills, toolchain, vite                    | Extract all Vite-related content from `rule-mcp-scaffold-frontend-react-vite` into new `rule-tool... |
| 006 | Accepted   | file based skill loading over database                       |                                            | Use **file-based skill loading** with in-memory LRU cache.                                           |
| 005 | accepted   | Backend Framework Skills                                     | skills, backend, frameworks                | Add four backend framework skills covering major Node.js HTTP framework ecosystems:                  |
| 004 | accepted   | Scaffold Skill Consolidation                                 | infrastructure, skills, scaffolding        | ### 1. Rename and absorb `scaffold-backend-node` -> `backend-node`                                   |
| 003 | Accepted   | official mcp sdk over hand rolled protocol                   |                                            | Replace hand-rolled protocol with `@modelcontextprotocol/sdk` v1.29.0.                               |
| 002 | Accepted   | vanilla js over typescript                                   |                                            | Use **Vanilla JavaScript (ESM)** throughout.                                                         |
| 001 | accepted   | Thematic Skill Taxonomy Rename                               | infrastructure, naming, taxonomy           | Adopt prefix-based thematic taxonomy with following categories:                                      |

### Working Tree Changes (uncommitted)

Changed 23 file(s):

- `docs/18-personas.md`
- `docs/21-surface-map.md`
- `docs/adr/030-native-claude-skills-integration.md`
- `docs/adr/ADR.md`
- `docs/plans/_intercom-sidecar.md`
- `docs/plans/_package-manager-distribution.md`
- `docs/plans/plan-of-plans.md`
- `packages/mcp/cli/_register-session.js`
- `packages/mcp/cli/setup/_plan-install.js`
- `packages/mcp/cli/setup/_plan-uninstall.js`
- `packages/mcp/cli/setup/_scan-skills.js`
- `packages/mcp/cli/setup/_task-extras.js`
- `packages/mcp/cli/setup/_task-remove.js`
- `.../cli/skills-install/__tests__/_native.test.mjs`
- `packages/mcp/cli/skills-install/_commands.js`
- `packages/mcp/cli/skills-install/_native.js`
- `packages/mcp/cli/skills-install/_uninstall.js`
- `packages/mcp/cli/skills-install/index.js`
- `pnpm-lock.yaml`
- `pnpm-workspace.yaml`
- `scripts/__tests__/fixtures/census.json`
- `scripts/reports/census/_sections-quality.mjs`
- `skills/rule/SKILL.md`

### Semantic Changes (TokenSave)

- Changed files: 23
- Modified symbols: 310
- Impacted symbols: 99
- Affected tests: 20
- History for `registerAdrCommand`:
  - 3ffac21 feat(resume): name next plan step in injected block

### Decisions on record (TokenSave)

- Retire bundler family plan into toolchain record - Retire plan into this ADR and delete source file. shared contract lives in rule-toolchain skill and its plan; vite, rspack and parcel keep inher...
- rewriter reads text only, placeholder is not literal, and CI gate runs before push - Five rules, each with gate. (1) House prose is ASCII: skills/rule-process-ai/references/fingerprint.md stays table of banned characters, and it keeps the...
- Every commit, merge and rewrite syncs tokensave graph, and hook never costs commit - Three hooks move with tree: post-commit, post-merge and post-rewrite. Each carries one `tokensave_sync()` function whose three guard lines - the.tokensave...
- release path is proven by running its steps locally, and tag stays only runner-level proof - release path is proven in two layers, and neither publishes anything: build and verify steps are executed locally on real tree (audit gate, pnpm bui...
- cooldown exclusion names release tree resolves, and its publish date is expiry - entry in minimumReleaseAgeExclude is legitimate only while lockfile resolves exactly that version, and each such line carries publish date and ag...
- coverage gate names its files and remediation is pin, not lower floor - coverage step reports twice: text-summary and text, so red gate names files it counted. floor stays at 92% and gap is closed with tests. Three...
- Signal dev server only against record it can prove - start records what it launched in runtime state directory: port, pid, command line, working directory and start time. stop signals a...
- Ship help guard only to hosts that cannot answer help themselves - guard travels with per-target flag. Command targets declare `helpGuard`: `block` for host that relies on model, `none` for host that answers help...

### Tests Reached by These Changes (TokenSave)

- `.../cli/skills-install/__tests__/_native.test.mjs`
- `packages/mcp/cli/__tests__/_guard-bootstrap.test.mjs`
- `packages/mcp/cli/__tests__/_help-parity.test.mjs`
- `packages/mcp/cli/__tests__/_registrars-wired.test.mjs`
- `packages/mcp/cli/commands/__tests__/_targets.test.mjs`
- `packages/mcp/cli/completions/__tests__/_completions.test.mjs`
- `packages/mcp/cli/setup/__tests__/_command-sync-args.test.mjs`
- `packages/mcp/cli/setup/__tests__/_commands-selection.test.mjs`
- `packages/mcp/cli/setup/__tests__/_entry-features.test.mjs`
- `packages/mcp/cli/setup/__tests__/_entry-scope.test.mjs`
- `packages/mcp/cli/setup/__tests__/_entry-surface.test.mjs`
- `packages/mcp/cli/setup/__tests__/_launcher-uninstall.test.mjs`
- `packages/mcp/cli/setup/__tests__/_mount-options.test.mjs`
- `packages/mcp/cli/setup/__tests__/_plan-agents.test.mjs`
- `packages/mcp/cli/setup/__tests__/_plan-modes.test.mjs`
- `packages/mcp/cli/setup/__tests__/_plan.test.mjs`
- ... and 16 more

### Recent Commits

```
28735c9a chore(changelog): refresh (10 hours ago)
a7ff9ecd feat(sidecar): drive the plan one workstream at a time and stop at the human gate (10 hours ago)
3e59aa22 chore(changelog): refresh (5 days ago)
f71bfe59 fix(intercom): expire stale stop records and record adapter refusals (5 days ago)
1aaaf008 chore(changelog): refresh (5 days ago)
9c5838c9 docs(plans): record the group D release (5 days ago)
0760d845 chore(release): v0.6.0 (5 days ago)
ff629372 chore(changelog): refresh (5 days ago)
dbf9848d feat(intercom): finish the channel evidence sweep and sidecar contract (5 days ago)
11ac53d2 chore(changelog): refresh (5 days ago)
852b6e3e docs(plans): record group C release and pin manifests (5 days ago)
7218ecf4 chore(release): v0.5.1 (5 days ago)
b8649cfd chore(changelog): refresh (5 days ago)
71d9c7a0 fix(distribution): render when the template URL already matches the release (5 days ago)
cd8ac4d4 chore(release): v0.5.0 (5 days ago)
b2c8e6b5 chore(changelog): refresh (5 days ago)
5
```

### Documentation Status

**Roadmaps:**

- `docs/adr/046-split-review-personas-into-per-operation-commands-plan-audit-review.md` (2623B, last modified: 2026-11-06)
- `docs/adr/051-persona-plans-are-checklists-with-marks-that-survive-the-sync.md` (1978B, last modified: 2026-11-06)
- `docs/adr/052-plans-carry-nested-sub-steps-and-an-exhaustiveness-mandate.md` (1976B, last modified: 2026-11-06)
- `docs/adr/079-session-close-archives-completed-audits-reviews-and-plans.md` (2136B, last modified: 2026-11-06)
- `docs/adr/087-close-out-the-install-and-uninstall-rework-plan.md` (786B, last modified: 2026-11-06)
- `docs/adr/091-close-out-plan-develop-consolidation.md` (1957B, last modified: 2026-11-06)
- `docs/adr/124-rename-rule-mcp-tool-plan-docs-to-rule-mcp-tool-impersonation.md` (1074B, last modified: 2026-11-06)
- `docs/adr/146-every-plan-carries-a-status-line-a-dependency-graph-and-checkbox-steps.md` (3575B, last modified: 2026-11-06)
- `docs/adr/161-retire-the-plan-of-plans-into-an-adr-and-a-handoff.md` (2137B, last modified: 2026-11-06)
- `docs/adr/162-retire-the-plan-graph-audit-reference-into-an-adr-and-a-handoff.md` (1758B, last modified: 2026-11-06)
- `docs/adr/163-retire-closed-plans-into-adrs-and-one-handoff.md` (2146B, last modified: 2026-11-06)
- `docs/adr/166-orchestrate-the-plan-catalog-with-a-staged-dependency-graph.md` (3311B, last modified: 2026-11-06)
- `docs/adr/172-retire-the-cross-branch-plan-graph-and-orchestrate-from-rel-v0-1-0.md` (2871B, last modified: 2026-11-06)
- `docs/adr/189-close-out-plan-installer-scope-adr-policy-features.md` (5478B, last modified: 2026-11-06)
- `docs/adr/190-close-out-plan-export.md` (603B, last modified: 2026-11-06)
- `docs/adr/191-close-out-plan-mcp-host-integration-depth.md` (737B, last modified: 2026-11-06)
- `docs/adr/192-close-out-plan-stable-launcher-outside-the-checkout.md` (738B, last modified: 2026-11-06)
- `docs/adr/195-close-out-plan-asd-ste100.md` (619B, last modified: 2026-11-06)
- `docs/adr/196-close-out-plan-scripts-mcp-layout.md` (702B, last modified: 2026-11-06)
- `docs/adr/197-close-out-plan-rule-mcp-process-cargo-release.md` (5714B, last modified: 2026-11-06)
- `docs/adr/198-close-out-plan-rule-mcp-process-npm-release.md` (5308B, last modified: 2026-11-06)
- `docs/adr/199-close-out-plan-rule-mcp-process-uv-release.md` (6244B, last modified: 2026-11-06)
- `docs/adr/200-close-out-plan-decision-models.md` (3311B, last modified: 2026-11-06)
- `docs/adr/201-close-out-plan-rule-mcp-process-ai.md` (3164B, last modified: 2026-11-06)
- `docs/adr/202-close-out-plan-rule-mcp-process-adr.md` (3169B, last modified: 2026-11-06)
- `docs/adr/203-close-out-plan-secrets-guardrails.md` (1614B, last modified: 2026-11-06)
- `docs/adr/204-close-out-plan-plan-of-plans-reference.md` (12727B, last modified: 2026-12-06)
- `docs/adr/207-close-out-plan-installer-global-link-and-launcher-deploy.md` (4642B, last modified: 2026-12-05)
- `docs/adr/208-close-out-plan-oss-readiness-and-repo-health.md` (17104B, last modified: 2026-11-06)
- `docs/adr/209-close-out-plan-tool-and-skill-surface-audit.md` (28055B, last modified: 2026-11-06)
- `docs/adr/235-handoff-proposes-only-the-plan-cascade-and-every-plan-carries-workstreams-checkb.md` (2613B, last modified: 2026-11-06)
- `docs/adr/237-retire-area-guardrail-plans-after-assigning-every-retained-rule.md` (1477B, last modified: 2026-11-06)
- `docs/adr/242-close-out-plan-pi-integration-and-debt.md` (4455B, last modified: 2026-12-05)
- `docs/adr/243-close-out-plan-publication-cutover.md` (22675B, last modified: 2026-11-06)
- `docs/adr/248-close-out-plan-install-surface-depth-skills.md` (4008B, last modified: 2026-11-10)
- `docs/adr/252-close-out-plan-prompt-corpus-engineering.md` (5492B, last modified: 2026-11-25)
- `docs/adr/268-close-out-plan-team-setup-interview.md` (4075B, last modified: 2026-12-14)
- `docs/adr/269-retire-the-bundler-family-plan-into-the-toolchain-record.md` (1568B, last modified: 2026-12-15)
- `docs/adr/272-close-out-plan-github-backlog.md` (2677B, last modified: 2026-12-16)
- `docs/adr/273-close-out-plan-dependency-sweep-closeout.md` (1795B, last modified: 2026-12-16)
- `docs/adr/275-close-out-plan-uninstall-completeness.md` (2105B, last modified: 2026-12-16)
- `docs/adr/281-close-out-plan-intercom-sidecar.md` (12538B, last modified: 2026-12-21)
- `docs/adr/282-close-out-plan-package-manager-distribution.md` (10777B, last modified: 2026-12-21)
- `docs/handoff/01-performance-plan-execution.md` (8620B, last modified: 2026-11-06)
- `docs/handoff/02-oss-audit-and-remediation-plan.md` (8279B, last modified: 2026-11-06)
- `docs/handoff/03-roadmap-execution-oss-phases-1-5.md` (8241B, last modified: 2026-11-06)
- `docs/handoff/07-landing-develop-on-main-and-closing-the-finished-plans.md` (5743B, last modified: 2026-11-06)
- `docs/handoff/19-ui-plan-fixes-and-docs-site-refactor-commit.md` (8144B, last modified: 2026-11-06)
- `docs/handoff/24-export-session-distill-plan.md` (3554B, last modified: 2026-12-05)
- `docs/handoff/27-plans-retirement-index-of-all-plans.md` (1875B, last modified: 2026-11-06)
- `docs/handoff/30-host-plan-six-phases.md` (5800B, last modified: 2026-12-05)
- `docs/handoff/36-port-plan-closed-launcher-copy-shipped.md` (7561B, last modified: 2026-11-06)
- `docs/handoff/37-plan-of-plans-underscore-index-and-workstreams.md` (2905B, last modified: 2026-12-05)
- `docs/handoff/39-asd-ste100-plan-registered.md` (2358B, last modified: 2026-12-05)
- `docs/handoff/41-scripts-layout-plan-home-ready.md` (4146B, last modified: 2026-12-05)
- `docs/handoff/43-plan-closeout-automation.md` (3948B, last modified: 2026-12-05)
- `docs/handoff/44-plan-audit-and-process-ai-21-of-23.md` (4278B, last modified: 2026-12-05)
- `docs/handoff/48-pi-integration-plan-and-cascade.md` (2376B, last modified: 2026-11-06)
- `docs/handoff/51-guardrail-plan-retirement-and-closeout.md` (4794B, last modified: 2026-11-06)
- `docs/handoff/55-numbering-fixed-corpus-compacted-and-plans-closed.md` (4693B, last modified: 2026-11-06)
- `docs/plans/plan-of-plans.md` (29091B, last modified: 2026-12-21)
- `docs/reviews/plan-graph.md` (15479B, last modified: 2026-11-06)
- `docs/sidecar/release-plan-0.3.0.md` (6945B, last modified: 2026-12-15)
- `docs/handoff/plans/plan-of-plans-reference.md` (2110B, last modified: 2026-12-06)
- `docs/plans/skills/_skills-plan.md` (38683B, last modified: 2026-12-15)

**Changelogs:**

- `docs/adr/117-normalize-history-on-the-merge-base-and-hold-every-rewrite-to-a-tree-invariant.md` (2334B, last modified: 2026-11-06)
- `docs/adr/119-derive-the-next-version-and-the-changelog-from-the-commit-rule.md` (2142B, last modified: 2026-11-06)
- `docs/adr/205-main-is-the-only-branch-after-one-final-history-rewrite.md` (1981B, last modified: 2026-11-06)
- `docs/plans/skills/process/_rule-mcp-process-changelog.md` (18409B, last modified: 2026-12-05)

**Key documents:**

- `docs/17-cli.md` (38915B, 2026-12-21)
- `docs/18-personas.md` (43853B, 2026-12-21)
- `docs/21-surface-map.md` (37344B, 2026-12-21)
- `docs/adr/030-native-claude-skills-integration.md` (761B, 2026-12-21)
- `docs/adr/280-the-skill-sweep-follows-the-agent-selection.md` (2161B, 2026-12-21)
- `docs/adr/ADR.md` (375708B, 2026-12-21)
- `docs/handoff/plans/intercom-sidecar.md` (6975B, 2026-12-21)
- `docs/handoff/plans/package-manager-distribution.md` (9260B, 2026-12-21)
- `docs/04-install.md` (12402B, 2026-12-16)
- `docs/08-release.md` (4786B, 2026-12-16)

### Plan graph

- ready: 71 (intercom-adapters, oss, privacy, rule-ai-agent-architecture, rule-ai-context-engineering, ...)
- blocked: 13
- unknown edges: 0
- cycles: 0

### Next

- Reinstall the agent commands so `.cursor/commands/rule-sidecar.md` carries step 8 and 9 (`node bin/rule-mcp.js setup`, owner action).
- `_intercom-adapters.md` WS4-T1 and WS14-T1 open: four live pairs need the owner.
- `_intercom-team.md` portability gates and WS14 release open.
- The in-flight skill sweep (`packages/mcp/cli/**`, ADR 280) is still uncommitted.

### Resume Prompt

This file is `docs/handoff/67-sidecar-orchestration-and-plan-closeout.md`. It covers `28735c9a..5e555d0b` on `main`.

```prompt
Resume work on rule-mcp-workspace from `docs/handoff/67-sidecar-orchestration-and-plan-closeout.md`.
Run `rule_tool_handon` first: it checks which claims in this handoff still hold before any of them is trusted.

The sidecar command now commands the peer: `packages/mcp/core/agents/commands/_bodies-sidecar.js` step 8 and
step 9 drive one workstream at a time and stop at the human gate. Plans `_intercom-sidecar` and
`_package-manager-distribution` are retired into ADR 281 and ADR 282; read those two ADRs, not the plan files.

First step: reinstall the agent commands so `.cursor/commands/rule-sidecar.md` carries the new body:
  node bin/rule-mcp.js setup
Then pick the next open step with `rule_tool_next` and run it one workstream at a time.
What is left in the intercom plans: `_intercom-adapters.md` WS4-T1 and WS14-T1, and the four live pairs that
need the owner (Codex, OpenCode, Copilot, pi runtime). `_intercom-team.md` keeps its portability gates open.

Every commit is `type(scope): subject`; the commit-msg hook rejects a scope-less message. Never push.
Writing: STE100~80. Short sentences, active voice, one idea per sentence, same word for the same thing.
```
