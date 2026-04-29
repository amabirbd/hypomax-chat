"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.messages = exports.rooms = exports.users = void 0;
const pg_core_1 = require("drizzle-orm/pg-core");
exports.users = (0, pg_core_1.pgTable)("users", {
    id: (0, pg_core_1.varchar)("id", { length: 32 }).primaryKey(),
    username: (0, pg_core_1.varchar)("username", { length: 24 }).notNull().unique(),
    createdAt: (0, pg_core_1.timestamp)("created_at").notNull().defaultNow(),
});
exports.rooms = (0, pg_core_1.pgTable)("rooms", {
    id: (0, pg_core_1.varchar)("id", { length: 32 }).primaryKey(),
    name: (0, pg_core_1.varchar)("name", { length: 32 }).notNull().unique(),
    createdBy: (0, pg_core_1.varchar)("created_by", { length: 32 }).notNull(),
    createdAt: (0, pg_core_1.timestamp)("created_at").notNull().defaultNow(),
});
exports.messages = (0, pg_core_1.pgTable)("messages", {
    id: (0, pg_core_1.varchar)("id", { length: 32 }).primaryKey(),
    roomId: (0, pg_core_1.varchar)("room_id", { length: 32 }).notNull(),
    userId: (0, pg_core_1.varchar)("user_id", { length: 32 }).notNull(),
    content: (0, pg_core_1.text)("content").notNull(),
    createdAt: (0, pg_core_1.timestamp)("created_at").notNull().defaultNow(),
});
