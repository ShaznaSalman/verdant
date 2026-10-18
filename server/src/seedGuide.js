// How to grow each plant from seed: depth, spacing, warmth, days to sprout, how long packets keep, and how to save your own.
// Plants that weren't in the care library yet bring their own care details, so they can be added to a garden too.
import { LIBRARY, NAMES } from './careLibrary.js';

const SAVE = {
  wet: 'Let one fruit go very ripe. Squeeze the seeds into a jar with a little water for 2–3 days until the jelly loosens, rinse them, then dry them on a plate for 1–2 weeks.',
  fleshy: 'Scoop the seeds from a fully ripe fruit, wash off the flesh, and dry them in the shade for 1–2 weeks.',
  pod: 'Leave some pods on the plant until they are brown and rattle. Shell them and dry the seeds for another week.',
  head: 'Let a few flower heads turn brown and dry on the plant. Cut them on a dry day, rub out the seeds and dry them for a week.',
  bolt: 'Let one or two plants flower. When the seed stalks turn brown, cut them into a paper bag, shake out the seeds and dry them for a week.',
  fresh: 'These seeds die if they dry out. Take them from ripe fruit, rinse them and sow within a few days.',
  second: 'It usually flowers in its second year, after a cool spell, so saving seed is hard in a hot climate. Buying fresh seed is easier.',
};
const CROSS = ' It crosses easily with other varieties nearby, so the next plants may be different.';

const G = {};
/** id, name, library key, category, way (tray, direct, either), depth cm, spacing cm, sprouting °C, days to sprout, the rest */
const g = (id, name, key, category, way, depth, space, warm, days, o = {}) => {
  G[id] = { id, name, key, category, way, depth, space, warm, days, weeks: way === 'direct' ? null : 5, years: 3, ...o, save: SAVE[o.save] ? SAVE[o.save] + (o.cross ? CROSS : '') : o.save || null };
};
/** Better grown another way. */
const alt = (id, name, key, category, how, o = {}) => { G[id] = { id, name, key, category, way: 'other', alt: how, depth: null, space: null, warm: null, days: null, weeks: null, years: null, save: null, ...o }; };

// ---- vegetables
g('tomato', 'Tomato', 'solanum lycopersicum', 'vegetable', 'tray', 0.5, 50, [21, 29], [5, 10], { weeks: 6, years: 4, save: 'wet', tip: 'Bury the stem up to its first leaves when you plant it out: it grows extra roots.' });
g('chilli', 'Chilli', 'capsicum', 'vegetable', 'tray', 0.5, 45, [24, 32], [8, 21], { weeks: 8, soak: 8, save: 'fleshy', cross: true, also: ['chili', 'chile', 'miris'], tip: 'Warmth is everything. Keep the tray somewhere warm, and be patient: some take three weeks.' });
g('bellpepper', 'Bell pepper', 'capsicum', 'vegetable', 'tray', 0.5, 45, [24, 30], [8, 18], { weeks: 8, save: 'fleshy', cross: true, also: ['capsicum', 'sweet pepper'] });
g('eggplant', 'Eggplant (brinjal)', 'solanum melongena', 'vegetable', 'tray', 0.5, 60, [24, 32], [7, 14], { weeks: 7, years: 4, save: 'fleshy', also: ['brinjal', 'aubergine', 'wambatu'] });
g('cucumber', 'Cucumber', 'cucumis sativus', 'vegetable', 'either', 2, 45, [21, 35], [4, 10], { weeks: 3, years: 5, save: 'wet', cross: true, tip: 'It hates having its roots disturbed, so use paper pots if you start it in trays.' });
g('pumpkin', 'Pumpkin', 'cucurbita', 'vegetable', 'direct', 2.5, 120, [21, 35], [5, 10], { years: 4, save: 'fleshy', cross: true, also: ['squash', 'wattakka'], tip: 'Sow the seed on its edge so water doesn’t sit on it.' });
g('zucchini', 'Zucchini', 'cucurbita', 'vegetable', 'direct', 2.5, 80, [21, 35], [5, 10], { years: 4, save: 'fleshy', cross: true, also: ['courgette'] });
g('lettuce', 'Lettuce', 'lactuca', 'vegetable', 'either', 0.3, 25, [10, 22], [4, 10], { weeks: 4, light: true, save: 'bolt', tip: 'Above about 27°C the seeds go to sleep. Sow in the evening and keep them shaded and cool.' });
g('spinach', 'Spinach', 'spinacia', 'vegetable', 'direct', 1.5, 12, [7, 22], [6, 14], { years: 2, soak: 12, save: 'bolt', tip: 'It struggles in heat. In a hot climate, amaranth or kangkung is far easier.' });
g('cabbage', 'Cabbage', 'brassica', 'vegetable', 'tray', 1, 45, [10, 29], [4, 10], { years: 4, save: 'second', also: ['gova'] });
g('broccoli', 'Broccoli', 'brassica', 'vegetable', 'tray', 1, 45, [10, 29], [4, 10], { years: 4, save: 'bolt', cross: true });
g('cauliflower', 'Cauliflower', 'brassica', 'vegetable', 'tray', 1, 50, [10, 29], [4, 10], { years: 4, save: 'second' });
g('kale', 'Kale', 'brassica', 'vegetable', 'either', 1, 40, [10, 29], [4, 10], { years: 4, save: 'second' });
g('carrot', 'Carrot', 'daucus', 'vegetable', 'direct', 0.5, 5, [10, 29], [8, 20], { save: 'second', tip: 'Keep the surface damp until they show, even if that means watering twice a day. Never move them.' });
g('beans', 'Beans', 'phaseolus', 'vegetable', 'direct', 3, 15, [16, 29], [6, 12], { save: 'pod', also: ['bean', 'french bean', 'green bean', 'bonchi'], tip: 'Don’t soak them for long: they rot easily in cold, wet soil.' });
g('peas', 'Peas', 'pisum', 'vegetable', 'direct', 3, 7, [7, 24], [7, 14], { soak: 8, save: 'pod', also: ['pea'] });
g('okra', 'Okra', 'abelmoschus', 'vegetable', 'direct', 1.5, 40, [21, 35], [5, 12], { years: 2, soak: 12, save: 'pod', also: ["lady's finger", 'ladies fingers', 'bandakka'] });
g('beetroot', 'Beetroot', 'beta', 'vegetable', 'direct', 2, 10, [10, 29], [6, 14], { years: 4, soak: 8, save: 'second', also: ['beet', 'chard'], tip: 'Each “seed” is a cluster, so several sprout together. Thin them to one.' });
g('radish', 'Radish', 'raphanus', 'vegetable', 'direct', 1, 5, [10, 29], [3, 7], { years: 4, save: 'bolt', tip: 'The quickest win there is: ready in about four weeks.' });
g('onion', 'Onion', 'allium', 'vegetable', 'tray', 1, 10, [10, 29], [6, 14], { weeks: 8, years: 1, save: 'second', tip: 'Onion seed loses its life quickly. Buy fresh packets each year.' });
alt('garlic', 'Garlic', 'allium', 'vegetable', 'Push single cloves 4 cm deep, pointy end up, 12 cm apart.');
alt('potato', 'Potato', 'solanum tuberosum', 'vegetable', 'Plant sprouted seed potatoes 10 cm deep, 30 cm apart, and heap up soil as they grow.');
g('corn', 'Sweet corn', 'zea', 'vegetable', 'direct', 3, 25, [18, 35], [5, 10], { years: 2, save: 'Leave a few cobs on the plant until the husks are papery. Dry them, then rub off the hard kernels.', also: ['corn', 'maize', 'bada iringu'], tip: 'Sow in a block, not one long row, so the wind can carry the pollen.', t: [10, 20, 32, 38], grow: 80, h: 200, harvest: 'Pick when the silks turn brown and a kernel leaks milky juice.' });
g('bittergourd', 'Bitter gourd', 'momordica', 'vegetable', 'either', 2, 60, [24, 35], [7, 14], { weeks: 3, soak: 24, nick: true, save: 'fleshy', also: ['bitter melon', 'karawila', 'karela'], tip: 'Give it a trellis from the start.', t: [14, 24, 33, 40], grow: 60, h: 300, harvest: 'Pick while green and firm.' });
g('snakegourd', 'Snake gourd', 'trichosanthes', 'vegetable', 'either', 2, 90, [24, 35], [7, 15], { weeks: 3, soak: 24, save: 'fleshy', also: ['pathola'], tip: 'Hang a small weight on young gourds to keep them straight.', t: [15, 24, 33, 40], grow: 65, h: 400, harvest: 'Pick while young and tender.' });
g('ridgegourd', 'Ridge gourd', 'luffa', 'vegetable', 'either', 2, 90, [22, 35], [6, 12], { weeks: 3, years: 4, soak: 24, save: 'Leave a gourd on the vine until it is brown and light, then shake out the dry seeds.', also: ['luffa', 'loofah', 'wetakolu'], t: [15, 24, 33, 40], grow: 60, h: 400, harvest: 'Pick young, before the skin toughens.' });
g('longbean', 'Long bean', 'vigna', 'vegetable', 'direct', 2.5, 25, [20, 35], [4, 9], { save: 'pod', also: ['yard long bean', 'cowpea', 'mae karal', 'snake bean'], t: [14, 23, 34, 40], grow: 55, h: 250, harvest: 'Pick while slim and crisp, every two days.' });
g('wingedbean', 'Winged bean', 'psophocarpus', 'vegetable', 'direct', 2.5, 45, [24, 32], [7, 14], { years: 2, soak: 24, nick: true, save: 'pod', also: ['dambala'], t: [16, 24, 32, 38], grow: 75, h: 300, harvest: 'Pick pods while they are soft, about 12 cm long.' });
g('amaranth', 'Amaranth', 'amaranthus', 'vegetable', 'direct', 0.3, 15, [20, 35], [3, 7], { years: 4, light: true, save: 'bolt', also: ['thampala', 'callaloo'], tip: 'Mix the tiny seeds with dry sand so you can scatter them evenly.', t: [12, 22, 34, 40], grow: 30, h: 100, harvest: 'Cut young tops from about 4 weeks.' });
g('kangkung', 'Kangkung', 'ipomoea aquatica', 'vegetable', 'direct', 1, 15, [21, 35], [4, 9], { years: 2, soak: 24, save: 'pod', also: ['water spinach', 'kang kong', 'kankun'], tip: 'It loves wet soil. Shop-bought stalks also root in water.', t: [14, 23, 34, 40], grow: 30, h: 40, water: 1, harvest: 'Cut stems 5 cm above the soil; they grow back.' });

// ---- fruits
g('papaya', 'Papaya', 'carica', 'fruit', 'tray', 1, 200, [24, 32], [10, 28], { weeks: 8, years: 1, save: 'fleshy', also: ['pawpaw', 'papaw'], tip: 'Rub off the jelly around each seed first: it stops them sprouting. Plant three together, as some will be male.' });
g('passionfruit', 'Passion fruit', 'passiflora edulis', 'fruit', 'tray', 1, 200, [21, 30], [14, 35], { weeks: 10, years: 1, soak: 24, save: 'fleshy', also: ['passionfruit'] });
g('watermelon', 'Watermelon', 'citrullus', 'fruit', 'either', 2, 100, [24, 35], [4, 10], { weeks: 3, years: 4, save: 'fleshy', cross: true, also: ['water melon', 'komadu'], t: [14, 23, 33, 39], grow: 85, h: 40, harvest: 'Ready when the curl nearest the fruit is dry and the patch underneath turns yellow.' });
g('melon', 'Melon', 'cucumis melo', 'fruit', 'either', 2, 80, [24, 35], [4, 10], { weeks: 3, years: 5, save: 'fleshy', cross: true, also: ['cantaloupe', 'muskmelon', 'honeydew'], t: [13, 22, 32, 38], grow: 85, h: 40, harvest: 'Ready when it smells sweet.' });
g('strawberryseed', 'Strawberry', 'fragaria', 'fruit', 'tray', 0, 30, [16, 24], [14, 35], { weeks: 10, light: true, cold: true, save: 'Scrape the tiny seeds from a ripe berry’s skin and dry them. Garden types rarely come true.', also: ['strawberries'], tip: 'Runners are much quicker. Seeds suit small alpine strawberries best.' });
g('guavaseed', 'Guava', 'psidium', 'fruit', 'tray', 0.5, 300, [22, 30], [14, 42], { weeks: 16, years: 1, soak: 24, save: 'fleshy', also: ['pera'], tip: 'Takes 3–5 years to fruit from seed; a grafted or layered plant is quicker.' });
g('lemonseed', 'Lemon or lime', 'citrus', 'fruit', 'tray', 1.5, 300, [21, 30], [14, 40], { weeks: 20, years: 0, save: 'fresh', also: ['lemon', 'lime', 'orange', 'citrus'], tip: 'Fun to grow, but it can take 5 years or more to fruit. A grafted tree fruits far sooner.' });
g('mangoseed', 'Mango', 'mangifera', 'fruit', 'tray', 3, 600, [24, 34], [10, 28], { weeks: 20, years: 0, save: 'fresh', also: ['mangoes', 'amba'], tip: 'Open the husk carefully and sow the seed inside, curved side up. A grafted tree fruits in 3–4 years instead of 6 or more.' });
g('avocado', 'Avocado', 'persea', 'fruit', 'tray', 4, 600, [20, 30], [21, 60], { weeks: 20, years: 0, save: 'fresh', tip: 'Leave the pointed top just showing above the soil.', t: [5, 18, 29, 35], h: 800, tree: true });
g('jackfruit', 'Jackfruit', 'artocarpus', 'fruit', 'tray', 2.5, 800, [24, 34], [10, 35], { weeks: 16, years: 0, soak: 24, save: 'fresh', also: ['kos'], t: [10, 22, 33, 40], h: 1200, tree: true });
alt('banana', 'Banana', 'musa', 'fruit', 'Plant a sword sucker: a young side shoot with narrow leaves, cut from the mother plant with some root.');
alt('blueberry', 'Blueberry', 'vaccinium', 'fruit', 'Buy a young plant. Seedlings take years and rarely match the parent.', { also: ['blueberries'] });
alt('grape', 'Grape', 'vitis', 'fruit', 'Root a pencil-thick cutting with three buds, two of them under the soil.');
alt('pineapple', 'Pineapple', 'ananas', 'fruit', 'Twist the leafy top off a fruit, peel the lowest leaves, dry it for two days and plant it.', { t: [8, 20, 32, 38], h: 100, water: 7, harvest: 'Pick when it smells sweet and turns golden from the bottom.' });

// ---- herbs
g('basil', 'Basil', 'ocimum', 'herb', 'either', 0.3, 25, [20, 30], [5, 10], { weeks: 4, years: 5, light: true, save: 'head' });
g('coriander', 'Coriander', 'coriandrum', 'herb', 'direct', 1, 10, [15, 25], [7, 18], { years: 4, soak: 12, save: 'bolt', also: ['cilantro', 'kothamalli'], tip: 'Crush the round husk gently first: there are two seeds inside.' });
g('parsley', 'Parsley', 'petroselinum', 'herb', 'either', 0.5, 20, [10, 29], [14, 30], { weeks: 8, years: 1, soak: 24, save: 'second' });
g('dill', 'Dill', 'anethum', 'herb', 'direct', 0.3, 20, [15, 25], [7, 14], { light: true, save: 'head', t: [-2, 14, 26, 32], grow: 45, h: 80, harvest: 'Snip leaves from about 6 weeks.' });
g('chives', 'Chives', 'allium', 'herb', 'either', 0.5, 20, [15, 25], [7, 21], { weeks: 7, years: 1, save: 'head' });
g('thymeseed', 'Thyme', 'thymus', 'herb', 'tray', 0, 25, [16, 24], [10, 28], { weeks: 9, light: true, save: 'head' });
g('fennel', 'Fennel', 'foeniculum', 'herb', 'direct', 1, 30, [15, 25], [7, 14], { years: 4, save: 'head', also: ['maduru'], t: [-5, 14, 27, 34], grow: 80, h: 150, harvest: 'Snip leaves any time; cut seed heads when they turn brown.' });
g('curryleaf', 'Curry leaf', 'murraya', 'herb', 'tray', 1, 120, [20, 32], [14, 42], { weeks: 20, years: 0, save: 'Pick fully black berries, rub off the pulp and sow them within a few days. They die when dry.', also: ['karapincha', 'curry leaves'], t: [8, 20, 34, 40], h: 300, harvest: 'Pick whole leaf stalks once the plant is knee-high.' });
g('moringa', 'Moringa', 'moringa', 'herb', 'direct', 2, 200, [24, 35], [6, 14], { years: 1, soak: 24, save: 'pod', also: ['drumstick', 'murunga'], tip: 'Pinch out the top at about 1 m so it stays bushy and easy to pick.', t: [8, 24, 35, 42], h: 600, harvest: 'Pick young leaves from about 3 months.' });
alt('mint', 'Mint', 'mentha', 'herb', 'Stand a 10 cm cutting in water until it roots, about a week, then pot it up.');
alt('rosemary', 'Rosemary', 'salvia rosmarinus', 'herb', 'Push 10 cm soft cuttings into gritty, damp mix. They root in 4–8 weeks. Seeds are slow and unreliable.');
alt('lemongrass', 'Lemongrass', 'cymbopogon', 'herb', 'Stand a fresh stalk from the shop in 3 cm of water. Plant it once roots show.');
alt('gotukola', 'Gotu kola', 'centella', 'herb', 'Plant a runner with roots attached in damp, lightly shaded soil. It spreads by itself.', { also: ['gotukola', 'pennywort'], t: [8, 20, 32, 38], h: 15, water: 1, shade: true, harvest: 'Snip leaves once it has filled its patch.' });

