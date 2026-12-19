"use client";

import { useMemo, useState } from "react";
import { Check, Clock3, Search } from "lucide-react";
import FallbackImage from "./FallbackImage";
import { filterBookingServices, getServiceExample } from "@/lib/bookingServices";
import { money } from "@/lib/time";
import type { Hairstyle, Service } from "@/lib/types";

export default function BookingServicePicker({ services, hairstyles, selectedId, onSelect }: {
  services: Service[];
  hairstyles: Hairstyle[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const categories = useMemo(() => [...new Set(services.map((service) => service.category))], [services]);
  const visible = filterBookingServices(services, category, search);

  return (
    <section aria-labelledby="booking-service-heading" className="booking-section">
      <div className="booking-section-heading">
        <p className="booking-kicker">01 / YOUR SERVICE</p>
        <h2 id="booking-service-heading">Find your perfect look</h2>
        <p>Choose a service to get started. Your next great hair day awaits.</p>
      </div>
      <label className="booking-search">
        <Search size={20} aria-hidden="true" />
        <span className="sr-only">Search services</span>
        <input type="search" placeholder="Search services or categories" value={search} onChange={(event) => setSearch(event.target.value)} />
      </label>
      <div className="booking-filters" role="group" aria-label="Filter by service category">
        {["All", ...categories].map((item) => (
          <button type="button" key={item} aria-pressed={category === item} className={category === item ? "booking-filter-active" : ""} onClick={() => setCategory(item)}>{item}</button>
        ))}
      </div>
      <p className="booking-result-count" aria-live="polite">{visible.length} {visible.length === 1 ? "service" : "services"} available</p>
      {visible.length === 0 ? (
        <div className="booking-empty"><strong>No services found</strong><p>{services.length ? "Try another search or category." : "Services are not available right now. Please check back later."}</p></div>
      ) : (
        <div className="booking-service-grid">
          {visible.map((service) => {
            const image = getServiceExample(service.id, hairstyles);
            const selected = selectedId === service.id;
            return (
              <button type="button" key={service.id} aria-pressed={selected} onClick={() => onSelect(service.id)} className={`booking-service-card ${selected ? "booking-service-selected" : ""}`}>
                {image && (
                  <div className="booking-service-image">
                    <FallbackImage src={image.imageUrl} title={image.title} alternativeUrls={image.imageAlternativeUrls} alt="" aria-hidden="true" className="booking-service-photo" />
                    <span>Example: {image.title}</span>
                  </div>
                )}
                <span className="booking-service-body">
                  <span className="booking-service-meta"><span>{service.category}</span>{selected && <span className="booking-selected-label"><Check size={14} /> Selected</span>}</span>
                  <span className="booking-service-title"><strong>{service.name}</strong><strong>{money(service.priceCents)}</strong></span>
                  {service.description && <span className="booking-service-description">{service.description}</span>}
                  <span className="booking-duration"><Clock3 size={15} aria-hidden="true" /> {service.durationMin} min</span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
