'use client';

import { BookOpen, Clock, GraduationCap, Hand, MapPin, Monitor, Package, Palette, Sprout, Users, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { moduleOf, postPath, showGroup } from '@/lib/constants';
import { formatDateTime, placeName } from '@/lib/format';
import { subjectName, type Dictionary } from '@/lib/i18n';
import type { Post, PostRef } from '@/lib/types';
import { useApp } from './app';
import { CertificateBadge, SampleChip, StatusChip } from './ui';

export function Drop({ group, size = 4 }: { group: string; size?: number }) {
  return (
    <span className="relative grid shrink-0 place-items-center text-m-on" style={{ width: `${size}rem`, height: `${size * 1.22}rem` }}>
      <svg viewBox="0 0 64 78" className="absolute inset-0 size-full" aria-hidden><path d="M32 2C32 2 5 34 5 50a27 27 0 0 0 54 0C59 34 32 2 32 2Z" fill="var(--m)" /></svg>
      <span className="relative font-bold leading-none" style={{ fontSize: `${size * (group.length > 2 ? 0.29 : 0.36)}rem`, marginTop: `${size * 0.3}rem` }}>{showGroup(group)}</span>
    </span>
  );
}

const EDU_ICONS: Record<string, LucideIcon> = { academic: BookOpen, creative: Palette, technical: Monitor, practical: Sprout, other: Hand };

export function postTitle(post: Pick<Post, 'kind' | 'blood' | 'edu' | 'item'>, t: Dictionary): string {
  if (post.blood) return `${t.blood.group}: ${showGroup(post.blood.blood_group)}`;
  if (post.edu) return subjectName(t, post.edu.subject, post.edu.custom_subject);
  return post.item?.name ?? '';
}

/** A post mentioned from somewhere else, such as a message or a linked class. */
export function refTitle(ref: Pick<PostRef, 'kind' | 'title' | 'subject'>, t: Dictionary): string {
  if (ref.kind === 'blood') return `${t.modules.blood.name}: ${showGroup(ref.title)}`;
  if (ref.subject) return `${ref.kind === 'learn' ? t.edu.kindLearn : t.edu.kindTeach}: ${ref.subject === 'custom' ? ref.title : t.edu.subjects[ref.subject] ?? ref.title}`;
  return `${ref.kind === 'need' ? t.item.kindNeed : t.item.kindGive}: ${ref.title}`;
}

function Line({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return <p className="flex items-start gap-2 text-[0.98rem]"><Icon size={19} className="mt-1 shrink-0 text-soft" aria-hidden /><span>{children}</span></p>;
}

export function PostCard({ post, showKind = false }: { post: Post; showKind?: boolean }) {
  const { t, lang, say } = useApp();
  const { blood, edu, item } = post;
  const chips = (
    <div className="mt-2.5 flex flex-wrap gap-2">
      {blood && post.status === 'open' ? <span className={`chip ${blood.urgency === 'now' ? 'chip-strong' : ''}`}>{t.blood.urgency[blood.urgency]}</span> : <StatusChip kind={post.kind} status={post.status} />}
      {item?.condition && <span className="chip chip-quiet">{t.item.conditions[item.condition]}</span>}
      {post.is_demo && <SampleChip />}
      {post.hidden && <span className="chip chip-quiet">{t.educator.hiddenDoc}</span>}
    </div>
  );
  let lead: React.ReactNode;
  let title = postTitle(post, t);
  let lines: React.ReactNode;
  if (blood) {
    lead = <Drop group={blood.blood_group} />;
    title = blood.hospital;
    lines = <>
      <Line icon={MapPin}>{placeName(post.district, post.area, lang)}</Line>
      <Line icon={Clock}>{say(t.blood.bags, { n: blood.units })}, {formatDateTime(blood.needed_at, lang)}</Line>
    </>;
  } else if (edu) {
    const Icon = EDU_ICONS[edu.category] ?? Hand;
    lead = <span className="grid size-14 shrink-0 place-items-center rounded-full bg-m-tint text-m"><Icon size={28} aria-hidden /></span>;
    lines = <>
      {showKind && <p className="font-semibold text-m">{post.kind === 'learn' ? t.edu.kindLearn : t.edu.kindTeach}</p>}
      <Line icon={MapPin}>{placeName(post.district, post.area, lang)}, {t.edu.modes[edu.mode]}</Line>
      {post.kind === 'learn' ? <Line icon={Users}>{say(t.edu.people, { n: edu.learners })}, {t.edu.levels[edu.level]}</Line> : <Line icon={GraduationCap}>{post.owner.name}</Line>}
    </>;
  } else if (item) {
    lead = item.photos[0]
      // eslint-disable-next-line @next/next/no-img-element
      ? <img src={`/files/${item.photos[0]}`} alt="" loading="lazy" className="size-24 shrink-0 rounded-lg object-cover" />
      : <span className="grid size-14 shrink-0 place-items-center rounded-full bg-m-tint text-m"><Package size={28} aria-hidden /></span>;
    lines = <>
      {showKind && <p className="font-semibold text-m">{post.kind === 'need' ? t.item.kindNeed : t.item.kindGive}</p>}
      <Line icon={MapPin}>{placeName(post.district, post.area, lang)}</Line>
      <Line icon={Package}>{t.item.categories[item.category]}, {say(t.item.pieces, { n: item.quantity })}</Line>
    </>;
  }
  return (
    <article data-module={moduleOf(post.kind)} className="panel relative flex flex-col gap-4 p-4 hover:border-m-line @min-[16rem]:flex-row">
      {lead}
      <div className="min-w-0 flex-1">
        <h3 className="text-[1.12rem]">
          {/* The whole card is the target, but only the title is announced as the link. */}
          <Link href={postPath(post.kind, post.id)} className="after:absolute after:inset-0 after:rounded-2xl after:content-['']">
            {blood && <span className="sr-only">{showGroup(blood.blood_group)}. </span>}{title}
          </Link>
        </h3>
        {lines}
        {chips}
        {post.kind === 'teach' && post.owner.has_certificate && <div className="mt-2.5"><CertificateBadge /></div>}
      </div>
    </article>
  );
}

export function Feed({ posts, showKind }: { posts: Post[]; showKind?: boolean }) {
  return <ul className="space-y-3">{posts.map((p) => <li key={p.id}><PostCard post={p} showKind={showKind} /></li>)}</ul>;
}
