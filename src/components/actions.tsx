'use client';

import { CircleCheck, EllipsisVertical, Eye, EyeOff, Flag, HandHeart, Mail, MessageCircle, Pencil, Trash2, Undo2 } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { call } from '@/lib/api';
import { ALL_CONTRIBUTIONS, CONTRIBUTION_KINDS, postPath, basePath, REPORT_REASONS, STATUSES, type Kind } from '@/lib/constants';
import { statusLabel } from '@/lib/i18n';
import type { CommentView, ContributionView, Post, ResponseView } from '@/lib/types';
import { looksLikePhone } from '@/lib/validation';
import { useApp } from './app';
import { focusFirstError, Form, GuardianPin, Submit, TextField, Tiles, useForm } from './form';
import { Empty, PersonLine, Section, Sheet, When } from './ui';

/** Where a guest goes to sign in, and comes straight back from. */
export function useSignInLink() {
  const path = usePathname();
  return `/signin?next=${encodeURIComponent(path)}`;
}

const respondWords = (kind: Kind, t: ReturnType<typeof useApp>['t']) => ({
  blood: { button: t.blood.respond, done: t.blood.responded, title: t.blood.respondTitle, hint: t.blood.respondHint },
  learn: { button: t.edu.respondLearn, done: t.edu.respondedLearn, title: t.edu.respondTitle, hint: t.edu.respondHint },
  teach: { button: t.edu.respondTeach, done: t.edu.respondedTeach, title: t.edu.respondTitle, hint: t.edu.respondHint },
  need: { button: t.item.respondNeed, done: t.item.respondedNeed, title: t.item.respondTitle, hint: t.item.respondHint },
  give: { button: t.item.respondGive, done: t.item.respondedGive, title: t.item.respondTitle, hint: t.item.respondHint },
}[kind]);

export function RespondButton({ post }: { post: Post }) {
  const { t, me, toast, problem } = useApp();
  const router = useRouter();
  const signIn = useSignInLink();
  const [open, setOpen] = useState(false);
  const form = useForm({ note: '', pin: '' });
  const words = respondWords(post.kind, t);
  if (post.closed) return null;
  if (post.my_response) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-good-tint px-4 py-3 font-semibold text-good">
        <span className="flex items-center gap-2"><CircleCheck aria-hidden />{words.done}</span>
        <Link href={`/profile/messages/with/${post.owner.id}`} className="underline underline-offset-4">{t.respond.openChat}</Link>
      </div>
    );
  }
  const label = <><HandHeart size={24} aria-hidden />{words.button}</>;
  if (!me) return <Link href={signIn} className="btn btn-main w-full text-[1.1rem]">{label}</Link>;
  const send = async () => {
    form.setBusy(true);
    const r = await call('POST', `/api/posts/${post.id}/respond`, { note: form.text('note'), pin: form.text('pin') });
    form.setBusy(false);
    if (!r.ok) { form.setErrors(r.fields); return problem(r.code); }
    setOpen(false);
    toast(t.respond.sent);
    router.refresh();
  };
  return (
    <>
      <button type="button" className="btn btn-main w-full text-[1.1rem]" onClick={() => setOpen(true)}>{label}</button>
      <Sheet open={open} onClose={() => setOpen(false)} title={words.title}>
        <p>{words.hint}</p>
        <Form form={form} onSubmit={send} className="mt-4 space-y-4">
          <TextField name="note" label={t.respond.note} optional rows={3} max={300} />
          <GuardianPin />
          <Submit>{t.respond.send}</Submit>
        </Form>
      </Sheet>
    </>
  );
}

export function MessageButton({ post }: { post: Post }) {
  const { t, me } = useApp();
  const signIn = useSignInLink();
  return <Link href={me ? `/profile/messages/with/${post.owner.id}?post=${post.id}` : signIn} className="btn btn-soft w-full"><Mail size={22} aria-hidden />{t.messages.button}</Link>;
}

export function CommentsLink({ count }: { count: number }) {
  const { t, say } = useApp();
  return <a href="#comments" className="btn btn-soft w-full"><MessageCircle size={22} aria-hidden />{t.comments.title}{count > 0 && ` (${say('{n}', { n: count })})`}</a>;
}

/** The small three-dot menu that holds less common choices. */
export function MoreMenu({ children, label }: { children: ReactNode; label?: string }) {
  const { t } = useApp();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <button ref={button} type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={id} aria-label={label ?? t.common.menu} className="btn btn-plain !px-2.5"><EllipsisVertical size={24} aria-hidden /></button>
      <div id={id} hidden={!open} onClick={() => setOpen(false)} className="panel absolute right-0 top-full z-30 min-w-48 p-1.5 shadow-lg">{children}</div>
    </div>
  );
}

export function ReportButton({ type, id, fromChat = false, compact = false }: { type: 'post' | 'comment' | 'user' | 'document' | 'contribution'; id: string; fromChat?: boolean; compact?: boolean }) {
  const { t, me, toast, problem } = useApp();
  const router = useRouter();
  const signIn = useSignInLink();
  const [open, setOpen] = useState(false);
  const form = useForm({ reason: '', details: '' });
  const send = async () => {
    form.setBusy(true);
    const r = await call('POST', '/api/reports', { target_type: type, target_id: id, reason: form.text('reason'), details: form.text('details'), from_chat: fromChat });
    form.setBusy(false);
    if (!r.ok) { form.setErrors(r.fields); return problem(r.code); }
    setOpen(false);
    toast(t.report.sent);
  };
  return (
    <>
      <button type="button" onClick={() => (me ? setOpen(true) : router.push(signIn))} className={compact ? 'text-[0.92rem] text-soft underline underline-offset-4' : 'btn btn-plain w-full !justify-start'}>
        {!compact && <Flag size={20} aria-hidden />}{t.report.button}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t.report.title}>
        <Form form={form} onSubmit={send} className="space-y-4">
          <Tiles name="reason" label={t.report.button} options={REPORT_REASONS.map((r) => [r, t.report.reasons[r]])} />
          <TextField name="details" label={t.report.details} optional rows={3} max={500} />
          {fromChat && <p className="text-soft">{t.report.evidence}</p>}
          <Submit>{t.report.send}</Submit>
        </Form>
      </Sheet>
    </>
  );
}

/** A second question before anything is deleted for good. */
export function ConfirmButton({ label, question, action, onYes, icon, className = 'btn btn-bad' }: { label: string; question: string; action: string; onYes: () => Promise<void> | void; icon?: ReactNode; className?: string }) {
  const { t } = useApp();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>{icon}{label}</button>
      <Sheet open={open} onClose={() => setOpen(false)} title={label}>
        <p>{question}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" className="btn btn-bad" disabled={busy} onClick={async () => { setBusy(true); await onYes(); setBusy(false); setOpen(false); }}>{action}</button>
          <button type="button" className="btn btn-plain" onClick={() => setOpen(false)}>{t.common.cancel}</button>
        </div>
      </Sheet>
    </>
  );
}

/** What the owner of a post sees instead of the response buttons. */
export function OwnerTools({ post, responses, removeQuestion }: { post: Post; responses: ResponseView[]; removeQuestion: string }) {
  const { t, me, toast, problem } = useApp();
  const router = useRouter();
  const [busy, setBusy] = useState('');
  const hide = async () => {
    const r = await call('PATCH', `/api/admin/posts/${post.id}`, { hidden: !post.hidden });
    if (!r.ok) return problem(r.code);
    toast(t.common.saved);
    router.refresh();
  };
  const change = async (status: string) => {
    setBusy(status);
    const r = await call('PUT', `/api/posts/${post.id}/status`, { status });
    setBusy('');
    if (!r.ok) return problem(r.code);
    toast(t.status.updated);
    router.refresh();
  };
  const remove = async () => {
    const r = await call('DELETE', `/api/posts/${post.id}`);
    if (!r.ok) return problem(r.code);
    toast(t.common.removed);
    router.push(post.is_owner ? '/profile/posts' : '/admin/posts');
  };
  return (
    <>
      <div className="panel mt-6 p-4">
        {!post.is_owner && <p className="mb-2"><span className="chip chip-strong">{t.admin.managing}</span></p>}
        <h2 className="text-[1.15rem]">{t.status.change}</h2>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-3" role="group" aria-label={t.status.label}>
          {STATUSES[post.kind].map((s) => {
            const current = post.chosen_status === s;
            return (
              <button key={s} type="button" aria-pressed={current} disabled={!!busy} onClick={() => !current && change(s)} className={`btn ${current ? 'btn-main' : 'btn-soft'}`}>
                {current && <CircleCheck size={20} aria-hidden />}{busy === s ? t.common.loading : statusLabel(t, post.kind, s)}
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap gap-3 border-t border-line pt-4">
          <Link href={`${postPath(post.kind, post.id)}/edit`} className="btn btn-soft"><Pencil size={20} aria-hidden />{t.common.edit}</Link>
          {me?.isAdmin && <button type="button" className="btn btn-soft" onClick={hide}>{post.hidden ? <Eye size={20} aria-hidden /> : <EyeOff size={20} aria-hidden />}{post.hidden ? t.admin.unhide : t.admin.hide}</button>}
          <ConfirmButton label={t.common.remove} question={removeQuestion} action={t.common.remove} onYes={remove} icon={<Trash2 size={20} aria-hidden />} />
        </div>
      </div>
      {post.is_owner && <Section title={t.respond.people}>
        {responses.length === 0 ? <Empty title={t.respond.nobody} /> : (
          <ul className="space-y-3">
            {responses.map((r) => (
              <li key={r.id} className="panel flex flex-wrap items-center justify-between gap-3 p-4">
                <PersonLine person={r.person} extra={r.note && <p className="mt-1 whitespace-pre-line">{r.note}</p>} />
                <Link href={`/profile/messages/with/${r.person.id}`} className="btn btn-soft"><Mail size={20} aria-hidden />{t.messages.button}</Link>
              </li>
            ))}
          </ul>
        )}
      </Section>}
    </>
  );
}

export function Comments({ postId, comments }: { postId: string; comments: CommentView[] }) {
  const { t, me, toast, problem } = useApp();
  const router = useRouter();
  const signIn = useSignInLink();
  const form = useForm({ body: '' });
  const send = async () => {
    form.setBusy(true);
    const r = await call('POST', `/api/posts/${postId}/comments`, { body: form.text('body') });
    form.setBusy(false);
    if (!r.ok) { form.setErrors(r.fields); return r.code === 'validation' ? focusFirstError() : problem(r.code); }
    form.set('body', '');
    toast(t.comments.posted);
    router.refresh();
  };
  const remove = async (id: string) => {
    const r = await call('DELETE', `/api/comments/${id}`);
    if (!r.ok) return problem(r.code);
    toast(t.common.removed);
    router.refresh();
  };
  return (
    <Section title={t.comments.title} id="comments" className="scroll-mt-4">
      {comments.length === 0 ? <p className="text-soft">{t.comments.none}</p> : (
        <ul className="space-y-3">
          {comments.map((c) => (
            <li key={c.id} className="panel p-4">
              <PersonLine person={c.author} />
              <p className="mt-2 whitespace-pre-line">{c.body}</p>
              <div className="mt-2 flex items-center justify-between gap-3 text-[0.92rem] text-soft">
                <When iso={c.created_at} relative />
                {c.mine || me?.isAdmin
                  ? <ConfirmButton label={t.common.remove} question={t.comments.deleteAsk} action={t.common.remove} onYes={() => remove(c.id)} className="py-1 underline underline-offset-4" />
                  : <ReportButton type="comment" id={c.id} compact />}
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4">
        {me ? (
          <Form form={form} onSubmit={send} className="space-y-3">
            <TextField name="body" label={t.comments.add} rows={3} max={600} hint={t.comments.caution} />
            {looksLikePhone(form.text('body')) && <p role="status" className="rounded-xl bg-bad-tint px-4 py-3 font-semibold text-bad">{t.comments.phoneWarning}</p>}
            <Submit className="">{t.comments.post}</Submit>
          </Form>
        ) : <Link href={signIn} className="btn btn-soft">{t.comments.signIn}</Link>}
      </div>
    </Section>
  );
}

/** Target 17.17 in practice: anyone, or any organization, can add what they have to someone else's post. */
export function Partners({ post, contributions }: { post: Post; contributions: ContributionView[] }) {
  const { t, me, toast, problem } = useApp();
  const router = useRouter();
  const signIn = useSignInLink();
  const [open, setOpen] = useState(false);
  const form = useForm({ kind: '', note: '', pin: '' });
  const kinds = post.edu ? CONTRIBUTION_KINDS.knowledge : CONTRIBUTION_KINDS.home;
  const send = async () => {
    form.setBusy(true);
    const r = await call('POST', `/api/posts/${post.id}/contributions`, { kind: form.text('kind'), note: form.text('note'), pin: form.text('pin') });
    form.setBusy(false);
    if (!r.ok) { form.setErrors(r.fields); return problem(r.code); }
    setOpen(false);
    form.set('note', '');
    toast(t.partners.sent);
    router.refresh();
  };
  const withdraw = async (id: string) => {
    const r = await call('DELETE', `/api/contributions/${id}`);
    if (!r.ok) return problem(r.code);
    toast(t.common.removed);
    router.refresh();
  };
  return (
    <Section title={t.partners.title} hint={t.partners.hint}>
      {contributions.length === 0 ? <p className="text-soft">{t.partners.none}</p> : (
        <ul className="relative space-y-3">
          {contributions.map((c, i) => (
            <li key={c.id} className="relative">
              {i > 0 && <span className="stitch-down absolute -top-3 left-9 h-3" aria-hidden />}
              <div className="panel p-4">
                <span className="chip mb-3">{(ALL_CONTRIBUTIONS as readonly string[]).includes(c.kind) ? t.partners.kinds[c.kind] : c.kind}</span>
                <PersonLine person={c.person} />
                <p className="mt-2 whitespace-pre-line">{c.note}</p>
                <div className="mt-2 flex justify-end gap-4 text-[0.92rem] text-soft">
                  {post.is_owner && !c.mine && <Link href={`/profile/messages/with/${c.person.id}?post=${post.id}`} className="link">{t.messages.button}</Link>}
                  {c.mine || me?.isAdmin ? <button type="button" className="underline underline-offset-4" onClick={() => withdraw(c.id)}>{c.mine ? t.partners.withdraw : t.common.remove}</button> : <ReportButton type="contribution" id={c.id} compact />}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {!post.closed && !post.is_owner && (
        <div className="mt-4">
          {me ? <button type="button" className="btn btn-soft" onClick={() => setOpen(true)}>{t.partners.offer}</button> : <Link href={signIn} className="btn btn-soft">{t.partners.offer}</Link>}
        </div>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title={t.partners.offer}>
        <Form form={form} onSubmit={send} className="space-y-4">
          <Tiles name="kind" label={t.partners.kind} options={kinds.map((k) => [k, t.partners.kinds[k]])} />
          <TextField name="note" label={t.partners.note} placeholder={t.partners.noteExample} rows={3} max={300} />
          <GuardianPin />
          <Submit>{t.partners.send}</Submit>
        </Form>
      </Sheet>
    </Section>
  );
}

export function BackToList({ kind }: { kind: Kind }) {
  const { t } = useApp();
  return <Link href={basePath(kind)} className="btn btn-soft"><Undo2 size={20} aria-hidden />{t.common.back}</Link>;
}
