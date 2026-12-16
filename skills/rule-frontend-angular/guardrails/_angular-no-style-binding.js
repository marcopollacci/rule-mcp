/** Guardrail `angular-no-style-binding`: no ngStyle and no style binding. */
import { absentVerdict, bindingPattern } from "./_angular-helpers.js";

/** A custom property hands the sheet a value; the styling stays in the sheet. */
const CUSTOM_PROPERTY = String.raw`(?!\.--)`;
const STYLE_BINDING = bindingPattern("style", "ngStyle", CUSTOM_PROPERTY);

export const angularNoStyleBinding = {
  id: "angular-no-style-binding",
  label: "No ngStyle or style binding",
  description: "Angular templates and host bindings must not use [style], [style.x] or ngStyle. A custom property binding ([style.--x]) is allowed.",
  check: (code) => absentVerdict(code, STYLE_BINDING, 'Move the styling to the external sheet and select it through [attr.data-*]="...".'),
};
