'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { call } from '@/lib/api';
import { postPath } from '@/lib/constants';
import type { ReportView } from '@/server/moderation';
import { useApp } from './app';
import { refTitle } from './cards';
import { Empty, Notice, PersonLine, Screen, Section, When } from './ui';

export function ModerationView({ open, handled }: { open: ReportView[]; handled: ReportView[] }) {
  const { t } = useApp();
  return (
    <Screen title={t.moderation.title} back="/admin">
      <Notice>{t.moderation.note}</Notice>
      <Section title={t.moderation.open}>
        {open.length === 0 ? <Empty title={t.moderation.none} /> : <ul className="space-y-4">{open.map((r) => <Report key={r.id} r={r} />)}</ul>}
      </Section>
      {handled.length > 0 && <Section title={t.moderation.handled}><ul className="space-y-4">{handled.map((r) => <Report key={r.id} r={r} />)}</ul></Section>}
    </Screen>
  );
}

function Report({ r }: { r: ReportView }) {
  const { t, toast, problem } = useApp();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const act = async (action: string) => {
    setBusy(true);
    const res = await call('PUT', `/api/reports/${r.id}`, { action });
    setBusy(false);
    if (!res.ok) return problem(res.code);
    toast(t.moderation.done);
    router.refresh();
  };
  const actions: string[] = [];
  if (!r.action) actions.push('dismiss');
  if (r.owner) {
    if (r.target_type === 'post') actions.push(r.hidden ? 'restore_post' : 'hide_post');
    if (r.target_type === 'comment') actions.push('remove_comment');
    if (r.target_type === 'contribution') actions.push('remove_contribution');
    if (r.target_type === 'document') actions.push('remove_document');
    actions.push(r.suspended ? 'restore_user' : 'suspend_user');
  }
  return (
    <li className="panel p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="chip chip-strong">{t.report.reasons[r.reason]}</span>
        <span className="chip chip-quiet">{t.moderation.targets[r.target_type]}</span>
        {r.action && <span className="chip">{t.moderation.actions[r.action]}</span>}
        <span className="ml-auto text-[0.9rem] text-soft"><When iso={r.created_at} relative /></span>
      </div>
      {r.details && <p className="mt-3 whitespace-pre-line">{r.details}</p>}
      {!r.owner ? <p className="mt-3 text-soft">{t.moderation.gone}</p> : (
        <div className="mt-3 space-y-2 rounded-xl bg-sunk p-3">
          <p className="text-[0.92rem] text-soft">{t.moderation.owner}</p>
          <PersonLine person={r.owner} />
          {r.post && <p><Link className="link" href={postPath(r.post.kind, r.post.id)}>{refTitle(r.post, t)}</Link></p>}
          {r.text && <p className="whitespace-pre-line">{r.text}</p>}
          {r.file && r.target_type === 'document' && <a className="link" href={`/files/${r.file}`} target="_blank" rel="noreferrer">{t.educator.view}</a>}
          {r.evidence && <div><p className="text-[0.92rem] text-soft">{t.moderation.evidence}</p><p className="whitespace-pre-line">{r.evidence}</p></div>}
        </div>
      )}
      {r.reporter && <p className="mt-3 text-[0.92rem] text-soft">{t.moderation.reportedBy}: {r.reporter.name}</p>}
      <div className="mt-3 flex flex-wrap gap-2.5">
        {actions.map((a) => <button key={a} type="button" disabled={busy} onClick={() => act(a)} className={`btn ${a === 'dismiss' || a.startsWith('restore') ? 'btn-soft' : 'btn-bad'}`}>{t.moderation.actions[a]}</button>)}
      </div>
    </li>
  );
}
