"use client"
import { fetchWithAuth } from "@/lib/api"

import { useState, useEffect } from "react"
import { useRouter, usePathname } from "next/navigation"
import Link from "next/link"
import { 

  Activity, 
  Users, 
  Stethoscope, 
  FileText, 
  Syringe, 
  DollarSign, 
  Package, 
  TrendingUp, 
  Bell, 
  Shield, 
  LogOut, 
  User, 
  Menu, 
  X, 
  Heart,
  ChevronRight,
  ClipboardCheck,
  Calendar,
  ShoppingCart,
  BookOpen,
  Wrench,
  UserCheck,
  Image,
  Star,
  FlaskConical,
  KeyRound,
  Eye,
  EyeOff
} from "lucide-react"

export default function AdminDashboardLayout({ children }) {
  const router = useRouter()
  const pathname = usePathname()
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [admin, setAdmin] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [remindersCount, setRemindersCount] = useState(0)
  const [appointmentsCount, setAppointmentsCount] = useState(0)
  const [ordersCount, setOrdersCount] = useState(0)

  // Change password modal state
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false)
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showCurrentPwd, setShowCurrentPwd] = useState(false)
  const [showNewPwd, setShowNewPwd] = useState(false)
  const [pwdLoading, setPwdLoading] = useState(false)
  const [pwdError, setPwdError] = useState("")
  const [pwdSuccess, setPwdSuccess] = useState("")

  useEffect(() => {
    const fetchNotificationCount = async () => {
      try {
        const [remRes, apptRes, ordRes] = await Promise.allSettled([
          fetchWithAuth("/api/admin/reminders"),
          fetchWithAuth("/api/appointments?status=pending"),
          fetchWithAuth("/api/orders?status=pending"),
        ])

        if (remRes.status === "fulfilled" && remRes.value.ok) {
          const data = await remRes.value.json()
          const today = new Date()
          today.setHours(0, 0, 0, 0)
          const twoDaysFromNow = new Date(today.getTime() + 2 * 24 * 60 * 60 * 1000)
          twoDaysFromNow.setHours(23, 59, 59, 999)

          const dueSoon = (Array.isArray(data) ? data : []).filter(r => {
            const dueDate = new Date(r.next_due_date)
            return dueDate <= twoDaysFromNow
          })
          setRemindersCount(dueSoon.length)
        }

        if (apptRes.status === "fulfilled" && apptRes.value.ok) {
          const apptData = await apptRes.value.json()
          setAppointmentsCount(Array.isArray(apptData) ? apptData.length : 0)
        }

        if (ordRes.status === "fulfilled" && ordRes.value.ok) {
          const ordData = await ordRes.value.json()
          setOrdersCount(Array.isArray(ordData) ? ordData.length : 0)
        }
      } catch (err) {
        console.error("Error fetching notification counts:", err)
      }
    }

    if (isLoggedIn) {
      fetchNotificationCount()
      const interval = setInterval(fetchNotificationCount, 15000)
      window.addEventListener("admin-notifications-refresh", fetchNotificationCount)
      return () => {
        clearInterval(interval)
        window.removeEventListener("admin-notifications-refresh", fetchNotificationCount)
      }
    }
  }, [isLoggedIn])

  useEffect(() => {
    // Check if admin is logged in
    const adminToken = localStorage.getItem("adminToken")
    const adminData = localStorage.getItem("admin")

    if (!adminToken || !adminData) {
      router.push("/admin/login")
      return
    }

    try {
      const parsed = JSON.parse(adminData)
      setAdmin(parsed)
      setIsLoggedIn(true)

      const correctPrefix = parsed.role === "vet" ? "/vet" : parsed.role === "reception" ? "/receptionist" : "/admin"

      if (pathname !== "/admin/login") {
        if (pathname.startsWith("/admin") && correctPrefix !== "/admin") {
          const relativePath = pathname.substring(6)
          router.push(`${correctPrefix}${relativePath}`)
          return
        }
        if (pathname.startsWith("/vet") && correctPrefix !== "/vet") {
          const relativePath = pathname.substring(4)
          router.push(`${correctPrefix}${relativePath}`)
          return
        }
        if (pathname.startsWith("/receptionist") && correctPrefix !== "/receptionist") {
          const relativePath = pathname.substring(13)
          router.push(`${correctPrefix}${relativePath}`)
          return
        }
      }

      // Guard: Redirect vet roles trying to access admin-only tabs
      if (parsed.role === "vet") {
        const restricted = ["billing", "inventory", "users"]
        const isRestricted = restricted.some(
          (tab) => pathname === `/vet/${tab}` || pathname.startsWith(`/vet/${tab}/`)
        )
        if (isRestricted) {
          router.push("/vet")
        }
      }

      // Guard: Redirect reception roles trying to access users tab
      if (parsed.role === "reception") {
        const restricted = ["users"]
        const isRestricted = restricted.some(
          (tab) => pathname === `/receptionist/${tab}` || pathname.startsWith(`/receptionist/${tab}/`)
        )
        if (isRestricted) {
          router.push("/receptionist")
        }
      }
    } catch (error) {
      console.error("[v0] Error parsing admin data:", error)
      localStorage.removeItem("adminToken")
      localStorage.removeItem("admin")
      router.push("/admin/login")
    } finally {
      setLoading(false)
    }
  }, [router, pathname])

  const handleLogout = () => {
    localStorage.removeItem("adminToken")
    localStorage.removeItem("admin")
    router.push("/admin/login")
  }

  const openPasswordModal = () => {
    setCurrentPassword("")
    setNewPassword("")
    setConfirmPassword("")
    setShowCurrentPwd(false)
    setShowNewPwd(false)
    setPwdError("")
    setPwdSuccess("")
    setIsPasswordModalOpen(true)
  }

  const handleChangePassword = async (e) => {
    e.preventDefault()
    setPwdError("")
    setPwdSuccess("")

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPwdError("Please fill in all password fields.")
      return
    }
    if (newPassword.length < 6) {
      setPwdError("New password must be at least 6 characters long.")
      return
    }
    if (newPassword !== confirmPassword) {
      setPwdError("New password and confirmation do not match.")
      return
    }

    setPwdLoading(true)
    try {
      const res = await fetchWithAuth("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      })
      const data = await res.json()
      if (res.ok) {
        setPwdSuccess("Password changed successfully!")
        setCurrentPassword("")
        setNewPassword("")
        setConfirmPassword("")
        setTimeout(() => setIsPasswordModalOpen(false), 1200)
      } else {
        setPwdError(data.error || data.message || "Failed to change password.")
      }
    } catch (err) {
      console.error("Change password error:", err)
      setPwdError("An unexpected error occurred.")
    } finally {
      setPwdLoading(false)
    }
  }

  // Tabs restricted to admin-only
  const adminOnlyTabs = ['billing', 'inventory', 'users']

  const prefix = admin?.role === 'vet' ? '/vet' : admin?.role === 'reception' ? '/receptionist' : '/admin'

  const allTabs = [
    { id: "overview", label: "Overview", path: `${prefix}`, icon: Activity },
    { id: "appointments", label: "Appointments", path: `${prefix}/appointments`, icon: Calendar },
    { id: "reminders", label: "Reminders", path: `${prefix}/reminders`, icon: Bell },
    { id: "medical_records", label: "Medical Records", path: `${prefix}/medical-records`, icon: FileText },
    // Hidden from admin sidebar per request — routes, components, and database data remain intact
    // { id: "vaccinations", label: "Vaccinations", path: `${prefix}/vaccinations`, icon: Syringe },
    { id: "consent_forms", label: "Consent Forms", path: `${prefix}/consent-forms`, icon: ClipboardCheck },
    { id: "test_reports", label: "Test Reports", path: `${prefix}/test-reports`, icon: FlaskConical },
    { id: "billing", label: "Billing", path: `${prefix}/billing`, icon: DollarSign },
    { id: "inventory", label: "Inventory", path: `${prefix}/inventory`, icon: Package },
    { id: "orders", label: "Orders", path: `${prefix}/orders`, icon: ShoppingCart },
    { id: "blog", label: "Blog Posts", path: `${prefix}/blog`, icon: BookOpen },
    { id: "services", label: "Services", path: `${prefix}/services`, icon: Wrench },
    { id: "team", label: "Team", path: `${prefix}/team`, icon: UserCheck },
    { id: "images", label: "Images", path: `${prefix}/images`, icon: Image },
    { id: "reviews", label: "Reviews", path: `${prefix}/reviews`, icon: Star },
    { id: "reports", label: "Reports", path: `${prefix}/reports`, icon: TrendingUp },
    { id: "users", label: "Users (Staff)", path: `${prefix}/users`, icon: Shield },
  ]

  const roleTabs = admin?.role === 'vet'
    ? allTabs.filter(tab => !adminOnlyTabs.includes(tab.id))
    : admin?.role === 'reception'
      ? allTabs.filter(tab => tab.id !== 'users')
      : allTabs

  // Apply per-user allowed_tabs filter (admin role always gets full access)
  const tabs = (() => {
    if (admin?.role === 'admin') return roleTabs
    const allowedTabs = admin?.allowed_tabs
    if (!allowedTabs || !Array.isArray(allowedTabs) || allowedTabs.length === 0) return roleTabs
    return roleTabs.filter(tab => tab.id === 'overview' || allowedTabs.includes(tab.id))
  })()

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <div className="relative inline-block">
            <div className="w-16 h-16 rounded-full border-4 border-blue-200 border-t-blue-600 animate-spin"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <Heart className="w-6 h-6 text-blue-600 animate-pulse" />
            </div>
          </div>
          <p className="mt-4 text-sm font-semibold text-slate-500">Loading dashboard...</p>
        </div>
      </main>
    )
  }

  if (!isLoggedIn || !admin) {
    return null
  }

  // Get current tab label
  const activeTab = tabs.find(tab => tab.id === 'overview' ? pathname === prefix : pathname === tab.path || pathname.startsWith(tab.path + '/'))
  const pageTitle = activeTab ? activeTab.label : (admin.role === 'vet' ? 'Veterinarian Dashboard' : admin.role === 'reception' ? 'Receptionist Dashboard' : 'Admin Dashboard')

  return (
    <div className="h-screen bg-slate-50 flex overflow-hidden">
      {/* ===== SIDEBAR (DESKTOP) ===== */}
      <aside className="hidden lg:flex flex-col w-64 bg-blue-950 text-white shrink-0 border-r border-blue-900 h-full overflow-hidden no-print">
        {/* Brand Logo */}
        <div className="h-16 border-b border-blue-900 bg-blue-950">
          <Link href="/" className="flex items-center px-6 h-full gap-3 hover:opacity-85 transition-opacity">
            <img src="/logo.png" alt="HappyPets Logo" className="w-8 h-8 object-contain bg-white rounded-lg p-0.5" />
            <div>
              <span className="font-black text-lg tracking-tight text-white block">HappyPets</span>
              <span className="text-[10px] text-blue-300 font-bold tracking-wider uppercase -mt-1 block">
                {admin.role === 'admin' ? 'Admin Panel' : admin.role === 'vet' ? 'Vet Panel' : admin.role === 'reception' ? 'Reception Panel' : admin.role === 'client' ? 'Client Panel' : `${admin.role} Panel`}
              </span>
            </div>
          </Link>
        </div>

        {/* Sidebar Tabs */}
        <nav className="sidebar-scroll flex-1 px-4 py-6 space-y-1 overflow-y-auto">
          {tabs.map((tab) => {
            const isActive = tab.id === 'overview' ? pathname === prefix : pathname === tab.path || pathname.startsWith(tab.path + '/')
            const badgeCount = tab.id === 'reminders' ? remindersCount : tab.id === 'appointments' ? appointmentsCount : tab.id === 'orders' ? ordersCount : 0
            return (
              <Link
                key={tab.id}
                href={tab.path}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 text-sm font-semibold ${
                  isActive
                    ? "bg-blue-600 text-white shadow-lg shadow-blue-950/20"
                    : "text-blue-200/70 hover:bg-blue-900/50 hover:text-white"
                }`}
              >
                <tab.icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-blue-300/60'}`} />
                <span>{tab.label}</span>
                {badgeCount > 0 && (
                  <span className="ml-auto bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full animate-pulse">
                    {badgeCount}
                  </span>
                )}
                {isActive && badgeCount === 0 && <ChevronRight className="w-3.5 h-3.5 ml-auto text-white" />}
              </Link>
            )
          })}
        </nav>

        {/* Bottom Banner */}
        <div className="p-4 border-t border-blue-900 bg-blue-950/40 text-center">
          <div className="text-[10px] text-blue-300/50 font-bold uppercase tracking-wider">HappyPets VPMS v2.0</div>
        </div>
      </aside>

      {/* ===== MOBILE SIDEBAR DRAWER ===== */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden bg-slate-900/50 backdrop-blur-sm">
          <div className="w-64 bg-blue-950 text-white flex flex-col animate-in slide-in-from-left duration-200">
            <div className="h-16 flex items-center justify-between px-6 border-b border-blue-900 bg-blue-950">
              <Link href="/" onClick={() => setSidebarOpen(false)} className="flex items-center gap-3 hover:opacity-85 transition-opacity">
                <img src="/logo.png" alt="HappyPets Logo" className="w-8 h-8 object-contain bg-white rounded-lg p-0.5" />
                <span className="font-black text-lg tracking-tight text-white">HappyPets</span>
              </Link>
              <button onClick={() => setSidebarOpen(false)} className="p-1 hover:bg-blue-900 rounded-lg">
                <X className="w-5 h-5 text-blue-300" />
              </button>
            </div>
            <nav className="sidebar-scroll flex-1 px-4 py-6 space-y-1 overflow-y-auto">
              {tabs.map((tab) => {
                const isActive = tab.id === 'overview' ? pathname === prefix : pathname === tab.path || pathname.startsWith(tab.path + '/')
                const badgeCount = tab.id === 'reminders' ? remindersCount : tab.id === 'appointments' ? appointmentsCount : tab.id === 'orders' ? ordersCount : 0
                return (
                  <Link
                    key={tab.id}
                    href={tab.path}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all text-sm font-semibold ${
                      isActive
                        ? "bg-blue-600 text-white"
                        : "text-blue-200/70 hover:bg-blue-900/50 hover:text-white"
                    }`}
                  >
                    <tab.icon className="w-4 h-4 shrink-0" />
                    <span>{tab.label}</span>
                    {badgeCount > 0 && (
                      <span className="ml-auto bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full animate-pulse">
                        {badgeCount}
                      </span>
                    )}
                  </Link>
                )
              })}
            </nav>
          </div>
          <div className="flex-1" onClick={() => setSidebarOpen(false)}></div>
        </div>
      )}

      {/* ===== MAIN CONTENT WRAPPER ===== */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* ===== TOP BAR / HEADER ===== */}
        <header className="h-16 bg-white border-b border-slate-200/80 flex items-center justify-between px-6 sticky top-0 z-40 no-print">
          <div className="flex items-center gap-4">
            {/* Mobile Menu Toggle */}
            <button 
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 hover:bg-slate-100 rounded-xl transition-colors text-slate-600"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">{pageTitle}</h1>
          </div>

          {/* User Profile and Logout options */}
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-blue-100 border border-blue-200 flex items-center justify-center text-blue-600 font-bold text-sm shrink-0">
                {admin.fullName?.charAt(0)?.toUpperCase() || <User className="w-4 h-4" />}
              </div>
              <div className="hidden sm:block text-left">
                <div className="text-sm font-semibold text-slate-800 leading-tight">{admin.fullName}</div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="inline-block text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded-md uppercase tracking-wider">
                    {admin.role === 'admin' ? 'Administrator' : admin.role === 'vet' ? 'Veterinarian' : admin.role === 'reception' ? 'Receptionist' : admin.role === 'client' ? 'Client' : admin.role}
                  </span>
                </div>
              </div>
            </div>
            
            <div className="h-6 w-px bg-slate-200"></div>

            <button
              onClick={openPasswordModal}
              className="flex items-center gap-2 px-3 py-1.5 hover:bg-blue-50 text-slate-600 hover:text-blue-600 rounded-xl transition-all duration-200 text-sm font-medium"
              title="Change Password"
            >
              <KeyRound className="w-4 h-4" />
              <span className="hidden md:inline">Change Password</span>
            </button>

            <button 
              onClick={handleLogout}
              className="flex items-center gap-2 px-3 py-1.5 hover:bg-red-50 text-slate-600 hover:text-red-600 rounded-xl transition-all duration-200 text-sm font-medium"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden md:inline">Logout</span>
            </button>
          </div>
        </header>

        {/* ===== TAB CONTENT AREA ===== */}
        <main className="flex-1 p-6 overflow-y-auto">
          {children}
        </main>
      </div>

      {/* ===== CHANGE PASSWORD MODAL ===== */}
      {isPasswordModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-blue-600" />
                <h3 className="text-base font-bold text-slate-900">Change Password</h3>
              </div>
              <button
                onClick={() => setIsPasswordModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-200/60"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleChangePassword} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">Current Password</label>
                <div className="relative">
                  <input
                    type={showCurrentPwd ? "text" : "password"}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                    className="w-full px-3 py-2 pr-10 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPwd(!showCurrentPwd)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showCurrentPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">New Password</label>
                <div className="relative">
                  <input
                    type={showNewPwd ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full px-3 py-2 pr-10 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    required
                    minLength={6}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPwd(!showNewPwd)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">Confirm New Password</label>
                <input
                  type={showNewPwd ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  required
                  minLength={6}
                />
              </div>

              {pwdError && (
                <div className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {pwdError}
                </div>
              )}
              {pwdSuccess && (
                <div className="text-xs font-semibold text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
                  {pwdSuccess}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsPasswordModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={pwdLoading}
                  className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-xl shadow-sm transition-colors"
                >
                  {pwdLoading ? "Updating..." : "Update Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
