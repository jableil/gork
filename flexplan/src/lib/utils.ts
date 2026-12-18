import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Statute mile in kilometers (internal pace/distance storage stays metric). */
export const KM_PER_MILE = 1.60934;

export function secPerKmToSecPerMile(secondsPerKm: number): number {
  return secondsPerKm * KM_PER_MILE;
}

export function secPerMileToSecPerKm(secondsPerMile: number): number {
  return secondsPerMile / KM_PER_MILE;
}

export function kmToMiles(km: number): number {
  return km / KM_PER_MILE;
}

export function milesToKm(miles: number): number {
  return miles * KM_PER_MILE;
}

/** Display pace as min/mi (input is seconds per km). */
export function formatPace(secondsPerKm: number): string {
  if (!Number.isFinite(secondsPerKm) || secondsPerKm <= 0) return "—";
  const total = Math.round(secPerKmToSecPerMile(secondsPerKm));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}/mi`;
}

/** Display run distance in miles (input is km). */
export function formatDistance(km: number, digits = 1): string {
  if (!Number.isFinite(km) || km <= 0) return "—";
  const miles = kmToMiles(km);
  const rounded =
    miles >= 10 ? miles.toFixed(0) : miles.toFixed(digits).replace(/\.0$/, "");
  return `${rounded} mi`;
}

export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return "—";
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m} min`;
  return `${h}h ${m.toString().padStart(2, "0")}m`;
}

export function startOfWeek(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day; // Monday start
  d.setDate(d.getDate() + diff);
  return d;
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = (date.getMonth() + 1).toString().padStart(2, "0");
  const d = date.getDate().toString().padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}
