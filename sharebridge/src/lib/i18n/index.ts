import type { Lang } from '../constants';
import { bn, type Dictionary } from './bn';
import { en } from './en';

export const dictionaries: Record<Lang, Dictionary> = { bn, en };
export type { Dictionary };

/** The words used for a status depend on the kind of post. */
export function statusLabel(t: Dictionary, kind: string, status: string): string {
  const group = (t.status as unknown as Record<string, Record<string, string>>)[kind];
  return group?.[status] ?? status;
}

/** Turns an error code from the server into a sentence. */
export const apiMessage = (t: Dictionary, code: string): string => t.api[code] ?? t.api.server;

export function subjectName(t: Dictionary, subject: string, custom: string): string {
  return subject === 'custom' ? custom : t.edu.subjects[subject] ?? subject;
}
