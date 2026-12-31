'use client';

import { Baby, BookOpen, Building2, Droplet, Gift, GraduationCap, HeartPulse, User, Users, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { call } from '@/lib/api';
import { ACCOUNT_TYPES, ORG_TYPES, type Lang, type TextSize, type Theme } from '@/lib/constants';
import { digits } from '@/lib/format';
import type { DemoAccount } from '@/lib/types';
import { checkSignup } from '@/lib/validation';
import { useApp } from './app';
import { CheckRow, focusFirstError, Form, PlaceFields, SelectField, Submit, TextField, Tiles, useForm } from './form';
import { Screen } from './ui';

const DEMO_ICONS: Record<string, LucideIcon> = { seeker: Droplet, donor: HeartPulse, teacher: GraduationCap, learner: BookOpen, guardian: Users, giver: Gift, organization: Building2, child: Baby };

export function SignInView({ next, demo }: { next: string; demo: DemoAccount[] }) {
  const { t, lang, toast, problem, say, setPrefs } = useApp();
  const [chosen, setChosen] = useState<DemoAccount | null>(null);
  const button = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const form = useForm({ login: '', password: '' });
  const fillIn = (a: DemoAccount) => {
    form.set('login', a.login);
    form.set('password', a.password);
    setChosen(a);
    button.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    button.current?.querySelector('button')?.focus({ preventScroll: true });
  };
  const submit = async () => {
    const missing = { ...(form.text('login').trim() ? {} : { login: 'required' as const }), ...(form.text('password') ? {} : { password: 'required' as const }) };
    form.setErrors(missing);
    if (Object.keys(missing).length) return focusFirstError();
    form.setBusy(true);
    const r = await call<{ name: string; prefs: { lang: Lang; theme: Theme; text_size: TextSize } }>('POST', '/api/auth/signin', form.values);
    if (!r.ok) { form.setBusy(false); return problem(r.code); }
    setPrefs(r.data.prefs, false);
    toast(say(t.auth.welcome, { name: r.data.name }));
    router.replace(next);
    router.refresh();
  };
  return (
    <Screen title={t.auth.signIn} back={next === '/profile' ? '/' : next}>
      <div className={demo.length ? 'grid gap-10 @min-[38rem]:grid-cols-2' : ''}>
      <div>
      <Form form={form} onSubmit={submit}>
        <TextField name="login" label={t.auth.login} autoComplete="username" max={160} />
        {/* The key makes the field start hidden again each time an account is chosen. The eye button shows it. */}
        <TextField key={chosen?.login ?? 'own'} name="password" label={t.auth.password} type="password" autoComplete="current-password" max={200} />
        <p role="status" className="font-semibold text-good empty:hidden">{chosen && form.text('login') === chosen.login ? say(t.demo.filled, { name: chosen.name }) : ''}</p>
        <div ref={button}><Submit>{t.auth.signIn}</Submit></div>
      </Form>
      <p className="mt-6">{t.auth.noAccount} <Link className="link" href={`/signup?next=${encodeURIComponent(next)}`}>{t.auth.signUp}</Link></p>
      <p className="mt-2"><Link className="link" href="/forgot">{t.auth.forgot}</Link></p>
      </div>
      {demo.length > 0 && (
        <section aria-labelledby="demo-title">
          <h2 id="demo-title" className="text-[1.2rem]">{t.demo.title}</h2>
          <p className="mt-1 text-soft">{t.demo.hint}</p>
          <ul className="mt-4 space-y-2.5">
            {demo.map((a) => {
              const Icon = DEMO_ICONS[a.role] ?? User;
              return (
                <li key={a.login}>
                  <button type="button" aria-pressed={chosen?.login === a.login} onClick={() => fillIn(a)} className={`flex w-full items-center gap-3 rounded-xl border-2 px-3.5 py-2.5 text-left hover:bg-m-tint ${chosen?.login === a.login ? 'border-m bg-m-tint' : 'border-line bg-surface'}`}>
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-m-tint text-m"><Icon size={22} aria-hidden /></span>
                    <span className="min-w-0"><span className="block font-semibold">{t.demo.roles[a.role]}</span><span className="block text-[0.92rem] text-soft">{a.name}{a.pin && `, ${say(t.demo.pin, { pin: digits(a.pin, lang) })}`}</span></span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      </div>
    </Screen>
  );
}

export function SignUpView({ next }: { next: string }) {
  const { t, toast, problem, say } = useApp();
  const router = useRouter();
  const form = useForm({ account_type: 'individual', name: '', login: '', password: '', district: '', area: '', org_type: '', guardian_name: '', pin: '', guardian_confirmed: false, agree: false });
  const type = form.text('account_type');
  const submit = async () => {
    const checked = checkSignup(form.values);
    form.setErrors(checked.errors);
    if (!checked.ok) return focusFirstError();
    form.setBusy(true);
    const r = await call<{ name: string }>('POST', '/api/auth/signup', form.values);
    if (!r.ok) {
      form.setBusy(false);
      form.setErrors(r.code === 'login_taken' ? { login: 'login_invalid' } : r.fields);
      return problem(r.code);
    }
    toast(say(t.auth.welcome, { name: r.data.name }));
    router.replace(next);
    router.refresh();
  };
  return (
    <Screen title={t.auth.signUp} back={`/signin?next=${encodeURIComponent(next)}`}>
      <Form form={form} onSubmit={submit}>
        <Tiles name="account_type" label={t.auth.who} options={ACCOUNT_TYPES.map((a) => [a, t.auth.whoOptions[a]])} />
        <TextField name="name" label={type === 'organization' ? t.profile.orgName : t.profile.name} autoComplete="name" max={60} />
        {type === 'organization' && <SelectField name="org_type" label={t.auth.orgType} options={ORG_TYPES.map((o) => [o, t.people.orgTypes[o]])} />}
        <TextField name="login" label={t.auth.login} hint={t.auth.loginHint} autoComplete="username" max={160} />
        <TextField name="password" label={t.auth.password} hint={t.auth.passwordHint} type="password" autoComplete="new-password" max={200} />
        <PlaceFields />
        {type === 'child' && (
          <fieldset className="panel space-y-5 p-4">
            <legend className="px-1.5 font-semibold">{t.auth.guardianSection}</legend>
            <p>{t.auth.guardianExplain}</p>
            <TextField name="guardian_name" label={t.auth.guardianName} max={60} />
            <TextField name="pin" label={t.auth.pin} hint={t.auth.pinHint} type="password" inputMode="numeric" autoComplete="off" max={8} />
            <CheckRow name="guardian_confirmed" label={t.auth.guardianConfirm} />
          </fieldset>
        )}
        <CheckRow name="agree" label={t.auth.agree}>
          <p className="flex flex-wrap gap-x-5 gap-y-1"><Link className="link" target="_blank" href="/settings/terms">{t.auth.readTerms}</Link><Link className="link" target="_blank" href="/settings/guidelines">{t.auth.readRules}</Link><Link className="link" target="_blank" href="/settings/privacy">{t.auth.readPrivacy}</Link></p>
        </CheckRow>
        <Submit>{t.auth.signUp}</Submit>
      </Form>
      <p className="mt-6">{t.auth.haveAccount} <Link className="link" href={`/signin?next=${encodeURIComponent(next)}`}>{t.auth.signIn}</Link></p>
    </Screen>
  );
}
