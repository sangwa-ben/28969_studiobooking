import assert from "node:assert/strict";
import test from "node:test";
import {
  availableStartTimes,
  depositFor,
  isStudioTimeValid,
  overlaps,
  parseMoney,
  splitName,
} from "./domain";

test("schedule windows overlap only when their time ranges intersect", () => {
  assert.equal(overlaps(new Date("2026-12-13T10:00:00"), new Date("2026-12-13T11:00:00"), new Date("2026-12-13T10:30:00"), new Date("2026-12-13T11:30:00")), true);
  assert.equal(overlaps(new Date("2026-12-13T10:00:00"), new Date("2026-12-13T11:00:00"), new Date("2026-12-13T11:00:00"), new Date("2026-12-13T12:00:00")), false);
});

test("the deposit rounds a half-price value up to the next whole RWF", () => {
  assert.equal(depositFor(20_000), 10_000);
  assert.equal(depositFor(35_001), 17_501);
});

test("studio sessions use half-hour starts and end by 6 PM", () => {
  const now = new Date("2026-12-12T08:00:00");
  assert.equal(isStudioTimeValid(new Date("2026-12-12T09:30:00"), new Date("2026-12-12T10:30:00"), now), true);
  assert.equal(isStudioTimeValid(new Date("2026-12-12T09:15:00"), new Date("2026-12-12T10:15:00"), now), false);
  assert.equal(isStudioTimeValid(new Date("2026-12-12T17:30:00"), new Date("2026-12-12T18:30:00"), now), false);
});

test("available times exclude existing bookings and closed hours", () => {
  const now = new Date("2026-12-12T08:00:00");
  const times = availableStartTimes("2026-12-12", 60, [
    {
      startAt: new Date("2026-12-12T10:00:00"),
      endAt: new Date("2026-12-12T11:00:00"),
      status: "CONFIRMED",
    },
  ], now);
  assert.equal(times.includes("10:00"), false);
  assert.equal(times.includes("09:30"), false);
  assert.equal(times.includes("11:00"), true);
  assert.equal(times.includes("17:30"), false);
});

test("money and names are validated before reaching Oracle", () => {
  assert.equal(parseMoney("20000.50"), 20_000.5);
  assert.throws(() => parseMoney("1.234"));
  assert.deepEqual(splitName("Avery Morgan"), { firstName: "Avery", lastName: "Morgan" });
  assert.throws(() => splitName("Avery"));
});
