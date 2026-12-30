"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Header from "@/components/header"
import Footer from "@/components/footer"
import Link from "next/link"
import { KeyRound, X, Eye, EyeOff } from "lucide-react"

export default function DashboardPage() {
  const router = useRouter()
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [isPwdModalOpen, setIsPwdModalOpen] = useState(false)
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPwd, setShowPwd] = useState(false)
  const [pwdSaving, setPwdSaving] = useState(false)
  const [pwdError, setPwdError] = useState("")
  const [pwdSuccess, setPwdSuccess] = useState("")

  useEffect(() => {
    const userData = localStorage.getItem("user")
    if (!userData) {
      router.push("/login")
      return
    }
    setUser(JSON.parse(userData))
    setLoading(false)
  }, [router])

  const handleLogout = () => {
    localStorage.removeItem("authToken")
    localStorage.removeItem("user")
    router.push("/")
  }

  const handleChangePassword = async (e) => {
    e.preventDefault()
    setPwdError("")
    setPwdSuccess("")
    if (newPassword.length < 6) {
      setPwdError("New password must be at least 6 characters.")
      return
    }
    if (newPassword !== confirmPassword) {
      setPwdError("New password and confirmation do not match.")
      return
    }
    setPwdSaving(true)
    try {
      const token = localStorage.getItem("authToken")
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      })
      const data = await res.json()
      if (res.ok) {
        setPwdSuccess("Password updated successfully!")
        setCurrentPassword("")
        setNewPassword("")
        setConfirmPassword("")
        setTimeout(() => setIsPwdModalOpen(false), 1200)
      } else {
        setPwdError(data.error || data.message || "Failed to update password")
      }
    } catch (err) {
      setPwdError("An unexpected error occurred.")
    } finally {
      setPwdSaving(false)
    }
  }

  if (loading) {
    return (
      <>
        <Header />
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
            <p>Loading...</p>
          </div>
        </div>
        <Footer />
      </>
    )
  }

  return (
    <>
      <Header />
      <main className="min-h-screen bg-muted/30 py-12">
        <div className="container-custom">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <div className="md:col-span-3 bg-card rounded-lg border border-border p-8">
              <h1 className="text-3xl font-bold mb-4">Welcome, {user?.fullName}!</h1>
              <p className="text-muted-foreground mb-6">
                Here's your personal dashboard where you can manage appointments, pets, and orders.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Link
                  href="/appointments"
                  className="p-6 bg-muted rounded-lg hover:border-accent border border-border transition-colors cursor-pointer"
                >
                  <div className="text-3xl mb-2">📅</div>
                  <h3 className="font-semibold mb-1">Appointments</h3>
                  <p className="text-sm text-muted-foreground">Book & manage appointments</p>
                </Link>
                <Link
                  href="/my-appointments"
                  className="p-6 bg-muted rounded-lg hover:border-accent border border-border transition-colors cursor-pointer"
                >
                  <div className="text-3xl mb-2">📋</div>
                  <h3 className="font-semibold mb-1">My Appointments</h3>
                  <p className="text-sm text-muted-foreground">View and cancel existing bookings</p>
                </Link>
                <Link
                  href="/my-pets"
                  className="p-6 bg-muted rounded-lg hover:border-accent border border-border transition-colors cursor-pointer"
                >
                  <div className="text-3xl mb-2">🐾</div>
                  <h3 className="font-semibold mb-1">My Pets</h3>
                  <p className="text-sm text-muted-foreground">Manage pet profiles</p>
                </Link>
                <Link
                  href="/orders"
                  className="p-6 bg-muted rounded-lg hover:border-accent border border-border transition-colors cursor-pointer"
                >
                  <div className="text-3xl mb-2">📦</div>
                  <h3 className="font-semibold mb-1">Orders</h3>
                  <p className="text-sm text-muted-foreground">View your orders</p>
                </Link>
              </div>
            </div>

            <div className="bg-card rounded-lg border border-border p-6">
              <h3 className="font-semibold mb-4">Account</h3>
              <ul className="space-y-3 text-sm">
                <li>
                  <button
                    onClick={() => {
                      setCurrentPassword("")
                      setNewPassword("")
                      setConfirmPassword("")
                      setPwdError("")
                      setPwdSuccess("")
                      setIsPwdModalOpen(true)
                    }}
                    className="text-primary hover:underline w-full text-left flex items-center gap-2 font-medium"
                  >
                    <KeyRound className="w-4 h-4" />
                    Change Password
                  </button>
                </li>
                <li>
                  <button onClick={handleLogout} className="text-red-500 hover:underline w-full text-left">
                    Logout
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </main>
      {isPwdModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-xl shadow-xl max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between">
              <h3 className="font-bold text-base flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-primary" />
                Change Password
              </h3>
              <button onClick={() => setIsPwdModalOpen(false)} className="text-muted-foreground hover:text-foreground">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleChangePassword} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-muted-foreground mb-1">Current Password</label>
                <div className="relative">
                  <input
                    type={showPwd ? "text" : "password"}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                    className="w-full px-3 py-2 pr-10 text-sm border border-border rounded-lg bg-background"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd(!showPwd)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                  >
                    {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-muted-foreground mb-1">New Password</label>
                <input
                  type={showPwd ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={6}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-background"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-muted-foreground mb-1">Confirm New Password</label>
                <input
                  type={showPwd ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={6}
                  className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-background"
                />
              </div>
              {pwdError && <p className="text-xs text-red-600 bg-red-50 px-3 py-2 rounded-lg">{pwdError}</p>}
              {pwdSuccess && <p className="text-xs text-green-700 bg-green-50 px-3 py-2 rounded-lg">{pwdSuccess}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setIsPwdModalOpen(false)} className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted">
                  Cancel
                </button>
                <button type="submit" disabled={pwdSaving} className="px-4 py-2 text-sm font-semibold rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
                  {pwdSaving ? "Saving..." : "Save Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <Footer />
    </>
  )
}
