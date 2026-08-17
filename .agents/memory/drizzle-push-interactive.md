---
name: drizzle-kit push interactive prompt
description: How to apply schema changes when drizzle-kit push blocks non-interactively
---
`drizzle-kit push` prompts interactively when it detects ambiguous changes (e.g. composite unique constraints) and hangs in non-interactive shells; it also keeps re-detecting composite uniques as "new" on every run.
**Why:** hit while adding boards/boardMembers with `(boardId,name)` composite uniques; push could not complete headlessly.
**How to apply:** apply DDL manually via executeSql (CREATE TABLE / ALTER TABLE matching shared/schema.ts), then verify constraints with information_schema queries. Don't fight `db:push` afterward — its re-detection of the composite uniques is a false positive.
