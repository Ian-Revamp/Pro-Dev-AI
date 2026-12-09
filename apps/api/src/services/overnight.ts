import { DateTime } from "luxon";

type WindowSettings = {
  timezone: string;
  afterHoursStart: string;
  afterHoursEnd: string;
};

export function overnightWindow(
  contractor: WindowSettings,
  now: DateTime = DateTime.now(),
) {
  const zone = contractor.timezone || "America/New_York";
  const local = now.setZone(zone);
  const [startHour, startMinute] = contractor.afterHoursStart
    .split(":")
    .map(Number);
  const [endHour, endMinute] = contractor.afterHoursEnd.split(":").map(Number);

  const end = local.startOf("day").set({
    hour: endHour,
    minute: endMinute,
    second: 0,
    millisecond: 0,
  });
  const start = end.minus({ days: 1 }).set({
    hour: startHour,
    minute: startMinute,
    second: 0,
    millisecond: 0,
  });

  return {
    start: start.toUTC().toJSDate(),
    end: end.toUTC().toJSDate(),
    zone,
  };
}

export function formatWindowLabel(contractor: WindowSettings) {
  const format = (value: string) => {
    const [hour, minute] = value.split(":").map(Number);
    const date = DateTime.fromObject({ hour, minute });
    return date.toFormat("h:mm a");
  };
  return `${format(contractor.afterHoursStart)} to ${format(contractor.afterHoursEnd)}`;
}
