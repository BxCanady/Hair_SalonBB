"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import { ArrowLeft, ArrowRight, CalendarDays, Check, Clock3, Scissors, ShieldCheck } from "lucide-react";
import MonthGrid from "./MonthGrid";
import CustomerAccount from "./CustomerAccount";
import BookingServicePicker from "./BookingServicePicker";
import { VISIT_REWARD_CENTS } from "@/lib/loyalty";
import { addDays, fmt12, fmtDate, money } from "@/lib/time";
import type { Appointment, Hairstyle, Service, Slot, Staff } from "@/lib/types";

const trendServiceIds: Record<string, string> = {
  "Micro Locs": "svc-style",
  "Custom Braided Perfection": "svc-style",
  "Short Hair Gripper": "svc-cut",
  "Knotless Braids": "svc-style",
  "Boho Braids": "svc-style",
  "Fulani Braids": "svc-style",
  "Stitch Braids": "svc-style",
  "Butterfly Locs": "svc-style",
  "Soft Locs": "svc-style",
  "Passion Twists": "svc-style",
  "Silk Press": "svc-style",
  "Micro Twists": "svc-style",
};

const steps = ["Service", "Schedule", "Details", "Payment"] as const;
type SlotResult = { key: string; slots: Slot[]; error: string };

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal, cache: "no-store" });
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  return response.json() as Promise<T>;
}

export default function BookingFlow() {
  const searchParams = useSearchParams();
  const preselected = searchParams.get("serviceId") ?? trendServiceIds[searchParams.get("service") ?? ""] ?? "";
  const [services, setServices] = useState<Service[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [hairstyles, setHairstyles] = useState<Hairstyle[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [imageError, setImageError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [step, setStep] = useState(0);
  const [serviceId, setServiceId] = useState(preselected);
  const [staffId, setStaffId] = useState("any");
  const today = fmtDate(new Date());
  const [month, setMonth] = useState(today);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [form, setForm] = useState({ customerName: "", customerEmail: "", customerPhone: "" });
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [applyVisitReward, setApplyVisitReward] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [done, setDone] = useState<Appointment | null>(null);
  const headingRef = useRef<HTMLDivElement>(null);

  const handleSessionChange = useCallback((session: Session | null) => {
    setAccessToken(session?.access_token ?? null);
    if (session?.user) {
      const metadataName = session.user.user_metadata.full_name ?? session.user.user_metadata.name;
      setForm((current) => ({
        ...current,
        customerEmail: session.user.email ?? current.customerEmail,
        customerName: typeof metadataName === "string" ? metadataName : current.customerName,
      }));
    } else {
      setApplyVisitReward(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetchJson<Service[]>("/api/services", controller.signal),
      fetchJson<Staff[]>("/api/staff", controller.signal),
    ]).then(([nextServices, nextStaff]) => {
      setServices(nextServices);
      setStaff(nextStaff);
      setLoadError("");
      setLoading(false);
    }).catch((caught: unknown) => {
      if (caught instanceof Error && caught.name === "AbortError") return;
      setLoadError("Could not load salon services. Please check your connection and try again.");
      setLoading(false);
    });
    fetchJson<Hairstyle[]>("/api/hairstyles", controller.signal)
      .then((items) => { setHairstyles(items); setImageError(""); })
      .catch((caught: unknown) => {
        if (caught instanceof Error && caught.name === "AbortError") return;
        setImageError("Style photos are temporarily unavailable. You can still book a service.");
      });
    return () => controller.abort();
  }, [loadAttempt]);

  const service = services.find((item) => item.id === serviceId);
  const eligibleStaff = staff.filter((item) => item.serviceIds.includes(serviceId));
  const slotsKey = `${serviceId}|${staffId}|${date}|${refresh}`;
  const [loaded, setLoaded] = useState<SlotResult>({ key: "", slots: [], error: "" });
  const slotsLoading = !!service && !!date && loaded.key !== slotsKey;
  const slots = loaded.key === slotsKey ? loaded.slots : [];
  const slotsError = loaded.key === slotsKey ? loaded.error : "";
  const timeAvailable = !slotsLoading && !slotsError && slots.some((slot) => slot.time === time);

  useEffect(() => {
    if (!serviceId || !date) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ serviceId, date });
    if (staffId !== "any") params.set("staffId", staffId);
    fetchJson<Slot[]>(`/api/availability?${params}`, controller.signal)
      .then((items) => {
        if (!Array.isArray(items)) throw new Error("Invalid availability response");
        setLoaded({ key: slotsKey, slots: items, error: "" });
      })
      .catch((caught: unknown) => {
        if (caught instanceof Error && caught.name === "AbortError") return;
        setLoaded({ key: slotsKey, slots: [], error: "Could not load available times. Please try again." });
      });
    return () => controller.abort();
  }, [serviceId, staffId, date, slotsKey]);

  useEffect(() => {
    const onFocus = () => setRefresh((value) => value + 1);
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  const navigate = (next: number) => {
    setError("");
    setStep(next);
    requestAnimationFrame(() => headingRef.current?.focus());
  };

  const chooseService = (id: string) => {
    if (id === serviceId) return;
    setServiceId(id);
    setStaffId("any");
    setDate("");
    setTime("");
  };

  const shiftMonth = (amount: number) => {
    const next = new Date(`${month.slice(0, 7)}-01T00:00:00Z`);
    next.setUTCMonth(next.getUTCMonth() + amount);
    setMonth(next.toISOString().slice(0, 10));
  };

  async function submit() {
    if (!service || !date || !timeAvailable || submitting) {
      setError("Please choose an available appointment time before booking.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({ serviceId, staffId, date, time, ...form, applyVisitReward }),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body.error ?? "Booking failed. Please try again.");
        if (res.status === 409) {
          setTime("");
          setRefresh((value) => value + 1);
          setStep(1);
        }
        return;
      }
      setDone(body as Appointment);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    const stylist = staff.find((item) => item.id === done.staffId);
    const bookedService = services.find((item) => item.id === done.serviceId);
    const discount = done.discountCents ?? 0;
    return (
      <section aria-live="polite" className="booking-confirmation">
        <span className="booking-confirmation-icon"><Check size={28} /></span>
        <p className="booking-kicker">REQUEST RECEIVED</p>
        <h2>Your appointment is booked!</h2>
        <p>Your appointment is pending salon confirmation. Your reference is <strong>{done.id}</strong>.</p>
        <dl className="booking-summary-list">
          <SummaryRow label="Service" value={bookedService?.name ?? "Service"} />
          <SummaryRow label="Stylist" value={stylist?.name ?? "Assigned stylist"} />
          <SummaryRow label="Date & time" value={`${done.date} at ${fmt12(done.time)}`} />
          {discount > 0 && <SummaryRow label="Visit reward" value={`−${money(discount)}`} />}
          <SummaryRow label="Estimated total" value={money(Math.max(0, (bookedService?.priceCents ?? 0) - discount))} />
          <SummaryRow label="Status" value="Pending salon confirmation" />
        </dl>
        <button type="button" className="booking-primary" onClick={() => location.reload()}>Book another appointment</button>
      </section>
    );
  }

  const total = service ? Math.max(0, service.priceCents - (applyVisitReward ? VISIT_REWARD_CENTS : 0)) : 0;
  const canAdvance = step === 0 ? !!service : step === 1 ? !!date && !!time && timeAvailable : true;

  return (
    <div className="booking-flow">
      <ol className="booking-progress" aria-label="Booking progress">
        {steps.map((label, index) => (
          <li key={label} aria-current={step === index ? "step" : undefined} className={index === step ? "booking-progress-current" : index < step ? "booking-progress-complete" : ""}>
            <span className="booking-progress-number">{index < step ? <Check size={16} aria-label="Completed" /> : index + 1}</span>
            <span>{label}</span>
          </li>
        ))}
      </ol>
      <div className="booking-layout">
        <div className="booking-main-content">
          <div ref={headingRef} tabIndex={-1} className="booking-step-focus">
            {loading && <div className="booking-message" role="status">Loading salon services…</div>}
            {loadError && <div className="booking-message booking-error" role="alert">{loadError}<button type="button" onClick={() => { setLoading(true); setLoadError(""); setLoadAttempt((value) => value + 1); }}>Try again</button></div>}
            {!loading && !loadError && step === 0 && (
              <>
                {imageError && <p className="booking-inline-notice" role="status">{imageError}</p>}
                <BookingServicePicker services={services} hairstyles={hairstyles} selectedId={serviceId} onSelect={chooseService} />
              </>
            )}
            {!loading && !loadError && step === 1 && service && (
              <section className="booking-section" aria-labelledby="booking-schedule-heading">
                <div className="booking-section-heading"><p className="booking-kicker">02 / YOUR SCHEDULE</p><h2 id="booking-schedule-heading">Make time for you</h2><p>Choose your stylist, date, and an available time.</p></div>
                <div className="booking-white-card">
                  <label className="booking-field">Stylist
                    <select value={staffId} onChange={(event) => { setStaffId(event.target.value); setTime(""); }} className="booking-input">
                      <option value="any">Any available stylist</option>
                      {eligibleStaff.map((item) => <option value={item.id} key={item.id}>{item.name}{item.role ? ` · ${item.role}` : ""}</option>)}
                    </select>
                  </label>
                  {eligibleStaff.length === 0 && <p className="booking-field-note">No stylists are currently available for this service.</p>}
                  <div className="booking-calendar-heading">
                    <button type="button" aria-label="Previous month" disabled={month.slice(0, 7) <= today.slice(0, 7)} onClick={() => shiftMonth(-1)}>‹</button>
                    <strong>{new Date(`${month.slice(0, 7)}-01T00:00:00Z`).toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}</strong>
                    <button type="button" aria-label="Next month" disabled={month.slice(0, 7) >= addDays(today, 180).slice(0, 7)} onClick={() => shiftMonth(1)}>›</button>
                  </div>
                  <MonthGrid month={month} selected={date} disabled={(day) => day < today || day > addDays(today, 180)} onSelect={(day) => { setDate(day); setTime(""); }} />
                </div>
                {date && (
                  <div className="booking-times" aria-live="polite">
                    <h3>Available times <span>· {date}</span></h3>
                    {slotsLoading ? <p>Loading available times…</p> : slotsError ? <div role="alert"><p>{slotsError}</p><button className="booking-inline-button" type="button" onClick={() => setRefresh((value) => value + 1)}>Try again</button></div> : slots.length === 0 ? <p>No availability on this day. Try another date.</p> : (
                      <div className="booking-time-grid">{slots.map((slot) => <button key={slot.time} type="button" aria-pressed={time === slot.time} className={time === slot.time ? "booking-time-selected" : ""} onClick={() => setTime(slot.time)}>{fmt12(slot.time)}{time === slot.time && <Check size={14} aria-hidden="true" />}</button>)}</div>
                    )}
                  </div>
                )}
              </section>
            )}
            <div hidden={step !== 2 || loading || !!loadError}>
              <section className="booking-section" aria-labelledby="booking-details-heading">
                <div className="booking-section-heading"><p className="booking-kicker">03 / YOUR DETAILS</p><h2 id="booking-details-heading">Tell us about you</h2><p>Sign in for rewards or continue booking as a guest.</p></div>
                <CustomerAccount onSessionChange={handleSessionChange} applyReward={applyVisitReward} onApplyRewardChange={setApplyVisitReward} />
                <form id="booking-details-form" className="booking-white-card booking-details-form" onSubmit={(event) => { event.preventDefault(); navigate(3); }}>
                  <label className="booking-field">Full name<input className="booking-input" required autoComplete="name" maxLength={100} value={form.customerName} onChange={(event) => setForm({ ...form, customerName: event.target.value })} /></label>
                  <label className="booking-field">Email address<input className="booking-input" type="email" required autoComplete="email" maxLength={160} value={form.customerEmail} onChange={(event) => setForm({ ...form, customerEmail: event.target.value })} /></label>
                  <label className="booking-field">Phone number<input className="booking-input" type="tel" required autoComplete="tel" pattern={"[\\d\\s\\(\\)\\+\\.\\-]{7,}"} value={form.customerPhone} onChange={(event) => setForm({ ...form, customerPhone: event.target.value })} /></label>
                  <button type="submit" className="booking-primary booking-details-submit">Review booking <ArrowRight size={17} /></button>
                </form>
              </section>
            </div>
            {!loading && !loadError && step === 3 && service && (
              <section className="booking-section" aria-labelledby="booking-review-heading">
                <div className="booking-section-heading"><p className="booking-kicker">04 / REVIEW &amp; PAYMENT</p><h2 id="booking-review-heading">You&apos;re almost there</h2><p>Review your details before requesting your appointment.</p></div>
                <div className="booking-white-card booking-review">
                  <div className="booking-review-heading"><ShieldCheck size={21} /><h3>Payment information</h3></div>
                  <p>Online payment is not available. The salon will provide any payment or deposit details directly.</p>
                  <dl className="booking-summary-list">
                    <SummaryRow label="Name" value={form.customerName} />
                    <SummaryRow label="Email" value={form.customerEmail} />
                    <SummaryRow label="Phone" value={form.customerPhone} />
                  </dl>
                </div>
              </section>
            )}
            {error && <div className="booking-message booking-error" role="alert">{error}</div>}
          </div>
          {step > 0 && !loading && !loadError && <button type="button" className="booking-back" onClick={() => navigate(step - 1)}><ArrowLeft size={17} /> Back to {steps[step - 1]}</button>}
        </div>
        {!loading && !loadError && (
          <aside className="booking-summary" aria-label="Booking summary">
            <div className="booking-summary-title"><div><p className="booking-kicker">YOUR APPOINTMENT</p><h2>Booking summary</h2></div><Scissors size={21} aria-hidden="true" /></div>
            <div className="booking-summary-service">
              <span className="booking-summary-icon"><Scissors size={20} /></span>
              <span><strong>{service?.name ?? "Choose a service"}</strong><small>{service ? `${service.category} · ${service.durationMin} min` : "Your selection will appear here"}</small></span>
            </div>
            {date && <p className="booking-summary-detail"><CalendarDays size={16} /> {date}</p>}
            {time && <p className="booking-summary-detail"><Clock3 size={16} /> {fmt12(time)}</p>}
            {service && <dl className="booking-summary-list">
              <SummaryRow label="Service" value={money(service.priceCents)} />
              {applyVisitReward && <SummaryRow label="Visit reward" value={`−${money(Math.min(VISIT_REWARD_CENTS, service.priceCents))}`} />}
              <SummaryRow label="Estimated total" value={money(total)} />
            </dl>}
            {step === 2 ? (
              <button type="submit" form="booking-details-form" className="booking-primary">Review booking <ArrowRight size={17} /></button>
            ) : step === 3 ? (
              <button type="button" className="booking-primary" disabled={submitting || !timeAvailable} onClick={() => void submit()}>{submitting ? "Booking…" : slotsLoading ? "Checking availability…" : "Confirm booking"} <ArrowRight size={17} /></button>
            ) : (
              <button type="button" className="booking-primary" disabled={!canAdvance} onClick={() => navigate(step + 1)}>{step === 0 ? "Choose a time" : "Continue to details"} <ArrowRight size={17} /></button>
            )}
            {step === 3 && !timeAvailable && !slotsLoading && <p className="booking-summary-note" role="alert">Your selected time is no longer available. Go back to choose another time.</p>}
            <p className="booking-summary-note">No payment is collected online.</p>
          </aside>
        )}
      </div>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return <div><dt>{label}</dt><dd>{value}</dd></div>;
}
