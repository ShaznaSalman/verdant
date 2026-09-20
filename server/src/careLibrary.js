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

