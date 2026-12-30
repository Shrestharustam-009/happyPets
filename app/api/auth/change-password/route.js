import { query } from "@/lib/db"
import bcrypt from "bcryptjs"
import jwt from "jsonwebtoken"
import { normalizeAuthToken } from "@/lib/token-utils"

const JWT_SECRET = process.env.JWT_SECRET || "fallback_happypets_secret_key_2026"

export async function POST(req) {
  try {
    const token = normalizeAuthToken(req.headers.get("authorization"))
    if (!token) {
      return Response.json({ error: "Unauthorized" }, { status: 401 })
    }

    let decoded
    try {
      decoded = jwt.verify(token, JWT_SECRET)
    } catch (err) {
      return Response.json({ error: "Invalid or expired session" }, { status: 401 })
    }

    let body
    try {
      body = await req.json()
    } catch (err) {
      return Response.json({ error: "Invalid JSON payload" }, { status: 400 })
    }

    const { currentPassword, newPassword } = body || {}

    if (!currentPassword || !newPassword) {
      return Response.json({ error: "Current password and new password are required" }, { status: 400 })
    }

    if (String(newPassword).length < 6) {
      return Response.json({ error: "New password must be at least 6 characters long" }, { status: 400 })
    }

    const users = await query("SELECT id, password FROM users WHERE id = ? AND is_active = 1", [decoded.id])
    if (!users || users.length === 0) {
      return Response.json({ error: "User account not found" }, { status: 404 })
    }

    const isPasswordValid = await bcrypt.compare(currentPassword, users[0].password)
    if (!isPasswordValid) {
      return Response.json({ error: "Current password is incorrect" }, { status: 400 })
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10)
    await query("UPDATE users SET password = ? WHERE id = ?", [hashedPassword, decoded.id])

    return Response.json({ message: "Password changed successfully" })
  } catch (error) {
    console.error("[v0] Error changing password:", error)
    return Response.json({ error: "Failed to change password" }, { status: 500 })
  }
}
