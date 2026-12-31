// A tiny browser stand-in: remembers cookies and sends JSON or files.
import { createDecipheriv, createECDH, hkdfSync, randomBytes } from 'node:crypto';

export const BASE = process.env.BASE_URL ?? 'http://localhost:3210';

export class Person {
  constructor(name) { this.name = name; this.jar = new Map(); }
  async send(method, path, body, headers = {}) {
    const form = body instanceof FormData;
    const res = await fetch(BASE + path, {
      method, redirect: 'manual', body: form ? body : body === undefined ? undefined : JSON.stringify(body),
      headers: { ...(body && !form ? { 'Content-Type': 'application/json' } : {}), cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join('; '), ...headers },
    });
    for (const line of res.headers.getSetCookie()) {
      const [pair, ...attrs] = line.split(';');
      const at = pair.indexOf('=');
      const gone = attrs.some((a) => /max-age=0|expires=Thu, 01 Jan 1970/i.test(a));
      if (gone) this.jar.delete(pair.slice(0, at)); else this.jar.set(pair.slice(0, at), pair.slice(at + 1));
    }
    const type = res.headers.get('content-type') ?? '';
    const data = type.includes('json') ? await res.json() : type.startsWith('image/') ? Buffer.from(await res.arrayBuffer()) : await res.text();
    return { status: res.status, data, headers: res.headers };
  }
  get = (p, h) => this.send('GET', p, undefined, h);
  post = (p, b = {}, h) => this.send('POST', p, b, h);
  put = (p, b = {}) => this.send('PUT', p, b);
  patch = (p, b = {}) => this.send('PATCH', p, b);
  del = (p, b) => this.send('DELETE', p, b);
  cookie(k, v) { this.jar.set(k, v); return this; }
}

let n = 0;
/** Creates an account with invented details. */
export async function join(name, more = {}) {
  const p = new Person(name);
  const r = await p.post('/api/auth/signup', {
    account_type: 'individual', name, login: `test${Date.now()}${n++}@example.test`, password: 'test-password', district: 'dhaka', area: '', agree: true, ...more,
  });
  if (r.status !== 200) throw new Error(`Could not create ${name}: ${JSON.stringify(r.data)}`);
  p.id = r.data.id;
  return p;
}

export function inDhaka(hoursFromNow) {
  const iso = new Date(Date.now() + (hoursFromNow + 6) * 3600_000).toISOString();
  return { needed_date: iso.slice(0, 10), needed_time: iso.slice(11, 16) };
}

export const bloodRequest = (more = {}) => ({
  kind: 'blood', blood_group: 'O+', units: 2, hospital: 'Test Hospital', district: 'dhaka', area: 'Test Area', ...inDhaka(10), urgency: 'day', reason: 'Surgery', consent: true, ...more,
});
export const learnRequest = (more = {}) => ({
  kind: 'learn', category: 'academic', subject: 'mathematics', level: 'starting', district: 'dhaka', mode: 'online', group_size: 'group', learners: 5, schedule: 'Friday', ...more,
});
export const teachOffer = (more = {}) => ({
  kind: 'teach', category: 'creative', subject: 'singing', level: 'starting', district: 'dhaka', mode: 'either', group_size: 'any', schedule: 'Saturday', free_confirmed: true, ...more,
});
export const giveItem = (more = {}) => ({
  kind: 'give', name: 'Test chairs', category: 'furniture', quantity: 4, condition: 'good', delivery: 'pickup', description: 'Four wooden chairs', district: 'dhaka', item_confirmed: true, photos: [], ...more,
});
export const needItem = (more = {}) => ({ kind: 'need', name: 'Test notebook', category: 'education', quantity: 3, district: 'dhaka', ...more });

/** A real 1x1 JPEG with a fake GPS block added, to prove hidden data is removed. */
const JPEG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==', 'base64');
export function photoWithGps() {
  const body = Buffer.from('Exif\0\0SECRET-GPS-23.8103N-90.4125E');
  const head = Buffer.from([0xff, 0xe1, 0, 0]);
  head.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([JPEG.subarray(0, 2), head, body, JPEG.subarray(2), Buffer.from('TRAILING-ORIGINAL')]);
}
export function form(fields, bytes = photoWithGps(), type = 'image/jpeg') {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  f.set('file', new Blob([bytes], { type }), 'photo.jpg');
  return f;
}
export const certificate = (more = {}) => form({ category: 'academic', doc_type: 'hsc', title: 'HSC (test)', covered: 'yes', consent: 'yes', ...more });
export const qualification = { level: 'hsc', institution: 'Test College', subjects: 'Singing', experience: '' };

/** What the stand-in email and notification services have received so far. Waits a moment for something new. */
export async function received(test) {
  for (let i = 0; i < 40; i++) {
    const found = test(await (await fetch(process.env.REPORT_URL)).json());
    if (found) return found;
    await new Promise((r) => setTimeout(r, 100));
  }
  return null;
}
export function readMail(raw) {
  const [head, ...rest] = raw.split('\n\n');
  const body = rest.join('\n\n');
  return /base64/i.test(head) ? Buffer.from(body, 'base64').toString() : Buffer.from(body.replace(/=\n/g, '').replace(/=([0-9A-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))), 'latin1').toString();
}

/** A phone that can receive notifications, and read them the way a browser does (RFC 8291). */
export class Phone {
  constructor(name) {
    this.keys = createECDH('prime256v1');
    this.publicKey = this.keys.generateKeys();
    this.auth = randomBytes(16);
    this.path = `/${name}-${Date.now()}`;
    this.subscription = { endpoint: process.env.PUSH_SERVICE.replace(/\/$/, '') + this.path, keys: { p256dh: this.publicKey.toString('base64url'), auth: this.auth.toString('base64url') } };
  }
  open(base64) {
    const m = Buffer.from(base64, 'base64');
    const salt = m.subarray(0, 16);
    const sender = m.subarray(21, 21 + m[20]);
    const data = m.subarray(21 + m[20]);
    const make = (key, s, info, n) => Buffer.from(hkdfSync('sha256', key, s, info, n));
    const ikm = make(this.keys.computeSecret(sender), this.auth, Buffer.concat([Buffer.from('WebPush: info\0'), this.publicKey, sender]), 32);
    const box = createDecipheriv('aes-128-gcm', make(ikm, salt, 'Content-Encoding: aes128gcm\0', 16), make(ikm, salt, 'Content-Encoding: nonce\0', 12));
    box.setAuthTag(data.subarray(-16));
    const text = Buffer.concat([box.update(data.subarray(0, -16)), box.final()]).toString();
    return JSON.parse(text.slice(0, text.lastIndexOf('}') + 1));
  }
  /** Everything delivered to this phone. */
  next = async (count = 1) => received(({ pushes }) => { const mine = pushes.filter((p) => p.path === this.path); return mine.length >= count && mine.map((p) => this.open(p.body)); });
}
