// Rewrites spoken English into plain English before the on-device translator
// sees it. That model learned from written text and takes slang literally
// ("she hit me up" became "she hit me"). Order matters: phrases first, then words.
//
// To add one: [/what people say/gi, 'plain English'].
// Only list phrases whose slang meaning is the likely one in conversation.

const BE = "(?:is|was|are|were|am|'s|'re|'m)";

const RULES = [
  // Fillers
  [/\b(?:um+|uh+|erm*|uhm+|hmm+)\b,?\s*/gi, ''],
  [/\b(so|and|but|was|is|it's|i'm|he's|she's),? like,? (?=i\b|i'm|he\b|she\b|we\b|they\b|you\b|really|so\b)/gi, '$1 '],
  [/\b(but|and|so|like),? you know,? (?=i\b|he\b|she\b|we\b|they\b|it\b)/gi, '$1 '],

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
  [/\b(?:rip|ripped|ripping) (me|him|her|us|them|you) off\b/gi, 'overcharged $1'],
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
  [/\b(?:got|was|were|been) ripped off\b/gi, 'was overcharged'],
  [/\ba no[- ]brainer\b/gi, 'an easy decision'],
  [/\ba lot on (my|your|his|her|our|their) plate\b/gi, 'a lot of things to do'],
  [/\b(?:at each other's throats)\b/gi, 'arguing'],
  [/\b(i'm|he's|she's) not feeling it\b/gi, '$1 not in the mood'],
  [/\b(sell|sold) (me|him|her|us|them) out\b/gi, (_, v, who) => `${v.toLowerCase() === 'sold' ? 'betrayed' : 'betray'} ${who}`],
  [/\bpass on (that|this|it)\b/gi, 'say no to $1'],
  [/\bwent (?:right |totally |completely )?over (my|his|her) head\b/gi, (_, w) => `was too complicated for ${{ my: 'me', his: 'him', her: 'her' }[w.toLowerCase()]}`],
  [/\b(?:grab|get) me a cold one\b/gi, 'bring me a cold beer'],
  [/\bgood to go\b/gi, 'ready'],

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

// The translator tends to drop a short sentence that shares a line with another,
// so each sentence is translated alone.
export function sentences(text) {
  // No lookbehind here: Safari before 16.4 cannot read it.
  const found = [];
  let from = 0;
  for (const gap of text.matchAll(/[.?!] +(?=[A-Z0-9])/g)) {
    const end = gap.index + 1;
    if (/\b(?:Mr|Mrs|Ms|Dr|St|Jr|Sr|vs)\.$/.test(text.slice(from, end))) continue;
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
