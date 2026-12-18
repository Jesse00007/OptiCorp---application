import { SouthAfricanCity, UserRole, VehicleStatus } from '../types/opticorp';

export const CITIES: SouthAfricanCity[] = [
  'Pretoria',
  'Johannesburg',
  'Cape Town',
  'Port Elizabeth',
  'Durban',
  'Nelspruit',
  'Bloemfontein',
];

export const CITY_CODES: Record<SouthAfricanCity, string> = {
  Pretoria: 'PTA',
  Johannesburg: 'JHB',
  'Cape Town': 'CPT',
  'Port Elizabeth': 'PLZ',
  Durban: 'DBN',
  Nelspruit: 'NLP',
  Bloemfontein: 'BFN',
};

export function presence(s: string): boolean {
  return s.trim().length > 0;
}

export function isAlphaSpace(s: string): boolean {
  if (!presence(s)) return false;
  return /^[a-zA-Z\s'-]+$/.test(s);
}

export function isAlphaSpaceStrict(s: string): boolean {
  if (s.length === 0) return false;
  return /^[a-zA-Z\s]+$/.test(s);
}

export function isValidId(s: string): boolean {
  if (!presence(s)) return false;
  return /^[A-Z0-9-]+$/.test(s);
}

export function isValidEmail(s: string): boolean {
  if (s.includes(' ')) return false;
  const atIdx = s.indexOf('@');
  if (atIdx < 1 || atIdx === s.length - 1) return false;
  const afterAt = s.slice(atIdx + 1);
  return afterAt.includes('.') && !afterAt.startsWith('.') && !afterAt.endsWith('.');
}

export function isValidUsername(s: string): boolean {
  if (s.trim().length < 3) return false;
  return /^[a-zA-Z0-9_.]+$/.test(s);
}

// 8-4 rule: minimum 8 characters + uppercase, lowercase, digit, special char, no spaces
export function isValidPassword(s: string): boolean {
  if (s.length < 8 || s.includes(' ')) return false;
  const hasUp = /[A-Z]/.test(s);
  const hasLo = /[a-z]/.test(s);
  const hasDig = /[0-9]/.test(s);
  const hasSpec = /[^A-Za-z0-9]/.test(s);
  return hasUp && hasLo && hasDig && hasSpec;
}

export function parseRealAmount(s: string): number | null {
  const cleaned = s.replace(/[Rr\s]/g, '').trim();
  const target = cleaned === '' ? '0' : cleaned;
  if (!/^-?\d+(\.\d+)?$/.test(target)) return null;
  const val = Number(target);
  if (!Number.isFinite(val) || val < 0) return null;
  return val;
}

export function isValidCity(s: string): s is SouthAfricanCity {
  return (CITIES as string[]).includes(s);
}

export function isValidRole(s: string): s is UserRole {
  return s === 'Admin' || s === 'Dispatcher' || s === 'Consumer';
}

export function isValidStatus(s: string): s is VehicleStatus {
  return s === 'Available' || s === 'On Route' || s === 'Maintenance';
}

export function formatCurrency(amount: number): string {
  return `R${amount.toFixed(2)}`;
}
