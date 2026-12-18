// Oraret e mundshme te turneve
export const SHIFT_OPTIONS = ["08:00 - 16:00", "10:00 - 18:00", "14:00 - 22:00"];

// Orari baze javor (e hene = 1 ... e premte = 5)
const WEEKLY_TEMPLATE = {
  1: "08:00 - 16:00",
  2: "08:00 - 16:00",
  3: "10:00 - 18:00",
  4: "08:00 - 16:00",
  5: "08:00 - 16:00",
};

// Data ne formatin YYYY-MM-DD sipas ores lokale
export function toISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseISODate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function todayISO() {
  return toISODate(new Date());
}

// E hena e javes se tanishme (ne fundjave: e hena e ardhshme)
export function scheduleWeekStart(reference = new Date()) {
  const date = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate());
  const day = date.getDay();
  if (day === 6) date.setDate(date.getDate() + 2);
  else if (day === 0) date.setDate(date.getDate() + 1);
  else date.setDate(date.getDate() - (day - 1));
  return date;
}

export function startOfWeek(reference = new Date()) {
  const date = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate());
  const day = (date.getDay() + 6) % 7; // e hena = 0
  date.setDate(date.getDate() - day);
  return date;
}

// Turnet baze te javes: [{ date, day, time }]
export function baseWeekShifts(reference = new Date()) {
  const monday = scheduleWeekStart(reference);
  const shifts = [];
  for (let i = 0; i < 5; i++) {
    const date = new Date(monday);
    date.setDate(monday.getDate() + i);
    shifts.push({
      date: toISODate(date),
      day: date.toLocaleDateString("en-US", { weekday: "long" }),
      time: WEEKLY_TEMPLATE[date.getDay()],
    });
  }
  return shifts;
}

export function formatDate(iso, options = { weekday: "short", month: "short", day: "numeric" }) {
  if (!iso) return "";
  // Te dhenat e vjetra kane data si "November 30" - i shfaqim ashtu sic jane
  if (!/^\d{4}-\d{2}-\d{2}/.test(iso)) return iso;
  const date = iso.length === 10 ? parseISODate(iso) : new Date(iso);
  return date.toLocaleDateString("en-US", options);
}

export function formatTime(isoDateTime) {
  if (!isoDateTime) return "--:--";
  return new Date(isoDateTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function formatDateTime(isoDateTime) {
  if (!isoDateTime) return "";
  return new Date(isoDateTime).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function timeAgo(isoDateTime) {
  if (!isoDateTime) return "";
  const seconds = Math.floor((Date.now() - new Date(isoDateTime).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} d ago`;
  return formatDate(isoDateTime.slice(0, 10));
}

// Oret e punuara ne nje seance (seanca aktive llogaritet deri tani)
export function sessionHours(record, now = Date.now()) {
  const start = new Date(record.clock_in).getTime();
  const end = record.clock_out ? new Date(record.clock_out).getTime() : now;
  return Math.max(end - start, 0) / 3_600_000;
}

export function hoursSince(records, fromDate, toDate = null) {
  return records
    .filter((r) => {
      const start = new Date(r.clock_in);
      return start >= fromDate && (!toDate || start < toDate);
    })
    .reduce((total, r) => total + sessionHours(r), 0);
}

export function formatHours(hours) {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  if (m === 60) return `${h + 1}h 0m`;
  return `${h}h ${m}m`;
}

export function formatMoney(amount) {
  return new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" }).format(amount);
}

export function shortAddress(address) {
  return address ? `${address.slice(0, 6)}…${address.slice(-4)}` : "";
}
