// Appearance of every species: shape, pattern, colors in words, surface and finish. Exact colors with their shares are measured
// from the installed models into reference/palette.json (node tools/palette.cjs).
//   finish  matte, satin, glossy, metallic, iridescent, translucent or glowing. The game sets the shine of the material from it.
const rows=`
cubi|box with rounded edges|round spots|lemon yellow, dark blue|hard plates|satin
blue-green-chromis|small oval, forked tail|plain|pale turquoise, mint|fine scales|iridescent
yellowtail-damselfish|small oval|two blocks of color|electric blue, yellow|fine scales|satin
anthias|slim oval, swallow tail|plain with a stripe below the eye|orange, magenta, violet|fine scales|satin
cleaner-wrasse|thin cigar|one stripe that widens to the tail|pale blue, white, black|smooth skin|glossy
pink-skunk-clownfish|oval|white stripe on the back and behind the head|peach, white|fine scales|satin
clownfish|oval, rounded fins|three bands with dark edges|orange, white, black|fine scales|satin
palette-surgeonfish|flat oval|palette-shaped band|royal blue, black, yellow|velvety scales|satin
moorish-idol|tall disc with a long streamer|broad bands|white, black, yellow|fine scales|satin
foxface-rabbitfish|oval with a pointed snout|face mask|yellow, white, black|smooth skin|satin
emperor-angelfish|tall oval|slanted stripes and an eye mask|yellow, blue, black, white|rough scales|satin
threadfin-butterflyfish|disc with a pointed snout|crossed lines and an eye bar|white, yellow, black, grey|fine scales|satin
clown-surgeonfish|flat oval, sickle tail|lengthwise stripes|yellow, blue, black|fine scales|glossy
brown-sailfin-tang|disc with sail-like fins|fine dots|brown, dark brown|velvety scales|matte
orange-lined-triggerfish|rhombus|curved lines that glow|dark green, bright orange|leathery plates|matte
clown-triggerfish|rhombus|large belly spots, leopard back|black, white, yellow|leathery plates|satin
titan-triggerfish|heavy rhombus|net of scales, dark face bar|olive, ochre, dark brown|leathery plates|matte
parrotfish|stout torpedo with a beak|edged scales|turquoise, green, pink|large scales|satin
coral-grouper|heavy torpedo with a large mouth|many small spots|coral red, light blue|small scales|glowing
trumpetfish|long tube|pale lengthwise lines|orange brown, cream|rough skin|matte
schooling-bannerfish|disc with a long pennant|two slanted bands|white, black, yellow|fine scales|satin
blackspotted-puffer-yellow|round bag|scattered spots|yellow, black|prickly skin|matte
giant-puffer|large bag|many small spots|grey white, black|prickly skin|matte
silversides|tiny spindle|bright side stripe|silver, blue green|loose scales|metallic
needlefish|needle with a long beak|dark back, bright belly|silver, sea green|loose scales|metallic
barracuda|long arrow with pointed jaws|dark angled bars on the back, a few black blotches|silver, blue green, black|fine scales|metallic
lunar-fusilier|slim spindle, forked tail|dark tail tips|bright blue, silver, black|fine scales|metallic
bigfin-reef-squid|torpedo with a fin all around, ten arms|changing dots|pearl, violet, brown|smooth skin|iridescent
blacktip-reef-shark|torpedo with sickle fins|black fin tips, bright belly|sand grey, white, black|sandpaper skin|satin
whitetip-reef-shark|slender torpedo|white fin tips|grey, white|sandpaper skin|satin
coral-catshark|thin and long|marbled bars and spots|dark brown, white, black|sandpaper skin|matte
whale-shark|giant torpedo, flat head|checkerboard of spots and lines|blue grey, white|thick ridged skin|satin
manta-ray|wide wings, two head fins|white shoulders, spotted belly|black, white|velvety skin|satin
mola-mola-ocean-sunfish|giant upright disc without a tail|pale blotches|silver grey, white|thick rough skin|satin
dolphin|torpedo with a long beak|three tones from back to belly|dark grey, light grey, white|smooth skin|glossy
green-sea-turtle|drop-shaped shell, long flippers|rays on the shell, edged scales|olive, brown, cream|horn plates|satin
grazing-turtle|drop-shaped shell, long flippers|rays on the shell, edged scales|olive, yellow, brown|horn plates|satin
hawksbill-turtle|heart-shaped shell, hooked beak|flamed plates|amber, dark brown, cream|overlapping horn plates|glossy
baby-sea-turtle|small drop, large flippers|bright edges|dark grey, cream|soft horn plates|satin
jellyfish|umbrella with fine threads|four rings|clear blue, pale violet|jelly|translucent
moray-eel|thick ribbon|leopard blotches|brown, yellow, black|slimy skin without scales|glossy
moray-eel-in-its-rock-game|thick ribbon in a cave|leopard blotches|brown, yellow, black|slimy skin without scales|glossy
eel-in-a-rock-hole|thin ribbon in a hole|mottled|brown, ochre|slimy skin without scales|glossy
banded-snake-eel|long thin tube|rings|white, black|smooth skin without scales|satin
sea-snake|long tube with a paddle tail|rings|silver blue, black, yellow|smooth scales|glossy
scorpionfish|lumpy, large head|broken blotches|rust, brown, cream|skin with flaps|matte
lionfish|fans and long spines|narrow bars|red brown, cream|skin with flaps|matte
crocodilefish|flat, wide snout|blotches like sand|olive, brown, grey|rough skin with flaps|matte
peacock-flounder|flat oval|rings and spots|sand, light blue|fine rough scales|matte
bluespotted-stingray|round disc with a whip tail|round spots|ochre, bright blue|smooth skin|satin
octopus|soft bag with eight arms|mottled, changes at will|red brown, cream|smooth or warty, as it likes|satin
seahorse|upright, curled tail, long snout|rings|yellow, orange|bony rings|matte
crab|flat oval, large claws|round dots|white pink, red|smooth shell|glossy
banded-coral-shrimp|slender, long claws and feelers|bands|white, red|spiny shell|translucent
long-spined-sea-urchin|ball of needles|bright dots|black, blue, orange|long thin spines|glossy
starfish|star with five arms|dark knobs|orange, dark brown|knobbly plates|matte
blood-star|star with five slender arms|fine grain|blood red, orange|grainy plates|matte
feather-star|bowl of feathery arms|bands|gold, black, cream|sticky feathers|matte
nembrotha-kubaryana|long drop with a tuft|lengthwise lines|black, neon green, orange red|soft skin|glossy
chromodoris-annae|flat oval with a tuft|black lines, dotted back|blue, black, orange, white|soft skin|glossy
phyllidia-varicosa|flat oval|knobby ridges|blue grey, black, yellow|hard warts|matte
hypselodoris-bullocki|long oval with a tuft|plain with a bright edge|violet, orange, white|soft skin|glossy
coryphellina-exoptata|thin with rows of soft tips|colored rings on the tips|pink, violet, white|soft threads|translucent
thecacera-pacifica|small slug with long horns|dark tips|orange, black, blue|soft skin|glossy
giant-clam|wavy bowl|leopard spots, dotted edge|turquoise, lime, blue, brown|ribbed shell, soft skin|iridescent
christmas-tree-worm|two spiral cones|spirals|golden yellow, orange red|fine feathers|satin
kraken|giant with eight coiled arms|swirls and dots that seem to glow|dark violet, turquoise, cream|smooth skin, large suckers|glossy
staghorn-coral|bush of antlers|bright tips|cream, light brown, blue|small cups|matte
table-coral|wide flat table|bright rim|ochre, brown, cream|short twigs|matte
cauliflower-coral|dense round bush|bright tips|pink, green, cream|small warts|matte
brain-coral|dome|winding valleys|green, brown|ridges|matte
scroll-coral|rolled leaves|pale rim, dark dots|beige, brown|wavy plates|matte
bubble-coral|cluster of bubbles|plain|pearl, pale green|taut bubbles|translucent
mushroom-coral|round cap|rays|violet, brown, green|fine ribs|satin
purple-pore-coral|lumpy dome|fine pores|violet, pink|tiny pores|matte
finger-coral|cluster of fingers|plain with bright tips|yellow green, brown|tiny pores|matte
fire-coral|upright plates and branches|pale edges|mustard yellow, cream|fine hairs|matte
toadstool-leather-coral|mushroom with a wavy cap|bright polyps|cream, olive|leathery with polyps|matte
pulsing-xenia|bunch of small hands|plain|pale violet, cream|soft feathers|translucent
orange-cup-coral|cluster of cups|plain|orange, yellow|fleshy cups|glowing
carnation-tree-coral|small tree|bright stem, colored tips|purple, pink, white|soft with needles|translucent
sea-whips|long thin rods|rows of polyps|red, orange, white|small polyps|matte
bubble-tip-anemone|bush of soft fingers|bright tips|green, brown, pink|soft tentacles|translucent
`.trim().split('\n')
export const LOOKS=Object.fromEntries(rows.map(r=>{const [slug,shape,pattern,colors,surface,finish]=r.split('|');return [slug,{shape,pattern,colors:colors.split(', '),surface,finish}]}))
// Shine in the game: roughness and how strongly the water light mirrors. Metals flash when they turn.
export const FINISH={matte:[.9,.35],satin:[.66,.45],glossy:[.4,.6],metallic:[.3,1.05],iridescent:[.36,.85],translucent:[.45,.6],glowing:[.6,.5]}
