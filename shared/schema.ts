import { pgTable, text, serial, integer, timestamp, jsonb, unique } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Boards scope all kanban data. ownerId is a Clerk user id; the empty string
// marks a legacy/unclaimed board that the first signed-in user adopts.
export const boards = pgTable("boards", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  ownerId: text("owner_id").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const boardMembers = pgTable("board_members", {
  id: serial("id").primaryKey(),
  boardId: integer("board_id").notNull(),
  email: text("email").notNull(),
  userId: text("user_id"), // resolved Clerk user id once the invitee signs in
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => [unique().on(t.boardId, t.email)]);

export const columns = pgTable("columns", {
  id: serial("id").primaryKey(),
  boardId: integer("board_id").notNull().default(1),
  title: text("title").notNull(),
  position: integer("position").notNull(),
});

export const projects = pgTable("projects", {
  id: serial("id").primaryKey(),
  boardId: integer("board_id").notNull().default(1),
  name: text("name").notNull(),
  color: text("color").default("#3B82F6"),
  defaultOwner: text("default_owner"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => [unique().on(t.boardId, t.name)]);

export const owners = pgTable("owners", {
  id: serial("id").primaryKey(),
  boardId: integer("board_id").notNull().default(1),
  name: text("name").notNull(),
  email: text("email"),
  color: text("color").default("#6B7280"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => [unique().on(t.boardId, t.name)]);

export type ChecklistItem = {
  id: string;
  text: string;
  checked: boolean;
};

export type LinkPreview = {
  title?: string;
  description?: string;
  image?: string;
  siteName?: string;
  url?: string;
};

export type ShippingStage = "wishlist" | "ordered" | "shipped" | "out_for_delivery" | "arrived";

export const cards = pgTable("cards", {
  id: serial("id").primaryKey(),
  boardId: integer("board_id").notNull().default(1),
  title: text("title").notNull(),
  description: text("description"),
  project: text("project"),
  dueDate: text("due_date"),
  owner: text("owner"),
  priority: text("priority").default("medium"),
  columnId: integer("column_id").notNull(),
  position: integer("position").notNull(),
  archivedAt: text("archived_at"),
  // Card type system
  cardType: text("card_type").default("task"),
  // Rich media
  imageUrl: text("image_url"),
  // Idea type
  linkUrl: text("link_url"),
  linkPreviewData: jsonb("link_preview_data"),
  // Checklist (any type)
  checklistItems: jsonb("checklist_items"),
  // Purchase type
  trackingNumber: text("tracking_number"),
  shippingStage: text("shipping_stage"),
  vendor: text("vendor"),
  price: text("price"),
  estimatedDelivery: text("estimated_delivery"),
  // Bookmark type
  highlight: text("highlight"),
  timeToConsume: text("time_to_consume"),
  autoTags: jsonb("auto_tags"),
  // Note type
  isPinned: text("is_pinned").default("false"),
  // Gift type
  recipient: text("recipient"),
  occasion: text("occasion"),
  budgetEstimated: text("budget_estimated"),
  budgetActual: text("budget_actual"),
  giftStatus: text("gift_status"),
  // Recurrence (task cards + reminder cards)
  recurrence: text("recurrence"), // daily | weekly | fortnightly | monthly | yearly
  // Reminder notification time (ISO datetime) + tracking so we notify once
  reminderAt: text("reminder_at"),
  reminderNotifiedAt: text("reminder_notified_at"),
  // Reminder type: original event date (e.g. birth date) for age/countdown
  eventDate: text("event_date"),
  // Habit type
  habitFrequency: text("habit_frequency"),
  habitStreak: integer("habit_streak").default(0),
  habitLastChecked: text("habit_last_checked"),
  habitLog: jsonb("habit_log"),
});

export const insertBoardSchema = createInsertSchema(boards).omit({
  id: true,
  createdAt: true,
  ownerId: true,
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

export type InsertBoard = z.infer<typeof insertBoardSchema>;
export type Board = typeof boards.$inferSelect;
export type BoardMember = typeof boardMembers.$inferSelect;
export type BoardSummary = Board & { role: "owner" | "member" };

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
