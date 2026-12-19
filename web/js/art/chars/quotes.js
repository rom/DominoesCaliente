// Dialogue pools (English + Swedish). Regular opponents share a pool by
// personality archetype plus a personal catchphrase; bosses are bespoke.

const P = (en, sv) => ({ en, sv });

export const POOLS = {
  gentle: {
    greet: P(["Hola! Let's have a nice game.", 'Pull up a chair, amigo.', 'What a lovely day for dominoes!'], ['Hola! Nu spelar vi en trevlig match.', 'Dra fram en stol, amigo.', 'Vilken härlig dag för domino!']),
    play: P(['There we go.', 'How about this one?', 'Easy does it.'], ['Så där ja.', 'Vad sägs om den här?', 'Lugnt och fint.']),
    win: P(['Oh! I won? How nice!', 'Good game, truly.', 'Lucky tiles today!'], ['Oj! Vann jag? Så trevligt!', 'Bra match, verkligen.', 'Turliga brickor idag!']),
    lose: P(['Well played, you deserve it.', "Ay, you're too good for me.", "I'll practise more!"], ['Bra spelat, du förtjänar det.', 'Ay, du är för bra för mig.', 'Jag ska öva mer!']),
    taunt: P(['Careful now...', 'I have a little surprise.', "Don't get too comfy!"], ['Försiktigt nu...', 'Jag har en liten överraskning.', 'Bli inte för bekväm!']),
    think: P(['Hmm, let me see...', 'Which one, which one...', 'Un momento...'], ['Hmm, låt mig se...', 'Vilken, vilken...', 'Un momento...']),
  },
  chatty: {
    greet: P(['Did you hear the news? Sit, sit!', 'Ay, finally someone to talk to!', 'Ready? I talk, you play!'], ['Har du hört nyheten? Sätt dig, sätt dig!', 'Ay, äntligen någon att prata med!', 'Redo? Jag pratar, du spelar!']),
    play: P(['And — boom — there it goes.', 'Like I was saying...', 'Take that, and listen to this:'], ['Och — pang — där åker den.', 'Som jag sa...', 'Ta den, och hör här:']),
    win: P(['Told you! I told everybody!', 'Wait till the neighbours hear!', '¡Qué bueno! Another story to tell!'], ['Vad sa jag! Jag sa det till alla!', 'Vänta bara tills grannarna hör!', '¡Qué bueno! Ännu en historia att berätta!']),
    lose: P(['Nobody needs to hear about this...', 'Ay, I was distracted talking!', 'Fine, fine. Rematch tomorrow?'], ['Ingen behöver få höra om det här...', 'Ay, jag pratade för mycket!', 'Okej, okej. Revansch i morgon?']),
    taunt: P(["Psst... you're losing.", "Everyone's watching, you know.", 'Even my cousin plays better!'], ['Psst... du förlorar.', 'Alla tittar, vet du.', 'Till och med min kusin spelar bättre!']),
    think: P(['Where was I?', 'Hmm, hmm, hmm...', 'Let me count... no, wait.'], ['Var var jag?', 'Hmm, hmm, hmm...', 'Låt mig räkna... nej, vänta.']),
  },
  flirty: {
    greet: P(['Well hello there, challenger.', 'You came to dance or to play?', 'Mmm, a new face. I like it.'], ['Hallå där, utmanare.', 'Kom du för att dansa eller spela?', 'Mmm, ett nytt ansikte. Det gillar jag.']),
    play: P(['A little step... and a turn.', 'Smooth, ¿verdad?', 'Follow my lead.'], ['Ett litet steg... och en piruett.', 'Smidigt, ¿verdad?', 'Följ mig.']),
    win: P(['Thank you for the dance!', "Don't be sad, cariño.", 'That was fun — for me!'], ['Tack för dansen!', 'Var inte ledsen, cariño.', 'Det där var kul — för mig!']),
    lose: P(['You stepped on my toes!', "Ooh, you've got rhythm.", 'Next song is mine.'], ['Du trampade mig på tårna!', 'Ooh, du har rytm.', 'Nästa låt är min.']),
    taunt: P(['Keep up, mi amor.', 'Too hot for you?', "Ay, you're blushing!"], ['Häng med, mi amor.', 'För hett för dig?', 'Ay, du rodnar!']),
    think: P(['Decisions, decisions...', 'Should I be nice? No.', 'Mmm...'], ['Beslut, beslut...', 'Ska jag vara snäll? Nej.', 'Mmm...']),
  },
  wise: {
    greet: P(['Sit, child. The tiles have stories.', 'Patience is the best tile.', "I've played since before your parents met."], ['Sätt dig, barn. Brickorna har historier.', 'Tålamod är den bästa brickan.', 'Jag har spelat sedan innan dina föräldrar träffades.']),
    play: P(['As it was meant to be.', 'Slowly, slowly.', 'Count, then play.'], ['Som det var menat.', 'Sakta, sakta.', 'Räkna först, spela sen.']),
    win: P(['Experience, mijo.', 'The table remembers everything.', 'Come back when the moon is full.'], ['Erfarenhet, mijo.', 'Bordet minns allt.', 'Kom tillbaka vid fullmåne.']),
    lose: P(['The student surpasses the teacher.', 'Bien hecho. Well done.', 'My eyes are not what they were.'], ['Eleven överträffar läraren.', 'Bien hecho. Bra gjort.', 'Mina ögon är inte vad de varit.']),
    taunt: P(['You rush like the tide.', 'I saw that move in 1962.', 'Hmm. Interesting choice.'], ['Du rusar som tidvattnet.', 'Det draget såg jag 1962.', 'Hmm. Intressant val.']),
    think: P(['Let the tiles speak.', 'Mmm, sí, sí...', 'Patience...'], ['Låt brickorna tala.', 'Mmm, sí, sí...', 'Tålamod...']),
  },
  boastful: {
    greet: P(["You're playing the best, you know.", "Ready to lose? I'm ready to win.", "Take a photo, it's an honour."], ['Du spelar mot den bästa, vet du.', 'Redo att förlora? Jag är redo att vinna.', 'Ta ett foto, det är en ära.']),
    play: P(['Masterful!', 'Did you see that?', 'Textbook. My textbook.'], ['Mästerligt!', 'Såg du det där?', 'Som i boken. Min bok.']),
    win: P(['Naturally!', 'Another trophy for the shelf!', 'Was there ever any doubt?'], ['Naturligtvis!', 'En pokal till på hyllan!', 'Fanns det någonsin något tvivel?']),
    lose: P(['The tiles were rigged!', 'I let you win. Obviously.', 'This never happened.'], ['Brickorna var fixade!', 'Jag lät dig vinna. Självklart.', 'Det här hände aldrig.']),
    taunt: P(['Is that your best?', 'Watch and learn!', 'Ha! Amateur.'], ['Är det ditt bästa?', 'Titta och lär!', 'Ha! Amatör.']),
    think: P(['Too many winning moves...', 'Which brilliant play...', 'Hmm, all excellent.'], ['För många vinnande drag...', 'Vilket briljant drag...', 'Hmm, alla utmärkta.']),
  },
  grumpy: {
    greet: P(['Hmph. Sit down.', 'Make it quick.', 'Another challenger. Wonderful.'], ['Hmpf. Sätt dig.', 'Gör det snabbt.', 'Ännu en utmanare. Underbart.']),
    play: P(['There.', 'Hmph.', 'Your turn. Hurry.'], ['Där.', 'Hmpf.', 'Din tur. Skynda.']),
    win: P(['Expected.', 'Now leave me alone.', 'Good. Pay the bartender.'], ['Väntat.', 'Lämna mig ifred nu.', 'Bra. Betala bartendern.']),
    lose: P(['Bah!', "Beginner's luck.", 'I need a drink.'], ['Bah!', 'Nybörjartur.', 'Jag behöver en drink.']),
    taunt: P(['Is that all?', 'You play like my knees feel.', 'Pathetic.'], ['Är det allt?', 'Du spelar som mina knän känns.', 'Patetiskt.']),
    think: P(['Quiet.', 'Hmm.', "Don't rush me."], ['Tyst.', 'Hmm.', 'Stressa inte mig.']),
  },
  hustler: {
    greet: P(['Friendly game? Sure... friendly.', "Let's make it interesting.", 'Nice watch. Shame if you lost it.'], ['Vänskaplig match? Visst... vänskaplig.', 'Vi gör det intressant.', 'Fin klocka. Synd om du förlorade den.']),
    play: P(['Oops. Did I do that?', "Read 'em and weep.", 'Just like I planned.'], ['Hoppsan. Gjorde jag det?', 'Läs och gråt.', 'Precis som jag planerat.']),
    win: P(['Pleasure doing business.', 'Better luck next time, pal.', 'Easy money.'], ['Ett nöje att göra affärer.', 'Bättre lycka nästa gång, kompis.', 'Lätta pengar.']),
    lose: P(["You're good. Too good.", 'Who taught you that?', 'Double or nothing?'], ['Du är bra. För bra.', 'Vem lärde dig det där?', 'Dubbelt eller kvitt?']),
    taunt: P(["I know what you're holding.", 'Tick tock.', "You're sweating, friend."], ['Jag vet vad du har på hand.', 'Tick tack.', 'Du svettas, vän.']),
    think: P(["Let's see your tell...", 'Counting tiles. And money.', 'Hmm...'], ['Får se vad du avslöjar...', 'Räknar brickor. Och pengar.', 'Hmm...']),
  },
  artist: {
    greet: P(['Ah, a new rhythm walks in.', "Let's make something beautiful.", 'Every game is a song.'], ['Ah, en ny rytm kliver in.', 'Nu skapar vi något vackert.', 'Varje parti är en sång.']),
    play: P(['A little improvisation.', 'Bam — syncopation!', 'Feel that groove?'], ['Lite improvisation.', 'Bam — synkopering!', 'Känner du groovet?']),
    win: P(['And... curtain!', 'Bravo, bravo, me!', 'That was my masterpiece.'], ['Och... ridå!', 'Bravo, bravo, jag!', 'Det där var mitt mästerverk.']),
    lose: P(['A sad song... but a good one.', 'You stole the show.', 'Encore? Please?'], ['En sorglig sång... men en bra.', 'Du stal showen.', 'Extranummer? Snälla?']),
    taunt: P(['Off-beat, friend.', 'Wrong key!', 'You call that art?'], ['Ur takt, vän.', 'Fel tonart!', 'Kallar du det konst?']),
    think: P(['Waiting for inspiration...', 'La la la... hmm.', 'One more bar...'], ['Väntar på inspiration...', 'La la la... hmm.', 'En takt till...']),
  },
  mystic: {
    greet: P(['The cards said you would come.', 'I see... a double six in your future.', 'Sit. The spirits are listening.'], ['Korten sa att du skulle komma.', 'Jag ser... en dubbelsexa i din framtid.', 'Sätt dig. Andarna lyssnar.']),
    play: P(['As foretold.', 'The stars approve.', 'Destiny places this tile.'], ['Som förutspått.', 'Stjärnorna godkänner.', 'Ödet lägger denna bricka.']),
    win: P(['It was written.', 'The spirits never lie.', 'Cross my palm with points!'], ['Det stod skrivet.', 'Andarna ljuger aldrig.', 'Fyll min hand med poäng!']),
    lose: P(['The cards were... cloudy.', 'Mercury is in retrograde!', 'I foresaw this. Truly.'], ['Korten var... dimmiga.', 'Merkurius går baklänges!', 'Jag förutsåg detta. Verkligen.']),
    taunt: P(['I see your next move.', 'Your aura is... worried.', 'Beware the blank tile.'], ['Jag ser ditt nästa drag.', 'Din aura är... orolig.', 'Akta dig för den blanka brickan.']),
    think: P(['The mists are parting...', 'Ooommm...', 'I sense... something.'], ['Dimmorna skingras...', 'Ooommm...', 'Jag anar... något.']),
  },
  player: {
    greet: P(['¡Vamos! Let’s play.', 'Good luck — you’ll need it!', 'Nice to meet you!'], ['¡Vamos! Nu kör vi.', 'Lycka till — du kommer behöva det!', 'Trevligt att träffas!']),
    play: P(['My move!', 'How about that?', 'Your turn.'], ['Mitt drag!', 'Vad sägs om det?', 'Din tur.']),
    win: P(['¡Sí! I did it!', 'What a game!', 'On to the next table!'], ['¡Sí! Jag klarade det!', 'Vilket parti!', 'Vidare till nästa bord!']),
    lose: P(['Next time...', 'Ay, so close!', 'I’ll be back.'], ['Nästa gång...', 'Ay, så nära!', 'Jag kommer tillbaka.']),
    taunt: P(['Feeling the heat?', 'Domino coming!', 'Watch this.'], ['Känner du hettan?', 'Domino på gång!', 'Titta här.']),
    think: P(['Let me think...', 'Hmm...', 'Which tile...'], ['Låt mig tänka...', 'Hmm...', 'Vilken bricka...']),
  },
};

export const BOSS_QUOTES = {
  shark: {
    greet: P(['Smell that? Fresh blood in the water.', 'Welcome to my waters, little fish.', 'Sit. The shark is hungry.'], ['Känner du lukten? Färskt blod i vattnet.', 'Välkommen till mina vatten, lilla fisk.', 'Sätt dig. Hajen är hungrig.']),
    play: P(['Snap.', 'Circling...', 'Chomp.'], ['Snap.', 'Cirklar...', 'Chomp.']),
    win: P(['Swallowed whole.', 'The shark always eats.', 'Nothing personal, fish.'], ['Uppslukad hel.', 'Hajen äter alltid.', 'Inget personligt, fisk.']),
    lose: P(['Impossible... a fish with teeth!', "You've earned the fin.", 'The tide turns... for now.'], ['Omöjligt... en fisk med tänder!', 'Du har förtjänat fenan.', 'Tidvattnet vänder... för nu.']),
    taunt: P(['I can smell your fear.', 'Swim faster.', 'Nice tiles. Mine now.'], ['Jag känner lukten av din rädsla.', 'Simma fortare.', 'Fina brickor. Mina nu.']),
    think: P(['Mm. Which bite first?', 'Patience. Sharks wait.', 'Circling, circling...'], ['Mm. Vilken tugga först?', 'Tålamod. Hajar väntar.', 'Cirklar, cirklar...']),
  },
  diva: {
    greet: P(['Darling, the night is mine.', 'Welcome to my club. Try to keep up.', 'The spotlight is on me — always.'], ['Älskling, natten är min.', 'Välkommen till min klubb. Försök hänga med.', 'Strålkastaren är på mig — alltid.']),
    play: P(['Fabulous.', 'Encore!', 'Shine, darling.'], ['Fabulöst.', 'Extranummer!', 'Glittra, älskling.']),
    win: P(['Bow to the Queen!', 'The night belongs to me.', 'Another standing ovation.'], ['Buga för drottningen!', 'Natten tillhör mig.', 'Ännu en stående ovation.']),
    lose: P(['The music... stopped?', 'A new star is born. Hmph.', "I'll be back for the encore."], ['Musiken... tystnade?', 'En ny stjärna är född. Hmpf.', 'Jag kommer tillbaka till extranumret.']),
    taunt: P(["You're dimming, darling.", 'Is that sequins or sweat?', 'Dance, little one!'], ['Du falnar, älskling.', 'Är det paljetter eller svett?', 'Dansa, lilla vän!']),
    think: P(['Hmm, which sparkle...', 'The crowd is waiting.', 'Let them wait.'], ['Hmm, vilket glitter...', 'Publiken väntar.', 'Låt dem vänta.']),
  },
  smoke: {
    greet: P(['Sit. Breathe the smoke of legends.', 'Every empire starts with one tile.', 'You have nerve, coming here.'], ['Sätt dig. Andas legendernas rök.', 'Varje imperium börjar med en bricka.', 'Du har mod som kommer hit.']),
    play: P(['Puff.', 'Like smoke — you never saw it.', 'Business.'], ['Puff.', 'Som rök — du såg den aldrig.', 'Affärer.']),
    win: P(['Up in smoke.', 'My house always wins.', 'Have a cigar. On me.'], ['Upp i rök.', 'Mitt hus vinner alltid.', 'Ta en cigarr. Jag bjuder.']),
    lose: P(['The smoke clears... and you remain.', 'Respect. Rare, but earned.', 'My empire... shaken.'], ['Röken skingras... och du står kvar.', 'Respekt. Sällsynt, men förtjänad.', 'Mitt imperium... skakat.']),
    taunt: P(["You can't see through the smoke.", 'I own this street. And this table.', 'Your move. Your mistake.'], ['Du ser inte genom röken.', 'Jag äger den här gatan. Och bordet.', 'Ditt drag. Ditt misstag.']),
    think: P(['Mmmh... *puff*', 'Let it burn slowly.', 'A good cigar takes time.'], ['Mmmh... *puff*', 'Låt den brinna sakta.', 'En god cigarr tar tid.']),
  },
  king: {
    greet: P(['At last! The final challenger!', 'I am the heat. I am the game!', 'Kneel before the King of Dominoes!'], ['Äntligen! Den sista utmanaren!', 'Jag är hettan. Jag är spelet!', 'Knäfall för Dominokungen!']),
    play: P(['Feel the fire!', '¡Caliente!', 'Burn!'], ['Känn elden!', '¡Caliente!', 'Brinn!']),
    win: P(['The crown stays with me!', 'Ashes! Nothing but ashes!', 'Ha ha ha! Forever King!'], ['Kronan stannar hos mig!', 'Aska! Bara aska!', 'Ha ha ha! Kung för evigt!']),
    lose: P(['No... the fire... fades...', 'You... are the new heat.', "Take the crown. You've earned it."], ['Nej... elden... slocknar...', 'Du... är den nya hettan.', 'Ta kronan. Du har förtjänat den.']),
    taunt: P(['Too hot to handle?', 'Your tiles are melting!', 'Feel the inferno!'], ['För hett för dig?', 'Dina brickor smälter!', 'Känn infernot!']),
    think: P(['The flames whisper...', 'Hmm... which way to burn you?', 'Patience, the fire grows.'], ['Lågorna viskar...', 'Hmm... hur ska jag bränna dig?', 'Tålamod, elden växer.']),
  },
};

/** Build a quote set from an archetype pool plus a personal catchphrase. */
export function quotesFor(archetype, catchphrase) {
  const base = POOLS[archetype] || POOLS.gentle;
  const out = {};
  for (const [k, v] of Object.entries(base)) out[k] = { en: [...v.en], sv: [...v.sv] };
  if (catchphrase) {
    out.greet.en.unshift(catchphrase[0]);
    out.greet.sv.unshift(catchphrase[1]);
    out.taunt.en.push(catchphrase[0]);
    out.taunt.sv.push(catchphrase[1]);
  }
  return out;
}
