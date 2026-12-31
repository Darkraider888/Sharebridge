import { DISTRICTS, type Lang } from './constants';

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';

/** Numbers shown inside sentences follow the interface language. Phone numbers never go through this. */
export const digits = (value: string | number, lang: Lang): string =>
  lang === 'bn' ? String(value).replace(/\d/g, (d) => BN_DIGITS[+d]) : String(value);

/** Lets people type ০১২৩ as well as 0123. */
export const toAsciiDigits = (value: string): string =>
  value.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));

/** Fills {placeholders} in a translated sentence. Numbers are shown in the right script. */
export const fill = (text: string, values: Record<string, string | number>, lang: Lang): string =>
  text.replace(/\{(\w+)\}/g, (_, key: string) => {
    const v = values[key];
    return v === undefined ? '' : typeof v === 'number' ? digits(v, lang) : v;
  });

export const districtName = (key: string | null | undefined, lang: Lang): string =>
  key && DISTRICTS[key] ? DISTRICTS[key][lang] : '';

export const placeName = (district: string | null, area: string | null, lang: Lang): string =>
  [area, districtName(district, lang)].filter(Boolean).join(', ');

const MONTHS: Record<Lang, string[]> = {
  bn: ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};

const DHAKA_OFFSET = 6 * 60 * 60 * 1000;

/** Every time in ShareBridge is Bangladesh time (UTC+6), wherever the reader is. */
function dhaka(iso: string | Date) {
  const d = new Date(new Date(iso).getTime() + DHAKA_OFFSET);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), h: d.getUTCHours(), min: d.getUTCMinutes() };
}

const bnPartOfDay = (h: number) =>
  h < 4 ? 'রাত' : h < 6 ? 'ভোর' : h < 12 ? 'সকাল' : h < 15 ? 'দুপুর' : h < 18 ? 'বিকাল' : h < 20 ? 'সন্ধ্যা' : 'রাত';

export function formatDate(iso: string | Date, lang: Lang): string {
  const t = dhaka(iso);
  return digits(`${t.d} ${MONTHS[lang][t.m]} ${t.y}`, lang);
}

export function formatTime(iso: string | Date, lang: Lang): string {
  const t = dhaka(iso);
  const clock = `${t.h % 12 || 12}:${String(t.min).padStart(2, '0')}`;
  return lang === 'bn' ? `${bnPartOfDay(t.h)} ${digits(clock, 'bn')}` : `${clock} ${t.h < 12 ? 'AM' : 'PM'}`;
}

export const formatDateTime = (iso: string | Date, lang: Lang): string =>
  `${formatDate(iso, lang)}, ${formatTime(iso, lang)}`;

/** Splits a moment into the values used by date and time inputs, in Bangladesh time. */
export function toInputParts(iso: string | Date): { date: string; time: string } {
  const t = dhaka(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return { date: `${t.y}-${p(t.m + 1)}-${p(t.d)}`, time: `${p(t.h)}:${p(t.min)}` };
}

/** WhatsApp links need the country code and digits only. */
export function whatsappDigits(number: string): string {
  const n = number.replace(/\D/g, '');
  return n.startsWith('0') ? `88${n}` : n;
}
