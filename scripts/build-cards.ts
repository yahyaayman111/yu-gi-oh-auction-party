/**
 * Builds data/cards.json, the card snapshot the game runs on.
 *
 * Default mode is offline and deterministic: it writes the curated table below
 * with YGOPRODeck small image URLs, so `npm run cards:build` works anywhere.
 *
 * Run with --fetch to refresh names, stats and text from the live YGOPRODeck
 * API for every id in the table. Run with --download-images to download the
 * small images into public/cards/ and point the snapshot at local paths.
 *
 * Usage:
 *   npm run cards:build
 *   npx tsx scripts/build-cards.ts --fetch
 *   npx tsx scripts/build-cards.ts --fetch --download-images
 */
import fs from 'node:fs';
import path from 'node:path';
import type { CardData, CardSnapshot } from '../lib/cards/types';

interface Seed {
  id: number;
  name: string;
  type: string;
  frameType: string;
  desc: string;
  race: string | null;
  attribute: string | null;
  atk: number | null;
  def: number | null;
  level: number | null;
  archetype: string | null;
  tags: string[];
}

const mon = (
  id: number, name: string, frameType: string, race: string, attribute: string | null,
  atk: number | null, def: number | null, level: number | null,
  archetype: string | null, desc: string, tags: string[] = [],
): Seed => ({ id, name, type: 'Monster', frameType, desc, race, attribute, atk, def, level, archetype, tags });

const st = (
  id: number, name: string, kind: 'Spell' | 'Trap', desc: string, tags: string[] = [],
): Seed => ({
  id, name, type: kind === 'Spell' ? 'Spell Card' : 'Trap Card',
  frameType: kind === 'Spell' ? 'spell' : 'trap', desc,
  race: null, attribute: null, atk: null, def: null, level: null, archetype: null, tags,
});

const CURATED: Seed[] = [
  /* Dragons and legends */
  mon(89631139, 'Blue-Eyes White Dragon', 'normal', 'Dragon', 'LIGHT', 3000, 2500, 8, 'Blue-Eyes', 'This legendary dragon is a powerful engine of destruction.', ['iconic', 'dragon', 'light', 'hero']),
  mon(74677422, 'Red-Eyes Black Dragon', 'normal', 'Dragon', 'DARK', 2400, 2000, 7, 'Red-Eyes', 'A savage dragon with a scorched, brutal presence.', ['iconic', 'dragon', 'dark', 'villain']),
  mon(23924055, 'Blue-Eyes Ultimate Dragon', 'fusion', 'Dragon', 'LIGHT', 4500, 3800, 12, 'Blue-Eyes', 'Three Blue-Eyes White Dragons fused into one overwhelming force.', ['iconic', 'dragon', 'light']),
  mon(88819587, 'Baby Dragon', 'normal', 'Dragon', 'WIND', 1200, 700, 3, null, 'A small dragon that dreams of growing into a legend.', ['dragon', 'cute']),
  mon(93635702, 'Curse of Dragon', 'normal', 'Dragon', 'DARK', 2000, 1600, 5, null, 'A cursed dragon wrapped in dark flames.', ['dragon', 'dark']),
  mon(17889163, 'B. Skull Dragon', 'fusion', 'Dragon', 'DARK', 3200, 2500, 9, null, 'A dragon fused with a summoned skull.', ['dragon', 'dark', 'villain']),
  mon(78360208, 'Thousand Dragon', 'fusion', 'Dragon', 'EARTH', 2400, 2600, 8, null, 'An ancient dragon with a thousand years of power.', ['dragon']),
  mon(84257639, 'The Flute of Summoning Dragon', 'spell', 'Spell', null, null, null, null, null, 'Call a dragon from your hand with a single note.', ['dragon']),
  mon(44502036, 'Stardust Dragon', 'synchro', 'Dragon', 'WIND', 2500, 2000, 8, 'Stardust', 'A radiant dragon that shields the field from destruction.', ['dragon', 'hero']),
  mon(70902743, 'Red Dragon Archfiend', 'synchro', 'Dragon', 'DARK', 3000, 2000, 8, 'Red Dragon Archfiend', 'A demonic dragon that forces every monster into open battle.', ['dragon', 'dark', 'villain']),
  mon(73580471, 'Black Rose Dragon', 'synchro', 'Dragon', 'FIRE', 2400, 1800, 7, 'Black Rose Dragon', 'When it falls, so does everything else on the field.', ['dragon', 'villain', 'boardwipe']),
  mon(44464916, 'Dark Rebellion Xyz Dragon', 'xyz', 'Dragon', 'DARK', 2500, 2000, 7, 'Number', 'A dark dragon that steals the strength of its enemies.', ['dragon', 'dark', 'villain']),
  mon(79868394, 'Rainbow Dragon', 'effect', 'Dragon', 'LIGHT', 4000, 0, 10, 'Crystal Beast', 'A crystal dragon of impossible beauty and power.', ['dragon', 'light', 'cute']),
  mon(10000001, 'Slifer the Sky Dragon', 'effect', 'Divine-Beast', 'DIVINE', 4000, 4000, 10, 'Egyptian God', 'An Egyptian god whose power grows with every card in hand.', ['iconic', 'egyptian-god', 'dragon']),
  mon(25920796, 'Mountain', 'spell', 'Spell', null, null, null, null, null, 'A field spell for winged beasts and dragons.', ['dragon', 'field']),

  /* Magicians */
  mon(46986414, 'Dark Magician', 'normal', 'Spellcaster', 'DARK', 2500, 2100, 7, 'Dark Magician', 'The ultimate wizard in terms of attack and defense.', ['iconic', 'dark', 'hero', 'magician']),
  mon(38033121, 'Dark Magician Girl', 'effect', 'Spellcaster', 'DARK', 2000, 1700, 6, 'Dark Magician', 'An apprentice magician whose power grows with fallen wizards.', ['iconic', 'dark', 'magician', 'hero']),
  mon(30208479, 'Magician of Black Chaos', 'ritual', 'Spellcaster', 'DARK', 2800, 2600, 8, 'Dark Magician', 'A ritual summoning that calls chaos in wizard form.', ['dark', 'magician', 'villain']),
  mon(72892473, 'Dark Magician of Chaos', 'effect', 'Spellcaster', 'DARK', 2800, 2600, 8, 'Dark Magician', 'Its arrival can bring a fallen spell back from the graveyard.', ['dark', 'magician']),
  mon(48680970, 'Sorcerer of Dark Magic', 'effect', 'Spellcaster', 'DARK', 3200, 2800, 9, 'Dark Magician', 'A supreme magician at the peak of spellcasting power.', ['dark', 'magician']),
  mon(78193831, 'Buster Blader', 'effect', 'Warrior', 'EARTH', 2600, 2300, 7, 'Buster Blader', 'A swordsman sworn to destroy dragons.', ['hero', 'warrior', 'dragon-slayer']),
  mon(90953316, 'Dark Paladin', 'fusion', 'Spellcaster', 'DARK', 2900, 2400, 8, 'Dark Magician', 'Dark Magician fused with the dragon hunting Buster Blader.', ['dark', 'magician', 'dragon-slayer']),
  mon(71625222, 'Time Wizard', 'effect', 'Spellcaster', 'LIGHT', 500, 400, 2, null, 'A quirky wizard who can bend time, for better or worse.', ['funny', 'magician', 'light']),
  mon(72278675, 'Apprentice Magician', 'effect', 'Spellcaster', 'DARK', 400, 400, 2, 'Dark Magician', 'A young magician with more potential than power.', ['dark', 'magician', 'cute']),
  mon(16823690, 'Skilled Dark Magician', 'effect', 'Spellcaster', 'DARK', 1900, 1200, 4, 'Dark Magician', 'A skilled apprentice on the road to mastering dark magic.', ['dark', 'magician']),
  mon(69123138, 'Gemini Elf', 'normal', 'Spellcaster', 'EARTH', 1900, 900, 4, null, 'Twin elves with a mischievous streak.', ['cute', 'magician']),
  mon(15025844, 'Mystical Elf', 'normal', 'Spellcaster', 'LIGHT', 800, 2000, 4, null, 'A graceful elf with formidable defensive power.', ['light', 'magician', 'cute']),
  mon(15391324, 'Witch of the Black Forest', 'effect', 'Spellcaster', 'DARK', 1100, 1200, 4, null, 'A forest witch who finds a monster when she falls.', ['dark', 'magician']),
  mon(39882191, 'Aqua Madoor', 'normal', 'Spellcaster', 'WATER', 1200, 2000, 4, null, 'A water wizard with a sturdy shield of magic.', ['magician']),
  mon(9726844, 'Effect Veiler', 'effect', 'Spellcaster', 'LIGHT', 0, 0, 1, null, 'A light that nullifies a monster and its effects.', ['light', 'negate', 'magician']),
  mon(10979716, 'Chaos Sorcerer', 'effect', 'Spellcaster', 'DARK', 2300, 2000, 6, null, 'A sorcerer of chaos who banishes with a wave.', ['dark', 'magician', 'villain']),

  /* Warriors and heroes */
  mon(6368038, 'Gaia The Fierce Knight', 'normal', 'Warrior', 'EARTH', 2300, 2100, 7, 'Gaia', 'A mighty warrior riding into battle on a fearless steed.', ['iconic', 'hero', 'warrior']),
  mon(32504536, 'Gaia The Dragon Champion', 'fusion', 'Warrior', 'EARTH', 2600, 2100, 7, 'Gaia', 'Gaia fused with a mighty dragon.', ['hero', 'dragon', 'warrior']),
  mon(91152256, 'Celtic Guardian', 'normal', 'Warrior', 'EARTH', 1400, 1200, 4, null, 'An elf warrior with a noble sword and a steady heart.', ['hero', 'warrior']),
  mon(50277355, 'Flame Swordsman', 'fusion', 'Warrior', 'FIRE', 1800, 1600, 5, null, 'A warrior wrapped in living flame.', ['hero', 'warrior']),
  mon(48305365, 'Axe Raider', 'normal', 'Warrior', 'EARTH', 1700, 1150, 4, null, 'A furious axe wielder who never slows down.', ['warrior']),
  mon(5405695, 'Black Luster Soldier', 'ritual', 'Warrior', 'EARTH', 3000, 2500, 8, 'Black Luster Soldier', 'A ritual warrior in gleaming black armour.', ['iconic', 'hero', 'warrior']),
  mon(72955796, 'Black Luster Soldier - Envoy of the Beginning', 'effect', 'Warrior', 'LIGHT', 3000, 2500, 8, 'Black Luster Soldier', 'An envoy of light with devastating elemental power.', ['hero', 'warrior', 'light']),
  mon(89943723, 'Elemental HERO Neos', 'normal', 'Warrior', 'LIGHT', 2500, 2000, 7, 'Elemental HERO', 'A heroic warrior from outer space.', ['iconic', 'hero', 'light']),
  mon(35809262, 'Elemental HERO Flame Wingman', 'fusion', 'Warrior', 'FIRE', 2100, 1200, 6, 'Elemental HERO', 'A winged hero cloaked in flames.', ['hero', 'warrior']),
  mon(41620939, 'Destiny HERO Plasma', 'effect', 'Warrior', 'DARK', 1900, 600, 8, 'Destiny HERO', 'A dark hero that drains the strength of the field.', ['hero', 'dark', 'villain']),
  mon(60800381, 'Junk Warrior', 'synchro', 'Warrior', 'EARTH', 2300, 1300, 5, 'Junk Warrior', 'Junk fused with a warrior will to fight.', ['hero', 'warrior']),
  mon(84013237, 'Number 39: Utopia', 'xyz', 'Warrior', 'LIGHT', 2500, 2000, 4, 'Number', 'A shining warrior holding two golden blades.', ['hero', 'light', 'warrior']),
  mon(10344575, 'Exiled Force', 'effect', 'Warrior', 'EARTH', 1000, 1000, 4, null, 'A soldier willing to go out in a blaze of glory.', ['hero', 'warrior']),
  mon(74590163, 'D.D. Warrior Lady', 'effect', 'Warrior', 'LIGHT', 1500, 1600, 4, null, 'A warrior who banishes the enemy she defeats.', ['hero', 'light', 'warrior']),
  mon(31560030, 'Goblin Attack Force', 'effect', 'Warrior', 'EARTH', 2300, 0, 4, null, 'A goblin strike force that charges hard and rests after.', ['funny', 'warrior']),

  /* Fiends, gods and big threats */
  mon(70781052, 'Summoned Skull', 'normal', 'Fiend', 'DARK', 2500, 1200, 6, null, 'A fiend with a chilling, malevolent presence.', ['iconic', 'dark', 'villain']),
  mon(73176453, 'Dark Ruler Ha Des', 'effect', 'Fiend', 'DARK', 2450, 1800, 6, null, 'The ruler of the underworld, as cruel as his name sounds.', ['dark', 'villain']),
  mon(10000000, 'Obelisk the Tormentor', 'effect', 'Divine-Beast', 'DIVINE', 4000, 4000, 10, 'Egyptian God', 'An Egyptian god of destruction with unstoppable power.', ['iconic', 'egyptian-god']),
  mon(10000010, 'The Winged Dragon of Ra', 'effect', 'Divine-Beast', 'DIVINE', null, null, 10, 'Egyptian God', 'The blazing Egyptian god of the sun. Its battle power is a mystery.', ['iconic', 'egyptian-god']),
  mon(32491822, 'Hamon, Lord of Striking Thunder', 'effect', 'Thunder', 'LIGHT', 4000, 4000, 10, 'Sacred Beast', 'A sacred beast crackling with thunder.', ['sacred-beast', 'light']),
  mon(98501019, 'Raviel, Lord of Phantasms', 'effect', 'Fiend', 'DARK', 4000, 4000, 10, 'Sacred Beast', 'A sacred beast that feeds on phantasms.', ['sacred-beast', 'dark', 'villain']),
  mon(14371510, 'Uria, Lord of Searing Flames', 'effect', 'Pyro', 'FIRE', 0, 0, 10, 'Sacred Beast', 'Its power burns with every trap on the field.', ['sacred-beast', 'villain']),

  /* Exodia */
  mon(33396948, 'Exodia the Forbidden One', 'effect', 'Spellcaster', 'DARK', 1000, 1000, 3, 'Exodia', 'Assemble all five pieces and the duel ends instantly.', ['iconic', 'exodia', 'dark']),
  mon(7902349, 'Left Arm of the Forbidden One', 'effect', 'Spellcaster', 'DARK', 200, 300, 1, 'Exodia', 'One piece of the legendary Forbidden One.', ['exodia', 'dark']),
  mon(54498517, 'Right Arm of the Forbidden One', 'effect', 'Spellcaster', 'DARK', 200, 300, 1, 'Exodia', 'One piece of the legendary Forbidden One.', ['exodia', 'dark']),
  mon(8124921, 'Left Leg of the Forbidden One', 'effect', 'Spellcaster', 'DARK', 200, 300, 1, 'Exodia', 'One piece of the legendary Forbidden One.', ['exodia', 'dark']),
  mon(44519536, 'Right Leg of the Forbidden One', 'effect', 'Spellcaster', 'DARK', 200, 300, 1, 'Exodia', 'One piece of the legendary Forbidden One.', ['exodia', 'dark']),

  /* Small, cute and funny */
  mon(40640057, 'Kuriboh', 'effect', 'Fiend', 'DARK', 300, 200, 1, 'Kuriboh', 'A small, fluffy guardian that saves its duelist from destruction.', ['iconic', 'kuriboh', 'cute', 'funny']),
  mon(57427855, 'Winged Kuriboh', 'effect', 'Fiend', 'LIGHT', 300, 200, 1, 'Kuriboh', 'A Kuriboh with wings and a heroic heart.', ['kuriboh', 'cute', 'hero']),
  mon(13332685, 'Winged Kuriboh LV10', 'effect', 'Fiend', 'LIGHT', 300, 200, 10, 'Kuriboh', 'The little Kuriboh, all grown up and glowing.', ['kuriboh', 'cute']),
  mon(90219263, 'Ojama Yellow', 'normal', 'Beast', 'LIGHT', 1000, 1000, 2, 'Ojama', 'Bright yellow, loud, and proud of it.', ['ojama', 'funny', 'useless', 'cute']),
  mon(43096270, 'Ojama Green', 'normal', 'Beast', 'EARTH', 1000, 1000, 2, 'Ojama', 'Green, greedy, and green with envy.', ['ojama', 'funny', 'useless']),
  mon(28993186, 'Ojama Black', 'normal', 'Beast', 'DARK', 1000, 1000, 2, 'Ojama', 'Dark, dramatic, and completely unserious.', ['ojama', 'funny', 'useless', 'dark']),
  mon(96420089, 'Sangan', 'effect', 'Fiend', 'DARK', 600, 600, 3, null, 'When it falls, a small monster joins your hand.', ['dark', 'cute']),
  mon(76812113, 'Harpie Lady', 'normal', 'Winged Beast', 'WIND', 1300, 1400, 4, 'Harpie', 'A winged harpie of the stormy skies.', ['hero', 'cute']),
  mon(12266229, 'Harpie Lady Sisters', 'effect', 'Winged Beast', 'WIND', 1950, 2100, 6, 'Harpie', 'Three harpie sisters fighting as one.', ['hero']),
  mon(38928636, 'Mystic Tomato', 'effect', 'Plant', 'DARK', 1400, 0, 4, null, 'A tomato with a dark secret. It sprouts allies when defeated.', ['dark', 'funny', 'cute']),
  mon(54652250, 'Man-Eater Bug', 'effect', 'Insect', 'EARTH', 450, 600, 2, null, 'A flip effect that devours a monster on the spot.', ['funny', 'useless']),
  mon(20065258, 'Penguin Soldier', 'effect', 'Aqua', 'WATER', 750, 500, 2, null, 'Penguins return two monsters to the hand.', ['cute', 'funny']),
  mon(36623431, 'Cyber Jar', 'effect', 'Rock', 'EARTH', 600, 600, 3, null, 'Flip it and the whole board gets shuffled.', ['funny', 'boardwipe']),
  mon(88377973, 'Spirit Reaper', 'effect', 'Zombie', 'DARK', 300, 200, 3, null, 'A zombie that clings to life and haunts the field.', ['dark', 'cute', 'funny']),
  mon(27134689, 'Battle Fader', 'effect', 'Fiend', 'DARK', 0, 0, 1, null, 'It fades away to stop an attack, buying one more turn.', ['dark', 'cute']),

  /* Machines, staples and modern threats */
  mon(70095154, 'Cyber Dragon', 'effect', 'Machine', 'LIGHT', 2100, 1600, 5, 'Cyber Dragon', 'A cybernetic dragon from another dimension.', ['iconic', 'cyber', 'light', 'machine', 'dragon']),
  mon(1546123, 'Cyber End Dragon', 'fusion', 'Machine', 'LIGHT', 4000, 2800, 10, 'Cyber Dragon', 'Three Cyber Dragons fused into an unstoppable machine.', ['cyber', 'machine', 'dragon']),
  mon(41209827, 'Cyber Dark Dragon', 'fusion', 'Machine', 'DARK', 3200, 2800, 8, 'Cyber Dragon', 'A dark machine dragon built from legendary dragons.', ['cyber', 'machine', 'dragon', 'dark']),
  mon(81332646, 'Jinzo', 'effect', 'Machine', 'DARK', 2400, 1500, 6, 'Jinzo', 'A machine that shuts down every trap on the field.', ['dark', 'machine', 'negate']),
  mon(14558127, 'Ash Blossom & Joyous Spring', 'effect', 'Zombie', 'FIRE', 0, 1800, 3, null, 'A cherry blossom spirit that can stop almost anything.', ['cute', 'negate', 'iconic']),
  mon(23434538, 'Maxx "C"', 'effect', 'Insect', 'EARTH', 500, 200, 2, null, 'Every card the opponent draws feeds this relentless insect.', ['funny', 'iconic', 'draw']),
  mon(59438930, 'Ghost Ogre & Snow Rabbit', 'effect', 'Zombie', 'LIGHT', 0, 1800, 3, null, 'A snow spirit that destroys what it touches.', ['cute', 'light']),
  mon(27204311, 'Nibiru, the Primal Being', 'effect', 'Rock', 'LIGHT', 3000, 600, 11, null, 'A primal rock being that tributes the whole field.', ['light', 'boardwipe']),
  mon(33198880, 'Tribe-Infecting Virus', 'effect', 'Aqua', 'WATER', 1600, 1000, 4, null, 'A virus that wipes out a whole type of monster.', ['boardwipe', 'villain']),
  mon(24550676, 'D.D. Crow', 'effect', 'Winged Beast', 'DARK', 100, 100, 1, null, 'A crow that snatches a card from the graveyard.', ['dark', 'cute']),
  mon(29301450, 'Knightmare Unicorn', 'link', 'Fiend', 'DARK', 2200, 1700, null, null, 'A nightmare unicorn that shuffles cards away.', ['dark', 'villain', 'funny']),
  mon(86066372, 'Accesscode Talker', 'link', 'Cyberse', 'DARK', 2300, 0, null, 'Accesscode', 'A code talker that deletes monsters with raw power.', ['dark', 'hero']),
  mon(97590747, 'La Jinn the Mystical Genie of the Lamp', 'normal', 'Fiend', 'DARK', 1800, 1000, 4, null, 'A genie of the lamp with a temper to match.', ['dark', 'magician']),
  mon(11091359, 'Beta The Magnet Warrior', 'normal', 'Rock', 'EARTH', 1700, 1600, 4, 'Magnet Warrior', 'A magnet warrior built like a wall.', ['hero']),
  mon(71712619, 'Gamma The Magnet Warrior', 'normal', 'Rock', 'EARTH', 1500, 1800, 4, 'Magnet Warrior', 'A magnet warrior that loves a long fight.', ['hero']),
  mon(39256628, 'Alpha The Magnet Warrior', 'normal', 'Rock', 'EARTH', 1400, 1700, 4, 'Magnet Warrior', 'A magnet warrior with a sharp edge.', ['hero']),

  /* Spells */
  st(83764719, 'Monster Reborn', 'Spell', 'Revive any monster from either graveyard.', ['iconic-spell', 'revive', 'iconic']),
  st(12580477, 'Raigeki', 'Spell', 'Destroy every monster your opponent controls.', ['iconic-spell', 'boardwipe', 'iconic']),
  st(53129443, 'Dark Hole', 'Spell', 'Destroy every monster on the field.', ['iconic-spell', 'boardwipe', 'dark']),
  st(55144522, 'Pot of Greed', 'Spell', 'Draw two cards. Simple as that.', ['iconic-spell', 'draw', 'iconic', 'funny']),
  st(18144506, "Harpie's Feather Duster", 'Spell', 'Destroy every spell and trap your opponent controls.', ['iconic-spell', 'iconic']),
  st(540569, 'Mystical Space Typhoon', 'Spell', 'Destroy one spell or trap on the field.', ['iconic-spell', 'iconic']),
  st(24094653, 'Polymerization', 'Spell', 'Fuse monsters together into something stronger.', ['iconic-spell', 'fusion', 'magician']),
  st(41392891, 'Swords of Revealing Light', 'Spell', 'Your opponent cannot attack for three turns.', ['iconic-spell', 'iconic', 'light']),
  st(4091448, 'Change of Heart', 'Spell', 'Take control of one enemy monster.', ['iconic-spell', 'iconic']),
  st(19613556, 'Heavy Storm', 'Spell', 'Destroy every spell and trap on the field.', ['boardwipe', 'iconic-spell']),
  st(14087893, 'Book of Moon', 'Spell', 'Flip a monster face down or face up.', ['iconic-spell']),
  st(34027152, 'Graceful Charity', 'Spell', 'Draw three cards, then ditch two of them.', ['draw']),
  st(75500290, 'Card Destruction', 'Spell', 'Both duelists ditch their hands and draw fresh cards.', ['draw', 'funny', 'boardwipe']),
  st(40619825, 'Axe of Despair', 'Spell', 'An equip spell that adds serious attack power.', ['iconic-spell']),
  st(77710786, 'Malevolent Nuzzler', 'Spell', 'An equip spell that boosts ATK and DEF.', ['dark']),
  st(80208159, 'Premature Burial', 'Spell', 'Pay life points to revive a monster and equip it.', ['revive']),
  st(88264908, 'Soul Release', 'Spell', 'Banish five cards from the graveyards.', ['dark']),
  st(70368879, 'Upstart Goblin', 'Spell', 'Draw a card. Your opponent gains life points for the privilege.', ['draw', 'funny']),
  st(81439173, 'Foolish Burial', 'Spell', 'Send a monster from your deck to the graveyard.', ['iconic-spell']),
  st(5592238, 'Reinforcement of the Army', 'Spell', 'Add a Level 4 or lower Warrior from your deck to your hand.', ['draw', 'warrior', 'hero']),
  st(9261901, 'Allure of Darkness', 'Spell', 'Draw two cards, then banish a Dark monster or lose your hand.', ['draw', 'dark']),
  st(65305468, 'Pot of Duality', 'Spell', 'Dig through your deck, but no special summons this turn.', ['draw', 'funny']),
  st(21911456, 'Toon World', 'Spell', 'Open the door to the toon world. Mind the cuteness.', ['toon', 'funny', 'iconic-spell', 'cute']),
  st(59197169, 'Yami', 'Spell', 'A field spell that darkens the stage and empowers fiends.', ['dark', 'field']),
  st(85684285, 'Forest', 'Spell', 'A field spell thick with beast power.', ['field']),
  st(2911798, 'Mage Power', 'Spell', 'Each spell and trap you control adds power to the equipped monster.', ['magician']),
  st(64302314, 'United We Stand', 'Spell', 'Every ally on your field makes the equipped monster stronger.', ['iconic-spell', 'hero']),
  st(50984405, 'Shooting Star Bow - Ceal', 'Spell', 'It lets a monster attack directly. Cheeky.', ['funny']),
  st(93221206, 'Temple of the Kings', 'Spell', 'It lets you set traps and play them on the same turn.', ['funny']),
  st(19249727, 'Monster Gate', 'Spell', 'Toss a card and let fate decide what shows up.', ['funny']),
  st(67169062, 'Pot of Avarice', 'Spell', 'Shuffle five cards back into your deck and draw two.', ['draw']),
  st(13378500, 'One Day of Peace', 'Spell', 'Both duelists draw a card. One day of truce.', ['draw', 'funny', 'light']),

  /* Traps */
  st(44095762, 'Mirror Force', 'Trap', 'Destroy every attacking monster. A classic.', ['iconic-trap', 'iconic', 'boardwipe']),
  st(71882724, 'Torrential Tribute', 'Trap', 'When a monster appears, destroy every monster.', ['iconic-trap', 'boardwipe']),
  st(97077563, 'Call of the Haunted', 'Trap', 'Revive a monster and keep it bound to this card.', ['revive', 'iconic-trap']),
  st(41420027, 'Solemn Judgment', 'Trap', 'Negate a summon or effect. Pay half your life points for the privilege.', ['negate', 'iconic-trap']),
  st(10045474, 'Infinite Impermanence', 'Trap', 'Negate a monster and its effects.', ['negate']),
  st(84749824, 'Solemn Warning', 'Trap', 'Negate a summon before it ever lands.', ['negate']),
  st(77414722, 'Magic Jammer', 'Trap', 'Negate a spell by discarding a card.', ['negate', 'magician']),
  st(50652064, 'Seven Tools of the Bandit', 'Trap', 'Negate a trap by discarding a card.', ['negate']),
  st(51447164, 'Royal Decree', 'Trap', 'No traps for anyone. House rules.', ['negate', 'funny']),
  st(10961082, 'Bottomless Trap Hole', 'Trap', 'A hole that swallows strong monsters whole.', ['iconic-trap']),
  st(10803272, 'Compulsory Evacuation Device', 'Trap', 'Send a monster straight back to the hand of its owner.', ['funny']),
  st(14674436, 'Scapegoat', 'Trap', 'Fill your field with sheep tokens. Four of them.', ['funny', 'cute']),
  st(21555834, 'Negate Attack', 'Trap', 'Stop an attack cold and end the battle phase.', ['negate']),
  st(72529749, 'Magic Cylinder', 'Trap', 'Reflect an attack back as pure damage.', ['iconic-trap', 'magician']),
  st(89174525, 'Dragon Capture Jar', 'Trap', 'Dragons that enter this jar get stuck inside.', ['dragon', 'funny']),
  st(84271413, 'Horn of Heaven', 'Trap', 'Tribute a monster to negate a summon.', ['negate']),
];

function autoTags(seed: Seed): string[] {
  const tags = new Set<string>(seed.tags);
  tags.add(seed.frameType === 'spell' ? 'spell' : seed.frameType === 'trap' ? 'trap' : 'monster');
  tags.add(`frame:${seed.frameType}`);
  if (seed.race) tags.add(`race:${seed.race}`);
  if (seed.attribute) tags.add(`attr:${seed.attribute}`);
  if (seed.archetype) tags.add(`archetype:${seed.archetype}`);
  if (seed.level !== null) {
    tags.add(`level:${seed.level}`);
    if (seed.level >= 7) tags.add('level:high');
    if (seed.level <= 2) tags.add('level:low');
  }
  if (seed.atk !== null) {
    if (seed.atk === 0) tags.add('atk:zero');
    else if (seed.atk < 1000) tags.add('atk:low');
    else if (seed.atk >= 3000) tags.add('atk:massive');
    else if (seed.atk >= 2000) tags.add('atk:high');
  }
  if (seed.race === 'Dragon') tags.add('dragon');
  return [...tags].sort();
}

function toCard(seed: Seed, image: string): CardData {
  return {
    id: seed.id,
    name: seed.name,
    type: seed.frameType === 'spell' ? 'Spell Card' : seed.frameType === 'trap' ? 'Trap Card' : seed.type,
    frameType: seed.frameType,
    desc: seed.desc,
    race: seed.race,
    attribute: seed.attribute,
    atk: seed.atk,
    def: seed.def,
    level: seed.level,
    archetype: seed.archetype,
    image,
    tags: autoTags(seed),
  };
}

const remoteImage = (id: number) => `https://images.ygoprodeck.com/images/cards_small/${id}.jpg`;

async function fetchLive(id: number): Promise<CardData | null> {
  const res = await fetch(`https://db.ygoprodeck.com/api/v7/cardinfo.php?id=${id}`);
  if (!res.ok) return null;
  const json = (await res.json()) as { data?: Array<Record<string, unknown>> };
  const raw = json.data?.[0];
  if (!raw) return null;
  const seed = CURATED.find((c) => c.id === id);
  if (!seed) return null;
  const str = (k: string) => (typeof raw[k] === 'string' ? (raw[k] as string) : null);
  const num = (k: string) => (typeof raw[k] === 'number' ? (raw[k] as number) : null);
  return toCard(
    {
      ...seed,
      name: str('name') ?? seed.name,
      type: str('type') ?? seed.type,
      frameType: str('frameType') ?? seed.frameType,
      desc: str('desc') ?? seed.desc,
      race: str('race') ?? seed.race,
      attribute: str('attribute') ?? seed.attribute,
      atk: num('atk') ?? seed.atk,
      def: num('def') ?? seed.def,
      level: num('level') ?? seed.level,
      archetype: str('archetype') ?? seed.archetype,
    },
    remoteImage(id),
  );
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const useFetch = args.has('--fetch');
  const download = args.has('--download-images');

  let cards: CardData[] = [];
  if (useFetch) {
    for (const seed of CURATED) {
      const live = await fetchLive(seed.id).catch(() => null);
      cards.push(live ?? toCard(seed, remoteImage(seed.id)));
      process.stdout.write('.');
    }
    process.stdout.write('\n');
  } else {
    cards = CURATED.map((s) => toCard(s, remoteImage(s.id)));
  }

  if (download) {
    const dir = path.join(process.cwd(), 'public', 'cards');
    fs.mkdirSync(dir, { recursive: true });
    for (const card of cards) {
      const res = await fetch(remoteImage(card.id)).catch(() => null);
      if (!res || !res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      fs.writeFileSync(path.join(dir, `${card.id}.jpg`), buf);
      card.image = `/cards/${card.id}.jpg`;
    }
  }

  const ids = new Set(cards.map((c) => c.id));
  if (ids.size !== cards.length) throw new Error('Duplicate card ids in snapshot');
  const monsters = cards.filter((c) => c.frameType !== 'spell' && c.frameType !== 'trap').length;
  const spellsTraps = cards.length - monsters;
  if (monsters < 24 || spellsTraps < 24) {
    throw new Error(`Pool too small: ${monsters} monsters, ${spellsTraps} spells and traps`);
  }

  const snapshot: CardSnapshot = {
    meta: {
      generatedAt: new Date().toISOString(),
      source: useFetch ? 'YGOPRODeck API (db.ygoprodeck.com/api/v7/cardinfo.php)' : 'Curated seed table in scripts/build-cards.ts',
      totalCards: cards.length,
      note: 'Small card images are served from images.ygoprodeck.com unless --download-images was used.',
    },
    cards,
  };

  const out = path.join(process.cwd(), 'data', 'cards.json');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, `${JSON.stringify(snapshot, null, 2)}\n`);
  console.log(`Wrote ${out}: ${cards.length} cards (${monsters} monsters, ${spellsTraps} spells and traps)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
