"use client"
import { fetchWithAuth } from "@/lib/api"

import { useState, useEffect } from "react"
import { Users, FileText, Activity, AlertTriangle, TrendingUp, Package, Clock, ArrowRight, UserPlus, FilePlus, Bell, CalendarCheck, Stethoscope, Syringe, ShoppingBag, DollarSign, Shield, Zap, Search, ClipboardCheck, FlaskConical, BookOpen, ShoppingCart, RefreshCw, Download, ExternalLink, X, Calendar } from "lucide-react"
import Link from "next/link"
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts'


const COLORS = ['#2563eb', '#3b82f6', '#0284c7', '#06b6d4', '#6366f1', '#4f46e5']

function AnimatedCounter({ value, prefix = '', suffix = '', decimals = 0 }) {
  const [count, setCount] = useState(0)
  useEffect(() => {
    const num = Number(value) || 0
    const duration = 1200
    const steps = 40
    const increment = num / steps
    let current = 0
    const timer = setInterval(() => {
      current += increment
      if (current >= num) { setCount(num); clearInterval(timer) }
      else setCount(current)
    }, duration / steps)
    return () => clearInterval(timer)
  }, [value])
  return <span>{prefix}{decimals > 0 ? count.toFixed(decimals) : Math.round(count).toLocaleString()}{suffix}</span>
}

export default function AdminTabOverview() {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [role, setRole] = useState("admin")
  const [allActivities, setAllActivities] = useState([])
  const [totalMatched, setTotalMatched] = useState(0)
  const [activityCounts, setActivityCounts] = useState({})
  const [loadingActivities, setLoadingActivities] = useState(true)
  const [activitySearch, setActivitySearch] = useState("")
  const [activityTypeFilter, setActivityTypeFilter] = useState("All")
  const [activityRange, setActivityRange] = useState("all") // all | today | 7d | 30d
  const [activityDate, setActivityDate] = useState("")
  const [activityLimit, setActivityLimit] = useState(50)
  const [expandedRowUid, setExpandedRowUid] = useState(null)
  const [refreshNonce, setRefreshNonce] = useState(0)
  const prefix = role === 'vet' ? '/vet' : role === 'reception' ? '/receptionist' : '/admin'

  useEffect(() => {
    fetchStats()
    const adminData = localStorage.getItem("admin")
    if (adminData) {
      try {
        const parsed = JSON.parse(adminData)
        if (parsed.role) setRole(parsed.role)
      } catch (e) {
        console.error("Error parsing admin role:", e)
      }
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(async () => {
      setLoadingActivities(true)
      try {
        const params = new URLSearchParams()
        if (activitySearch.trim()) params.set("search", activitySearch.trim())
        if (activityTypeFilter !== "All") params.set("type", activityTypeFilter)
        if (activityRange !== "all") params.set("range", activityRange)
        if (activityDate) params.set("date", activityDate)
        params.set("limit", String(activityLimit))

        const res = await fetchWithAuth(`/api/admin/activities?${params.toString()}`)
        if (res.ok && !cancelled) {
          const data = await res.json()
          setAllActivities(data.activities || [])
          setTotalMatched(data.totalMatched || 0)
          setActivityCounts(data.counts || {})
        }
      } catch (e) {
        console.error("Failed to fetch activities:", e)
      } finally {
        if (!cancelled) setLoadingActivities(false)
      }
    }, activitySearch ? 250 : 0)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [activitySearch, activityTypeFilter, activityRange, activityDate, activityLimit, refreshNonce])

  const fetchStats = async () => {
    try {
      const res = await fetchWithAuth("/api/admin/dashboard-stats")
      if (res.ok) setStats(await res.json())
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  if (loading) return (
    <div className="flex items-center justify-center h-96">
      <div className="relative">
        <div className="w-16 h-16 rounded-full border-4 border-primary/20 border-t-primary animate-spin"></div>
        <div className="absolute inset-0 flex items-center justify-center">
          <Zap className="w-6 h-6 text-primary animate-pulse" />
        </div>
      </div>
    </div>
  )

  if (!stats) return (
    <div className="flex flex-col items-center justify-center p-12 max-w-xl mx-auto my-12 bg-card rounded-2xl border border-border shadow-sm text-center">
      <AlertTriangle className="w-12 h-12 text-destructive mb-4 animate-bounce" />
      <h3 className="font-extrabold text-xl text-foreground mb-2">Database Connection Failed</h3>
      <p className="text-sm text-muted-foreground mb-6 leading-relaxed">
        We couldn't connect to the MySQL database. Please make sure your database server is running on port 3306 and refresh the page.
      </p>
      <button 
        onClick={() => { setLoading(true); fetchStats(); }}
        className="px-5 py-2.5 bg-primary text-primary-foreground font-semibold rounded-lg hover:bg-primary/95 transition-all text-sm shadow-sm"
      >
        Retry Connection
      </button>
    </div>
  )

  const isVet = role === 'vet'

  const m = stats.metrics
  const speciesData = stats.speciesDistribution?.length > 0
    ? stats.speciesDistribution.map(s => ({ name: s.name || 'Unspecified', value: Number(s.value) }))
    : [{ name: 'No Data', value: 1 }]
  const totalSpecies = speciesData.reduce((a, b) => a + b.value, 0)

  const revenueData = stats.revenueByMonth || []
  const maxRev = Math.max(...revenueData.map(d => Number(d.revenue) || 0), 1)

  const alertCount = Number(stats.alerts.overdueReminders) + stats.alerts.lowStock.length + Number(stats.alerts.upcomingVaccines)

  // Filter primary metrics
  const primaryMetrics = [
    ...(!isVet ? [{ label: 'Total Revenue', value: m.totalRevenue, prefix: 'NPR ', icon: DollarSign, color: 'blue', decimals: 2 }] : []),
    { label: 'Active Clients', value: m.totalClients, icon: Users, color: 'indigo' },
    { label: 'Registered Patients', value: m.totalPets, icon: Stethoscope, color: 'sky' },
    { label: 'Visits This Month', value: m.appointmentsThisMonth, icon: CalendarCheck, color: 'blue' },
  ]

  // Filter secondary metrics
  const secondaryMetrics = [
    { label: 'Medical Records', value: m.totalMedicalRecords, icon: FileText, bg: 'bg-blue-50', text: 'text-blue-700' },
    { label: 'Vaccinations', value: m.totalVaccinations, icon: Syringe, bg: 'bg-sky-50', text: 'text-sky-700' },
    ...(!isVet ? [
      { label: 'Invoices', value: m.totalInvoices, icon: DollarSign, bg: 'bg-blue-100/50', text: 'text-blue-800' },
      { label: 'Products', value: m.totalProducts, icon: Package, bg: 'bg-indigo-50', text: 'text-indigo-700' },
    ] : []),
    { label: 'Services', value: m.activeServices, icon: Shield, bg: 'bg-sky-100/50', text: 'text-sky-800' },
  ]

  // Filter activities to exclude Billing/Order for Vets
  const filteredActivities = isVet
    ? allActivities.filter(item => item.type !== 'Billing' && item.type !== 'Order')
    : allActivities

  const activityTypes = isVet
    ? ['All', 'Medical', 'Test Report', 'Vaccination', 'Reminder', 'Appointment', 'Consent Form', 'Registration', 'Blog']
    : ['All', 'Medical', 'Test Report', 'Vaccination', 'Reminder', 'Billing', 'Appointment', 'Consent Form', 'Order', 'Registration', 'Blog']

  const formatActivityDate = (dateVal) => {
    if (!dateVal) return "—"
    const d = new Date(dateVal)
    if (isNaN(d.getTime())) return "—"
    const now = new Date()
    const dStr = d.toDateString()
    if (dStr === now.toDateString()) return "Today"
    const yesterday = new Date(now)
    yesterday.setDate(now.getDate() - 1)
    if (dStr === yesterday.toDateString()) return "Yesterday"
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
  }

  const exportActivitiesCsv = () => {
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`
    const headers = ["Date", "Type", "Pet", "Owner", "Phone", "Title", "Details", "Status", "Amount", "Staff"]
    const rows = filteredActivities.map(a => [
      a.date ? new Date(a.date).toISOString().slice(0, 10) : "",
      a.type,
      a.pet_name || "",
      a.owner_name || "",
      a.owner_phone || "",
      a.title || "",
      a.description || "",
      a.status || "",
      a.amount || "",
      a.staff || "",
    ].map(esc).join(","))
    const csv = [headers.join(","), ...rows].join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `happypets_activities_${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      {/* ===== WELCOME HERO ===== */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-700 p-8 text-white shadow-xl">
        <div className="absolute inset-0 opacity-10" style={{backgroundImage: 'radial-gradient(circle at 20% 50%, white 1px, transparent 1px), radial-gradient(circle at 80% 20%, white 1px, transparent 1px)', backgroundSize: '60px 60px'}}></div>
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-black tracking-tight">
              {isVet ? 'Veterinarian Dashboard' : role === 'reception' ? 'Receptionist Dashboard' : 'HappyPets Dashboard'}
            </h1>
            <p className="text-blue-100 mt-1 text-sm">Real-time overview of your veterinary practice.</p>
          </div>
          <div className="flex flex-col md:items-end text-left md:text-right mt-4 md:mt-0">
            <div className="text-xl font-bold text-white flex items-center gap-2">
              <span className="text-blue-200">
                {new Date().getHours() < 12 ? (
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
                ) : new Date().getHours() < 18 ? (
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" /></svg>
                ) : (
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" /></svg>
                )}
              </span>
              {new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening'}, {isVet ? 'Doctor' : 'Team'}
            </div>
            <div className="text-sm font-semibold text-blue-100 mt-2 flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-lg backdrop-blur-sm border border-white/10 w-fit md:ml-auto">
               <CalendarCheck className="w-4 h-4" />
               {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </div>
          </div>
        </div>
      </div>

      {/* ===== PRIMARY METRICS ===== */}
      <div className={`grid gap-4 ${isVet ? 'grid-cols-1 md:grid-cols-3' : 'grid-cols-2 lg:grid-cols-4'}`}>
        {primaryMetrics.map((card, i) => (
          <div key={i} className="group relative bg-background rounded-2xl p-5 border border-border shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1 overflow-hidden">
            <div className={`absolute -top-6 -right-6 w-20 h-20 rounded-full bg-${card.color}-500/10 group-hover:scale-150 transition-transform duration-500`}></div>
            <div className="flex items-center justify-between mb-3 relative z-10">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{card.label}</span>
              <div className={`p-2 rounded-xl bg-${card.color}-100 text-${card.color}-600`}>
                <card.icon className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl font-black text-foreground relative z-10">
              <AnimatedCounter value={card.value} prefix={card.prefix || ''} decimals={card.decimals || 0} />
            </div>
          </div>
        ))}
      </div>

      {/* ===== SECONDARY METRICS ROW ===== */}
      <div className={`grid gap-3 ${isVet ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2 md:grid-cols-3 lg:grid-cols-5'}`}>
        {secondaryMetrics.map((item, i) => (
          <div key={i} className={`${item.bg} rounded-xl p-4 border border-transparent hover:border-border transition-all duration-200`}>
            <div className="flex items-center gap-2 mb-1">
              <item.icon className={`w-3.5 h-3.5 ${item.text}`} />
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{item.label}</span>
            </div>
            <div className={`text-2xl font-black ${item.text}`}>{Number(item.value).toLocaleString()}</div>
          </div>
        ))}
      </div>

      {/* ===== CHARTS ROW ===== */}
      <div className="grid gap-6 lg:grid-cols-5">
        {/* Revenue Trend (Admin Only) */}
        {!isVet && (
          <div className="lg:col-span-3 bg-background rounded-2xl border border-border shadow-sm p-6">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h2 className="text-lg font-bold">Revenue Trend</h2>
                <p className="text-xs text-muted-foreground">Monthly revenue breakdown</p>
              </div>
              <Link href={`${prefix}/reports`} className="text-xs font-bold text-primary hover:underline flex items-center gap-1">
                View Reports <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            {revenueData.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground text-sm">No revenue data yet. Create your first invoice!</div>
            ) : (
              <div className="space-y-3">
                {revenueData.map((d, i) => {
                  const rev = Number(d.revenue) || 0
                  const pct = (rev / maxRev) * 100
                  return (
                    <div key={i} className="group flex items-center gap-3">
                      <div className="w-12 text-xs font-bold text-muted-foreground text-right">{d.month}</div>
                      <div className="flex-1 h-9 bg-muted/50 rounded-lg overflow-hidden relative">
                        <div
                          className="h-full rounded-lg bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-1000 ease-out flex items-center justify-end pr-3"
                          style={{ width: `${Math.max(pct, 8)}%` }}
                        >
                          <span className="text-[11px] font-bold text-white drop-shadow">NPR {rev.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
            <div className="mt-6 pt-4 border-t border-border flex gap-6">
              <div>
                <div className="text-xs text-muted-foreground">Collected</div>
                <div className="text-lg font-black text-emerald-600">NPR {Number(m.totalRevenue).toLocaleString('en-US', { minimumFractionDigits: 2 })}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Pending</div>
                <div className="text-lg font-black text-amber-600">NPR {Number(m.pendingRevenue).toLocaleString('en-US', { minimumFractionDigits: 2 })}</div>
              </div>
            </div>
          </div>
        )}

        {/* Species Donut + Stats */}
        <div className={`${isVet ? 'lg:col-span-5' : 'lg:col-span-2'} bg-background rounded-2xl border border-border shadow-sm p-6 flex flex-col`}>
          <h2 className="text-lg font-bold mb-1">Patient Demographics</h2>
          <p className="text-xs text-muted-foreground mb-4">Species distribution</p>
          <div className="h-[200px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={speciesData} cx="50%" cy="50%" innerRadius={55} outerRadius={80} paddingAngle={4} dataKey="value" strokeWidth={0}>
                  {speciesData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: '10px', border: 'none', boxShadow: '0 8px 30px rgba(0,0,0,.12)' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-auto space-y-2">
            {speciesData.map((s, i) => (
              <div key={i} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ background: COLORS[i % COLORS.length] }}></div>
                  <span className="font-medium">{s.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold">{s.value}</span>
                  <span className="text-xs text-muted-foreground">({totalSpecies > 0 ? Math.round((s.value / totalSpecies) * 100) : 0}%)</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ===== FULL-ROW ALL SOFTWARE ACTIVITIES HUB ===== */}
      <div className="bg-background rounded-2xl border border-border shadow-sm overflow-hidden">
        {/* Header & Action Controls */}
        <div className="px-6 py-4 border-b border-border space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg font-bold text-foreground">All Software Activities</h2>
                <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                  {totalMatched.toLocaleString()} matched
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Unified clinic audit trail across medical visits, lab reports, billing, reminders, appointments, orders, and registrations
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setRefreshNonce(n => n + 1)}
                disabled={loadingActivities}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-border rounded-lg hover:bg-muted transition-colors disabled:opacity-50"
                title="Refresh activity log"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingActivities ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              <button
                type="button"
                onClick={exportActivitiesCsv}
                disabled={filteredActivities.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-40"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
            </div>
          </div>

          {/* Search + Date Filters Row */}
          <div className="flex flex-col lg:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={activitySearch}
                onChange={(e) => { setActivitySearch(e.target.value); setActivityLimit(50) }}
                placeholder="Search by pet, owner, phone, diagnosis, invoice #, or vaccine (e.g. Maya)..."
                className="w-full pl-9 pr-8 py-2 text-sm border border-border rounded-xl bg-muted/20 focus:bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
              {activitySearch && (
                <button
                  type="button"
                  onClick={() => setActivitySearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  title="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="inline-flex rounded-xl border border-border bg-muted/20 p-0.5">
                {[
                  { key: "today", label: "Today" },
                  { key: "7d", label: "7 Days" },
                  { key: "30d", label: "30 Days" },
                  { key: "all", label: "All Time" },
                ].map(opt => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => { setActivityDate(""); setActivityRange(opt.key); setActivityLimit(50) }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      !activityDate && activityRange === opt.key
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="relative flex items-center">
                <Calendar className="w-3.5 h-3.5 absolute left-2.5 text-muted-foreground pointer-events-none" />
                <input
                  type="date"
                  value={activityDate}
                  onChange={(e) => { setActivityDate(e.target.value); setActivityLimit(50) }}
                  className="pl-8 pr-2 py-1.5 text-xs border border-border rounded-xl bg-background font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                  title="Filter exact date"
                />
                {activityDate && (
                  <button
                    type="button"
                    onClick={() => setActivityDate("")}
                    className="ml-1 p-1 text-muted-foreground hover:text-foreground"
                    title="Clear date filter"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Category Filter Pills with Live Counts */}
          <div className="flex flex-wrap gap-1.5">
            {activityTypes.map(typeName => {
              const count = typeName === "All"
                ? (isVet
                    ? Object.entries(activityCounts).reduce((sum, [k, v]) => (k !== "All" && k !== "Billing" && k !== "Order" ? sum + Number(v || 0) : sum), 0)
                    : (activityCounts.All ?? 0))
                : (activityCounts[typeName] ?? 0)
              const active = activityTypeFilter === typeName
              return (
                <button
                  key={typeName}
                  type="button"
                  onClick={() => { setActivityTypeFilter(typeName); setActivityLimit(50) }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-colors border ${
                    active
                      ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                      : "bg-muted/30 text-muted-foreground border-border hover:bg-muted"
                  }`}
                >
                  <span>{typeName}</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${active ? "bg-white/20 text-white" : "bg-background text-slate-600"}`}>
                    {count}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Full-Width Responsive Activity Table */}
        <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
          {loadingActivities && filteredActivities.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground text-sm">Loading clinic activities...</div>
          ) : filteredActivities.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground text-sm">
              No activities match your current search or filter.
            </div>
          ) : (
            <table className="w-full text-sm text-left min-w-[820px]">
              <thead className="bg-muted/40 border-b border-border text-[11px] font-bold uppercase tracking-wider text-muted-foreground sticky top-0 z-10 backdrop-blur-sm">
                <tr>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-4 py-3">Patient & Owner</th>
                  <th className="px-4 py-3">Activity Details</th>
                  <th className="px-4 py-3">Status / Amount</th>
                  <th className="px-4 py-3">Date & Staff</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredActivities.map((item, i) => {
                  const styleMap = {
                    "Medical": { icon: "bg-blue-100 text-blue-600", badge: "bg-blue-100 text-blue-700" },
                    "Test Report": { icon: "bg-purple-100 text-purple-600", badge: "bg-purple-100 text-purple-700" },
                    "Vaccination": { icon: "bg-sky-100 text-sky-600", badge: "bg-sky-100 text-sky-700" },
                    "Reminder": { icon: "bg-amber-100 text-amber-700", badge: "bg-amber-100 text-amber-800" },
                    "Billing": { icon: "bg-indigo-100 text-indigo-600", badge: "bg-indigo-100 text-indigo-700" },
                    "Appointment": { icon: "bg-cyan-100 text-cyan-700", badge: "bg-cyan-100 text-cyan-800" },
                    "Consent Form": { icon: "bg-teal-100 text-teal-700", badge: "bg-teal-100 text-teal-800" },
                    "Order": { icon: "bg-orange-100 text-orange-600", badge: "bg-orange-100 text-orange-800" },
                    "Registration": { icon: "bg-emerald-100 text-emerald-700", badge: "bg-emerald-100 text-emerald-800" },
                    "Blog": { icon: "bg-pink-100 text-pink-700", badge: "bg-pink-100 text-pink-800" },
                  }
                  const st = styleMap[item.type] || { icon: "bg-slate-100 text-slate-600", badge: "bg-slate-100 text-slate-700" }
                  const isExpanded = expandedRowUid === (item.uid || i)
                  const statusLower = String(item.status || "").toLowerCase()
                  const statusClass =
                    statusLower === "paid" || statusLower === "completed" || statusLower === "complete" || statusLower === "signed" || statusLower === "delivered" || statusLower === "published"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : statusLower === "overdue" || statusLower === "cancelled"
                      ? "bg-red-50 text-red-700 border-red-200"
                      : statusLower === "pending" || statusLower === "scheduled"
                      ? "bg-amber-50 text-amber-700 border-amber-200"
                      : "bg-slate-100 text-slate-700 border-slate-200"

                  return (
                    <tr key={item.uid || i} className="hover:bg-muted/25 transition-colors align-top">
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <div className={`p-1.5 rounded-lg shrink-0 ${st.icon}`}>
                            {item.type === 'Medical' ? <Activity className="w-3.5 h-3.5" /> :
                             item.type === 'Test Report' ? <FlaskConical className="w-3.5 h-3.5" /> :
                             item.type === 'Vaccination' ? <Syringe className="w-3.5 h-3.5" /> :
                             item.type === 'Reminder' ? <Bell className="w-3.5 h-3.5" /> :
                             item.type === 'Appointment' ? <CalendarCheck className="w-3.5 h-3.5" /> :
                             item.type === 'Consent Form' ? <ClipboardCheck className="w-3.5 h-3.5" /> :
                             item.type === 'Order' ? <ShoppingCart className="w-3.5 h-3.5" /> :
                             item.type === 'Registration' ? <UserPlus className="w-3.5 h-3.5" /> :
                             item.type === 'Blog' ? <BookOpen className="w-3.5 h-3.5" /> :
                             <DollarSign className="w-3.5 h-3.5" />}
                          </div>
                          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${st.badge}`}>
                            {item.type}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 min-w-[160px]">
                        <div className="font-bold text-foreground text-sm">
                          {item.pet_name || item.owner_name || "Clinic"}
                        </div>
                        {item.pet_name && item.owner_name && (
                          <div className="text-xs text-muted-foreground">Owner: {item.owner_name}</div>
                        )}
                        {item.owner_phone && (
                          <div className="text-[11px] text-muted-foreground/80">{item.owner_phone}</div>
                        )}
                      </td>

                      <td
                        className="px-4 py-3.5 max-w-md cursor-pointer"
                        onClick={() => setExpandedRowUid(isExpanded ? null : (item.uid || i))}
                        title="Click to expand/collapse details"
                      >
                        <div className="font-semibold text-foreground text-sm">{item.title}</div>
                        <p className={`text-xs text-muted-foreground mt-0.5 ${isExpanded ? "whitespace-pre-wrap" : "line-clamp-2"}`}>
                          {item.description}
                        </p>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          {item.amount && (
                            <span className="text-xs font-extrabold text-emerald-700">{item.amount}</span>
                          )}
                          {item.status && (
                            <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${statusClass}`}>
                              {item.status}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="text-xs font-semibold text-foreground flex items-center gap-1">
                          <Clock className="w-3 h-3 text-muted-foreground" />
                          {formatActivityDate(item.date)}
                        </div>
                        {item.staff && (
                          <div className="text-[11px] text-muted-foreground mt-0.5">{item.staff}</div>
                        )}
                      </td>

                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {item.external_url && (
                            <a
                              href={item.external_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors"
                            >
                              <ExternalLink className="w-3 h-3" />
                              View
                            </a>
                          )}
                          {item.action_path && (
                            <Link
                              href={`${prefix}/${item.action_path}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg transition-colors"
                            >
                              Open
                              <ArrowRight className="w-3 h-3" />
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer with Load More */}
        <div className="px-6 py-3 border-t border-border bg-muted/20 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            Showing <strong className="text-foreground">{filteredActivities.length}</strong> of <strong className="text-foreground">{totalMatched.toLocaleString()}</strong> matching activities
          </span>
          {allActivities.length < totalMatched && (
            <button
              type="button"
              onClick={() => setActivityLimit(l => l + 50)}
              disabled={loadingActivities}
              className="px-4 py-1.5 bg-white border border-border rounded-lg font-bold text-primary hover:bg-muted transition-colors shadow-xs disabled:opacity-50"
            >
              {loadingActivities ? "Loading..." : "Load More (+50)"}
            </button>
          )}
        </div>
      </div>

      {/* ===== SECONDARY ROW: RECENT PATIENTS & LOW STOCK ALERTS ===== */}
      <div className={`grid gap-6 ${isVet ? 'grid-cols-1' : 'lg:grid-cols-2'}`}>
        {/* Recent Patients */}
        <div className="bg-background rounded-2xl border border-border shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-border flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold">Recent Patients</h2>
              <p className="text-[11px] text-muted-foreground">Newly registered</p>
            </div>
          </div>
          <div className="divide-y divide-border max-h-[340px] overflow-y-auto">
            {(stats.recentPatients || []).length === 0 ? (
              <div className="p-6 text-center text-muted-foreground text-sm">No patients yet</div>
            ) : stats.recentPatients.map((pet, i) => (
              <div key={i} className="px-5 py-3 hover:bg-muted/30 transition-colors flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/20 to-primary/40 flex items-center justify-center text-primary font-black text-sm shrink-0">
                  {pet.name?.charAt(0)?.toUpperCase() || '?'}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <div className="font-bold text-sm text-foreground">{pet.name}</div>
                    <span className="text-[10px] text-muted-foreground whitespace-nowrap flex items-center gap-1"><Clock className="w-2.5 h-2.5" />{new Date(pet.created_at).toLocaleDateString()}</span>
                  </div>
                  <div className="text-[11px] text-muted-foreground">{pet.species} · {pet.breed} · Owner: {pet.owner_name}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Low Stock Reminders (Admin Only; Vaccination Reminders hidden per request) */}
        {!isVet && (
          <div className="bg-background rounded-2xl border border-border shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-orange-100 text-orange-600"><Package className="w-4 h-4" /></div>
                <div>
                  <h2 className="text-base font-bold">Low Stock Alerts</h2>
                  <p className="text-[11px] text-muted-foreground">Products running low on inventory</p>
                </div>
              </div>
              <Link href={`${prefix}/inventory`} className="text-xs font-bold text-primary hover:underline">Manage</Link>
            </div>
            <div className="divide-y divide-border max-h-[340px] overflow-y-auto">
              {stats.alerts.lowStock.length === 0 ? (
                <div className="p-8 text-center">
                  <Shield className="w-8 h-8 mx-auto mb-2 text-green-500 opacity-60" />
                  <div className="text-sm font-semibold text-green-600">All inventory levels are healthy</div>
                  <div className="text-xs text-muted-foreground mt-1">No products below threshold</div>
                </div>
              ) : stats.alerts.lowStock.map((item) => (
                <div key={item.id} className="px-5 py-3 hover:bg-muted/30 transition-colors flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm ${
                      item.stock <= 2 ? 'bg-red-100 text-red-600' : item.stock <= 5 ? 'bg-orange-100 text-orange-600' : 'bg-amber-100 text-amber-600'
                    }`}>
                      {item.stock}
                    </div>
                    <div>
                      <div className="font-semibold text-sm text-foreground">{item.name}</div>
                      <div className="text-[11px] text-muted-foreground">NPR {Number(item.price).toFixed(2)} per unit</div>
                    </div>
                  </div>
                  <span className={`text-[11px] font-bold px-2.5 py-1 rounded-lg ${
                    item.stock <= 2 ? 'bg-red-100 text-red-700' : item.stock <= 5 ? 'bg-orange-100 text-orange-700' : 'bg-amber-100 text-amber-700'
                  }`}>
                    {item.stock <= 2 ? 'Critical' : item.stock <= 5 ? 'Low' : 'Warning'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
