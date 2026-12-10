/** The features step can stop on a level, and skips a level that is already answered. */
import { strict as assert } from "node:assert";
import test from "node:test";

import { featureIds } from "../../../../core/runtime/features/index.js";
import { BACK, CANCEL } from "../_answers.js";
import { askFeatures } from "../_wizard-features.js";

const preset = () => Object.fromEntries(featureIds().map((id) => [id, "on"]));

for (const [name, leave] of [
  ["cancel", CANCEL],
  ["back", BACK],
]) {
  test(`${name} on a feature level leaves the step`, async () => {
    const answers = { features: {} };

    assert.equal(await askFeatures({ screen: { ask: async () => leave }, answers }), leave);
    assert.deepEqual(answers.features, {});
  });
}

test("a level already answered is not asked again", async () => {
  const asked = [];
  const screen = {
    ask: async (question) => {
      asked.push(question.title);

      return "on";
    },
  };

  const answers = { features: preset() };

  assert.equal(await askFeatures({ screen, answers }), undefined);
  assert.deepEqual(asked, [], "every level arrived with an answer");
});
