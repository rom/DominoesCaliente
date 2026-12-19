// The cast: 3 player avatars, 36 regular opponents, 3 bosses, 1 megaboss.
//
// Regulars are produced by a parametric generator: each entry pins the
// traits that define the persona (outfit, hair, props ...) and a seeded
// RNG fills in the rest (face shape, nose, eyes, brows ...), so every
// opponent looks distinct but stays the same on every run.

import { rng, hashString } from './util.js';
import { quotesFor, BOSS_QUOTES } from './quotes.js';

export const SKIN = ['#f7dfcc', '#efcbb0', '#e3b593', '#d5a07b', '#c68c62', '#b2774e', '#9a613d', '#7e4c2f', '#633924', '#4b2b1b'];
export const HAIR = {
  black: '#1b1311', dark: '#352015', brown: '#5b3820', chestnut: '#86522c', auburn: '#7d321a', red: '#a8431d',
  blonde: '#c99d5c', platinum: '#e8dcc2', grey: '#8e8a86', white: '#ece9e4', blueblack: '#151a26', pink: '#d0508f',
};
export const EYES = { brown: '#5a3416', dark: '#36200f', hazel: '#7d6a2a', green: '#4c7d3c', blue: '#3c6ea8', grey: '#6a7884', amber: '#a66b1c' };

const FACES = ['oval', 'round', 'square', 'long', 'heart', 'diamond'];
const NOSES = ['straight', 'button', 'roman', 'wide', 'aquiline'];
const EYE_TYPES = ['almond', 'round', 'hooded', 'narrow', 'down'];

/** Fill in every trait not given explicitly, deterministically from the id. */
export function generateTraits(id, base) {
  const R = rng(hashString(id));
  const pick = (a) => a[Math.floor(R() * a.length)];
  const fem = !!base.fem;
  const t = {
    seed: hashString(id) % 100000,
    face: pick(FACES), jaw: fem ? 0.9 + R() * 0.1 : 1 + R() * 0.12,
    nose: pick(NOSES), noseW: 0.9 + R() * 0.3,
    eyes: pick(EYE_TYPES), eyeColor: pick([EYES.brown, EYES.brown, EYES.dark, EYES.hazel, EYES.green, EYES.amber]),
    eyeGap: 22 + R() * 2.5,
    skin: pick(SKIN),
    lashes: fem, lipFull: fem ? 1.15 + R() * 0.25 : 0.9 + R() * 0.2, mouthW: 0.92 + R() * 0.18,
    brow: fem ? 0.75 + R() * 0.2 : 1.05 + R() * 0.4, arch: fem ? 3 : 1.5,
    blush: fem ? 0.4 : 0.22,
    build: fem ? pick(['slim', 'curvy']) : pick(['average', 'broad', 'slim', 'heavy']),
    age: 0.2, hair: 'short', hairColor: HAIR.dark, facial: 'none', eyewear: 'none', hat: 'none',
    outfit: 'guayabera', outfitColor: '#f3ede0', pattern: 'plain', acc: [], prop: 'none',
    ...base,
  };
  if (!base.acc) t.acc = [];
  return t;
}

const L = (en, sv) => ({ en, sv });

// [id, level, name, title, bio, scene, archetype, catchphrase[en, sv], colour, traits]
const REGULARS = [
  ['pepito', 1, 'Pepito Ruiz', L('The Neighbourhood Kid', 'Grannskapets grabb'),
    L('Twelve going on thirty. Learned dominoes from his grandfather and has not lost to a tourist since.', 'Tolv år men tror han är trettio. Lärde sig domino av sin morfar och har aldrig förlorat mot en turist.'),
    'havana_garden', 'gentle', ['First game? Me too! ...Just kidding.', 'Första partiet? Mitt också! ...Skojar bara.'], '#f6a531',
    { skin: SKIN[5], hair: 'curly', hairColor: HAIR.black, outfit: 'tshirt', outfitColor: '#2f8fd8', print: '#ffd166', freckles: true, age: 0, build: 'slim', face: 'round', nose: 'button', eyes: 'round' }],
  ['lourdes', 2, 'Tía Lourdes', L('The Gossip Queen', 'Skvallerdrottningen'),
    L('Knows every secret on the block and fans herself through every hand.', 'Känner till varje hemlighet i kvarteret och fläktar sig genom varje giv.'),
    'havana_garden', 'chatty', ['Ay, wait until you hear this...', 'Ay, vänta tills du hör det här...'], '#e8344a',
    { fem: true, skin: SKIN[3], age: 0.55, hair: 'bun', hairColor: HAIR.dark, outfit: 'dress', outfitColor: '#f3e3c8', pattern: 'floral', patternColor: '#d6334a', patternColor2: '#f08a24', acc: ['flower', 'earrings'], prop: 'fan', build: 'curvy', eyeColor: EYES.dark, lips: '#b0353c' }],
  ['chucho', 3, 'Chucho Pérez', L('The Gardener', 'Trädgårdsmästaren'),
    L('Tends the bougainvillea by day and the domino table by sunset.', 'Sköter bougainvillean om dagarna och dominobordet vid solnedgång.'),
    'havana_garden', 'gentle', ['The garden is quiet. Perfect for thinking.', 'Trädgården är tyst. Perfekt för att tänka.'], '#4c8c4a',
    { skin: SKIN[6], age: 0.4, hair: 'short', hairColor: HAIR.black, facial: 'stubble', hat: 'panama', hatColor: '#e2cf9c', hatBand: '#2f4f2a', outfit: 'polo', outfitColor: '#5f9e57', build: 'average', face: 'square', hairyArms: true }],
  ['marisol', 4, 'Marisol Vega', L('The Rumba Dancer', 'Rumbadansösen'),
    L('Moves like the music and plays like a hurricane in heels.', 'Rör sig som musiken och spelar som en orkan i klackar.'),
    'havana_garden', 'flirty', ['Shall we dance... or play?', 'Ska vi dansa... eller spela?'], '#ff4f6d',
    { fem: true, skin: SKIN[4], hair: 'wavy', hairColor: HAIR.dark, outfit: 'blouse', outfitColor: '#fdf1e6', acc: ['flower', 'earrings', 'bangles'], flowerColor: '#ff3d5a', lips: '#c2263a', gloss: true, eyeshadow: '#a86a5a', build: 'curvy', face: 'heart', age: 0.05 }],
  ['benny', 5, 'Benny "Taxi" Morales', L('The Taxi Driver', 'Taxichauffören'),
    L('Drives a 1957 Chevy and knows a shortcut to every double-six.', 'Kör en Chevy från 1957 och känner en genväg till varje dubbelsexa.'),
    'havana_garden', 'chatty', ['Meter is running, amigo!', 'Taxametern tickar, amigo!'], '#f2c230',
    { skin: SKIN[2], age: 0.35, hair: 'short', hairColor: HAIR.brown, facial: 'moustache', hat: 'flatcap', hatColor: '#6b5a44', outfit: 'polo', outfitColor: '#f2c230', prop: 'toothpick', build: 'heavy', acc: ['watch'], face: 'round' }],
  ['felix', 6, 'Abuelo Félix', L('The Retired Teacher', 'Den pensionerade läraren'),
    L('Forty years of teaching arithmetic. Now he counts pips faster than you blink.', 'Fyrtio år som mattelärare. Nu räknar han prickar snabbare än du blinkar.'),
    'havana_garden', 'wise', ['Arithmetic, young one. Always arithmetic.', 'Aritmetik, unga vän. Alltid aritmetik.'], '#c9a46b',
    { skin: SKIN[2], age: 0.85, hair: 'balding', hairColor: HAIR.grey, facial: 'moustache', eyewear: 'reading', hat: 'none', outfit: 'guayabera', outfitColor: '#f6f2e8', prop: 'cigar', build: 'slim', face: 'long', nose: 'aquiline', eyes: 'hooded' }],
  ['lola', 7, 'Dolores "Lola" Fuentes', L('The Snowbird', 'Flyttfågeln'),
    L('Retired to Florida, bought a pink condo, and took over the shuffleboard and domino leagues.', 'Gick i pension i Florida, köpte en rosa lägenhet och tog över både shuffleboard- och dominoligan.'),
    'florida_garden', 'boastful', ['Darling, I invented this game in Miami.', 'Älskling, jag uppfann det här spelet i Miami.'], '#ff8fab',
    { fem: true, skin: SKIN[0], age: 0.7, hair: 'bob', hairColor: HAIR.platinum, eyewear: 'sunglasses', frameColor: '#ffffff', outfit: 'dress', outfitColor: '#ff8fab', pattern: 'dots', patternColor: '#ffffff', acc: ['pearls', 'bangles'], lips: '#d23a6a', prop: 'cocktail', drink: '#ffb3c1', build: 'slim', eyeColor: EYES.blue }],
  ['kiko', 8, 'Kiko Sandoval', L('The Surfer', 'Surfaren'),
    L('Rides the waves at dawn and the winning streaks at dusk. Totally relaxed, totally deadly.', 'Rider vågorna i gryningen och vinstsviterna i skymningen. Helt avslappnad, helt dödlig.'),
    'florida_garden', 'gentle', ['Gnarly table, dude.', 'Grymt bord, polarn.'], '#35b6c9',
    { skin: SKIN[3], age: 0.1, hair: 'long', hairColor: HAIR.blonde, facial: 'stubble', outfit: 'hawaiian', outfitColor: '#2aa9b8', pattern: 'floral', patternColor: '#ffd166', patternColor2: '#ff6b6b', acc: ['studs'], build: 'average', eyeColor: EYES.green }],
  ['nemo', 9, 'Capitán Nemo Díaz', L('The Fishing Captain', 'Fiskekaptenen'),
    L('Thirty years at sea. Claims he once beat a marlin at dominoes.', 'Trettio år till sjöss. Påstår att han en gång slog en marlin i domino.'),
    'florida_garden', 'boastful', ['Ahoy! Prepare to be boarded!', 'Ohoj! Förbered er på äntring!'], '#1f4e8c',
    { skin: SKIN[4], age: 0.6, hair: 'short', hairColor: HAIR.grey, facial: 'beard', hat: 'captain', outfit: 'sailor', outfitColor: '#ffffff', pattern: 'stripes', patternColor: '#1f3f78', acc: ['scarf'], outfitColor2: '#c22b2b', build: 'broad', eyeColor: EYES.blue, face: 'square' }],
  ['rosa', 11, 'Rosa Delgado', L('The Florist', 'Blomsterhandlaren'),
    L('Sells roses at the farmer\'s market and never wilts under pressure.', 'Säljer rosor på bondemarknaden och vissnar aldrig under press.'),
    'florida_garden', 'gentle', ['Every tile is a petal, mi vida.', 'Varje bricka är ett kronblad, mi vida.'], '#d6336c',
    { fem: true, skin: SKIN[7], hair: 'braids', hairColor: HAIR.black, accent: '#ffd166', outfit: 'dress', outfitColor: '#fff4d6', pattern: 'floral', patternColor: '#d6336c', patternColor2: '#ff9f1c', acc: ['flower', 'earrings'], flowerColor: '#ff5d8f', build: 'slim', age: 0.15 }],
  ['gordo', 12, 'Gordo Ramírez', L('The Pitmaster', 'Grillmästaren'),
    L('His lechón is famous across three counties. His domino game, across four.', 'Hans lechón är berömd i tre län. Hans domino i fyra.'),
    'florida_garden', 'boastful', ['Smell that? That\'s victory, slow-roasted.', 'Känner du doften? Det är seger, långsamt grillad.'], '#c8553d',
    { skin: SKIN[5], age: 0.45, hair: 'buzz', hairColor: HAIR.black, facial: 'goatee', hat: 'bandana', hatColor: '#c8553d', outfit: 'tank', outfitColor: '#f4f1ea', acc: ['chain'], build: 'heavy', face: 'round', hairyArms: true }],
  ['paco', 13, 'Paco Herrera', L('The Barista', 'Baristan'),
    L('Pulls the strongest cafecito in town. Plays the way he brews: fast, dark, sweet.', 'Gör stadens starkaste cafecito. Spelar som han brygger: snabbt, mörkt och sött.'),
    'latino_cafe', 'chatty', ['Un cafecito first? No? Your loss.', 'En cafecito först? Nej? Din förlust.'], '#7b4a2c',
    { skin: SKIN[3], age: 0.25, hair: 'slick', hairColor: HAIR.black, facial: 'pencil', outfit: 'vest', outfitColor: '#3a2a22', outfitColor2: '#fbf8f2', neck: 'bowtie', tieColor: '#8b1e2b', prop: 'coffee', build: 'slim', acc: ['watchchain'] }],
  ['esperanza', 14, 'Doña Esperanza', L('The Café Owner', 'Kaféägaren'),
    L('Has run Café Esperanza for fifty years. Nobody leaves without paying — or losing.', 'Har drivit Café Esperanza i femtio år. Ingen går utan att betala — eller förlora.'),
    'latino_cafe', 'wise', ['In my café, I make the rules.', 'I mitt kafé bestämmer jag reglerna.'], '#a05c7b',
    { fem: true, skin: SKIN[2], age: 0.85, hair: 'bun', hairColor: HAIR.white, eyewear: 'glasses', frameColor: '#7a2a4a', outfit: 'blouse', outfitColor: '#d8c3e8', acc: ['pearls', 'studs'], prop: 'coffee', build: 'curvy', eyeColor: EYES.hazel, lips: '#b04a6a' }],
  ['ivan', 15, 'Iván "El Profesor" Castillo', L('The Professor', 'Professorn'),
    L('A philosophy professor who treats every game as a proof. Quod erat dominandum.', 'En filosofiprofessor som behandlar varje parti som ett bevis. Quod erat dominandum.'),
    'latino_cafe', 'wise', ['Let us reason together. Then I win.', 'Låt oss resonera tillsammans. Sen vinner jag.'], '#6b4f2a',
    { skin: SKIN[1], age: 0.6, hair: 'short', hairColor: HAIR.grey, facial: 'goatee', eyewear: 'glasses', hat: 'beret', hatColor: '#2b2b2b', outfit: 'suit', outfitColor: '#7a5a3a', pattern: 'check', patternColor: '#5c432b', outfitColor2: '#efe8da', neck: 'tie', tieColor: '#2d4a2d', build: 'slim', face: 'long', eyeColor: EYES.grey }],
  ['yolanda', 16, 'Yolanda Cruz', L('The Poet', 'Poeten'),
    L('Reads verses at open-mic night and reads your hand from across the table.', 'Läser dikter på öppen scen och läser din hand tvärs över bordet.'),
    'latino_cafe', 'artist', ['Your tiles rhyme with defeat.', 'Dina brickor rimmar på nederlag.'], '#5b3fa0',
    { fem: true, skin: SKIN[6], hair: 'bob', hairColor: HAIR.blueblack, hat: 'beret', hatColor: '#c22b4b', outfit: 'tshirt', outfitColor: '#1d1d24', acc: ['earrings'], lips: '#7a1d3a', eyeshadow: '#5b3fa0', build: 'slim', age: 0.2 }],
  ['armando', 17, 'Chef Armando', L('The Chef', 'Kocken'),
    L('Runs the busiest kitchen in Little Havana and plays dominoes between orders.', 'Driver det mest stressade köket i Little Havana och spelar domino mellan beställningarna.'),
    'latino_cafe', 'boastful', ['Order up! One defeat, extra spicy!', 'Beställning klar! Ett nederlag, extra starkt!'], '#e85d2a',
    { skin: SKIN[2], age: 0.5, hair: 'short', hairColor: HAIR.dark, facial: 'handlebar', hat: 'chef', outfit: 'chefcoat', outfitColor: '#fbfaf6', outfitColor2: '#d9443a', build: 'heavy', face: 'round', nose: 'wide' }],
  ['luzmarina', 18, 'Luz Marina', L('The Bolero Singer', 'Bolerosångerskan'),
    L('Her voice fills the café on Fridays; her winning streak fills the rest of the week.', 'Hennes röst fyller kaféet på fredagar; hennes vinstsvit fyller resten av veckan.'),
    'latino_cafe', 'flirty', ['Sing along, if you can keep the tune.', 'Sjung med, om du kan hålla tonen.'], '#c41e3a',
    { fem: true, skin: SKIN[1], hair: 'wavy', hairColor: HAIR.red, outfit: 'dress', outfitColor: '#b5122e', pattern: 'dots', patternColor: '#f6e7d0', acc: ['earrings', 'flower'], flowerColor: '#ffffff', lips: '#c4122e', gloss: true, eyeshadow: '#8a4a3a', build: 'curvy', eyeColor: EYES.green, age: 0.25 }],
  ['brisa', 19, 'DJ Brisa', L('The Club DJ', 'Klubb-DJ:n'),
    L('Spins reggaeton till dawn. Drops the double-six like she drops the bass.', 'Spelar reggaeton till gryningen. Släpper dubbelsexan som hon släpper basen.'),
    'club', 'artist', ['Turn it up! This is my track!', 'Höj volymen! Det här är min låt!'], '#00d2ff',
    { fem: true, skin: SKIN[8], hair: 'afro', hairColor: HAIR.black, eyewear: 'aviators', outfit: 'tank', outfitColor: '#121826', acc: ['chain', 'earrings'], lips: '#8a2a5a', build: 'slim', age: 0.1 }],
  ['tito', 21, 'Tito Calavera', L('The Bouncer', 'Dörrvakten'),
    L('Nobody gets past Tito. Not drunks, not VIPs, and definitely not your double-five.', 'Ingen kommer förbi Tito. Inte fyllon, inte VIP-gäster och definitivt inte din dubbelfemma.'),
    'club', 'grumpy', ["You're not on the list.", 'Du står inte på listan.'], '#3a3a48',
    { skin: SKIN[7], age: 0.4, hair: 'bald', facial: 'goatee', hairColor: HAIR.black, eyewear: 'sunglasses', outfit: 'suit', outfitColor: '#1a1a22', outfitColor2: '#2a2a33', neck: 'tie', tieColor: '#111', build: 'broad', face: 'square', jaw: 1.15, scar: true, acc: ['studs', 'rings'] }],
  ['valentina', 22, 'Valentina Ríos', L('The Mixologist', 'Bartendern'),
    L('Her mojitos could start a revolution. Her dominoes already have.', 'Hennes mojitos skulle kunna starta en revolution. Hennes domino har redan gjort det.'),
    'club', 'flirty', ['Shaken, stirred... defeated.', 'Skakad, omrörd... besegrad.'], '#2ecc71',
    { fem: true, skin: SKIN[3], hair: 'ponytail', hairColor: HAIR.chestnut, accent: '#2ecc71', outfit: 'vest', outfitColor: '#121212', outfitColor2: '#ffffff', neck: 'bowtie', tieColor: '#c2185b', prop: 'cocktail', acc: ['earrings', 'bangles'], lips: '#b0284a', build: 'slim', eyeColor: EYES.amber, age: 0.15 }],
  ['mambo', 23, 'Mambo Martínez', L('The Jazz Trumpeter', 'Jazztrumpetaren'),
    L('Played with the legends at the Tropicana. Improvises every move — and every move swings.', 'Spelade med legenderna på Tropicana. Improviserar varje drag — och varje drag svänger.'),
    'club', 'artist', ['Let me blow you a little tune...', 'Låt mig blåsa en liten låt för dig...'], '#d4a017',
    { skin: SKIN[8], age: 0.55, hair: 'short', hairColor: HAIR.grey, facial: 'goatee', hat: 'fedora', hatColor: '#26222a', hatBand: '#b8860b', outfit: 'suit', outfitColor: '#2e2a3a', pattern: 'pinstripe', patternColor: '#a09ab8', outfitColor2: '#f4efe6', neck: 'tie', tieColor: '#b8860b', pocketSquare: '#d4a017', acc: ['rings', 'cufflinks'], build: 'average' }],
  ['nene', 24, 'Nené Salazar', L('The Salsa Queen', 'Salsadrottningen'),
    L('Three-time salsa champion. Spins faster than a tile on a marble floor.', 'Trefaldig salsamästare. Snurrar snabbare än en bricka på ett marmorgolv.'),
    'club', 'boastful', ['One, two, three — you lose!', 'Ett, två, tre — du förlorar!'], '#ff6f00',
    { fem: true, skin: SKIN[6], hair: 'curly', hairColor: HAIR.auburn, outfit: 'blouse', outfitColor: '#ff6f3c', acc: ['earrings', 'bangles', 'chain'], lips: '#d81b60', gloss: true, eyeshadow: '#c06a20', build: 'curvy', age: 0.3 }],
  ['mike', 25, 'Big Mike O\'Hara', L('The Publican', 'Krögaren'),
    L('Half Irish, half Cuban, all heart. Pours a fine stout and holds a finer grudge.', 'Halvt irländare, halvt kuban, helt hjärta. Häller upp en fin stout och bär på ett ännu finare agg.'),
    'pub', 'grumpy', ['Last orders were five minutes ago.', 'Sista beställningen var för fem minuter sen.'], '#2e7d32',
    { skin: SKIN[0], age: 0.55, hair: 'short', hairColor: HAIR.red, facial: 'beard', hat: 'flatcap', hatColor: '#4a5a3a', outfit: 'vest', outfitColor: '#2e5a32', pattern: 'check', patternColor: '#1e3a20', outfitColor2: '#f1ece0', acc: ['suspenders'], build: 'heavy', eyeColor: EYES.blue, freckles: true, face: 'round', hairyArms: true }],
  ['rocha', 26, 'Sargento Rocha', L('The Retired Boxer', 'Den pensionerade boxaren'),
    L('Former middleweight champion. Broken nose, iron chin, and a left hook of a game.', 'Före detta mästare i mellanvikt. Bruten näsa, hakan av järn och ett spel som en vänsterkrok.'),
    'pub', 'grumpy', ['Twelve rounds. You won\'t last three.', 'Tolv ronder. Du klarar inte tre.'], '#b71c1c',
    { skin: SKIN[6], age: 0.6, hair: 'flattop', hairColor: HAIR.grey, nose: 'broken', noseW: 1.25, facial: 'stubble', outfit: 'tracksuit', outfitColor: '#b71c1c', outfitColor2: '#1d1d1d', acc: ['medal'], build: 'broad', face: 'square', jaw: 1.18, scar: true, eyes: 'narrow' }],
  ['pilar', 27, 'Pilar Montes', L('The Darts Champion', 'Dartmästarinnan'),
    L('Never misses a bullseye, never misses a count. Cold eyes, warm laugh.', 'Missar aldrig en bullseye, missar aldrig en räkning. Kalla ögon, varmt skratt.'),
    'pub', 'hustler', ['I never miss.', 'Jag missar aldrig.'], '#00897b',
    { fem: true, skin: SKIN[2], hair: 'ponytail', hairColor: HAIR.blueblack, accent: '#00897b', outfit: 'polo', outfitColor: '#00897b', acc: ['studs', 'watch'], build: 'slim', eyes: 'narrow', eyeColor: EYES.grey, mole: true, age: 0.3, lips: '#a04050' }],
  ['salty', 28, 'Old Salty Gómez', L('The Old Fisherman', 'Den gamle fiskaren'),
    L('Eighty years old, sixty at sea. Spins yarns between moves, each one longer than the last.', 'Åttio år gammal, sextio av dem till sjöss. Berättar skrönor mellan dragen, var och en längre än den förra.'),
    'pub', 'wise', ['The sea teaches patience. And cheating fish.', 'Havet lär ut tålamod. Och fuskande fiskar.'], '#455a64',
    { skin: SKIN[4], age: 0.95, hair: 'balding', hairColor: HAIR.white, facial: 'beard', hat: 'bandana', hatColor: '#1f3f78', outfit: 'sailor', outfitColor: '#f1eee6', pattern: 'stripes', patternColor: '#2a3a5a', outfitColor2: '#c22b2b', acc: ['scarf'], prop: 'cigar', build: 'slim', eyes: 'hooded', face: 'long', hairyArms: true }],
  ['ernesto', 29, 'Ernesto Vidal', L('The Novelist', 'Romanförfattaren'),
    L('Writes bestsellers in the morning, daiquiris by noon, and dominoes until the bar closes.', 'Skriver bästsäljare på morgonen, daiquiris vid lunch och domino tills baren stänger.'),
    'pub', 'wise', ['Every game is a short story. This one ends badly for you.', 'Varje parti är en novell. Den här slutar illa för dig.'], '#8d6e63',
    { skin: SKIN[1], age: 0.75, hair: 'short', hairColor: HAIR.white, facial: 'beard', eyewear: 'glasses', outfit: 'guayabera', outfitColor: '#e9dcc0', prop: 'cocktail', drink: '#f4f1d0', build: 'heavy', eyeColor: EYES.hazel, face: 'square' }],
  ['ochoa', 31, 'Inspector Ochoa', L('The Detective', 'Kommissarien'),
    L('Thirty years on the force. He has read every bluff in the city — including yours.', 'Trettio år i poliskåren. Han har genomskådat varje bluff i stan — även din.'),
    'small_city', 'hustler', ['I\'ve got my eye on you.', 'Jag har ögonen på dig.'], '#5d4037',
    { skin: SKIN[3], age: 0.55, hair: 'short', hairColor: HAIR.grey, facial: 'moustache', hat: 'fedora', hatColor: '#5a4a3a', hatBand: '#1a1410', outfit: 'suit', outfitColor: '#6b5b4b', outfitColor2: '#efe9dc', neck: 'tie', tieColor: '#5a1a1a', prop: 'toothpick', build: 'average', eyes: 'hooded', acc: ['watch'] }],
  ['celestina', 32, 'Madame Celestina', L('The Fortune Teller', 'Spåkvinnan'),
    L('Reads palms, cards and coffee grounds. Claims she already knows how this game ends.', 'Läser handflator, kort och kaffesump. Påstår att hon redan vet hur partiet slutar.'),
    'small_city', 'mystic', ['I have seen this moment in my dreams.', 'Jag har sett detta ögonblick i mina drömmar.'], '#7b1fa2',
    { fem: true, skin: SKIN[5], age: 0.5, hair: 'long', hairColor: HAIR.blueblack, hat: 'bandana', hatColor: '#6a1b9a', outfit: 'dress', outfitColor: '#4a148c', pattern: 'dots', patternColor: '#ffd54f', acc: ['earrings', 'bangles', 'rings', 'chain'], eyeshadow: '#7b1fa2', lips: '#6a1040', build: 'curvy', eyes: 'almond', eyeColor: EYES.amber }],
  ['rafa', 33, 'Rafa "Relámpago" Soto', L('The Street Hustler', 'Gatubluffaren'),
    L('Fastest hands in the barrio. Blink and your tiles are his.', 'Snabbaste händerna i barrion. Blinka och dina brickor är hans.'),
    'small_city', 'hustler', ['Lightning never strikes twice. I do.', 'Blixten slår aldrig ner två gånger. Det gör jag.'], '#ffca28',
    { skin: SKIN[5], age: 0.25, hair: 'slick', hairColor: HAIR.black, facial: 'pencil', eyewear: 'sunglasses', outfit: 'hawaiian', outfitColor: '#1d1d2b', pattern: 'palms', patternColor: '#ffca28', patternColor2: '#ff7043', acc: ['chain', 'rings', 'watch'], goldTooth: true, build: 'slim' }],
  ['mercedes', 34, 'Mercedes Aguilar', L('The Ballroom Champion', 'Sällskapsdansmästarinnan'),
    L('Elegant, precise and utterly ruthless — on the dance floor and at the table.', 'Elegant, exakt och fullständigt skoningslös — på dansgolvet och vid bordet.'),
    'small_city', 'boastful', ['Posture, darling. And precision.', 'Hållning, älskling. Och precision.'], '#880e4f',
    { fem: true, skin: SKIN[1], age: 0.45, hair: 'bun', hairColor: HAIR.dark, outfit: 'dress', outfitColor: '#7a0e2e', acc: ['pearls', 'earrings', 'bangles'], flowerColor: '#d81b60', eyeshadow: '#6a2a3a', lips: '#9a0d2a', gloss: true, build: 'slim', face: 'diamond', eyeColor: EYES.dark }],
  ['ignacio', 35, 'Don Ignacio', L('The Mayor', 'Borgmästaren'),
    L('Mayor of the little town for twenty-four years. Never lost an election — or a game.', 'Borgmästare i den lilla staden i tjugofyra år. Har aldrig förlorat ett val — eller ett parti.'),
    'small_city', 'wise', ['You have my vote... for second place.', 'Du har min röst... för andraplatsen.'], '#283593',
    { skin: SKIN[2], age: 0.8, hair: 'slick', hairColor: HAIR.white, facial: 'moustache', outfit: 'suit', outfitColor: '#1c2a5a', outfitColor2: '#ffffff', neck: 'tie', tieColor: '#b71c1c', pocketSquare: '#ffffff', acc: ['cufflinks', 'watch', 'rings'], build: 'heavy', eyes: 'hooded', face: 'round' }],
  ['gabriela', 36, 'Gabriela "La Fiera" Duarte', L('The High Roller', 'Storspelaren'),
    L('Plays only for high stakes, in the penthouse, at midnight. Smiles before she strikes.', 'Spelar bara om höga insatser, i takvåningen, vid midnatt. Ler innan hon slår till.'),
    'big_city_night', 'hustler', ['The stakes just went up.', 'Insatserna höjdes just.'], '#e53935',
    { fem: true, skin: SKIN[4], hair: 'long', hairColor: HAIR.black, outfit: 'suit', outfitColor: '#f5f5f5', outfitColor2: '#1a1a1a', acc: ['earrings', 'rings', 'chain'], lips: '#c62828', gloss: true, eyeshadow: '#4a2a2a', build: 'slim', eyes: 'almond', eyeColor: EYES.amber, age: 0.3, face: 'heart' }],
  ['viktor', 37, 'Viktor Santana', L('The Casino Manager', 'Kasinochefen'),
    L('Runs the biggest casino in the city. The house always wins — and he is the house.', 'Driver stadens största kasino. Huset vinner alltid — och han är huset.'),
    'big_city_night', 'grumpy', ['The house always wins.', 'Huset vinner alltid.'], '#212121',
    { skin: SKIN[1], age: 0.5, hair: 'slick', hairColor: HAIR.dark, facial: 'stubble', outfit: 'suit', outfitColor: '#121212', outfitColor2: '#ffffff', neck: 'bowtie', tieColor: '#111111', acc: ['rings', 'cufflinks', 'watch'], scar: true, build: 'broad', eyes: 'narrow', eyeColor: EYES.grey, face: 'square' }],
  ['lucia', 38, 'Lucía Estrella', L('The Film Star', 'Filmstjärnan'),
    L('Silver-screen legend. Three Oscars, five husbands, and never a lost hand.', 'Filmlegend. Tre Oscar, fem makar och aldrig en förlorad giv.'),
    'big_city_night', 'flirty', ['Ready for my close-up.', 'Redo för min närbild.'], '#ffd700',
    { fem: true, skin: SKIN[1], age: 0.35, hair: 'wavy', hairColor: HAIR.platinum, outfit: 'dress', outfitColor: '#d4af37', acc: ['pearls', 'earrings', 'bangles', 'rings'], lips: '#c2185b', gloss: true, eyeshadow: '#8a6a3a', mole: true, build: 'curvy', eyeColor: EYES.blue, face: 'heart', prop: 'cocktail', drink: '#ffe08a' }],
  ['maestro', 39, 'El Maestro Benítez', L('The Living Legend', 'Den levande legenden'),
    L('Undefeated champion of Havana 1961–1999. Came out of retirement just to test you.', 'Obesegrad mästare i Havanna 1961–1999. Kom tillbaka från pensionen bara för att pröva dig.'),
    'big_city_night', 'wise', ['Show me what the old master taught you.', 'Visa mig vad den gamle mästaren lärt dig.'], '#c5a028',
    { skin: SKIN[6], age: 0.95, hair: 'short', hairColor: HAIR.white, facial: 'moustache', hat: 'panama', hatColor: '#efe3c0', hatBand: '#111111', outfit: 'guayabera', outfitColor: '#ffffff', acc: ['rings', 'watch'], prop: 'cigar', build: 'slim', eyes: 'hooded', face: 'long', nose: 'aquiline' }],
];

const BOSSES = [
  ['tiburon', 10, 'boss', 'El Tiburón', L('Boss · The Card Shark', 'Boss · Hajen'),
    L('A sharp-dressed shark who smells weakness across the room. Gold tooth, white suit, no mercy.', 'En välklädd haj som känner lukten av svaghet tvärs över rummet. Guldtand, vit kostym, ingen nåd.'),
    'florida_garden', '#29b6f6', 'shark',
    { skin: SKIN[3], age: 0.45, hair: 'slick', hairColor: HAIR.black, facial: 'pencil', eyes: 'narrow', eyeColor: EYES.grey, hat: 'fedora', hatColor: '#f4f1ea', hatBand: '#0e3a5a', outfit: 'suit', outfitColor: '#f7f5ef', outfitColor2: '#1b2a3a', neck: 'tie', tieColor: '#1565c0', acc: ['tiepin', 'rings', 'cufflinks', 'watch'], pocketSquare: '#29b6f6', goldTooth: true, build: 'broad', face: 'diamond', brow: 1.3, gem: '#29b6f6' }],
  ['reina', 20, 'boss', 'La Reina de la Noche', L('Boss · Queen of the Night', 'Boss · Nattens drottning'),
    L('The club diva. Her sequins blind, her voice enchants, and her dominoes never miss a beat.', 'Klubbens diva. Hennes paljetter bländar, rösten förtrollar och hennes domino missar aldrig ett taktslag.'),
    'club', '#ff4fc3', 'diva',
    { fem: true, skin: SKIN[7], age: 0.3, hair: 'long', hairColor: HAIR.blueblack, outfit: 'gown', outfitColor: '#c2187a', accent: '#ff4fc3', acc: ['earrings', 'bangles', 'rings'], lips: '#e0115f', gloss: true, eyeshadow: '#b0208a', build: 'curvy', face: 'heart', eyes: 'almond', eyeColor: EYES.amber, gem: '#ff4fc3', portraitBox: [60, 0, 280, 280] }],
  ['humo', 30, 'boss', 'Don Humo', L('Boss · The Cigar Mogul', 'Boss · Cigarrmogulen'),
    L('He owns the tobacco fields, the factories and half the city. His smoke hides everything but his eyes.', 'Han äger tobaksfälten, fabrikerna och halva staden. Hans rök döljer allt utom ögonen.'),
    'pub', '#ff8a2a', 'smoke',
    { skin: SKIN[4], age: 0.7, hair: 'slick', hairColor: HAIR.grey, facial: 'beard', hat: 'wide', hatColor: '#2a1e18', hatBand: '#8a1a1a', outfit: 'suit', outfitColor: '#3a2418', pattern: 'pinstripe', patternColor: '#6a4a38', outfitColor2: '#efe4d0', neck: 'tie', tieColor: '#8a1a1a', acc: ['rings', 'cufflinks', 'chain'], prop: 'cigar', build: 'heavy', face: 'square', eyes: 'hooded', brow: 1.5, gem: '#d32f2f', portraitBox: [60, 14, 280, 280] }],
  ['caliente', 40, 'megaboss', 'El Gran Caliente', L('Megaboss · King of Dominoes', 'Megaboss · Dominokungen'),
    L('The undisputed King of Dominoes. Crowned in tiles, wrapped in flame, he has never been beaten. Until tonight?', 'Den obestridde Dominokungen. Krönt med brickor, insvept i lågor, har han aldrig blivit slagen. Förrän i kväll?'),
    'big_city_night', '#ff5722', 'king',
    { skin: SKIN[5], age: 0.5, hair: 'curly', hairColor: HAIR.black, facial: 'beard', eyes: 'almond', outfit: 'royal', outfitColor: '#5a0a14', outfitColor2: '#1a0a06', acc: ['rings', 'chain', 'earrings'], build: 'broad', face: 'square', jaw: 1.12, brow: 1.5, gem: '#ff1744', portraitBox: [56, -10, 288, 288] }],
];

const PLAYERS = [
  ['sol', 'Sol', L('The Sunflower', 'Solrosen'),
    L('A bright young player from Havana with a sunflower dress and a fearless game.', 'En lysande ung spelare från Havanna med solrosklänning och ett orädd spel.'),
    '#ffc107', { fem: true, skin: SKIN[4], hair: 'curly', hairColor: HAIR.chestnut, outfit: 'dress', outfitColor: '#ffcf33', pattern: 'floral', patternColor: '#7a4a12', patternColor2: '#ffffff', leafColor: '#3f8a3a', acc: ['flower', 'earrings'], flowerColor: '#ffb300', build: 'slim', age: 0, face: 'heart', eyes: 'round', eyeColor: EYES.hazel, freckles: true, lips: '#c0504a' }],
  ['rico', 'Rico', L('The Gentleman', 'Gentlemannen'),
    L('Smooth, stylish and sharp. Rico never leaves home without his fedora.', 'Smidig, stilig och skarp. Rico går aldrig hemifrån utan sin fedora.'),
    '#e53935', { skin: SKIN[5], hair: 'short', hairColor: HAIR.black, facial: 'stubble', hat: 'fedora', hatColor: '#3e2c22', hatBand: '#b71c1c', outfit: 'guayabera', outfitColor: '#fbf6ea', acc: ['watch', 'chain'], build: 'average', age: 0.2, face: 'oval', eyes: 'almond', eyeColor: EYES.brown }],
  ['carmen', 'Abuela Carmen', L('The Grandmother Champion', 'Mormor mästaren'),
    L('Seventy-eight years young and the most feared player in her parish.', 'Sjuttioåtta år ung och den mest fruktade spelaren i församlingen.'),
    '#8e24aa', { fem: true, skin: SKIN[6], age: 0.9, hair: 'bun', hairColor: HAIR.white, eyewear: 'glasses', frameColor: '#6a1b9a', outfit: 'blouse', outfitColor: '#b39ddb', acc: ['pearls', 'studs', 'flower'], flowerColor: '#ab47bc', prop: 'fan', fanA: '#6a1b9a', fanB: '#e1bee7', build: 'curvy', face: 'round', eyes: 'hooded' }],
];

function entry(o) {
  return Object.freeze(o);
}

export const ROSTER = [
  ...PLAYERS.map(([id, name, title, bio, color, tr]) => entry({
    id, kind: 'player', name, title, bio, scene: 'havana_garden', color,
    quotes: quotesFor('player', null), traits: generateTraits(id, { ...tr, name }),
  })),
  ...REGULARS.map(([id, level, name, title, bio, scene, arch, catchphrase, color, tr]) => entry({
    id, kind: 'regular', level, name, title, bio, scene, color,
    quotes: quotesFor(arch, catchphrase), traits: generateTraits(id, { ...tr, name }),
  })),
  ...BOSSES.map(([id, level, kind, name, title, bio, scene, color, boss, tr]) => entry({
    id, kind, level, name, title, bio, scene, color,
    quotes: BOSS_QUOTES[boss], traits: generateTraits(id, { ...tr, boss, name }),
  })),
].sort((a, b) => (a.kind === 'player' ? -1 : 0) - (b.kind === 'player' ? -1 : 0) || (a.level || 0) - (b.level || 0));
