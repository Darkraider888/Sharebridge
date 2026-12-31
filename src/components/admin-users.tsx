'use client';

import { Ban, ChevronDown, EyeOff, Plus, Search, Trash2, Undo2 } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { call } from '@/lib/api';
import { ACCOUNT_TYPES, KINDS, ORG_TYPES, QUALIFICATIONS, basePath, type Kind } from '@/lib/constants';
import { formatDate, placeName } from '@/lib/format';
import type { AdminUser, AdminUserRow, DocumentView, Educator, Post } from '@/lib/types';
import { checkEducator, checkSignup } from '@/lib/validation';
import { ConfirmButton } from './actions';
import { useApp } from './app';
import { Feed } from './cards';
import { Pager } from './filters';
import { CheckRow, focusFirstError, Form, PlaceFields, SelectField, Submit, TextField, Tiles, useForm } from './form';
import { DocumentTile } from './profile-views';
import { Avatar, Empty, Notice, Screen, Section } from './ui';

/** A search box and one drop-down that keep their choice in the address. */
export function AdminSearch({ label, name, options }: { label: string; name: string; options: [string, string][] }) {
  const { t } = useApp();
  const router = useRouter();
  const path = usePathname();
  const query = useSearchParams();
  const go = (key: string, value: string) => {
    const next = new URLSearchParams(query);
    if (value) next.set(key, value); else next.delete(key);
    next.delete('page');
    router.replace(next.size ? `${path}?${next}` : path, { scroll: false });
  };
  return (
    <div className="grid gap-3 @min-[26rem]:grid-cols-[1fr_auto]">
      <form role="search" className="flex gap-2.5" onSubmit={(e) => { e.preventDefault(); go('q', String(new FormData(e.currentTarget).get('q') ?? '').trim()); }}>
        <input key={query.get('q') ?? ''} name="q" type="search" className="field min-w-0 flex-1" maxLength={80} defaultValue={query.get('q') ?? ''} placeholder={label} aria-label={label} />
        <button type="submit" className="btn btn-soft !px-4" aria-label={t.common.search}><Search size={22} aria-hidden /></button>
      </form>
      <div className="relative">
        <select className="field" aria-label={t.common.filter} value={query.get(name) ?? ''} onChange={(e) => go(name, e.target.value)}>
          <option value="">{t.common.all}</option>
          {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-soft" size={20} aria-hidden />
      </div>
    </div>
  );
}

export function UsersView({ users, total, more, page }: { users: AdminUserRow[]; total: number; more: boolean; page: number }) {
  const { t, lang, say } = useApp();
  return (
    <Screen title={t.admin.users} back="/admin">
      <Link href="/admin/users/new" className="btn btn-main mb-6 w-full"><Plus size={22} aria-hidden />{t.admin.addUser}</Link>
      <AdminSearch label={t.admin.searchUsers} name="type" options={ACCOUNT_TYPES.map((a) => [a, t.people.types[a]])} />
      <p className="mt-4 font-semibold" role="status">{say(t.admin.found, { n: total })}</p>
      {users.length === 0 ? <div className="mt-3"><Empty title={t.common.noResults} /></div> : (
        <ul className="panel mt-3 divide-y divide-line overflow-hidden">
          {users.map((u) => (
            <li key={u.id}>
              <Link href={`/admin/users/${u.id}`} className="flex items-start gap-4 p-4 hover:bg-m-tint">
                <Avatar person={u} size={3} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{u.name}</span>
                  <span className="block tabular-nums">{u.login_id}</span>
                  <span className="block text-[0.92rem] text-soft">{t.people.types[u.account_type]}, {placeName(u.district, u.area, lang)}</span>
                  <span className="block text-[0.92rem] text-soft">{t.admin.joined}: {formatDate(u.created_at, lang)}. {say(t.admin.items, { n: u.posts })} {lang === 'bn' ? 'পোস্ট' : 'posts'}</span>
                  <span className="mt-1.5 flex flex-wrap gap-2 empty:hidden">
                    {u.role !== 'member' && <span className="chip">{t.admin.roles[u.role]}</span>}
                    {u.is_demo && <span className="chip chip-quiet">{t.common.sample}</span>}
                    {u.suspended && <span data-module="blood" className="chip">{t.admin.suspended}</span>}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Pager page={page} more={more} />
      <p className="mt-6 text-soft">{t.admin.privateNote}</p>
    </Screen>
  );
}

function TypeFields({ type, pinHint }: { type: string; pinHint?: string }) {
  const { t } = useApp();
  if (type === 'organization') return <SelectField name="org_type" label={t.auth.orgType} options={ORG_TYPES.map((o) => [o, t.people.orgTypes[o]])} />;
  if (type !== 'child') return null;
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <TextField name="guardian_name" label={t.auth.guardianName} max={60} />
      <TextField name="pin" label={t.auth.pin} hint={pinHint} optional={!!pinHint} type="password" inputMode="numeric" max={8} />
    </div>
  );
}

export function NewUserView() {
  const { t, toast, problem } = useApp();
  const router = useRouter();
  const form = useForm({ account_type: 'individual', name: '', login: '', password: '', district: '', area: '', org_type: '', guardian_name: '', pin: '' });
  const save = async () => {
    const checked = checkSignup({ ...form.values, agree: true, guardian_confirmed: true });
    form.setErrors(checked.errors);
    if (!checked.ok) return focusFirstError();
    form.setBusy(true);
    const r = await call<{ id: string }>('POST', '/api/admin/users', form.values);
    if (!r.ok) {
      form.setBusy(false);
      form.setErrors(r.code === 'login_taken' ? { login: 'login_used' } : r.fields);
      return problem(r.code);
    }
    toast(t.admin.userAdded);
    router.replace(`/admin/users/${r.data.id}`);
    router.refresh();
  };
  return (
    <Screen title={t.admin.addUser} back="/admin/users">
      <Form form={form} onSubmit={save}>
        <Notice>{t.admin.addUserHint}</Notice>
        <Tiles name="account_type" label={t.admin.accountType} options={ACCOUNT_TYPES.map((a) => [a, t.people.types[a]])} />
        <TextField name="name" label={form.text('account_type') === 'organization' ? t.profile.orgName : t.profile.name} max={60} />
        <TextField name="login" label={t.auth.login} max={160} />
        <TextField name="password" label={t.auth.password} hint={t.auth.passwordHint} type="password" autoComplete="new-password" max={200} />
        <PlaceFields />
        <TypeFields type={form.text('account_type')} />
        <Submit>{t.admin.addUser}</Submit>
      </Form>
    </Screen>
  );
}

export function UserView({ user, educator, documents, posts }: { user: AdminUser; educator: Educator | null; documents: DocumentView[]; posts: Post[] }) {
  const { t, me, lang, toast, problem } = useApp();
  const router = useRouter();
  const isMe = me?.id === user.id;
  const form = useForm({
    account_type: user.account_type, name: user.name, login: user.login_id, role: user.role, district: user.district, area: user.area, org_type: user.org_type,
    affiliation: user.affiliation, bio: user.bio, private_contact: user.private_contact, guardian_name: user.guardian_name, pin: '', password: '', remove_photo: false,
  });
  const done = async (r: { ok: boolean; code?: string }, message: string) => {
    if (!r.ok) { problem(r.code!); return false; }
    toast(message);
    router.refresh();
    return true;
  };
  const save = async () => {
    form.setBusy(true);
    const r = await call('PUT', `/api/admin/users/${user.id}`, form.values);
    form.setBusy(false);
    if (!r.ok) { form.setErrors(r.fields); if (r.code === 'validation') focusFirstError(); return problem(r.code); }
    form.set('password', ''); form.set('pin', ''); form.set('remove_photo', false);
    toast(t.common.saved);
    router.refresh();
  };
  const type = form.text('account_type');
  return (
    <Screen title={user.name} subtitle={t.admin.openUser} back="/admin/users">
      <div className="flex items-center gap-4">
        <Avatar person={user} size={5} />
        <div>
          <p className="font-semibold tabular-nums">{user.login_id}</p>
          <p className="text-soft">{t.admin.joined}: {formatDate(user.created_at, lang)}</p>
          <p className="mt-1 flex flex-wrap gap-2">
            {user.role !== 'member' && <span className="chip">{t.admin.roles[user.role]}</span>}
            {user.is_demo && <span className="chip chip-quiet">{t.common.sample}</span>}
            {user.suspended && <span data-module="blood" className="chip">{t.admin.suspended}</span>}
          </p>
        </div>
      </div>
      <Section title={t.admin.details}>
        <Form form={form} onSubmit={save}>
          <TextField name="name" label={type === 'organization' ? t.profile.orgName : t.profile.name} max={60} />
          <TextField name="login" label={t.auth.login} max={160} />
          <div className="grid gap-5 sm:grid-cols-2">
            <SelectField name="account_type" label={t.admin.accountType} options={ACCOUNT_TYPES.map((a) => [a, t.people.types[a]])} />
            <SelectField name="role" label={t.admin.role} options={[['member', t.admin.roleMember], ['moderator', t.admin.roles.moderator], ['admin', t.admin.roles.admin]]} />
          </div>
          <TypeFields type={type} pinHint={user.account_type === 'child' ? t.admin.keepBlank : undefined} />
          <PlaceFields />
          <TextField name="affiliation" label={t.profile.affiliation} optional max={100} />
          <TextField name="bio" label={t.people.about} optional rows={3} max={400} />
          <TextField name="private_contact" label={t.profile.privateContact} optional max={120} />
          <TextField name="password" label={t.admin.newPassword} hint={t.admin.keepBlank} optional type="password" autoComplete="new-password" max={200} />
          {user.photo_id && <CheckRow name="remove_photo" label={t.admin.removePhoto} />}
          <Submit>{t.common.save}</Submit>
        </Form>
      </Section>

      {user.account_type !== 'child' && <TeacherPart user={user} educator={educator} documents={documents} done={done} />}

      <Section title={t.admin.theirPosts}>
        {posts.length ? <Feed posts={posts} showKind /> : <p className="text-soft">{t.people.noPosts}</p>}
        <h3 className="mt-6 text-[1.1rem]">{t.admin.addPostFor}</h3>
        <AddPostLinks owner={user.id} skipTeach={user.account_type === 'child'} />
      </Section>

      {!isMe && (
        <div className="mt-10 flex flex-wrap gap-3 border-t border-line pt-6">
          {user.suspended
            ? <button type="button" className="btn btn-soft" onClick={async () => { await done(await call('PATCH', `/api/admin/users/${user.id}`, { suspended: false }), t.common.saved); }}><Undo2 size={20} aria-hidden />{t.admin.restore}</button>
            : <ConfirmButton label={t.admin.suspend} question={t.admin.suspendAsk} action={t.admin.suspend} icon={<Ban size={20} aria-hidden />} onYes={async () => { await done(await call('PATCH', `/api/admin/users/${user.id}`, { suspended: true }), t.common.saved); }} />}
          <ConfirmButton label={t.admin.deleteUser} question={t.admin.deleteAsk} action={t.admin.deleteUser} icon={<Trash2 size={20} aria-hidden />} onYes={async () => { if (await done(await call('DELETE', `/api/admin/users/${user.id}`), t.common.removed)) router.push('/admin/users'); }} />
        </div>
      )}
      <p className="mt-6 text-soft">{t.admin.privateNote}</p>
    </Screen>
  );
}

function TeacherPart({ user, educator, documents, done }: { user: AdminUser; educator: Educator | null; documents: DocumentView[]; done: (r: { ok: boolean; code?: string }, message: string) => Promise<boolean> }) {
  const { t, problem } = useApp();
  const form = useForm({ level: educator?.level ?? '', institution: educator?.institution ?? '', subjects: educator?.subjects ?? '', experience: educator?.experience ?? '' });
  const save = async () => {
    const checked = checkEducator(form.values);
    form.setErrors(checked.errors);
    if (!checked.ok) return focusFirstError();
    form.setBusy(true);
    const r = await call('PUT', `/api/admin/users/${user.id}/educator`, form.values);
    form.setBusy(false);
    if (!r.ok) { form.setErrors(r.fields); return problem(r.code); }
    await done(r, t.common.saved);
  };
  return (
    <details open={!!educator} className="panel mt-9 px-4">
      <summary className="cursor-pointer py-4 text-[1.15rem] font-bold">{t.admin.teacherDetails}</summary>
      <Form form={form} onSubmit={save} className="space-y-6 pb-5">
        <SelectField name="level" label={t.educator.level} options={QUALIFICATIONS.map((q) => [q, t.educator.levels[q]])} />
        <TextField name="institution" label={t.educator.institution} max={120} />
        <TextField name="subjects" label={t.educator.subjects} max={200} />
        <TextField name="experience" label={t.educator.experience} optional rows={3} max={500} />
        <Submit className="">{t.common.save}</Submit>
      </Form>
      <div className="border-t border-line py-5">
        <h3 className="text-[1.1rem]">{t.admin.certificates}</h3>
        <p className="mt-1 text-soft">{t.admin.certificatesHint}</p>
        {documents.length > 0 && (
          <ul className="mt-4 grid gap-4 @min-[17rem]:grid-cols-2">
            {documents.map((doc) => (
              <li key={doc.id}>
                <DocumentTile doc={doc} />
                <p className={`mt-1.5 text-[0.92rem] font-semibold ${doc.published ? 'text-good' : 'text-soft'}`}>{doc.published ? t.educator.visible : t.educator.hiddenDoc}</p>
                <div className="flex flex-wrap gap-1">
                  {doc.published && <button type="button" className="btn btn-plain" onClick={async () => { await done(await call('PATCH', `/api/documents/${doc.id}`, { published: false }), t.common.saved); }}><EyeOff size={19} aria-hidden />{t.educator.hide}</button>}
                  <ConfirmButton className="btn btn-plain !text-bad" icon={<Trash2 size={19} aria-hidden />} label={t.common.remove} action={t.common.remove} question={t.educator.removeAsk} onYes={async () => { await done(await call('DELETE', `/api/documents/${doc.id}`), t.common.removed); }} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}

const newPath = (kind: Kind) => (kind === 'blood' ? '/blood/new' : `${basePath(kind)}/${kind}/new`);

export function AddPostLinks({ owner, skipTeach = false }: { owner?: string; skipTeach?: boolean }) {
  const { t } = useApp();
  return (
    <div className="mt-3 flex flex-wrap gap-2.5">
      {KINDS.filter((k) => !(skipTeach && k === 'teach')).map((k) => (
        <Link key={k} data-module={k === 'blood' ? 'blood' : k === 'learn' || k === 'teach' ? 'knowledge' : 'home'} href={`${newPath(k)}${owner ? `?owner=${owner}` : ''}`} className="btn btn-soft"><Plus size={20} aria-hidden />{t.admin.kinds[k]}</Link>
      ))}
    </div>
  );
}

export function PostsAdminView({ posts, more, page }: { posts: Post[]; more: boolean; page: number }) {
  const { t } = useApp();
  return (
    <Screen title={t.admin.posts} back="/admin">
      <details className="panel mb-6 px-4">
        <summary className="cursor-pointer py-3.5 font-semibold text-m">{t.admin.addPost}</summary>
        <div className="pb-4"><AddPostLinks /></div>
      </details>
      <AdminSearch label={t.common.searchFor} name="kind" options={KINDS.map((k) => [k, t.admin.kinds[k]])} />
      <div className="mt-5">{posts.length ? <Feed posts={posts} showKind /> : <Empty title={t.common.noResults} />}</div>
      <Pager page={page} more={more} />
    </Screen>
  );
}
