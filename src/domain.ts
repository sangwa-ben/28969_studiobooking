export type BookingStatus =
  | "PENDING_APPROVAL"
  | "CONFIRMED"
  | "COMPLETED"
  | "CANCELLED";

export type BookingType = "PHOTO_SESSION" | "STUDIO_RENTAL";

export interface BookingWindow {
  startAt: Date;
  endAt: Date;
  status: BookingStatus;
}

export function overlaps(
  startAt: Date,
  endAt: Date,
  otherStart: Date,
  otherEnd: Date,
): boolean {
  return otherStart < endAt && otherEnd > startAt;
}

export function depositFor(price: number): number {
  if (!Number.isFinite(price) || price < 0) {
    throw new RangeError("Price must be a non-negative number.");
  }
  return Math.ceil(price / 2);
}

export function isStudioTimeValid(startAt: Date, endAt: Date, now = new Date()): boolean {
  if (!Number.isFinite(startAt.getTime()) || !Number.isFinite(endAt.getTime())) return false;
  if (endAt <= startAt || startAt <= now) return false;
  const open = new Date(startAt);
  open.setHours(9, 0, 0, 0);
  const close = new Date(startAt);
  close.setHours(18, 0, 0, 0);
  return startAt >= open && endAt <= close && startAt.getMinutes() % 30 === 0
    && startAt.getSeconds() === 0 && startAt.getMilliseconds() === 0;
}

export function availableStartTimes(
  day: string,
  durationMinutes: number,
  busy: BookingWindow[],
  now = new Date(),
): string[] {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match || durationMinutes < 1 || durationMinutes > 480) return [];
  const [year, month, date] = match.slice(1).map(Number);
  const dayStart = new Date(year, month - 1, date);
  if (
    dayStart.getFullYear() !== year
    || dayStart.getMonth() !== month - 1
    || dayStart.getDate() !== date
  ) return [];

  const times: string[] = [];
  for (let minute = 9 * 60; minute <= 18 * 60; minute += 30) {
    const startAt = new Date(dayStart);
    startAt.setMinutes(minute);
    const endAt = new Date(startAt.getTime() + durationMinutes * 60_000);
    if (endAt.getHours() > 18 || (endAt.getHours() === 18 && endAt.getMinutes() > 0)) continue;
    if (startAt <= now) continue;
    const conflict = busy.some((item) => item.status !== "CANCELLED"
      && overlaps(startAt, endAt, item.startAt, item.endAt));
    if (!conflict) {
      times.push(`${String(startAt.getHours()).padStart(2, "0")}:${String(startAt.getMinutes()).padStart(2, "0")}`);
    }
  }
  return times;
}

export function parseMoney(value: unknown, allowZero = false): number {
  const raw = typeof value === "number" ? String(value) : String(value ?? "").trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) throw new TypeError("Enter a valid amount.");
  const amount = Number(raw);
  if (!Number.isFinite(amount) || amount > 99_999_999.99 || amount < 0 || (!allowZero && amount === 0)) {
    throw new RangeError("Amount is outside the allowed range.");
  }
  return Math.round(amount * 100) / 100;
}

export function parseLocalDateTime(value: unknown): Date {
  if (typeof value !== "string") {
    throw new TypeError("Choose a valid local studio time.");
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) throw new TypeError("Choose a valid local studio time.");
  const [, yearText, monthText, dayText, hourText, minuteText] = match;
  const [year, month, day, hour, minute] = [yearText, monthText, dayText, hourText, minuteText].map(Number);
  const parsed = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (
    parsed.getFullYear() !== year || parsed.getMonth() !== month - 1 || parsed.getDate() !== day
    || parsed.getHours() !== hour || parsed.getMinutes() !== minute
  ) {
    throw new TypeError("Choose a valid local studio time.");
  }
  return parsed;
}

export function splitName(fullName: unknown): { firstName: string; lastName: string } {
  if (typeof fullName !== "string") throw new TypeError("Enter your full name.");
  const parts = fullName.trim().split(/\s+/);
  if (parts.length < 2 || !parts[0] || !parts.slice(1).join(" ")) {
    throw new TypeError("Enter your full name.");
  }
  const firstName = parts[0];
  const lastName = parts.slice(1).join(" ");
  if (firstName.length > 80 || lastName.length > 80) {
    throw new RangeError("Name is too long.");
  }
  return { firstName, lastName };
}
