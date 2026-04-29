import { pgTable, text, timestamp, varchar } from "drizzle-orm/pg-core";
import { InferSelectModel, InferInsertModel } from "drizzle-orm";

export const users = pgTable("users", {
  id: varchar("id", { length: 32 }).primaryKey(),
  username: varchar("username", { length: 24 }).notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const rooms = pgTable("rooms", {
  id: varchar("id", { length: 32 }).primaryKey(),
  name: varchar("name", { length: 32 }).notNull().unique(),
  createdBy: varchar("created_by", { length: 32 }).notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const messages = pgTable("messages", {
  id: varchar("id", { length: 32 }).primaryKey(),
  roomId: varchar("room_id", { length: 32 }).notNull(),
  userId: varchar("user_id", { length: 32 }).notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type User = InferSelectModel<typeof users>;
export type Room = InferSelectModel<typeof rooms>;
export type Message = InferSelectModel<typeof messages>;
