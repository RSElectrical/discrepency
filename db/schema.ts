import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const stockDiscrepancies = sqliteTable(
  "stock_discrepancies",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    sku: text("sku").notNull(),
    quantity: integer("quantity").notNull(),
    discrepancyDate: text("discrepancy_date").notNull(),
    issueType: text("issue_type").notNull(),
    reportedBy: text("reported_by").notNull().default("Warehouse"),
    warehouseNote: text("warehouse_note").notNull().default(""),
    officeNote: text("office_note").notNull().default(""),
    status: text("status").notNull().default("logged"),
    officeSeenAt: text("office_seen_at"),
    dealtWithAt: text("dealt_with_at"),
    stockTakenOutQuantity: integer("stock_taken_out_quantity")
      .notNull()
      .default(0),
    stockTakenOutAt: text("stock_taken_out_at"),
    stockTakenOutBy: text("stock_taken_out_by").notNull().default(""),
    stockTakenOutNote: text("stock_taken_out_note").notNull().default(""),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index("stock_discrepancies_date_idx").on(
      table.discrepancyDate,
      table.id
    ),
  ]
);

export const stockDiscrepancyEvents = sqliteTable(
  "stock_discrepancy_events",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    discrepancyId: integer("discrepancy_id").notNull(),
    eventType: text("event_type").notNull(),
    actor: text("actor").notNull().default(""),
    quantity: integer("quantity"),
    note: text("note").notNull().default(""),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index("stock_discrepancy_events_record_idx").on(
      table.discrepancyId,
      table.createdAt,
      table.id
    ),
  ]
);
