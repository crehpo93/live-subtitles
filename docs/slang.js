// Rewrites spoken English into plain English before the on-device translator
// sees it. That model learned from written text and takes slang literally
// ("she hit me up" became "she hit me"). Order matters: phrases first, then words.
//
// To add one: [/what people say/gi, 'plain English'].
// Only list phrases whose slang meaning is the likely one in conversation.

const BE = "(?:is|was|are|were|am|'s|'re|'m)";

// Words people repeat while they think. Not "that", "had", "it" or "you", which can
// properly come twice, nor "very", "no" or "so", which are repeated on purpose.
const REPEATED = "i|the|a|an|and|is|it's|we|he|she|they|to|of|for|but|if|what|that's|there's|i'm|we're|my|your|his|her|our|this|was|are|or|with|can|then|at|as";
const KNOWN = "what|how|that|who|where|why|when|if|whether|which|him|her|them|it|the|my|your|his|our|their|me|us|about|this|these|anything|everything|nothing|something|each|any|a|better|more|of";

const RULES = [
  // Fillers
  [/\b(?:um+|uh+|erm*|uhm+|hmm+)\b,?\s*/gi, ''],
  [/\b(so|and|but|was|is|it's|i'm|he's|she's),? like,? (?=i\b|i'm|he\b|she\b|we\b|they\b|you\b|really|so\b)/gi, '$1 '],
  [/\bjust so you know\b/gi, 'just to let you know'],
  [/\b(but|and|so|like),? you know,? (?=i\b|he\b|she\b|we\b|they\b|it\b)/gi, '$1 '],

  // Stumbles: "I I think", "it's it's good", "I was I was going"
  [new RegExp(`\\b(${REPEATED})(?:,? \\1\\b)+(?!')`, 'gi'), '$1'],
  [/\b((?:i|he|she|we|they|it|there) (?:was|is|am|are|were|have|had|would|will|can|could|think|thought|don't|didn't|just|want|need))(?:,? \1\b)+/gi, '$1'],
  [/\b(like)(?:,? like\b)+/gi, '$1'],
  [/\b(?:i|i'm|i'll|i've|i'd),? (?=i'(?:m|ll|ve|d)\b)/gi, ''],
  [/(^|\b(?:and|but|so|because|if|which|when|then) )(you|it),? \2\b/gi, '$1$2'],
  [/\bT\. ?V\.(?= ?[a-z]|$)/g, 'TV'],
  // "you know" and "I mean" when they only fill a gap
  [new RegExp(`(^|, |\\b(?:and|but|so|or|of|like|just|about|is|was|it's|that's|because|well|yeah) )you know\\b(?! (?:${KNOWN})\\b|\\?),? ?`, 'gi'), '$1'],
  [/(^|\b(?:and|but|so|because|well|yeah),? )i mean\b(?! (?:it|that|this|the|what|you|him|her|them|business|well|no)\b(?!'))(?=[ ,]),? ?/gi, '$1'],
  [/\b(?:it's|that's|is|was) (?:kind|sort) of (?=$|[.!?])/gi, ''],
  [/\b(but|and|so|or|then),? like,? (?=(?:if|when|because|there|there's|it's|that's|we're|they're|you're|you can)\b)/gi, '$1 '],

  // Getting in touch, meeting, leaving
  [/\bhit(s|ting)? (me|him|her|us|them|you) up\b/gi, (_, s, who) => `${s === 'ting' ? 'contacting' : s ? 'contacts' : 'contact'} ${who}`],
  [/\b(he|she|they|we|somebody|someone|who) contact (?=(?:me|him|her|us|them|you)\b)/gi, '$1 contacted '],
  [/\bghosted\b/gi, 'stopped answering'],
  [/\bghosting\b/gi, 'ignoring'],
  [/\blet's (?:bounce|dip|roll out|head out|hit the road|get out of here)\b/gi, "let's leave¶"],
  [/\b(gotta|got to|have to|need to|gonna|going to|about to|wanna|want to) (?:bounce|dip|head out|hit the road)\b/gi, '$1 leave'],
  [/\b(?:this|the|that) place is dead\b/gi, 'this place is boring'],
  [/\bpull up to\b/gi, 'come to'],
  [/\bsee ya\b/gi, 'see you'],
  [/\bcatch you later\b/gi, 'see you later'],

  // Agreement and reaction
  [/\bno cap\b,?/gi, 'seriously,'],
  [/\b(?:that's|that is) cap\b/gi, "that's a lie"],
  [/\bfor real(?: for real)?\b/gi, 'seriously'],
  [/\bi(?:'m| am) (?:so |totally |definitely )?down for (?:that|it|this)\b/gi, 'count me in'],
  [/\bi'm down\b(?! (?:the|here|there|on|in|at|by|with the))/gi, "I'm willing"],
  [/\b(are|'re) you down\b(?= (?:to|for)|$)/gi, '$1 you interested'],
  [/\bi feel you\b/gi, 'I understand you'],
  [/\bmy bad\b/gi, 'sorry, my mistake¶'],
  [/\bno way,? (you're kidding|are you kidding|you're joking)/gi, "I can't believe it, $1"],
  [/\bsay less\b/gi, 'understood'],
  [/\b(?:bet)\b(?=$)/gi, (m, at, all) => (all.trim().length === 3 ? 'okay' : m)],
  [/\byou bet\b(?=$|[.!])/gi, 'of course'],
  [/\bit is what it is\b/gi, 'nothing can be done about it'],
  [/\bi'm dead\b(?=$|[.!])/gi, 'that is very funny'],
  [/\bi can't even\b(?=$|[.!])/gi, "I can't believe it"],

  // Good and bad
  [new RegExp(`\\b(that|this|it|they|those|these|party|show|song|game|concert|car|shoes|place)( ?)(${BE}) (?:so |totally |pretty |really )?(?:sick|lit|dope|fire|wicked|rad|gnarly|epic)\\b`, 'gi'), '$1$2$3 amazing¶'],
  [/\b(?:a|some) (?:sick|dope|wicked) (?=\w)/gi, 'an amazing '],
  [/\bslaps\b(?! (?:me|him|her|you|them|us|the|his|my))/gi, 'is excellent'],
  [/\b(?:sucks|blows)\b(?=$|[.!]| that| when| so)/gi, 'is terrible'],
  [/\b(?:sketchy|sus|shady)\b/gi, 'suspicious'],
  [/\b(?:cringey?|cringy)\b/gi, 'embarrassing'],
  [/\bsalty\b(?= (?:about|because|with|that))/gi, 'resentful'],
  [/\bextra\b(?=$|[.!])/gi, 'over the top'],
  [/\bbougie\b/gi, 'pretentious'],
  [/\b(?:so )?(?:hyped|psyched|stoked|pumped)\b(?! up)/gi, 'very excited'],

  // How people feel
  [/\b(i'm|he's|she's|we're|they're|i am|you look|i was|you're) (?:so |totally |really |just )?(?:beat|wiped(?: out)?|bushed|pooped|dead tired|drained)\b/gi, '$1 exhausted¶'],
  [/\b(need to|gotta|got to|going to|gonna|wanna|want to) crash\b(?! (?:the|into|my|your|his|her|it|a\b))/gi, '$1 sleep'],
  [/\bcrash (?=(?:at|on) (?:your|my|his|her|their|the couch))/gi, 'sleep '],
  [/\b(i'm|we're|i am|he's|she's) (?:so |totally )?stuffed\b/gi, '$1 full¶'],
  [/\bspaced out\b/gi, 'got distracted'],
  [/\b(?:hangry)\b/gi, 'irritable from hunger'],
  [/\b(?:bummed(?: out)?)\b/gi, 'sad'],
  [/\b(what|such) a bummer\b/gi, '$1 a pity'],
  [/\b(?:pissed off|pissed|ticked off)\b/gi, 'very angry'],
  [/\b(?:freaking|flipping|tripping|losing it) out\b|\btrippin'?g?\b(?! over)/gi, 'panicking'],
  [/\bfreak(ed|s)? out\b/gi, (_, end) => (end === 'ed' ? 'panicked' : end === 's' ? 'panics' : 'panic')],
  [/\b(i'm|he's|she's|they're|we're) (?:so )?(?:hammered|wasted|plastered)\b/gi, '$1 very drunk'],
  [/\bhungover\b/gi, 'suffering from a hangover'],
  [/\b(?:a bit |a little )?under the weather\b/gi, 'a bit ill'],
  [/\b(?:chillin'?|chilling)\b/gi, 'relaxing'],
  [/\bchill out\b/gi, 'calm down'],

  // About other people
  [/^(?:dude|bro|bruh),? (?=\w)/gi, ''],
  [/\b(throw|throws|throwing|threw) shade at\b/gi, (_, v) => ({ throw: 'insult', throws: 'insults', throwing: 'insulting', threw: 'insulted' })[v.toLowerCase()]],
  [/\b(?:full of himself)\b/gi, 'arrogant'],
  [/\b(?:full of herself)\b/gi, 'arrogant'],
  [/\b(has|have|had|'s got|'ve got|got) a crush on\b/gi, (_, v) => (/had/i.test(v) ? 'liked' : /has|'s/i.test(v) ? ' likes' : 'like')],
  [/\b(?:hooked up with)\b/gi, 'had a fling with'],
  [/\bdumped (?=me|him|her)/gi, 'broke up with '],
  [/\b(?:dude|bro|bruh)\b/gi, 'friend'],
  [/\b(?:rip|ripped|ripping) (me|him|her|us|them|you) off\b/gi, 'scammed $1'],
  [/\b(?:totally |completely |just )?(bailed|bail|bails|bailing) on (us|me|him|her|them|you)\b/gi, (m, v, who) => ({ bailed: 'stood', bail: 'stand', bails: 'stands', bailing: 'standing' })[v.toLowerCase()] + ' ' + who + ' up'],
  [/\b(?:bailed)\b(?! (?:out|on))/gi, 'left'],
  [/\bflaky\b/gi, 'unreliable'],

  // Everyday idioms
  [/\b(?:lowkey|low-key|low key) /gi, 'secretly '],
  [/\b(?:highkey|high-key) /gi, 'really '],
  [/\b(?:i )?(?:gotta|have to|got to) run,? (?=talk|see|catch|bye|i'll)/gi, 'I have to go. '],
  [/\btalk to you later\b/gi, "we'll talk later"],
  [/\b(is|are|'s|'re|'m|was|were|been) killing it\b/gi, '$1 doing very well'],
  [/\bkilled it\b/gi, 'did very well'],
  [/\bspot (me|him|her|us) (?=(?:a|\d|five|ten|twenty|thirty|forty|fifty|some)\b)/gi, 'lend $1 '],
  [/\bhit the (?:sack|hay)\b/gi, 'go to bed'],
  [/\ba couch potato\b/gi, 'a very lazy person'],
  [/\b(has|have|had|'s got|'ve got) a sweet tooth\b/gi, (_, v) => (/had/i.test(v) ? 'loved sweets' : /has|'s/i.test(v) ? 'loves sweets' : 'love sweets')],
  [/\braining cats and dogs\b/gi, 'raining very hard'],
  [/\b(?:bombed|flunked) (the|my|his|her|that|a) (test|exam|interview|final|quiz)\b/gi, 'failed $1 $2'],
  [/\b(?:aced) (the|my|his|her|that|a) (test|exam|interview|final|quiz)\b/gi, 'did very well on $1 $2'],
  [/\b(is|are|'s|'re|was|were|get|gets|always|been) on (my|his|her|our|your) case\b/gi, '$1 criticizing $2 every move'],
  [/\ba piece of work\b/gi, 'a difficult person'],
  [/\b(you're|he's|she's|they're|i'm|we're) on fire\b/gi, '$1 doing brilliantly'],
  [/\b(?:the|your|my|his|her|that|this) (outfit|dress|jacket|food|track|beat|burger|pizza|car|album|haircut|look) (is|was|'s) (?:so |straight )?(?:fire|lit|sick|dope)\b/gi, 'that $1 $2 amazing'],
  [/\b(?:losing|lose|lost) (?:it|my mind|my mind)\b(?=$|[.!,]| (?:with|when|at|because))/gi, (m) => (/losing/i.test(m) ? 'losing control' : /lost/i.test(m) ? 'lost control' : 'lose control')],
  [/\b(?:spill the (?:tea|beans))\b/gi, 'tell me the gossip'],
  [/\bcut (me|him|her|us) some slack\b/gi, 'be more patient with $1'],
  [/\b(?:a )?pain in the (?:neck|butt|ass)\b/gi, 'very annoying'],
  [/\bbit off more than (i|he|she|we|they|you) (?:can|could) chew\b/gi, 'took on too much'],
  [/\b(?:getting|got|get|gets|having|had) cold feet\b/gi, 'having doubts'],
  [/\bonce in a blue moon\b/gi, 'almost never'],
  [/\bcost(s)? an arm and a leg\b/gi, 'cost$1 a fortune'],
  [/\bbreak a leg\b/gi, 'good luck'],
  [/\b(?:pass|passed) out\b(?! (?:the|some|these|those|flyers))/gi, (m) => (/passed/i.test(m) ? 'fell asleep' : 'fall asleep')],
  [/\b(?:pulled|pull) an all-?nighter\b/gi, 'stayed up all night'],
  [/\bjinx(?:ed)? it\b/gi, 'bring bad luck'],
  [/\b(?:ditch|ditched) (me|him|her|us|them)\b/gi, 'abandoned $1'],
  [/\bblew (me|him|her|us|them) off\b/gi, 'ignored $1'],
  [/\b(?:bug|bugging|bugs) (me|him|her|us|them)\b/gi, (m, who) => (/bugging/i.test(m) ? `bothering ${who}` : /bugs/i.test(m) ? `bothers ${who}` : `bother ${who}`)],
  [/\b(?:get|got) (?:it|that) over with\b/gi, 'finish it soon'],
  [/\bsick of\b/gi, 'tired of'],
  [/\bsick and tired of\b/gi, 'very tired of'],
  [/\b(?:zonked|knackered)\b/gi, 'exhausted'],
  [/\bsuper (?=\w)/gi, 'very '],

  [/\b(he's|she's|you're|such) (?:such )?a tool\b/gi, '$1 a jerk'],
  [/\bsuch a jerk\b/gi, 'such an idiot'],
  [/\bhits different\b/gi, 'feels special'],
  [/\bleft (me|him|her|us|them) on read\b/gi, 'read the message and did not reply to $1'],
  [/\b(?:crushed it|nailed it)\b/gi, 'did it very well'],
  [/\b(he's|she's|they're) loaded\b(?=$|[.!])/gi, '$1 very rich'],
  [/\b(?:got|was|were|been) ripped off\b/gi, 'was scammed'],
  [/\ba no[- ]brainer\b/gi, 'an easy decision'],
  [/\ba lot on (my|your|his|her|our|their) plate\b/gi, 'a lot of things to do'],
  [/\b(?:at each other's throats)\b/gi, 'arguing'],
  [/\b(i'm|he's|she's) not feeling it\b/gi, '$1 not in the mood'],
  [/\b(sell|sold) (me|him|her|us|them) out\b/gi, (_, v, who) => `${v.toLowerCase() === 'sold' ? 'betrayed' : 'betray'} ${who}`],
  [/\bpass on (that|this|it)\b/gi, 'say no to $1'],
  [/\bwent (?:right |totally |completely )?over (my|his|her) head\b/gi, (_, w) => `was too complicated for ${{ my: 'me', his: 'him', her: 'her' }[w.toLowerCase()]}`],
  [/\b(?:grab|get) me a cold one\b/gi, 'bring me a cold beer'],
  [/\bgood to go\b/gi, 'ready'],

  // British and Irish everyday speech
  [/\bdead (?=(?:nice|good|easy|funny|cheap|posh|clever|kind|boring|quick|simple|lucky|proud|chuffed|pleased|happy|excited)\b)/gi, 'very '],
  [/\b(a bit|too|very|quite|rather|so) dear\b(?=$|[,.?!]| (?:for|isn't|these|now)\b)/gi, '$1 expensive'],
  [/\b(get|getting) cracking\b/gi, (_, v) => (/ting/i.test(v) ? 'getting started' : 'get started')],
  [/\b(get|got|getting) (?:hold of )?the wrong end of the stick\b/gi, 'misunderstood'],
  [/\bcuppa\b/gi, 'cup of tea'],
  [/\b(he|she)(?:'s| is) (?:just )?(?:about )?getting by\b/gi, '$1 is managing'],
  [/\b(i|we|they)(?:'m|'re| am| are) (?:just )?(?:about )?getting by\b/gi, "$1 can manage"],
  [/\bjumper(s?)\b(?! cable)/gi, 'sweater$1'],
  [/\b(?:you're|you are|the line is|the line's|the phone is|the phone's) breaking up\b(?! with)/gi, "I can't hear you well"],
  [/\b(?:the |this |my )?(?:line|phone|signal|call) keeps breaking up\b/gi, 'the call keeps cutting off'],
  [/\b(cut|cutting) down on\b/gi, (_, v) => (/ing/i.test(v) ? 'reducing' : 'reduce')],
  [/(^|[,.] )i'm easy\b(?=$|[,.!]| either)(?: either way)?/gi, "$1I don't mind"],
  [/\b(do|doing|did|does) the (?:washing[- ]up|dishes)\b/gi, (_, v) => `${{ do: 'wash', doing: 'washing', did: 'washed', does: 'washes' }[v.toLowerCase()]} the dishes`],
  [/\bthe washing[- ]up\b/gi, 'the dishes'],
  [/\b(having|have|had|has) a lie[- ]?in\b(?! (?:the|a|an|my|your|his|her|their|our|court|wait|bed)\b)/gi, (_, v) => ({ having: 'sleeping', have: 'sleep', had: 'slept', has: 'sleeps' })[v.toLowerCase()] + ' late'],
  [/\b(i|we)(?:'m|'re| am| are) not (?:really |that |too |bothered or )?fussed\b/gi, (_, who) => `${/^i$/i.test(who) ? 'I' : who} don't mind`],
  [/\b(get|getting|got) (?:a ?)?hold of (?=(?:me|you|him|her|us|them|someone|anyone|(?:the|my|your|his|her|our|their) (?:plumber|doctor|nurse|dentist|electrician|builder|landlord|police|bank|office|boss|mum|mom|dad|mother|father|brother|sister|son|daughter|wife|husband|friend|teacher|school))\b)/gi, (_, v) => (/ting/i.test(v) ? 'contacting ' : /got/i.test(v) ? 'contacted ' : 'contact ')],
  [/\b(careful|watch out|mind out|look out|don't touch (?:it|that)),? (it's|that's|the plate's|they're) (?:very |really |so )?hot\b/gi, (_, w, it) => `${w}, ${/they/i.test(it) ? 'they burn' : 'it burns'}`],
  [/\b(could|can|may) (we|i) (?:get|have) the (?:bill|check)\b/gi, 'could you bring $2 the bill'],
  [/\bcould you bring (we|i) the bill\b/gi, (_, who) => `could you bring ${/we/i.test(who) ? 'us' : 'me'} the bill`],
  [/\b(i|we|you|they)(?:'ve| have) (?:really |just )?had enough of\b/gi, (_, who) => `${/^i$/i.test(who) ? "I'm" : `${who} are`} fed up with`],
  [/\b(he|she)(?:'s| has) (?:really |just )?had enough of\b/gi, '$1 is fed up with'],
  [/\b(i|we|you|they|he|she) (?:(?:really|just) )?(?:can't|cannot|couldn't) be (?:bothered|arsed)(?: to)? (?=\w)/gi, "$1 don't feel like ¤"],
  [/\b(i|we|you|they|he|she) (?:(?:really|just) )?(?:can't|cannot|couldn't) be (?:bothered|arsed)\b/gi, "$1 don't feel like it"],
  [/\b(he|she) don't feel like/gi, "$1 doesn't feel like"],
  [/¤(\w+)/g, (_, verb) => doing(verb)],
  [/\b(it's|this is|this one's|that's|dinner's|lunch is|dinner is|(?:the )?(?:drinks|drink|coffee|dinner|lunch|food|next round|first round)(?: is| are|'s)) on me\b(?! (?:to|that)\b)/gi, "I'm paying"],
  [/\b(?:to die for)\b/gi, 'absolutely delicious'],
  [/\b(?:doing|does|did|do) my head in\b/gi, (m) => (/doing/i.test(m) ? 'driving me crazy' : /did/i.test(m) ? 'drove me crazy' : /does/i.test(m) ? 'drives me crazy' : 'drive me crazy')],
  [/\b(driv(?:e|es|ing)|drove) (me|him|her|us|them|you) (?:up the wall|round the bend|around the bend|bonkers|nuts|bananas)\b/gi, '$1 $2 crazy'],
  [/\b(?:'s|has|have|'ve|went) gone off (?=(?:me|him|her|them|it|the)\b)/gi, " doesn't like "],
  [/\b(i|we|they|you) doesn't like (me|him|her|them|it|the)\b/gi, "$1 don't like $2"],
  [/\bgutted\b(?! (?:the|a|fish))/gi, 'very disappointed'],
  [/\bover the moon\b/gi, 'very happy'],
  [/\bon the mend\b/gi, 'getting better'],
  // A visit: "I'll pop round tomorrow" (but "pop over the road" is just going).
  [/\b(pop|pops|popping|popped|nip|nips|nipping|nipped) (?:round|over)\b(?=\s*(?:[.!?,]|$|later|tomorrow|tonight|today|in a|for a|this|on|after|at|to see|and|sometime|soon))/gi, (m, v) => (/ing$/i.test(v) ? 'coming over' : /ed$/i.test(v) ? 'came over' : /s$/i.test(v) ? 'comes over' : 'come over')],
  [/\b(pop|pops|popping|popped|nip|nips|nipping|nipped) (?=(?:to|into|in to|out|over|round|down|back|up)\b)/gi, (_, v) => (/ing$/i.test(v) ? 'going ' : /ed$/i.test(v) ? 'went ' : /s$/i.test(v) ? 'goes ' : 'go ')],
  [/\b(are you|you're|you) having a laugh\b/gi, (_, v) => (/^are/i.test(v) ? 'are you joking' : "you're joking")],
  [/\b(i'm|he's|she's|we're|they're|i was|we were|i am) (?:a bit |totally |completely |really )?skint\b/gi, '$1 out of money'],
  [/\b(are|were|is|was) running (?:riot|wild|amok)\b/gi, '$1 going wild'],
  // how the listener mishears them
  [/\bhozer\b/gi, 'has a'],
  [/\b(round|over) to (my|your|our|his|her|their) (sister|brother|mum|dad|auntie|aunt|uncle|son|daughter)s\b(?= later| tonight| tomorrow| for| after| this|[.,!?]|$)/gi, "$1 to $2 $3's"],
  [/\b(?:that's|that is|it's|it is) (?:a bit of a|a right|such a|bit of a) cheek\b/gi, "that's a bit rude"],
  [/\b(?:what a|the) cheek\b(?! (?:of|bone|bones|and))/gi, 'how rude'],
  [/\bnight,? night\b/gi, 'good night'],
  [/\b(dinner|lunch|tea|meal|food|cake|breakfast|supper|paella|roast)\b([^.!?]*?)\b(it was|that was|it's|that's) (?:gorgeous|lush|beautiful|lovely|amazing)\b/gi, (m, food, between, was) => `${food}${between}${was} delicious`],
  [/\bwhat time are (we|you) meeting\b/gi, 'what time are $1 seeing'],
  [/\bi couldn't eat another (?:thing|bite|mouthful)\b/gi, "I can't eat anything else"],
  [/\bput (us|me|them|him|her|you) up\b(?= for| tonight| this| at|[.,!?]|$)/gi, 'let $1 stay'],
  [/\b(i|we) could (?:murder|kill for|do with) an? (coffee|tea|cuppa|beer|pint|drink|sandwich|curry|pizza|glass of \w+)\b/gi, (m, who, what) => `${who} would love a ${what === 'cuppa' ? 'cup of tea' : what}`],
  [/\b(weather(?:'s| is| has been|'s been| was)|it's been|it was|it's) (?:absolutely )?glorious\b/gi, '$1 wonderful'],
  [/\b(i'll|i will|let me|i can|we'll|i'm going to) wash up\b/gi, '$1 do the dishes'],
  [/\b(to|at|round|over|back to) (ours|yours|mine)\b(?= for| tonight| on| this| tomorrow| later| after| at|[.,!?]|$)/gi, (m, to, whose) => `${to} ${({ ours: 'our', yours: 'your', mine: 'my' })[whose.toLowerCase()]} house`],
  [/\b(loves?|likes?|make|makes|made|making|bring|brought|have|had|want|wants) (?:a |some )?trifle\b/gi, '$1 a dessert with fruit and cream'],
  [/\bgive (me|him|her|us|them) a (?:bell|buzz|tinkle)\b/gi, 'call $1'],
  [/(^|[.!?] +)bless (him|her|them)\b(?!,? (?:and|for))/gi, (m, gap) => `${gap}${gap ? 'Poor' : 'poor'} thing`],
  [/\b(that's|that is|it's|it is|how) (?:absolutely |just |really )?brilliant\b/gi, '$1 great'],
  [/\b(he|she|they)('s| is| are|'re) (?:ever so |really |so |very )?bright\b/gi, '$1$2 very clever'],
  [/\bcome round\b(?! the| a)/gi, 'come over'],
  [/\bhalf (one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(-?ish)?\b/gi, (m, hour, ish) => `${ish ? 'around ' : ''}half past ${hour}`],
  [/(^|[.!?] +)lovely(?=[,!.]| see| thanks)/gi, (m, gap) => `${gap}${gap ? 'Great' : 'great'}`],
  [/\bi'll let you go\b/gi, "I'll leave you now"],
  // "twenty to five" came out as "veinte a cinco": say it as the clock shows it
  [/\b(it's|it is|at|by|about|around|before|after|until|till) (five|ten|twenty|twenty-five|twenty five) to (one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b(?! (?:people|of|minutes|hours|years|days|kids|children|times))/gi, (m, before, mins, hour) => {
    const n = { five: 5, ten: 10, twenty: 20, 'twenty-five': 25, 'twenty five': 25 }[mins.toLowerCase()];
    const h = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'].indexOf(hour.toLowerCase()) + 1;
    return `${before} ${h === 1 ? 12 : h - 1}:${60 - n}`;
  }],
  [/\b(it's|it is|it was|it'll be) minus (one|two|three|four|five|six|seven|eight|nine|ten|\d+)(?: degrees)?\b/gi, '$1 $2 degrees below zero'],
  // phone numbers: "oh seven seven, double four" became "O siete, siete, doble cuatro"
  [/\b(?:oh|o)(?= (?:one|two|three|four|five|six|seven|eight|nine|oh|o|zero|double)(?:,? (?:one|two|three|four|five|six|seven|eight|nine|oh|o|zero|double))+\b)/gi, 'zero'],
  [/\b(number|mobile|phone)( number)? is (?:oh|o)\b/gi, '$1$2 is zero'],
  [/\bdouble (zero|oh|one|two|three|four|five|six|seven|eight|nine)\b/gi, (m, d) => { const n = /^oh$/i.test(d) ? 'zero' : d; return `${n} ${n}`; }],
  [/\b(?:flat|apartment) ([A-H])\b/g, 'door $1'],
  [/\b(?:of|two|three|some|both) their lads\b/gi, (m) => m.replace(/lads$/i, 'players')],
  [/\b(her|his|my|your|our|their) lads (moved|gone|got|been|left|started|finished|passed)\b/gi, '$1 son has $2'],
  [/\b(?:was|is|am|are|were|'s|'m|'re) (?:totally |absolutely |completely )?hopeless at\b/gi, (m) => m.replace(/(?:totally |absolutely |completely )?hopeless at/i, 'very bad at')],
  [/\bsunday dinner\b/gi, (m) => (m[0] === 'S' ? 'Sunday' : 'sunday') + ' lunch'],
  // how teenagers talk
  [/\b(he's|she's|he is|she is|they're|you're) (?:proper|well|dead|so|well) fit\b/gi, '$1 very attractive'],
  [/\b(it's|it is|that's|that is) not that deep\b/gi, "$1 not that serious"],
  [/\b(always |keeps |kept )?bang(?:ing|s)? on about\b/gi, (m, how) => (how ? how.trim() + ' ' : '') + (/keep/i.test(how || '') ? 'talking about' : 'talking about')],
  // at the café
  [/\b(?:a )?flat whites?\b/gi, 'a coffee with milk'],
  [/\b(bacon |cheese |ham |egg |sausage |chip |butty )?(?:sarnie|sarny|sarney|sauni|sarnies|butty)\b/gi, (m, what = '') => `${what}sandwich`],
  [/\b(the|a|their|our|your|his|her) do\b(?=[.,?!]|$)/gi, '$1 party'],
  [/\bposh\b/gi, 'fancy'],
  [/\byou (?:got|bought|paid for|did) the last (?:one|round|time)\b/gi, 'you paid last time'],
  [/\b(?:ta|tao|tah) (?=very much\b|muchly\b)/gi, 'thanks '],
  [/\bthanks muchly\b/gi, 'thanks very much'],
  [/(^|[.!?] )ta(?=[.!])/gi, '$1Thanks'],
  [/(^|[.!?] )go on then\b/gi, (m, gap) => `${gap}Okay then`],
  [/\b(?:our|me) (Sharon|Tracey|Tracy|Karen|Debbie|Kev|Kevin|Gary|Darren|Wayne|Dave|Steve|Paul|Mark|John|Pete|Mike|Sue|Jackie|Julie|Janet|Lisa|Michelle|Emma|Gemma|Kelly|Sophie|Lauren|Jack|Tom|Ben|Sam|Jamie|Danny|Chris|Kath|Pat|Mo|Nan)\b/g, '$1'],
  [/\b(we've got|we have|we've|I've got|I have|he's got|she's got|they've got|there's) a match\b(?! for| of)/gi, '$1 a football match'],
  [/\bat the (doctor|dentist|hairdresser|butcher|chemist|optician)'s\b/gi, 'at the $1'],
  [/\blots of love\b/gi, 'big kiss'],
  // as the listener spells them
  [/\bfancy a (?:cocker|copper|cupper|capper|kuppa|kucker|cucker)\b/gi, (m) => (m[0] === 'F' ? 'Fancy' : 'fancy') + ' a cup of tea'],
  [/\b(?:wear|we're|we are) skinned\b/gi, (m) => (m[0] === 'W' ? 'We' : 'we') + "'re out of money"],
  [/\b(bed|off|out|upstairs|home) in a (?:half|hough|hoff)\b/gi, '$1 in a huff'],
  [/\bn(?:a|e)ckered\b/gi, 'exhausted'],
  [/\bnativity playing\b/gi, 'nativity play'],
  [/\bthe tell (is|was|'s)\b/gi, (m, v) => (m[0] === 'T' ? 'The' : 'the') + ' telly ' + v],
  // health
  [/\b(?:a )?GP(?:'s)? appointment\b/g, "an appointment with the doctor"],
  [/\b(got|was|been|has been|have been|being) discharged\b/gi, (m, v) => (/^(got|was)$/i.test(v) ? 'left' : v.replace(/been$/i, 'left').replace(/^being$/i, 'leaving')) + ' hospital'],
  [/\bGrand ?[Dd]ad\b/g, 'Grandad'],
  [/\bover on (my|his|her|your|their) uncle\b/gi, 'over on $1 ankle'],
  [/\b(?:in|at|to) A ?(?:&|and|n) ?[ED]\b/g, (m) => m.split(' ')[0] + ' the emergency room'],
  [/\bput (me|him|her|us|them|you) on (?:tablets|pills)\b/gi, 'given $1 tablets'],
  [/\b(?:a )?stinking cold\b/gi, 'a bad cold'],
  [/\b(I've|we've|you've|they've|he's|she's) been bunged up\b/gi, '$1 had a blocked-up nose'],
  [/\bbunged up\b/gi, 'with a blocked-up nose'],
  [/\b(?:went|gone|go|going) over on (my|his|her|your|their) ankle\b/gi, (m, who) => `${/^go(ing)?\b/i.test(m) ? (/^going/i.test(m) ? 'twisting' : 'twist') : 'twisted'} ${who} ankle`],
  [/(^|[.!?]\s+)(?:Nan|Nanna|Nana|Nanny|Gran|Granny)(?='s (?:feeling|been|not|a bit|poorly|ill|tired|in|at|going|coming|staying|having)\b| (?:is|was|has|says|said|wants|thinks|feels|can't|can|won't|doesn't|didn't|will|never|always)\b)/g, '$1Grandma'],
  [/\b(look|looks|looked|looking) shattered\b/gi, '$1 exhausted'],
  [/\bsleep alright\b/gi, 'sleep well'],
  [/\bat the (?:surgery|doctor's surgery)\b/gi, 'at the health centre'],
  [/\bBook an appointment\b/g, 'Make an appointment'],
  [/\b(?:I've|I have) been bitten by a (mosquito|midge|flea)\b/gi, (m, b) => `A ${b} has bitten me`],
  [/\bitching like mad\b/gi, 'itching a lot'],
  // shopping
  [/\bthe big (Tesco|Asda|Sainsbury's|Morrisons|Aldi|Lidl)\b/gi, (m, shop) => (m[0] === 'T' ? 'The' : 'the') + ` big ${shop} supermarket`],
  [/\b(it's |there's )?(?:buy|by|bye) one,? get one (?:free|half price)\b/gi, (m, it) => (it ? (it[0] === 'I' || it[0] === 'T' ? "It's " : "it's ") : '') + 'two for one'],
  [/\b(?:a |your |my )?(?:bags?|back) for life\b/gi, (m) => m.replace(/(?:bags?|back) for life/i, (b) => /^bags/i.test(b) ? 'reusable bags' : 'reusable bag')],
  [/\bput the price of ([\w ]{1,20}?) up\b/gi, 'raised the price of $1'],
  [/\b(did|do|doing|done) (?:a|the) big shop\b/gi, (m, v) => ({ did: 'bought', do: 'buy', doing: 'buying', done: 'bought' })[v.toLowerCase()] + ' lots of food at the supermarket'],
  [/\bpick up (?:some|a few) bits for (?:tea|dinner)\b/gi, 'buy a few things for dinner'],
  [/\b(?:some|a few) bits for (?:tea|dinner)\b/gi, 'a few things for dinner'],
  [/\bkept saying unexpected item in (?:the )?bagging area\b/gi, 'kept giving an error'],
  [/\bthe self-? ?checkouts?\b/gi, (m) => (m[0] === 'T' ? 'The' : 'the') + ' self-service checkout machine'],
  [/\bon the way back\b/gi, 'on my way home'],
  [/\bit came to (?=(?:about |around |nearly |over )?(?:£|\d|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|a hundred))/gi, (m) => (m[0] === 'I' ? 'It' : 'it') + ' cost '],
  [/\b(they'd|they had|they've|they have) sold out of (\w+)/gi, (m, who, what) => (m[0] === 'T' ? 'They' : 'they') + ` had no ${what} left`],
  [/\band get it delivered\b/gi, "and they'll bring it to the house"],
  [/\bwhile you're there\b/gi, "while you're at it"],
  [/\bcan you to the (shop|shops|chemist|chippy)\b/gi, 'can you go to the $1'],
  // holidays
  [/\b(the|our|my|your|their) cases (?=are (?:way |well )?over|weigh|are packed|are heavy|are too heavy)/gi, '$1 suitcases '],
  [/\bway over the (?=weight|wait|limit)/gi, 'well over the '],
  [/\bwait limit\b/gi, 'weight limit'],
  [/\b(?:Scoton|scot on)\b/g, 'spot on'],
  [/\b(we're|we are|they're|they are|I'm) going self[- ]?catering\b/gi, (m, who) => `${who} renting an apartment`],
  [/\bself[- ]?catering\b/gi, 'a holiday apartment'],
  [/\b(we|they|I) got upgraded\b/gi, (m, who) => (m[0] === m[0].toUpperCase() ? 'They' : 'they') + ` gave ${({ we: 'us', they: 'them', i: 'me' })[who.toLowerCase()]} a free upgrade`],
  [/\b(?:were|was|been|are|is) (?:as )?good as gold\b/gi, (m) => m.split(' ')[0].replace(/^were$/i, 'behaved').replace(/^was$/i, 'behaved').replace(/^been$/i, 'behaved').replace(/^are$/i, 'are behaving').replace(/^is$/i, 'is behaving') + ' very well'],
  [/\bbang on time\b/gi, 'exactly on time'],
  [/\b(food and drinks?|drinks?|food|meals) (are|is) sorted\b/gi, '$1 $2 included'],
  [/\b(I'm|I am) still (?:on|in) holiday (?:mode|mood)\b/gi, "I still feel like I'm on holiday"],
  // weather
  [/\b(?:absolutely |bloody )?baltic\b/gi, 'very cold'],
  [/\b(it's|it is) (?:a bit |very |really )?close (today|tonight|in here|this afternoon)\b/gi, '$1 a bit humid $2'],
  [/\bsunny spells\b/gi, 'some sunny periods'],
  [/\bthere's a (?:bit of a )?nip in the air\b/gi, (m) => (m[0] === 'T' ? 'It' : 'it') + "'s a bit chilly"],
  [/\b(it's|it is) spitting\b/gi, '$1 drizzling'],
  [/\b(it's|it is) (?:absolutely |bloody )?freezing(?: cold)?\b/gi, '$1 very cold'],
  [/\b(it's|it has) turned out nice( again)?\b/gi, (m, it, again) => (m[0] === 'I' ? 'The' : 'the') + ` weather is nice${again || ''}`],
  // school and children
  [/\b(we|I) had pay (today|this morning|this afternoon)\b/gi, '$1 had PE $2'],
  // bedtime
  [/\bsweed dreams\b/gi, (m) => (m[0] === 'S' ? 'Sweet' : 'sweet') + ' dreams'],
  [/\bit's school tomorrow\b/gi, "there's school tomorrow"],
  [/\b(?:jammies|jim-?jams|PJs)\b/gi, 'pyjamas'],
  [/\blanding light\b/gi, 'hallway light'],
  [/\bgive us a (cuddle|hug|kiss)\b/gi, (m, what) => (m[0] === 'G' ? 'Give' : 'give') + ` me a ${what}`],
  [/\bhave a wee\b/gi, 'go to the toilet'],
  [/\b(?:my |your |his |her )?teddy(?: bear)?\b/gi, (m) => m.replace(/teddy(?: bear)?/i, 'teddy bear')],
  // football
  [/\bit was (?:dia|diar|dyer)\b/gi, (m) => (m[0] === 'I' ? 'It' : 'it') + ' was dire'],
  [/\bscraped? (?:a|the) win in injury time\b/gi, 'only just won in the last minute'],
  [/\bin injury time\b/gi, 'in the last minute'],
  [/\bscraped? (?:a|the) win\b/gi, 'only just won'],
  [/\bthe ref\b/gi, (m) => (m[0] === 'T' ? 'The' : 'the') + ' referee'],
  [/\bgive the penalty\b/gi, 'give the penalty kick'],
  [/\b(?:miles|way|well) offside\b/gi, 'clearly offside'],
  [/\bthe keeper\b/gi, (m) => (m[0] === 'T' ? 'The' : 'the') + ' goalkeeper'],
  [/\bhad a (?:shocker|nightmare|stinker)\b/gi, 'played terribly'],
  [/\b(we|they) were (?:rubbish|garbage|dreadful|awful) in the\b/gi, '$1 played really badly in the'],
  [/\bplays up front\b/gi, 'plays as a striker'],
  [/\bmy lad\b/gi, (m) => (m[0] === 'M' ? 'My' : 'my') + ' son'],
  [/\b(got|were|was|been) sent off\b/gi, '$1 shown a red card'],
  [/\bstick the (?:footy|football|match|game) on\b/gi, (m) => (m[0] === 'S' ? 'Put' : 'put') + ' the football on the telly'],
  // home repairs
  [/\bget (a|an|the) (plumber|electrician|engineer|builder|locksmith|gas man|repair man) (?:out|round|in)\b/gi, 'call $1 $2'],
  [/\bthe shake's a tip\b/gi, 'the shed is a mess'],
  [/\b(shed|room|bedroom|house|kitchen|garage|car|garden|place)(?:'s| is) (?:an absolute |a complete |a )?(?:tip|pigsty|dump)\b/gi, '$1 is a mess'],
  [/\bput the bins? out\b/gi, 'take the rubbish out'],
  [/\bhaving the (\w+) redone\b/gi, 'having the $1 renovated'],
  [/\bthe lights have (?:gone|gone out|gone off)\b/gi, 'the electricity has gone off'],
  // work and money
  [/\bmoney's (?:a bit |really |very )?tight\b/gi, (m) => (m[0] === 'M' ? 'We' : 'we') + "'re short of money"],
  [/\b(mortgage|rent|bill|direct debit) goes out on\b/gi, '$1 is paid on'],
  [/\b(I'm|he's|she's) off sick with (my|his|her) back\b/gi, '$1 on sick leave because of $2 back'],
  [/\b(paid|due|out|in|back|here) on the (first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|twelfth|fifteenth|twentieth)\b(?= of| next|[.,!?]|$)/gi, (m, v, n) => `${v} on the ${({ first: '1st', second: '2nd', third: '3rd', fourth: '4th', fifth: '5th', sixth: '6th', seventh: '7th', eighth: '8th', ninth: '9th', tenth: '10th', twelfth: '12th', fifteenth: '15th', twentieth: '20th' })[n.toLowerCase()]}`],
  [/\belectric bill\b/gi, 'electricity bill'],
  [/\bgone through the roof\b/gi, 'gone up a lot'],
  [/\b(had|got) a quote\b/gi, 'got a price estimate'],
  // celebrations
  [/\b(to|for|with|and|see|love|tell|ask|call|ring|visit) (?:Nan|Nana|Nanna|Gran|Granny)\b(?!')/g, '$1 Grandma'],
  [/\byou shouldn't have(?=[.!]|$)/gi, "you shouldn't have gone to the trouble"],
  [/\bwent (?:till|until)\b/gi, 'went on until'],
  [/\b(?:till|until) the early hours\b/gi, 'until very late at night'],
  [/\b(?:cheers|here's) to the happy couple\b/gi, (m) => (m[0] === m[0].toUpperCase() ? 'A' : 'a') + ' toast to the bride and groom'],
  // phone
  [/\b(?:my )?phone's (?:about to|going to|gonna) die\b/gi, (m) => (m[0] === 'M' ? 'My' : 'my') + " battery's about to run out"],
  [/\bfamily group chat\b/gi, 'family WhatsApp group'],
  [/\bthe group chat\b/gi, 'the WhatsApp group'],
  [/\b(I|you|we|they) can't work out how to\b/gi, "$1 don't know how to"],
  [/\b(he|she|Grandma|Grandad|Mum|Dad|Mom)\s+can't work out how to\b/g, "$1 doesn't know how to"],
  [/^You've frozen\b/, 'The video has frozen'],
  [/\bthe picture's stuck\b/gi, "the picture isn't moving"],
  [/^Speak (at|on|over) the weekend\b/, "We'll speak $1 the weekend"],
  // dinner
  [/\b(what's|what is) for tea\b/gi, '$1 for dinner'],
  [/\bfor tea (tonight|today)\b/gi, 'for dinner $1'],
  [/\b(?:a )?fry-? ?up\b/gi, 'a full English breakfast'],
  [/\bpiping hot\b/gi, 'very hot'],
  [/\b(?:a )?picky tea\b/gi, 'some snacks for dinner'],
  [/\bfor (?:a |the |our )?Sunday roast\b/gi, 'for a roast lunch on Sunday'],
  [/\bgot top marks\b/gi, 'got the best grade'],
  [/\b(?:my |the )?permission slip for the (?:school )?trip\b/gi, 'the authorisation for the school trip'],
  [/\bpermission slip\b/gi, 'authorisation form'],
  [/\breport cards?\b/gi, 'reports'],
  [/\bpassed everything\b/gi, 'passed all my subjects'],
  [/\bthe (boy|girl|kid) I sit next to\b/gi, (m, who) => (m[0] === 'T' ? 'The' : 'the') + ` ${who} who sits next to me`],
  [/\bPE\b/g, 'physical education'],
  [/\b(?:a |the )?detention for\b/gi, 'punished for'],
  [/\b(who's|who is|who'll|I'll|I'm|you're|we're|he's|she's) (doing|do) the school run\b/gi, (m, who) => `${who} taking the kids to school`],
  [/\bthe school run\b/gi, 'taking the kids to school'],
  [/\b(?:a )?nasty cough\b/gi, 'a bad cough'],
  [/\bkeeping (him|her|them) (?:off|home from) school\b/gi, 'keeping $1 at home today'],
  [/\b(?:a )?nativity (?:play|show)\b/gi, 'a Christmas play'],
  [/\b(?:a )?(?:little|cheeky) (?:monkey|monkeys|rascal|terror)\b/gi, 'very naughty'],
  [/\bmince pies?\b/gi, (m) => (/s$/i.test(m) ? 'small Christmas fruit pies' : 'small Christmas fruit pie')],
  [/\b(?:on )?boxing day\b/gi, (m) => (/^on/i.test(m) ? 'on December 26th' : 'December 26th')],
  [/\b(the )?(brussels )?sprouts\b/gi, (m, the, brussels) => (brussels ? m : 'the Brussels sprouts')],
  [/\b(a bit|a little|slightly) overdone\b/gi, '$1 too cooked'],
  [/\bfather christmas\b/gi, 'Santa Claus'],
  [/\bwho's driving (home|back)\b/gi, 'who is driving the car $1'],
  [/\bnew year's eve\b/gi, 'the last night of the year'],
  [/\bhere's to (?:a good one|another good one)\b/gi, "let's hope it's a good one"],
  [/\b(?:that's|that is|this is|it's|it is|what) (?:absolute |total |complete |utter )?(?:rubbish|bollocks|codswallop)\b/gi, (m) => (/^what/i.test(m) ? 'what nonsense' : "that's nonsense")],
  [/\b(that was|it was) (?:absolute |total )?rubbish\b/gi, '$1 terrible'],
  [/\b(was|is|were|are) (?:absolute |total |pretty |really |a bit )?rubbish\b(?=$|[.!,?])/gi, '$1 terrible'],
  [/\b(?:chuffed(?: to bits)?)\b/gi, 'very happy'],
  [/\b(?:gobsmacked)\b/gi, 'astonished'],
  [/\b(?:dodgy)\b/gi, 'suspicious'],
  [/\b(is|are|was|were|'s|'re|feels|feel|feeling|looks|look|'m) (?:a bit |really |so )?(?:rough|ropey)\b(?=$|[.!,]| (?:today|this morning))/gi, '$1 unwell'],
  [/\b(?:faffing|faffed|faff)(?: about| around)\b/gi, (m) => (/ing/i.test(m) ? 'wasting time' : /ed/i.test(m) ? 'wasted time' : 'waste time')],
  [/\b(?:faffing|faff)\b/gi, (m) => (/ing/i.test(m) ? 'wasting time' : 'hassle')],
  [/\b(?:taking the (?:mickey|mick|piss))\b/gi, 'making fun'], [/\btaking the mic\b(?=\s*(?:[.!?,]|$|out of))/gi, 'making fun'],
  [/\b(?:legless|sloshed|trolleyed)\b/gi, 'very drunk'],
  [/\b(?:chucking|pouring|tipping|pissing|bucketing) (?:it )?down\b/gi, 'raining very hard'],
  [/\b(?:it )?(?:chucked|bucketed|tipped|pissed|poured) it down\b(?! (?:the|my|your|his|her|our|their|a|this|that)\b)/gi, 'it rained very hard'],
  [/\b(?:it(?:'s| is) )(?:chucking|bucketing|tipping|pissing|pouring) it down\b(?! (?:the|my|your|his|her|our|their|a|this|that)\b)/gi, "it's raining very hard"],
  [/\b(it|doesn't|does|didn't|will|won't|might|may|could|going to|gonna) (always |usually |often |never |sometimes )?(?:chuck|bucket|tip|piss|pour)s? it down\b(?! (?:the|my|your|his|her|our|their|a|this|that)\b)/gi, (m, w, often = '') => (/^it$/i.test(w) ? 'it ' + often + 'rains very hard' : w + ' ' + often + 'rain very hard')],
  [/\b(the|a|your) (?:loo|lav|bog)\b/gi, '$1 toilet'],
  [/\b(?:got|get|getting|was given|been given) the (?:sack|boot)\b/gi, (m) => (/^getting/i.test(m) ? 'getting fired' : /^get\b/i.test(m) ? 'get fired' : 'was fired')],
  [/\b(?:got|been|getting|get|was) sacked\b/gi, (m) => m.replace(/sacked/i, 'fired')],
  [/\b(?:get|order|grab) (?:a )?takeaway\b/gi, 'order food to take away'],
  [/\b(have|fancy|want) (?:a )?takeaway\b/gi, '$1 food to take away'],
  [/\b(?:a )?splitting headache\b/gi, 'a terrible headache'],
  [/\b(?:could|can) (?:murder|kill for|do with|go for) (?=an?\b|some\b)/gi, 'would love '],
  [/\bhow much did (that|it|this) set you back\b/gi, 'how much did $1 cost you'],
  [/\bset (me|him|her|us|them) back (?=\d|a (?:few|couple|lot|fortune|hundred|thousand)|about|around|over|nearly|(?:ten|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|\w+ hundred|\w+ thousand)\b)/gi, 'cost $1 '],
  [/\bi'm not being funny,? but\b/gi, "I don't want to be rude, but"],
  [/\b(?:put|stick|pop) the kettle on\b/gi, 'put the water on for tea'],
  [/\b(knees?|back|feet|foot|head|legs?|neck|shoulders?|tooth|teeth|arms?|hips?|stomach|ankles?|wrists?|hands?|ears?|eyes?)('s| is| are|'re| has| have|'ve)?( been)? killing me\b/gi, '$1$2$3 hurting a lot'],
  [/\b(?:keep|keeping) (?:your|my|our|his|her|their) fingers crossed\b(?=\s*[.!]?\s*$)/gi, (m) => (/^keeping/i.test(m) ? 'hoping so' : "let's hope so")],
  // No lookbehind in these rules: Safari before 16.4 cannot read it. A word that
  // must not come before is caught instead, and then left as it was.
  [/(\b(?:your|my|our|his|her|their) )?\bfingers crossed\b(?=\s*[.!]?\s*$)/gi, (m, owner) => (owner ? m : 'I hope so')],
  [/(\b(?:your|my|our|his|her|their) )?\bfingers crossed,? (?:that )?/gi, (m, owner) => (owner ? m : "let's hope that ")],
  [/\b(an? )?(?:brolly|brollies)\b/gi, (m, a) => (/ies/i.test(m) ? (a || '') + 'umbrellas' : (a ? 'an ' : '') + 'umbrella')],
  [/\bgrumpy\b/gi, 'in a bad mood'],
  [/\b(?:the )?fiestas? (?:del|de) Pilar\b/gi, 'the Pilar festival'],
  [/\b(?:nan|nanna|nana|nanny|gran|granny)'s(?= for| to| on| at| tonight| tomorrow| later| this| next| after|[.,!?]|$)/gi, "Grandma's house"],
  [/\b(my|your|our|his|her|their) (?:nan|nanna|nana|nanny|gran)\b/gi, '$1 grandma'],
  [/\b(failed|fail|failing) (my|his|her|your|their|the) (driving|maths|math|english|spanish|french|history|science|music) (test|exam)\b/gi, (m, v, w, s, e) => ({ failed: "didn't pass", fail: "don't pass", failing: 'not passing' })[v.toLowerCase()] + ` ${w} ${s} ${e}`],
  [/\bwith flying colou?rs\b/gi, 'with very good marks'],
  [/\bsupply teachers?\b/gi, (m) => (/s$/i.test(m) ? 'substitute teachers' : 'substitute teacher')],
  [/\b(?:it's |it is )?parents'? evening\b/gi, (m) => (/^it/i.test(m) ? (m[0] === 'I' ? 'It' : 'it') + "'s the parents' meeting at school" : "the parents' meeting at school")],
  [/\b(scored|score|scores|scoring) a hat[- ]?trick\b/gi, '$1 three goals'],
  [/\b(?:levelling|leveling) up\b/gi, 'going up a level'],
  [/\b(?:level|levelled|leveled) up\b(?! (?:the|a|my|your|his|her|it)\b)/gi, (m) => (/^level /i.test(m) ? 'go up a level' : 'went up a level')],
  [/\beveryone else is allowed(?: to)?\b(?=\s*[.!]?\s*$)/gi, "everyone else's parents let them"],
  [/\b(?:you're|you are) so embarrassing\b/gi, 'you make me so embarrassed'],
  [/\b(going|go|went) into town\b/gi, '$1 into the centre'],
  [/\bat (?:break|breaktime|break time|playtime|play time|lunch break)\b(?=\s*[.?!]?\s*$)/gi, 'at recess'],
  [/\bstand up for yourself\b/gi, 'defend yourself'],
  [/\b(you're|you are|i'm|i am|he's|she's|we're) on mute\b/gi, (m, who) => ({ "you're": 'your', 'you are': 'your', "i'm": 'my', 'i am': 'my', "he's": 'his', "she's": 'her', "we're": 'our' })[who.toLowerCase()] + ' microphone is off'],
  [/\b(?:you've|you have) frozen\b/gi, 'your picture has frozen'],
  [/\byou keep breaking up\b/gi, 'your voice keeps cutting out'],
  [/\bhold the (phone|camera|tablet|ipad) up\b/gi, 'lift the $1 up'],
  [/\bring (you|me|him|her|them|us) back\b/gi, 'call $1 back'],
  [/\b(flu|covid|booster|tetanus) jabs?\b/gi, '$1 vaccine'],
  [/\bwrap up warm(?:ly)?\b/gi, (m) => (m[0] === 'W' ? 'Put' : 'put') + ' warm clothes on'],
  [/\byou look (?:really |very )?well\b(?!\s+(?:in|on|with|for)\b)/gi, 'you look healthy'],
  [/\bas sharp as (?:ever|a tack|a button)\b/gi, 'as clever as ever'],
  [/\b(still \w+ing) at (seventy|eighty|ninety|a hundred|\d{2,3})\b(?! (?:miles|mph|km|kilometres|kilometers|per|an hour|degrees|percent|o'clock))/gi, '$1 at $2 years old'],
  [/\b(having|have|had|throwing|throw|threw|there's) a (?:little |big |family |small )?do\b/gi, '$1 a party'],
  [/\b(?:it'll|it will|it's going to|it is going to) be a full house\b/gi, 'the house will be full'],
  [/^bring a plate\b/gi, 'bring some food to share'],
  [/\beveryone squeeze in\b/gi, 'everyone get closer together'],
  [/\bsay cheese\b/gi, 'smile'],
  [/^(?:lots of |all my |much |sending )?love to (everyone|all|the family|you all)\b/gi, 'hugs and kisses to $1'],
  [/\bstuck in (?:the )?traffic for ages\b/gi, 'in a traffic jam for a long time'],
  [/\bstuck in (?:the )?traffic\b/gi, 'in a traffic jam'],
  [/\brise and shine\b/gi, 'time to get up'],
  [/\b(didn't|did not|haven't|have not|couldn't|could not) sleep a wink\b/gi, (m, v) => v + ' sleep at all'],
  [/\bhow do you take your (tea|coffee)\b/gi, 'how do you want your $1'],
  [/\b(?:do you|would you|d'you) (?:want|like) a (?:refill|top[- ]up)\b/gi, 'do you want some more'],
  [/\bwhat's on (tonight|later|now)\b/gi, "what's on TV $1"],
  [/\b(get|stick|whack|pop) a (film|movie) on\b/gi, 'put a $2 on'],
  [/\b(?:you're|you are) letting (?:the|all the) (heat|warm) out\b/gi, 'the heat is escaping'],
  [/\b(?:you're|you are) letting (?:the|all the) cold in\b/gi, 'the cold is getting in'],
  [/\bi'm (?:absolutely |so |really )?parched\b/gi, "I'm really thirsty"],
  [/^come and get it\b/gi, 'food is ready, come and eat'],
  [/\bwere you born in a barn\b\??/gi, 'close the door behind you!'],
  [/\bbin ?(men|man)\b/gi, 'bin $1'],
  [/\b(car|van|engine|battery|telly|tv|fridge|freezer|boiler|washing machine|dishwasher|oven|heating|printer|computer|laptop|tablet|ipad|phone) (?:just )?(?:sort of |kind of |kinda |sorta )?died on (?:us|me|him|her|them)\b/gi, '$1 stopped working'],
  [/\b(car|van|engine|telly|tv|fridge|freezer|boiler|washing machine|dishwasher|oven|heating|printer) (?:just )?(?:sort of |kind of |kinda |sorta )?died\b/gi, '$1 stopped working'],
  [/\b(i|we)(?:'m|'re| am| are) not (?:really |that |too )?bothered(?: either way| about it)?\b(?! (?:by|that|if|to|with))/gi, (_, who) => `${/^i$/i.test(who) ? 'I' : who} don't mind`],
  [/\b(all )?(chip|chipped|chipping|chips) in\b(?! (?:with|on)\b)/gi, (m, all, v) => (all || '') + ({ chip: 'pay', chipped: 'paid', chipping: 'paying', chips: 'pays' })[v.toLowerCase()] + ' a bit each'],
  [/\b(have |has |'ve |'s )?(checked|check|checking) in online\b/gi, (m, have, v) => (have ? have + 'done' : ({ checked: 'did', check: 'do', checking: 'doing' })[v.toLowerCase()]) + ' the check-in online'],
  [/\b(was|is|were|are|'s) spot on\b/gi, '$1 perfect'],
  [/\b(beach|pool|shop|shops|town|place|pub|bar|restaurant|centre|center|park|train|bus) (was|is|were|are|'s) (?:absolutely |completely )?heaving\b/gi, '$1 $2 packed'],
  [/\bslap (?:some|a bit of|on some) (sun ?cream|suncream|sunscreen|cream) on\b/gi, 'put some $1 on'],
  [/\bi'm (?:so |totally |just )?done with (this|that|it|him|her|them|you)\b/gi, "I've had enough of $1"],
  [/^you got it\b(?=\s*[.!]?\s*$)/gi, 'sure, no problem'],
  [/\b(that's|it's|that is|it is|that'd be|that would be) a deal[- ]?breaker\b/gi, "$1 a reason to say no"],
  [/^gotcha\b(?=\s*[.!]?\s*$)/gi, 'understood'],
  [/^not much,? (?:you|yourself)\??(?=\s*$)/gi, 'not much, and you?'],
  [/\b(let's|we'll|i'll|we should|we can) touch base\b/gi, '$1 talk'],
  [/\bdrop me a line\b/gi, 'write to me'],
  [/^shoot,\s*/gi, 'oh no, '],
  [/\bbreathing down (my|our|his|her|your|their) necks?\b/gi, (m, w) => 'putting pressure on ' + ({ my: 'me', our: 'us', his: 'him', her: 'her', your: 'you', their: 'them' })[w.toLowerCase()]],
  [/\bsnowed under\b/gi, 'very busy'],
  [/\b(hand|handed|handing|hands) in (my|his|her|your|their|our) notice\b/gi, (m, v, w) => ({ hand: 'quit', handed: 'quit', handing: 'quitting', hands: 'quits' })[v.toLowerCase()] + ' ' + w + ' job'],
  [/\b(book|booked|booking) (?:the|a) days? off\b/gi, (m, v) => ({ book: 'take', booked: 'taken', booking: 'taking' })[v.toLowerCase()] + ' the day off'],
  [/\b(bills|debts) (?:are|keep) piling up\b/gi, '$1 keep coming'],
  [/\b(?:a bit |a little )?strapped for cash\b/gi, 'a bit short of money'],
  [/\b(that's|it's|that is|it is|that was|it was) daylight robbery\b/gi, '$1 way too expensive'],
  [/\bplaying (me|him|her|us|them) up\b/gi, 'giving $1 trouble'],
  [/\bwaste not,? want not\b/gi, "don't throw anything away"],
  [/\bmany hands make light work\b/gi, "if we all help, it's quicker"],
  [/\b(you|we|i|they) can't have (?:your|our|my|their) cake and eat it(?: too)?\b/gi, "$1 can't have everything"],
  [/\bdon't count your chickens(?: before they(?:'ve| have)? hatch(?:ed)?)?\b/gi, "don't celebrate too early"],
  [/\bneed (?:a wee|a wee-wee|to wee|a wee wee)\b/gi, 'need to pee'],
  [/\bwho's a (clever|good|big|brave|lovely|beautiful|pretty) (girl|boy)\b\??/gi, 'what a $1 $2 you are!'],
  [/\buse your indoor voice\b/gi, 'speak more quietly'],
  [/\bif you're (?:good|a good (?:girl|boy))\b/gi, 'if you behave'],
  [/\bsharing is caring\b/gi, 'you have to share'],
  [/\bor no (pudding|dessert|sweets|telly|tv|park|ice cream)\b/gi, "or there's no $1"],
  [/\bbeen to the (?:loo|toilet|bathroom|lav)\b/gi, 'gone to the toilet'],
  [/\b('s|has|have|'ve) been sick (?=on|in|all over|everywhere|again)/gi, '$1 vomited '],
  [/\bwas sick (?=on|in|all over|everywhere)/gi, 'vomited '],
  [/\bpotter(?:ing|ed)? (?:about|around) in\b/gi, (m) => (/ing/i.test(m) ? 'doing little jobs in' : 'did little jobs in')],
  [/\b(boiler|car|telly|tv|washing machine|dishwasher|fridge|freezer|phone|computer|laptop|engine|oven|printer|heating|it)('s| has| have) (?:packed up|packed in|conked out)\b/gi, '$1$2 broken down'],
  [/\b(?:packed|conked) (?:up|in|out)\b(?= (?:on|again|last|this|yesterday)|\s*[.!]?\s*$)/gi, 'broke down'],
  [/\b(its|the|an|my|her|his|their|your|our) MOT\b/g, (m, w) => (w === 'an' ? 'a' : w) + ' vehicle inspection'],
  [/\bwhat a (?:screamer|belter|worldie|cracker of a goal)\b/gi, 'what a great goal'],
  [/\bnill?[- ]nill?\b/gi, 'zero-zero'],
  [/(\d|one|two|three|four|five)[- ]nil\b/gi, '$1-zero'],
  [/\bfair play to (him|her|you|them|us)\b/gi, 'good for $1'],
  [/\bi'm not having (?:it|that)\b(?=\s*[.!]?\s*$)/gi, "I won't put up with it"],
  [/\bwhatever floats your boat\b/gi, 'whatever you like'],
  [/\beach to their own\b/gi, 'everyone has their own taste'],
  [/\b(?:it's|that's|it is) neither here nor there\b/gi, "it doesn't matter"],
  [/\b(that's|it's|that is|that was) a bit much\b/gi, '$1 too much'],
  [/\b(that's|that is|that was|he's|she's|you're|he was|she was|you were|they're|they were) (?:well |totally |bang |completely )?out of order\b(?! (?:again|for|since|today))/gi, '$1 unacceptable'],
  [/\b(?:it's|it is|this is|that's) not rocket science\b/gi, "it's not that difficult"],
  [/\b(?:it's|that's|it is|that is) (?:all )?water under the bridge\b/gi, "it's all in the past"],
  [/^let's not go there\b(?=\s*[.!]?\s*$)/gi, "let's not talk about that"],
  [/\bi'm at the end of my tether\b/gi, "I can't take any more"],
  [/\bta-ra\b/gi, 'bye'],
  [/\bbank holidays?\b/gi, (m) => (/s$/i.test(m) ? 'public holidays' : 'public holiday')],
  [/\bit's gone (?=midnight|noon|midday|\d|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|half|quarter)/gi, "it's past "],
  [/\bgive it a (?:good )?stir\b/gi, 'stir it well'],
  [/\b(?:a bit |slightly )?undercooked\b/gi, 'not cooked enough'],
  [/^tuck in\b(?=\s*[!.,]?\s*$)/gi, 'enjoy your meal'],
  [/\b(pop|popped|popping|pops) the question\b/gi, (m) => ({ pop: 'ask her to marry him', popped: 'asked her to marry him', popping: 'asking her to marry him', pops: 'asks her to marry him' })[m.split(' ')[0].toLowerCase()]],
  [/\b(tie|tied|tying|ties) the knot\b/gi, (m) => ({ tie: 'get married', tied: 'got married', tying: 'getting married', ties: 'gets married' })[m.split(' ')[0].toLowerCase()]],
  [/\b(fancies|fancy|fancied) (him|her|you|me|them|each other)\b/gi, (m, v, who) => ({ fancies: 'likes', fancy: 'like', fancied: 'liked' })[v.toLowerCase()] + ' ' + who],
  [/\bget(?:ting)? on like a house on fire\b/gi, (m) => (/ting/i.test(m) ? 'getting on very well' : 'get on very well')],
  [/\bgot on like a house on fire\b/gi, 'got on very well'],
  [/\bchin up\b/gi, 'cheer up'],
  [/\bwell,? i never\b/gi, 'well, what a surprise'],
  [/\b(?:crikey|crykey|criky)\b/gi, 'wow'],
  [/\b(?:the )?sniffles\b/gi, 'a runny nose'],
  [/\ba (?:stinking|streaming|horrible|rotten) cold\b/gi, 'a bad cold'],
  [/\b(?:coming|come) down with (?=the flu|flu|a cold|covid|something|a bug)/gi, 'getting '],
  [/^get well soon\b/gi, 'I hope you get better soon'],
  [/\b(i'll|we'll|i will|we will) be (?:round|over) in a (?:bit|while|minute|mo)\b/gi, '$1 come over in a while'],
  [/,? slow ?coach\b/gi, ", you're so slow"],
  [/\bwet (his|her|my|your|their) pants\b/gi, 'wet $1 underpants'],
  [/\bnapp(y|ies)\b/gi, (m) => (/ies/i.test(m) ? 'diapers' : 'diaper')],
  [/\b(the|baby's|his|her|their|its) dumm(y|ies)\b/gi, (m, w) => w + (/ies/i.test(m) ? ' pacifiers' : ' pacifier')],
  [/\b(a|need a|put a|got a|any) plaster\b(?! (?:cast|on the wall|of paris))/gi, '$1 band-aid'],
  [/\bplasters\b/gi, 'band-aids'],
  [/\b(carrying|carried|carries|carry) a torch for\b/gi, (m, v) => ({ carrying: 'still in love with', carried: 'was in love with', carries: 'is in love with', carry: 'be in love with' })[v.toLowerCase()]],
  [/(\bolympic )?\btorch(es)?\b(?! (?:relay|bearer))/gi, (m, olympic, es) => (olympic ? m : es ? 'flashlights' : 'flashlight')],
  [/\bpavement\b/gi, 'sidewalk'],
  [/\b(any|the|some) post\b(?= (?:for|today|has|came|come|arrived|yet)\b|\s*[?.!]?\s*$)/gi, '$1 mail'],
  [/\b(?:push ?chair|buggy)\b/gi, 'stroller'], [/\bpush ?chairs\b/gi, 'strollers'],
  [/\bhoover(s|ed|ing)?\b/gi, (m, e = '') => 'vacuum' + e],
  [/(\b(?:departure|airport|executive|business|vip|class|hotel) )?\blounge\b(?! (?:bar|chair|music|suit|singer|area))/gi, (m, kind) => (kind ? m : 'living room')],
  [/\b(washing|clothes|laundry)('s| is| are|'re)? (still )?on the line\b/gi, '$1$2 $3on the clothesline'],
  // The exams, not "a level": capital A, a hyphen, or plural after whose.
  [/\b(?:A[- ]levels|a-levels)\b/g, 'final school exams'], [/\b(?:an? )?A[- ]?level(?= in\b)/g, (m) => (/^an? /i.test(m) ? 'a ' : '') + 'final school exam'],
  [/\b(doing|taking|sitting|passed|failed|revising for) (?:her|his|their|my|your|our) (?:a )?levels\b/gi, '$1 the final school exams'],
  [/\bhalf[- ]term\b/gi, 'the school holidays'],
  [/\b(?:broke|break|breaking|breaks) up for (christmas|easter|the summer|summer)\b/gi, (m, h) => (/^break(?!ing)/i.test(m) ? 'start' : /ing/i.test(m) ? 'starting' : 'started') + ' the ' + h.replace(/^the /i, '') + ' holidays'],
  [/\bon the dole\b/gi, 'unemployed'], [/\bon the doll\b(?=\s*(?:[.!?]|$|at the moment|now|again|for|since|right now))/gi, 'unemployed'],
  [/\b(?:it's|it is) my shout\b/gi, "I'm paying"],
  [/\bjacket potato(es)?\b/gi, 'baked potato$1'],
  [/\bon the blink\b/gi, 'not working properly'],
  [/\bbob's your uncle\b/gi, "and that's it"],
  [/\bcheerio\b/gi, 'bye'],
  [/(\b(?:there|here|off|away|on|so|as) )?\b(he|she) goes,\s/gi, (m, place, who) => (place ? m : who + ' says, ')],
  [/\b(he|she|i|you|we|they) went,\s(?=(?:i|you|he|she|we|they|it|what|why|no|yes|oh|right|okay|look|come|don't)\b)/gi, '$1 said, '],
  [/(^|[.!?]\s+)at the end of the day,\s*/gi, '$1In the end, '],
  [/\b(it's|that's|it is|that is) not (?:really )?my cup of tea\b/gi, '$1 not my thing'],
  [/\bhelp yourself to (?:some )?/gi, 'have some '],
  [/(?:'s| has) (finally |just )?gone down for (?:a|his|her|their) (?:nap|sleep)\b/gi, ' is $1having a nap'],
  [/\b(they|we|you)(?:'re| are) the spitting image of each other\b/gi, '$1 look exactly alike'],
  [/\bhaving (his|her|my|your|their) (hips?|knees?|eyes?|cataracts|teeth|tonsils|appendix|shoulders?|back|bunions?) done\b/gi, 'having an operation on $1 $2'],
  [/\bhard of hearing\b/gi, 'deaf'],
  [/\bspeak up\b(?! for)/gi, 'speak louder'],
  [/\b(?:a bit of )?a (?:real )?tear-?jerker\b/gi, 'a film that makes you cry'],
  [/\ba whale of a time\b/gi, 'a great time'],
  [/\b(get|getting|got|gets) back to (you|me|him|her|them|us)\b/gi, (m, v, who) => ({ get: 'answer', getting: 'answering', got: 'answered', gets: 'answers' })[v.toLowerCase()] + ' ' + who],
  [/\bin (?:a right|a real|such a|a terrible) state\b(?=\s*[.!]?\s*$)/gi, 'a complete mess'],
  [/\b(get|getting|got) (?:your|his|her|my|their|our) knickers in a twist\b/gi, '$1 so worked up'],
  [/\bin (?:a right|a real|such a|a bit of a|a terrible) state (?=about|over)/gi, 'very nervous '],
  [/\bthanks a (?:million|bunch|ton)\b/gi, 'thank you very much'],
  [/\b(bunk|bunking|bunked|skive|skiving|skived)(?: off)?\b/gi, (m) => (/ing/i.test(m) ? 'skipping' : /ed\b/i.test(m) ? 'skipped' : 'skip')],
  [/\b(?:it's|it is) on the tip of my tongue\b/gi, 'I have it on the tip of my tongue'],
  [/\b(?:don't|stop) beat(?:ing)? (?:a)?round the bush\b/gi, 'get to the point'],
  [/\bawesome\b/gi, 'great'],
  [/\byou can't miss it\b(?=\s*[.!]?\s*$)/gi, "it's very easy to find"],
  [/\bit('s| is| will|'ll| should| might| may)( supposed to| meant to| going to)? brighten up\b/gi, 'the weather$1$2 get better'],
  [/\bit brightened up\b/gi, 'the weather got better'],
  [/\b(check|look at|look in|consult) (my|your|his|her|our|the) diary\b/gi, '$1 $2 appointment book'],
  [/\b(put (?:it|that|this) in) (my|your|his|her|our|the) diary\b/gi, '$1 $2 appointment book'],
  [/\bspot on\b(?=$|[.!,])/gi, 'completely right'],
  [/\b(i|he|she|we|they) (?:was|were) (?:all )?like,? (?=(?:oh|what|why|no|yes|yeah|wow|hey|are you|do you|did you|you're|okay|seriously|how|who|where)\b)/gi, '$1 said, '],
  [/\b(?:a )?right (?=(?:pain|mess|idiot|nightmare|laugh|state)\b)/gi, 'a real '],
  [/\b(?:bloke|geezer|lad)\b/gi, 'guy'],
  [/\bquid\b/gi, 'pounds'],
  [/\b(?:nippy|parky)\b/gi, 'cold'],
  [/\b(in|in such) a (?:right |real )?(mood)\b(?! (?:to|for))/gi, '$1 a bad $2'],
  [/\b(put|puts|putting) (?:my|his|her|your|our|their) foot in (?:it|my mouth|his mouth|her mouth|your mouth)\b/gi, 'said something I should not have said'],
  [/\b(he|she|you|they|we) said something I should/gi, '$1 said something $1 should'],
  [/\b(?:coming|come|came) down with (?=something|a |the )/gi, (m) => (/ing/i.test(m) ? 'getting sick with ' : /came/i.test(m) ? 'got sick with ' : 'get sick with ')],
  [/\bgetting sick with something\b/gi, 'getting sick'],
  [/\b(do (?:you|they)|can i pay by|you) take cards?\b/gi, '$1 take credit cards'],
  [/\bcheers(?=,? (?:mate|love|pal|buddy|guys|man|for)\b)/gi, 'thanks'],
  [/\b(the|my|your|his|her|our|their) GP(?:'s)?\b/g, '$1 family doctor'],
  [/\bcracking (?=(?:time|day|night|job|game|meal|idea|view|weekend|holiday|party|match)\b)/gi, 'great '],
  [/\ba bad back\b/gi, 'back pain'],
  [/\boff work(?= (?:with|sick|ill|because)\b)/gi, 'on sick leave'],
  [/\bgive (us|me) a (?:shout|bell|buzz)\b/gi, 'let $1 know'],
  [/\b(been|is|'s|was) on at (me|him|her|us|them|you)(?= (?:to|about)\b)/gi, '$1 asking $2 over and over'],
  [/\bknocking on(?: a bit)?\b(?! (?:the |a |an |my |your |his |her |our |their )?(?:door|wood|window))/gi, 'getting old'],
  [/\b(put|leave|left|pop) (it|that|them|this|those) on the side\b/gi, '$1 $2 on the counter'],
  [/\bnot (feeling|feel|looking|look) (?:too|very|that|so) clever\b/gi, 'not $1 very well'],
  [/(^|[.!?] )bless you\b(?=[!.]|$)/gi, '$1Health'],
  [/,? (?:alligator|crocodile)(?=[!.]|$)/gi, ''],
  [/\b(i'm|i am|we're|we are|he's|she's|they're|you're) (?:absolutely |so |really )?(?:starving|starved)\b(?! (?:the|them|him|her|for)\b)/gi, '$1 dying of hunger'],
  [/\bit's my round\b/gi, "I'm paying for this round"],
  [/\beat in(?= or\b| tonight\b|[.?!]|$)/gi, 'eat at home'],
  [/\b(wind|winds|winding|wound) ((?:me|him|her|us|them|you)|(?:your|his|her|my|our|their) \w+) up\b/gi, (_, v, who) => `${{ wind: 'tease', winds: 'teases', winding: 'teasing', wound: 'teased' }[v.toLowerCase()]} ${who}`],
  [/\b(your|his|her|their|our|my) greens\b/gi, '$1 vegetables'],
  [/\b(no|any|some|for|the|your|a) pudding\b/gi, '$1 dessert'],
  [/\b(wants?|have|having|fancy|like) seconds\b/gi, '$1 more'],
  [/\bin a (?:right |real |bit of a )?(?:strop|huff|sulk)\b/gi, 'sulking'],
  [/\b(it's|it is|it was|it's been) (?:absolutely |so |really )?(?:roasting|boiling|baking|sweltering)\b(?! (?:the|a|some|it)\b)/gi, '$1 very hot'],
  [/\bfootie\b/gi, 'football'],
  [/\b((?:was|is|wasn't|isn't|'s) (?:never |not |definitely |clearly )?a) penalty\b(?! (?:for|of|charge|fee|clause|notice|point)\b)/gi, '$1 penalty kick'],
  [/\bloads\b(?=[.!]|$)/gi, 'a lot'],
  [/\bhow (are|is|was|were) (you|he|she|they|it|things) getting on\b/gi, 'how $1 $2 doing'],
  [/\b(been|was|were|am|'m|are|'re|is|'s) (?:absolutely |totally )?run off (?:my|his|her|our|their|your) feet\b/gi, '$1 very busy'],
  [/\b(playing|plays|played|play) up\b(?! (?:to|with)\b)/gi, (_, v) => ({ playing: 'giving problems', plays: 'gives problems', played: 'gave problems', play: 'give problems' })[v.toLowerCase()]],
  [/\b(got|have|has) a lot on\b(?= (?:this|today|at the moment|right now|at work)\b|[.!,]|$)/gi, '$1 a lot to do'],
  [/\bI'll let you get on\b/gi, "I won't keep you any longer"],
  [/\byou've gone (?:all )?quiet\b/gi, "I can't hear you"],
  [/\bis it far to walk\b/gi, 'is it far on foot'],
  [/\b((?:better|best|should|must|ought to|need to|got to|gotta|have to|time to) )make a move\b(?! on\b)/gi, '$1go'],
  [/\b(are|'re|were|is|'s|was) as thick as thieves\b/gi, '$1 inseparable'],
  [/\bwe'll cross that bridge when we come to it\b/gi, "we'll deal with that when it happens"],
  [/\bbrilliant(?= (?:news|idea|job|time|day|film|movie|book|meal|party|game|stuff|weekend|holiday)\b)/gi, 'great'],
  [/(^|[.!?] )brilliant(?=[!.]|$)/gi, '$1Great'],
  [/\bmind how you go\b/gi, 'take care'],
  [/\b(fallen|fall|falls|fell|falling) out\b(?= (?:again|with|over|about)\b|[.!,]|$)/gi, (_, v) => ({ fallen: 'argued', fall: 'argue', falls: 'argues', fell: 'argued', falling: 'arguing' })[v.toLowerCase()]],
  [/\b(showing|show|shows|showed) off\b(?! (?:the|his|her|their|my|your|our|a|an|its|this|that|these|those)\b)/gi, (_, v) => ({ showing: 'boasting', show: 'boast', shows: 'boasts', showed: 'boasted' })[v.toLowerCase()]],
  [/\b(showing|show|shows|showed) off (?=(?:the|his|her|their|my|your|our|a|an|its|this|that|these|those)\b)/gi, 'proudly $1 '],
  [/\bsleep on it\b/gi, 'think about it tonight'],
  [/\b(told|tell|tells|telling) (him|her|me|them|us|you|\w+) off\b(?! (?:the|a|an)\b)/gi, (_, v, who) => `${({ told: 'scolded', tell: 'scold', tells: 'scolds', telling: 'scolding' })[v.toLowerCase()]} ${who}`],
  [/\bsee (you|him|her|them|us) off\b/gi, 'say goodbye to $1'],
  [/\b(says|said) hello\b(?! to)/gi, (_, v) => (/said/i.test(v) ? 'sent you greetings' : 'sends you greetings')],
  [/\b(?:peckish)\b/gi, 'a bit hungry'],
  [/\bsorted\b(?=$|[.!])/gi, 'solved'],
  [/\b(?:be there|see you(?: there)?|back) in (five|ten|fifteen|twenty|thirty|\d+)\b(?! (?:min|hour|sec|day|week|month|year|o'clock))/gi, '$& minutes'],
  [/\b(?:let's split (?:it|the bill)|shall we split (?:it|the bill)|we can split (?:it|the bill))\b/gi, (m) => (/^shall/i.test(m) ? 'shall we each pay half' : /^we/i.test(m) ? 'we can each pay half' : "let's each pay half")],
  [/\b(just|only|mostly) (relaxing)(?= (?:at|in|on|with)\b)/gi, (m, just, v, at, all) => (/(?:'m|'re|'s|am|is|are|was|were|been) $/i.test(all.slice(0, at)) ? m : "I'm just relaxing")],

  [/\bflak(?:ed|es|ing) (?:out )?on (me|him|her|us|them|you)\b/gi, 'let $1 down'],
  [/\b(?:let's|we should|time to) call it a (?:day|night)\b/gi, (m) => (/^time/i.test(m) ? 'time to finish for today' : /^we/i.test(m) ? 'we should finish for today' : "that's enough for today")],
  [/\b(?:i call |i've got |i got )?dibs on (the|that|this) ([\w ]+?)(?=$|[.!,])/gi, '$1 $2 is mine'],
  [/\b(that's|that is|this is) (?:so |really |pretty )?messed up\b/gi, '$1 terrible'],
  [/\b(phone|laptop|tablet|ipad) (?:just )?died\b/gi, '$1 ran out of battery'],
  [/\byou(?:'ve)? made my day\b/gi, 'you made me very happy today'],

  // Money, food, plans
  [/\bbucks?\b/gi, 'dollars'],
  [/\b(i'm|he's|she's|we're|they're|i am) (?:so |totally |flat )?broke\b/gi, '$1 out of money'],
  [/\bgrab a bite(?: to eat)?\b/gi, 'get something to eat'],
  [/\b(?:pig out|pigged out)\b/gi, 'eat too much'],
  [/\b(?:got|get|was) caught up\b(?! (?:with|on))/gi, 'got busy'],
  [/\bhang(ing)? (?:out )?with\b/gi, (_, ing) => (ing ? 'spending time with' : 'spend time with')],
  [/\brain check\b/gi, 'another day'],
  [/\b(?:play it by ear)\b/gi, 'see how it goes'],
  [/\bpiece of cake\b/gi, 'very easy'],
  [/\b(?:hang on|hold up)(?: a)?(?: sec(?:ond)?)?\b(?! to)/gi, 'wait a moment'],
  [/\bsecs?\b/gi, 'moment'],

  // Two thoughts said in one breath
  [/(\w) (?:do )?you (?:wanna|want to) (come|go|join|eat|see|watch|try|play|grab|get)\b/gi, (m, before, verb, at, all) =>
    (/\b(?:if|what|when|where|do|did|because|that|whatever|whenever|why|how|who)$/i.test(all.slice(0, at + 1)) ? m : `${before}. Do you want to ${verb}`)],
  [/(\w) where'?d you get (it|that|them|those)\b/gi, '$1. Where did you get $2'],
  [/^you (?:wanna|want to)\b/gi, 'do you want to'],
  [/^how you been\b|\bhow you been\b/gi, 'how have you been'],
  [/^where you at\b/gi, 'where are you'],
  [/^what you (doing|up to)\b/gi, 'what are you $1'],

  // Spoken short forms
  [/\bwhatcha\b/gi, 'what are you'],
  [/\by'?all\b/gi, 'you all'],
  [/^you all (?=ready|coming|hungry|okay)/gi, 'are you all '],
  [/\bi'?mma\b|\bima\b/gi, "I'm going to"],
  [/\bgonna\b/gi, 'going to'],
  [/\bwanna\b/gi, 'want to'],
  [/\b(?:'ve |have |has )?gotta\b/gi, (m) => (/has/i.test(m) ? 'has to' : ' have to')],
  [/\b(?:kinda|kind of|sorta|sort of) (?=(?:forgot|forget|lost|missed|gave up|messed|freaked|panicked|ignored|hoped|thought|knew|guessed|figured)\b)/gi, ''],
  [/\bkind ?a\b(?= \w)|\bkinda\b|\bsorta\b/gi, (m) => (/kind a/i.test(m) ? m : 'a bit')],
  [/\b(i|we|they|you) a bit (feel like|want|like|need)\b/gi, '$1 $2'],
  [/\blemme\b/gi, 'let me'],
  [/\bgimme\b/gi, 'give me'],
  [/\b(?:i )?dunno\b/gi, "I don't know"],
  [/\b(?:'cause|cuz|coz)\b/gi, 'because'],
  [/\bsup\b(?=$|[ ,?])/gi, "what's up"],
  [/\bain't got\b/gi, "don't have"],
  [/\bain't\b/gi, "isn't"],
  [/\bi isn't\b/gi, "I'm not"],
];

// "can't be bothered to cook" -> "don't feel like cooking"
function doing(verb) {
  if (/^(?:be|see|flee)$/i.test(verb) || /(?:ee|oe|ye)$/i.test(verb)) return verb + 'ing';
  if (/ie$/i.test(verb)) return verb.replace(/ie$/i, 'ying');
  if (/e$/i.test(verb)) return verb.replace(/e$/i, 'ing');
  if (/^(?:get|go|put|sit|run|stop|shop|swim|chat|cut|plan|set|drop|dig|win|let|hit|clap|nap|jog)$/i.test(verb) && !/^go$/i.test(verb)) return verb + verb.slice(-1) + 'ing';
  return verb + 'ing';
}

// The translator tends to drop a short sentence that shares a line with another,
// so each sentence is translated alone.
export function sentences(text) {
  // No lookbehind here: Safari before 16.4 cannot read it.
  const found = [];
  let from = 0;
  for (const gap of text.matchAll(/[.?!] +(?=[A-Z0-9])/g)) {
    const end = gap.index + 1;
    if (/\b(?:Mr|Mrs|Ms|Dr|St|Jr|Sr|vs)\.$/.test(text.slice(from, end))) continue;
    if (/(?:^|[\s.])[A-HJ-Z]\.$/.test(text.slice(from, end))) continue; // the U.S. Army
    found.push(text.slice(from, end));
    from = gap.index + gap[0].length;
  }
  found.push(text.slice(from));
  return found.filter(Boolean);
}

// Places, food and feasts of Aragón, without accents: they confuse the translator\n// (spain.js puts them back). The listener knows English, so it writes
// these down as English-looking names: Pilar as "Pillar", Jaca as "Jaka".
const ARAGON = ['Zaragoza', 'Huesca', 'Teruel', 'Jaca', 'Pilar', 'Calanda', 'Albarracin', 'Benasque', 'Moncayo',
  'Monegros', 'Tarazona', 'Barbastro', 'Monzon', 'Calatayud', 'Alcaniz', 'Caspe', 'Daroca', 'Ainsa', 'Ordesa',
  'Canfranc', 'Panticosa', 'Formigal', 'Ebro', 'cierzo', 'migas', 'ternasco', 'cabezudos', 'turron', 'jamon'];
const MISHEARD = [
  [/\b(?:tarpers|tarpas|tappas)\b/gi, 'tapas'],
  [/\b(?:pie|pi|pa|pay) ?(?:alla|ella|aya|eya)\b/gi, 'paella'],
  [/\bturn ?asco\b/gi, 'ternasco'],
  [/\bcourt ingles\b/gi, 'Corte Ingles'],
];

// How a word sounds, roughly: spellings that sound alike become the same.
function sound(word) {
  return word.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/gh|h|j/g, '').replace(/qu/g, 'k').replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k')
    .replace(/z/g, 's').replace(/x/g, 'ks').replace(/v/g, 'b').replace(/y/g, 'i')
    .replace(/ers$/, 'as').replace(/er$/, 'a').replace(/r(?=[^aeiou])/g, '')
    .replace(/(.)\1+/g, '$1');
}

function apart(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

const SOUNDS = ARAGON.map((word) => [sound(word), word]);

// The names the family gave to voices are heard the English way too ("Javy").
let named = [];
export function knowNames(list) {
  named = (Array.isArray(list) ? list : [])
    .filter((name) => typeof name === 'string' && /^\p{L}{4,}$/u.test(name.trim()))
    .map((name) => [sound(name.trim()), name.trim()]);
}

const familyNames = (text) => knownNames(text, named);
export function aragonWords(text) {
  let t = text;
  for (const [find, put] of MISHEARD) t = t.replace(find, put);
  return knownNames(t, [...named, ...SOUNDS]);
}

function knownNames(t, names) {
  // A capital inside a sentence: a name the listener did not know.
  return t.replace(/\p{Lu}\p{Ll}{3,}(?!\p{L})/gu, (word, at) => {
    if (/(?:^|[.!?])\s*$/.test(t.slice(0, at)) || /\p{L}$/u.test(t.slice(0, at))) return word;
    const heard = sound(word);
    let best = null;
    let least = Infinity;
    const room = heard.length >= 9 ? 2 : heard.length >= 6 ? 1 : 0;
    for (const [known, name] of names) {
      const d = apart(heard, known);
      if (d <= room && d < least) [best, least] = [name, d];
    }
    return best || word;
  });
}

// `aragon`: look for places and food of Aragón in what was heard. Not when the subtitles are French.
export function plainEnglish(text, aragon = true) {
  let t = text.trim().replace(/’/g, "'");
  t = aragon ? aragonWords(t) : familyNames(t);
  for (const [find, put] of RULES) t = t.replace(find, put);
  return t
    // ¶ marks where one thought may end: a full stop only if a new one follows.
    .replace(/¶,? +(?=(?:i|i'm|i've|i'll|you|we|he|she|they|let's|this|it|it's|where|where'd|what|how|do|can)\b)/gi, '. ')
    .replace(/¶/g, '')
    .replace(/\s+/g, ' ')
    .replace(/ +([.,!?])/g, '$1')
    .replace(/([.,])\s*[.,]+/g, '$1')
    .replace(/([.?!]) +([a-z])/g, (_, p, c) => `${p} ${c.toUpperCase()}`)
    .replace(/^[,. ]+|[, ]+$/g, '')
    .trim() || text.trim();
}
