---
name: ws WebSocketServer breaks Vite HMR
description: Why a ws server bound to the shared http server with a path option kills Vite's HMR websocket
---
`new WebSocketServer({ server, path: "/ws" })` attaches an upgrade listener that aborts NON-matching upgrade requests with HTTP 400 — so Vite's HMR websocket (`/?token=...`) on the same dev server fails to connect.
**Why:** ws's shouldHandle path check calls abortHandshake(400) instead of ignoring the request.
**How to apply:** use `new WebSocketServer({ noServer: true })` plus a manual `server.on("upgrade", ...)` that only calls `handleUpgrade` when the pathname matches, and returns (does nothing) otherwise so other listeners (Vite) can handle theirs.
