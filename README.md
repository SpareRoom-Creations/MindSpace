# MindSpace

A personal kanban board for tasks, ideas, bookmarks, purchases, gifts, habits,
reminders and job applications.

This branch is the **standalone version**: the whole app runs as a single page
published as a private Claude artifact. There is no server. Boards are saved to
the owner's Claude account through the artifact's `db` capability, so they sync
across devices, and the access rules let only the owner read or write them.

The Replit version (Express, Postgres, Clerk sign-in, OpenAI command bar) is on
`main`.

## How it works

- `client/src/lib/local-api.ts` answers every `/api/...` request the app used to
  send to the server. It holds boards, columns, cards, projects and owners in
  memory, saves each record as a document in the artifact's database, and
  refreshes the screen when another device changes something. Outside Claude
  (for local testing) it saves to `localStorage` instead.
- The rules the server used to apply (recurring tasks, auto-archive after 30
  days in Done, rolling reminders forward, re-numbering cards) were ported
  from `server/storage.ts` into the same file.
- Routing uses `#analytics` and `#archive`, because the Claude viewer only
  passes a plain `#name` through.

## Build

```
npm install
npm run build
```

This writes `dist/mindspace.html`, one self-contained page with the CSS and JS
inlined, ready to publish as the artifact. Publish it with the database rule
`{ path: "", read: "owner", write: "owner" }` and the `downloads` capability.

## Not in this version

- Signing in (the Claude account does this) and sharing boards by email.
- The AI command bar (Ctrl+K).
- Real link previews. The page can't fetch other sites, so Idea and Bookmark
  cards get a title and tags guessed from the address.
