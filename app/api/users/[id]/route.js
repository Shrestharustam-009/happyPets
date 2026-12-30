import { query } from "@/lib/db"
import { validateAdminRequest, verifyAdminToken } from "@/lib/auth-middleware"
import { normalizeAuthToken } from "@/lib/token-utils"
import bcrypt from "bcryptjs"

export async function PUT(req, { params }) {
  try {
    if (!(await validateAdminRequest(req))) {
      return Response.json({ error: "Forbidden" }, { status: 403 })
    }
    const { id } = await params;
    
    let body;
    try {
      body = await req.json();
    } catch (err) {
      return Response.json({ error: "Invalid JSON" }, { status: 400 });
    }
    const { is_active, role, allowed_tabs, password } = body

    const updates = []
    const values = []

    if (password !== undefined && String(password).trim() !== "") {
      const token = normalizeAuthToken(req.headers.get("authorization"))
      const adminUser = await verifyAdminToken(token)
      if (!adminUser || adminUser.role !== "admin") {
        return Response.json({ error: "Only administrators can reset passwords" }, { status: 403 })
      }
      if (String(password).length < 6) {
        return Response.json({ error: "Password must be at least 6 characters long" }, { status: 400 })
      }
      const hashedPassword = await bcrypt.hash(password, 10)
      updates.push("password = ?")
      values.push(hashedPassword)
    }

    if (is_active !== undefined) {
      updates.push("is_active = ?")
      values.push(is_active ? 1 : 0)
    }

    if (role !== undefined) {
      updates.push("role = ?")
      values.push(role)
    }

    if (allowed_tabs !== undefined) {
      updates.push("allowed_tabs = ?")
      values.push(allowed_tabs === null ? null : JSON.stringify(allowed_tabs))
    }

    if (updates.length > 0) {
      values.push(id)
      await query(`UPDATE users SET ${updates.join(", ")} WHERE id = ?`, values)
    }

    return Response.json({ message: "User updated successfully" })
  } catch (error) {
    console.error("[v0] Error updating user:", error)
    return Response.json({ message: "Internal server error" }, { status: 500 })
  }
}
