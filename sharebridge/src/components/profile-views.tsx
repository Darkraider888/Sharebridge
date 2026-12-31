'use client';

import { Eye, FileText, GraduationCap, Mail, Pencil, ShieldAlert, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { call } from '@/lib/api';
import { openPicture, toJpeg } from '@/lib/image-client';
import type { DocumentView, Educator, Post } from '@/lib/types';
import { checkProfile } from '@/lib/validation';
import { placeName } from '@/lib/format';
import { MoreMenu, ReportButton, useSignInLink } from './actions';
import { useApp } from './app';
import { Feed, PostCard } from './cards';
import { focusFirstError, Form, PlaceFields, Submit, TextField, useField, useForm } from './form';
import { Logo } from './logo';
import { Avatar, CertificateBadge, Empty, Facts, Notice, RowLink, Screen, Section, Sheet, When } from './ui';

export function GuestProfileView() {
  const { t } = useApp();
  return (
    <Screen title={t.profile.title} back="/">
      <div className="flex flex-col items-center text-center">
        <Logo size={96} />
        <h2 className="mt-3 text-[1.5rem]">{t.profile.guestTitle}</h2>
        <p className="mt-2 max-w-lg">{t.profile.guestHint}</p>
        <div className="mt-7 grid w-full max-w-sm gap-3">
          <Link href="/signup?next=/profile" className="btn btn-main">{t.auth.signUp}</Link>
          <Link href="/signin?next=/profile" className="btn btn-soft">{t.auth.signIn}</Link>
        </div>
      </div>
    </Screen>
  );
}

function Count({ n }: { n: number }) {
  const { say } = useApp();
  return n > 0 ? <span data-module="blood" className="grid min-w-8 place-items-center rounded-full bg-m px-2 font-bold text-m-on">{say('{n}', { n })}</span> : null;
}

export function ProfileView({ profile, messages, comments, hasCertificate, staffWork }: {
  profile: { id: string; name: string; account_type: string; photo_id: string | null; district: string; area: string; login_id: string; guardian_name: string };
  messages: number; comments: number; hasCertificate: boolean; staffWork: number;
}) {
  const { t, lang, me } = useApp();
  return (
    <Screen title={t.profile.title} back="/">
      <div className="flex items-center gap-4">
        <Avatar person={{ photo_id: profile.photo_id, account_type: profile.account_type as 'individual' }} size={5} />
        <div>
          <h2 className="text-[1.45rem]">{profile.name}</h2>
          <p className="text-soft">{t.people.types[profile.account_type]}{profile.guardian_name && ` (${profile.guardian_name})`}</p>
          <p className="text-soft">{placeName(profile.district, profile.area, lang)}</p>
        </div>
      </div>
      {hasCertificate && <div className="mt-3"><CertificateBadge /></div>}
      <div className="panel mt-6 divide-y divide-line overflow-hidden">
        <RowLink href="/profile/messages" icon={<Mail aria-hidden />} title={t.profile.messages} badge={<Count n={messages} />} />
        <RowLink href="/profile/posts" icon={<FileText aria-hidden />} title={t.profile.posts} badge={<Count n={comments} />} />
        <RowLink href="/profile/edit" icon={<Pencil aria-hidden />} title={t.profile.edit} />
        {!me?.isChild && <RowLink href="/profile/educator" icon={<GraduationCap aria-hidden />} title={t.profile.educator} />}
        <RowLink href={`/u/${profile.id}`} icon={<Eye aria-hidden />} title={t.profile.publicView} />
        {me?.isStaff && <RowLink href="/admin" icon={<ShieldAlert aria-hidden />} title={t.profile.admin} badge={<Count n={staffWork} />} />}
      </div>
      <p className="mt-5 text-[0.95rem] text-soft">{t.auth.login}: {profile.login_id}. {t.auth.loginHint}</p>
    </Screen>
  );
}

export function MyPostsView({ posts, fresh }: { posts: Post[]; fresh: Record<string, number> }) {
  const { t, say } = useApp();
  return (
    <Screen title={t.profile.posts} back="/profile">
      {posts.length === 0 ? <Empty title={t.profile.noPosts} hint={t.profile.noPostsHint}><Link href="/" className="btn btn-main">{t.common.home}</Link></Empty> : (
        <ul className="space-y-4">
          {posts.map((p) => (
            <li key={p.id} data-module={p.kind === 'blood' ? 'blood' : p.edu ? 'knowledge' : 'home'}>
              <PostCard post={p} showKind />
              <div className="mt-1.5 flex flex-wrap gap-x-4 px-2 text-[0.95rem] font-semibold">
                {p.responses > 0 && <span>{say(t.profile.responses, { n: p.responses })}</span>}
                {fresh[p.id] > 0 && <span className="text-m">{say(t.profile.newComments, { n: fresh[p.id] })}</span>}
                {p.hidden && <span className="text-bad">{t.profile.hiddenPost}</span>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Screen>
  );
}

function PhotoPicker({ accountType }: { accountType: string }) {
  const { t, problem } = useApp();
  const { form } = useField('photo_id');
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const id = form.text('photo_id');
  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      const source = await openPicture(file, 900);
      const side = Math.min(source.width, source.height);
      const square = document.createElement('canvas');
      square.width = square.height = Math.min(480, side);
      square.getContext('2d')!.drawImage(source, (source.width - side) / 2, (source.height - side) / 2, side, side, 0, 0, square.width, square.height);
      const data = new FormData();
      data.set('purpose', 'avatar');
      data.set('file', await toJpeg(square), 'photo.jpg');
      const r = await call<{ id: string }>('POST', '/api/files', data);
      if (r.ok) form.set('photo_id', r.data.id); else problem(r.code);
    } catch { problem('file_unreadable'); }
    setBusy(false);
    if (input.current) input.current.value = '';
  };
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Avatar person={{ photo_id: id || null, account_type: accountType as 'individual' }} size={5.5} />
      <button type="button" className="btn btn-soft" disabled={busy} onClick={() => input.current?.click()}>{busy ? t.common.loading : id ? t.profile.changePhoto : t.profile.addPhoto}</button>
      {id && <button type="button" className="btn btn-plain" onClick={() => form.set('photo_id', '')}>{t.profile.removePhoto}</button>}
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => void pick(e.target.files?.[0])} />
    </div>
  );
}

export function EditProfileView({ profile }: { profile: { name: string; account_type: string; district: string; area: string; affiliation: string; bio: string; private_contact: string; photo_id: string | null } }) {
  const { t, toast, problem } = useApp();
  const router = useRouter();
  const form = useForm({ name: profile.name, district: profile.district, area: profile.area, affiliation: profile.affiliation, bio: profile.bio, private_contact: profile.private_contact, photo_id: profile.photo_id ?? '' });
  const save = async () => {
    const checked = checkProfile(form.values);
    form.setErrors(checked.errors);
    if (!checked.ok) return focusFirstError();
    form.setBusy(true);
    const r = await call('PUT', '/api/profile', form.values);
    form.setBusy(false);
    if (!r.ok) { form.setErrors(r.fields); return problem(r.code); }
    toast(t.common.saved);
    router.push('/profile');
    router.refresh();
  };
  return (
    <Screen title={t.profile.edit} back="/profile">
      <Form form={form} onSubmit={save}>
        <PhotoPicker accountType={profile.account_type} />
        <TextField name="name" label={profile.account_type === 'organization' ? t.profile.orgName : t.profile.name} max={60} />
        <PlaceFields />
        {profile.account_type !== 'organization' && <TextField name="affiliation" label={t.profile.affiliation} hint={t.profile.affiliationExample} optional max={100} />}
        <TextField name="bio" label={t.profile.bio} optional rows={4} max={400} />
        <TextField name="private_contact" label={t.profile.privateContact} hint={t.profile.privateHint} optional max={120} />
        <Submit>{t.common.save}</Submit>
      </Form>
      <Section title={t.profile.security}><Security /></Section>
    </Screen>
  );
}

function Security() {
  const { t, me, toast, problem } = useApp();
  const pin = useForm({ pin: '', next_pin: '' });
  const router = useRouter();
  const change = useForm({ current: '', next: '' });
  const remove = useForm({ current: '' });
  const [asking, setAsking] = useState(false);
  const savePassword = async () => {
    change.setBusy(true);
    const r = await call('PUT', '/api/profile/password', change.values);
    change.setBusy(false);
    if (!r.ok) { change.setErrors(r.fields); return problem(r.code); }
    change.set('current', ''); change.set('next', '');
    toast(t.profile.passwordChanged);
  };
  const savePin = async () => {
    pin.setBusy(true);
    const r = await call('PUT', '/api/profile/pin', pin.values);
    pin.setBusy(false);
    if (!r.ok) { pin.setErrors(r.fields); return problem(r.code); }
    pin.set('pin', ''); pin.set('next_pin', '');
    toast(t.profile.pinChanged);
  };
  const deleteAll = async () => {
    remove.setBusy(true);
    const r = await call('DELETE', '/api/profile', remove.values);
    remove.setBusy(false);
    if (!r.ok) return problem(r.code);
    toast(t.profile.deleteDone);
    router.push('/');
    router.refresh();
  };
  return (
    <>
      <Form form={change} onSubmit={savePassword} className="panel space-y-5 p-4">
        <TextField name="current" label={t.profile.currentPassword} type="password" autoComplete="current-password" max={200} />
        <TextField name="next" label={t.profile.newPassword} hint={t.auth.passwordHint} type="password" autoComplete="new-password" max={200} />
        <Submit className="">{t.profile.changePassword}</Submit>
      </Form>
      {me?.isChild && (
        <Form form={pin} onSubmit={savePin} className="panel mt-4 space-y-5 p-4">
          <TextField name="pin" label={t.profile.currentPin} type="password" inputMode="numeric" max={8} />
          <TextField name="next_pin" label={t.profile.newPin} type="password" inputMode="numeric" max={8} />
          <Submit className="">{t.profile.changePin}</Submit>
        </Form>
      )}
      <button type="button" className="btn btn-bad mt-5" onClick={() => setAsking(true)}><Trash2 size={20} aria-hidden />{t.profile.deleteAccount}</button>
      <Sheet open={asking} onClose={() => setAsking(false)} title={t.profile.deleteAccount}>
        <p className="mb-4">{t.profile.deleteHint}</p>
        <Form form={remove} onSubmit={deleteAll} className="space-y-4">
          <TextField name="current" label={t.profile.currentPassword} type="password" autoComplete="current-password" max={200} />
          <button type="submit" className="btn btn-bad w-full" disabled={remove.busy}>{t.profile.deleteAccount}</button>
        </Form>
      </Sheet>
    </>
  );
}

/** Opens a certificate large enough to read. */
export function DocumentTile({ doc }: { doc: DocumentView }) {
  const { t, me } = useApp();
  const [open, setOpen] = useState(false);
  const name = `${t.educator.docTypes[doc.doc_type]}: ${doc.title}`;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="block w-full overflow-hidden rounded-xl border border-line bg-surface text-left hover:border-m-line">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/files/${doc.file_id}`} alt="" loading="lazy" className="aspect-[4/3] w-full bg-sunk object-cover object-top" />
        <span className="block px-3 py-2"><span className="block font-semibold">{t.educator.docTypes[doc.doc_type]}</span><span className="block text-[0.92rem] text-soft">{doc.title}</span></span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={name}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/files/${doc.file_id}`} alt={name} className="w-full rounded-lg" />
        {doc.category !== 'work' && <p className="mt-3 text-[0.95rem] text-soft">{t.people.certificateNote}</p>}
        {me && <div className="mt-2 text-right"><ReportButton type="document" id={doc.id} compact /></div>}
      </Sheet>
    </>
  );
}

export function PublicProfileView({ data, posts, isMe }: {
  data: { person: Post['owner']; district: string; area: string; bio: string; since: string; educator: Educator | null; documents: DocumentView[] };
  posts: Post[]; isMe: boolean;
}) {
  const { t, lang, me } = useApp();
  const signIn = useSignInLink();
  const { person, educator, documents } = data;
  const certificates = documents.filter((d) => d.category !== 'work');
  const work = documents.filter((d) => d.category === 'work');
  const type = person.account_type === 'organization' && person.org_type ? t.people.orgTypes[person.org_type] : t.people.types[person.account_type];
  return (
    <Screen module={educator && person.has_certificate ? 'knowledge' : 'plain'} title={person.name} subtitle={type} back={isMe ? '/profile' : '/'}>
      <div className="flex items-start gap-4">
        <Avatar person={person} size={5.5} />
        <div className="min-w-0 flex-1">
          <p>{placeName(data.district, data.area, lang)}</p>
          {person.affiliation && <p>{t.people.worksWith}: {person.affiliation}</p>}
          <p className="text-soft">{t.people.since}: <When iso={data.since} /></p>
        </div>
        {!isMe && <MoreMenu><ReportButton type="user" id={person.id} /></MoreMenu>}
      </div>
      {data.bio && <p className="mt-4 whitespace-pre-line">{data.bio}</p>}
      {!isMe && <Link href={me ? `/profile/messages/with/${person.id}` : signIn} className="btn btn-main mt-5 w-full sm:w-auto"><Mail size={22} aria-hidden />{t.messages.button}</Link>}

      {educator && person.has_certificate && (
        <Section title={t.educator.sectionPublic}>
          <CertificateBadge explain />
          <div className="panel mt-3 px-4 py-1">
            <Facts rows={[
              [t.educator.level, t.educator.levels[educator.level]], [t.educator.institution, educator.institution],
              [t.educator.subjects, educator.subjects], [t.educator.experience, educator.experience],
            ]} />
          </div>
          <p className="mt-3 text-soft">{t.educator.judge}</p>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">{certificates.map((d) => <DocumentTile key={d.id} doc={d} />)}</div>
        </Section>
      )}
      {educator && work.length > 0 && person.has_certificate && (
        <Section title={t.educator.docTypes.sample}><div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{work.map((d) => <DocumentTile key={d.id} doc={d} />)}</div></Section>
      )}
      {educator && person.has_certificate && <div className="mt-5"><Notice>{t.edu.safety}</Notice></div>}
      <Section title={t.people.theirPosts}>{posts.length ? <Feed posts={posts} showKind /> : <p className="text-soft">{t.people.noPosts}</p>}</Section>
    </Screen>
  );
}
