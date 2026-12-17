import test from 'node:test';
import assert from 'node:assert/strict';
import { plainEnglish, sentences, aragonWords, knowNames } from '../docs/slang.js';
import { literal } from './phrases.mjs';

test('ordinary sentences are left alone', () => { for (const t of literal) assert.equal(plainEnglish(t), t); });
test('slang is rewritten by meaning', () => {
  assert.equal(plainEnglish('she hit me up yesterday'), 'she contacted me yesterday');
  assert.equal(plainEnglish("let's bounce this place is dead"), "let's leave. This place is boring");
  assert.equal(plainEnglish("let's bounce before he comes"), "let's leave before he comes");
  assert.equal(plainEnglish("he's such a tool"), "he's a jerk");
});
test('sentences are separated, titles are not', () => {
  assert.deepEqual(sentences('Let\'s leave. This is boring.'), ["Let's leave.", 'This is boring.']);
  assert.deepEqual(sentences('Dr. Smith is here. Come in!'), ['Dr. Smith is here.', 'Come in!']);
});
test('British expressions become plain English', () => {
  for (const [said, plain] of [
    ["I can't be bothered to cook.", "I don't feel like cooking."],
    ["She can't be arsed.", "She doesn't feel like it."],
    ["It's on me tonight.", "I'm paying tonight."],
    ['The spider is on me!', 'The spider is on me!'],
    ['I popped out for milk.', 'I went out for milk.'],
    ['It set me back fifty quid.', 'It cost me fifty pounds.'],
    ["I'm in the mood for pizza.", "I'm in the mood for pizza."],
    ['The milk has gone off.', 'The milk has gone off.'],
    ['Take the rubbish out.', 'Take the rubbish out.'],
    ['We had a cracking time.', 'We had a great time.'],
    ["He's knocking on a bit now.", "He's getting old now."],
    ['Someone is knocking on the door.', 'Someone is knocking on the door.'],
    ['Give us a shout if you come.', 'let us know if you come.'],
    ["I'm absolutely starving.", "I'm dying of hunger."],
    ['See you later, alligator.', 'See you later.'],
    ['I saw the GP today.', 'I saw the family doctor today.'],
    ['Stop winding your sister up.', 'Stop teasing your sister.'],
    ["The car's playing up again.", "The car's giving problems again."],
    ["I've been run off my feet.", "I've been very busy."],
    ["I'll let you get on.", "I won't keep you any longer."],
    ['Did you see the footie?', 'Did you see the football?'],
    ['Who wants seconds?', 'Who wants more?'],
    ['It took ten seconds.', 'It took ten seconds.'],
    ["We'd better make a move.", "We'd better go."],
    ['Neither of us wants to make a move.', 'Neither of us wants to make a move.'],
    ["They're as thick as thieves.", "They're inseparable."],
    ['Mind how you go.', 'take care.'],
    ["They've fallen out again.", "They've argued again."],
    ['The keys fell out of my pocket.', 'The keys fell out of my pocket.'],
    ['She told him off for being late.', 'She scolded him for being late.'],
    ['He showed off his new car.', 'He proudly showed his new car.'],
    ['I could murder a curry.', 'I would love a curry.'],
  ]) assert.equal(plainEnglish(said), plain);
});

test('fillers and stumbles are dropped, real uses stay', () => {
  for (const [said, plain] of [
    ["So it's it's good, the the design.", "So it's good, the design."],
    ['I was I was going home.', 'I was going home.'],
    ["An option that's just there and, you know, they don't use it.", "An option that's just there and they don't use it."],
    ['You know, I like it.', 'I like it.'],
    ['So I mean we should go.', 'So we should go.'],
    ['Do you know him?', 'Do you know him?'],
    ['You know what I mean?', 'You know what I mean?'],
    ['You know the answer.', 'You know the answer.'],
    ['I mean it.', 'I mean it.'],
    ['I clicked on it it did nothing.', 'I clicked on it it did nothing.'],
    ["I I've seen it.", "I've seen it."],
    ['So you you can put it on the T. V. tonight.', 'So you can put it on the TV tonight.'],
    ["I didn't know that that was you.", "I didn't know that that was you."],
    ['He had had enough.', 'He had had enough.'],
    ['I told you you were right.', 'I told you you were right.'],
    ['It was very very good.', 'It was very very good.'],
    ['I know what it is.', 'I know what it is.'],
  ]) assert.equal(plainEnglish(said), plain);
});

test('initials do not end a sentence, and "just so you know" keeps its meaning', () => {
  assert.deepEqual(sentences('She got her S.A.T. Score today. He lives in the U.S. Now.'), ['She got her S.A.T. Score today.', 'He lives in the U.S. Now.']);
  assert.deepEqual(sentences('So do I. He left.'), ['So do I.', 'He left.']);
  assert.match(plainEnglish("Just so you know, I'm not going."), /^just to let you know, I'm not going/i);
});

test('everyday British phrases from family life', () => {
  for (const [said, plain] of [
    ["She's having a lie-in this morning.", "She's sleeping late this morning."],
    ['Cheers for sorting that out.', 'thanks for sorting that out.'],
    ['Would you like a hand with the washing up?', 'Would you like a hand with the dishes?'],
    ["I'm not fussed, whatever you want.", "I don't mind, whatever you want."],
    ['That film was rubbish, to be fair.', 'That film was terrible, to be fair.'],
    ['Take the rubbish out.', 'Take the rubbish out.'],
    ['We had a cracking time.', 'We had a great time.'],
    ["He's knocking on a bit now.", "He's getting old now."],
    ['Someone is knocking on the door.', 'Someone is knocking on the door.'],
    ['Give us a shout if you come.', 'let us know if you come.'],
    ["I'm absolutely starving.", "I'm dying of hunger."],
    ['See you later, alligator.', 'See you later.'],
    ['I saw the GP today.', 'I saw the family doctor today.'],
    ['Stop winding your sister up.', 'Stop teasing your sister.'],
    ["The car's playing up again.", "The car's giving problems again."],
    ["I've been run off my feet.", "I've been very busy."],
    ["I'll let you get on.", "I won't keep you any longer."],
    ['Did you see the footie?', 'Did you see the football?'],
    ['Who wants seconds?', 'Who wants more?'],
    ['It took ten seconds.', 'It took ten seconds.'],
    ["We'd better make a move.", "We'd better go."],
    ['Neither of us wants to make a move.', 'Neither of us wants to make a move.'],
    ["They're as thick as thieves.", "They're inseparable."],
    ['Mind how you go.', 'take care.'],
    ["They've fallen out again.", "They've argued again."],
    ['The keys fell out of my pocket.', 'The keys fell out of my pocket.'],
    ['She told him off for being late.', 'She scolded him for being late.'],
    ['He showed off his new car.', 'He proudly showed his new car.'],
  ]) assert.equal(plainEnglish(said), plain);
});

test('more family phrases: weather, babies, school, home and British words', () => {
  for (const [said, plain] of [
    ["We were gonna go but it chucked it down.", "We were going to go but it rained very hard."],
    ["She poured it down the sink.", "She poured it down the sink."],
    ["Lemme check my diary.", "let me check my appointment book."],
    ["I write in my diary every night.", "I write in my diary every night."],
    ["Put the kettle on, love.", "put the water on for tea, love."],
    ["My knee's been killing me all week.", "My knee's been hurting a lot all week."],
    ["This heat is killing me.", "This heat is killing me."],
    ["Fingers crossed it all goes well.", "let's hope that it all goes well."],
    ["Keep your fingers crossed.", "let's hope so."],
    ["Take a brolly just in case.", "Take an umbrella just in case."],
    ["It's supposed to brighten up later.", "the weather's supposed to get better later."],
    ["Shall we get a takeaway tonight?", "Shall we order food to take away tonight?"],
    ["Let's play it by ear.", "Let's see how it goes."],
    ["I'm down for that.", "count me in."],
    ["Don't get your knickers in a twist.", "Don't get so worked up."],
    ["He's in a right state about the exam.", "He's very nervous about the exam."],
    ["The kitchen's in a right state.", "The kitchen's a complete mess."],
    ["He's been bunking off school.", "He's been skipping school."],
    ["It's on the tip of my tongue.", "I have it on the tip of my tongue."],
    ["Don't beat around the bush.", "get to the point."],
    ["You can't miss it.", "it's very easy to find."],
    ["And then he goes, I'm not paying.", "And then he says, I'm not paying."],
    ["There he goes, always late.", "There he goes, always late."],
    ["At the end of the day, it's up to you.", "In the end, it's up to you."],
    ["I'm always tired at the end of the day.", "I'm always tired at the end of the day."],
    ["It's not my cup of tea.", "It's not my thing."],
    ["Help yourself to more.", "have some more."],
    ["The baby's finally gone down for a nap.", "The baby is finally having a nap."],
    ["Grandad's having his hip done next week.", "Grandad's having an operation on his hip next week."],
    ["He's a bit hard of hearing, so speak up.", "He's a bit deaf, so speak louder."],
    ["We had a whale of a time.", "We had a great time."],
    ["Sorry it's taken me so long to get back to you.", "Sorry it's taken me so long to answer you."],
    ["I need to get back to work.", "I need to get back to work."],
    ["Can you change his nappy?", "Can you change his diaper?"],
    ["Where's the baby's dummy?", "Where's the baby's pacifier?"],
    ["He's such a dummy.", "He's such a dummy."],
    ["I need a plaster, I've cut my finger.", "I need a band-aid, I've cut my finger."],
    ["The plaster on the wall is cracked.", "The plaster on the wall is cracked."],
    ["Have you got a torch?", "Have you got a flashlight?"],
    ["They carried the Olympic torch.", "They carried the Olympic torch."],
    ["Is there any post for me?", "Is there any mail for me?"],
    ["Go to the post office.", "Go to the post office."],
    ["Can you hoover the lounge?", "Can you vacuum the living room?"],
    ["We waited in the departure lounge.", "We waited in the departure lounge."],
    ["The washing's still on the line.", "The washing's still on the clothesline."],
    ["It's half term next week.", "It's the school holidays next week."],
    ["They broke up for Christmas yesterday.", "They started the Christmas holidays yesterday."],
    ["I'm on the dole at the moment.", "I'm unemployed at the moment."],
    ["The telly's on the blink.", "The telly's not working properly."],
    ["Don't faff about, we're late.", "Don't waste time, we're late."],
  ]) assert.equal(plainEnglish(said), plain);
});

test('family phrases: cooking, couples, colds and surprise', () => {
  for (const [said, plain] of [
    ["It's a bank holiday on Monday.", "It's a public holiday on Monday."],
    ["It's gone midnight.", "it's past midnight."],
    ["Give it a good stir.", "stir it well."],
    ["It's a bit undercooked.", "It's not cooked enough."],
    ["Tuck in!", "enjoy your meal!"],
    ["Tuck your shirt in.", "Tuck your shirt in."],
    ["He popped the question last night.", "He asked her to marry him last night."],
    ["They're tying the knot in May.", "They're getting married in May."],
    ["He fancies her.", "He likes her."],
    ["Do you fancy a cuppa?", "Do you fancy a cup of tea?"],
    ["They get on like a house on fire.", "They get on very well."],
    ["Chin up, it'll be alright.", "cheer up, it'll be alright."],
    ["Well I never!", "well, what a surprise!"],
    ["Crikey, look at the time.", "wow, look at the time."],
    ["I've got the sniffles.", "I've got a runny nose."],
    ["He's got a stinking cold.", "He's got a bad cold."],
    ["I think I'm coming down with the flu.", "I think I'm getting the flu."],
    ["Get well soon.", "I hope you get better soon."],
    ["I'll be round in a bit.", "I'll come over in a while."],
    ["Hurry up, slowcoach!", "Hurry up, you're so slow!"],
  ]) assert.equal(plainEnglish(said), plain);
});

test('family phrases: pets, repairs, football and how people agree or not', () => {
  for (const [said, plain] of [
    ["The cat's been sick on the carpet.", "The cat's vomited on the carpet."],
    ["I've been pottering about in the garden.", "I've been doing little jobs in the garden."],
    ["The boiler's packed up.", "The boiler's broken down."],
    ["We packed up the car and left.", "We packed up the car and left."],
    ["The car failed its MOT.", "The car failed its vehicle inspection."],
    ["What a screamer!", "what a great goal!"],
    ["It finished nil-nil.", "It finished zero-zero."],
    ["Fair play to him.", "good for him."],
    ["I'm not having it.", "I won't put up with it."],
    ["Whatever floats your boat.", "whatever you like."],
    ["Each to their own.", "everyone has their own taste."],
    ["It's neither here nor there.", "it doesn't matter."],
    ["That's a bit much.", "That's too much."],
    ["That's out of order.", "That's unacceptable."],
    ["The lift is out of order.", "The lift is out of order."],
    ["It's not rocket science.", "it's not that difficult."],
    ["It's water under the bridge.", "it's all in the past."],
    ["Let's not go there.", "let's not talk about that."],
    ["I'm at the end of my tether.", "I can't take any more."],
    ["Ta-ra!", "bye!"],
  ]) assert.equal(plainEnglish(said), plain);
});

test('family phrases: work, money, old sayings and talking to children', () => {
  for (const [said, plain] of [
    ["My boss is breathing down my neck.", "My boss is putting pressure on me."],
    ["I'm snowed under at work.", "I'm very busy at work."],
    ["I handed in my notice today.", "I quit my job today."],
    ["I've booked the day off.", "I've taken the day off."],
    ["The bills are piling up.", "The bills keep coming."],
    ["We're a bit strapped for cash.", "We're a bit short of money."],
    ["That's daylight robbery.", "That's way too expensive."],
    ["My back's playing me up.", "My back's giving me trouble."],
    ["Grandma always says, waste not, want not.", "Grandma always says, don't throw anything away."],
    ["Many hands make light work.", "if we all help, it's quicker."],
    ["You can't have your cake and eat it.", "You can't have everything."],
    ["Don't count your chickens before they hatch.", "don't celebrate too early."],
    ["Mummy, I need a wee.", "Mummy, I need to pee."],
    ["Who's a clever girl?", "what a clever girl you are!"],
    ["Use your indoor voice.", "speak more quietly."],
    ["If you're good, we'll go to the park.", "if you behave, we'll go to the park."],
    ["Sharing is caring.", "you have to share."],
    ["Eat your greens or no pudding.", "Eat your vegetables or there's no dessert."],
    ["Have you been to the loo?", "Have you gone to the toilet?"],
    ["I've been to the shops.", "I've been to the shops."],
  ]) assert.equal(plainEnglish(said), plain);
});

test('family phrases: travel and everyday American English', () => {
  for (const [said, plain] of [
    ["We've checked in online.", "We've done the check-in online."],
    ["The hotel was spot on.", "The hotel was perfect."],
    ["The beach was heaving.", "The beach was packed."],
    ["Slap some sun cream on.", "put some sun cream on."],
    ["I'm so done with this.", "I've had enough of this."],
    ["I'm done with my homework.", "I'm done with my homework."],
    ["You got it.", "sure, no problem."],
    ["He totally bailed on us.", "He stood us up."],
    ["They bailed out the bank.", "They bailed out the bank."],
    ["That's a deal breaker.", "That's a reason to say no."],
    ["Gotcha.", "understood."],
    ["Not much, you?", "not much, and you?"],
    ["Let's touch base next week.", "Let's talk next week."],
    ["Drop me a line.", "write to me."],
    ["Shoot, I forgot.", "oh no, I forgot."],
    ["Shoot the ball!", "Shoot the ball!"],
  ]) assert.equal(plainEnglish(said), plain);
});

test('messy everyday speech: moods, broken things, money and fillers', () => {
  for (const [said, plain] of [
    ["He's always grumpy in the morning.", "He's always in a bad mood in the morning."],
    ["The car just sort of died on us.", "The car stopped working."],
    ["My phone died.", "My phone ran out of battery."],
    ["I kinda forgot.", "I forgot."],
    ["It's kind of like a dog.", "It's kind of like a dog."],
    ["I'm not that bothered either way.", "I don't mind."],
    ["I'm not bothered by the noise.", "I'm not bothered by the noise."],
    ["We should all chip in.", "We should all pay a bit each."],
    ["He chipped in with a joke.", "He chipped in with a joke."],
  ]) assert.equal(plainEnglish(said), plain);
});

test('British words as the listener spells them', () => {
  for (const [said, plain] of [
    ["Fold the push chair up.", "Fold the stroller up."],
    ["I'm on the doll at the moment", "I'm unemployed at the moment"],
    ["She played with the doll for hours.", "She played with the doll for hours."],
    ["Hurry up, slow coach.", "Hurry up, you're so slow."],
    ["It finished Nil Nill.", "It finished zero-zero."],
    ["He's taking the mic.", "He's making fun."],
    ["He's taking the mic stand away.", "He's taking the mic stand away."],
    ["She's doing her levels this year.", "She's doing the final school exams this year."],
    ["The Binmen come on Tuesdays.", "The bin men come on Tuesdays."],
    ["Can I have a lie in tomorrow?", "Can I sleep late tomorrow?"],
    ["He told a lie in court.", "He told a lie in court."],
    ["Not much, you", "not much, and you?"],
    ["Crykey, look at the time.", "wow, look at the time."],
  ]) assert.equal(plainEnglish(said), plain);
});

test('Aragonese places and food, as an English listener writes them, are put right', () => {
  for (const [heard, meant] of [
    ['We are going to Zaragoza for the Pillar festival.', 'We are going to Zaragoza for the Pilar festival.'],
    ['Ask Aunt Pillar if she wants coffee.', 'Ask Aunt Pilar if she wants coffee.'],
    ["Let's go to Hughesker this weekend.", "Let's go to Huesca this weekend."],
    ['We are staying in Jaka for a week.', 'We are staying in Jaca for a week.'],
    ['The Sierzo is blowing again.', 'The cierzo is blowing again.'],
    ['I bought some peaches from Colanda.', 'I bought some peaches from Calanda.'],
    ['Have you been to Albarasin?', 'Have you been to Albarracin?'],
    ['The kids loved the Kabezudos.', 'The kids loved the cabezudos.'],
    ['Shall we have some tarpers?', 'Shall we have some tapas?'],
    ['Have you tried the turn asco?', 'Have you tried the ternasco?'],
    ['The pie alla was amazing.', 'The paella was amazing.'],
    ["I'll meet you at the Court Ingles.", "I'll meet you at the Corte Ingles."],
  ]) assert.equal(aragonWords(heard), meant);
});

test('ordinary names and words are not taken for Aragonese ones', () => {
  for (const name of ['Pamela', 'Paula', 'Jack', 'Hughes', 'Peter', 'Tara', 'Monday', 'Tesco', 'Oscar', 'Caspar', 'Teresa', 'Madrid', 'Pillar'])
    assert.equal(aragonWords(`I saw ${name} today.`), name === 'Pillar' ? 'I saw Pilar today.' : `I saw ${name} today.`);
  for (const s of ['Pillars hold up the roof.', 'He is a pillar of the community.', 'Jack and Jill went up the hill.'])
    assert.equal(aragonWords(s), s);
});

test('heavy rain, in every tense', () => {
  for (const [said, plain] of [
    ["Fingers crossed it doesn't chuck it down in Jaka.", "let's hope that it doesn't rain very hard in Jaca."],
    ["It's chucking it down.", "It's raining very hard."],
    ["It's going to pour it down later.", "It's going to rain very hard later."],
    ["It always chucks it down in April.", "it always rains very hard in April."],
    ["Don't pour it down the sink.", "Don't pour it down the sink."],
  ]) assert.equal(plainEnglish(said), plain);
});

test('family phrases: at home from morning to night', () => {
  for (const [said, plain] of [
    ["I've been stuck in traffic for ages.", "I've been in a traffic jam for a long time."],
    ["Rise and shine!", "time to get up!"],
    ["I didn't sleep a wink.", "I didn't sleep at all."],
    ["How do you take your tea?", "how do you want your tea?"],
    ["Do you want a refill?", "do you want some more?"],
    ["Can I have a lie-in tomorrow?", "Can I sleep late tomorrow?"],
    ["What's on tonight?", "what's on TV tonight?"],
    ["Shall we get a film on?", "Shall we put a film on?"],
    ["Shut the door, you're letting the heat out.", "Shut the door, the heat is escaping."],
    ["I'm parched.", "I'm really thirsty."],
    ["Come and get it!", "food is ready, come and eat!"],
    ["Were you born in a barn?", "close the door behind you!"],
  ]) assert.equal(plainEnglish(said), plain);
});

test('names given to voices are written as the family wrote them', () => {
  try {
    assert.equal(aragonWords('Is Bagona coming for dinner?'), 'Is Bagona coming for dinner?');
    knowNames(['Begoña', 'Javi', 'x', 42, 'Tía Pilar']);
    assert.equal(aragonWords('Is Bagona coming for dinner?'), 'Is Begoña coming for dinner?');
    assert.equal(aragonWords('Bagona is coming.'), 'Bagona is coming.'); // a sentence's first word may be anything
    assert.equal(aragonWords('Ask Russell and the Army.'), 'Ask Russell and the Army.');
  } finally {
    knowNames([]);
  }
});

test('family phrases: video calls with grandparents and family get-togethers', () => {
  for (const [said, plain] of [
    ["You're on mute.", "your microphone is off."],
    ["You've frozen.", "The video has frozen."],
    ["You keep breaking up.", "your voice keeps cutting out."],
    ["Hold the phone up a bit.", "lift the phone up a bit."],
    ["I'll ring you back.", "I'll call you back."],
    ["Have you had your flu jab?", "Have you had your flu vaccine?"],
    ["Wrap up warm.", "Put warm clothes on."],
    ["I'll pop round tomorrow.", "I'll come over tomorrow."],
    ["I'll pop over the road.", "I'll go over the road."],
    ["You look well.", "you look healthy."],
    ["You look well in that dress.", "You look well in that dress."],
    ["She's as sharp as ever.", "She's as clever as ever."],
    ["He's still driving at ninety.", "He's still driving at ninety years old."],
    ["He's still driving at ninety miles an hour.", "He's still driving at ninety miles an hour."],
    ["We're having a do for her birthday.", "We're having a party for her birthday."],
    ["What do you do?", "What do you do?"],
    ["It'll be a full house.", "the house will be full."],
    ["Bring a plate.", "bring some food to share."],
    ["Everyone squeeze in.", "everyone get closer together."],
    ["Say cheese!", "smile!"],
    ["Love to everyone.", "hugs and kisses to everyone."],
  ]) assert.equal(plainEnglish(said), plain);
});

test('school and teenagers (and "a level" is not always the exam)', () => {
  for (const [said, plain] of [
    ["I'm going up a level.", "I'm going up a level."],
    ["It's a level playing field.", "It's a level playing field."],
    ["She's doing her A levels this year.", "She's doing her final school exams this year."],
    ["My A-levels start in May.", "My final school exams start in May."],
    ["He got an A level in maths.", "He got a final school exam in maths."],
    ["I failed my driving test.", "I didn't pass my driving test."],
    ["She passed with flying colours.", "She passed with very good marks."],
    ["We've got a supply teacher today.", "We've got a substitute teacher today."],
    ["It's parents' evening on Wednesday.", "It's the parents' meeting at school on Wednesday."],
    ["He scored a hat-trick.", "He scored three goals."],
    ["I'm levelling up.", "I'm going up a level."],
    ["Everyone else is allowed.", "everyone else's parents let them."],
    ["You're so embarrassing.", "you make me so embarrassed."],
    ["I'm going into town with my friends.", "I'm going into the centre with my friends."],
    ["Who did you play with at break?", "Who did you play with at recess?"],
    ["I need a break.", "I need a break."],
    ["Stand up for yourself.", "defend yourself."],
  ]) assert.equal(plainEnglish(said), plain);
});

// Everyday uses of words that the phrase rules look for: these must keep their meaning.
test('words from phrase rules, used in their ordinary sense', () => {
  for (const [said, plain] of [
    ["Check the line is level before you drill.", "Check the line is level before you drill."],
    ["The post office closes at five.", "The post office closes at five."],
    ["Please post this letter for me.", "Please post this letter for me."],
    ["I saw a post about it online.", "I saw a post about it online."],
    ["He's sick of waiting.", "He's tired of waiting."],
    ["The phone line is busy.", "The phone line is busy."],
    ["She has a plaster cast on her leg.", "She has a plaster cast on her leg."],
    ["The washing machine is broken.", "The washing machine is broken."],
    ["Hang the picture on the line we drew.", "Hang the picture on the line we drew."],
    ["I keep a diary of my dreams.", "I keep a diary of my dreams."],
    ["The kettle is broken.", "The kettle is broken."],
    ["The lounge chair is comfy.", "The lounge chair is comfy."],
    ["He's carrying a torch for her.", "He's still in love with her."],
    ["They waited in the hotel lounge.", "They waited in the hotel lounge."],
    ["The heat is unbearable today.", "The heat is unbearable today."],
    ["She's killing it at work.", "She's doing very well at work."],
    ["That joke killed me.", "That joke killed me."],
    ["Cross your fingers behind your back.", "Cross your fingers behind your back."],
    ["Is it going to rain?", "Is it going to rain?"],
    ["It rained all day.", "It rained all day."],
    ["He poured the milk down the drain.", "He poured the milk down the drain."],
    ["Keep the change.", "Keep the change."],
    ["Help yourself.", "Help yourself."],
    ["He went down the stairs.", "He went down the stairs."],
    ["They went to the beach.", "They went to the beach."],
    ["She goes to school by bus.", "She goes to school by bus."],
    ["He goes, \"No way!\"", "He says, \"No way!\""],
    ["At the end of the road, turn left.", "At the end of the road, turn left."],
    ["I'm tired at the end of the week.", "I'm tired at the end of the week."],
    ["My cup of tea is cold.", "My cup of tea is cold."],
    ["She's having a baby.", "She's having a baby."],
    ["I'm having my hair cut.", "I'm having my hair cut."],
    ["He's having his lunch.", "He's having his lunch."],
    ["She can't hear you.", "She can't hear you."],
    ["Speak up for your sister.", "Speak up for your sister."],
    ["Get back in the car.", "Get back in the car."],
    ["I need to get back home.", "I need to get back home."],
    ["I'm down by the river.", "I'm down by the river."],
    ["I feel down today.", "I feel down today."],
    ["The bus was packed with people.", "The bus was packed with people."],
    ["We packed our bags.", "We packed our bags."],
    ["I tucked him into bed.", "I tucked him into bed."],
    ["She's driving a new car.", "She's driving a new car."],
    ["Turn the volume down.", "Turn the volume down."],
    ["The sun is shining.", "The sun is shining."],
    ["He's on the team.", "He's on the team."],
    ["I'm on the train.", "I'm on the train."],
    ["The dog is on the sofa.", "The dog is on the sofa."],
    ["Put it on the table.", "Put it on the table."],
    ["We had a great time.", "We had a great time."],
    ["I had a bath.", "I had a bath."],
    ["They had dinner at eight.", "They had dinner at eight."],
    ["It's gone cold.", "It's gone cold."],
    ["The milk has gone off.", "The milk has gone off."],
    ["She's gone to work.", "She's gone to work."],
    ["It's gone well.", "It's gone well."],
    ["Give it to me.", "Give it to me."],
    ["I'll give it a try.", "I'll give it a try."],
    ["The match is on Saturday.", "The match is on Saturday."],
    ["Light the match carefully.", "Light the match carefully."],
    ["He made a promise.", "He made a promise."],
    ["We're going to Spain in May.", "We're going to Spain in May."],
    ["May I come in?", "May I come in?"],
    ["You may be right.", "You may be right."],
    ["I'll ring the bell.", "I'll ring the bell."],
    ["She wears a ring.", "She wears a ring."],
    ["That's out of the question.", "That's out of the question."],
    ["It's a bit much to ask.", "It's too much to ask."],
    ["Do you want to come?", "Do you want to come?"],
    ["He's a pain.", "He's a pain."],
    ["I've got a cold.", "I've got a cold."],
    ["He caught a cold.", "He caught a cold."],
    ["Can you see the sea?", "Can you see the sea?"],
    ["I'm on the phone.", "I'm on the phone."],
    ["She's on a diet.", "She's on a diet."],
    ["Let's go to the park.", "Let's go to the park."],
    ["Who's that girl?", "Who's that girl?"],
    ["He's a good boy.", "He's a good boy."],
    ["Are we nearly there?", "Are we nearly there?"],
    ["The shop shuts early on Sundays.", "The shop shuts early on Sundays."],
  ]) assert.equal(plainEnglish(said), plain);
});

test("Nan's and the Pilar festival", () => {
  assert.match(plainEnglish("We're popping round to Nan's for tea."), /Grandma's house/);
  assert.match(plainEnglish("Nan's car is red."), /Nan's car/);
  assert.match(plainEnglish('My nan makes the best cakes.'), /My grandma/);
  assert.match(plainEnglish('Shall we go to Zaragoza for the fiestas del Pilar?'), /the Pilar festival/);
});

test('more home phrases from a British family', () => {
  assert.match(plainEnglish('The kids are running riot upstairs.'), /going wild/);
  assert.match(plainEnglish("That's a bit of a cheek."), /a bit rude/i);
  assert.match(plainEnglish("I'm off to bed, night night."), /good night/);
  assert.match(plainEnglish('Cheers for dinner, it was gorgeous.'), /delicious/);
  assert.match(plainEnglish('She looked gorgeous at the wedding.'), /gorgeous/);
  assert.match(plainEnglish("I couldn't eat another thing."), /can't eat anything else/);
  assert.match(plainEnglish('The cheek of it!'), /cheek of it/);
});

test('a family visit', () => {
  assert.match(plainEnglish("It's really kind of you to put us up."), /let us stay/);
  assert.match(plainEnglish('Put your hand up if you want cake.'), /Put your hand up/);
  assert.match(plainEnglish('I could murder a coffee.'), /would love a coffee/);
  assert.match(plainEnglish("I'll wash up, you sit down."), /do the dishes/);
  assert.match(plainEnglish("The weather's been glorious."), /wonderful/);
});

test('a phone chat', () => {
  assert.match(plainEnglish('Are you coming to ours for Sunday lunch?'), /to our house/);
  assert.match(plainEnglish('Give him a bell.'), /call him/i);
  assert.match(plainEnglish('Bless him.'), /poor thing/i);
  assert.doesNotMatch(plainEnglish('Bless you!'), /poor thing/i);
  assert.match(plainEnglish("She's ever so bright."), /very clever/);
  assert.match(plainEnglish('The light is too bright.'), /too bright/);
  assert.match(plainEnglish('Half twelve-ish?'), /around half past twelve/i);
  assert.match(plainEnglish('What time shall we come round?'), /come over/);
});

test('Christmas at home', () => {
  assert.match(plainEnglish('Who wants a mince pie?'), /small Christmas fruit pie/);
  assert.match(plainEnglish('The sprouts are a bit overdone.'), /the Brussels sprouts are a bit too cooked/i);
  assert.match(plainEnglish('I love Brussels sprouts.'), /I love Brussels sprouts/);
  assert.match(plainEnglish('Father Christmas only comes if you are asleep.'), /Santa Claus/);
  assert.match(plainEnglish("We should book a table for New Year's Eve."), /the last night of the year/);
  assert.match(plainEnglish('Boxing Day we are going to see the in-laws.'), /December 26th/);
});

test('English times said the British way', () => {
  assert.match(plainEnglish("It's twenty to five."), /4:40/);
  assert.match(plainEnglish('Meet at ten to twelve.'), /11:50/);
  assert.match(plainEnglish('From ten to twelve we are busy.'), /ten to twelve/);
  assert.match(plainEnglish('We need ten to twelve people.'), /ten to twelve people/);

});

test('a story told at the table', () => {
  assert.match(plainEnglish('She tells us her lads moved to Madrid.'), /her son has moved/);
  assert.match(plainEnglish('He was hopeless at Spanish.'), /very bad at Spanish/);
  assert.match(plainEnglish('Come for Sunday dinner.'), /Sunday lunch/);
});

test('how British teenagers talk', () => {
  assert.match(plainEnglish("He's proper fit."), /very attractive/);
  assert.match(plainEnglish("She's fit and healthy."), /fit and healthy/);
  assert.match(plainEnglish("It's not that deep."), /not that serious/);
  assert.match(plainEnglish("She's always banging on about it."), /always talking about it/);
  assert.match(plainEnglish('We were chilling at mine.'), /at my house/);
});

test('phone numbers, cold and flats', () => {
  assert.match(plainEnglish('My number is O seven seven double four one two three'), /zero seven seven four four one two three/);
  assert.match(plainEnglish('Oh two weeks ago.'), /^Oh two weeks ago/);
  assert.match(plainEnglish('Oh one more thing.'), /^Oh one more thing/);
  assert.match(plainEnglish("It's minus two outside."), /two degrees below zero/);
  assert.match(plainEnglish('We live on the second floor, flat B.'), /door B/);
});

test('at a British café', () => {
  assert.match(plainEnglish('Just a flat white, please.'), /a coffee with milk/);
  assert.match(plainEnglish('A tea and a bacon sarnie.'), /bacon sandwich/);
  assert.match(plainEnglish('Have you seen our Sharon lately?'), /seen Sharon lately/);
  assert.match(plainEnglish('Where did they have the do?'), /have the party/);
  assert.equal(plainEnglish('What do you do?'), 'What do you do?');
  assert.match(plainEnglish('No, you got the last one.'), /you paid last time/);
  assert.match(plainEnglish('Go on then, ta very much.'), /Okay then, thanks very much/);
  assert.equal(plainEnglish('Take a seat.'), 'Take a seat.');
});

test('a phone call to mum', () => {
  assert.match(plainEnglish("We'll be late, we've got a match."), /a football match/);
  assert.match(plainEnglish("How did it go at the doctor's?"), /at the doctor\?/);
  assert.match(plainEnglish('See you Sunday, lots of love.'), /big kiss/);
});

test('school and children', () => {
  assert.match(plainEnglish("Who's doing the school run tomorrow?"), /taking the kids to school/);
  assert.match(plainEnglish("He's got a nasty cough, I'm keeping him off school."), /a bad cough.*keeping him at home today/);
  assert.match(plainEnglish('They are doing a nativity play.'), /a Christmas play/);
  assert.match(plainEnglish("He's been a little monkey all day."), /very naughty/);
});

test('more listener spellings', () => {
  assert.equal(plainEnglish('Fancy a cocker.'), plainEnglish('Fancy a cuppa.'));
  assert.equal(plainEnglish('Wear skinned until pay day.'), plainEnglish("We're skint until pay day."));
  assert.equal(plainEnglish("She's gone to bed in a half."), plainEnglish("She's gone to bed in a huff."));
  assert.equal(plainEnglish('Cut it in a half.'), 'Cut it in a half.');
});

test('listener spellings in louder noise', () => {
  assert.equal(plainEnglish('Fancy a kucker.'), plainEnglish('Fancy a cuppa.'));
  assert.equal(plainEnglish("I'm absolutely nackered."), plainEnglish("I'm absolutely knackered."));
  assert.equal(plainEnglish('The tell is on the blink again.'), plainEnglish("The telly is on the blink again."));
  assert.match(plainEnglish('Tell is a name.'), /^Tell is/);
});

test('health', () => {
  assert.equal(plainEnglish('Grandad got discharged this morning.'), 'Grandad left hospital this morning.');
  assert.match(plainEnglish("She's in A&E."), /in the emergency room/);
  assert.match(plainEnglish('I went over on my ankle.'), /twisted my ankle/);
  assert.match(plainEnglish("Nan's feeling a bit under the weather."), /^Grandma's feeling a bit ill/);
  assert.match(plainEnglish("I've been bunged up all week."), /had a blocked-up nose/);
  assert.match(plainEnglish('Book an appointment at the surgery.'), /at the health centre/);
});

test('shopping', () => {
  assert.match(plainEnglish("It's buy one get one free on the crisps."), /^It's two for one/);
  assert.match(plainEnglish("Don't forget your bag for life."), /your reusable bag/);
  assert.match(plainEnglish("They've put the price of butter up again."), /raised the price of butter again/);
  assert.match(plainEnglish('I did a big shop on Saturday.'), /bought lots of food at the supermarket/);
  assert.match(plainEnglish('It came to forty quid in the end.'), /^It cost/);
  assert.equal(plainEnglish('It came to me last night.'), 'It came to me last night.');
  assert.match(plainEnglish("They'd sold out of eggs."), /They had no eggs left/);
  assert.match(plainEnglish('I went over on my uncle.'), /twisted my ankle/);
  assert.match(plainEnglish("She's in A and D."), /emergency room/);
});

test('holidays', () => {
  assert.match(plainEnglish('The cases are way over the weight limit.'), /The suitcases are well over/);
  assert.match(plainEnglish("We're going self-catering this year."), /renting an apartment/);
  assert.match(plainEnglish('We got upgraded.'), /They gave us a free upgrade/);
  assert.match(plainEnglish('The kids were good as gold.'), /behaved very well/);
  assert.match(plainEnglish("I'm still on holiday mode."), /I still feel like I'm on holiday/);
  assert.match(plainEnglish("It's by one get one free."), /two for one/);
  assert.equal(plainEnglish('The police solved the cases quickly.'), 'The police solved the cases quickly.');
});

test('holiday mishearings', () => {
  assert.match(plainEnglish('The cases are way over the wait limit.'), /suitcases are well over the weight limit/);
  assert.match(plainEnglish("We're going self catering this year."), /renting an apartment/);
  assert.equal(plainEnglish('The hotel was Scoton.'), plainEnglish('The hotel was spot on.'));
});

test('British weather', () => {
  assert.match(plainEnglish("It's absolutely baltic today."), /very cold/);
  assert.match(plainEnglish("It's a bit close today, isn't it?"), /a bit humid today/);
  assert.match(plainEnglish("There's a nip in the air this morning."), /^It's a bit chilly/);
  assert.match(plainEnglish("Wrap up warm, it's freezing."), /it's very cold/);
  assert.match(plainEnglish("It's turned out nice again."), /The weather is nice again/);
  assert.equal(plainEnglish('The shop is close to home.'), 'The shop is close to home.');
});

test('school, part two', () => {
  assert.match(plainEnglish('Can you sign my permission slip for the trip?'), /the authorisation for the school trip/);
  assert.match(plainEnglish('The boy I sit next to won\'t stop talking.'), /^The boy who sits next to me/);
  assert.match(plainEnglish('We had PE today.'), /physical education/);
  assert.match(plainEnglish('I got a detention for talking.'), /punished for talking/);
});

test('dinner table', () => {
  assert.match(plainEnglish("What's for tea tonight?"), /What's for dinner/);
  assert.match(plainEnglish('I fancy a fry-up.'), /a full English breakfast/);
  assert.match(plainEnglish("Careful, it's piping hot."), /very hot/);
  assert.match(plainEnglish("We're just having a picky tea tonight."), /some snacks for dinner/);
  assert.match(plainEnglish("We had pay today and I'm shattered."), /had physical education today/);
  assert.equal(plainEnglish('We had pay rises today.'), 'We had pay rises today.');
});

test('phone and video calls', () => {
  assert.match(plainEnglish("My phone's about to die."), /^My battery's about to run out/);
  assert.match(plainEnglish('Did you see what I put in the family group chat?'), /family WhatsApp group/);
  assert.match(plainEnglish("Nan can't work out how to do a video call."), /^Grandma doesn't know how to/);
  assert.match(plainEnglish("I can't work out how to do it."), /^I don't know how to/);
  assert.match(plainEnglish('Speak at the weekend, lots of love.'), /^We'll speak at the weekend/);
});

test('celebrations', () => {
  assert.match(plainEnglish("Here's to Nan and Grandad."), /to Grandma and Grandad/);
  assert.match(plainEnglish("I love it, you shouldn't have."), /you shouldn't have gone to the trouble/);
  assert.equal(plainEnglish("You shouldn't have said that."), "You shouldn't have said that.");
  assert.match(plainEnglish('The party went on till the early hours.'), /until very late at night/);
});

test('work and money', () => {
  assert.match(plainEnglish("Money's a bit tight this month."), /^We're short of money/);
  assert.match(plainEnglish('The mortgage goes out on the fifth.'), /is paid on the 5th/);
  assert.equal(plainEnglish('We live on the fifth floor.'), 'We live on the fifth floor.');
  assert.match(plainEnglish("I'm off sick with my back."), /on sick leave because of my back/);
  assert.match(plainEnglish('The electric bill has gone through the roof.'), /electricity bill has gone up a lot/);
});

test('home repairs', () => {
  assert.match(plainEnglish('We need to get a plumber out.'), /call a plumber/);
  assert.match(plainEnglish("The shed's a tip."), /shed is a mess/);
  assert.match(plainEnglish('Can you put the bins out tonight?'), /take the rubbish out/);
  assert.match(plainEnglish('We need a new fuse, the lights have gone.'), /the electricity has gone off/);
});

test('football', () => {
  assert.match(plainEnglish('We scraped a win in injury time.'), /only just won in the last minute/);
  assert.match(plainEnglish('He was miles offside.'), /clearly offside/);
  assert.match(plainEnglish('The keeper had a shocker.'), /The goalkeeper played terribly/);
  assert.match(plainEnglish('Two of their lads got sent off.'), /of their players got shown a red card/);
  assert.match(plainEnglish('My lads moved out.'), /son has moved/);
  assert.match(plainEnglish("Stick the footy on, it's about to start."), /^Put the football on the telly/);
});

test('bedtime', () => {
  assert.match(plainEnglish("Come on, bedtime, it's school tomorrow."), /there's school tomorrow/);
  assert.match(plainEnglish('Leave the landing light on.'), /hallway light/);
  assert.match(plainEnglish('Give us a cuddle and off to sleep.'), /^Give me a cuddle/);
  assert.match(plainEnglish("Don't forget to have a wee before bed."), /go to the toilet/);
  assert.match(plainEnglish('Can I sleep with my teddy?'), /my teddy bear/);
});

test('sweet dreams misheard', () => {
  assert.equal(plainEnglish('Sweed dreams.'), 'Sweet dreams.');
});
