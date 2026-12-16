/** The rules rule-frontend-angular owns, in canonical order. */
import { angularNoNgclass } from "./_angular-no-ngclass.js";
import { angularNoStyleBinding } from "./_angular-no-style-binding.js";
import { angularNoLegacyControlFlow } from "./_angular-no-legacy-control-flow.js";

export const GUARDRAILS = [angularNoNgclass, angularNoStyleBinding, angularNoLegacyControlFlow];
