'use client';

import { BookOpen, CircleUserRound, Droplet, HandHeart, Settings } from 'lucide-react';
import Link from 'next/link';
import { Fragment } from 'react';
import { useApp } from './app';
import { Logo } from './logo';

const DOORS = [
  { module: 'blood', href: '/blood', Icon: Droplet },
  { module: 'knowledge', href: '/knowledge', Icon: BookOpen },
  { module: 'home', href: '/secondhome', Icon: HandHeart },
] as const;

/** Exactly five controls: profile, settings and the three sections. Nothing else may be added here. */
export function HomeView({ unread }: { unread: number }) {
  const { t, say } = useApp();
  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 pb-10">
      <header className="flex items-center justify-between pt-3">
        <Link href="/profile" className="btn btn-plain relative -ml-2">
          <CircleUserRound size={28} aria-hidden />{t.home.profile}
          {unread > 0 && <span data-module="blood" className="grid min-w-7 place-items-center rounded-full bg-m px-1.5 text-[0.9rem] text-m-on"><span aria-hidden>{say('{n}', { n: Math.min(unread, 99) })}</span><span className="sr-only">{t.home.unread}</span></span>}
        </Link>
        <Link href="/settings" className="btn btn-plain -mr-2"><Settings size={26} aria-hidden />{t.home.settings}</Link>
      </header>

      <div className="mx-auto mt-4 flex max-w-2xl flex-col items-center text-center lg:mt-12">
        <Logo size={116} />
        <h1 className="mt-2 text-[min(2.4rem,12vw)] font-extrabold tracking-tight lg:text-[3.2rem]">{t.app.name}</h1>
        <p className="mt-1 text-[1.2rem] text-balance lg:text-[1.4rem]">{t.app.tagline}</p>
      </div>

      <main className="@container mt-7 lg:mt-14" aria-label={t.home.sections}><div className="flex flex-col lg:flex-row lg:items-stretch">
        {DOORS.map(({ module, href, Icon }, i) => (
          <Fragment key={module}>
            {/* The thread that joins one section to the next. */}
            {i > 0 && (
              <div data-module={module} aria-hidden className="ml-[3.6rem] flex lg:ml-0 lg:items-center">
                <span className="stitch-down h-5 lg:hidden" /><span className="stitch hidden w-8 lg:block" />
              </div>
            )}
            <Link href={href} data-module={module} className="door relative flex flex-1 flex-col items-start gap-3 rounded-3xl bg-m-tint p-6 @min-[17rem]:flex-row @min-[17rem]:items-center @min-[17rem]:gap-5 lg:!flex-col lg:!items-start lg:p-9">
              <svg className="pointer-events-none absolute inset-2 h-[calc(100%-1rem)] w-[calc(100%-1rem)]" aria-hidden><rect x="1.5" y="1.5" width="calc(100% - 3px)" height="calc(100% - 3px)" rx="17" /></svg>
              <span className="grid size-[4.2rem] shrink-0 place-items-center rounded-full bg-m text-m-on lg:size-20"><Icon className="size-9 lg:size-10" aria-hidden /></span>
              <span className="min-w-0">
                <span className="block text-[1.55rem] font-bold leading-tight text-m lg:mt-3 lg:text-[1.8rem]">{t.modules[module].name}</span>
                <span className="mt-1.5 block leading-relaxed">{t.modules[module].subtitle}</span>
              </span>
            </Link>
          </Fragment>
        ))}
      </div></main>
    </div>
  );
}
