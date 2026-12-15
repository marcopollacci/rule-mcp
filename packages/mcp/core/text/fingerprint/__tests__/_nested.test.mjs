/** Nested template literals stay intact in one-line rewrites (WS6-T1). */
import { strict as assert } from "node:assert";
import { test } from "node:test";

import { cleanLine } from "../_rewrite-line.js";

test("a nested template literal keeps its tail and no placeholder leaks", () => {
  const nestedLine =
    '  app.kind === "electron" ? `renderer http://localhost:${ports.web}` : `web http://localhost:${ports.web}${ports.api ? `  api http://localhost:${ports.api}` : ""}`;';
  const nestedOut = cleanLine(nestedLine);
  assert.equal(nestedOut, nestedLine);
  assert.ok(!nestedOut.includes("__FP_SPAN_"));
  assert.equal(cleanLine("the colour `code`"), "the color `code`");
});
