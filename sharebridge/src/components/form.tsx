'use client';

import { ChevronDown, Eye, EyeOff, Minus, Plus, TriangleAlert } from 'lucide-react';
import { createContext, useContext, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { DISTRICTS, DISTRICT_KEYS } from '@/lib/constants';
import { toAsciiDigits } from '@/lib/format';
import type { FieldErrors } from '@/lib/validation';
import { useApp } from './app';

type Values = Record<string, string | boolean | string[]>;

export interface FormState {
  values: Values;
  errors: FieldErrors;
  busy: boolean;
  text: (name: string) => string;
  on: (name: string) => boolean;
  set: (name: string, value: string | boolean | string[]) => void;
  setErrors: (errors: FieldErrors) => void;
  setBusy: (busy: boolean) => void;
}

export function useForm(initial: Values): FormState {
  const [values, setValues] = useState<Values>(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  return {
    values, errors, busy, setErrors, setBusy,
    text: (n) => String(values[n] ?? ''),
    on: (n) => values[n] === true,
    set: (name, value) => {
      setValues((v) => ({ ...v, [name]: value }));
      setErrors((e) => { if (!e[name]) return e; const rest = { ...e }; delete rest[name]; return rest; });
    },
  };
}

const Ctx = createContext<FormState | null>(null);
export function useField(name: string) {
  const form = useContext(Ctx);
  if (!form) throw new Error('Fields must be inside <Form>');
  const { t } = useApp();
  const code = form.errors[name];
  return { form, error: code ? t.err[code] : '' };
}

export function Form({ form, onSubmit, children, className = 'space-y-7' }: { form: FormState; onSubmit: () => void; children: ReactNode; className?: string }) {
  const { t } = useApp();
  const ref = useRef<HTMLFormElement>(null);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.busy) onSubmit();
  };
  const count = Object.keys(form.errors).length;
  return (
    <Ctx.Provider value={form}>
      <form ref={ref} onSubmit={submit} noValidate className={className}>
        {children}
        {count > 0 && <p role="alert" className="flex items-start gap-2 font-semibold text-bad"><TriangleAlert className="mt-0.5 shrink-0" size={22} aria-hidden />{t.common.fixErrors}</p>}
      </form>
    </Ctx.Provider>
  );
}

/** Moves to the first field that needs attention. */
export function focusFirstError() {
  requestAnimationFrame(() => {
    const el = document.querySelector<HTMLElement>('[data-invalid="true"]');
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el?.querySelector<HTMLElement>('input, select, textarea, button')?.focus({ preventScroll: true });
  });
}

function Label({ text, optional }: { text: string; optional?: boolean }) {
  const { t } = useApp();
  return <>{text}{optional && <span className="ml-1.5 font-normal text-soft">({t.common.optional})</span>}</>;
}

function Messages({ id, hint, error }: { id: string; hint?: ReactNode; error: string }) {
  return (
    <>
      {hint && <p id={`${id}-hint`} className="mt-1.5 text-[0.95rem] text-soft">{hint}</p>}
      {error && <p id={`${id}-error`} className="mt-1.5 flex items-start gap-1.5 font-semibold text-bad"><TriangleAlert size={19} className="mt-0.5 shrink-0" aria-hidden />{error}</p>}
    </>
  );
}

const describe = (id: string, hint: unknown, error: string) => [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;

export function TextField({ name, label, hint, optional, rows, placeholder, type = 'text', inputMode, autoComplete, max }: {
  name: string; label: string; hint?: ReactNode; optional?: boolean; rows?: number; placeholder?: string;
  type?: 'text' | 'date' | 'time' | 'password'; inputMode?: 'numeric' | 'tel' | 'text' | 'email'; autoComplete?: string; max?: number;
}) {
  const { form, error } = useField(name);
  const { t } = useApp();
  const id = useId();
  const [shown, setShown] = useState(false);
  const shared = {
    id, name, value: form.text(name), placeholder, maxLength: max, autoComplete: autoComplete ?? 'off', 'aria-invalid': !!error, 'aria-describedby': describe(id, hint, error),
    'aria-required': !optional, className: 'field',
  };
  return (
    <div data-invalid={!!error}>
      <label htmlFor={id} className="mb-1.5 block font-semibold"><Label text={label} optional={optional} /></label>
      {rows ? <textarea {...shared} rows={rows} onChange={(e) => form.set(name, e.target.value)} /> : type === 'password' ? (
        <div className="relative">
          <input {...shared} type={shown ? 'text' : 'password'} inputMode={inputMode} className="field !pr-14" onChange={(e) => form.set(name, e.target.value)} />
          <button type="button" onClick={() => setShown(!shown)} aria-label={shown ? t.common.hidePassword : t.common.showPassword} className="absolute inset-y-0 right-0 grid w-13 place-items-center text-soft">
            {shown ? <EyeOff size={22} aria-hidden /> : <Eye size={22} aria-hidden />}
          </button>
        </div>
      ) : <input {...shared} type={type} inputMode={inputMode} onChange={(e) => form.set(name, e.target.value)} />}
      <Messages id={id} hint={hint} error={error} />
    </div>
  );
}

export function SelectField({ name, label, options, hint, optional, placeholder }: { name: string; label: string; options: [string, string][]; hint?: string; optional?: boolean; placeholder?: string }) {
  const { form, error } = useField(name);
  const { t } = useApp();
  const id = useId();
  return (
    <div data-invalid={!!error}>
      <label htmlFor={id} className="mb-1.5 block font-semibold"><Label text={label} optional={optional} /></label>
      <div className="relative">
        <select id={id} name={name} className="field" value={form.text(name)} aria-invalid={!!error} aria-describedby={describe(id, hint, error)} onChange={(e) => form.set(name, e.target.value)}>
          <option value="" disabled={!optional}>{placeholder ?? t.common.choose}</option>
          {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-soft" size={22} aria-hidden />
      </div>
      <Messages id={id} hint={hint} error={error} />
    </div>
  );
}

export function useDistrictOptions(): [string, string][] {
  const { lang } = useApp();
  return DISTRICT_KEYS.map((k): [string, string] => [k, DISTRICTS[k][lang]]).sort((a, b) => a[1].localeCompare(b[1], lang));
}

export function PlaceFields({ districtLabel, areaHint }: { districtLabel?: string; areaHint?: string }) {
  const { t } = useApp();
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <SelectField name="district" label={districtLabel ?? t.form.district} options={useDistrictOptions()} placeholder={t.form.chooseDistrict} />
      <TextField name="area" label={t.form.area} hint={areaHint ?? t.form.areaHint} optional max={80} />
    </div>
  );
}

/** Large tap targets built on ordinary radio buttons, so keyboards and screen readers work as usual. */
export function Tiles({ name, label, options, hint, columns = 2, onPick }: { onPick?: (value: string) => void; name: string; label: string; options: [string, string][]; hint?: string; columns?: 1 | 2 | 3 | 4 }) {
  const { form, error } = useField(name);
  const id = useId();
  const grid = { 1: 'grid-cols-1', 2: '@min-[16rem]:grid-cols-2', 3: '@min-[16rem]:grid-cols-2 @min-[32rem]:grid-cols-3', 4: 'grid-cols-2 @min-[16rem]:grid-cols-4' }[columns];
  return (
    <fieldset data-invalid={!!error} aria-describedby={describe(id, hint, error)}>
      <legend className="mb-1.5 font-semibold">{label}</legend>
      <div className={`grid gap-2.5 ${grid}`}>
        {options.map(([value, text]) => (
          <label key={value} className="tile">
            <input type="radio" name={`${id}${name}`} value={value} checked={form.text(name) === value} onChange={() => { form.set(name, value); onPick?.(value); }} />
            {text}
          </label>
        ))}
      </div>
      <Messages id={id} hint={hint} error={error} />
    </fieldset>
  );
}

export function Stepper({ name, label, min, max, hint }: { name: string; label: string; min: number; max: number; hint?: string }) {
  const { form, error } = useField(name);
  const { t } = useApp();
  const id = useId();
  const current = Number(toAsciiDigits(form.text(name))) || 0;
  const step = (by: number) => form.set(name, String(Math.min(max, Math.max(min, current + by))));
  return (
    <div data-invalid={!!error}>
      <label htmlFor={id} className="mb-1.5 block font-semibold">{label}</label>
      <div className="flex items-stretch gap-2.5">
        <button type="button" className="btn btn-soft !px-4" onClick={() => step(-1)} disabled={current <= min} aria-label={`${label}: ${t.common.decrease}`}><Minus aria-hidden /></button>
        <input id={id} name={name} className="field !w-24 min-w-0 text-center text-[1.2rem] font-bold" inputMode="numeric" value={form.text(name)} onChange={(e) => form.set(name, e.target.value)} aria-invalid={!!error} aria-describedby={describe(id, hint, error)} autoComplete="off" />
        <button type="button" className="btn btn-soft !px-4" onClick={() => step(1)} disabled={current >= max} aria-label={`${label}: ${t.common.increase}`}><Plus aria-hidden /></button>
      </div>
      <Messages id={id} hint={hint} error={error} />
    </div>
  );
}

export function CheckRow({ name, label, children }: { name: string; label: string; children?: ReactNode }) {
  const { form, error } = useField(name);
  const id = useId();
  return (
    <div data-invalid={!!error}>
      <div className={`rounded-xl border-2 ${error ? 'border-bad bg-bad-tint' : 'border-line bg-surface'}`}>
        <label className="flex cursor-pointer items-start gap-3 p-4">
          <input type="checkbox" name={name} className="mt-1 size-6 shrink-0 accent-m" checked={form.on(name)} onChange={(e) => form.set(name, e.target.checked)} aria-invalid={!!error} aria-describedby={describe(id, false, error)} />
          <span className="font-semibold">{label}</span>
        </label>
        {children && <div className="px-4 pb-4 pl-13">{children}</div>}
      </div>
      <Messages id={id} error={error} />
    </div>
  );
}

/** Appears only on accounts that a guardian looks after. */
export function GuardianPin() {
  const { t, me } = useApp();
  if (!me?.isChild) return null;
  return <TextField name="pin" label={t.form.guardianPin} hint={t.form.guardianPinHint} type="password" inputMode="numeric" max={8} />;
}

export function Submit({ children, className = 'w-full' }: { children: ReactNode; className?: string }) {
  const form = useContext(Ctx);
  const { t } = useApp();
  return <button type="submit" className={`btn btn-main ${className}`} disabled={form?.busy}>{form?.busy ? t.common.loading : children}</button>;
}
