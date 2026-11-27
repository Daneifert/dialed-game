// Original spectrum pairs for Dialed, one "Left | Right" per line. Add or edit lines freely.
//
// What makes a good pair: both ends are degrees of ONE quality, and that quality is broad enough
// that you could place almost anything on it (a food, a person, a movie, a feeling). Avoid pairs
// whose ends are two narrow categories ("Sounds like a dinosaur | Sounds like a cereal"): a clue
// only fits if it lands in one of two small buckets, and the middle of the dial means nothing.
export type Card = { left: string; right: string };
// Pack art: two colours and a background pattern. The illustration itself is drawn by the client
// (public/pack-art.js), keyed by pack id; the emoji is a fallback.
export type Art = { emoji: string; a: string; b: string; pattern: "stripes" | "dots" | "grid" | "checks" | "waves" | "rays" };
export type Deck = { id: string; name: string; blurb: string; art: Art; cards: Card[] };

function parse(block: string): Card[] {
  return block
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"))
    .map((l) => {
      const [left, right] = l.split("|").map((x) => x.trim());
      return { left, right };
    });
}

// Broad, simple scales. The default pack: easiest to clue, best for a first game.
const CLASSICS = parse(`
Forget it by lunch | Remember it forever
Costs pocket change | Costs a fortune
Been around forever | Invented yesterday
Fits in your hand | Bigger than a house
Barely a whisper | Ear-splitting
Snail's pace | Blink and you miss it
Squishy | Rock solid
Zen | Total chaos
Two-step process | Needs a flowchart
Couch-potato energy | Overachiever energy
Bad omen | Good omen
Your doctor would sigh | Your doctor would cheer
Kid stuff | Grown-up stuff
Mood killer | Swoon-worthy
Feels like a hug | Gives you nightmares
Sweatpants | Black tie
Terrible idea | Genius idea
Nobody's heard of it | Everyone's heard of it
Hard to look at | Easy on the eyes
Filthy | Squeaky clean
Straight from nature | Made in a lab
Snooze fest | Adrenaline rush
Totally ridiculous | Dead serious
Anyone can make it | Takes a master
Light as a feather | Heavy as a fridge
Rule follower | Rule breaker
Introvert thing | Extrovert thing
Party trick | Life skill
Daily essential | Pure luxury
Neat and tidy | Absolute mess
Saw it coming | Never saw it coming
Find it everywhere | Once in a blue moon
Piece of cake | Uphill battle
Over in a minute | Takes all day
Makes you cry | Makes you cheer
Total drag | Total blast
Saint | Scoundrel
Bone dry | Soaking wet
Glass half empty | Glass half full
Obviously fake | Obviously real
Well-mannered | Rude
Takes no courage | Takes real guts
Beginner-friendly | Experts only
Grandparent thing | Teenager thing
Spur of the moment | Planned for months
Fine in public | Keep it private
Dialed down | Turned up to eleven
Never again | Would do it again
Total waste | Totally worth it
Relaxing | Stressful
Indoor thing | Outdoor thing
Cute | Creepy
No big deal | A very big deal
Universally hated | Universally loved
Everyone agrees | Starts arguments
Childish | Mature
Safe bet | Long shot
Cozy | Itchy
Sounds made up | Sounds legit
Tame | Wild
Pitch black | Blinding
Feels cheap | Feels fancy
Soothing sound | Annoying sound
Better alone | Better together
Instant reward | Long-term payoff
Don't think twice | Overthink it
Comfort zone | Way outside your comfort zone
Easy to miss | Impossible to miss
Low effort | Maximum effort
Background noise | Center of attention
Gentle | Intense
Brand-new idea | Old news
Easy to share | Mine, all mine
Calm before the storm | The storm
Lasts a second | Lasts a lifetime
Feels illegal | Totally wholesome
Little treat | Big reward
Easy to love | Hard to love
Leave it alone | Can't stop touching it
Not my style | Exactly my style
`);

const EVERYDAY = parse(`
Belongs in a museum | Belongs in a landfill
Feels like Monday | Feels like Friday
Tiny inconvenience | Ruins your whole week
Needs a manual | A toddler could do it
Worth the line | Not worth the line
Sweater weather | Sunscreen weather
Background character | Main character
Easy to draw | Impossible to draw
Better as a kid | Better as an adult
Old-fashioned | Futuristic
Fine to eat cold | Must be eaten hot
Small talk topic | Deep talk topic
Cheap thrill | Once-in-a-lifetime thrill
Great gift | Regift immediately
Weeknight thing | Special-occasion thing
Fun to watch | Fun to do
Ages like milk | Ages like wine
Fits in a pocket | Needs a truck
Morning-person thing | Night-owl thing
Do it alone | Do it with a crowd
Instantly forgettable | Stuck in your head forever
City life | Country life
Safe to try at home | Leave it to the professionals
Easy to fake | Impossible to fake
Should be free | Worth paying for
Hidden talent | Show-off talent
Clean job | Messy job
Rainy-day thing | Sunny-day thing
Superpower nobody wants | Superpower everyone wants
Sounds relaxing | Sounds stressful
Quirky habit | Alarming habit
Mild | Face-melting
Trend that faded | Trend that stuck around
Short trip | Epic journey
Fine to bring up at dinner | Never bring up at dinner
Calm job | High-pressure job
Makes you sleepy | Wakes you right up
Indoor-cat energy | Golden-retriever energy
Hand-me-down | Brand new in the box
Small-town famous | Worldwide famous
Quick errand | All-day errand
One-hit wonder | Legend with a long career
Plan A | Last resort
Background music | Turn-it-up music
Built to last | Breaks if you look at it
Easy to learn | Takes a lifetime to master
Better in the movie | Better in the book
Would brag about it | Would hide it
Nice surprise | Nasty surprise
Lazy Sunday | Busy Monday
Feels new | Feels worn out
Everyone owns one | Hardly anyone owns one
Smells amazing | Smells awful
Easy to say | Tongue twister
Simple pleasure | Fancy pleasure
Takes two minutes | Takes two years
Good first impression | Bad first impression
Nobody misses it | Everyone misses it
Mostly harmless | Handle with care
Fun for a minute | Fun for hours
`);

const FAMILY = parse(`
Calm pet | Chaos pet
Grandma approves | Grandma faints
Bedtime story | Campfire scary story
Playground hero | Playground villain
Lunchbox treat | Lunchbox tragedy
Chore you don't mind | Chore you'd pay to skip
Easy game | Brain-melting game
Animal you'd hug | Animal you'd run from
Vegetable kids like | Vegetable kids hide
Silly name | Serious name
Tiny | Gigantic
Birthday-party must-have | Birthday-party disaster
Makes you giggle | Makes you scream
Good guy | Bad guy
Easy to share | Impossible to share
Smells delicious | Smells suspicious
Helpful robot | Robot uprising
Treasure | Junk
Snow-day thing | Heat-wave thing
Easy to pet | Do not pet
Sticky | Slippery
Gentle ride | Scream-your-lungs-out ride
Superhero | Supervillain
Nap-worthy | Party-worthy
Corny joke | Hilarious joke
Easy to take care of | Full-time job to take care of
Cozy book | Thrilling book
Cute | Fearsome
Quiet as a mouse | Loud as a marching band
Slow as a turtle | Fast as a rocket
Clean as a whistle | Muddy mess
Would make you brave | Would make you hide
Little-kid favorite | Big-kid favorite
Easy to spell | Hard to spell
Boring to wait for | Worth the wait
Too cold | Too hot
Makes you hungry | Makes you lose your appetite
Super fair | Totally unfair
Cheers you up | Makes you grumpy
Very soft | Very spiky
Allowed at dinner | Sent to your room
Rare as a unicorn | Common as a pigeon
Wakes the whole house | Nobody even notices
Sweet as candy | Sour as a lemon
Good listener | Never stops talking
Easy to find | Lost forever
Best day ever | Worst day ever
Tickles | Hurts
Brand-new toy | Broken toy
Magic | Totally ordinary
`);

const GROWNUPS = parse(`
Fine to text | Must call
Red flag | Green flag
Harmless fib | Relationship-ending lie
Reasonable splurge | Financial disaster
Office-appropriate | Meeting with HR
Neighbor you wave at | Neighbor you hide from
Adulting win | Adulting fail
Mild hangover | Never drinking again
Normal group-chat message | Gets you muted
Second-date topic | Tenth-date topic
Believable excuse | Terrible excuse
Worth the babysitter | Not worth the babysitter
Quiet exit | Dramatic exit
Midlife hobby | Midlife crisis
Polite at a wedding | Ruins the wedding
Karaoke crowd-pleaser | Karaoke room-clearer
Charming flaw | Dealbreaker
Cheap date | Expensive date
Weekend reset | Weekend wreck
Throwaway comment | Grudge for decades
Sensible purchase | 2 a.m. impulse buy
Potluck hero | Banned from potlucks
Workout you'd actually do | Workout you'd pay to skip
Friendly debate | Holiday-dinner argument
Petty complaint | Lawsuit-worthy
Laid-back boss | Micromanager
Tolerable commute | Soul-crushing commute
Low-maintenance | High-maintenance
Bucket-list adventure | Never in a million years
Life of the party | Leaves without saying goodbye
Relaxing vacation | Vacation you need a vacation from
Retirement dream | Retirement nightmare
Parenting win | Parenting fail
Replies in a minute | Replies in a month
Fashion statement | Fashion crime
Show you binge | Show nobody finishes
Mild roommate quirk | Lease-breaking roommate quirk
Organized adult | Barely holding it together
Fender bender | Call your lawyer
Easy to budget for | Budget destroyer
Would tell your mom | Would never tell your mom
Healthy habit | Guilty pleasure
Sounds romantic | Sounds exhausting
Fine at 25 | Fine at 65
Normal Saturday night | Story for the grandkids
`);

const SNACKS = parse(`
Fancy restaurant food | Gas-station food
Mild | Stinky
Fine on pizza | Crime on pizza
Healthy snack | Snack you hide from your doctor
Satisfying crunch | Sad and soggy
Leftovers you love | Leftovers you toss
Easy to cook | Kitchen catastrophe
Belongs in a sandwich | Should never touch bread
Smells better than it tastes | Tastes better than it smells
Kids' menu | Chef's tasting menu
Drink it hot | Drink it iced
Comfort food | Show-off food
Homemade | Microwave special
Sweet | Salty
Finger food | Needs a bib
Normal combo | Unhinged combo
Food you share | Food you guard
Simple seasoning | Spice-cabinet explosion
Everyday treat | Splurge-worthy treat
Light bite | Food coma
Acquired taste | Everyone loves it
Tastes fresh | Tastes stale
Breakfast-only | Good any time
Messy to eat | Neat to eat
Worth the calories | Not worth the calories
`);

const SCREEN = parse(`
Background TV | Can't look away
Feel-good | Ugly-cry
For kids | For grown-ups
Rewatchable forever | Watch once and done
Wholesome internet | Comment-section chaos
Guilty pleasure | Prestige
Short and sweet | Bring a pillow
Saw the twist coming | Twist that broke you
Useful app | Time-wasting app
Viral for a day | Internet legend
Cozy | Nightmare fuel
Great sequel | Unnecessary sequel
Fine on a phone | Needs a giant screen
Lovable villain | Hateable hero
Family movie night | After-the-kids-are-asleep
Based on a true story | Totally made up
Holiday classic | Holiday flop
Smart | Turn-your-brain-off
Spoilers are fine | Spoilers ruin everything
Hidden gem | Everyone's already seen it
Cringe | Iconic
Slow burn | Nonstop action
Better with friends | Better alone
Aged well | Aged badly
Easy to explain the plot | Impossible to explain the plot
`);

const WILD = parse(`
Good house pet | Should stay wild
Cuddly | Ouch, don't touch
Tiny critter | Enormous beast
Graceful | Clumsy
Brainy animal | Not-so-bright animal
Fierce predator | Total snack
Easy houseplant | Dies if you look at it
Cozy weather | Wild weather
Would make a great pet | Would eat your pet
Loud animal | Silent animal
Slowpoke | Speed demon
Normal-looking | Looks made up
Gentle giant | Tiny terror
Zoo favorite | Exhibit nobody visits
Great swimmer | Sinks like a rock
Harmless bug | Scream-and-run bug
Brave | Scaredy-cat
Camping weather | Stay-indoors weather
Lazy animal | Busy animal
Pretty | Ugly-cute
Easy to spot | Master of disguise
Lives alone | Lives in a huge group
Common in your town | Never seen one in real life
Smells nice outside | Smells awful outside
Peaceful place | Dangerous place
`);

const OFFICE = parse(`
Could be an email | Needs a meeting
Dream coworker | Nightmare coworker
Casual Friday | Black-tie Monday
Quick task | Career-defining project
Good office snack | Sad office snack
Five-minute meeting | Meeting that never ends
Fine from the couch | Must be in person
Reply-all worthy | Should've been a DM
Quiet desk | Open-office chaos
Entry-level | Corner office
Fun team-building | Painful team-building
Useful feedback | Vague feedback
Clean desk | Archaeological dig site
Five minutes early | Fashionably late
Inspiring boss | Clueless boss
Small slip-up | Career-ending mistake
Reasonable deadline | Impossible deadline
Friendly sign-off | Passive-aggressive sign-off
Job you'd do for free | Not for any amount of money
Good reason to leave early | Terrible reason to leave early
Coffee-fueled | Running on pure panic
Easy to automate | Needs a human
Impressive on a résumé | Leave it off the résumé
Boring job | Dream job
Low stakes | Everyone's watching
`);

const THROWBACK = parse(`
Totally retro | Totally modern
Childhood favorite | Collected dust
Fad that faded fast | Fad that came back
Cool when you were a kid | Still cool now
Ancient technology | Cutting-edge tech
Classic | Forgotten
Grandparents' slang | Teen slang
Embarrassing old photo | Iconic old photo
Old-school chore | Modern convenience
Vintage treasure | Junk from the attic
Before smartphones | After smartphones
Dated | Timeless
Nostalgic smell | Smell you'd rather forget
Your parents' music | Your kids' music
Antique | Brand new
Simpler times | Busier times
Aged gracefully | Aged terribly
Everyone had one | Only the rich kid had one
Miss it every day | Glad it's gone
Ahead of its time | Behind the times
Would bring it back | Leave it in the past
Your first one | Your latest one
Memory you treasure | Memory you'd delete
Cheap back then | Cheap now
Stood the test of time | Didn't last a year
`);

const DEEP = parse(`
Proven fact | Hot take
Pure luck | Pure skill
Born that way | Learned it
Small decision | Life-changing decision
Easy to forgive | Hard to forgive
Better to know | Better not to know
Happy accident | Total disaster
Looks harmless | Secretly dangerous
Clearly art | Definitely not art
Timeless idea | Passing trend
Bold move | Reckless move
Generous | Selfish
Head decision | Heart decision
Common sense | Rare wisdom
Probably a myth | Definitely history
Can't live without | Nice to have
Weird but true | Too good to be true
Kind lie | Brutal honesty
Ordinary day | Day you'll never forget
Worth the risk | Not worth the risk
Fair trade | Total rip-off
Comfortable silence | Awkward silence
Question with an answer | Question without one
Makes the world better | Makes the world worse
Nobody's fault | Everybody's fault
`);

export const DECKS: Deck[] = [
  { id: "classics", name: "Classics", blurb: "Broad and easy. Best for a first game", art: { emoji: "🎯", a: "#e8590c", b: "#ffa94d", pattern: "rays" }, cards: CLASSICS },
  { id: "everyday", name: "Everyday", blurb: "Something for everyone", art: { emoji: "☕", a: "#3b5bdb", b: "#6d8bff", pattern: "stripes" }, cards: EVERYDAY },
  { id: "family", name: "Family", blurb: "Kid-friendly", art: { emoji: "🎈", a: "#ff8a5b", b: "#ffc861", pattern: "dots" }, cards: FAMILY },
  { id: "grownups", name: "Grown-ups", blurb: "Adult life, nothing explicit", art: { emoji: "🥂", a: "#7048e8", b: "#b197fc", pattern: "grid" }, cards: GROWNUPS },
  { id: "snacks", name: "Snack Attack", blurb: "Food fights", art: { emoji: "🍕", a: "#f76707", b: "#ffd43b", pattern: "checks" }, cards: SNACKS },
  { id: "screen", name: "Screen Time", blurb: "Movies, TV, internet", art: { emoji: "🍿", a: "#d6336c", b: "#ff9ec4", pattern: "waves" }, cards: SCREEN },
  { id: "wild", name: "Wild Things", blurb: "Animals and nature", art: { emoji: "🦊", a: "#2b8a3e", b: "#8ce99a", pattern: "dots" }, cards: WILD },
  { id: "office", name: "Office Hours", blurb: "Work life", art: { emoji: "📎", a: "#1971c2", b: "#a5d8ff", pattern: "grid" }, cards: OFFICE },
  { id: "throwback", name: "Throwback", blurb: "Nostalgia", art: { emoji: "📼", a: "#c2255c", b: "#ffe066", pattern: "stripes" }, cards: THROWBACK },
  { id: "deep", name: "Deep Thoughts", blurb: "Big questions", art: { emoji: "🌙", a: "#1c2a6b", b: "#748ffc", pattern: "waves" }, cards: DEEP },
];

export const DEFAULT_DECKS = ["classics", "everyday"];
