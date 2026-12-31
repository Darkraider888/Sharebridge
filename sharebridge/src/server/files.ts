import 'server-only';
import type { NextRequest } from 'next/server';
import { newId } from './crypto';
import type { Db } from './db';
import { AppError } from './errors';
import { cleanImage } from './images';
import type { Viewer } from './session';
import { MAX_UPLOAD_BYTES } from '@/lib/constants';

const MAX_FILES_PER_PERSON = 60;

/** Reads the uploaded picture out of a form, refusing oversized requests before reading them. */
export async function readUpload(req: NextRequest): Promise<{ form: FormData; bytes: Buffer }> {
  if (Number(req.headers.get('content-length') ?? 0) > MAX_UPLOAD_BYTES + 100_000) throw new AppError('file_large', 413);
  let form: FormData;
  try { form = await req.formData(); } catch { throw new AppError('validation', 400); }
  const file = form.get('file');
  if (!(file instanceof File) || file.size === 0) throw new AppError('file_unreadable', 400);
  if (file.size > MAX_UPLOAD_BYTES) throw new AppError('file_large', 413);
  return { form, bytes: Buffer.from(await file.arrayBuffer()) };
}

export async function storeFile(d: Db, ownerId: string, purpose: 'avatar' | 'item' | 'document', bytes: Buffer): Promise<string> {
  const { mime, data } = cleanImage(bytes);
  // Photos that were uploaded but never used in a post or profile are cleared after a day.
  await d.q(
    `delete from files f where f.owner_id = $1 and f.created_at < now() - interval '1 day'
       and not exists (select 1 from profiles where photo_id = f.id)
       and not exists (select 1 from item_photos where file_id = f.id)
       and not exists (select 1 from educator_documents where file_id = f.id)`,
    [ownerId],
  );
  const count = await d.one<{ n: number }>('select count(*)::int as n from files where owner_id = $1', [ownerId]);
  if ((count?.n ?? 0) >= MAX_FILES_PER_PERSON) throw new AppError('file_limit', 409);
  const id = newId(18);
  await d.q('insert into files (id, owner_id, purpose, mime, size, data) values ($1,$2,$3,$4,$5,$6)', [id, ownerId, purpose, mime, data.length, data]);
  return id;
}

/**
 * Decides who may open a picture. Unpublished certificates are for their owner only;
 * a moderator can open one only while it is the subject of a report, and an administrator when managing an account.
 */
export async function openFile(d: Db, id: string, viewer: Viewer | null) {
  const staff = viewer?.role === 'moderator' || viewer?.role === 'admin';
  return d.one<{ mime: string; data: Uint8Array; purpose: string; open: boolean }>(
    `select * from (
       select f.mime, f.data, f.purpose, f.owner_id, f.id, (o.suspended_at is null and (
             (f.purpose = 'avatar' and exists (select 1 from profiles where photo_id = f.id))
          or (f.purpose = 'item' and exists (select 1 from item_photos ip join posts p on p.id = ip.post_id where ip.file_id = f.id and p.hidden_at is null))
          or (f.purpose = 'document' and exists (select 1 from educator_documents dd where dd.file_id = f.id and dd.published)))) as open
         from files f join users o on o.id = f.owner_id where f.id = $1) f
      where f.open or f.owner_id = $2 or $4 or ($3 and exists (
        select 1 from educator_documents dd join reports r on r.target_type = 'document' and r.target_id = dd.id where dd.file_id = f.id))`,
    [id, viewer?.id ?? '', staff, viewer?.role === 'admin'],
  );
}
