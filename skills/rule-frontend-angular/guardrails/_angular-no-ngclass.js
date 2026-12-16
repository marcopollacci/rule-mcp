/** Guardrail `angular-no-ngclass`: no ngClass and no class attribute or binding. */
import { absentVerdict, bindingPattern } from "./_angular-helpers.js";

const CLASS_BINDING = bindingPattern("class", "ngClass");

export const angularNoNgclass = {
  id: "angular-no-ngclass",
  label: "No ngClass or class binding",
  description: "Angular templates and host bindings must use data-part and [attr.data-*] instead of class, [class], [class.x] or ngClass.",
  check: (code) => absentVerdict(code, CLASS_BINDING, 'Name the element with data-part="..." and move state into [attr.data-state]="...".'),
};
