import 'server-only';
import type { CommentView, ContributionView, ConversationSummary, MessageView, Person } from '@/lib/types';
import { checkBody, checkContribution, cleanText } from '@/lib/validation';
import type { Kind } from '@/lib/constants';
import { newId } from './crypto';
import { db, type Db } from './db';
import { AppError, invalid } from './errors';
import { personSql, requireGuardian } from './people';
import { getPost, getRefs } from './posts';
import type { Viewer } from './session';

const iso = (d: Date | string) => new Date(d).toISOString();

/* ---------- Comments ---------- */

export async function listComments(postId: string, viewer: Viewer | null): Promise<CommentView[]> {
  const rows = await (await db()).q<{ id: string; body: string; created_at: Date; user_id: string; author: Person }>(
    `select c.id, c.body, c.created_at, c.user_id, ${personSql('c.user_id')} as author from comments c join users u on u.id = c.user_id
      where c.post_id = $1 and u.suspended_at is null order by c.created_at limit 300`, [postId]);
  return rows.map((r) => ({ id: r.id, body: r.body, created_at: iso(r.created_at), author: r.author, mine: r.user_id === viewer?.id }));
}

export async function addComment(viewer: Viewer, postId: string, input: Record<string, unknown>) {
  const { value, errors, ok } = checkBody(input, 600);
  if (!ok) throw invalid(errors);
  if (!(await getPost(postId, viewer))) throw new AppError('not_found', 404);
  const id = newId();
  await (await db()).q('insert into comments (id, post_id, user_id, body) values ($1,$2,$3,$4)', [id, postId, viewer.id, value]);
  return { id };
}

export async function removeComment(viewer: Viewer, id: string) {
  const row = await (await db()).one('delete from comments where id = $1 and (user_id = $2 or $3) returning id', [id, viewer.id, viewer.role === 'admin']);
  if (!row) throw new AppError('not_found', 404);
}

/* ---------- Partnership contributions ---------- */

export async function listContributions(postId: string, viewer: Viewer | null): Promise<ContributionView[]> {
  const rows = await (await db()).q<{ id: string; kind: string; note: string; created_at: Date; user_id: string; person: Person }>(
    `select c.id, c.kind, c.note, c.created_at, c.user_id, ${personSql('c.user_id')} as person from contributions c join users u on u.id = c.user_id
      where c.post_id = $1 and u.suspended_at is null order by c.created_at`, [postId]);
  return rows.map((r) => ({ id: r.id, kind: r.kind, note: r.note, created_at: iso(r.created_at), person: r.person, mine: r.user_id === viewer?.id }));
}

export async function addContribution(viewer: Viewer, postId: string, input: Record<string, unknown>) {
  const { value, errors, ok } = checkContribution(input);
  if (!ok) throw invalid(errors);
  const post = await getPost(postId, viewer);
  if (!post || post.kind === 'blood') throw new AppError('not_found', 404);
  if (post.closed) throw new AppError('closed', 409);
  await requireGuardian(viewer, input.pin);
  const id = newId();
  await (await db()).q('insert into contributions (id, post_id, user_id, kind, note) values ($1,$2,$3,$4,$5)', [id, postId, viewer.id, value.kind, value.note]);
  return { id };
}

export async function removeContribution(viewer: Viewer, id: string) {
  const row = await (await db()).one('delete from contributions where id = $1 and (user_id = $2 or $3) returning id', [id, viewer.id, viewer.role === 'admin']);
  if (!row) throw new AppError('not_found', 404);
}

/* ---------- Private messages ---------- */

interface ConversationRow { id: string; user_a: string; user_b: string; pending_guardian_id: string | null }

export async function blockState(d: Db, me: string, other: string): Promise<'none' | 'by_me' | 'by_them'> {
  const rows = await d.q<{ blocker_id: string }>(
    'select blocker_id from blocks where (blocker_id = $1 and blocked_id = $2) or (blocker_id = $2 and blocked_id = $1)', [me, other]);
  if (rows.some((r) => r.blocker_id === me)) return 'by_me';
  return rows.length ? 'by_them' : 'none';
}

/** Sends one message, starting the conversation if needed. All safety rules for contact between people live here. */
async function deliver(viewer: Viewer, toId: string, msg: { kind: 'text' | 'response'; body: string; postId: string | null; postKind: Kind | null; pin: unknown }, extra?: (t: Db) => Promise<void>) {
  if (toId === viewer.id) throw new AppError('own_post', 400);
  const d = await db();
  const to = await d.one<{ id: string; account_type: string }>(
    'select u.id, p.account_type from users u join profiles p on p.user_id = u.id where u.id = $1 and u.suspended_at is null', [toId]);
  if (!to) throw new AppError('not_found', 404);
  if ((await blockState(d, viewer.id, toId)) !== 'none') throw new AppError('blocked', 403);
  const [a, b] = [viewer.id, toId].sort();
  const existing = await d.one<ConversationRow>('select * from conversations where user_a = $1 and user_b = $2', [a, b]);
  if (existing) {
    if (existing.pending_guardian_id === viewer.id) throw new AppError('guardian_pin', 403);
    // While a guardian has not decided yet, one message is enough. More would be pressure.
    if (existing.pending_guardian_id && msg.kind === 'text') throw new AppError('awaiting_guardian', 403);
  } else {
    await requireGuardian(viewer, msg.pin);
  }
  return d.tx(async (t) => {
    await extra?.(t);
    const conversation = existing ?? (await t.one<ConversationRow>(
      `insert into conversations (id, user_a, user_b, pending_guardian_id) values ($1,$2,$3,$4)
       on conflict (user_a, user_b) do update set last_message_at = now() returning *`,
      [newId(), a, b, to.account_type === 'child' ? to.id : null]))!;
    const id = newId();
    await t.q('insert into messages (id, conversation_id, sender_id, kind, body, post_id, post_kind) values ($1,$2,$3,$4,$5,$6,$7)',
      [id, conversation.id, viewer.id, msg.kind, msg.body, msg.postId, msg.postKind]);
    await t.q('update conversations set last_message_at = now() where id = $1', [conversation.id]);
    return { conversation: conversation.id, message: id, to: toId, kind: msg.kind === 'response' ? msg.postKind : null };
  });
}

export async function sendMessage(viewer: Viewer, input: Record<string, unknown>) {
  const { value, errors, ok } = checkBody(input, 1500);
  if (!ok) throw invalid(errors);
  let postId: string | null = null;
  let postKind: Kind | null = null;
  if (typeof input.post === 'string' && input.post) {
    const post = await getPost(input.post, viewer);
    if (post) { postId = post.id; postKind = post.kind; }
  }
  return deliver(viewer, String(input.to ?? ''), { kind: 'text', body: value, postId, postKind, pin: input.pin });
}

/** "I may be able to donate", "I can teach this" and so on: recorded on the post and sent to its owner as a message. */
export async function respondToPost(viewer: Viewer, postId: string, input: Record<string, unknown>) {
  const post = await getPost(postId, viewer);
  if (!post) throw new AppError('not_found', 404);
  if (post.is_owner) throw new AppError('own_post', 400);
  if (post.closed) throw new AppError('closed', 409);
  if (post.my_response) throw new AppError('already', 409);
  const note = cleanText(input.note).slice(0, 300);
  return deliver(viewer, post.owner.id, { kind: 'response', body: note, postId, postKind: post.kind, pin: input.pin }, async (t) => {
    const row = await t.one('insert into responses (id, post_id, user_id, note) values ($1,$2,$3,$4) on conflict do nothing returning id', [newId(), postId, viewer.id, note]);
    if (!row) throw new AppError('already', 409);
  });
}

/** Loads a conversation only if the person asking is one of its two members. */
async function requireConversation(d: Db, id: string, viewer: Viewer): Promise<ConversationRow & { other: string }> {
  const row = await d.one<ConversationRow>('select * from conversations where id = $1 and (user_a = $2 or user_b = $2)', [id, viewer.id]);
  if (!row) throw new AppError('not_found', 404);
  return { ...row, other: row.user_a === viewer.id ? row.user_b : row.user_a };
}

export async function findConversation(viewer: Viewer, otherId: string): Promise<string | null> {
  const [a, b] = [viewer.id, otherId].sort();
  return (await (await db()).one<{ id: string }>('select id from conversations where user_a = $1 and user_b = $2', [a, b]))?.id ?? null;
}

const pendingFor = (c: { pending_guardian_id: string | null }, viewer: Viewer): ConversationSummary['pending'] =>
  !c.pending_guardian_id ? 'none' : c.pending_guardian_id === viewer.id ? 'approve' : 'waiting';

export async function listConversations(viewer: Viewer): Promise<ConversationSummary[]> {
  const rows = await (await db()).q<{ id: string; other: Person; last: string; last_kind: string; last_at: Date; unread: number; pending_guardian_id: string | null }>(
    `select c.id, c.pending_guardian_id, ${personSql('case when c.user_a = $1 then c.user_b else c.user_a end')} as other,
        m.body as last, case when m.kind = 'response' then coalesce(m.post_kind, 'text') else 'text' end as last_kind, m.created_at as last_at,
        (select count(*)::int from messages u where u.conversation_id = c.id and u.sender_id <> $1 and u.read_at is null) as unread
       from conversations c join lateral (select * from messages where conversation_id = c.id order by seq desc limit 1) m on true
      where c.user_a = $1 or c.user_b = $1 order by c.last_message_at desc limit 200`, [viewer.id]);
  return rows.map((r) => {
    const pending = pendingFor(r, viewer);
    // Until the guardian agrees, not even the preview of the message is sent to a child's account.
    return { id: r.id, other: r.other, last: pending === 'approve' ? '' : r.last, last_kind: r.last_kind, last_at: iso(r.last_at), unread: r.unread, pending };
  });
}

export interface ConversationView { id: string; other: Person; pending: ConversationSummary['pending']; block: 'none' | 'by_me' | 'by_them'; messages: MessageView[] }

export async function readConversation(viewer: Viewer, id: string, after = 0): Promise<ConversationView> {
  const d = await db();
  const c = await requireConversation(d, id, viewer);
  const pending = pendingFor(c, viewer);
  const other = (await d.one<{ person: Person }>(`select ${personSql('$1')} as person`, [c.other]))!.person;
  const block = await blockState(d, viewer.id, c.other);
  if (pending === 'approve') return { id, other, pending, block, messages: [] };
  const rows = await d.q<{ id: string; seq: number; sender_id: string; kind: 'text' | 'response'; body: string; created_at: Date; post_id: string | null; post_kind: string | null }>(
    `select * from (select id, seq, sender_id, kind, body, created_at, post_id, post_kind from messages
       where conversation_id = $1 and seq > $2::int order by seq desc limit 200) m order by seq`, [id, after]);
  if (rows.some((r) => r.sender_id !== viewer.id)) {
    await d.q('update messages set read_at = now() where conversation_id = $1 and sender_id <> $2 and read_at is null', [id, viewer.id]);
  }
  const refs = await getRefs(d, [...new Set(rows.map((r) => r.post_id).filter((p): p is string => !!p))]);
  return {
    id, other, pending, block,
    messages: rows.map((r) => ({
      id: r.id, seq: Number(r.seq), mine: r.sender_id === viewer.id, kind: r.kind,
      // A response is stored without words, so each reader sees it in their own language.
      body: r.kind === 'response' ? `${r.post_kind ?? ''}\n${r.body}` : r.body,
      created_at: iso(r.created_at), post: (r.post_id && refs.get(r.post_id)) || null,
    })),
  };
}

export async function replyTo(viewer: Viewer, id: string, input: Record<string, unknown>) {
  const c = await requireConversation(await db(), id, viewer);
  return sendMessage(viewer, { ...input, to: c.other });
}

export async function approveContact(viewer: Viewer, id: string, input: Record<string, unknown>) {
  const d = await db();
  const c = await requireConversation(d, id, viewer);
  if (c.pending_guardian_id !== viewer.id) return;
  await requireGuardian(viewer, input.pin);
  await d.q('update conversations set pending_guardian_id = null where id = $1', [id]);
}

export async function setBlocked(viewer: Viewer, otherId: string, blocked: boolean) {
  if (otherId === viewer.id) throw new AppError('forbidden', 400);
  const d = await db();
  if (!(await d.one('select 1 from users where id = $1', [otherId]))) throw new AppError('not_found', 404);
  if (blocked) await d.q('insert into blocks (blocker_id, blocked_id) values ($1,$2) on conflict do nothing', [viewer.id, otherId]);
  else await d.q('delete from blocks where blocker_id = $1 and blocked_id = $2', [viewer.id, otherId]);
}

/** Unread messages plus unseen comments on this person's posts. */
export async function unreadCounts(viewer: Viewer): Promise<{ messages: number; comments: number }> {
  const row = await (await db()).one<{ messages: number; comments: number }>(
    `select (select count(*)::int from messages m join conversations c on c.id = m.conversation_id
              where (c.user_a = $1 or c.user_b = $1) and m.sender_id <> $1 and m.read_at is null
                and not exists (select 1 from blocks where blocker_id = $1 and blocked_id = m.sender_id)) as messages,
            (select count(*)::int from posts p join comments k on k.post_id = p.id
              where p.owner_id = $1 and k.user_id <> $1 and k.created_at > p.owner_seen_at) as comments`, [viewer.id]);
  return row ?? { messages: 0, comments: 0 };
}
