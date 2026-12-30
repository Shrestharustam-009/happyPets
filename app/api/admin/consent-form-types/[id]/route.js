import { NextResponse } from "next/server"
import { query } from "@/lib/db"
import { verifyAdminToken } from "@/lib/auth-middleware"
import { normalizeAuthToken } from "@/lib/token-utils"
import { ensureConsentFormTypesTable } from "../route"

export async function DELETE(request, { params }) {
  try {
    const token = normalizeAuthToken(request.headers.get("authorization"))
    const adminUser = await verifyAdminToken(token)
    if (!adminUser || adminUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden: Admin access required" }, { status: 403 })
    }

    const { id } = await params
    await ensureConsentFormTypesTable()

    await query("DELETE FROM consent_form_types WHERE id = ?", [id])
    return NextResponse.json({ message: "Form type deleted successfully" })
  } catch (error) {
    console.error("[v0] Error deleting consent form type:", error)
    return NextResponse.json({ error: "Failed to delete consent form type" }, { status: 500 })
  }
}
