'use client';

import { Eye, ImagePlus, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useRef, useState, type ReactNode } from 'react';
import { call } from '@/lib/api';
import {
  BLOOD_GROUPS, CONDITIONS, DELIVERY, EDU_CATEGORIES, EDU_SUBJECTS, GROUP_SIZES, ITEM_CATEGORIES, LEVELS, MODES, PHOTO_LIMIT,
  URGENCIES, postPath, showGroup, type EduCategory, type Kind,
} from '@/lib/constants';
import { toInputParts } from '@/lib/format';
import { openPicture, toJpeg } from '@/lib/image-client';
import type { Post, PostRef } from '@/lib/types';
import { checkBlood, checkGive, checkLearn, checkNeed, checkTeach } from '@/lib/validation';
import { useApp } from './app';
import { refTitle } from './cards';
import { CheckRow, focusFirstError, Form, GuardianPin, PlaceFields, SelectField, Stepper, Submit, TextField, Tiles, useField, useForm, type FormState } from './form';
import { BloodFacts } from './post-view';
import { Notice } from './ui';

/** Saves a new or edited post and opens it. The form keeps everything if something goes wrong. */
function useSave(kind: Kind, post: Post | null, form: FormState, owner?: string) {
  const { toast, problem, t } = useApp();
  const router = useRouter();
  return async (extra: Record<string, unknown> = {}) => {
    form.setBusy(true);
    const body = { kind, ...form.values, ...extra, owner };
    const r = post ? await call<{ id: string }>('PUT', `/api/posts/${post.id}`, body) : await call<{ id: string }>('POST', '/api/posts', body);
    if (!r.ok) {
      form.setBusy(false);
      form.setErrors(r.fields);
      if (r.code === 'validation') focusFirstError();
      problem(r.code);
      return r.code;
    }
    if (post) toast(t.common.saved);
    router.push(postPath(kind, r.data.id) + (post ? '' : '?new=1'));
    router.refresh();
    return 'ok';
  };
}

/** Keeps forms short: details that are nice to have stay folded until someone wants them. */
function More({ open, children }: { open: boolean; children: ReactNode }) {
  const { t } = useApp();
  return (
    <details open={open} className="panel px-4">
      <summary className="cursor-pointer py-3.5 font-semibold text-m">{t.common.moreDetails}</summary>
      <div className="space-y-6 pb-5 pt-1">{children}</div>
    </details>
  );
}

const placeOf = (post: Post | null, home: { district: string; area: string }) => ({ district: post?.district ?? home.district, area: post?.area ?? home.area });

export function BloodForm({ post, home, owner }: { owner?: string; post: Post | null; home: { district: string } }) {
  const { t, me } = useApp();
  const b = post?.blood;
  const when = b ? toInputParts(b.needed_at) : { date: '', time: '' };
  const form = useForm({
    blood_group: b?.blood_group ?? '', units: String(b?.units ?? 1), hospital: b?.hospital ?? '', ...placeOf(post, { ...home, area: '' }),
    needed_date: when.date, needed_time: when.time, urgency: b?.urgency ?? '', reason: b?.reason ?? '',
    // These start empty on purpose. A number from the person's profile is never filled in for them.
    contact_name: b?.contact_name ?? '', phone: b?.phone ?? '', whatsapp: b?.whatsapp ?? '', extra: b?.extra ?? '', consent: !!post, pin: '',
  });
  const guessed = useRef(false);
  const save = useSave('blood', post, form, owner);
  const [preview, setPreview] = useState<ReturnType<typeof checkBlood>['value'] | null>(null);
  const check = () => {
    const r = checkBlood(form.values);
    form.setErrors(r.errors);
    if (!r.ok) return focusFirstError();
    setPreview(r.value);
    window.scrollTo({ top: 0 });
  };
  const publish = async () => {
    // For example, the chosen time may have passed while the preview was open. Go back to the form to fix it.
    if ((await save()) === 'validation') { setPreview(null); focusFirstError(); }
  };

  if (preview) {
    return (
      <Form form={form} onSubmit={publish}>
        <div>
          <h2 className="text-[1.3rem]">{t.form.previewTitle}</h2>
          <p className="text-soft">{t.form.previewHint}</p>
        </div>
        <div className="panel px-4 py-2">
          <BloodFacts blood={{ ...preview, needed_at: preview.needed_at.toISOString() }} district={preview.district} area={preview.area} showContact />
        </div>
        {!preview.phone && !preview.whatsapp && <Notice>{t.blood.noNumbers}</Notice>}
        {me?.isChild && <GuardianPin />}
        <div className="grid gap-3 sm:grid-cols-2">
          <button type="button" className="btn btn-soft" onClick={() => setPreview(null)}>{t.form.changeSomething}</button>
          <Submit className="">{post ? t.form.saveChanges : t.form.publish}</Submit>
        </div>
      </Form>
    );
  }
  return (
    <Form form={form} onSubmit={check}>
      <Tiles name="blood_group" label={t.blood.group} columns={4} options={BLOOD_GROUPS.map((g) => [g, showGroup(g)])} />
      <Stepper name="units" label={t.blood.units} min={1} max={20} />
      <TextField name="hospital" label={t.blood.hospital} max={120} />
      <PlaceFields districtLabel={t.blood.hospitalPlace} />
      <Tiles name="urgency" label={t.blood.urgencyLabel} columns={3} options={URGENCIES.map((u) => [u, t.blood.urgency[u]])} onPick={(u) => {
        // In a hurry, one tap is enough: a sensible time is filled in, and can still be changed.
        if (u === 'planned' || (form.text('needed_date') && !guessed.current)) return;
        const at = toInputParts(new Date(Date.now() + (u === 'now' ? 6 : 24) * 3600_000));
        guessed.current = true;
        form.set('needed_date', at.date);
        form.set('needed_time', at.time);
      }} />
      <fieldset onChange={() => { guessed.current = false; }}>
        <legend className="mb-1.5 font-semibold">{t.blood.neededBy} <span className="font-normal text-soft">({t.blood.timeNote})</span></legend>
        <div className="grid gap-5 @min-[20rem]:grid-cols-2">
          <TextField name="needed_date" label={t.blood.date} type="date" />
          <TextField name="needed_time" label={t.blood.time} type="time" />
        </div>
      </fieldset>
      <TextField name="reason" label={t.blood.reason} hint={t.blood.reasonHint} optional max={160} />
      <fieldset className="panel space-y-5 p-4">
        <legend className="px-1.5 font-semibold">{t.blood.contactTitle}</legend>
        <TextField name="contact_name" label={t.blood.contactName} optional max={60} />
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField name="phone" label={t.blood.phone} optional inputMode="tel" max={24} />
          <TextField name="whatsapp" label={t.blood.whatsapp} optional inputMode="tel" max={24} />
        </div>
        <p>{t.blood.contactNote}</p>
        <p className="text-soft">{t.blood.contactPermission}</p>
      </fieldset>
      <More open={!!b?.extra}><TextField name="extra" label={t.blood.extra} optional rows={3} max={400} /></More>
      <CheckRow name="consent" label={t.blood.consent} />
      <Submit><Eye size={22} aria-hidden />{t.form.preview}</Submit>
    </Form>
  );
}

function SubjectFields({ form, kind }: { form: FormState; kind: 'learn' | 'teach' }) {
  const { t } = useApp();
  const category = form.text('category') as EduCategory | '';
  const subjects = category ? EDU_SUBJECTS[category] : [];
  const custom = category === 'other' || form.text('subject') === 'custom';
  return (
    <>
      <Tiles name="category" label={kind === 'learn' ? t.edu.categoryLearn : t.edu.categoryTeach} options={EDU_CATEGORIES.map((c) => [c, t.edu.categories[c]])} />
      {subjects.length > 0 && <SelectField name="subject" label={t.edu.subject} options={[...subjects.map((s): [string, string] => [s, t.edu.subjects[s]]), ['custom', t.edu.custom]]} />}
      {custom && <TextField name="custom_subject" label={t.edu.customSubject} max={80} />}
    </>
  );
}

export function EduForm({ kind, post, home, owner }: { owner?: string; kind: 'learn' | 'teach'; post: Post | null; home: { district: string; area: string } }) {
  const { t, me } = useApp();
  const e = post?.edu;
  const learn = kind === 'learn';
  const form = useForm({
    category: e?.category ?? '', subject: e?.subject ?? '', custom_subject: e?.custom_subject ?? '', level: e?.level ?? '', ...placeOf(post, home),
    mode: e?.mode ?? '', group_size: e?.group_size ?? 'any', learners: String(e?.learners || 1), schedule: e?.schedule ?? '', materials: e?.materials ?? '', extra: e?.extra ?? '',
    involves_children: e?.involves_children ?? false, guardian_confirmed: e?.involves_children ?? false, free_confirmed: !!post, pin: '',
  });
  const save = useSave(kind, post, form, owner);
  const submit = () => {
    const values = { ...form.values, ...(me?.isChild ? { involves_children: true, guardian_confirmed: true } : {}) };
    const r = learn ? checkLearn(values) : checkTeach(values);
    form.setErrors(r.errors);
    if (!r.ok) return focusFirstError();
    void save();
  };
  return (
    <Form form={form} onSubmit={submit}>
      <SubjectFields form={form} kind={kind} />
      <Tiles name="level" label={learn ? t.edu.levelLearn : t.edu.levelTeach} options={LEVELS.map((l) => [l, t.edu.levels[l]])} />
      <PlaceFields />
      <Tiles name="mode" label={t.edu.mode} columns={3} options={MODES.map((m) => [m, t.edu.modes[m]])} />
      {learn && <Stepper name="learners" label={t.edu.learners} min={1} max={500} />}
      <TextField name="schedule" label={learn ? t.edu.scheduleLearn : t.edu.scheduleTeach} hint={t.edu.scheduleExample} max={160} />
      <More open={!!(e?.materials || e?.extra)}>
        <Tiles name="group_size" label={t.edu.group} options={GROUP_SIZES.map((g) => [g, t.edu.groups[g]])} />
        <TextField name="materials" label={t.edu.materials} hint={t.edu.materialsExample} optional max={200} />
        <TextField name="extra" label={t.edu.extra} optional rows={4} max={600} />
      </More>
      {learn && !me?.isChild && (
        <CheckRow name="involves_children" label={t.edu.children}>
          {form.on('involves_children') && <CheckRow name="guardian_confirmed" label={t.edu.guardianConfirm} />}
        </CheckRow>
      )}
      {!learn && <CheckRow name="free_confirmed" label={t.edu.freeConfirm} />}
      {learn && <p className="text-soft">{t.edu.allFree}</p>}
      <GuardianPin />
      <Submit>{post ? t.form.saveChanges : t.form.publish}</Submit>
    </Form>
  );
}

function PhotoField() {
  const { t, say, problem } = useApp();
  const { form } = useField('photos');
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const photos = form.values.photos as string[];
  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    const added: string[] = [];
    for (const file of Array.from(files).slice(0, PHOTO_LIMIT - photos.length)) {
      let blob: Blob;
      try { blob = await toJpeg(await openPicture(file, 1400)); } catch { problem('file_unreadable'); continue; }
      const data = new FormData();
      data.set('purpose', 'item');
      data.set('file', blob, 'photo.jpg');
      const r = await call<{ id: string }>('POST', '/api/files', data);
      if (r.ok) added.push(r.data.id); else problem(r.code);
    }
    form.set('photos', [...photos, ...added]);
    setBusy(false);
    if (input.current) input.current.value = '';
  };
  return (
    <fieldset>
      <legend className="mb-1.5 font-semibold">{t.item.photos} <span className="font-normal text-soft">({t.common.optional})</span></legend>
      <div className="flex flex-wrap gap-3">
        {photos.map((id, i) => (
          <div key={id} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/files/${id}`} alt={say(t.item.photoOf, { name: form.text('name') || t.item.photos, n: i + 1 })} className="size-28 rounded-xl object-cover" />
            <button type="button" className="absolute -right-2 -top-2 grid size-10 place-items-center rounded-full border-2 border-surface bg-ink text-surface" aria-label={t.item.removePhoto} onClick={() => form.set('photos', photos.filter((p) => p !== id))}><X size={20} aria-hidden /></button>
          </div>
        ))}
        {photos.length < PHOTO_LIMIT && (
          <button type="button" disabled={busy} className="grid size-28 place-items-center content-center gap-1 rounded-xl border-2 border-dashed border-field px-2 text-center text-[0.92rem] font-semibold text-m" onClick={() => input.current?.click()}>
            <ImagePlus size={28} aria-hidden />{busy ? t.common.loading : t.item.addPhoto}
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => void add(e.target.files)} data-testid="photo-input" />
      <p className="mt-1.5 text-[0.95rem] text-soft">{say(t.item.photosHint, { n: PHOTO_LIMIT })}</p>
    </fieldset>
  );
}

export function ItemForm({ kind, post, home, linked, materials, owner }: { owner?: string; kind: 'need' | 'give'; post: Post | null; home: { district: string; area: string }; linked?: PostRef | null; materials?: string }) {
  const { t } = useApp();
  const i = post?.item;
  const give = kind === 'give';
  const form = useForm({
    name: i?.name ?? '', category: i?.category ?? (linked ? 'education' : ''), quantity: String(i?.quantity ?? 1), condition: i?.condition ?? '', delivery: i?.delivery ?? '',
    description: i?.description ?? materials ?? '', ...placeOf(post, home), photos: i?.photos ?? [], item_confirmed: !!post, pin: '',
  });
  const save = useSave(kind, post, form, owner);
  const submit = () => {
    const r = give ? checkGive(form.values) : checkNeed(form.values);
    form.setErrors(r.errors);
    if (!r.ok) return focusFirstError();
    void save(linked ? { linked_post_id: linked.id } : {});
  };
  return (
    <Form form={form} onSubmit={submit}>
      {linked && <Notice tone="module">{t.item.forClass}: <strong>{refTitle(linked, t)}</strong></Notice>}
      <TextField name="name" label={t.item.name} hint={t.item.nameExample} max={80} />
      <SelectField name="category" label={t.item.category} options={ITEM_CATEGORIES.map((c) => [c, t.item.categories[c]])} />
      {give && <PhotoField />}
      <Stepper name="quantity" label={t.item.quantity} min={1} max={1000} />
      {give && <Tiles name="condition" label={t.item.condition} options={CONDITIONS.map((c) => [c, t.item.conditions[c]])} />}
      <TextField name="description" label={give ? t.item.description : t.item.explanation} hint={give ? t.item.descriptionHint : t.item.explanationHint} optional={!give} rows={3} max={600} />
      <PlaceFields />
      {give && <Tiles name="delivery" label={t.item.delivery} columns={3} options={DELIVERY.map((d) => [d, t.item.deliveries[d]])} />}
      {give && <CheckRow name="item_confirmed" label={t.item.confirm} />}
      <p className="text-soft">{t.item.rules}</p>
      <GuardianPin />
      <Submit>{post ? t.form.saveChanges : t.form.publish}</Submit>
    </Form>
  );
}

