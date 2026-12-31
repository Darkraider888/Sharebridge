'use client';

import { Bell, BookOpen, Heart, LogOut, Mail, Moon, Phone, ScrollText, ShieldCheck, Smartphone, Sun, Users, Scale } from 'lucide-react';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { call } from '@/lib/api';
import { TEXT_SIZES } from '@/lib/constants';
import { useApp } from './app';
import { useInstalled } from './phone';
import { RowLink, Screen, Section } from './ui';

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; text: React.ReactNode; lang?: string }[]; onChange: (v: T) => void }) {
  return (
    <fieldset className="mt-7 first:mt-0">
      <legend className="mb-2 text-[1.2rem] font-bold">{label}</legend>
      <div className="grid gap-2.5 @min-[15rem]:grid-cols-2">
        {options.map((o) => (
          <label key={o.value} className="tile gap-2" lang={o.lang}>
            <input type="radio" name={label} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />{o.text}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const HELP: [string, ReactNode][] = [
  ['guide', <BookOpen key="g" aria-hidden />], ['safety', <ShieldCheck key="s" aria-hidden />], ['emergency', <Phone key="e" aria-hidden />], ['contact', <Mail key="c" aria-hidden />],
];
const ABOUT: [string, ReactNode][] = [
  ['about', <Heart key="a" aria-hidden />], ['guidelines', <Users key="g" aria-hidden />], ['privacy', <ScrollText key="p" aria-hidden />], ['terms', <Scale key="t" aria-hidden />],
];

export function SettingsView() {
  const { t, prefs, setPrefs, me, toast, problem } = useApp();
  const router = useRouter();
  const installed = useInstalled();
  const signOut = async () => {
    const r = await call('POST', '/api/auth/signout');
    if (!r.ok) return problem(r.code);
    toast(t.auth.signedOut);
    router.push('/');
    router.refresh();
  };
  const rows = (list: [string, ReactNode][]) => (
    <div className="panel divide-y divide-line overflow-hidden">
      {list.map(([key, icon]) => <RowLink key={key} href={`/settings/${key}`} icon={icon} title={t.settings.pages[key][0]} hint={t.settings.pages[key][1]} />)}
    </div>
  );
  return (
    <Screen title={t.settings.title} back="/">
      {/* The names of the languages are always written in their own language. */}
      <Choice label={t.settings.language} value={prefs.lang} onChange={(lang) => setPrefs({ lang })} options={[{ value: 'bn', text: 'বাংলা', lang: 'bn' }, { value: 'en', text: 'English', lang: 'en' }]} />
      <Choice label={t.settings.appearance} value={prefs.theme} onChange={(theme) => setPrefs({ theme })} options={[
        { value: 'light', text: <><Sun size={22} aria-hidden />{t.settings.light}</> }, { value: 'dark', text: <><Moon size={22} aria-hidden />{t.settings.dark}</> },
      ]} />
      <Choice label={t.settings.textSize} value={prefs.text_size} onChange={(text_size) => setPrefs({ text_size })} options={TEXT_SIZES.map((s) => ({ value: s, text: t.settings.sizes[s] }))} />
      <div className="panel mt-8 divide-y divide-line overflow-hidden">
        <RowLink href="/settings/notifications" icon={<Bell aria-hidden />} title={t.settings.notifications} hint={t.settings.notificationsHint} />
        {!installed && <RowLink href="/settings/install" icon={<Smartphone aria-hidden />} title={t.settings.install} hint={t.settings.installHint} />}
      </div>
      <Section title={t.settings.help}>{rows(HELP)}</Section>
      <Section title={t.settings.about}>{rows(ABOUT)}</Section>
      {me && <button type="button" onClick={signOut} className="btn btn-soft mt-8 w-full"><LogOut size={22} aria-hidden />{t.auth.signOut}</button>}
    </Screen>
  );
}
