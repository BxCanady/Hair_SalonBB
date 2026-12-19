import type { Hairstyle, Service } from "./types";

export function filterBookingServices(services: Service[], category: string, search: string): Service[] {
  const query = search.trim().toLocaleLowerCase();
  return services.filter((service) => {
    const matchesCategory = category === "All" || service.category === category;
    const matchesSearch = !query || [service.name, service.category, service.description]
      .some((value) => value.toLocaleLowerCase().includes(query));
    return matchesCategory && matchesSearch;
  });
}

export function getServiceExample(serviceId: string, hairstyles: Hairstyle[]): Hairstyle | undefined {
  return hairstyles.find((hairstyle) => hairstyle.isPublished && hairstyle.serviceId === serviceId && hairstyle.imageUrl);
}
