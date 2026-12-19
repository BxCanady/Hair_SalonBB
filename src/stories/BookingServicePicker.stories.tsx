import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, within } from "storybook/test";
import { useState } from "react";
import BookingServicePicker from "@/components/BookingServicePicker";
import type { Service } from "@/lib/types";

const services: Service[] = [
  { id: "cut", name: "Haircut", category: "Cuts", description: "Wash, cut and finish.", durationMin: 45, priceCents: 5500 },
  { id: "style", name: "Styling", category: "Styling", description: "A style tailored to you.", durationMin: 60, priceCents: 6500 },
];

const meta: Meta<typeof BookingServicePicker> = {
  title: "Booking/Service picker",
  component: BookingServicePicker,
  parameters: { layout: "padded", a11y: { test: "error" } },
  args: { services, hairstyles: [], selectedId: "", onSelect: () => {} },
  render: function Render(args) {
    const [selectedId, setSelectedId] = useState(args.selectedId);
    return <div className="booking-shell" style={{ maxWidth: 850, padding: 24 }}><BookingServicePicker {...args} selectedId={selectedId} onSelect={setSelectedId} /></div>;
  },
};

export default meta;
type Story = StoryObj<typeof BookingServicePicker>;
export const Default: Story = {};
export const Selected: Story = { args: { selectedId: "style" } };
export const Empty: Story = { args: { services: [] } };
export const SearchAndSelect: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByRole("searchbox", { name: "Search services" }), "style");
    await expect(canvas.queryByRole("button", { name: /Haircut/ })).not.toBeInTheDocument();
    const styling = canvas.getByRole("button", { name: /Styling.*tailored/i });
    await userEvent.click(styling);
    await expect(styling).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.getByText("Selected")).toBeInTheDocument();
  },
};
