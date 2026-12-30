import { NextResponse } from "next/server"
import { query } from "@/lib/db"
import { validateAdminRequest, verifyAdminToken } from "@/lib/auth-middleware"
import { normalizeAuthToken } from "@/lib/token-utils"

const DEFAULT_TYPES = [
  ["general", "General Treatment"],
  ["surgery", "Surgical Consent"],
  ["euthanasia", "Euthanasia"],
  ["boarding", "Boarding/Kennel"],
]

export async function ensureConsentFormTypesTable() {
  const existing = await query("SHOW TABLES LIKE 'consent_form_types'")
  if (!existing || existing.length === 0) {
    await query(`
      CREATE TABLE consent_form_types (
        id INT AUTO_INCREMENT PRIMARY KEY,
        slug VARCHAR(100) NOT NULL UNIQUE,
        name VARCHAR(150) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `)
    for (const [slug, name] of DEFAULT_TYPES) {
      await query(
        "INSERT IGNORE INTO consent_form_types (slug, name) VALUES (?, ?)",
        [slug, name]
      )
    }
  }
}

export async function GET(request) {
  try {
    if (!(await validateAdminRequest(request))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    await ensureConsentFormTypesTable()
    const types = await query(
      "SELECT id, slug, name, created_at FROM consent_form_types ORDER BY id ASC"
    )
    return NextResponse.json(types, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    console.error("[v0] Error fetching consent form types:", error)
    return NextResponse.json({ error: "Failed to fetch consent form types" }, { status: 500 })
  }
}

export async function POST(request) {
  try {
    const token = normalizeAuthToken(request.headers.get("authorization"))
    const adminUser = await verifyAdminToken(token)
    if (!adminUser || adminUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden: Admin access required" }, { status: 403 })
    }

    let body
    try {
      body = await request.json()
    } catch (err) {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 })
    }

    const rawName = (body?.name || "").trim()
    if (!rawName) {
      return NextResponse.json({ error: "Form type name is required" }, { status: 400 })
    }

    await ensureConsentFormTypesTable()

    const baseSlug =
      rawName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || `form-${Date.now()}`

    // Ensure unique slug
    let slug = baseSlug
    const existingSlug = await query("SELECT id FROM consent_form_types WHERE slug = ?", [slug])
    if (existingSlug.length > 0) {
      slug = `${baseSlug}-${Date.now().toString().slice(-4)}`
    }

    const result = await query(
      "INSERT INTO consent_form_types (slug, name) VALUES (?, ?)",
      [slug, rawName]
    )

    return NextResponse.json(
      { id: result.insertId, slug, name: rawName },
      { status: 201 }
    )
  } catch (error) {
    console.error("[v0] Error creating consent form type:", error)
    return NextResponse.json({ error: "Failed to create consent form type" }, { status: 500 })
  }
}
