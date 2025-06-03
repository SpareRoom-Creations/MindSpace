import { pgTable, text, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const columns = pgTable("columns", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  position: integer("position").notNull(),
});

export const cards = pgTable("cards", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  project: text("project"),
  dueDate: text("due_date"), // Using text for date to simplify storage
  owner: text("owner"),
  columnId: integer("column_id").notNull(),
  position: integer("position").notNull(),
});

export const insertColumnSchema = createInsertSchema(columns).omit({
  id: true,
});

export const insertCardSchema = createInsertSchema(cards).omit({
  id: true,
});

export const updateCardSchema = createInsertSchema(cards).omit({
  position: true,
}).partial().extend({
  id: z.number(),
});

export const updateColumnSchema = createInsertSchema(columns).omit({
  position: true,
}).partial().extend({
  id: z.number(),
});

export type InsertColumn = z.infer<typeof insertColumnSchema>;
export type InsertCard = z.infer<typeof insertCardSchema>;
export type UpdateCard = z.infer<typeof updateCardSchema>;
export type UpdateColumn = z.infer<typeof updateColumnSchema>;
export type Column = typeof columns.$inferSelect;
export type Card = typeof cards.$inferSelect;

export interface KanbanData {
  columns: Column[];
  cards: Card[];
}

export interface MoveCardRequest {
  cardId: number;
  targetColumnId: number;
  targetPosition: number;
}
