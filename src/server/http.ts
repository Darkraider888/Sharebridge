import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { db } from './db';
import { AppError } from './errors';

type Context<P> = { params: Promise<P> };

/** Refuses changes sent from another website. The session cookie is also SameSite=Lax. */
function checkOrigin(req: NextRequest) {
  if (req.method === 'GET' || req.method === 'HEAD') return;
  const origin = req.headers.get('origin');
  if (origin) {
    const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
    let from = '';
    try { from = new URL(origin).host; } catch { /* "null" and other opaque origins are refused below */ }
    if (from !== host) throw new AppError('forbidden', 403);
  } else {
    const site = req.headers.get('sec-fetch-site');
    if (site && site !== 'same-origin' && site !== 'none') throw new AppError('forbidden', 403);
  }
}

/** Wraps every API handler: origin check, and errors as codes the interface can translate. */
export function route<P = Record<string, never>>(handler: (req: NextRequest, params: P) => Promise<unknown>) {
  return async (req: NextRequest, ctx: Context<P>): Promise<Response> => {
    try {
      checkOrigin(req);
      const result = await handler(req, await ctx.params);
      if (result instanceof Response) return result;
      return NextResponse.json(result ?? { ok: true }, { headers: { 'Cache-Control': 'no-store' } });
    } catch (e) {
      if (e instanceof AppError) return NextResponse.json({ error: e.code, fields: e.fields }, { status: e.status });
      console.error(`${req.method} ${req.nextUrl.pathname}`, e);
      return NextResponse.json({ error: 'server' }, { status: 500 });
    }
  };
}

export async function readJson(req: NextRequest): Promise<Record<string, unknown>> {
  const text = await req.text();
  if (text.length > 100_000) throw new AppError('validation', 413);
  try {
    const value: unknown = JSON.parse(text || '{}');
    if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>;
  } catch { /* falls through */ }
  throw new AppError('validation', 400);
}

/** Allows `max` actions per time window. Counted in the database so it also works across several servers. */
export async function limit(bucket: string, max: number, minutes: number) {
  const d = await db();
  const row = await d.one<{ n: number }>(
    `select count(*)::int as n from rate_events where bucket = $1 and created_at > now() - make_interval(mins => $2::int)`,
    [bucket, minutes],
  );
  if ((row?.n ?? 0) >= max) throw new AppError('too_many', 429);
  await d.q('insert into rate_events (bucket) values ($1)', [bucket]);
  if (Math.random() < 0.02) await d.q(`delete from rate_events where created_at < now() - interval '1 day'`);
}

export const clearLimit = async (bucket: string) => {
  await (await db()).q('delete from rate_events where bucket = $1', [bucket]);
};

export const clientIp = (req: NextRequest) => req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
