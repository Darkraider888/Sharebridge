'use client';

import { BookOpen, Check, Droplet, HandHeart, Phone, Smartphone } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { call } from '@/lib/api';
import { CONTACT_TOPICS } from '@/lib/constants';
import { digits } from '@/lib/format';
import { info, type Block } from '@/lib/i18n/info';
import type { SiteDetails } from '@/lib/types';
import { useApp } from './app';
import { focusFirstError, Form, Submit, TextField, Tiles, useForm } from './form';
import { useInstalled, useInstallPrompt } from './phone';
import { Notice, Screen, Section } from './ui';

function useInfo() {
  const app = useApp();
  return { ...app, i: info[app.lang] };
}

function Steps({ steps }: { steps: string[] }) {
  const { lang } = useApp();
  return (
    <ol className="space-y-2.5">
      {steps.map((s, n) => <li key={s} className="flex gap-3"><span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-m font-bold text-m-on" aria-hidden>{digits(n + 1, lang)}</span><span>{s}</span></li>)}
    </ol>
  );
}

function Blocks({ items }: { items: Block[] }) {
  return items.map((b) => (
    <section key={b.title} className="mt-7 first:mt-5">
      <h2 className="text-[1.2rem]">{b.title}</h2>
      {b.text && <p className="mt-1.5">{b.text}</p>}
      {b.points && <ul className="mt-2 space-y-2">{b.points.map((p) => <li key={p} className="flex gap-2.5"><Check size={20} className="mt-1 shrink-0 text-m" aria-hidden /><span>{p}</span></li>)}</ul>}
    </section>
  ));
}

export function GuideView() {
  const { t, i } = useInfo();
  const part = (module: 'blood' | 'knowledge' | 'home', icon: ReactNode, items: Block[]) => (
    <section data-module={module} className="mt-8">
      <h2 className="flex items-center gap-3 text-[1.35rem] text-m">{icon}{t.modules[module].name}</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {items.map((b) => <div key={b.title} className="rounded-2xl bg-m-tint p-5"><h3 className="mb-3 text-[1.12rem]">{b.title}</h3><Steps steps={b.steps!} /></div>)}
      </div>
    </section>
  );
  return (
    <Screen title={t.settings.pages.guide[0]} back="/settings">
      <p>{i.guide.intro}</p>
      {part('blood', <Droplet aria-hidden />, i.guide.blood)}
      {part('knowledge', <BookOpen aria-hidden />, i.guide.knowledge)}
      {part('home', <HandHeart aria-hidden />, i.guide.home)}
      <Section title={i.guide.faqTitle}>
        <div className="panel divide-y divide-line">
          {i.guide.faq.map(([q, a]) => (
            <details key={q} className="group px-4">
              <summary className="cursor-pointer py-3.5 font-semibold marker:text-m">{q}</summary>
              <p className="pb-4">{a}</p>
            </details>
          ))}
        </div>
      </Section>
      <p className="mt-6"><Link href="/settings/contact" className="link">{t.settings.pages.contact[0]}</Link></p>
    </Screen>
  );
}

export function SafetyView() {
  const { t, i } = useInfo();
  return (
    <Screen title={t.settings.pages.safety[0]} back="/settings">
      <p>{i.safety.intro}</p>
      <Blocks items={i.safety.items} />
      <div data-module="blood" className="mt-8 rounded-2xl bg-m-tint p-5">
        <h2 className="text-[1.2rem] text-m">{i.safety.badTitle}</h2>
        <p className="mt-1.5">{i.safety.bad}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <a href="tel:999" className="btn btn-main"><Phone size={22} aria-hidden />999</a>
          <Link href="/settings/emergency" className="btn btn-soft">{t.settings.pages.emergency[0]}</Link>
        </div>
      </div>
    </Screen>
  );
}

export function EmergencyView() {
  const { t, i } = useInfo();
  return (
    <Screen module="blood" title={t.settings.pages.emergency[0]} back="/settings" icon={<Phone size={28} aria-hidden />}>
      <p>{i.emergency.intro}</p>
      <ul className="mt-5 space-y-3">
        {i.emergency.numbers.map((n) => (
          <li key={n.number}>
            <a href={`tel:${n.number}`} className="panel flex items-center gap-4 p-4 hover:border-m">
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-m text-m-on"><Phone aria-hidden /></span>
              <span className="min-w-0 flex-1"><span className="block text-[1.5rem] font-extrabold leading-tight text-m">{n.number}</span><span className="block font-semibold">{n.name}</span><span className="block text-soft">{n.what}</span></span>
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-6">{i.emergency.note}</p>
    </Screen>
  );
}

function Direct({ site }: { site: SiteDetails }) {
  if (!site.email && !site.phone) return null;
  return (
    <div className="flex flex-wrap gap-3">
      {site.phone && <a className="btn btn-soft" href={`tel:${site.phone}`}><Phone size={20} aria-hidden />{site.phone}</a>}
      {site.email && <a className="btn btn-soft" href={`mailto:${site.email}`}>{site.email}</a>}
    </div>
  );
}

export function ContactView({ site }: { site: SiteDetails }) {
  const { t, me, toast, problem } = useApp();
  const form = useForm({ topic: '', name: me?.name ?? '', reply_to: '', body: '' });
  const send = async () => {
    form.setBusy(true);
    const r = await call('POST', '/api/contact', form.values);
    form.setBusy(false);
    if (!r.ok) { form.setErrors(r.fields); if (r.code === 'validation') focusFirstError(); return problem(r.code); }
    form.set('body', '');
    toast(t.contact.sent);
  };
  return (
    <Screen title={t.settings.pages.contact[0]} back="/settings">
      <div className="mb-6"><Notice icon={<Phone aria-hidden />}>{t.contact.notUrgent}</Notice></div>
      <Form form={form} onSubmit={send}>
        <Tiles name="topic" label={t.contact.topic} options={CONTACT_TOPICS.map((k) => [k, t.contact.topics[k]])} />
        <TextField name="name" label={t.contact.name} autoComplete="name" max={60} />
        <TextField name="reply_to" label={t.contact.reply} hint={t.contact.replyHint} optional={!!me} inputMode="text" max={160} />
        <TextField name="body" label={t.contact.body} rows={5} max={2000} />
        <Submit>{t.contact.send}</Submit>
      </Form>
      {(site.email || site.phone) && <Section title={t.contact.direct}><Direct site={site} /></Section>}
      <p className="mt-6 text-soft">{t.contact.reportHint}</p>
    </Screen>
  );
}

export function AboutView({ site }: { site: SiteDetails }) {
  const { t, i } = useInfo();
  return (
    <Screen title={t.settings.pages.about[0]} back="/settings">
      <p className="text-[1.35rem] font-bold leading-snug">{t.app.tagline}</p>
      <div className="mt-4 space-y-3">{i.about.why.map((p) => <p key={p}>{p}</p>)}</div>
      <Section title={i.about.howTitle}><p>{i.about.how}</p></Section>
      <Section title={i.about.notTitle}><p>{i.about.not}</p></Section>
      {site.operator && (
        <Section title={i.about.runBy}>
          <p className="font-semibold">{site.operator}</p>
          {site.about && <p className="mt-1 whitespace-pre-line">{site.about}</p>}
          <div className="mt-3"><Direct site={site} /></div>
        </Section>
      )}
      <p className="mt-7">{i.about.partner} <Link href="/settings/contact" className="link">{t.settings.pages.contact[0]}</Link></p>
    </Screen>
  );
}

export function GuidelinesView() {
  const { t, i } = useInfo();
  return (
    <Screen title={t.settings.pages.guidelines[0]} back="/settings">
      <p>{i.guidelines.intro}</p>
      <Blocks items={i.guidelines.items.map(([title, text]) => ({ title, text }))} />
      <p className="mt-7 border-t border-line pt-5">{i.guidelines.after} <Link href="/settings/contact" className="link">{t.settings.pages.contact[0]}</Link></p>
    </Screen>
  );
}

/** The privacy policy and the terms share one layout. */
export function PolicyView({ which, site }: { which: 'privacy' | 'terms'; site: SiteDetails }) {
  const { t, i, lang } = useInfo();
  const text = i[which];
  return (
    <Screen title={t.settings.pages[which][0]} back="/settings">
      <p>{text.intro}</p>
      <Blocks items={text.items} />
      <div className="mt-8 border-t border-line pt-5">
        {site.operator && <p>{i.about.runBy}: <strong>{site.operator}</strong></p>}
        <p><Link href="/settings/contact" className="link">{t.settings.pages.contact[0]}</Link></p>
        <p className="mt-2 text-soft">{lang === 'bn' ? 'সর্বশেষ পরিবর্তন' : 'Last changed'}: {text.updated}</p>
      </div>
    </Screen>
  );
}

export function InstallView() {
  const { t } = useApp();
  const add = useInstallPrompt();
  const installed = useInstalled();
  return (
    <Screen title={t.install.title} back="/settings" icon={<Smartphone size={28} aria-hidden />}>
      {installed ? <Notice tone="good" icon={<Check aria-hidden />}>{t.install.done}</Notice> : (
        <>
          <p>{t.install.intro}</p>
          {add && <button type="button" className="btn btn-main mt-5 w-full" onClick={() => void add()}><Smartphone size={22} aria-hidden />{t.install.button}</button>}
          <Section title={t.install.android}><Steps steps={t.install.androidSteps} /></Section>
          <Section title={t.install.iphone}><Steps steps={t.install.iphoneSteps} /></Section>
        </>
      )}
    </Screen>
  );
}
