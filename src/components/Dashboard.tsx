"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  CalendarCheck,
  CalendarDays,
  ChartNoAxesColumn,
  Clock3,
  Gift,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Scissors,
  Sparkles,
  UserRound,
  Users,
  X,
} from "lucide-react";
import ScheduleTab from "./ScheduleTab";
import OwnerTab from "./OwnerTab";
import ServicesTab from "./ServicesTab";
import HairstyleManager from "./HairstyleManager";
import InquiriesTab from "./InquiriesTab";
import AdminLogin, { useAdminToken } from "./AdminLogin";
import { authHeaders, clearToken } from "@/lib/adminClient";
import type { Appointment, Service, Staff, StyleInquiry } from "@/lib/types";

type View = "Overview" | "Schedule" | "Inquiries" | "Owner profile" | "Services" | "Hairstyles" | "Customers" | "Loyalty" | "Analytics";
type DashboardData = { services: Service[]; staff: Staff[]; appointments: Appointment[] };
type Customer = { name: string; email: string; phone: string; visits: number; lastVisit: string };

const navigation: { label: View; icon: typeof LayoutDashboard }[] = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Schedule", icon: CalendarDays },
  { label: "Inquiries", icon: MessageSquareText },
  { label: "Customers", icon: Users },
  { label: "Loyalty", icon: Gift },
  { label: "Analytics", icon: ChartNoAxesColumn },
  { label: "Services", icon: Scissors },
  { label: "Hairstyles", icon: Sparkles },
  { label: "Owner profile", icon: UserRound },
];

class AuthError extends Error {}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(path, { headers: authHeaders(), cache: "no-store" });
  if (res.status === 401) throw new AuthError();
  const data = await res.json().catch(() => null) as { error?: string } | null;
  if (!res.ok) throw new Error(data?.error ?? `Could not load ${path.split("/").pop()}`);
  return data as T;
}

const fetchDashboardData = () => Promise.all([
  getJson<Service[]>("/api/services"),
  getJson<Staff[]>("/api/staff"),
  getJson<Appointment[]>("/api/appointments"),
]).then(([services, staff, appointments]) => ({ services, staff, appointments }));

const dateKey = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const shiftDate = (date: Date, amount: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
};

const currency = (cents: number) => new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
}).format(cents / 100);

function getCustomers(appointments: Appointment[]): Customer[] {
  const customers = new Map<string, Customer>();
  for (const appointment of appointments) {
    const email = appointment.customerEmail.trim().toLowerCase();
    if (!email) continue;
    const customer = customers.get(email);
    if (!customer) {
      customers.set(email, {
        name: appointment.customerName,
        email: appointment.customerEmail,
        phone: appointment.customerPhone,
        visits: 1,
        lastVisit: appointment.date,
      });
      continue;
    }
    customer.visits += 1;
    if (appointment.date > customer.lastVisit) {
      customer.lastVisit = appointment.date;
      customer.name = appointment.customerName;
      customer.phone = appointment.customerPhone;
    }
  }
  return [...customers.values()].sort((a, b) => b.lastVisit.localeCompare(a.lastVisit));
}

export default function Dashboard() {
  const token = useAdminToken();
  return token ? <DashboardContent /> : <AdminLogin />;
}

function DashboardContent() {
  const [view, setView] = useState<View>("Overview");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [data, setData] = useState<DashboardData>({ services: [], staff: [], appointments: [] });
  const [inquiries, setInquiries] = useState<StyleInquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [inquiriesLoading, setInquiriesLoading] = useState(true);
  const [error, setError] = useState("");
  const [inquiriesError, setInquiriesError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await fetchDashboardData());
    } catch (caught) {
      if (caught instanceof AuthError) clearToken();
      else setError(caught instanceof Error ? caught.message : "Could not load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const initialize = async () => {
      try {
        const nextData = await fetchDashboardData();
        if (active) setData(nextData);
      } catch (caught) {
        if (caught instanceof AuthError) clearToken();
        else if (active) setError(caught instanceof Error ? caught.message : "Could not load dashboard data.");
      } finally {
        if (active) setLoading(false);
      }
    };
    const initializeInquiries = async () => {
      try {
        const nextInquiries = await getJson<StyleInquiry[]>("/api/inquiries");
        if (active) setInquiries(nextInquiries);
      } catch (caught) {
        if (caught instanceof AuthError) clearToken();
        else if (active) setInquiriesError(caught instanceof Error ? caught.message : "Could not load inquiries.");
      } finally {
        if (active) setInquiriesLoading(false);
      }
    };
    void initialize();
    void initializeInquiries();
    return () => {
      active = false;
    };
  }, []);

  const owner = data.staff[0] ?? null;
  const customers = useMemo(() => getCustomers(data.appointments), [data.appointments]);
  const chooseView = (next: View) => {
    setView(next);
    setDrawerOpen(false);
  };

  return (
    <div className="admin-dashboard">
      {drawerOpen && <button className="dashboard-scrim" aria-label="Close navigation" onClick={() => setDrawerOpen(false)} />}
      <aside className={`dashboard-sidebar ${drawerOpen ? "dashboard-sidebar-open" : ""}`} aria-label="Dashboard navigation">
        <div className="dashboard-brand">
          <div className="dashboard-brand-mark">BB</div>
          <div><strong>Beast@Braid</strong><span>Salon management</span></div>
          <button type="button" className="dashboard-close-drawer" aria-label="Close navigation" onClick={() => setDrawerOpen(false)}><X size={20} /></button>
        </div>
        <p className="dashboard-nav-label">Workspace</p>
        <nav className="dashboard-nav">
          {navigation.map(({ label, icon: Icon }) => (
            <button
              type="button"
              key={label}
              onClick={() => chooseView(label)}
              className={`dashboard-nav-item ${view === label ? "dashboard-nav-active" : ""}`}
              aria-current={view === label ? "page" : undefined}
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
              {label === "Inquiries" && inquiries.some((item) => item.status === "new") && <i aria-label="New inquiries" />}
            </button>
          ))}
        </nav>
        <div className="dashboard-sidebar-bottom">
          <div className="dashboard-user">
            <span className="dashboard-avatar">{owner?.name?.slice(0, 1) ?? "B"}</span>
            <span className="dashboard-user-copy"><strong>{owner?.name ?? "Salon owner"}</strong><small>{owner?.role ?? "Administrator"}</small></span>
          </div>
          <button type="button" className="dashboard-logout" onClick={clearToken}><LogOut size={17} />Sign out</button>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-topbar">
          <button type="button" className="dashboard-menu-button" aria-label="Open navigation" aria-expanded={drawerOpen} onClick={() => setDrawerOpen(true)}><Menu size={21} /></button>
          <div className="dashboard-breadcrumb"><span>Workspace</span><span>/</span><strong>{view}</strong></div>
          <a className="dashboard-client-link" href="/login">Client portal <ArrowUpRight size={15} /></a>
        </header>
        <div className="dashboard-content">
          <div className="dashboard-page-heading">
            <div>
              <p className="dashboard-eyebrow">Salon dashboard</p>
              <h1>{view === "Overview" ? "Good to see you" : view}</h1>
              <p>{view === "Overview" ? "Here’s what’s happening at your salon today." : viewDescription(view)}</p>
            </div>
            <span className="dashboard-today">{new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(new Date())}</span>
          </div>

          {error && (
            <div className="dashboard-error" role="alert">
              <span>{error}</span><button type="button" onClick={() => void load()}>Try again</button>
            </div>
          )}

          {loading && !error ? (
            <div className="dashboard-loading" role="status"><span className="dashboard-spinner" />Loading salon data…</div>
          ) : !error && (
            <>
              {view === "Overview" && <Overview appointments={data.appointments} services={data.services} inquiries={inquiries} inquiriesLoading={inquiriesLoading} inquiriesError={inquiriesError} onSelect={chooseView} />}
              {view === "Schedule" && <div className="dashboard-existing-panel"><ScheduleTab services={data.services} stylist={owner} appointments={data.appointments} reload={load} /></div>}
              {view === "Inquiries" && <div className="dashboard-existing-panel"><InquiriesTab /></div>}
              {view === "Owner profile" && <div className="dashboard-existing-panel"><OwnerTab services={data.services} owner={owner} reload={load} /></div>}
              {view === "Services" && <div className="dashboard-existing-panel"><ServicesTab services={data.services} reload={load} /></div>}
              {view === "Hairstyles" && <div className="dashboard-existing-panel"><HairstyleManager services={data.services} /></div>}
              {view === "Customers" && <CustomersView customers={customers} />}
              {view === "Loyalty" && <LoyaltyView />}
              {view === "Analytics" && <AnalyticsView appointments={data.appointments} services={data.services} customers={customers} />}
            </>
          )}
        </div>
      </main>
    </div>
  );
}

function viewDescription(view: View) {
  const descriptions: Record<View, string> = {
    Overview: "Your salon’s latest activity and performance.",
    Schedule: "Manage bookings, availability, and appointment status.",
    Inquiries: "Follow up on customer style requests.",
    "Owner profile": "Update your public profile and working hours.",
    Services: "Keep your service menu and pricing up to date.",
    Hairstyles: "Manage the styles shown in your customer lookbook.",
    Customers: "See the clients who have booked with your salon.",
    Loyalty: "Your existing customer visit rewards program.",
    Analytics: "A snapshot of appointment activity and booked revenue.",
  };
  return descriptions[view];
}

function Overview({ appointments, services, inquiries, inquiriesLoading, inquiriesError, onSelect }: {
  appointments: Appointment[];
  services: Service[];
  inquiries: StyleInquiry[];
  inquiriesLoading: boolean;
  inquiriesError: string;
  onSelect: (view: View) => void;
}) {
  const today = dateKey(new Date());
  const weekStart = shiftDate(new Date(), -((new Date().getDay() + 6) % 7));
  const weekStartKey = dateKey(weekStart);
  const weekEndKey = dateKey(shiftDate(weekStart, 7));
  const activeAppointments = appointments.filter((appointment) => appointment.status !== "cancelled");
  const weekAppointments = activeAppointments.filter((appointment) => appointment.date >= weekStartKey && appointment.date < weekEndKey);
  const revenue = weekAppointments.reduce((sum, appointment) => {
    const service = services.find((item) => item.id === appointment.serviceId);
    return sum + Math.max(0, (service?.priceCents ?? 0) - (appointment.discountCents ?? 0));
  }, 0);
  const upcoming = appointments
    .filter((appointment) => (appointment.status === "pending" || appointment.status === "confirmed") && appointment.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
    .slice(0, 5);
  const customers = getCustomers(appointments);
  const returning = customers.filter((customer) => customer.visits > 1).length;
  const weeklyRevenue = getWeeklyRevenue(appointments, services);

  return (
    <div className="dashboard-sections">
      <section className="dashboard-metrics" aria-label="Salon overview metrics">
        <Metric icon={CalendarCheck} label="Appointments this week" value={String(weekAppointments.length)} helper="Including completed bookings" tone="violet" />
        <Metric icon={ChartNoAxesColumn} label="Booked revenue" value={currency(revenue)} helper="This week · before expenses" tone="green" />
        <Metric icon={Users} label="Total customers" value={String(customers.length)} helper={`${returning} returning customers`} tone="blue" />
        <Metric icon={MessageSquareText} label="New inquiries" value={inquiriesLoading ? "—" : inquiriesError ? "—" : String(inquiries.filter((item) => item.status === "new").length)} helper={inquiriesError ? "Inquiry service unavailable" : "Awaiting your response"} tone="orange" />
      </section>

      <div className="dashboard-overview-grid">
        <section className="dashboard-card dashboard-chart-card">
          <div className="dashboard-card-heading">
            <div><h2>Weekly revenue</h2><p>Estimated from scheduled and completed appointments</p></div>
            <button type="button" className="dashboard-text-link" onClick={() => onSelect("Analytics")}>View analytics <ArrowUpRight size={15} /></button>
          </div>
          <WeeklyRevenueChart values={weeklyRevenue} />
        </section>

        <section className="dashboard-card dashboard-activity-card">
          <div className="dashboard-card-heading"><div><h2>Recent activity</h2><p>Latest bookings and inquiries</p></div></div>
          <ActivityList appointments={appointments} inquiries={inquiries} loading={inquiriesLoading} error={inquiriesError} onSelect={onSelect} />
        </section>
      </div>

      <section className="dashboard-card dashboard-table-card">
        <div className="dashboard-card-heading">
          <div><h2>Upcoming appointments</h2><p>Your next client visits</p></div>
          <button type="button" className="dashboard-text-link" onClick={() => onSelect("Schedule")}>View schedule <ArrowUpRight size={15} /></button>
        </div>
        {upcoming.length === 0 ? <EmptyState icon={CalendarDays} title="Nothing scheduled yet" message="New appointments will appear here when customers book." /> : (
          <div className="dashboard-table-wrap">
            <table className="dashboard-table">
              <thead><tr><th>Customer</th><th>Service</th><th>Date & time</th><th>Status</th></tr></thead>
              <tbody>
                {upcoming.map((appointment) => {
                  const service = services.find((item) => item.id === appointment.serviceId);
                  return (
                    <tr key={appointment.id}>
                      <td><span className="dashboard-customer-cell"><span className="dashboard-table-avatar">{appointment.customerName.slice(0, 1).toUpperCase()}</span><span><strong>{appointment.customerName}</strong><small>{appointment.customerEmail}</small></span></span></td>
                      <td>{service?.name ?? "Service"}</td>
                      <td><strong>{formatAppointmentDate(appointment.date)}</strong><small className="dashboard-cell-sub">{formatTime(appointment.time)}</small></td>
                      <td><span className={`dashboard-status dashboard-status-${appointment.status}`}>{appointment.status}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function Metric({ icon: Icon, label, value, helper, tone }: {
  icon: typeof CalendarCheck;
  label: string;
  value: string;
  helper: string;
  tone: "violet" | "green" | "blue" | "orange";
}) {
  return (
    <article className="dashboard-metric">
      <div className="dashboard-metric-top"><span>{label}</span><span className={`dashboard-metric-icon dashboard-tone-${tone}`}><Icon size={18} /></span></div>
      <strong className="dashboard-metric-value">{value}</strong>
      <span className="dashboard-metric-helper">{helper}</span>
    </article>
  );
}

function getWeeklyRevenue(appointments: Appointment[], services: Service[]) {
  const now = new Date();
  const monday = shiftDate(now, -((now.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, index) => {
    const date = dateKey(shiftDate(monday, index));
    const total = appointments
      .filter((appointment) => appointment.date === date && appointment.status !== "cancelled")
      .reduce((sum, appointment) => {
        const service = services.find((item) => item.id === appointment.serviceId);
        return sum + Math.max(0, (service?.priceCents ?? 0) - (appointment.discountCents ?? 0));
      }, 0);
    return { day: new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(shiftDate(monday, index)), total };
  });
}

function WeeklyRevenueChart({ values }: { values: { day: string; total: number }[] }) {
  const max = Math.max(1, ...values.map((item) => item.total));
  const hasRevenue = values.some((item) => item.total > 0);
  return (
    <div className="dashboard-chart" role="img" aria-label={`Weekly revenue chart: ${values.map((item) => `${item.day} ${currency(item.total)}`).join(", ")}`}>
      <div className="dashboard-chart-guides"><span>{currency(max)}</span><span>{currency(Math.round(max / 2))}</span><span>$0</span></div>
      {!hasRevenue && <span className="dashboard-chart-empty">Revenue will appear when appointments are booked.</span>}
      <div className="dashboard-chart-bars">
        {values.map((item) => (
          <div className="dashboard-chart-column" key={item.day}>
            <span className="dashboard-bar-value">{item.total ? currency(item.total) : ""}</span>
            <span className="dashboard-bar-track"><span className="dashboard-bar" style={{ height: `${Math.max(item.total ? 8 : 0, (item.total / max) * 100)}%` }} /></span>
            <span className="dashboard-bar-day">{item.day}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ActivityList({ appointments, inquiries, loading, error, onSelect }: {
  appointments: Appointment[];
  inquiries: StyleInquiry[];
  loading: boolean;
  error: string;
  onSelect: (view: View) => void;
}) {
  const items = [
    ...appointments.map((item) => ({ id: item.id, label: `${item.customerName} booked an appointment`, detail: item.status, date: item.createdAt, kind: "booking" as const })),
    ...inquiries.map((item) => ({ id: item.id, label: `${item.customerName} asked about ${item.styleName}`, detail: item.status, date: item.createdAt, kind: "inquiry" as const })),
  ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);

  if (loading && appointments.length === 0) return <p className="dashboard-inline-message">Loading activity…</p>;
  if (!items.length) return <EmptyState icon={Clock3} title="No recent activity" message={error ? "Inquiry activity could not be loaded." : "New bookings and inquiries will show here."} />;
  return (
    <ul className="dashboard-activity-list">
      {items.map((item) => (
        <li key={`${item.kind}-${item.id}`}>
          <span className={`dashboard-activity-icon ${item.kind === "booking" ? "activity-booking" : "activity-inquiry"}`}>{item.kind === "booking" ? <CalendarDays size={16} /> : <MessageSquareText size={16} />}</span>
          <span className="dashboard-activity-copy"><strong>{item.label}</strong><small>{item.detail} · {formatRelativeDate(item.date)}</small></span>
        </li>
      ))}
      {error && <li className="dashboard-activity-error">{error}</li>}
      <li><button type="button" className="dashboard-activity-link" onClick={() => onSelect("Inquiries")}>Open inquiry inbox <ArrowUpRight size={14} /></button></li>
    </ul>
  );
}

function CustomersView({ customers }: { customers: Customer[] }) {
  return (
    <section className="dashboard-card dashboard-table-card">
      <div className="dashboard-card-heading"><div><h2>Customer directory</h2><p>Customers are grouped by the email address used when booking.</p></div><span className="dashboard-count-pill">{customers.length} customers</span></div>
      {customers.length === 0 ? <EmptyState icon={Users} title="No customers yet" message="Customer details will appear here after the first appointment is booked." /> : (
        <div className="dashboard-table-wrap"><table className="dashboard-table">
          <thead><tr><th>Customer</th><th>Phone</th><th>Appointments</th><th>Last appointment</th></tr></thead>
          <tbody>{customers.map((customer) => (
            <tr key={customer.email}>
              <td><span className="dashboard-customer-cell"><span className="dashboard-table-avatar">{customer.name.slice(0, 1).toUpperCase()}</span><span><strong>{customer.name}</strong><small>{customer.email}</small></span></span></td>
              <td>{customer.phone || "—"}</td><td>{customer.visits}</td><td>{formatAppointmentDate(customer.lastVisit)}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </section>
  );
}

function LoyaltyView() {
  return (
    <section className="dashboard-card dashboard-loyalty-card">
      <span className="dashboard-loyalty-icon"><Gift size={24} /></span>
      <div>
        <p className="dashboard-eyebrow">Customer rewards</p>
        <h2>Visit rewards are managed automatically</h2>
        <p>Customers earn a $10 visit reward after every 5 completed appointments. Rewards are securely tied to each customer’s signed-in account and applied during booking.</p>
        <div className="dashboard-loyalty-note"><strong>Account privacy</strong><span>Individual reward balances are private to each customer. The current admin API doesn’t expose customer reward accounts, so this dashboard won’t display or alter personal balances.</span></div>
      </div>
    </section>
  );
}

function AnalyticsView({ appointments, services, customers }: { appointments: Appointment[]; services: Service[]; customers: Customer[] }) {
  const today = dateKey(new Date());
  const monday = shiftDate(new Date(), -((new Date().getDay() + 6) % 7));
  const weekEnd = dateKey(shiftDate(monday, 7));
  const week = appointments.filter((item) => item.status !== "cancelled" && item.date >= dateKey(monday) && item.date < weekEnd);
  const revenue = week.reduce((total, appointment) => total + Math.max(0, (services.find((service) => service.id === appointment.serviceId)?.priceCents ?? 0) - (appointment.discountCents ?? 0)), 0);
  const completed = appointments.filter((item) => item.status === "completed").length;
  const upcoming = appointments.filter((item) => (item.status === "pending" || item.status === "confirmed") && item.date >= today).length;
  return (
    <div className="dashboard-sections">
      <section className="dashboard-metrics dashboard-analytics-metrics">
        <Metric icon={CalendarCheck} label="Appointments this week" value={String(week.length)} helper="Scheduled and completed" tone="violet" />
        <Metric icon={ChartNoAxesColumn} label="Booked revenue this week" value={currency(revenue)} helper="Estimated service value" tone="green" />
        <Metric icon={Clock3} label="Upcoming appointments" value={String(upcoming)} helper="All future, active bookings" tone="blue" />
        <Metric icon={Users} label="Customers" value={String(customers.length)} helper="Unique booking emails" tone="orange" />
      </section>
      <section className="dashboard-card dashboard-chart-card">
        <div className="dashboard-card-heading"><div><h2>Revenue by day</h2><p>Current week · estimates based on appointment prices</p></div></div>
        <WeeklyRevenueChart values={getWeeklyRevenue(appointments, services)} />
      </section>
      <section className="dashboard-card dashboard-analytics-summary">
        <CalendarCheck size={19} /><span><strong>{completed} completed appointments</strong><small>Completed visits in the appointment records.</small></span>
      </section>
    </div>
  );
}

function EmptyState({ icon: Icon, title, message }: { icon: typeof CalendarDays; title: string; message: string }) {
  return <div className="dashboard-empty"><span><Icon size={20} /></span><strong>{title}</strong><p>{message}</p></div>;
}

function formatAppointmentDate(date: string) {
  const parsed = new Date(`${date}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? date : new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(parsed);
}

function formatTime(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return time;
  return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(new Date(2000, 0, 1, hours, minutes));
}

function formatRelativeDate(date: string) {
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "recently";
  const elapsedDays = Math.floor((Date.now() - parsed.getTime()) / 86_400_000);
  if (elapsedDays <= 0) return "today";
  if (elapsedDays === 1) return "yesterday";
  return `${elapsedDays} days ago`;
}
