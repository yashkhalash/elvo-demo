# Elvo: Cartoon Character App

A live call with Elvo, a cartoon character. Talk or type, and it answers in the same language. GPT-6 Luna (or a backup AI) writes a short reply, ElevenLabs says it, and the mouth moves to match. Without keys it runs in demo mode, with fixed replies and no sound. A family signs in, and an agent notices the child's mood, plans the day, asks the parent, and alerts the parent in case of distress.

## Project at a glance

- **Cartoon character:** Blender (3D) or Rive (2D), set by `RIVA_ANIMATION` in `.env`
- **Listening:** ElevenLabs (Scribe v2) or Inworld (STT 1.5), set by `ELEVEN_LISTENING` in `.env`, with Groq as the backup
- **Voice:** ElevenLabs (Eleven v3 Conversational), or Inworld, Google or Amazon, set by `VOICE_SERVICE` in `.env`
- **Reply:** OpenAI (GPT-6 Luna)

How one turn works:

1. The user speaks, and ElevenLabs turns the speech into text. Typing skips this step.
2. GPT-6 Luna writes a short reply, and a second request checks that it is safe.
3. ElevenLabs turns the reply into speech.
4. The browser moves the character's mouth and face to match.

**Status:** working on a local computer, not live yet. Before launch it needs online hosting with `https` and the points under "Before children use it".

## Families, the agent and the parent page

There are two ways to sign in, on the same page:

- **Parent:** the account name and password. On your own computer: `demo` and `elvo-demo`. This opens the parent page, where the parent first creates a PIN of 4 digits for the child.
- **Child:** only that PIN. This opens only Elvo. The device knows the family once a parent has signed in there, or once the child link from the parent page was opened there. With a single account on the server, neither is needed. The server gives a child nothing from the parent page.

One browser has one of them at a time: when the child signs in, the parent page closes there. To see both side by side, use a private window or a second browser for one of them. A new PIN signs the child out everywhere.

Online, set your own accounts in `TEST_ACCOUNTS`, as `name:password` with commas between accounts. `name:password:4821` also gives the child a first PIN. Give each tester an account of their own, because everybody with the same account shares one family.

**The parent's own account:** under **Profile** in the menu the parent can change the account name for signing in (`save_parent` in `store.py`; the one in `TEST_ACCOUNTS` then no longer signs the parent in, but the devices of the child still know it, so the PIN goes on working), writes a first and last name, email, phone, date of birth (18 years or more) and the number of children (all can stay empty, `check_parent` in `store.py`), and changes the password (`set_password` in `store.py`). Online it needs 12 or more letters, numbers or signs. The other devices of the parent are then signed out, and the PIN of the child stays. The password in `TEST_ACCOUNTS` is then only the first one: a restart does not bring it back. If a parent forgets the new one, write a different password in `TEST_ACCOUNTS` and restart. The account name from `TEST_ACCOUNTS` then counts again too. The app sends no emails yet, and the AI never gets these details of the parent. The picture of every parent is `web/avatar.webp`.

| Step | What happens | Where |
| --- | --- | --- |
| Notice | Each thing the child says is read for mood and distress, at the same time as the reply is written | `notice` in `agent.py` |
| Write down | The mood and a short summary go to the parent page. The child's words are not saved | `store.py` |
| Plan | If a plan would help, the agent looks at homework, sports, exams, mood and bedtime. Fixed rules check the plan, and the agent corrects its mistakes once. If it still fails, a simple plan by rules is used | `make` and `check_plan` in `agent.py` |
| Ask | The parent can change the plan with **Edit plan**, then approves or declines at `/parent.html`. The child cannot approve, and cannot start a step before that | `web/parent.js` |
| Tell | Elvo says the answer in the call | `web/family.js` |
| Do | The child presses **Start** on a step, and its minutes count down. Elvo helps, and the child presses **I did it!** at any time | `run` in `store.py`, `web/family.js` |
| Alert | Distress gives the fixed help line and an alert on the parent page. Clear phrases in English, French and Arabic are found without the AI | `DANGER` in `agent.py` |

The child's home page has things to play with (`web/play.js`): balloons to pop, flowers that sing, butterflies, and Elvo laughs when it is tapped. The clouds have a face and blink (`cloud` in `web/faces.js`). A tap on a cloud brings five seconds of rain: the clouds turn grey, drops fall and splash, and Elvo takes a wide umbrella that catches them, so it stays dry below (`pour` in `web/play.js`, the move `umbrella` in `rive-source/build_riv.py`). They need no AI. **From 9 years on** the page is calmer: no balloons, flowers, butterflies or rainbow, clouds without a face, a title that stands still, and lines without baby words (`older` in `server.py`, `.older` in `web/kids.css`, `invite_older` in `web/lines.json`). In a call they make no sound, because the microphone would hear them, and they rest while Elvo comforts the child.

When the child finishes the last step of a plan, Elvo brings a gift (`web/gift.js`): three taps open the box, and one of twelve little prizes comes out. The real Elvo of the page goes into this window (`lendElvo` in `web/app.js`): it talks, looks at the box, jumps with the taps, hops aside when the box opens, and plays in a way that fits the prize (`MOVES`). Opening the box makes the plan complete: it leaves the child's page, and the parent still sees it under Today and in **Completed plans** in Progress. After that, Elvo makes another plan for the day only when the child asks, without what is finished. In a call the child can also say "open the gift", "tap the box" or "I can't open it" (`wantsGift`, no AI): Elvo then jumps on the box three times and opens it itself. While the box is on the page, "open it" and "yes" are enough. "Not now", "later" and a gift for somebody else open nothing. There is one gift for each finished plan. The prizes come in a fixed order, not by luck. The child sees only the gift of the plan it just finished, never the earlier ones. It needs no AI. See `gifts` and `complete` in `store.py`.

**What the child tells:** when the child tells about an exam, homework, an activity with its time, or a new like that is not in **My child**, the parent page shows it under "told Elvo something new", with Approve and Decline. Approved things go into the details of the child. What the parent declines is not asked again. A yes for a plan also adds the exam, homework or activity it was made with, and the page says so above the buttons. Likes always need their own yes, because they decide what Elvo may talk about. Private things and signs of distress are never listed. An exam or homework of the next 7 days starts a plan about it, unless the child is in the middle of one. See `facts_told` in `agent.py` and `add_told` in `store.py`.

**Words and pictures:** the pages and Elvo say "plan", and the child's page calls it "My Plan with Elvo". Elvo also understands a child who says "workflow". Each step has a picture of what it is about, such as science, music or reading: the words of the title choose it, or else the AI does (`ICONS` in `store.py`, drawn in `web/buttons.js`).

**While Elvo prepares a plan** the child sees it: in a call the card opens by itself on a computer or a tablet, its stones light up one after another, and a line says what Elvo does. On a phone the button says "Preparing…". When Elvo says that it will make a plan, one is always made (`PROMISE` in `agent.py`).

**A plan is about what the child said:** for "I have cricket training today" every step helps with cricket: pack the bag, a snack, warm up, practise. Only one step may be about something else, homework that is due today or tomorrow. When the child also says the time, the plan is made again around it. The rules are `PLAN` in `agent.py`.

- **Six parts:** the menu of the parent page opens Today (the day in short, then the plan), My child, Progress, Alerts (what waits for the parent, with its number in the menu, and the alerts of before; **Mark as read** takes a thing out of the number, but it still waits for its answer), Profile (the parent's account) and Settings (the PIN, start again). A dot in the menu shows where the parent is needed. An alert shows above every part.
- **My child:** this part shows the name, age, likes, topics to avoid and times. **Edit details** changes them, and the homework, activities and exams. The **date of birth** and the **gender** are not required. A girl or a boy is also the picture of the child, here and on the child's page, in the call and the chat. With a date, the age comes from it and stays right (`age_on` in `store.py`). Any age and any date of birth until today can be chosen. Elvo speaks as to a child of 3 to 12 years: below 3 as to the youngest group and above 12 as to the oldest (`AGES` in `brain.py`). On the birthday Elvo congratulates on the child's home page and in the first call of the day, with a party, unless the child feels bad: then the feeling comes first. The birthday is a free day: Elvo makes no plan for it, also not when the child asks (`free_day` in `agent.py`). The AI gets the age, the gender for the right word forms, and only "today", "tomorrow" or "in 5 days" for a birthday in the next 14 days, never the date. Every time is chosen on Elvo's own clock (`pickTime` in `web/parent.js`), with AM and PM or 24 hours, as the browser does it. The calendar for homework and exams is Elvo's own too (`pickDay`), and the date of birth uses the same one. A tap on the month at the top opens the years, then the months. For homework and exams, days before today cannot be chosen, and from the day after an exam it shows as **Completed**, in the list and with a green check in the calendar. Homework is never marked like this, because a past date does not say that it was done.
- **Every plan of the day:** Elvo may make more than one on a day, one after the other. The others of today are listed under the newest one, with the time and the status, and a click opens the reason and the steps. The entries under **What Elvo did** open their plan too. See `plans` in `store.py`.
- **Edit, show and delete a plan:** while a plan waits for the answer, the parent can change its name and steps (type, time, minutes), add one or remove one. The parent may choose any time, but two steps cannot be at the same time. After Approve or Decline it is closed: the card has only **Show** and **Delete**, and the server refuses a change. Delete asks first. It takes the plan off both pages and out of Progress, and the child keeps the gifts. See `edit_plan` and `delete_plan` in `store.py`.
- **The day in short:** the first card on Today. The AI writes two or three sentences for the parents: what the child accomplished, how it felt, what was difficult. Below are four facts that the page counts itself (accomplished, feeling, difficult, progress of the week) and **For you**: what waits for an answer, an idea, and the exams and homework of the next 3 days. The AI gets the finished steps, the feelings, the short notes and the concepts that this page shows already, without the name of the child, without its own words, and nothing from around an alert. It writes only while the parent page is open, when something new happened, at most every 5 minutes (`REWRITE`). Until then, or without AI, the text is made by rules. See `digest` in `agent.py`. The text is encrypted and goes away with the history of the day.
- **The numbers** (minutes, talks, and the log "What Elvo did") are at the foot of Progress, in "More details", which is closed. The same feeling again and again is one line there.
- **In English:** the parent page, the sign-in and every note for the parents are in English, also in a French browser and when the child speaks French or Arabic with Elvo. `parent.html?lang=fr` and `login.html?lang=fr` show the French words.
- **Progress:** the talks with Elvo on each of the last 7 days, the complete plans and the feelings. The feelings are one face for each day from Monday to Sunday: green for good, red for hard, amber for tired or both (one side counts when it is at least twice the other). Under it is the last hard moment of the week in words, and a tap on a day shows all its feelings (`drawWeek` in `web/parent.js`). The numbers of finished steps are on Today and in the history of a day. Only a plan that the parent approved counts. See `progress` in `store.py`. **Clear history** in the window of a day deletes its talks, notes and feelings after a question, so Elvo forgets them too. The minutes, plans and alerts stay. See `clear_history`.
- **Progress report:** the button on Today and Progress opens the last 7 days on one page: days and minutes with Elvo (compared with the 7 days before), steps finished of each kind, feelings, topics, and the homework and exams of the next 7 days. It is counted from what is saved, no AI writes it, and it has no alerts and no notes of the talks, because the parent may show it to others. See `report` in `web/parent.js`.
- **Someone at home:** if a person at home may be the reason for the distress, the parent page shows softer words and does not say what the child told. Ask a child protection expert to review this before real use.
- **Sample family:** its dates are counted from today, so it stays usable. It is replaced when the parent saves a profile, and **Start the demo again** brings it back.
- **Saved data:** one file in `DATA_DIR` (`data/` if empty). Entries older than 90 days are deleted when the server starts.
- **Feelings belong to a call:** a face that the child taps before the call, or a feeling it tells, changes how Elvo talks until that call ends. In the next call it is only something Elvo remembers. See `Agent.began` in `agent.py`.
- **What Elvo talks about:** when the parent wrote something under **Likes**, Elvo talks only about these topics and what belongs to them. Always allowed too: feelings and safety, greetings, questions about Elvo, the child's day, plan, activities and school work. A topic under **Topics Elvo should avoid** is never talked about. The AI only decides (`AVOIDED` and `ONLY` in `brain.py`), and Elvo then says a fixed, kind line in the language of the child (`AWAY` in `agent.py`), such as "That is something for you and a grown-up at home. With me, you can talk about animals, drawing and space!" An empty **Likes** allows every topic, and so do the sample details until the parent saves the form. The lessons are not limited.
- **What Elvo knows in a call:** all that the parent wrote on the parent page (age, likes, homework, exams, activities, times and topics to avoid), the time now, and the plan with its finished steps once the parent has approved it. See `about` in `agent.py`. Until the parent saves a profile, this is the sample child, Adam.
- **Elvo asks how the child feels, aloud:** when the window "How do you feel today?" opens, a recorded line (`feel_ask` in `web/lines.json`) asks it and names the five feelings. The face that Elvo names jumps, and Elvo makes the same face, so a child who cannot read yet understands it. A tap on a face stops the line, and a tap on Elvo says it again. See `askAloud` in `web/app.js`. The window comes only before the first call of a day (`felt` in `web/app.js`), so later calls begin with one tap.
- **The child may say how it feels:** in the same window the child says "happy" or "I'm a bit sad", also while Elvo still asks, and Elvo takes that face. A small microphone beside Elvo grows with the voice. The words are compared on the page, in English, French and Arabic (`web/moods.js`), and no AI gets them. When the child tells more, such as "I'm sad because...", or something that is not a feeling, the call begins with these words, so Elvo answers them. When Elvo did not understand, it asks to say it again, twice at most. The microphone is on only while the window is open, for at most 90 seconds, and never after "Later". See `hearFeeling` in `web/app.js`.
- **How a call begins:** `hello` in `agent.py` says the child's name and what fits best: an answer to the face that was tapped, the approved plan with its next step, the plan that waits, a hard day before (never when there was an alert in the last 7 days), an exam in the next 3 days, homework, or just that Elvo is happy to see the child. The sentences are in `web/lines.json` (`feel_...` and `open_...`) and are recorded once. After a tapped face, Elvo also says what the child likes. The AI puts the parent's words into the language of the call once. These words and their speech come from the database after that, until the parent changes the child's details. See `likes` in `agent.py`.
- **Weekly activity:** in **Progress** the parent sees how many minutes and how often the child talked with Elvo on each of the last 7 days, and the days without a talk. It also shows how many things the child said with the voice and how many it typed. **What Elvo did** has the same numbers for each day. A tap on a bar opens the **history of that day**: each talk with its time, minutes, messages, feelings and topics, such as "Cartoons and films", and the finished steps of the plan. Under **What your child asked** there is one short note for each question, such as "Asked why the sky is blue", marked as spoken or typed. The AI writes the note in the language of the call. The exact words of the child are never saved. The AI chooses each topic from a fixed list (`TOPICS` in `agent.py`), and there is no topic for the family. A message about the family, a secret, being in love, something the child did wrong, or a sign of distress gets no note (`private` in `NOTICE`, and `SECRET` and `HOME` as fixed rules), because the child may not want it told, or the reason may be someone who reads the page. The history goes back 7 days. A ✓ means that the child talked before the minutes were counted: only a mood is saved from that day. While a call goes on, the child's page reports every 30 seconds and at the end how long the child was there, but not when the page is hidden or the child was quiet for 3 minutes. Only the time and the number of talks of each day are saved. **Remind** shows an invitation from Elvo on the child's home page, within 24 hours and only when that page is open. See `active` and `remind` in `store.py`.
- **Elvo joins in everywhere:** the moving Elvo of the page goes into each window and into the plan card on the home page (`playElvo` in `web/faces.js`, `lendElvo` in `web/app.js`), so it is never a fixed picture there. In the question before a call it feels with the face under the finger, at the birthday it cheers, before signing out it is a little sad, and beside the plan it acts by how that stands. With the 3D characters the windows show the picture.
- **The question before a call:** **Tap to call** opens a window in which the child taps one of five faces (Great, Happy, Okay, Sad, Upset, the pictures of Figma in `web/moods/`), and then the call starts with that feeling. After a tap on Sad or Upset, Elvo first thanks the child by name: **Let's chat** starts the call, **Cheer me up** starts it with that wish, and **Change** shows the faces again. A feeling that the child says aloud starts the call at once. **Not now** starts without one, and ✕ goes back. See `askFeeling` in `web/faces.js`.
- **My Plan with Elvo** on the child's page shows only while there is a plan: Elvo thinks of one, it waits for the parent, or the parent said yes.
- **What is not asked twice:** when a family asks a general question again, such as why the sky is blue, the answer and its speech come from the database. They are kept for 30 days, for this family only. The question itself is saved only as a fingerprint. Never taken from the database: sums and school work, jokes and stories, anything about the child, a question that is asked again in the same call, and everything while the child feels bad. Saving the child's details deletes them. See `lasting` in `agent.py` and `Shelf` in `store.py`.
- **How Elvo helps by feeling:** the child taps a face or just says it. Besides the five faces, Elvo notices when a child is tired, worried, frustrated ("this is too hard") or discouraged ("I can't do anything"), and the parent page shows it. The feeling stays for the call until the child shows another one, at most an hour. Tired: one short task or a break. Frustrated: a smaller step. Discouraged: encouragement, then something easy. As long as the child has a hard time, Elvo does not give the answer to a school question but helps to find it. See `SUPPORT`, `HELPING` and `feeling` in `agent.py`. This works when a family is signed in.
- **What Elvo remembers from earlier calls:** at most 5 moods with their short summaries, and the finished steps of the last approved plan, from the last 7 days. The child's words are still not saved, but these notes go to the AI service that writes the replies. Nothing from 12 hours before or after an alert is used, because the person who listens may be the reason for it. **Start the demo again** deletes it all. See `remember` in `agent.py`.
- **The first name:** Elvo says it, but the services that write and check the replies do not get it from the app. They write `CHILDNAME`, and the server puts the real name there. The voice service does get it, because it speaks it, and a name that the child says itself is sent like all its words.
- **Languages of the child:** under **My child**, **Edit details**, the parent taps each language that the child knows (English, French, Arabic) and makes one the default. Elvo and the plans begin in the default, and the child can change only to the others that the parent chose. A change also works in a call that is going on. Until the parent saves the child, the child can choose from all. Only languages that are in `APP_LANGUAGES` are offered.
- **Arabic:** Elvo and the plans speak it, but the parent page is only in English and French: French when the browser is in French, or else English.
- **Test page:** open `/?test` to see the link to moves, moods and speech.

## Production cost

US dollars before tax, using ElevenLabs and OpenAI prices checked on 25 December 2026. These are estimates, so compare them with the real bill after a few calls. Blender and Rive cost the same: both are free and run on the user's own device.

### 1 student

| Talking time | Normal replies | Long replies |
| --- | --- | --- |
| 1 minute | about $0.015 | about $0.025 |
| 5 minutes | about $0.08 | about $0.13 |
| 10 minutes | about $0.15 | about $0.25 |
| 20 minutes | about $0.30 | about $0.50 |
| 30 minutes | about $0.45 | about $0.75 |
| 60 minutes | about $0.90 | about $1.50 |
| 20 minutes a day for 30 days | about $9 | about $15 |

The server and backup, about $15 a month, are extra and shared by all students.

One minute with normal replies:

| Part | Cost | Based on |
| --- | --- | --- |
| Animation (Blender or Rive) | $0 | Runs on the user's device |
| Voice (ElevenLabs v3 Conversational) | $0.011 | 4 replies of 68 characters, $0.04 per 1,000 characters. Long replies are about 125 characters |
| Listening (ElevenLabs Scribe v2) | $0.001 to $0.003 | 16 seconds of sound, $0.20 an hour. Unclear speech is sent up to three times |
| Replies and safety check (GPT-6 Luna) | $0.002 | About 1,850 tokens in and 450 out for each reply, $0.10 and $0.50 per million |

Without an OpenAI key, Groq writes the replies, at its own prices, which are not included here.

### 10 users talking at the same time

A month with normal replies. The total depends on how many hours a day all 10 are talking.

| Per month | 1 hour a day | 8 hours a day | 24 hours a day |
| --- | --- | --- | --- |
| Server and backup | $15 | $15 | $15 |
| Animation | $0 | $0 | $0 |
| Voice (ElevenLabs) | $196 | $1,567 | $4,700 |
| Replies (GPT-6 Luna) and listening (ElevenLabs) | $46 to $78 | $364 to $620 | $1,092 to $1,860 |
| GPU | $0 | $0 | $0 |
| **Total** | **about $260 to $290** | **about $1,950 to $2,200** | **about $5,800 to $6,600** |

### 100 daily users, compared with other services

10 minutes each a day: 30,000 minutes a month, with normal replies. The LemonSlice, bitHuman and GPU prices were checked on 23 December 2026.

| Per month | This project (Blender or Rive) | With LemonSlice | With bitHuman |
| --- | --- | --- | --- |
| Animation | $0 | $3,000 to $6,600 | about $1,000 |
| Voice (ElevenLabs) | $326 | $326 | $326 |
| Replies (GPT-6 Luna) and listening (ElevenLabs) | $76 to $129 | $76 to $129 | $76 to $129 |
| Server and backup | $15 | $15 | $15 |
| GPU | $0 | $0 | $0 |
| **Total** | **about $420 to $470** | **about $3,400 to $7,100** | **about $1,400 to $1,500** |

- **[LemonSlice](https://lemonslice.com/pricing):** $0.10 to $0.22 a minute for the video only, depending on the plan.
- **[bitHuman](https://docs.bithuman.ai/pricing):** Expression 2, its model for cartoon characters, in its cloud: 4 credits a minute, so 120,000 credits a month. The $999 plan includes 250,000.
- **GPU:** only needed to host AI models ourselves. One [RunPod](https://www.runpod.io/pricing) GPU running all month costs about $200 (RTX A5000), $650 (RTX 4090) or $1,530 (A100 80 GB).

### Cost with other voices

Euros for one child in a month, 20 minutes a day, 1,000 children. Run `python costs.py` to see it again after changing the prices or habits at the top of that file. The answer to the client is in `docs/client-reply.md`.

| Voice | Voice only | Total, nothing recorded | Total, 30% recorded | Total, 50% recorded |
| --- | --- | --- | --- | --- |
| ElevenLabs v4 | €12.21 | €13.87 | €10.21 | €7.77 |
| ElevenLabs v3 Conversational, v4 Turbo or Flash | €6.10 | €7.77 | €5.93 | €4.71 |
| Inworld TTS-2, no plan | €3.68 | €5.34 | €4.43 | €3.82 |
| Inworld TTS-2, Growth plan | €2.21 | €3.87 | €3.32 | €2.95 |
| Inworld TTS-2 Flash, no plan | €2.29 | €3.95 | €3.26 | €2.81 |
| Inworld TTS-2 Flash, Developer plan | €1.22 | €2.88 | €2.52 | €2.27 |
| Inworld TTS-2 Flash, Growth plan from 10,000 children | €1.07 | €2.73 | €2.41 | €2.20 |
| Google Neural2 (no Arabic) | €2.98 | €4.64 | €3.91 | €3.42 |
| Google WaveNet | €0.75 | €2.41 | €2.22 | €2.10 |
| Amazon Polly Neural | €4.88 | €6.54 | €5.08 | €4.10 |
| Amazon Polly Standard | €1.22 | €2.88 | €2.52 | €2.27 |

## Voice services

`ELEVEN_VOICE` in `.env` is the simple switch: `true` is ElevenLabs, `false` is Inworld, which needs `INWORLD_API_KEY`. `INWORLD_MODEL` then chooses `flash` (TTS-2 Flash, the cheapest, also when empty) or `tts-2`, which also speaks with the mood of the reply. Each has its own recordings, so run `python record.py phrases` after choosing. For any other voice, leave `ELEVEN_VOICE` empty and set `VOICE_SERVICE`. Restart after a change. Listening has its own setting, below.

| `VOICE_SERVICE` | Key | Notes |
| --- | --- | --- |
| `elevenlabs` (or empty), `elevenlabs-v4`, `elevenlabs-v4-turbo`, `elevenlabs-flash` | `ELEVENLABS_API_KEY` | Tested live in English, French and Arabic on 28 December 2026. Flash has no Gujarati |
| `inworld`, `inworld-flash` | `INWORLD_API_KEY` | Tested live in English, French and Arabic on 28 December 2026. `inworld` also speaks with the mood of the reply. Choose the voice with `INWORLD_VOICE` |
| `google-wavenet`, `google-neural2` | `GOOGLE_TTS_KEY` | Neural2 has no Arabic or Gujarati |
| `polly-standard`, `polly-neural` | `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | No Gujarati. The mouth shapes are charged as a second request |

Google and Amazon were written from their documentation and tested only with faked answers. Try each with a real key before relying on it. Google's documentation does not say clearly that this service accepts API keys. Google and Amazon read any language other than French, Arabic, Hindi and Gujarati with the English voice.

- **Samples:** `python record.py samples` says the same sentence with every service that has a key and writes WAV files to `samples/`.
- **Recorded phrases:** `phrases.json` holds praise, short lessons and safety lines. The reply model is asked to use them word for word, and then only the rest of the reply is bought. Each voice has its own recordings in `fixed_lines/`. After choosing the voice, run `python record.py phrases` and commit the folder.
- **Measure it:** **Moves, moods and speech test** shows how many letters were bought and how many came from recordings.

### Listening

`ELEVEN_LISTENING` in `.env`: `true` (or empty) is ElevenLabs Scribe v2, `false` is Inworld STT 1.5, which needs `INWORLD_API_KEY` and costs half as much ($0.10 an hour). Groq is the backup of both.

A test on 29 December 2026 with 27 short clips of Elvo's own voice, half of them with noise:

| Wrong words | English | French | Arabic | Median time |
| --- | --- | --- | --- | --- |
| ElevenLabs | 0 of 73 | 4 of 77 | 15 of 52 | 0.9 s |
| Inworld | 0 of 73 | 3 of 77 | 13 of 52 | 1.3 s |

With Inworld, the page sends the words on while the child still speaks (`live.py`), so they are ready about 0.4 seconds after the last one, instead of about 1.6 (nine clips on 30 December 2026, with the same words both ways). If that does not work, the whole recording is sent as before. Each child who is speaking uses one of the live streams that the Inworld plan allows at the same time.

It was not tested with children. Inworld has no Gujarati and does not tell which language it heard, so the app sees it from the words: anything that is not French, Arabic or Hindi counts as English. Once it also invented a sentence for plain noise.

## Languages, age and topics

| Setting in `.env` | Meaning |
| --- | --- |
| `APP_LANGUAGES` | The languages children speak, such as `en,fr,ar`. Unclear speech is tried again only in these. With one language, it is never tried again. Empty means `en,hi,gu` |
| `CHILD_AGE` | `3-5`, `6-8` or `9-12`: how simply Elvo talks |
| `BLOCKED_TOPICS` | Topics Elvo declines, with commas between them |

With an OpenAI key, each turn is also sent to OpenAI's free moderation. If the child's words are flagged for self-harm, violence or sexual content, Elvo says the fixed help line. If moderation does not answer, the normal safety check still decides.

Elvo can show a short text on a board during a call. In a long silence it says a recorded line after 45 seconds and after three minutes (`waiting` in `web/lines.json`, `QUIET` in `web/app.js`). Silence itself is never sent or charged.

## Lessons

Elvo teaches like a teacher at a board. **Lessons** in a call opens a list, or the child says "teach me shapes". A lesson needs no AI and no new speech:

1. Elvo says the first line, which is recorded, and writes on the board.
2. The next steps are silent: Elvo points and writes. A step stays long enough to read. ▶ goes on at once, and 🔊 reads the step aloud with a recorded line, for children who cannot read yet.
3. The exercise is said, and the child taps an answer or says it. The page checks it, and Elvo praises or asks to try again with recorded lines. Most lessons have three exercises.
4. From the second mistake on, Elvo gives a hint instead of only "try again". After four mistakes, the lesson ends with praise and a break. A child who is tired, frustrated or discouraged gets the hint at the first mistake and a shorter lesson.

| What happens | Listening | AI | New speech |
| --- | --- | --- | --- |
| The explanation, and a tapped answer | none | none | none |
| A spoken answer, or asking for a lesson | paid | none | none |
| Any other question, or an open exercise such as "find something round" | paid | paid | paid |

The microphone is not used during the silent steps. The child can press **Raise hand** to ask something, and ▶ goes on with the lesson afterwards. **✕** on the board closes it and ends the lesson. During an exercise Elvo waits quietly, two minutes before the first waiting line and five before the second (`WORKING` in `web/app.js`).

The lessons are in `web/lessons.json`, in English, French and Arabic. The four there now are examples. To add one, copy its form: `steps` has what Elvo would `say` and what the `board` shows, `exercises` has the answers to tap, its own question in `say` when it differs from the first, and a `hint` (or one `hint` for the whole lesson), `words` has how children say those answers, and `ask` has the words that ask for the lesson. Then run `python record.py phrases`. The steps are played by `web/lessons.js`.

## Before children use it

Until these are settled, let only adults test it.

- **ElevenLabs:** its [policy](https://elevenlabs.io/use-policy) (9 October 2026) prohibits apps directed at people under 18 unless ElevenLabs has approved them in writing.
- **OpenAI:** its [agreement](https://openai.com/policies/services-agreement/) does not let minors use its services without consent from a parent or guardian. Ask OpenAI in writing about an app for young children.
- **Groq:** its [agreement](https://console.groq.com/docs/legal/services-agreement) says users of its cloud services must be 18 or older, and its privacy policy says its services are not directed to children. Ask Groq in writing whether your app is allowed.
- **Gemini:** Google's [terms](https://ai.google.dev/gemini-api/terms) do not allow the Gemini API in apps directed at, or likely to be used by, people under 18. Leave `GEMINI_API_KEY` empty for a children's app.
- **OpenRouter:** its [terms](https://openrouter.ai/terms) say users must be 18 or older. Ask it too.
- **Microphone:** during a call, and in the window before it that asks how the child feels, each thing the child says is sent to ElevenLabs to turn it into words (to Groq if ElevenLabs does not answer), and the words are sent to an AI service for the answer. This app does not save the recording, but ElevenLabs, Groq and OpenAI may keep data for a time under their own terms. Get a parent's consent, and check the children's privacy law where you are.
- **AI mistakes:** a second model checks every reply, but it can miss things. An adult should stay nearby.

## Run it

Needs Python 3.10 or newer. There are no packages to install. Open a terminal in this folder, then:

| System | Get Python | Start |
| --- | --- | --- |
| Windows | Install from [python.org](https://www.python.org/downloads/) | `py server.py` |
| Mac | Install from [python.org](https://www.python.org/downloads/) | `python3 server.py` |
| Linux | Usually there already. If not: `sudo apt install python3` | `python3 server.py` |

Open http://localhost:8000. Press **Tap to call** and allow the microphone. The moves, moods and speech test are under **Moves, moods and speech test**. Press Ctrl+C in the terminal to stop.

Do not open `web/index.html` by double-clicking. The browser blocks the Rive file that way.

## Add your keys

1. Make an ElevenLabs key at https://elevenlabs.io/app/settings/api-keys. It needs the Text to Speech and Speech to Text permissions.
2. Copy the example settings file:
   - Windows: `copy .env.example .env`
   - Mac and Linux: `cp .env.example .env`
3. Open `.env` in a text editor and put the key after `ELEVENLABS_API_KEY=`. On Windows, check that Notepad did not name the file `.env.txt`.
4. Do the same for `OPENAI_API_KEY=`, with a key from https://platform.openai.com/api-keys, and for `GROQ_API_KEY=`, with a key from https://console.groq.com/keys. Groq is also the backup for listening.
5. Restart the server. The demo message on the page is gone.

Keep `.env` private. Only the Python server reads it, and the keys are never sent to the browser. If you set the same names as system environment variables, those are used instead of the file.

## When the page opens

Elvo waves, says hello and keeps talking until the child taps the call button: small games to play along with, jokes, counting, fun facts and invitations to call. It starts again about 8 seconds after a call ends. Elvo cannot hear the child on this page. The microphone is only used during a call, and in the window before it that asks how the child feels.

The lines are under `invite` in `web/lines.json`, in English, French, Arabic, Hindi and Gujarati, chosen by the browser's language. Elvo rests 5 seconds after each line, then 12 and 25 seconds when the list repeats (`RESTS`). It is quiet while the page is in the background.

Browsers block sound until the first click on a page, so until then the words are shown in a bubble. The bubble is as in Figma, in a call too: above Elvo's head, with a tail that points to it (`--say` in `web/kids.css` is the room for it). While Elvo listens, the bubble says "I'm listening…" and the microphone shows sound waves; what the child said stands in a dark box above it. A click anywhere lets Elvo speak.

**The words come with the voice** (`web/words.js`), on the home page and in a call: they are big, thick and round in the dark blue of the logo, each one comes when it is heard, letter by letter in the time that the voice needs for it, and the lilac spot behind the word of now opens and closes with Elvo's mouth. Arabic and Hindi letters are joined, so there the whole word hops in. A long answer comes in short pieces. About a second after Elvo has said everything the words leave, and when the child interrupts they leave at once. The time of each word comes from the mouth shapes of the voice, so recorded lines and new answers work the same way. In a lesson the question on the board stays, and the word of now is marked there. Without a voice all words are shown and stay until the next ones. The chat behind **Type** keeps everything.

The fixed lines (this list and the hello at the start of a call) are sent to ElevenLabs once. The server saves each one in `fixed_lines/` as a sound file (`.wav`) with its mouth shapes (`.txt`), and uses it for every visit, also after a restart, at no cost and without counting toward `DAILY_LIMIT`. If you change the words of a line or the voice, the new line is bought and saved the first time it is said. To make a line again, delete its two files and restart. Commit the folder, so the online app has the files too. Chat replies and typed text are never saved there, apart from phrases that are already in `phrases.json`.

## On a phone

The page fits phones and tablets, upright or on their side. Upright, Elvo fills the screen above a sheet with the call button, and a call has one row of buttons at the bottom. The screen stays on during a call where the browser allows it.

To see this on a computer, open the home page with `/?test` and press the phone, tablet or laptop icon at the bottom left. The real page then runs inside a drawing of that device, with **Rotate** to turn it, and calls work there too. **Close** goes back. The sizes are in `DEVICES` in `web/screens.html`. A real phone can still differ a little, such as in its keyboard and sound.

To use it like an app, open its `https` address on the phone. Android Chrome: press **Add Elvo to this device**, or use the browser menu. iPhone Safari: **Share**, then **Add to Home Screen**. It then opens full screen with its own icon. It still needs the internet. The name, colours and icons are in `web/manifest.webmanifest` and `web/icons/`.

## Put it online with Render

1. Push the code to GitHub. `.env` stays on your computer.
2. On render.com, make a **Web Service** from the repository. Language: Python 3. Build command: `pip install -r requirements.txt` (the package `cryptography`, without it Elvo does not start online). Start command: `python server.py`. Health check path: `/health`.
3. Under **Environment Variables**, add `APP_PASSWORD` (12 or more characters), `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, `OPENAI_API_KEY` and `GROQ_API_KEY`. Render gives the address and the port by itself.
4. For families and the parent page, use a paid instance with a disk: the free one sleeps and forgets the saved data. Mount the disk at `/var/data`, then add `DATA_DIR=/var/data` and `TEST_ACCOUNTS`. `APP_PASSWORD` is not used then.
5. Deploy and open the `onrender.com` address. Without `TEST_ACCOUNTS`, leave the user name empty or type anything, and enter `APP_PASSWORD`.

## Put it online on your own server

`./deploy.sh` starts or restarts Elvo on the dev server as the normal user. It installs nothing: it needs Python 3.10 or newer and the package `cryptography` (`sudo apt install python3-cryptography`), and it says so when that is missing. Keep it to adult testers until the points under "Before children use it" are settled.

- **Folder:** keep the project outside `public_html`, because the keys in `.env` must not be in a public folder.
- **Address:** Elvo runs on `127.0.0.1:4081`. The web server of the host must send `https://elvo.nyusoft.in` there, with the original `Host` header. The domain and the port are at the top of `deploy.sh`, and they count instead of those in `.env`.
- **Update:** `git pull && ./deploy.sh`. After a reboot run `./deploy.sh` again. The log is `~/elvo.log` and the saved data is in `~/elvo-data`.
- **Key:** the first start makes `~/elvo-data.key`, and the saved data is encrypted with it. Keep a copy somewhere safe, but not beside a backup of the data. Without this key the data cannot be read, and Elvo does not start.
- **Settings of the host:** turn on "Force HTTPS" for the domain, so `http://` is never answered. Let the web server add `X-Forwarded-For`, or the limits for each address do not work.

`DAILY_LIMIT` is the most requests a day of each kind for all visitors together, 500 if not set. The counts start again after a restart, so set a spending limit at ElevenLabs, OpenAI and Groq too.

## Security

- **Sign-in:** passwords and PINs are saved only as scrypt fingerprints. After 10 wrong PINs or 20 wrong passwords a family waits 15 minutes, and after 40 or 100 in a day until the next day. A new PIN from the parent opens it at once. One address may try 60 times in 15 minutes.
- **Hidden captcha:** while the sign-in page opens, the browser solves a small puzzle by itself (`web/check.js`, `Puzzle` in `server.py`). Nobody has to click, and no other company is asked. It makes guessing slow and expensive for robots. It does not prove that a visitor is a person.
- **Answers to the pages:** every answer of `/api/` for the child, the parent and the sign-in page is encrypted with AES-256-GCM for the one page that asked, also errors, speech and listening (`seal.py`, opened by `web/seal.js`). The list of requests in the browser, a proxy or a log shows only unreadable bytes, and an address such as `/api/parent` typed into the browser gives no data. It needs the package `cryptography`: online Elvo does not start without it, and on your own computer it says so and goes on without. It comes on top of `https` and does not replace it: what the pages send is protected by `https` only, and a person who is signed in can still see on the page what belongs to it.
- **Saved data:** with `DATA_KEY`, the names, details, moods, notes, plans and saved speech are encrypted with AES-256-GCM (`Seal` in `store.py`). Days, counts, sign-in names and the times of alerts stay readable. This protects a stolen file or backup, not a server that somebody has taken over.
- **Browser:** only our own scripts run on the pages (Content-Security-Policy), other websites cannot show the page or send requests to it, and the camera and location are off. An inline script in a page is allowed by itself, but an `onclick="..."` in the HTML or a file from another website is blocked.
- **Speed:** the big files have their version in the address, so the browser keeps them and loads them only once. After a change the address changes by itself.
- **Voice:** the sound goes to the page about 2.7 times smaller and in short pieces (`small.py`), recorded lines stay in the browser for 30 days (`/api/line`), the hello is fetched while it rings (`prepare` in `web/app.js`), and the voice of an answer begins while its words are still on the way (`Ahead` in `server.py`). The rules and what Elvo knows about the child come first and stay the same during a call, and the time comes last, so the AI service can keep the long part: it need not be read again, and Groq does not count it for the limit of a minute.
- **Microphone:** the home page opens without any window. At the first call the window of Elvo comes, before the question of the browser. After one yes it does not come again on this device while the browser allows it (`micFirst` in `web/app.js`). The child answers alone. After "Later" a call begins with typing. A window that says hello and asks if the child hears it (`askHearing`) comes only from the button "No sound?" (a speaker with a cross, which is green and says "Sound on!" after a yes, see `showSound` in `web/family.js`), where Elvo says hello at once. The answers are two faces of Elvo, and each no shows one thing to try as a small moving picture beside Elvo: make it louder, then turn on Sound. The microphone window has such pictures for Allow and for a blocked microphone (`SHOWS` in `web/faces.js`). Browsers have no question for sound, and they do not tell a page that it is muted. Chrome and Edge remember the yes. Safari on iPhone may still ask by itself on a new visit.

## How the chat works

- **Talking:** just speak. Elvo answers soon after you pause, then listens again. Your words are already being read during that pause (`EARLY` in `web/app.js`), and are read again if you go on. You can talk over it at any time, like on a real call: say "stop" and it goes quiet and listens, or ask something new and it drops the old answer. **Stop talking** and tapping the character do the same. If it interrupts itself, lower the volume or use headphones.
- **When the AI is busy:** the next service answers, also one that failed a moment ago, and a limit of a few seconds is waited for. If nobody answers, the child need not ask again: Elvo says that it thinks a little more, and the page asks once more by itself when the limit ends within 15 seconds. It says so too when an answer takes longer than 3 seconds (`patiently` in `web/app.js`). After that a question from before gets its old answer, and a child who does not feel well gets kind words (`without_ai` in `agent.py`). Otherwise Elvo says kindly that its head needs a rest and shows the lessons, which need no AI (`rests`). The child never sees the words of the problem: they are in the window of the server. Only when the words of the child could not be read does Elvo ask to say it again. Groq counts each model on its own, so Elvo uses four of them: each job has a first model and others that take over when its limit is reached, also when a model is not there any more (`SERVICES` in `brain.py`). A free plan still allows only a few answers a minute, so look at the limits of your plan before many children talk at once.
- **What Elvo knows by heart:** when the child asks for its name, age, likes, birthday, homework, exams, activities of today, bedtime or plan, or what Elvo knows about it, the answer comes at once from the details of the parent, in English, French and Arabic (`knows.py`). No AI is asked, so this also works when the AI is busy. A question with anything more in it goes to the AI, which gets the same details, without the name.
- **What is hard to learn:** when the child does not understand something for school, Elvo writes down what it is, such as "Fractions" (`concepts` in `store.py`). The parent sees it in **Progress** under **Learning**, in **What Elvo did** and in the progress report, with how often it was hard, what helped, and an idea to try at home. Only the name of the concept is saved, never the child's words, and nothing of a private message. The lessons on the board count too: two mistakes say "hard", and a last exercise without a mistake says "understood". New plans get a short practice of what is still hard.
- **Checking that the child understood:** after such a thing Elvo explains it in another way each time (`WAYS` in `agent.py`: things to count, a small story, smaller steps, one example first) and ends with a small question. If the AI forgets the question, the app adds one. Only a right answer to a question counts as understood, "ok, I get it" does not. A child who is tired, sad, worried or angry, or who talks about something else, is left in peace. See `follow` and `teaching` in `agent.py`.
- **Changing a plan that is going on:** when the child tells something that no longer fits it, such as an exam tomorrow, a cancelled training, or that it is too tired, or when a concept was hard three times, Elvo makes a change and asks the parents (`because` and `alter` in `agent.py`). The parent sees what is new, what stays, what comes now and what is gone, and can edit it first. The child goes on with the old plan until the yes. Finished steps, and the step of now, always stay. After a no, Elvo does not ask again for 30 minutes because of a feeling, and at most three times a day; new facts are always asked. Homework that is due after tomorrow and exams more than three days away wait for the next plan.
- **One plan at a time:** while a plan that the parents approved is not complete, Elvo makes no other one, also when the child only asks for it. Elvo says that they finish this one first, and names the next step. What the child told still goes to the parent page. The plan is complete when every step is done and the gift is open, or when its day is over. The parents can also delete it. See `unfinished` in `agent.py` and `add_plan` in `store.py`.
- **Doing a step together:** under the step that is next, the child presses **Start**, or says "let's start the next step", or just "yes" or "let's go" after Elvo named it. A green ring round the picture gets shorter and a clock counts the minutes of the step down, in the plan card, on its button in a call and on the home page. Elvo begins with a tip for this kind of step (`go_...` in `web/lines.json`), cheers when half of the time is over (only in a step of 8 minutes or more), and asks at the end if it is finished. "Yes" finishes it, and "no" or **+5 min** gives five more minutes, as often as the child likes. **I did it!** works before the time is over, and without Start too. When the time of the next step comes, Elvo says so. During a step the AI knows which one it is and how many minutes are left, so Elvo helps with it like a friend, and it does not ask "are you still there?". "How much time is left?" is answered without the AI. The server keeps when the step ends, so a refresh, a new call or another device goes on with it. See `run` and `running` in `store.py`, `time_step` in `agent.py`, and `pulse` in `web/family.js`.
- **Finishing a step by voice:** the child need not press **I did it!**. "I did it", "I'm done" or "mark it as done" finishes the step that was started, or else the one that is next, and "I ate my snack" or "I finished my maths" the one it names, in English, French and Arabic, also typed (`did.py`). Elvo says which step is finished and what comes next, and "no, not yet" in the next two minutes opens it again. It works without the AI, only in the plan of today that the parents approved, and not while an exercise of a lesson is open.
- **While Elvo thinks** it holds its chin, lifts its brows, says a silent "hmm" and taps its chin now and then (`think` in `rive-source/build_riv.py`, the arm is drawn by `thinking_hand.py`). Its voice is made while the answer is still being checked, and is only heard when the answer is safe.
- **The start of a call:** Elvo answers after one ring when its first words are ready, and after two rings at the latest. The parts of its hello are joined without the silence between them (`sayAll` in `web/app.js`, `tight` in `voice.py`)
- **A refresh does not end the call:** the page goes on with the same chat, clock, language, board and lesson, and Elvo says a cut-off sentence again or answers the open question (`keepCall` and `goOn` in `web/app.js`). Only **End** finishes the call. Until then it is kept in this tab of the browser (`sessionStorage`), never on the server, and for at most 5 minutes away from the page. If the browser wants a tap before it plays sound, a big button asks for it.
- **Not the same words each time:** many fixed lines have two or more forms, which take turns (`line` in `agent.py`, `fixedLine` in `web/app.js`), and the AI is told not to begin, praise or end as in its last answers. New lines are recorded once with `python3 record.py phrases`.
- **Five buttons, as in Figma:** Type, Sound, the microphone (**Mute**, and **Tap to talk** when it is muted), More and End. **Sound** turns only Elvo's voice off: its words still show, and the next call has sound again. **More** opens what is seldom needed: Noisy? Hold, Raise hand, Stop talking and Close up.
- **Noisy? Hold** (hold to talk, under **More**): nobody has to use it, because Elvo listens by itself during the whole call. It only helps in a very noisy room: keep it pressed while you talk, and let go to send, up to 15 seconds. The space bar works too when the button is selected. Afterwards Elvo goes on listening by itself.
- **Raise hand** (under **More**): press it while Elvo talks. Elvo stops, nods and listens to what you say, then the hand goes down. It also goes down after 10 quiet seconds.
- **Background noise:** Elvo only reacts to sounds with the pitch of a voice, so bangs, traffic, water and rustling are ignored. A sound without words gets no answer, and if it stopped Elvo while it was thinking, Elvo answers the question before it. Inworld sometimes writes one word, such as "Yeah.", for a noise. So one word alone only counts when Whisper on Groq hears a word there too. If Groq does not answer within 3 seconds, the word counts. A television or other people talking nearby are voices too. Elvo learns how loud the child is and how high its voice is, and leaves out words that are much softer (`CHILD` in `web/app.js`), and words in a much higher or lower voice unless they are about as loud, also while it thinks or talks. When somebody else talks on after the child, Elvo does not wait for them, and what they say in the pauses of the child is made silent before the sound is sent (`onlyChild`). The child's loudness and pitch stay in the open page and are never saved. So the child should sit closer to the microphone than the others. Somebody with a similar voice who talks just as loud, or in the same moment as the child, can still be heard: then hold **Noisy? Hold** while talking, which also teaches Elvo whose voice it is, or press **Mute**. Whisper has a limit for each of its two models (100 requests a day without a paid plan), and the second goes on when the first is full. If soft voices are missed, lower `SOFTEST` or `VOICE` in `web/app.js`; if noise gets through, raise it. Words that the listening service repeats in a loop, such as "I mean, I mean, I mean", are checked by Groq and left out when they say nothing (`LOOP` in `ears.py`). A sound that is still being read when the child opens **Type** is not written into the chat.
- **Typing:** press **Type**. The microphone is off while the box is open, so no sound of the room gets into the chat. Press the **✕** on the chat box, **Type** again, **Hold** or **Raise hand** to talk. This also works without a microphone.
- **Language:** detected from the voice by ElevenLabs Scribe v2, for each thing the child says. When the first answer is in doubt, the sound is also tried as Hindi and as Gujarati, and the best fit wins, with a small lean towards the language spoken just before. That costs two more requests, only for unclear speech. The reply model is told which language was heard. The page shows it too. One short, unclear word can still be mistaken; a whole sentence works best. If Scribe does not answer, Whisper on Groq listens, which is weaker in Hindi and Gujarati. The greeting uses the browser's language if it is Hindi or Gujarati, otherwise English.
- **View:** the call shows the full body. Press **More** and **Close up** for a nearer view, and **Full body** to go back.
- **Face:** the reply also chooses the mood: happy, excited, caring or surprised. Elvo smiles after talking and now and then while listening, and laughs after a joke, but not when the talk is about something sad.
- **Browser:** any current browser with a microphone. A phone needs an `https` address for the microphone, so for now use it on the computer that runs the server.
- **Replies:** one model writes them and a second request checks them. If the check says no, the character says a fixed, safe line. If the check fails, nothing is shown. The rules are at the top of `brain.py`.
- **Quality:** English and Hindi are the strongest. Gujarati and smaller languages are weaker, so have a speaker review them.
- **Order:** OpenAI first, then Groq, then Gemini, then OpenRouter. The next one is used when a service is down, out of limits or has a wrong key. The failed one is tried again after a short rest. A service without a key is skipped. To change the order or models, edit `SERVICES` in `brain.py`.

| Service | Setting in `.env` | Writes | Checks |
| --- | --- | --- | --- |
| OpenAI | `OPENAI_API_KEY` | `gpt-6-luna`, or the one in `OPENAI_MODEL` | the same |
| Groq | `GROQ_API_KEY` | `openai/gpt-oss-120b`, then `qwen/qwen3.8-27b`, then `openai/gpt-oss-20b` | `openai/gpt-oss-safeguard-20b`, then `openai/gpt-oss-20b`, then `qwen/qwen3.8-27b` |
| Gemini | `GEMINI_API_KEY` | `gemini-3.5-flash-lite` | `gemini-3.5-flash-lite` |
| OpenRouter | `OPENROUTER_API_KEY` | `openai/gpt-oss-120b` | `openai/gpt-oss-20b` |

- **Limits:** Groq's [published base limits](https://console.groq.com/docs/rate-limits) on 23 December 2026 were 10 requests a minute and 100 a day for each model. They only matter when Groq is used: two for a reply, one for the notes for the parent, and one for listening when Groq listens. With four models that is about 130 questions a day for all children together, which is enough for a demo and not for an app with many children.
- **Memory:** the last 12 messages are sent with each question. This app does not save the chat or the spoken replies.

## Choose the voice

Put a voice ID after `ELEVENLABS_VOICE_ID=` in `.env` and restart. If it is empty, the character uses "Jade - Upbeat and Natural" from ElevenLabs, which needs a paid plan. A voice you design yourself also works on the free plan, but the free plan does not allow commercial use.

| Voice | ID | Plan |
| --- | --- | --- |
| Jessica - Playful, Bright, Warm | `cgSgspJ2msm6clMCkdW9` | Free, but ElevenLabs retires it on 31 December 2026 |
| Chutki - Cute Kids Cartoon Character | `Jr72SE8p9OcJmr8hyX0D` | Paid |

To design one, open Voice Design in ElevenLabs and paste this:

```
Native English, neutral accent. Female, adult in her 20s. Studio quality. Persona: playful cartoon voice actress. Emotion: cheerful, curious, warm. Bright, light, bouncy timbre with a smile in every word. Lively pace with clear, simple pronunciation, playful ups and downs, and a small giggle in her delivery. Friendly and gentle, never shrill.
```

Pick a result, save it, and copy its voice ID. Try a Hindi and a Gujarati line before you settle on it.

It asks for an adult on purpose. ElevenLabs does not accept recordings of anyone under 18 or voices made to be recognized as a real child, and it bans child-like voices, even by adults, from its Voice Library. Its rules do not clearly say that a private, made-up child-like voice is allowed, so ask about that in your approval request.

## Languages

The child chooses the language on the home page, from those that the parent chose or else those in `APP_LANGUAGES`, and the browser remembers it. The first time it is the first language that the parent chose, or English, never the one of the browser. The whole call stays in that language, so English is not taken for French. To change it, the child ends the call and chooses another one on the home page. With Inworld listening, the language is only a hint for Inworld, so when its words look like another language, the sound is sent to Whisper on Groq too, which can be told the language.

The voice speaks the language of the text. Hindi and Gujarati are recognised by their script, and ElevenLabs works out the others itself. It lists 70+ languages for this model.

By default the server uses `eleven_v3_conversational`. A live test on 23 December 2026 returned sound and letter timing in English, Hindi and Gujarati. If the model is ever refused or gives no timing, the server switches to `eleven_flash_v2_5` until the next restart and says so in the terminal. **That backup has no Gujarati**, so the page then shows a message for Gujarati text and spends no credits on it.

## Credits

The voice starts playing while the rest is still being made. An interrupted line is still charged in full.

Each line can have up to 300 characters. Apart from the recorded lines, every line uses credits, even a repeated one. Pressing **Stop** does not refund a line.

## What the character can do

| Part | Choices |
| --- | --- |
| Moves | Resting, listening, thinking, talking |
| Gestures | Wave, nod, shake the head, open arms, offer either hand, shrug, lean in, cheer, idea, two small hand beats, giggle, wink, look around |
| Moods | Happy, excited, caring, surprised |
| Mouth | 11 shapes, matched to the voice |
| Always on | Blinking, breathing, eyes that look around, and the weight that goes from one foot to the other |
| Walking | In a call with the full body: real steps to the side (`web/walk.js`), a few while it talks or waits, and up and down while it thinks. It stands still while the child speaks, when the child is sad, in the close view and under the umbrella |

While Elvo talks, each sentence gets a gesture that fits its words, such as an offered hand for a question or a shrug for "I don't know". The hand goes up only to wave, when a call connects or when Elvo says goodbye. With Rive, the main point of the gesture comes on that word: the pauses in the voice show where each sentence begins. The words and gestures are in `MEANINGS` in `web/character.js`, in English, French, Arabic, Hindi, Gujarati and Spanish. Each gesture is one smooth movement that starts and ends at rest, and the next one begins only after a short pause. A gesture button pressed while Elvo is still moving does nothing, except Wave, which waits for its turn. Fingers do not move on their own, because each hand is one picture.

If the device is set to reduce motion, the character stands still and only its face changes.

## Rive or Blender

`RIVA_ANIMATION` in `.env` decides which character the app uses. After a change, save the file and reload the page. On an online host, set it in the host's settings instead, which restarts the app.

| Setting | Character |
| --- | --- |
| `RIVA_ANIMATION=true` | Only Rive (2D) |
| `RIVA_ANIMATION=false` | Only Blender (3D) |
| empty or missing | The page asks before each call |

With `true` or `false`, the home page, calls and test page all use that character, and nothing asks. To compare the two, set `SHOW_NAME` in `web/app.js` to `true`: a small label in the bottom right corner then names the character, and a tap on it changes to the other one until the page is reloaded. The rest of this part is about the empty setting and the Blender character.

**Tap to call** asks which Elvo to call: **Rive (2D)** or **Blender (3D)**. The voice, answers and mouth timing are the same, so the two can be compared fairly. The chosen one stays on the home page after the call, and the next call asks again.

The Blender character has 34 clips. It listens, thinks and talks with its own clips, and each sentence can add one that fits its words, such as counting on its fingers, clapping, dancing or comforting. Those words are in `MEANINGS` in `web/blender/character3d.js`, in front of the list it shares with Rive. Some clips, such as Upset and Walk, are only on the test page.

Drag the Blender character, also during a call, to turn it all the way round or to look from above. It goes on moving and talking meanwhile. A double tap turns it to the front, and each call starts facing the front. A single tap still stops the talking, but not an answer that Elvo is thinking about.

Under **Moves, moods and speech test**, **Test with** switches the character, and **Play all moves** plays every Blender clip once, in about two minutes. **Back** returns to Rive.

It is about 3.7 MB, sent compressed as 1.7 MB, plus three.js. With `RIVA_ANIMATION=false` it starts loading with the page, and an animated face shows until it is ready. With the empty setting it starts loading when **Tap to call** is pressed. If its files get other names, change `EARLY` in `server.py` too. After changing the model in Blender, copy the new `mascot.glb` (and `mascot_clips.json`, if clips changed) to `web/blender/`.

## The still 3D model

**Still model (3D)** on the test page is one waving pose that can be dragged to turn it. It has no moves, moods or mouth shapes, so those buttons are hidden and its mouth does not move when it speaks. It cannot be chosen for calls.

The model is about 2.8 MB, plus three.js, loaded only when it is first chosen. It comes from `Elvo_Static_Developer_Package/`. After changing it there, replace `web/elvo/elvo_mascot_static.glb`.

## Files

| File | Job |
| --- | --- |
| `server.py` | Small Python web server |
| `voice.py` | Settings, language, ElevenLabs, mouth timing and demo mode |
| `fixed_lines/` | Saved sound and mouth shapes of the lines that never change |
| `seal.py`, `web/seal.js` | Encrypt the answers of the server, and open them in the page |
| `did.py` | Understands when the child says that a step of its plan is done, shall begin, or needs more time |
| `knows.py` | What Elvo knows by heart about the child, without the AI |
| `speakers.py` | The list of voice services, and Inworld, Google and Amazon |
| `small.py` | Makes the voice smaller for the way to the page |
| `phrases.json` | Praise, short lessons and safety lines, recorded once and used inside replies |
| `web/lines.json` | The greetings, invitations and waiting lines, recorded once |
| `web/gift.js` | The gift for a finished plan |
| `web/lessons.js` | Plays the lessons and checks the answers, without the AI |
| `web/lessons.json` | The lessons: recorded lines, and what the board shows |
| `record.py` | Records the phrases, and makes samples to compare voices |
| `costs.py` | Works out the cost for one child |
| `brain.py` | Chat replies, the order of AI services, safety rules and the reply check |
| `web/buttons.js` | The buttons of the child's page: a picture of the action on the buttons under a call, Elvo holding what each other button and each step of the plan is, and the words in English, French and Arabic |
| `ears.py` | Turns speech into text and detects the language |
| `live.py` | Sends what a child says to Inworld while it is spoken |
| `web/check.js` | The hidden captcha of the sign-in page |
| `web/tape.js` | Takes the sound from the microphone during a call |
| `web/fonts/` | The fonts of the Figma file, Bricolage Grotesque for titles and Nunito for the rest (SIL Open Font License), served from here instead of Google |
| `web/theme.css` | The shared look. All colours, shadows and fonts from the approved Figma file are at the top, so a colour is changed in one place for the child's page, the parent page and the sign-in |
| `.env.example` | Example settings, to copy to `.env` |
| `web/moods.js` | Which feeling the child says before a call |
| `web/words.js` | The words that Elvo says, one by one with its voice |
| `web/login.html` | The sign-in page. Each digit of the PIN jumps on its key and flies to one of four stars, which never show the digit |
| `web/walk.js` | When and how far Elvo walks during a call |
| `web/character.riv` | The character as a Rive file: picture, bones, moves, moods and mouth shapes |
| `web/character.js` | Loads the Rive file and sets its inputs |
| `web/index.html`, `web/app.js` | The page, the live call, its buttons and playing the speech |
| `web/screens.html` | Shows the page inside a phone, tablet or laptop |
| `web/rive/` | Rive's web player, version 2.61.0 (MIT licence) |
| `web/blender/character3d.js` | The Blender character, with the same functions as `character.js` |
| `web/blender/mascot.glb`, `mascot_clips.json`, `mascot.js` | The 3D model, the list of its clips and its player, copied from `Final Blender Mascot/flask_example/static/mascot/` |
| `web/elvo/character3d.js` | Shows the still 3D model, with the same functions as `character.js` |
| `web/elvo/elvo_mascot_static.glb` | The still 3D model, copied from `Elvo_Static_Developer_Package/model/` |
| `web/elvo/three/` | three.js, version 0.180.0 (MIT licence), used by both 3D characters |
| `web/background.jpg` | The landscape behind the character |
| `web/mascot.webp`, `web/peek/` | The picture of Elvo, and the pieces cut from it for the places where it waves or covers its eyes |
| `web/logo.png` | The logo with the name, on the child's home page, in a call and in the menu of the parent page |
| `web/favicon.ico`, `web/icons/` | The logo: the head for browser tabs, and Elvo waving for the app. In the tab icon, the eyes and the smile are a little bigger, so they can be seen |
| `rive-source/` | The script that builds `character.riv`, and the picture layers it uses |

`character.js` gives six functions: `setMode`, `setMood`, `setMouth`, `followMouth`, `gesture` and `perform`. The voice uses these same functions.

## The Rive file

`character.riv` was made by `rive-source/build_riv.py`, not by the Rive editor. The editor cannot open it for changes. To rebuild it:

```
pip install numpy pillow
python rive-source/build_riv.py rive-source/assets.js web/character.riv
```

The top of the umbrella is drawn by `rive-source/umbrella.py`, which also needs `pycairo`. The arm with the closed hand around the handle is sculpted by `rive-source/umbrella_hand.py`. Run them first only when these parts should look different. If the size or place of the umbrella changes, also change `ROOF` in `web/play.js`, where the drops land.

An artist who remakes the character in the Rive editor should use one state machine named `Chat` with these inputs. Then their exported file can replace `web/character.riv` with no code change.

| Input | Type | Values |
| --- | --- | --- |
| `mode` | Number | 0 idle, 1 listening, 2 thinking, 3 talking, 4 still |
| `mood` | Number | 0 happy, 1 excited, 2 caring, 3 surprised |
| `mouth` | Number | 0 closed, 1 aa, 2 ah, 3 ee, 4 oh, 5 oo, 6 fv, 7 ll, 8 ss, 9 rr, 10 kk |
| `wave`, `nod`, `shake`, `open`, `offer`, `offer left`, `shrug`, `lean`, `cheer`, `idea`, `beat left`, `beat right`, `giggle`, `wink`, `look`, `umbrella` | Triggers | Play that gesture once |
| `step left`, `step right` | Triggers | One step to that side of the picture, in 0.7 seconds. The legs move here, and `web/walk.js` moves the picture 110 units with them |

Rive plans to replace state machine inputs with data binding, so keep the player at 2.61.0 until the code is moved over.

## Tests

```
python -m unittest discover tests
node tests/lessons.test.js
node tests/character.test.js
node tests/family.test.js
node tests/play.test.js
node tests/parent.test.js
node tests/call.test.js
node tests/check.test.js
```

Use `py` on Windows or `python3` on Mac and Linux. ElevenLabs and the AI services are faked in the tests, so they cost nothing.
