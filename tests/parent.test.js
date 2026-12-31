// Run with: node tests/parent.test.js. Draws the parent page on a pretend page, without a browser.
const assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const web = path.join(__dirname, '../web'), html = fs.readFileSync(path.join(web, 'parent.html'), 'utf8');
class Element {
  constructor(tag = 'div') { Object.assign(this, { tag, children: [], dataset: {}, attributes: {}, vars: {}, text: '', hidden: false, className: '' }); this.style = { setProperty: (k, v) => { this.vars[k] = v; } }; this.classList = { toggle() {}, add() {}, remove() {} }; }
  set textContent(value) { this.text = String(value); this.children = []; }
  get textContent() { return this.text + this.children.map(child => child.textContent).join(' '); }
  set innerHTML(value) { this.html = value; }
  append(...items) { this.children.push(...items); }
  replaceChildren(...items) { this.children = items; }
  setAttribute(name, value) { this.attributes[name] = value; }
  removeAttribute(name) { delete this.attributes[name]; }
  addEventListener() {} showModal() { this.open = true; } close() { this.open = false; } scrollIntoView() { this.seen = true; }
  querySelectorAll(tag) { return this.children.flatMap(e => [...(e.tag === tag ? [e] : []), ...e.querySelectorAll(tag)]); }
  get lastChild() { return this.children.at(-1); }
}
const ids = {}, parts = {}, sent = [], addresses = [];
for (const [, id] of html.matchAll(/ id="([^"]+)"/g)) { assert(!ids[id], `two of ${id}`); ids[id] = new Element(); }
const $ = id => { assert(ids[id], `parent.html has no ${id}`); return ids[id]; };
const texts = [...new Set([...html.matchAll(/data-t="([^"]+)"/g)].map(found => found[1]))].map(name => Object.assign(new Element(), { dataset: { t: name } }));
Object.defineProperty(globalThis, 'navigator', { value: { language: 'en-GB' }, configurable: true });
Object.assign(globalThis, { localStorage: { getItem: () => null, setItem() {} }, history: { replaceState: (...all) => addresses.push(all[2]) }, scrollTo() {}, location: { href: 'http://localhost/', hash: '', replace(page) { throw new Error(`left for ${page}`); } }, setTimeout: () => 0, clearTimeout() {},
  document: { documentElement: {}, getElementById: $, createElement: tag => new Element(tag), querySelectorAll: name => name === '[data-t]' ? texts : [], querySelector: name => { const part = name.replace('#profile .', ''); assert(html.includes(`class="part ${part}"`), name); return parts[part] ??= new Element(); }, addEventListener() {} } });
const progress = [['2026-12-29', 2, 4], ['2026-12-30', 0, 0], ['2026-12-31', 0, 0], ['2027-01-01', 0, 0], ['2027-01-02', 3, 3], ['2027-01-03', 0, 2], ['2027-01-04', 1, 4]].map(([day, done, total]) => ({ day, done, total }));
const page = { account: 'demo', has_pin: true, language: 'en', languages: ['en', 'fr', 'ar'], sample: false, today: '2027-01-04', plan: null, thinking: false, moods: [], alerts: [], progress,
  profile: { name: 'Lina', age: 7, language: 'en', languages: ['en', 'ar'], home: '16:00', bed: '20:15', likes: 'horses', avoid: '', homework: [{ title: 'Read', due: '2027-01-05' }, { title: 'Late', due: '2027-01-02' }], sports: [], exams: [{ title: 'Maths', date: '2027-01-10' }, { title: 'Old', date: '2026-12-01' }] } };
globalThis.fetch = async (url, options) => { if (options) sent.push([url, JSON.parse(options.body)]); return { ok: true, status: 200, json: async () => structuredClone(url === 'api/me' ? { accounts: true, role: 'parent' } : page) }; };
require(path.join(web, 'faces.js')); require(path.join(web, 'buttons.js')); globalThis.localNow = () => '2027-01-04T16:05'; require(path.join(web, 'parent.js'));
const settle = async () => { for (let i = 0; i < 5; i++) await new Promise(done => setImmediate(done)); };

(async () => {
  await settle();
  assert.equal($('problem').textContent, ''); assert.equal($('page').hidden, false);
  // The menu
  const views = ['today', 'child', 'progress', 'settings'], open = () => views.filter(name => !$(`view-${name}`).hidden && $(`go-${name}`).attributes['aria-current'] === 'page').join();
  assert.equal(open(), 'today'); assert.equal($('hello').textContent, "Lina's day"); assert.equal($('dot-today').hidden, true);
  $('go-settings').onclick(); assert.equal(open(), 'settings'); assert.equal($('hello').textContent, 'Settings'); assert.equal(addresses.at(-1), '#settings');
  $('go-child').onclick(); assert.equal(open(), 'child'); assert.equal($('hello').textContent, 'My child');
  assert.deepEqual(['today', 'week', 'homework', 'exam'].map(name => $(`count-${name}`).textContent), ['None', '6 / 13', '1', 'Sun, Jan 10']);
  $('tile-week').onclick(); assert.equal(open(), 'progress'); $('tile-homework').onclick(); assert.equal(open(), 'child');
  // My child
  assert.equal($('child-name').textContent, 'Lina'); assert.equal($('child-age').textContent, '7 years old'); assert.equal($('sample').hidden, true); assert.deepEqual(['homework', 'sports', 'exams'].map(list => $(`list-${list}`).textContent), ['Read due Tue, Jan 5 Late due Sat, Jan 2', 'Nothing yet', 'Maths Sun, Jan 10 Old Tue, Dec 1']);
  assert.deepEqual($('details').children.map(box => box.children.map(e => e.textContent)), [['Likes', 'horses'], ['Topics Elvo should avoid', 'Not filled in yet'], ['Home from school', '16:00'], ['Bedtime', '20:15'], ['Languages your child knows', 'English (default), Arabic']]);
  $('edit-child').onclick(); assert($('profile').open); assert.equal($('p-name').value, 'Lina'); assert(!parts.homework); for (const list of ['homework', 'sports', 'exams']) { $(`edit-${list}`).onclick(); assert(parts[list].seen); }
  $('p-likes').value = 'space'; await $('profile-form').onsubmit({ preventDefault() {} });
  assert.equal(sent[0][0], 'api/parent/profile'); assert.deepEqual([sent[0][1].profile.likes, sent[0][1].profile.age, $('profile').open], ['space', 7, false]); assert.deepEqual(sent[0][1].profile.homework, page.profile.homework);
  // Progress
  const bars = $('bars').children.map(li => li.children[0]);
  assert.equal($('progress-text').textContent, '6 of 13 steps finished in the last 7 days'); assert.equal($('progress-box').hidden, false);
  assert.deepEqual(bars.map(bar => bar.children[0].textContent), ['2/4', '', '', '', '3/3', '0/2', '1/4']);
  assert.deepEqual(bars.map(bar => [bar.children[1].vars['--high'], bar.children[1].vars['--done']]), [[1, .5], [0, 0], [0, 0], [0, 0], [.75, 1], [.5, 0], [1, .25]]);
  assert.deepEqual(bars.map(bar => bar.className), [...Array(6).fill('bar'), 'bar now']);
  bars[4].onpointerenter(); assert.match($('progress-text').textContent, /^Saturday.*: 3 of 3 steps finished$/); bars[4].onpointerleave(); assert.match($('progress-text').textContent, /^6 of 13/);
  for (const e of texts) assert.notEqual(e.textContent, 'undefined', e.dataset.t);
  // Weekly activity: the minutes with Elvo
  const refresh = () => $('profile-form').onsubmit({ preventDefault() {} }), minutes = (first, ...list) => ({ first, days: [...Array(21).fill(0), ...list].map((n, i) => ({ day: new Date(Date.UTC(2027, 0, 4 - 27 + i)).toISOString().slice(0, 10), minutes: Math.floor(Math.max(n, 0)), talks: n > 0 ? 2 : 0, talked: n !== 0 })) }); // .5: a short talk, -1: only a mood is known
  assert.match($('activity-text').textContent, /appears here/); assert.equal($('activity-warn').hidden, true); assert.equal($('remind').textContent, 'Remind Lina');
  page.activity = minutes('2026-12-10', 35, 42, 20, 28, 0, 0, 0); await refresh(); // today is a Monday, and it is not over
  assert.equal($('activity-title').textContent, 'Talked on 4 of 6 days'); assert.equal($('activity-text').textContent, 'No talk with Elvo on Saturday and Sunday'); assert.equal($('activity-warn-text').textContent, '2 days'); assert.match($('activity-sum').textContent, /^Last 7 days: 125 min in 8 talks$/);
  const times = $('activity-bars').children.map(li => li.children[0]);
  assert.deepEqual(times.map(bar => bar.children[0].textContent), ['35', '42', '20', '28', '0', '0', '']); assert.equal(times[1].children[1].vars['--high'], 1); assert.deepEqual(times.map(bar => bar.className.includes('none')), [false, false, false, false, true, true, false]);
  times[1].onpointerenter(); assert.match($('activity-text').textContent, /^Wednesday.*: 42 minutes in 2 talks$/); times[1].onpointerleave(); assert.match($('activity-text').textContent, /^No talk/);
  assert.equal($('activity-said').textContent, ''); Object.assign(page.activity.days.at(-6), { voice: 12, text: 3, at: 5 }); page.activity.days.at(-5).voice = 1; await refresh(); assert.equal($('activity-said').textContent, 'Messages: 13 spoken, 3 typed'); // typed and spoken things are counted too
  assert.match($('activity-bars').children[1].children[0].attributes['aria-label'], /: 42 minutes in 2 talks\. Messages: 12 spoken, 3 typed$/); assert.match($('story').textContent, /Talked with Elvo Wed.*42 minutes in 2 talks\. Messages: 12 spoken, 3 typed/); assert.equal($('story').children.length, 1);
  // A tap on a bar opens the talks of that day
  const at = (hour, minute) => new Date(2026, 11, 30, hour, minute).getTime() / 1000, date = page.activity.days.at(-6).day;
  page.history = { talks: [{ day: date, at: at(14, 17), until: at(14, 25), minutes: 8, voice: 12, text: 3, topics: ['cartoons', 'animals', 'unknown'], notes: [{ at: at(14, 18), how: 'voice', text: 'Asked about a film' }, { at: at(14, 19), how: 'text', text: 'Wanted a joke' }] }, { day: date, at: at(16, 5), until: at(16, 6), minutes: 0, voice: 1, text: 0, topics: [] }, { day: page.today, at: 9, until: 9, minutes: 1, voice: 0, text: 0, topics: ['space'] }],
    moods: [{ day: date, at: at(12, 55), mood: 'calm', summary: '' }, { day: date, at: at(14, 20), mood: 'happy', summary: 'Likes a film.' }, { day: date, at: at(16, 5), mood: 'tired', summary: '' }] };
  await refresh(); $('activity-bars').children[1].children[0].onclick(); assert($('history').open); assert.match($('history-title').textContent, /^Wednesday, December 30$/); assert.equal($('history-sum').textContent, '42 minutes in 2 talks');
  const entries = $('history-list').children.map(li => li.textContent.replace(/\s+/g, ' ')).reverse(); assert.equal(entries.length, 3); assert.match(entries[0], /12:55 PM Calm/); assert.match(entries[1], /02:17 PM 8 min · Messages: 12 spoken, 3 typed Talked about 🎬 Cartoons and films 🐾 Animals What your child asked Asked about a film 🎤 Spoken · 02:18 PM Wanted a joke ⌨️ Typed · 02:19 PM Happy Likes a film\./); assert.match(entries[2], /04:05 PM <1 min · Messages: 1 spoken, 0 typed No topic noted Tired/);
  assert.equal($('history-plan').hidden, true); $('history-close').onclick(); assert(!$('history').open);
  $('activity-bars').children[4].children[0].onclick(); assert.equal($('history-sum').textContent, 'No talk with Elvo on this day.'); assert.equal($('history-list').children.length, 0); assert.equal($('history-plan').textContent, 'Plan: 3 of 3 steps finished'); $('history-shut').onclick();
  $('quiet').hidden = true; $('show-quiet').onclick(); assert.equal($('quiet').hidden, false); assert.equal($('quiet-days').children.length, 21); // from the first call on, newest first
  assert.match($('quiet-days').children[0].textContent, /^Sunday/);
  page.activity = minutes('2027-01-03', 0, 0, 0, 0, 0, -1, .5); await refresh(); assert.equal($('activity-title').textContent, 'Talked on 2 of 2 days'); assert.deepEqual($('activity-bars').children.map(li => li.children[0].children[0].textContent), ['', '', '', '', '', '✓', '<1']); assert.match($('activity-bars').children[6].children[0].attributes['aria-label'], /less than 1 minute in 2 talks/); assert.match($('activity-text').textContent, /every day/); assert.equal($('activity-warn').hidden, true); assert.equal($('quiet-none').hidden, false);
  page.reminder = 5; await $('remind').onclick(); assert.deepEqual(sent.at(-1), ['api/parent/remind', {}]); assert($('remind').disabled); assert.match($('remind-text').textContent, /Lina has not seen it yet/); page.reminder = null; await refresh(); assert(!$('remind').disabled);
  for (const e of texts) assert.notEqual(e.textContent, 'undefined', e.dataset.t);
  // What needs the parent gets a dot
  for (const row of page.progress) row.done = row.total = 0;
  Object.assign(page, { has_pin: false, moods: [{ mood: 'sad', summary: '', at: 1 }], plan: { id: 1, day: page.today, status: 'proposed', title: 'A day', reason: 'Why', steps: [] } });
  await $('profile-form').onsubmit({ preventDefault() {} }); await settle();
  assert.equal($('progress-box').hidden, true); assert.equal($('dot-today').hidden, false); assert.equal($('dot-settings').hidden, false); assert.equal($('count-week').textContent, 'None');
  assert.equal($('lately').children.length, 1); assert.equal(open(), 'child'); // it stays on the open part
  // The parent changes the plan before the answer
  page.plan.steps = [{ start: '16:15', minutes: 15, kind: 'snack', title: 'Snack' }, { start: '17:00', minutes: 20, kind: 'homework', title: 'Read' }];
  await $('profile-form').onsubmit({ preventDefault() {} }); await settle();
  $('edit-plan').onclick(); assert($('plan-dialog').open); assert.equal($('p-plan').value, 'A day'); assert.match($('plan-help').textContent, /then approve or decline/);
  const [snack] = $('p-steps').children; snack.querySelectorAll('input').find(e => e.dataset.name === 'minutes').value = '30'; Element.prototype.focus = () => {}; Element.prototype.querySelector = function (tag) { return this.querySelectorAll(tag)[0]; };
  $('add-step').onclick(); $('p-steps').lastChild.querySelector('input').value = 'Draw'; $('p-plan').value = 'Our day';
  await $('plan-form').onsubmit({ preventDefault() {} });
  assert.deepEqual(sent.at(-1), ['api/parent/plan', { plan: 1, title: 'Our day', steps: [{ kind: 'snack', title: 'Snack', start: '16:15', minutes: 30, was: 0 }, { kind: 'homework', title: 'Read', start: '17:00', minutes: 20, was: 1 }, { kind: 'play', title: 'Draw', start: '17:20', minutes: 15 }] }]);
  assert(!$('plan-dialog').open);
  // Elvo tells what every button did
  const said = () => $('toasts').textContent, online = fetch; let link = ''; navigator.clipboard = { writeText: async text => { link = text; } };
  assert.match(said(), /Now approve or decline the plan/);
  Element.prototype.getBoundingClientRect = () => ({ left: 0, top: 0, width: 0 }); globalThis.party = () => {};
  await $('yes').onclick(); assert.match(said(), /Plan approved! Elvo will tell Lina/); await $('no').onclick(); assert.match(said(), /Plan declined/); assert.doesNotMatch(said(), /\p{Extended_Pictographic}/u); assert.equal($('toasts').children.length, 1);
  page.plan.status = 'approved'; await $('profile-form').onsubmit({ preventDefault() {} }); assert.match(said(), /Elvo will use the new details/); $('edit-plan').onclick(); await $('plan-form').onsubmit({ preventDefault() {} }); assert.match(said(), /Lina sees the new plan/);
  // The child opened the gift: the plan is complete, and stays here with its steps
  assert.equal($('completed').hidden, true); assert.equal($('completed-none').hidden, false); assert.equal($('edit-plan').hidden, false); const waiting = page.plan;
  page.plan = { ...waiting, opened: 50, decided: 40, at: 30, steps: waiting.steps.map(step => ({ ...step, done: true })) }; page.completed = [page.plan, { ...page.plan, id: 90, title: 'Earlier', day: '2027-01-02' }];
  await $('profile-form').onsubmit({ preventDefault() {} }); assert.equal($('plan').dataset.state, 'completed'); assert.match($('plan-status').textContent, /Completed/); assert.equal($('edit-plan').hidden, true); assert.equal($('answer').hidden, true);
  assert.equal($('completed').children.length, 2); assert.match($('completed').children[1].textContent, /Earlier.*Saturday/); assert.match($('story').textContent, /Finished the whole plan and opened a gift/); assert.equal($('completed').children[1].querySelectorAll('ol')[0].children.length, waiting.steps.length);
  $('completed').children[1].children[0].open = true; page.completed = [...page.completed]; page.moods = [{ mood: 'calm', summary: '', at: 3 }]; await $('profile-form').onsubmit({ preventDefault() {} }); assert.deepEqual($('completed').children.map(li => li.children[0].open), [false, true]);
  page.plan = waiting; page.completed = [];
  await $('pin-form').onsubmit({ preventDefault() {} }); assert.match(said(), /PIN created/); page.has_pin = true; await $('profile-form').onsubmit({ preventDefault() {} }); await $('pin-form').onsubmit({ preventDefault() {} }); assert.match(said(), /PIN changed/);
  // Languages: many can be chosen, one is the default, and one always stays
  $('edit-child').onclick(); const card = i => $('tongues').children[i].children, tongues = () => [0, 1, 2].map(i => `${card(i)[0].attributes['aria-pressed'] === 'true' ? 'on' : 'off'}${!card(i)[1].hidden && card(i)[1].attributes['aria-pressed'] === 'true' ? ' first' : ''}`).join();
  assert.equal(tongues(), 'on first,off,on'); card(1)[0].onclick(); card(1)[1].onclick(); assert.equal(tongues(), 'on,on first,on'); card(2)[0].onclick(); assert.equal(tongues(), 'on,on first,off');
  await $('profile-form').onsubmit({ preventDefault() {} }); assert.deepEqual([sent.at(-1)[1].profile.language, sent.at(-1)[1].profile.languages], ['fr', ['en', 'fr']]); assert.match(said(), /Saved! Elvo now speaks French with Lina/);
  $('edit-child').onclick(); card(0)[0].onclick(); assert.equal(tongues(), 'off,off,on first'); card(2)[0].onclick(); assert.equal(tongues(), 'off,off,on first'); assert.match($('profile-problem').textContent, /at least one/);
  assert(!html.includes('speak-title')); // it is no longer in the settings
  await $('key-link').onclick(); assert.match(said(), /Copied/); assert.match(link, /login.html#child=demo$/);
  page.alerts = [{ id: 7, at: 2, home: false, seen: false }]; page.sample = false; const asks = sent.length; $('reset').onclick(); assert($('sure').open); assert.match($('sure-goes').textContent, /wrote about Lina.*Homework.*moods.*plans.*alerts/); assert.match($('sure-stays').textContent, /password.*PIN/); $('sure-no').onclick(); assert(!$('sure').open); assert.equal(sent.length, asks); // nothing is deleted without a yes
  await $('sure-yes').onclick(); assert.deepEqual(sent.at(-1), ['api/parent/reset', {}]); assert.match(said(), /starts again/); await $('alert-seen').onclick(); assert.match(said(), /Thank you/); assert.deepEqual(sent.at(-1), ['api/parent/seen', { alert: 7 }]);
  globalThis.fetch = async (url, options) => { if (options) throw new Error('offline'); return online(url); }; await $('no').onclick(); assert.match(said(), /nothing was changed/); assert.match($('toasts').children[0].className, /oops/); globalThis.fetch = online; page.alerts = [];
  // Signing out asks first
  const button = i => box.querySelectorAll('button')[i]; let box, next; document.body = new Element(); Element.prototype.remove = () => {};
  const before = sent.length; $('out').onclick(); box = document.body.lastChild; assert(box.open); assert.match(box.textContent, /Do you want to sign out/); button(0).onclick(); assert(!box.open); assert.equal(sent.length, before);
  const works = fetch; $('out').onclick(); box = document.body.lastChild; globalThis.fetch = async () => { throw new Error('offline'); }; await button(1).onclick(); assert.match(box.textContent, /still signed in/); assert(!button(1).disabled);
  globalThis.fetch = works; globalThis.setTimeout = f => { next = f; }; await button(1).onclick(); assert.deepEqual(sent.at(-1), ['api/logout', {}]); assert.match(box.textContent, /See you soon/); assert.throws(next, /left for login.html#parent/); globalThis.setTimeout = () => 0; box.close();
  // Elvo notices more moods than the child can tap, and each has a name
  assert.equal(MOOD_NAMES.length, 7);
  page.moods = [{ mood: 'frustrated', summary: '', at: 2 }, { mood: 'discouraged', summary: '', at: 1 }]; await $('profile-form').onsubmit({ preventDefault() {} }); await settle();
  assert.equal($('mood-name').textContent, 'Frustrated'); assert.equal($('lately').children[1].children[1].textContent, 'Discouraged');
  // A browser in French gets the page in French, and every text exists in it
  navigator.language = 'fr-FR'; page.progress[0].total = 2; delete require.cache[require.resolve(path.join(web, 'parent.js'))]; require(path.join(web, 'parent.js')); await settle();
  assert.equal($('hello').textContent, 'La journée de Lina'); assert.match($('progress-text').textContent, /^0 étape/);
  for (const e of texts) assert.notEqual(e.textContent, 'undefined', e.dataset.t);
  console.log('The parent page works.');
})().catch(error => { console.error(error); process.exitCode = 1; });
