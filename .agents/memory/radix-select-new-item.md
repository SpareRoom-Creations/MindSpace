---
name: Radix Select selecting a just-added item
description: Why programmatically selecting a newly-added shadcn/Radix Select option leaves the trigger blank, and the fix
---

# Selecting a brand-new Radix/shadcn Select option

When you add a new `<SelectItem>` AND set the Select's controlled `value` to it in the
**same render/state batch**, the trigger shows blank/placeholder — Radix hasn't registered
the new item in its internal collection yet when the value lookup runs.

**Why:** Radix `<SelectValue>` resolves the displayed text by matching `value` against its
registered item collection. A simultaneously-added item isn't in that collection on the same commit.

**How to apply:** Add the item first, then set the value one render later, after the item is committed.
Pattern: store the desired value in a `useRef` (e.g. `pendingProjectName`), push the new option into
state (e.g. `extraProjects`), and in a `useEffect` keyed on that list, set the form value once the
option actually exists in the merged list. Clear the ref on modal open.

Also: do NOT put an "Add new…" action as a `SelectItem` (value `__new__`) inside the dropdown —
selecting it corrupts Radix's internal selection. Put the add action as a separate button outside the Select.
