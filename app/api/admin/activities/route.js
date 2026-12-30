import { NextResponse } from "next/server"
import { query } from "@/lib/db"
import { validateAdminRequest } from "@/lib/auth-middleware"

async function safeQuery(sql, params = []) {
  try {
    return await query(sql, params)
  } catch (err) {
    console.warn("[admin/activities] Optional query skipped:", err?.message)
    return []
  }
}

function toLocalYMD(val) {
  if (!val) return ""
  const d = new Date(val)
  if (isNaN(d.getTime())) return ""
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

export async function GET(request) {
  try {
    if (!(await validateAdminRequest(request))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const rawSearch = (searchParams.get("search") || "").trim()
    const rawType = (searchParams.get("type") || "All").trim()
    const rawRange = (searchParams.get("range") || "all").trim().toLowerCase()
    const rawDate = (searchParams.get("date") || "").trim()
    const rawLimit = Number.parseInt(searchParams.get("limit") || "50", 10)
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 500) : 50

    const hasNarrowFilter = Boolean(rawSearch || rawDate || rawRange !== "all")
    const perTableLimit = hasNarrowFilter ? 150 : 60
    const like = `%${rawSearch}%`

    // Vaccination query with optional reminder_status / reminder_remarks columns
    const fetchVaccinations = async () => {
      const sqlWithReminder = `
        SELECT v.id, v.given_date, v.next_due_date, COALESCE(v.given_date, v.next_due_date) AS date,
               p.name AS pet_name, u.full_name AS owner_name, u.phone_number AS owner_phone,
               v.vaccine_name, v.batch_number, v.reminder_status, v.reminder_remarks
        FROM vaccinations v
        JOIN pets p ON v.pet_id = p.id
        LEFT JOIN users u ON p.user_id = u.id
        ${rawSearch ? "WHERE p.name LIKE ? OR u.full_name LIKE ? OR u.phone_number LIKE ? OR v.vaccine_name LIKE ? OR v.reminder_remarks LIKE ?" : ""}
        ORDER BY COALESCE(v.given_date, v.next_due_date) DESC
        LIMIT ${perTableLimit}
      `
      const sqlBasic = `
        SELECT v.id, v.given_date, v.next_due_date, COALESCE(v.given_date, v.next_due_date) AS date,
               p.name AS pet_name, u.full_name AS owner_name, u.phone_number AS owner_phone,
               v.vaccine_name, v.batch_number
        FROM vaccinations v
        JOIN pets p ON v.pet_id = p.id
        LEFT JOIN users u ON p.user_id = u.id
        ${rawSearch ? "WHERE p.name LIKE ? OR u.full_name LIKE ? OR u.phone_number LIKE ? OR v.vaccine_name LIKE ?" : ""}
        ORDER BY COALESCE(v.given_date, v.next_due_date) DESC
        LIMIT ${perTableLimit}
      `
      try {
        return await query(sqlWithReminder, rawSearch ? [like, like, like, like, like] : [])
      } catch (err) {
        if (err?.code === "ER_BAD_FIELD_ERROR") {
          return await safeQuery(sqlBasic, rawSearch ? [like, like, like, like] : [])
        }
        return []
      }
    }

    const [
      medicalRows,
      testReportRows,
      vaccinationRows,
      invoiceRows,
      consentRows,
      appointmentRows,
      orderRows,
      petRows,
      blogRows,
    ] = await Promise.all([
      safeQuery(
        `SELECT m.id, m.visit_date AS date, m.chief_complaint, m.clinical_findings, m.primary_diagnosis,
                m.differential_diagnoses, m.treatment_interventions, m.prescribed_medicines, m.advice,
                p.name AS pet_name, u.full_name AS owner_name, u.phone_number AS owner_phone, v.name AS vet_name
         FROM medical_records m
         JOIN pets p ON m.pet_id = p.id
         LEFT JOIN users u ON p.user_id = u.id
         LEFT JOIN team_members v ON m.vet_id = v.id
         ${rawSearch ? "WHERE p.name LIKE ? OR u.full_name LIKE ? OR u.phone_number LIKE ? OR m.primary_diagnosis LIKE ? OR m.chief_complaint LIKE ? OR m.clinical_findings LIKE ? OR m.treatment_interventions LIKE ? OR v.name LIKE ?" : ""}
         ORDER BY m.visit_date DESC
         LIMIT ${perTableLimit}`,
        rawSearch ? [like, like, like, like, like, like, like, like] : []
      ),
      safeQuery(
        `SELECT tr.id, tr.report_date AS date, tr.share_token, p.name AS pet_name, u.full_name AS owner_name,
                u.phone_number AS owner_phone, v.name AS vet_name
         FROM test_reports tr
         JOIN pets p ON tr.pet_id = p.id
         LEFT JOIN users u ON p.user_id = u.id
         LEFT JOIN team_members v ON tr.vet_id = v.id
         ${rawSearch ? "WHERE p.name LIKE ? OR u.full_name LIKE ? OR u.phone_number LIKE ? OR v.name LIKE ? OR CAST(tr.id AS CHAR) LIKE ?" : ""}
         ORDER BY tr.report_date DESC
         LIMIT ${perTableLimit}`,
        rawSearch ? [like, like, like, like, like] : []
      ),
      fetchVaccinations(),
      safeQuery(
        `SELECT i.id, i.issue_date AS date, i.total_amount, i.status, i.notes, i.walk_in_name, i.walk_in_phone,
                p.name AS pet_name,
                COALESCE(u.full_name, i.walk_in_name) AS owner_name,
                COALESCE(u.phone_number, i.walk_in_phone) AS owner_phone,
                (SELECT GROUP_CONCAT(CONCAT(quantity, 'x ', description) SEPARATOR ', ') FROM invoice_items WHERE invoice_id = i.id) AS items_summary
         FROM invoices i
         LEFT JOIN pets p ON i.pet_id = p.id
         LEFT JOIN users u ON i.client_id = u.id
         ${rawSearch ? "WHERE p.name LIKE ? OR COALESCE(u.full_name, i.walk_in_name) LIKE ? OR COALESCE(u.phone_number, i.walk_in_phone) LIKE ? OR CAST(i.id AS CHAR) LIKE ? OR i.status LIKE ? OR i.notes LIKE ?" : ""}
         ORDER BY i.issue_date DESC
         LIMIT ${perTableLimit}`,
        rawSearch ? [like, like, like, like, like, like] : []
      ),
      safeQuery(
        `SELECT cf.id, cf.created_at AS date, cf.form_type, cf.status, cf.attachment_url,
                p.name AS pet_name, u.full_name AS owner_name, u.phone_number AS owner_phone
         FROM consent_forms cf
         LEFT JOIN pets p ON cf.pet_id = p.id
         LEFT JOIN users u ON cf.client_id = u.id
         ${rawSearch ? "WHERE p.name LIKE ? OR u.full_name LIKE ? OR u.phone_number LIKE ? OR cf.form_type LIKE ?" : ""}
         ORDER BY cf.created_at DESC
         LIMIT ${perTableLimit}`,
        rawSearch ? [like, like, like, like] : []
      ),
      safeQuery(
        `SELECT a.id, a.appointment_date AS date, a.status, a.problem_description,
                p.name AS pet_name, u.full_name AS owner_name, u.phone_number AS owner_phone, s.name AS service_name
         FROM appointments a
         LEFT JOIN pets p ON a.pet_id = p.id
         LEFT JOIN users u ON a.user_id = u.id
         LEFT JOIN services s ON a.service_id = s.id
         ${rawSearch ? "WHERE p.name LIKE ? OR u.full_name LIKE ? OR u.phone_number LIKE ? OR s.name LIKE ? OR a.status LIKE ? OR a.problem_description LIKE ?" : ""}
         ORDER BY a.appointment_date DESC
         LIMIT ${perTableLimit}`,
        rawSearch ? [like, like, like, like, like, like] : []
      ),
      safeQuery(
        `SELECT o.id, o.created_at AS date, o.order_number, o.total_amount, o.status, o.payment_method,
                u.full_name AS owner_name, u.phone_number AS owner_phone,
                (SELECT COALESCE(SUM(quantity), 0) FROM order_items WHERE order_id = o.id) AS item_count
         FROM orders o
         LEFT JOIN users u ON o.user_id = u.id
         ${rawSearch ? "WHERE u.full_name LIKE ? OR u.phone_number LIKE ? OR o.order_number LIKE ? OR CAST(o.id AS CHAR) LIKE ? OR o.status LIKE ?" : ""}
         ORDER BY o.created_at DESC
         LIMIT ${perTableLimit}`,
        rawSearch ? [like, like, like, like, like] : []
      ),
      safeQuery(
        `SELECT p.id, p.created_at AS date, p.name AS pet_name, p.species, p.breed,
                u.full_name AS owner_name, u.phone_number AS owner_phone
         FROM pets p
         LEFT JOIN users u ON p.user_id = u.id
         ${rawSearch ? "WHERE p.name LIKE ? OR u.full_name LIKE ? OR u.phone_number LIKE ? OR p.species LIKE ? OR p.breed LIKE ?" : ""}
         ORDER BY p.created_at DESC
         LIMIT ${perTableLimit}`,
        rawSearch ? [like, like, like, like, like] : []
      ),
      safeQuery(
        `SELECT b.id, b.published_at AS date, b.title, b.slug, b.category, b.author_name
         FROM blog_posts b
         WHERE b.is_published = 1
         ${rawSearch ? "AND (b.title LIKE ? OR b.author_name LIKE ? OR b.category LIKE ?)" : ""}
         ORDER BY b.published_at DESC
         LIMIT ${perTableLimit}`,
        rawSearch ? [like, like, like] : []
      ),
    ])

    const all = [
      ...medicalRows.map((m) => {
        const title = m.primary_diagnosis || m.chief_complaint || m.clinical_findings || "Clinical Visit"
        const detailParts = [
          m.chief_complaint ? `Complaint: ${m.chief_complaint}` : "",
          m.clinical_findings ? `Findings: ${m.clinical_findings}` : "",
          m.differential_diagnoses ? `Diagnosis: ${m.differential_diagnoses}` : "",
          m.treatment_interventions ? `Treatment: ${m.treatment_interventions}` : "",
          m.prescribed_medicines ? `Rx: ${m.prescribed_medicines}` : "",
          m.advice ? `Advice: ${m.advice}` : "",
        ].filter(Boolean)

        const searchTarget = m.owner_name || m.pet_name || ""
        return {
          uid: `medical-${m.id}`,
          type: "Medical",
          date: m.date,
          pet_name: m.pet_name || "Pet",
          owner_name: m.owner_name || null,
          owner_phone: m.owner_phone || null,
          title,
          description: detailParts.join(" · ") || "General veterinary consultation recorded",
          status: "Recorded",
          amount: null,
          staff: m.vet_name ? `Dr. ${m.vet_name}` : null,
          action_path: searchTarget ? `medical-records?search=${encodeURIComponent(searchTarget)}` : "medical-records",
          external_url: null,
        }
      }),
      ...testReportRows.map((tr) => ({
        uid: `test-${tr.id}`,
        type: "Test Report",
        date: tr.date,
        pet_name: tr.pet_name || "Pet",
        owner_name: tr.owner_name || null,
        owner_phone: tr.owner_phone || null,
        title: `Pathology Test Report #${tr.id}`,
        description: tr.vet_name ? `Ordered / Reviewed by Dr. ${tr.vet_name}` : "Diagnostic lab test report",
        status: "Completed",
        amount: null,
        staff: tr.vet_name ? `Dr. ${tr.vet_name}` : null,
        action_path: "test-reports",
        external_url: tr.share_token ? `/shared/report/${tr.share_token}` : null,
      })),
      ...vaccinationRows.map((v) => {
        const isFollowUp = v.vaccine_name === "Medical Follow-up" || v.vaccine_name === "Next Scheduled Vaccination"
        const itemType = isFollowUp ? "Reminder" : "Vaccination"
        const dueStr = v.next_due_date ? toLocalYMD(v.next_due_date) : null
        const details = [
          dueStr ? `Next due: ${dueStr}` : "",
          v.batch_number ? `Batch: ${v.batch_number}` : "",
          v.reminder_remarks ? `Remarks: ${v.reminder_remarks}` : "",
        ].filter(Boolean).join(" · ")
        const computedStatus = v.reminder_status || (v.next_due_date && new Date(v.next_due_date) < new Date() ? "Overdue" : "Scheduled")
        return {
          uid: `vacc-${v.id}`,
          type: itemType,
          date: v.date,
          pet_name: v.pet_name || "Pet",
          owner_name: v.owner_name || null,
          owner_phone: v.owner_phone || null,
          title: isFollowUp ? "Medical Follow-up Reminder" : `${v.vaccine_name || "Vaccine"} Vaccination`,
          description: details || (isFollowUp ? "Follow-up visit reminder" : "Vaccination entry recorded"),
          status: computedStatus,
          amount: null,
          staff: null,
          action_path: isFollowUp ? "reminders" : "vaccinations",
          external_url: null,
        }
      }),
      ...invoiceRows.map((inv) => ({
        uid: `inv-${inv.id}`,
        type: "Billing",
        date: inv.date,
        pet_name: inv.pet_name || null,
        owner_name: inv.owner_name || "Walk-in Customer",
        owner_phone: inv.owner_phone || null,
        title: `Invoice #INV-${String(inv.id).padStart(4, "0")}`,
        description: inv.items_summary || inv.notes || "Clinic billing invoice",
        status: inv.status || "Pending",
        amount: `NPR ${Number(inv.total_amount || 0).toFixed(2)}`,
        staff: null,
        action_path: "billing",
        external_url: null,
      })),
      ...consentRows.map((cf) => ({
        uid: `cf-${cf.id}`,
        type: "Consent Form",
        date: cf.date,
        pet_name: cf.pet_name || "Pet",
        owner_name: cf.owner_name || null,
        owner_phone: cf.owner_phone || null,
        title: `${cf.form_type || "Consent"} Form (#CF-${String(cf.id).padStart(4, "0")})`,
        description: "Signed client consent / waiver agreement",
        status: cf.status || "Signed",
        amount: null,
        staff: null,
        action_path: "consent-forms",
        external_url: cf.attachment_url || null,
      })),
      ...appointmentRows.map((a) => ({
        uid: `appt-${a.id}`,
        type: "Appointment",
        date: a.date,
        pet_name: a.pet_name || "Pet",
        owner_name: a.owner_name || null,
        owner_phone: a.owner_phone || null,
        title: a.service_name || `Appointment #${a.id}`,
        description: a.problem_description || "Scheduled clinic appointment",
        status: a.status || "pending",
        amount: null,
        staff: null,
        action_path: "appointments",
        external_url: null,
      })),
      ...orderRows.map((o) => ({
        uid: `ord-${o.id}`,
        type: "Order",
        date: o.date,
        pet_name: null,
        owner_name: o.owner_name || "Customer",
        owner_phone: o.owner_phone || null,
        title: `Shop Order #${o.order_number || o.id}`,
        description: `${o.item_count || 0} item(s) · Payment: ${o.payment_method || "Standard"}`,
        status: o.status || "pending",
        amount: `NPR ${Number(o.total_amount || 0).toFixed(2)}`,
        staff: null,
        action_path: "orders",
        external_url: null,
      })),
      ...petRows.map((p) => {
        const searchTarget = p.owner_name || p.pet_name || ""
        return {
          uid: `pet-${p.id}`,
          type: "Registration",
          date: p.date,
          pet_name: p.pet_name || "Pet",
          owner_name: p.owner_name || null,
          owner_phone: p.owner_phone || null,
          title: `Registered Pet: ${p.pet_name || "Pet"}`,
          description: `${p.species || "Pet"}${p.breed ? ` · ${p.breed}` : ""}`,
          status: "New",
          amount: null,
          staff: null,
          action_path: searchTarget ? `medical-records?search=${encodeURIComponent(searchTarget)}` : "medical-records",
          external_url: null,
        }
      }),
      ...blogRows.map((b) => ({
        uid: `blog-${b.id}`,
        type: "Blog",
        date: b.date,
        pet_name: null,
        owner_name: null,
        owner_phone: null,
        title: `Blog Post: ${b.title}`,
        description: b.category ? `Category: ${b.category}` : "Published article",
        status: "Published",
        amount: null,
        staff: b.author_name || null,
        action_path: "blog",
        external_url: b.slug ? `/blog/${b.slug}` : null,
      })),
    ]

    // Date range / exact date filtering
    const todayYMD = toLocalYMD(new Date())
    const nowMs = Date.now()
    const rangeMatched = all.filter((item) => {
      if (rawDate) {
        return toLocalYMD(item.date) === rawDate
      }
      if (rawRange === "today") {
        return toLocalYMD(item.date) === todayYMD
      }
      if (rawRange === "7d") {
        const ms = item.date ? new Date(item.date).getTime() : 0
        return ms >= nowMs - 7 * 24 * 60 * 60 * 1000
      }
      if (rawRange === "30d") {
        const ms = item.date ? new Date(item.date).getTime() : 0
        return ms >= nowMs - 30 * 24 * 60 * 60 * 1000
      }
      return true
    })

    // Counts per type (before applying rawType filter)
    const counts = { All: rangeMatched.length }
    for (const item of rangeMatched) {
      counts[item.type] = (counts[item.type] || 0) + 1
    }

    const typeMatched = rawType === "All"
      ? rangeMatched
      : rangeMatched.filter((item) => item.type === rawType)

    typeMatched.sort((a, b) => {
      const da = a.date ? new Date(a.date).getTime() : 0
      const db = b.date ? new Date(b.date).getTime() : 0
      return db - da
    })

    const sliced = typeMatched.slice(0, limit)
    return NextResponse.json(
      {
        activities: sliced,
        totalMatched: typeMatched.length,
        counts,
      },
      { headers: { "Cache-Control": "no-store" } }
    )
  } catch (error) {
    console.error("[v0] Admin Activities Error:", error)
    return NextResponse.json({ error: "Failed to fetch activities" }, { status: 500 })
  }
}
