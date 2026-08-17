import { 
  columns, 
  cards,
  projects,
  owners,
  boards,
  boardMembers,
  type Board,
  type BoardMember,
  type BoardSummary,
  type Column, 
  type Card,
  type Project,
  type Owner,
  type InsertColumn, 
  type InsertCard,
  type InsertProject,
  type InsertOwner,
  type UpdateCard, 
  type UpdateColumn,
  type UpdateProject,
  type UpdateOwner,
  type KanbanData,
  type MoveCardRequest
} from "@shared/schema";
import { computeNextOccurrence, parseLocalDate } from "@shared/dates";
import { db } from "./db";
import { eq, desc, max, isNull, isNotNull, and, or, sql } from "drizzle-orm";

export interface IStorage {
  // Boards
  getBoardsForUser(userId: string, email: string): Promise<BoardSummary[]>;
  getBoard(id: number): Promise<Board | undefined>;
  createBoard(name: string, ownerId: string): Promise<Board>;
  renameBoard(id: number, name: string): Promise<Board>;
  deleteBoard(id: number): Promise<void>;
  hasBoardAccess(boardId: number, userId: string, email: string): Promise<boolean>;
  isBoardOwner(boardId: number, userId: string): Promise<boolean>;
  getBoardMembers(boardId: number): Promise<BoardMember[]>;
  addBoardMember(boardId: number, email: string): Promise<BoardMember>;
  removeBoardMember(boardId: number, memberId: number): Promise<void>;

  getColumns(boardId: number): Promise<Column[]>;
  createColumn(column: InsertColumn): Promise<Column>;
  updateColumn(update: UpdateColumn): Promise<Column>;
  deleteColumn(id: number): Promise<void>;
  
  getCards(boardId: number): Promise<Card[]>;
  getArchivedCards(boardId: number): Promise<Card[]>;
  getCardsByColumn(columnId: number): Promise<Card[]>;
  createCard(card: InsertCard): Promise<Card>;
  updateCard(update: UpdateCard): Promise<Card>;
  deleteCard(id: number): Promise<void>;
  moveCard(request: MoveCardRequest): Promise<void>;
  archiveCard(id: number): Promise<Card>;
  unarchiveCard(id: number): Promise<Card>;
  autoArchiveOldDoneCards(boardId: number): Promise<number>;

  getProjects(boardId: number): Promise<Project[]>;
  createProject(project: InsertProject): Promise<Project>;
  updateProject(update: UpdateProject): Promise<Project>;
  deleteProject(id: number): Promise<void>;

  getOwners(boardId: number): Promise<Owner[]>;
  createOwner(owner: InsertOwner): Promise<Owner>;
  updateOwner(update: UpdateOwner): Promise<Owner>;
  deleteOwner(id: number): Promise<void>;
  
  getKanbanData(boardId: number): Promise<KanbanData>;
}

export class DatabaseStorage implements IStorage {
  // ── Boards ──────────────────────────────────────────────────────────────

  async getBoardsForUser(userId: string, email: string): Promise<BoardSummary[]> {
    // Bind pending invites (email-only memberships) to this user id
    if (email) {
      await db
        .update(boardMembers)
        .set({ userId })
        .where(and(eq(boardMembers.email, email), isNull(boardMembers.userId)));
    }

    // Claim an unowned legacy board for the first user who signs in
    const owned = await db.select().from(boards).where(eq(boards.ownerId, userId));
    if (owned.length === 0) {
      const [legacy] = await db.select().from(boards).where(eq(boards.ownerId, "")).limit(1);
      if (legacy) {
        await db.update(boards).set({ ownerId: userId }).where(and(eq(boards.id, legacy.id), eq(boards.ownerId, "")));
      }
    }

    const ownedBoards = await db.select().from(boards).where(eq(boards.ownerId, userId));
    const memberships = await db
      .select({ board: boards })
      .from(boardMembers)
      .innerJoin(boards, eq(boardMembers.boardId, boards.id))
      .where(eq(boardMembers.userId, userId));

    const result: BoardSummary[] = [
      ...ownedBoards.map((b) => ({ ...b, role: "owner" as const })),
      ...memberships
        .map((m) => ({ ...m.board, role: "member" as const }))
        .filter((b) => b.ownerId !== userId),
    ];

    // Every user gets at least one board
    if (result.length === 0) {
      const board = await this.createBoard("My Board", userId);
      result.push({ ...board, role: "owner" });
    }
    return result;
  }

  async getBoard(id: number): Promise<Board | undefined> {
    const [board] = await db.select().from(boards).where(eq(boards.id, id));
    return board;
  }

  async createBoard(name: string, ownerId: string): Promise<Board> {
    const [board] = await db.insert(boards).values({ name, ownerId }).returning();
    // Seed default columns so the board is usable immediately
    const defaultColumns = [
      { title: "Inbox / Scratchpad",   position: 0 },
      { title: "Backlog / Ideas",      position: 1 },
      { title: "Queue / To Do",        position: 2 },
      { title: "Active / In Progress", position: 3 },
      { title: "Archived / Done",      position: 4 },
    ];
    for (const col of defaultColumns) {
      await db.insert(columns).values({ ...col, boardId: board.id });
    }
    return board;
  }

  async renameBoard(id: number, name: string): Promise<Board> {
    const [board] = await db.update(boards).set({ name }).where(eq(boards.id, id)).returning();
    if (!board) throw new Error("Board not found");
    return board;
  }

  async deleteBoard(id: number): Promise<void> {
    await db.delete(cards).where(eq(cards.boardId, id));
    await db.delete(columns).where(eq(columns.boardId, id));
    await db.delete(projects).where(eq(projects.boardId, id));
    await db.delete(owners).where(eq(owners.boardId, id));
    await db.delete(boardMembers).where(eq(boardMembers.boardId, id));
    await db.delete(boards).where(eq(boards.id, id));
  }

  async hasBoardAccess(boardId: number, userId: string, email: string): Promise<boolean> {
    const [board] = await db.select().from(boards).where(eq(boards.id, boardId));
    if (!board) return false;
    if (board.ownerId === userId) return true;
    const conditions = [eq(boardMembers.userId, userId)];
    if (email) conditions.push(eq(boardMembers.email, email));
    const members = await db
      .select({ id: boardMembers.id })
      .from(boardMembers)
      .where(and(eq(boardMembers.boardId, boardId), or(...conditions)))
      .limit(1);
    return members.length > 0;
  }

  async isBoardOwner(boardId: number, userId: string): Promise<boolean> {
    const [board] = await db.select().from(boards).where(eq(boards.id, boardId));
    return !!board && board.ownerId === userId;
  }

  async getBoardMembers(boardId: number): Promise<BoardMember[]> {
    return await db.select().from(boardMembers).where(eq(boardMembers.boardId, boardId));
  }

  async addBoardMember(boardId: number, email: string): Promise<BoardMember> {
    const [member] = await db
      .insert(boardMembers)
      .values({ boardId, email: email.toLowerCase().trim() })
      .onConflictDoNothing()
      .returning();
    if (member) return member;
    const [existing] = await db
      .select()
      .from(boardMembers)
      .where(and(eq(boardMembers.boardId, boardId), eq(boardMembers.email, email.toLowerCase().trim())));
    return existing;
  }

  async removeBoardMember(boardId: number, memberId: number): Promise<void> {
    await db
      .delete(boardMembers)
      .where(and(eq(boardMembers.id, memberId), eq(boardMembers.boardId, boardId)));
  }

  // ── Columns ─────────────────────────────────────────────────────────────

  async getColumns(boardId: number): Promise<Column[]> {
    return await db.select().from(columns).where(eq(columns.boardId, boardId)).orderBy(columns.position);
  }

  async getColumnById(id: number): Promise<Column | undefined> {
    const [col] = await db.select().from(columns).where(eq(columns.id, id));
    return col;
  }

  async getCardById(id: number): Promise<Card | undefined> {
    const [card] = await db.select().from(cards).where(eq(cards.id, id));
    return card;
  }

  async getProjectById(id: number): Promise<Project | undefined> {
    const [p] = await db.select().from(projects).where(eq(projects.id, id));
    return p;
  }

  async getOwnerById(id: number): Promise<Owner | undefined> {
    const [o] = await db.select().from(owners).where(eq(owners.id, id));
    return o;
  }

  async createColumn(insertColumn: InsertColumn): Promise<Column> {
    const [column] = await db
      .insert(columns)
      .values(insertColumn)
      .returning();
    return column;
  }

  async updateColumn(update: UpdateColumn): Promise<Column> {
    const [column] = await db
      .update(columns)
      .set(update)
      .where(eq(columns.id, update.id))
      .returning();
    
    if (!column) {
      throw new Error("Column not found");
    }
    
    return column;
  }

  async deleteColumn(id: number): Promise<void> {
    const columnToDelete = await db
      .select()
      .from(columns)
      .where(eq(columns.id, id));
    
    if (columnToDelete.length === 0) {
      throw new Error("Column not found");
    }

    const boardId = columnToDelete[0].boardId;
    const allColumns = await db.select().from(columns).where(eq(columns.boardId, boardId));
    if (allColumns.length <= 1) {
      throw new Error("Cannot delete the last column");
    }

    const targetColumn = await db
      .select()
      .from(columns)
      .where(eq(columns.boardId, boardId))
      .orderBy(columns.position)
      .limit(2);

    const availableColumn = targetColumn.find(col => col.id !== id);
    
    if (availableColumn) {
      const maxPositionResult = await db
        .select({ maxPos: max(cards.position) })
        .from(cards)
        .where(eq(cards.columnId, availableColumn.id));

      const maxPosition = maxPositionResult[0]?.maxPos ?? -1;

      await db
        .update(cards)
        .set({ 
          columnId: availableColumn.id,
          position: maxPosition + 1
        })
        .where(eq(cards.columnId, id));
    }

    await db.delete(columns).where(eq(columns.id, id));
  }

  async getCards(boardId: number): Promise<Card[]> {
    return await db.select().from(cards).where(and(eq(cards.boardId, boardId), isNull(cards.archivedAt)));
  }

  async getArchivedCards(boardId: number): Promise<Card[]> {
    return await db.select().from(cards).where(and(eq(cards.boardId, boardId), isNotNull(cards.archivedAt)));
  }

  async getCardsByColumn(columnId: number): Promise<Card[]> {
    return await db
      .select()
      .from(cards)
      .where(and(eq(cards.columnId, columnId), isNull(cards.archivedAt)))
      .orderBy(cards.position);
  }

  async createCard(insertCard: InsertCard): Promise<Card> {
    // Always derive boardId from the target column so the two can't diverge
    const [col] = await db.select().from(columns).where(eq(columns.id, insertCard.columnId));
    if (!col) throw new Error("Column not found");
    insertCard = { ...insertCard, boardId: col.boardId };

    const maxPositionResult = await db
      .select({ maxPos: max(cards.position) })
      .from(cards)
      .where(eq(cards.columnId, insertCard.columnId));

    const maxPosition = maxPositionResult[0]?.maxPos ?? -1;

    const [card] = await db
      .insert(cards)
      .values({
        ...insertCard,
        position: maxPosition + 1
      })
      .returning();
    
    return card;
  }

  async updateCard(update: UpdateCard): Promise<Card> {
    const [card] = await db
      .update(cards)
      .set(update)
      .where(eq(cards.id, update.id))
      .returning();
    
    if (!card) {
      throw new Error("Card not found");
    }
    
    return card;
  }

  async deleteCard(id: number): Promise<void> {
    const cardToDelete = await db
      .select()
      .from(cards)
      .where(eq(cards.id, id));

    if (cardToDelete.length === 0) {
      throw new Error("Card not found");
    }

    const card = cardToDelete[0];

    await db.delete(cards).where(eq(cards.id, id));

    const remainingCards = await db
      .select()
      .from(cards)
      .where(eq(cards.columnId, card.columnId))
      .orderBy(cards.position);

    for (let i = 0; i < remainingCards.length; i++) {
      await db
        .update(cards)
        .set({ position: i })
        .where(eq(cards.id, remainingCards[i].id));
    }
  }

  async moveCard(request: MoveCardRequest): Promise<void> {
    const cardToMove = await db
      .select()
      .from(cards)
      .where(eq(cards.id, request.cardId));

    if (cardToMove.length === 0) {
      throw new Error("Card not found");
    }

    const card = cardToMove[0];
    const oldColumnId = card.columnId;

    // Recurring task: moving into the last ("Done") column spawns the next occurrence
    const allColumns = await this.getColumns(card.boardId);
    const lastColumnId = allColumns[allColumns.length - 1]?.id;
    if (
      card.recurrence &&
      card.cardType === "task" &&
      request.targetColumnId === lastColumnId &&
      oldColumnId !== lastColumnId
    ) {
      const nextDue = computeNextOccurrence(card.dueDate, card.recurrence);
      const nextReminder = card.reminderAt
        ? computeNextOccurrence(card.reminderAt, card.recurrence)
        : null;
      // Idempotency guard: skip if the successor already exists (e.g. card
      // was dragged out of Done and back, or the move request was retried)
      const existing = await db
        .select({ id: cards.id })
        .from(cards)
        .where(and(
          eq(cards.boardId, card.boardId),
          eq(cards.title, card.title),
          eq(cards.cardType, "task"),
          isNull(cards.archivedAt),
          nextDue ? eq(cards.dueDate, nextDue) : isNull(cards.dueDate),
        ))
        .limit(1);
      if (existing.length === 0) {
        const { id: _id, ...rest } = card;
        await this.createCard({
          ...rest,
          columnId: oldColumnId,
          dueDate: nextDue,
          reminderAt: nextReminder,
          reminderNotifiedAt: null,
          checklistItems: Array.isArray(card.checklistItems)
            ? (card.checklistItems as any[]).map(i => ({ ...i, checked: false }))
            : card.checklistItems,
        } as any);
      }
    }

    await db
      .update(cards)
      .set({
        columnId: request.targetColumnId,
        position: request.targetPosition
      })
      .where(eq(cards.id, request.cardId));

    if (oldColumnId !== request.targetColumnId) {
      const oldColumnCards = await db
        .select()
        .from(cards)
        .where(eq(cards.columnId, oldColumnId))
        .orderBy(cards.position);

      for (let i = 0; i < oldColumnCards.length; i++) {
        await db
          .update(cards)
          .set({ position: i })
          .where(eq(cards.id, oldColumnCards[i].id));
      }
    }

    const targetColumnCards = await db
      .select()
      .from(cards)
      .where(eq(cards.columnId, request.targetColumnId))
      .orderBy(cards.position);

    const filteredCards = targetColumnCards.filter(c => c.id !== request.cardId);
    filteredCards.splice(request.targetPosition, 0, card);

    for (let i = 0; i < filteredCards.length; i++) {
      await db
        .update(cards)
        .set({ position: i })
        .where(eq(cards.id, filteredCards[i].id));
    }
  }

  async archiveCard(id: number): Promise<Card> {
    const [card] = await db
      .update(cards)
      .set({ archivedAt: new Date().toISOString() })
      .where(eq(cards.id, id))
      .returning();
    
    if (!card) {
      throw new Error("Card not found");
    }
    return card;
  }

  async unarchiveCard(id: number): Promise<Card> {
    const [existing] = await db.select().from(cards).where(eq(cards.id, id));
    if (!existing) throw new Error("Card not found");
    const allColumns = await this.getColumns(existing.boardId);
    const firstColumn = allColumns[0];
    
    const maxPositionResult = await db
      .select({ maxPos: max(cards.position) })
      .from(cards)
      .where(and(eq(cards.columnId, firstColumn.id), isNull(cards.archivedAt)));
    const maxPosition = maxPositionResult[0]?.maxPos ?? -1;

    const [card] = await db
      .update(cards)
      .set({ 
        archivedAt: null, 
        columnId: firstColumn.id,
        position: maxPosition + 1
      })
      .where(eq(cards.id, id))
      .returning();
    
    if (!card) {
      throw new Error("Card not found");
    }
    return card;
  }

  async autoArchiveOldDoneCards(boardId: number): Promise<number> {
    const allColumns = await this.getColumns(boardId);
    if (allColumns.length === 0) return 0;
    
    const lastColumn = allColumns[allColumns.length - 1];
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const doneCards = await db
      .select()
      .from(cards)
      .where(and(
        eq(cards.columnId, lastColumn.id),
        isNull(cards.archivedAt)
      ));
    
    let archivedCount = 0;
    for (const card of doneCards) {
      const dueDate = card.dueDate ? new Date(card.dueDate) : null;
      if (dueDate && dueDate < thirtyDaysAgo) {
        await db
          .update(cards)
          .set({ archivedAt: new Date().toISOString() })
          .where(eq(cards.id, card.id));
        archivedCount++;
      }
    }
    
    return archivedCount;
  }

  async getProjects(boardId: number): Promise<Project[]> {
    return await db.select().from(projects).where(eq(projects.boardId, boardId)).orderBy(projects.name);
  }

  async createProject(insertProject: InsertProject): Promise<Project> {
    const [project] = await db
      .insert(projects)
      .values(insertProject)
      .returning();
    return project;
  }

  async updateProject(update: UpdateProject): Promise<Project> {
    const [project] = await db
      .update(projects)
      .set(update)
      .where(eq(projects.id, update.id))
      .returning();
    
    if (!project) {
      throw new Error("Project not found");
    }
    
    return project;
  }

  async deleteProject(id: number): Promise<void> {
    const project = await this.getProjectById(id);
    if (!project) return;

    // Cards reference projects by name; clear only on this project's board.
    await db
      .update(cards)
      .set({ project: null })
      .where(and(eq(cards.boardId, project.boardId), eq(cards.project, project.name)));

    await db.delete(projects).where(eq(projects.id, id));
  }

  async getOwners(boardId: number): Promise<Owner[]> {
    return await db.select().from(owners).where(eq(owners.boardId, boardId)).orderBy(owners.name);
  }

  async createOwner(insertOwner: InsertOwner): Promise<Owner> {
    const [owner] = await db
      .insert(owners)
      .values(insertOwner)
      .returning();
    return owner;
  }

  async updateOwner(update: UpdateOwner): Promise<Owner> {
    const [owner] = await db
      .update(owners)
      .set(update)
      .where(eq(owners.id, update.id))
      .returning();
    
    if (!owner) {
      throw new Error("Owner not found");
    }
    
    return owner;
  }

  async deleteOwner(id: number): Promise<void> {
    const owner = await this.getOwnerById(id);
    if (!owner) return;

    // Cards reference owners by name; clear only on this owner's board.
    await db
      .update(cards)
      .set({ owner: null })
      .where(and(eq(cards.boardId, owner.boardId), eq(cards.owner, owner.name)));

    await db.delete(owners).where(eq(owners.id, id));
  }

  // Reminder cards (birthdays, anniversaries) roll forward automatically once their date passes.
  async rolloverRecurringReminders(boardId: number): Promise<void> {
    const reminderCards = await db
      .select()
      .from(cards)
      .where(and(eq(cards.boardId, boardId), eq(cards.cardType, "reminder"), isNull(cards.archivedAt)));

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    for (const card of reminderCards) {
      if (!card.recurrence || !card.dueDate) continue;
      let due = parseLocalDate(card.dueDate);
      if (isNaN(due.getTime()) || due >= todayStart) continue;
      // advance until in the future (handles cards not viewed for a while),
      // stepping the reminder time in lockstep with the due date
      let nextDueStr: string = card.dueDate;
      let nextReminderStr: string | null = card.reminderAt;
      let guard = 0;
      while (due < todayStart && guard < 400) {
        const advanced = computeNextOccurrence(nextDueStr, card.recurrence);
        if (!advanced || advanced === nextDueStr) break;
        nextDueStr = advanced;
        if (nextReminderStr) {
          nextReminderStr = computeNextOccurrence(nextReminderStr, card.recurrence);
        }
        due = parseLocalDate(nextDueStr);
        guard++;
      }
      if (nextDueStr !== card.dueDate) {
        await db
          .update(cards)
          .set({ dueDate: nextDueStr, reminderAt: nextReminderStr, reminderNotifiedAt: null })
          .where(eq(cards.id, card.id));
      }
    }
  }

  async getKanbanData(boardId: number): Promise<KanbanData> {
    await this.autoArchiveOldDoneCards(boardId);
    await this.rolloverRecurringReminders(boardId);

    const [columnsData, cardsData, projectsData, ownersData] = await Promise.all([
      this.getColumns(boardId),
      this.getCards(boardId),
      this.getProjects(boardId),
      this.getOwners(boardId)
    ]);
    
    return { 
      columns: columnsData, 
      cards: cardsData,
      projects: projectsData,
      owners: ownersData
    };
  }

  async initializeDefaultData(): Promise<void> {
    // Migration: pre-boards data carries boardId 1 (the column default).
    // Ensure a board row with id 1 exists so that data stays reachable; it
    // remains unclaimed (ownerId "") until the first user signs in.
    const existingBoards = await db.select().from(boards).limit(1);
    if (existingBoards.length === 0) {
      const legacyColumns = await db.select().from(columns).limit(1);
      if (legacyColumns.length > 0) {
        await db.execute(sql`INSERT INTO boards (id, name, owner_id) VALUES (1, 'My Board', '') ON CONFLICT (id) DO NOTHING`);
        await db.execute(sql`SELECT setval(pg_get_serial_sequence('boards', 'id'), GREATEST((SELECT MAX(id) FROM boards), 1))`);
      }
    }
    return;
  }
}

export const storage = new DatabaseStorage();
