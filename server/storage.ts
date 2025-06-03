import { 
  columns, 
  cards, 
  type Column, 
  type Card, 
  type InsertColumn, 
  type InsertCard, 
  type UpdateCard, 
  type UpdateColumn,
  type KanbanData,
  type MoveCardRequest
} from "@shared/schema";

export interface IStorage {
  // Columns
  getColumns(): Promise<Column[]>;
  createColumn(column: InsertColumn): Promise<Column>;
  updateColumn(update: UpdateColumn): Promise<Column>;
  deleteColumn(id: number): Promise<void>;
  
  // Cards
  getCards(): Promise<Card[]>;
  getCardsByColumn(columnId: number): Promise<Card[]>;
  createCard(card: InsertCard): Promise<Card>;
  updateCard(update: UpdateCard): Promise<Card>;
  deleteCard(id: number): Promise<void>;
  moveCard(request: MoveCardRequest): Promise<void>;
  
  // Combined
  getKanbanData(): Promise<KanbanData>;
}

export class MemStorage implements IStorage {
  private columns: Map<number, Column>;
  private cards: Map<number, Card>;
  private currentColumnId: number;
  private currentCardId: number;

  constructor() {
    this.columns = new Map();
    this.cards = new Map();
    this.currentColumnId = 1;
    this.currentCardId = 1;
    
    // Initialize with default columns
    this.initializeDefaultData();
  }

  private initializeDefaultData() {
    // Create default columns
    const defaultColumns = [
      { title: "To Do", position: 0 },
      { title: "Doing", position: 1 },
      { title: "Done", position: 2 }
    ];

    defaultColumns.forEach(col => {
      const column: Column = { 
        id: this.currentColumnId++, 
        title: col.title, 
        position: col.position 
      };
      this.columns.set(column.id, column);
    });

    // Create sample cards
    const sampleCards = [
      {
        title: "Design new homepage layout",
        description: "Create a modern, responsive homepage design that improves user engagement and conversion rates.",
        project: "Website Redesign",
        dueDate: "2024-12-15",
        owner: "John Smith",
        columnId: 1,
        position: 0
      },
      {
        title: "Setup user authentication",
        description: "Implement secure user authentication with JWT tokens and password reset functionality.",
        project: "Mobile App",
        dueDate: "2024-12-12",
        owner: "Mike Chen",
        columnId: 1,
        position: 1
      },
      {
        title: "Content strategy planning",
        description: "Develop comprehensive content strategy for Q1 marketing initiatives.",
        project: "Marketing Campaign",
        dueDate: "2024-12-20",
        owner: "Sarah Johnson",
        columnId: 1,
        position: 2
      },
      {
        title: "API integration testing",
        description: "Testing all API endpoints and ensuring proper error handling across the application.",
        project: "Mobile App",
        dueDate: "2024-12-18",
        owner: "Mike Chen",
        columnId: 2,
        position: 0
      },
      {
        title: "Social media graphics",
        description: "Creating engaging graphics for Instagram, Twitter, and LinkedIn posts.",
        project: "Marketing Campaign",
        dueDate: "2024-12-16",
        owner: "Sarah Johnson",
        columnId: 2,
        position: 1
      },
      {
        title: "Project kickoff meeting",
        description: "Successfully conducted project kickoff meeting with all stakeholders.",
        project: "Website Redesign",
        dueDate: "2024-12-10",
        owner: "John Smith",
        columnId: 3,
        position: 0
      }
    ];

    sampleCards.forEach(cardData => {
      const card: Card = {
        id: this.currentCardId++,
        ...cardData
      };
      this.cards.set(card.id, card);
    });
  }

  async getColumns(): Promise<Column[]> {
    return Array.from(this.columns.values()).sort((a, b) => a.position - b.position);
  }

  async createColumn(insertColumn: InsertColumn): Promise<Column> {
    const id = this.currentColumnId++;
    const column: Column = { ...insertColumn, id };
    this.columns.set(id, column);
    return column;
  }

  async updateColumn(update: UpdateColumn): Promise<Column> {
    const existing = this.columns.get(update.id);
    if (!existing) {
      throw new Error("Column not found");
    }
    
    const updated: Column = { ...existing, ...update };
    this.columns.set(update.id, updated);
    return updated;
  }

  async deleteColumn(id: number): Promise<void> {
    // Move all cards from this column to the first available column
    const remainingColumns = Array.from(this.columns.values()).filter(c => c.id !== id);
    if (remainingColumns.length === 0) {
      throw new Error("Cannot delete the last column");
    }

    const targetColumn = remainingColumns[0];
    const cardsInColumn = Array.from(this.cards.values()).filter(c => c.columnId === id);
    
    // Move cards to target column
    cardsInColumn.forEach(card => {
      const maxPosition = Math.max(...Array.from(this.cards.values())
        .filter(c => c.columnId === targetColumn.id)
        .map(c => c.position), -1);
      
      card.columnId = targetColumn.id;
      card.position = maxPosition + 1;
      this.cards.set(card.id, card);
    });

    this.columns.delete(id);
  }

  async getCards(): Promise<Card[]> {
    return Array.from(this.cards.values());
  }

  async getCardsByColumn(columnId: number): Promise<Card[]> {
    return Array.from(this.cards.values())
      .filter(card => card.columnId === columnId)
      .sort((a, b) => a.position - b.position);
  }

  async createCard(insertCard: InsertCard): Promise<Card> {
    const id = this.currentCardId++;
    const card: Card = { ...insertCard, id };
    this.cards.set(id, card);
    return card;
  }

  async updateCard(update: UpdateCard): Promise<Card> {
    const existing = this.cards.get(update.id);
    if (!existing) {
      throw new Error("Card not found");
    }
    
    const updated: Card = { ...existing, ...update };
    this.cards.set(update.id, updated);
    return updated;
  }

  async deleteCard(id: number): Promise<void> {
    const card = this.cards.get(id);
    if (!card) {
      throw new Error("Card not found");
    }

    // Reorder remaining cards in the same column
    const cardsInColumn = Array.from(this.cards.values())
      .filter(c => c.columnId === card.columnId && c.id !== id)
      .sort((a, b) => a.position - b.position);

    cardsInColumn.forEach((c, index) => {
      c.position = index;
      this.cards.set(c.id, c);
    });

    this.cards.delete(id);
  }

  async moveCard(request: MoveCardRequest): Promise<void> {
    const card = this.cards.get(request.cardId);
    if (!card) {
      throw new Error("Card not found");
    }

    const oldColumnId = card.columnId;
    const oldPosition = card.position;

    // Update card's column and position
    card.columnId = request.targetColumnId;
    card.position = request.targetPosition;
    this.cards.set(card.id, card);

    // Reorder cards in old column
    if (oldColumnId !== request.targetColumnId) {
      const oldColumnCards = Array.from(this.cards.values())
        .filter(c => c.columnId === oldColumnId && c.id !== request.cardId)
        .sort((a, b) => a.position - b.position);

      oldColumnCards.forEach((c, index) => {
        c.position = index;
        this.cards.set(c.id, c);
      });
    }

    // Reorder cards in new column
    const newColumnCards = Array.from(this.cards.values())
      .filter(c => c.columnId === request.targetColumnId && c.id !== request.cardId)
      .sort((a, b) => a.position - b.position);

    // Insert the moved card at the target position
    newColumnCards.splice(request.targetPosition, 0, card);

    // Update positions
    newColumnCards.forEach((c, index) => {
      c.position = index;
      this.cards.set(c.id, c);
    });
  }

  async getKanbanData(): Promise<KanbanData> {
    const columns = await this.getColumns();
    const cards = await this.getCards();
    return { columns, cards };
  }
}

export const storage = new MemStorage();
