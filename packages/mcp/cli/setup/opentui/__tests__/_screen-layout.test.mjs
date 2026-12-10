/**
 * The wizard frame: the steps belong on a left sidebar, not in a row across the top.
 *
 * A row of steps steals the only dimension a list needs, and it runs out of width
 * before it runs out of steps: eight steps on an 80-column terminal is already a
 * truncated rail. The sidebar keeps the position visible and the body full height.
 */
import { strict as assert } from "node:assert";
import { test } from "node:test";

import { SIDEBAR_WIDTH, frameLayout } from "../_screen-layout.js";

test("the steps sit in a vertical sidebar beside the body", () => {
  const layout = frameLayout();

  assert.equal(layout.root, "column", "the frame stacks header, main and footer");
  assert.equal(layout.main, "row", "the sidebar and the body sit side by side");
  assert.equal(layout.sidebar, "column", "the sidebar is a vertical column");
  assert.equal(layout.rail, "column", "the steps stack, they do not run across");
  assert.equal(layout.body, "column", "the body keeps its own stack");
  assert.equal(layout.sidebarWidth, SIDEBAR_WIDTH);
});

test("a flow with no steps has no sidebar to steal width from the body", () => {
  assert.equal(frameLayout({ hasSteps: false }).sidebar, "none");
  assert.equal(frameLayout({ hasSteps: true }).sidebar, "column");
});
