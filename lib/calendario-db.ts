import { client, writeClient } from "@/lib/db";

const BOOTSTRAP_VERSION = "calendario_bootstrap_v4";

const bootstrapStatements = [
  `CREATE TABLE IF NOT EXISTS calendario_user_settings (
    email TEXT PRIMARY KEY COLLATE NOCASE,
    literary_goal INTEGER DEFAULT 12,
    monthly_goal INTEGER DEFAULT 2,
    goals_by_year TEXT DEFAULT '{}',
    app_theme TEXT DEFAULT 'papel',
    avatar_frame TEXT DEFAULT 'none',
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS reading_data (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT,
    email TEXT,
    book_name TEXT NOT NULL,
    author TEXT,
    author_name TEXT,
    rating REAL,
    cover_url TEXT,
    genre TEXT,
    format TEXT,
    owned INTEGER DEFAULT 0,
    review TEXT,
    notes TEXT,
    synopsis TEXT,
    total_pages INTEGER DEFAULT 0,
    current_page INTEGER DEFAULT 0,
    current_chapter INTEGER DEFAULT 0,
    total_chapters INTEGER DEFAULT 0,
    progress_percent REAL DEFAULT 0,
    status TEXT,
    start_date TEXT,
    end_date TEXT,
    finish_month INTEGER,
    year INTEGER,
    month INTEGER,
    import_batch_id TEXT,
    source TEXT,
    isbn TEXT,
    file_name TEXT,
    file_type TEXT,
    sort_order INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`,
  "ALTER TABLE calendario_user_settings ADD COLUMN IF NOT EXISTS monthly_goal INTEGER DEFAULT 2",
  "ALTER TABLE calendario_user_settings ADD COLUMN IF NOT EXISTS app_theme TEXT DEFAULT 'papel'",
  "ALTER TABLE calendario_user_settings ADD COLUMN IF NOT EXISTS avatar_frame TEXT DEFAULT 'none'",
  "ALTER TABLE reading_data ADD COLUMN IF NOT EXISTS synopsis TEXT",
  "ALTER TABLE reading_data ADD COLUMN IF NOT EXISTS current_page INTEGER DEFAULT 0",
  "ALTER TABLE reading_data ADD COLUMN IF NOT EXISTS current_chapter INTEGER DEFAULT 0",
  "ALTER TABLE reading_data ADD COLUMN IF NOT EXISTS total_chapters INTEGER DEFAULT 0",
  "ALTER TABLE reading_data ADD COLUMN IF NOT EXISTS progress_percent REAL DEFAULT 0",
  "ALTER TABLE reading_data ADD COLUMN IF NOT EXISTS import_batch_id TEXT",
  "ALTER TABLE reading_data ADD COLUMN IF NOT EXISTS source TEXT",
  "ALTER TABLE reading_data ADD COLUMN IF NOT EXISTS isbn TEXT",
  "ALTER TABLE reading_data ADD COLUMN IF NOT EXISTS file_name TEXT",
  "ALTER TABLE reading_data ADD COLUMN IF NOT EXISTS file_type TEXT",
  "ALTER TABLE reading_data ADD COLUMN IF NOT EXISTS sort_order INTEGER DEFAULT 0",
  "CREATE INDEX IF NOT EXISTS reading_data_email_idx ON reading_data (email)",
  "CREATE INDEX IF NOT EXISTS reading_data_user_id_idx ON reading_data (user_id)",
  "CREATE INDEX IF NOT EXISTS reading_data_email_year_idx ON reading_data (email, year)",
  "CREATE INDEX IF NOT EXISTS reading_data_email_month_idx ON reading_data (email, month)",
  "CREATE INDEX IF NOT EXISTS reading_data_batch_idx ON reading_data (import_batch_id)",
  `CREATE TABLE IF NOT EXISTS calendario_import_batches (
    id TEXT PRIMARY KEY,
    user_email TEXT NOT NULL COLLATE NOCASE,
    source TEXT NOT NULL,
    file_name TEXT,
    imported_count INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS reading_highlights (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_email TEXT NOT NULL COLLATE NOCASE,
    book_name TEXT NOT NULL,
    reading_id INTEGER,
    quote_text TEXT NOT NULL,
    note_text TEXT,
    page_number INTEGER,
    percent REAL,
    color TEXT DEFAULT 'aqua',
    translated_text TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS reading_progress_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_email TEXT NOT NULL COLLATE NOCASE,
    book_name TEXT NOT NULL,
    pages_read INTEGER DEFAULT 0,
    current_page INTEGER DEFAULT 0,
    percent REAL DEFAULT 0,
    chapter INTEGER DEFAULT 0,
    note TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS reading_feed_posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_email TEXT NOT NULL COLLATE NOCASE,
    user_name TEXT NOT NULL,
    user_avatar TEXT,
    user_frame TEXT DEFAULT 'none',
    book_name TEXT NOT NULL,
    book_author TEXT,
    book_cover TEXT,
    post_type TEXT DEFAULT 'progresso',
    content TEXT NOT NULL,
    rating REAL,
    progress_percent REAL,
    current_page INTEGER,
    total_pages INTEGER,
    group_tag TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS reading_feed_comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER NOT NULL,
    user_email TEXT NOT NULL COLLATE NOCASE,
    user_name TEXT NOT NULL,
    user_avatar TEXT,
    message TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS reading_feed_reactions (
    post_id INTEGER NOT NULL,
    user_email TEXT NOT NULL COLLATE NOCASE,
    reaction TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (post_id, user_email, reaction)
  )`,
  `CREATE TABLE IF NOT EXISTS book_reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL,
    rating REAL DEFAULT 0,
    cover_url TEXT,
    total_pages INTEGER DEFAULT 0,
    genre TEXT,
    review TEXT,
    year INTEGER,
    month INTEGER,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`,
  "CREATE UNIQUE INDEX IF NOT EXISTS book_reviews_user_id_title_unique ON book_reviews (user_id, title)",
  `CREATE TABLE IF NOT EXISTS books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT,
    email TEXT,
    user_email TEXT,
    title TEXT,
    cover_url TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`,
  "CREATE INDEX IF NOT EXISTS books_email_idx ON books (email)",
  "CREATE INDEX IF NOT EXISTS books_user_email_idx ON books (user_email)",
];

let bootstrapPromise: Promise<void> | null = null;

function normalizeSql(sql: string) {
  return sql
    .replace(/\bpublic\./gi, "")
    .replace(/JSONB/gi, "TEXT")
    .replace(/::jsonb/gi, "")
    .replace(/NOW\(\)/gi, "CURRENT_TIMESTAMP");
}

function convertPgParams(sql: string, params: any[]) {
  const indexes: number[] = [];
  const convertedSql = sql.replace(/\$(\d+)/g, (_match, num) => {
    indexes.push(Number(num) - 1);
    return "?";
  });

  if (indexes.length === 0) {
    return { sql: convertedSql, args: params ?? [] };
  }

  const args = indexes.map((index) => params[index]);
  return { sql: convertedSql, args };
}

function isIgnorableSchemaError(error: unknown) {
  const message = String((error as any)?.message || "").toLowerCase();
  return (
    message.includes("duplicate column name") ||
    message.includes("already exists") ||
    message.includes("no such table")
  );
}

async function hasColumn(tableName: string, columnName: string) {
  const normalizedTable = tableName.replace(/\bpublic\./gi, "");
  const result = await client.execute({ sql: `PRAGMA table_info("${normalizedTable}")` });
  const rows = result.rows ?? [];
  return rows.some((row: any) => String(row.name).toLowerCase() === columnName.toLowerCase());
}

async function executeAlterTableAddColumnIfNotExists(sql: string) {
  const match = /^\s*ALTER\s+TABLE\s+(["'\w\.]+)\s+ADD\s+COLUMN\s+IF\s+NOT\s+EXISTS\s+(.+)$/i.exec(sql);
  if (!match) return null;

  const tableName = match[1].replace(/["']/g, "");
  const columnDef = match[2].trim();
  const columnName = columnDef.split(/\s+/)[0].replace(/["']/g, "");

  if (await hasColumn(tableName, columnName)) {
    return { rows: [], columns: [], rowsAffected: 0 };
  }

  return writeClient.execute({ sql: `ALTER TABLE ${tableName} ADD COLUMN ${columnDef}` });
}

function isSelectQuery(sql: string) {
  return /^\s*(SELECT|PRAGMA|WITH)\b/i.test(sql);
}

export async function ensureCalendarioSchema() {
  if (!bootstrapPromise) {
    bootstrapPromise = (async () => {
      await writeClient.execute(
        `CREATE TABLE IF NOT EXISTS _calendario_meta (
          key TEXT PRIMARY KEY,
          value TEXT
        )`
      );

      const meta = await client.execute({
        sql: "SELECT value FROM _calendario_meta WHERE key = ?",
        args: [BOOTSTRAP_VERSION],
      });

      if ((meta.rows ?? []).length > 0) return;

      for (const stmt of bootstrapStatements) {
        try {
          const alterResult = await executeAlterTableAddColumnIfNotExists(stmt);
          if (alterResult === null) {
            await writeClient.execute(stmt);
          }
        } catch (err) {
          if (!isIgnorableSchemaError(err)) throw err;
        }
      }

      await writeClient.execute({
        sql: "INSERT OR REPLACE INTO _calendario_meta (key, value) VALUES (?, ?)",
        args: [BOOTSTRAP_VERSION, new Date().toISOString()],
      });
    })().catch((err) => {
      bootstrapPromise = null;
      throw err;
    });
  }

  return bootstrapPromise;
}

export async function executeCalendarioQuery(queryText: string, params: any[] = []): Promise<any[]> {
  await ensureCalendarioSchema();
  const normalized = normalizeSql(queryText);

  const alterResult = await executeAlterTableAddColumnIfNotExists(normalized);
  if (alterResult !== null) {
    return [];
  }

  const { sql, args } = convertPgParams(normalized, params);
  const targetClient = isSelectQuery(sql) ? client : writeClient;
  const result = await targetClient.execute({ sql, args });
  return (result.rows ?? []) as any[];
}
