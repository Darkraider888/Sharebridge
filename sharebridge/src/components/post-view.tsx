'use client';

import { Bell, CalendarClock, CircleCheck, Droplet, EyeOff, Info, MessageCircleMore, Phone, ShieldAlert, BookOpen, HandHeart } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { basePath, moduleOf, postPath, showGroup, type Module } from '@/lib/constants';
import { formatDateTime, placeName, whatsappDigits } from '@/lib/format';
import type { BloodDetail, CommentView, ContributionView, Post, ResponseView } from '@/lib/types';
import { CommentsLink, Comments, MessageButton, MoreMenu, OwnerTools, Partners, ReportButton, RespondButton } from './actions';
import { useApp } from './app';
import { Drop, postTitle, refTitle } from './cards';
import { readPushState } from './phone';
import { ShareButton } from './share';
import { CertificateBadge, Facts, Notice, PersonLine, SampleChip, Screen, Section, StatusChip, When } from './ui';

export const MODULE_ICONS: Record<Module, React.ReactNode> = {
  blood: <Droplet size={28} aria-hidden />, knowledge: <BookOpen size={28} aria-hidden />, home: <HandHeart size={28} aria-hidden />, plain: null,
};

/** Used both for the preview before publishing and for the published page, so they can never differ. */
export function BloodFacts({ blood, district, area, showContact }: { blood: BloodDetail; district: string; area: string; showContact: boolean }) {
  const { t, lang, say } = useApp();
  return (
    <Facts rows={[
      [t.share.group, showGroup(blood.blood_group)],
      [t.share.units, say(t.blood.bags, { n: blood.units })],
      [t.share.hospital, blood.hospital],
      [t.share.location, placeName(district, area, lang)],
      [t.share.when, formatDateTime(blood.needed_at, lang)],
      [t.share.urgency, t.blood.urgency[blood.urgency]],
      [t.share.reason, blood.reason],
      [t.blood.extraShort, blood.extra],
      ...(showContact && (blood.phone || blood.whatsapp) ? [
        [t.share.person, blood.contact_name], [t.share.phone, blood.phone], [t.share.whatsapp, blood.whatsapp],
      ] as [string, string][] : []),
    ]} />
  );
}

export function PostView({ post, comments, contributions, responses, isNew }: {
  post: Post; comments: CommentView[]; contributions: ContributionView[]; responses: ResponseView[]; isNew: boolean;
}) {
  const { t, lang, say } = useApp();
  const mod = moduleOf(post.kind);
  const { blood, edu, item } = post;
  const title = blood ? (post.closed ? t.blood.formTitle : say(t.blood.headline, { group: showGroup(blood.blood_group) })) : postTitle(post, t);
  const kindName = { blood: '', learn: t.edu.kindLearn, teach: t.edu.kindTeach, need: t.item.kindNeed, give: t.item.kindGive }[post.kind];
  const interest = { blood: t.blood.interestedCount, learn: t.edu.interestedLearn, teach: t.edu.interestedTeach, need: t.item.interestedNeed, give: t.item.interestedGive }[post.kind];

  return (
    <Screen module={mod} title={title} subtitle={kindName || undefined} back={basePath(post.kind)} icon={blood ? <Drop group={blood.blood_group} /> : MODULE_ICONS[mod]} bareIcon={!!blood}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip kind={post.kind} status={post.status} />
          {post.is_demo && <SampleChip />}
          {post.responses > 0 && <span className="text-soft">{say(interest, { n: post.responses })}</span>}
        </div>
        {!post.is_owner && <MoreMenu><ReportButton type="post" id={post.id} /></MoreMenu>}
      </div>

      <div className="mt-4 space-y-3 empty:hidden">
        {post.hidden && <Notice tone="bad" icon={<EyeOff aria-hidden />}>{t.profile.hiddenPost}</Notice>}
        {isNew && !post.closed && <Notice tone="good" icon={<CircleCheck aria-hidden />}>{blood ? t.blood.published : edu ? t.edu.published : t.item.published}</Notice>}
        {post.is_demo && <Notice icon={<Info aria-hidden />}>{t.common.sampleNote}</Notice>}
        {post.status === 'resolved' && <Notice tone="good" icon={<CircleCheck aria-hidden />}>{t.blood.resolvedNote}</Notice>}
        {post.status === 'expired' && <Notice icon={<CalendarClock aria-hidden />}>{post.is_owner ? t.blood.expiredOwner : t.blood.expiredNote}</Notice>}
        {post.status === 'paused' && post.is_owner && <Notice tone="bad" icon={<Info aria-hidden />}>{t.edu.pausedOwner} <Link className="underline" href="/profile/educator">{t.edu.addCert}</Link></Notice>}
      </div>

      {isNew && blood && !post.closed && <div className="mt-4"><ShareButton post={post} main /></div>}
      {isNew && !post.closed && <NotifyHint />}

      {item && item.photos.length > 0 && <Photos name={item.name} ids={item.photos} />}

      <div className="panel mt-4 px-4 py-2">
        {blood && <BloodFacts blood={blood} district={post.district} area={post.area} showContact={false} />}
        {edu && <Facts rows={[
          [t.edu.category, t.edu.categories[edu.category as keyof typeof t.edu.categories]],
          [post.kind === 'learn' ? t.edu.level : t.edu.levelTeach, t.edu.levels[edu.level]],
          [t.edu.learnersShort, post.kind === 'learn' && say(t.edu.people, { n: edu.learners })],
          [t.edu.group, t.edu.groups[edu.group_size]],
          [t.edu.mode, t.edu.modes[edu.mode]],
          [t.form.area, placeName(post.district, post.area, lang)],
          [t.edu.schedule, edu.schedule],
          [t.edu.materialsShort, edu.materials],
          [t.edu.extraShort, edu.extra],
        ]} />}
        {item && <Facts rows={[
          [t.item.category, t.item.categories[item.category]],
          [t.item.quantityShort, say(t.item.pieces, { n: item.quantity })],
          [t.item.condition, item.condition && t.item.conditions[item.condition]],
          [t.item.deliveryShort, item.delivery && t.item.deliveries[item.delivery]],
          [t.form.area, placeName(post.district, post.area, lang)],
          [t.edu.extraShort, item.description],
        ]} />}
      </div>

      {edu?.involves_children && <div className="mt-3"><Notice tone="module" icon={<ShieldAlert aria-hidden />}>{t.edu.childrenBadge}</Notice></div>}
      {post.linked_to && <p className="mt-3">{t.item.forClass}: <Link className="link" href={postPath(post.linked_to.kind, post.linked_to.id)}>{refTitle(post.linked_to, t)}</Link></p>}

      {blood && !post.closed && <Contact blood={blood} />}

      <div className="mt-6 space-y-3">
        {!post.is_owner && <RespondButton post={post} />}
        {!post.closed && !(isNew && blood) && <ShareButton post={post} />}
        {!post.is_owner && !post.closed && (
          <div className="grid gap-3 @min-[16rem]:grid-cols-2"><CommentsLink count={post.comments} /><MessageButton post={post} /></div>
        )}
        {blood && !post.closed && <p className="text-center text-soft">{t.blood.shareHelp}</p>}
      </div>

      {post.can_manage && <OwnerTools post={post} responses={responses} removeQuestion={t.common.removePost} />}

      <Section title={t.common.by}>
        <div className="panel p-4">
          <PersonLine person={post.owner} />
          {post.kind === 'teach' && post.owner.has_certificate && (
            <div className="mt-3 border-t border-line pt-3">
              <CertificateBadge explain />
              <Link href={`/u/${post.owner.id}`} className="btn btn-soft mt-3">{t.edu.reviewEducator}</Link>
            </div>
          )}
          <p className="mt-3 text-[0.95rem] text-soft">{t.common.posted}: <When iso={post.created_at} /></p>
        </div>
      </Section>

      {edu && (
        <Section title={t.edu.materialsHere} hint={t.edu.materialsHint}>
          {post.linked_from.length > 0 && (
            <ul className="mb-3 space-y-2">
              {post.linked_from.map((r) => <li key={r.id} data-module="home"><Link className="link" href={postPath(r.kind, r.id)}>{refTitle(r, t)}</Link> <StatusChip kind={r.kind} status={r.status} /></li>)}
            </ul>
          )}
          {!post.closed && (
            <div data-module="home">
              <Link className="btn btn-soft" href={post.is_owner ? `/secondhome/need/new?for=${post.id}` : `/secondhome/give/new?for=${post.id}`}>{post.is_owner ? t.edu.askMaterials : t.edu.giveMaterials}</Link>
            </div>
          )}
        </Section>
      )}

      {!blood && <Partners post={post} contributions={contributions} />}
      <Comments postId={post.id} comments={comments} />

      <div className="mt-9">
        <Notice icon={<Info aria-hidden />}>{blood ? t.blood.medical : edu ? t.edu.safety : <>{t.item.rules} {t.item.meetSafe}</>}</Notice>
      </div>
    </Screen>
  );
}

/** Offered once, at the moment it is useful: right after publishing, and only if notifications are still off. */
function NotifyHint() {
  const { t } = useApp();
  const [show, setShow] = useState(false);
  useEffect(() => { void readPushState().then((s) => setShow(s === 'off')); }, []);
  if (!show) return null;
  return (
    <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1"><Bell size={20} className="text-m" aria-hidden />{t.notify.ask} <Link href="/settings/notifications" className="link">{t.notify.turnOn}</Link></p>
  );
}

function Contact({ blood }: { blood: BloodDetail }) {
  const { t } = useApp();
  if (!blood.phone && !blood.whatsapp) return <p className="mt-4 text-soft">{t.blood.noNumbers}</p>;
  return (
    <section className="panel mt-4 p-4" aria-label={t.blood.contactTitle}>
      <h2 className="text-[1.15rem]">{t.blood.contactTitle}{blood.contact_name && `: ${blood.contact_name}`}</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {blood.phone && <a className="btn btn-soft" href={`tel:${blood.phone}`}><Phone size={22} aria-hidden /><span>{t.blood.call}<span className="block font-normal tabular-nums">{blood.phone}</span></span></a>}
        {blood.whatsapp && <a className="btn btn-soft" href={`https://wa.me/${whatsappDigits(blood.whatsapp)}`} target="_blank" rel="noopener noreferrer"><MessageCircleMore size={22} aria-hidden /><span>{t.blood.openWhatsapp}<span className="block font-normal tabular-nums">{blood.whatsapp}</span></span></a>}
      </div>
    </section>
  );
}

function Photos({ name, ids }: { name: string; ids: string[] }) {
  const { t, say } = useApp();
  const [at, setAt] = useState(0);
  return (
    <div className="mt-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/files/${ids[at] ?? ids[0]}`} alt={say(t.item.photoOf, { name, n: at + 1 })} className="max-h-[26rem] w-full rounded-xl bg-sunk object-contain" />
      {ids.length > 1 && (
        <div className="mt-2 flex gap-2">
          {ids.map((id, i) => (
            <button key={id} type="button" onClick={() => setAt(i)} aria-pressed={i === at} aria-label={say(t.item.photoOf, { name, n: i + 1 })} className={`rounded-lg border-3 ${i === at ? 'border-m' : 'border-transparent'}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/files/${id}`} alt="" className="size-16 rounded-md object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
