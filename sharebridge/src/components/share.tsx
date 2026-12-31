'use client';

import { CircleCheck, EllipsisVertical, MessageCircleMore, Share2, ThumbsUp } from 'lucide-react';
import { useState } from 'react';
import { postPath } from '@/lib/constants';
import { placeName } from '@/lib/format';
import { bloodShareText, simpleShareText } from '@/lib/share';
import type { Post } from '@/lib/types';
import { useApp } from './app';
import { postTitle } from './cards';
import { Notice, Sheet } from './ui';

/** Copies text, with a second method for browsers or addresses where the modern one is not allowed. */
async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.append(area);
    area.select();
    area.setSelectionRange(0, text.length);
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    area.remove();
    return ok;
  }
}

export function ShareButton({ post, main = false }: { post: Post; main?: boolean }) {
  const { t, lang } = useApp();
  const [shared, setShared] = useState<{ text: string; url: string; copied: boolean } | null>(null);
  const share = async () => {
    const url = `${location.origin}${postPath(post.kind, post.id)}`;
    const text = post.blood
      ? bloodShareText({ ...post.blood, district: post.district, area: post.area }, url, lang)
      : simpleShareText(
          `${post.edu ? (post.kind === 'learn' ? t.edu.kindLearn : t.edu.kindTeach) : post.kind === 'need' ? t.item.kindNeed : t.item.kindGive}: ${postTitle(post, t)}`,
          placeName(post.district, post.area, lang), url, lang);
    setShared({ text, url, copied: await copy(text) });
  };
  return (
    <>
      <button type="button" onClick={share} className={`btn ${main ? 'btn-main' : 'btn-soft'} w-full`}><Share2 size={22} aria-hidden />{t.share.button}</button>
      <Sheet open={!!shared} onClose={() => setShared(null)} title={shared?.copied ? t.share.button : t.share.manualTitle}>
        {shared && (
          <>
            {shared.copied
              ? <Notice tone="good" icon={<CircleCheck aria-hidden />}>{t.share.copied} <span className="font-normal">{t.share.copiedHint}</span></Notice>
              : <p>{t.share.failed}</p>}
            <div className="mt-4 grid gap-2.5">
              <a className="btn btn-main" target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(shared.text)}`}><MessageCircleMore size={22} aria-hidden />{t.share.whatsappSend}</a>
              <a className="btn btn-soft" target="_blank" rel="noopener noreferrer" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shared.url)}`}><ThumbsUp size={22} aria-hidden />{t.share.facebookSend}</a>
              {typeof navigator.share === 'function' && <button type="button" className="btn btn-soft" onClick={() => void navigator.share({ text: shared.text }).catch(() => undefined)}><EllipsisVertical size={22} aria-hidden />{t.share.otherApps}</button>}
            </div>
            <label className="mt-5 block">
              <span className="mb-1.5 block font-semibold">{t.share.whatCopied}</span>
              <textarea readOnly rows={shared.copied ? 5 : 10} className="field text-[0.95rem]" value={shared.text} onFocus={(e) => e.target.select()} />
            </label>
          </>
        )}
      </Sheet>
    </>
  );
}
