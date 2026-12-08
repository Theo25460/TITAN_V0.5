# C2 notes (working)
READ: live-engine 1-956, live-voies 1-1153, live-prepare 1-97, live-scene 1-116, live-world 1-272
## findings candidates
- F: live-engine.js:596 prevBeats=beatCount(prev, now) -> time-based beats never > prevBeats -> everyBeats/random events never fire for sentier/roue/flots/nage/sanctuaire/lien (tested: 70 min running level 3 => 0 events). P2 CONFIRMED (node t1.js)
- F: live-engine.js:132 beatCount drops from time-equivalent to logged count at first logged beat (tennis 50min: 5 -> 1; stage cue 'Plan tenu' already said) P3 CONFIRMED
- F: live-engine.js:715 known.exercises raw includes vs exKey; live-prepare.js:87 knownExercises raw names, oldest 30 only -> false newExercises -> mission forge.lame_neuve/corps.variante (verify engine => server trusts) + discovery. P2
- F: live-prepare.js:80-81 medianBeats/medianElevationM median over >0 only, but sessions = recent.length (>=3 gate) -> 'médiane' from 1 session. P3
- F: live-engine.js:531-534 events capped 40 (shift) but dedupe by key in same list -> persistent-condition events re-fire after eviction. P3
- F: live-voies.js:845 signature 'en jeus et jeus' (racquetball, pickleball, real_tennis...), 843 '1.5 min' dot. P3
- F: live-scene.js:73-74 traveller goes backwards w/o plan (11->12 beats: 9/12 -> 12/18). P3
- latent: engine create rest.targetS from conf.plan.restS not merged plan; bellState count null => done. (app passes only count) skip
READ: progression 1-596
- F: progression.js:72 exercisesOf out.set(key) overwrites when same exercise twice in a session (last block wins) -> top set/volume wrong (check exerciseKey). 
- F: progression.js:500-505 disciplines strength trend mixes kg (topWeight) and reps in one series when an exercise is loaded in some sessions and not in others; label from first session. P2
- check: log.date format (date-only?) -> same-day sessions not comparable (lt < t), UTC parse issues
READ: progress 1-774, history-window 1-255, journey 1-89 (log.date is full ISO timestamp -> date-only concerns moot)
- F: progress.js:133,144 cadence daysLeft counts today even when today is already active -> Sunday with session today, remaining 1 => reachable true => insight "Un jour actif de plus et ta semaine est tenue" (insights l.497) impossible. P3 CONFIRMED by reading
- F: progress.js:608 mastery text "X, à  de pratique." when needH rounds to 0 and needW 0 (hours rounded to 0.1). P3 rare
- history-window: no finding (caller filters confirmed rows). journey: none.
READ: month-report 1-110, periodic-quests 1-48, program-grid 1-145, questions 1-183, reports 1-87, session-match 1-301
- F: month-report.js:17 local counted() omits status 'rejected' and syncStatus 'error' (TitanTraining.counted excludes them, comment there says "same rule as the month report"); semaine.js:201 passes raw state.history (includes queue items with syncStatus error) -> refused sessions counted in weekly/monthly/yearly report. P2 CONFIRMED
- F: month-report.js:69,95 comparable = prev.sessions>0 -> text "Première semaine mesurée / Premier mois mesuré" whenever the previous same-days slice is empty, even with years of history (e.g. Monday session, last Monday rest). P3 CONFIRMED
- F: questions.js:70 pace filter 120..1800 s/km applied to any km sport (most frequent): cycling > 30 km/h dropped as typo; card "Est-ce que j'avance en vélo" in min/km. P2 CONFIRMED
- F: questions.js:143-151 load(): base = sum/4 even when journal younger than 4 weeks (false 'Oui, nettement: 300%'), and current partial week vs full weeks ('Plus légère: 0 %' on Monday). P2 CONFIRMED
- F: questions.js:97 strengthTrend filters by name only though group is name|variant|equipment. P3
- F: reports.js:80 csv writes numbers with '.' decimal in ';' French CSV. P3 PLAUSIBLE
- session-match: none. program-grid: none. periodic-quests: none.
