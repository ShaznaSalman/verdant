// Every look in one place: colours, scenery and what drifts through the air.
// `night` is the theme's dark scene (always used by Progress, Fern and the sidebar). Themes with a `day` palette have light pages.
import { mix } from '../components/brush.jsx';

export const THEMES = {
  jungle: {
    name: 'Jungle', blurb: 'Deep teal, vines and fireflies',
    night: { bg: '#0c303b', surf: '#12414a', side: '#071d25', ledge: '#2d7478' }, skyDay: '#d3e8d8', sun: '#f3ab2c', strip: '#fbdc95', floor: '#d9694a',
    leaves: ['#1c6a62', '#2a8a78', '#3f8a4c', '#1f6a70'], clumps: ['broad', 'fern', 'blade', 'broad'], foot: ['#1f6f64', '#25665c', '#e05a34', '#8f3a70', '#2a8060'],
    vines: ['#2c6b4c', '#7d9a38', '#b5482f', '#1f6a60'], bloom: '#f3ab2c', drift: 'fireflies',
  },
  blush: {
    name: 'Blush greenhouse', blurb: 'Warm pink walls and glass panes',
    night: { bg: '#0c303b', surf: '#12414a', side: '#0c2e38', ledge: '#2d7478' }, day: { bg: '#f9dfd1', surf: '#fff7ee', ink: '#0f2f38' }, skyDay: '#d3e8d8', sun: '#f3ab2c', strip: '#fbdc95', floor: '#d9694a',
    leaves: ['#6fae92', '#4f9a80', '#93b86a', '#3f8a74'], clumps: ['broad', 'fern', 'blade', 'broad'], foot: ['#6fae5f', '#9abf72', '#e0704a', '#b5607f', '#5fa066'],
    vines: ['#5c9950', '#8fae3c', '#d96a50', '#3f8577'], bloom: '#f3ab2c', panes: true, drift: 'pollen',
  },
  sakura: {
    name: 'Cherry blossom', blurb: 'Spring branches and falling petals',
    night: { bg: '#3b2444', surf: '#513358', side: '#2c1936', ledge: '#8f5f8a' }, day: { bg: '#fbe1e8', surf: '#fff8f8', ink: '#3a1c38' }, skyDay: '#fde3ea', sun: '#f9a9bd', strip: '#fcc9d6', floor: '#d9839e',
    leaves: ['#ec8fb0', '#8fb88a', '#d972a0', '#a98ac9'], clumps: ['broad', 'fern', 'blooms', 'broad'], foot: ['#ec8fae', '#9ac08f', '#d9608f', '#b08ad0', '#f0a0b8'],
    vines: ['#8a5a4a', '#8a5a4a', '#a06a5a', '#8a5a4a'], hang: 'blossom', bloom: '#f58fb0', land: 'hills', drift: 'petals',
  },
  meadow: {
    name: 'Sunny meadow', blurb: 'Rolling hills, wildflowers, butterflies',
    night: { bg: '#17402f', surf: '#20543e', side: '#0f2d21', ledge: '#5f9a4a' }, day: { bg: '#e8f0c6', surf: '#fdfef2', ink: '#17351f' }, skyDay: '#c9e8f5', sun: '#f9c53c', strip: '#fbe08a', floor: '#86ad4e',
    leaves: ['#7fb554', '#5f9f4a', '#a6c24a', '#4f9a5a'], clumps: ['blooms', 'fern', 'blade', 'blooms'], foot: ['#6fae4a', '#93bf52', '#f09a3a', '#e06a8a', '#5f9f50'],
    vines: ['#5c9950', '#a6b934', '#7fae3c', '#4f9a5a'], bloom: '#f58fb0', land: 'hills', drift: 'butterflies',
  },
  desert: {
    name: 'Desert dusk', blurb: 'Dunes, tall cacti and a starry sky',
    night: { bg: '#48233c', surf: '#5f314c', side: '#301529', ledge: '#c9663f' }, skyDay: '#fbd9b0', sun: '#f9a544', strip: '#fac98f', floor: '#c9623c',
    leaves: ['#7f8f58', '#c9703f', '#6a8a5f', '#93804a'], clumps: ['cacti', 'blade', 'cacti', 'cacti'], foot: ['#8a9a58', '#b5834a', '#e8703a', '#d05a6a', '#7a8f5a'],
    vines: ['#8a6a5a', '#8a6a5a', '#8a6a5a', '#8a6a5a'], hang: 'lights', bloom: '#ffd27a', land: 'dunes', drift: 'stars',
  },
  lagoon: {
    name: 'Coral lagoon', blurb: 'Kelp, coral, jellyfish and bubbles',
    night: { bg: '#0b2c54', surf: '#133f6e', side: '#061d3b', ledge: '#2f8f9a' }, skyDay: '#bfe8ea', sun: '#ffa383', strip: '#a5e2dc', floor: '#2f8f9a',
    leaves: ['#2fa39a', '#e0657f', '#3f86d0', '#4fb58a'], clumps: ['kelp', 'coral', 'coral', 'kelp'], foot: ['#2fa39a', '#4fb58a', '#f0705f', '#b565c0', '#2f8fae'],
    vines: ['#f08ab0', '#8fd5e0', '#f7b07a', '#b59af0'], hang: 'jelly', bloom: '#ffa383', land: 'rays', drift: 'bubbles',
  },
  autumn: {
    name: 'Autumn woods', blurb: 'Amber trees, lanterns, falling leaves',
    night: { bg: '#3b211a', surf: '#543126', side: '#271410', ledge: '#a8602f' }, skyDay: '#f9e0b5', sun: '#f2a233', strip: '#f6c87c', floor: '#a8482f',
    leaves: ['#c9602c', '#a8803a', '#d98a2c', '#a03f2c'], clumps: ['broad', 'pine', 'blade', 'broad'], foot: ['#d0602c', '#b08a35', '#f0a030', '#a83a35', '#8f8a3a'],
    vines: ['#c9702c', '#d99a2c', '#b5432f', '#a8803a'], bloom: '#ffd27a', hang: 'mixed', land: 'hills', drift: 'leaves',
  },
  winter: {
    name: 'Winter frost', blurb: 'Snowy pines, mountains and icicles',
    night: { bg: '#17334f', surf: '#224664', side: '#10273f', ledge: '#a9cfe2' }, day: { bg: '#e0edf6', surf: '#fbfdff', ink: '#12304a' }, skyDay: '#d8eaf6', sun: '#f9d372', strip: '#c3dff0', floor: '#8fb5cc',
    leaves: ['#4f8f8f', '#6fa3b5', '#3f7f80', '#8fb5cc'], clumps: ['pine', 'fern', 'pine', 'pine'], foot: ['#4a8a8a', '#7fb0c4', '#d8606a', '#9ab8dc', '#3f7f80'],
    vines: ['#c9e6f5', '#c9e6f5', '#c9e6f5', '#c9e6f5'], hang: 'icicle', bloom: '#e8606a', land: 'peaks', drift: 'snow',
  },
  lavender: {
    name: 'Moonlit lavender', blurb: 'Purple fields under a soft moon',
    night: { bg: '#2c2456', surf: '#3d336e', side: '#1b163a', ledge: '#7a63b8' }, skyDay: '#e6ddf8', sun: '#f7cb70', strip: '#d8c6f5', floor: '#7a5fb0',
    leaves: ['#8f70d8', '#5f8f8f', '#b088e6', '#6a78c9'], clumps: ['lavender', 'fern', 'lavender', 'lavender'], foot: ['#9a78e0', '#5f8f90', '#c98ae0', '#7a6ad0', '#8f70d8'],
    vines: ['#5f7a6a', '#6a8a70', '#5f7a6a', '#6a8a70'], hang: 'blossom', bloom: '#b998f0', land: 'hills', drift: 'fireflies',
  },
};
export const themeOf = (key) => THEMES[key] || THEMES.jungle;

