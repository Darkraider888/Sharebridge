'use client';

import { KeyRound } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { call } from '@/lib/api';
import { useApp } from './app';
import { focusFirstError, Form, PlaceFields, Submit, TextField, useForm } from './form';
import { Notice, Screen, Section } from './ui';

export function ForgotView() {
  const { t, problem } = useApp();
  const form = useForm({ login: '' });
  const [sent, setSent] = useState<'email' | 'team' | null>(null);
  const send = async () => {
    form.setBusy(true);
    const r = await call<{ by: 'email' | 'team' }>('POST', '/api/auth/forgot', form.values);
    form.setBusy(false);
    if (!r.ok) { form.setErrors(r.fields); return problem(r.code); }
    setSent(r.data.by);
  };
  return (
    <Screen title={t.recovery.title} back="/signin" icon={<KeyRound size={28} aria-hidden />}>
      {sent ? <Notice tone="good">{sent === 'email' ? t.recovery.byEmail : t.recovery.byTeam}</Notice> : (
        <Form form={form} onSubmit={send}>
          <p>{t.recovery.intro}</p>
          <TextField name="login" label={t.auth.login} autoComplete="username" max={160} />
          <Submit>{t.recovery.send}</Submit>
        </Form>
      )}
      <p className="mt-6 text-soft">{t.recovery.never}</p>
    </Screen>
  );
}

export function ResetView({ token }: { token: string | null }) {
  const { t, toast, problem } = useApp();
  const router = useRouter();
  const form = useForm({ password: '' });
  const save = async () => {
    form.setBusy(true);
    const r = await call('POST', '/api/auth/reset', { token, password: form.text('password') });
    if (!r.ok) { form.setBusy(false); form.setErrors(r.fields); return problem(r.code); }
    toast(t.profile.passwordChanged);
    router.replace('/profile');
    router.refresh();
  };
  return (
    <Screen title={t.recovery.newTitle} back="/" icon={<KeyRound size={28} aria-hidden />}>
      {token ? (
        <Form form={form} onSubmit={save}>
          <TextField name="password" label={t.profile.newPassword} hint={t.auth.passwordHint} type="password" autoComplete="new-password" max={200} />
          <Submit>{t.recovery.save}</Submit>
        </Form>
      ) : (
        <>
          <Notice tone="bad">{t.recovery.expired}</Notice>
          <Link href="/forgot" className="btn btn-main mt-5">{t.recovery.askAgain}</Link>
        </>
      )}
    </Screen>
  );
}

export function SiteFields() {
  const { t } = useApp();
  return (
    <>
      <TextField name="operator" label={t.admin.operator} hint={t.admin.operatorHint} max={100} />
      <TextField name="about" label={t.admin.operatorAbout} optional rows={3} max={600} />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField name="email" label={t.admin.email} hint={t.admin.publicHint} optional inputMode="email" max={160} />
        <TextField name="phone" label={t.admin.phone} hint={t.admin.publicHint} optional inputMode="tel" max={24} />
      </div>
    </>
  );
}

export function SetupView({ code }: { code: string }) {
  const { t, toast, problem } = useApp();
  const router = useRouter();
  const form = useForm({ name: '', login: '', password: '', district: '', area: '', operator: '', about: '', email: '', phone: '' });
  const start = async () => {
    form.setBusy(true);
    const r = await call('POST', '/api/setup', { ...form.values, code });
    if (!r.ok) {
      form.setBusy(false);
      form.setErrors(r.fields);
      if (r.code === 'validation') focusFirstError();
      return problem(r.code);
    }
    toast(t.setup.ready);
    router.replace('/admin');
    router.refresh();
  };
  return (
    <Screen title={t.setup.title} subtitle={t.setup.intro} back="/">
      <Form form={form} onSubmit={start}>
        <h2 className="text-[1.25rem]">{t.setup.account}</h2>
        <TextField name="name" label={t.contact.name} autoComplete="name" max={60} />
        <TextField name="login" label={t.auth.login} hint={t.auth.loginHint} autoComplete="username" max={160} />
        <TextField name="password" label={t.auth.password} hint={t.auth.passwordHint} type="password" autoComplete="new-password" max={200} />
        <PlaceFields />
        <Section title={t.admin.site}><div className="space-y-7"><SiteFields /></div></Section>
        <Submit>{t.setup.start}</Submit>
      </Form>
    </Screen>
  );
}
