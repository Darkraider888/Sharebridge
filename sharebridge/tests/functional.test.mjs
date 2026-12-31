// Functional checks for ShareBridge. The numbers follow the list of workflows the project started from.
import assert from 'node:assert/strict';
import { describe, test, before } from 'node:test';
import { Person, join, bloodRequest, learnRequest, teachOffer, giveItem, needItem, form, certificate, qualification, inDhaka, photoWithGps, received, readMail, Phone } from './client.mjs';

const ok = (r, status = 200) => { assert.equal(r.status, status, JSON.stringify(r.data).slice(0, 300)); return r.data; };
const refused = (r, code, status) => { assert.equal(r.data.error, code); if (status) assert.equal(r.status, status); };
const guest = new Person('guest');
const admin = new Person('admin');

describe('First start', () => {
  test('The private link from the terminal creates the first administrator, once', async () => {
    const code = process.env.SETUP_CODE;
    assert.equal(code.length, 20);
    assert.equal((await guest.get('/setup?code=wrongwrongwrongwrong')).status, 404);
    refused(await guest.post('/api/setup', { code: 'wrongwrongwrongwrong' }), 'not_found', 404);
    assert.equal((await guest.get(`/setup?code=${code}`)).status, 200);
    const details = { code, name: 'Test Admin', login: 'admin@example.test', password: 'admin-password', district: 'dhaka' };
    assert.equal((await admin.post('/api/setup', details)).data.fields.operator, 'required');
    ok(await admin.post('/api/setup', { ...details, operator: 'Test Foundation', email: 'hello@example.test', phone: '01000000099' }));
    assert.equal((await guest.get(`/setup?code=${code}`)).status, 404, 'the link stops working');
    refused(await guest.post('/api/setup', { ...details, login: 'second@example.test', operator: 'X' }), 'not_found', 404);
    assert.equal((await admin.get('/admin')).status, 200);
  });
  test('Visitors see who runs the site, and only an administrator can change it', async () => {
    for (const page of ['/settings/about', '/settings/privacy', '/settings/terms']) assert.match(ok(await guest.get(page)), /Test Foundation/, page);
    const member = await join('Member');
    refused(await member.put('/api/admin/site', { operator: 'Someone else' }), 'not_found', 404);
    assert.equal((await member.get('/admin/site')).status, 404);
    ok(await admin.put('/api/admin/site', { operator: 'New Foundation', email: 'hello@example.test' }));
    assert.match(ok(await guest.get('/settings/about')), /New Foundation/);
  });
  test('Nothing unfinished is left in the texts', async () => {
    for (const lang of ['bn', 'en']) {
      for (const page of ['/settings', '/settings/guide', '/settings/safety', '/settings/emergency', '/settings/contact', '/settings/about', '/settings/guidelines', '/settings/privacy', '/settings/terms']) {
        const html = ok(await new Person('g').cookie('sb_lang', lang).get(page));
        const text = html.slice(html.indexOf('<body'), html.indexOf('<script', html.indexOf('</main>')));
        assert.doesNotMatch(text, /hackathon|হ্যাকাথন|placeholder|will be added here|যোগ করা হবে|\[Team|\[দল|undefined/i, `${page} ${lang}`);
      }
    }
  });
});

describe('Contact and forgotten passwords', () => {
  test('Anyone can write to the team, and the team sees it', async () => {
    ok(await guest.post('/api/contact', { topic: 'partner', name: 'Visitor', reply_to: '01000000055', body: 'Our club would like to join.' }));
    assert.equal((await guest.post('/api/contact', { topic: 'idea', name: 'Visitor', body: 'Something useful' })).data.fields.reply_to, 'required');
    assert.match(ok(await admin.get('/admin/inbox')), /Our club would like to join/);
    assert.equal((await (await join('Curious')).get('/admin/inbox')).status, 404);
  });
  test('With an email address, a link arrives that works once', async () => {
    const login = `forgetful${Date.now()}@example.test`;
    const p = await join('Forgetful', { login });
    assert.deepEqual(ok(await guest.post('/api/auth/forgot', { login })), { by: 'email' });
    assert.deepEqual(ok(await guest.post('/api/auth/forgot', { login: 'nobody@example.test' })), { by: 'email' }, 'the answer does not reveal who has an account');
    const mail = readMail(await received(({ mails }) => mails.find((m) => m.includes(login))));
    const token = mail.match(/\/reset\?token=([\w-]+)/)[1];
    assert.equal(await received(({ mails }) => mails.length === 1), true, 'nothing is sent to unknown addresses');
    assert.equal((await guest.post('/api/auth/reset', { token, password: 'short' })).data.fields.password, 'password_short');
    const back = new Person('back again');
    ok(await back.post('/api/auth/reset', { token, password: 'brand-new-password' }));
    assert.equal((await back.get('/profile/posts')).status, 200, 'signed in at once');
    refused(await p.post('/api/posts', needItem()), 'sign_in', 401);
    refused(await guest.post('/api/auth/reset', { token, password: 'another-password' }), 'link_expired', 410);
    ok(await new Person('x').post('/api/auth/signin', { login, password: 'brand-new-password' }));
  });
  test('With a mobile number, an administrator makes the link; moderators cannot', async () => {
    const login = `010${String(Date.now()).slice(-8)}`;
    await join('Phone user', { login });
    assert.deepEqual(ok(await guest.post('/api/auth/forgot', { login })), { by: 'team' });
    ok(await guest.post('/api/auth/forgot', { login }));
    assert.equal(ok(await admin.get('/admin/inbox')).split(`href="tel:${login}"`).length - 1, 1, 'asking twice makes one entry');
    const helperLogin = `helper${Date.now()}@example.test`;
    const helper = await join('Helper', { login: helperLogin });
    assert.equal((await admin.put('/api/admin/moderators', { login: 'missing@example.test' })).data.fields.login, 'no_account');
    refused(await helper.put('/api/admin/moderators', { login: helperLogin }), 'not_found', 404);
    ok(await admin.put('/api/admin/moderators', { login: helperLogin }));
    assert.doesNotMatch(ok(await helper.get('/admin/inbox')), new RegExp(login), 'moderators do not see private sign-in numbers');
    assert.equal((await helper.get('/admin/team')).status, 404);
    const id = ok(await admin.get('/admin/inbox')).match(/\\"id\\":\\"(\w{14})\\",\\"topic\\":\\"password/)[1];
    refused(await helper.post(`/api/admin/inbox/${id}`), 'not_found', 404);
    const { link } = ok(await admin.post(`/api/admin/inbox/${id}`));
    assert.equal((await guest.get(new URL(link).pathname + new URL(link).search)).status, 200);
    ok(await new Person('y').post('/api/auth/reset', { token: new URL(link).searchParams.get('token'), password: 'phone-password' }));
    ok(await admin.put(`/api/admin/inbox/${id}`, { handled: true }));
    ok(await admin.put('/api/admin/moderators', { remove: true, id: helper.id }));
    assert.equal((await helper.get('/admin')).status, 404);
  });
});

describe('Notifications', { skip: !process.env.PUSH_SERVICE && 'openssl is not installed' }, () => {
  const phoneOf = async (person, prefs) => {
    const phone = new Phone(person.name.replace(/\W/g, ''));
    ok(await person.post('/api/notifications', phone.subscription));
    if (prefs) ok(await person.put('/api/notifications', { replies: true, ...prefs }));
    return phone;
  };
  test('Willing donors hear about requests in their own district and chosen group only', async () => {
    const asker = await join('Asker');
    const near = await join('Near');
    const phones = {
      near: await phoneOf(near, { blood_alerts: true, blood_district: 'feni' }),
      group: await phoneOf(await join('SameGroup'), { blood_alerts: true, blood_district: 'feni', blood_group: 'B-' }),
      other: await phoneOf(await join('OtherGroup'), { blood_alerts: true, blood_district: 'feni', blood_group: 'A+' }),
      far: await phoneOf(await join('Far'), { blood_alerts: true, blood_district: 'bhola' }),
      quiet: await phoneOf(await join('Quiet')),
    };
    ok(await near.put('/api/preferences', { lang: 'en', theme: 'light', text_size: 'normal' }));
    const id = ok(await asker.post('/api/posts', bloodRequest({ blood_group: 'B-', district: 'feni', phone: '01000000077' }))).id;
    const [first] = await phones.near.next();
    assert.equal(first.title, 'B− blood needed', 'in the language this person uses');
    assert.equal(first.url, `/blood/${id}`);
    assert.doesNotMatch(JSON.stringify(first), /01000000077/, 'no phone number on a locked screen');
    assert.match((await phones.group.next())[0].title, /রক্ত প্রয়োজন/);
    const all = await received(({ pushes }) => pushes);
    for (const p of [phones.other, phones.far, phones.quiet]) assert.ok(!all.some((x) => x.path === p.path));
  });
  test('Responses, messages and comments are announced without their words', async () => {
    const a = await join('Asha');
    const b = await join('Babu');
    const phone = await phoneOf(a);
    const id = ok(await a.post('/api/posts', giveItem())).id;
    const { conversation } = ok(await b.post(`/api/posts/${id}/respond`, { note: 'secret note' }));
    await phone.next(1);
    ok(await b.post(`/api/messages/${conversation}`, { body: 'secret words' }));
    await phone.next(2);
    ok(await b.post(`/api/posts/${id}/comments`, { body: 'public words' }));
    const got = await phone.next(3);
    assert.deepEqual(got.map((n) => n.url), [`/profile/messages/${conversation}`, `/profile/messages/${conversation}`, `/secondhome/${id}`]);
    assert.ok(got.every((n) => n.title === 'Babu'));
    assert.doesNotMatch(JSON.stringify(got), /secret|public words/);
    ok(await a.put('/api/notifications', { replies: false }));
    ok(await b.post(`/api/posts/${id}/comments`, { body: 'one more' }));
    await new Promise((r) => setTimeout(r, 600));
    assert.equal((await phone.next(3)).length, 3, 'silent after turning them off');
  });
  test('Only real notification services are contacted, and phones that left are forgotten', async () => {
    const p = await join('Prober');
    for (const endpoint of ['https://internal.example/x', 'http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.evil.example/x', 'https://127.0.0.1/x']) {
      refused(await p.post('/api/notifications', { endpoint, keys: { p256dh: 'a', auth: 'b' } }), 'push_unsupported', 400);
    }
    const gone = await phoneOf(Object.assign(await join('gone'), { name: 'gone' }), { blood_alerts: true, blood_district: 'natore' });
    ok(await p.post('/api/posts', bloodRequest({ district: 'natore' })));
    await received(({ pushes }) => pushes.some((x) => x.path === gone.path));
    await new Promise((r) => setTimeout(r, 300));
    ok(await p.post('/api/posts', bloodRequest({ district: 'natore' })));
    await new Promise((r) => setTimeout(r, 500));
    assert.equal(await received(({ pushes }) => pushes.filter((x) => x.path === gone.path).length), 1);
  });
  test('A child account never gets calls for blood donors', async () => {
    const child = await join('Kid', { account_type: 'child', guardian_name: 'Guardian', pin: '4321', guardian_confirmed: true });
    ok(await child.put('/api/notifications', { blood_alerts: true, blood_district: 'dhaka' }));
    assert.equal(ok(await child.get('/api/notifications')).prefs.blood_alerts, false);
    refused(await child.put('/api/profile/pin', { pin: '1111', next_pin: '5678' }), 'guardian_pin_wrong', 403);
    ok(await child.put('/api/profile/pin', { pin: '4321', next_pin: '5678' }));
    ok(await child.post('/api/posts', needItem({ pin: '5678' })));
  });
});

describe('Language and appearance', () => {
  test('1. A first visit opens in Bangla, even when the browser asks for English', async () => {
    const html = ok(await new Person('new').get('/', { 'accept-language': 'en-US,en;q=0.9' }));
    assert.match(html, /<html[^>]*lang="bn"[^>]*data-theme="light"/);
    assert.match(html, /রক্তের সন্ধান/);
    assert.doesNotMatch(html, /Blood Connect/);
  });
  test('2, 3. Switching to English changes every kind of page, and back again', async () => {
    const p = new Person('switcher').cookie('sb_lang', 'en');
    for (const [path, word] of [['/', 'Blood Connect'], ['/blood', 'I Need Blood'], ['/knowledge', 'I Want to Learn'], ['/secondhome', 'I Want to Give'], ['/settings', 'Appearance'], ['/signup', 'Create account']]) {
      assert.match(ok(await p.get(path)), new RegExp(word), path);
    }
    p.cookie('sb_lang', 'bn');
    assert.match(ok(await p.get('/settings')), /লেখার আকার/);
  });
  test('4, 5. Language, theme and text size are saved to the account and return on another device', async () => {
    const login = `prefs${Date.now()}@example.test`;
    const p = await join('Prefs', { login });
    ok(await p.put('/api/preferences', { lang: 'en', theme: 'dark', text_size: 'xlarge' }));
    const device = new Person('second device');
    ok(await device.post('/api/auth/signin', { login, password: 'test-password' }));
    assert.match(ok(await device.get('/')), /<html[^>]*lang="en"[^>]*data-theme="dark"[^>]*data-size="xlarge"/);
  });
  test('The home page has exactly five controls', async () => {
    const html = ok(await guest.get('/'));
    const body = html.slice(html.indexOf('<body'), html.indexOf('<script', html.indexOf('</main>')));
    assert.equal((body.match(/<(a|button|input|select)[\s>]/g) ?? []).length, 5);
    for (const href of ['/profile', '/settings', '/blood', '/knowledge', '/secondhome']) assert.match(body, new RegExp(`href="${href}"`));
  });
});

describe('Blood Connect', () => {
  let owner, donor, withNumbers, without;
  before(async () => {
    owner = await join('Owner');
    donor = await join('Donor');
    ok(await owner.put('/api/profile', { name: 'Owner', district: 'dhaka', private_contact: '01099999999' }));
  });
  test('1, 3. A request with phone and WhatsApp numbers is public and shows them', async () => {
    withNumbers = ok(await owner.post('/api/posts', bloodRequest({ contact_name: 'Test Contact', phone: '+880 1000-000011', whatsapp: '০১০০০০০০০১২' }))).id;
    const post = ok(await guest.get(`/api/posts/${withNumbers}`));
    assert.equal(post.blood.phone, '01000000011');
    assert.equal(post.blood.whatsapp, '01000000012', 'Bangla digits are understood');
    const html = ok(await guest.get(`/blood/${withNumbers}`));
    assert.match(html, /href="tel:01000000011"/);
    assert.match(html, /href="https:\/\/wa\.me\/8801000000012"/);
  });
  test('2, 4. A request without numbers is accepted and shows no contact section', async () => {
    without = ok(await owner.post('/api/posts', bloodRequest())).id;
    const html = ok(await guest.get(`/blood/${without}`));
    assert.doesNotMatch(html, /tel:|wa\.me/);
    assert.match(html, /কোনো নম্বর দেওয়া হয়নি|কোনো নম্বর দেওয়া হয়নি/);
  });
  test('5. A private profile number or sign-in address never appears anywhere public', async () => {
    for (const path of [`/blood/${without}`, `/api/posts/${without}`, `/u/${owner.id}`, '/blood', '/api/posts?kind=blood']) {
      const body = JSON.stringify((await guest.get(path)).data);
      assert.doesNotMatch(body, /01099999999|example\.test/, path);
    }
    assert.doesNotMatch(ok(await owner.get('/blood/new')), /01099999999/, 'not filled in for the owner either');
  });
  test('10. Guests can open the list, one request and its link preview without an account', async () => {
    const html = ok(await guest.get(`/blood/${withNumbers}`));
    assert.match(html, /property="og:title" content="[^"]*O\+/);
    assert.doesNotMatch(html.match(/<head>.*<\/head>/s)[0], /01000000011/, 'numbers stay out of link previews');
  });
  test('Responding, commenting and messaging need an account', async () => {
    refused(await guest.post(`/api/posts/${without}/respond`), 'sign_in', 401);
    refused(await guest.post(`/api/posts/${without}/comments`, { body: 'hello' }), 'sign_in', 401);
    refused(await guest.post('/api/messages', { to: owner.id, body: 'hello' }), 'sign_in', 401);
  });
  test('12. A donor can respond once to a specific request, and the owner is told', async () => {
    const r = ok(await donor.post(`/api/posts/${without}/respond`, { note: 'I live nearby' }));
    refused(await donor.post(`/api/posts/${without}/respond`), 'already', 409);
    refused(await owner.post(`/api/posts/${without}/respond`), 'own_post');
    assert.ok(ok(await owner.get('/api/unread')).messages >= 1);
    const talk = ok(await owner.get(`/api/messages/${r.conversation}`));
    assert.equal(talk.messages[0].post.id, without);
    assert.match(ok(await owner.get(`/blood/${without}`)), /I live nearby/);
    assert.doesNotMatch(ok(await guest.get(`/blood/${without}`)), /I live nearby/, 'only the owner sees who responded');
  });
  test('13. Comments and private messages reach the other person and stay', async () => {
    ok(await donor.post(`/api/posts/${without}/comments`, { body: 'আমি শেয়ার করেছি' }));
    assert.ok(ok(await guest.get(`/blood/${without}`)).includes('আমি শেয়ার করেছি'.normalize('NFC')));
    const sent = ok(await donor.post('/api/messages', { to: owner.id, body: 'When should I come?', post: without }));
    const inbox = ok(await owner.get('/api/messages')).conversations;
    assert.equal(inbox.length, 1, 'one conversation for each pair of people');
    ok(await owner.post(`/api/messages/${sent.conversation}`, { body: 'At 5 PM' }));
    assert.equal(ok(await donor.get(`/api/messages/${sent.conversation}`)).messages.at(-1).body, 'At 5 PM');
  });
  test('Filtering by blood group and district', async () => {
    ok(await owner.post('/api/posts', bloodRequest({ blood_group: 'AB-', district: 'bhola' })));
    const found = ok(await guest.get('/api/posts?kind=blood&group=AB-&district=bhola')).posts;
    assert.equal(found.length, 1);
    assert.equal(ok(await guest.get('/api/posts?kind=blood&group=A-&district=bhola')).posts.length, 0);
  });
  test('Contact details can be edited and removed later', async () => {
    ok(await owner.put(`/api/posts/${withNumbers}`, bloodRequest({ phone: '01000000013' })));
    const b = ok(await guest.get(`/api/posts/${withNumbers}`)).blood;
    assert.deepEqual([b.phone, b.whatsapp, b.contact_name], ['01000000013', '', '']);
  });
  test('14, 15, 16. Resolving hides numbers, refuses responses, and the same link shows the new status', async () => {
    refused(await donor.put(`/api/posts/${withNumbers}/status`, { status: 'resolved' }), 'forbidden', 403);
    ok(await owner.put(`/api/posts/${withNumbers}/status`, { status: 'resolved' }));
    const post = ok(await guest.get(`/api/posts/${withNumbers}`));
    assert.deepEqual([post.status, post.blood.phone], ['resolved', '']);
    const html = ok(await guest.get(`/blood/${withNumbers}`));
    assert.match(html, /প্রয়োজন পূরণ হয়েছে|প্রয়োজন পূরণ হয়েছে/);
    assert.doesNotMatch(html, /01000000013|শেয়ার করুন<|আমি রক্ত দিতে আগ্রহী/);
    refused(await donor.post(`/api/posts/${withNumbers}/respond`), 'closed', 409);
    assert.ok(!ok(await guest.get('/api/posts?kind=blood')).posts.some((p) => p.id === withNumbers));
  });
  test('Mistakes are explained field by field', async () => {
    const bad = await owner.post('/api/posts', bloodRequest({ blood_group: 'Z', units: 0, hospital: '', phone: '123', ...inDhaka(-3), consent: false }));
    assert.equal(bad.status, 422);
    assert.deepEqual(bad.data.fields, { blood_group: 'choose_one', units: 'number_range', hospital: 'required', phone: 'phone_invalid', needed_date: 'time_past', consent: 'consent_required' });
  });
});

describe('KnowledgeShare', () => {
  let educator, learner, offer, request, academic;
  before(async () => {
    educator = await join('Educator', { account_type: 'volunteer' });
    learner = await join('Learner');
  });
  test('1, 2. Learners can ask for academic, creative and self-described subjects', async () => {
    ok(await learner.post('/api/posts', learnRequest()));
    request = ok(await learner.post('/api/posts', learnRequest({ category: 'creative', subject: 'drawing', materials: 'Colour pencils' }))).id;
    const own = ok(await learner.post('/api/posts', learnRequest({ category: 'practical', subject: 'custom', custom_subject: 'Bicycle repair' }))).id;
    assert.match(ok(await guest.get(`/knowledge/${own}`)), /Bicycle repair/);
  });
  test('Without a certificate nobody can offer teaching', async () => {
    refused(await educator.post('/api/posts', teachOffer()), 'certificate_required', 409);
    assert.match(ok(await educator.get('/knowledge/teach/new')), /আগে শিক্ষাগত সনদ যোগ করুন/);
  });
  test('3. A certificate needs consent, and its hidden data is removed', async () => {
    ok(await educator.put('/api/educator', qualification));
    assert.equal((await educator.post('/api/documents', certificate({ consent: 'no' }))).data.fields.consent, 'consent_required');
    assert.equal((await educator.post('/api/documents', certificate({ covered: 'no' }))).data.fields.covered, 'consent_required');
    academic = ok(await educator.post('/api/documents', certificate())).id;
    const src = ok(await guest.get(`/u/${educator.id}`)).match(/\/files\/(\w+)/)[1];
    const file = ok(await guest.get(`/files/${src}`)).toString('latin1');
    assert.doesNotMatch(file, /SECRET-GPS|TRAILING-ORIGINAL/);
    assert.match(photoWithGps().toString('latin1'), /SECRET-GPS/, 'the test photo really contained it');
  });
  test('A skill certificate alone is not enough for teaching', async () => {
    const other = await join('Musician');
    ok(await other.put('/api/educator', qualification));
    ok(await other.post('/api/documents', certificate({ category: 'skill', doc_type: 'music', title: 'Music' })));
    refused(await other.post('/api/posts', teachOffer()), 'certificate_required', 409);
  });
  test('4, 6. With it, an offer is published at once with no approval step', async () => {
    ok(await educator.post('/api/documents', certificate({ category: 'skill', doc_type: 'music', title: 'Music course' })));
    ok(await educator.post('/api/documents', certificate({ category: 'work', doc_type: 'sample', title: 'Recording day' })));
    offer = ok(await educator.post('/api/posts', teachOffer())).id;
    assert.ok(ok(await guest.get('/api/posts?kind=teach')).posts.some((p) => p.id === offer));
  });
  test('5, 7, 8. Everyone can review the profile, and the badge claims nothing more than it should', async () => {
    const html = ok(await guest.get(`/u/${educator.id}`));
    for (const word of ['Test College', 'HSC (test)', 'Music course', 'Recording day', 'শিক্ষাগত সনদ প্রদান করা হয়েছে'.normalize('NFC')]) assert.ok(html.normalize('NFC').includes(word), word);
    const en = ok(await new Person('g').cookie('sb_lang', 'en').get(`/u/${educator.id}`));
    assert.match(en, /Certificate Provided/);
    assert.match(en, /has not checked whether it is genuine/);
  });
  test('Hiding or deleting the only certificate pauses offers until there is one again', async () => {
    const file = ok(await guest.get(`/u/${educator.id}`)).match(/\/files\/(\w+)/)[1];
    ok(await educator.patch(`/api/documents/${academic}`, { published: false }));
    assert.equal((await guest.get(`/files/${file}`)).status, 404, 'an unpublished document is closed to others');
    assert.equal((await learner.get(`/files/${file}`)).status, 404);
    assert.equal((await educator.get(`/files/${file}`)).status, 200);
    assert.ok(!ok(await guest.get('/api/posts?kind=teach')).posts.some((p) => p.id === offer));
    refused(await learner.post(`/api/posts/${offer}/respond`), 'closed', 409);
    ok(await educator.del(`/api/documents/${academic}`));
    refused(await educator.post('/api/posts', teachOffer()), 'certificate_required', 409);
    ok(await educator.post('/api/documents', certificate({ title: 'HSC again' })));
    assert.ok(ok(await guest.get('/api/posts?kind=teach')).posts.some((p) => p.id === offer));
  });
  test('9, 10. Educator and learner arrange lessons directly, with no organization involved', async () => {
    const r = ok(await educator.post(`/api/posts/${request}/respond`, { note: 'Friday suits me' }));
    ok(await learner.post(`/api/messages/${r.conversation}`, { body: 'Friday at 4 then' }));
    ok(await learner.put(`/api/posts/${request}/status`, { status: 'coordinating' }));
  });
  test('11. Children: adults must take responsibility, and strangers cannot reach a child directly', async () => {
    assert.equal((await learner.post('/api/posts', learnRequest({ involves_children: true }))).data.fields.guardian_confirmed, 'guardian_required');
    assert.equal((await guest.post('/api/auth/signup', { account_type: 'child', name: 'Child', login: 'c@example.test', password: 'test-password', district: 'dhaka', agree: true })).status, 422);
    const child = await join('Child', { account_type: 'child', guardian_name: 'Guardian', pin: '4321', guardian_confirmed: true });
    refused(await child.post('/api/posts', learnRequest()), 'guardian_pin', 403);
    refused(await child.post('/api/posts', learnRequest({ pin: '0000' })), 'guardian_pin_wrong', 403);
    const post = ok(await child.post('/api/posts', learnRequest({ pin: '4321' }))).id;
    assert.equal(ok(await guest.get(`/api/posts/${post}`)).edu.involves_children, true);
    refused(await child.post('/api/posts', teachOffer({ pin: '4321' })), 'child_teach', 403);

    const { conversation } = ok(await educator.post('/api/messages', { to: child.id, body: 'secret words from a stranger' }));
    const waiting = JSON.stringify([ok(await child.get(`/api/messages/${conversation}`)), ok(await child.get('/api/messages'))]) + ok(await child.get(`/profile/messages/${conversation}`));
    assert.doesNotMatch(waiting, /secret words/, 'nothing is shown before the guardian agrees');
    refused(await educator.post(`/api/messages/${conversation}`, { body: 'again' }), 'awaiting_guardian', 403);
    refused(await child.post(`/api/messages/${conversation}`, { body: 'hi' }), 'guardian_pin', 403);
    refused(await child.post(`/api/messages/${conversation}/approve`, { pin: '1111' }), 'guardian_pin_wrong', 403);
    ok(await child.post(`/api/messages/${conversation}/approve`, { pin: '4321' }));
    assert.equal(ok(await child.get(`/api/messages/${conversation}`)).messages[0].body, 'secret words from a stranger');
    const adult = await join('Another adult');
    refused(await child.post('/api/messages', { to: adult.id, body: 'hello' }), 'guardian_pin', 403);
  });
  test('12. A learning request can be linked to SecondHome', async () => {
    const need = ok(await learner.post('/api/posts', needItem({ name: 'Colour pencils', linked_post_id: request }))).id;
    assert.equal(ok(await guest.get(`/api/posts/${need}`)).linked_to.id, request);
    assert.equal(ok(await guest.get(`/api/posts/${request}`)).linked_from[0].id, need);
  });
});

describe('SecondHome', () => {
  let giver, taker, item;
  before(async () => { giver = await join('Giver'); taker = await join('Taker'); });
  test('1, 3. Offering an item with a photo', async () => {
    const photo = ok(await giver.post('/api/files', form({ purpose: 'item' }))).id;
    assert.equal((await guest.get(`/files/${photo}`)).status, 404, 'not public before it is used');
    item = ok(await giver.post('/api/posts', giveItem({ photos: [photo] }))).id;
    assert.deepEqual(ok(await guest.get(`/api/posts/${item}`)).item.photos, [photo]);
    assert.equal((await guest.get(`/files/${photo}`)).status, 200);
    const stolen = ok(await taker.post('/api/posts', giveItem({ photos: [photo] }))).id;
    assert.deepEqual(ok(await guest.get(`/api/posts/${stolen}`)).item.photos, [], "someone else's photo cannot be attached");
  });
  test('2. Requesting an item needs no explanation', async () => {
    const need = ok(await taker.post('/api/posts', needItem())).id;
    ok(await giver.post(`/api/posts/${need}/respond`));
    ok(await taker.put(`/api/posts/${need}/status`, { status: 'fulfilled' }));
  });
  test('4, 5. Giver and taker talk and arrange the handover', async () => {
    const r = ok(await taker.post(`/api/posts/${item}/respond`));
    ok(await giver.post(`/api/messages/${r.conversation}`, { body: 'Collect it tomorrow' }));
  });
  test('6. Available, reserved, handed over', async () => {
    for (const status of ['reserved', 'available', 'handed_over']) {
      ok(await giver.put(`/api/posts/${item}/status`, { status }));
      assert.equal(ok(await guest.get(`/api/posts/${item}`)).status, status);
    }
    assert.equal((await giver.put(`/api/posts/${item}/status`, { status: 'resolved' })).status, 422, 'only statuses that fit this kind of post');
  });
  test('Searching finds words in posts, and subjects in either language', async () => {
    const id = ok(await giver.post('/api/posts', giveItem({ name: 'Blue bicycle', description: 'For a ten year old' }))).id;
    const find = async (q, kind = 'give') => ok(await guest.get(`/api/posts?kind=${kind}&q=${encodeURIComponent(q)}`)).posts.map((p) => p.id);
    assert.deepEqual(await find('bicycle'), [id]);
    assert.deepEqual(await find('ten year'), [id]);
    assert.deepEqual(await find('100%'), []);
    const maths = ok(await taker.post('/api/posts', learnRequest())).id;
    assert.ok((await find('গণিত', 'learn')).includes(maths));
    assert.ok((await find('mathem', 'learn')).includes(maths));
  });
  test('Unsafe items and files that are not pictures are refused', async () => {
    assert.equal((await giver.post('/api/posts', giveItem({ name: 'Old pistol' }))).data.fields.name, 'item_not_allowed');
    assert.equal((await giver.post('/api/posts', giveItem({ item_confirmed: false }))).status, 422);
    refused(await giver.post('/api/files', form({ purpose: 'item' }, Buffer.from('<svg onload="alert(1)">'), 'image/jpeg')), 'file_type', 415);
    refused(await giver.post('/api/files', form({ purpose: 'item' }, Buffer.alloc(3_200_000, 1))), 'file_large', 413);
  });
});

describe('Shared functionality', () => {
  let a, b, stranger;
  before(async () => { a = await join('Person A'); b = await join('Person B'); stranger = await join('Stranger'); });
  test('1. Editing a profile and managing posts', async () => {
    ok(await a.put('/api/profile', { name: 'New Name', district: 'sylhet', bio: 'Hello there' }));
    assert.match(ok(await guest.get(`/u/${a.id}`)), /New Name.*Hello there/s);
    const id = ok(await a.post('/api/posts', giveItem())).id;
    refused(await b.put(`/api/posts/${id}`, giveItem({ name: 'Changed' })), 'forbidden', 403);
    refused(await b.del(`/api/posts/${id}`), 'forbidden', 403);
    ok(await a.put(`/api/posts/${id}`, giveItem({ name: 'Better chairs' })));
    assert.match(ok(await a.get('/profile/posts')), /Better chairs/);
    ok(await a.del(`/api/posts/${id}`));
    assert.equal((await guest.get(`/secondhome/${id}`)).status, 404);
  });
  test('2. An organization can add its support to someone else’s request', async () => {
    const org = await join('Test Library', { account_type: 'organization', org_type: 'community' });
    const id = ok(await a.post('/api/posts', learnRequest())).id;
    ok(await org.post(`/api/posts/${id}/contributions`, { kind: 'space', note: 'A room on Fridays' }));
    ok(await b.post(`/api/posts/${id}/contributions`, { kind: 'time', note: 'I can help too' }));
    const html = ok(await guest.get(`/knowledge/${id}`));
    assert.match(html, /Test Library/);
    assert.match(html, /A room on Fridays/);
  });
  test('4. Nobody else can read or write in a private conversation', async () => {
    const { conversation } = ok(await a.post('/api/messages', { to: b.id, body: 'only for B' }));
    for (const who of [stranger, guest]) {
      assert.ok([401, 404].includes((await who.get(`/api/messages/${conversation}`)).status));
      assert.ok([401, 404].includes((await who.post(`/api/messages/${conversation}`, { body: 'x' })).status));
      assert.doesNotMatch(String((await who.get(`/profile/messages/${conversation}`)).data), /only for B/);
    }
  });
  test('Blocking stops messages in both directions, and can be undone', async () => {
    ok(await b.put('/api/blocks', { user: a.id, blocked: true }));
    refused(await a.post('/api/messages', { to: b.id, body: 'hello?' }), 'blocked', 403);
    refused(await b.post('/api/messages', { to: a.id, body: 'hello?' }), 'blocked', 403);
    ok(await b.put('/api/blocks', { user: a.id, blocked: false }));
    ok(await a.post('/api/messages', { to: b.id, body: 'hello again' }));
  });
  test('Text from people is shown as text and never runs as code', async () => {
    const id = ok(await a.post('/api/posts', giveItem({ description: '<script>alert("x")</script> <img src=x onerror=alert(1)>' }))).id;
    const html = ok(await guest.get(`/secondhome/${id}`));
    assert.doesNotMatch(html, /<script>alert|<img src=x/);
  });
  test('Database commands typed into forms and filters are harmless', async () => {
    const odd = `'); drop table posts; --`;
    ok(await a.post('/api/posts', giveItem({ name: odd })));
    ok(await guest.get(`/api/posts?kind=give&category=${encodeURIComponent(odd)}&district=${encodeURIComponent(odd)}`));
    assert.ok(ok(await guest.get('/api/posts?kind=give')).posts.length > 0);
  });
  test('Changes sent from another website are refused', async () => {
    refused(await a.post('/api/posts', giveItem(), { origin: 'https://other-site.example' }), 'forbidden', 403);
  });
  test('Signing in only ever leads back into ShareBridge', async () => {
    for (const next of ['https://evil.example', '//evil.example', '/\\evil.example']) {
      const r = await a.get(`/signin?next=${encodeURIComponent(next)}`);
      assert.doesNotMatch(r.headers.get('location') ?? '', /evil/);
    }
  });
  test('Guessing passwords is stopped', async () => {
    const login = `guess${Date.now()}@example.test`;
    await join('Target', { login });
    const codes = [];
    for (let i = 0; i < 9; i++) codes.push((await new Person('x').post('/api/auth/signin', { login, password: `wrong-${i}` })).data.error);
    assert.equal(codes[0], 'wrong_login');
    assert.equal(codes.at(-1), 'too_many');
  });
  test('Changing a password signs out other devices, and deleting an account removes its data', async () => {
    const login = `leaver${Date.now()}@example.test`;
    const p = await join('Leaver', { login });
    const other = new Person('other device');
    ok(await other.post('/api/auth/signin', { login, password: 'test-password' }));
    const post = ok(await p.post('/api/posts', bloodRequest())).id;
    refused(await p.put('/api/profile/password', { current: 'nope', next: 'new-password' }), 'wrong_password', 403);
    ok(await p.put('/api/profile/password', { current: 'test-password', next: 'new-password' }));
    refused(await other.post('/api/posts', needItem()), 'sign_in', 401);
    ok(await p.del('/api/profile', { current: 'new-password' }));
    assert.equal((await guest.get(`/u/${p.id}`)).status, 404);
    assert.equal((await guest.get(`/blood/${post}`)).status, 404);
  });
});

describe('Reports and moderation', () => {
  test('A report reaches a moderator, who can hide and restore a post or suspend a person', async () => {
    const bad = await join('Bad actor');
    const reporter = await join('Reporter');
    const post = ok(await bad.post('/api/posts', needItem({ name: 'Reported thing' }))).id;
    const { conversation } = ok(await bad.post('/api/messages', { to: reporter.id, body: 'send me money' }));
    ok(await reporter.post(`/api/messages/${conversation}`, { body: 'my private answer' }));
    ok(await reporter.post('/api/reports', { target_type: 'post', target_id: post, reason: 'fraud' }));
    ok(await reporter.post('/api/reports', { target_type: 'user', target_id: bad.id, reason: 'money', from_chat: true }));

    refused(await reporter.get('/api/reports'), 'not_found', 404);
    assert.equal((await reporter.get('/admin/reports')).status, 404, 'the page does not exist for anyone else');
    const modLogin = `mod${Date.now()}@example.test`;
    const mod = await join('Moderator', { login: modLogin });
    ok(await admin.put('/api/admin/moderators', { login: modLogin }));
    const reports = ok(await mod.get('/api/reports')).reports;
    const aboutPost = reports.find((r) => r.target_id === post);
    const aboutPerson = reports.find((r) => r.target_id === bad.id);
    assert.match(aboutPerson.evidence, /send me money/);
    assert.doesNotMatch(aboutPerson.evidence, /my private answer/, "the reporter's own words are not shown");
    assert.equal((await mod.get(`/api/messages/${conversation}`)).status, 404, 'moderators cannot open private conversations');

    ok(await mod.put(`/api/reports/${aboutPost.id}`, { action: 'hide_post' }));
    assert.equal((await guest.get(`/secondhome/${post}`)).status, 404);
    ok(await mod.put(`/api/reports/${aboutPost.id}`, { action: 'restore_post' }));
    assert.equal((await guest.get(`/secondhome/${post}`)).status, 200);
    ok(await mod.put(`/api/reports/${aboutPerson.id}`, { action: 'suspend_user' }));
    refused(await bad.post('/api/posts', needItem()), 'sign_in', 401);
    assert.equal((await guest.get(`/secondhome/${post}`)).status, 404);
  });
});

describe('Demo accounts', () => {
  test('The sign-in page offers one account for each role, and every one of them works', async () => {
    const html = ok(await guest.get('/signin'));
    const found = [...html.matchAll(/\\"role\\":\\"(\w+)\\",\\"name\\":\\"[^"]*?\\",\\"login\\":\\"(\d+)\\",\\"password\\":\\"([^"\\]+)/g)];
    assert.deepEqual(found.map((m) => m[1]), ['seeker', 'donor', 'teacher', 'learner', 'guardian', 'giver', 'organization', 'child']);
    for (const [, role, login, password] of found) {
      const p = new Person(role);
      ok(await p.post('/api/auth/signin', { login, password }));
      assert.equal((await p.get('/profile')).status, 200, role);
      assert.equal((await p.get('/admin')).status, 404, `${role} has no access to the admin area`);
      refused(await p.del('/api/profile', { current: password }), 'demo_account', 403);
    }
  });
  test('Nothing about the administrator is shown to visitors', async () => {
    for (const page of ['/signin', '/signup', '/settings/about', '/settings/help', '/forgot']) assert.doesNotMatch(String((await guest.get(page)).data), /admin@sharebridge/i, page);
  });
  test('There are sample courses, blood requests and items to look at', async () => {
    for (const [kind, least] of [['blood', 7], ['teach', 6], ['learn', 5], ['give', 7], ['need', 5]]) {
      assert.ok(ok(await guest.get(`/api/posts?kind=${kind}`)).posts.filter((p) => p.is_demo).length >= least, kind);
    }
  });
});

describe('The administrator manages members and posts', () => {
  const details = (more = {}) => ({ account_type: 'individual', role: 'member', name: 'Added Person', login: '01055550001', district: 'dhaka', area: '', ...more });
  let id;
  test('Sees how many members there are, finds one by number, and sees the details', async () => {
    const member = await join('Findable', { login: '01055550099' });
    ok(await member.put('/api/profile', { name: 'Findable', district: 'pabna', private_contact: 'call my brother' }));
    const list = ok(await admin.get('/admin/users?q=%2B880%201055-550099'));
    assert.match(list, /01055550099/);
    const card = ok(await admin.get(`/admin/users/${member.id}`));
    assert.match(card, /call my brother/);
    assert.doesNotMatch(card, /scrypt/, 'not even the stored form of a password is sent');
    const total = Number(ok(await admin.get('/admin')).match(/\\"members\\":(\d+)/)[1]);
    assert.ok(total > 20);
    for (const who of [member, guest]) {
      const answer = await who.get('/admin/users');
      assert.equal(answer.status, 404);
      assert.ok(!answer.data.includes('01055550099'), 'no numbers for anyone else');
    }
  });
  test('Adds a member, changes everything about them, and the new sign-in works', async () => {
    id = ok(await admin.post('/api/admin/users', { ...details(), password: 'first-password' })).id;
    refused(await admin.post('/api/admin/users', { ...details(), password: 'first-password' }), 'login_taken', 409);
    ok(await new Person('p').post('/api/auth/signin', { login: '01055550001', password: 'first-password' }));
    ok(await admin.put(`/api/admin/users/${id}`, details({ account_type: 'organization', org_type: 'ngo', name: 'Changed Name', login: 'changed@example.test', district: 'sylhet', bio: 'New words', password: 'second-password' })));
    const p = new Person('p');
    refused(await p.post('/api/auth/signin', { login: 'changed@example.test', password: 'first-password' }), 'wrong_login', 401);
    ok(await p.post('/api/auth/signin', { login: 'changed@example.test', password: 'second-password' }));
    assert.match(ok(await guest.get(`/u/${id}`)), /Changed Name.*New words/s);
    assert.equal((await admin.put(`/api/admin/users/${id}`, details({ login: '01055550099' }))).data.fields.login, 'login_used');
  });
  test('Posts for a member, and edits, hides and deletes any post', async () => {
    const post = ok(await admin.post('/api/posts', giveItem({ owner: id, name: 'Posted by phone' }))).id;
    assert.equal(ok(await guest.get(`/api/posts/${post}`)).owner.id, id);
    refused(await admin.post('/api/posts', teachOffer({ owner: id })), 'certificate_required', 409);
    ok(await admin.put(`/api/posts/${post}`, giveItem({ name: 'Corrected name' })));
    ok(await admin.put(`/api/posts/${post}/status`, { status: 'reserved' }));
    assert.deepEqual([(await guest.get(`/api/posts/${post}`)).data.item.name, (await guest.get(`/api/posts/${post}`)).data.owner.id], ['Corrected name', id]);
    ok(await admin.patch(`/api/admin/posts/${post}`, { hidden: true }));
    assert.equal((await guest.get(`/secondhome/${post}`)).status, 404);
    assert.match(ok(await admin.get('/admin/posts?q=Corrected')), /Corrected name/, 'hidden posts are still in the admin list');
    ok(await admin.patch(`/api/admin/posts/${post}`, { hidden: false }));
    const { id: comment } = ok(await (await join('Talker')).post(`/api/posts/${post}/comments`, { body: 'rude words' }));
    ok(await admin.del(`/api/comments/${comment}`));
    ok(await admin.del(`/api/posts/${post}`));
    assert.equal((await guest.get(`/secondhome/${post}`)).status, 404);
  });
  test('Suspends, restores and deletes a member, but never the own account', async () => {
    const login = { login: 'changed@example.test', password: 'second-password' };
    ok(await admin.patch(`/api/admin/users/${id}`, { suspended: true }));
    refused(await new Person('p').post('/api/auth/signin', login), 'suspended', 403);
    ok(await admin.patch(`/api/admin/users/${id}`, { suspended: false }));
    ok(await new Person('p').post('/api/auth/signin', login));
    const me = ok(await admin.get('/profile')).match(/href="\/u\/(\w+)"/)[1];
    refused(await admin.del(`/api/admin/users/${me}`), 'own_account', 400);
    refused(await admin.patch(`/api/admin/users/${me}`, { suspended: true }), 'own_account', 400);
    assert.equal((await admin.put(`/api/admin/users/${me}`, details({ login: 'admin@example.test' }))).data.fields.role, 'own_role');
    ok(await admin.del(`/api/admin/users/${id}`));
    assert.equal((await guest.get(`/u/${id}`)).status, 404);
  });
  test('Nobody else can do any of this, whatever they send', async () => {
    const member = await join('Ordinary');
    const other = await join('Other');
    const demo = ok(await guest.get('/api/posts?kind=give')).posts[0];
    for (const [method, path, body] of [
      ['POST', '/api/admin/users', { ...details({ login: '01055550777' }), password: 'some-password' }], ['PUT', `/api/admin/users/${other.id}`, details({ role: 'admin' })], ['PUT', `/api/admin/users/${member.id}`, details({ role: 'admin' })],
      ['PATCH', `/api/admin/users/${other.id}`, { suspended: true }], ['DELETE', `/api/admin/users/${other.id}`], ['PUT', `/api/admin/users/${other.id}/educator`, qualification], ['PATCH', `/api/admin/posts/${demo.id}`, { hidden: true }], ['DELETE', '/api/admin/demo'],
    ]) refused(await member.send(method, path, body), 'not_found', 404);
    refused(await member.put(`/api/posts/${demo.id}`, giveItem()), 'forbidden', 403);
    const mine = ok(await member.post('/api/posts', giveItem({ owner: other.id }))).id;
    assert.equal(ok(await guest.get(`/api/posts/${mine}`)).owner.id, member.id, 'an "owner" sent by a member is ignored');
  });
});

describe('Every page opens in both languages', () => {
  test('for guests and signed-in people', async () => {
    const pages = ['/', '/blood', '/knowledge', '/knowledge/learn', '/knowledge/teach', '/secondhome', '/secondhome/need', '/secondhome/give', '/settings', '/settings/guide', '/settings/safety', '/settings/emergency', '/settings/contact', '/settings/about', '/settings/guidelines', '/settings/privacy', '/settings/terms', '/settings/install', '/settings/notifications', '/forgot', '/reset', '/profile', '/signin', '/signup', '/manifest.webmanifest', '/robots.txt', '/sw.js', '/offline.html'];
    const inside = ['/blood/new', '/knowledge/learn/new', '/knowledge/teach/new', '/secondhome/need/new', '/secondhome/give/new', '/profile', '/profile/edit', '/profile/posts', '/profile/messages', '/profile/educator'];
    const member = await join('Visitor');
    for (const lang of ['bn', 'en']) {
      for (const p of pages) assert.equal((await new Person('g').cookie('sb_lang', lang).get(p)).status, 200, `${p} ${lang}`);
      member.cookie('sb_lang', lang);
      for (const p of inside) assert.equal((await member.get(p)).status, 200, `${p} ${lang}`);
    }
    for (const p of inside.filter((x) => x !== '/profile')) assert.equal((await guest.get(p)).status, 307, `${p} asks guests to sign in`);
    assert.equal((await guest.get('/blood/doesnotexist')).status, 404);
    for (const p of ['/admin', '/admin/reports', '/admin/inbox', '/admin/site', '/admin/team', '/admin/users', '/admin/users/new', `/admin/users/${member.id}`, '/admin/posts']) {
      assert.equal((await member.get(p)).status, 404, `${p} is hidden from members`);
      assert.equal((await admin.get(p)).status, 200, p);
    }
  });
});

describe('Going live', () => {
  test('One button removes every demo account and post, and leaves real members alone', async () => {
    const real = await join('Real person');
    const post = ok(await real.post('/api/posts', giveItem())).id;
    ok(await admin.del('/api/admin/demo'));
    assert.doesNotMatch(ok(await guest.get('/signin')), /demo-1234/);
    refused(await new Person('d').post('/api/auth/signin', { login: '01000000002', password: 'demo-1234' }), 'wrong_login', 401);
    for (const kind of ['blood', 'teach', 'learn', 'give', 'need']) assert.ok(ok(await guest.get(`/api/posts?kind=${kind}`)).posts.every((p) => !p.is_demo));
    assert.equal((await guest.get(`/secondhome/${post}`)).status, 200);
  });
});
