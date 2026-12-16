/**
 * Hardening 4.5: precision and recall, per rule, on a labeled corpus.
 *
 * The guardrails went through ten hand fixes in 4.1, each one narrowing a rule
 * that fired on idiomatic code. Nothing measured the result: a rule could be
 * silenced into passing and the suite would agree. This one runs every labeled
 * snippet in test/fixtures/guardrail-corpus.mjs through the real checker and
 * reports, per rule, how often it fired when it should and how often it fired
 * when it should not.
 *
 * Both numbers have to be perfect on the corpus, which is the only honest bar
 * for a corpus somebody wrote by hand: a labeled snippet the rule gets wrong is
 * either a rule bug or a mislabeled snippet, and both need a person.
 */
import { CORPUS as GUARDRAIL_CORPUS } from "../../../../../scripts/__tests__/fixtures/guardrail-corpus.mjs";
import { PROSE_CORPUS } from "../../../../../scripts/__tests__/fixtures/prose-corpus.mjs";
import { ADR_CORPUS } from "../../../../../scripts/__tests__/fixtures/adr-corpus.mjs";
import { SECRET_CORPUS } from "../../../../../scripts/__tests__/fixtures/secret-corpus.mjs";
import { BUNDLER_CORPUS } from "../../../../../scripts/__tests__/fixtures/bundler-corpus.mjs";
import { A11Y_CORPUS } from "../../../../../scripts/__tests__/fixtures/a11y-corpus.mjs";
import { ANGULAR_CORPUS } from "../../../../../scripts/__tests__/fixtures/angular-corpus.mjs";
import { checkCode, setSkillGuardrails } from "../index.js";
import * as DEFS from "../index.js";
import { loadLayerGuardrails } from "../../layers/_guardrails.js";

// The rules a skill owns are loaded at startup by the server; a fixture that
// runs the checker directly has to do the same, or every migrated rule reads
// as missing (ADR 089).
const LAYERED = await loadLayerGuardrails();

setSkillGuardrails(LAYERED);

/**
 * The shared corpus plus the pairs that outgrew it. One list, so a rule's
 * precision and recall are read from the same place whether its fixture had a
 * line to spare or not.
 */
export const CORPUS = [...GUARDRAIL_CORPUS, ...PROSE_CORPUS, ...ADR_CORPUS, ...SECRET_CORPUS, ...BUNDLER_CORPUS, ...A11Y_CORPUS, ...ANGULAR_CORPUS];

/** Every rule id the checker knows about, across every group. */
export function allRuleIds() {
  const ids = new Set();

  for (const value of Object.values(DEFS)) {
    if (Array.isArray(value)) {
      for (const rule of value) {
        if (rule?.id) {
          ids.add(rule.id);
        }
      }
    }
  }

  for (const entry of LAYERED.values()) {
    for (const rule of entry.guardrails) {
      ids.add(rule.id);
    }
  }

  return ids;
}

/** Did this rule fire on this snippet? */
function fired(entry) {
  const report = checkCode(entry.skill, entry.code, {
    fileName: entry.fileName ?? "sample.js",
    allowedDependencies: ["react"],
    // The naming rules ask whether the file is a component, and no snippet can
    // answer that on its own: the caller knows, so the entry says so.
    isComponent: entry.isComponent,
    // The ADR index rule reads a listing and the index rows instead of files.
    fileList: entry.fileList,
    indexRows: entry.indexRows,
    // The scaffold rules load only for the styleguide skill in scaffold mode,
    // so an entry that targets one says so.
    mode: entry.mode,
    // The majors the project runs on, for a rule that declares `since`.
    versions: entry.versions,
  });

  return report.failed.some((failure) => failure.id === entry.rule);
}

/** Per-rule counts over the whole corpus. */
function score() {
  const byRule = new Map();

  for (const entry of CORPUS) {
    const counts = byRule.get(entry.rule) ?? { truePositive: 0, falseNegative: 0, falsePositive: 0, trueNegative: 0 };
    const hit = fired(entry);

    if (entry.label === "bad") {
      counts[hit ? "truePositive" : "falseNegative"] += 1;
    } else {
      counts[hit ? "falsePositive" : "trueNegative"] += 1;
    }

    byRule.set(entry.rule, counts);
  }

  return byRule;
}

export const scores = score();
