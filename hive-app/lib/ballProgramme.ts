import stories from './ballWins2026.json';

// A single ordered set of room keys. The eight existing story IDs also work
// on a phone which joined an earlier rehearsal.
type Note = {
  key: string;
  label: string;
  part: string;
  title: string;
  lines: string[];
  footer?: string;
  win?: number;
  sealed?: boolean;
  reveal?: boolean;
};
const page = (id: string, part: string, title: string, lines: string[], footer?: string, label = title): Note =>
  ({ key: 'ball-2026-' + id, label, part, title, lines, footer });

const envelopes = ['1', '1B', '2', '3', '4', '5', '6', '7', '8', '9', '10'];
export const ballProgramme: Note[] = [
  page('welcome', 'Sunday, December 20  ◆  2026', 'The Bumblebee Ball', [
    'Grab a glass. Find a seat. Wave to the friends joining us from home.',
  ], 'Legacy HIVE  ◆  Tech HIVE', 'Welcome'),
  page('programme', '5 to 8 pm  ◆  Las Vegas', 'Tonight at the Ball', [
    'A toast, a few stories and the year we spent helping each other.',
    'A look inside 2027, then a little surprise.',
    'Sealed envelopes, the Right Family gift exchange and one very good group photo.',
  ], 'Keep your wrapped gift nearby.', 'Tonight'),
  page('opening', 'The floor is yours', 'Here’s to the first year', [
    'In January we tried an experiment. What would happen if we gave one person a whole roomful of help?',
    'Let’s hear from someone who was there that first night.',
  ], 'What do you remember about walking in?', 'Opening toast'),
  page('numbers', '2026  ◆  In numbers', 'What we did together', [
    '15 meetings. 164 things we said we’d do and did.',
    '186 conversations on the boards. 268 replies.',
    '12 months of HIVE Help, right here in our community.',
  ], 'And then there are the things we never thought to count.', 'In numbers'),
  page('memories', 'The memory reel', 'Take us back', [
    'A dog in a homemade bee costume. Two carloads for the Nevada SPCA.',
    'A new studio, a mug or a hoodie. If you’ve got a photo from this year, hold it up.',
  ], 'What happened just before the picture?', 'Memories'),
  ...stories.map(({ title }, win): Note => ({
    ...page(String(win + 1), '2026', title, []), win,
  })),
  page('help-one', 'HIVE Help  ◆  January to June', 'Little things we could do today', [
    'January & February  ·  A box of warm beanies and a push to send those first casting emails.',
    'March & April  ·  A drive for St. Jude’s Ranch, food rescue and our first donation swap.',
    'May & June  ·  Fifteen minutes of kindness, then picking up the tab for the person behind us.',
  ], undefined, 'HIVE Help · Jan–Jun'),
  page('help-two', 'HIVE Help  ◆  July to December', 'What we could do together', [
    'July & August  ·  Another round of paying it behind, then two carloads of shelter donations.',
    'September  ·  A bag for litter on the walks we were already taking.',
    'October, November & December  ·  Containers first, then pantry staples, then meals for our neighbors.',
  ], 'Who gave you an idea you’d like to try again?', 'HIVE Help · Jul–Dec'),
  page('thanks', 'From around the table', 'To the people who kept showing up', [
    'To the very first Bees, the friends who tested every version of the app, and everyone who made time from another time zone.',
    'Some of us will be back in January. Some will drop by for a craft night. Every one of you helped make this year.',
  ], 'Turn to someone and thank them for something specific.', 'Thank-yous'),
  page('legacy', 'Legacy HIVE  ◆  Wednesday, January 13', 'One Queen Bee each month', [
    'In January, ten people sit down together and name their goals for the year.',
    'From February through November, we draw one Queen Bee each month. That person brings a goal. The rest of us choose a next step and a date.',
    'Two hours together, two more helping each other or pitching in on HIVE Help. In December, we celebrate.',
  ], 'Interested in a 2027 seat? Let us know by December 31.', 'Legacy in 2027'),
  page('tech', 'Tech HIVE  ◆  Thursday, January 21', 'Bring the thing that’s stuck', [
    'We meet on Google Meet. Share a screen, show off a discovery or let someone else try what you built.',
    '“Will you test my new site?” goes on one card. Everyone in Tech HIVE gets tagged. Whoever can help can take it from there.',
  ], 'Tech HIVE stays open all year.', 'Tech in 2027'),
  page('studio', 'Saved You a Seat Studios', '“No more downloading 10 apps to be my friend!”', [
    'Switch between your HIVEs in the Studio. The board keeps promises, the calendar keeps dates, and Things We Know holds our shared ethos.',
    'HIVE Help, HIVE Approved and General Discussion give the conversations a home.',
  ], 'One place to come back to.', 'Inside the Studio'),
  page('intermission', 'Intermission', 'Make a little room', [
    'Top off your glass, find a seat around the edges and turn your attention to the floor.',
  ], 'A surprise from one of our own.', 'Special performance'),
  page('resin', 'Before the envelopes', 'Why a bee in resin?', [
    'It started with a search for little trophy statues. They were expensive, and who needs another plastic trophy to dust?',
    'Instead, each wax seal opens onto a story. Each real bee, carefully preserved in resin, is a little piece of our first year to carry home.',
  ], 'Let’s open the first envelope.', 'The resin bees'),
  ...envelopes.flatMap((number, index): Note[] => [
    { ...page('seal-' + (index + 1), 'The 2026 awards', 'Envelope ' + number, [], undefined, 'Envelope ' + number), sealed: true },
    { ...page('award-' + (index + 1), 'The 2026 awards', 'Envelope ' + number, []), reveal: true },
  ]),
  { ...page('tech-thanks', 'A round of applause', 'To our Tech Bees', [], undefined, 'Tech shout-outs'), reveal: true },
  page('right', 'The Right Family', 'Pick up a wrapped gift', [
    'Listen for LEFT and RIGHT as we catch up on everyone’s year. Each time you hear one, pass the gift in that direction.',
    'Keep the wrapping on until the story ends.',
  ], 'Reader, take it from here.', 'The Right Family'),
  page('exchange', 'Gift exchange', 'Draw a number', [
    'In number order, open a wrapped gift or choose one someone else has opened.',
    'If your gift moves on, it’s your turn again. Once a gift reaches its third owner, it stays put.',
  ], 'Let’s see what number one picked.', 'Gift exchange'),
  page('toast', 'One last toast', 'To the people at this table', [
    'Here’s to the friends who sat down beside us and said, “Let’s do it together.”',
    'Gather around for the photo. Let’s get the faces on the screen in there, too.',
  ], 'Alone you’re a bee. Together, we’re the H.I.V.E.', 'Toast & photo'),
];

export function opensWithBall(slug: string, requested: string | undefined, pacificDate: Date) {
  if (requested) return requested === '2026';
  const december = pacificDate.getFullYear() === 2026 && pacificDate.getMonth() === 11;
  return december && (slug === 'default' || (slug === 'tech' && pacificDate.getDate() === 20));
}
