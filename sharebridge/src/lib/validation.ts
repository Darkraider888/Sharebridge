import {
  ACCOUNT_TYPES, ALL_CONTRIBUTIONS, BLOOD_GROUPS, CONDITIONS, DELIVERY, DISTRICT_KEYS, EDU_CATEGORIES,
  EDU_SUBJECTS, GROUP_SIZES, ITEM_CATEGORIES, LEVELS, MODES, ORG_TYPES, PHOTO_LIMIT, QUALIFICATIONS,
  REPORT_REASONS, URGENCIES, type EduCategory,
} from './constants';
import { toAsciiDigits } from './format';

/** Every code has a sentence in the translation dictionaries under `err`. */
export type ErrorCode =
  | 'required' | 'too_short' | 'too_long' | 'choose_one' | 'number_range' | 'phone_invalid'
  | 'time_invalid' | 'time_past' | 'time_far' | 'consent_required' | 'guardian_required'
  | 'login_invalid' | 'password_short' | 'pin_invalid' | 'item_not_allowed' | 'confirm_item' | 'free_only' | 'email_invalid' | 'no_account'
  | 'login_used' | 'own_role' | 'child_role' | 'demo_fixed';

export type FieldErrors = Record<string, ErrorCode>;
type Input = Record<string, unknown>;

const DAY = 24 * 60 * 60 * 1000;

export function cleanText(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value
    .normalize('NFC')
    // Control characters and invisible direction overrides are never useful here. Bangla needs U+200C/U+200D, so those stay.
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Accepts Bangladeshi numbers in any common spelling, or an international number starting with +. */
export function normalizePhone(value: unknown): string | null {
  let n = toAsciiDigits(typeof value === 'string' ? value : '').replace(/[\s().\-–−]/g, '');
  if (!n) return '';
  if (/^(\+?88)0\d{8,10}$/.test(n)) n = n.replace(/^\+?88/, '');
  if (/^0\d{8,10}$/.test(n)) return n;
  if (/^\+[1-9]\d{7,14}$/.test(n)) return n;
  return null;
}

/** People sign in with a mobile number or an email address. */
export function normalizeLogin(value: unknown): string | null {
  const raw = cleanText(value).toLowerCase();
  if (raw.includes('@')) return /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(raw) && raw.length <= 160 ? raw : null;
  const phone = normalizePhone(raw);
  return phone || null;
}

export class Check {
  errors: FieldErrors = {};
  constructor(private input: Input) {}

  fail(key: string, code: ErrorCode) {
    if (!this.errors[key]) this.errors[key] = code;
  }
  text(key: string, opts: { max: number; min?: number; optional?: boolean }): string {
    const v = cleanText(this.input[key]);
    if (!v) {
      if (!opts.optional) this.fail(key, 'required');
      return '';
    }
    if (v.length < (opts.min ?? 1)) this.fail(key, 'too_short');
    if (v.length > opts.max) this.fail(key, 'too_long');
    return v;
  }
  pick<T extends string>(key: string, options: readonly T[]): T {
    const v = this.input[key];
    if (typeof v === 'string' && (options as readonly string[]).includes(v)) return v as T;
    this.fail(key, 'choose_one');
    return options[0];
  }
  int(key: string, min: number, max: number): number {
    const raw = this.input[key];
    const v = typeof raw === 'number' ? raw : Number(toAsciiDigits(cleanText(raw)) || NaN);
    if (!Number.isInteger(v) || v < min || v > max) {
      this.fail(key, 'number_range');
      return min;
    }
    return v;
  }
  phone(key: string): string {
    const v = normalizePhone(this.input[key]);
    if (v === null) this.fail(key, 'phone_invalid');
    return v ?? '';
  }
  bool(key: string): boolean {
    return this.input[key] === true;
  }
  agreed(key: string, code: ErrorCode) {
    if (this.input[key] !== true) this.fail(key, code);
  }
  /** Reads separate date and time inputs as Bangladesh time. */
  moment(dateKey: string, timeKey: string, maxDays: number): Date {
    const d = toAsciiDigits(cleanText(this.input[dateKey]));
    const t = toAsciiDigits(cleanText(this.input[timeKey]));
    if (!d) this.fail(dateKey, 'required');
    if (!t) this.fail(timeKey, 'required');
    const when = new Date(`${d}T${t.slice(0, 5)}:00+06:00`);
    if (Number.isNaN(when.getTime())) {
      if (d && t) this.fail(dateKey, 'time_invalid');
      return new Date();
    }
    if (when.getTime() < Date.now() - 60_000) this.fail(dateKey, 'time_past');
    if (when.getTime() > Date.now() + maxDays * DAY) this.fail(dateKey, 'time_far');
    return when;
  }
  get ok() {
    return Object.keys(this.errors).length === 0;
  }
}

const place = (c: Check) => ({
  district: c.pick('district', DISTRICT_KEYS),
  area: c.text('area', { max: 80, optional: true }),
});

export function checkBlood(input: Input) {
  const c = new Check(input);
  const value = {
    blood_group: c.pick('blood_group', BLOOD_GROUPS),
    units: c.int('units', 1, 20),
    hospital: c.text('hospital', { min: 3, max: 120 }),
    ...place(c),
    needed_at: c.moment('needed_date', 'needed_time', 60),
    urgency: c.pick('urgency', URGENCIES),
    reason: c.text('reason', { max: 160, optional: true }),
    contact_name: c.text('contact_name', { max: 60, optional: true }),
    phone: c.phone('phone'),
    whatsapp: c.phone('whatsapp'),
    extra: c.text('extra', { max: 400, optional: true }),
  };
  c.agreed('consent', 'consent_required');
  return { value, errors: c.errors, ok: c.ok };
}
export type BloodInput = ReturnType<typeof checkBlood>['value'];

function subjectOf(c: Check, input: Input) {
  const category = c.pick('category', EDU_CATEGORIES);
  const known = EDU_SUBJECTS[category as EduCategory] ?? [];
  const chosen = typeof input.subject === 'string' ? input.subject : '';
  if (known.includes(chosen)) return { category, subject: chosen, custom_subject: '' };
  // "custom" is always possible, so nobody's knowledge is left out.
  if (category !== 'other' && chosen !== 'custom') c.fail('subject', 'choose_one');
  return { category, subject: 'custom', custom_subject: c.text('custom_subject', { min: 2, max: 80 }) };
}

export function checkLearn(input: Input) {
  const c = new Check(input);
  const involves_children = c.bool('involves_children');
  const value = {
    ...subjectOf(c, input),
    level: c.pick('level', LEVELS),
    ...place(c),
    mode: c.pick('mode', MODES),
    group_size: c.pick('group_size', GROUP_SIZES),
    learners: c.int('learners', 1, 500),
    schedule: c.text('schedule', { max: 160 }),
    materials: c.text('materials', { max: 200, optional: true }),
    extra: c.text('extra', { max: 600, optional: true }),
    involves_children,
  };
  if (involves_children) c.agreed('guardian_confirmed', 'guardian_required');
  return { value, errors: c.errors, ok: c.ok };
}
export type LearnInput = ReturnType<typeof checkLearn>['value'];

export function checkTeach(input: Input) {
  const c = new Check(input);
  const value = {
    ...subjectOf(c, input),
    level: c.pick('level', LEVELS),
    ...place(c),
    mode: c.pick('mode', MODES),
    group_size: c.pick('group_size', GROUP_SIZES),
    learners: 0,
    schedule: c.text('schedule', { max: 160 }),
    materials: c.text('materials', { max: 200, optional: true }),
    extra: c.text('extra', { max: 600, optional: true }),
    involves_children: false,
  };
  c.agreed('free_confirmed', 'free_only');
  return { value, errors: c.errors, ok: c.ok };
}

/** A small first filter. Reports and moderation cover what a word list cannot. */
const NOT_ALLOWED = [
  'gun', 'pistol', 'rifle', 'ammunition', 'explosive', 'firecracker', 'heroin', 'yaba', 'cocaine', 'cannabis', 'ganja',
  'alcohol', 'whisky', 'cigarette', 'tobacco', 'vape', 'medicine', 'antibiotic', 'pesticide',
  'বন্দুক', 'পিস্তল', 'গুলি', 'বিস্ফোরক', 'আতশবাজি', 'ইয়াবা', 'হেরোইন', 'গাঁজা', 'মদ', 'সিগারেট', 'তামাক', 'ওষুধ', 'ঔষধ', 'কীটনাশক',
].map((w) => w.normalize('NFC'));

export function hasForbiddenItem(text: string): boolean {
  const words = text.normalize('NFC').toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u);
  return words.some((w) => NOT_ALLOWED.some((bad) => w === bad || (bad.length > 3 && w === `${bad}s`)));
}

function photoIds(input: Input): string[] {
  const raw = Array.isArray(input.photos) ? input.photos : [];
  return raw.filter((p): p is string => typeof p === 'string' && /^[\w-]{6,40}$/.test(p)).slice(0, PHOTO_LIMIT);
}

export function checkGive(input: Input) {
  const c = new Check(input);
  const value = {
    name: c.text('name', { min: 2, max: 80 }),
    category: c.pick('category', ITEM_CATEGORIES),
    quantity: c.int('quantity', 1, 1000),
    condition: c.pick('condition', CONDITIONS) as string | null,
    delivery: c.pick('delivery', DELIVERY) as string | null,
    description: c.text('description', { min: 5, max: 600 }),
    ...place(c),
    photos: photoIds(input),
  };
  if (hasForbiddenItem(`${value.name} ${value.description}`)) c.fail('name', 'item_not_allowed');
  c.agreed('item_confirmed', 'confirm_item');
  return { value, errors: c.errors, ok: c.ok };
}
export type ItemInput = ReturnType<typeof checkGive>['value'];

export function checkNeed(input: Input) {
  const c = new Check(input);
  const value: ItemInput = {
    name: c.text('name', { min: 2, max: 80 }),
    category: c.pick('category', ITEM_CATEGORIES),
    quantity: c.int('quantity', 1, 1000),
    condition: null,
    delivery: null,
    description: c.text('description', { max: 600, optional: true }),
    ...place(c),
    photos: [],
  };
  if (hasForbiddenItem(`${value.name} ${value.description}`)) c.fail('name', 'item_not_allowed');
  return { value, errors: c.errors, ok: c.ok };
}

export const checkPin = (pin: unknown): string | null => {
  const p = toAsciiDigits(cleanText(pin));
  return /^\d{4,8}$/.test(p) ? p : null;
};

function profileFields(c: Check) {
  return {
    name: c.text('name', { min: 2, max: 60 }),
    ...place(c),
  };
}

export function checkSignup(input: Input) {
  const c = new Check(input);
  const account = c.pick('account_type', ACCOUNT_TYPES);
  const login = normalizeLogin(input.login);
  if (!cleanText(input.login)) c.fail('login', 'required');
  else if (!login) c.fail('login', 'login_invalid');
  const password = typeof input.password === 'string' ? input.password : '';
  if (password.length < 8) c.fail('password', 'password_short');
  if (password.length > 200) c.fail('password', 'too_long');
  const base = profileFields(c);
  let guardian_name = '';
  let pin = '';
  let org_type: string | null = null;
  if (account === 'child') {
    guardian_name = c.text('guardian_name', { min: 2, max: 60 });
    pin = checkPin(input.pin) ?? '';
    if (!pin) c.fail('pin', 'pin_invalid');
    c.agreed('guardian_confirmed', 'guardian_required');
  }
  if (account === 'organization') org_type = c.pick('org_type', ORG_TYPES);
  c.agreed('agree', 'consent_required');
  return { value: { ...base, account, login: login ?? '', password, guardian_name, pin, org_type }, errors: c.errors, ok: c.ok };
}
export type SignupInput = ReturnType<typeof checkSignup>['value'];

export function checkProfile(input: Input) {
  const c = new Check(input);
  const value = {
    ...profileFields(c),
    affiliation: c.text('affiliation', { max: 100, optional: true }),
    bio: c.text('bio', { max: 400, optional: true }),
    private_contact: c.text('private_contact', { max: 120, optional: true }),
    photo_id: typeof input.photo_id === 'string' && /^[\w-]{6,40}$/.test(input.photo_id) ? input.photo_id : null,
  };
  return { value, errors: c.errors, ok: c.ok };
}

export function checkEducator(input: Input) {
  const c = new Check(input);
  const value = {
    level: c.pick('level', QUALIFICATIONS),
    institution: c.text('institution', { min: 2, max: 120 }),
    subjects: c.text('subjects', { min: 2, max: 200 }),
    experience: c.text('experience', { max: 500, optional: true }),
  };
  return { value, errors: c.errors, ok: c.ok };
}

export function checkContribution(input: Input) {
  const c = new Check(input);
  const value = {
    kind: c.pick('kind', ALL_CONTRIBUTIONS),
    note: c.text('note', { min: 3, max: 300 }),
  };
  return { value, errors: c.errors, ok: c.ok };
}

export function checkReport(input: Input) {
  const c = new Check(input);
  const value = {
    target_type: c.pick('target_type', ['post', 'comment', 'user', 'document', 'contribution'] as const),
    target_id: c.text('target_id', { max: 40 }),
    reason: c.pick('reason', REPORT_REASONS),
    details: c.text('details', { max: 500, optional: true }),
  };
  return { value, errors: c.errors, ok: c.ok };
}

export function checkBody(input: Input, max = 1000) {
  const c = new Check(input);
  const value = c.text('body', { max });
  return { value, errors: c.errors, ok: c.ok };
}

/** True when a public comment seems to contain a phone number, so the form can warn before posting. */
export const looksLikePhone = (text: string): boolean =>
  /(?:\+?\d[\s-]?){10,}/.test(toAsciiDigits(text));
