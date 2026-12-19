import { Result } from '../types';

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';

export const bnToEnDigits = (str: string): string =>
  (str || '').toString().replace(/[০-৯]/g, d => BN_DIGITS.indexOf(d).toString());

export const roundExact = (num: number): number => {
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 10000) / 10000;
};

/**
 * Allows English/Bengali digits and at most one decimal point (e.g. "85.01", ".10", "৮৫.০১", ".১০").
 */
export const sanitizeDecimalMarkInput = (raw: string): string => {
  const cleaned = raw.replace(/[^0-9০-৯.]/g, '');
  const dotIndex = cleaned.indexOf('.');
  if (dotIndex === -1) return cleaned;
  return cleaned.slice(0, dotIndex + 1) + cleaned.slice(dotIndex + 1).replace(/\./g, '');
};

/**
 * Parses a mark value supporting English/Bengali numerals and decimals like ".01", ".10", "85.01".
 */
export const parseMarkValue = (val: string | number | undefined | null): number => {
  if (val === undefined || val === null || val === '') return 0;
  if (typeof val === 'number') {
    return Number.isFinite(val) ? roundExact(val) : 0;
  }
  const en = bnToEnDigits(String(val)).trim();
  if (!en || en === '.') return 0;
  const parsed = parseFloat(en);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return roundExact(parsed);
};

export const getExactMark = (val: number | string | undefined | null): number => {
  return parseMarkValue(val);
};

/**
 * Hides the fractional/decimal part for public/student display while keeping the base mark unchanged.
 */
export const getVisibleMark = (val: number | string | undefined | null): number => {
  return Math.floor(getExactMark(val) + 1e-9);
};

export const hasDecimalPart = (val: number): boolean => {
  return Math.abs(val - Math.floor(val + 1e-9)) > 1e-9;
};

export const formatExactNumber = (val: number): string => {
  const rounded = roundExact(val);
  return rounded.toString();
};

/**
 * Computes the exact total from subject marks (preserving decimals even if a DB column stores integer totalMarks).
 */
export const getExactResultTotal = (res?: Result | null): number => {
  if (!res) return 0;
  if (Array.isArray(res.marks) && res.marks.length > 0) {
    return roundExact(res.marks.reduce((acc, m) => acc + getExactMark(m.marks), 0));
  }
  return parseMarkValue(res.totalMarks);
};

/**
 * Computes the visible total with hidden decimal parts so the displayed total always matches displayed subject marks.
 */
export const getVisibleResultTotal = (res?: Result | null): number => {
  if (!res) return 0;
  if (Array.isArray(res.marks) && res.marks.length > 0) {
    return res.marks.reduce((acc, m) => acc + getVisibleMark(m.marks), 0);
  }
  return getVisibleMark(res.totalMarks);
};
