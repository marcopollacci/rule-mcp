/** The spellings Angular gives one attribute, shared by the binding rules. */

/**
 * An open tag before the attribute: a constant that shares its name sets none.
 * Quoted values are skipped whole, so a `>` inside one does not end the tag.
 */
const INSIDE_TAG = String.raw`(?<=<[a-zA-Z](?:[^<>"'\x60;]|"[^"]{0,500}"|'[^']{0,500}'){0,500})`;

/**
 * Build the pattern for every way a component sets `attribute` outside plain CSS:
 * static, bound, through its `ngX` directive, and on the host.
 *
 * ponytail: text matching, not a template parser; an unquoted value (`class=a`) is not seen.
 *
 * @param {string} attribute - the attribute name, `class` or `style`
 * @param {string} directive - the directive that sets it, `ngClass` or `ngStyle`
 * @param {string} [exempt] - a lookahead for the bindings the rule allows
 * @returns {RegExp}
 */
export function bindingPattern(attribute, directive, exempt = "") {
  const opensValue = String.raw`\s{0,20}=\s{0,20}\\?["']`;

  return new RegExp(
    [
      String.raw`\[${directive}\]`,
      String.raw`(?<![\w.[$-])(?=(?:${directive}|${attribute})${opensValue})${INSIDE_TAG}(?:${directive}|${attribute})${opensValue}`,
      String.raw`(?<![\w)\]])\[(?:attr\.)?${attribute}${exempt}(?:\.[^\s"'=]{1,80})?\](?:${opensValue}|["']\s{0,20}:)`,
      String.raw`@HostBinding\(\s{0,20}["'](?:attr\.)?${attribute}${exempt}(?=["'.])`,
      String.raw`\bhost\s{0,20}:\s{0,20}\{[^}]{0,500}?[\s{,"']${attribute}["']?\s{0,20}:`,
    ].join("|"),
    "g",
  );
}

/**
 * The verdict for a pattern that must not appear.
 *
 * @param {string} code
 * @param {RegExp} pattern - a global pattern
 * @param {string} suggestion
 * @returns {{ pass: boolean, failCount: number, detail: string[], suggestion: string }}
 */
export function absentVerdict(code, pattern, suggestion) {
  const hits = code.match(pattern) ?? [];

  return { pass: hits.length === 0, failCount: hits.length, detail: hits.slice(0, 10).map((hit) => hit.trim().slice(0, 80)), suggestion };
}
