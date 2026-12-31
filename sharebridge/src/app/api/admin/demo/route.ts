import { clearDemo } from '@/server/admin';
import { route } from '@/server/http';
import { requireViewer } from '@/server/session';

export const DELETE = route(async () => clearDemo(await requireViewer()));
