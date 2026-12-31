import 'server-only';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { basePath, postPath, showGroup, type Kind } from '@/lib/constants';
import { fill, placeName } from '@/lib/format';
import { subjectName, type Dictionary } from '@/lib/i18n';
import type { Post, PostRef } from '@/lib/types';
import { db } from './db';
import { getPost, getRefs, listPosts, listResponses, markSeen, ownerFor } from './posts';
import { getUi, getViewer, type Viewer } from './session';
import { isStaff } from './site';
import { listComments, listContributions } from './talk';

export type Search = Promise<Record<string, string | string[] | undefined>>;
export type Params = Promise<{ id: string }>;

/** Only addresses inside ShareBridge are allowed, so a sign-in link can never send someone to another site. */
export function safeNext(value: unknown, fallback = '/profile'): string {
  if (typeof value !== 'string' || !/^\/(?![/\\])/.test(value) || /[\u0000-\u001f\\]/.test(value)) return fallback;
  return value;
}

export async function signedIn(here: string): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect(`/signin?next=${encodeURIComponent(here)}`);
  return viewer;
}

export async function title(pick: (t: Dictionary) => string): Promise<Metadata> {
  return { title: pick((await getUi()).t) };
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;

export async function loadList(kinds: Kind[], search: Search) {
  const q = await search;
  const filters = { q: one(q.q), group: one(q.group), category: one(q.category), district: one(q.district) };
  const page = Math.min(500, Math.max(1, Number(one(q.page)) || 1));
  const { posts, more } = await listPosts({ kinds, ...filters, page }, await getViewer());
  return { posts, more, page, filtered: Object.values(filters).some(Boolean) };
}

export async function loadPost(kinds: Kind[], params: Params, search: Search) {
  const { id } = await params;
  const viewer = await getViewer();
  const post = await getPost(id, viewer);
  if (!post) notFound();
  // A link opened under the wrong section still reaches the right post.
  if (!kinds.includes(post.kind)) redirect(postPath(post.kind, id));
  const [comments, contributions, responses] = await Promise.all([
    listComments(id, viewer),
    post.kind === 'blood' ? [] : listContributions(id, viewer),
    post.is_owner && viewer ? listResponses(viewer, id) : [],
    post.is_owner ? markSeen(id, post.owner.id) : null,
  ]);
  return { post, comments, contributions, responses, isNew: post.is_owner && (await search).new === '1' };
}

export async function loadOwnPost(kinds: Kind[], params: Params): Promise<Post> {
  const { id } = await params;
  const viewer = await signedIn(`${basePath(kinds[0])}/${id}/edit`);
  const post = await getPost(id, viewer);
  if (!post || !post.can_manage || !kinds.includes(post.kind)) notFound();
  return post;
}

/** The card people see when a link is pasted into Messenger, WhatsApp or Facebook. Phone numbers are left out on purpose. */
export async function postMetadata(params: Params): Promise<Metadata> {
  const { id } = await params;
  const { t, lang } = await getUi();
  const post = await getPost(id, null);
  if (!post) return { title: t.states.notFoundTitle };
  const place = placeName(post.district, post.area, lang);
  let name = post.item?.name ?? '';
  let description = place;
  if (post.blood) {
    name = post.closed ? `${t.blood.formTitle}: ${(t.status.blood as Record<string, string>)[post.status]}` : fill(t.blood.headline, { group: showGroup(post.blood.blood_group) }, lang);
    description = `${post.blood.hospital}, ${place}`;
  } else if (post.edu) {
    name = `${post.kind === 'learn' ? t.edu.kindLearn : t.edu.kindTeach}: ${subjectName(t, post.edu.subject, post.edu.custom_subject)}`;
  }
  return { title: name, description, openGraph: { title: name, description, siteName: t.app.name, type: 'article', images: ['/share.png'] },
    // Requests can hold phone numbers and health details, so search engines are asked not to keep copies.
    robots: { index: false } };
}

/** The class that an item is being collected for, if the person arrived from one. */
export async function loadLinked(id: unknown, viewer: Viewer): Promise<{ ref: PostRef; materials: string } | null> {
  if (typeof id !== 'string') return null;
  const post = await getPost(id, viewer);
  if (!post?.edu || post.closed) return null;
  return {
    ref: { id: post.id, kind: post.kind, status: post.status, subject: post.edu.subject, title: post.edu.custom_subject || post.edu.subject },
    materials: post.is_owner ? post.edu.materials : '',
  };
}

/** The post a new message will refer to. */
export async function loadAbout(id: unknown): Promise<PostRef | null> {
  if (typeof id !== 'string') return null;
  return (await getRefs(await db(), [id])).get(id) ?? null;
}

/** For everyone else these pages look like any other address that does not exist. */
export async function staffOnly(role: 'staff' | 'admin' = 'staff'): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer || (role === 'admin' ? viewer.role !== 'admin' : !isStaff(viewer))) notFound();
  return viewer;
}

/** An administrator can open a form with ?owner=... to post for a member. For everyone else this changes nothing. */
export async function postingAs(viewer: Viewer, search: Search): Promise<{ home: { district: string; area: string }; owner?: string; forName?: string }> {
  const { owner } = await search;
  const person = await ownerFor(viewer, owner).catch(() => viewer);
  return person.id === viewer.id ? { home: viewer } : { home: person, owner: person.id, forName: person.name };
}
