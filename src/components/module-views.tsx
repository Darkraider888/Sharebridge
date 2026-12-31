'use client';

import { BookOpen, GraduationCap, HandHeart, Package, Search, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { BLOOD_GROUPS, EDU_CATEGORIES, ITEM_CATEGORIES, showGroup } from '@/lib/constants';
import type { Post } from '@/lib/types';
import { useApp } from './app';
import { Feed } from './cards';
import { Filters, Pager } from './filters';
import { MODULE_ICONS } from './post-view';
import { Empty, Screen, Section } from './ui';

function SafetyLink() {
  const { t } = useApp();
  return <p className="mt-8 text-center"><Link href="/settings/safety" className="link inline-flex items-center gap-2"><ShieldCheck size={20} aria-hidden />{t.common.stayingSafe}</Link></p>;
}

interface List { posts: Post[]; more: boolean; page: number; filtered: boolean }

export function BloodView({ posts, more, page, filtered }: List) {
  const { t } = useApp();
  return (
    <Screen module="blood" title={t.modules.blood.name} subtitle={t.modules.blood.subtitle} back="/" icon={MODULE_ICONS.blood}>
      <Link href="/blood/new" className="btn btn-main w-full !min-h-16 text-[1.25rem]">{t.blood.need}</Link>
      <Section title={t.blood.activeRequests}>
        <Filters extra={{ name: 'group', label: t.blood.group, all: t.blood.allGroups, options: BLOOD_GROUPS.map((g) => [g, showGroup(g)]) }} />
        {posts.length ? <Feed posts={posts} /> : <Empty title={filtered ? t.blood.emptyFilter : t.blood.empty} hint={filtered ? undefined : t.blood.emptyHint} />}
        <Pager page={page} more={more} />
      </Section>
      <SafetyLink />
    </Screen>
  );
}

function Door({ href, icon, title, hint }: { href: string; icon: ReactNode; title: string; hint: string }) {
  return (
    <Link href={href} className="flex items-center gap-4 rounded-2xl bg-m p-5 text-m-on hover:brightness-110 sm:flex-col sm:items-start sm:p-6">
      <span className="shrink-0">{icon}</span>
      <span><span className="block text-[1.3rem] font-bold leading-snug">{title}</span><span className="mt-0.5 block">{hint}</span></span>
    </Link>
  );
}

export function KnowledgeView({ posts }: { posts: Post[] }) {
  const { t } = useApp();
  return (
    <Screen module="knowledge" title={t.modules.knowledge.name} subtitle={t.modules.knowledge.subtitle} back="/" icon={MODULE_ICONS.knowledge}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Door href="/knowledge/learn" icon={<BookOpen size={36} aria-hidden />} title={t.edu.learn} hint={t.edu.learnHint} />
        <Door href="/knowledge/teach" icon={<GraduationCap size={36} aria-hidden />} title={t.edu.teach} hint={t.edu.teachHint} />
      </div>
      {posts.length > 0 && <Section title={t.edu.recent}><Feed posts={posts} showKind /></Section>}
      <SafetyLink />
    </Screen>
  );
}

/** Learners see teachers here, and teachers see learners. Both can also post for themselves. */
export function EduListView({ side, posts, more, page, filtered }: List & { side: 'learn' | 'teach' }) {
  const { t } = useApp();
  const learn = side === 'learn';
  return (
    <Screen module="knowledge" title={learn ? t.edu.learn : t.edu.teach} subtitle={learn ? t.edu.learnHint : t.edu.teachHint} back="/knowledge" icon={learn ? <BookOpen size={28} aria-hidden /> : <GraduationCap size={28} aria-hidden />}>
      <Link href={`/knowledge/${side}/new`} className="btn btn-main w-full !min-h-15 text-[1.15rem]">{learn ? t.edu.postRequest : t.edu.postOffer}</Link>
      <Section title={learn ? t.edu.offers : t.edu.requests}>
        <Filters search extra={{ name: 'category', label: t.edu.category, all: t.common.all, options: EDU_CATEGORIES.map((c) => [c, t.edu.categories[c]]) }} />
        {posts.length ? <Feed posts={posts} /> : <Empty title={filtered ? t.common.noResults : learn ? t.edu.emptyOffers : t.edu.emptyRequests} hint={filtered ? undefined : learn ? t.edu.emptyOffersHint : t.edu.emptyRequestsHint} />}
        <Pager page={page} more={more} />
      </Section>
      <SafetyLink />
    </Screen>
  );
}

export function SecondHomeView({ posts }: { posts: Post[] }) {
  const { t } = useApp();
  return (
    <Screen module="home" title={t.modules.home.name} subtitle={t.modules.home.subtitle} back="/" icon={MODULE_ICONS.home}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Door href="/secondhome/need" icon={<Search size={36} aria-hidden />} title={t.item.need} hint={t.item.needHint} />
        <Door href="/secondhome/give" icon={<HandHeart size={36} aria-hidden />} title={t.item.give} hint={t.item.giveHint} />
      </div>
      {posts.length > 0 && <Section title={t.item.recent}><Feed posts={posts} showKind /></Section>}
      <SafetyLink />
    </Screen>
  );
}

export function ItemListView({ side, posts, more, page, filtered }: List & { side: 'need' | 'give' }) {
  const { t } = useApp();
  const need = side === 'need';
  return (
    <Screen module="home" title={need ? t.item.need : t.item.give} subtitle={need ? t.item.needHint : t.item.giveHint} back="/secondhome" icon={need ? <Package size={28} aria-hidden /> : <HandHeart size={28} aria-hidden />}>
      <Link href={`/secondhome/${side}/new`} className="btn btn-main w-full !min-h-15 text-[1.15rem]">{need ? t.item.postNeed : t.item.postGive}</Link>
      <Section title={need ? t.item.available : t.item.needed}>
        <Filters search extra={{ name: 'category', label: t.item.category, all: t.common.all, options: ITEM_CATEGORIES.map((c) => [c, t.item.categories[c]]) }} />
        {posts.length ? <Feed posts={posts} /> : <Empty title={filtered ? t.common.noResults : need ? t.item.emptyGive : t.item.emptyNeed} hint={filtered ? undefined : need ? t.item.emptyGiveHint : t.item.emptyNeedHint} />}
        <Pager page={page} more={more} />
      </Section>
      <SafetyLink />
    </Screen>
  );
}
