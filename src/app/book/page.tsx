import { Suspense } from "react";
import Link from "next/link";
import BookingFlow from "@/components/BookingFlow";

export const metadata = { title: "Book an appointment · Beast at Braids" };

export default function BookPage() {
  return (
    <main className="booking-shell">
      <header className="booking-page-header">
        <Link href="/" className="booking-brand">Beast<span>@</span>Braids</Link>
        <p>YOUR LOOK. YOUR MOMENT.</p>
        <h1>Let&apos;s book your next look.</h1>
        <p>Great hair starts here. Book your appointment in a few easy steps.</p>
      </header>
      <Suspense fallback={<p className="booking-message" role="status">Loading booking…</p>}>
        <BookingFlow />
      </Suspense>
    </main>
  );
}
