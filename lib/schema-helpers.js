import { query } from "@/lib/db"

const checkedColumns = new Set()

/**
 * Safely ensures a column exists on a MySQL/MariaDB table before querying or updating it.
 * Uses a module-level cache so SHOW COLUMNS runs at most once per server process per column.
 */
export async function ensureColumn(table, column, definition) {
  const key = `${table}.${column}`
  if (checkedColumns.has(key)) return

  try {
    const cols = await query(`SHOW COLUMNS FROM \`${table}\` LIKE ?`, [column])
    if (!cols || cols.length === 0) {
      try {
        await query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`)
      } catch (alterErr) {
        // Ignore duplicate column error if another concurrent request created it first
        if (alterErr?.code !== "ER_DUP_FIELDNAME") {
          throw alterErr
        }
      }
    }
    checkedColumns.add(key)
  } catch (err) {
    console.error(`[schema-helpers] Failed ensuring column ${key}:`, err)
  }
}

export async function ensureUserNotesColumn() {
  await ensureColumn("users", "notes", "TEXT NULL")
}

export async function ensureReminderColumns() {
  await ensureColumn("vaccinations", "reminder_status", "VARCHAR(50) DEFAULT 'Pending'")
  await ensureColumn("vaccinations", "reminder_remarks", "TEXT NULL")
}

export async function ensureBlogSeoColumns() {
  await ensureColumn("blog_posts", "seo_title", "VARCHAR(255) NULL")
  await ensureColumn("blog_posts", "seo_slug", "VARCHAR(255) NULL")
  await ensureColumn("blog_posts", "seo_description", "TEXT NULL")
  await ensureColumn("blog_posts", "focus_keyphrase", "VARCHAR(255) NULL")
}
