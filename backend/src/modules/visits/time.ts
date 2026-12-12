import { z } from "zod";

// Dates and slots are India Standard Time.
const IST_OFFSET_MS = 330 * 60_000;

export const slot = z.string().regex(/^(1[0-2]|[1-9]):[0-5]\d (AM|PM)$/, "Choose a time slot.");

export function toInstant(date: string, time: string) {
  const [clock = "", half] = time.split(" ");
  const [hour = 0, minute = 0] = clock.split(":").map(Number);
  const hour24 = (hour % 12) + (half === "PM" ? 12 : 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return new Date(`${date}T${pad(hour24)}:${pad(minute)}:00+05:30`);
}

export function toDateAndSlot(at: Date) {
  const local = new Date(at.getTime() + IST_OFFSET_MS);
  const hour = local.getUTCHours();
  return {
    date: local.toISOString().slice(0, 10),
    slot: `${hour % 12 || 12}:${String(local.getUTCMinutes()).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`,
  };
}

/** "Sat, 19 Dec, 11:00 AM" in IST, for notifications and activity logs. */
export function describeVisitTime(at: Date) {
  const { slot: time } = toDateAndSlot(at);
  const day = at.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
  return `${day}, ${time}`;
}
