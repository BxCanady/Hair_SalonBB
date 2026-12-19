import { describe, expect, it } from "vitest";
import { filterBookingServices, getServiceExample } from "./bookingServices";
import type { Hairstyle, Service } from "./types";

const services: Service[] = [
  { id: "cut", name: "Haircut", category: "Cuts", description: "Wash and style", durationMin: 45, priceCents: 5000 },
  { id: "color", name: "Color", category: "Color", description: "Gloss finish", durationMin: 90, priceCents: 10000 },
];

describe("booking service discovery", () => {
  it("combines category and case-insensitive search across service fields", () => {
    expect(filterBookingServices(services, "Cuts", " STYLE ").map((service) => service.id)).toEqual(["cut"]);
    expect(filterBookingServices(services, "Color", "cut")).toEqual([]);
    expect(filterBookingServices(services, "All", "color").map((service) => service.id)).toEqual(["color"]);
  });

  it("only uses published images linked to the requested service", () => {
    const hairstyles: Hairstyle[] = [
      { id: "draft", title: "Draft", description: "", imageUrl: "/draft.jpg", serviceId: "cut", priceCents: 0, durationMin: 30, isPublished: false, sortOrder: 0, createdAt: "", updatedAt: "" },
      { id: "published", title: "Published", description: "", imageUrl: "/cut.jpg", serviceId: "cut", priceCents: 0, durationMin: 30, isPublished: true, sortOrder: 1, createdAt: "", updatedAt: "" },
    ];
    expect(getServiceExample("cut", hairstyles)?.id).toBe("published");
    expect(getServiceExample("color", hairstyles)).toBeUndefined();
  });
});
