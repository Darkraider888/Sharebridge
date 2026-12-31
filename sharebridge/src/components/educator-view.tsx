'use client';

import { EyeOff, Eye, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { call } from '@/lib/api';
import { DOC_TYPES, QUALIFICATIONS, type DocCategory } from '@/lib/constants';
import { burnBoxes, openPicture, toJpeg, type Box } from '@/lib/image-client';
import type { DocumentView, Educator } from '@/lib/types';
import { checkEducator, type FieldErrors } from '@/lib/validation';
import { ConfirmButton } from './actions';
import { useApp } from './app';
import { CheckRow, focusFirstError, Form, SelectField, Submit, TextField, Tiles, useForm } from './form';
import { DocumentTile } from './profile-views';
import { Notice, Screen, Section, Sheet } from './ui';

export function EducatorView({ educator, documents, fromOffer }: { educator: Educator | null; documents: DocumentView[]; fromOffer: boolean }) {
  const { t, toast, problem } = useApp();
  const router = useRouter();
  const form = useForm({ level: educator?.level ?? '', institution: educator?.institution ?? '', subjects: educator?.subjects ?? '', experience: educator?.experience ?? '' });
  const [adding, setAdding] = useState<DocCategory | null>(null);
  const save = async () => {
    const checked = checkEducator(form.values);
    form.setErrors(checked.errors);
    if (!checked.ok) return focusFirstError();
    form.setBusy(true);
    const r = await call('PUT', '/api/educator', form.values);
    form.setBusy(false);
    if (!r.ok) { form.setErrors(r.fields); return problem(r.code); }
    toast(t.common.saved);
    router.refresh();
  };
  const academic = documents.filter((d) => d.category === 'academic');
  const others = documents.filter((d) => d.category !== 'academic');
  const publishedAcademic = academic.filter((d) => d.published);
  const ready = !!educator && publishedAcademic.length > 0;

  const list = (docs: DocumentView[]) => docs.length === 0 ? <p className="text-soft">{t.educator.none}</p> : (
    <ul className="grid gap-4 @min-[17rem]:grid-cols-2">
      {docs.map((d) => <Managed key={d.id} doc={d} isLast={d.category === 'academic' && d.published && publishedAcademic.length === 1} />)}
    </ul>
  );

  return (
    <Screen module="knowledge" title={t.educator.title} back={fromOffer ? '/knowledge/teach' : '/profile'}>
      <Section title={t.educator.step1} className="!mt-0">
        <Form form={form} onSubmit={save} className="space-y-6">
          <Tiles name="level" label={t.educator.level} options={QUALIFICATIONS.map((q) => [q, t.educator.levels[q]])} />
          <TextField name="institution" label={t.educator.institution} max={120} />
          <TextField name="subjects" label={t.educator.subjects} hint={t.educator.subjectsExample} max={200} />
          <TextField name="experience" label={t.educator.experience} hint={t.educator.experienceHint} optional rows={3} max={500} />
          <Submit className="">{t.common.save}</Submit>
        </Form>
      </Section>
      <Section title={`${t.educator.step2} (${t.educator.required})`} hint={t.educator.academicHint}>
        {list(academic)}
        <button type="button" className="btn btn-main mt-4" onClick={() => setAdding('academic')}><Plus size={22} aria-hidden />{t.educator.addAcademic}</button>
      </Section>
      <Section title={`${t.educator.step3} (${t.common.optional})`} hint={t.educator.skillHint}>
        {list(others)}
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" className="btn btn-soft" onClick={() => setAdding('skill')}><Plus size={22} aria-hidden />{t.educator.addSkill}</button>
          <button type="button" className="btn btn-soft" onClick={() => setAdding('work')}><Plus size={22} aria-hidden />{t.educator.addWork}</button>
        </div>
      </Section>
      <div className="mt-9 space-y-4">
        <Notice>{t.people.certificateNote}</Notice>
        {ready ? <Link href="/knowledge/teach/new" className="btn btn-main w-full">{t.educator.continueOffer}</Link>
          : !educator && publishedAcademic.length > 0 && <Notice tone="bad">{t.educator.saveFirst}</Notice>}
      </div>
      <Sheet open={!!adding} onClose={() => setAdding(null)} title={adding === 'academic' ? t.educator.addAcademic : adding === 'skill' ? t.educator.addSkill : t.educator.addWork}>
        {adding && <AddDocument category={adding} onDone={() => { setAdding(null); router.refresh(); }} />}
      </Sheet>
    </Screen>
  );
}

function Managed({ doc, isLast }: { doc: DocumentView; isLast: boolean }) {
  const { t, toast, problem } = useApp();
  const router = useRouter();
  const act = async (method: 'PATCH' | 'DELETE', body: unknown, done: string) => {
    const r = await call(method, `/api/documents/${doc.id}`, body);
    if (!r.ok) return problem(r.code);
    toast(done);
    router.refresh();
  };
  return (
    <li>
      <DocumentTile doc={doc} />
      <p className={`mt-1.5 text-[0.92rem] font-semibold ${doc.published ? 'text-good' : 'text-soft'}`}>{doc.published ? t.educator.visible : t.educator.hiddenDoc}</p>
      <div className="mt-1 flex flex-wrap gap-1">
        {doc.published && isLast
          ? <ConfirmButton className="btn btn-plain" icon={<EyeOff size={19} aria-hidden />} label={t.educator.hide} action={t.educator.hide} question={t.educator.lastWarning} onYes={() => act('PATCH', { published: false }, t.common.saved)} />
          : <button type="button" className="btn btn-plain" onClick={() => act('PATCH', { published: !doc.published }, t.common.saved)}>{doc.published ? <EyeOff size={19} aria-hidden /> : <Eye size={19} aria-hidden />}{doc.published ? t.educator.hide : t.educator.unhide}</button>}
        <ConfirmButton className="btn btn-plain !text-bad" icon={<Trash2 size={19} aria-hidden />} label={t.common.remove} action={t.common.remove} question={isLast ? `${t.educator.removeAsk} ${t.educator.lastWarning}` : t.educator.removeAsk} onYes={() => act('DELETE', undefined, t.common.removed)} />
      </div>
    </li>
  );
}

/** Choose a photo, cover private details, then agree to publish. The original photo is never uploaded. */
function AddDocument({ category, onDone }: { category: DocCategory; onDone: () => void }) {
  const { t, toast, problem } = useApp();
  const input = useRef<HTMLInputElement>(null);
  const [picture, setPicture] = useState<HTMLCanvasElement | null>(null);
  const [boxes, setBoxes] = useState<Box[]>([]);
  const form = useForm({ doc_type: category === 'work' ? 'sample' : '', title: '', covered: false, consent: false });

  const pick = async (file?: File) => {
    if (!file) return;
    try { setPicture(await openPicture(file)); setBoxes([]); form.set('covered', false); } catch { problem('file_unreadable'); }
  };
  const publish = async () => {
    const errors: FieldErrors = {};
    if (!form.text('doc_type')) errors.doc_type = 'choose_one';
    if (!form.text('title').trim()) errors.title = 'required';
    if (!form.on('covered')) errors.covered = 'consent_required';
    if (!form.on('consent')) errors.consent = 'consent_required';
    form.setErrors(errors);
    if (!picture || Object.keys(errors).length) return focusFirstError();
    form.setBusy(true);
    const data = new FormData();
    data.set('category', category);
    data.set('doc_type', form.text('doc_type'));
    data.set('title', form.text('title'));
    data.set('covered', 'yes');
    data.set('consent', 'yes');
    data.set('file', await toJpeg(burnBoxes(picture, boxes), 0.85), 'document.jpg');
    const r = await call('POST', '/api/documents', data);
    form.setBusy(false);
    if (!r.ok) { form.setErrors(r.fields); return problem(r.code); }
    toast(t.educator.published);
    onDone();
  };

  return (
    <div data-module="knowledge">
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => void pick(e.target.files?.[0])} data-testid="document-input" />
      {!picture ? (
        <>
          <p>{t.educator.pickHint}</p>
          <button type="button" className="btn btn-main mt-4 w-full" onClick={() => input.current?.click()}>{category === 'work' ? t.educator.pickWork : t.educator.pick}</button>
        </>
      ) : (
        <Form form={form} onSubmit={publish} className="space-y-5">
          <Cover picture={picture} boxes={boxes} onChange={setBoxes} showList={category !== 'work'} />
          <button type="button" className="link" onClick={() => input.current?.click()}>{t.educator.changePhoto}</button>
          {category !== 'work' && <SelectField name="doc_type" label={t.educator.docType} options={DOC_TYPES[category].map((d) => [d, t.educator.docTypes[d]])} />}
          <TextField name="title" label={t.educator.docTitle} hint={category === 'academic' ? t.educator.docTitleExample : undefined} max={80} />
          <CheckRow name="covered" label={t.educator.coveredConfirm} />
          <CheckRow name="consent" label={t.educator.consent} />
          <Submit>{t.educator.publish}</Submit>
        </Form>
      )}
    </div>
  );
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

function Cover({ picture, boxes, onChange, showList }: { picture: HTMLCanvasElement; boxes: Box[]; onChange: (b: Box[]) => void; showList: boolean }) {
  const { t, say } = useApp();
  const holder = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [draft, setDraft] = useState<Box | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    c.width = picture.width;
    c.height = picture.height;
    c.getContext('2d')!.drawImage(picture, 0, 0);
  }, [picture]);

  const at = (e: React.PointerEvent) => {
    const r = holder.current!.getBoundingClientRect();
    return { x: clamp((e.clientX - r.left) / r.width, 0, 1), y: clamp((e.clientY - r.top) / r.height, 0, 1) };
  };
  const boxFrom = (a: { x: number; y: number }, b: { x: number; y: number }): Box => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) });
  const finish = () => {
    if (draft && draft.w > 0.01 && draft.h > 0.005) onChange([...boxes, draft]);
    setDraft(null);
    start.current = null;
  };
  /** Arrow keys move a cover; with Shift they change its size. */
  const keys = (i: number) => (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[e.key];
    const next = [...boxes];
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); next.splice(i, 1); return onChange(next); }
    if (!step) return;
    e.preventDefault();
    const b = boxes[i];
    next[i] = e.shiftKey
      ? { ...b, w: clamp(b.w + step[0], 0.02, 1 - b.x), h: clamp(b.h + step[1], 0.02, 1 - b.y) }
      : { ...b, x: clamp(b.x + step[0], 0, 1 - b.w), y: clamp(b.y + step[1], 0, 1 - b.h) };
    onChange(next);
  };
  const place = (b: Box) => ({ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` });

  return (
    <div>
      <h3 className="text-[1.1rem]">{t.educator.coverTitle}</h3>
      <p>{t.educator.coverHint}</p>
      {showList && <p className="mt-1 font-semibold">{t.educator.coverList}</p>}
      <div ref={holder} data-testid="cover-area" className="relative mt-3 touch-none cursor-crosshair select-none overflow-hidden rounded-lg border border-line"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); start.current = at(e); setDraft({ ...start.current, w: 0, h: 0 }); }}
        onPointerMove={(e) => { if (start.current) setDraft(boxFrom(start.current, at(e))); }}
        onPointerUp={finish} onPointerCancel={() => { setDraft(null); start.current = null; }}>
        <canvas ref={canvas} className="block h-auto w-full" />
        {boxes.map((b, i) => <div key={i} role="button" tabIndex={0} aria-label={say(t.educator.cover, { n: i + 1 })} onKeyDown={keys(i)} className="absolute bg-[#111] !rounded-none" style={place(b)} />)}
        {draft && <div className="absolute bg-[#111]/70" style={place(draft)} />}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className="btn btn-soft" onClick={() => onChange([...boxes, { x: 0.3, y: 0.42, w: 0.4, h: 0.08 }])}><Plus size={20} aria-hidden />{t.educator.addCover}</button>
        {boxes.length > 0 && <button type="button" className="btn btn-plain" onClick={() => onChange(boxes.slice(0, -1))}>{t.educator.undoCover}</button>}
      </div>
      <p className="mt-1 text-[0.92rem] text-soft">{t.educator.coverKeys}</p>
    </div>
  );
}
