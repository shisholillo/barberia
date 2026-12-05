import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
export const cards=sqliteTable("cards",{code:text("code").primaryKey(),identity:text("identity").unique().notNull(),ref:text("ref"),created:integer("created").notNull()});
export const events=sqliteTable("events",{id:text("id").primaryKey(),code:text("code").notNull(),kind:text("kind").notNull(),amount:integer("amount").notNull(),at:integer("at").notNull()});
export const subscriptions=sqliteTable("subscriptions",{endpoint:text("endpoint").primaryKey(),code:text("code").notNull(),sent:text("sent").notNull().default("")});
export const rutAttempts=sqliteTable("rut_attempts",{bucket:text("bucket").primaryKey(),hits:integer("hits").notNull(),expires:integer("expires").notNull()});
