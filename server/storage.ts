import { 
  columns, 
  cards,
  projects,
  owners,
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
import { eq, desc, max, isNull, isNotNull, and } from "drizzle-orm";

export interface IStorage {
  getColumns(): Promise<Column[]>;
  createColumn(column: InsertColumn): Promise<Column>;
  updateColumn(update: UpdateColumn): Promise<Column>;
  deleteColumn(id: number): Promise<void>;
  
  getCards(): Promise<Card[]>;
  getArchivedCards(): Promise<Card[]>;
  getCardsByColumn(columnId: number): Promise<Card[]>;
  createCard(card: InsertCard): Promise<Card>;
  updateCard(update: UpdateCard): Promise<Card>;
  deleteCard(id: number): Promise<void>;
  moveCard(request: MoveCardRequest): Promise<void>;
  archiveCard(id: number): Promise<Card>;
  unarchiveCard(id: number): Promise<Card>;
  autoArchiveOldDoneCards(): Promise<number>;

  getProjects(): Promise<Project[]>;
  createProject(project: InsertProject): Promise<Project>;
  updateProject(update: UpdateProject): Promise<Project>;
  deleteProject(id: number): Promise<void>;

  getOwners(): Promise<Owner[]>;
  createOwner(owner: InsertOwner): Promise<Owner>;
  updateOwner(update: UpdateOwner): Promise<Owner>;
  deleteOwner(id: number): Promise<void>;
  
  getKanbanData(): Promise<KanbanData>;
}

export class DatabaseStorage implements IStorage {
  async getColumns(): Promise<Column[]> {
    return await db.select().from(columns).orderBy(columns.position);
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

    const allColumns = await db.select().from(columns);
    if (allColumns.length <= 1) {
      throw new Error("Cannot delete the last column");
    }

    const targetColumn = await db
      .select()
      .from(columns)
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

  async getCards(): Promise<Card[]> {
    return await db.select().from(cards).where(isNull(cards.archivedAt));
  }

  async getArchivedCards(): Promise<Card[]> {
    return await db.select().from(cards).where(isNotNull(cards.archivedAt));
  }

  async getCardsByColumn(columnId: number): Promise<Card[]> {
    return await db
      .select()
      .from(cards)
      .where(and(eq(cards.columnId, columnId), isNull(cards.archivedAt)))
      .orderBy(cards.position);
  }

  async createCard(insertCard: InsertCard): Promise<Card> {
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
    const allColumns = await this.getColumns();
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
    const allColumns = await this.getColumns();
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

  async autoArchiveOldDoneCards(): Promise<number> {
    const allColumns = await this.getColumns();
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

  async getProjects(): Promise<Project[]> {
    return await db.select().from(projects).orderBy(projects.name);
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
    const cardsUsingProject = await db
      .select()
      .from(cards)
      .where(eq(cards.project, id.toString()));

    if (cardsUsingProject.length > 0) {
      await db
        .update(cards)
        .set({ project: null })
        .where(eq(cards.project, id.toString()));
    }

    await db.delete(projects).where(eq(projects.id, id));
  }

  async getOwners(): Promise<Owner[]> {
    return await db.select().from(owners).orderBy(owners.name);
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
    const cardsUsingOwner = await db
      .select()
      .from(cards)
      .where(eq(cards.owner, id.toString()));

    if (cardsUsingOwner.length > 0) {
      await db
        .update(cards)
        .set({ owner: null })
        .where(eq(cards.owner, id.toString()));
    }

    await db.delete(owners).where(eq(owners.id, id));
  }

  // Reminder cards (birthdays, anniversaries) roll forward automatically once their date passes.
  async rolloverRecurringReminders(): Promise<void> {
    const reminderCards = await db
      .select()
      .from(cards)
      .where(and(eq(cards.cardType, "reminder"), isNull(cards.archivedAt)));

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

  async getKanbanData(): Promise<KanbanData> {
    await this.autoArchiveOldDoneCards();
    await this.rolloverRecurringReminders();

    const [columnsData, cardsData, projectsData, ownersData] = await Promise.all([
      this.getColumns(),
      this.getCards(),
      this.getProjects(),
      this.getOwners()
    ]);
    
    return { 
      columns: columnsData, 
      cards: cardsData,
      projects: projectsData,
      owners: ownersData
    };
  }

  async initializeDefaultData(): Promise<void> {
    const existingColumns = await this.getColumns();
    if (existingColumns.length > 0) {
      return;
    }

    const defaultProjects = [
      { name: "Shopping",  color: "#10B981" },
      { name: "Podcasts",  color: "#8B5CF6" },
      { name: "Ideas",     color: "#F59E0B" },
      { name: "Work",      color: "#3B82F6" },
      { name: "Personal",  color: "#EC4899" },
    ];

    const createdProjects = [];
    for (const proj of defaultProjects) {
      const project = await this.createProject(proj);
      createdProjects.push(project);
    }

    const defaultOwners: { name: string; email: string }[] = [];
    const createdOwners = [];
    for (const owner of defaultOwners) {
      const createdOwner = await this.createOwner(owner);
      createdOwners.push(createdOwner);
    }

    const defaultColumns = [
      { title: "Inbox / Scratchpad",   position: 0 },
      { title: "Backlog / Ideas",      position: 1 },
      { title: "Queue / To Do",        position: 2 },
      { title: "Active / In Progress", position: 3 },
      { title: "Archived / Done",      position: 4 },
    ];

    const createdColumns = [];
    for (const col of defaultColumns) {
      const column = await this.createColumn(col);
      createdColumns.push(column);
    }

    const sampleCards = [
      {
        title: "Design new homepage layout",
        description: "Create a modern, responsive homepage design that improves user engagement and conversion rates.",
        project: createdProjects[0].name,
        dueDate: "2024-12-15",
        owner: "John Smith",
        columnId: createdColumns[0].id,
        position: 0
      },
      {
        title: "Setup user authentication",
        description: "Implement secure user authentication with JWT tokens and password reset functionality.",
        project: createdProjects[1].name,
        dueDate: "2024-12-12",
        owner: "Mike Chen",
        columnId: createdColumns[0].id,
        position: 1
      },
      {
        title: "Content strategy planning",
        description: "Develop comprehensive content strategy for Q1 marketing initiatives.",
        project: createdProjects[2].name,
        dueDate: "2024-12-20",
        owner: "Sarah Johnson",
        columnId: createdColumns[0].id,
        position: 2
      },
      {
        title: "API integration testing",
        description: "Testing all API endpoints and ensuring proper error handling across the application.",
        project: createdProjects[1].name,
        dueDate: "2024-12-18",
        owner: "Mike Chen",
        columnId: createdColumns[1].id,
        position: 0
      },
      {
        title: "Social media graphics",
        description: "Creating engaging graphics for Instagram, Twitter, and LinkedIn posts.",
        project: createdProjects[2].name,
        dueDate: "2024-12-16",
        owner: "Sarah Johnson",
        columnId: createdColumns[1].id,
        position: 1
      },
      {
        title: "Project kickoff meeting",
        description: "Successfully conducted project kickoff meeting with all stakeholders.",
        project: createdProjects[0].name,
        dueDate: "2024-12-10",
        owner: "John Smith",
        columnId: createdColumns[2].id,
        position: 0
      }
    ];

    for (const cardData of sampleCards) {
      await db.insert(cards).values(cardData);
    }
  }
}

export const storage = new DatabaseStorage();
