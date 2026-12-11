/**
 * Bumblebee Ball 2026 — verified stats, Run of Show, Resin Bee story,
 * all 12 months of HIVE Help, and personalized awards for all 10 OG HIVE
 * members + Izzy's Mom (alternating Nat / Izzy envelope ceremony).
 *
 * Single source of truth used by the 2027 Meeting Helper Ball deck
 * (`app/(app)/bumblebee-ball.tsx`) on BOTH Legacy HIVE and Tech HIVE.
 */

export type BallStat = {
  value: string;
  label: string;
  sublabel?: string;
};

export type BallAward = {
  id: string;
  orderLabel: string;
  reader: 'Nat' | 'Izzy' | 'Izzy & Lucas';
  presenter: string;
  memberName: string;
  nickname: string;
  badge?: string;
  awardTitle: string;
  teaserBullets: string[];
  statLine: string;
  highlights: string[];
  keepsakeNote: string;
  mcCue: string;
  isSurprise?: boolean;
};

export type BallAgendaItem = {
  time: string;
  title: string;
  detail: string;
  slideIndex: number;
};

export type BallMemoryCard = {
  id: string;
  title: string;
  month: string;
  caption: string;
  kind: 'spca' | 'swagDrop' | 'buzz' | 'milestone';
  emoji?: string;
};

export const BALL_EVENT_META = {
  title: 'The 2026 Bumblebee Ball',
  subtitle: 'Year One Celebration · 2027 HIVE Preview',
  dateLabel: 'Sun, Dec 20 · 5-8pm',
  location: '10816 Passion Vine Ct',
  refreshments: 'Light refreshments provided',
  legacyKickoff: 'Wed, Jan 13',
  techRelaunch: 'Thu, Jan 21',
  ldlLaunch: 'Sun, Jan 31',
  substackIssue1: 'Fri, Jan 1',
  legacyCutoff: 'Thu, Dec 31 (midnight PT)',
} as const;

export const BALL_AGENDA: BallAgendaItem[] = [
  {
    time: '5:00-5:30pm',
    title: 'Arrival, Sparkle & Remote Video Check',
    detail: 'Light refreshments, dress-up photos, and remote guests joining in-app (Legacy & Tech HIVE).',
    slideIndex: 0,
  },
  {
    time: '5:30-5:40pm',
    title: 'Opening Act: Izzy Star Live Comedy',
    detail: 'Quick welcome toast, then Izzy warms up the room with live stand-up.',
    slideIndex: 2,
  },
  {
    time: '5:40-6:00pm',
    title: '2026 Year in Review & Huge Thank-Yous',
    detail: 'Verified stats, 2026 photo reel, all 12 months of HIVE Help, and heartfelt shout-outs.',
    slideIndex: 3,
  },
  {
    time: '6:00-6:15pm',
    title: '2027 Glow-Up & SYAS Galaxy Live Preview',
    detail: 'Live in-slide preview of 2027 Kanban Dashboard, Boards, Calendar, Honey Pot & SYAS.',
    slideIndex: 7,
  },
  {
    time: '6:15-6:35pm',
    title: 'Refill & Mystery Intermission ✨',
    detail: 'Top off glasses, grab a seat around the edges, and wait for the lights to dim…',
    slideIndex: 9,
  },
  {
    time: '6:35-7:25pm',
    title: 'The Resin Bee Story & 2026 Awards (Nat ↔ Izzy)',
    detail: 'Wax-sealed envelopes, alternating presenters, paper certificates & resin bee keepsakes.',
    slideIndex: 10,
  },
  {
    time: '7:25-8:00pm',
    title: 'Tech HIVE Shout-Out, Final Toast & Group Photo',
    detail: 'Toast OG HIVE + Tech HIVE together and welcome 2027!',
    slideIndex: 22,
  },
];

export const BALL_2026_STATS: BallStat[] = [
  { value: '73', label: 'HD Wishes Shared', sublabel: '21 fulfilled · 45 wish grants' },
  { value: '274', label: 'Skills Planted', sublabel: 'Growing in the Skills Garden' },
  { value: '253', label: 'Daily Swarm Answers', sublabel: 'Tiny windows into each other’s brains' },
  { value: '186', label: 'Board Threads', sublabel: '268 replies · 122 reactions' },
  { value: '15', label: 'HIVE Meetings', sublabel: '164 completed action items' },
  { value: '12', label: 'Monthly Newsletters', sublabel: '11 issues of The Buzz + Dec SYAS Issue #0' },
  { value: '$750', label: 'OG Honey Pot Raised', sublabel: 'Total before swag & tonight’s Ball' },
  { value: '162,500+', label: 'Lines of HIVE Code', sublabel: '78 events · ~3,500 cups of tea' },
];

export const BALL_MEMORY_CARDS: BallMemoryCard[] = [
  {
    id: 'spca',
    title: 'Two Carloads for Nevada SPCA',
    month: 'Aug-Sept 2026',
    caption: 'Jovi, Lucas, and Leo in his handmade bee costume delivering mountains of HIVE Help shelter donations.',
    kind: 'spca',
  },
  {
    id: 'swagDrop',
    title: 'HIVE Swag Moments (Drop Photos Here!)',
    month: 'Fall 2026',
    caption: 'Hoodies, mugs, notebooks, tees & more funded through OG HIVE — click “+ Add HIVE swag & 2026 photos” above to drop your member swag pics right in!',
    kind: 'swagDrop',
    emoji: '📸',
  },
  {
    id: 'buzz',
    title: '12 Monthly Newsletters',
    month: 'Jan-Dec 2026',
    caption: 'Eleven issues of The Buzz plus Issue #0 of our new Saved You a Seat Studios Substack — documenting every wild breakthrough.',
    kind: 'buzz',
  },
  {
    id: 'milestones',
    title: 'Real-Life Magic Between Meetings',
    month: 'All Year',
    caption: '30+ global casting sends · Izzy’s Creative Cockpit · Brittany’s wedding · Nat & Lucas engaged · Circus Couture · Tap lessons · Meal Train!',
    kind: 'milestone',
    emoji: '✨',
  },
];

export const BALL_HIVE_HELP_12_MONTHS = [
  { month: 'Jan', title: 'Box o’ Beanies (“Nat Hat”)', detail: 'Kicked off the year collecting & gifting cozy beanies for cancer patients.' },
  { month: 'Feb', title: 'Queen Bee Launch Rally', detail: '30+ global casting sends in under a week + launching CharleeShae.com.' },
  { month: 'Mar', title: 'St. Jude’s Ranch & Food Rescue', detail: 'Donation drive spotlight + Sara boxing up engagement Paymon’s catering for unhoused neighbors.' },
  { month: 'Apr', title: 'First Monthly Donation Swap', detail: 'Launched monthly bring-what-you-don’t-need swaps with leftovers donated to charity.' },
  { month: 'May', title: '15-Minute Act of Kindness', detail: 'Bite-sized help logged across neighbors, friends, sidewalks, pets & projects.' },
  { month: 'June', title: 'Pay It Behind (Round 1)', detail: 'Buying coffee or treats for the person behind you in line (or lending a hand).' },
  { month: 'July', title: 'Pay It Behind (Round 2)', detail: 'Voted to keep the Pay It Behind kindness chain rolling all summer.' },
  { month: 'Aug', title: 'Shelter Donation Mountain', detail: 'Mountains of human & animal shelter donations → 2 full carloads to Nevada SPCA w/ Leo!' },
  { month: 'Sept', title: 'Pick Up Trash on Your Walk', detail: 'Low-pressure, immediate neighborhood care whenever we stepped outside.' },
  { month: 'Oct', title: 'Meal Train Pt. 1: Containers', detail: 'Collected clean plastic to-go containers to prep for winter meals.' },
  { month: 'Nov', title: 'Meal Train Pt. 2: Pantry + Beanies', detail: 'Italian canned goods & non-perishables at Friendsgiving + Box o’ Beanies Round 2.' },
  { month: 'Dec', title: 'Meal Train Pt. 3 + “Feed the Feeders”', detail: 'Sat, Dec 12 cooking & delivering warm meals across Vegas — inspired by Laura’s “feed the feeders” spark!' },
];

export const BALL_THANK_YOUS = [
  'OG HIVE: Thank you for saying yes to a wild social experiment back in January — thank you from the bottom of my heart, and the sides, and the top, and the middle.',
  'App Testers: Thank you for testing the app a million times (even when you hate texting in apps!), reporting bugs, and turning a rough prototype into a real home.',
  'Charlee, Ollie & Brittany: Year 1 would not exist without your muscles, sparkle, laughter, and heart. Sad we won’t be seeing you at monthly HIVE meetings, but we’re so excited to see what we create together on our monthly Last Day Libations craft, cocktail & consciousness nights!',
  'Remote & Extended Family: Nic in Washington, Ems in the Philippines, Izzy’s mom cheering from the mailing list, and our whole Tech HIVE crew — you proved HIVE is way bigger than one room.',
];

export const BALL_2027_HIGHLIGHTS = [
  {
    emoji: '👑',
    title: 'Queen Bee Returns (Feb-Nov)',
    bullets: [
      'Jan sets goals, SYAS Ethos & dues together.',
      'Feb-Nov: one Queen Bee drawn each month to get unstuck.',
      'Dec: Bumblebee Ball celebrates the whole year!',
    ],
  },
  {
    emoji: '🐝',
    title: '10-Seat Annual Vintage',
    bullets: [
      'Legacy HIVE stays capped at 10 committed members all year.',
      '~4 hours/month: 2h meeting + 2h helping each other.',
      '2026 freezes intact; HIVE Approved carries forward with 🐝.',
    ],
  },
  {
    emoji: '📋',
    title: 'Focused, Streamlined App',
    bullets: [
      'New Kanban-style Dashboard (Board / List / Calendar views).',
      'One clean Boards home: HIVE Help, HIVE Approved (🐝), Discussion.',
      'Away/OOO Calendar, Add to Calendar & opt-in SMS reminders.',
    ],
  },
  {
    emoji: '🍯',
    title: 'Built-In Honey Pot + SYAS World',
    bullets: [
      'Read-only auto-reconciled Honey Pot ledger (zero manual balancing).',
      'Clean ties to Tech HIVE, Last Day Libations & our SYAS Substack.',
      'Connects with whatever else you’re collaborating on with Nat & Lucas (like Fine Pointe Beauty, Whelan Partners & other Saved You a Seat Studios projects!).',
    ],
  },
];

export const BALL_SYAS_GALAXY = [
  {
    badge: 'Fri, Jan 1',
    title: 'Saved You a Seat Studios Substack',
    tagline: 'Issue #1 drops New Year’s Day',
    bullets: [
      'Replaces the standalone HIVE newsletter with one monthly SYAS dispatch.',
      'Tech, AI, community gatherings & everything Nat & Lucas are building.',
    ],
    tone: '#7B5418',
  },
  {
    badge: 'Wed, Jan 13',
    title: 'Legacy HIVE 2027 Kickoff',
    tagline: 'Deeper connections · Queen Bee focus · 10 seats',
    bullets: [
      'Our original Vegas circle, evolved for deeper follow-through.',
      'Interest window stays open through Thu, Dec 31 (midnight PT).',
    ],
    tone: '#C99E49',
  },
  {
    badge: 'Thu, Jan 21',
    title: 'Tech HIVE 2027 Relaunch',
    tagline: 'Remote-friendly · Rolling intake · New Treasurer',
    bullets: [
      'Async tech & AI playground with Laura Callahan stepping in as Treasurer.',
      'Space-Slate & Gold Twin Crest branding, built-in Honey Pot & rolling year-round doors.',
    ],
    tone: '#223042',
  },
  {
    badge: 'Sun, Jan 31',
    title: 'Last Day Libations @ Passion Vine',
    tagline: 'Cocktails · Crafts · Consciousness & Cats',
    bullets: [
      'Last day of every month — zero formal HIVE commitment required.',
      'Plus easy bridges into Fine Pointe Beauty, Whelan Partners & everything else in the Saved You a Seat Studios world.',
    ],
    tone: '#6B4E3D',
  },
];

export const BALL_RESIN_BEE_STORY = {
  headline: 'Sealed in Resin: Why Wax Seals & Real Bees',
  bullets: [
    'Honest confession: I started pricing Dundie-style trophy statues, then realized they’re ridiculously expensive and nobody wants a dusty plastic trophy on their shelf.',
    'So we went way more us: nice printable certificates paired with wax-sealed reveal envelopes — plus a real bee preserved in resin (clip, necklace, or keychain).',
    'Partly, yes, because I genuinely just love putting dead things in resin. That is a documented fact about me.',
    'Every bee was preserved with care — nothing wasted, suspended forever.',
    'Tonight, Year 1 of OG HIVE gets sealed right alongside them: messy, glittery, hilarious, gloriously text-averse, and completely real — and everyone carries a piece of it forward.',
  ],
};

export const BALL_OG_AWARDS: BallAward[] = [
  {
    id: 'izzy',
    orderLabel: '#1',
    reader: 'Nat',
    presenter: 'Nat hands certificate & resin bee',
    memberName: 'Isabelle Star',
    nickname: 'Izzy',
    badge: 'Reader: Nat',
    awardTitle: 'The Creative Cockpit & Chaos-to-Clarity Award',
    teaserBullets: [
      'Answered 32 Daily Swarms (#2 in the whole HIVE!) & planted 39 Skills',
      'Inspired dozens of HIVE app upgrades with fearless product feedback',
      'Filed an End-of-Month check-in early… straight from Hawaii',
      'Built an entire studio out of a spare room & opened tonight with live comedy!',
    ],
    statLine: '32 Daily Swarms (#2!) · 39 Skills Planted · 19 Actions Done · 3 Wishes Fulfilled',
    highlights: [
      'Inspired dozens of HIVE app upgrades with fearless feedback (earned an official Buzz bouquet bow).',
      'Transformed a spare bedroom into the Creative Cockpit Studio with spreadsheets, power tools & the whole HIVE.',
      'Gifted Nat adorable bee keychains & mushy bookmarks, filed an early survey from Hawaii, and kicked off tonight’s Ball with stand-up comedy!',
    ],
    keepsakeNote: 'Wax-sealed certificate + Resin Bee keepsake',
    mcCue: 'READER: NAT. Open Envelope #1! After Izzy accepts, stay right up front together — next slide is the bonus award for Izzy’s Mom, and then Izzy opens Envelope #2!',
  },
  {
    id: 'izzys-mom',
    orderLabel: '#1B (Bonus!)',
    reader: 'Nat',
    presenter: 'Hand to Izzy to take home to her Mom!',
    memberName: 'Izzy’s Mom',
    nickname: 'Izzy’s Mom',
    badge: 'Bonus Onlooker Award · Reader: Nat',
    awardTitle: 'The Most Supportive Onlooker Award',
    teaserBullets: [
      'Personally asked to be added to the HIVE mailing list',
      'Avid reader of every single monthly dispatch from afar',
      'Has been a loyal, glowing cheerleader in our corner all year long!',
    ],
    statLine: '100% Newsletter Devotion · Honorary HIVE Cheerleader of 2026',
    highlights: [
      'Asked to join the HIVE mailing list so she could follow every adventure.',
      'Avidly read our newsletters and cheered for every member from afar.',
      'Izzy — please take this certificate home to your mom with our biggest love!',
    ],
    keepsakeNote: 'Wax-sealed certificate for Izzy to gift her Mom',
    mcCue: 'READER: NAT. Hand this bonus certificate to Izzy to take home to her mom — then hand Izzy Envelope #2!',
  },
  {
    id: 'fin',
    orderLabel: '#2',
    reader: 'Izzy',
    presenter: 'Nat hands certificate & resin bee',
    memberName: 'Infiniti Eaglin',
    nickname: 'Fin',
    badge: 'Reader: Izzy · Presenter: Nat',
    awardTitle: 'The Fearless Day-1 Jump & Showstopper Award',
    teaserBullets: [
      'Volunteered to be Queen Bee at her VERY FIRST HIVE meeting',
      'Did long day trips gallivanting all over with Nat to get Sharon registered',
      'Shared 7 HD Wishes, planted 12 Skills & teamed up on Box o’ Beanies',
      'Just blew the roof off the living room with tonight’s surprise showcase!',
    ],
    statLine: '7 HD Wishes Shared · 12 Skills Planted · 2 Wishes Granted · 100% Heart',
    highlights: [
      'Bravely accepted the Queen Bee crown on her very first night in OG HIVE.',
      'Nat’s big “Doomsday” project was getting Sharon registered — Fin did long day trips gallivanting all over with Nat to sort it out (it literally wouldn’t have happened without her!).',
      'Watched Passion Vine during travels, teamed up on Box o’ Beanies, and delivered tonight’s unforgettable surprise pole dance showcase!',
    ],
    keepsakeNote: 'Wax-sealed certificate + Resin Bee keepsake',
    mcCue: 'READER: IZZY opens Envelope #2; NAT hands Fin her certificate & resin bee while the room cheers her showcase!',
  },
  {
    id: 'charlee',
    orderLabel: '#3',
    reader: 'Nat',
    presenter: 'Izzy hands certificate & resin bee',
    memberName: 'Charlee Shae',
    nickname: 'Charlee',
    badge: '2026 Send-Off · Reader: Nat',
    awardTitle: 'The Global-Send & Skill-Garden Queen Award',
    teaserBullets: [
      'Planted 47 Skills in the Garden (#2 in the entire HIVE!)',
      'Blasted 30+ international casting submissions in under one week as Feb Queen Bee',
      'Answered 25 Daily Swarms, granted 5 Wishes & launched CharleeShae.com',
      'Always shows up as a huge support in Nat’s life — and on stage at Circus Couture!',
    ],
    statLine: '47 Skills Planted (#2!) · 25 Daily Swarms · 5 Wishes Granted · 20 Replies',
    highlights: [
      'Inaugural February Queen Bee who went from afraid to hit send to submitting her duo straps act across the globe & launching CharleeShae.com.',
      'Dazzled us at Circus Couture, auditioned for Cirque, and showed up with power tools for Izzy’s studio.',
      'Thank you for always being such a big support in Nat’s life in general — sad to see you step away from monthly HIVE meetings, can’t wait to craft, sip cocktails & talk consciousness at Last Day Libations!',
    ],
    keepsakeNote: 'Wax-sealed certificate + Resin Bee keepsake',
    mcCue: 'READER: NAT opens Envelope #3; IZZY hands Charlee her certificate & resin bee. Big warm hug!',
  },
  {
    id: 'ollie',
    orderLabel: '#4',
    reader: 'Izzy',
    presenter: 'Nat hands certificate & resin bee',
    memberName: 'Oliver Parkinson',
    nickname: 'Ollie',
    badge: '2026 Send-Off · Reader: Izzy',
    awardTitle: 'The Muscle, Money & Tap-Dancing Wish-Granter Award',
    teaserBullets: [
      'Tied for #1 Wish-Granter across the entire HIVE (7 Wishes Granted!)',
      'Guarded OG HIVE’s $750 Honey Pot all year as inaugural Treasurer',
      'Made a HIVE wish to learn tap dancing — and turned it into months of tap lessons together!',
      'Brought power tools for Izzy’s studio & faithfully hung Brittany’s flamingo!',
    ],
    statLine: '7 Wishes Granted (Tied #1!) · $750 Honey Pot Guarded · 24 Skills Planted',
    highlights: [
      'OG HIVE’s inaugural Treasurer and resident Beefcake / Chemist / Trapeze Porter — tied for #1 Wish-Granter!',
      'Turned his HIVE wish to learn tap dancing into months of tap lessons together!',
      'Brought power tools to Izzy’s studio, sanded 50 years of paint off a Land Cruiser, hunted bottle-walking bottles, and faithfully hung Brittany’s flamingo!',
    ],
    keepsakeNote: 'Wax-sealed certificate + Resin Bee keepsake',
    mcCue: 'READER: IZZY opens Envelope #4; NAT hands Ollie his certificate & resin bee. Shout out the tap lessons!',
  },
  {
    id: 'brittany',
    orderLabel: '#5',
    reader: 'Nat',
    presenter: 'Izzy hands certificate & resin bee',
    memberName: 'Brittany Rucci',
    nickname: 'Brittany',
    badge: '2026 Send-Off · Reader: Nat',
    awardTitle: 'The Golden Brow Fairy & Heart-of-the-Hangs Award',
    teaserBullets: [
      'The exact reason OG HIVE pivoted from a strict start into Hummdingers, creativity & monthly HIVE Hangs!',
      'Hosted Vision Board & 3MIQ Craft Night & blessed Charlee’s brows with PMU magic',
      'Logged 20 replies, 18 reactions, 3 Wishes Fulfilled & 12+ stunning wedding photos on the Brag Board',
      'Lived her Daily Swarm motto all year: “Making the room beautiful is part of it.”',
    ],
    statLine: '20 Replies · 18 Reactions · 3 Wishes Fulfilled · 12+ Brag-Board Wedding Photos',
    highlights: [
      'Sparked OG HIVE’s pivot toward Hummdingers, creativity, fun, connection & monthly HIVE Hangs — AND hosted Vision Board Craft Night!',
      'Kicked off January with a HIVE moving day, blessed Charlee’s brows, and pulled off a magical September wedding with fairy lights.',
      'Sad to see you step away from monthly HIVE meetings — can’t wait to craft, sip cocktails & talk consciousness with you at Last Day Libations!',
    ],
    keepsakeNote: 'Wax-sealed certificate + Resin Bee keepsake',
    mcCue: 'READER: NAT opens Envelope #5; IZZY hands Brittany her certificate & resin bee. Toast the newlywed!',
  },
  {
    id: 'sara',
    orderLabel: '#6',
    reader: 'Izzy',
    presenter: 'Nat hands certificate & resin bee',
    memberName: 'Sara Cee',
    nickname: 'Sara',
    badge: 'Reader: Izzy · Presenter: Nat',
    awardTitle: 'The Queen of Doomsday & Grounding Heart Award',
    teaserBullets: [
      'Literally keeps Nat & Lucas alive — groceries, meal prep & house-sitting whenever they travel!',
      'Now plant- and puppy-sits for Charlee & Ollie too',
      'Boxed up leftover engagement Paymon’s food for unhoused neighbors (sparking our Meal Train!)',
      'Conquered a month in Europe & named September “Doomsday” — getting 20-year tasks done!',
    ],
    statLine: '3 Wishes Fulfilled · 4 Wishes Granted · 8 Actions Done · 100% IRL Heart',
    highlights: [
      'Keeps Nat & Lucas alive and their house running (groceries, meal prep & house-sitting) — and now plant/puppy-sits for Charlee & Ollie too!',
      'Boxed up engagement-party Paymon’s catering for unhoused neighbors, sparking our HIVE Help Meal Train spirit.',
      'Brought calm grounding magic to Izzy’s studio build, conquered Europe, and accidentally named September “Doomsday”!',
    ],
    keepsakeNote: 'Wax-sealed certificate + Resin Bee keepsake',
    mcCue: 'READER: IZZY opens Envelope #6; NAT hands Sara her certificate & resin bee. Proof you never need to live in an app to carry the HIVE!',
  },
  {
    id: 'meg',
    orderLabel: '#7',
    reader: 'Nat',
    presenter: 'Izzy hands certificate & resin bee',
    memberName: 'Meghan Campbell',
    nickname: 'Meg',
    badge: 'Reader: Nat · Presenter: Izzy',
    awardTitle: 'The Fastest Jump-In-With-Both-Feet Award',
    teaserBullets: [
      'Joined in August and jumped straight into BOTH OG HIVE and Tech HIVE',
      'Dialed into HIVE remotely from abroad with barely a bar of cell reception',
      'Granted 2 Wishes right out of the gate & brought breathwork + AI brilliance',
      'Borrowed Nat’s guitar — accidentally breaking a 20-year curse to finally get it restrung!',
    ],
    statLine: 'Dual-HIVE Dynamo (OG + Tech) · 2 Wishes Granted Fast · 1 Guitar Miracle',
    highlights: [
      'Joined in August and immediately dove into both OG HIVE and Tech HIVE — even dialing in from abroad.',
      'Borrowed Nat’s guitar and accidentally sparked the historic miracle of getting it restrung after twenty years.',
      'Brought breathwork, AI brilliance, and instant sisterhood energy straight into the room.',
    ],
    keepsakeNote: 'Wax-sealed certificate + Resin Bee keepsake',
    mcCue: 'READER: NAT opens Envelope #7; IZZY hands Meg her certificate & resin bee!',
  },
  {
    id: 'nic',
    orderLabel: '#8',
    reader: 'Izzy',
    presenter: 'Live on Remote Video (Mailed to WA!)',
    memberName: 'Nic Munson',
    nickname: 'Nic',
    badge: 'Joining Live · Reader: Izzy',
    awardTitle: 'The Ninja Spreadsheet & Long-Distance Heartbeat Award',
    teaserBullets: [
      'Logged #2 most replies (23), #2 most reactions (21) & #2 most wishes (9) — from 1,100 miles away!',
      'Secretly orchestrated Lucas’s Vegas proposal to Nat with ninja spreadsheets',
      'Introduced Scrum retrospectives & donated mountains of yarn for Box o’ Beanies',
      'Officially named “most supportive human of all time” in The Buzz!',
    ],
    statLine: '23 Replies (#2!) · 21 Reactions (#2!) · 9 Wishes (#2!) · 4 Wishes Granted',
    highlights: [
      'Secretly orchestrated Lucas’s Vegas proposal to Nat with ninja spreadsheets and rallied the entire village.',
      'Introduced Scrum retrospectives to OG HIVE and donated mountains of yarn for Box o’ Beanies.',
      'Zoomed in faithfully from Washington while caregiving with endless grace — officially “most supportive human of all time.”',
    ],
    keepsakeNote: 'Mailed ahead to WA — open live on video!',
    mcCue: 'READER: IZZY opens Envelope #8! Turn toward Remote Video so everyone cheers while Nic holds up her mailed resin bee!',
  },
  {
    id: 'lucas',
    orderLabel: '#9',
    reader: 'Nat',
    presenter: 'Izzy hands certificate & resin bee',
    memberName: 'Lucas Whelan',
    nickname: 'Lucas',
    badge: 'Reader: Nat · Presenter: Izzy',
    awardTitle: 'The Grand Beekeeper & 162k-Line Vibe-Coder Award',
    teaserBullets: [
      'Tied for #1 Wish-Granter (7 Wishes!) · #2 Actions Done (31) · #2 Board Posts (24)',
      'Engineered 162,500+ lines of HIVE code from scratch & taught Nat to code',
      'Hauled 2 carloads to Nevada SPCA with Jovi & Leo in his bee costume',
      'Matched sweaters with Belvedere & pulled off the surprise engagement of the year!',
    ],
    statLine: '7 Wishes Granted (Tied #1!) · 31 Actions Done (#2!) · 162,500+ Lines of Code',
    highlights: [
      'Built the HIVE app from scratch, taught Nat to code, and shipped Quantum Oracle & Nellie along the way.',
      'Served as official Beekeeper and hauled two carloads of Nevada SPCA donations with Jovi and Leo.',
      'Pulled off the engagement of the year surrounded by the HIVE — and tied for #1 Wish-Granter!',
    ],
    keepsakeNote: 'Wax-sealed certificate + Resin Bee keepsake',
    mcCue: 'READER: NAT opens Envelope #9; IZZY hands Lucas his certificate & resin bee — then Izzy & Lucas grab Envelope #10!',
  },
  {
    id: 'nat',
    orderLabel: '#10',
    reader: 'Izzy & Lucas',
    presenter: 'Izzy & Lucas present Surprise Finale!',
    memberName: 'Nat Walstead',
    nickname: 'Nat',
    badge: 'Surprise Finale · Izzy & Lucas',
    awardTitle: 'The Founder Who Actually Did The Thing Award',
    teaserBullets: [
      '138 Posts · 163 Replies · 155 Daily Swarms · 62 Skills · 65 Actions · 12 Newsletters',
      'Learned to code on a broken ankle & shipped 162,500+ lines of HIVE code with Lucas!',
      'Finished her novel (A Pandemic Loop), made Leo’s bee costume & created custom HIVE swag (hoodies, mugs, notebooks, tees & more)',
      'Poured real bees in resin for all of us & built a galaxy where everyone has a seat!',
    ],
    statLine: '162,500+ Lines of Code · 12 Newsletters · 155 Daily Swarms · ~3,500 Cups of Tea',
    highlights: [
      'Refused to let an Asimov-inspired dream collect dust — turned it into OG HIVE, Tech HIVE & Saved You a Seat Studios.',
      'Finished her novel (A Pandemic Loop), learned to code on a broken ankle, made Leo’s dog-mascot bee costume, and created custom HIVE swag (hoodies, mugs, notebooks, tees & more).',
      'Poured real bees in resin for every single one of us and built a table where everyone has a seat.',
    ],
    keepsakeNote: 'Wax-sealed certificate + Queen Bee Resin Keepsake',
    mcCue: 'SURPRISE FINALE! Izzy & Lucas open Envelope #10 and present it to Nat!',
    isSurprise: true,
  },
];

export const BALL_TECH_SHOUTOUTS = [
  { name: 'Laura Callahan', note: 'Stepping up as 2027 Tech HIVE Treasurer — AND sparked our “feed the feeders” idea for our final HIVE Help!' },
  { name: 'Emmeline (“Ems”) dela Paz', note: 'Keeps our design/brand magic humming from the Philippines and helps Nat digitally with so much behind the scenes!' },
  { name: 'Steele Rutherford', note: 'Shipped Watch Wink and AI music/social workflows.' },
  { name: 'Kelly Hodsdon', note: 'Launched the Less Miserable Tech podcast (Backchannel 01!).' },
  { name: 'Brietta Easterlin & Kirk Wallace', note: 'Bringing bright builder energy into our Thu, Jan 21 Tech HIVE relaunch!' },
];
