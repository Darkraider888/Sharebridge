import type { Lang, Urgency } from './constants';
import { showGroup } from './constants';
import { digits, formatDateTime, placeName } from './format';
import { dictionaries } from './i18n';

export interface ShareableBlood {
  blood_group: string;
  units: number;
  hospital: string;
  district: string;
  area: string;
  reason: string;
  urgency: Urgency;
  needed_at: string;
  contact_name: string;
  phone: string;
  whatsapp: string;
}

/**
 * Builds the complete message that is copied when someone shares a blood request.
 * Rules from the brief: empty fields disappear entirely, contact details come before
 * the link, and the link is always the last line.
 */
export function bloodShareText(b: ShareableBlood, url: string, lang: Lang): string {
  const s = dictionaries[lang].share;
  const u = dictionaries[lang].blood.urgency;
  const lines: string[] = [`🩸 ${s.heading}`, ''];
  const add = (label: string, value: string) => { if (value) lines.push(`${label}: ${value}`); };

  add(s.group, showGroup(b.blood_group));
  add(s.units, lang === 'bn' ? `${digits(b.units, lang)} ব্যাগ` : String(b.units));
  add(s.hospital, b.hospital);
  add(s.location, placeName(b.district, b.area, lang));
  add(s.reason, b.reason);
  add(s.urgency, u[b.urgency]);
  add(s.when, formatDateTime(b.needed_at, lang));
  lines.push('');

  if (b.phone || b.whatsapp) {
    lines.push(s.direct);
    add(s.person, b.contact_name);
    add(s.phone, b.phone);
    add(s.whatsapp, b.whatsapp);
  } else {
    lines.push(s.noContact);
  }
  lines.push('', s.encourage, '', s.checkFirst, '', s.signature, '', `${s.link}: ${url}`);
  return lines.join('\n');
}

export const simpleShareText = (title: string, detail: string, url: string, lang: Lang): string =>
  [title, detail, '', dictionaries[lang].share.signature, '', `${dictionaries[lang].share.link}: ${url}`]
    .filter((l, i) => l || i > 1)
    .join('\n');
