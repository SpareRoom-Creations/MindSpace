import assert from "node:assert/strict";
import test from "node:test";
import {
  cardApplicationLinksSchema,
  insertCardSchema,
  updateCardSchema,
} from "../shared/schema";

const jobApplication = {
  title: "Product Designer at Acme",
  columnId: 1,
  position: 0,
  cardType: "job_application",
  applicationLinks: [
    { id: "job-post", label: "Job post", url: "https://example.com/jobs/123" },
    { id: "application", label: "Application portal", url: "http://careers.example.com/apply" },
  ],
  checklistItems: [
    { id: "resume", text: "Tailor resume", checked: true },
    { id: "cover-letter", text: "Write cover letter", checked: false },
  ],
};

test("accepts job application cards with links and checklist steps", () => {
  const parsed = insertCardSchema.parse(jobApplication);

  assert.equal(parsed.cardType, "job_application");
  assert.equal(parsed.applicationLinks?.length, 2);
  assert.equal(parsed.checklistItems?.length, 2);
});

test("accepts editing or clearing job application links", () => {
  assert.equal(updateCardSchema.safeParse({ id: 42, applicationLinks: jobApplication.applicationLinks }).success, true);
  assert.equal(updateCardSchema.safeParse({ id: 42, applicationLinks: null }).success, true);
});

test("rejects unsafe, malformed, or incomplete application links", () => {
  for (const applicationLinks of [
    [{ id: "unsafe", label: "Unsafe", url: "javascript:alert(1)" }],
    [{ id: "malformed", label: "Malformed", url: "not a url" }],
    [{ id: "missing-label", label: "", url: "https://example.com" }],
  ]) {
    assert.equal(
      insertCardSchema.safeParse({ ...jobApplication, applicationLinks }).success,
      false,
    );
  }
});

test("rejects application links on other card types and unknown types", () => {
  assert.equal(
    insertCardSchema.safeParse({ ...jobApplication, cardType: "task" }).success,
    false,
  );
  assert.equal(
    cardApplicationLinksSchema.safeParse({
      cardType: "task",
      applicationLinks: jobApplication.applicationLinks,
    }).success,
    false,
  );
  assert.equal(
    updateCardSchema.safeParse({ id: 42, cardType: "unsupported" }).success,
    false,
  );
});

test("rejects blank checklist steps", () => {
  assert.equal(
    insertCardSchema.safeParse({
      ...jobApplication,
      checklistItems: [{ id: "blank", text: "", checked: false }],
    }).success,
    false,
  );
});