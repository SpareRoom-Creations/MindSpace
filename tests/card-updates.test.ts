import assert from "node:assert/strict";
import test from "node:test";
import { getChangedCardFields } from "../client/src/lib/card-updates";

test("omits untouched stale fields so unrelated realtime changes survive", () => {
  const openedCard = {
    title: "Designer at Acme",
    description: "Original notes",
    applicationLinks: [
      { id: "posting", label: "Job post", url: "https://example.com/old" },
    ],
  };
  const editorPayload = {
    title: "Senior Designer at Acme",
    description: "Original notes",
    applicationLinks: [
      { label: "Job post", url: "https://example.com/old", id: "posting" },
    ],
  };

  assert.deepEqual(getChangedCardFields(openedCard, editorPayload), {
    title: "Senior Designer at Acme",
  });
});

test("includes application links when they were edited locally", () => {
  const openedCard = {
    title: "Designer at Acme",
    applicationLinks: [
      { id: "posting", label: "Job post", url: "https://example.com/old" },
    ],
  };
  const changedLinks = [
    { id: "posting", label: "Job post", url: "https://example.com/new" },
  ];

  assert.deepEqual(
    getChangedCardFields(openedCard, {
      title: "Designer at Acme",
      applicationLinks: changedLinks,
    }),
    { applicationLinks: changedLinks },
  );
});