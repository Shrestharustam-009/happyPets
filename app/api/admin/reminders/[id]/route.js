import { NextResponse } from "next/server"
import { query } from "@/lib/db"
import { validateAdminRequest } from "@/lib/auth-middleware"
import { ensureReminderColumns, ensureUserNotesColumn } from "@/lib/schema-helpers"

export async function PUT(request, { params }) {
  try {
    if (!(await validateAdminRequest(request))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { id } = await params;

    let body;
    try {
      body = await request.json();
    } catch (err) {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    const { reminder_status, reminder_remarks } = body;

    await ensureReminderColumns();

    const updates = [];
    const values = [];

    if (reminder_status !== undefined) {
      updates.push("reminder_status = ?");
      values.push(reminder_status || null);
    }

    if (reminder_remarks !== undefined) {
      updates.push("reminder_remarks = ?");
      values.push(reminder_remarks || null);
    }

    if (updates.length > 0) {
      values.push(id);
      await query(`UPDATE vaccinations SET ${updates.join(", ")} WHERE id = ?`, values);
    }

    // Also append non-empty reminder remarks into the owner's Client Notes
    if (reminder_remarks !== undefined && String(reminder_remarks).trim() !== "") {
      await ensureUserNotesColumn();
      const rows = await query(
        `SELECT v.vaccine_name, p.name AS pet_name, p.user_id AS client_id, u.notes AS current_notes
         FROM vaccinations v
         JOIN pets p ON v.pet_id = p.id
         JOIN users u ON p.user_id = u.id
         WHERE v.id = ?`,
        [id]
      );

      if (rows && rows.length > 0) {
        const row = rows[0];
        const trimmedRemark = String(reminder_remarks).trim();
        const todayStr = new Date().toISOString().slice(0, 10);
        const entry = `[Reminder - ${row.pet_name || "Pet"} (${row.vaccine_name || "Follow-up"}) - ${todayStr}]: ${trimmedRemark}`;
        const existingNotes = row.current_notes ? String(row.current_notes).trim() : "";

        // Avoid adding an exact duplicate line
        const existingLines = existingNotes ? existingNotes.split("\n") : [];
        if (!existingLines.includes(entry)) {
          const updatedNotes = existingNotes ? `${existingNotes}\n${entry}` : entry;
          await query(`UPDATE users SET notes = ? WHERE id = ?`, [updatedNotes, row.client_id]);
        }
      }
    }

    return NextResponse.json({ success: true, message: "Reminder updated successfully" })
  } catch (error) {
    console.error("[v0] Error updating reminder:", error)
    return NextResponse.json({ error: "Failed to update reminder" }, { status: 500 })
  }
}

export async function DELETE(request, { params }) {
  try {
    if (!(await validateAdminRequest(request))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { id } = await params;

    // We literally delete the row from the vaccinations table.
    // Be careful, this permanently removes the vaccination/follow-up record.
    await query(`DELETE FROM vaccinations WHERE id = ?`, [id]);

    return NextResponse.json({ success: true, message: "Reminder deleted successfully" })
  } catch (error) {
    console.error("[v0] Error deleting reminder:", error)
    return NextResponse.json({ error: "Failed to delete reminder" }, { status: 500 })
  }
}
