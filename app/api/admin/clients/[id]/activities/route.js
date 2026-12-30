import { NextResponse } from "next/server"
import { query } from "@/lib/db"
import { validateAdminRequest } from "@/lib/auth-middleware"
import { ensureUserNotesColumn } from "@/lib/schema-helpers"

async function safeQuery(sql, params = []) {
  try {
    return await query(sql, params)
  } catch (err) {
    console.warn("[activities] Optional query skipped:", err?.message)
    return []
  }
}

export async function GET(request, { params }) {
  try {
    if (!(await validateAdminRequest(request))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { id } = await params
    await ensureUserNotesColumn()

    let clientRows = []
    try {
      clientRows = await query(
        "SELECT id, full_name, email, phone_number, alt_phone_number, address, notes, is_active, created_at FROM users WHERE id = ?",
        [id]
      )
    } catch (err) {
      if (err?.code !== "ER_BAD_FIELD_ERROR") throw err
      clientRows = await query(
        "SELECT id, full_name, email, phone_number, address, notes, is_active, created_at FROM users WHERE id = ?",
        [id]
      )
    }

    if (!clientRows || clientRows.length === 0) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 })
    }

    const client = clientRows[0]

    const [
      pets,
      medicalRecords,
      testReports,
      vaccinations,
      consentForms,
      invoices,
      appointments,
      orders,
    ] = await Promise.all([
      safeQuery("SELECT * FROM pets WHERE user_id = ? ORDER BY created_at DESC", [id]),
      safeQuery(
        `SELECT m.id, m.pet_id, m.visit_date, m.chief_complaint, m.clinical_findings, m.primary_diagnosis, m.differential_diagnoses,
                m.treatment_interventions, m.prescribed_medicines, m.advice, m.attachments_url,
                p.name AS pet_name, v.name AS vet_name
         FROM medical_records m
         JOIN pets p ON m.pet_id = p.id
         LEFT JOIN team_members v ON m.vet_id = v.id
         WHERE p.user_id = ?
         ORDER BY m.visit_date DESC`,
        [id]
      ),
      safeQuery(
        `SELECT tr.id, tr.pet_id, tr.report_date, tr.share_token, p.name AS pet_name, v.name AS vet_name
         FROM test_reports tr
         JOIN pets p ON tr.pet_id = p.id
         LEFT JOIN team_members v ON tr.vet_id = v.id
         WHERE p.user_id = ?
         ORDER BY tr.report_date DESC`,
        [id]
      ),
      safeQuery(
        `SELECT v.id, v.pet_id, v.vaccine_name, v.given_date, v.next_due_date, v.batch_number,
                p.name AS pet_name
         FROM vaccinations v
         JOIN pets p ON v.pet_id = p.id
         WHERE p.user_id = ?
         ORDER BY COALESCE(v.given_date, v.next_due_date) DESC`,
        [id]
      ),
      safeQuery(
        `SELECT cf.id, cf.pet_id, cf.form_type, cf.status, cf.attachment_url, cf.created_at, p.name AS pet_name
         FROM consent_forms cf
         LEFT JOIN pets p ON cf.pet_id = p.id
         WHERE cf.client_id = ?
         ORDER BY cf.created_at DESC`,
        [id]
      ),
      safeQuery(
        `SELECT i.id, i.pet_id, i.total_amount, i.status, i.issue_date, i.notes, p.name AS pet_name
         FROM invoices i
         LEFT JOIN pets p ON i.pet_id = p.id
         WHERE i.client_id = ?
         ORDER BY i.issue_date DESC`,
        [id]
      ),
      safeQuery(
        `SELECT a.id, a.pet_id, a.appointment_date, a.status, a.problem_description, a.notes,
                p.name AS pet_name, s.name AS service_name
         FROM appointments a
         LEFT JOIN pets p ON a.pet_id = p.id
         LEFT JOIN services s ON a.service_id = s.id
         WHERE a.user_id = ?
         ORDER BY a.appointment_date DESC`,
        [id]
      ),
      safeQuery(
        `SELECT o.id, o.order_number, o.total_amount, o.status, o.payment_method, o.created_at
         FROM orders o
         WHERE o.user_id = ?
         ORDER BY o.created_at DESC`,
        [id]
      ),
    ])

    const timeline = []

    for (const m of medicalRecords) {
      timeline.push({
        uid: `medical-${m.id}`,
        type: "Medical",
        date: m.visit_date,
        pet_id: m.pet_id,
        pet_name: m.pet_name || "Pet",
        title: m.primary_diagnosis || m.chief_complaint || "Medical Visit",
        subtitle: m.vet_name ? `Dr. ${m.vet_name}` : "Veterinary Visit",
        details: [
          m.chief_complaint ? `Complaint: ${m.chief_complaint}` : "",
          m.clinical_findings ? `Findings: ${m.clinical_findings}` : "",
          m.treatment_interventions ? `Treatment: ${m.treatment_interventions}` : "",
          m.prescribed_medicines ? `Rx: ${m.prescribed_medicines}` : "",
        ].filter(Boolean).join(" | "),
        status: null,
        meta: null,
        url: null,
      })
    }

    for (const tr of testReports) {
      timeline.push({
        uid: `report-${tr.id}`,
        type: "Test Report",
        date: tr.report_date,
        pet_id: tr.pet_id,
        pet_name: tr.pet_name || "Pet",
        title: "Lab / Pathology Test Report",
        subtitle: tr.vet_name ? `Dr. ${tr.vet_name}` : `Report #${tr.id}`,
        details: `Report ID #${tr.id}`,
        status: "Completed",
        meta: null,
        url: tr.share_token ? `/shared/report/${tr.share_token}` : null,
      })
    }

    for (const v of vaccinations) {
      const isFollowUp = v.vaccine_name === "Medical Follow-up" || v.vaccine_name === "Next Scheduled Vaccination"
      timeline.push({
        uid: `vaccine-${v.id}`,
        type: isFollowUp ? "Reminder" : "Vaccination",
        date: v.given_date || v.next_due_date,
        pet_id: v.pet_id,
        pet_name: v.pet_name || "Pet",
        title: v.vaccine_name || "Vaccination",
        subtitle: v.next_due_date
          ? `Next due: ${new Date(v.next_due_date).toLocaleDateString()}`
          : "Administered",
        details: v.batch_number ? `Batch: ${v.batch_number}` : "",
        status: v.next_due_date && new Date(v.next_due_date) < new Date() ? "Due / Past" : "Recorded",
        meta: null,
        url: null,
      })
    }

    for (const cf of consentForms) {
      timeline.push({
        uid: `consent-${cf.id}`,
        type: "Consent Form",
        date: cf.created_at,
        pet_id: cf.pet_id,
        pet_name: cf.pet_name || "Pet",
        title: `${cf.form_type || "Consent"} Waiver`,
        subtitle: `Document #CF-${String(cf.id).padStart(4, "0")}`,
        details: "",
        status: cf.status || "Signed",
        meta: null,
        url: cf.attachment_url || null,
      })
    }

    for (const inv of invoices) {
      timeline.push({
        uid: `invoice-${inv.id}`,
        type: "Billing",
        date: inv.issue_date,
        pet_id: inv.pet_id,
        pet_name: inv.pet_name || null,
        title: `Invoice #INV-${String(inv.id).padStart(4, "0")}`,
        subtitle: inv.notes || "Clinic Billing",
        details: "",
        status: inv.status || "Pending",
        meta: `NPR ${Number(inv.total_amount || 0).toFixed(2)}`,
        url: null,
      })
    }

    for (const appt of appointments) {
      timeline.push({
        uid: `appt-${appt.id}`,
        type: "Appointment",
        date: appt.appointment_date,
        pet_id: appt.pet_id,
        pet_name: appt.pet_name || null,
        title: appt.service_name || `Appointment #${appt.id}`,
        subtitle: appt.problem_description || appt.notes || "Scheduled appointment",
        details: "",
        status: appt.status || "pending",
        meta: null,
        url: null,
      })
    }

    for (const ord of orders) {
      timeline.push({
        uid: `order-${ord.id}`,
        type: "Order",
        date: ord.created_at,
        pet_id: null,
        pet_name: null,
        title: `Shop Order #${ord.order_number || ord.id}`,
        subtitle: ord.payment_method ? `Payment: ${ord.payment_method}` : "Online Shop Order",
        details: "",
        status: ord.status || "pending",
        meta: `NPR ${Number(ord.total_amount || 0).toFixed(2)}`,
        url: null,
      })
    }

    timeline.sort((a, b) => {
      const da = a.date ? new Date(a.date).getTime() : 0
      const db = b.date ? new Date(b.date).getTime() : 0
      return db - da
    })

    return NextResponse.json(
      {
        client,
        pets,
        summary: {
          total: timeline.length,
          medical: medicalRecords.length,
          testReports: testReports.length,
          vaccinations: vaccinations.length,
          consentForms: consentForms.length,
          invoices: invoices.length,
          appointments: appointments.length,
          orders: orders.length,
        },
        timeline,
      },
      { headers: { "Cache-Control": "no-store" } }
    )
  } catch (error) {
    console.error("[v0] Error fetching client activities:", error)
    return NextResponse.json({ error: "Failed to fetch client activities" }, { status: 500 })
  }
}
