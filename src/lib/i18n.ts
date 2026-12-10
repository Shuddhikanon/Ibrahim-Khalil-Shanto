import type { AppLanguage } from '../types/business';

export function t(lang: AppLanguage, bn: string, en: string): string {
  return lang === 'en' ? en : bn;
}

export function formatBDT(amount: number, lang: AppLanguage = 'bn'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat(lang === 'en' ? 'en-BD' : 'bn-BD', {
    minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(safe);
  return `৳${formatted}`;
}

export function formatQty(qty: number, lang: AppLanguage = 'bn'): string {
  const safe = Number.isFinite(qty) ? qty : 0;
  return new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'bn-BD', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function nowTimeHHMM(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * Formats YYYY-MM-DD strictly as DD-MM-YYYY per Smart Hisab specification.
 */
export function formatDateDDMMYYYY(isoDate?: string | null): string {
  if (!isoDate || isoDate.length < 10) return isoDate || '—';
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

export function isDateOverdue(dueDate?: string, dueAmount = 0): boolean {
  if (!dueDate || dueAmount <= 0) return false;
  return dueDate < todayISO();
}

export function createSafeId(prefix = 'doc'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export async function hashPin(pin: string): Promise<string> {
  const normalized = pin.trim();
  if (!normalized) return '';
  const data = new TextEncoder().encode(`smart_hisab_pin_${normalized}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function getTimestampMillis(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'object' && val !== null && 'toMillis' in val) {
    const fn = (val as { toMillis?: () => number }).toMillis;
    if (typeof fn === 'function') return fn();
  }
  return 0;
}
