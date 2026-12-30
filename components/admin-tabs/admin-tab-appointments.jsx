"use client"
import { fetchWithAuth } from "@/lib/api"

import { useState, useEffect } from "react"
import { AlertCircle } from "lucide-react"


export default function AdminTabAppointments() {
  const [appointments, setAppointments] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState("all")
  const [pendingCount, setPendingCount] = useState(0)

  useEffect(() => {
    let isMounted = true
    const controller = new AbortController()

    const fetchAppointments = async () => {
      setLoading(true)
      try {
        const url = filter === "all" ? "/api/appointments" : `/api/appointments?status=${filter}`
        const [listRes, pendingRes] = await Promise.all([
          fetchWithAuth(url, {
            signal: controller.signal,
            headers: {
              Authorization: `Bearer ${localStorage.getItem("adminToken")}`,
            },
          }),
          fetchWithAuth("/api/appointments?status=pending", {
            signal: controller.signal,
            headers: {
              Authorization: `Bearer ${localStorage.getItem("adminToken")}`,
            },
          }),
        ])
        if (listRes.ok) {
          const data = await listRes.json()
          if (isMounted) setAppointments(data)
        }
        if (pendingRes.ok) {
          const pData = await pendingRes.json()
          if (isMounted) setPendingCount(Array.isArray(pData) ? pData.length : 0)
        }
      } catch (error) {
        if (error.name === 'AbortError') {
          console.log("Fetch aborted due to unmount");
        } else {
          console.error("[v0] Error fetching appointments:", error)
        }
      } finally {
        if (isMounted) setLoading(false)
      }
    }

    fetchAppointments()

    return () => {
      isMounted = false
      controller.abort()
    }
  }, [filter])

  const updateAppointmentStatus = async (appointmentId, newStatus) => {
    try {
      const prevAppt = appointments.find(a => a.id === appointmentId)
      const response = await fetchWithAuth(`/api/appointments/${appointmentId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("adminToken")}`,
        },
        body: JSON.stringify({ status: newStatus }),
      })
      if (response.ok) {
        // Optimistically update the UI to avoid needing to re-fetch
        setAppointments(prev => prev.map(appt => 
          appt.id === appointmentId ? { ...appt, status: newStatus } : appt
        ))
        if (prevAppt && prevAppt.status !== newStatus) {
          if (prevAppt.status === "pending") setPendingCount(c => Math.max(0, c - 1))
          else if (newStatus === "pending") setPendingCount(c => c + 1)
        }
        window.dispatchEvent(new Event("admin-notifications-refresh"))
      }
    } catch (error) {
      console.error("[v0] Error updating appointment:", error)
    }
  }

  const getStatusColor = (status) => {
    const colors = {
      pending: "bg-yellow-100 text-yellow-800",
      confirmed: "bg-blue-100 text-blue-800",
      completed: "bg-green-100 text-green-800",
      cancelled: "bg-red-100 text-red-800",
    }
    return colors[status] || "bg-gray-100 text-gray-800"
  }

  return (
    <div className="space-y-6">
      {pendingCount > 0 && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-md flex items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-red-500 animate-bounce shrink-0" />
            <div>
              <p className="text-red-800 font-bold text-sm">Pending Appointments</p>
              <p className="text-red-700 text-xs mt-0.5">
                You have {pendingCount} pending {pendingCount === 1 ? "appointment" : "appointments"} awaiting confirmation.
              </p>
            </div>
          </div>
          {filter !== "pending" && (
            <button
              type="button"
              onClick={() => setFilter("pending")}
              className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-md transition-colors shrink-0"
            >
              View Pending
            </button>
          )}
        </div>
      )}

      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold">Manage Appointments</h2>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="px-3 py-1.5 border border-border rounded-lg bg-background text-sm font-semibold focus:outline-none focus:ring-1 focus:ring-primary"
        >
          <option value="all">All Appointments</option>
          <option value="pending">Pending</option>
          <option value="confirmed">Confirmed</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {loading ? (
        <div className="text-center py-8">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      ) : appointments.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground bg-background border border-border rounded-lg p-6">
          No appointments found.
        </div>
      ) : (
        <div className="bg-background border border-border rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-muted/50 border-b border-border">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">ID</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Pet Owner</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Pet</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Service</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Date</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {appointments.map((appt, index) => (
                  <tr key={index} className="hover:bg-muted/30">
                    <td className="px-6 py-4 whitespace-nowrap font-mono text-xs text-muted-foreground">#{appt.id}</td>
                    <td className="px-6 py-4 whitespace-nowrap font-medium">{appt.userFullName}</td>
                    <td className="px-6 py-4 whitespace-nowrap">{appt.petName}</td>
                    <td className="px-6 py-4 whitespace-nowrap">{appt.serviceName}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-muted-foreground">
                      {appt.appointment_date || appt.appointmentDate ? new Date(appt.appointment_date || appt.appointmentDate).toLocaleString() : "-"}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${getStatusColor(appt.status)}`}>
                        {appt.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <select
                        value={appt.status}
                        onChange={(e) => updateAppointmentStatus(appt.id, e.target.value)}
                        className="px-2 py-1 text-xs border border-border rounded bg-background focus:outline-none focus:ring-1 focus:ring-primary"
                      >
                        <option value="pending">Pending</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
