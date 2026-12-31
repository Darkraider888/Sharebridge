'use client';

import { ChevronDown, Search } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useId, useTransition } from 'react';
import { useApp } from './app';
import { useDistrictOptions } from './form';

/** Simple drop-downs that search as soon as something is chosen. The choice stays in the address, so it can be shared. */
export function Filters({ extra, search = false }: { search?: boolean; extra?: { name: string; label: string; all: string; options: [string, string][] } }) {
  const { t } = useApp();
  const router = useRouter();
  const path = usePathname();
  const query = useSearchParams();
  const [pending, start] = useTransition();
  const districts = useDistrictOptions();
  const change = (name: string, value: string) => {
    const next = new URLSearchParams(query);
    if (value) next.set(name, value); else next.delete(name);
    next.delete('page');
    start(() => router.replace(next.size ? `${path}?${next}` : path, { scroll: false }));
  };
  const active = (extra && query.get(extra.name)) || query.get('district') || query.get('q');
  return (
    <div className={`mb-4 ${pending ? 'opacity-60' : ''}`} aria-busy={pending}>
      {search && (
        <form role="search" className="mb-3 flex gap-2.5" onSubmit={(e) => { e.preventDefault(); change('q', String(new FormData(e.currentTarget).get('q') ?? '').trim()); }}>
          <input key={query.get('q') ?? ''} name="q" type="search" enterKeyHint="search" className="field min-w-0 flex-1" maxLength={60} defaultValue={query.get('q') ?? ''} placeholder={t.common.searchFor} aria-label={t.common.searchFor} />
          <button type="submit" className="btn btn-soft !px-4" aria-label={t.common.search}><Search size={22} aria-hidden /></button>
        </form>
      )}
      <div className="grid gap-3 @min-[17rem]:grid-cols-2">
        {extra && <Pick label={extra.label} all={extra.all} value={query.get(extra.name) ?? ''} options={extra.options} onChange={(v) => change(extra.name, v)} />}
        <Pick label={t.form.district} all={t.blood.allDistricts} value={query.get('district') ?? ''} options={districts} onChange={(v) => change('district', v)} />
      </div>
      {active && <Link href={path} scroll={false} className="link mt-2 inline-block py-1">{t.common.clearFilter}</Link>}
    </div>
  );
}

function Pick({ label, all, value, options, onChange }: { label: string; all: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-[0.95rem] font-semibold">{label}</label>
      <div className="relative">
        <select id={id} className="field" value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">{all}</option>
          {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-soft" size={20} aria-hidden />
      </div>
    </div>
  );
}

export function Pager({ page, more }: { page: number; more: boolean }) {
  const { t } = useApp();
  const path = usePathname();
  const query = useSearchParams();
  if (page === 1 && !more) return null;
  const to = (n: number) => { const q = new URLSearchParams(query); if (n > 1) q.set('page', String(n)); else q.delete('page'); return q.size ? `${path}?${q}` : path; };
  return (
    <nav className="mt-5 flex justify-center gap-3" aria-label={t.common.more}>
      {page > 1 && <Link href={to(page - 1)} className="btn btn-soft">{t.common.newPage}</Link>}
      {more && <Link href={to(page + 1)} className="btn btn-soft">{t.common.more}</Link>}
    </nav>
  );
}
