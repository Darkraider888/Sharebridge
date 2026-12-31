'use client';

import { Bell, BellOff, BellRing } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { call } from '@/lib/api';
import { BLOOD_GROUPS, showGroup } from '@/lib/constants';
import type { NotificationPrefs } from '@/lib/types';
import { useApp } from './app';
import { CheckRow, Form, SelectField, Submit, useDistrictOptions, useForm } from './form';
import { makeSubscription, readPushState, type PushState } from './phone';
import { Notice, Screen, Section } from './ui';

export function usePush(pushKey: string) {
  const { t, toast, problem } = useApp();
  const [state, setState] = useState<PushState>('loading');
  useEffect(() => { void readPushState().then(setState); }, []);
  const turnOn = async () => {
    const before = state;
    setState('loading');
    try {
      const sub = await makeSubscription(pushKey);
      if (!sub) return setState(await readPushState());
      const r = await call('POST', '/api/notifications', sub.toJSON());
      if (!r.ok) { await sub.unsubscribe(); setState(before); return problem(r.code); }
      setState('on');
      toast(t.notify.turnedOn);
    } catch {
      setState(before);
      problem('push_unsupported');
    }
  };
  const turnOff = async () => {
    const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
    if (sub) { await call('DELETE', '/api/notifications', { endpoint: sub.endpoint }); await sub.unsubscribe(); }
    setState('off');
    toast(t.notify.turnedOff);
  };
  return { state, turnOn, turnOff };
}

export function NotificationsView({ prefs, pushKey }: { prefs: NotificationPrefs | null; pushKey: string }) {
  const { t } = useApp();
  return (
    <Screen title={t.notify.title} subtitle={t.notify.intro} back="/settings" icon={<Bell size={28} aria-hidden />}>
      {prefs ? <Controls prefs={prefs} pushKey={pushKey} /> : (
        <>
          <p>{t.notify.signIn}</p>
          <Link href="/signin?next=/settings/notifications" className="btn btn-main mt-5">{t.auth.signIn}</Link>
        </>
      )}
    </Screen>
  );
}

function Controls({ prefs, pushKey }: { prefs: NotificationPrefs; pushKey: string }) {
  const { t, me, toast, problem } = useApp();
  const { state, turnOn, turnOff } = usePush(pushKey);
  const districts = useDistrictOptions();
  const form = useForm({ replies: prefs.replies, blood_alerts: prefs.blood_alerts, blood_district: prefs.blood_district, blood_group: prefs.blood_group });
  const save = async () => {
    form.setBusy(true);
    const r = await call('PUT', '/api/notifications', form.values);
    form.setBusy(false);
    if (!r.ok) return problem(r.code);
    toast(t.common.saved);
  };
  return (
    <>
      {state === 'on' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-good-tint px-4 py-3 font-semibold text-good">
          <span className="flex items-center gap-2"><BellRing aria-hidden />{t.notify.on}</span>
          <button type="button" className="underline underline-offset-4" onClick={turnOff}>{t.notify.turnOff}</button>
        </div>
      )}
      {(state === 'off' || state === 'loading') && <button type="button" className="btn btn-main w-full" disabled={state === 'loading'} onClick={turnOn}><Bell size={24} aria-hidden />{state === 'loading' ? t.common.loading : t.notify.turnOn}</button>}
      {state === 'denied' && <Notice tone="bad" icon={<BellOff aria-hidden />}>{t.notify.denied}</Notice>}
      {state === 'unsupported' && <Notice icon={<BellOff aria-hidden />}>{t.notify.unsupported}</Notice>}
      {state === 'iphone' && <Notice icon={<Bell aria-hidden />}>{t.notify.iphone} <Link href="/settings/install" className="link">{t.settings.install}</Link></Notice>}

      <Section title={t.notify.what}>
        <Form form={form} onSubmit={save} className="space-y-4">
          <CheckRow name="replies" label={t.notify.replies} />
          {!me?.isChild && (
            <CheckRow name="blood_alerts" label={t.notify.blood}>
              <p className="text-soft">{t.notify.bloodHint}</p>
              {form.on('blood_alerts') && (
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <SelectField name="blood_district" label={t.form.district} options={districts} />
                  <SelectField name="blood_group" label={t.notify.group} optional placeholder={t.notify.anyGroup} options={BLOOD_GROUPS.map((g) => [g, showGroup(g)])} />
                </div>
              )}
            </CheckRow>
          )}
          <Submit>{t.common.save}</Submit>
        </Form>
      </Section>
    </>
  );
}
