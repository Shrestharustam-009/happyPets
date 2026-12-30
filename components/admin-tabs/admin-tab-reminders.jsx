"use client"
import { fetchWithAuth } from "@/lib/api"
import Link from "next/link"
import { useState, useEffect } from "react"
import { Bell, Mail, Phone, Clock, CheckCircle2, AlertCircle, X, FileText, Search } from "lucide-react"


export default function AdminTabReminders() {
  const [reminders, setReminders] = useState([])
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(null) // ID of reminder being sent
  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false)
  const [activeReminderId, setActiveReminderId] = useState(null)
  const [searchQuery, setSearchQuery] = useState("")

  useEffect(() => {
    fetchReminders()
  }, [])

  const fetchReminders = async () => {
    try {
      setLoading(true)
      const res = await fetchWithAuth("/api/admin/reminders")
      if (res.ok) {
        const data = await res.json()
        setReminders(data)
      }
    } catch (error) {
      console.error("Failed to fetch reminders:", error)
    } finally {
      setLoading(false)
    }
  }

  const sendReminder = async (vaccination_id, pet_id, client_id) => {
    try {
      setSending(vaccination_id)
      const res = await fetchWithAuth("/api/admin/reminders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          vaccination_id,
          pet_id,
          client_id,
          type: "Email"
        }),
      })

      if (res.ok) {
        // Refresh the list to show it as sent
        await fetchReminders()
      } else {
        alert("Failed to send reminder.")
      }
    } catch (error) {
      console.error("Error sending reminder:", error)
    } finally {
      setSending(null)
    }
  }

  const sendAllDue = async () => {
    const dueReminders = reminders.filter(r => !r.last_sent_date || new Date(r.last_sent_date) < new Date(Date.now() - 7 * 24 * 60 * 60 * 1000))
    if (dueReminders.length === 0) {
      alert("No pending reminders to send.")
      return
    }

    if (confirm(`Are you sure you want to send ${dueReminders.length} reminders?`)) {
      for (const r of dueReminders) {
        await sendReminder(r.vaccination_id, r.pet_id, r.client_id)
      }
      alert("All pending reminders have been processed!")
    }
  }

  const updateReminderStatus = async (id, status) => {
    try {
      const res = await fetchWithAuth(`/api/admin/reminders/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reminder_status: status })
      });
      if (res.ok) {
        if (status === 'Complete') {
          setReminders(prev => prev.filter(r => r.vaccination_id !== id));
        } else {
          setReminders(prev => prev.map(r => r.vaccination_id === id ? { ...r, reminder_status: status } : r));
        }
        window.dispatchEvent(new Event("admin-notifications-refresh"))
      }
    } catch (err) {
      console.error(err);
    }
  }

  const deleteReminder = async (id) => {
    if (!confirm("Are you sure you want to permanently delete this reminder?")) return;
    try {
      const res = await fetchWithAuth(`/api/admin/reminders/${id}`, { method: "DELETE" });
      if (res.ok) {
        setReminders(prev => prev.filter(r => r.vaccination_id !== id));
        window.dispatchEvent(new Event("admin-notifications-refresh"))
      } else {
        alert("Failed to delete reminder");
      }
    } catch (err) {
      console.error("Failed to delete reminder:", err);
    }
  }

  const handleAddRemark = (id) => {
    setActiveReminderId(id)
    setIsNoteModalOpen(true)
  }

  const handleSaveNote = async (text) => {
    if (!activeReminderId) return
    const res = await fetchWithAuth(`/api/admin/reminders/${activeReminderId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reminder_remarks: text })
    });
    if (res.ok) {
      setReminders(prev => prev.map(r => r.vaccination_id === activeReminderId ? { ...r, reminder_remarks: text } : r));
    } else {
      alert("Failed to save note.")
      throw new Error("Save failed")
    }
  }

  const getStatusBadge = (lastSentDate, nextDueDate) => {
    const now = new Date()
    const dueDate = new Date(nextDueDate)
    const isOverdue = dueDate < now

    // If sent within the last 7 days, consider it "Sent"
    const recentlySent = lastSentDate && new Date(lastSentDate) > new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)

    if (recentlySent) {
      return <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-100 text-green-800 text-xs font-bold rounded-md border border-green-200"><CheckCircle2 className="w-3 h-3" /> Sent</span>
    } else if (isOverdue) {
      return <span className="inline-flex items-center gap-1 px-2 py-1 bg-red-100 text-red-800 text-xs font-bold rounded-md border border-red-200"><AlertCircle className="w-3 h-3" /> Overdue</span>
    } else {
      return <span className="inline-flex items-center gap-1 px-2 py-1 bg-yellow-100 text-yellow-800 text-xs font-bold rounded-md border border-yellow-200"><Clock className="w-3 h-3" /> Pending</span>
    }
  }

  const isRecentlySent = (lastSentDate) => {
    if (!lastSentDate) return false
    return new Date(lastSentDate) > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
  }

  const dueSoonCount = reminders.filter(r => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const twoDaysFromNow = new Date(today.getTime() + 2 * 24 * 60 * 60 * 1000)
    twoDaysFromNow.setHours(23, 59, 59, 999)
    const dueDate = new Date(r.next_due_date)
    return dueDate <= twoDaysFromNow
  }).length

  const filteredReminders = reminders.filter(r => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      (r.pet_name && r.pet_name.toLowerCase().includes(q)) ||
      (r.client_name && r.client_name.toLowerCase().includes(q)) ||
      (r.client_phone && r.client_phone.toLowerCase().includes(q)) ||
      (r.vaccine_name && r.vaccine_name.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      {dueSoonCount > 0 && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-md flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-red-500 animate-bounce shrink-0" />
            <div>
              <p className="text-red-800 font-bold text-sm">Critical Reminders Pending</p>
              <p className="text-red-700 text-xs mt-0.5">
                You have {dueSoonCount} {dueSoonCount === 1 ? "reminder" : "reminders"} due in the next 2 days (or overdue) that require a follow-up.
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Bell className="w-6 h-6 text-primary" />
            Automated Reminders
          </h2>
          <p className="text-muted-foreground text-sm mt-1">
            Track upcoming vaccinations and medical follow-ups, and send email/SMS reminders to clients.

          </p>
        </div>
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search patients, clients..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm border border-border rounded-md bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
            />
          </div>
          <button
            onClick={sendAllDue}
            className="bg-primary text-primary-foreground hover:bg-primary/90 font-bold py-2 px-6 rounded-md shadow-sm transition-colors flex items-center gap-2 shrink-0"
          >
            <Mail className="w-4 h-4" />
            Send All
          </button>
        </div>
      </div>

      <div className="bg-background rounded-lg border border-border shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px] text-sm">
            <thead className="bg-muted/50 border-b border-border">
              <tr>
                <th className="px-3 py-3 text-left font-bold text-muted-foreground uppercase tracking-wider">Patient & Client</th>
                <th className="px-3 py-3 text-left font-bold text-muted-foreground uppercase tracking-wider">Contact</th>
                <th className="px-3 py-3 text-left font-bold text-muted-foreground uppercase tracking-wider">Due Service</th>
                <th className="px-3 py-3 text-center font-bold text-muted-foreground uppercase tracking-wider">Status</th>
                <th className="px-3 py-3 text-left font-bold text-muted-foreground uppercase tracking-wider">Remarks</th>
                <th className="px-3 py-3 text-center font-bold text-muted-foreground uppercase tracking-wider">Action</th>
                <th className="px-3 py-3 text-center font-bold text-muted-foreground uppercase tracking-wider">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr><td colSpan="7" className="px-3 py-12 text-center text-muted-foreground">Loading reminders queue...</td></tr>
              ) : filteredReminders.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-3 py-12 text-center text-muted-foreground">
                    <CheckCircle2 className="w-8 h-8 text-green-500 mx-auto mb-2 opacity-50" />
                    {searchQuery ? "No reminders match your search." : "No upcoming reminders for the next 30 days!"}
                  </td>
                </tr>
              ) : (
                filteredReminders.map((r) => (
                  <tr key={r.vaccination_id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-3 py-3">
                      <Link 
                        href={`/admin/medical-records?search=${encodeURIComponent(r.client_name)}`} 
                        className="group block hover:bg-muted/50 p-1 -ml-1 rounded transition-colors cursor-pointer"
                        title="View Medical Records"
                      >
                        <div className="font-bold text-primary group-hover:underline text-sm">{r.pet_name}</div>
                        <div className="text-xs text-muted-foreground group-hover:text-primary/70 transition-colors">Owner: {r.client_name}</div>
                      </Link>
                    </td>
                    <td className="px-3 py-3 text-sm">
                      <div className="flex items-center gap-1 text-xs text-foreground mb-1"><Mail className="w-3 h-3 text-muted-foreground shrink-0" /> <span className="break-all">{r.client_email}</span></div>
                      <div className="flex items-center gap-1 text-xs text-muted-foreground"><Phone className="w-3 h-3 shrink-0" /> {r.client_phone || 'N/A'}</div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-medium text-foreground break-words">
                        {r.vaccine_name} <span className="text-muted-foreground text-[10px] font-bold tracking-wider uppercase ml-1">({(r.vaccine_name === 'Medical Follow-up' || r.vaccine_name === 'Next Scheduled Vaccination') ? 'Follow-up' : 'Vaccination'})</span>
                      </div>
                      <div className={`text-xs font-semibold ${new Date(r.next_due_date) < new Date() ? 'text-red-500' : 'text-orange-500'}`}>
                        Due: {new Date(r.next_due_date).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-center whitespace-nowrap">
                      <div className="flex flex-col items-center gap-2">
                        {getStatusBadge(r.last_sent_date, r.next_due_date)}
                        <select 
                          value={r.reminder_status || 'Pending'}
                          onChange={(e) => updateReminderStatus(r.vaccination_id, e.target.value)}
                          className="text-xs border border-border rounded px-2 py-1 bg-background w-24"
                        >
                          <option value="Pending">Pending</option>
                          <option value="Complete">Complete</option>
                        </select>
                      </div>
                      {r.last_sent_date && (
                        <div className="text-[10px] text-muted-foreground mt-2">Last sent: {new Date(r.last_sent_date).toLocaleDateString()}</div>
                      )}
                    </td>
                    <td className="px-3 py-3 text-sm whitespace-normal max-w-[150px]">
                      <div className="text-muted-foreground text-xs line-clamp-2 mb-1" title={r.reminder_remarks}>
                        {r.reminder_remarks || <span className="italic opacity-50">No remarks</span>}
                      </div>
                      <button 
                        onClick={() => handleAddRemark(r.vaccination_id)}
                        className="text-primary hover:underline font-semibold text-xs"
                      >
                        {r.reminder_remarks ? "Edit Note" : "+ Add Note"}
                      </button>
                    </td>
                    <td className="px-3 py-3 text-center whitespace-nowrap">
                      <button
                        onClick={() => sendReminder(r.vaccination_id, r.pet_id, r.client_id)}
                        disabled={isRecentlySent(r.last_sent_date) || sending === r.vaccination_id}
                        className={`px-3 py-1.5 font-semibold rounded-md border transition-colors text-xs flex items-center justify-center w-full gap-2
                          ${isRecentlySent(r.last_sent_date)
                            ? 'bg-muted text-muted-foreground border-transparent cursor-not-allowed opacity-50'
                            : 'bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground border-primary/20'}`}
                      >
                        {sending === r.vaccination_id ? (
                          <><div className="w-3 h-3 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin"></div> Sending...</>
                        ) : isRecentlySent(r.last_sent_date) ? (
                          <><CheckCircle2 className="w-3 h-3" /> Sent</>
                        ) : (
                          <><Mail className="w-3 h-3" /> Send Email</>
                        )}
                      </button>
                    </td>
                    <td className="px-3 py-3 text-center whitespace-nowrap">
                      <button
                        onClick={() => deleteReminder(r.vaccination_id)}
                        className="p-1.5 text-red-500 hover:bg-red-50 hover:text-red-700 rounded transition-colors inline-flex items-center justify-center"
                        title="Remove Reminder"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      {/* Note Modal */}
      <NoteModal
        isOpen={isNoteModalOpen}
        initialText={reminders.find(r => r.vaccination_id === activeReminderId)?.reminder_remarks || ""}
        onSave={handleSaveNote}
        onClose={() => {
          setIsNoteModalOpen(false)
          setActiveReminderId(null)
        }}
      />
    </div>
  )
}

function NoteModal({ isOpen, initialText, onSave, onClose }) {
  const [text, setText] = useState(initialText || "")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setText(initialText || "")
  }, [initialText, isOpen])

  if (!isOpen) return null

  const handleSave = async () => {
    try {
      setSaving(true)
      await onSave(text)
      onClose()
    } catch (err) {
      console.error(err)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-background border border-border rounded-xl shadow-2xl max-w-md w-full overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="p-6 border-b border-border flex items-center justify-between">
          <h3 className="text-lg font-bold flex items-center gap-2">
            <FileText className="w-5 h-5 text-primary" />
            Reminder Note & Remarks
          </h3>
          <button 
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-lg hover:bg-muted"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6">
          <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">Remarks / Notes</label>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write down any notes here (e.g. client requested call back next week, phone was busy, etc.)..."
            className="w-full min-h-[140px] px-3 py-2 text-sm border border-border rounded-lg bg-background text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-none"
            maxLength={1000}
          />
          <div className="text-right text-[10px] text-muted-foreground mt-1">
            {text.length}/1000 characters
          </div>
        </div>
        <div className="flex justify-end gap-3 px-6 py-4 bg-muted/50 border-t border-border">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-border rounded-md text-sm font-semibold hover:bg-muted transition-colors text-foreground"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 bg-primary hover:bg-primary/95 text-primary-foreground font-semibold rounded-md text-sm shadow-sm transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            {saving ? (
              <>
                <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin"></div>
                Saving...
              </>
            ) : (
              "Save Note"
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
