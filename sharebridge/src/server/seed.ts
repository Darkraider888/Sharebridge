import 'server-only';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { DemoAccount } from '@/lib/types';
import { newId } from './crypto';
import type { Db } from './db';
import { storeFile } from './files';
import { createUser } from './people';

/**
 * Synthetic demonstration data. Every person, hospital and document here is invented and marked as a sample.
 * Phone numbers start with 010, which no Bangladeshi operator uses, so nobody can be called by mistake.
 *
 * It is added once, on the first start. The administrator can remove all of it with one button, and it does not return.
 */
const DEMO_PASSWORD = 'demo-1234';
const DEMO_PIN = '2468';

/** Shown as buttons on the sign-in page, in this order. */
const ACCOUNTS = [
  { role: 'seeker', login: '01000000001', name: 'রিমা আক্তার', type: 'individual', district: 'dhaka', area: 'ধানমন্ডি', bio: 'মায়ের চিকিৎসার জন্য ঢাকায় আছি।' },
  { role: 'donor', login: '01000000002', name: 'সাকিব হাসান', type: 'volunteer', district: 'dhaka', area: 'মিরপুর', bio: 'বিশ্ববিদ্যালয়ের শিক্ষার্থী। নিয়মিত রক্ত দিই, ছুটির দিনে প্রোগ্রামিং শেখাই।' },
  { role: 'teacher', login: '01000000003', name: 'নাদিয়া ইসলাম', type: 'volunteer', district: 'rangpur', area: 'কলেজ রোড', bio: 'ছবি আঁকতে ভালোবাসি। শিশুদের আঁকা, গান ও ইংরেজি শেখাই।' },
  { role: 'learner', login: '01000000004', name: 'তানভীর আহমেদ', type: 'individual', district: 'chattogram', area: 'আগ্রাবাদ', bio: 'চাকরির পাশাপাশি নতুন কিছু শিখতে চাই।' },
  { role: 'guardian', login: '01000000005', name: 'করিম মিয়া', type: 'individual', district: 'rangpur', area: 'তাজহাট', bio: 'পাড়ার শিশুদের পড়াশোনার খোঁজখবর রাখি।' },
  { role: 'giver', login: '01000000006', name: 'ফারহানা বেগম', type: 'individual', district: 'sylhet', area: 'জিন্দাবাজার', bio: 'ঘরের ভালো জিনিস ফেলে না রেখে অন্যকে দিতে চাই।' },
  { role: 'organization', login: '01000000007', name: 'আলোর পাঠাগার', type: 'organization', district: 'rangpur', area: 'কলেজ রোড', bio: 'এলাকার ছোট একটি পাঠাগার। শুক্রবার বিকালে একটি ঘর শেখার কাজে ব্যবহার করতে দিই।' },
  { role: 'child', login: '01000000008', name: 'মিতু', type: 'child', district: 'rangpur', area: 'তাজহাট', bio: '' },
] as const;
type Role = (typeof ACCOUNTS)[number]['role'];

/** The accounts offered on the sign-in page: only those that exist in this database and can still be used. */
export async function demoAccounts(d: Db): Promise<DemoAccount[]> {
  const rows = await d.q<{ login_id: string; name: string }>(
    'select u.login_id, p.name from users u join profiles p on p.user_id = u.id where u.is_demo and u.suspended_at is null');
  const found = new Map(rows.map((r) => [r.login_id, r.name]));
  return ACCOUNTS.filter((a) => found.has(a.login)).map((a) => ({
    role: a.role, name: found.get(a.login)!, login: a.login, password: DEMO_PASSWORD, pin: a.role === 'child' ? DEMO_PIN : '',
  }));
}

export async function removeDemo(d: Db) {
  await d.q('delete from users where is_demo');
  await d.q(`insert into app_settings (key, value) values ('demo', 'removed') on conflict (key) do update set value = 'removed', updated_at = now()`);
}

/** Sample blood requests would all expire after a while. Moving them on by whole days keeps the demonstration alive. */
export async function refreshDemo(d: Db) {
  await d.q(
    `update blood_requests b set needed_at = b.needed_at + make_interval(days => ceil(extract(epoch from now() + interval '2 hours' - b.needed_at) / 86400)::int)
       from posts p where p.id = b.post_id and p.is_demo and p.status in ('open','coordinating') and b.needed_at < now() + interval '1 hour'`);
}

/** Only a fingerprint is kept here. The password itself is not written anywhere in this project. */
const FIRST_ADMIN = {
  login: 'admin@sharebridge.test',
  hash: 'scrypt$yG8O2sQy4yd/5nHvDqQe0A==$Kez7ZIQBEBhtSh6gQuZ8bPrG4xRvSCcOqmIeeaUKiEw=',
};

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const inFuture = (ms: number) => new Date(Date.now() + ms).toISOString();

export async function seedDemo(root: Db, withAdmin: boolean) {
  await root.tx(async (d) => {
    // If two servers start together, the second waits here and then finds the work already done.
    await d.q('select pg_advisory_xact_lock(717172)');
    if (await d.one(`select 1 from app_settings where key = 'demo'`)) return;
    await d.q(`insert into app_settings (key, value) values ('demo', 'added')`);
    await d.q('delete from users where is_demo');
    const prefs = { lang: 'bn', theme: 'light', text_size: 'normal' } as const;

    if (withAdmin && !(await d.one('select 1 from users where login_id = $1', [FIRST_ADMIN.login]))) {
      const { id } = await createUser(d, { login: FIRST_ADMIN.login, password: newId(24), name: 'পরিচালক', account_type: 'individual', district: 'dhaka', agree: true }, prefs);
      await d.q(`update users set role = 'admin', password_hash = $2 where id = $1`, [id, FIRST_ADMIN.hash]);
    }

    const who = {} as Record<Role, string>;
    for (const a of ACCOUNTS) {
      const extra = a.type === 'organization' ? { org_type: 'community' } : a.type === 'child' ? { guardian_name: 'করিম মিয়া', pin: DEMO_PIN, guardian_confirmed: true } : {};
      who[a.role] = (await createUser(d, { login: a.login, password: DEMO_PASSWORD, name: a.name, account_type: a.type, district: a.district, area: a.area, agree: true, ...extra }, prefs)).id;
      await d.q('update profiles set bio = $2 where user_id = $1', [who[a.role], a.bio]);
      await d.q('update users set is_demo = true where id = $1', [who[a.role]]);
    }
    await d.q(`update profiles set affiliation = 'নমুনা বিশ্ববিদ্যালয়' where user_id = $1`, [who.donor]);

    const upload = async (owner: string, purpose: 'item' | 'document', name: string) =>
      storeFile(d, owner, purpose, await readFile(path.join(/* turbopackIgnore: true */ process.cwd(), 'seed', name)));

    /* ---------- Teachers and their certificates ---------- */
    const qualify = (id: string, level: string, institution: string, subjects: string, experience: string) =>
      d.q('insert into educator_qualifications (user_id, level, institution, subjects, experience) values ($1,$2,$3,$4,$5)', [id, level, institution, subjects, experience]);
    const document = async (id: string, category: string, type: string, title: string, file: string) =>
      d.q('insert into educator_documents (id, user_id, category, doc_type, title, file_id, consent_at) values ($1,$2,$3,$4,$5,$6,now())', [newId(), id, category, type, title, await upload(id, 'document', file)]);
    await qualify(who.teacher, 'hsc', 'নমুনা সরকারি কলেজ', 'ছবি আঁকা, রং-তুলি, গান, ইংরেজি', 'দুই বছর ধরে এলাকার শিশুদের ছবি আঁকা শেখাচ্ছি।');
    await document(who.teacher, 'academic', 'hsc', 'এইচএসসি (নমুনা)', 'certificate-hsc.jpg');
    await document(who.teacher, 'skill', 'art', 'চিত্রকলা প্রশিক্ষণ (নমুনা)', 'certificate-art.jpg');
    await document(who.teacher, 'work', 'sample', 'নদীর ছবি (নমুনা)', 'work-drawing.jpg');
    await qualify(who.donor, 'hsc', 'নমুনা বিশ্ববিদ্যালয়', 'প্রোগ্রামিং, কম্পিউটার, গণিত', 'বিশ্ববিদ্যালয়ের জুনিয়রদের এক বছর ধরে প্রোগ্রামিং শেখাই।');
    await document(who.donor, 'academic', 'hsc', 'এইচএসসি (নমুনা)', 'certificate-donor.jpg');

    const post = async (kind: string, owner: Role, status: string, district: string, area: string, hoursAgo: number, link: string | null = null) => {
      const id = newId();
      await d.q(
        `insert into posts (id, kind, owner_id, status, district, area, linked_post_id, is_demo, created_at, owner_seen_at)
         values ($1,$2,$3,$4,$5,$6,$7,true, now() - make_interval(hours => $8::int), now() - interval '1 day')`, [id, kind, who[owner], status, district, area, link, hoursAgo]);
      return id;
    };

    /* ---------- Blood requests ---------- */
    const blood = async (id: string, group: string, units: number, hospital: string, at: number, urgency: string, reason: string, contact: { name?: string; phone?: string; whatsapp?: string } = {}, extra = '') => {
      await d.q(
        `insert into blood_requests (post_id, blood_group, units, hospital, needed_at, urgency, reason, contact_name, phone, whatsapp, extra, consent_at)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,now())`,
        [id, group, units, hospital, inFuture(at), urgency, reason, contact.name ?? '', contact.phone ?? '', contact.whatsapp ?? '', extra]);
      return id;
    };
    const urgent = await blood(await post('blood', 'seeker', 'open', 'dhaka', 'ধানমন্ডি', 1), 'B+', 2, 'নমুনা জেনারেল হাসপাতাল', 6 * HOUR, 'now', 'অস্ত্রোপচার',
      { name: 'রিমা', phone: '01000000001', whatsapp: '01000000001' }, 'হাসপাতালের তৃতীয় তলায় রক্তকেন্দ্র।');
    await blood(await post('blood', 'organization', 'coordinating', 'rangpur', 'মেডিকেল মোড়', 5), 'O-', 1, 'নমুনা মা ও শিশু হাসপাতাল', 22 * HOUR, 'day', 'সন্তান প্রসব');
    await blood(await post('blood', 'learner', 'open', 'chattogram', 'আগ্রাবাদ', 3), 'A+', 1, 'নমুনা বন্দর হাসপাতাল', 14 * HOUR, 'day', 'দুর্ঘটনা', { name: 'তানভীর', phone: '01000000004' });
    await blood(await post('blood', 'giver', 'open', 'sylhet', 'চৌহাট্টা', 8), 'O+', 2, 'নমুনা কমিউনিটি হাসপাতাল', 2 * DAY, 'planned', 'থ্যালাসেমিয়া রোগীর নিয়মিত রক্ত', { whatsapp: '01000000006' });
    await blood(await post('blood', 'guardian', 'open', 'rajshahi', 'কাজলা', 9), 'AB+', 3, 'নমুনা বিশেষায়িত হাসপাতাল', 4 * DAY, 'planned', 'নির্ধারিত অস্ত্রোপচার', { name: 'করিম', phone: '01000000005' });
    await blood(await post('blood', 'donor', 'open', 'dhaka', 'মিরপুর', 14), 'A-', 1, 'নমুনা হার্ট সেন্টার', 7 * DAY, 'planned', 'হার্টের অস্ত্রোপচার');
    await blood(await post('blood', 'organization', 'open', 'khulna', 'বয়রা', 20), 'B-', 2, 'নমুনা সদর হাসপাতাল', 10 * DAY, 'planned', 'ডেঙ্গু');
    await blood(await post('blood', 'seeker', 'resolved', 'dhaka', 'ধানমন্ডি', 50), 'B+', 1, 'নমুনা জেনারেল হাসপাতাল', 5 * HOUR, 'day', 'অস্ত্রোপচার', { phone: '01000000001' });

    /* ---------- Courses offered, and what people want to learn ---------- */
    const lesson = async (id: string, category: string, subject: string, level: string, mode: string, group: string, learners: number, schedule: string, extra: string, more: { custom?: string; materials?: string; children?: boolean } = {}) => {
      await d.q(
        `insert into education_posts (post_id, category, subject, custom_subject, level, mode, group_size, learners, schedule, materials, extra, involves_children, guardian_confirmed_at)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::boolean, case when $12::boolean then now() end)`,
        [id, category, subject, more.custom ?? '', level, mode, group, learners, schedule, more.materials ?? '', extra, !!more.children]);
      return id;
    };
    await lesson(await post('teach', 'teacher', 'open', 'rangpur', 'কলেজ রোড', 10), 'creative', 'drawing', 'starting', 'in_person', 'group', 0, 'শুক্রবার ও শনিবার বিকাল ৪টা', '৮ সপ্তাহের কোর্স। পেন্সিল ধরা থেকে শুরু করে রং-তুলির কাজ পর্যন্ত।', { materials: 'খাতা ও পেন্সিল' });
    await lesson(await post('teach', 'teacher', 'open', 'rangpur', 'কলেজ রোড', 34), 'academic', 'english', 'some', 'online', 'any', 0, 'রবি ও মঙ্গলবার রাত ৮টা', '১২টি ক্লাস। সহজ ইংরেজিতে কথা বলা, চিঠি ও ইমেইল লেখা।');
    await lesson(await post('teach', 'teacher', 'open', 'rangpur', 'কলেজ রোড', 58), 'creative', 'singing', 'starting', 'in_person', 'group', 0, 'সোমবার বিকাল ৫টা', 'রবীন্দ্রসংগীত ও লোকগানের হাতেখড়ি। হারমোনিয়াম আমার কাছেই আছে।');
    const code = await lesson(await post('teach', 'donor', 'open', 'dhaka', 'মিরপুর', 16), 'technical', 'programming', 'starting', 'online', 'group', 0, 'শুক্রবার সকাল ১০টা', '১০ সপ্তাহের কোর্স। পাইথন দিয়ে শুরু, শেষে নিজের একটি ছোট প্রজেক্ট।', { materials: 'কম্পিউটার বা মোবাইল' });
    await lesson(await post('teach', 'donor', 'coordinating', 'dhaka', 'মিরপুর', 40), 'academic', 'mathematics', 'some', 'either', 'one', 0, 'শনিবার বিকাল', 'এসএসসি ও এইচএসসির গণিত, একজন একজন করে।');
    await lesson(await post('teach', 'donor', 'open', 'dhaka', 'মিরপুর', 70), 'technical', 'computer', 'starting', 'in_person', 'group', 0, 'বুধবার সন্ধ্যা ৬টা', 'বড়দের জন্য: মোবাইল, ইমেইল ও অনলাইন ফর্ম ব্যবহার শেখা।');

    const drawing = await lesson(await post('learn', 'guardian', 'coordinating', 'rangpur', 'তাজহাট', 26), 'creative', 'drawing', 'starting', 'in_person', 'community', 12, 'শুক্রবার বিকাল ৪টা',
      'আমাদের পাড়ার ৮ থেকে ১২ বছরের কয়েকজন শিশু ছবি আঁকা শিখতে চায়। প্রতি ক্লাসে দুজন অভিভাবক থাকবেন।', { materials: 'রং পেন্সিল, আঁকার খাতা, একটি হোয়াইটবোর্ড', children: true });
    await lesson(await post('learn', 'learner', 'open', 'chattogram', 'আগ্রাবাদ', 12), 'technical', 'graphic', 'starting', 'online', 'one', 1, 'প্রতিদিন রাত ৯টার পর', 'পোস্টার ও লোগো বানানো শিখতে চাই।');
    await lesson(await post('learn', 'giver', 'open', 'sylhet', 'জিন্দাবাজার', 30), 'practical', 'gardening', 'some', 'either', 'any', 2, 'ছুটির দিন সকাল', 'ছাদে সবজি চাষ করতে চাই, গাছ বেশিদিন বাঁচে না।');
    await lesson(await post('learn', 'organization', 'open', 'rangpur', 'কলেজ রোড', 45), 'academic', 'literacy', 'starting', 'in_person', 'community', 15, 'শুক্রবার সন্ধ্যা', 'পাঠাগারে বড়দের জন্য পড়তে ও লিখতে শেখার ক্লাস করতে চাই।', { materials: 'বর্ণমালার বই, খাতা' });
    await lesson(await post('learn', 'seeker', 'open', 'dhaka', 'ধানমন্ডি', 52), 'practical', 'sewing', 'some', 'either', 'one', 1, 'যেকোনো দিন সন্ধ্যা ৭টার পর', 'নিজের কাপড় নিজে মেরামত করতে শিখতে চাই।');

    /* ---------- Things to give, and things people need ---------- */
    const item = async (id: string, owner: Role, category: string, name: string, quantity: number, description: string, give?: { condition: string; delivery: string; photo: string }) => {
      await d.q('insert into item_posts (post_id, category, name, quantity, condition, delivery, description) values ($1,$2,$3,$4,$5,$6,$7)',
        [id, category, name, quantity, give?.condition ?? null, give?.delivery ?? null, description]);
      if (give) await d.q('insert into item_photos (post_id, file_id, position) values ($1,$2,0)', [id, await upload(who[owner], 'item', give.photo)]);
      return id;
    };
    const blanket = await item(await post('give', 'giver', 'available', 'sylhet', 'জিন্দাবাজার', 2), 'giver', 'household', 'নকশি কাঁথা', 3, 'হাতে সেলাই করা, ধুয়ে রাখা আছে। শীতে কারও কাজে লাগলে খুশি হব।', { condition: 'good', delivery: 'either', photo: 'item-blanket.jpg' });
    await item(await post('give', 'giver', 'available', 'sylhet', 'জিন্দাবাজার', 7), 'giver', 'clothing', 'শীতের সোয়েটার', 2, 'একটি লাল, একটি নীল। মাঝারি মাপ।', { condition: 'good', delivery: 'either', photo: 'item-sweaters.jpg' });
    await item(await post('give', 'donor', 'available', 'dhaka', 'মিরপুর', 20), 'donor', 'books', 'গল্পের বই', 5, 'ছোটদের পাঁচটি গল্পের বই।', { condition: 'like_new', delivery: 'pickup', photo: 'item-books.jpg' });
    await item(await post('give', 'seeker', 'available', 'dhaka', 'ধানমন্ডি', 24), 'seeker', 'kitchen', 'থালা ও কাপ', 6, 'ছয়টি থালা ও দুটি কাপ, কোনো দাগ নেই।', { condition: 'like_new', delivery: 'pickup', photo: 'item-plates.jpg' });
    await item(await post('give', 'organization', 'available', 'rangpur', 'কলেজ রোড', 28), 'organization', 'furniture', 'কাঠের চেয়ার', 4, 'একটির পায়া একটু নড়বড়ে।', { condition: 'repair', delivery: 'pickup', photo: 'item-chairs.jpg' });
    await item(await post('give', 'learner', 'available', 'chattogram', 'আগ্রাবাদ', 33), 'learner', 'other', 'বাচ্চাদের সাইকেল', 1, '৭ থেকে ১০ বছরের জন্য। চাকা নতুন।', { condition: 'fair', delivery: 'arranged', photo: 'item-bicycle.jpg' });
    await item(await post('give', 'teacher', 'reserved', 'rangpur', 'কলেজ রোড', 44), 'teacher', 'plants', 'টবের চারা গাছ', 3, 'নিজের বাগানে করা চারা।', { condition: 'good', delivery: 'pickup', photo: 'item-plants.jpg' });
    await item(await post('need', 'guardian', 'open', 'rangpur', 'তাজহাট', 25, drawing), 'guardian', 'education', 'রং পেন্সিল ও আঁকার খাতা', 12, 'ছবি আঁকার ক্লাসের জন্য। অল্প করে দিলেও চলবে।');
    await item(await post('need', 'organization', 'open', 'rangpur', 'কলেজ রোড', 60), 'organization', 'furniture', 'পড়ার টেবিল', 1, 'পাঠাগারের জন্য। পুরোনো হলেও হবে।');
    await item(await post('need', 'learner', 'open', 'chattogram', 'আগ্রাবাদ', 18), 'learner', 'electronics', 'পুরোনো কি-বোর্ড ও মাউস', 1, 'কম্পিউটার শেখার জন্য।');
    await item(await post('need', 'child', 'open', 'rangpur', 'তাজহাট', 22), 'child', 'books', 'পঞ্চম শ্রেণির গাইড বই', 1, '');
    await item(await post('need', 'seeker', 'open', 'dhaka', 'ধানমন্ডি', 48), 'seeker', 'household', 'হুইলচেয়ার', 1, 'কয়েক সপ্তাহের জন্য হলেও চলবে।');

    /* ---------- People answering each other ---------- */
    const comment = (postId: string, from: Role, body: string) => d.q('insert into comments (id, post_id, user_id, body) values ($1,$2,$3,$4)', [newId(), postId, who[from], body]);
    await comment(urgent, 'donor', 'আমাদের বিশ্ববিদ্যালয়ের গ্রুপে শেয়ার করে দিয়েছি।');
    await comment(urgent, 'giver', 'ঢাকায় আমার এক আত্মীয়ের বি পজিটিভ, তাঁকে জানিয়েছি।');
    await comment(drawing, 'teacher', 'শিশুদের বয়স ও আগ্রহ জানালে ক্লাসটা সেভাবে সাজাতে পারব।');
    await comment(code, 'learner', 'আগে কিছু না জানলেও কি যোগ দেওয়া যাবে?');
    await comment(code, 'donor', 'অবশ্যই। একেবারে শুরু থেকে শেখাব।');
    const support = (postId: string, from: Role, kind: string, note: string) => d.q('insert into contributions (id, post_id, user_id, kind, note) values ($1,$2,$3,$4,$5)', [newId(), postId, who[from], kind, note]);
    await support(drawing, 'organization', 'space', 'শুক্রবার বিকালে পাঠাগারের একটি ঘর ব্যবহার করতে পারবেন।');
    await support(drawing, 'giver', 'materials', 'দশ বাক্স রং পেন্সিল কুরিয়ারে পাঠাতে পারি।');

    const talk = async (from: Role, owner: Role, postId: string, kind: string, note: string, lines: [Role, string][]) => {
      await d.q('insert into responses (id, post_id, user_id, note) values ($1,$2,$3,$4)', [newId(), postId, who[from], note]);
      const id = newId();
      const [a, b] = [who[from], who[owner]].sort();
      await d.q('insert into conversations (id, user_a, user_b) values ($1,$2,$3)', [id, a, b]);
      const all: [Role, string][] = [[from, note], ...lines];
      for (const [n, [speaker, body]] of all.entries()) {
        await d.q(
          `insert into messages (id, conversation_id, sender_id, kind, body, post_id, post_kind, created_at, read_at)
           values ($1,$2,$3,$4,$5,$6,$7, now() - make_interval(mins => $8::int), case when $9::boolean then now() end)`,
          [newId(), id, who[speaker], n ? 'text' : 'response', body, n ? null : postId, n ? null : kind, (all.length - n) * 18, n < all.length - 1]);
      }
    };
    await talk('teacher', 'guardian', drawing, 'learn', 'শুক্রবার বিকালে আমার সময় আছে।', [
      ['guardian', 'অনেক ধন্যবাদ। পাঠাগারের ঘরটা পেলে সেখানেই শুরু করা যায়।'], ['teacher', 'দারুণ। আমি আপনাদের সঙ্গে আগে একবার কথা বলে নেব।']]);
    await talk('donor', 'seeker', urgent, 'blood', 'আমি মিরপুরে আছি, দুই ঘণ্টার মধ্যে পৌঁছাতে পারব।', [
      ['seeker', 'অনেক কৃতজ্ঞতা। তৃতীয় তলার রক্তকেন্দ্রে আসবেন।'], ['donor', 'ঠিক আছে, রওনা হচ্ছি।']]);
    await talk('learner', 'donor', code, 'teach', 'শুক্রবারের ক্লাসে যোগ দিতে চাই।', [['donor', 'স্বাগতম। ক্লাসের আগের দিন লিংক পাঠিয়ে দেব।']]);
    await talk('guardian', 'giver', blanket, 'give', 'আমার পাশের বাসার একজন বয়স্ক মানুষের জন্য একটি দরকার।', [['giver', 'অবশ্যই, কুরিয়ারে পাঠিয়ে দিচ্ছি।']]);

    await d.q(`insert into reports (id, reporter_id, target_type, target_id, reason, details) values ($1,$2,'comment',(select id from comments where post_id = $3 order by created_at limit 1),'other',$4)`,
      [newId(), who.guardian, urgent, 'এটি একটি নমুনা অভিযোগ। পরিচালনার পাতা কীভাবে কাজ করে তা দেখানোর জন্য।']);
    await d.q(`insert into contact_messages (id, topic, user_id, name, body) values ($1,'partner',$2,'আলোর পাঠাগার','আমরা আরও কয়েকটি পাঠাগারকে যুক্ত করতে চাই। কীভাবে শুরু করব?')`, [newId(), who.organization]);
  });
}
