/** Opens the database as the server starts, so problems show at once and the first visitor does not wait. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.NEXT_PHASE === 'phase-production-build') return;
  const { db } = await import('./server/db');
  await db().catch((e: Error) => console.error(`\n  ShareBridge cannot open its database: ${e.message}\n`));
}
