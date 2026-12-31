import { db } from '@/server/db';
import { AppError } from '@/server/errors';
import { openFile } from '@/server/files';
import { route } from '@/server/http';
import { getViewer } from '@/server/session';

export const GET = route<{ id: string }>(async (_req, { id }) => {
  const file = await openFile(await db(), id, await getViewer());
  if (!file) throw new AppError('not_found', 404);
  return new Response(new Uint8Array(file.data), {
    headers: {
      'Content-Type': file.mime,
      'Content-Disposition': 'inline',
      // Certificates, and pictures only their owner can see, are never kept anywhere, so hiding one takes effect at once.
      'Cache-Control': file.open && file.purpose !== 'document' ? 'public, max-age=3600, s-maxage=3600' : 'private, no-store',
    },
  });
});
