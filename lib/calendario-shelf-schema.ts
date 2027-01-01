import { executeCalendarioQuery } from "@/lib/calendario-db";

let schemaPromise: Promise<void> | null = null;

export function ensureShelfSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      await executeCalendarioQuery(`CREATE TABLE IF NOT EXISTS shelf_lists (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_email TEXT NOT NULL COLLATE NOCASE,
        name TEXT NOT NULL COLLATE NOCASE,
        sort_order INTEGER DEFAULT 0,
        UNIQUE (user_email, name)
      )`);
      await executeCalendarioQuery(`ALTER TABLE shelf_lists ADD COLUMN IF NOT EXISTS sort_order INTEGER DEFAULT 0`);
      await executeCalendarioQuery(`CREATE TABLE IF NOT EXISTS shelf_favorites (
        user_email TEXT NOT NULL COLLATE NOCASE,
        reading_id INTEGER NOT NULL,
        PRIMARY KEY (user_email, reading_id)
      )`);
      await executeCalendarioQuery(`CREATE TABLE IF NOT EXISTS shelf_list_books (
        list_id INTEGER NOT NULL,
        reading_id INTEGER NOT NULL,
        PRIMARY KEY (list_id, reading_id)
      )`);
      await executeCalendarioQuery(`CREATE TRIGGER IF NOT EXISTS shelf_reading_deleted
        AFTER DELETE ON reading_data BEGIN
          DELETE FROM shelf_favorites WHERE reading_id = OLD.id;
          DELETE FROM shelf_list_books WHERE reading_id = OLD.id;
        END`);
      await executeCalendarioQuery(`CREATE TRIGGER IF NOT EXISTS shelf_list_deleted
        AFTER DELETE ON shelf_lists BEGIN
          DELETE FROM shelf_list_books WHERE list_id = OLD.id;
        END`);
    })().catch((error) => {
      schemaPromise = null;
      throw error;
    });
  }
  return schemaPromise;
}
