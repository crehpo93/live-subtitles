// first: the phrases the slang rules were written against.
// fresh: different phrasing, written afterwards, to see how well the rules carry over.
// literal: ordinary sentences containing the same words, which must NOT be rewritten.
export const first = [
  "what's up how you been", 'not much just chilling at home', "I'm beat I need to crash", 'that party was lit last night',
  "no way you're kidding me", 'he totally ghosted her', "I'm gonna grab a bite you wanna come", "that's sick where'd you get it",
  "she's always throwing shade at me", 'my bad I spaced out', "he's broke right now", 'hang on a sec',
  "let's bounce this place is dead", "I'm down whenever you are", 'you nailed it', 'that cost me fifty bucks',
  "it's no big deal don't sweat it", 'I ran into your cousin at the store', "she's pulling your leg", "he's pretty laid back",
  "I can't stand him he's so full of himself", 'give me a break', "that's a rip off", 'we should hang out sometime',
  "he got fired so he's freaking out", 'the kids are driving me nuts', 'I kinda feel like pizza tonight', "y'all ready or what",
  "no cap that's the best burger ever", "he's got my back", 'it slipped my mind sorry', "I'm fed up with this job",
  'what are you up to this weekend', 'um so like I was gonna call you but you know I got caught up', 'she hit me up yesterday',
  "I'm stuffed I can't eat another bite",
];
export const fresh = [
  'hit me up when you get home', 'dude that concert was fire', "I'm wiped out from work today", 'she bailed on us again',
  'he lowkey likes you', 'that guy is so sketchy', "don't be salty about it", 'I gotta run talk to you later',
  "she's killing it at her new job", 'can you spot me twenty bucks', "I'm gonna hit the sack", "he's a couch potato",
  "that movie was a total letdown", "it's raining cats and dogs", "I'm so hyped for tonight", 'she flipped out when she heard',
  "we're just messing with you", "what's the deal with your brother", 'I bombed the test', "he's on my case all the time",
  "let's call it a day", 'I could eat a horse', "she's a piece of work", 'quit bugging me', "you're on fire today",
  "he's got a crush on my sister", 'lemme know if you need a hand', "I ain't got time for this", 'that outfit is fire',
  'I was this close to losing it',
];
export const literal = [
  "he's sick with the flu", 'the car crashed into a tree', 'she hit me with the ball', 'the battery is dead',
  "I'm down the street", 'we beat the other team', 'the fire is out', 'he went to the bank and broke a glass',
  'you can say what you want to eat', 'she throws the ball', 'I like him a lot', 'what kind of cake is it',
  "he's feeling down today", 'do you want to come with us', 'tell me when you want to go', 'my dog is sick',
];

// Were unseen when first measured (about 11 of 24 wrong). Rules now cover most of
// them, so write new phrases to measure unseen slang again.
export const unseen = [
  "he's such a tool", "I'm swamped at work", 'that really hits different', 'she left me on read',
  'stop being so dramatic', 'we totally crushed it', "he's loaded", 'I got ripped off at the garage',
  "don't chicken out now", "it's a no brainer", "she's got a lot on her plate", "I'll swing by later",
  "they're always at each other's throats", "I'm not feeling it today", 'what a drag', 'he sold me out',
  "that's messed up", "we're good to go", 'keep me posted', "I'm gonna pass on that",
  "you're killing me", 'it totally went over my head', "he's a real catch", 'grab me a cold one',
];