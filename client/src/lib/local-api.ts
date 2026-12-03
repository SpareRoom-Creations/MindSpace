// In-page replacement for the old Express + Postgres server.
//
// Every request the app used to send to /api/... is answered here instead.
// Data lives in the Claude artifact's `db` store when the page runs as a
// published artifact (synced across devices), or in localStorage when it
// runs anywhere else (local testing).

import { computeNextOccurrence, parseLocalDate } from "@shared/dates";

type Row = Record<string, any> & { id: number };
export const TABLES = ["boards", "columns", "cards", "projects", "owners"] as const;
export type Table = (typeof TABLES)[number];
type Tables = Record<Table, Map<number, Row>>;

const tables: Tables = {
  boards: new Map(), columns: new Map(), cards: new Map(), projects: new Map(), owners: new Map(),
};

// ── Persistence ───────────────────────────────────────────────────────────

interface Backend {
  kind: "cloud" | "local";
  write(table: Table, row: Row): void;
  remove(table: Table, id: number): void;
}

let backend: Backend | null = null;
let onRemoteChange: () => void = () => {};
export function setRemoteChangeListener(fn: () => void) { onRemoteChange = fn; }

export type SyncStatus = "loading" | "cloud" | "local" | "offline" | "no-access";
let status: SyncStatus = "loading";
const statusListeners = new Set<(s: SyncStatus) => void>();
function setStatus(s: SyncStatus) { status = s; statusListeners.forEach((f) => f(s)); }
export function getSyncStatus() { return status; }
export function onSyncStatus(fn: (s: SyncStatus) => void) { statusListeners.add(fn); return () => statusListeners.delete(fn); }

const LOCAL_KEY = "mindspace.data.v1";

function localBackend(): Backend {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      for (const t of TABLES) for (const r of data[t] ?? []) tables[t].set(r.id, r);
    }
  } catch { /* storage blocked: run in memory */ }
  let timer: any;
  const save = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      try { localStorage.setItem(LOCAL_KEY, JSON.stringify(exportAll())); } catch { /* ignore */ }
    }, 200);
  };
  return { kind: "local", write: save, remove: save };
}

async function cloudBackend(db: any): Promise<Backend> {
  // One write at a time per document: chain writes by path.
  const chains = new Map<string, Promise<void>>();
  const enqueue = (path: string, op: () => Promise<void>) => {
    const prev = chains.get(path) ?? Promise.resolve();
    const next = prev.then(op).catch((e: any) => {
      console.error("Save failed", path, e);
      if (e?.code === "invalid_argument") setStatus("no-access");
    });
    chains.set(path, next);
    next.then(() => { if (chains.get(path) === next) chains.delete(path); });
  };

  // Subscribe once per collection; wait for the first confirmed answer of each.
  await new Promise<void>((resolve) => {
    const pending = new Set<Table>(TABLES);
    const timeout = setTimeout(() => { setStatus("offline"); resolve(); }, 10_000);
    for (const t of TABLES) {
      db.collection(t).onSnapshot(
        (snap: any) => {
          const m = new Map<number, Row>();
          for (const d of snap.docs) {
            const body = d.data();
            if (body && typeof body.id === "number") m.set(body.id, { ...body });
          }
          tables[t] = m;
          if (!snap.metadata.fromCache && pending.delete(t) && pending.size === 0) {
            clearTimeout(timeout);
            if (status === "offline" || status === "loading") setStatus("cloud");
            resolve();
          }
          onRemoteChange();
        },
        (e: any) => { console.error("Sync stopped", t, e); setStatus("offline"); },
      );
    }
  });

  return {
    kind: "cloud",
    write: (t, row) => {
      const body = JSON.parse(JSON.stringify(row));
      enqueue(`${t}/${row.id}`, () => db.collection(t).doc(String(row.id)).set(body));
    },
    remove: (t, id) => enqueue(`${t}/${id}`, () => db.collection(t).doc(String(id)).delete()),
  };
}

let readyPromise: Promise<void> | null = null;
function ready(): Promise<void> {
  if (!readyPromise) readyPromise = init();
  return readyPromise;
}

async function init() {
  const claude: any = (window as any).claude;
  let db: any = null;
  if (claude?.use) {
    try { db = await claude.use("db"); } catch { db = null; }
  }
  if (db) {
    backend = await cloudBackend(db);
    if (status === "loading") setStatus("cloud");
  } else {
    backend = localBackend();
    setStatus("local");
  }
  if (tables.boards.size === 0 && status !== "offline" && status !== "no-access") {
    createBoard("My Board");
  }
}

// ── Table helpers ─────────────────────────────────────────────────────────

let lastId = 0;
function newId(): number {
  // Unique across devices without a server sequence.
  let id = Date.now() * 1000 + Math.floor(Math.random() * 1000);
  if (id <= lastId) id = lastId + 1;
  lastId = id;
  return id;
}

function put(t: Table, row: Row): Row {
  tables[t].set(row.id, row);
  backend?.write(t, row);
  return row;
}
function patch(t: Table, id: number, changes: Record<string, any>): Row {
  const existing = tables[t].get(id);
  if (!existing) throw new HttpError(404, "Not found");
  const next = { ...existing };
  let changed = false;
  for (const [k, v] of Object.entries(changes)) {
    if (k === "id" || v === undefined) continue;
    if (JSON.stringify(next[k]) !== JSON.stringify(v)) { next[k] = v; changed = true; }
  }
  return changed ? put(t, next) : existing;
}
function del(t: Table, id: number) {
  if (tables[t].delete(id)) backend?.remove(t, id);
}
const all = (t: Table) => Array.from(tables[t].values());
const byBoard = (t: Table, boardId: number) => all(t).filter((r) => r.boardId === boardId);

class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

// ── Domain logic (ported from server/storage.ts) ──────────────────────────

const DEFAULT_COLUMNS = [
  "Inbox / Scratchpad", "Backlog / Ideas", "Queue / To Do", "Active / In Progress", "Archived / Done",
];

function createBoard(name: string): Row {
  const board = put("boards", { id: newId(), name, ownerId: "", createdAt: new Date().toISOString() });
  DEFAULT_COLUMNS.forEach((title, position) => put("columns", { id: newId(), boardId: board.id, title, position }));
  return board;
}

const columnsOf = (boardId: number) =>
  byBoard("columns", boardId).sort((a, b) => a.position - b.position);
const activeCardsIn = (columnId: number) =>
  all("cards").filter((c) => c.columnId === columnId && !c.archivedAt).sort((a, b) => a.position - b.position);
const maxPos = (columnId: number, activeOnly = false) =>
  all("cards").filter((c) => c.columnId === columnId && (!activeOnly || !c.archivedAt))
    .reduce((m, c) => Math.max(m, c.position ?? 0), -1);

function renumber(columnId: number) {
  all("cards").filter((c) => c.columnId === columnId).sort((a, b) => a.position - b.position)
    .forEach((c, i) => { if (c.position !== i) patch("cards", c.id, { position: i }); });
}

const CARD_DEFAULTS: Record<string, any> = {
  description: null, project: null, dueDate: null, owner: null, priority: "medium", archivedAt: null,
  cardType: "task", imageUrl: null, linkUrl: null, linkPreviewData: null, applicationLinks: null,
  checklistItems: null, trackingNumber: null, shippingStage: null, vendor: null, price: null,
  estimatedDelivery: null, highlight: null, timeToConsume: null, autoTags: null, isPinned: "false",
  recipient: null, occasion: null, budgetEstimated: null, budgetActual: null, giftStatus: null,
  recurrence: null, reminderAt: null, reminderNotifiedAt: null, eventDate: null, habitFrequency: null,
  habitStreak: 0, habitLastChecked: null, habitLog: null,
};

function createCard(input: Record<string, any>): Row {
  const col = tables.columns.get(Number(input.columnId));
  if (!col) throw new HttpError(400, "Column not found");
  const { id: _ignore, ...rest } = input;
  return put("cards", {
    ...CARD_DEFAULTS, ...rest, id: newId(), boardId: col.boardId, columnId: col.id, position: maxPos(col.id) + 1,
  });
}

function moveCard(cardId: number, targetColumnId: number, targetPosition: number) {
  const card = tables.cards.get(cardId);
  if (!card) throw new HttpError(404, "Card not found");
  const target = tables.columns.get(targetColumnId);
  if (!target || target.boardId !== card.boardId) throw new HttpError(400, "Target column is not on this board");
  const oldColumnId = card.columnId;
  const cols = columnsOf(card.boardId);
  const lastColumnId = cols[cols.length - 1]?.id;

  // Recurring task moved into Done spawns its next occurrence.
  if (card.recurrence && card.cardType === "task" && targetColumnId === lastColumnId && oldColumnId !== lastColumnId) {
    const nextDue = computeNextOccurrence(card.dueDate, card.recurrence);
    const nextReminder = card.reminderAt ? computeNextOccurrence(card.reminderAt, card.recurrence) : null;
    const exists = all("cards").some((c) =>
      c.boardId === card.boardId && c.title === card.title && c.cardType === "task" && !c.archivedAt &&
      (nextDue ? c.dueDate === nextDue : !c.dueDate));
    if (!exists) {
      createCard({
        ...card, columnId: oldColumnId, dueDate: nextDue, reminderAt: nextReminder, reminderNotifiedAt: null,
        checklistItems: Array.isArray(card.checklistItems)
          ? card.checklistItems.map((i: any) => ({ ...i, checked: false })) : card.checklistItems,
      });
    }
  }

  patch("cards", cardId, { columnId: targetColumnId, position: targetPosition });
  if (oldColumnId !== targetColumnId) renumber(oldColumnId);
  const others = all("cards").filter((c) => c.columnId === targetColumnId && c.id !== cardId)
    .sort((a, b) => a.position - b.position);
  others.splice(targetPosition, 0, tables.cards.get(cardId)!);
  others.forEach((c, i) => { if (c.position !== i) patch("cards", c.id, { position: i }); });
}

function autoArchive(boardId: number) {
  const cols = columnsOf(boardId);
  if (!cols.length) return;
  const last = cols[cols.length - 1];
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 30);
  for (const c of activeCardsIn(last.id)) {
    const due = c.dueDate ? new Date(c.dueDate) : null;
    if (due && due < cutoff) patch("cards", c.id, { archivedAt: new Date().toISOString() });
  }
}

function rolloverReminders(boardId: number) {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  for (const card of byBoard("cards", boardId)) {
    if (card.cardType !== "reminder" || card.archivedAt || !card.recurrence || !card.dueDate) continue;
    let due = parseLocalDate(card.dueDate);
    if (isNaN(due.getTime()) || due >= todayStart) continue;
    let nextDue: string = card.dueDate;
    let nextReminder: string | null = card.reminderAt;
    let guard = 0;
    while (due < todayStart && guard < 400) {
      const adv = computeNextOccurrence(nextDue, card.recurrence);
      if (!adv || adv === nextDue) break;
      nextDue = adv;
      if (nextReminder) nextReminder = computeNextOccurrence(nextReminder, card.recurrence);
      due = parseLocalDate(nextDue);
      guard++;
    }
    if (nextDue !== card.dueDate) {
      patch("cards", card.id, { dueDate: nextDue, reminderAt: nextReminder, reminderNotifiedAt: null });
    }
  }
}

const byName = (a: Row, b: Row) => String(a.name).localeCompare(String(b.name));

function boardSummaries() {
  return all("boards").sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
    .map((b) => ({ ...b, role: "owner" as const }));
}

// ── Link previews (no server to fetch the page, so guess from the URL) ────

function linkPreview(url: string) {
  const l = url.toLowerCase();
  const meta = (tags: string[], timeToConsume: string, urlType: string) => ({ tags, timeToConsume, urlType });
  const m =
    /youtube\.com|youtu\.be|vimeo\.com/.test(l) ? meta(["Video"], "Video", "video") :
    /spotify\.com\/episode|podcasts\.apple\.com|podbean|anchor\.fm|overcast\.fm|pocketcasts|buzzsprout|simplecast/.test(l) ? meta(["Podcast", "Audio"], "Audio", "audio") :
    /instagram\.com|pinterest\.|behance\.net|dribbble\.com|unsplash\.com/.test(l) ? meta(["Visual", "Inspiration"], "< 5 mins", "visual") :
    /medium\.com|substack\.com/.test(l) ? meta(["Reading"], "Deep Dive", "article") :
    /twitter\.com|\/\/(www\.)?x\.com/.test(l) ? meta(["Social"], "< 5 mins", "social") :
    /github\.com/.test(l) ? meta(["Code", "Reference"], "5–15 mins", "article") :
    /reddit\.com/.test(l) ? meta(["Discussion"], "5–15 mins", "article") :
    /netflix\.com|hulu\.com|disneyplus\.com|primevideo\.com/.test(l) ? meta(["Video", "Streaming"], "Video", "video") :
    /amazon\.|etsy\.com|ebay\./.test(l) ? meta(["Shopping"], "< 5 mins", "shopping") :
    /spotify\.com/.test(l) ? meta(["Music", "Audio"], "Audio", "audio") :
    meta(["Article"], "5–15 mins", "article");
  let siteName: string | undefined;
  let title: string | undefined;
  try {
    const u = new URL(url);
    siteName = u.hostname.replace(/^www\./, "");
    const slug = decodeURIComponent(u.pathname.split("/").filter(Boolean).pop() ?? "")
      .replace(/\.[a-z0-9]+$/i, "").replace(/[-_+]+/g, " ").trim();
    title = slug && !/^\d+$/.test(slug) ? slug.charAt(0).toUpperCase() + slug.slice(1) : siteName;
  } catch { /* not a URL */ }
  return { title, siteName, url, autoTags: m.tags, timeToConsume: m.timeToConsume, urlType: m.urlType };
}

// ── Router ────────────────────────────────────────────────────────────────

const json = (body: unknown, statusCode = 200) =>
  new Response(statusCode === 204 ? null : JSON.stringify(body), {
    status: statusCode, headers: { "Content-Type": "application/json" },
  });

export async function localFetch(method: string, url: string, body?: any): Promise<Response> {
  await ready();
  if (status === "no-access") return json({ message: "This page's data belongs to its owner." }, 403);
  const u = new URL(url, "http://local");
  const p = u.pathname.replace(/\/+$/, "");
  const boardId = Number(u.searchParams.get("boardId") ?? body?.boardId);
  const seg = p.split("/").slice(2); // after /api
  const id = Number(seg[1]);
  method = method.toUpperCase();

  try {
    // Boards
    if (p === "/api/boards" && method === "GET") return json(boardSummaries());
    if (p === "/api/boards" && method === "POST") {
      const name = String(body?.name ?? "").trim();
      if (!name) throw new HttpError(400, "Board name is required");
      return json({ ...createBoard(name), role: "owner" }, 201);
    }
    if (seg[0] === "boards" && seg[2] === "members") return json([]);
    if (seg[0] === "boards" && seg.length === 2 && method === "PUT") {
      return json(patch("boards", id, { name: String(body?.name ?? "").trim() }));
    }
    if (seg[0] === "boards" && seg.length === 2 && method === "DELETE") {
      if (tables.boards.size <= 1) throw new HttpError(400, "You can't delete your only board");
      for (const t of ["cards", "columns", "projects", "owners"] as Table[]) byBoard(t, id).forEach((r) => del(t, r.id));
      del("boards", id);
      return json(null, 204);
    }

    // Board data
    if (p === "/api/kanban") {
      autoArchive(boardId);
      rolloverReminders(boardId);
      return json({
        columns: columnsOf(boardId),
        cards: byBoard("cards", boardId).filter((c) => !c.archivedAt),
        projects: byBoard("projects", boardId).sort(byName),
        owners: byBoard("owners", boardId).sort(byName),
      });
    }

    // Columns
    if (p === "/api/columns" && method === "GET") return json(columnsOf(boardId));
    if (p === "/api/columns" && method === "POST") {
      const title = String(body?.title ?? "").trim();
      if (!title) throw new HttpError(400, "Column title is required");
      return json(put("columns", { id: newId(), boardId, title, position: Number(body?.position ?? columnsOf(boardId).length) }), 201);
    }
    if (seg[0] === "columns" && method === "PUT") {
      const { position: _p, boardId: _b, ...changes } = body ?? {};
      return json(patch("columns", id, changes));
    }
    if (seg[0] === "columns" && method === "DELETE") {
      const col = tables.columns.get(id);
      if (!col) throw new HttpError(404, "Column not found");
      const cols = columnsOf(col.boardId);
      if (cols.length <= 1) throw new HttpError(400, "Cannot delete the last column");
      const dest = cols.find((c) => c.id !== id)!;
      let pos = maxPos(dest.id);
      for (const c of all("cards").filter((c) => c.columnId === id)) patch("cards", c.id, { columnId: dest.id, position: ++pos });
      del("columns", id);
      return json(null, 204);
    }

    // Cards
    if (p === "/api/cards" && method === "GET") return json(byBoard("cards", boardId).filter((c) => !c.archivedAt));
    if (p === "/api/cards/archived") return json(byBoard("cards", boardId).filter((c) => c.archivedAt));
    if (p === "/api/cards" && method === "POST") {
      if (!body?.title || body?.columnId == null) throw new HttpError(400, "Invalid card data");
      return json(createCard(body), 201);
    }
    if (p === "/api/cards/move") {
      moveCard(Number(body.cardId), Number(body.targetColumnId), Number(body.targetPosition));
      return json({ message: "Card moved successfully" });
    }
    if (seg[0] === "cards" && seg[2] === "archive") {
      return json(patch("cards", id, { archivedAt: new Date().toISOString() }));
    }
    if (seg[0] === "cards" && seg[2] === "unarchive") {
      const card = tables.cards.get(id);
      if (!card) throw new HttpError(404, "Card not found");
      const first = columnsOf(card.boardId)[0];
      return json(patch("cards", id, { archivedAt: null, columnId: first.id, position: maxPos(first.id, true) + 1 }));
    }
    if (seg[0] === "cards" && seg.length === 2 && method === "PUT") {
      const existing = tables.cards.get(id);
      if (!existing) throw new HttpError(404, "Card not found");
      const { position: _p, boardId: _b, ...changes } = body ?? {};
      if (changes.columnId !== undefined && changes.columnId !== existing.columnId) {
        const target = tables.columns.get(Number(changes.columnId));
        if (!target || target.boardId !== existing.boardId) throw new HttpError(400, "Target column is not on this board");
      }
      return json(patch("cards", id, changes));
    }
    if (seg[0] === "cards" && seg.length === 2 && method === "DELETE") {
      const card = tables.cards.get(id);
      if (!card) throw new HttpError(404, "Card not found");
      del("cards", id);
      renumber(card.columnId);
      return json(null, 204);
    }

    // Projects and owners share the same shape
    for (const t of ["projects", "owners"] as const) {
      if (p === `/api/${t}` && method === "GET") return json(byBoard(t, boardId).sort(byName));
      if (p === `/api/${t}` && method === "POST") {
        const name = String(body?.name ?? "").trim();
        if (!name) throw new HttpError(400, "Name is required");
        if (byBoard(t, boardId).some((r) => r.name === name)) throw new HttpError(400, `"${name}" already exists`);
        const row: Row = t === "projects"
          ? { id: newId(), boardId, name, color: body.color ?? "#3B82F6", defaultOwner: body.defaultOwner ?? null, createdAt: new Date().toISOString() }
          : { id: newId(), boardId, name, email: body.email ?? null, color: body.color ?? "#6B7280", createdAt: new Date().toISOString() };
        return json(put(t, row), 201);
      }
      if (seg[0] === t && (method === "PUT" || method === "PATCH")) {
        const { boardId: _b, createdAt: _c, ...changes } = body ?? {};
        return json(patch(t, id, changes));
      }
      if (seg[0] === t && method === "DELETE") {
        const row = tables[t].get(id);
        if (row) {
          const field = t === "projects" ? "project" : "owner";
          for (const c of byBoard("cards", row.boardId)) if (c[field] === row.name) patch("cards", c.id, { [field]: null });
          del(t, id);
        }
        return json(null, 204);
      }
    }

    if (p === "/api/link-preview") return json(linkPreview(String(body?.url ?? "")));

    return json({ message: `Not available in this version: ${method} ${p}` }, 404);
  } catch (e: any) {
    if (e instanceof HttpError) return json({ message: e.message }, e.status);
    console.error(e);
    return json({ message: String(e?.message ?? e) }, 500);
  }
}

// ── Backup and import ─────────────────────────────────────────────────────

export function exportAll() {
  const out: Record<string, Row[]> = {};
  for (const t of TABLES) out[t] = all(t);
  return { app: "MindSpace", version: 1, exportedAt: new Date().toISOString(), ...out };
}

/**
 * Adds boards from a backup file (this page's own export, or the old
 * Replit app's data) alongside what's already here. Imported records get
 * new ids so nothing existing is overwritten.
 */
export async function importAll(data: any): Promise<{ boards: number; cards: number }> {
  await ready();
  const src: Record<Table, Row[]> = {} as any;
  for (const t of TABLES) src[t] = Array.isArray(data?.[t]) ? data[t] : [];
  if (!src.boards.length) throw new Error("No boards found in that file.");
  const map: Record<Table, Map<number, number>> = {
    boards: new Map(), columns: new Map(), cards: new Map(), projects: new Map(), owners: new Map(),
  };
  for (const b of src.boards) {
    const id = newId();
    map.boards.set(b.id, id);
    put("boards", { id, name: b.name, ownerId: "", createdAt: b.createdAt ?? new Date().toISOString() });
  }
  for (const t of ["columns", "projects", "owners"] as Table[]) {
    for (const r of src[t]) {
      const boardId = map.boards.get(r.boardId);
      if (!boardId) continue;
      const id = newId();
      map[t].set(r.id, id);
      put(t, { ...r, id, boardId });
    }
  }
  let cards = 0;
  for (const c of src.cards) {
    const boardId = map.boards.get(c.boardId);
    const columnId = map.columns.get(c.columnId);
    if (!boardId || !columnId) continue;
    put("cards", { ...CARD_DEFAULTS, ...c, id: newId(), boardId, columnId });
    cards++;
  }
  return { boards: src.boards.length, cards };
}

export function backendKind() { return backend?.kind ?? null; }
