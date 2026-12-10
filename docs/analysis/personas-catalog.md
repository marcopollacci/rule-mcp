# Personas: the market, the catalog, the reduction ladder

Status: `draft for review`.
Written 2026-12-07 on branch `feat/intercom`.
Audience: the owner and any coding agent deciding which review roles this repository ships. Every claim names the file or the command it was read from.

## 1. What this document answers

Four questions, in order.

1. Which engineering roles does the market use to stand a project up from scratch?
2. Which of them does this catalog carry, and which are missing?
3. How few roles can carry every specialization?
4. What does each reduction step cost, and where is the floor?

Measured on this branch, the short answer is this. Sixteen roles carry 162 lenses, and no specialization was dropped. The eleven files that lost their identity were deleted once their lenses, evidence skills and aliases had moved, and `git status` lists each deletion.

## 2. The market, and what a taxonomy is worth

Field evidence comes from one public taxonomy: the GitLab job description library for engineering, fetched 2026-12-07. That is one company's structure, not a law. This document uses it for names, not for numbers.

GitLab's engineering list covers backend, cloud native, database, security, vulnerability research, test, support and program management. It also links engineering management, the fellow track, and the product and design families.

Any taxonomy leaves two things unanswered. First, which of those roles makes a review lens rather than an organizational box. Second, which ones a repository with one owner can actually use. A support engineer reviews no codebase. A fellow and a staff engineer own the same axis.

## 3. Family to role, one line each

- **Backend engineer and database** map to `backend` and `data`.
- **Frontend engineer** maps to `frontend`.
- **Cloud native and SRE** map to `devops`.
- **Security, identity, privacy and vulnerability research** map to `security`.
- **Test and SDET** map to `qa` and `reviewer`.
- **Performance** maps to `qa`.
- **Program management, engineering management and integration** map to `team-lead`.
- **Fellow and staff IC** map to `simplicity`.
- **Product management** maps to `product`.
- **Product design, UX and accessibility** map to `design`.
- **Technical writing** maps to `docs`.
- **Localization** maps to `i18n`.
- **Open source, license and supply chain** map to `oss`.
- **Developer experience and toolchain** map to `devops`.
- **AI engineering** maps to `ai`.
- **Architecture, across tiers** maps to `architect`.
- **Mobile** is a lens in `design`, and no skill backs it.
- **Support engineering** is out of scope. It reviews no code.

Two lines are honest gaps. Mobile has no `rule-platform-*` skill for React Native or Expo, so the persona carries the lens without evidence. Support is a service desk, not a review axis.

## 4. The catalog today

`allRoles()` returns 16 entries, all active. They carry 162 lenses, and every lens that existed before the reduction still exists.

Active roles, with their lens count.

- `ai` 6, `architect` 5, `data` 6, `docs` 7, `i18n` 5, `product` 6, `reviewer` 6, `simplicity` 5.
- `backend` 11, `frontend` 11, `qa` 11, `oss` 13, `devops` 15, `security` 15.
- `team-lead` 18, `design` 22.

No deprecated entry ships. Each merged role was deleted after its lenses, evidence skills and aliases landed in the survivor, and its id no longer resolves.

- `ui` and `a11y` went to `design`, and `auth` to `security`.
- `devx` went to `devops`, and `supply-chain` to `oss`.
- `privacy` went to `security`, and `performance` to `qa`.
- `integrator` and `session-ops` went to `team-lead`.
- `frontend-architect` went to `frontend`, and `backend-architect` to `backend`.

Deletion leaves two dangling references. ADR 110 and ADR 111 name the `ui` persona, and two handoff notes name it too. The persona module header allowed keeping an entry for that reason, and the owner chose deletion instead. A later reader should treat those ADRs as history, not as a route to a role.

## 5. The reduction ladder

The committed catalog carries nineteen persona files (`git ls-tree --name-only HEAD personas/`), and the working tree carries sixteen. A reduction review asked how few can carry every specialization. Arithmetic plus one invariant sets the real floor.

Arithmetic first. 162 lenses must survive. A role with more than about 15 lenses stops being a role and becomes a checklist. So the count is bounded below by `162 / 15`, which is 11.

A second constraint narrows that. Some lenses oppose each other and cannot share a role. `reviewer` refutes what an authoring role produces, so it cannot sit with `team-lead`. `simplicity` deletes abstractions that `architect` designs. `security` hardens what `devops` ships. `docs` explains rather than does.

Four counts were compared.

- **19 roles, the committed baseline.** Every role at 12 lenses or less, and no role above 12.
- **16 roles, chosen.** Four roles at 15 or more: `design` 22, `team-lead` 18, `devops` 15, `security` 15.
- **14 roles, rejected for now.** It adds `data` into `backend` at 17 lenses and `i18n` into `design` at 27.
- **12 roles, rejected.** It needs `oss` inside `devops` at 33 lenses and `simplicity` inside `architect`, which opposes the two axes.

Sixteen is the smallest count where every role stays under 25 lenses and no two opposing axes share a home. Fourteen keeps every specialization too, and pays with a 27-lens `design` that no person will read in one sitting.

## 6. What each merge moved

A fold moves three things: the lenses, the evidence skills and the aliases. Lenses and evidence skills are visible in the survivor. The count of what moved lived in the deleted file, so the commit that deletes it is the record.

Aliases are the part a caller meets. They survive in the survivor, and `allRoles()` shows them today.

- `design` answers to 16 names, `ui` and `a11y` among them.
- `team-lead` answers to 12 names, `integrator` and `session ops` among them.
- `oss` answers to 12 names, `supply chain engineer` among them.
- `security` answers to 7, `qa` to 7, `frontend` to 7 and `backend` to 7, each set carrying the folded role's names.

Routing is tested by the corpus. It resolves `accessibility expert` to `design`, `privacy and compliance engineer` to `security` and `performance engineer` to `qa`. It also asserts that no subject phrase becomes a persona.

One judgment call deserves a name. `reviewer` did not absorb `integrator`, even though the team plan pairs review and integration in one workstream. The reason is the invariant: a reviewer that also closes the merge is the author of the closure. `integrator` went to `team-lead`, which assigns and reassigns, and `reviewer` kept independence alone.

## 7. The guardrails that protect the catalog

Three invariants were prose in the header of `docs/18-personas.md` and are tests now. They live in `packages/mcp/core/review/roles/__tests__/_catalog-guardrails.test.mjs`.

- No lens belongs to two active roles.
- No id, title or alias belongs to two active roles.
- Every evidence skill names a `skills/<name>/SKILL.md` that exists.

They run in the ordinary suite, and they fail on a duplicate rather than emit a warning. What they cannot see is meaning, so a fourth invariant would be a manual read. Two near-duplicate lenses were found that way and reworded, which section 6 of the merge history records in the commit.

One detail in the tests is deliberate. The check runs over active roles only, because a user overlay can mark an entry deprecated and still carry its lenses. With no deprecated file shipped, that restriction costs nothing today and keeps a fold possible tomorrow.

## 8. What is still missing

No further persona is missing for a project that goes from idea to release. The remaining gaps are not roles.

- **The mobile skill.** `skills/` has `rule-platform-web`, `rule-platform-desktop`, `rule-platform-library` and `rule-platform-auth`. It has nothing for React Native or Expo. `design` carries the mobile lens without a skill to cite.
- **Support lens.** Deliberately absent: it answers a customer, not a codebase.
- **Legal lens.** `oss` covers licenses and artifact integrity, and nothing reviews a contract. That is a product decision, not an engineering one.

## 9. Numbers, and how to re-run them

```bash
node --import ./scripts/alias-hook.mjs -e 'import("./packages/mcp/core/review/roles/index.js").then(m => console.log(m.allRoles().length, m.activeRoles().length))'
```

That command answers `16` and `16` on this branch: sixteen entries, sixteen active. `pnpm census` rewrites three pages from the same registry, so the counts cannot drift from the files. Those pages are `docs/18-personas.md`, `docs/15-prompts.md` and `docs/21-surface-map.md`.

## 10. Open decisions for the owner

1. **The four long roles.** `design` 22, `team-lead` 18, `devops` 15, `security` 15. Split by medium or by phase if any of them proves unreadable.
2. **The 14-role step.** Take it if a 27-lens `design` is acceptable. It removes `data` and `i18n` as separate ids.
3. **The mobile skill.** Without one, the mobile lens cites nothing. That is a skills question, not a personas question.
