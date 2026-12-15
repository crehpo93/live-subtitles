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
  [/\bunder the weather\b/gi, 'a bit ill'],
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
  [/\bbail(?:ed)? on (me|him|her|us|them|you)\b/gi, 'let $1 down'],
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
  [/\b(having|have|had|has) a lie-?in\b/gi, (_, v) => ({ having: 'staying', have: 'stay', had: 'stayed', has: 'stays' })[v.toLowerCase()] + ' in bed late'],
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
  [/\b(pop|pops|popping|popped|nip|nips|nipping|nipped) (?=(?:to|into|in to|out|over|round|down|back|up)\b)/gi, (_, v) => (/ing$/i.test(v) ? 'going ' : /ed$/i.test(v) ? 'went ' : /s$/i.test(v) ? 'goes ' : 'go ')],
  [/\b(are you|you're|you) having a laugh\b/gi, (_, v) => (/^are/i.test(v) ? 'are you joking' : "you're joking")],
  [/\b(i'm|he's|she's|we're|they're|i was|we were|i am) (?:a bit |totally |completely |really )?skint\b/gi, '$1 out of money'],
  [/\b(?:that's|that is|this is|it's|it is|what) (?:absolute |total |complete |utter )?(?:rubbish|bollocks|codswallop)\b/gi, (m) => (/^what/i.test(m) ? 'what nonsense' : "that's nonsense")],
  [/\b(that was|it was) (?:absolute |total )?rubbish\b/gi, '$1 terrible'],
  [/\b(was|is|were|are) (?:absolute |total |pretty |really |a bit )?rubbish\b(?=$|[.!,?])/gi, '$1 terrible'],
  [/\b(?:chuffed(?: to bits)?)\b/gi, 'very happy'],
  [/\b(?:gobsmacked)\b/gi, 'astonished'],
  [/\b(?:dodgy)\b/gi, 'suspicious'],
  [/\b(is|are|was|were|'s|'re|feels|feel|feeling|looks|look|'m) (?:a bit |really |so )?(?:rough|ropey)\b(?=$|[.!,]| (?:today|this morning))/gi, '$1 unwell'],
  [/\b(?:faffing|faff)(?: about| around)?\b/gi, (m) => (/ing/i.test(m) ? 'wasting time' : 'hassle')],
  [/\b(?:taking the (?:mickey|mick|piss))\b/gi, 'making fun'],
  [/\b(?:legless|sloshed|trolleyed)\b/gi, 'very drunk'],
  [/\b(?:chucking|pouring|tipping|pissing|bucketing) (?:it )?down\b/gi, 'raining very hard'],
  [/\b(the|a|your) (?:loo|lav|bog)\b/gi, '$1 toilet'],
  [/\b(?:got|get|getting|was given|been given) the (?:sack|boot)\b/gi, (m) => (/^getting/i.test(m) ? 'getting fired' : /^get\b/i.test(m) ? 'get fired' : 'was fired')],
  [/\b(?:got|been|getting|get|was) sacked\b/gi, (m) => m.replace(/sacked/i, 'fired')],
  [/\b(get|have|order|grab|fancy|want) (?:a )?takeaway\b/gi, '$1 food to take home'],
  [/\b(?:a )?splitting headache\b/gi, 'a terrible headache'],
  [/\b(?:could|can) (?:murder|kill for|do with|go for) (?=an?\b|some\b)/gi, 'would love '],
  [/\bhow much did (that|it|this) set you back\b/gi, 'how much did $1 cost you'],
  [/\bset (me|him|her|us|them) back (?=\d|a (?:few|couple|lot|fortune|hundred|thousand)|about|around|over|nearly|(?:ten|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|\w+ hundred|\w+ thousand)\b)/gi, 'cost $1 '],
  [/\bi'm not being funny,? but\b/gi, "I don't want to be rude, but"],
  [/\b(?:put|stick|pop) the kettle on\b/gi, 'boil some water for tea'],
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
  [/\b(?:play it by ear)\b/gi, 'decide as we go'],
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

export function plainEnglish(text) {
  let t = text.trim().replace(/’/g, "'");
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
