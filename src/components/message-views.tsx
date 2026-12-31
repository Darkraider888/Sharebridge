'use client';

import { Ban, Mail, SendHorizontal, ShieldAlert, WifiOff } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { call } from '@/lib/api';
import { moduleOf, postPath, type Kind } from '@/lib/constants';
import type { ConversationSummary, MessageView, Person, PostRef } from '@/lib/types';
import { ConfirmButton, MoreMenu, ReportButton } from './actions';
import { useApp } from './app';
import { refTitle } from './cards';
import { Form, GuardianPin, Submit, useForm } from './form';
import { Avatar, Empty, Notice, Screen, When } from './ui';

export function InboxView({ conversations }: { conversations: ConversationSummary[] }) {
  const { t, say } = useApp();
  return (
    <Screen title={t.messages.title} back="/profile">
      {conversations.length === 0 ? <Empty title={t.messages.none} hint={t.messages.noneHint} /> : (
        <ul className="panel divide-y divide-line overflow-hidden">
          {conversations.map((c) => (
            <li key={c.id}>
              <Link href={`/profile/messages/${c.id}`} className="flex items-center gap-4 p-4 hover:bg-m-tint">
                <Avatar person={c.other} size={3.2} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-3"><span className="truncate font-semibold">{c.other.name}</span><span className="shrink-0 text-[0.88rem] text-soft"><When iso={c.last_at} relative /></span></span>
                  <span className={`line-clamp-1 ${c.unread ? 'font-semibold' : 'text-soft'}`}>
                    {c.pending === 'approve' ? t.messages.pendingApprove : c.pending === 'waiting' ? t.messages.waitingShort : c.last || t.respond.system[c.last_kind]}
                  </span>
                </span>
                {c.unread > 0 && <span data-module="blood" className="shrink-0 rounded-full bg-m px-2.5 font-bold text-m-on">{say(t.messages.unread, { n: c.unread })}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Screen>
  );
}

interface Data { id: string; other: Person; pending: ConversationSummary['pending']; block: 'none' | 'by_me' | 'by_them'; messages: MessageView[] }

function About({ post, onRemove }: { post: PostRef; onRemove?: () => void }) {
  const { t } = useApp();
  return (
    <p data-module={moduleOf(post.kind as Kind)} className="mb-1.5 border-l-4 border-m pl-2.5 text-[0.95rem]">
      {t.messages.about}: <Link className="link" href={postPath(post.kind, post.id)}>{refTitle(post, t)}</Link>
      {onRemove && <button type="button" className="ml-3 text-soft underline" onClick={onRemove}>{t.common.close}</button>}
    </p>
  );
}

function Bubble({ m }: { m: MessageView }) {
  const { t } = useApp();
  let body = m.body;
  if (m.kind === 'response') {
    const [kind, ...note] = m.body.split('\n');
    body = [t.respond.system[kind], note.join('\n')].filter(Boolean).join('\n');
  }
  return (
    <li className={`flex ${m.mine ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 ${m.mine ? 'rounded-br-sm bg-m-tint' : 'rounded-bl-sm border border-line bg-surface'}`}>
        {m.post && <About post={m.post} />}
        <p className="whitespace-pre-line">{body}</p>
        <p className="mt-0.5 text-right text-[0.82rem] text-soft">{m.mine && <span className="sr-only">{t.messages.you}, </span>}<When iso={m.created_at} relative /></p>
      </div>
    </li>
  );
}

/** One conversation, or the start of a new one when `data` is null. New messages are checked every few seconds. */
export function ChatView({ data, other, about }: { data: Data | null; other: Person; about: PostRef | null }) {
  const { t, say, me, toast, problem } = useApp();
  const router = useRouter();
  const [messages, setMessages] = useState(data?.messages ?? []);
  const [state, setState] = useState({ pending: data?.pending ?? 'none', block: data?.block ?? 'none' });
  const [topic, setTopic] = useState(about);
  const [offline, setOffline] = useState(false);
  const form = useForm({ body: '', pin: '' });
  const end = useRef<HTMLDivElement>(null);
  const last = useRef(0);
  const id = data?.id;
  last.current = messages.at(-1)?.seq ?? 0;

  const refresh = useCallback(async () => {
    if (!id) return;
    const r = await call<Data>('GET', `/api/messages/${id}?after=${last.current}`);
    if (!r.ok) { setOffline(r.code === 'network'); return; }
    setOffline(false);
    setState((s) => (s.pending === r.data.pending && s.block === r.data.block ? s : { pending: r.data.pending, block: r.data.block }));
    if (r.data.messages.length) setMessages((old) => [...old, ...r.data.messages.filter((m) => !old.some((o) => o.id === m.id))]);
  }, [id]);

  useEffect(() => {
    if (!id) return;
    const timer = setInterval(() => { if (!document.hidden) void refresh(); }, 4000);
    return () => clearInterval(timer);
  }, [id, refresh]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [messages.length]);

  const send = async () => {
    const body = form.text('body').trim();
    if (!body) return;
    form.setBusy(true);
    const r = id
      ? await call('POST', `/api/messages/${id}`, { body, post: topic?.id, pin: form.text('pin') })
      : await call<{ conversation: string }>('POST', '/api/messages', { to: other.id, body, post: topic?.id, pin: form.text('pin') });
    form.setBusy(false);
    if (!r.ok) { form.setErrors(r.fields); return problem(r.code); }
    form.set('body', '');
    setTopic(null);
    if (id) await refresh();
    else router.replace(`/profile/messages/${(r.data as { conversation: string }).conversation}`);
  };
  const approve = async () => {
    form.setBusy(true);
    const r = await call('POST', `/api/messages/${id}/approve`, { pin: form.text('pin') });
    form.setBusy(false);
    if (!r.ok) { form.setErrors(r.fields); return problem(r.code); }
    toast(t.messages.approved);
    last.current = 0;
    await refresh();
  };
  const block = async (blocked: boolean) => {
    const r = await call('PUT', '/api/blocks', { user: other.id, blocked });
    if (!r.ok) return problem(r.code);
    toast(blocked ? t.messages.blocked : t.messages.unblocked);
    setState((s) => ({ ...s, block: blocked ? 'by_me' : 'none' }));
    if (id) await refresh();
  };

  return (
    <Screen title={other.name} subtitle={t.messages.private} back="/profile/messages">
      <div className="flex items-center justify-between">
        <Link href={`/u/${other.id}`} className="link">{t.people.viewProfile}</Link>
        <MoreMenu>
          {state.block === 'by_me'
            ? <button type="button" className="btn btn-plain w-full !justify-start" onClick={() => block(false)}><Ban size={20} aria-hidden />{t.messages.unblock}</button>
            : <ConfirmButton className="btn btn-plain w-full !justify-start" icon={<Ban size={20} aria-hidden />} label={t.messages.block} question={t.messages.blockAsk} action={t.messages.block} onYes={() => block(true)} />}
          <ReportButton type="user" id={other.id} fromChat />
        </MoreMenu>
      </div>

      {state.pending === 'approve' ? (
        <div className="panel mt-4 p-5">
          <h2 className="flex items-center gap-2 text-[1.2rem]"><ShieldAlert aria-hidden />{t.messages.pendingApprove}</h2>
          <p className="mt-2">{say(t.messages.pendingApproveHint, { name: other.name })}</p>
          <Form form={form} onSubmit={approve} className="mt-4 space-y-4">
            <GuardianPin />
            <div className="flex flex-wrap gap-3">
              <Submit className="">{t.messages.approve}</Submit>
              <button type="button" className="btn btn-bad" onClick={async () => { await block(true); router.push('/profile/messages'); router.refresh(); }}>{t.messages.decline}</button>
            </div>
          </Form>
        </div>
      ) : (
        <>
          <ol className="mt-4 space-y-3" aria-live="polite" aria-label={t.messages.title}>
            {messages.length === 0 && <li className="py-6 text-center text-soft"><Mail className="mx-auto mb-2" aria-hidden />{t.messages.first}</li>}
            {messages.map((m) => <Bubble key={m.id} m={m} />)}
          </ol>
          <div className="mt-4 space-y-3">
            {offline && <Notice tone="bad" icon={<WifiOff aria-hidden />}>{t.messages.connection}</Notice>}
            {state.pending === 'waiting' && <Notice icon={<ShieldAlert aria-hidden />}>{t.messages.pendingWaiting}</Notice>}
            {state.block !== 'none' && <Notice tone="bad" icon={<Ban aria-hidden />}>{state.block === 'by_me' ? t.messages.youBlocked : t.messages.cannotSend}</Notice>}
          </div>
          {state.block === 'none' && state.pending === 'none' && (
            <Form form={form} onSubmit={send} className="sticky bottom-0 mt-3 space-y-3 border-t border-line bg-bg py-3">
              {topic && <About post={topic} onRemove={() => setTopic(null)} />}
              {!id && me?.isChild && <GuardianPin />}
              <div className="flex items-end gap-2.5">
                <textarea className="field !min-h-13 flex-1 resize-none" rows={Math.min(5, form.text('body').split('\n').length)} maxLength={1500} placeholder={t.messages.write} aria-label={t.messages.write} value={form.text('body')}
                  onChange={(e) => form.set('body', e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia('(pointer: fine)').matches) { e.preventDefault(); void send(); } }} />
                <Submit className="!min-h-13"><SendHorizontal size={22} aria-hidden />{t.messages.send}</Submit>
              </div>
            </Form>
          )}
        </>
      )}
      <div ref={end} />
    </Screen>
  );
}
