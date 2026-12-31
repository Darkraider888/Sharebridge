import 'server-only';
import { CLOSED_STATUSES, STATUSES, type Kind, type Status } from '@/lib/constants';
import { dictionaries } from '@/lib/i18n';
import type { BloodDetail, EduDetail, ItemDetail, Person, Post, PostRef, ResponseView } from '@/lib/types';
import {
  checkBlood, checkGive, checkLearn, checkNeed, checkTeach, cleanText,
  type BloodInput, type ItemInput, type LearnInput,
} from '@/lib/validation';
import { newId } from './crypto';
import { db, type Db } from './db';
import { AppError, invalid } from './errors';
import { certificateSql, hasAcademicCertificate, personSql, requireGuardian } from './people';
import type { Viewer } from './session';
import { isStaff } from './site';

/** Two statuses are worked out rather than stored, so they can never be out of date. */
const statusSql = `case
  when p.kind = 'blood' and p.status in ('open','coordinating') and b.needed_at < now() then 'expired'
  when p.kind = 'teach' and p.status in ('open','coordinating') and not ${certificateSql('p.owner_id')} then 'paused'
  else p.status end`;

const titleSql = `coalesce(i.name, nullif(e.custom_subject, ''), e.subject, b.blood_group)`;

const SELECT = `
  select p.id, p.kind, p.status as chosen_status, ${statusSql} as status, p.district, p.area, p.created_at, p.is_demo, p.hidden_at,
    p.owner_id, p.linked_post_id, ${personSql('p.owner_id')} as owner,
    case when b.post_id is not null then json_build_object('blood_group', b.blood_group, 'units', b.units, 'hospital', b.hospital,
      'needed_at', b.needed_at, 'urgency', b.urgency, 'reason', b.reason, 'contact_name', b.contact_name, 'phone', b.phone,
      'whatsapp', b.whatsapp, 'extra', b.extra) end as blood,
    case when e.post_id is not null then json_build_object('category', e.category, 'subject', e.subject, 'custom_subject', e.custom_subject,
      'level', e.level, 'mode', e.mode, 'group_size', e.group_size, 'learners', e.learners, 'schedule', e.schedule, 'materials', e.materials,
      'extra', e.extra, 'involves_children', e.involves_children) end as edu,
    case when i.post_id is not null then json_build_object('category', i.category, 'name', i.name, 'quantity', i.quantity,
      'condition', i.condition, 'delivery', i.delivery, 'description', i.description, 'photos',
      coalesce((select json_agg(ph.file_id order by ph.position) from item_photos ph where ph.post_id = p.id), '[]'::json)) end as item,
    (select count(*)::int from responses r where r.post_id = p.id) as responses,
    (select count(*)::int from comments c where c.post_id = p.id) as comments,
    exists (select 1 from responses r where r.post_id = p.id and r.user_id = $1) as my_response
  from posts p
    join users o on o.id = p.owner_id
    left join blood_requests b on b.post_id = p.id
    left join education_posts e on e.post_id = p.id
    left join item_posts i on i.post_id = p.id`;

interface PostRow {
  id: string; kind: Kind; status: Status; chosen_status: string; district: string; area: string; created_at: Date; is_demo: boolean;
  hidden_at: Date | null; owner_id: string; linked_post_id: string | null; owner: Person;
  blood: BloodDetail | null; edu: EduDetail | null; item: ItemDetail | null; responses: number; comments: number; my_response: boolean;
}

function toPost(r: PostRow, viewer: Viewer | null): Post {
  const isOwner = viewer?.id === r.owner_id;
  const closed = CLOSED_STATUSES.includes(r.status);
  let blood = r.blood && { ...r.blood, needed_at: new Date(r.blood.needed_at).toISOString() };
  // Contact details leave this function only while blood is still needed. The owner still gets them, to edit the request.
  if (blood && closed && !isOwner && viewer?.role !== 'admin') blood = { ...blood, contact_name: '', phone: '', whatsapp: '' };
  return {
    id: r.id, kind: r.kind, status: r.status, chosen_status: r.chosen_status, closed, district: r.district, area: r.area,
    created_at: new Date(r.created_at).toISOString(), is_demo: r.is_demo, hidden: !!r.hidden_at, is_owner: isOwner,
    can_manage: isOwner || viewer?.role === 'admin', owner: r.owner,
    blood, edu: r.edu, item: r.item, linked_to: null, linked_from: [], responses: r.responses, comments: r.comments, my_response: r.my_response,
  };
}

export interface Filters {
  /** Everything, including closed and hidden posts. For the admin area. */
  all?: boolean; kinds: Kind[]; q?: string; group?: string; district?: string; category?: string; owner?: string; page?: number; size?: number; includeClosed?: boolean;
}

/** The public feed. Hidden posts, suspended people and paused teaching offers never appear here. */
export async function listPosts(f: Filters, viewer: Viewer | null): Promise<{ posts: Post[]; more: boolean }> {
  const size = f.size ?? 20;
  const params: unknown[] = [viewer?.id ?? ''];
  const where: string[] = [];
  const add = (sql: string, value: unknown) => { params.push(value); where.push(sql.replace('?', `$${params.length}`)); };
  add('p.kind = any(?::text[])', f.kinds);
  if (f.group) add('b.blood_group = ?', f.group);
  if (f.district) add('p.district = ?', f.district);
  if (f.category) add('coalesce(e.category, i.category) = ?', f.category);
  if (f.owner) add('p.owner_id = ?', f.owner);
  const words = cleanText(f.q).slice(0, 60);
  if (words) {
    // Subjects are stored as short codes, so the words are matched against their names in both languages.
    const subjects = Object.values(dictionaries).flatMap((t) => Object.entries(t.edu.subjects).filter(([, name]) => name.toLowerCase().includes(words.toLowerCase())).map(([key]) => key));
    params.push(`%${words.replace(/[\\%_]/g, '\\$&')}%`, subjects);
    const like = `$${params.length - 1}`;
    where.push(`(b.hospital ilike ${like} or i.name ilike ${like} or i.description ilike ${like} or e.custom_subject ilike ${like} or e.extra ilike ${like} or e.subject = any($${params.length}::text[]))`);
  }
  const own = !!f.owner && f.owner === viewer?.id;
  if (!own && !f.all) where.push('p.hidden_at is null', 'o.suspended_at is null');
  if (!f.includeClosed && !f.all) add(`not (${statusSql} = any(?::text[]))`, CLOSED_STATUSES);
  params.push(size + 1, Math.max(0, (f.page ?? 1) - 1) * size);
  const order = f.kinds.length === 1 && f.kinds[0] === 'blood' && !f.owner && !f.all ? 'b.needed_at asc' : 'p.created_at desc';
  const rows = await (await db()).q<PostRow>(
    `${SELECT} where ${where.join(' and ')} order by ${order}, p.id limit $${params.length - 1}::int offset $${params.length}::int`, params);
  return { posts: rows.slice(0, size).map((r) => toPost(r, viewer)), more: rows.length > size };
}

const refSql = `select p.id, p.kind, ${titleSql} as title, e.subject, ${statusSql} as status
  from posts p join users o on o.id = p.owner_id left join blood_requests b on b.post_id = p.id
  left join education_posts e on e.post_id = p.id left join item_posts i on i.post_id = p.id
  where p.hidden_at is null and o.suspended_at is null`;

export async function getRefs(d: Db, ids: string[]): Promise<Map<string, PostRef>> {
  if (!ids.length) return new Map();
  const rows = await d.q<PostRef>(`${refSql} and p.id = any($1::text[])`, [ids]);
  return new Map(rows.map((r) => [r.id, r]));
}

export async function getPost(id: string, viewer: Viewer | null): Promise<Post | null> {
  const d = await db();
  const row = await d.one<PostRow & { suspended: boolean }>(
    `select z.*, (select suspended_at is not null from users where id = z.owner_id) as suspended from (${SELECT} where p.id = $2) z`,
    [viewer?.id ?? '', id]);
  if (!row) return null;
  const post = toPost(row, viewer);
  const allowed = post.is_owner || isStaff(viewer);
  if ((post.hidden || row.suspended) && !allowed) return null;
  if (row.linked_post_id) post.linked_to = (await getRefs(d, [row.linked_post_id])).get(row.linked_post_id) ?? null;
  if (post.edu) post.linked_from = await d.q<PostRef>(`${refSql} and p.linked_post_id = $1 order by p.created_at`, [id]);
  return post;
}

async function requirePost(id: string, viewer: Viewer): Promise<Post> {
  const post = await getPost(id, viewer);
  if (!post) throw new AppError('not_found', 404);
  return post;
}

async function requireManaged(id: string, viewer: Viewer): Promise<Post> {
  const post = await requirePost(id, viewer);
  if (!post.can_manage) throw new AppError('forbidden', 403);
  return post;
}

type Checked =
  | { kind: 'blood'; value: BloodInput }
  | { kind: 'learn'; value: LearnInput }
  | { kind: 'teach'; value: LearnInput }
  | { kind: 'need'; value: ItemInput }
  | { kind: 'give'; value: ItemInput };

function check(kind: Kind, input: Record<string, unknown>): Checked {
  const run = { blood: checkBlood, learn: checkLearn, teach: checkTeach, need: checkNeed, give: checkGive }[kind];
  const { value, errors, ok } = run(input);
  if (!ok) throw invalid(errors);
  return { kind, value } as Checked;
}

async function saveDetails(t: Db, id: string, viewer: Viewer, ownerId: string, c: Checked) {
  if (c.kind === 'blood') {
    const v = c.value;
    await t.q(
      `insert into blood_requests (post_id, blood_group, units, hospital, needed_at, urgency, reason, contact_name, phone, whatsapp, extra, consent_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,now())
       on conflict (post_id) do update set blood_group=$2, units=$3, hospital=$4, needed_at=$5, urgency=$6, reason=$7, contact_name=$8, phone=$9, whatsapp=$10, extra=$11`,
      [id, v.blood_group, v.units, v.hospital, v.needed_at.toISOString(), v.urgency, v.reason, v.contact_name, v.phone, v.whatsapp, v.extra]);
  } else if (c.kind === 'learn' || c.kind === 'teach') {
    const v = c.value;
    await t.q(
      `insert into education_posts (post_id, category, subject, custom_subject, level, mode, group_size, learners, schedule, materials, extra, involves_children, guardian_confirmed_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::boolean, case when $12::boolean then now() end)
       on conflict (post_id) do update set category=$2, subject=$3, custom_subject=$4, level=$5, mode=$6, group_size=$7, learners=$8, schedule=$9,
         materials=$10, extra=$11, involves_children=$12::boolean, guardian_confirmed_at = case when $12::boolean then now() end`,
      [id, v.category, v.subject, v.custom_subject, v.level, v.mode, v.group_size, v.learners, v.schedule, v.materials, v.extra, v.involves_children]);
  } else {
    const v = c.value;
    await t.q(
      `insert into item_posts (post_id, category, name, quantity, condition, delivery, description) values ($1,$2,$3,$4,$5,$6,$7)
       on conflict (post_id) do update set category=$2, name=$3, quantity=$4, condition=$5, delivery=$6, description=$7`,
      [id, v.category, v.name, v.quantity, v.condition, v.delivery, v.description]);
    // When an administrator adds a photo to someone's post, the photo becomes that person's.
    if (viewer.id !== ownerId) await t.q(`update files set owner_id = $1 where owner_id = $2 and purpose = 'item' and id = any($3::text[])`, [ownerId, viewer.id, v.photos]);
    await t.q('delete from item_photos where post_id = $1', [id]);
    let position = 0;
    for (const file of v.photos) {
      // Only pictures this person uploaded themselves can be attached.
      await t.q(
        `insert into item_photos (post_id, file_id, position) select $1, id, $3::int from files where id = $2 and owner_id = $4 and purpose = 'item' on conflict do nothing`,
        [id, file, position++, ownerId]);
    }
  }
}

/** Normally people post for themselves. An administrator can also post for someone else, for example after a phone call. */
export async function ownerFor(viewer: Viewer, ownerId: unknown): Promise<{ id: string; name: string; account_type: string; district: string; area: string }> {
  if (viewer.role !== 'admin' || typeof ownerId !== 'string' || !ownerId) return viewer;
  const owner = await (await db()).one<{ id: string; name: string; account_type: string; district: string; area: string }>(
    'select user_id as id, name, account_type, district, area from profiles where user_id = $1', [ownerId]);
  if (!owner) throw new AppError('not_found', 404);
  return owner;
}

export async function createPost(viewer: Viewer, kind: Kind, input: Record<string, unknown>): Promise<{ id: string; kind: Kind }> {
  const owner = await ownerFor(viewer, input.owner);
  if (kind === 'teach') {
    if (owner.account_type === 'child') throw new AppError('child_teach', 403);
    if (!(await hasAcademicCertificate(owner.id))) throw new AppError('certificate_required', 409);
  }
  const forChild = owner.account_type === 'child' && kind === 'learn' ? { involves_children: true, guardian_confirmed: true } : {};
  const checked = check(kind, { ...input, ...forChild });
  await requireGuardian(viewer, input.pin);
  const d = await db();
  let link: string | null = null;
  if ((kind === 'need' || kind === 'give') && typeof input.linked_post_id === 'string') {
    const ref = (await getRefs(d, [input.linked_post_id])).get(input.linked_post_id);
    if (ref && (ref.kind === 'learn' || ref.kind === 'teach')) link = ref.id;
  }
  const id = newId();
  await d.tx(async (t) => {
    await t.q('insert into posts (id, kind, owner_id, status, district, area, linked_post_id) values ($1,$2,$3,$4,$5,$6,$7)',
      [id, kind, owner.id, STATUSES[kind][0], checked.value.district, checked.value.area, link]);
    await saveDetails(t, id, viewer, owner.id, checked);
  });
  return { id, kind };
}

export async function updatePost(viewer: Viewer, id: string, input: Record<string, unknown>) {
  const post = await requireManaged(id, viewer);
  const forChild = post.owner.account_type === 'child' && post.kind === 'learn' ? { involves_children: true, guardian_confirmed: true } : {};
  const checked = check(post.kind, { ...input, ...forChild });
  await requireGuardian(viewer, input.pin);
  await (await db()).tx(async (t) => {
    await t.q('update posts set district=$2, area=$3, updated_at=now() where id=$1', [id, checked.value.district, checked.value.area]);
    await saveDetails(t, id, viewer, post.owner.id, checked);
  });
  return { id, kind: post.kind };
}

export async function setStatus(viewer: Viewer, id: string, status: unknown) {
  const post = await requireManaged(id, viewer);
  if (typeof status !== 'string' || !(STATUSES[post.kind] as readonly string[]).includes(status)) throw invalid({ status: 'choose_one' });
  await (await db()).q('update posts set status=$2, updated_at=now() where id=$1', [id, status]);
}

export async function removePost(viewer: Viewer, id: string) {
  await requireManaged(id, viewer);
  await (await db()).tx(async (t) => {
    await t.q('delete from files where id in (select file_id from item_photos where post_id = $1)', [id]);
    await t.q('delete from posts where id = $1', [id]);
  });
}

export async function listResponses(viewer: Viewer, postId: string): Promise<ResponseView[]> {
  const rows = await (await db()).q<{ id: string; note: string; created_at: Date; person: Person }>(
    `select r.id, r.note, r.created_at, ${personSql('r.user_id')} as person from responses r
       join posts p on p.id = r.post_id join users u on u.id = r.user_id
      where r.post_id = $1 and p.owner_id = $2 and u.suspended_at is null order by r.created_at desc`, [postId, viewer.id]);
  return rows.map((r) => ({ ...r, created_at: new Date(r.created_at).toISOString() }));
}

/** Marks a post's comments as seen by its owner, which clears the "new comments" note in My posts. */
export const markSeen = async (postId: string, ownerId: string) => {
  await (await db()).q('update posts set owner_seen_at = now() where id = $1 and owner_id = $2', [postId, ownerId]);
};

export async function newCommentCounts(ownerId: string): Promise<Map<string, number>> {
  const rows = await (await db()).q<{ id: string; n: number }>(
    `select p.id, count(*)::int as n from posts p join comments c on c.post_id = p.id
      where p.owner_id = $1 and c.user_id <> $1 and c.created_at > p.owner_seen_at group by p.id`, [ownerId]);
  return new Map(rows.map((r) => [r.id, r.n]));
}
