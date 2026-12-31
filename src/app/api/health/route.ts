import { db } from '@/server/db';
import { route } from '@/server/http';

/** For uptime monitors: answers only if the database answers. */
export const GET = route(async () => {
  await (await db()).q('select 1');
});
