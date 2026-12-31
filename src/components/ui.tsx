'use client';

import { ArrowLeft, Check, ChevronDown, HandHeart, ScrollText, User, Users, Building2, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import type { Module, Status } from '@/lib/constants';
import { isClosed } from '@/lib/constants';
import { formatDate, formatTime } from '@/lib/format';
import { statusLabel } from '@/lib/i18n';
import type { Person } from '@/lib/types';
import { useApp } from './app';
import { Logo } from './logo';

/** The frame of every page except the home page: a back button in the same place, then a title. */
export function Screen({ module = 'plain', title, subtitle, back, icon, bareIcon = false, children }: {
  module?: Module; title: string; subtitle?: string; back: string; icon?: ReactNode; bareIcon?: boolean; children: ReactNode;
}) {
  const { t } = useApp();
  return (
    <div data-module={module} className="min-h-dvh pb-16">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2">{t.common.skip}</a>
      <header className="bg-m-tint">
        <div className="page flex items-center justify-between pt-3">
          <Link href={back} className="btn btn-plain -ml-3 !text-m"><ArrowLeft size={24} aria-hidden />{t.common.back}</Link>
          <Link href="/" className="rounded-lg p-2" aria-label={`ShareBridge, ${t.common.home}`}><Logo size={52} /></Link>
        </div>
        <div className="page flex items-center gap-4 pb-5 pt-3">
          {icon && (bareIcon ? icon : <span className="grid size-14 shrink-0 place-items-center rounded-full bg-m text-m-on">{icon}</span>)}
          <div>
            <h1 className="text-[1.6rem] text-m">{title}</h1>
            {subtitle && <p className="text-ink">{subtitle}</p>}
          </div>
        </div>
        <div className="stitch" aria-hidden />
      </header>
      <main id="main" tabIndex={-1} className="page pt-6 outline-none"><div className="@container">{children}</div></main>
    </div>
  );
}

export function Section({ title, hint, children, className = '', id }: { title: string; hint?: string; children: ReactNode; className?: string; id?: string }) {
  return (
    <section className={`mt-9 ${className}`} id={id}>
      <h2 className="text-[1.25rem]">{title}</h2>
      {hint && <p className="mt-1 text-soft">{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function StatusChip({ kind, status }: { kind: string; status: Status }) {
  const { t } = useApp();
  return <span className={`chip ${isClosed(status) ? 'chip-quiet' : ''}`}>{isClosed(status) && <Check size={16} aria-hidden />}{statusLabel(t, kind, status)}</span>;
}

export function SampleChip() {
  const { t } = useApp();
  return <span className="chip chip-quiet" title={t.common.sampleNote}>{t.common.sample}</span>;
}

export function Notice({ tone = 'plain', children, icon }: { tone?: 'plain' | 'good' | 'bad' | 'module'; children: ReactNode; icon?: ReactNode }) {
  const look = { plain: 'bg-sunk text-ink', good: 'bg-good-tint text-good font-semibold', bad: 'bg-bad-tint text-bad font-semibold', module: 'bg-m-tint text-ink' }[tone];
  return <div className={`flex items-start gap-3 rounded-xl px-4 py-3 ${look}`}>{icon && <span className="mt-0.5 shrink-0">{icon}</span>}<div>{children}</div></div>;
}

export function Empty({ title, hint, children }: { title: string; hint?: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border-2 border-dashed border-m-line px-5 py-8 text-center">
      <p className="font-semibold">{title}</p>
      {hint && <p className="mt-1 text-soft">{hint}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

/** A dialog built on the browser's own element, so focus and the Escape key behave correctly. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const { t } = useApp();
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className="sheet m-auto w-[min(32rem,calc(100vw-1.5rem))] rounded-2xl bg-surface p-0 text-ink">
      {open && (
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 id={id} className="text-[1.25rem]">{title}</h2>
            <button type="button" onClick={onClose} className="btn btn-plain -mr-2 -mt-1 shrink-0" aria-label={t.common.close}><X size={22} aria-hidden /></button>
          </div>
          <div className="@container mt-3">{children}</div>
        </div>
      )}
    </dialog>
  );
}

export function Avatar({ person, size = 2.75 }: { person: Pick<Person, 'photo_id' | 'account_type'>; size?: number }) {
  const style = { width: `${size}rem`, height: `${size}rem` };
  if (person.photo_id) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={`/files/${person.photo_id}`} alt="" loading="lazy" className="shrink-0 rounded-full object-cover" style={style} />;
  }
  const Icon = person.account_type === 'organization' ? Building2 : person.account_type === 'volunteer' ? HandHeart : person.account_type === 'child' ? Users : User;
  return <span className="grid shrink-0 place-items-center rounded-full bg-m-tint text-m" style={style}><Icon style={{ width: '55%', height: '55%' }} aria-hidden /></span>;
}

/** Says what kind of participant this is, and never more than that. */
export function PersonLine({ person, extra, link = true }: { person: Person; extra?: ReactNode; link?: boolean }) {
  const { t } = useApp();
  const type = person.account_type === 'organization' && person.org_type ? t.people.orgTypes[person.org_type] : t.people.types[person.account_type];
  return (
    <div className="flex items-center gap-3">
      <Avatar person={person} />
      <div className="min-w-0">
        {link ? <Link href={`/u/${person.id}`} className="font-semibold underline decoration-line underline-offset-4 hover:decoration-current">{person.name}</Link> : <span className="font-semibold">{person.name}</span>}
        <p className="text-[0.92rem] text-soft">{type}{person.affiliation ? `, ${person.affiliation}` : ''}{person.is_demo ? `, ${t.common.sample}` : ''}</p>
        {extra}
      </div>
    </div>
  );
}

/**
 * Deliberately a document icon and not a tick: a certificate was submitted, nobody has checked it.
 */
export function CertificateBadge({ explain = false }: { explain?: boolean }) {
  const { t } = useApp();
  return (
    <div>
      <span className="chip"><ScrollText size={17} aria-hidden />{t.people.certificate}</span>
      {explain && <p className="mt-2 text-[0.95rem] text-soft">{t.people.certificateNote}</p>}
    </div>
  );
}

export function When({ iso, relative = false }: { iso: string; relative?: boolean }) {
  const { t, lang, say } = useApp();
  let text = formatDate(iso, lang);
  if (relative) {
    const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    text = minutes < 1 ? t.common.justNow : minutes < 60 ? say(t.common.minutesAgo, { n: minutes }) : minutes < 1440 ? say(t.common.hoursAgo, { n: Math.floor(minutes / 60) }) : `${text}, ${formatTime(iso, lang)}`;
  }
  return <time dateTime={iso} suppressHydrationWarning>{text}</time>;
}

export function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="divide-y divide-line">
      {rows.filter(([, value]) => value !== '' && value !== null && value !== undefined && value !== false).map(([label, value]) => (
        <div key={label} className="grid gap-x-4 py-2.5 @min-[17rem]:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <dt className="text-soft">{label}</dt>
          <dd className="font-semibold whitespace-pre-line">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function RowLink({ href, icon, title, hint, badge }: { href: string; icon: ReactNode; title: string; hint?: string; badge?: ReactNode }) {
  return (
    <Link href={href} className="flex min-h-16 items-center gap-4 px-4 py-3 hover:bg-m-tint">
      <span className="shrink-0 text-m">{icon}</span>
      <span className="min-w-0 flex-1"><span className="block font-semibold">{title}</span>{hint && <span className="block text-[0.92rem] text-soft">{hint}</span>}</span>
      {badge}
      <ChevronDown size={22} className="shrink-0 -rotate-90 text-soft" aria-hidden />
    </Link>
  );
}
