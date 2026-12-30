/* Les lettres en anglais britannique, comme l'application. Une adaptation, pas un mot à mot : mêmes identifiants, mêmes données entre accolades, même personnage.
   Une lettre avec une question : [texte, { réponse: [ce qu'on touche, ce que l'habitant en dit plus tard] }]. MOTS : le mot que chacun laisse en arrivant. */
export const LETTRES = {
  /* ---------------------------------------------------------------- Isaure : sobre et tendre, des phrases courtes */
  "isaure/barriere": `You started again on {jour}. I could tell by the sound of the gate.

Your place is on the side where the smoke doesn’t go. Come whenever you like.`,

  "isaure/couvercle": `A year ago, there was nothing here but a broken well and me.

I talked to the fire. It didn’t say much back. I made soup for two, out of habit, and finished the other bowl the next day.

Yesterday, there weren’t enough bowls. I ate out of the lid, standing up, against the wall. Someone was telling a story I already knew. I listened to it right to the end.`,

  "isaure/trois-pas": `The monsters came through on {date}. They broke a few things, and things can be mended.

In the shelter, I was near the door. Through the crack, I could see my fire. The whole wave went past it, except for one monster, smaller than the rest. It stopped three steps away. It didn’t touch anything.

I think it was cold. Next time, I’ll put on an extra log before I leave.`,

  "isaure/chaise-route": `{km} km on foot, on {date}. It’s your longest walk.

I used to be a scout. When you come back from a long way off, you still have the sound of footsteps in your ears, and no wish to answer questions. So I’m not asking any.

I’ve put some water on to heat, and a chair facing the road. From there, you can see exactly where you came from.`,

  "isaure/poireaux": `Ever since the long soup, people have been asking for my recipe. Here it is, just for you.

Two leeks, three potatoes, one carrot. Soften the leeks in butter, ten minutes, gently. Add the rest in chunks, then water, two fingers above. Salt. Twenty-five minutes. Mash it with a fork, not too much.

I’d never written it down before. It’s yours.`,

  "isaure/tour-du-village": `One session a week, and that makes two months.

Once a week, I walk round the village myself. I look at the doors, the wood, the well. It takes an hour.

The rest of the week, I sleep well.`,

  "isaure/la-lumiere": `{N} sessions since the well started working again.

When someone takes a new road, you don’t ask how far they’re going. You leave a light on, and you keep the soup warm.

The light is on. So is the soup. Take your time.`,

  "isaure/samedi": `Your sessions are mostly on Saturdays and Sundays.

All week long, people leave their things on the log by the fire. Baskets, a coat, once a cabbage. On Friday evening, it all disappears, and there’s a place free.

I never asked for it. I think they agreed on it among themselves.`,

  "isaure/qui-s-en-souvient": `Two years ago, on {date}, you did your first session here.

Yesterday, at dinner, I asked who remembered it. Everyone put their hand up.

Most of them hadn’t arrived yet. I’ve told them about that day so often that they think they saw it. I let them. They tell it better than I do.`,

  "isaure/la-louche": `The big monster came through on {date}. When we opened the shelter again, nobody felt like going home.

We sat round the fire, close together, without saying much. Someone had some more soup. Then someone else did. In the end, there was only the bottom of the pot left, and we were arguing over the ladle.

That’s when I knew it was over.`,

  "isaure/la-carotte": `The stable was finished on {date}. Before that, the donkey slept against my wall. I could hear him breathing through the planks.

Now it’s very quiet. It took me two nights to work out what was missing.

Late last night, I took him a carrot. I stayed a while. I haven’t mentioned it to Joren.`,

  /* ---------------------------------------------------------------- Joren : il annonce tout, un peu tard, un peu à côté */
  "joren/annonce": `Fifty sessions, and I was the first to announce it!

Ruben will tell you otherwise. He claims he blew his horn before me. Maybe so, but a horn could mean “fifty sessions” or “it’s raining”, you never know. I went to every single door, with words.

If anyone asks, it was me.`,

  "joren/haricots": `You’ve swum more than {n} km in all since {mois}!

I wanted to know how many buckets that makes. The first time, I got nine thousand. The second time, forty. Marthe did the sum again with beans, and now there are beans everywhere.

I still don’t have the right number, but we ate beans all week.`,

  "joren/alors": `{N} weeks. That’s how many weeks you’ve got moving in since the beginning.

I announce them on Sundays, while I pull up the first bucket. At first, nobody listened. The donkey, a bit.

Now, when I’m late, there’s always someone waiting for me at the well to ask: “Well?” I didn’t know they enjoyed it. I thought maybe you didn’t know either.`,

  "joren/paille": `The stable was finished on {date}, and the donkey refused to go in.

I tried oats, a lantern and conversation. Last night, it started to rain. So I went in first, to show him. I sat down in the straw and fell asleep.

This morning, he was lying next to me. We haven’t spoken of it since.`,

  "joren/six-voyages": `{N} sessions of twenty minutes or less, these last two months.

Twenty minutes is what it takes to go to the well and back. I do it six times a day. Nobody has ever told me it was short. At the end of it, there’s water for everyone.`,

  "joren/matin-ou-soir": [`{N} sessions since the well started working again! I have a question.

Should I announce them in the morning or in the evening? In the morning, everyone’s asleep. In the evening, everyone already knows.`, {
    matin: ["In the morning", "You told me to announce in the morning. I do. Apparently I’ve replaced the cockerel."],
    soir: ["In the evening", "You told me to announce in the evening. Everyone listens, with a mouth full of soup."],
  }],

  "joren/premier-au-courant": `Six months ago, on {date}, you did your first session. I ran off to announce it.

I was in such a hurry that I got the wrong door and told the donkey. So he was the first to know.

This morning, when I walked past with my buckets, he looked at me. I think he remembers it too.`,

  "joren/la-tete-haute": `You’ve done {n} sessions on horseback! I told the donkey. I thought he’d be pleased.

He stood up very straight. Ever since, he walks with his head held high, he lifts his feet nicely, and he won’t carry my buckets any more.

I told him that the greatest horses carried water too. He looked at me as if I’d just made it up. I had just made it up.`,

  "joren/un-pied-puis-l-autre": `You’ve swum {n} times since {mois}! I carry water all day long, and I’d never actually been in it.

Yesterday, I put my buckets down by the lake. I put one foot in. Then the other. I waited. So did the water.

So I got out, put my shoes back on, and announced everywhere that I’d been swimming. You’re the one I’m telling the truth.`,

  /* ---------------------------------------------------------------- Marthe : la terre, les gens, une pointe de sévérité */
  "marthe/ici": `A year I’ve been gardening here. I arrived on {date}, to have a look at the water, and I was supposed to be home before dark.

I’d sown three rows, just to try the soil. This week, I sorted the seeds they gave me. There’s a whole boxful.

On my other boxes, I write where they come from. On this one, I wrote “here”.`,

  "marthe/deuxieme-seau": `You’re resting these days. In the vegetable garden too, this is when I don’t touch a thing.

The soil is wet, good and black. If I scratch at it now, I’ll ruin everything. People think gardening means keeping busy. Half the time, I’m sitting on an upturned bucket, watching.

There’s a second bucket.`,

  "marthe/cannelle": [`The apple festival is over, and Lison put cinnamon in my stewed apples.

Apples I saw in blossom! An apple already tastes of something. That’s the whole point of an apple. I said nothing in front of the others. I ate my share, very slowly, looking straight at her.

Tell me honestly: with, or without?`, {
    avec: ["With cinnamon", "With cinnamon, you told me. I’ve put in another pinch. Don’t breathe a word to Lison."],
    sans: ["Without cinnamon", "Without cinnamon, you told me. I think of it every time I stew apples, and it does me good."],
  }],

  "marthe/ficelle": `In {mois} last year, your walks were about {a} km. This year, it’s {b}.

I’ve got a string round the young apple tree, with a knot where it closed last year. This week, it doesn’t go all the way round. I walk past it every morning and I hadn’t noticed a thing.

I thought perhaps you hadn’t either.`,

  "marthe/salade": `A wave of monsters came out of the fog on {date}. When we opened the shelter again, nothing was broken.

In my vegetable garden, the grass was flattened from one end to the other. And further on, all by itself, there was a little track. It went straight up to a lettuce, and then all the way round it.

I’ve been told to be afraid of the monsters. I tried all day. With that one, I can’t manage it.`,

  "marthe/fraise": `It’s summer. I found the first strawberry and I kept it for you.

The robin says thank you.`,

  "marthe/mains-poches": `{N} sessions since the well started working again, and you can see it from here.

When a seedling comes up, you want to pull on it to help. I’ve learned to keep my hands in my pockets. So I’m not giving you any advice. I walk by, I look, I’m happy.

See you tomorrow, or some other day.`,

  "marthe/un-pied": `You’ve done {n} yoga sessions. I’m told there’s a pose called the tree.

I went to look at my trees. Not one of them stands on one foot with its arms in the air, and they all seemed to be wondering what I wanted.`,

  "marthe/les-pois": `You’ve done {n} sessions of stretching and breathing.

In summer, my peas climb up a string. If I pull on them, they snap. If I leave them be, they go round one more time each day. You never see them move. You only see that they’ve arrived.

When they outgrow the string, I tie on another bit, and I apologise for being late.`,

  "marthe/le-merle": `Your sessions are often outdoors. I’m outdoors from morning till night myself.

You end up knowing things you never learned. When the leaves turn over, it’s going to rain. When the blackbird stops singing, someone’s coming.

I tried explaining it to the ones who stay by the fire. They nodded politely. With you, I don’t think I need to.`,

  /* ---------------------------------------------------------------- Lison : l'enthousiasme, la farine, les aveux */
  "lison/four": `At last, I have an oven! A real one, with a door!

You finished it on {date} and that very evening I put six loaves in it. Before, I baked at the edge of the fire and every loaf had a black side. I’d turn that side to the wall when someone came in. This time, they came out golden all over. I turned one round to check, then the other five.

Tomaz tasted it first. He didn’t say a word. He had seconds, twice.`,

  "lison/papier-gras": `While I was tidying the storeroom, I found a greasy bit of paper. On it, in my handwriting: “{km} km!!!” Three exclamation marks and a smear of butter.

It was {date}, your first {km} km run. I’d written it down so I wouldn’t forget, and then I forgot the paper. Six months under a sack of rye!

I’ve hung it above the dough trough. Marthe thought it was a recipe. She asked me how long it needed in the oven.`,

  "lison/pot-vide": `Marthe wrote to you about the cinnamon. I know she did, she told me.

I put in one pinch. One! She thought her apples were a bit sad this year, and I wanted to help. I realised too late that you don’t help one of Marthe’s apples.

This morning, I left a jar of stewed apples outside her door with nothing in it but apples. It came back empty, and washed. I think it’s over. We’ll never speak of it.`,

  "lison/crepes": `What a pancake contest! Here’s my batter.

250 g of flour, four eggs, a pinch of salt. Mix, then pour in half a litre of milk, a little at a time: that’s how you keep the lumps out. Add 50 g of melted butter and let it rest for an hour.

The first one always goes wrong. Eat it standing up, with no witnesses. It’s tradition.`,

  "lison/seigle": `One session a week for two months! It made me think of my rye bread.

I only bake it once a week. The other days, nobody mentions it. But the evening before, someone always pops their head round the door to ask if it’s definitely tomorrow.

If I ever stopped making a loaf, that’s the one they’d come and complain about.`,

  "lison/un-qui-reste": `A whole year of baking bread here! I arrived on {date}, and I can confess it to you now.

The first month, I was scared nobody would come back. In the evening, I’d count the loaves that were left and put them away quickly, so no one would see them.

Yesterday, there was one left over. I left it on the table, in plain sight, and went to bed.`,

  "lison/attends": `{N} sessions with other people these last two months! Apparently you can chat at the same time.

When I run with someone, the only thing I can get out is “wait”. Once we’re on the bench, I tell them everything I couldn’t say. It takes an hour.`,

  "lison/main-libre": `{N} sessions already since the well started working again! I meant to write to you after the first one, but I was up to my elbows in dough. After that, too.

I’ve finally got a free hand. So hello, and welcome.`,

  "lison/farine": `You’ve done {n} of those sessions that really get you puffing! There’s a proper name for them, but Joren told it to me with a bucket in each hand.

Brioche is just the same. You knead fast, you stop. You knead fast, you stop. If you skip the break, the dough gets offended.

Yesterday, I tried doing it while singing. I’ve still got flour in my ear.`,

  "lison/douze-pas": `You’ve been running {n} times since {mois}! I run every day myself, but always the same way: from the table to the fire, when it smells like the bread’s done.

It’s twelve steps. Once, I tried walking. We ate the inside of the loaf.

At the seventh step, I think of you. At the twelfth, I think of the bread.`,

  "lison/aux-noix": `You tried a new sport on {date}! It made me want to try something too.

So I put walnuts in the dough. The first loaf was as hard as a doorstep. The second split in two while looking me in the eye. I ate them all the same, standing up, with cheese.

The third is in the oven now. I have no idea how it’ll turn out. I love this bit.`,

  /* ---------------------------------------------------------------- Tomaz : peu de mots, bien posés */
  "tomaz/valise": `Hello.

A year I’ve been here. I arrived on {date} with a beam. I was going to fit it and leave.

It’s in the stable. Third one from the door.

This week, I mended my suitcase. I don’t need it. The lock was annoying me.`,

  "tomaz/encoches": `On {date}, I cut a notch in the beam for your first {km} km run. A big one.

You’ve done it {n} times since. I kept going. The notches are getting smaller and smaller. Don’t take it badly, it’s the beam that’s running out.

I’ve picked a second one. Oak.`,

  "tomaz/meme-poids": `{N} strength sessions since {mois}.

The first beam I put up here took three of us. The last one, I lifted with Joren, talking about something else.

They weigh the same. I checked.`,

  "tomaz/ma-marque": [`The rampart has been stone since {date}. I have a question.

Under every roof, I carve a little mark. I don’t tell anyone. But a rampart has no roof.

There’s a smooth stone, near the gate. I’ve had a chisel in my pocket for three days. Ruben watches me walk past.

Do I carve my mark, or do I leave the stone as it is?`, {
    graver: ["Carve it", "I carved my mark on the rampart, as you told me. It’s small. It’s straight."],
    laisser: ["Leave the stone", "I left the stone smooth, as you told me. I know it was me. That’s fine by me."],
  }],

  "tomaz/cent": `A hundred sessions.

I had written a page. I planed it down. This is what’s left.`,

  "tomaz/ca-tourne": `The mill has been finished since {date}. I can’t sleep.

A roof, I know. A wall, I know. But this thing turns. I’d never made anything that was still moving after I’d left.

At night, I get up and go and listen. So far, all is well. I’m going back tonight.`,

  "tomaz/deux-roues": `{km} km by bike, on {date}. Your longest ride.

I used to make wheels. You try them out in the yard, over ten paces. You never know how far they’ll go.`,

  "tomaz/sous-le-banc": `{N} sessions of aiming true, since {mois}.

It’s the same with a saw. You look at the line. You breathe. You go once.

I’ve spoiled just one plank in this village. I put it under a bench. Nobody has seen it. Now you know.`,

  "tomaz/je-verifiais": `You’ve danced {n} times since {mois}.

I don’t dance. But when I lay a floor, I walk on it in every direction, to find the plank that creaks.

One step. One step. Half a turn.

Lison was passing. She said I was dancing. I said I was checking. I checked until dark.`,

  "tomaz/les-poutres": `It’s spring. The wood is moving.

At night, you can hear the beams. One creak, then another. Nine says they’re talking to each other. They’re stretching. They held all winter without moving.

I told Nine she was right. It was quicker than explaining.`,

  /* ---------------------------------------------------------------- Ruben : le guetteur, solennel, qui trébuche */
  "ruben/les-faits": `I wish to set the record straight. I announced your fifty sessions before Joren did.

I was up top, I blew the horn. He heard my horn and set off running. He reached the doors before the sound did, because the wind was against me.

We discussed it at length, then we shared a cheese. The next big piece of news, we shall announce together: he’ll do the words, I’ll do the horn.`,

  "ruben/ma-tour": `I hereby announce: more than {n} m of climbing since {mois}.

I have only one tower. I tried to climb it as many times as it would take, to get an idea. On the fourth go, Nine asked me what I was looking for.

I said: my spyglass. She was the one who had it. She was looking at an ant.`,

  "ruben/ronfler": `The wave of {date} broke things, and I was the lookout.

I’d seen it come out of the fog. I’d blown the horn, lit the tower lamp, and counted everyone in at the shelter door. I’d done everything, and planks broke all the same.

The night after, I went back up. The fog had gone. I listened to the village snoring. They were all there, and that’s what I’m looking out for.`,

  "ruben/la-notre": `A year since we arrived, Nine and I. It was {date}.

Her pockets were full of pebbles. They still are. Apart from that, she’s grown: her sleeves stop before her hands do.

I chose the tower so I could see far. For some time now, in the evening, I’ve mostly been looking down. There’s a lantern lit, and it’s ours.`,

  "ruben/a-l-ouest": `I hereby announce: {km} km, on {date}. Your longest run.

I shouted it to the north, to the south and to the east. On the west side, Nine was asleep. I whispered it.`,

  "ruben/sur-la-chaise": `In {mois} last year, you were doing about {a} km on each bike ride. This year, {b}.

For a lookout, this is a real problem. I asked Tomaz to add a floor to the tower. He said no. I asked for half a floor. He brought me a chair.

So I stand on the chair.`,

  "ruben/quoi-guetter": `I hereby announce: {n} sessions since the well started working again.

When I came here, I wondered what there would be to watch for. The road is empty and the lake is calm. Now I know which way to look.`,

  "ruben/l-echo": `I hereby announce: a hundred and fifty sessions.

I blew the horn, facing the mountain, and waited for the echo. It takes a while to come back. Nine counts on her fingers.

That evening, it came back twice. I’ve been a lookout for a long time and I have no explanation. I waved to the mountain, just in case.`,

  "ruben/le-lit": `The infirmary was finished on {date}. Solène asked me to try a bed, to find out whether it creaked.

It does not creak. I tried it from ten until noon. Then I tried the one next to it, in the interest of fairness.

I recommend both. As for keeping watch, I saw nothing coming all morning.`,

  /* ---------------------------------------------------------------- Nine : sept ans, tout est important */
  "nine/cinquante-cailloux": `It’s Nine. Papa’s doing the writing because I do my Ns back to front.

You’ve done fifty sessions. I wanted to put down a pebble for each one. I had thirty-two. So I used buttons too, and two walnuts and a tooth. The tooth is mine, you have to give it back.

Papa says there’s one missing. That’s because he stepped on it.

There, that’s the end. No, don’t write that bit.`,

  "nine/semelle": `Hello it’s Nine and I’m writing ON MY OWN.

Anselme says you start with the date. I forgot to ask when that is.

There are {n} weeks where you moved since the beginning. I wrote the word week {n} times to see if it was a lot. It’s a lot. By the end I was writing leek.

I’ve got no more room so goodb`,

  "nine/bernard": `It’s Nine, and Papa’s writing. The tree in the square has a new branch!

I saw it first. I gave it a name: Bernard. Tomaz asked who was called Bernard, the tree or the branch.

It’s the branch. The tree already has a name, but it won’t say what it is.`,

  "nine/une-botte": [`It’s Nine. You swam {km} m, that’s your furthest ever!

Do you open your eyes under water? I do. I saw a boot.

It’s important, because Papa says it was a fish.`, {
    ouverts: ["Open", "You open your eyes under water, you said so! If you see the boot, it’s mine."],
    fermes: ["Closed", "You close your eyes under water, you said so. It’s all right, I’ll tell you what’s there."],
  }],

  "nine/courage": `It’s Nine. The big monster’s gone. I wasn’t scared.

In the shelter it’s dark and everyone whispers. Marthe was holding my hand, really tight. Her hand was shaking. So I lent her my pebble, the one called Brave.

She’s still got it. I’m not going to ask for it back.`,

  "nine/une-vache": `It’s Nine. You’ve done strength training {n} times.

I made a list of what I think you can carry. A hen, easy. A calf. Papa. And a cow, but not for long.

Marthe says that for the cow, you have to ask the cow first.`,

  "nine/un-chapeau": `It’s Nine. Papa’s holding the pen.

He says you’ve done {n} sessions since the well started working again. I asked if that was a lot. He said it was a start. I asked how long a start lasts. He’s still thinking.

I drew you in the dirt, with a stick. I didn’t know about the hair, so you’ve got a hat.`,

  "nine/les-plumes": `It’s Nine. You’ve played badminton {n} times, and Papa says the ball has feathers.

I asked whose they were. He doesn’t know. So I went to find a bird to ask. It left before I’d finished the question.

That’s suspicious.`,

  "nine/ma-pierre": `It’s Nine. The rampart is made of stone now!

I’ve picked mine. It’s right at the bottom, near the gate, it looks like a loaf of bread. Lison says it doesn’t, but she didn’t look properly.

Yours is right next to it. It’s flat. That way, if you’ve got something in your hands, you can put it down.`,

  "nine/des-cheveux": `It’s Nine. I’ve been in the village for a year, so Papa let me go right to the top of the tower!

From up there, people don’t have legs. They just have hair. Marthe is a hat. I shouted hello, and everyone looked on the ground.

Now I know why Papa trips over. Down here, it’s full of feet.`,

  /* ---------------------------------------------------------------- Thaïs : elle parle fort, elle frappe, elle s'attendrit */
  "thais/crochet": `The forge was finished on {date}! I have a real hearth.

Before, I worked outside, and when it rained, I stopped. On the first day, I made a hook, just to see. It’s crooked. I put it up by the door anyway.

I’ve forged far better ones since. Everyone hangs their jacket on the first.`,

  "thais/gertrude": `In strength training, you were lifting {a} kg a few months ago. Now it’s {b}!

My biggest hammer is called Gertrude. She’s the heaviest in the forge, and she knows it. I broke your number to her very gently.

She fell off the shelf. I’m almost sure it’s a coincidence.`,

  "thais/deux-creux": `A year since my anvil was set down here. It was {date}.

When I was little, we moved to a different town every winter. We took the forge apart, we put it up again somewhere else. I’d never had time to wear out a floor.

Look in front of the anvil: there are two hollows. Those are my feet.`,

  "thais/bonjour-clou": `You’ve done {n} combat sport sessions! I’m told you bow to each other before, and after as well.

I hit my nails without any warning. I felt bad about it. Since this morning, I’ve been saying hello to them.

I’ve got a hundred and twelve to do. I haven’t got very far.`,

  "thais/un-clou": `When you run, you’ve gained {n} seconds per kilometre in a few months!

People will tell you a few seconds are nothing. I spend my life waiting for them. Take a nail out of the fire too early and it splits. Too late, and it burns. In between, that’s all there is.

When someone finds {n} of them somewhere, I put down my hammer.`,

  "thais/la-porte": `The big monster came through on {date}, and my arms are still shaking.

In the shelter, I’m the one who holds the door. I put my shoulder to it and pushed as hard as I could, without knowing if there was anyone on the other side. Nobody spoke.

After a while, I felt two small hands against my back. It was Nine. She was pushing too. We held on like that until it was over.`,

  "thais/marteau-prete": `Twenty-five sessions! I wanted to give you something made of iron, but everything I make weighs a ton.

So I’ve cut a little line into my favourite hammer. It’ll wear it for you.`,

  "thais/un-maillon": `You’ve been cycling {n} times since {mois}! Someone explained how it moves: a chain, some teeth, and round it goes.

I wanted to forge a link, just to see. Only one. It took me all morning and I showed it to everybody.

Then I was told you need more than a hundred. I went and sat down.`,

  "thais/le-sol": `You’ve done {n} strength sessions without carrying anything but yourself! Without my hammer, I don’t know what to do with my hands.

I tried anyway. I pushed the ground, the way they showed me. It didn’t budge. I kept at it. After a while, I was the one lying down.

It’s solid, that ground. You can trust me, it’s my trade.`,

  /* ---------------------------------------------------------------- Odile : la route, les poches pleines, toujours de passage */
  "odile/pommiers": `You’ve cycled more than {n} km since {mois}. That’s further than my round.

I do mine on foot, with the bag. I know every bench and every dog. You must go by too fast for them to have time to bark.

If you ever stop, look behind the walls, on the sunny side. There’s often an apple tree. On a bike, you can probably see over.`,

  "odile/la-pluie": `A year ago, on {date}, I was just passing through.

Someone offered me a plate, then a bed. The next day, it was raining. Ever since, when people ask, I say I’m waiting for it to ease off.

It’s been sunny all month. Nobody has pointed it out. They’re kind, here.`,

  "odile/bonne-porte": `You got back on the bike on {jour}, after several months.

Messengers keep the letters they couldn’t deliver. I’d had one for a long time, the house was empty. I took it out of the bag this morning and tried my luck again.

There was a light on. The lady read it on the doorstep. She said: “It’s come at just the right time.”`,

  "odile/volets": `Your sessions are often after eight in the evening.

That’s when I come home from my round, from one village to the next. The shutters close one after another, and there’s a smell of soup at every door, never the same one.

It’s nice to know I’m not the last one home.`,

  "odile/flaques": `You’ve walked {n} times since {mois}. I asked at every door what people thought of it.

Marthe says it’s good for ideas. Joren says it’s bad for buckets. Nine wants to know if you walked in the puddles.

That’s the only real question, if you ask me. I said yes, surely, and she looked relieved.`,

  "odile/pommes-four": `It’s autumn and I have eleven apples in my pockets. Here’s what I do with them.

Scoop out the core. In its place, put a knob of butter, a spoonful of honey, a few hazelnuts. Forty minutes in the oven at 180 °C. The skin splits, that’s normal. Eat them warm.

Keep the pips. I sow mine along the roadside. I’ve already seen three trees again.`,

  "odile/ah-oui": `On {date}, your first {km} km bike ride was big news. There have been {n} more since.

For big news, people put down their tools to listen. Yesterday, at the well, I said you’d had another long ride. “Oh yes, of course,” they said, without looking up.

I was proud of that for the rest of the day.`,

  "odile/la-mousse": `You’ve been on {n} hikes since {mois}. On my round, I take the road. But when nothing in the bag is urgent, I take the path.

The other day, I found a patch of moss where someone had been sitting. It hadn’t sprung back yet.

I pretended it was you. I sat down next to it.`,

  /* ---------------------------------------------------------------- Solène : les odeurs, le calme, un humour discret */
  "solene/renard-assis": `You’ve done {n} yoga sessions, so I gave it a try. I spread out a sheet among my herbs and closed my eyes.

After a minute, I could smell thyme on the left, mint on the right, and something I didn’t recognise. I opened my eyes. It was the fox, sitting opposite me, eyelids shut.

He’s much better at it than I am.`,

  "solene/des-tasses": `The infirmary was finished on {date}. Nobody came.

I’d got three beds ready, some jars and a little curtain. The first day, I worried. The second, I realised it was good news.

So I took down the curtain and got out some cups. Now it’s busy every afternoon. They come and sit down, and they talk.`,

  "solene/avant-soleil": `Your sessions are often before eight in the morning.

That’s when I cut the herbs. They smell stronger before the sun. There isn’t a sound, just my scissors.

I thought I was the only one up at that hour. I’m glad I was wrong.`,

  "solene/thym-orange": `It’s winter, and at last I have a herbal tea that everyone finishes. You can have it.

A sprig of thyme, a piece of orange peel, a spoonful of honey. Pour on very hot water, cover, wait five minutes. Take the thyme out before you drink, or you’ll have it all over your teeth.

It doesn’t cure a thing. It’s just nice.`,

  "solene/bocal-feuilles": `You’ve done {n} sessions since I came to the village. For each one, I’ve put a leaf in a jar.

I took whatever was to hand: bay, sage, an oak leaf that fell in all by itself. You can’t drink it and it’s no use for anything.

But when I open it, it smells of every day at once.`,

  "solene/les-pierres": `On {date}, walking {km} km was new to you. Since then, you’ve done it {n} more times.

To fetch my sage, I take a path that seemed long to me at first. I used to count the stones to pass the time. There were two hundred and six.

Last week, I got to the sage and I hadn’t counted a thing.`,

  "solene/sous-la-neige": `{N} outings in the snow since {mois}.

When it snows here, people think everything’s over in my flower beds. I kneel down and scratch a little. Underneath, the thyme is still green. It has even kept its smell.

I have a sprig in my pocket. Now and then, I crumple it, and I think of you up there.`,

  "solene/la-menthe": `A year I’ve been in the village, since {date}.

At first, I kept my bag packed, by the door. Someone somewhere always needs a person like me. Then I had a mint plant to repot, and no pot.

It’s taken over the whole bag. I can’t leave now. I’d have to disturb it.`,

  /* ---------------------------------------------------------------- Cyprien : le marchand, beau parleur, mauvais en affaires avec ses amis */
  "cyprien/deux-mules": `Allow me to give you a valuation. It’s my trade.

I’ve added up everything you’ve done on foot since {mois}: more than {n} km. I tried to check it on my scales. They didn’t move, but I like getting them out.

An ordinary merchant would offer you two mules and a rug for it. I offer you nothing, out of respect. It’s a first in my career.

If anyone goes up to three mules, come and see me before you say yes.`,

  "cyprien/une-adresse": `I have an address! The market is finished.

For thirty years, I sold from a cart that creaks. Since {date}, I’ve had a striped canvas over my head, a counter, and a nail for my hat.

On the first day, I arranged everything by price. The next day, by colour. Then Lison asked for salt, and the two of us looked for it until evening.

The cart is parked round the back. It doesn’t creak any more, naturally. Some evenings, I go and push it a little, just to hear it.`,

  "cyprien/l-etalage": [`{N} different sports: I’ve taken stock of your sessions. It’s a handsome display.

I’ve sold rugs, saucepans, false maps and, once, a well that wasn’t mine. People often asked me to choose. I never knew what to say.

And you, if you had to keep only one, would you know which? I’ve been thinking about it for thirty years.`, {
    un: ["Yes, I know which one", "You’d know which sport to keep, you said. I tried it with my rugs. I kept nine."],
    tous: ["No, I’m keeping them all", "You’d keep all your sports, you said. I’ve stopped sorting my rugs since. It’s restful."],
  }],

  "cyprien/demain": `A year I’ve been saying I’ll leave tomorrow. I arrived on {date}.

I’ve done my accounts. I’ve sold less here than anywhere else. I’ve given away a great deal and, worse still, I’ve forgotten to ask for the money. A serious merchant would leave.

I sat down to think it over. Someone brought me a bowl without asking if I was hungry. I was hungry.`,

  "cyprien/la-fenetre": `{jour} is your day. Almost every week, for three months now.

I observe, that’s half the trade. I once knew a shop that opened only one day in seven. People went out of their way, because they knew which one.

On {jour}, these days, I put my chair on the side by the road. I don’t sell a thing during those hours. I’m very comfortable.`,

  "cyprien/la-balle": `{N} sessions with a racket! I wanted to understand the business.

Someone throws you a ball. You send it straight back. So do they. And in the end, nobody keeps it. Thirty years in trade, and I’ve always kept whatever was thrown at me.

Yesterday, I tried it against a wall, with a ladle. I lost. The wall won’t negotiate.`,

  "cyprien/trois-cents-tapis": `{N} sessions on a treadmill since {mois}! It was explained to me: a sort of carpet that slides away under your feet. I sell carpets. I have questions.

I’ve sold three hundred runners, the long, narrow kind, for hallways. I swore they were soft, sturdy, and that one of them could even fly. Not one of them ever ran.

Yesterday, I unrolled one and stood on it. I waited an hour. I should have asked which of us was meant to start.`,

  "cyprien/au-milieu": `Seventy-five sessions. People celebrate fifty, they’ll celebrate a hundred, and in between, nobody says a word. It’s a shame.

On a stall, you put what glitters at the front. At the back, you hide what won’t sell. In the middle are the solid things, the ones you keep all your life. Nobody looks at them.

I do. Seventy-five. That’s fine merchandise.`,

  /* ---------------------------------------------------------------- Sacha : le jeu. Jamais de « he » ni de « she » */
  "sacha/contre-personne": `{N} team sessions! We’ve got a team here too: Nine, Joren, the donkey and me.

We have a ball, two buckets for a goal and fourteen rules. The fourteenth says you can change the other thirteen.

Yesterday, we beat nobody. It was close. The donkey scored.`,

  "sacha/la-lanterne": `A year I’ve been in the village, since {date}. That’s long, for me.

Usually, I play, people laugh, and I’m gone before they know all my tricks. Here, they know them. Isaure straightens my lantern, I tilt it again, and we say nothing.

The night before last, I forgot to tilt it. In the morning, it was crooked. It wasn’t me.`,

  "sacha/le-trac": `The stage has been finished since {date}, and I’ve got stage fright. Me!

I’ve been pulling faces at everyone for ever. But this is raised up, and when I climb on, people go quiet. I didn’t know it would feel like that.

Last night, I performed to nobody, to get used to it. Tomorrow, I’m trying with Nine. She laughs even before it’s finished.`,

  "sacha/la-feuille": `You’ve been climbing {n} times! I always wonder what people do once they’re up there.

When I’m on the roof, I stay put and look at everyone from above. Tomaz has had a leaf stuck in his hair for three days.

From up there, it’s all you can see. I can’t wait for day four.`,

  "sacha/galets": `Since I’ve been here, you’ve done {n} sessions. I threw a pebble into the lake for each one.

It made rings, and then nothing. There’s nothing to see, if you come by. But it was pretty {n} times.`,

  "sacha/les-ombres": `The night of lanterns is over! Here’s a game so you can do it again at home.

Put everything out except one small light. Someone makes a shadow on the wall with their hands, the others guess. No points. Whoever gets it makes the next one.

In the village, we had a rabbit, a teapot, and a shadow by Joren that nobody guessed. It was a bucket.`,

  "sacha/quatre-jeux": `{N} sessions of twenty minutes or less in two months. That’s the right length!

My best games last five minutes. After that, someone gets hungry. So twenty minutes is four games. I hope you change hats in between.`,

  "sacha/le-public": `{N} sessions of gliding about since {mois}! I have a board too. I found a slope and a cushion.

The board left first. The cushion followed. I was still at the top, bowing to the audience.

The audience was the donkey. He watched the board all the way down. I think he liked it better.`,

  /* ---------------------------------------------------------------- Basile : il nourrit, il exagère, il ajoute une chaise */
  "basile/debout": `A year I’ve been running the inn. The first evening, on {date}, I had three guests and twenty chairs.

I made a lot of noise with the saucepans, so it would sound busy.

Yesterday, every seat was taken. I ate standing up, against the kitchen door, holding my plate in my hand. I can’t remember what was on it. I hope it was good.`,

  "basile/la-riviere": `{km} km by bike, your longest ride! I told everyone about it last night at the inn.

I admit I added a little. By dessert, you were swimming across a river with your bike on your back. Ruben wanted to know which river. I served more soup.

I’m very fond of the real number too. I keep it for serious people.`,

  "basile/pommes-de-terre": `The big table has been put away. I was asked for the potato salad three times, so here it is.

A kilo of potatoes, boiled in their skins in salted water. Peel them hot, slice them, and pour on three spoonfuls of vinegar straight away. That’s the whole secret: once they’re cold, they won’t drink it. Then oil, mustard, a shallot, some parsley.

Eat it warm. The next day, it’s even better.`,

  "basile/l-ardoise": `I’ve drawn {n} lines on my slate: one for every week you’ve got moving in since the beginning. Someone gave me the count, I copied it down.

Usually, a slate is what people owe me. I wipe it when they’ve paid.

This one, I don’t know when I’m supposed to wipe it. I’ve hung it up high, where the cloth doesn’t reach.`,

  "basile/ta-place": [`So there are sixteen of us in the village. I counted sixteen bowls and sixteen chairs, and for once, it came out exactly right.

So I put away the one I always add, just in case. I got as far as the storeroom. Then I came back and put it out again.

Tell me: do you like to sit near the door, or near the pot?`, {
    porte: ["Near the door", "Your place is near the door, as you told me. I’ve blocked up the draught."],
    marmite: ["Near the pot", "Your place is near the pot, as you told me. It’s mine too, we’ll squeeze up."],
  }],

  "basile/un-couvert": `I heard about your session on {jour}. I’ve laid an extra place.

There’s soup and cheese. Nobody will ask you any questions. I will, but not until dessert.`,

  "basile/la-nappe": `{N} sessions with other people in two months.

At the inn, I can tell when a table knows each other well. At first, they pass the salt and say please. Later on, they take it off their neighbour’s plate.

I don’t listen to what people say. I look at the tablecloth, once they’ve gone. After a good evening, it needs washing.`,

  "basile/le-tour-de-la-salle": `{N} sessions with several sports in a row! At the inn, we call that a starter, a main and a dessert.

So yesterday, I ate the soup, stood up, ran round the room, and came back for the cheese.

On the third lap, someone brought me the bill. Me. In my own inn.`,

  "basile/la-soupe-de-deux-heures": `Your sessions are often at lunchtime. I’m an innkeeper. I had to sit down.

At noon, in my house, people tie on their napkins and stop talking. So I gave it some thought, and I invented two o’clock soup. It’s the noon soup, only it waited. It’s better.

There’s always a bowl of it under a plate. Everyone knows it’s yours.`,

  "basile/jour-de-fermeture": `You’re resting these days. I wanted to do the same. I closed the inn.

By ten, I’d counted the spoons twice. At eleven, I put my apron on, just to see. At noon, there was an omelette for nine.

I hope you’re better at it than I am.`,

  /* ---------------------------------------------------------------- Gil : le lac, l'écoute, presque rien */
  "gil/pas-merci": `On {jour}, I was out on the water. I heard something and put down the oar. It was you, starting again.

I know everyone by their sound. Joren is two buckets knocking together. Lison, you hear before you see. You, I can’t explain, but I’m never wrong.

I had a fish on the line. I let it go, to mark the occasion. It didn’t say thank you.`,

  "gil/canards": `In {mois} last year, you were swimming about {a} m each time. This year, it’s {b}.

I did the distance in my boat. The first number took me to the island with the fir trees. The second, well beyond. I never go there, because of the ducks. They have a nasty temper.

I went anyway. They haven’t changed.`,

  "gil/sous-l-eau": `You’ve swum {n} times since {mois}. So there’s something I can tell you.

People say water is silent. It isn’t, it’s full of little sounds. It’s just that you need to have your ears in it.

I tried to talk to Joren about it. The water he knows comes in buckets. I’m glad somebody else knows.`,

  "gil/trois-fois": `A year my boat has been here. I arrived on {date}. They asked me how long I was staying, and I said: until something bites.

Something has bitten three times. I haven’t told anyone.

Keep it to yourself.`,

  "gil/moitie-de-banc": `You’re resting these days. So is the lake, it’s completely flat.

I’ve cut my bread in two, and I have half a bench.`,

  "gil/a-quoi": [`More than {n} hours of sport since {mois}. I must have spent as many at the end of the jetty.

People often ask me what I think about, all that time. At first, I thought about what I had to do. Then about people. Now, some mornings I think about nothing, and I can hear the drops falling off the line.

And you, when you’re moving, what do you think about?`, {
    tout: ["All sorts of things", "You think about all sorts when you’re moving, you said. Here’s one more: the lake looks lovely."],
    rien: ["Nothing at all", "You think about nothing when you’re moving, you said. That’s two of us. It’s quite a lot."],
  }],

  "gil/plus-petit": `{km} m. You’d never swum that far.

I looked at the lake for a good while afterwards. It seemed smaller.`,

  "gil/le-chemin-long": `{N} outings on the water since {mois}. So you know it too.

You step onto the land, and the land still moves a little. It lasts as long as the walk home. People think we can’t walk straight.

I take the longest way round, to make it last.`,

  "gil/la-barque-seche": `You went back to swimming on {jour}, after several months.

When I put the boat back in the water in spring, it leaks. The wood has dried out, there’s daylight between the planks. I don’t mend anything. I let it float. After a while, the wood swells and everything closes up.

People often ask me what my secret is. It’s the water.`,

  /* ---------------------------------------------------------------- Maïa : elle entend la musique partout */
  "maia/la-musique-te-suivra": `You’ve danced {n} times since {mois}.

I play, but I don’t dance. When you’re holding the instrument, you watch other people’s feet. Some arrive a little before the note, and some a little after. I wait for some, I catch up with others.

If you ever dance here, don’t worry about the music. I’ll be the one following you.`,

  "maia/onze-couplets": `A year here, since {date}, and I still haven’t finished my song.

I add a verse when someone arrives. I change one when someone changes. I’ve started yours again four times. In the first, I described the way you move without ever having seen it.

Now there are only two lines left. I sing them often.`,

  "maia/l-air-de-rien": `You’re resting, so I did the same. I put the lute down on a chair.

After an hour, something was still playing. A cloth in the wind, a bucket being set down, someone coughing. I wrote it all down.

It’s my best piece, and I had nothing to do with it.`,

  "maia/grenouille": `You’ve done {n} sessions since I got here, and I’d like to put that in a song.

I spent all afternoon looking for a rhyme. I found “frog”. It doesn’t rhyme, but it turned up while I was looking, so it’s staying.

The chorus is now about you and a frog. The whole village is already singing it.`,

  "maia/le-la": `The mill is turning, and it’s out of tune. It creaks on a single note: an A, slightly flat.

Tomaz wanted to grease it. I begged him to wait. The whole village has tuned itself to it without knowing: Lison sings in that key, Thaïs hammers in that key.

If he fixes it, we’ll all be out of tune.`,

  "maia/la-berceuse": `You’ve been running {n} times since {mois}. I wanted to write some running music.

I put notes everywhere, very fast, and it didn’t sound like anything. So I sat down by the path to listen to someone run.

A step, a step, a breath. A step, a step, a breath. I played it that evening, softly. Nine fell asleep.`,

  "maia/le-soufflet": `{N} rowing machine sessions since {mois}. I had it explained to me: you pull, you come back, you pull, you come back.

One evening, in a town, I heard an accordion. It was the same thing. Everyone was watching the fingers. I was watching the bellows. It’s when they come back that the music breathes.

Ever since, in a song, it’s always the coming back I wait for.`,

  "maia/la-corde": `{N} team sessions since {mois}. I played in an orchestra once. There were six of us.

At first, everyone played louder so they’d be heard. It was dreadful. Then someone broke a string. Everybody played softly while they replaced it.

It was the loveliest moment of the evening. I don’t remember the rest.`,

  /* ---------------------------------------------------------------- Anselme : il écrit tout, avec scrupule et des lunettes */
  "anselme/la-tache": `A year ago, on {date}, you did your first session here.

I wasn’t there. Someone had noted it on a scrap of paper, with a spelling mistake and a soup stain. I wanted to copy it out neatly, on the first page of the notebook.

I tried twice. It was better with the stain. I glued the paper in.`,

  "anselme/du-doigt": `Your first {km} km run is a year old. It was {date}.

I read the line again, then the ones after it. You’ve done it {n} times since.

I didn’t add anything. I just ran my finger over it. The ink is dry, it’s holding well.`,

  "anselme/une-page": [`You tried a new sport on {date}. I’ve opened a page.

At the top, I put the name. Underneath, I usually write what the person thought of it, but I don’t know and I don’t want to make anything up.

So tell me, and I’ll write: did you like it, or don’t you know yet?`, {
    plu: ["I liked it", "On the page for your new sport, I wrote “I liked it”. I’m fond of short pages."],
    encore: ["I don’t know yet", "On the page for your new sport, I wrote “we’ll see”. I left some room underneath."],
  }],

  "anselme/le-crayon": `The last building work was finished on {date}. Everything is built.

I’d planned a grand sentence for that day. I went out to look for it. Outside, Tomaz was sweeping up wood shavings, Marthe was arguing with a wheelbarrow, and someone was asking what was for dinner.

I went back in and wrote that.`,

  "anselme/les-blancs": `A year I’ve been keeping this notebook, since {date}. People think I write everything in it.

It isn’t true. I don’t write who cried, or why. I leave a blank, and I know what it means.

There are a few in your pages too. I haven’t asked. They’re fine just where they are.`,

  "anselme/la-mouche": `Two hundred sessions. I’d counted two hundred and one.

I read everything again, page by page, with my glasses, then without. The extra session was a squashed fly.

I’ve corrected the total. I’ve kept the fly. It looks as if it’s running.`,

  "anselme/la-marge": `In {mois} last year, your runs were about {a} km. This year, {b}.

I laid the two pages side by side. On the old one, I was writing large, to fill it up. On the new one, I squeezed the lines together and ended up in the margin.

I don’t like writing in the margin. This time, I was glad to.`,

  "anselme/une-ligne": `You’ve gone walking {n} times since {mois}. In the notebook, a walk fits on one line.

I wanted to know what was inside it. I took my stick and went once round the meadow, writing everything down. A flat stone. Two voices. The smell of bread. A moment when I wasn’t thinking about anything.

I filled four pages. These days, when I write “a walk”, I leave a little white around it.`,
};

export const MOTS = {
  isaure: `There’s a well, a fire and some soup.

The rest needs doing again. We’re in no hurry.`,
  joren: `The well works! So I’m putting my buckets down here.

If there’s any news, you’ll hear it from me. A little after everyone else.`,
  marthe: `I saw there was water. I got out my seeds.

Walk wherever you like, except where there’s a string.`,
  lison: `I could smell a fire, so I came in! I hear you can bake on it.

The first loaf is for you. The black side is mine.`,
  tomaz: `Hello. I saw some walls, half standing.

I’ve brought a beam.`,
  ruben: `I hereby announce: one lookout, one horn, one spyglass.

And Nine, seven years old. She asked if she could keep a pebble from your path. She already has.`,
  nine: `I’m Nine, and this is my papa. He’s the one writing.

I chose a pebble here. It’s called Here.`,
  thais: `HELLO! Sorry. Hello.

It’s the anvil, I can’t always tell when I’m shouting. I’ve put it down there, it won’t be moving again.`,
  odile: `I’m only passing through. I have an apple, a letter for someone else, and no aches anywhere.

If there’s any soup left, I can pass through slowly.`,
  solene: `I followed a smell of mint and ended up here.

I’m looking for a shelf, a little sun, and someone who’d finish my herbal teas.`,
  cyprien: `Cyprien, merchant. Fabrics, saucepans, maps that are almost accurate.

I’m setting up here until tomorrow. After that, we’ll see.`,
  sacha: `Rule number one: I’m the one who hangs the lanterns.

Rule number two: you can change rule number one, but you have to run faster than me.`,
  basile: `How many of you are there? Right. I’ll get out the big pot.

And one more chair. You never know.`,
  gil: `The boat is mine. I hope it’s not in the way.

The lake makes a sound I didn’t know. I’ll stay a while and listen.`,
  maia: `I followed the road, playing as I went, and it stopped at your place.

I’m missing the end of a song. Perhaps it’s around here.`,
  anselme: `My name is Anselme. I write down what would be forgotten.

Who mended this well? I’d like to start there.`,
};
