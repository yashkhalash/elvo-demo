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
  setAttribute(name, value) { this.attributes[name] = value; } getAttribute(name) { return this.attributes[name] ?? null; }
  removeAttribute(name) { delete this.attributes[name]; }
  addEventListener() {} focus() {} setSelectionRange() {} showModal() { this.open = true; } close() { this.open = false; } scrollIntoView() { this.seen = true; }
  querySelectorAll(tag) { return this.children.flatMap(e => [...(e.tag === tag ? [e] : []), ...e.querySelectorAll(tag)]); }
  get lastChild() { return this.children.at(-1); }
}
const ids = {}, parts = {}, sent = [], addresses = [];
for (const [, id] of html.matchAll(/ id="([^"]+)"/g)) { assert(!ids[id], `two of ${id}`); ids[id] = new Element(); }
const $ = id => { assert(ids[id], `parent.html has no ${id}`); return ids[id]; };
const texts = [...new Set([...html.matchAll(/data-t="([^"]+)"/g)].map(found => found[1]))].map(name => Object.assign(new Element(), { dataset: { t: name } }));
Object.defineProperty(globalThis, 'navigator', { value: { language: 'fr-FR' }, configurable: true });
Object.assign(globalThis, { localStorage: { getItem: () => null, setItem() {} }, history: { replaceState: (...all) => addresses.push(all[2]) }, scrollTo() {}, location: { href: 'http://localhost/', hash: '', replace(page) { throw new Error(`left for ${page}`); } }, setTimeout: () => 0, clearTimeout() {},
  document: { documentElement: {}, getElementById: $, createElement: tag => new Element(tag), querySelectorAll: name => name === '[data-t]' ? texts : [], querySelector: name => { if (name === 'meta[name=files]') return null; const part = name.replace('#profile .', ''); assert(html.includes(`class="part ${part}"`), name); return parts[part] ??= new Element(); }, addEventListener() {} } });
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
  const views = ['today', 'child', 'progress', 'alerts', 'profile', 'settings'], open = () => views.filter(name => !$(`view-${name}`).hidden && $(`go-${name}`).attributes['aria-current'] === 'page').join();
  assert.equal(open(), 'today'); assert.equal($('hello').textContent, "Lina's day"); assert.equal($('dot-today').hidden, true);
  $('go-settings').onclick(); assert.equal(open(), 'settings'); assert.equal($('hello').textContent, 'Settings'); assert.equal(addresses.at(-1), '#settings');
  $('go-child').onclick(); assert.equal(open(), 'child'); assert.equal($('hello').textContent, 'My child');
  // The day in short, first on Today. English, also in a French browser
  const facts = () => $('digest-rows').children.map(li => li.children[1].textContent), todo = () => $('digest-todo').children.map(li => li.children[0].textContent);
  assert.equal($('digest-title').textContent, "Lina's day in short"); assert.match($('digest-text').textContent, /^Lina has not talked with Elvo today/); assert.equal($('digest-from').textContent, '');
  assert.deepEqual(facts(), ['1 of 4 steps', 'Nothing yet', 'Nothing noticed', '6 of 13 steps']); assert.deepEqual(todo(), ['Homework Read: Tue, Jan 5']);
  // My child
  assert.equal($('child-name').textContent, 'Lina'); assert.equal($('child-age').textContent, '7 years old'); assert.equal($('sample').hidden, true); assert.deepEqual(['homework', 'sports', 'exams'].map(list => $(`list-${list}`).textContent), ['Read due Tue, Jan 5 Late due Sat, Jan 2', 'Nothing yet', 'Maths Sun, Jan 10 Old Tue, Dec 1 ✓ Completed']);
  assert.deepEqual($('details').children.map(box => box.children.map(e => e.textContent)), [['Likes', 'horses'], ['Topics Elvo should avoid', 'Not filled in yet'], ['Date of birth', 'Not filled in yet'], ['Gender', 'Not filled in yet'], ['Home from school', '16:00'], ['Bedtime', '20:15'], ['Languages your child knows', 'English (default), Arabic']]);
  $('edit-child').onclick(); assert($('profile').open); assert.equal($('p-name').value, 'Lina'); assert(!parts.homework); for (const list of ['homework', 'sports', 'exams']) { $(`edit-${list}`).onclick(); assert(parts[list].seen); }
  $('p-likes').value = 'space'; await $('profile-form').onsubmit({ preventDefault() {} });
  assert.equal(sent[0][0], 'api/parent/profile'); assert.deepEqual([sent[0][1].profile.likes, sent[0][1].profile.age, $('profile').open], ['space', 7, false]); assert.deepEqual(sent[0][1].profile.homework, page.profile.homework);
  // Progress
  assert(!ids.bars && !ids['count-week']); assert(/<details[^>]* id="numbers">[^]*id="activity-bars"[^]*id="story"[^]*<\/details>/.test(html)); assert(!/<details[^>]* id="numbers"[^>]* open/.test(html)); // the numbers and the log are in a part that is closed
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
  const entries = $('history-list').children.map(li => li.textContent.replace(/\s+/g, ' ')).reverse(); assert.equal(entries.length, 3); assert.match(entries[0], /12:55 PM Okay/); assert.match(entries[1], /02:17 PM 8 min · Messages: 12 spoken, 3 typed Talked about 🎬 Cartoons and films 🐾 Animals What your child asked Asked about a film 🎤 Spoken · 02:18 PM Wanted a joke ⌨️ Typed · 02:19 PM Happy Likes a film\./); assert.match(entries[2], /04:05 PM <1 min · Messages: 1 spoken, 0 typed No topic noted Tired/);
  // The progress report
  { const body = () => $('report-body').textContent.replace(/\s+/g, ' '), kept = structuredClone(page.progress), old = structuredClone(page.activity); page.progress[0].kinds = { homework: [2, 3], sport: [0, 1] }; page.progress[4].kinds = { homework: [1, 1], play: [2, 2] };
    page.completed = [{ id: 1, day: '2027-01-02', title: 'Mine', steps: [], at: 1, opened: 2, decided: 1 }, { id: 2, day: '2026-12-20', title: 'Old', steps: [], at: 1, opened: 2, decided: 1 }]; page.activity.days.at(-8).minutes = 100; page.activity.days.at(-8).talked = true; await refresh();
    $('go-child').onclick(); assert.equal($('open-report').hidden, true); $('go-today').onclick(); assert.equal($('open-report').hidden, false); $('go-progress').onclick(); assert.equal($('open-report').hidden, false);
    $('open-report').onclick(); assert($('report').open); assert.equal($('report-title').textContent, "Lina's progress report"); assert.match($('report-days').textContent, /December 29, 2026.*January 4, 2027/);
    assert.match(body(), /^Lina talked with Elvo on 4 of 6 days, 125 minutes in all\. That is 25 minutes more than in the 7 days before\. 6 of 13 plan steps are finished\./);
    assert.match(body(), /4 \/ 6 Days with Elvo 125 Minutes with Elvo 6 \/ 13 Steps finished 1 Plans completed/); assert.match(body(), /Homework 3 \/ 4 Activity 0 \/ 1 Play 2 \/ 2 Feelings/); assert.match(body(), /Okay 1× Happy 1× Tired 1×/); assert.match(body(), /Cartoons and films 1× 🐾 Animals 1×/); assert(!/unknown|undefined|NaN|Asked about|Likes a film/.test(body()));
    assert.match(body(), /In the next 7 days Homework Read Tue, Jan 5 Exam Maths Sun, Jan 10$/);
    page.activity.first = '2026-12-24'; await refresh(); assert.match(body(), /minutes in all\. 6 of 13/); // the 7 days before are not all known, so they are not compared. The open report follows the news
    $('report-close').onclick(); assert(!$('report').open); page.progress = kept; page.activity = old; delete page.completed; await refresh(); $('go-child').onclick(); }
  // Clearing the day asks first
  { const before = sent.length; assert.equal($('history-clear').hidden, false); $('history-clear').onclick(); assert.equal($('history-ask').hidden, false); assert.equal($('history-foot').hidden, true); assert.equal(sent.length, before);
    $('history-keep').onclick(); assert.equal($('history-ask').hidden, true); assert.equal($('history-foot').hidden, false); assert.equal(sent.length, before); assert($('history').open); const day = $('activity-bars').children[1].children[0];
    $('history-clear').onclick(); const kept = page.history; page.history = { talks: [], moods: [] }; await $('history-delete').onclick(); assert.equal(sent.at(-1)[0], 'api/parent/clear'); assert.match(sent.at(-1)[1].day, /^20\d\d-\d\d-\d\d$/); assert(!$('history').open); assert.match($('toasts').lastChild.textContent, /is cleared/);
    $('activity-bars').children[1].children[0].onclick(); assert.match($('history-list').textContent, /no history for this day/); assert.equal($('history-clear').hidden, true); page.history = kept; }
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
  assert.equal($('dot-today').hidden, false); assert.equal($('dot-settings').hidden, false); assert($('digest-todo').children.some(li => /A day/.test(li.textContent) && li.children[1])); assert($('digest-todo').children.length >= 2);
  assert.equal(open(), 'child'); // it stays on the open part
  // The parent changes the plan before the answer
  page.plan.steps = [{ start: '16:15', minutes: 15, kind: 'snack', title: 'Snack' }, { start: '17:00', minutes: 20, kind: 'homework', title: 'Read' }];
  await $('profile-form').onsubmit({ preventDefault() {} }); await settle();
  $('edit-plan').onclick(); assert($('plan-dialog').open); assert.equal($('p-plan').value, 'A day'); assert.match($('plan-help').textContent, /then approve or decline/);
  const [snack] = $('p-steps').children; snack.querySelectorAll('input').find(e => e.dataset.name === 'minutes').value = '30'; Element.prototype.focus = () => {}; Element.prototype.querySelector = function (tag) { return this.querySelectorAll(tag)[0]; };
  $('add-step').onclick(); $('p-steps').lastChild.querySelector('input').value = 'Draw'; $('p-plan').value = 'Our day';
  await $('plan-form').onsubmit({ preventDefault() {} });
  assert.deepEqual(sent.at(-1), ['api/parent/plan', { plan: 1, title: 'Our day', steps: [{ kind: 'snack', title: 'Snack', start: '16:15', minutes: 30, was: 0 }, { kind: 'homework', title: 'Read', start: '17:00', minutes: 20, was: 1 }, { kind: 'play', title: 'Draw', start: '17:20', minutes: 15 }] }]);
  assert(!$('plan-dialog').open);
  // The calendar: no day before today can be chosen, and an exam is completed from the day after it
  const exams = page.profile.exams, cell = date => $('cal-days').children.find(b => b.dataset.date === date), examField = i => $('p-exams').children[i].children[1].children, saved = () => sent.at(-1)[1].profile.exams;
  Element.prototype.getBoundingClientRect = () => ({ left: 0, top: 0, right: 0, bottom: 0 });
  page.profile.exams = [{ title: 'Maths', date: '2027-01-04' }, { title: 'Art', date: '2027-01-20' }]; await refresh(); assert.equal($('list-exams').textContent, 'Maths Mon, Jan 4 Art Wed, Jan 20'); // on the day itself it is not completed
  page.today = '2027-01-05'; await refresh(); assert.equal($('list-exams').textContent, 'Art Wed, Jan 20 Maths Mon, Jan 4 ✓ Completed');
  $('edit-child').onclick(); assert.equal(examField(0)[1].className, 'over'); assert.match(examField(0)[1].attributes['aria-label'], /January 4.*Completed$/); assert.equal(examField(1)[1].className, '');
  examField(1)[1].onclick(); assert($('calendar').open); assert.equal($('cal-month').textContent, 'January 2027'); assert.equal($('cal-days').children.length, 42); assert.equal($('cal-days').children[0].dataset.date, '2026-12-28'); assert.equal($('cal-week').textContent.trim(), 'Mon Tue Wed Thu Fri Sat Sun');
  assert.deepEqual(['2026-12-31', '2027-01-04', '2027-01-05', '2027-01-06'].map(date => cell(date).disabled), [true, true, false, false]); assert.equal(cell('2027-01-05').attributes['aria-current'], 'date'); assert.equal(cell('2027-01-20').attributes['aria-pressed'], 'true');
  assert.match(cell('2027-01-04').textContent, /✓/); assert.match(cell('2027-01-04').attributes['aria-label'], /Exams: Maths, Completed/); assert.equal(cell('2027-01-20').children[0].className, 'exams'); assert.equal(cell('2027-01-02').children[0].className, 'homework'); // homework is never called completed
  assert.match($('cal-list').textContent, /Maths Completed · Mon, Jan 4/); assert.equal($('cal-before').disabled, true);
  $('cal-after').onclick(); assert.equal($('cal-month').textContent, 'February 2027'); assert.equal($('cal-none').hidden, false); assert.equal($('cal-before').disabled, false); cell('2027-02-28').onclick(); assert(!$('calendar').open);
  await $('profile-form').onsubmit({ preventDefault() {} }); assert.deepEqual(saved(), [{ title: 'Maths', date: '2027-01-04' }, { title: 'Art', date: '2027-02-28' }]); // the completed one stays
  $('edit-child').onclick(); examField(1)[1].onclick(); let kept = false; const press = (key, date) => $('cal-days').onkeydown({ key, target: cell(date), preventDefault() { kept = true; } });
  press('ArrowDown', '2027-01-27'); assert.equal($('cal-month').textContent, 'February 2027'); assert(kept); press('ArrowUp', '2027-02-01'); assert.equal($('cal-month').textContent, 'January 2027'); $('calendar').onclick({ target: $('calendar') }); assert(!$('calendar').open);
  examField(1)[1].onclick(); $('cal-today').onclick(); await $('profile-form').onsubmit({ preventDefault() {} }); assert.equal(saved()[1].date, '2027-01-05');
  page.today = '2028-02-28'; page.profile.exams = [{ title: 'Leap', date: '2028-02-28' }]; await refresh(); $('edit-child').onclick(); examField(0)[1].onclick(); assert(!cell('2028-02-29').disabled); assert.equal(new Set($('cal-days').children.map(b => b.dataset.date)).size, 42); $('cal-close').onclick();
  assert(!/type="date"/.test(html)); page.today = '2027-01-04'; page.profile.exams = exams; await refresh();
  // The same title opens the years for an exam: nothing before the oldest one
  $('edit-child').onclick(); examField(0)[1].onclick(); $('cal-month').onclick(); assert.deepEqual($('cal-big').children.filter(b => !b.disabled).map(b => b.textContent), ['2026', '2027']); assert.equal($('cal-before').disabled, true); assert.equal($('cal-after').disabled, false); $('cal-after').onclick(); assert.equal($('cal-month').textContent, '2028 – 2039');
  $('cal-big').children[0].onclick(); $('cal-big').children[1].onclick(); assert.equal($('cal-month').textContent, 'February 2028'); assert(!cell('2028-02-29').disabled); assert.equal($('cal-today').hidden, false); $('cal-close').onclick();
  // The date of birth and the gender
  { const tap = (id, text) => $(id).children.find(b => b.textContent === text).onclick(), can = id => $(id).children.filter(b => !b.disabled).map(b => b.textContent), saved = () => sent.at(-1)[1].profile, on = id => $(id).children.filter(b => b.attributes['aria-pressed'] === 'true').map(b => b.textContent).join();
    $('edit-child').onclick(); assert.equal($('birth-date').textContent.trim(), 'Choose a date'); assert.equal($('p-age').readOnly, false); $('birth-date').onclick(); const month = () => $('cal-month').textContent;
    assert($('calendar').open); assert.equal(month(), 'January 2020'); assert.deepEqual([$('cal-big').hidden, $('cal-today').hidden, $('cal-remove').hidden, $('cal-list').hidden, $('cal-none').hidden], [true, true, true, true, false]); assert.match($('cal-none').textContent, /open any year\.$/);
    const title = () => $('cal-month').onclick(); title(); assert.equal(month(), '2016 – 2027'); assert($('cal-days').hidden && $('cal-week').hidden && !$('cal-big').hidden); assert.equal(on('cal-big'), '2020'); assert.equal(can('cal-big').length, 12); assert($('cal-after').disabled); title(); assert.equal(month(), 'January 2020'); // a second tap goes back
    title(); $('cal-before').onclick(); assert.equal(month(), '2004 – 2015'); tap('cal-big', '2010'); assert.equal(month(), '2010'); assert.equal(can('cal-big').length, 12); tap('cal-big', 'Mar'); assert.equal(month(), 'March 2010'); assert.equal(can('cal-days').length, 42); // every year can be chosen
    title(); $('cal-after').onclick(); tap('cal-big', '2027'); tap('cal-big', 'Jan'); assert(!cell('2027-01-04').disabled); assert(cell('2027-01-05').disabled); title(); $('cal-before').onclick(); tap('cal-big', '2014'); $('cal-after').onclick(); assert.equal(month(), '2015'); $('cal-before').onclick(); tap('cal-big', 'Jan'); assert(!cell('2014-01-04').disabled);
    title(); $('cal-after').onclick(); tap('cal-big', '2027'); assert.deepEqual(can('cal-big'), ['Jan']); assert($('cal-after').disabled); title(); tap('cal-big', '2020'); tap('cal-big', 'Feb'); cell('2020-02-29').onclick(); assert(!$('calendar').open); assert.equal($('p-birthday').value, '2020-02-29'); assert.equal($('p-age').value, 6); assert.equal($('p-age').readOnly, true);
    assert.deepEqual($('genders').children.map(b => b.textContent), ['👧 Girl', '👦 Boy']); $('genders').children[1].onclick(); $('genders').children[1].onclick(); assert.equal(on('genders'), ''); $('genders').children[0].onclick(); assert.equal(on('genders'), '👧 Girl');
    await $('profile-form').onsubmit({ preventDefault() {} }); assert.deepEqual([saved().birthday, saved().age, saved().gender], ['2020-02-29', 6, 'girl']);
    const day = page.today, own = page.profile; page.profile = { ...own, birthday: '2020-02-29', gender: 'girl' }; await refresh(); assert.equal($('child-icon').textContent, '👧'); assert.match($('details').textContent, /Date of birth February 29, 2020 Gender Girl/);
    for (const [today, party] of [['2027-02-28', true], ['2027-03-01', false], ['2028-02-28', false], ['2028-02-29', true]]) { page.today = today; await refresh(); assert.equal(/Lina's birthday today/.test($('today').textContent), party, today); assert.equal($('none-title').textContent, party ? 'No plan today' : 'No plan yet'); }
    page.today = day; await refresh(); $('edit-child').onclick(); $('birth-date').onclick(); assert.equal(cell('2020-02-29').attributes['aria-pressed'], 'true'); assert(!$('cal-remove').hidden); $('cal-remove').onclick(); assert.equal($('p-birthday').value, ''); assert.equal($('p-age').readOnly, false); page.profile = own; await refresh(); }
  // The clock: a time is taken only with Done
  const press2 = (id, text) => $(id).children.find(b => b.textContent === text).onclick(), on = id => $(id).children.filter(b => b.attributes['aria-pressed'] === 'true').map(b => b.textContent).join(), stay = page.profile.sports;
  assert(!/type="time"/.test(html)); page.profile.sports = [{ title: 'Football', days: [1], start: '17:30', end: '18:32' }]; await refresh(); $('edit-child').onclick(); assert.equal($('home-time').textContent.trim(), '16:00'); $('home-time').onclick();
  assert($('times').open); assert.equal($('time-title').textContent, 'Home from school'); assert.equal($('time-hours').children.length, 24); assert($('time-half').hidden); assert.deepEqual([on('time-hours'), on('time-minutes')], ['16', '00']);
  press2('time-hours', '15'); press2('time-minutes', '45'); assert.equal($('time-now').textContent, '15:45'); $('time-close').onclick(); assert.equal($('p-home').value, '16:00'); $('home-time').onclick(); press2('time-hours', '00'); $('time-less').onclick(); assert.equal($('time-now').textContent, '23:59'); $('time-more').onclick(); assert.equal($('time-now').textContent, '00:00');
  press2('time-hours', '15'); $('time-done').onclick(); assert(!$('times').open); assert.equal($('p-home').value, '15:00');
  const until = $('p-sports').children[0].querySelectorAll('button').at(-1); until.onclick(); assert.equal(on('time-minutes'), ''); press2('time-hours', '19'); $('time-done').onclick(); // 32 stays, although it is no step of 5
  await $('profile-form').onsubmit({ preventDefault() {} }); assert.deepEqual([sent.at(-1)[1].profile.home, sent.at(-1)[1].profile.bed, sent.at(-1)[1].profile.sports], ['15:00', '20:15', [{ title: 'Football', start: '17:30', end: '19:32', days: [] }]]); page.profile.sports = stay; await refresh();
  // Elvo tells what every button did
  await $('edit-plan').onclick(); await $('plan-form').onsubmit({ preventDefault() {} });
  const said = () => $('toasts').textContent, online = fetch; let link = ''; navigator.clipboard = { writeText: async text => { link = text; } };
  assert.match(said(), /Now approve or decline the plan/);
  Element.prototype.getBoundingClientRect = () => ({ left: 0, top: 0, width: 0 }); globalThis.party = () => {};
  await $('yes').onclick(); assert.match(said(), /Plan approved! Elvo will tell Lina/); await $('no').onclick(); assert.match(said(), /Plan declined/); assert.doesNotMatch(said(), /\p{Extended_Pictographic}/u); assert.equal($('toasts').children.length, 1);
  page.plan.status = 'approved'; await $('profile-form').onsubmit({ preventDefault() {} }); assert.match(said(), /Elvo will use the new details/);
  // After the answer the plan is closed: no edit, only show and delete
  const shown = () => ['edit-plan', 'answer', 'show-plan', 'delete-plan', 'plan-brief', 'plan-more'].filter(id => !$(id).hidden).join(), steady = page.plan;
  for (const status of ['declined', 'approved']) {
    page.plan = { ...steady, status }; await refresh(); assert.equal(shown(), 'show-plan,delete-plan,plan-brief'); assert.match($('plan-brief').textContent, /^\d+ steps · \d+ min$/); assert.equal($('show-plan').textContent, 'Show');
    $('show-plan').onclick(); assert(!$('plan-more').hidden); assert.equal($('show-plan').textContent, 'Hide'); page.moods = [...page.moods, { mood: 'calm', summary: '', at: 1 }]; await refresh(); assert(!$('plan-more').hidden); $('show-plan').onclick(); assert($('plan-more').hidden); // news does not close it
    const count = sent.length; $('delete-plan').onclick(); assert($('drop').open); assert.equal(/will not see it any more/.test($('drop-text').textContent), status === 'approved'); $('drop-no').onclick(); assert(!$('drop').open); assert.equal(sent.length, count);
  }
  $('delete-plan').onclick(); page.plan = null; await $('drop-yes').onclick(); assert.deepEqual(sent.at(-1), ['api/parent/plan/delete', { plan: steady.id }]); assert.match(said(), /The plan is deleted/); assert.equal($('plan-one').hidden, true); assert.equal($('plan-none').hidden, false);
  page.plan = { ...steady, status: 'proposed' }; await refresh(); assert.equal(shown(), 'edit-plan,answer,plan-more'); page.plan = steady; steady.status = 'approved'; await refresh();
  // Many plans on one day: each one opens with its details
  { const before = page.plan, one = (id, title, status, more = {}) => ({ id, day: page.today, at: 1000 + id, status, title, reason: `Why ${title}`, steps: before.steps, decided: null, opened: null, ...more });
    page.plan = one(30, 'Newest', 'proposed'); page.plans = [page.plan, one(29, 'Second', 'declined', { decided: 1500 }), one(28, 'First', 'replaced'), one(20, 'Old', 'approved', { day: '2027-01-02', decided: 1200, opened: 1300 })]; await refresh();
    assert.equal($('more-title').textContent, 'Other plans of today (2)'); const rows = $('more-list').children.map(li => li.children[0]); assert.match(rows[0].textContent, /Second Made at .* · 2 steps You declined it/); assert.match(rows[1].textContent, /First.*Replaced by a newer one/);
    rows[1].onclick(); assert($('one').open); assert.equal($('one-title').textContent, 'First'); assert.equal($('one-reason').textContent, 'Why First'); assert.equal($('one-steps').children.length, 2); assert.equal($('one-delete').hidden, true); $('one-close').onclick(); assert(!$('one').open);
    const entries = $('story').children.filter(li => li.className === 'opens').map(li => li.children[0]); assert.equal(entries.length, 7); entries.find(b => /Old/.test(b.textContent)).onclick(); assert.equal($('one-title').textContent, 'Old'); assert.match($('one-status').textContent, /Completed/); $('one-shut').onclick();
    rows[0].onclick(); assert.equal($('one-delete').hidden, false); $('one-delete').onclick(); assert($('drop').open); page.plans.splice(1, 1); await $('drop-yes').onclick(); assert.deepEqual(sent.at(-1), ['api/parent/plan/delete', { plan: 29 }]); assert(!$('one').open); assert.equal($('more-list').children.length, 1);
    delete page.plans; page.plan = before; await refresh(); assert.equal($('more-plans').hidden, true); }
  // What the child told Elvo: a yes or a no for each
  { const before = page.plan; page.told = [{ id: 4, at: 5, kind: 'exam', title: 'Science', more: { date: '2027-01-05' }, icon: 'science' }, { id: 5, at: 6, kind: 'activity', title: 'Piano', more: { days: [2], start: '16:30', end: '17:30' }, icon: 'music' }, { id: 6, at: 6, kind: 'like', title: 'Dinosaurs', more: {}, icon: '' }];
    page.plan = { ...before, status: 'proposed', at: 9 }; await $('profile-form').onsubmit({ preventDefault() {} }); const cards = $('told-list').children;
    assert.equal($('told').hidden, false); assert.equal($('dot-today').hidden, false); assert.match($('told-title').textContent, /Lina told Elvo/); assert.match(cards[0].textContent, /Exam.*Science.*Tuesday.*Approve.*Decline/); assert.match(cards[1].textContent, /Wednesday, 16:30–17:30/); assert.match(cards[2].textContent, /may talk about it too/);
    assert.match($('adds').textContent, /Exam Science, Activity Piano$/); const [yes, no] = cards[0].children[2].children;
    await yes.onclick(); assert.deepEqual(sent.at(-1), ['api/parent/told', { id: 4, approve: true }]); assert.match(said(), /Elvo remembers it: Science/); await no.onclick(); assert.deepEqual(sent.at(-1), ['api/parent/told', { id: 4, approve: false }]); assert.match(said(), /will not ask again/);
    page.told = []; page.plan = before; await $('profile-form').onsubmit({ preventDefault() {} }); assert.equal($('told').hidden, true); assert.equal($('adds').hidden, true); }
  // The child opened the gift: the plan is complete, and stays here with its steps
  assert.equal($('completed').hidden, true); assert.equal($('completed-none').hidden, false); assert.equal($('edit-plan').hidden, true); const waiting = page.plan;
  page.plan = { ...waiting, opened: 50, decided: 40, at: 30, steps: waiting.steps.map(step => ({ ...step, done: true })) }; page.completed = [page.plan, { ...page.plan, id: 90, title: 'Earlier', day: '2027-01-02' }];
  await $('profile-form').onsubmit({ preventDefault() {} }); assert.equal($('plan').dataset.state, 'completed'); assert.match($('plan-status').textContent, /Completed/); assert.equal($('edit-plan').hidden, true); assert.equal($('answer').hidden, true);
  assert.equal($('completed').children.length, 2); assert.match($('completed').children[1].textContent, /Earlier.*Saturday/); assert.match($('story').textContent, /Finished the whole plan and opened a gift/); assert.equal($('completed').children[1].querySelectorAll('ol')[0].children.length, waiting.steps.length);
  $('completed').children[1].children[0].open = true; page.completed = [...page.completed]; page.moods = [{ mood: 'calm', summary: '', at: 3 }]; await $('profile-form').onsubmit({ preventDefault() {} }); assert.deepEqual($('completed').children.map(li => li.children[0].open), [false, true]);
  page.plan = waiting; page.completed = [];
  { let at = ''; for (const id of ['pin', 'pin-again']) $(id).focus = () => { at = id; }; const before = sent.length; // the PIN is typed twice
    $('key-set').onclick(); $('pin').value = '12a3'; $('pin').oninput(); assert.equal($('pin').value, '123'); assert.equal(at, ''); $('pin').value = '1234'; $('pin').oninput(); assert.equal(at, 'pin-again');
    $('pin-again').value = '1243'; await $('pin-form').onsubmit({ preventDefault() {} }); assert.equal(sent.length, before); assert.match($('pin-problem').textContent, /not the same/); assert.equal($('pin-again').value, ''); assert($('pin-dialog').open);
    $('pin-again').value = '1234'; $('pin-again').oninput(); assert.equal($('pin-problem').textContent, ''); }
  await $('pin-form').onsubmit({ preventDefault() {} }); assert.match(said(), /PIN created/); assert.deepEqual(sent.at(-1), ['api/parent/pin', { pin: '1234' }]); page.has_pin = true; await $('profile-form').onsubmit({ preventDefault() {} }); await $('pin-form').onsubmit({ preventDefault() {} }); assert.match(said(), /PIN changed/);
  // Alerts: what waits for the parent, and what is over
  { const texts = id => $(id).children.map(li => li.textContent.replace(/\s+/g, ' ')), kept = structuredClone(page), press = (i, which = -1) => $('waits').children[i].children.at(-1).children.at(which).onclick(), at = new Date(2027, 0, 3, 16, 5).getTime() / 1000;
    $('go-profile').onclick(); assert.equal(open(), 'profile'); assert.equal($('hello').textContent, 'Profile'); $('go-alerts').onclick(); assert.equal(open(), 'alerts'); assert.equal(addresses.at(-1), '#alerts');
    Object.assign(page, { alerts: [], told: [], plan: null }); await refresh(); assert.deepEqual([$('waits-none').hidden, $('past-none').hidden, $('dot-alerts').hidden], [false, false, true]);
    Object.assign(page, { has_pin: false, told: [{ id: 3, kind: 'exam', title: 'Science', more: { date: '2027-01-08' }, at: 1, icon: 'science' }], plan: { id: 9, day: page.today, status: 'proposed', title: 'A calm day', reason: 'x', steps: [], at: 2 },
      alerts: [{ id: 8, at, home: true, times: 1, seen: null }, { id: 6, at: at - 86400, home: false, times: 2, seen: at }] }); await refresh();
    assert.equal($('dot-alerts').textContent, '4'); assert.equal($('dot-alerts').attributes['aria-label'], '4 things need you'); assert.match(texts('waits')[0], /Lina seems upset.*January 3/); assert.match(texts('waits')[1], /told Elvo something new Exam: Science/); assert.match(texts('waits')[2], /A calm day/); assert.match(texts('waits')[3], /Create a PIN/);
    assert.equal(texts('past').length, 1); assert.match(texts('past')[0], /may need you now January 2.*You took care of it: January 3/);
    assert.equal($('alert').hidden, true); press(3); assert.equal(open(), 'settings'); assert.equal($('alert').hidden, false); $('go-alerts').onclick(); press(1); assert.equal(open(), 'today'); $('go-alerts').onclick(); // above every other part it stays on the screen
    await settle(); assert.deepEqual(sent.slice(-2).map(([url, body]) => [url, body.items]), [['api/parent/read', ['pin']], ['api/parent/read', ['told:3']]]); // to open is to read
    assert.equal($('read-all').hidden, false); page.read = ['pin']; await refresh(); assert.equal($('dot-alerts').textContent, '3'); assert.match(texts('waits')[3], /✓ Read Open$/); assert.match(texts('waits')[2], /Mark as read Open$/); assert.doesNotMatch(texts('waits')[0], /Mark as read/);
    await press(2, 0); assert.deepEqual(sent.at(-1), ['api/parent/read', { items: ['plan:9'] }]); await $('read-all').onclick(); assert.deepEqual(sent.at(-1), ['api/parent/read', { items: ['told:3', 'plan:9'] }]);
    page.read = ['pin', 'told:3', 'plan:9']; await refresh(); assert.equal($('read-all').hidden, true); assert.equal($('dot-alerts').textContent, '1'); assert.equal($('waits').children.length, 4); // the serious alert still counts, and everything still waits for its answer
    await press(0); assert.deepEqual(sent.at(-1), ['api/parent/seen', { alert: 8 }]); for (const key of Object.keys(page)) delete page[key]; Object.assign(page, kept); await refresh(); $('go-today').onclick(); }
  // The parent's own account
  { const go = form => $(form).onsubmit({ preventDefault() {} }), type = (old, fresh, again) => { [$('password-old').value, $('password-new').value, $('password-again').value] = [old, fresh, again]; };
    assert.equal($('me-name').textContent, 'My account'); // nothing filled in, or an older server
    const mine = { first: 'Sara', last: 'Ben Ali', email: 'sara@example.com', phone: '+33 6 12 34 56 78', birthday: '1990-05-04', children: 2 }, sending = sent.length;
    $('me-edit').onclick(); await go('me-form'); assert.match($('me-problem').textContent, /restart the server/); $('me-dialog').close(); // an older server
    Object.assign(page, { me: { first: '', last: '', email: '', phone: '', birthday: '', children: 0 }, shortest: 12 }); await refresh(); sent.length = sending; assert.equal($('me-name').textContent, 'My account');
    $('me-edit').onclick(); assert($('me-dialog').open); assert.match($('me-birth').textContent, /Choose a date/);
    $('me-birth').onclick(); assert.match($('cal-month').textContent, /1992/); $('cal-month').onclick(); assert.deepEqual($('cal-big').children.filter(b => b.disabled).map(b => b.textContent), []); $('cal-after').onclick(); assert.equal($('cal-after').disabled, true); assert.equal($('cal-big').children.find(b => b.textContent === '2010').disabled, true); $('cal-close').onclick(); // 18 years or more
    const count = i => $('me-children').children[i]; assert.deepEqual($('me-children').children.map(b => b.textContent), ['1', '2', '3', '4', '5', '6+']); count(2).onclick(); count(2).onclick(); assert.equal(count(2).attributes['aria-pressed'], 'false'); count(1).onclick(); assert.equal(count(1).attributes['aria-pressed'], 'true');
    for (const name of ['first', 'last', 'email', 'phone']) $(`me-${name}`).value = mine[name]; $('me-birthday').value = mine.birthday;
    $('me-phone').value = '12-34'; await go('me-form'); assert.match($('me-problem').textContent, /phone number is not right/); $('me-phone').value = mine.phone; $('me-email').value = 'sara'; await go('me-form'); assert.match($('me-problem').textContent, /email address is not right/); assert.equal(sent.length, sending);
    $('me-email').value = mine.email; assert.equal($('me-account').value, 'demo'); $('me-account').value = 'sara ben'; await go('me-form'); assert.match($('me-problem').textContent, /username needs 2 to 30/); assert.equal(sent.length, sending);
    { const works = globalThis.fetch; globalThis.fetch = async () => ({ ok: false, status: 409, json: async () => ({ error: 'x' }) }); $('me-account').value = 'other'; await go('me-form'); assert.match($('me-problem').textContent, /already used/); assert($('me-dialog').open); globalThis.fetch = works; }
    $('me-account').value = ' Sarah '; page.me = mine; page.account = 'sarah'; page.device = 'demo'; await go('me-form');
    assert.deepEqual(sent.at(-1), ['api/parent/me', { account: 'sarah', ...mine }]); assert(!$('me-dialog').open); assert.match(said(), /details are changed/); assert.equal($('me-name').textContent, 'Sara Ben Ali'); assert.match($('me-details').textContent, /Username sarah +Email sara@example\.com +Phone \+33 6 12 34 56 78 +Date of birth .*1990 +Children 2/);
    $('me-edit').onclick(); assert.deepEqual([$('me-last').value, $('me-birthday').value, count(1).attributes['aria-pressed']], ['Ben Ali', '1990-05-04', 'true']); $('me-dialog').close();
    $('password-edit').onclick(); assert($('password-dialog').open); assert.match($('password-label').textContent, /12 or more/); const before = sent.length;
    for (const [words, problem] of [[['old-password-1', 'short', 'short'], /needs 12/], [['old-password-1', 'new-password-1', 'new-password-2'], /not the same/], [['old-password-1', 'old-password-1', 'old-password-1'], /same as the old/]]) { type(...words); await go('password-form'); assert.match($('password-problem').textContent, problem); }
    assert.equal(sent.length, before); const eyes = () => ['old', 'new', 'again'].map(id => [$(`password-${id}`).type, $(`password-${id}-eye`).attributes['aria-pressed']].join()); $('password-new-eye').onclick(); assert.deepEqual(eyes(), ['password,false', 'text,true', 'password,false']); assert.match($('password-new-eye').attributes['aria-label'], /^Hide: New password/); assert.equal($('password-new-eye').html, EYE); $('password-new-eye').onclick(); assert.equal($('password-new').type, 'password'); $('password-old-eye').onclick();
    const real = globalThis.fetch; for (const [status, problem] of [[403, /current password is not right/], [429, /Too many/]]) { globalThis.fetch = async () => ({ ok: false, status, json: async () => ({ error: 'x' }) }); type('wrong-password', 'new-password-1', 'new-password-1'); await go('password-form'); assert.match($('password-problem').textContent, problem); assert($('password-dialog').open); } globalThis.fetch = real;
    type('old-password-1', 'new-password-1', 'new-password-1'); await go('password-form'); assert.deepEqual(sent.at(-1), ['api/parent/password', { old: 'old-password-1', new: 'new-password-1' }]); assert(!$('password-dialog').open); assert.match(said(), /password is changed/);
    $('password-dialog').onclose(); assert.deepEqual(['password-old', 'password-new', 'password-again'].map(id => [$(id).value, $(id).type]), Array(3).fill(['', 'password'])); }
  // Languages: many can be chosen, one is the default, and one always stays
  $('edit-child').onclick(); const card = i => $('tongues').children[i].children, tongues = () => [0, 1, 2].map(i => `${card(i)[0].attributes['aria-pressed'] === 'true' ? 'on' : 'off'}${!card(i)[1].hidden && card(i)[1].attributes['aria-pressed'] === 'true' ? ' first' : ''}`).join();
  assert.equal(tongues(), 'on first,off,on'); card(1)[0].onclick(); card(1)[1].onclick(); assert.equal(tongues(), 'on,on first,on'); card(2)[0].onclick(); assert.equal(tongues(), 'on,on first,off');
  await $('profile-form').onsubmit({ preventDefault() {} }); assert.deepEqual([sent.at(-1)[1].profile.language, sent.at(-1)[1].profile.languages], ['fr', ['en', 'fr']]); assert.match(said(), /Saved! Elvo now speaks French with Lina/);
  $('edit-child').onclick(); card(0)[0].onclick(); assert.equal(tongues(), 'off,off,on first'); card(2)[0].onclick(); assert.equal(tongues(), 'off,off,on first'); assert.match($('profile-problem').textContent, /at least one/);
  assert(!html.includes('speak-title')); // it is no longer in the settings
  assert.deepEqual([$('key-device').hidden, $('pin-state').textContent, $('key-set').textContent], [false, '✓ Ready', 'Change PIN']);
  page.has_pin = false; await refresh(); assert.deepEqual([$('key-device').hidden, $('pin-state').textContent, $('key-set').textContent], [true, 'Not created yet', 'Create PIN']); $('pin-dialog').close(); page.has_pin = true; await refresh(); // no link before there is a PIN
  await $('key-link').onclick(); assert.match(said(), /Copied/); assert.match(link, /login.html#child=demo$/);
  page.alerts = [{ id: 7, at: 2, home: false, seen: false }]; page.sample = false; const asks = sent.length; $('reset').onclick(); assert($('sure').open); assert.match($('sure-goes').textContent, /wrote about Lina.*Homework.*moods.*plans.*alerts/); assert.match($('sure-stays').textContent, /password.*PIN/); $('sure-no').onclick(); assert(!$('sure').open); assert.equal(sent.length, asks); // nothing is deleted without a yes
  await $('sure-yes').onclick(); assert.deepEqual(sent.at(-1), ['api/parent/reset', {}]); assert.match(said(), /starts again/); await $('alert-seen').onclick(); assert.match(said(), /Thank you/); assert.deepEqual(sent.at(-1), ['api/parent/seen', { alert: 7 }]);
  globalThis.fetch = async (url, options) => { if (options) throw new Error('offline'); return online(url); }; await $('no').onclick(); assert.match(said(), /nothing was changed/); assert.match($('toasts').children[0].className, /oops/); globalThis.fetch = online; page.alerts = [];
  globalThis.fetch = async (url, options) => options ? { ok: false, status: 404, json: async () => ({ error: 'Not found.' }) } : online(url); await $('no').onclick(); assert.match(said(), /restart the server/); globalThis.fetch = online;
  // Signing out asks first
  const button = i => box.querySelectorAll('button')[i]; let box, next; document.body = new Element(); Element.prototype.remove = () => {};
  const before = sent.length; $('out').onclick(); box = document.body.lastChild; assert(box.open); assert.match(box.textContent, /Log out\? You can come back any time/); button(1).onclick(); assert(!box.open); assert.equal(sent.length, before);
  const works = fetch; $('out').onclick(); box = document.body.lastChild; globalThis.fetch = async () => { throw new Error('offline'); }; await button(0).onclick(); assert.match(box.textContent, /still signed in/); assert(!button(0).disabled);
  globalThis.fetch = works; globalThis.setTimeout = f => { next = f; }; await button(0).onclick(); assert.deepEqual(sent.at(-1), ['api/logout', {}]); assert.match(box.textContent, /See you soon/); assert.throws(next, /left for login.html#parent/); globalThis.setTimeout = () => 0; box.close();
  // Elvo notices more moods than the child can tap, and each has a name
  assert.equal(MOOD_NAMES.length, 5);
  page.moods = [{ mood: 'frustrated', summary: '', at: 2 }, { mood: 'discouraged', summary: '', at: 1 }]; await $('profile-form').onsubmit({ preventDefault() {} }); await settle();
  assert.match($('story').textContent, /Frustrated/);
  // The summary by the AI, the feelings of the day, what is hard, and the idea. The same feeling again and again is one line
  { const was = structuredClone(page), same = at => ({ mood: 'tired', summary: '', at }); Object.assign(page, { digest: { text: 'Lina finished her reading.', idea: 'Count apples together.', at: 1000, writing: false }, moods: [same(5), same(4), same(3)], concepts: [{ id: 1, name: 'Fractions', state: 'hard', times: 1, at: 1 }], history: { talks: [], moods: [['happy', 1], ['happy', 2], ['tired', 3]].map(([mood, at]) => ({ day: page.today, mood, summary: '', at })) } });
    await refresh(); assert.equal($('digest-text').textContent, 'Lina finished her reading.'); assert.match($('digest-from').textContent, /^Written by Elvo's AI at \d/); assert.equal(facts()[1], 'Happy → Tired'); assert.equal(facts()[2], 'Fractions'); assert(todo().includes('Count apples together.'));
    assert.equal($('story').textContent.match(/Tired/g).length, 1); page.digest = { text: 'By rules.', idea: '', at: 0, writing: true }; await refresh(); assert.equal($('digest-from').textContent, 'Elvo is writing the summary…'); assert(todo().some(one => /Fractions/.test(one)));
    for (const key of Object.keys(page)) delete page[key]; Object.assign(page, was); await refresh(); }
  // The feelings of this week, Monday to Sunday
  { const redraw = async (today, ...moods) => { page.today = today; page.history = { talks: [], moods: moods.map(([day, mood, summary = '']) => ({ day, mood, summary, at: 1 })) }; await refresh(); }, week = () => $('week').children.map(li => li.children[0]), was = [page.today, page.history];
    await redraw('2027-01-08', ['2027-01-03', 'angry'], ['2027-01-04', 'happy'], ['2027-01-05', 'happy'], ['2027-01-05', 'excited'], ['2027-01-06', 'frustrated', 'Fractions were hard today.'], ['2027-01-07', 'tired'], ['2027-01-08', 'happy'], ['2027-01-08', 'sad'], ['2027-01-08', 'calm']);
    assert.deepEqual(week().map(box => box.className), ['good', 'good', 'hard', 'mixed', 'good', '', '']); assert.deepEqual(week().map(box => box.children[1].textContent), ['M', 'T', 'W', 'T', 'F', 'S', 'S']); // last Sunday does not count
    assert.equal($('week-title').textContent, 'Mostly happy'); assert.equal($('week-from').textContent, "From Lina's chats with Elvo this week"); assert.equal(`${$('week-day').textContent} ${$('week-text').textContent}`, 'Wednesday: felt frustrated. Fractions were hard today.');
    assert.equal(week()[4].attributes['aria-label'], 'Friday: Happy, Sad, Okay'); assert.match(week()[6].attributes['aria-label'], /no feeling/); assert(!week()[6].onclick); week()[2].onclick(); assert($('history').open); assert.match($('history-title').textContent, /^Wednesday/); assert.match($('history-list').textContent, /Frustrated Fractions/); $('history').close();
    await redraw('2027-01-10', ['2027-01-04', 'happy'], ['2027-01-10', 'calm']); assert.equal($('week-title').textContent, 'Mostly happy and okay'); assert.equal(week()[6].className, 'good'); assert.equal($('week-note').hidden, true); // Sunday is the last day
    await redraw('2027-01-05', ['2027-01-05', 'happy'], ['2027-01-05', 'sad']); assert.equal($('week-title').textContent, 'Good and hard moments'); assert.equal(week()[1].className, 'mixed'); assert.equal($('week-text').textContent, 'felt sad.');
    await redraw('2027-01-05', ['2027-01-05', 'tired']); assert.equal($('week-title').textContent, 'Mostly tired');
    await redraw('2027-01-05'); assert.equal($('week-title').textContent, 'Feelings this week'); assert.match($('week-from').textContent, /writes the mood/); assert.equal($('week-note').hidden, true); [page.today, page.history] = was; }
  // A browser in French gets the page in French, and every text exists in it
  { // Elvo asks to change the plan, and what was hard to learn
    const now = Date.parse('2027-01-04T12:00') / 1000, step = (start, title) => ({ start, minutes: 20, kind: 'revision', title }); assert.equal($('change').hidden, true); assert.equal($('learning-none').hidden, false);
    page.change = { id: 77, at: now, day: '2027-01-04', title: 'Ready for science', reason: 'Science first.', why: 'Science exam tomorrow', base: 70, steps: [step('16:40', 'Read science')], keeps: ['Snack', 'Maths'], drops: ['Lego'] };
    page.concepts = [{ id: 1, name: 'Fractions', state: 'understood', times: 2, began: now - 86400, at: now, way: 'story' }, { id: 2, name: 'Spelling', state: 'hard', times: 1, began: now, at: now, way: '' }]; await refresh();
    assert.equal($('change').hidden, false); assert.equal($('change-why').textContent, 'Science exam tomorrow'); assert.deepEqual(['keeps', 'drops'].map(name => $(`change-${name}-list`).textContent), ['Snack, Maths', 'Lego']); assert.match($('change-steps').textContent, /Read science/); assert.match($('waits').textContent, /Elvo wants to change the plan/); assert.equal($('dot-today').hidden, false);
    const [first, second] = $('learning').children; assert.match(first.textContent, /Spelling.*Hard 1 time,.*Still hard/); assert.match(second.textContent, /Fractions.*Hard 2 times.*Understood on.*This helped: a small story.*Understood/); assert.match($('story').textContent, /Checked that your child understood: Fractions/); assert.match($('story').textContent, /Noticed that this is hard: Spelling/);
    $('open-report').onclick(); assert.match($('report-body').textContent, /Learning.*Spelling.*Fractions/); $('report-close').onclick();
    $('change-edit').onclick(); assert.equal($('p-plan').value, 'Ready for science'); $('plan-cancel').onclick(); await $('change-no').onclick(); assert.deepEqual(sent.at(-1), ['api/parent/decide', { plan: 77, approve: false }]); await $('change-yes').onclick(); assert.deepEqual(sent.at(-1), ['api/parent/decide', { plan: 77, approve: true }]);
  }
  location.search = '?lang=fr'; page.progress[0].total = 2; delete require.cache[require.resolve(path.join(web, 'parent.js'))]; require(path.join(web, 'parent.js')); await settle();
  assert.equal($('hello').textContent, 'La journée de Lina');
  $('open-report').onclick(); assert.equal($('report-title').textContent, 'Bilan de progrès : Lina'); assert.match($('report-body').textContent, /Lina .*avec Elvo/); assert(!/undefined|NaN/.test($('report-body').textContent)); $('report-close').onclick();
  for (const e of texts) assert.notEqual(e.textContent, 'undefined', e.dataset.t);
  // AM and PM where the browser has them
  location.search = ''; navigator.language = 'en-US'; for (const id of ['home-time', 'bed-time']) $(id).children = []; delete require.cache[require.resolve(path.join(web, 'parent.js'))]; require(path.join(web, 'parent.js')); await settle();
  $('edit-child').onclick(); assert.match($('bed-time').textContent, /08:15\sPM/); const read = () => $('time-now').textContent.replace(/\s/g, ' ');
  $('bed-time').onclick(); assert(!$('time-half').hidden); assert.equal($('time-hours').children.length, 12); assert.deepEqual([on('time-hours'), on('time-minutes'), on('time-half')], ['08', '15', 'PM']);
  press2('time-hours', '12'); assert.equal(read(), '12:15 PM'); press2('time-half', 'AM'); assert.equal(read(), '12:15 AM'); $('time-done').onclick(); assert.equal($('p-bed').value, '00:15'); $('bed-time').onclick(); press2('time-half', 'PM'); press2('time-hours', '09'); $('time-done').onclick(); assert.equal($('p-bed').value, '21:15');
  for (let minute = 0; minute < 1440; minute += 7) { const value = `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`; $('p-bed').value = value; $('bed-time').onclick(); press2('time-hours', on('time-hours')); press2('time-half', on('time-half')); $('time-done').onclick(); assert.equal($('p-bed').value, value); }
  console.log('The parent page works.');
})().catch(error => { console.error(error); process.exitCode = 1; });
