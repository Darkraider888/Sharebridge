import 'server-only';
import type { Kind } from '@/lib/constants';
import type { Person } from '@/lib/types';
import { checkReport } from '@/lib/validation';
import { newId } from './crypto';
import { db, type Db } from './db';
import { AppError, invalid } from './errors';
import { personSql, removeDocument } from './people';
import { getRefs } from './posts';
import type { Viewer } from './session';
import { isStaff } from './site';

type TargetType = 'post' | 'comment' | 'user' | 'document' | 'contribution';

/** Finds who a reported thing belongs to, plus just enough of it for a moderator to judge. */
async function findTarget(d: Db, type: TargetType, id: string): Promise<{ owner: string; text: string; post: string | null; file: string | null } | null> {
  const sql: Record<TargetType, string> = {
    post: `select owner_id as owner, '' as text, id as post, null as file from posts where id = $1`,
    comment: `select user_id as owner, body as text, post_id as post, null as file from comments where id = $1`,
    contribution: `select user_id as owner, note as text, post_id as post, null as file from contributions where id = $1`,
    document: `select user_id as owner, title as text, null as post, file_id as file from educator_documents where id = $1`,
    user: `select user_id as owner, bio as text, null as post, photo_id as file from profiles where user_id = $1`,
  };
  return d.one(sql[type], [id]);
}

export async function addReport(viewer: Viewer, input: Record<string, unknown>) {
  const { value: v, errors, ok } = checkReport(input);
  if (!ok) throw invalid(errors);
  const d = await db();
  const target = await findTarget(d, v.target_type, v.target_id);
  if (!target) throw new AppError('not_found', 404);
  let evidence = '';
  if (v.target_type === 'user' && input.from_chat === true) {
    // Only messages the reported person sent to the reporter, never the rest of the conversation.
    const rows = await d.q<{ body: string }>(
      `select m.body from messages m join conversations c on c.id = m.conversation_id
        where m.sender_id = $1 and (c.user_a = $2 or c.user_b = $2) and c.pending_guardian_id is distinct from $2 and m.body <> ''
        order by m.seq desc limit 5`, [v.target_id, viewer.id]);
    evidence = rows.reverse().map((r) => r.body).join('\n—\n');
  }
  await d.q('insert into reports (id, reporter_id, target_type, target_id, reason, details, evidence) values ($1,$2,$3,$4,$5,$6,$7)',
    [newId(), viewer.id, v.target_type, v.target_id, v.reason, v.details, evidence]);
}

export interface ReportView {
  id: string; target_type: TargetType; target_id: string; reason: string; details: string; evidence: string; created_at: string;
  action: string | null; reporter: Person | null; owner: Person | null; text: string; file: string | null;
  post: { id: string; kind: Kind; title: string; subject: string | null } | null; hidden: boolean; suspended: boolean;
}

function requireModerator(viewer: Viewer) {
  if (!isStaff(viewer)) throw new AppError('not_found', 404);
}

export async function listReports(viewer: Viewer, status: 'open' | 'handled'): Promise<ReportView[]> {
  requireModerator(viewer);
  const d = await db();
  const rows = await d.q<Omit<ReportView, 'created_at'> & { created_at: Date }>(
    `select r.id, r.target_type, r.target_id, r.reason, r.details, r.evidence, r.created_at, r.action, ${personSql('r.reporter_id')} as reporter
       from reports r where r.status = $1 order by r.created_at desc limit 60`, [status]);
  return Promise.all(rows.map(async (r) => {
    const base = { ...r, created_at: new Date(r.created_at).toISOString() };
    const target = await findTarget(d, r.target_type, r.target_id);
    if (!target) return { ...base, owner: null, text: '', file: null, post: null, hidden: false, suspended: false };
    const owner = await d.one<{ person: Person; suspended: boolean }>(
      `select ${personSql('u.id')} as person, u.suspended_at is not null as suspended from users u where u.id = $1`, [target.owner]);
    const post = target.post ? await d.one<{ id: string; kind: Kind; hidden: boolean }>('select id, kind, hidden_at is not null as hidden from posts where id = $1', [target.post]) : null;
    const ref = target.post ? (await getRefs(d, [target.post])).get(target.post) : undefined;
    return {
      ...base, owner: owner?.person ?? null, suspended: !!owner?.suspended, text: target.text, file: target.file, hidden: !!post?.hidden,
      post: post && { id: post.id, kind: post.kind, title: ref?.title ?? '', subject: ref?.subject ?? null },
    };
  }));
}

export async function handleReport(viewer: Viewer, reportId: string, action: unknown) {
  requireModerator(viewer);
  const d = await db();
  const report = await d.one<{ target_type: TargetType; target_id: string }>('select target_type, target_id from reports where id = $1', [reportId]);
  if (!report) throw new AppError('not_found', 404);
  const target = await findTarget(d, report.target_type, report.target_id);
  const is = (type: TargetType) => {
    if (report.target_type !== type) throw new AppError('validation', 400);
  };
  switch (action) {
    case 'dismiss': break;
    case 'hide_post': is('post'); await d.q('update posts set hidden_at = now() where id = $1', [report.target_id]); break;
    case 'restore_post': is('post'); await d.q('update posts set hidden_at = null where id = $1', [report.target_id]); break;
    case 'remove_comment': is('comment'); await d.q('delete from comments where id = $1', [report.target_id]); break;
    case 'remove_contribution': is('contribution'); await d.q('delete from contributions where id = $1', [report.target_id]); break;
    case 'remove_document': is('document'); if (target) await removeDocument(target.owner, report.target_id); break;
    case 'suspend_user':
      if (target) {
        // Moderators and the published demonstration accounts cannot be suspended from here.
        const row = await d.one(`update users set suspended_at = now() where id = $1 and role = 'member' and not is_demo returning id`, [target.owner]);
        if (!row) throw new AppError('demo_account', 403);
        await d.q('delete from sessions where user_id = $1', [target.owner]);
      }
      break;
    case 'restore_user': if (target) await d.q('update users set suspended_at = null where id = $1', [target.owner]); break;
    default: throw invalid({ action: 'choose_one' });
  }
  await d.q(`update reports set status = 'handled', action = $2, handled_by = $3, handled_at = now() where id = $1`, [reportId, action, viewer.id]);
}
