// Species spec sheets — the reference every design and animation is checked against.
// One entry per animal on the review page (by its English review name). Read this BEFORE changing a design.
//
//   sci     scientific name (the form divers see around Komodo / Nusa Penida)
//   cm      typical adult size as divers see it, in cm (largest dimension: length, or disc width for rays/mantas,
//           leg span for crabs). Used by the size check: in-game sizes must keep the same ORDER and rough ratios
//           (sizes are compressed — a whale shark can't be 100x Cubi on screen — but never swapped).
//   look    real colours (hex, main first) and the pattern that makes the species recognisable
//   move    locomotion profile (see MOVES below) + notes on how it actually behaves
//   game    how it appears in the game, for the size check: { kind, scale } = KINDS entry in game.js at its usual spawn scale,
//           { fish, size } = a fish design built at that size, { school } = school species (SCHOOLS in fish3d.js)
//   no      true = not size-checked (fantasy, size varies wildly, or the game model includes rock/scenery)
//
// Numbers are typical, not maxima. Sources: FishBase / SeaLifeBase ranges and Indonesian dive-guide observations.

// Locomotion profiles: how body, tail and fins move, and how fast (BL = body lengths per second).
// Animations should follow these: fin/tail beat grows with speed, bursts come from the tail, turning from the fins.
export const MOVES = {
  labriform:  { how: 'rows with the pectoral fins; body almost straight; tail only for bursts and sharp turns', cruise: '1-2 BL/s', burst: '6-10 BL/s, a few tail beats then glide', examples: 'wrasses, damsels, chromis, anthias, surgeonfish, butterflyfish, angelfish, parrotfish' },
  subcarangiform: { how: 'S-wave over the rear half of the body into the tail; pectorals tuck in when fast', cruise: '1-2 BL/s', burst: '8-12 BL/s', examples: 'groupers, fusiliers, snappers, catshark' },
  carangiform: { how: 'stiff body, fast narrow tail beat, forked tail; schools wheel together', cruise: '2-3 BL/s', burst: '10+ BL/s', examples: 'fusiliers, silversides, needlefish' },
  balistiform: { how: 'dorsal and anal fins undulate in waves; body rigid; tail folded, opened for bursts', cruise: '0.5-1.5 BL/s', burst: '5 BL/s (tail)', examples: 'triggerfish' },
  tetraodontiform: { how: 'rigid body; small dorsal + anal (or pectoral) fins flap/scull; tail is a rudder; hovers and reverses', cruise: '0.5-1 BL/s', burst: '2-4 BL/s, clumsy', examples: 'boxfish (Cubi), puffers, mola' },
  glider: { how: 'slow side-to-side tail sweeps, long glides, wide arcs, pectorals as wings; never stops (ram ventilation) except whitetips resting on sand', cruise: '0.5-1 BL/s', burst: '3-5 BL/s', examples: 'reef sharks, whale shark' },
  anguilliform: { how: 'whole body waves, amplitude grows toward the tail', cruise: '0.5-1 BL/s', burst: '2-3 BL/s', examples: 'eels, snake eel, sea snake' },
  rajiform: { how: 'wave runs along the disc edge, front to back; glides close over the sand', cruise: '0.5 BL/s', burst: '2 BL/s', examples: 'stingrays' },
  mobuliform: { how: 'big slow wing flaps (up-down), long glides, gentle banking loops at cleaning stations', cruise: '0.3-0.5 BL/s', burst: '1.5 BL/s', examples: 'manta ray' },
  dolphin: { how: 'up-down fluke strokes, body arches; surfaces to breathe', cruise: '1 BL/s', burst: '4 BL/s', examples: 'dolphins' },
  sitandwait: { how: 'rests on the bottom, perfectly still, eyes move; short tail-burst hops when disturbed, then settles again', cruise: 'still', burst: '3-5 BL/s for a body length or two', examples: 'scorpionfish, crocodilefish, flounder (flounder ripples its fins)' },
  hover: { how: 'hangs almost still, slow pectoral fanning, drifts; slow wide fins never snap', cruise: '0-0.3 BL/s', burst: '2 BL/s', examples: 'lionfish, trumpetfish (stalks head-down), seahorse (dorsal fin flutter, tail holds on)' },
  jet: { how: 'fin skirt ripples for hovering, jet bursts backwards (arms trail) to escape; colour changes', cruise: '0.5 BL/s', burst: '5 BL/s', examples: 'squid, octopus (also crawls with arms)' },
  flipper: { how: 'slow, symmetric front-flipper strokes (sea turtles) with long glides; rear flippers steer; head lifts to breathe', cruise: '0.3-0.6 BL/s', burst: '1.5 BL/s', examples: 'green and hawksbill turtles' },
  crawl: { how: 'walks/creeps on the bottom; legs move in alternating sets; antennae/rhinophores sway', cruise: 'slow', burst: 'scuttles into a hole', examples: 'crabs, shrimp, nudibranchs (glide on the foot), sea stars' },
  pulse: { how: 'bell contracts and relaxes rhythmically, drifts with the current, tentacles trail', cruise: 'drift', burst: 'none', examples: 'jellyfish' },
  sessile: { how: 'fixed; sways with surge, polyps/tentacles extend and retract', cruise: '-', burst: '-', examples: 'corals, anemones, clams, sponges' },
};

const S = (en, sci, cm, look, move, game, extra = {}) => ({ en, sci, cm, look, move, game, ...extra });
export const SPECIES = [
  // ---- the hero
  S('Cubi (yellow boxfish)', 'Ostracion cubicus (juvenile)', 8, 'bright lemon yellow #FFD21F, round black spots each with a pale ring; boxy body, tiny mouth, big eyes', 'tetraodontiform — hovers and sculls with small fins, tail as rudder', { cubi: true }),
  // ---- reef fish
  S('Palette surgeonfish', 'Paracanthurus hepatus', 25, 'royal blue #1F5FE0, black "palette" band from eye to tail enclosing a blue oval, yellow tail #FFD000 and pectoral tips', 'labriform; small groups hide in branching coral', { school: 'Palette surgeonfish' }),
  S('Moorish idol', 'Zanclus cornutus', 18, 'white/pale yellow #FFF3C4 with two broad black bands, orange-yellow snout saddle, very long white dorsal streamer', 'labriform; pairs or small groups, streamer trails', { school: 'Moorish idol' }),
  S('Foxface rabbitfish', 'Siganus vulpinus', 20, 'bright yellow body #FFD21F, black-and-white fox face mask, venomous dorsal spines', 'labriform; pairs grazing on coral', { school: 'Foxface rabbitfish' }),
  S('Emperor angelfish', 'Pomacanthus imperator', 30, 'adult: diagonal yellow and blue stripes #F4C300/#2A55C8, black eye mask edged blue, white face, orange tail', 'labriform; solitary, stately', { school: 'Emperor angelfish' }),
  S('Needlefish', 'Tylosurus crocodilus', 60, 'silver-green back #6FA89A, silver belly, long toothed beak', 'carangiform; at the surface in loose groups, darts', { school: 'Needlefish' }),
  S('Barracuda', 'Sphyraena barracuda', 120, 'silver body, blue-green back with dark angled bars, a few black blotches low on the rear half, dark forked tail, yellow eye, long jaws with fangs', 'carangiform; hangs almost still in open water, then strikes like an arrow', { kind: 'barracuda' }, { no: true }),
  S('Trumpetfish', 'Aulostomus chinensis', 60, 'brown/orange-brown #B8733A with pale stripes (also a yellow phase), long tube snout', 'hover; stalks prey, often hiding behind bigger fish', { school: 'Trumpetfish' }),
  S('Blue-green chromis', 'Chromis viridis', 8, 'pale blue-green #7FE3D8, slightly iridescent', 'labriform; big clouds over branching coral, dive into it when scared', { school: 'Blue-green chromis' }),
  S('Yellowtail damselfish', 'Chrysiptera parasema', 6, 'electric blue #1E6BFF with yellow tail #FFD400', 'labriform; small groups near coral, territorial', { school: 'Yellowtail damselfish' }),
  S('Pink skunk clownfish', 'Amphiprion perideraion', 8, 'peach-pink #FFB59A, thin white stripe along the back and one behind the head', 'labriform; never leaves its anemone (Heteractis magnifica)', { school: 'Pink skunk clownfish' }),
  S('Clownfish', 'Amphiprion ocellaris', 8, 'orange #FF7A1A with three white bands edged thin black', 'labriform; bobs in and out of its anemone', { school: 'Clownfish' }),
  S('Blackspotted puffer (yellow)', 'Arothron nigropunctatus (yellow phase)', 25, 'yellow phase #FFD23F with scattered black spots, dark around the mouth', 'tetraodontiform; slow, inflates when threatened', { fish: 'Blackspotted puffer (yellow)', size: 0.8 }),
  S('Clown triggerfish', 'Balistoides conspicillum', 35, 'black #151515 with big white spots on the belly, yellow leopard saddle on the back, orange-yellow lips', 'balistiform; solitary, wary', { school: 'Clown triggerfish' }),
  S('Titan triggerfish', 'Balistoides viridescens', 55, 'olive-yellow #B9A45A with dark scale net, dark band over the face ("moustache"), yellowish fins', 'balistiform; nests in sand, defends a cone-shaped zone upward', { school: 'Titan triggerfish' }),
  S('Clown surgeonfish', 'Acanthurus lineatus', 28, 'yellow #F7C51E with blue stripes edged black, pale blue belly', 'labriform; shallow surge zone', { school: 'Clown surgeonfish' }),
  S('Brown sailfin tang', 'Zebrasoma scopas', 20, 'brown #6B4A2E darkening to the tail, white spine at the tail base', 'labriform; small groups grazing', { school: 'Brown sailfin tang' }),
  S('Threadfin butterflyfish', 'Chaetodon auriga', 20, 'white with chevron lines, yellow rear #FFD000, black eye bar, black spot + thread on the dorsal fin', 'labriform; pairs', { school: 'Threadfin butterflyfish' }),
  S('Orange-lined triggerfish', 'Balistapus undulatus', 25, 'dark green #2E4A33 with curved orange lines, orange tail', 'balistiform; solitary, bold', { school: 'Orange-lined triggerfish' }),
  S('Lunar fusilier', 'Caesio lunaris', 30, 'bright blue #3A8BE0, black-tipped forked tail lobes', 'carangiform; big streaming schools in the blue', { school: 'Lunar fusilier' }),
  S('Silversides', 'Atherinomorus lacunosus', 8, 'silver, translucent green back, silver side stripe', 'carangiform; huge dense balls, flash together', { school: 'Silversides' }),
  S('Giant puffer', 'Arothron stellatus', 60, 'grey-white #DCD8CC with many small black spots, yellow-ish belly in adults', 'tetraodontiform; rests on the bottom, slow', { school: 'Giant puffer' }),
  S('Anthias', 'Pseudanthias squamipinnis', 10, 'females orange #FF8A2A, males magenta-pink #E8559A with a long third dorsal spine; violet stripe under the eye', 'labriform; swarms over the reef edge picking plankton', { school: 'Anthias' }),
  S('Parrotfish', 'Chlorurus bleekeri / Scarus spp.', 40, 'males green-blue #2FB59A with pink/orange edges, beak-like teeth', 'labriform; grazing coral (audible crunching), sleeps in a mucus cocoon', { school: 'Parrotfish' }),
  S('Coral grouper', 'Cephalopholis miniata', 35, 'red-orange #D8322A with many small blue spots', 'subcarangiform; hovers near overhangs, ambush', { school: 'Coral grouper' }),
  S('Schooling bannerfish', 'Heniochus diphreutes', 18, 'white with two black bands, yellow tail and dorsal, long white dorsal pennant', 'labriform; schools in open water by the reef', { school: 'Schooling bannerfish' }),
  S('Cleaner wrasse', 'Labroides dimidiatus', 10, 'black stripe from snout to tail widening backward, white/pale blue body, blue rear', 'labriform with a dancing "advertising" swim at its cleaning station', { fish: 'Cleaner wrasse', size: 0.35 }),
  S('Mola mola (ocean sunfish)', 'Mola alexandrini (bump-head sunfish)', 180, 'silvery grey #B8BCC0 with pale blotches, bump on the head, rounded clavus instead of a tail', 'tetraodontiform — long dorsal + anal fins flap side to side in sync; visits cleaning stations at Nusa Penida (Crystal Bay) Jul-Oct', { fish: 'Mola mola (ocean sunfish)', size: 3.45 }),
  // ---- sharks & rays
  S('Blacktip reef shark', 'Carcharhinus melanopterus', 140, 'light grey-brown #9A9C9A, white belly, black fin tips (first dorsal: black tip over white band)', 'glider; shallow reef flats, shy', { kind: 'blacktip', scale: 1.1 }),
  S('Whitetip reef shark', 'Triaenodon obesus', 140, 'grey #8A8D90, slender, white tips on dorsal and upper tail', 'glider; rests on sand/under ledges by day', { kind: 'whitetip', scale: 1.0 }),
  S('Coral catshark', 'Atelomycterus marmoratus', 50, 'dark with white and black marbled spots and bars', 'subcarangiform; slender, creeps in crevices at night', { kind: 'catshark' }),
  S('Blue-spotted stingray', 'Neotrygon kuhlii (blue-spotted maskray)', 30, 'brown-olive disc #8B6F4A with blue spots, dark mask over the eyes', 'rajiform; buried in sand, eyes out', { fish: 'Blue-spotted stingray', size: 1 }),
  S('Bluespotted stingray', 'Taeniura lymma (ribbontail)', 35, 'yellow-brown #B8902A disc with bright blue spots, two blue stripes on the tail', 'rajiform; under ledges and table corals', { kind: 'stingray' }),
  S('Manta ray', 'Mobula alfredi (reef manta)', 350, 'black back #1E2226 with white shoulder patches, white belly with individual dark spots', 'mobuliform; Manta Point (Komodo) and Manta Bay (Nusa Penida)', { kind: 'manta', scale: 1.4 }),
  S('Whale shark', 'Rhincodon typus', 800, 'dark blue-grey #3C4C5C with white spots and pale stripes in a chequerboard, white belly, wide flat head', 'glider, very slow, often feeding near the surface', { kind: 'whaleshark', scale: 2.5 }),
  // ---- bottom dwellers & eels
  S('Moray eel', 'Gymnothorax javanicus (giant moray)', 150, 'brown-yellow #8A7A3A with dark leopard blotches', 'anguilliform; head out of a hole, mouth opens to breathe', { kind: 'moray' }, { no: true }),
  S('Banded snake eel', 'Myrichthys colubrinus', 70, 'white with 25-30 black rings (mimics a sea krait)', 'anguilliform; forages over sand by day', { kind: 'snakeeel' }),
  S('Scorpionfish', 'Scorpaenopsis oxycephala', 25, 'mottled red-brown #A0553A with tassels and weed-like skin', 'sitandwait', { kind: 'scorpion' }),
  S('Lionfish', 'Pterois volitans', 30, 'red-brown/orange #B8532A and cream-white bars, huge fan pectorals and venomous dorsal spines', 'hover; pectoral fans wide, slow', { kind: 'lionfish' }),
  S('Crocodilefish', 'Cymbacephalus beauforti', 50, 'mottled grey-green #7A8A6A, flat head, lacy eye flaps', 'sitandwait', { kind: 'croco' }),
  S('Peacock flounder', 'Bothus mancus', 35, 'sand-coloured #C8B89A with blue rings and spots, eyes on the left side', 'sitandwait (ripples fin edge), changes colour', { kind: 'flounder' }),
  S('Sea snake', 'Laticauda colubrina (banded sea krait)', 120, 'silver-blue #9AB2CC with black rings, yellow snout', 'anguilliform with a flat paddle tail; surfaces to breathe', { kind: 'seasnake' }),
  S('Eel in a rock hole', 'Heteroconger / Gymnothorax', 60, 'see moray', 'anguilliform', { kind: 'eel' }, { no: true }),
  // ---- open water
  S('Dolphin', 'Stenella longirostris (spinner dolphin)', 200, 'dark grey back #5A6470, lighter grey sides, pale belly, long thin beak', 'dolphin; pods in the channels', { kind: 'dolphin' }),
  S('Bigfin reef squid', 'Sepioteuthis lessoniana', 35, 'translucent with shifting brown/purple spots, fin along the whole mantle', 'jet; small groups hovering in a line', { kind: 'squid' }),
  // ---- turtles & invertebrates
  S('Green sea turtle', 'Chelonia mydas', 100, 'olive-brown shell #6B6A3A with radiating pattern, scales outlined pale', 'flipper; grazes seagrass, sleeps under ledges', { kind: 'turtle', scale: 1.3 }),
  S('Hawksbill turtle', 'Eretmochelys imbricata', 80, 'amber tortoiseshell #8A5A2A with overlapping scutes, hooked beak', 'flipper; eats sponges on the reef', { kind: 'turtle', scale: 1.2 }),
  S('Baby sea turtle', 'Chelonia mydas hatchling', 6, 'dark grey-brown #3A3A34, pale edges on flippers and shell', 'flipper, frantic little strokes toward the light', { kind: 'babyturtle', scale: 0.45 }),
  S('Octopus', 'Octopus cyanea (day octopus)', 60, 'red-brown to mottled, changes instantly; dark eye-spots', 'jet / crawl; hunts in daylight', { kind: 'octopus' }),
  S('Banded coral shrimp', 'Stenopus hispidus', 12, 'red-and-white banded body and claws, long white antennae', 'crawl; pairs upside-down under ledges, cleaners', { kind: 'shrimp' }),
  S('Feather star', 'Comanthus / Oxycomanthus spp.', 25, 'yellow, black-white, orange — feathery arms', 'sessile mostly, can swim by arm-waving', { kind: 'featherstar' }),
  S('Blood star', 'Linckia multifora / Fromia', 15, 'red-orange #D84A2A, smooth slender arms', 'crawl (very slowly)', { kind: 'bloodstar' }),
  S('Long-spined sea urchin', 'Diadema setosum', 30, 'black with an orange ring on top, blue iridescent spots', 'crawl at night; spines track shadows', { kind: 'urchin' }, { no: true }),
  S('Seahorse', 'Hippocampus kuda / H. histrix', 15, 'kuda: yellow/orange/black; thorny: spiny, pale yellow-orange', 'hover; holds on with its tail, dorsal fin flutters', { kind: 'seahorse' }),
  S('Crab', 'Achaeus japonicus (orangutan crab) / Trapezia rufopunctata (guard crab)', 4, 'orangutan crab: rusty orange hair; guard crab: white-pink with red spots', 'crawl; lives in bubble coral / branching coral', { kind: 'crab' }),
  S('Nudibranchs (6 kinds)', 'Nembrotha, Chromodoris, Phyllidia, Hypselodoris, Coryphellina, Thecacera', 6, 'each species has its own vivid pattern — see komodo.js', 'crawl (glides on its foot), rhinophores and gills sway', { kind: 'nudi' }),
  S('Jellyfish', 'Aurelia aurita (moon jelly)', 25, 'transparent bell, four pink-violet gonad rings, fine fringe', 'pulse', { kind: 'jelly' }),
  S('Starfish', 'Protoreaster nodosus (horned sea star)', 25, 'orange-tan with black/red horns', 'crawl, almost still', { kind: 'star' }),
  S('Giant clam', 'Tridacna squamosa / maxima', 50, 'wavy shell, vivid blue/green/brown mantle', 'sessile; closes slowly when shaded', { kind: 'clam' }),
  S('Christmas tree worm', 'Spirobranchus corniculatus complex', 4, 'two golden yellow spiral crowns with orange-red centers and small red spots, red horned lid, pale chalk tube in the coral', 'sessile; crowns sway softly, whip into the tube when something comes close and unfold slowly', { kind: 'xmasworm' }, { no: true }),
  S('Grazing turtle', 'Chelonia mydas', 100, 'see green sea turtle', 'flipper; grazes, lifts head to breathe', { kind: 'grazer' }, { no: true }),
  S('Kraken', 'fantasy', 0, 'fantasy boss', 'jet', null, { no: true }),
];
export const SPEC = Object.fromEntries(SPECIES.map(s => [s.en, s]));
