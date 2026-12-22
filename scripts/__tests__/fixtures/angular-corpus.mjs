/**
 * Labeled pairs for the rules `rule-frontend-angular` owns.
 *
 * `guardrail-corpus.mjs` is at its size ceiling, so the pairs that cover every
 * way Angular writes a class, a style or a structural directive live here and
 * the accuracy fixture reads both. Each entry is judged on its target rule alone.
 */

const HTML = "card.component.html";
const COMPONENT = "_Card.component.ts";

/** Build the entries of one rule: `[why, code, fileName?]` per snippet. */
function entries(rule, label, snippets) {
  return snippets.map(([why, code, fileName = HTML]) => ({ rule, skill: "rule-frontend-angular", label, fileName, why, code: `${code}\n` }));
}

/** @type {Array<{rule: string, skill: string, label: "good"|"bad", fileName: string, why: string, code: string}>} */
export const ANGULAR_CORPUS = [
  ...entries("angular-no-ngclass", "bad", [
    ["a static class is a class", '<p class="title">x</p>'],
    ["single quotes do not change the attribute", "<p class='title'>x</p>"],
    ["ngClass without brackets takes a literal list", '<p ngClass="a b">x</p>'],
    ["the whole-attribute binding", '<p [class]="names()">x</p>'],
    ["the single-class binding", '<p [class.is-active]="active()">x</p>'],
    ["the attribute spelled through attr", '<p [attr.class]="names()">x</p>'],
    ["spaces and CRLF around the equals sign", '<p\r\n  [class.active] = "active()"\r\n>x</p>'],
    ["an inline template", '@Component({ selector: "x-card", template: `<p [class.active]="on()">x</p>` })\nexport class Card {}', COMPONENT],
    ["a host binding", "@Component({ selector: \"x-card\", host: { '[class.active]': 'on()' } })\nexport class Card {}", COMPONENT],
    ["a static host class", '@Component({ selector: "x-card", host: { role: "group", class: "card" } })\nexport class Card {}', COMPONENT],
    ["the decorator form of a host binding", 'export class Card {\n  @HostBinding("class.active") active = true;\n}', COMPONENT],
  ]),
  ...entries("angular-no-ngclass", "good", [
    ["state in a data attribute", `<p data-part="title" [attr.data-state]="on() ? 'open' : null">x</p>`],
    ["an attribute that only ends in class", '<p data-class="a" [attr.data-class]="kind()">x</p>'],
    ["an input whose name starts with class", '<school-room [classroom]="room()" />'],
    ["the class keyword", "export class Card {}\n\nconst name = class {};", COMPONENT],
    ["an attribute selector reads a class, it does not set one", "const found = root.querySelector('[class=\"legacy\"]');", COMPONENT],
    ["a data key called class outside host", 'const pupil = { class: "3B" };', COMPONENT],
  ]),
  ...entries("angular-no-style-binding", "bad", [
    ["the directive", '<p [ngStyle]="styles()">x</p>'],
    ["the directive without brackets", '<p ngStyle="{}">x</p>'],
    ["the whole-attribute binding", '<p [style]="styles()">x</p>'],
    ["a static style is a style", '<p style="color: red">x</p>'],
    ["a static style after a value that holds a bracket", '<p (click)="go(a > b)" style="color: red">x</p>'],
    [
      "a static style on its own line of an inline template",
      '@Component({ selector: "x-card", template: `<p\n  data-part="a"\n  style="color: red"\n>x</p>` })\nexport class Card {}',
      COMPONENT,
    ],
    ["one property", '<p [style.color]="color()">x</p>'],
    ["one property with a unit", '<p [style.width.px]="width()">x</p>'],
    ["the attribute spelled through attr", '<p [attr.style]="styles()">x</p>'],
    ["a host binding", "@Component({ selector: \"x-card\", host: { '[style.width.px]': 'width()' } })\nexport class Card {}", COMPONENT],
    ["a static host style", '@Component({ selector: "x-card", host: { style: "color: red" } })\nexport class Card {}', COMPONENT],
    ["the decorator form of a host binding", 'export class Card {\n  @HostBinding("style.width.px") width = 10;\n}', COMPONENT],
  ]),
  ...entries("angular-no-style-binding", "good", [
    ["the value as a data attribute the sheet reads", '<p data-part="title" [attr.data-tone]="tone()">x</p>'],
    ["a custom property carries a value and leaves the styling to the sheet", '<p data-part="bar" [style.--progress]="progress()">x</p>'],
    ["an input that only starts with style", '<x-map [styleUrl]="url()" />'],
    ["component metadata", '@Component({ selector: "x-card", styleUrl: "./_Card.component.css", template: "" })\nexport class Card {}', COMPONENT],
    ["a constant called style", 'const style = "currency";', COMPONENT],
    ["a field called style", 'export class Card {\n  readonly style = "bold";\n}', COMPONENT],
    ["a default parameter called style", 'export function format(style = "currency") {}', COMPONENT],
    ["a constant after a generic and a comparison", 'const list = new Map<string, number>();\nconst less = 1 <list.size;\nconst style = "bold";', COMPONENT],
    ["a computed key in plain TypeScript", 'labels[style] = "Bold";', COMPONENT],
  ]),
  ...entries("angular-no-legacy-control-flow", "bad", [
    ["ngIf", '<p *ngIf="open()">x</p>'],
    ["ngFor", '<li *ngFor="let item of items(); trackBy: byId">x</li>'],
    ["ngSwitch", '<div [ngSwitch]="kind()"></div>'],
    ["ngSwitchCase", "<p *ngSwitchCase=\"'a'\">x</p>"],
    ["ngSwitchDefault takes no value", "<p *ngSwitchDefault>x</p>"],
    ["the desugared form", '<ng-template [ngIf]="open()"><p>x</p></ng-template>'],
  ]),
  ...entries("angular-no-legacy-control-flow", "good", [
    ["built-in control flow", "@if (open()) {\n  <p>x</p>\n}"],
    ["ngTemplateOutlet has no block that replaces it", '<ng-container *ngTemplateOutlet="row" />'],
    ["a custom structural directive", '<p *hasRole="role()">x</p>'],
    ["a comment that names the directive", "/** Replaces *ngIf in the old card. */\nexport class Card {}", COMPONENT],
  ]),
  ...entries("angular-no-legacy-control-flow", "bad", [["v17 is the first version with a replacement", '<p *ngIf="open()">x</p>']]).map((entry) => ({
    ...entry,
    versions: { angular: 17 },
  })),
  ...entries("angular-no-legacy-control-flow", "good", [["v16 has no built-in control flow", '<p *ngIf="open">x</p>']]).map((entry) => ({ ...entry, versions: { angular: 16 } })),
];
