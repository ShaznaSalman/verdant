// Built-in care library for common garden and house plants, used when no Claude key is set.
// Keys: lowercase "genus species" (checked first) or "genus". Temperatures in °C.
// Toxicity follows the ASPCA lists where known; "pets" means cats and dogs.

const SAFE = { pets: 'Non-toxic to cats and dogs', humans: 'Not known to be harmful' };
const EDIBLE = { pets: 'Non-toxic to cats and dogs', humans: 'Edible' };
const TOXIC = { pets: 'Toxic to cats and dogs if chewed', humans: 'Can irritate the mouth and skin; do not eat' };

/**
 * e(category, water days, light, min sun hours, [min, idealMin, idealMax, max], humidity, soils, [phMin, phMax],
 *   feed days, difficulty, lifecycle, height cm, growth rate, days to harvest|null, harvest|null, toxicity, extras)
 */
const e = (category, water, light, hours, t, humidity, soil, ph, feed, difficulty, lifecycle, height, rate, days, harvest, toxicity, extra = {}) =>
  ({ category, water, light, hours, t, humidity, soil, ph, feed, difficulty, lifecycle, height, rate, days, harvest, toxicity, ...extra });

const LOAM = ['loam', 'rich, well-draining soil'];
const POT = ['potting mix', 'well-draining houseplant mix'];
const GRIT = ['sandy', 'cactus & succulent mix'];
const POND = ['heavy loam', 'aquatic plant soil'];

export const LIBRARY = {
  // ---- pond plants: `aquatic` is how deep they sit. "Watering" means topping the water up. ----
  nymphaea: e('flower', 3, 'full_sun', 6, [5, 20, 32, 38], 'medium', POND, [6, 7.5], 30, 'moderate', 'perennial', 20, 'medium', null, null, { pets: 'Not known to be harmful to cats and dogs (true garden lilies are a different plant, and deadly to cats)', humans: 'Not for eating' },
    { aquatic: 'with 15–45 cm of water above the soil', pruning: 'Cut off old flowers and yellow leaves near the base before they rot in the water.', problems: [['Leaves but no flowers', 'Plenty of pads, few blooms', 'Give it more sun and a pond feed tablet; divide it if the basket is full.'], ['Aphids', 'Small insects on the pads', 'Hose them into the water, where the fish eat them.']] }),
  nelumbo: e('flower', 2, 'full_sun', 6, [5, 22, 34, 40], 'medium', POND, [6, 7.5], 21, 'moderate', 'perennial', 120, 'fast', null, null, { pets: 'Not known to be harmful to cats and dogs', humans: 'Seeds and cooked roots are edible' },
    { aquatic: 'with 5–30 cm of water above the soil', pruning: 'Cut brown leaves above the water line only: a stem cut under water can let water in and rot the root.', problems: [['Rotting tuber', 'New leaves stop and the root is soft', 'Plant it shallow in warm water and never bury the growing tip.']] }),
  nymphoides: e('flower', 3, 'full_sun', 5, [5, 18, 32, 38], 'medium', POND, [6, 7.5], 45, 'easy', 'perennial', 10, 'fast', null, null, { pets: 'Unknown: check before letting pets chew it', humans: 'Not for eating unless you know it’s safe' },
    { aquatic: 'with 10–45 cm of water above the soil', pruning: 'It spreads fast. Thin the runners so about half the water stays open.' }),
  pontederia: e('flower', 3, 'full_sun', 6, [5, 20, 32, 38], 'medium', POND, [6, 7.5], null, 'easy', 'perennial', 40, 'fast', null, null, { pets: 'Can irritate the mouth if chewed', humans: 'Can irritate the mouth and skin; do not eat' },
    { aquatic: 'floating, with its roots hanging free', pruning: 'Scoop out the extra every week or two. Water hyacinth is a serious weed: never let it reach a river, canal or lake.' }),
  pistia: e('other', 3, 'partial_sun', 4, [10, 20, 30, 36], 'high', POND, [6, 7.5], null, 'easy', 'perennial', 15, 'fast', null, null, { pets: 'Can irritate the mouth if chewed', humans: 'Can irritate the mouth and skin; do not eat' },
    { aquatic: 'floating, with its roots hanging free', pruning: 'Scoop out the extra often and compost it. Never let it reach a river, canal or lake.' }),
  cyperus: e('grass', 3, 'full_sun', 5, [3, 18, 32, 38], 'high', POND, [6, 7.5], 30, 'easy', 'perennial', 150, 'fast', null, null, { pets: 'Not known to be harmful to cats and dogs', humans: 'Not for eating' },
    { aquatic: 'at the edge, with 0–15 cm of water above the soil', pruning: 'Cut old brown stems right down to the base.' }),

  // ---- herbs ----
  ocimum: e('herb', 2, 'full_sun', 6, [10, 18, 30, 35], 'medium', LOAM, [6, 7.5], 21, 'easy', 'annual', 50, 'fast', 60, 'Pinch the top leaf pairs from about 6 weeks; remove flower buds.', SAFE,
    { pruning: 'Pinch out growing tips weekly, just above a pair of leaves.', problems: [['Aphids', 'Small insects under leaves', 'Rinse off or spray mild soapy water.']] }),
  mentha: e('herb', 2, 'partial_sun', 4, [-15, 15, 26, 32], 'medium', LOAM, [6, 7.5], 30, 'easy', 'perennial', 60, 'fast', 45, 'Cut stems just above a leaf pair whenever you need some.', { pets: 'Mildly toxic to cats and dogs (stomach upset)', humans: 'Edible' },
    { pruning: 'Grow in a pot: it spreads aggressively through beds. Cut back hard after flowering.' }),
  'salvia rosmarinus': e('herb', 7, 'full_sun', 6, [-7, 15, 27, 35], 'low', ['sandy', 'loam', 'well-draining soil'], [6, 7.5], 60, 'easy', 'perennial', 120, 'medium', 90, 'Snip sprigs from the tips; never cut into old bare wood.', SAFE,
    { pruning: 'Trim lightly after flowering to keep it compact.' }),
  thymus: e('herb', 7, 'full_sun', 6, [-15, 15, 27, 35], 'low', ['sandy', 'gritty, well-draining soil'], [6, 8], 60, 'easy', 'perennial', 30, 'medium', 70, 'Snip sprigs before it flowers for the best flavour.', SAFE),
  salvia: e('herb', 5, 'full_sun', 6, [-10, 15, 27, 35], 'low', ['loam', 'well-draining soil'], [6, 7.5], 45, 'easy', 'perennial', 60, 'medium', 75, 'Pick leaves as needed; lightest flavour before flowering.', SAFE),
  petroselinum: e('herb', 3, 'partial_sun', 4, [-5, 12, 24, 30], 'medium', LOAM, [6, 7], 30, 'easy', 'biennial', 40, 'medium', 75, 'Cut the outer stems at the base; leave the centre to keep growing.', { pets: 'Toxic to pets in large amounts (skin sensitivity to sun)', humans: 'Edible' }),
  coriandrum: e('herb', 2, 'partial_sun', 4, [0, 12, 24, 28], 'medium', LOAM, [6.2, 6.8], 30, 'moderate', 'annual', 50, 'fast', 40, 'Cut leaves from 4 weeks; it bolts to seed in heat, so sow small batches often.', EDIBLE),
  cymbopogon: e('herb', 3, 'full_sun', 6, [5, 20, 32, 38], 'medium', LOAM, [6, 7.5], 30, 'easy', 'perennial', 120, 'fast', 100, 'Cut stalks at soil level once they are about 1 cm thick.', { pets: 'Mildly toxic to cats and dogs (stomach upset)', humans: 'Edible' }),
  lavandula: e('herb', 10, 'full_sun', 6, [-15, 15, 28, 35], 'low', ['sandy', 'gritty, well-draining soil'], [6.5, 8], 90, 'moderate', 'perennial', 70, 'medium', null, 'Cut flower stems just as the buds open.', { pets: 'Mildly toxic to cats and dogs', humans: 'Edible in small amounts' },
    { pruning: 'Trim by a third after flowering, but not into old wood.' }),
  allium: e('vegetable', 3, 'full_sun', 6, [-10, 13, 24, 30], 'medium', LOAM, [6, 7.5], 30, 'easy', 'perennial', 50, 'medium', 90, 'Chives: cut to 3 cm above soil. Onions and garlic: lift when the leaves yellow and flop.', { pets: 'Toxic to cats and dogs (damages red blood cells)', humans: 'Edible' }),

  // ---- vegetables ----
  'solanum lycopersicum': e('vegetable', 2, 'full_sun', 8, [10, 18, 29, 35], 'medium', LOAM, [6, 6.8], 14, 'easy', 'annual', 150, 'fast', 70, 'Pick when fully coloured and slightly soft.', { pets: 'Leaves and stems are toxic to pets', humans: 'Ripe fruit is edible; leaves are not' },
    { pruning: 'Pinch out side shoots on tall (cordon) types and tie the stem to a stake.', problems: [['Blossom end rot', 'Dark patch on fruit bottoms', 'Water evenly so the plant can take up calcium.'], ['Split fruit', 'Cracks after heavy rain', 'Water regularly and mulch.']] }),
  'solanum melongena': e('vegetable', 2, 'full_sun', 8, [12, 21, 30, 35], 'medium', LOAM, [5.5, 6.8], 14, 'moderate', 'annual', 100, 'medium', 80, 'Cut fruit while the skin is still glossy.', { pets: 'Leaves are toxic to pets', humans: 'Cooked fruit is edible; leaves are not' }),
  'solanum tuberosum': e('vegetable', 4, 'full_sun', 6, [5, 15, 24, 30], 'medium', LOAM, [5, 6.5], 30, 'easy', 'annual', 70, 'fast', 90, 'Dig up after the plant flowers (new potatoes) or when leaves die back.', { pets: 'Leaves and green potatoes are toxic', humans: 'Cooked tubers are edible; green parts are not' }),
  capsicum: e('vegetable', 2, 'full_sun', 8, [12, 21, 30, 35], 'medium', LOAM, [6, 7], 14, 'easy', 'annual', 70, 'medium', 75, 'Pick green or leave to colour fully; cut, don’t pull.', { pets: 'Fruit can upset pets’ stomachs', humans: 'Edible' }),
  'cucumis sativus': e('vegetable', 2, 'full_sun', 6, [12, 20, 30, 35], 'high', LOAM, [6, 7], 14, 'easy', 'annual', 200, 'fast', 55, 'Pick young and often; overgrown fruit turns bitter.', EDIBLE,
    { pruning: 'Train up a trellis to save space and keep fruit clean.', problems: [['Powdery mildew', 'White dust on leaves', 'Water the soil, not the leaves; improve airflow.']] }),
  cucurbita: e('vegetable', 3, 'full_sun', 6, [12, 18, 30, 35], 'medium', LOAM, [6, 7.5], 14, 'easy', 'annual', 60, 'fast', 55, 'Courgettes: pick at 15–20 cm. Pumpkins: when the skin is hard and the stem dries.', EDIBLE),
  lactuca: e('vegetable', 2, 'partial_sun', 4, [-2, 10, 21, 27], 'medium', LOAM, [6, 7], 21, 'easy', 'annual', 30, 'fast', 45, 'Pick outer leaves or cut whole heads; it turns bitter in heat.', EDIBLE),
  spinacia: e('vegetable', 2, 'partial_sun', 4, [-5, 10, 21, 26], 'medium', LOAM, [6.5, 7.5], 21, 'easy', 'annual', 30, 'fast', 40, 'Pick outer leaves young; it bolts in hot weather.', EDIBLE),
  brassica: e('vegetable', 3, 'full_sun', 6, [-5, 13, 22, 28], 'medium', LOAM, [6.5, 7.5], 21, 'moderate', 'annual', 50, 'medium', 80, 'Harvest heads while firm and tight.', EDIBLE,
    { problems: [['Caterpillars', 'Holes in leaves', 'Cover with fine netting; pick off by hand.']] }),
  daucus: e('vegetable', 3, 'full_sun', 6, [-5, 15, 24, 30], 'medium', ['sandy', 'loose, stone-free soil'], [6, 7], 45, 'easy', 'biennial', 30, 'medium', 75, 'Pull when the shoulders are about 2 cm wide.', EDIBLE),
  phaseolus: e('vegetable', 3, 'full_sun', 6, [10, 18, 29, 33], 'medium', LOAM, [6, 7], 30, 'easy', 'annual', 180, 'fast', 60, 'Pick pods young and often to keep them coming.', { pets: 'Raw beans are harmful', humans: 'Eat only cooked' }),
  pisum: e('vegetable', 3, 'full_sun', 6, [-2, 13, 21, 27], 'medium', LOAM, [6, 7.5], 45, 'easy', 'annual', 150, 'fast', 60, 'Pick when the pods are plump but still bright green.', EDIBLE),
  abelmoschus: e('vegetable', 3, 'full_sun', 8, [15, 24, 35, 40], 'medium', LOAM, [6, 7], 21, 'easy', 'annual', 150, 'fast', 55, 'Cut pods at 7–10 cm, every 2 days; older pods go woody.', EDIBLE),
  beta: e('vegetable', 3, 'full_sun', 5, [-2, 13, 24, 30], 'medium', LOAM, [6, 7.5], 30, 'easy', 'biennial', 40, 'medium', 55, 'Beetroot: pull at golf-ball size. Chard: cut outer leaves.', EDIBLE),
  raphanus: e('vegetable', 2, 'full_sun', 5, [-2, 10, 20, 27], 'medium', LOAM, [6, 7], 0, 'easy', 'annual', 20, 'fast', 28, 'Pull as soon as they reach size; they go woody quickly.', EDIBLE),

  // ---- fruits ----
  fragaria: e('fruit', 2, 'full_sun', 6, [-10, 15, 26, 32], 'medium', LOAM, [5.5, 6.8], 14, 'easy', 'perennial', 25, 'medium', 90, 'Pick fully red berries in the morning.', EDIBLE,
    { pruning: 'Cut off runners unless you want new plants; replace plants every 3 years.' }),
  citrus: e('fruit', 4, 'full_sun', 6, [-2, 15, 30, 38], 'medium', ['loam', 'well-draining citrus mix'], [6, 7], 30, 'moderate', 'perennial', 300, 'slow', null, 'Pick when fully coloured and fragrant; taste one first.', { pets: 'Toxic to cats and dogs (leaves, peel)', humans: 'Fruit is edible' },
    { problems: [['Yellow leaves with green veins', 'Iron or magnesium shortage', 'Feed with a citrus fertiliser containing trace elements.']] }),
  mangifera: e('fruit', 7, 'full_sun', 8, [5, 24, 35, 42], 'medium', LOAM, [5.5, 7.5], 60, 'moderate', 'perennial', 1000, 'medium', null, 'Pick when the fruit gives slightly and smells sweet at the stem.', { pets: 'Fruit flesh is safe; avoid the stone and skin', humans: 'Fruit is edible; sap and skin can irritate skin' }),
  musa: e('fruit', 3, 'full_sun', 6, [10, 24, 33, 38], 'high', LOAM, [5.5, 7], 21, 'moderate', 'perennial', 400, 'fast', null, 'Cut the whole bunch when the first fingers start to yellow.', EDIBLE),
  carica: e('fruit', 4, 'full_sun', 8, [10, 22, 33, 38], 'medium', LOAM, [6, 7], 21, 'moderate', 'perennial', 400, 'fast', null, 'Pick when the skin turns from green to yellow.', { pets: 'Ripe fruit is safe in small amounts', humans: 'Ripe fruit is edible; the sap can irritate skin' }),
  vitis: e('fruit', 7, 'full_sun', 8, [-15, 15, 30, 38], 'low', LOAM, [5.5, 7], 60, 'moderate', 'perennial', 300, 'fast', null, 'Taste-test: grapes don’t ripen after picking.', { pets: 'Grapes and raisins are very toxic to dogs', humans: 'Edible' }),
  rubus: e('fruit', 3, 'full_sun', 6, [-20, 15, 26, 32], 'medium', LOAM, [5.5, 6.5], 30, 'easy', 'perennial', 180, 'fast', null, 'Pick when berries pull off easily.', EDIBLE),
  vaccinium: e('fruit', 3, 'full_sun', 6, [-20, 15, 26, 32], 'medium', ['acidic, peaty soil', 'ericaceous compost'], [4.5, 5.5], 45, 'moderate', 'perennial', 150, 'slow', null, 'Pick when berries are fully blue and come off easily.', EDIBLE,
    { problems: [['Yellow leaves', 'Soil not acidic enough', 'Use ericaceous compost and rainwater.']] }),
  'ficus carica': e('fruit', 5, 'full_sun', 8, [-10, 15, 30, 38], 'low', LOAM, [6, 7.5], 45, 'easy', 'perennial', 400, 'medium', null, 'Pick when soft and drooping on the stalk.', { pets: 'Leaves and sap are toxic to pets', humans: 'Fruit is edible; sap irritates skin' }),
  psidium: e('fruit', 5, 'full_sun', 6, [0, 20, 32, 38], 'medium', LOAM, [5, 7], 45, 'easy', 'perennial', 500, 'medium', null, 'Pick when the skin lightens and it smells fragrant.', EDIBLE),
  'passiflora edulis': e('fruit', 3, 'full_sun', 6, [0, 20, 30, 35], 'medium', LOAM, [6.5, 7.5], 30, 'moderate', 'perennial', 500, 'fast', null, 'Gather fruit when it falls or wrinkles on the vine.', { pets: 'Unripe fruit and leaves can be harmful', humans: 'Ripe fruit is edible' }),

  // ---- flowers ----
  rosa: e('flower', 3, 'full_sun', 6, [-15, 15, 27, 35], 'medium', ['loam', 'clay loam'], [6, 7], 21, 'moderate', 'perennial', 120, 'medium', null, null, { pets: 'Non-toxic, but thorns can injure', humans: 'Petals are edible' },
    { pruning: 'Deadhead faded flowers; prune by a third in late winter, cutting above an outward bud.', problems: [['Black spot', 'Black spots and yellowing leaves', 'Remove affected leaves, water the soil not the leaves, improve airflow.'], ['Aphids', 'Clusters on new shoots', 'Squash or spray with water.']] }),
  hibiscus: e('flower', 3, 'full_sun', 6, [7, 18, 32, 38], 'medium', LOAM, [6, 7], 21, 'easy', 'perennial', 250, 'medium', null, null, { pets: 'Generally considered low-risk', humans: 'Some species’ flowers are used for tea' },
    { pruning: 'Trim after flowering to keep it bushy.' }),
  helianthus: e('flower', 3, 'full_sun', 8, [5, 18, 30, 35], 'low', LOAM, [6, 7.5], 30, 'easy', 'annual', 200, 'fast', 80, 'Cut the heads for seeds once the backs turn brown.', SAFE),
  tagetes: e('flower', 3, 'full_sun', 6, [2, 18, 30, 35], 'low', LOAM, [6, 7], 30, 'easy', 'annual', 40, 'fast', null, null, { pets: 'Mildly toxic to pets (stomach upset)', humans: 'Some types are used as edible garnish' },
    { pruning: 'Deadhead to keep flowers coming. Great as a companion plant by vegetables.' }),
  bougainvillea: e('flower', 7, 'full_sun', 6, [2, 20, 32, 40], 'low', ['sandy', 'well-draining soil'], [5.5, 6.5], 30, 'easy', 'perennial', 600, 'fast', null, null, { pets: 'Thorns and sap can irritate; mild upset if eaten', humans: 'Sap can irritate skin' },
    { pruning: 'Flowers best when slightly dry and pot-bound; prune after each flush.' }),
  jasminum: e('flower', 4, 'full_sun', 4, [0, 15, 30, 35], 'medium', LOAM, [6, 7], 30, 'easy', 'perennial', 300, 'fast', null, null, SAFE),
  chrysanthemum: e('flower', 3, 'full_sun', 6, [-5, 15, 25, 30], 'medium', LOAM, [6, 6.7], 21, 'easy', 'perennial', 70, 'medium', null, null, TOXIC),
  dahlia: e('flower', 3, 'full_sun', 6, [5, 15, 27, 32], 'medium', LOAM, [6, 7], 21, 'moderate', 'perennial', 120, 'fast', null, null, { pets: 'Mildly toxic to pets', humans: 'Not for eating' },
    { pruning: 'Stake tall types; deadhead to keep flowering. Lift tubers where the ground freezes.' }),
  tulipa: e('flower', 5, 'full_sun', 6, [-20, 10, 20, 25], 'medium', LOAM, [6, 7], 0, 'easy', 'perennial', 45, 'medium', null, null, { pets: 'Toxic to pets, especially the bulbs', humans: 'Bulbs are toxic' }),
  phalaenopsis: e('flower', 7, 'bright_indirect', 0, [15, 18, 29, 32], 'high', ['orchid bark mix'], [5.5, 6.5], 14, 'moderate', 'perennial', 60, 'slow', null, null, SAFE,
    { pruning: 'After flowering, cut the spike above the second node to encourage a new one.', problems: [['Wrinkled leaves', 'Under-watering or rotten roots', 'Soak the pot for 10 minutes weekly; check roots are firm and green.']] }),
  petunia: e('flower', 2, 'full_sun', 6, [5, 16, 29, 35], 'medium', LOAM, [6, 7], 14, 'easy', 'annual', 30, 'fast', null, null, SAFE),
  zinnia: e('flower', 3, 'full_sun', 6, [10, 21, 32, 38], 'low', LOAM, [5.5, 7.5], 30, 'easy', 'annual', 80, 'fast', null, null, SAFE),
  pelargonium: e('flower', 4, 'full_sun', 6, [3, 15, 27, 32], 'low', ['loam', 'well-draining potting mix'], [6, 7], 21, 'easy', 'perennial', 50, 'medium', null, null, { pets: 'Toxic to cats and dogs', humans: 'Not for eating' }),
  hydrangea: e('flower', 2, 'partial_shade', 3, [-15, 15, 26, 30], 'medium', LOAM, [5.5, 7], 30, 'moderate', 'perennial', 150, 'medium', null, null, TOXIC,
    { pruning: 'Most types: remove old flower heads in spring, down to a healthy pair of buds.' }),
  gardenia: e('flower', 3, 'partial_sun', 4, [5, 18, 27, 32], 'high', ['acidic, rich soil'], [5, 6.5], 21, 'hard', 'perennial', 150, 'slow', null, null, { pets: 'Mildly toxic to pets', humans: 'Not for eating' }),
  lantana: e('flower', 5, 'full_sun', 6, [2, 18, 32, 40], 'low', ['sandy', 'well-draining soil'], [6, 8], 60, 'easy', 'perennial', 150, 'fast', null, null, { pets: 'Toxic to pets, especially the berries', humans: 'Berries are toxic' }),

  // ---- houseplants ----
  monstera: e('houseplant', 7, 'bright_indirect', 0, [12, 18, 29, 32], 'high', POT, [5.5, 7], 30, 'easy', 'perennial', 200, 'medium', null, null, TOXIC,
    { pruning: 'Give it a moss pole to climb; wipe dust off the leaves.', problems: [['Yellow leaves', 'Lower leaves yellow and soil wet', 'Let the top half of the soil dry before watering.']] }),
  epipremnum: e('houseplant', 7, 'medium_indirect', 0, [12, 18, 29, 32], 'medium', POT, [6, 6.5], 30, 'easy', 'perennial', 300, 'fast', null, null, TOXIC, { pruning: 'Trim long vines to keep it full; cuttings root easily in water.' }),
  dracaena: e('houseplant', 14, 'medium_indirect', 0, [10, 18, 29, 35], 'low', POT, [6, 7], 60, 'easy', 'perennial', 100, 'slow', null, null, TOXIC,
    { problems: [['Soft, mushy base', 'Overwatering', 'Let the soil dry out completely between waterings.']] }),
  ficus: e('houseplant', 7, 'bright_indirect', 0, [12, 18, 29, 32], 'medium', POT, [6, 7], 30, 'moderate', 'perennial', 200, 'medium', null, null, TOXIC,
    { problems: [['Dropping leaves', 'Moved, draughts or sudden changes', 'Keep it in one bright spot away from vents.']] }),
  spathiphyllum: e('houseplant', 5, 'medium_indirect', 0, [12, 18, 29, 32], 'high', POT, [5.8, 6.5], 30, 'easy', 'perennial', 60, 'medium', null, null, TOXIC, { pruning: 'It droops when thirsty and perks up within hours of watering.' }),
  chlorophytum: e('houseplant', 7, 'bright_indirect', 0, [7, 15, 27, 32], 'medium', POT, [6, 7.2], 30, 'easy', 'perennial', 40, 'fast', null, null, SAFE, { pruning: 'Pot up the baby plantlets to make new plants.' }),
  zamioculcas: e('houseplant', 14, 'medium_indirect', 0, [10, 18, 29, 32], 'low', POT, [6, 7], 60, 'easy', 'perennial', 80, 'slow', null, null, TOXIC),
  philodendron: e('houseplant', 7, 'medium_indirect', 0, [12, 18, 29, 32], 'high', POT, [5.5, 7], 30, 'easy', 'perennial', 150, 'medium', null, null, TOXIC),
  goeppertia: e('houseplant', 5, 'medium_indirect', 0, [15, 18, 27, 30], 'high', POT, [6, 7], 30, 'hard', 'perennial', 60, 'medium', null, null, SAFE,
    { problems: [['Crispy leaf edges', 'Dry air or hard tap water', 'Raise humidity; use rainwater or filtered water.']] }),
  calathea: e('houseplant', 5, 'medium_indirect', 0, [15, 18, 27, 30], 'high', POT, [6, 7], 30, 'hard', 'perennial', 60, 'medium', null, null, SAFE),
  anthurium: e('houseplant', 7, 'bright_indirect', 0, [15, 18, 29, 32], 'high', ['chunky, airy potting mix'], [5.5, 6.5], 30, 'moderate', 'perennial', 50, 'slow', null, null, TOXIC),
  begonia: e('houseplant', 5, 'bright_indirect', 0, [10, 18, 26, 30], 'high', POT, [5.5, 6.5], 21, 'moderate', 'perennial', 40, 'medium', null, null, { pets: 'Toxic to pets, especially the roots', humans: 'Not for eating' }),
  dieffenbachia: e('houseplant', 7, 'medium_indirect', 0, [15, 18, 29, 32], 'medium', POT, [6, 7], 30, 'easy', 'perennial', 120, 'medium', null, null, { pets: 'Toxic to pets (mouth swelling)', humans: 'Sap causes painful mouth swelling' }),
  aglaonema: e('houseplant', 7, 'low_light', 0, [15, 18, 29, 32], 'medium', POT, [5.6, 6.5], 30, 'easy', 'perennial', 60, 'slow', null, null, TOXIC),
  peperomia: e('houseplant', 10, 'medium_indirect', 0, [12, 18, 27, 30], 'medium', POT, [6, 6.5], 45, 'easy', 'perennial', 30, 'slow', null, null, SAFE),
  nephrolepis: e('houseplant', 3, 'medium_indirect', 0, [10, 16, 24, 30], 'high', POT, [5, 6], 30, 'moderate', 'perennial', 60, 'medium', null, null, SAFE),
  hedera: e('houseplant', 5, 'partial_shade', 0, [-15, 10, 21, 27], 'medium', POT, [6, 7.5], 30, 'easy', 'perennial', 300, 'fast', null, null, TOXIC),

  // ---- succulents & cacti ----
  aloe: e('succulent', 14, 'full_sun', 6, [5, 18, 32, 40], 'low', GRIT, [6, 8], 60, 'easy', 'perennial', 60, 'slow', null, null, { pets: 'Toxic to cats and dogs', humans: 'Gel is used on skin; do not eat the leaf' },
    { problems: [['Mushy leaves', 'Overwatering', 'Let the soil dry completely; repot into gritty mix if roots rot.']] }),
  echeveria: e('succulent', 14, 'full_sun', 6, [2, 18, 29, 35], 'low', GRIT, [6, 7], 60, 'easy', 'perennial', 15, 'slow', null, null, SAFE),
  crassula: e('succulent', 14, 'full_sun', 4, [5, 18, 29, 35], 'low', GRIT, [6, 7], 60, 'easy', 'perennial', 100, 'slow', null, null, { pets: 'Toxic to cats and dogs', humans: 'Not for eating' }),
  haworthiopsis: e('succulent', 14, 'bright_indirect', 0, [5, 18, 29, 35], 'low', GRIT, [6, 7.5], 60, 'easy', 'perennial', 15, 'slow', null, null, SAFE),
  haworthia: e('succulent', 14, 'bright_indirect', 0, [5, 18, 29, 35], 'low', GRIT, [6, 7.5], 60, 'easy', 'perennial', 15, 'slow', null, null, SAFE),
  kalanchoe: e('succulent', 10, 'full_sun', 4, [10, 18, 29, 32], 'low', GRIT, [6, 7], 45, 'easy', 'perennial', 40, 'medium', null, null, { pets: 'Toxic to cats and dogs', humans: 'Not for eating' }),
  sedum: e('succulent', 14, 'full_sun', 6, [-20, 15, 27, 35], 'low', GRIT, [6, 7.5], 90, 'easy', 'perennial', 40, 'medium', null, null, SAFE),
  opuntia: e('succulent', 21, 'full_sun', 8, [-10, 18, 35, 45], 'low', GRIT, [6, 7.5], 90, 'easy', 'perennial', 200, 'slow', null, 'Pick ripe fruit with tongs; burn or scrub off the fine spines.', { pets: 'Spines can injure', humans: 'Pads and fruit are edible once de-spined' }),

  // ---- trees ----
  olea: e('tree', 10, 'full_sun', 8, [-7, 15, 30, 40], 'low', ['sandy', 'well-draining soil'], [6.5, 8.5], 60, 'easy', 'perennial', 600, 'slow', null, 'Pick green or black olives; they must be cured before eating.', SAFE),
};

// When the genus isn't in the library, the family tells us the category and a sensible default.
export const FAMILY_CATEGORY = {
  Cactaceae: 'succulent', Crassulaceae: 'succulent', Asphodelaceae: 'succulent', Aizoaceae: 'succulent', Agavaceae: 'succulent',
  Lamiaceae: 'herb', Apiaceae: 'herb',
  Araceae: 'houseplant', Marantaceae: 'houseplant', Polypodiaceae: 'houseplant', Nephrolepidaceae: 'houseplant', Bromeliaceae: 'houseplant', Piperaceae: 'houseplant', Asparagaceae: 'houseplant',
  Poaceae: 'grass', Cyperaceae: 'grass',
  Orchidaceae: 'flower', Asteraceae: 'flower', Rosaceae: 'flower', Ranunculaceae: 'flower', Liliaceae: 'flower', Amaryllidaceae: 'flower', Iridaceae: 'flower', Geraniaceae: 'flower', Malvaceae: 'flower', Apocynaceae: 'flower', Ericaceae: 'flower', Begoniaceae: 'flower', Violaceae: 'flower', Oleaceae: 'flower', Verbenaceae: 'flower',
  Solanaceae: 'vegetable', Cucurbitaceae: 'vegetable', Brassicaceae: 'vegetable', Fabaceae: 'vegetable', Amaranthaceae: 'vegetable',
  Rutaceae: 'fruit', Musaceae: 'fruit', Anacardiaceae: 'fruit', Myrtaceae: 'fruit', Vitaceae: 'fruit', Caricaceae: 'fruit',
  Moraceae: 'tree', Pinaceae: 'tree', Cupressaceae: 'tree', Fagaceae: 'tree', Sapindaceae: 'tree', Betulaceae: 'tree', Salicaceae: 'tree', Arecaceae: 'tree', Magnoliaceae: 'tree',
};

const DEFAULTS = {
  vegetable: e('vegetable', 2, 'full_sun', 6, [8, 16, 28, 33], 'medium', LOAM, [6, 7], 21, 'moderate', 'annual', 60, 'fast', 70, 'Harvest young and often for the best flavour.', { pets: 'Unknown: check before letting pets chew it', humans: 'Check the variety before eating' }),
  fruit: e('fruit', 4, 'full_sun', 6, [5, 16, 30, 35], 'medium', LOAM, [6, 7], 30, 'moderate', 'perennial', 200, 'medium', null, 'Pick fruit when fully coloured and slightly soft.', { pets: 'Unknown: check before letting pets eat it', humans: 'Check the variety before eating' }),
  herb: e('herb', 3, 'full_sun', 6, [5, 15, 27, 32], 'medium', LOAM, [6, 7.5], 30, 'easy', 'perennial', 40, 'medium', 60, 'Snip leaves from the tips as needed.', { pets: 'Unknown: check before letting pets chew it', humans: 'Check before eating' }),
  flower: e('flower', 3, 'full_sun', 6, [5, 15, 27, 32], 'medium', LOAM, [6, 7], 21, 'moderate', 'perennial', 60, 'medium', null, null, { pets: 'Unknown: check before letting pets chew it', humans: 'Not for eating unless you know it’s safe' }),
  houseplant: e('houseplant', 7, 'bright_indirect', 0, [12, 18, 27, 30], 'medium', POT, [6, 7], 30, 'moderate', 'perennial', 60, 'medium', null, null, { pets: 'Many houseplants are toxic: keep out of reach until you’re sure', humans: 'Not for eating' }),
  succulent: e('succulent', 14, 'full_sun', 6, [5, 18, 30, 38], 'low', GRIT, [6, 7.5], 60, 'easy', 'perennial', 30, 'slow', null, null, { pets: 'Unknown: some succulents are toxic, so keep out of reach', humans: 'Not for eating' }),
  tree: e('tree', 7, 'full_sun', 6, [-5, 15, 28, 35], 'medium', LOAM, [6, 7.5], 60, 'moderate', 'perennial', 600, 'slow', null, null, { pets: 'Unknown: check before letting pets chew it', humans: 'Check before eating any part' }),
  grass: e('grass', 4, 'full_sun', 6, [-5, 15, 28, 35], 'low', LOAM, [6, 7.5], 45, 'easy', 'perennial', 80, 'fast', null, null, { pets: 'Generally safe', humans: 'Not for eating' }),
  other: e('other', 4, 'partial_sun', 4, [5, 15, 27, 32], 'medium', LOAM, [6, 7], 30, 'moderate', 'perennial', 60, 'medium', null, null, { pets: 'Unknown: check before letting pets chew it', humans: 'Not for eating unless you know it’s safe' }),
};

/** Finds the best library entry for a scientific name, genus or family. */
export function lookup({ scientific, genus, family }) {
  const sci = (scientific || '').toLowerCase().split(' ').slice(0, 2).join(' ');
  const g = (genus || sci.split(' ')[0] || '').toLowerCase();
  if (LIBRARY[sci]) return { entry: LIBRARY[sci], match: 'species' };
  if (LIBRARY[g]) return { entry: LIBRARY[g], match: 'genus' };
  const cat = FAMILY_CATEGORY[family] || 'other';
  return { entry: DEFAULTS[cat], match: 'family' };
}

// Common names that people type, mapped to library keys (for "add by name" without Claude).
export const NAMES = {
  'water lily': 'nymphaea', waterlily: 'nymphaea', olu: 'nymphaea', manel: 'nymphaea', lotus: 'nelumbo', nelum: 'nelumbo', 'water snowflake': 'nymphoides', kumudu: 'nymphoides', 'floating heart': 'nymphoides',
  'water hyacinth': 'pontederia', 'water lettuce': 'pistia', papyrus: 'cyperus', 'umbrella sedge': 'cyperus',
  basil: 'ocimum', mint: 'mentha', rosemary: 'salvia rosmarinus', thyme: 'thymus', sage: 'salvia', parsley: 'petroselinum',
  coriander: 'coriandrum', cilantro: 'coriandrum', lemongrass: 'cymbopogon', lavender: 'lavandula', chives: 'allium', onion: 'allium', garlic: 'allium',
  tomato: 'solanum lycopersicum', 'cherry tomato': 'solanum lycopersicum', eggplant: 'solanum melongena', brinjal: 'solanum melongena', aubergine: 'solanum melongena',
  potato: 'solanum tuberosum', chilli: 'capsicum', chili: 'capsicum', pepper: 'capsicum', 'bell pepper': 'capsicum', capsicum: 'capsicum',
  cucumber: 'cucumis sativus', pumpkin: 'cucurbita', zucchini: 'cucurbita', courgette: 'cucurbita', squash: 'cucurbita', lettuce: 'lactuca', spinach: 'spinacia',
  cabbage: 'brassica', broccoli: 'brassica', cauliflower: 'brassica', kale: 'brassica', carrot: 'daucus', beans: 'phaseolus', bean: 'phaseolus', peas: 'pisum', pea: 'pisum',
  okra: 'abelmoschus', "lady's finger": 'abelmoschus', beetroot: 'beta', chard: 'beta', radish: 'raphanus',
  strawberry: 'fragaria', lemon: 'citrus', lime: 'citrus', orange: 'citrus', mango: 'mangifera', banana: 'musa', papaya: 'carica', grape: 'vitis',
  raspberry: 'rubus', blackberry: 'rubus', blueberry: 'vaccinium', fig: 'ficus carica', guava: 'psidium', 'passion fruit': 'passiflora edulis',
  rose: 'rosa', hibiscus: 'hibiscus', sunflower: 'helianthus', marigold: 'tagetes', bougainvillea: 'bougainvillea', jasmine: 'jasminum', chrysanthemum: 'chrysanthemum',
  dahlia: 'dahlia', tulip: 'tulipa', orchid: 'phalaenopsis', 'moth orchid': 'phalaenopsis', petunia: 'petunia', zinnia: 'zinnia', geranium: 'pelargonium',
  hydrangea: 'hydrangea', gardenia: 'gardenia', lantana: 'lantana',
  monstera: 'monstera', pothos: 'epipremnum', 'money plant': 'epipremnum', 'snake plant': 'dracaena', sansevieria: 'dracaena', dracaena: 'dracaena',
  'rubber plant': 'ficus', 'fiddle leaf fig': 'ficus', ficus: 'ficus', 'peace lily': 'spathiphyllum', 'spider plant': 'chlorophytum', 'zz plant': 'zamioculcas',
  philodendron: 'philodendron', calathea: 'calathea', anthurium: 'anthurium', begonia: 'begonia', dieffenbachia: 'dieffenbachia', aglaonema: 'aglaonema',
  peperomia: 'peperomia', 'boston fern': 'nephrolepis', fern: 'nephrolepis', ivy: 'hedera',
  aloe: 'aloe', 'aloe vera': 'aloe', echeveria: 'echeveria', 'jade plant': 'crassula', jade: 'crassula', haworthia: 'haworthia', kalanchoe: 'kalanchoe', sedum: 'sedum',
  cactus: 'opuntia', 'prickly pear': 'opuntia', olive: 'olea',
};

export function lookupByName(name) {
  const raw = (name || '').toLowerCase().trim();
  const forms = [...new Set([raw, raw.replace(/es$/, ''), raw.replace(/s$/, '')])];
  const words = Object.entries(NAMES).filter(([k]) => k.length >= 4).sort((a, b) => b[0].length - a[0].length);
  for (const n of forms) {
    // Exact match first; then a whole-word match on longer names only, so "sweet pea" never matches "pea".
    const key = NAMES[n] || words.find(([k]) => new RegExp(`\\b${k}(e?s)?\\b`).test(n))?.[1];
    if (key) return { key, entry: LIBRARY[key] };
  }
  return null;
}

const title = (s) => s.replace(/\b\w/g, (c) => c.toUpperCase());

/** A friendly name for a library key or a scientific name, e.g. "ocimum basilicum" -> "Basil". */
export function displayName(scientific, genus) {
  const sci = (scientific || '').toLowerCase().split(' ').slice(0, 2).join(' ');
  const g = (genus || sci.split(' ')[0] || '').toLowerCase();
  for (const key of [sci, g]) {
    const name = Object.keys(NAMES).find((n) => NAMES[n] === key);
    if (name) return title(name);
  }
  return null;
}
