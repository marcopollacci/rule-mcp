/** Guardrail `angular-no-legacy-control-flow`: no *ngIf, *ngFor or ngSwitch. */
import { absentVerdict } from "./_angular-helpers.js";

const LEGACY_CONTROL_FLOW = /\*ng(?:If|For|SwitchCase)\s{0,20}=|\*ngSwitchDefault(?=[\s/>])|\[ng(?:If|ForOf|Switch|SwitchCase)\]\s{0,20}=/g;

export const angularNoLegacyControlFlow = {
  id: "angular-no-legacy-control-flow",
  label: "Built-in control flow only",
  description: "Angular templates must use @if, @for and @switch (v17+) instead of *ngIf, *ngFor and ngSwitch.",
  since: { angular: 17 },
  check: (code) => absentVerdict(code, LEGACY_CONTROL_FLOW, "Use @if, @for (with track) and @switch. `ng generate @angular/core:control-flow` migrates a project on v17+."),
};
