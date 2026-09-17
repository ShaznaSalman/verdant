// Sample garden for guest accounts, and clean-up of old guests.
import { ensureSpot } from './spots.js';
import crypto from 'node:crypto';
import { all, run, id, tx } from './db.js';
import { defaultTasks } from './care.js';

const care = ({ water, light, hours, t, humidity, soil, ph, feed, ...rest }) => ({
  water: { interval_days: water, amount: 'Water slowly until it drains from the bottom', notes: 'Check that the top 2–3 cm of soil is dry first.' },
  light: { level: light, hours_min: hours, notes: '' },
  temperature: { min_c: t[0], max_c: t[3], ideal_min_c: t[1], ideal_max_c: t[2] },
  humidity: { level: humidity, notes: '' },
  soil: { types: soil, ph_min: ph[0], ph_max: ph[1], notes: 'Must drain well.' },
  fertilizer: { interval_days: feed, type: 'Balanced liquid feed at half strength', notes: '' },
  pruning: '', repotting: '', propagation: '', common_problems: [], seasonal_tips: '',
  ...rest,
});

const SAMPLES = [
  {
    nickname: 'Basil', common_name: 'Sweet basil', scientific_name: 'Ocimum basilicum', category: 'herb', spot: 'Kitchen window', indoor: 0,
    profile: {
      about: 'A fast-growing, fragrant herb that loves warmth and sun. The more you pick the tips, the bushier it gets.',
      fun_fact: 'Its name comes from the Greek word for “royal”.', origin: 'Tropical Asia and Africa', difficulty: 'easy', family: 'Lamiaceae',
      toxicity: { pets: 'Non-toxic to cats and dogs', humans: 'Edible' },
      growth: { lifecycle: 'annual', mature_height_cm: 50, growth_rate: 'fast', days_to_maturity: 60, harvest_info: 'Pinch off the top pairs of leaves from about 6 weeks. Remove flower buds to keep leaves tender.' },
      care: care({ water: 2, light: 'full_sun', hours: 6, t: [10, 18, 30, 35], humidity: 'medium', soil: ['loam', 'potting mix'], ph: [6, 7.5], feed: 21,
        pruning: 'Pinch out the growing tips weekly, just above a leaf pair.', repotting: 'Move to a 15–20 cm pot once roots fill the first one.',
        propagation: 'Stem cuttings root in a glass of water in about a week.',
        common_problems: [{ problem: 'Wilting in the afternoon', signs: 'Drooping leaves on hot days', fix: 'Water in the morning and give light afternoon shade.' }, { problem: 'Aphids', signs: 'Small green insects under leaves', fix: 'Rinse off with water or spray mild soapy water.' }],
        seasonal_tips: 'Keep it warm; bring it inside if nights drop below 10°C.' }),
    },
  },
  {
    nickname: 'Little Tom', common_name: 'Cherry tomato', scientific_name: 'Solanum lycopersicum var. cerasiforme', category: 'vegetable', spot: 'Sunny bed', indoor: 0,
    profile: {
      about: 'A productive, easy tomato that gives handfuls of sweet, bite-sized fruit through the warm months.',
      fun_fact: 'Botanically, tomatoes are berries.', origin: 'Western South America', difficulty: 'easy', family: 'Solanaceae',
      toxicity: { pets: 'Leaves and stems are toxic to pets', humans: 'Fruit is edible; leaves are not' },
      growth: { lifecycle: 'annual', mature_height_cm: 150, growth_rate: 'fast', days_to_maturity: 65, harvest_info: 'Pick when fully coloured and slightly soft.' },
      care: care({ water: 2, light: 'full_sun', hours: 8, t: [10, 18, 29, 35], humidity: 'medium', soil: ['loam'], ph: [6, 6.8], feed: 14,
        pruning: 'Pinch out side shoots between the main stem and branches; tie the stem to a stake.', repotting: 'Grow in a pot of at least 20 litres.',
        propagation: 'From seed, or root a side shoot in water.',
        common_problems: [{ problem: 'Split fruit', signs: 'Cracks after heavy rain', fix: 'Water evenly and mulch the soil.' }, { problem: 'Blossom end rot', signs: 'Dark patch on fruit bottoms', fix: 'Water consistently so the plant can take up calcium.' }],
        seasonal_tips: 'Water at the base in the morning to keep leaves dry.' }),
    },
  },
  {
    nickname: 'Monty', common_name: 'Monstera', scientific_name: 'Monstera deliciosa', category: 'houseplant', spot: 'Living room', indoor: 1,
    profile: {
      about: 'A relaxed, tropical climber with large split leaves. Happy in bright rooms out of direct midday sun.',
      fun_fact: 'The holes in its leaves may help it survive strong winds and let light reach lower leaves.', origin: 'Central America', difficulty: 'easy', family: 'Araceae',
      toxicity: { pets: 'Toxic to cats and dogs if chewed', humans: 'Irritating if eaten' },
      growth: { lifecycle: 'perennial', mature_height_cm: 200, growth_rate: 'medium', days_to_maturity: null, harvest_info: null },
      care: care({ water: 7, light: 'bright_indirect', hours: 0, t: [12, 18, 29, 32], humidity: 'high', soil: ['potting mix', 'chunky aroid mix'], ph: [5.5, 7], feed: 30,
        pruning: 'Cut off yellow leaves at the base.', repotting: 'Every 2 years in spring, one pot size up. Add a moss pole.',
        propagation: 'Cut below a node with an aerial root and root it in water.',
        common_problems: [{ problem: 'Yellow leaves', signs: 'Lower leaves yellow, soil soggy', fix: 'Let the top half of the soil dry before watering.' }],
        seasonal_tips: 'Wipe dust off the leaves monthly so they catch more light.' }),
    },
  },
  {
    nickname: 'Spike', common_name: 'Aloe vera', scientific_name: 'Aloe barbadensis miller', category: 'succulent', spot: 'Balcony', indoor: 0,
    profile: {
      about: 'A tough succulent that stores water in its thick leaves. It thrives on bright light and being a little neglected.',
      fun_fact: 'People have used its gel to soothe skin for thousands of years.', origin: 'Arabian Peninsula', difficulty: 'easy', family: 'Asphodelaceae',
      toxicity: { pets: 'Toxic to cats and dogs', humans: 'Gel is used on skin; do not eat the leaf' },
      growth: { lifecycle: 'perennial', mature_height_cm: 60, growth_rate: 'slow', days_to_maturity: null, harvest_info: null },
      care: care({ water: 14, light: 'full_sun', hours: 6, t: [5, 18, 32, 40], humidity: 'low', soil: ['sandy', 'cactus mix'], ph: [6, 8], feed: 60,
        pruning: 'Remove dried outer leaves.', repotting: 'Repot when pups crowd the pot; use a terracotta pot.',
        propagation: 'Separate the pups that grow at the base.',
        common_problems: [{ problem: 'Mushy leaves', signs: 'Soft, see-through leaves', fix: 'Overwatering: let the soil dry completely and check for rot.' }],
        seasonal_tips: 'Hardly water at all in cool or rainy weather.' }),
    },
  },
];

