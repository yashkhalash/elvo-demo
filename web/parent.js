// The parent page: the alert, the plan to answer, the mood, what Elvo did, and the child's week.
(async () => {
  const $ = id => document.getElementById(id);
  const TEXT = {
    en: { bye: { title: 'Do you want to sign out?', text: 'You need your password to open this page again. The plan and the moods stay saved.', stay: 'Stay here', leave: 'Sign out', done: 'See you soon!', failed: 'You are still signed in. Check your connection and try again.' },
      told: name => `${name} told Elvo something new`, toldText: 'It is not in the details of your child yet. If you approve it, Elvo remembers it and uses it for the next plans.', toldKinds: { exam: 'Exam', homework: 'Homework', activity: 'Activity', like: 'Likes' }, toldLike: 'Then Elvo may talk about it too', due: day => `for ${day}`, adds: list => `If you approve, this is also added to the details of your child: ${list}`,
      toast: { changeYes: name => `Plan changed! Elvo will tell ${name}.`, changeNo: name => `The plan stays as it is. Elvo will tell ${name}.`, clear: () => 'The history of this day is cleared.', told: (name, title) => `Added! Elvo remembers it: ${title}.`, untold: (name, title) => `Not added: ${title}. Elvo will not ask again.`, yes: name => `Plan approved! Elvo will tell ${name}.`, no: name => `Plan declined. ${name} can make a new one with Elvo.`, seen: name => `Thank you for being there for ${name}.`, reset: () => 'The demo starts again from the beginning.', speak: (name, language) => `Saved! Elvo now speaks ${language} with ${name}.`,
        me: () => 'Saved! Your details are changed.', password: () => 'Your password is changed. Use the new one from now on.',
        profile: () => 'Saved! Elvo will use the new details.', plan: () => 'Saved! Now approve or decline the plan.', remind: name => `Reminder sent! Elvo invites ${name} on the Elvo page.`, dropped: () => 'The plan is deleted.', pinNew: name => `PIN created! ${name} can open Elvo now.`, pin: name => `PIN changed. ${name} needs the new one from now on.` },
      close: 'Close', notSent: 'No connection, so nothing was changed. Please try again.', out: 'Sign out', newKey: 'Create a PIN for your child', newKeyText: 'Your child needs it to open Elvo. This page stays closed for your child.', key: 'How your child opens Elvo', keyText: 'Your child needs no password, only a PIN.', pinRow: 'PIN with 4 digits', pinRowText: 'On this device, your child chooses Child and types the PIN.', pinReady: '✓ Ready', pinMissing: 'Not created yet', deviceRow: 'Another phone or tablet', deviceRowText: 'Open the child link there once. After that, the PIN is enough.', copyLink: 'Copy child link', copied: 'Copied. Open it on the device of your child.', makePin: 'Create PIN', changePin: 'Change PIN', pinTitle: "Your child's PIN", pinText: 'Choose 4 digits that your child can remember, but not your own password or bank PIN.', pinLabel: '4 digits', pinAgain: 'Type the same 4 digits again', pinOther: 'The two PINs are not the same. Type the second one again.', savePin: 'Save PIN',
      me: 'My account', meText: 'Your own details. Only you see them on this page, and Elvo never tells them to your child.', meEdit: 'Edit my details', meTitle: 'My details', meHelp: 'Only the username is needed. You sign in with it.', meFirst: 'First name', meLast: 'Last name', mePhone: 'Phone', meChildren: 'How many children do you have?', meCount: 'Children', meEmail: 'Email', meSign: 'Username',
      accountWrong: 'The username needs 2 to 30 letters from a to z, numbers, - or _, without spaces.', accountUsed: 'This username is already used. Choose another one.', emailWrong: 'This email address is not right. It looks like name@example.com.', phoneWrong: 'This phone number is not right. It looks like +33 6 12 34 56 78.',
      passwordEdit: 'Change password', passwordHelp: 'Your other devices are signed out. The PIN of your child stays the same.', passwordOld: 'Current password', passwordNew: n => `New password (${n} or more letters, numbers or signs)`, passwordAgain: 'Type the new password again', passwordShow: 'Show', passwordHide: 'Hide',
      passwordShort: n => `The new password needs ${n} or more letters, numbers or signs.`, passwordOther: 'The two new passwords are not the same. Type the second one again.', passwordSame: 'The new password is the same as the old one.', passwordWrong: 'Your current password is not right.', passwordTries: 'Too many tries. Wait 15 minutes, then try again.',
      hello: name => `${name}'s day`,
      seen: 'I am taking care of it', thinking: 'Elvo is making a plan', noPlan: 'No plan yet', freeDay: 'No plan today', replaced: 'Replaced by a newer one', moreToday: n => `Other plans of today (${n})`, openPlan: title => `Open the plan: ${title}`, madeAt: (time, n) => `Made at ${time} · ${n} ${n === 1 ? 'step' : 'steps'}`, freeText: name => `It is ${name}'s birthday, so Elvo makes no plan. Enjoy the day together!`, noPlanText: 'When your child talks with Elvo about the day, a plan appears here for you to approve.',
      why: 'Why Elvo suggests this', yes: 'Approve', no: 'Decline', proposed: 'Waiting for your answer', approved: 'You approved it', declined: 'You declined it', completed: 'Completed', completedPlans: 'Completed plans', completedNone: 'A plan appears here when your child finished every step and opened the gift from Elvo.', completedAll: 'Finished the whole plan and opened a gift', stepsOn: (date, n) => `${date} · ${n} ${n === 1 ? 'step' : 'steps'}`, tomorrow: 'for tomorrow', done: (a, b) => `${a} of ${b} steps finished`,
      editPlan: 'Edit plan', editWaits: 'Save your changes, then approve or decline the plan.', showPlan: 'Show', hidePlan: 'Hide', deletePlan: 'Delete', planBrief: (n, minutes) => `${n} ${n === 1 ? 'step' : 'steps'} · ${minutes} min`, dropTitle: 'Delete this plan?', dropNo: 'Keep it', dropYes: 'Yes, delete',
      dropText: (plan, title, name) => `"${title}" cannot be brought back.${plan.status === 'approved' ? ` ${plan.opened ? '' : `${name} will not see it any more. `}Its steps no longer count in Progress. ${name} keeps the gifts.` : ''}`, planName: 'Name of the plan', addStep: 'Add a step', kind: 'Type', start: 'Start', minutes: 'Minutes',
      kinds: { snack: 'Snack', rest: 'Rest', homework: 'Homework', revision: 'Revision', sport: 'Activity', play: 'Play', family: 'Family' },
      change: 'Elvo wants to change the plan', changeText: name => `${name} goes on with the plan of now until you answer.`, changeWhy: 'What is new', changeStays: 'Stays as it is', changeNew: 'From now on', changeGone: 'No longer in it', changed: 'Changed later', planChange: 'Asked you to change the plan', changeYes: 'You approved the change', changeNo: 'You kept the plan as it was',
      learning: 'Learning', learningText: 'What was hard for your child, and what it has shown that it understands. Elvo writes "understood" only after a right answer.', learningNone: 'When something for school is hard for your child, it appears here.', hard: 'Still hard', understood: 'Understood', hardTimes: (n, date) => `Hard ${n} ${n === 1 ? 'time' : 'times'}, first on ${date}`, knownAt: date => `Understood on ${date}`, hardHelp: 'Try it together for five minutes, with things at home to count, cut or draw.', helped: way => `This helped: ${way}`,
      ways: { things: 'things to count, touch or draw', story: 'a small story', steps: 'smaller steps', model: 'watching one example first' }, sawHard: name => `Noticed that this is hard: ${name}`, sawKnown: name => `Checked that your child understood: ${name}`, sawText: 'Elvo explains it in another way each time, and asks a small question about it.',
      story: 'What Elvo did', storyNone: 'Nothing yet. Start a call and tell Elvo how you feel.', noticed: 'Noticed the mood', planned: 'Made a plan and asked you', saidYes: 'You approved the plan', saidNo: 'You declined the plan', alerted: 'Alerted you',
      digest: name => `${name}'s day in short`, digestNone: name => `${name} has not talked with Elvo today. The summary of the day appears here after a talk.`, digestAt: time => `Written by Elvo's AI at ${time}`, digestWriting: 'Elvo is writing the summary…', digestRules: 'Put together by Elvo', digestDone: 'Accomplished today', digestFelt: 'Feeling', digestHard: 'Difficult', digestWeek: 'Progress this week', digestDo: 'For you', digestFree: 'Nothing needs you now.',
      digestNothing: 'Nothing yet', digestSteps: (a, b) => `${a} of ${b} steps`, digestEasy: 'Nothing noticed', digestLearned: names => `Understood: ${names}`, digestSoon: (title, date) => `${title}: ${date}`, digestHelp: name => `Try "${name}" together for five minutes.`, numbers: 'More details: minutes, talks and what Elvo did',
      noMoodText: 'Elvo writes the mood here after a talk.', edit: 'Edit', sample: 'This is a sample child. Press "Edit details" to write about your own.', nothing: 'Nothing yet',
      alertsTab: 'Alerts', profileTab: 'Profile', alertsNow: 'Needs you now', alertsNone: 'Nothing needs you now.', alertsBefore: 'Earlier alerts', alertsBeforeNone: 'There are none. When Elvo notices that your child may need you, you see it here.', look: 'Open', readOne: 'Mark as read', readAll: 'Mark all as read', isRead: '✓ Read', caredFor: date => `You took care of it: ${date}`, waitsFor: n => `${n} ${n === 1 ? 'thing needs' : 'things need'} you`,
      menu: 'Menu', todayTab: 'Today', settings: 'Settings', needsYou: 'Needs you', lately: 'Feelings this week', weekFrom: name => `From ${name}'s chats with Elvo this week`, weekMostly: names => `Mostly ${names.join(' and ').toLowerCase()}`, weekMixed: 'Good and hard moments', felt: name => `felt ${name.toLowerCase()}.`, noFeeling: 'no feeling noted', none: 'None',
      myChild: 'My child', editChild: 'Edit details', years: n => `${n} ${n === 1 ? 'year' : 'years'} old`, empty: 'Not filled in yet',
      activity: 'Weekly activity', activeDays: (a, b) => `Talked on ${a} of ${b} ${b === 1 ? 'day' : 'days'}`, activityNone: 'A bar appears here for each day on which your child talks with Elvo.', allDays: 'A talk with Elvo on every day. Wonderful!', quiet: days => `No talk with Elvo on ${days}`, quietDays: n => `${n} ${n === 1 ? 'day' : 'days'}`,
      minutesOn: (date, n, talks, talked) => `${date}: ${talks ? `${n || 'less than 1'} ${n > 1 ? 'minutes' : 'minute'} in ${talks} ${talks === 1 ? 'talk' : 'talks'}` : talked ? 'talked with Elvo, the minutes were not counted yet' : 'no talk with Elvo'}`, minutesWeek: (n, talks) => `Last 7 days: ${n} min in ${talks} ${talks === 1 ? 'talk' : 'talks'}`, said: (voice, text) => `Messages: ${voice} spoken, ${text} typed`, withElvo: 'Talked with Elvo', tapDay: 'Tap a day to see its talks.',
      report: 'Progress report', reportOf: name => `${name}'s progress report`,
      reportTalk: (name, a, b, n) => a ? `${name} talked with Elvo on ${a} of ${b} ${b === 1 ? 'day' : 'days'}${n ? `, ${n} ${n === 1 ? 'minute' : 'minutes'} in all` : ''}.` : `${name} did not talk with Elvo in these 7 days.`,
      reportMore: n => n ? `That is ${Math.abs(n)} ${Math.abs(n) === 1 ? 'minute' : 'minutes'} ${n > 0 ? 'more' : 'less'} than in the 7 days before.` : 'That is as long as in the 7 days before.',
      reportSteps: (a, b) => b ? `${a} of ${b} plan ${b === 1 ? 'step is' : 'steps are'} finished.` : 'There was no approved plan in these days.',
      reportSums: ['Days with Elvo', 'Minutes with Elvo', 'Steps finished', 'Plans completed'], reportKinds: 'Steps of each kind', reportFelt: 'Feelings', reportNext: 'In the next 7 days', reportNone: 'Nothing in these days.', reportFree: 'No homework or exam.',
      clear: 'Clear history', clearSure: 'Clear the history of this day?', clearGoes: 'The talks, notes, feelings and learning notes of this day are deleted, and Elvo forgets them too. This cannot be undone. The minutes, plans and alerts stay.', clearNo: 'Keep it', clearYes: 'Yes, clear it', cleared: 'There is no history for this day.',
      daySum: (n, talks) => `${n || 'Less than 1'} ${n > 1 ? 'minutes' : 'minute'} in ${talks} ${talks === 1 ? 'talk' : 'talks'}`, dayOld: 'Talked with Elvo, but the talks were not noted yet.', dayNone: 'No talk with Elvo on this day.', long: n => n ? `${n} min` : '<1 min', about: 'Talked about', noTopic: 'No topic noted', dayPlan: (a, b) => `Plan: ${a} of ${b} steps finished`, dayNote: "These are Elvo's short notes. Your child's exact words are never saved, and not every message gets a note.", asks: 'What your child asked', by: { voice: '🎤 Spoken', text: '⌨️ Typed' },
      topics: { animals: 'Animals', cartoons: 'Cartoons and films', stories: 'Stories and books', games: 'Games and toys', sports: 'Sports', art: 'Drawing and crafts', music: 'Music', space: 'Space', nature: 'Nature', science: 'How things work', maths: 'Maths', words: 'Words and languages', school: 'School and homework', friends: 'Friends', food: 'Food', trips: 'Trips and places', vehicles: 'Cars, trains and planes', technology: 'Computers and robots', jokes: 'Jokes and riddles', plans: 'Plans for the day' },
      showQuiet: 'View inactivity', quietTitle: 'Days without a talk in the last 4 weeks', quietNone: 'There are none. Well done!', remind: name => `Remind ${name}`, waits: name => `${name} has not seen it yet`,
      progress: 'Progress',
      again: 'Start the demo again', againText: 'Deletes what you wrote about your child, the moods, plans and alerts, and brings the sample child back. You are asked first.', againStays: 'Your account and the PIN of your child stay.', againDo: 'Start again', sure: 'Delete everything and start again?', sureText: 'This cannot be undone. The sample child comes back after it.',
      goes: 'This is deleted', stays: 'This stays', sureYes: 'Yes, delete everything', sureNo: 'No, keep everything', keeps: ['Your account: your details and password', "Your child's PIN"],
      loses: (name, own) => [...(own ? [`Everything you wrote about ${name}: age, date of birth, gender, likes, topics to avoid, times and languages`, 'Homework, activities and exams'] : []), 'All moods that Elvo wrote down', 'What was hard, and what is understood', 'All plans, with the finished steps, stars and gifts', 'All alerts and the history of the talks', 'The saved greeting and answers of Elvo'], cancel: 'Cancel', save: 'Save',
      likesHint: 'animals, drawing, space', likesText: 'Elvo talks only about these topics, and about feelings, the day and school work. Leave it empty to allow every topic.', avoidText: 'Elvo never talks about these. It kindly tells your child to ask you.',
      profile: 'My child', profileText: 'Elvo uses this to talk with your child and make plans.', child: 'About your child', addHomework: 'Add homework', addSport: 'Add an activity', addExam: 'Add an exam', monthBefore: 'Earlier', monthAfter: 'Later', noDates: 'No homework or exams in these weeks.', pickToday: 'Today', pickHour: 'Hour', pickMinute: 'Minutes', pickDone: 'Done', minuteLess: 'One minute earlier', minuteMore: 'One minute later', avoidHint: 'For example: war, scary films', name: 'First name', age: 'Age', birth: 'Date of birth', birthText: 'Not required. Elvo uses it for the age and a birthday wish. The full date is never sent to the AI.', noBirth: 'Choose a date', birthHint: 'Tap the month at the top to open any year.', gender: 'Gender', genders: { girl: 'Girl', boy: 'Boy' }, birthdayNow: name => `🎂 ${name}'s birthday today!`, knows: 'Languages your child knows', knowsText: 'Tap every language that your child speaks. Elvo begins in the one with the star, and your child can change to the others.', isFirst: '⭐ Default', makeFirst: 'Make default', isDefault: name => `${name} (default)`, oneLanguage: 'Your child needs at least one language.', home: 'Home from school', bed: 'Bedtime', likes: 'Likes', avoid: 'Topics Elvo should avoid', homework: 'Homework', sports: 'Sports and activities', exams: 'Exams', what: 'What', due: 'Due', date: 'Date', from: 'From', to: 'To', remove: 'Remove',
      due_on: 'due', oldServer: 'Nothing was changed. Elvo has an update: restart the server, then try again.', offline: 'No connection. Trying again.',
      alert: [name => `${name} may need you now`, 'Elvo noticed signs of serious distress and told your child to go to a trusted grown-up. Stay calm, sit together and listen. If anyone is in danger, call the emergency number.'],
      calm: [name => `${name} seems upset`, 'A calm moment without questions would help. Your child may also want to talk to another trusted grown-up, such as a teacher.'],
      moods: { happy: 'Happy', excited: 'Excited', calm: 'Calm', tired: 'Tired', worried: 'Worried', sad: 'Sad', angry: 'Angry', frustrated: 'Frustrated', discouraged: 'Discouraged' } },
    fr: { bye: { title: 'Voulez-vous vous déconnecter ?', text: 'Il faudra votre mot de passe pour rouvrir cette page. Le plan et les humeurs restent enregistrés.', stay: 'Rester ici', leave: 'Se déconnecter', done: 'À bientôt !', failed: 'Vous êtes encore connecté·e. Vérifiez la connexion et réessayez.' },
      told: name => `${name} a raconté du nouveau à Elvo`, toldText: "Ce n'est pas encore dans les détails de votre enfant. Si vous acceptez, Elvo s'en souvient et l'utilise pour les prochains plans.", toldKinds: { exam: 'Contrôle', homework: 'Devoir', activity: 'Activité', like: 'Aime' }, toldLike: 'Elvo pourra alors en parler aussi', due: day => `pour ${day}`, adds: list => `Si vous acceptez, ceci est aussi ajouté aux détails de votre enfant : ${list}`,
      toast: { changeYes: name => `Plan changé ! Elvo le dira à ${name}.`, changeNo: name => `Le plan reste comme il est. Elvo le dira à ${name}.`, clear: () => "L'historique de ce jour est effacé.", told: (name, title) => `Ajouté ! Elvo s'en souvient : ${title}.`, untold: (name, title) => `Pas ajouté : ${title}. Elvo ne le demandera plus.`, yes: name => `Plan accepté ! Elvo le dira à ${name}.`, no: name => `Plan refusé. ${name} peut en faire un autre avec Elvo.`, seen: name => `Merci d'être là pour ${name}.`, reset: () => 'La démo recommence depuis le début.', speak: (name, language) => `Enregistré ! Elvo parle maintenant en ${language} avec ${name}.`,
        me: () => 'Enregistré ! Vos informations sont à jour.', password: () => 'Mot de passe changé. Utilisez le nouveau à partir de maintenant.',
        profile: () => 'Enregistré ! Elvo utilisera les nouveaux détails.', plan: () => 'Enregistré ! Acceptez ou refusez maintenant le plan.', remind: name => `Invitation envoyée ! Elvo la montre à ${name} sur sa page.`, dropped: () => 'Le plan est supprimé.', pinNew: name => `Code créé ! ${name} peut maintenant ouvrir Elvo.`, pin: name => `Code changé. ${name} doit utiliser le nouveau.` },
      close: 'Fermer', notSent: "Pas de connexion : rien n'a changé. Veuillez réessayer.", out: 'Se déconnecter', newKey: 'Créez un code pour votre enfant', newKeyText: "Votre enfant en a besoin pour ouvrir Elvo. Cette page reste fermée pour lui ou elle.", key: 'Comment votre enfant ouvre Elvo', keyText: "Votre enfant n'a pas besoin de mot de passe, seulement d'un code.", pinRow: 'Code à 4 chiffres', pinRowText: 'Sur cet appareil, votre enfant choisit Enfant et tape le code.', pinReady: '✓ Prêt', pinMissing: 'Pas encore créé', deviceRow: 'Un autre téléphone ou une tablette', deviceRowText: "Ouvrez-y une fois le lien enfant. Ensuite, le code suffit.", copyLink: 'Copier le lien enfant', copied: "Copié. Ouvrez-le sur l'appareil de votre enfant.", makePin: 'Créer le code', changePin: 'Changer le code', pinTitle: 'Le code de votre enfant', pinText: "Choisissez 4 chiffres faciles à retenir pour votre enfant, mais pas votre code bancaire.", pinLabel: '4 chiffres', pinAgain: 'Tapez encore les 4 mêmes chiffres', pinOther: 'Les deux codes ne sont pas pareils. Tapez encore le deuxième.', savePin: 'Enregistrer',
      me: 'Mon compte', meText: "Vos propres informations. Vous seul·e les voyez sur cette page, et Elvo ne les dit jamais à votre enfant.", meEdit: 'Modifier mes informations', meTitle: 'Mes informations', meHelp: 'Seul le nom d’utilisateur est nécessaire. Il sert à vous connecter.', meFirst: 'Prénom', meLast: 'Nom', mePhone: 'Téléphone', meChildren: "Combien d'enfants avez-vous ?", meCount: 'Enfants', meEmail: 'E-mail', meSign: 'Nom d’utilisateur',
      accountWrong: 'Le nom d’utilisateur doit avoir 2 à 30 lettres de a à z sans accent, chiffres, - ou _, sans espace.', accountUsed: 'Ce nom d’utilisateur est déjà pris. Choisissez-en un autre.', emailWrong: "Cette adresse e-mail n'est pas correcte. Elle ressemble à nom@exemple.com.", phoneWrong: "Ce numéro de téléphone n'est pas correct. Il ressemble à +33 6 12 34 56 78.",
      passwordEdit: 'Changer le mot de passe', passwordHelp: 'Vos autres appareils seront déconnectés. Le code de votre enfant ne change pas.', passwordOld: 'Votre mot de passe actuel', passwordNew: n => `Nouveau mot de passe (au moins ${n} caractères)`, passwordAgain: 'Tapez encore le nouveau mot de passe', passwordShow: 'Afficher', passwordHide: 'Cacher',
      passwordShort: n => `Le nouveau mot de passe doit avoir au moins ${n} caractères.`, passwordOther: 'Les deux nouveaux mots de passe ne sont pas pareils. Tapez encore le deuxième.', passwordSame: "Le nouveau mot de passe est le même que l'ancien.", passwordWrong: "Votre mot de passe actuel n'est pas correct.", passwordTries: 'Trop de tentatives. Attendez 15 minutes, puis réessayez.',
      hello: name => `La journée de ${name}`,
      seen: "Je m'en occupe", thinking: 'Elvo prépare un plan', noPlan: 'Pas encore de plan', freeDay: "Pas de plan aujourd'hui", replaced: 'Remplacé par un plus récent', moreToday: n => `Autres plans du jour (${n})`, openPlan: title => `Ouvrir le plan : ${title}`, madeAt: (time, n) => `Préparé à ${time} · ${n} étape${n > 1 ? 's' : ''}`, freeText: name => `C'est l'anniversaire de ${name}, alors Elvo ne prépare pas de plan. Profitez de la journée ensemble !`, noPlanText: 'Quand votre enfant raconte sa journée à Elvo, un plan apparaît ici pour votre accord.',
      why: 'Pourquoi Elvo propose cela', yes: 'Accepter', no: 'Refuser', proposed: 'En attente de votre réponse', approved: 'Vous avez accepté', declined: 'Vous avez refusé', tomorrow: 'pour demain', done: (a, b) => `${a} étape(s) sur ${b} terminée(s)`,
      editPlan: 'Modifier le plan', editWaits: 'Enregistrez vos changements, puis acceptez ou refusez le plan.', showPlan: 'Afficher', hidePlan: 'Masquer', deletePlan: 'Supprimer', planBrief: (n, minutes) => `${n} étape${n > 1 ? 's' : ''} · ${minutes} min`, dropTitle: 'Supprimer ce plan ?', dropNo: 'Le garder', dropYes: 'Oui, supprimer',
      dropText: (plan, title, name) => `« ${title} » ne pourra pas être récupéré.${plan.status === 'approved' ? ` ${plan.opened ? '' : `${name} ne le verra plus. `}Ses étapes ne comptent plus dans Progrès. ${name} garde les cadeaux.` : ''}`, planName: 'Nom du plan', addStep: 'Ajouter une étape', kind: 'Type', start: 'Début', minutes: 'Minutes',
      kinds: { snack: 'Goûter', rest: 'Repos', homework: 'Devoirs', revision: 'Révision', sport: 'Activité', play: 'Jeu', family: 'Famille' },
      change: 'Elvo voudrait changer le plan', changeText: name => `${name} continue avec le plan actuel jusqu'à votre réponse.`, changeWhy: 'Ce qui est nouveau', changeStays: 'Ne change pas', changeNew: 'À partir de maintenant', changeGone: "N'y est plus", changed: 'Changé ensuite', planChange: 'Vous a demandé de changer le plan', changeYes: 'Vous avez accepté le changement', changeNo: 'Vous avez gardé le plan',
      learning: 'Apprentissage', learningText: "Ce qui était difficile pour votre enfant, et ce qu'il ou elle a montré avoir compris. Elvo écrit « compris » seulement après une bonne réponse.", learningNone: "Quand une notion de l'école est difficile pour votre enfant, elle apparaît ici.", hard: 'Encore difficile', understood: 'Compris', hardTimes: (n, date) => `Difficile ${n} fois, la première le ${date}`, knownAt: date => `Compris le ${date}`, hardHelp: 'Essayez ensemble cinq minutes, avec des objets à compter, à couper ou à dessiner.', helped: way => `Ce qui a aidé : ${way}`,
      ways: { things: 'des objets à compter, à toucher ou à dessiner', story: 'une petite histoire', steps: 'de plus petites étapes', model: "regarder d'abord un exemple" }, sawHard: name => `A remarqué que c'est difficile : ${name}`, sawKnown: name => `A vérifié que votre enfant a compris : ${name}`, sawText: "Elvo l'explique chaque fois autrement, et pose une petite question.",
      story: "Ce qu'Elvo a fait", storyNone: "Rien pour l'instant. Commencez un appel et dites à Elvo comment vous vous sentez.", noticed: "A remarqué l'humeur", planned: 'A préparé un plan et vous a demandé', completed: 'Terminé', completedPlans: 'Plans terminés', completedNone: "Un plan apparaît ici quand votre enfant a fini toutes les étapes et ouvert le cadeau d'Elvo.", completedAll: 'A fini tout le plan et ouvert un cadeau', stepsOn: (date, n) => `${date} · ${n} étape${n > 1 ? 's' : ''}`, saidYes: 'Vous avez accepté le plan', saidNo: 'Vous avez refusé le plan', alerted: 'Vous a alerté',
      digest: name => `La journée de ${name} en bref`, digestNone: name => `${name} n'a pas encore parlé avec Elvo aujourd'hui. Le résumé de la journée apparaît ici après une discussion.`, digestAt: time => `Écrit par l'IA d'Elvo à ${time}`, digestWriting: 'Elvo écrit le résumé…', digestRules: 'Préparé par Elvo', digestDone: "Réussi aujourd'hui", digestFelt: 'Humeur', digestHard: 'Difficile', digestWeek: 'Progrès de la semaine', digestDo: 'Pour vous', digestFree: 'Rien à faire pour le moment.',
      digestNothing: 'Rien pour le moment', digestSteps: (a, b) => `${a} étapes sur ${b}`, digestEasy: 'Rien de particulier', digestLearned: names => `Compris : ${names}`, digestSoon: (title, date) => `${title} : ${date}`, digestHelp: name => `Essayez « ${name} » ensemble pendant cinq minutes.`, numbers: 'Plus de détails : minutes, discussions et actions d’Elvo',
      noMoodText: "Elvo note l'humeur ici après une discussion.", edit: 'Modifier', sample: "Voici un enfant d'exemple. Touchez « Modifier les détails » pour décrire le vôtre.", nothing: "Rien pour l'instant",
      alertsTab: 'Alertes', profileTab: 'Profil', alertsNow: 'À voir maintenant', alertsNone: "Rien à voir pour l'instant.", alertsBefore: 'Alertes précédentes', alertsBeforeNone: "Il n'y en a pas. Quand Elvo remarque que votre enfant a peut-être besoin de vous, vous le voyez ici.", look: 'Ouvrir', readOne: 'Marquer comme lu', readAll: 'Tout marquer comme lu', isRead: '✓ Lu', caredFor: date => `Vous vous en êtes occupé : ${date}`, waitsFor: n => `${n} ${n > 1 ? 'choses à voir' : 'chose à voir'}`,
      menu: 'Menu', todayTab: "Aujourd'hui", settings: 'Réglages', needsYou: 'À voir', lately: 'Humeurs de la semaine', weekFrom: name => `D'après les discussions de ${name} avec Elvo cette semaine`, weekMostly: names => `Surtout : ${names.join(' et ').toLowerCase()}`, weekMixed: 'Des hauts et des bas', felt: name => `${name.toLowerCase()}.`, noFeeling: 'aucune humeur notée', none: 'Aucun',
      myChild: 'Mon enfant', editChild: 'Modifier les détails', years: n => `${n} ${n < 2 ? 'an' : 'ans'}`, empty: 'Pas encore rempli',
      activity: 'Activité de la semaine', activeDays: (a, b) => `A parlé ${a} ${a > 1 ? 'jours' : 'jour'} sur ${b}`, activityNone: 'Une barre apparaît ici pour chaque jour où votre enfant parle avec Elvo.', allDays: 'Une discussion avec Elvo chaque jour. Bravo !', quiet: days => `Pas de discussion avec Elvo : ${days}`, quietDays: n => `${n} ${n > 1 ? 'jours' : 'jour'}`,
      minutesOn: (date, n, talks, talked) => `${date} : ${talks ? `${n || 'moins de 1'} ${n > 1 ? 'minutes' : 'minute'} en ${talks} ${talks > 1 ? 'discussions' : 'discussion'}` : talked ? "a parlé avec Elvo, les minutes n'étaient pas encore comptées" : 'pas de discussion avec Elvo'}`, minutesWeek: (n, talks) => `7 derniers jours : ${n} min en ${talks} ${talks > 1 ? 'discussions' : 'discussion'}`, said: (voice, text) => `Messages : ${voice} à l'oral, ${text} à l'écrit`, withElvo: 'A parlé avec Elvo', tapDay: 'Touchez un jour pour voir ses discussions.',
      report: 'Bilan de progrès', reportOf: name => `Bilan de progrès : ${name}`,
      reportTalk: (name, a, b, n) => a ? `${name} a parlé avec Elvo ${a} ${a > 1 ? 'jours' : 'jour'} sur ${b}${n ? `, ${n} ${n > 1 ? 'minutes' : 'minute'} en tout` : ''}.` : `${name} n'a pas parlé avec Elvo pendant ces 7 jours.`,
      reportMore: n => n ? `C'est ${Math.abs(n)} ${Math.abs(n) > 1 ? 'minutes' : 'minute'} de ${n > 0 ? 'plus' : 'moins'} que les 7 jours précédents.` : "C'est autant que les 7 jours précédents.",
      reportSteps: (a, b) => b ? `Étapes de plan terminées : ${a} sur ${b}.` : "Il n'y a pas eu de plan accepté pendant ces jours.",
      reportSums: ['Jours avec Elvo', 'Minutes avec Elvo', 'Étapes terminées', 'Plans terminés'], reportKinds: 'Étapes de chaque type', reportFelt: 'Humeurs', reportNext: 'Dans les 7 prochains jours', reportNone: 'Rien pendant ces jours.', reportFree: 'Pas de devoir ni de contrôle.',
      clear: "Effacer l'historique", clearSure: "Effacer l'historique de ce jour ?", clearGoes: 'Les conversations, les notes, les humeurs et les notes d’apprentissage de ce jour sont supprimées, et Elvo les oublie aussi. Cette action est définitive. Les minutes, les plans et les alertes restent.', clearNo: 'Garder', clearYes: 'Oui, effacer', cleared: "Il n'y a pas d'historique pour ce jour.",
      daySum: (n, talks) => `${n || 'Moins de 1'} ${n > 1 ? 'minutes' : 'minute'} en ${talks} ${talks > 1 ? 'discussions' : 'discussion'}`, dayOld: "A parlé avec Elvo, mais les discussions n'étaient pas encore notées.", dayNone: 'Pas de discussion avec Elvo ce jour-là.', long: n => n ? `${n} min` : '<1 min', about: 'Sujets', noTopic: 'Aucun sujet noté', dayPlan: (a, b) => `Plan : ${a} étape(s) sur ${b} terminée(s)`, dayNote: "Ce sont de courtes notes d'Elvo. Les mots exacts de votre enfant ne sont jamais enregistrés, et tous les messages n'ont pas de note.", asks: 'Ce que votre enfant a demandé', by: { voice: "🎤 À l'oral", text: "⌨️ À l'écrit" },
      topics: { animals: 'Animaux', cartoons: 'Dessins animés et films', stories: 'Histoires et livres', games: 'Jeux et jouets', sports: 'Sport', art: 'Dessin et bricolage', music: 'Musique', space: 'Espace', nature: 'Nature', science: 'Comment ça marche', maths: 'Maths', words: 'Mots et langues', school: 'École et devoirs', friends: 'Amis', food: 'Nourriture', trips: 'Voyages et lieux', vehicles: 'Voitures, trains et avions', technology: 'Ordinateurs et robots', jokes: 'Blagues et devinettes', plans: 'Programme du jour' },
      showQuiet: "Voir l'inactivité", quietTitle: 'Jours sans discussion ces 4 dernières semaines', quietNone: "Il n'y en a pas. Bravo !", remind: name => `Inviter ${name}`, waits: name => `${name} ne l'a pas encore vu`,
      progress: 'Progrès',
      again: 'Recommencer la démo', againText: "Efface ce que vous avez écrit sur votre enfant, les humeurs, les plans et les alertes, et remet l'enfant d'exemple. Une question vous est posée avant.", againStays: 'Votre compte et le code de votre enfant restent.', againDo: 'Recommencer', sure: 'Tout effacer et recommencer ?', sureText: "C'est définitif. L'enfant d'exemple revient ensuite.",
      goes: 'Ce qui est effacé', stays: 'Ce qui reste', sureYes: 'Oui, tout effacer', sureNo: 'Non, tout garder', keeps: ['Votre compte : vos informations et votre mot de passe', 'Le code de votre enfant'],
      loses: (name, own) => [...(own ? [`Tout ce que vous avez écrit sur ${name} : âge, date de naissance, genre, goûts, sujets à éviter, horaires et langues`, 'Les devoirs, les activités et les contrôles'] : []), "Toutes les humeurs notées par Elvo", "Ce qui était difficile, et ce qui est compris", 'Tous les plans, avec les étapes terminées, les étoiles et les cadeaux', "Toutes les alertes et l'historique des discussions", "L'accueil et les réponses enregistrés d'Elvo"], cancel: 'Annuler', save: 'Enregistrer',
      likesHint: 'les animaux, le dessin, l\'espace', likesText: "Elvo parle seulement de ces sujets, et des émotions, de la journée et de l'école. Laissez vide pour permettre tous les sujets.", avoidText: "Elvo n'en parle jamais. Elle propose gentiment à votre enfant de vous demander.",
      profile: 'Mon enfant', profileText: 'Elvo utilise ces informations pour parler et préparer des plans avec votre enfant.', child: 'Votre enfant', addHomework: 'Ajouter un devoir', addSport: 'Ajouter une activité', addExam: 'Ajouter un contrôle', monthBefore: 'Avant', monthAfter: 'Après', noDates: 'Pas de devoirs ni de contrôles ces semaines-là.', pickToday: "Aujourd'hui", pickHour: 'Heure', pickMinute: 'Minutes', pickDone: 'Valider', minuteLess: 'Une minute plus tôt', minuteMore: 'Une minute plus tard', avoidHint: 'Par exemple : la guerre, les films qui font peur', name: 'Prénom', age: 'Âge', birth: 'Date de naissance', birthText: "Facultatif. Elvo l'utilise pour l'âge et pour souhaiter l'anniversaire. La date complète n'est jamais envoyée à l'IA.", noBirth: 'Choisir une date', birthHint: "Touchez le mois en haut pour ouvrir une autre année.", gender: 'Genre', genders: { girl: 'Fille', boy: 'Garçon' }, birthdayNow: name => `🎂 C'est l'anniversaire de ${name} !`, knows: 'Les langues de votre enfant', knowsText: "Touchez chaque langue que votre enfant parle. Elvo commence dans celle qui a l'étoile, et votre enfant peut passer aux autres.", isFirst: '⭐ Par défaut', makeFirst: 'Choisir par défaut', isDefault: name => `${name} (par défaut)`, oneLanguage: 'Votre enfant a besoin d’au moins une langue.', home: "Retour de l'école", bed: 'Coucher', likes: 'Aime', avoid: 'Sujets à éviter', homework: 'Devoirs', sports: 'Sports et activités', exams: 'Contrôles', what: 'Quoi', due: 'Pour le', date: 'Date', from: 'De', to: 'À', remove: 'Enlever',
      due_on: 'pour', oldServer: "Rien n'a changé. Elvo a une mise à jour : redémarrez le serveur, puis réessayez.", offline: 'Pas de connexion. Nouvel essai.',
      alert: [name => `${name} a peut-être besoin de vous`, "Elvo a remarqué des signes de détresse et a dit à votre enfant d'aller voir un adulte de confiance. Restez calme, asseyez-vous ensemble et écoutez. Si quelqu'un est en danger, appelez les urgences."],
      calm: [name => `${name} semble bouleversé·e`, "Un moment calme, sans questions, l'aiderait. Votre enfant peut aussi vouloir parler à un autre adulte de confiance, comme un enseignant."],
      moods: { happy: 'Joie', excited: 'Énergie', calm: 'Calme', tired: 'Fatigue', worried: 'Souci', sad: 'Tristesse', angry: 'Colère', frustrated: 'Frustration', discouraged: 'Découragement' } },
  };
  const FACES = CHILD_FACES;
  const TONGUES = { en: ['Hello!', 'English', 'var(--mist)'], fr: ['Bonjour !', 'Français', 'var(--coral-tint)'], ar: ['مرحبًا!', 'العربية', 'var(--amber-tint)'] }; // each language in its own words
  const lang = new URLSearchParams(location.search).get('lang') === 'fr' ? 'fr' : 'en'; // English for everybody, also in a French browser. parent.html?lang=fr shows the French words
  const VIEWS = { today: 'todayTab', child: 'myChild', progress: 'progress', alerts: 'alertsTab', profile: 'profileTab', settings: 'settings' }, LISTS = ['homework', 'sports', 'exams'];
  const t = TEXT[lang];
  let view = 'today', data = null, drawn = '', timer = null, known = null, asked = false;

  async function send(path, body = {}) {
    const reply = await fetch(`api/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => { throw new Error(t.notSent); });
    if (reply.ok) return;
    if (reply.status === 401) location.replace('login.html');
    if (reply.status === 404) throw new Error(t.oldServer); // the page is newer than the program that answers
    throw Object.assign(new Error((await reply.json()).error), { status: reply.status });
  }
  const time = at => new Date(at * 1000).toLocaleString(lang, { weekday: 'short', hour: '2-digit', minute: '2-digit' });
  const tongue = code => new Intl.DisplayNames([lang], { type: 'language' }).of(code);
  const day = date => new Date(`${date}T12:00`).toLocaleDateString(lang, { weekday: 'short', day: 'numeric', month: 'short' });
  const make = (tag, text, name = '') => { const e = document.createElement(tag); e.className = name; e.textContent = text; return e; };

  function translate() {
    document.documentElement.lang = lang;
    for (const e of document.querySelectorAll('[data-t]')) e.textContent = t[e.dataset.t];
    for (const e of document.querySelectorAll('[data-label]')) e.setAttribute('aria-label', t[e.dataset.label]);
    for (const e of document.querySelectorAll('[data-hint]')) e.placeholder = t[e.dataset.hint];
    for (const list of LISTS) $(`edit-${list}`).setAttribute('aria-label', `${t.edit}: ${t[list]}`);
  }

  // Elvo tells what a button did: it hops, or shakes its head when something went wrong. A new message takes the place of the old one.
  function toast(text, oops = false) {
    const box = make('div', '', `toast${oops ? ' oops' : ''}`), elvo = make('span', '', 'toast-elvo'), words = make('b', text), shut = make('button', '✕', 'shut');
    let wait;
    const close = () => { clearTimeout(wait); box.classList.add('gone'); setTimeout(() => box.remove(), 300); }, start = () => { wait = setTimeout(close, oops ? 8000 : 4500); };
    elvo.innerHTML = elvoPicture(); words.dir = 'auto'; shut.type = 'button'; shut.setAttribute('aria-label', t.close); shut.onclick = close;
    box.onpointerenter = () => clearTimeout(wait); box.onpointerleave = start; // it waits while somebody points at it
    box.append(elvo, words, shut); $('toasts').replaceChildren(box); start();
  }
  const tell = (name, ...more) => toast(t.toast[name](data.profile.name, ...more));

  function ping() { // two soft notes. Browsers allow sound only after a click on the page
    try {
      const sound = new AudioContext();
      for (const [i, note] of [660, 880].entries()) {
        const tone = sound.createOscillator(), volume = sound.createGain(), at = sound.currentTime + i * 0.22;
        tone.frequency.value = note; volume.gain.setValueAtTime(0.15, at); volume.gain.exponentialRampToValueAtTime(0.001, at + 0.5);
        tone.connect(volume).connect(sound.destination); tone.start(at); tone.stop(at + 0.5);
      }
      setTimeout(() => sound.close(), 1200);
    } catch { /* the alert is still on the screen */ }
  }

  let urgent = false; // an alert waits. It shows above every part, and in Alerts it is in the list
  // The menu shows one part of the page. The address remembers it, so a reload stays there.
  function show(name) {
    view = VIEWS[name] ? name : 'today';
    for (const part of Object.keys(VIEWS)) {
      $(`view-${part}`).hidden = part !== view;
      if (part === view) $(`go-${part}`).setAttribute('aria-current', 'page'); else $(`go-${part}`).removeAttribute('aria-current');
    }
    $('open-report').hidden = !['today', 'progress'].includes(view); $('alert').hidden = !urgent || view === 'alerts'; title();
  }
  function open(part) { history.replaceState(null, '', `#${part}`); show(part); scrollTo(0, 0); }
  function title() { if (data) $('hello').textContent = view === 'today' ? t.hello(data.profile.name) : t[VIEWS[view]]; }

  // The part Alerts: everything that waits for the parent, each with a button to its place, and the alerts that the parent took care of.
  // Marked as read, a thing still waits for its answer, but the number in the menu does not count it. A serious alert has only its own button, so it is never gone by "Mark all as read".
  let todo = []; // what waits for the parent, for the summary of the day
  let unread = []; // the names of what is not read yet, as in notice() in store.py
  function drawAlerts() {
    const { profile, plan, change, told = [], alerts, thinking } = data, words = one => { const [title, text] = one.home ? t.calm : t.alert; return [title(profile.name), text]; }, full = at => new Date(at * 1000).toLocaleString(lang, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
    const row = (icon, title, text, small, look = '', ...presses) => {
      const li = make('li', '', look), picture = make('i', icon), box = make('div', ''), name = make('b', title); picture.ariaHidden = 'true'; name.dir = 'auto';
      box.append(name, ...[[text, ''], [small, 'muted']].filter(([line]) => line).map(([line, look]) => { const p = make('p', line, look); p.dir = 'auto'; return p; })); li.append(picture, box);
      if (presses.length) { const all = make('div', '', 'press'); all.append(...presses.map(([words, look, go]) => { const b = make('button', words, look); b.type = 'button'; b.setAttribute('aria-label', `${words}: ${title}`); b.onclick = () => go(b); return b; })); li.append(all); }
      return li;
    };
    const read = new Set(data.read || []); unread = [];
    const wait = (names, part, icon, title, text) => { // to open it is to read it
      const fresh = names.filter(name => !read.has(name)); unread.push(...fresh);
      return row(icon, title, text, fresh.length ? '' : t.isRead, fresh.length ? 'new' : 'read', ...(fresh.length ? [[t.readOne, 'toy', b => act('parent/read', { items: fresh }, b)]] : []), [t.look, 'toy violet', () => { if (fresh.length) act('parent/read', { items: fresh }); open(part); }]);
    };
    todo = []; const need = (text, words, look, go) => todo.push({ text, words, look, go }); // the same things in short, for the top of Today
    const waits = [
      ...alerts.filter(one => !one.seen).map(one => row('🔔', ...words(one), full(one.at), 'urgent', [t.seen, 'toy no', async b => { if (await act('parent/seen', { alert: one.id }, b)) tell('seen'); }])),
      ...(told.length ? [wait(told.map(one => `told:${one.id}`), 'today', '💬', t.told(profile.name), told.map(one => `${t.toldKinds[one.kind]}: ${one.title}`).join(', '))] : []),
      ...(plan?.status === 'proposed' && !thinking ? [wait([`plan:${plan.id}`], 'today', '🗺️', plan.title, t.proposed)] : []),
      ...(change ? [wait([`plan:${change.id}`], 'today', '🔄', t.change, change.why)] : []),
      ...(data.has_pin ? [] : [wait(['pin'], 'settings', '🔑', t.newKey, t.newKeyText)]),
    ], past = alerts.filter(one => one.seen).map(one => row('🔔', words(one)[0], full(one.at), t.caredFor(full(one.seen))));
    if (told.length) need(t.told(profile.name), t.look, 'toy', () => $('told').scrollIntoView({ behavior: 'smooth', block: 'center' }));
    if (plan?.status === 'proposed' && !thinking) need(`${t.proposed}: ${plan.title}`, t.look, 'toy violet', () => $('plan').scrollIntoView({ behavior: 'smooth', block: 'center' }));
    if (change) need(t.change, t.look, 'toy violet', () => $('change').scrollIntoView({ behavior: 'smooth', block: 'center' }));
    if (!data.has_pin) need(t.newKey, t.look, 'toy', () => open('settings'));
    $('waits').replaceChildren(...waits); $('waits-none').hidden = waits.length > 0; $('past').replaceChildren(...past); $('past-none').hidden = past.length > 0;
    const count = waits.filter(li => li.className !== 'read').length; $('read-all').hidden = !unread.length;
    $('dot-alerts').hidden = !count; $('dot-alerts').textContent = count; $('dot-alerts').setAttribute('aria-label', t.waitsFor(count));
  }

  // What the child told Elvo and is not in the details yet. The parent says yes or no to each. When a plan was made with it, the yes for the plan counts too, see decide() in store.py.
  const TOLD = { exam: 'revision', homework: 'homework', activity: 'sport', like: 'play' };
  function drawTold(rows) {
    $('told').hidden = !rows.length; $('told-title').textContent = t.told(data.profile.name);
    const date = text => new Date(`${text}T12:00`).toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' });
    $('told-list').replaceChildren(...rows.map(one => {
      const { more } = one, li = make('li', ''), picture = make('span', '', 'pic'), words = make('div', ''), name = make('b', one.title), yes = make('button', t.yes, 'toy yes'), no = make('button', t.no, 'toy no'), buttonsBox = make('div', '', 'told-buttons');
      const when = one.kind === 'like' ? t.toldLike : one.kind === 'activity' ? `${more.days.map(i => new Date(2024, 0, 1 + i).toLocaleDateString(lang, { weekday: 'long' })).join(', ')}, ${more.start}–${more.end}` : one.kind === 'exam' ? date(more.date) : t.due(date(more.due));
      picture.innerHTML = buttons.step({ icon: one.icon, kind: TOLD[one.kind] }); picture.ariaHidden = 'true'; name.dir = 'auto'; words.append(make('small', t.toldKinds[one.kind], 'told-kind'), name, make('small', when));
      for (const [b, approve] of [[yes, true], [no, false]]) { b.type = 'button'; b.setAttribute('aria-label', `${b.textContent}: ${one.title}`); b.onclick = async () => { if (await act('parent/told', { id: one.id, approve }, b)) tell(approve ? 'told' : 'untold', one.title); }; }
      buttonsBox.append(yes, no); li.append(picture, words, buttonsBox);
      return li;
    }));
  }

  // Something is new, so Elvo wants to change the plan that the child follows. Nothing changes before the parent says yes.
  function drawChange(change) {
    $('change').hidden = !change;
    if (!change) return;
    $('change-text').textContent = t.changeText(data.profile.name); $('change-why').textContent = change.why; $('change-reason').textContent = change.reason; $('change-name').textContent = change.title;
    drawSteps($('change-steps'), change.steps);
    for (const [id, names] of [['keeps', change.keeps], ['drops', change.drops]]) { $(`change-${id}`).hidden = !names.length; $(`change-${id}-list`).textContent = names.join(', '); }
    const also = (data.told || []).filter(one => one.kind !== 'like' && one.at <= change.at);
    $('change-adds').hidden = !also.length; $('change-adds').textContent = also.length ? t.adds(also.map(one => `${t.toldKinds[one.kind]} ${one.title}`).join(', ')) : '';
  }

  // The day in short, at the top of Today: a few sentences by the AI (see digest() in agent.py), then facts that are counted here, so they are always right, then what the parent can do.
  function drawDigest() {
    const { profile, plan, digest = {}, concepts = [], progress = [] } = data, name = profile.name, clock = at => new Date(at * 1000).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' });
    const today = (data.history?.moods || []).filter(one => one.day === data.today && t.moods[one.mood]), felt = today.map(one => one.mood).filter((mood, i, all) => mood !== all[i - 1]).slice(-2), now = progress.find(row => row.day === data.today);
    const list = names => new Intl.ListFormat(lang, { type: 'conjunction' }).format(names), names = state => concepts.filter(one => one.state === state), week = Date.parse(`${later(data.today, -6)}T00:00`) / 1000;
    const hard = names('hard').slice(0, 2).map(one => one.name), learned = names('understood').filter(one => one.at > week).slice(0, 2).map(one => one.name), [done, total] = ['done', 'total'].map(key => progress.reduce((all, row) => all + row[key], 0));
    $('digest-title').textContent = t.digest(name); $('digest-text').textContent = digest.text || t.digestNone(name);
    $('digest-from').textContent = digest.writing ? t.digestWriting : digest.at ? t.digestAt(clock(digest.at)) : digest.text ? t.digestRules : '';
    $('mood-face').innerHTML = moodFace(felt.at(-1) || 'calm'); $('mood-face').style.opacity = felt.length ? 1 : 0.35;
    $('digest-rows').replaceChildren(...[
      [t.digestDone, now?.total ? t.digestSteps(now.done, now.total) : t.digestNothing, 'var(--lilac)'],
      [t.digestFelt, felt.map(mood => t.moods[mood]).join(' → ') || t.digestNothing, 'var(--coral-tint)'],
      [t.digestHard, hard.length ? list(hard) : t.digestEasy, 'var(--mist)'],
      [t.digestWeek, [total ? t.digestSteps(done, total) : '', learned.length ? t.digestLearned(list(learned)) : ''].filter(Boolean).join('. ') || t.digestNothing, 'var(--mint-tint)'],
    ].map(([title, text, colour]) => { const li = make('li', ''), words = make('b', text); li.style.setProperty('--tint', colour); words.dir = 'auto'; li.append(make('small', title), words); return li; }));
    const near = later(data.today, 3), soon = [...profile.exams.map(one => [one.title, one.date, t.toldKinds.exam]), ...profile.homework.map(one => [one.title, one.due, t.toldKinds.homework])].filter(([, date]) => date >= data.today && date <= near).sort((a, b) => a[1] < b[1] ? -1 : 1).slice(0, 2);
    const rows = [...todo, ...(digest.idea ? [{ text: digest.idea }] : hard.length ? [{ text: t.digestHelp(hard[0]) }] : []), ...soon.map(([title, date, kind]) => ({ text: t.digestSoon(`${kind} ${title}`, day(date)) }))];
    $('digest-todo').replaceChildren(...(rows.length ? rows : [{ text: t.digestFree }]).map(one => {
      const li = make('li', ''), words = make('span', one.text); words.dir = 'auto'; li.append(words);
      if (one.go) { const b = make('button', one.words, one.look); b.type = 'button'; b.setAttribute('aria-label', `${one.words}: ${one.text}`); b.onclick = one.go; li.append(b); }
      return li;
    }));
  }

  // The concepts for school: what is still hard comes first, with something the parent can do.
  const dayOf = at => new Date(at * 1000).toLocaleDateString(lang, { day: 'numeric', month: 'long' });
  const concept = one => {
    const hard = one.state === 'hard', li = make('li', '', hard ? 'hard' : 'known'), picture = make('i', hard ? '🧩' : '🌟'), words = make('div', ''), name = make('b', one.name);
    picture.ariaHidden = 'true'; name.dir = 'auto';
    words.append(name, ...[one.times ? t.hardTimes(one.times, dayOf(one.began)) : '', hard ? '' : t.knownAt(dayOf(one.at)), hard ? t.hardHelp : t.ways[one.way] ? t.helped(t.ways[one.way]) : ''].filter(Boolean).map(text => make('p', text, 'muted')));
    li.append(picture, words, make('span', hard ? t.hard : t.understood, 'status')); return li;
  };
  const byNeed = rows => [...rows].sort((a, b) => (b.state === 'hard') - (a.state === 'hard') || b.at - a.at);
  function drawLearning(rows) { $('learning-none').hidden = rows.length > 0; $('learning').replaceChildren(...byNeed(rows).map(concept)); }

  // The plans that the child finished, with the gift opened. They are gone from the child's page, but not from here.
  function drawCompleted(plans) {
    $('completed-none').hidden = plans.length > 0; $('completed').hidden = !plans.length;
    const open = new Set([...$('completed').children].filter(li => li.children[0]?.open).map(li => li.dataset.plan)); // stays open when there is news
    $('completed').replaceChildren(...plans.map(plan => {
      const li = make('li', ''), box = make('details', ''), head = make('summary', ''), words = make('span', '', 'words'), name = make('b', plan.title), steps = make('ol', '', 'steps');
      li.dataset.plan = String(plan.id); box.open = open.has(li.dataset.plan); name.dir = 'auto';
      words.append(name, make('small', t.stepsOn(new Date(`${plan.day}T12:00`).toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' }), plan.steps.length)));
      head.append(make('span', '🎁', 'pic'), words, make('span', `✓ ${t.completed}`, 'status')); drawSteps(steps, plan.steps); box.append(head, steps); li.append(box);
      return li;
    }));
  }

  // How many things the child said with the voice, and how many it typed. Nothing for the days before this was counted.
  const messages = (rows, before = '') => { const [voice, text] = ['voice', 'text'].map(key => rows.reduce((all, row) => all + (row[key] || 0), 0)); return voice + text ? before + t.said(voice, text) : ''; };
  // The child's daily talks with Elvo: one bar a day, as high as the minutes. Today counts only once the child talked, and the days before the first talk do not count.
  function drawActivity({ first = '', days = [] } = {}) {
    const name = data.profile.name, long = row => new Date(`${row.day}T12:00`).toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' });
    const counted = days.filter(row => first && row.day >= first && (row.talked || row.day < data.today)), week = days.slice(-7), inWeek = counted.filter(row => week.includes(row));
    const quiet = counted.filter(row => !row.talked), now = quiet.filter(row => week.includes(row)), most = Math.max(...week.map(row => row.minutes), 1);
    const names = new Intl.ListFormat(lang, { type: 'conjunction' }).format(now.map(row => new Date(`${row.day}T12:00`).toLocaleDateString(lang, { weekday: 'long' })));
    const text = !inWeek.length ? t.activityNone : now.length ? t.quiet(names) : t.allDays, say = words => { $('activity-text').textContent = words; };
    $('activity-title').textContent = inWeek.length ? t.activeDays(inWeek.length - now.length, inWeek.length) : ''; say(text);
    $('show-quiet').hidden = !inWeek.length; if (!inWeek.length) $('quiet').hidden = true;
    $('activity-warn').hidden = !now.length; $('activity-warn-text').textContent = t.quietDays(now.length);
    $('activity-sum').textContent = inWeek.length ? t.minutesWeek(...['minutes', 'talks'].map(key => week.reduce((all, row) => all + row[key], 0))) : ''; $('activity-said').textContent = messages(week);
    $('activity-bars').replaceChildren(...week.map(row => {
      const li = make('li', ''), none = now.includes(row), bar = make('button', '', `bar time${row.day === data.today ? ' now' : ''}${none ? ' none' : row.talked ? ' talked' : ''}`), track = make('span', '', 'track'), words = t.minutesOn(long(row), row.minutes, row.talks, row.talked) + messages([row], '. ');
      bar.type = 'button'; bar.setAttribute('aria-label', words); track.style.setProperty('--high', row.minutes / most);
      bar.append(make('span', row.minutes || (row.talks ? '<1' : row.talked ? '✓' : none ? '0' : '')), track, make('span', new Date(`${row.day}T12:00`).toLocaleDateString(lang, { weekday: 'short' }), 'day'));
      bar.onpointerenter = bar.onfocus = () => say(words); bar.onpointerleave = bar.onblur = () => say(text);
      bar.setAttribute('aria-haspopup', 'dialog'); bar.onclick = () => openDay(row.day);
      li.append(bar);
      return li;
    }));
    if ($('report').open) drawReport();
    if ($('history').open) drawDay(); // a talk may go on while the parent looks
    $('quiet-days').replaceChildren(...[...quiet].reverse().map(row => make('li', long(row)))); $('quiet-none').hidden = quiet.length > 0;
    $('remind').textContent = t.remind(name); $('remind').disabled = Boolean(data.reminder); $('remind-text').textContent = data.reminder ? t.waits(name) : '';
  }

  // The history of one day: each talk with its time, messages, topics and feelings. The words of the child are not saved, so they are not here.
  const TOPICS = { animals: '🐾', cartoons: '🎬', stories: '📖', games: '🎲', sports: '⚽', art: '🎨', music: '🎵', space: '🚀', nature: '🌳', science: '🔬', maths: '➕', words: '🔤', school: '🎒', friends: '🤝', food: '🍎', trips: '🗺️', vehicles: '🚗', technology: '🤖', jokes: '😄', plans: '📝' };
  let shownDay = '';
  function drawDay() {
    const row = data.activity.days.find(one => one.day === shownDay) || {}, plan = (data.progress || []).find(one => one.day === shownDay), mine = name => (data.history?.[name] || []).filter(one => one.day === shownDay);
    const clock = at => new Date(at * 1000).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' }), talks = mine('talks'), left = new Set(mine('moods'));
    const feeling = mood => { const box = make('div', '', 'felt'), face = make('span', ''), words = make('p', ''); face.innerHTML = moodFace(mood.mood); words.dir = 'auto'; words.append(make('b', t.moods[mood.mood]), make('span', mood.summary)); box.append(face, words); return box; };
    const asked = notes => { // like a chat: one bubble for each thing the child asked
      if (!notes?.length) return [];
      const list = make('ul', '', 'asked'); list.setAttribute('aria-label', t.asks);
      list.append(...notes.map(note => { const li = make('li', ''), words = make('p', note.text); words.dir = 'auto'; li.append(words, make('small', `${t.by[note.how]} · ${clock(note.at)}`)); return li; }));
      return [make('small', t.asks), list];
    };
    const card = (at, ...parts) => { const li = make('li', '', parts.length > 1 ? 'talk' : ''); li.append(make('b', clock(at), 'clock'), ...parts); return { at, li }; };
    const cards = talks.map((talk, i) => {
      const felt = [...left].filter(mood => mood.at >= talk.at - 60 && mood.at <= talk.until + 60 && !(talks[i + 1]?.at <= mood.at)), topics = make('div', '', 'topics'); felt.forEach(mood => left.delete(mood));
      topics.hidden = !talk.topics.length && Boolean(talk.notes?.length); topics.append(make('small', talk.topics.length ? t.about : t.noTopic), ...talk.topics.filter(name => TOPICS[name]).map(name => make('span', `${TOPICS[name]} ${t.topics[name]}`)));
      return card(talk.at, make('small', [t.long(talk.minutes), messages([talk])].filter(Boolean).join(' · ')), topics, ...asked(talk.notes), ...felt.map(feeling));
    });
    // the newest first
    cards.push(...[...left].map(mood => card(mood.at, feeling(mood)))); // a face that was tapped on the home page, or a day before the talks were noted
    $('history-title').textContent = new Date(`${shownDay}T12:00`).toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' });
    $('history-sum').textContent = row.talks ? t.daySum(row.minutes, row.talks) : row.talked ? t.dayOld : t.dayNone;
    $('history-plan').hidden = !plan?.total; $('history-plan').textContent = plan?.total ? t.dayPlan(plan.done, plan.total) : '';
    $('history-list').replaceChildren(...cards.length || !row.talked ? cards.sort((a, b) => b.at - a.at).map(one => one.li) : [make('li', t.cleared, 'muted')]);
    $('history-clear').hidden = !cards.length;
  }
  function openDay(date) { shownDay = date; askClear(false); drawDay(); $('history').showModal(); $('history-scroll').scrollTop = 0; }

  // The feelings from Monday to Sunday, one face a day. A tap on a day opens all its feelings with their times.
  const TONES = { happy: 'good', excited: 'good', calm: 'good', worried: 'hard', sad: 'hard', angry: 'hard', frustrated: 'hard', discouraged: 'hard' }; // tired is in between
  const MOUTHS = { good: 'M8 14.200q4 3.800 8 0', hard: 'M8 16.200q4-3.800 8 0', mixed: 'M8 15h8' };
  const tone = list => { // good or hard when it is at least twice as many as the other
    const [good, hard] = ['good', 'hard'].map(name => list.filter(one => TONES[one.mood] === name).length);
    return good && good >= hard * 2 ? 'good' : hard && hard >= good * 2 ? 'hard' : 'mixed';
  };
  function weekTitle(list) {
    if (!list.length) return t.lately;
    const main = tone(list), hasTone = list.some(one => TONES[one.mood]), counts = {};
    if (main === 'mixed' && hasTone) return t.weekMixed;
    for (const { mood } of list) if (!hasTone || TONES[mood] === main) counts[mood] = (counts[mood] || 0) + 1;
    const [first, second] = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    return t.weekMostly([first, ...(second && second[1] * 2 >= first[1] ? [second] : [])].map(([mood]) => t.moods[mood]));
  }
  function drawWeek() {
    const monday = plus(data.today, -((new Date(`${data.today}T12:00Z`).getUTCDay() + 6) % 7)), days = [...Array(7).keys()].map(i => plus(monday, i));
    const felt = (data.history?.moods || []).filter(one => one.day >= monday && t.moods[one.mood]), name = (date, weekday) => new Date(`${date}T12:00`).toLocaleDateString(lang, { weekday });
    $('week-title').textContent = weekTitle(felt); $('week-from').textContent = felt.length ? t.weekFrom(data.profile.name) : t.noMoodText;
    $('week').replaceChildren(...days.map(date => {
      const list = felt.filter(one => one.day === date), li = make('li', ''), box = make(list.length ? 'button' : 'div', '', list.length ? tone(list) : ''), face = make('i', ''), words = `${name(date, 'long')}: ${list.length ? [...new Set(list.map(one => t.moods[one.mood]))].join(', ') : t.noFeeling}`;
      if (list.length) { face.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M8.800 9.500v.1M15.200 9.500v.1M${MOUTHS[tone(list)].slice(1)}"/></svg>`; box.type = 'button'; box.setAttribute('aria-haspopup', 'dialog'); box.onclick = () => openDay(date); }
      else box.setAttribute('role', 'img');
      box.title = words; box.setAttribute('aria-label', words); box.append(face, make('span', name(date, 'narrow'))); li.append(box);
      return li;
    }));
    // One moment in words: the last hard one, because it may need the parent, or else the last one with a note.
    const hard = felt.filter(one => TONES[one.mood] === 'hard'), last = list => list.filter(one => one.summary).at(-1), one = last(hard) || hard.at(-1) || last(felt);
    $('week-note').hidden = !one;
    if (one) { const long = name(one.day, 'long'); $('week-day').textContent = `${long[0].toUpperCase()}${long.slice(1)}${lang === 'fr' ? ' ' : ''}:`; $('week-text').textContent = [t.felt(t.moods[one.mood]), one.summary].filter(Boolean).join(' '); }
  }
  // Clearing asks first, at the bottom of the same window.
  function askClear(on) { $('history-ask').hidden = !on; $('history-foot').hidden = on; if (on) $('history-keep').focus(); }
  $('history-clear').onclick = () => askClear(true);
  $('history-keep').onclick = () => { askClear(false); $('history-clear').focus(); };
  $('history-delete').onclick = async () => { if (await act('parent/clear', { day: shownDay, now: localNow() }, $('history-delete'))) { askClear(false); $('history').close(); tell('clear'); } };
  $('history-shut').onclick = $('history-close').onclick = () => $('history').close();

  // The progress report: the last 7 days on one page, only from what is already saved. No AI writes it. Alerts and the notes of the talks are not in it, because the parent may show it to others.
  const later = (date, days) => new Date(Date.parse(`${date}T12:00Z`) + days * 86400000).toISOString().slice(0, 10);
  function report() {
    const { first = '', days = [] } = data.activity || {}, week = days.slice(-7), before = days.slice(-14, -7), from = later(data.today, -6), sum = (rows, key) => rows.reduce((all, row) => all + row[key], 0);
    const counted = week.filter(row => first && row.day >= first && (row.talked || row.day < data.today)), active = counted.filter(row => row.talked).length, minutes = sum(week, 'minutes'), progress = data.progress || [], done = sum(progress, 'done'), total = sum(progress, 'total');
    const count = names => Object.entries(names.reduce((all, name) => ({ ...all, [name]: (all[name] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
    const part = (title, name, items, none = t.reportNone) => { const box = make('section', ''), list = make('ul', '', name); list.append(...items); box.append(make('h3', title), items.length ? list : make('p', none, 'muted')); return box; };
    const lead = make('p', [t.reportTalk(data.profile.name, active, counted.length, minutes), ...(active && minutes && before.length === 7 && first && first <= before[0].day ? [t.reportMore(minutes - sum(before, 'minutes'))] : []), t.reportSteps(done, total)].join(' '), 'lead'); lead.dir = 'auto';
    const sums = make('ul', '', 'sums'), full = (data.completed || []).filter(plan => plan.day >= from && plan.day <= data.today).length;
    sums.append(...[[counted.length ? `${active} / ${counted.length}` : 0, 'var(--lilac)'], [minutes, 'var(--amber-tint)'], [total ? `${done} / ${total}` : 0, 'var(--mist)'], [full, 'var(--coral-tint)']].map(([number, colour], i) => { const li = make('li', ''); li.style.setProperty('--tint', colour); li.append(make('b', number), make('span', t.reportSums[i])); return li; }));
    const kinds = Object.keys(t.kinds).map(kind => [kind, ...[0, 1].map(i => progress.reduce((all, row) => all + (row.kinds?.[kind]?.[i] || 0), 0))]).filter(row => row[2]).map(([kind, a, b]) => {
      const li = make('li', ''), picture = make('span', '', 'pic'), bar = make('i', ''); picture.innerHTML = buttons.step({ kind }); picture.ariaHidden = bar.ariaHidden = 'true'; bar.style.setProperty('--part', a / b);
      li.append(picture, make('b', t.kinds[kind]), bar, make('span', `${a} / ${b}`)); return li;
    });
    const felt = count((data.history?.moods || []).filter(one => one.day >= from).map(one => one.mood)).filter(([mood]) => t.moods[mood]).map(([mood, n]) => { const li = make('li', ''), face = make('span', ''); face.innerHTML = moodFace(mood); li.append(face, make('b', t.moods[mood]), make('small', `${n}×`)); return li; });
    const topics = count((data.history?.talks || []).filter(one => one.day >= from).flatMap(one => one.topics)).filter(([name]) => TOPICS[name]).slice(0, 8).map(([name, n]) => { const li = make('li', ''); li.append(make('span', `${TOPICS[name]} ${t.topics[name]} ${n}×`)); return li; });
    const soon = [...data.profile.exams.map(one => ({ ...one, on: one.date, kind: 'exam' })), ...data.profile.homework.map(one => ({ ...one, on: one.due, kind: 'homework' }))].filter(one => one.on >= data.today && one.on <= later(data.today, 7)).sort((a, b) => a.on < b.on ? -1 : 1);
    return [lead, sums, part(t.reportKinds, 'done', kinds), part(t.reportFelt, 'felt-week', felt), part(t.about, 'topics', topics), part(t.learning, 'notices', byNeed((data.concepts || []).filter(one => one.at > Date.parse(`${from}T00:00`) / 1000)).map(concept)),
      part(t.reportNext, 'next', soon.map(one => { const li = make('li', ''), name = make('b', one.title); name.dir = 'auto'; li.append(make('span', t.toldKinds[one.kind]), name, make('small', day(one.on))); return li; }), t.reportFree)];
  }
  const reportDays = () => new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long', year: 'numeric' }).formatRange(new Date(`${later(data.today, -6)}T12:00`), new Date(`${data.today}T12:00`));
  function drawReport() { $('report-title').textContent = t.reportOf(data.profile.name); $('report-days').textContent = reportDays(); $('report-body').replaceChildren(...report()); }
  $('open-report').onclick = () => { drawReport(); $('report').showModal(); $('report-scroll').scrollTop = 0; };
  $('report-shut').onclick = $('report-close').onclick = () => $('report').close();

  // Elvo may make many plans on one day. Each one opens in a window of its own, with its reason and its steps
  const statusOf = plan => { const done = plan.steps.filter(step => step.done).length; return plan.opened ? `✓ ${t.completed}` : plan.status === 'approved' && done ? t.done(done, plan.steps.length) : t[plan.status] || ''; };
  let opened = null; // the plan in the window
  function openPlan(plan) {
    opened = plan; $('one-title').textContent = plan.title; $('one-sum').textContent = `${new Date(`${plan.day}T12:00`).toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' })} · ${t.planBrief(plan.steps.length, plan.steps.reduce((all, step) => all + step.minutes, 0))}`;
    $('one').dataset.state = plan.opened ? 'completed' : plan.status; $('one-status').textContent = statusOf(plan);
    $('one-why').hidden = !plan.reason; $('one-reason').textContent = plan.reason || ''; drawSteps($('one-steps'), plan.steps);
    $('one-delete').hidden = !['approved', 'declined'].includes(plan.status); $('one').showModal(); $('one-scroll').scrollTop = 0;
  }
  function drawMore(plans, now) {
    const others = plans.filter(plan => plan.day >= data.today && plan.id !== now?.id);
    $('more-plans').hidden = !others.length; $('more-title').textContent = t.moreToday(others.length);
    $('more-list').replaceChildren(...others.map(plan => {
      const li = make('li', ''), b = make('button', ''), words = make('span', '', 'words'), name = make('b', plan.title);
      b.type = 'button'; name.dir = 'auto'; b.dataset.state = plan.opened ? 'completed' : plan.status; b.setAttribute('aria-haspopup', 'dialog'); b.onclick = () => openPlan(plan);
      words.append(name, make('small', t.madeAt(new Date(plan.at * 1000).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' }), plan.steps.length)));
      b.append(words, make('span', statusOf(plan), 'status')); li.append(b); return li;
    }));
  }

  // A plan that waits can be changed. After the answer it is closed: the parent can only look at it, or delete it.
  let looked = 0; // the number of the answered plan whose steps are open
  function drawActs(plan) {
    const waits = plan.status === 'proposed', open = waits || looked === plan.id;
    $('answer').hidden = $('edit-plan').hidden = !waits; $('show-plan').hidden = $('delete-plan').hidden = $('plan-brief').hidden = waits;
    $('plan-more').hidden = !open; $('show-plan').textContent = open ? t.hidePlan : t.showPlan; $('show-plan').setAttribute('aria-expanded', String(open));
    $('plan-brief').textContent = t.planBrief(plan.steps.length, plan.steps.reduce((all, step) => all + step.minutes, 0));
    for (const id of ['show-plan', 'delete-plan']) $(id).setAttribute('aria-label', `${$(id).textContent}: ${plan.title}`);
  }

  function draw() {
    const now = JSON.stringify(data);
    if (now === drawn) return;
    drawn = now;
    const { profile, plan, alerts } = data, alert = alerts.find(a => !a.seen);
    title();
    $('dot-today').hidden = !alert && !data.told?.length && !data.change && (data.thinking || plan?.status !== 'proposed'); $('dot-settings').hidden = data.has_pin;
    $('today').textContent = new Date(`${data.today}T12:00`).toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' }) + (isBirthday(profile.birthday) ? ` · ${t.birthdayNow(profile.name)}` : '');
    document.title = `${alert ? '❗ ' : ''}Elvo: ${t.hello(profile.name)}`;

    urgent = Boolean(alert); $('alert').hidden = !urgent || view === 'alerts'; drawAlerts();
    if (alert) { const [title, text] = alert.home ? t.calm : t.alert; $('alert-title').textContent = title(profile.name); $('alert-text').textContent = text; }

    drawTold(data.told || []); drawChange(data.change); drawLearning(data.concepts || []);
    const free = isBirthday(profile.birthday); $('none-title').textContent = free ? t.freeDay : t.noPlan; $('none-text').textContent = free ? t.freeText(profile.name) : t.noPlanText;
    $('thinking').hidden = !data.thinking; $('plan-none').hidden = Boolean(plan) || data.thinking; $('plan-one').hidden = !plan || data.thinking;
    $('plan').dataset.state = plan?.opened ? 'completed' : plan?.status || 'none';
    const plans = data.plans || [...new Map([...(plan ? [plan] : []), ...(data.completed || [])].map(one => [one.id, one])).values()]; // a server from before sends only these
    drawMore(plans, data.thinking ? null : plan);
    if (plan) {
      $('plan-status').textContent = statusOf(plan);
      $('plan-title').textContent = plan.title + (plan.day > data.today ? ` (${t.tomorrow})` : ''); $('plan-reason').textContent = plan.reason;
      drawSteps($('plan-steps'), plan.steps); drawActs(plan);
      const also = plan.status === 'proposed' ? (data.told || []).filter(one => one.kind !== 'like' && one.at <= plan.at) : [];
      $('adds').hidden = !also.length; $('adds').textContent = also.length ? t.adds(also.map(one => `${t.toldKinds[one.kind]} ${one.title}`).join(', ')) : '';
    }

    $('child-name').textContent = profile.name; $('child-age').textContent = t.years(profile.age); $('child-icon').textContent = FACES[profile.gender || ''];
    $('details').replaceChildren(...[['likes', profile.likes, 'var(--amber-tint)'], ['avoid', profile.avoid, 'var(--coral-tint)'], ['birth', profile.birthday && birthText(profile.birthday), 'var(--amber-tint)'], ['gender', profile.gender && t.genders[profile.gender], 'var(--mint-tint)'], ['home', profile.home, 'var(--amber-tint)'], ['bed', profile.bed, 'var(--mist)'], ['knows', [...profile.languages].sort((a, b) => (b === profile.language) - (a === profile.language)).map(code => code === profile.language && profile.languages.length > 1 ? t.isDefault(tongue(code)) : tongue(code)).join(', '), 'var(--lilac)']].map(([name, value, colour]) => {
      const box = make('div', '', value ? '' : 'empty'), words = make('dd', value || t.empty);
      box.style.setProperty('--tint', colour); words.dir = 'auto'; box.append(make('dt', t[name]), words);
      return box;
    }));
    drawCompleted(data.completed || []); drawActivity(data.activity);
    drawDigest();
    drawWeek();

    const feelings = data.moods.filter((m, i, all) => m.mood !== all[i + 1]?.mood || m.summary && m.summary !== all[i + 1].summary); // the same feeling again and again is one line
    const weekAgo = new Date(Date.parse(`${data.today}T12:00Z`) - 7 * 86400000).toISOString().slice(0, 10);
    const story = [
      ...feelings.map(m => ({ at: m.at, face: m.mood, title: `${t.noticed}: ${t.moods[m.mood]}`, text: m.summary })),
      ...plans.filter(one => one.day > weekAgo).flatMap(one => [{ at: one.at, picture: one.base ? '🔄' : '🗺️', title: one.base ? t.planChange : t.planned },
        ...(one.decided && ['approved', 'changed', 'declined'].includes(one.status) ? [{ at: one.decided, picture: one.status === 'declined' ? '✋' : '👍', title: one.status === 'declined' ? one.base ? t.changeNo : t.saidNo : one.base ? t.changeYes : t.saidYes }] : []),
        ...(one.opened ? [{ at: one.opened, picture: '🎁', title: t.completedAll }] : [])].map(row => ({ ...row, text: one.title, plan: one }))),
      ...(data.activity?.days || []).slice(-7).filter(row => row.talks && row.at).map(row => ({ at: row.at, picture: '💬', title: t.withElvo, text: [t.minutesOn(day(row.day), row.minutes, row.talks, true), messages([row])].filter(Boolean).join('. ') })),
      ...(data.change ? [{ at: data.change.at, picture: '🔄', title: t.planChange, text: data.change.why }] : []),
      ...(data.concepts || []).filter(one => one.at > Date.parse(`${weekAgo}T12:00Z`) / 1000).map(one => one.state === 'hard' ? { at: one.at, picture: '🧩', title: t.sawHard(one.name), text: t.sawText } : { at: one.at, picture: '🌟', title: t.sawKnown(one.name), text: '' }),
      ...alerts.map(a => ({ at: a.at, picture: '🔔', title: t.alerted, text: '' })),
    ].sort((a, b) => b.at - a.at);
    $('story-none').hidden = story.length > 0; $('story').hidden = !story.length;
    $('story').replaceChildren(...story.map(row => {
      const li = make('li', ''), picture = make('span', row.picture || '', 'pic'), words = make('div', ''), text = make('p', row.text);
      if (row.face) picture.innerHTML = moodFace(row.face);
      text.dir = 'auto'; words.append(make('b', row.title), text, make('small', time(row.at)));
      if (row.plan) { const b = make('button', ''); b.type = 'button'; b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-label', `${row.title}, ${time(row.at)}. ${t.openPlan(row.plan.title)}`); b.onclick = () => openPlan(row.plan); b.append(picture, words); li.className = 'opens'; li.append(b); }
      else li.append(picture, words);
      return li;
    }));

    $('key').classList.toggle('new', !data.has_pin); $('key-device').hidden = !data.has_pin; $('pin-state').className = `pin-state${data.has_pin ? ' ready' : ''}`; $('pin-state').textContent = data.has_pin ? t.pinReady : t.pinMissing;
    $('key-title').textContent = data.has_pin ? t.key : t.newKey; $('key-text').textContent = data.has_pin ? t.keyText : t.newKeyText; $('key-set').textContent = data.has_pin ? t.changePin : t.makePin;
    $('key-set').classList.toggle('violet', !data.has_pin);

    const me = data.me || {}; // an older server does not send it
    const mine = [me.first, me.last].filter(Boolean).join(' ') || me.name; $('me-name').textContent = mine || t.me;
    $('me-details').replaceChildren(...[[t.meSign, data.account], [t.meEmail, me.email], [t.mePhone, me.phone], [t.birth, me.birthday && birthText(me.birthday)], [t.meCount, me.children && countText(me.children)]].map(([name, value]) => { const box = make('div', '', value ? '' : 'empty'), dd = make('dd', value || t.empty); dd.dir = 'auto'; box.append(make('dt', name), dd); return box; }));

    $('sample').hidden = !data.sample;
    const week = [...Array(7).keys()].map(i => new Date(2024, 0, 1 + i).toLocaleDateString(lang, { weekday: 'short' })); // 1 January 2024 was a Monday
    const when = { homework: h => `${t.due_on} ${day(h.due)}`, sports: s => `${s.days.map(d => week[d]).join(', ')}, ${s.start}–${s.end}`, exams: e => day(e.date) };
    const next = profile.exams.filter(e => !over('exams', e.date)).sort((a, b) => a.date < b.date ? -1 : 1), past = profile.exams.filter(e => over('exams', e.date)).sort((a, b) => a.date < b.date ? 1 : -1);
    const listed = { ...profile, exams: [...next, ...past] }; // the next exam first, and the completed ones after them
    for (const list of LISTS) $(`list-${list}`).replaceChildren(...(listed[list].length ? listed[list].map(row => {
      const li = make('li', ''), name = make('b', row.title); name.dir = 'auto'; li.append(name, make('small', when[list](row)));
      if (over(list, row.date)) { li.className = 'over'; li.append(make('span', `✓ ${t.completed}`, 'status')); }
      return li;
    }) : [make('li', t.nothing, 'muted')]));
  }

  async function load() {
    clearTimeout(timer);
    try {
      const reply = await fetch(`api/parent?now=${localNow()}`);
      if (reply.status === 401) return location.replace('login.html');
      data = await reply.json(); $('problem').textContent = '';
      const alerts = [...data.alerts.filter(a => !a.seen).map(a => a.id), ...(data.told || []).map(one => `told${one.id}`), ...(data.change ? [`change${data.change.id}`] : [])];
      if (known !== null && alerts.some(id => !known.includes(id))) ping(); // something new needs the parent
      known = alerts; $('page').hidden = false; draw();
      if (!data.has_pin && !asked) askPin(); // the first thing to do
      asked = true;
    } catch { $('problem').textContent = t.offline; }
    timer = setTimeout(load, document.hidden ? 10000 : 5000);
  }
  // Does one thing, then shows how it is now.
  async function act(path, body, button) {
    if (button) button.disabled = true;
    try { await send(path, body); drawn = ''; await load(); return true; }
    catch (error) { await load(); toast(error.message, true); }
    finally { if (button) button.disabled = false; }
  }

  // ---- the calendar for homework and exams. Days before today cannot be chosen, and an exam counts as completed from the day after it
  const CALENDAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.500" y="5" width="17" height="15.500" rx="4"/><path d="M3.500 10h17M8 2.800v4M16 2.800v4"/></svg>';
  const plus = (date, days) => new Date(Date.parse(`${date}T12:00Z`) + days * 86400000).toISOString().slice(0, 10);
  const full = date => new Date(`${date}T12:00`).toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const over = (list, date) => list === 'exams' && date < data.today;
  // A field that opens a picker: a button with the value in words, and a hidden input that holds it for the form
  function pickButton(b, svg) { const words = make('span', ''), icon = make('i', ''); icon.innerHTML = svg; b.type = 'button'; b.setAttribute('aria-haspopup', 'dialog'); b.append(words, icon); return words; }
  function openAt(dialog, button) { // under the field, or above it when there is no room
    dialog.showModal();
    const field = button.getBoundingClientRect(), { clientWidth, clientHeight } = document.documentElement, high = dialog.offsetHeight, below = field.bottom + 8;
    dialog.style.left = `${Math.max(12, Math.min(field.right - dialog.offsetWidth, clientWidth - dialog.offsetWidth - 12))}px`;
    dialog.style.top = `${Math.max(12, below + high + 12 <= clientHeight ? below : Math.min(field.top - high - 8, clientHeight - high - 12))}px`;
  }
  let picking = null; // the field that waits for a day, and the month on the calendar
  function dateField(list, value, label, name) {
    const box = make('div', '', 'when'), input = document.createElement('input'), b = make('button', ''), words = pickButton(b, CALENDAR);
    input.type = 'hidden'; input.dataset.name = name; box.append(input, b);
    const set = date => {
      const past = over(list, date); input.value = date; b.className = past ? 'over' : '';
      words.textContent = `${past ? '✓ ' : ''}${day(date)}`; b.setAttribute('aria-label', `${label}: ${full(date)}${past ? `, ${t.completed}` : ''}`);
    };
    set(value); b.onclick = () => pickDay(b, input, set);
    return box;
  }
  function pickDay(button, input, set) {
    const start = input.value > data.today ? input.value : data.today;
    picking = { set, chosen: input.value, month: start.slice(0, 7), view: 'days', can: date => date >= data.today };
    // The days that are in the form now, also when they are not saved yet
    picking.marks = ['exams', 'homework'].flatMap(list => rows(list).map(row => ({ list, title: row.title.trim() || t[list], date: row.date || row.due }))).sort((a, b) => a.date < b.date ? -1 : 1);
    picking.from = [data.today, ...picking.marks.map(mark => mark.date)].sort()[0].slice(0, 7); picking.until = '9999-12';
    drawCalendar(); openAt($('calendar'), button); focusDay(start);
  }
  function drawCalendar() {
    const { month, marks, chosen, can, view, from, until, birth } = picking, first = `${month}-01`, start = plus(first, -((new Date(`${first}T12:00Z`).getUTCDay() + 6) % 7)), days = [...Array(42).keys()].map(i => plus(start, i)); // always six weeks, so the buttons stay in their place
    const seen = marks.filter(mark => days.includes(mark.date)), year = month.slice(0, 4), page = Math.floor(year / 12) * 12, big = $('cal-big');
    // As in every date picker: a tap on the title opens the years, then come the months of that year and its days
    $('cal-month').textContent = view === 'days' ? new Date(`${first}T12:00`).toLocaleDateString(lang, { month: 'long', year: 'numeric' }) : view === 'months' ? year : `${page} – ${page + 11}`; $('cal-month').setAttribute('aria-expanded', String(view !== 'days'));
    const [here, low, high] = view === 'days' ? [month, from, until] : view === 'months' ? [year, from.slice(0, 4), until.slice(0, 4)] : [page, Math.floor(from.slice(0, 4) / 12) * 12, Math.floor(until.slice(0, 4) / 12) * 12];
    $('cal-before').disabled = here <= low; $('cal-after').disabled = here >= high;
    $('cal-week').hidden = $('cal-days').hidden = view !== 'days'; big.hidden = view === 'days';
    if (view === 'years') chips([], 'cal-big', [...Array(12).keys()].map(i => page + i), String, value => String(value) === year, value => lookAt('months', `${value}${month.slice(4)}`), value => value < from.slice(0, 4) || value > until.slice(0, 4));
    if (view === 'months') chips([], 'cal-big', [...Array(12).keys()].map(i => `${year}-${two(i + 1)}`), value => new Date(`${value}-01T12:00`).toLocaleDateString(lang, { month: 'short' }), value => value === month, value => lookAt('days', value), value => value < from || value > until);
    $('cal-week').replaceChildren(...days.slice(0, 7).map(date => make('span', new Date(`${date}T12:00`).toLocaleDateString(lang, { weekday: 'short' }).slice(0, 3))));
    $('cal-days').replaceChildren(...days.map(date => {
      const b = make('button', String(Number(date.slice(8))), date.startsWith(month) ? '' : 'other'), here = seen.filter(mark => mark.date === date);
      b.type = 'button'; b.dataset.date = date; b.disabled = !can(date); b.setAttribute('aria-pressed', String(date === chosen)); if (date === data.today) b.setAttribute('aria-current', 'date');
      b.setAttribute('aria-label', [full(date), ...here.map(mark => `${t[mark.list]}: ${mark.title}${over(mark.list, date) ? `, ${t.completed}` : ''}`)].join('. '));
      for (const list of new Set(here.map(mark => mark.list))) b.append(over(list, date) ? make('i', '✓', 'finished') : make('i', '', list));
      b.onclick = () => { picking.set(date); $('calendar').close(); };
      return b;
    }));
    $('cal-today').hidden = Boolean(birth); $('cal-remove').hidden = !birth || !chosen; $('cal-none').hidden = seen.length > 0; $('cal-none').textContent = birth ? t.birthHint : t.noDates; $('cal-list').hidden = !seen.length; $('cal-list').scrollTop = 0;
    $('cal-list').replaceChildren(...seen.map(mark => {
      const past = over(mark.list, mark.date), li = make('li', '', past ? 'finished' : mark.list), name = make('b', mark.title); name.dir = 'auto';
      li.append(make('i', past ? '✓' : ''), name, make('small', past ? `${t.completed} · ${day(mark.date)}` : day(mark.date)));
      return li;
    }));
  }
  function lookAt(view, month) { // never outside of the months that can be opened
    picking.view = view; picking.month = month < picking.from ? picking.from : month > picking.until ? picking.until : month; drawCalendar();
    if (view !== 'days') [...$('cal-big').children].find(b => b.textContent && b.getAttribute('aria-pressed') === 'true')?.focus();
  }
  function turnMonth(by) {
    const [year, month] = picking.month.split('-').map(Number), step = { days: 1, months: 12, years: 144 }[picking.view];
    lookAt(picking.view, new Date(Date.UTC(year, month - 1 + by * step, 1, 12)).toISOString().slice(0, 7));
  }
  function focusDay(date) { [...$('cal-days').children].find(b => b.dataset.date === date)?.focus(); }
  $('cal-before').onclick = () => turnMonth(-1); $('cal-after').onclick = () => turnMonth(1); $('cal-close').onclick = () => $('calendar').close();
  $('cal-month').onclick = () => lookAt(picking.view === 'years' ? 'days' : 'years', picking.month);
  $('cal-today').onclick = () => { picking.set(data.today); $('calendar').close(); };
  $('calendar').onclick = event => { if (event.target === $('calendar')) $('calendar').close(); }; // a click next to it
  $('cal-days').onkeydown = event => {
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key], from = event.target.dataset.date;
    if (!by || !from) return;
    event.preventDefault();
    const to = plus(from, by); if (!picking.can(to)) return;
    if (!to.startsWith(picking.month)) { picking.month = to.slice(0, 7); drawCalendar(); }
    focusDay(to);
  };

  // ---- the clock for every time in the forms. Minutes go in steps of 5, and - and + move by one
  const CLOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.700"/><path d="M12 7v5.200l3.400 2"/></svg>';
  const twelve = new Intl.DateTimeFormat(navigator.language, { hour: 'numeric' }).resolvedOptions().hour12; // AM and PM, or 24 hours, as the browser does it
  const two = n => String(n).padStart(2, '0'), timeText = minutes => new Date(2024, 0, 1, Math.floor(minutes / 60), minutes % 60).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit', hourCycle: twelve ? 'h12' : 'h23' });
  const minuteOf = value => { const [hour, minute] = value.split(':').map(Number); return hour * 60 + minute; };
  let timing = null; // the field that waits for a time, the time on the clock in minutes, and how to show it
  function timeButton(input, b, label) {
    const words = pickButton(b, CLOCK), set = value => { input.value = value; words.textContent = timeText(minuteOf(value)); b.setAttribute('aria-label', `${label}: ${words.textContent}`); };
    b.onclick = () => pickTime(b, input, set, label);
    return set;
  }
  function timeField(value, label, name) {
    const box = make('div', '', 'when'), input = document.createElement('input'), b = make('button', '');
    input.type = 'hidden'; input.dataset.name = name; box.append(input, b); timeButton(input, b, label)(value);
    return box;
  }
  // Buttons to choose one of. off: which of them cannot be chosen now
  function chips(paints, id, list, text, on, pick, off = () => false) {
    $(id).replaceChildren(...list.map(value => {
      const b = make('button', text(value)); b.type = 'button'; b.onclick = () => pick(value);
      const paint = () => { b.setAttribute('aria-pressed', String(on(value))); b.disabled = off(value); };
      paint(); paints.push(paint); return b;
    }));
  }
  function pickTime(button, input, set, label) {
    const paints = [], hourOf = () => Math.floor(timing.now / 60), minute = () => timing.now % 60;
    timing = { set, now: minuteOf(input.value), paint: () => { $('time-now').textContent = timeText(timing.now); paints.forEach(paint => paint()); } };
    const fill = (id, list, text, on, take) => chips(paints, id, list, text, on, value => { timing.now = take(value); timing.paint(); });
    const late = () => hourOf() >= 12;
    fill('time-hours', [...Array(twelve ? 12 : 24).keys()].map(i => twelve ? i + 1 : i), two, hour => hour === (twelve ? hourOf() % 12 || 12 : hourOf()), hour => (twelve ? hour % 12 + (late() ? 12 : 0) : hour) * 60 + minute());
    fill('time-minutes', [...Array(12).keys()].map(i => i * 5), two, value => value === minute(), value => hourOf() * 60 + value);
    fill('time-half', [false, true], pm => pm ? 'PM' : 'AM', pm => pm === late(), pm => (hourOf() % 12 + (pm ? 12 : 0)) * 60 + minute()); $('time-half').hidden = !twelve;
    $('time-hours').className = `time-grid${twelve ? '' : ' all'}`; $('time-title').textContent = label; timing.paint(); openAt($('times'), button);
    $('time-hours').children[twelve ? (hourOf() + 11) % 12 : hourOf()].focus();
  }
  for (const [id, by] of [['time-less', -1], ['time-more', 1]]) $(id).onclick = () => { timing.now = (timing.now + by + 1440) % 1440; timing.paint(); };
  $('time-close').onclick = () => $('times').close(); $('time-done').onclick = () => { timing.set(clock(timing.now)); $('times').close(); };
  $('times').onclick = event => { if (event.target === $('times')) $('times').close(); };
  for (const id of ['time-hours', 'time-minutes', 'cal-big']) $(id).onkeydown = event => {
    const row = id === 'cal-big' || id === 'time-hours' && twelve ? 4 : 6, all = [...$(id).children], by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -row, ArrowDown: row }[event.key], next = by && all[all.indexOf(event.target) + by];
    if (by) event.preventDefault(); next?.focus();
  };
  const setHome = timeButton($('p-home'), $('home-time'), t.home), setBed = timeButton($('p-bed'), $('bed-time'), t.bed);

  // ---- the date of birth and the gender
  const birthText = date => new Date(`${date}T12:00`).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' });
  const ageOn = (birthday, today) => Number(today.slice(0, 4)) - Number(birthday.slice(0, 4)) - (today.slice(5) < birthday.slice(5) ? 1 : 0);
  function isBirthday(birthday) { // a child of 29 February has it on the 28th in the other years
    if (!birthday) return false;
    const now = data.today.slice(5), leap = new Date(Number(data.today.slice(0, 4)), 1, 29).getMonth() === 1;
    return birthday.slice(5) === now || birthday.endsWith('02-29') && now === '02-28' && !leap;
  }
  const yearsAgo = years => `${Number(data.today.slice(0, 4)) - years}${data.today.slice(4)}`;
  // The same calendar for a date of birth. youngest: the age that is needed. guess: the age that it opens at
  function birthField(input, button, youngest, guess, changed = () => {}) {
    const words = pickButton($(button), CALENDAR), set = date => {
      $(input).value = date; words.textContent = date ? birthText(date) : t.noBirth; words.className = date ? '' : 'unset'; $(button).setAttribute('aria-label', `${t.birth}: ${words.textContent}`); changed(date);
    };
    $(button).onclick = () => {
      const chosen = $(input).value, last = yearsAgo(youngest);
      picking = { set, chosen, birth: true, view: 'days', marks: [], from: '1900-01', until: last.slice(0, 7), can: date => date >= '1900-01-01' && date <= last, month: (chosen || yearsAgo(guess())).slice(0, 7) };
      drawCalendar(); openAt($('calendar'), $(button)); if (chosen) focusDay(chosen);
    };
    return set;
  }
  const setBirth = birthField('p-birthday', 'birth-date', 0, () => Number($('p-age').value) || 6, date => { $('p-age').readOnly = Boolean(date); if (date) $('p-age').value = ageOn(date, data.today); }); // the age follows the date
  const setMyBirth = birthField('me-birthday', 'me-birth', 18, () => 35);
  $('cal-remove').onclick = () => { picking.set(''); $('calendar').close(); };
  let gender = '';
  const genderPaints = []; chips(genderPaints, 'genders', ['girl', 'boy'], value => `${FACES[value]} ${t.genders[value]}`, value => value === gender, value => setGender(value === gender ? '' : value)); // a second tap takes it back
  function setGender(value) { gender = value; genderPaints.forEach(paint => paint()); }

  // ---- the form for the week
  const field = (type, value, label, name) => { const e = document.createElement('input'); e.type = type; e.value = value; e.required = true; e.dataset.name = name; e.setAttribute('aria-label', label); if (type === 'text') { e.maxLength = 60; e.placeholder = label; e.dir = 'auto'; } return e; };
  function addRow(list, row = {}) {
    const box = make('div', '', 'line-row'), remove = make('button', '✕', 'remove');
    remove.type = 'button'; remove.setAttribute('aria-label', t.remove); remove.onclick = () => box.remove();
    box.append(field('text', row.title || '', t.what, 'title'));
    if (list === 'sports') {
      box.classList.add('sport'); box.append(remove);
      const days = make('div', '', 'days'), times = make('div', '', 'two');
      for (let i = 0; i < 7; i++) {
        const date = new Date(2024, 0, 1 + i), b = make('button', date.toLocaleDateString(lang, { weekday: 'short' }).slice(0, 3));
        b.type = 'button'; b.setAttribute('aria-pressed', String(Boolean(row.days?.includes(i)))); b.setAttribute('aria-label', date.toLocaleDateString(lang, { weekday: 'long' }));
        b.onclick = () => b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); days.append(b);
      }
      for (const [name, label, value] of [['start', t.from, row.start || '17:00'], ['end', t.to, row.end || '18:00']]) { const l = make('label', label); l.append(timeField(value, label, name)); times.append(l); }
      box.append(days, times);
    } else { const name = list === 'homework' ? 'due' : 'date'; box.append(dateField(list, row[name] || data.today, t[name], name), remove); }
    $(`p-${list}`).append(box);
  }
  const rows = list => [...$(`p-${list}`).children].map(box => ({
    ...Object.fromEntries([...box.querySelectorAll('input')].map(e => [e.dataset.name, e.value])),
    ...(list === 'sports' ? { days: [...box.querySelectorAll('.days button')].flatMap((b, i) => b.getAttribute('aria-pressed') === 'true' ? [i] : []) } : {}),
  }));
  // The languages of the child: any number of them, and one is the default. The cards stay, so the keyboard keeps its place.
  let ticked = [], first = '';
  function drawTongues({ language, languages }) {
    ticked = data.languages.filter(code => languages.includes(code)); if (!ticked.length) ticked = [data.languages[0]];
    first = ticked.includes(language) ? language : ticked[0];
    const paints = [], paint = () => paints.forEach(f => f());
    $('tongues').replaceChildren(...data.languages.map(code => {
      const box = make('div', '', 'tongue'), b = make('button', '', 'toy'), star = make('button', '', 'star'), [hello, name, colour] = TONGUES[code], hi = make('span', hello, 'hi');
      b.type = star.type = 'button'; b.lang = code; hi.style.setProperty('--tint', colour); b.append(hi, make('small', name)); box.append(b, star);
      b.onclick = () => {
        const without = ticked.filter(one => one !== code);
        $('profile-problem').textContent = without.length ? '' : t.oneLanguage;
        if (!without.length) return;
        ticked = without.length < ticked.length ? without : [...ticked, code];
        if (!ticked.includes(first)) first = data.languages.find(one => ticked.includes(one));
        paint();
      };
      star.onclick = () => { first = code; paint(); };
      paints.push(() => {
        const on = ticked.includes(code), top = code === first;
        b.setAttribute('aria-pressed', String(on)); star.hidden = !on; star.textContent = top ? t.isFirst : t.makeFirst;
        star.setAttribute('aria-pressed', String(top)); star.setAttribute('aria-label', `${tongue(code)}: ${star.textContent}`);
      });
      return box;
    }));
    paint();
  }
  function edit(part) {
    const { profile } = data;
    drawTongues(profile);
    for (const name of ['name', 'age', 'likes', 'avoid']) $(`p-${name}`).value = profile[name];
    setHome(profile.home); setBed(profile.bed); setBirth(profile.birthday || ''); setGender(profile.gender || '');
    for (const list of ['homework', 'sports', 'exams']) { $(`p-${list}`).replaceChildren(); profile[list].forEach(row => addRow(list, row)); }
    $('profile-problem').textContent = ''; $('profile').showModal(); $('profile-scroll').scrollTop = 0;
    if (part) document.querySelector(`#profile .${part}`).scrollIntoView();
  }
  $('edit-child').onclick = () => edit(); for (const list of LISTS) $(`edit-${list}`).onclick = () => edit(list);
  for (const b of document.querySelectorAll('[data-add]')) b.onclick = () => { addRow(b.dataset.add); $(`p-${b.dataset.add}`).lastChild.querySelector('input').focus(); };
  $('profile-shut').onclick = $('profile-close').onclick = () => $('profile').close();
  $('profile-form').onsubmit = async event => {
    event.preventDefault();
    const before = data.language, profile = { language: first, languages: data.languages.filter(code => ticked.includes(code)), ...Object.fromEntries(['name', 'home', 'bed', 'likes', 'avoid'].map(name => [name, $(`p-${name}`).value])), age: Number($('p-age').value), birthday: $('p-birthday').value, gender, homework: rows('homework'), sports: rows('sports'), exams: rows('exams') };
    try { await send('parent/profile', { profile }); $('profile').close(); await load(); if (first !== before) tell('speak', tongue(first)); else tell('profile'); } catch (error) { $('profile-problem').textContent = error.message; }
  };

  // ---- the form for the plan. A plan that waits is changed first, and approved or declined after that
  const clock = minute => [minute / 60, minute % 60].map(n => String(Math.floor(n)).padStart(2, '0')).join(':'), stepBoxes = () => [...$('p-steps').children];
  const readStep = box => Object.fromEntries([...box.querySelectorAll('select'), ...box.querySelectorAll('input')].map(e => [e.dataset.name, e.value]));
  function addStep(step, was) {
    const box = make('div', '', 'line-row sport'), remove = make('button', '✕', 'remove'), parts = make('div', '', 'two trio'), kind = make('select', '');
    remove.type = 'button'; remove.setAttribute('aria-label', `${t.remove}: ${step.title}`); remove.onclick = () => box.remove();
    kind.append(...Object.keys(t.kinds).map(name => { const option = make('option', `${PLAN_KINDS[name][0]} ${t.kinds[name]}`); option.value = name; return option; }));
    kind.value = step.kind; kind.dataset.name = 'kind';
    const long = field('number', step.minutes, t.minutes, 'minutes'); long.min = 5; long.max = 480;
    for (const [label, input] of [[t.kind, kind], [t.start, timeField(step.start, t.start, 'start')], [t.minutes, long]]) { const l = make('label', label); l.append(input); parts.append(l); }
    if (was !== undefined) box.dataset.was = was;
    box.append(field('text', step.title, t.what, 'title'), remove, parts); $('p-steps').append(box);
  }
  let editing = null; // the number of the plan in the form: a newer one may come while the parent writes
  const editPlan = plan => {
    editing = plan.id; $('p-plan').value = plan.title; $('p-steps').replaceChildren(); plan.steps.forEach(addStep);
    $('plan-help').textContent = t.editWaits; $('plan-problem').textContent = ''; $('plan-dialog').showModal(); $('plan-scroll').scrollTop = 0;
  };
  $('edit-plan').onclick = () => editPlan(data.plan); $('change-edit').onclick = () => editPlan(data.change);
  $('add-step').onclick = () => { // right after the last one
    const last = stepBoxes().at(-1), before = last && readStep(last), [hour, minute] = (before?.start || data.profile.home).split(':').map(Number);
    addStep({ title: '', kind: 'play', minutes: 15, start: clock(Math.min(hour * 60 + minute + (before ? Number(before.minutes) || 0 : 0), 1425) || 0) });
    stepBoxes().at(-1).querySelector('input').focus();
  };
  $('plan-shut').onclick = $('plan-cancel').onclick = () => $('plan-dialog').close();
  $('plan-form').onsubmit = async event => {
    event.preventDefault(); $('plan-save').disabled = true;
    const steps = stepBoxes().map(box => { const { minutes, ...step } = readStep(box); return { ...step, minutes: Number(minutes), ...(box.dataset.was === undefined ? {} : { was: Number(box.dataset.was) }) }; });
    try { await send('parent/plan', { plan: editing, title: $('p-plan').value, steps }); $('plan-dialog').close(); await load(); tell('plan'); }
    catch (error) { $('plan-problem').textContent = error.message; } finally { $('plan-save').disabled = false; }
  };

  $('show-plan').onclick = () => { looked = looked === data.plan.id ? 0 : data.plan.id; drawActs(data.plan); };
  let dropping = null; // the number of the plan in the question
  const askDrop = (plan, button) => { dropping = { plan: plan.id, button }; $('drop-text').textContent = t.dropText(plan, plan.title, data.profile.name); $('drop').showModal(); };
  $('delete-plan').onclick = () => askDrop(data.plan, $('delete-plan')); $('one-delete').onclick = () => askDrop(opened, $('one-delete'));
  $('one-close').onclick = $('one-shut').onclick = () => $('one').close();
  $('drop-no').onclick = () => $('drop').close();
  $('drop-yes').onclick = async () => { $('drop').close(); const { plan, button } = dropping; if (await act('parent/plan/delete', { plan }, button)) { $('one').close(); tell('dropped'); } };

  // ---- the child's PIN
  function askPin() { $('pin').value = $('pin-again').value = ''; $('pin-problem').textContent = ''; $('pin-dialog').showModal(); }
  $('key-set').onclick = askPin; $('pin-close').onclick = () => $('pin-dialog').close();
  $('key-link').onclick = async () => { // it holds the name of the family, never the PIN
    const link = new URL(`login.html#child=${data.device || data.account}`, location.href).href;
    try { await navigator.clipboard.writeText(link); $('key-copied').textContent = ''; toast(t.copied); } catch { $('key-copied').textContent = link; }
  };
  for (const id of ['pin', 'pin-again']) $(id).oninput = () => {
    $(id).value = $(id).value.replace(/\D/g, ''); $('pin-problem').textContent = '';
    if (id === 'pin' && $(id).value.length === 4) $('pin-again').focus(); // on to the second one
  };
  $('pin-form').onsubmit = async event => {
    event.preventDefault();
    if ($('pin').value !== $('pin-again').value) { $('pin-problem').textContent = t.pinOther; $('pin-again').value = ''; $('pin-again').focus(); return; } // a slip of the finger would lock the child out
    try { await send('parent/pin', { pin: $('pin').value }); const first = !data.has_pin; $('pin-dialog').close(); party(); drawn = ''; await load(); tell(first ? 'pinNew' : 'pin'); } catch (error) { $('pin-problem').textContent = error.message; }
  };

  // ---- the parent's own account
  let children = 0; // 0: not filled in
  const countText = value => value > 5 ? '6+' : String(value), childrenPaints = [];
  function setChildren(value) { children = value; childrenPaints.forEach(paint => paint()); }
  chips(childrenPaints, 'me-children', [1, 2, 3, 4, 5, 6], countText, value => value === children, value => setChildren(value === children ? 0 : value)); // a second tap takes it back
  $('me-edit').onclick = () => {
    const me = data.me || {}; for (const name of ['first', 'last', 'email', 'phone']) $(`me-${name}`).value = me[name] || '';
    $('me-account').value = data.account; setMyBirth(me.birthday || ''); setChildren(me.children || 0); $('me-problem').textContent = ''; $('me-dialog').showModal();
  };
  $('me-close').onclick = () => $('me-dialog').close();
  $('me-form').onsubmit = async event => {
    event.preventDefault();
    const [first, last, email, phone] = ['first', 'last', 'email', 'phone'].map(name => $(`me-${name}`).value.trim()), digits = phone.replace(/\D/g, '').length;
    const wrong = (text, id) => { $('me-problem').textContent = text; if (id) $(id).focus(); };
    if (data.me?.first === undefined) return wrong(t.oldServer);
    const account = $('me-account').value.trim().toLowerCase();
    if (!/^[a-z0-9_-]{2,30}$/.test(account)) return wrong(t.accountWrong, 'me-account');
    if (email && !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>".]+$/.test(email)) return wrong(t.emailWrong, 'me-email'); // the same rules as check_parent in store.py
    if (phone && !(/^\+?[0-9 ()./-]{7,24}$/.test(phone) && digits >= 7 && digits <= 15)) return wrong(t.phoneWrong, 'me-phone');
    $('me-save').disabled = true;
    try { await send('parent/me', { account, first, last, email, phone, birthday: $('me-birthday').value, children }); $('me-dialog').close(); await load(); tell('me'); }
    catch (error) { if (error.status === 409) wrong(t.accountUsed, 'me-account'); else wrong(error.message); } finally { $('me-save').disabled = false; }
  };
  const PASSWORDS = ['password-old', 'password-new', 'password-again'];
  function showPassword(id, shown) { // each field has its own eye
    const eye = $(`${id}-eye`), name = { 'password-old': t.passwordOld, 'password-new': $('password-label').textContent, 'password-again': t.passwordAgain }[id];
    $(id).type = shown ? 'text' : 'password'; eye.setAttribute('aria-pressed', String(shown)); eye.setAttribute('aria-label', `${shown ? t.passwordHide : t.passwordShow}: ${name}`);
  }
  for (const id of PASSWORDS) {
    $(`${id}-eye`).innerHTML = EYE; $(`${id}-eye`).onpointerdown = event => event.preventDefault(); // the typing goes on where it was
    $(`${id}-eye`).onclick = () => { const box = $(id), { selectionStart, selectionEnd } = box; showPassword(id, box.type === 'password'); box.focus(); box.setSelectionRange(selectionStart, selectionEnd); };
  }
  const emptyPasswords = () => { for (const id of PASSWORDS) { $(id).value = ''; showPassword(id, false); } }; // they do not stay in the page
  $('password-edit').onclick = () => { $('password-label').textContent = t.passwordNew(data.shortest || 12); emptyPasswords(); $('password-user').value = data.account; $('password-problem').textContent = ''; $('password-dialog').showModal(); };
  $('password-close').onclick = () => $('password-dialog').close();
  $('password-dialog').onclose = emptyPasswords;
  $('password-form').onsubmit = async event => {
    event.preventDefault();
    const [old, fresh, again] = PASSWORDS.map(id => $(id).value), shortest = data.shortest || 12;
    const wrong = (text, id) => { $('password-problem').textContent = text; $(id).focus(); };
    if ([...fresh].length < shortest) return wrong(t.passwordShort(shortest), 'password-new');
    if (fresh !== again) { $('password-again').value = ''; return wrong(t.passwordOther, 'password-again'); }
    if (fresh === old) return wrong(t.passwordSame, 'password-new');
    $('password-save').disabled = true;
    try { await send('parent/password', { old, new: fresh }); $('password-dialog').close(); await load(); tell('password'); }
    catch (error) { wrong({ 403: t.passwordWrong, 429: t.passwordTries }[error.status] || error.message, 'password-old'); } finally { $('password-save').disabled = false; }
  };

  // ---- buttons
  for (const part of Object.keys(VIEWS)) $(`go-${part}`).onclick = () => open(part);
  $('yes').onclick = async () => { const { left, top, width } = $('yes').getBoundingClientRect(); if (await act('parent/decide', { plan: data.plan.id, approve: true }, $('yes'))) { party(left + width / 2, top); tell('yes'); } };
  $('change-yes').onclick = async () => { const { left, top, width } = $('change-yes').getBoundingClientRect(); if (await act('parent/decide', { plan: data.change.id, approve: true }, $('change-yes'))) { party(left + width / 2, top); tell('changeYes'); } };
  $('change-no').onclick = async () => { if (await act('parent/decide', { plan: data.change.id, approve: false }, $('change-no'))) tell('changeNo'); };
  $('no').onclick = async () => { if (await act('parent/decide', { plan: data.plan.id, approve: false }, $('no'))) tell('no'); };
  $('read-all').onclick = () => act('parent/read', { items: unread.slice(0, 50) }, $('read-all'));
  $('alert-seen').onclick = async () => { if (await act('parent/seen', { alert: data.alerts.find(a => !a.seen).id }, $('alert-seen'))) tell('seen'); };
  $('reset').onclick = () => { // the parent sees exactly what is lost, see reset() in store.py
    const rows = (list, texts) => $(list).replaceChildren(...texts.map(text => { const li = make('li', text); li.dir = 'auto'; return li; }));
    rows('sure-goes', t.loses(data.profile.name, !data.sample)); rows('sure-stays', t.keeps); $('sure').showModal();
  };
   $('sure-no').onclick = () => $('sure').close();
  $('sure-yes').onclick = async () => { $('sure').close(); if (await act('parent/reset', {}, $('reset'))) tell('reset'); };
  $('remind').onclick = async () => { if (await act('parent/remind', {})) tell('remind'); };
  $('show-quiet').onclick = () => { $('quiet').hidden = !$('quiet').hidden; $('show-quiet').setAttribute('aria-expanded', String(!$('quiet').hidden)); };
  $('out').onclick = () => askLeave(t.bye, async () => { await send('logout'); clearTimeout(timer); }, () => location.replace('login.html#parent'));
  for (const e of document.querySelectorAll('[data-elvo]')) e.innerHTML = elvoPicture();
  buttons.draw();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && data) load(); });

  translate(); show(location.hash.slice(1));
  const me = await fetch('api/me').then(r => r.json()).catch(() => ({}));
  if (!me.accounts) return location.replace('./');
  if (me.role !== 'parent') return location.replace(me.role === 'child' ? './' : 'login.html'); // a child goes back to Elvo
  load();
})();
