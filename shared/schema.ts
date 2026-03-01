import { pgTable, text, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const columns = pgTable("columns", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  position: integer("position").notNull(),
});

export const projects = pgTable("projects", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  color: text("color").default("#3B82F6"),
  defaultOwner: text("default_owner"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const owners = pgTable("owners", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  email: text("email"),
  color: text("color").default("#6B7280"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const cards = pgTable("cards", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  project: text("project"),
  dueDate: text("due_date"),
  owner: text("owner"),
  priority: text("priority").default("medium"),
  columnId: integer("column_id").notNull(),
  position: integer("position").notNull(),
  archivedAt: text("archived_at"),
});

export const insertColumnSchema = createInsertSchema(columns).omit({
  id: true,
});

export const insertProjectSchema = createInsertSchema(projects).omit({
  id: true,
  createdAt: true,
});

export const insertOwnerSchema = createInsertSchema(owners).omit({
  id: true,
  createdAt: true,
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

export const updateProjectSchema = createInsertSchema(projects).omit({
  createdAt: true,
}).partial().extend({
  id: z.number(),
});

export const updateOwnerSchema = createInsertSchema(owners).omit({
  createdAt: true,
}).partial().extend({
  id: z.number(),
});

export type InsertProject = z.infer<typeof insertProjectSchema>;
export type InsertOwner = z.infer<typeof insertOwnerSchema>;
export type InsertColumn = z.infer<typeof insertColumnSchema>;
export type InsertCard = z.infer<typeof insertCardSchema>;
export type UpdateCard = z.infer<typeof updateCardSchema>;
export type UpdateColumn = z.infer<typeof updateColumnSchema>;
export type UpdateProject = z.infer<typeof updateProjectSchema>;
export type UpdateOwner = z.infer<typeof updateOwnerSchema>;
export type Project = typeof projects.$inferSelect;
export type Owner = typeof owners.$inferSelect;
export type Column = typeof columns.$inferSelect;
export type Card = typeof cards.$inferSelect;

export interface KanbanData {
  columns: Column[];
  cards: Card[];
  projects: Project[];
  owners: Owner[];
}

export interface MoveCardRequest {
  cardId: number;
  targetColumnId: number;
  targetPosition: number;
}

export * from "./models/chat";
