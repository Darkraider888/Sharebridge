'use client';

import Link from 'next/link';
import { basePath, moduleOf, postPath, type Kind } from '@/lib/constants';
import type { Post, PostRef } from '@/lib/types';
import { useApp } from './app';
import { BloodForm, EduForm, ItemForm } from './post-forms';
import { MODULE_ICONS } from './post-view';
import { Notice, Screen } from './ui';

interface Home { district: string; area: string }

function PostForm({ kind, post, home, linked, owner }: { owner?: string; kind: Kind; post: Post | null; home: Home; linked?: { ref: PostRef; materials: string } | null }) {
  if (kind === 'blood') return <BloodForm post={post} home={home} owner={owner} />;
  if (kind === 'learn' || kind === 'teach') return <EduForm kind={kind} post={post} home={home} owner={owner} />;
  return <ItemForm kind={kind} post={post} home={home} owner={owner} linked={linked?.ref} materials={linked?.materials} />;
}

export function NewPost({ kind, home, linked, owner, forName }: { owner?: string; forName?: string; kind: Kind; home: Home; linked?: { ref: PostRef; materials: string } | null }) {
  const { t, say } = useApp();
  const title = { blood: t.blood.formTitle, learn: t.edu.requestTitle, teach: t.edu.offerTitle, need: t.item.needTitle, give: t.item.giveTitle }[kind];
  const back = owner ? `/admin/users/${owner}` : linked ? postPath(linked.ref.kind, linked.ref.id) : kind === 'blood' ? '/blood' : `${basePath(kind)}/${kind}`;
  const mod = moduleOf(kind);
  // Only what the form needs is passed on. Nothing from the private part of the profile reaches it.
  return <Screen module={mod} title={title} back={back} icon={MODULE_ICONS[mod]}>{forName && <div className="mb-6"><Notice tone="module">{say(t.admin.postingFor, { name: forName })}</Notice></div>}<PostForm kind={kind} post={null} home={{ district: home.district, area: home.area }} linked={linked} owner={owner} /></Screen>;
}

export function EditPost({ post }: { post: Post }) {
  const { t } = useApp();
  const mod = moduleOf(post.kind);
  const title = mod === 'blood' ? t.blood.editTitle : mod === 'knowledge' ? t.edu.editTitle : t.item.editTitle;
  return <Screen module={mod} title={title} back={postPath(post.kind, post.id)} icon={MODULE_ICONS[mod]}><PostForm kind={post.kind} post={post} home={post} /></Screen>;
}

export function NeedCertificate({ forName }: { forName?: string }) {
  const { t, me } = useApp();
  return (
    <Screen module="knowledge" title={t.edu.offerTitle} back="/knowledge/teach" icon={MODULE_ICONS.knowledge}>
      {me?.isChild ? <p>{t.edu.childCannotTeach}</p> : (
        <>
          <h2 className="text-[1.35rem]">{t.edu.needCertTitle}</h2>
          <p className="mt-2">{t.edu.needCert}</p>
          {forName ? <p className="mt-4">{t.admin.certificatesHint}</p> : <Link href="/profile/educator?from=offer" className="btn btn-main mt-6 w-full">{t.edu.addCert}</Link>}
          <p className="mt-5 text-soft">{t.people.certificateNote}</p>
        </>
      )}
    </Screen>
  );
}
