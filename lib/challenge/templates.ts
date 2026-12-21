import type { CardSelector, CardTypeMode } from '@/lib/cards/types';
import type { ChallengeStyle } from '@/lib/engine/types';

export interface ChallengeTemplate {
  id: string;
  style: ChallengeStyle;
  /** Sentence with {slot} placeholders filled from `slots` at generation time. */
  text: string;
  slots: Record<string, string[]>;
  selector: CardSelector;
  modes?: CardTypeMode[];
}

const ALL: CardTypeMode[] = ['monsters', 'mixed', 'spells_traps'];

export const TEMPLATES: ChallengeTemplate[] = [
  /* Absurd */
  {
    id: 'absurd-dance-off',
    style: 'absurd',
    text: 'Build a squad of {creature} cards that could win a full dance-off against {rival} at {place}',
    slots: {
      creature: ['cute', 'pointy eared', 'tiny but loud', 'sparkly', 'unreasonably cheerful'],
      rival: ['a confused librarian', 'three ducks in a trench coat', 'the moon itself'],
      place: ['a haunted school disco', 'the middle of a thunderstorm', 'a very serious board meeting'],
    },
    selector: { anyTags: ['cute'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'absurd-picnic',
    style: 'absurd',
    text: 'Pack the ultimate duel picnic basket using {snack} cards that could impress {guest} at {place}',
    slots: {
      snack: ['suspiciously round', 'shiny', 'slightly haunted', 'enormous'],
      guest: ['a judgmental chef', 'your rival from school', 'a dragon with strict table manners'],
      place: ['the edge of a volcano', 'a rooftop at sunset', 'the quietest library on Earth'],
    },
    selector: { anyTags: ['iconic-spell', 'cute', 'funny'] },
  },
  {
    id: 'absurd-guards',
    style: 'absurd',
    text: 'Hire a team of {creature} cards to guard {treasure} from {villain} during one very long night',
    slots: {
      creature: ['sleepy', 'ultra serious', 'dramatic', 'loyal'],
      treasure: ['the last slice of cake', 'a crown made of biscuits', 'a golden spoon of destiny'],
      villain: ['Baron von Biscuit', 'a raccoon in a tiny cape', 'Sir Snoresalot'],
    },
    selector: { anyTags: ['cute', 'funny', 'hero'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'absurd-fashion',
    style: 'absurd',
    text: 'Strut into {place} wearing an outfit inspired by {creature} cards and scandalize {audience}',
    slots: {
      place: ['a fashion show', 'a haunted castle ball', 'the school talent contest'],
      creature: ['sparkly', 'feathered', 'armoured', 'slightly glowing'],
      audience: ['three stern judges', 'a millennium old vampire', 'everyone you went to school with'],
    },
    selector: { anyTags: ['cute', 'iconic', 'light'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'absurd-road-trip',
    style: 'absurd',
    text: 'Survive a road trip playlist battle where {creature} cards must defeat {obstacle} before {place}',
    slots: {
      creature: ['loud', 'road ready', 'hopelessly enthusiastic', 'dramatic'],
      obstacle: ['the worst traffic jam in the world', 'a singing toll booth', 'a map that keeps lying'],
      place: ['the beach', "grandma's house", 'the final level of the holidays'],
    },
    selector: { anyTags: ['funny', 'cute', 'hero'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'absurd-haunted',
    style: 'absurd',
    text: 'Clear a haunted house using only {creature} cards and one very brave {sidekick} with a torch',
    slots: {
      creature: ['brave hearted', 'slightly glowing', 'suspiciously calm', 'tiny but fearless'],
      sidekick: ['goldfish', 'house cat', 'seven year old cousin'],
    },
    selector: { anyTags: ['light', 'cute', 'hero'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'absurd-cooking',
    style: 'absurd',
    text: 'Win a cooking contest judged by {judge} using {creature} cards as your extremely odd ingredients',
    slots: {
      judge: ['a dragon food critic', 'the world strictest grandma', 'three raccoons in disguise'],
      creature: ['spicy', 'mysterious', 'sparkly', 'forbidden'],
    },
    selector: { anyTags: ['funny', 'iconic', 'attr:FIRE'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'absurd-library',
    style: 'absurd',
    text: 'Whisper your way to victory at {place} where {creature} cards must outsmart {rival} in silence',
    slots: {
      place: ['the world quietest library', 'a sleeping dragon cave'],
      creature: ['stealthy', 'book smart', 'soft footed', 'wise looking'],
      rival: ['the librarian', 'a very loud wizard', 'the echo itself'],
    },
    selector: { anyTags: ['magician', 'cute', 'light'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'absurd-wedding',
    style: 'absurd',
    text: 'Plan the wedding of the century where {creature} cards cater for {guests} at {place}',
    slots: {
      creature: ['elegant', 'dramatic', 'romantic', 'extremely punctual'],
      guests: ['two rival dragon families', 'a vampire and a werewolf', 'the entire royal court'],
      place: ['a floating castle', 'an enchanted garden', 'the top of a mountain'],
    },
    selector: { anyTags: ['hero', 'light', 'cute'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'absurd-weather',
    style: 'absurd',
    text: 'Stop {disaster} from ruining {place} using a dream team of {creature} cards and pure confidence',
    slots: {
      disaster: ['a storm of raining frogs', 'the great confetti explosion', 'a thunderstorm with opinions'],
      place: ['the summer festival', 'the opening of a famous bakery', 'one very important picnic'],
      creature: ['weatherproof', 'brave', 'dramatically posed'],
    },
    selector: { anyTags: ['hero', 'boardwipe', 'light'] },
    modes: ['monsters', 'mixed'],
  },

  /* Strategic */
  {
    id: 'strategic-siege',
    style: 'strategic',
    text: 'Defend {place} against {enemy} using {creature} cards that hold the line for ten rounds',
    slots: {
      place: ['a mountain fortress', 'the last bridge', 'a harbour town'],
      enemy: ['an armoured horde', 'a siege fleet', 'the rival kingdom'],
      creature: ['tireless', 'heavily armoured', 'sharply disciplined'],
    },
    selector: { anyTags: ['race:Warrior', 'hero', 'machine'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'strategic-rescue',
    style: 'strategic',
    text: 'Rescue {prisoner} from {place} with a strike team of {creature} cards in under one hour',
    slots: {
      prisoner: ['the kingdom heir', 'the court wizard', 'your oldest friend'],
      place: ['a sky fortress', 'the underworld gate', 'a sunken temple'],
      creature: ['swift', 'silent', 'impossibly precise'],
    },
    selector: { anyTags: ['hero', 'light', 'warrior'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'strategic-supply',
    style: 'strategic',
    text: 'Keep {town} alive through winter using {resource} cards while {rival} plots from {place}',
    slots: {
      town: ['a little harbour town', 'a mountain village', 'the last free city'],
      resource: ['well hidden', 'carefully rationed', 'secretly stockpiled'],
      rival: ['a rival guild', 'the iron baron'],
      place: ['the next valley', 'a distant watchtower'],
    },
    selector: { anyTags: ['draw', 'spell', 'revive'] },
  },
  {
    id: 'strategic-duel-club',
    style: 'strategic',
    text: 'Run an underground duel club at {place} where {creature} cards settle every argument in town',
    slots: {
      place: ['a warehouse downtown', 'a school rooftop', 'a basement arcade'],
      creature: ['unpredictable', 'ruthlessly tactical', 'crowd favourite'],
    },
    selector: { anyTags: ['iconic', 'hero'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'strategic-heist',
    style: 'strategic',
    text: 'Pull off the perfect heist at {place} with {creature} cards covering every exit and alias',
    slots: {
      place: ['the national museum', 'a dragon vault', 'the royal treasury'],
      creature: ['quick fingered', 'two faced in the fun way', 'ghost quiet'],
    },
    selector: { anyTags: ['cute', 'dark', 'funny'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'strategic-vault',
    style: 'strategic',
    text: 'Crack the vault of {owner} using {creature} cards that cover fire, ice and extremely rude traps',
    slots: {
      owner: ['the dragon king', 'a retired duelist legend', 'the shadow minister'],
      creature: ['patient', 'trap proof', 'impossibly well drilled'],
    },
    selector: { anyTags: ['negate', 'trap', 'hero'] },
  },
  {
    id: 'strategic-swap',
    style: 'strategic',
    text: 'Outsmart {rival} in a week of trades using {creature} cards that always rise in value',
    slots: {
      rival: ['the market bully', 'a collector with deep pockets', 'your own best friend'],
      creature: ['underrated', 'soon to be famous', 'quietly priceless'],
    },
    selector: { anyTags: ['iconic-spell', 'draw', 'cute'] },
  },
  {
    id: 'strategic-siege-tower',
    style: 'strategic',
    text: 'Bring down the tower of {owner} with {creature} cards built for mirrors, walls and cheap tricks',
    slots: {
      owner: ['the mirror witch', 'an eccentric inventor', 'the town mayor'],
      creature: ['mirror proof', 'wall friendly', 'ridiculously stubborn'],
    },
    selector: { anyTags: ['trap', 'negate', 'spell'] },
  },
  {
    id: 'strategic-tournament',
    style: 'strategic',
    text: 'Win the {event} trophy using {creature} cards while {rival} copies your every move',
    slots: {
      event: ['annual school tournament', 'harbour city championship', 'midnight invitational'],
      creature: ['adaptive', 'unreadable', 'built for pressure'],
      rival: ['the defending champion', 'a copycat prodigy', 'your childhood nemesis'],
    },
    selector: { anyTags: ['hero', 'iconic', 'warrior'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'strategic-expedition',
    style: 'strategic',
    text: 'Lead an expedition to {place} where {creature} cards must survive {hazard} and each other',
    slots: {
      place: ['a lost desert temple', 'the frozen north', 'an unmapped jungle'],
      creature: ['hardy', 'resourceful', 'suspiciously well stocked'],
      hazard: ['quicksand and gossip', 'a very territorial river serpent', 'the worst weather on record'],
    },
    selector: { anyTags: ['hero', 'revive', 'draw'] },
  },

  /* Roast */
  {
    id: 'roast-rival',
    style: 'roast',
    text: 'Prove {rival} is cooked using {creature} cards while the whole {place} watches in silence',
    slots: {
      rival: ['your rival', 'the reigning champion', 'the loudest kid in school'],
      creature: ['merciless', 'perfectly timed', 'embarrassingly powerful'],
      place: ['duel arena', 'school cafeteria', 'livestream chat'],
    },
    selector: { anyTags: ['villain', 'boardwipe', 'dark'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'roast-collection',
    style: 'roast',
    text: 'Defend a collection of {creature} cards against {critic} who called it a pile of cardboard',
    slots: {
      creature: ['beautiful', 'priceless', 'historically important'],
      critic: ['a smug collector', 'your older sibling', 'a self proclaimed expert'],
    },
    selector: { anyTags: ['iconic', 'funny', 'useless'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'roast-bargain',
    style: 'roast',
    text: 'Win the bargain of the century at {place} by outbidding {rival} for {creature} cards',
    slots: {
      place: ['the swap meet', 'a rainy market', 'an estate sale'],
      rival: ['a billionaire in a tracksuit', 'the stall owner nephew', 'your best friend'],
      creature: ['mispriced', 'overlooked', 'secretly legendary'],
    },
    selector: { anyTags: ['draw', 'spell', 'cute'] },
  },
  {
    id: 'roast-alibi',
    style: 'roast',
    text: 'Build an airtight alibi with {creature} cards proving {rival} ate the last {snack} alone',
    slots: {
      rival: ['the team captain', 'your favourite suspect', 'the self declared snack guardian'],
      creature: ['courtroom ready', 'alibi grade', 'witness quality'],
      snack: ['biscuit', 'slice of cake', 'grandma pudding'],
    },
    selector: { anyTags: ['funny', 'magician', 'hero'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'roast-trophy',
    style: 'roast',
    text: 'Claim the {prize} trophy from {rival} using {creature} cards and absolutely no mercy at all',
    slots: {
      prize: ['golden spoon', 'worlds loudest trophy', 'school championship'],
      rival: ['the three time holder', 'a very confident cousin', 'the reigning menace'],
      creature: ['relentless', 'show off grade', 'title worthy'],
    },
    selector: { anyTags: ['iconic', 'light', 'hero'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'roast-comeback',
    style: 'roast',
    text: 'Stage the greatest comeback ever against {rival} with {creature} cards nobody believed in',
    slots: {
      rival: ['the undefeated champion', 'a whole stadium of doubters', 'last years winner'],
      creature: ['doubted', 'underpriced', 'secretly unstoppable'],
    },
    selector: { anyTags: ['useless', 'cute', 'funny'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'roast-ghost',
    style: 'roast',
    text: 'Exorcise the ghost of {place} using {creature} cards while {rival} films everything live',
    slots: {
      place: ['the old school', 'a haunted hotel', 'grandpa house'],
      creature: ['brave', 'ghost proof', 'camera ready'],
      rival: ['your streaming friend', 'the local influencer', 'a very brave neighbour'],
    },
    selector: { anyTags: ['light', 'spell', 'revive'] },
  },
  {
    id: 'roast-detention',
    style: 'roast',
    text: 'Escape detention at {place} armed with {creature} cards and a plan involving {tool}',
    slots: {
      place: ['school', 'the harbour office', 'a very strict library'],
      creature: ['escape grade', 'sneaky', 'warden approved'],
      tool: ['a paperclip', 'one dramatic speech', 'a borrowed ladder'],
    },
    selector: { anyTags: ['funny', 'dark', 'cute'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'roast-auction',
    style: 'roast',
    text: 'Shame {rival} at the {event} auction using {creature} cards bought for pocket change',
    slots: {
      rival: ['the smug collector', 'a rival dealer', 'your own uncle'],
      event: ['charity', 'museum benefit', 'harbour'],
      creature: ['mislabelled', 'dirt cheap', 'actually priceless'],
    },
    selector: { anyTags: ['magician', 'spell', 'iconic-spell'] },
  },

  /* Anime */
  {
    id: 'anime-friendship',
    style: 'anime',
    text: 'Win the power of friendship battle against {villain} using {creature} cards and a speech',
    slots: {
      villain: ['the shadow king', 'a rival with a tragic backstory', 'the voice in the mirror'],
      creature: ['heart driven', 'friendship charged', 'long awaited'],
    },
    selector: { anyTags: ['hero', 'light', 'kuriboh'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'anime-tournament-island',
    style: 'anime',
    text: 'Survive {event} on a mysterious island where {creature} cards decide who goes home',
    slots: {
      event: ['a duelist tournament', 'a monster island contest', 'the final exam'],
      creature: ['battle ready', 'wildcard grade', 'main character energy'],
    },
    selector: { anyTags: ['iconic', 'hero', 'monster'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'anime-sensei',
    style: 'anime',
    text: 'Pass the final trial of {sensei} using {creature} cards in a duel that lasts three episodes',
    slots: {
      sensei: ['the retired champion', 'a masked mentor', 'the strictest teacher alive'],
      creature: ['disciple grade', 'surprisingly talented', 'destined'],
    },
    selector: { anyTags: ['magician', 'warrior', 'hero'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'anime-dragon',
    style: 'anime',
    text: 'Tame the {dragon} of {place} with a team of {creature} cards and one honest conversation',
    slots: {
      dragon: ['ancient sky dragon', 'grumpy volcano dragon', 'tiny dragon with big feelings'],
      place: ['the floating peaks', 'an underwater city', 'the last volcano'],
      creature: ['dragon friendly', 'patient', 'ridiculously brave'],
    },
    selector: { anyTags: ['dragon'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'anime-gods',
    style: 'anime',
    text: 'Earn the blessing of gods at {place} by offering {creature} cards in the oldest duel ritual',
    slots: {
      place: ['a desert temple', 'the summit shrine', 'a forgotten tomb'],
      creature: ['sacred', 'god touched', 'legendary grade'],
    },
    selector: { anyTags: ['egyptian-god', 'sacred-beast', 'iconic'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'anime-madeup',
    style: 'anime',
    text: 'Defeat the {villain} with a dream team of {creature} cards assembled across three seasons',
    slots: {
      villain: ['dark sorcerer', 'fallen guardian', 'machine emperor'],
      creature: ['seasoned', 'screen ready', 'fan favourite'],
    },
    selector: { anyTags: ['villain', 'dark', 'machine'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'anime-school',
    style: 'anime',
    text: 'Become the {title} of {place} using {creature} cards and an unreasonable amount of confidence',
    slots: {
      title: ['champion', 'guardian', 'number one duelist'],
      place: ['the school academy', 'the harbour town', 'the whole kingdom'],
      creature: ['protagonist grade', 'plot armoured', 'unexpectedly strong'],
    },
    selector: { anyTags: ['hero', 'iconic', 'warrior'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'anime-spirit',
    style: 'anime',
    text: 'Befriend the spirit of {place} through a duel ritual using {creature} cards and pure respect',
    slots: {
      place: ['the old forest', 'a moonlit lake', 'the abandoned shrine'],
      creature: ['spirit friendly', 'ancient', 'surprisingly gentle'],
    },
    selector: { anyTags: ['revive', 'light', 'spell'] },
  },
  {
    id: 'anime-rival',
    style: 'anime',
    text: 'Finally beat {rival} in the duel that decides {stakes} using {creature} cards of destiny',
    slots: {
      rival: ['your childhood rival', 'the prodigy', 'the mysterious transfer student'],
      stakes: ['the championship', 'who keeps the legendary card', 'the fate of the academy'],
      creature: ['destiny grade', 'long trained', 'ancient'],
    },
    selector: { anyTags: ['iconic', 'dragon', 'magician'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'anime-festival',
    style: 'anime',
    text: 'Light up the {event} festival with {creature} cards that steal the show from {rival}',
    slots: {
      event: ['harbour', 'summer', 'starlight academy'],
      creature: ['showstopping', 'sparkle grade', 'crowd approved'],
      rival: ['the senior team', 'a visiting idol squad', 'last years winners'],
    },
    selector: { anyTags: ['cute', 'light', 'hero'] },
    modes: ['monsters', 'mixed'],
  },

  /* Chaotic */
  {
    id: 'chaotic-swap',
    style: 'chaotic',
    text: 'Swap lives with {rival} for one day using {creature} cards while chaos takes the wheel',
    slots: {
      rival: ['your rival', 'the school principal', 'a professional jewel thief'],
      creature: ['life swapping', 'suspiciously magical', 'chaos approved'],
    },
    selector: { anyTags: ['spell', 'magician', 'negate'] },
  },
  {
    id: 'chaotic-zoo',
    style: 'chaotic',
    text: 'Run a zoo at {place} where {creature} cards have unionised and demand {demand}',
    slots: {
      place: ['midnight zoo', 'school zoo day', 'a floating menagerie'],
      creature: ['unionised', 'demanding', 'suspiciously organised'],
      demand: ['better snacks', 'shorter hours', 'a tiny stage'],
    },
    selector: { anyTags: ['cute', 'funny', 'race:Beast'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'chaotic-time',
    style: 'chaotic',
    text: 'Fix a broken timeline at {place} before {disaster} using {creature} cards and zero planning',
    slots: {
      place: ['the clock tower', 'a school hallway in 1999', 'the end of the world'],
      disaster: ['everyone turns into statues', 'the moon falls down', 'all duels become dance battles'],
      creature: ['time torn', 'paradox proof', 'accidentally perfect'],
    },
    selector: { anyTags: ['magician', 'light', 'spell'] },
  },
  {
    id: 'chaotic-museum',
    style: 'chaotic',
    text: 'Wake up every exhibit at {place} using {creature} cards while {villain} tries to stop you',
    slots: {
      place: ['the natural history museum', 'a wax museum', 'an ancient tomb gallery'],
      creature: ['exhibit grade', 'self moving', 'museum approved'],
      villain: ['the night guard', 'a rival collector', 'the museum AI'],
    },
    selector: { anyTags: ['iconic', 'dark', 'monster'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'chaotic-zombie',
    style: 'chaotic',
    text: 'Survive {event} with a team of {creature} cards, one umbrella and a gym membership',
    slots: {
      event: ['a zombie picnic', 'the great shuffle', 'a haunted funfair night'],
      creature: ['survival grade', 'gym ready', 'umbrella certified'],
    },
    selector: { anyTags: ['revive', 'dark', 'funny'] },
  },
  {
    id: 'chaotic-portal',
    style: 'chaotic',
    text: 'Close the portal at {place} using {creature} cards before {thing} escapes into {town}',
    slots: {
      place: ['the old arcade', 'a school basement', 'the harbour lighthouse'],
      thing: ['a very confident dragon', 'three hundred garden gnomes', 'the moon on strike'],
      town: ['your home town', 'the capital', 'a quiet little village'],
      creature: ['portal grade', 'chaos taming', 'extremely brave'],
    },
    selector: { anyTags: ['spell', 'dragon', 'magician'] },
  },
  {
    id: 'chaotic-band',
    style: 'chaotic',
    text: 'Headline the {event} concert with {creature} cards as your backing band for one night only',
    slots: {
      event: ['school', 'harbour side', 'underground'],
      creature: ['loud', 'backing band grade', 'rhythmically gifted'],
    },
    selector: { anyTags: ['funny', 'cute', 'hero'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'chaotic-wizard-mail',
    style: 'chaotic',
    text: 'Deliver the cursed package to {address} using {creature} cards while {villain} intercepts every route',
    slots: {
      address: ['a lighthouse keeper', 'the wizard council', 'your future self'],
      creature: ['courier grade', 'curse resistant', 'route proof'],
      villain: ['a rival courier', 'the package itself', 'a very fast crow'],
    },
    selector: { anyTags: ['dark', 'cute', 'hero'] },
    modes: ['monsters', 'mixed'],
  },
  {
    id: 'chaotic-exam',
    style: 'chaotic',
    text: 'Cheat the final exam of {subject} using {creature} cards hidden inside {hiding} at {place}',
    slots: {
      subject: ['ancient history', 'advanced duelling', 'extremely hard mathematics'],
      creature: ['exam grade', 'note taking', 'suspiciously clever'],
      hiding: ['a hollow textbook', 'an enormous sandwich', 'a very suspicious hat'],
      place: ['school', 'the academy hall', 'a deserted classroom'],
    },
    selector: { anyTags: ['magician', 'draw', 'spell'] },
  },
  {
    id: 'chaotic-golem',
    style: 'chaotic',
    text: 'Build a golem from {creature} cards to guard {place} from {villain} and mild embarrassment',
    slots: {
      creature: ['stackable', 'loyal', 'surprisingly cuddly'],
      place: ['the school gate', 'a candy shop', 'the harbour pier'],
      villain: ['a candy obsessed dragon', 'the neighbourhood cat', 'a rival golem club'],
    },
    selector: { anyTags: ['machine', 'hero', 'cute'] },
    modes: ['monsters', 'mixed'],
  },
];

export const ALL_MODES: readonly CardTypeMode[] = ALL;
