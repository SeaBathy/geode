// Puzzles written for Geode. Four groups each, easiest first: tag | name | four words | words from the other groups that would also fit.
// check.mjs proves that each puzzle still has only one solution. Groups tagged ? only make sense in their own puzzle, so they are never mixed.
export interface Group { tag: string; name: string; words: string[]; also: string[] }

export const puzzles: Group[][] = `
food|Fruit|apple pear plum cherry
animal|Farm animals|cow pig sheep goat
sky|Weather|rain snow wind hail
colour|Colours|red blue green brown

body|Parts of the face|nose chin cheek eye
home|On a bed|pillow sheet blanket quilt
food|Hot drinks|tea coffee cocoa mocha
x|___ ball|foot snow basket base|eye

colour|Yellow things|banana lemon canary custard
?|White things|snow milk chalk swan
?|Red things|ruby tomato cherry poppy
?|Green things|grass lime frog emerald

animal|Birds|robin eagle owl swan
number|Numbers|three seven ten forty
time|Periods of time|hour week month second|minute
small|Very small|tiny mini little minute

land|Bodies of water|lake ocean river pond|sea
animal|Insects|ant wasp moth fly|bee
food|Vegetables|carrot leek onion pea
?|Sounds like a letter|sea tea bee why|pea

tool|Tools|hammer saw drill pliers
animal|Fish|tuna salmon cod trout|bass
x|Sun ___|flower shine burn light
music|Musical instruments|piano flute violin bass

sky|Planets|mars venus saturn earth|mercury
land|Ground underfoot|soil dirt mud clay|earth
stone|Metals|iron gold tin mercury
x|Ear ___|ring drum lobe wax

shape|Shapes|circle square triangle oval
food|Dips and sauces|ketchup pesto mustard gravy|salsa
dance|Dances|waltz tango salsa polka
x|Butter ___|fly cup milk scotch

clothes|Clothes|shirt dress skirt scarf|coat
land|At the beach|sand shell wave towel
hair|Done to hair|comb trim curl wash|wave
x|Rain ___|bow drop fall coat

food|Breakfast foods|toast cereal pancake porridge|egg
talk|Ways to speak|shout whisper mumble yell
?|Things with a shell|egg nut snail turtle
cook|Ways to cook|boil fry bake roast|toast

transport|Parts of a car|wheel engine brake door
game|In a pack of cards|king queen jack ace
game|Chess pieces|rook pawn bishop knight|king queen
x|___ board|key skate card surf

money|Money|coin bank purse cash|note
home|On a door|handle hinge lock knob|key bar
music|Written in music|note bar key clef|rest
rest|Take it easy|nap doze lounge rest

people|Family|aunt uncle cousin sister
home|Rooms|study kitchen bedroom hall|den
animal|Animal homes|nest den hive kennel
?|Hiding a number|stone often weight canine

animal|Baby animals|kitten cub foal calf
sky|In the night sky|galaxy comet planet meteor|star
food|Spread on bread|jam honey syrup cheese|jelly
x|___ fish|star jelly cat sword

game|Sports|tennis golf hockey rugby
plant|Trees|oak pine maple elm|palm
tool|In a toolbox|hammer screw file nail
body|Parts of a hand|palm thumb finger knuckle|nail

tech|Computer things|mouse screen keyboard printer
animal|Small furry animals|hamster rat gerbil vole|mouse
look|Look quickly|glance peek glimpse scan
x|Sun ___|set rise dial tan|screen

stone|Metals|copper steel bronze brass|silver
food|Fruit|lemon orange mango fig|lime
move|Go on foot|walk hike tiptoe stroll|step
x|Quick ___|sand silver step lime

school|In a classroom|pupil lesson desk chalk
feeling|Feelings|joy anger fear envy|pride
animal|Groups of animals|herd flock pack pride
body|Parts of an eye|iris lens lash lid|pupil

food|Made from dough|bread pizza bagel pretzel
plant|Flowers|tulip daisy lily poppy|rose
x|Water ___|fall melon proof wheel|lily
rise|Went up|rose climbed soared jumped

light|Gives light|lamp candle torch lantern
food|Goes on toast|butter honey cheese egg|jam
clothes|Footwear|boot sandal slipper sneaker|clog
block|Block up|clog plug dam jam

sky|Cold things|ice snow frost glacier
plant|Trees|oak pine birch maple|cherry
food|On a cake|candle icing cream cherry
x|Snow ___|man ball flake board

food|Drinks|juice water milk lemonade
home|Used for carrying|case trunk satchel basket|bag
shake|Tremble|shiver quiver wobble shudder|shake
x|Hand ___|shake bag made cuff

?|At the circus|clown acrobat juggler tent
x|___ paper|news sand wall toilet
camp|Camping kit|stove torch hammock compass|tent
?|Things with a tail|kite comet coin monkey

cook|Cooking verbs|chop stir whisk peel|grate
game|Card games|poker bridge snap rummy
?|Seen in a fireplace|log ash coal grate|poker
?|Things with keys|piano jailer map computer

x|Tooth ___|brush paste pick ache
royal|Royal things|throne palace robe castle|crown
?|Things to cross|road river border finger|bridge
?|A dentist's work|filling brace crown bridge

animal|Active at night|owl moth badger firefly|bat
game|Sports gear|puck net bat racket
?|Ways to catch fish|hook line trawl spear|net
noise|Loud noise|din uproar rumpus hubbub|racket

animal|Birds|heron stork finch robin|crane duck crow
build|On a building site|crane digger cement brick
low|Get down low|duck bend stoop squat
talk|Show off|crow brag boast gloat

food|Dairy|milk cheese butter cream
stone|Gems|ruby opal pearl jade
smile|Smile|grin smirk beam simper
x|Moon ___|light shine stone walk|beam

clothes|Fabrics|silk cotton wool linen
game|Tennis words|serve deuce volley ace|love net
tech|On the internet|web net site link
feeling|Affection|love care warmth fondness

clothes|Worn at the neck|scarf collar necklace choker|tie
art|Make a picture|sketch paint doodle trace|draw
number|Kinds of number|odd prime whole round|even
equal|Neither side ahead|tie level even draw

transport|Boating verbs|sail steer moor anchor|row paddle
school|In an office|stapler folder desk printer|file
line|Lines of things|row queue file column
?|At the swimming pool|goggles lane float paddle

noise|Dog noises|bark growl whine howl
plant|Parts of a tree|root branch trunk twig|bark leaf
body|Bones|skull rib femur pelvis|spine
school|Parts of a book|leaf cover spine index

clothes|Jewels to wear|bracelet brooch earring tiara|ring
noise|What bells do|chime toll peal clang|ring
time|Parts of a clock|hand face gear pendulum|dial
talk|Use a phone|ring call dial text

?|Made of glass|window lens mirror marble|beaker goblet
home|To drink from|mug glass beaker goblet|cup
prize|Prizes|cup medal trophy ribbon
steal|Steal|rob loot swipe pinch|mug

lock|Keep shut|bolt lock latch bar
fast|Move fast|sprint race hurry zoom|bolt dash
school|Punctuation|comma colon hyphen bracket|dash
small|A little, in a recipe|pinch drop dash sprinkle

time|Seasons|spring summer autumn winter
move|Jump|hop leap bound skip|spring vault
land|Water comes from it|well tap cloud pump|spring
money|Keeps valuables safe|bank safe vault locker

land|Where water runs|stream tap fountain river|well
x|___ print|finger foot blue news|fine
thin|Slender|slim narrow skinny thin|fine
health|In good health|fit well healthy fine

tech|Parts of a phone|screen camera speaker battery
money|In a shop|till shelf counter trolley
game|Board game pieces|dice spinner pawn token|counter board
x|Key ___|hole board ring pad

animal|Parts of a fish|fin gill tail bone|scale
story|Old stories|fable myth tale saga|legend
rise|Go up|climb ascend mount rise|scale
land|On a map|scale key legend compass

animal|Dogs|poodle beagle collie spaniel|boxer
food|Kinds of coffee|latte mocha espresso filter
game|Sports people|boxer runner rower skier
x|Pass ___|port word age over

food|Nuts|almond cashew pecan walnut
?|Cheeses|cheddar brie feta gouda
?|Pasta|rigatoni macaroni ravioli fusilli
?|Hiding a body part|charm pearl tulip whip

law|In a law case|judge jury witness trial|court
game|Places for sport|court rink track pool|pitch
throw|Throw|toss fling hurl lob|pitch
music|Music qualities|pitch tone volume tempo

game|In a playground|slide seesaw sandpit ladder|swing
stone|Stones|pebble boulder cobble gravel|rock
music|Kinds of music|jazz folk pop blues|rock swing
shake|Move to and fro|rock swing sway lurch

colour|Colours|pink orange violet teal|blue
land|Directions|left right north west|down
feeling|Sad|blue low glum gloomy|down
soft|Soft stuffing|down feather wool foam

land|Directions|up down north left|right
leave|Went away|fled quit parted departed|left
x|Up ___|stairs grade hill set|right
true|Correct|right true exact accurate

animal|Insects|gnat beetle hornet louse|fly
game|Golf words|tee bunker hole caddie|club drive
people|Groups of people|club team crew band
transport|Ways to travel|fly drive cycle sail

body|Parts of a leg|thigh knee shin ankle|calf
look|Look at|view observe stare gaze|watch
animal|Baby animals|cub foal lamb calf
time|Tells the time|clock sundial timer watch

?|In a make-up bag|mirror brush lipstick tweezers|comb
art|Used for painting|easel canvas palette roller|brush
look|Search|hunt seek scour forage|comb
animal|Bee things|comb hive honey sting

post|In the post|parcel letter package postcard|stamp
?|Things collected|coin badge shell doll|stamp
x|Door ___|bell mat way knob
move|Put your foot down|stamp stomp tread clomp

food|Spices|ginger cumin nutmeg paprika|pepper
home|Laundry jobs|iron wash peg dry|press
crush|Crush|mash press squeeze flatten|squash
food|Vegetables|pepper okra turnip squash

home|Tableware|plate cup saucer jug|bowl
food|Grains|wheat barley oats rye
x|Break ___|fast down through out
game|Actions in sport|bowl kick serve tackle

transport|Boats|canoe raft ferry yacht|kayak
time|Times of day|dawn dusk morning midnight|noon
tool|Tools|trowel mallet chisel spanner|level
?|Same backwards|level noon radar kayak

?|Had a meal|dined supped feasted grazed|ate
?|As well|also plus besides likewise|too
?|Joining words|and but so or|for plus
?|Sounds like a number|won ate for too

end|Come to an end|end halt cease quit|stop
home|Containers|jars tins tubs bowls|pots
dirt|Dirty marks|stain smudge blot smear|spot
?|Anagrams of each other|stop spot post pots

steal|Take without asking|rob swipe pinch nick|steal
rot|Not fresh|musty sour rotten wilted|stale
build|Covers a roof|tile thatch shingle turf|slate
?|Anagrams of each other|least steal stale slate

music|Instruments|cello tuba banjo lute|drum
home|To tie things with|string rope ribbon cord|twine
start|Start|open launch commence found|begin
?|Hiding a drink|steam begin twine drum

?|Hair on a face|stubble whiskers sideburn bristles|beard
feeling|Make an unhappy face|frown pout grimace sulk|scowl
home|Containers|bucket barrel chest tub|crate
?|Hiding an animal|scowl shape crate beard

body|Joints|elbow hip shoulder ankle|knee
plant|In the garden|hose shed lawn rake|gnome
time|Lengths of time|era decade day minute|hour
?|First letter is silent|knee gnome wrap hour

body|Fingers|thumb index ring middle|pinky
plant|Flowers|pansy orchid dahlia crocus|marigold
cut|Cut into pieces|dice mince chop slice|shred
?|Hiding a colour|tangle shred marigold pinky

tool|Tools|drill pliers wrench mallet|saw
health|At a hospital|ward nurse bandage scan|syringe
?|Things with teeth|comb saw zip shark
?|Things with needles|compass pine syringe cactus

?|Things with legs|table stool tripod trousers|cyclops
?|Things with a neck|bottle guitar violin vase|cyclops
?|Things with a mouth|river cave tunnel volcano|bottle vase cyclops
?|Things with an eye|needle potato storm cyclops

?|You can save it|money time energy goal
?|You can tell it|story joke lie secret|time
?|You can blow it|whistle bubble fuse kiss
?|You can break it|promise record silence ice

?|You can catch it|cold bus fish thief|ball
?|You can raise it|hand flag family alarm
?|You can play it|guitar game part tune|ball
?|You can throw it|party ball tantrum javelin

?|You can take it|photo nap seat break|bath breath picture
?|You can lose it|key temper way weight|race seat
?|You can run it|race bath errand shop
?|You can draw it|picture curtain breath crowd|bath

?|Things with horns|goat bull rhino car
?|Things with wings|plane angel penguin pigeon|bee kite
?|Things with stripes|zebra tiger barcode bee
?|Things with strings|kite puppet harp racket

?|They melt|ice butter cheese snowman
?|They are sticky|glue gum tape jam
?|They spin|top wheel globe windmill|yo-yo
?|They go up and down|lift yo-yo tide seesaw

?|Carried in a pocket|coin tissue key wallet
?|Things that cut|razor knife mower saw|scissors
?|Things with a lock|door canal diary safe
?|They come in pairs|scissors twins socks gloves

clever|Good at thinking|smart wise brainy gifted|bright sharp
light|Shining|bright glowing gleaming radiant
flat|Not bumpy|even smooth level flush|flat
music|Marks in music|sharp flat natural rest

sky|Very cold|wintry freezing arctic polar|icy
home|For a film night|cushion popcorn blanket snacks|remote
far|Far away|remote faraway overseas outlying
feeling|Not friendly|icy aloof stern hostile|remote

funny|Makes you laugh|funny witty comical amusing
number|Odd numbers|one three five nine
strange|Strange|odd weird peculiar bizarre|funny curious
feeling|Wants to know|curious nosy prying snooping

?|Weighing things|scales gram ounce pound
?|Toys|rattle doll blocks puppet
?|Snake words|fang hiss venom slither|coil rattle scales
shape|Round and round|spiral helix curl coil

home|Around a house|fence patio lawn porch|yard
body|Parts of the body|arm hip neck toe|foot
slow|Move slowly|crawl creep dawdle amble|inch
measure|Used to measure length|inch mile foot yard

food|Breakfast|bacon toast cereal muffin|egg
people|People by age|baby teen child toddler|adult
x|Life ___|boat guard time style
animal|Stages of a moth|egg larva pupa adult

sky|In the weather|mist frost fog haze|dew
hair|For hair|brush ribbon clip roller|comb
sky|Found in space|comet asteroid probe planet|moon
x|Honey ___|comb moon dew pot

food|From a dairy|butter cheese whey curds|cream
shape|Solid shapes|cone sphere prism cylinder|cube
transport|Things on wheels|cart pram wagon barrow|skate
x|Ice ___|cream cube berg skate

build|Grand homes|palace mansion manor villa|castle
gift|To wrap a gift|ribbon bow tape tag|paper
food|Inside a fruit|pip seed core juice|stone
x|Sand ___|castle paper stone bag

animal|Digging animals|mole rabbit badger meerkat|worm
school|Test results|grade score result total|mark
home|Luggage|trunk holdall backpack suitcase|case
x|Book ___|worm shelf mark case

?|For fishing|rod bait reel hook|line
health|Pains|sting throb pang twinge|ache
music|People who play or sing|choir trio duo ensemble|band
x|Head ___|line ache band light

build|Parts of a staircase|rail landing banister tread|step
party|Big parties|disco gala banquet carnival|ball
land|Ways through|lane trail track road|path
x|Foot ___|print step ball path

colour|Colours|red blue purple pink|green
light|Gives light|lamp candle beacon flare|light
animal|Pets|rabbit hamster parrot goldfish|bird dog
x|___ house|green light bird dog

clothes|Fabrics|satin denim velvet tweed|silk
sky|Planets|mars jupiter neptune venus|earth
light|Shine|gleam glitter sparkle shimmer|glow
x|___ worm|book earth silk glow

animal|Farm birds|hen duck turkey rooster|goose
colour|Colours|purple orange yellow pink|blue black
horse|In a stable|hay saddle bridle reins|straw
x|___ berry|straw blue black goose

food|Vegetables|bean leek cabbage carrot|pea
home|Storage furniture|cupboard wardrobe cabinet shelf|chest
body|Parts of the body|elbow thigh stomach wrist|chest
x|___ nut|pea chest coco wal

home|For cooking in|wok pot saucepan skillet|pan
home|Tableware|saucer plate bowl jug|cup
food|Pizza toppings|olive pepper mushroom tomato|cheese
x|___ cake|pan cup cheese fruit

food|Fruit|fig grape papaya guava|lime
music|Parts of a piano|pedal string lid hammer|key
measure|Old lengths|inch yard furlong fathom|mile
x|___ stone|lime mile key birth

animal|Animals with hooves|ram mule donkey goat|ox
sky|Wet weather|drizzle sleet shower hail|rain
feeling|Angry|mad furious livid irate|cross
x|___ bow|rain cross el ox

home|Rooms|attic kitchen bedroom lounge|hall
fast|Go fast|jog dash gallop sprint|run
tall|Tall|lofty towering tall soaring|high
x|___ way|run high hall gate

clothes|Clothes|hat glove scarf sock|coat
land|Bodies of water|lake lagoon ocean bay|sea
build|Pieces of wood|plank beam log post|board
x|Over ___|coat time board sea

food|Drinks|juice tea cola milk|water
land|Underfoot|dirt land turf earth|ground
endure|Put up with|bear endure stomach tolerate|stand
x|Under ___|ground water wear stand

health|In good health|well strong hearty athletic|fit
shape|Geometry|angle radius arc area|line
edge|Edges|edge rim border margin|side
x|Out ___|side door fit line

body|Senses|sight smell touch hearing|taste
time|Times of day|dawn dusk sunset night|noon
surprise|Surprise|startle stun amaze astound|shock
x|After ___|noon taste shock thought

rest|Sleepy things|snore yawn pillow doze|dream
light|Gives light|lamp bulb torch lantern|light
rest|A short rest|pause breather recess lull|break
x|Day ___|dream light break time

time|Lengths of time|month century decade year|week
sky|In the sky|cloud star moon comet|sun
money|Money for work|wage salary fee bonus|pay
x|___ day|birth sun pay week

health|Not well|unwell queasy ill feverish|sick
work|What you do for a living|job trade career business|work
land|Countryside|field meadow pasture hill|land
x|Home ___|work sick made land

animal|Horses|foal pony stallion colt|mare
clothes|Hats|beret turban fedora bonnet|cap
clothes|Clothes from around the world|kimono kilt sari poncho
x|Night ___|mare fall cap gown

home|Cleaning kit|mop broom duster sponge|brush
clothes|They fasten clothes|button zip buckle toggle|pin
health|Small injuries|bruise graze scratch burn|cut
x|Hair ___|brush cut pin style

?|They fly|bat moth kite plane|bird
noise|They make a noise|gong siren buzzer alarm|bell clock
home|On the wall|poster mirror clock painting|print
x|Blue ___|bell berry bird print

food|Seafood|shrimp crab mussel lobster|fish
fast|Hurry|hasten hurry speed scurry|rush
?|Belonging to someone|yours his hers ours|mine
x|Gold ___|fish mine rush leaf

transport|Vessels|ferry yacht tug barge|ship
home|In a fish tank|water pebbles snail pump|fish
look|Look hard|stare gape peer gawk|gaze
x|Star ___|light fish ship gaze

clothes|For your feet|stocking slipper boot sandal|sock
home|Plumbing|tap sink valve drain|pipe
crush|Crush|grind pound mash pulp|mill
x|Wind ___|mill fall pipe sock

number|Two together|couple duo twins both|pair
land|Moving water|tide stream wave swell|current
hide|Hide|conceal stash cover mask|bury
?|Sounds like a fruit|pair plumb current bury

talk|Like a rough voice|croaky husky gruff raspy|hoarse
feeling|Much loved|darling beloved precious adored|dear
empty|Nothing there|vacant blank hollow empty|bare
?|Sounds like an animal|bare hoarse dear hair

animal|Seafood with shells|clam oyster scallop lobster|mussel
move|Pull|drag haul tug yank|tow
dirt|Thrown away|litter garbage junk scrap|waste
?|Sounds like a body part|heal tow waste mussel

royal|In an old castle|king jester queen squire|knight
weak|Not strong|frail feeble puny flimsy|weak
confuse|Confuse|baffle puzzle muddle perplex|daze
?|Sounds like a time word|weak knight our daze

plant|Garden plants|shrub bush fern vine|flower
build|Upright sticks|pole post rod cane|stake
people|Come together|assemble rally gather muster|meet
?|Sounds like a food|meet flower stake leak

?|Superhero kit|mask belt boots tights|cape
people|Naughty child|rascal pest scamp imp|brat
breath|Breathe hard|puff huff wheeze blow|pant
?|Animal after the first letter|bowl brat cape pant

time|Lengths of time|month day decade week|year
cook|Mix food|beat stir whisk blend|whip
cut|Cut short|trim snip shear crop|clip
?|Body part after the first letter|farm year clip whip

home|On the floor|rug mat tiles lino|carpet
build|Small buildings|hut shed kiosk booth|cabin
leave|Go out of sight|hide fade dissolve melt|vanish
?|Starts with a vehicle|carpet vanish busy cabin

time|Very old|ancient aged vintage archaic|antique
steal|Grab|grab seize snatch clutch|catch
colour|Adds colour|dye tint stain paint|pigment
?|Starts with an animal|ration catch pigment antique

stone|Kinds of rock|granite slate flint basalt|marble
time|Periods of time|year hour second minute|decade
school|Things to read|comic poem magazine leaflet|novel
?|Starts with a short month|marble decade novel octopus

money|Something to spend|cash coins notes funds|money
clothes|Fabrics|silk cotton linen felt|satin
people|Good company|pal buddy mate chum|friend
?|Starts with a short weekday|money friend satin wedge

transport|For cycling|pump bell saddle lights|helmet
wet|Very wet|drenched dripping sodden sopping|soaked
light|Sudden light|glint flicker gleam spark|flash
?|Hiding a tree|first flash helmet soaked

health|At a clinic|nurse doctor vaccine bandage|patient
talk|Have a talk|natter gossip gab converse|chat
look|Look into|explore inspect examine delve|probe
?|Hiding something to wear|chat harvest probe patient

animal|Big cats|lion tiger puma jaguar|lynx
story|Old stories|legend fable saga epic|myth
game|Places to exercise|pool track court park|gym
?|No A, E, I, O or U|rhythm myth gym lynx

party|At a party|cake banner streamer games|balloon
home|Kitchen utensils|fork knife ladle tongs|spoon
build|Homes|tent hut cottage villa|igloo
?|Double O|balloon moon spoon igloo

royal|Royal things|throne palace jewels robe|crown
stick|To stick things with|paste tape gum cement|glue
look|Eye movements|blink squint stare roll|wink
?|One letter from a colour|wink crown greed glue

home|On a bed|pillow quilt blanket mattress|sheet
build|Homes|bungalow cottage villa mansion|house
food|Vegetables|broccoli carrot spinach celery|bean
?|One letter from an animal|boat house sheet bean

land|At the beach|shell pebble dune wave|sand
plant|Parts of a plant|stem leaf petal thorn|root
transport|Parts of a ship|mast hull anchor rudder|deck
?|One letter from a body part|sand root deck peel

give|Give|pass deliver offer present|hand
help|Support|aid help assist boost|back
look|Look at|view watch observe regard|eye
body|Parts of the body|hand back eye chin

eat|Eat fast|gobble devour guzzle scoff|wolf
leave|Follow|tail trail track shadow|dog
copy|Copy|mimic imitate echo mirror|ape
animal|Animals|wolf dog ape bear

rest|Come to rest|sit roost settle land|perch
move|Move smoothly|slide glide skim coast|skate
light|Line of light|beam shaft streak flash|ray
animal|Fish|perch skate ray sole

fast|Fast|quick rapid speedy brisk|swift
eat|Eating verbs|chew bite nibble munch|swallow
?|Toys|yo-yo doll marble puppet|kite
animal|Birds|swift swallow kite crane

transport|They fly|jet glider airship drone|plane
?|Left by a fire|soot smoke embers cinders|ash
neat|Neat|tidy trim smart orderly|spruce
plant|Trees|ash plane spruce elm

food|Drinks|cola tea lemonade cocoa|punch
hit|Hit|slap thump smack whack|punch
school|On a desk|stapler pen folder calendar|punch
hole|Make a hole|punch pierce drill prick

horse|Riding gear|saddle reins bridle stirrup|tack
health|Sudden pains|cramp ache twinge spasm|stitch
sew|Use a needle|hem stitch darn mend|tack
tool|Small metal fasteners|tack pin stud rivet

clothes|Smart clothes|suit tie blazer gown
game|Contests|game bout race duel|match
?|To start a fire|flint lighter spark kindling|match
equal|Go together|match fit agree tally|suit

art|Pictures|portrait selfie snapshot sketch|photo
money|Give and take|trade swap exchange barter|change
change|Make different|adapt modify adjust revise|change
money|In a purse|change card receipt photo

home|At the sink|tap plug basin drain
tech|Electrical things|socket switch cable fuse|plug
music|Kinds of music|rap soul opera techno
touch|Touch lightly|pat dab stroke brush|tap rap

transport|Parts of a car|brake engine bumper gearbox|wheel
body|Parts of the body|ankle thumb heel elbow|arm
transport|On board a ship|sail cabin hull porthole|deck
x|___ chair|arm wheel deck high

music|Wind instruments|flute oboe bugle clarinet|pipe
body|Parts of the body|elbow ankle knee wrist|neck
help|Show the way|lead direct steer escort|guide
x|___ line|air pipe guide neck
`.trim().split("\n\n").map((p) => p.split("\n").map((l) => { const [tag, name, words, also] = l.split("|"); return { tag, name, words: words.split(" "), also: also ? also.split(" ") : [] }; }));
