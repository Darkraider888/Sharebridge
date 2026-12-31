'use client';

import { Copy, FileText, Flag, Info, Mail, MessageSquare, Trash2, UserCog, Users } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { call } from '@/lib/api';
import { ACCOUNT_TYPES, KINDS } from '@/lib/constants';
import { whatsappDigits } from '@/lib/format';
import type { AdminStats, InboxItem, Person, SiteDetails } from '@/lib/types';
import { useApp } from './app';
import { ConfirmButton } from './actions';
import { Form, Submit, TextField, useForm } from './form';
import { SiteFields } from './recovery-views';
import { Empty, Notice, PersonLine, RowLink, Screen, Section, When } from './ui';

function Badge({ n }: { n: number }) {
  const { say } = useApp();
  return n > 0 ? <span data-module="blood" className="grid min-w-8 place-items-center rounded-full bg-m px-2 font-bold text-m-on">{say('{n}', { n })}</span> : null;
}

function Tally({ title, rows }: { title: string; rows: [string, number][] }) {
  const { say } = useApp();
  return (
    <section className="panel p-4">
      <h2 className="text-[1.08rem]">{title}</h2>
      <dl className="mt-2 divide-y divide-line">
        {rows.map(([label, n]) => <div key={label} className="flex justify-between gap-4 py-1.5"><dt>{label}</dt><dd className="font-bold tabular-nums">{say('{n}', { n })}</dd></div>)}
      </dl>
    </section>
  );
}

export function AdminView({ counts, stats, needsDetails }: { counts: { reports: number; inbox: number }; stats: AdminStats | null; needsDetails: boolean }) {
  const { t, say, toast, problem } = useApp();
  const router = useRouter();
  const removeDemo = async () => {
    const r = await call('DELETE', '/api/admin/demo');
    if (!r.ok) return problem(r.code);
    toast(t.common.removed);
    router.refresh();
  };
  return (
    <Screen title={t.admin.title} back="/profile">
      {stats && (
        <div className="grid grid-cols-2 gap-3">
          <Link href="/admin/users" className="rounded-2xl bg-m-tint p-4 hover:brightness-95"><span className="block text-[2.2rem] font-extrabold leading-tight text-m">{say('{n}', { n: stats.members })}</span><span className="block font-semibold">{t.admin.totalUsers}</span><span className="block text-[0.92rem] text-soft">{say(t.admin.week, { n: stats.week })}</span></Link>
          <Link href="/admin/posts" className="rounded-2xl bg-m-tint p-4 hover:brightness-95"><span className="block text-[2.2rem] font-extrabold leading-tight text-m">{say('{n}', { n: stats.posts })}</span><span className="block font-semibold">{t.admin.totalPosts}</span></Link>
        </div>
      )}
      <div className="panel mt-4 divide-y divide-line overflow-hidden">
        {stats && <RowLink href="/admin/users" icon={<Users aria-hidden />} title={t.admin.users} hint={t.admin.openUser} />}
        {stats && <RowLink href="/admin/posts" icon={<FileText aria-hidden />} title={t.admin.posts} />}
        <RowLink href="/admin/reports" icon={<Flag aria-hidden />} title={t.admin.reports} badge={<Badge n={counts.reports} />} />
        <RowLink href="/admin/inbox" icon={<Mail aria-hidden />} title={t.admin.inbox} badge={<Badge n={counts.inbox} />} />
        {stats && <RowLink href="/admin/site" icon={<Info aria-hidden />} title={t.admin.site} hint={needsDetails ? t.admin.operatorHint : undefined} />}
        {stats && <RowLink href="/admin/team" icon={<UserCog aria-hidden />} title={t.admin.team} />}
      </div>
      {stats && (
        <div className="mt-6 grid gap-4 @min-[30rem]:grid-cols-2">
          <Tally title={t.admin.byType} rows={ACCOUNT_TYPES.map((k) => [t.people.types[k], stats.types[k]])} />
          <Tally title={t.admin.byKind} rows={KINDS.map((k) => [t.admin.kinds[k], stats.kinds[k]])} />
        </div>
      )}
      {stats && stats.demo > 0 && (
        <Section title={t.admin.demoTitle} hint={say(t.admin.demoHint, { n: stats.demo })}>
          <ConfirmButton label={t.admin.demoRemove} question={t.admin.demoAsk} action={t.admin.demoRemove} icon={<Trash2 size={20} aria-hidden />} onYes={removeDemo} />
        </Section>
      )}
    </Screen>
  );
}

export function InboxAdminView({ open, handled }: { open: InboxItem[]; handled: InboxItem[] }) {
  const { t } = useApp();
  return (
    <Screen title={t.admin.inbox} back="/admin">
      {open.length === 0 ? <Empty title={t.admin.inboxNone} /> : <ul className="space-y-4">{open.map((m) => <Item key={m.id} m={m} />)}</ul>}
      {handled.length > 0 && <Section title={t.moderation.handled}><ul className="space-y-4">{handled.map((m) => <Item key={m.id} m={m} />)}</ul></Section>}
    </Screen>
  );
}

const isEmail = (s: string) => /^[^\s@]+@[^\s@]+$/.test(s);
const isPhone = (s: string) => /^\+?[\d\s-]{8,16}$/.test(s);

function Item({ m }: { m: InboxItem }) {
  const { t, me, toast, problem } = useApp();
  const router = useRouter();
  const [link, setLink] = useState('');
  const mark = async (handled: boolean) => {
    const r = await call('PUT', `/api/admin/inbox/${m.id}`, { handled });
    if (!r.ok) return problem(r.code);
    toast(t.moderation.done);
    router.refresh();
  };
  const make = async () => {
    const r = await call<{ link: string }>('POST', `/api/admin/inbox/${m.id}`);
    if (!r.ok) return problem(r.code);
    setLink(r.data.link);
  };
  const text = encodeURIComponent(`${t.admin.linkMessage}\n${link}`);
  const done = m.status === 'handled';
  return (
    <li className="panel p-4">
      <div className="flex flex-wrap items-center gap-2"><span className="chip chip-strong">{t.contact.topics[m.topic]}</span><span className="ml-auto text-[0.9rem] text-soft"><When iso={m.created_at} relative /></span></div>
      <div className="mt-3">{m.person ? <PersonLine person={m.person} /> : <p className="font-semibold">{m.name}</p>}</div>
      {m.body && <p className="mt-2 whitespace-pre-line">{m.body}</p>}
      {m.reply_to && <p className="mt-2">{t.admin.replyTo}: {isEmail(m.reply_to) ? <a className="link" href={`mailto:${m.reply_to}`}>{m.reply_to}</a> : isPhone(m.reply_to) ? <a className="link" href={`tel:${m.reply_to}`}>{m.reply_to}</a> : <strong>{m.reply_to}</strong>}</p>}
      {link && (
        <div className="mt-4 rounded-xl bg-sunk p-4">
          <p className="font-semibold">{t.admin.linkReady}</p>
          <p className="mt-2 text-[0.92rem]" data-testid="reset-link">{link}</p>
          <div className="mt-3 flex flex-wrap gap-2.5">
            {isEmail(m.reply_to) ? <a className="btn btn-main" href={`mailto:${m.reply_to}?subject=ShareBridge&body=${text}`}><Mail size={20} aria-hidden />{t.admin.byEmail}</a> : (
              <>
                <a className="btn btn-main" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${whatsappDigits(m.reply_to)}?text=${text}`}>{t.admin.byWhatsapp}</a>
                <a className="btn btn-soft" href={`sms:${m.reply_to}?body=${text}`}>{t.admin.bySms}</a>
              </>
            )}
            <button type="button" className="btn btn-soft" onClick={async () => { await navigator.clipboard?.writeText(link).then(() => toast(t.common.copied), () => undefined); }}><Copy size={20} aria-hidden />{t.common.copy}</button>
          </div>
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2.5">
        {m.topic === 'password' && !done && !link && <button type="button" className="btn btn-main" onClick={make}>{t.admin.makeLink}</button>}
        {m.person && m.person.id !== me?.id && m.topic !== 'password' && <Link className="btn btn-soft" href={`/profile/messages/with/${m.person.id}`}><MessageSquare size={20} aria-hidden />{t.messages.button}</Link>}
        <button type="button" className="btn btn-soft" onClick={() => mark(!done)}>{done ? t.admin.reopen : t.admin.markDone}</button>
      </div>
    </li>
  );
}

export function SiteView({ site }: { site: SiteDetails }) {
  const { t, toast, problem } = useApp();
  const router = useRouter();
  const form = useForm({ ...site });
  const save = async () => {
    form.setBusy(true);
    const r = await call('PUT', '/api/admin/site', form.values);
    form.setBusy(false);
    if (!r.ok) { form.setErrors(r.fields); return problem(r.code); }
    toast(t.common.saved);
    router.push('/admin');
    router.refresh();
  };
  return <Screen title={t.admin.site} back="/admin"><Form form={form} onSubmit={save}><SiteFields /><Submit>{t.common.save}</Submit></Form></Screen>;
}

export function TeamView({ staff }: { staff: { person: Person; role: string }[] }) {
  const { t, toast, problem } = useApp();
  const router = useRouter();
  const form = useForm({ login: '' });
  const change = async (body: Record<string, unknown>) => {
    form.setBusy(true);
    const r = await call('PUT', '/api/admin/moderators', body);
    form.setBusy(false);
    if (!r.ok) { form.setErrors(r.fields); return problem(r.code); }
    form.set('login', '');
    toast(t.common.saved);
    router.refresh();
  };
  return (
    <Screen title={t.admin.team} back="/admin">
      <ul className="space-y-3">
        {staff.map(({ person, role }) => (
          <li key={person.id} className="panel flex flex-wrap items-center justify-between gap-3 p-4">
            <PersonLine person={person} extra={<span className="chip mt-1">{t.admin.roles[role]}</span>} />
            {role === 'moderator' && <ConfirmButton label={t.admin.removeModerator} question={person.name} action={t.admin.removeModerator} onYes={() => change({ remove: true, id: person.id })} className="btn btn-plain" />}
          </li>
        ))}
      </ul>
      <Section title={t.admin.addModerator} hint={t.admin.moderatorHint}>
        <Form form={form} onSubmit={() => change({ login: form.text('login') })} className="space-y-4">
          <TextField name="login" label={t.auth.login} max={160} />
          <Submit className="">{t.admin.addModerator}</Submit>
        </Form>
      </Section>
      <div className="mt-6"><Notice>{t.moderation.note}</Notice></div>
    </Screen>
  );
}
