// The garden cat: how it looks, how it wanders about the map, and the sheet for dressing it up.
import { useEffect, useRef, useState } from 'react';
import { mix } from './brush.jsx';
import { Sheet } from './ui.jsx';
import { cx } from '../lib/util.js';

const CREAM = '#fff3e2', INK = '#1a1418';
export const COATS = [['#ec8f3f', 'Ginger'], ['#3a3236', 'Black'], ['#8f9aa3', 'Grey'], ['#fbf1e2', 'White'], ['#8a5a3a', 'Brown'], ['#e8cfa6', 'Cream'], ['#8fa9c9', 'Blue'], ['#f3b2c4', 'Pink'], ['#b79ae0', 'Lilac']];
export const MARKS = [['plain', 'Plain'], ['tabby', 'Tabby'], ['tuxedo', 'Tuxedo'], ['calico', 'Calico'], ['points', 'Siamese'], ['spots', 'Spotty']];
export const EYES = [['#8fbf4a', 'Green'], ['#f3ab2c', 'Amber'], ['#5fa8d8', 'Blue'], ['#1a1418', 'Dark']];
export const WEAR = [['none', 'Nothing'], ['collar', 'Bell collar'], ['bow', 'Bow tie'], ['scarf', 'Scarf'], ['crown', 'Flower crown'], ['hat', 'Sun hat'], ['leaf', 'Leaf']];
const TINTS = [['#d4502f', 'Red'], ['#1f7a78', 'Teal'], ['#f3ab2c', 'Yellow'], ['#e0567a', 'Pink'], ['#6a4fb0', 'Purple'], ['#3d7fb8', 'Blue']];
const ROAM = [['stay', 'Stays put'], ['near', 'Nearby'], ['far', 'Everywhere']];
export const CAT = { name: '', coat: '#ec8f3f', marks: 'tabby', eyes: '#8fbf4a', wear: 'none', tint: '#d4502f', roam: 'near' };
export const catOf = (data) => ({ ...CAT, ...data });

function Head({ c, shut }) {
  const dark = mix(c.coat, INK, 0.28), ear = c.marks === 'points' ? mix(c.coat, '#3a2420', 0.72) : c.coat;
  return (
    <g>
      <path d="M15 8L28 18H38L51 8L53 30Q49 45 33 45T13 30Z" fill={c.coat} />
      <path d="M15 8L28 18L14 25ZM51 8L38 18L52 25Z" fill={ear} /><path d="M18 14L24 19L17 22ZM48 14L42 19L49 22Z" fill="#f2a9a0" />
      {c.marks === 'tabby' && <path d="M28 17l1.500 7M33 16v8M38 17l-1.500 7M15 31l6 1M51 31l-6 1" stroke={dark} strokeWidth="2.600" strokeLinecap="round" />}
      {c.marks === 'calico' && <><path d="M36 18L51 8L53 29Q44 32 38 26Z" fill="#3a3236" /><path d="M14 24L18 16L28 18Q28 26 14 30Z" fill="#e08a3c" /></>}
      {c.marks === 'points' && <ellipse cx="33" cy="34" rx="11" ry="9" fill={ear} />}
      {c.marks === 'spots' && [[22, 22, 2.6], [43, 23, 3], [33, 20, 2.2], [47, 33, 2]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill={dark} />)}
      {c.marks !== 'points' && <ellipse cx="33" cy="37" rx="9" ry="6" fill={c.marks === 'plain' ? mix(c.coat, CREAM, 0.4) : CREAM} />}
      {c.marks === 'tuxedo' && <path d="M33 18L37 34H29Z" fill={CREAM} />}
      {shut ? <path d="M21 30q4 3.500 8 0M37 30q4 3.500 8 0" stroke={c.coat === '#3a3236' || c.marks === 'points' ? '#d9c9b8' : INK} strokeWidth="2.200" fill="none" strokeLinecap="round" />
        : [25, 41].map((x) => <g key={x}><circle cx={x} cy="29" r="4.600" fill={c.eyes === INK ? CREAM : c.eyes} /><ellipse cx={x} cy="29" rx={c.eyes === INK ? 3.2 : 1.7} ry="3.600" fill={INK} /><circle cx={x + 1.2} cy="27.400" r="1" fill="#fff" /></g>)}
      <path d="M30.500 34.500h5l-2.500 3Z" fill="#d9707a" /><path d="M33 37.500q-2 3 -5 1.500M33 37.500q2 3 5 1.500" stroke={INK} strokeWidth="1.300" fill="none" strokeLinecap="round" />
      <path d="M19 35L8 33M19 38L9 40M47 35L58 33M47 38L57 40" stroke={mix(c.coat, '#ffffff', 0.6)} strokeWidth="1.200" strokeLinecap="round" />
      {c.wear === 'collar' && <><path d="M19 43Q33 52 47 43" stroke={c.tint} strokeWidth="5" fill="none" strokeLinecap="round" /><circle cx="33" cy="51" r="4" fill="#f7c846" /><path d="M33 50v3" stroke="#8f5f1c" strokeWidth="1.600" /></>}
      {c.wear === 'bow' && <><path d="M33 48L20 41V56ZM33 48L46 41V56Z" fill={c.tint} /><circle cx="33" cy="48" r="3.800" fill={mix(c.tint, INK, 0.25)} /></>}
      {c.wear === 'scarf' && <><path d="M16 41Q33 53 50 41L49 49Q33 59 17 49Z" fill={c.tint} /><path d="M38 51L50 50L49 69L40 68Z" fill={mix(c.tint, INK, 0.12)} /><path d="M40 63h9" stroke={CREAM} strokeWidth="2.400" /></>}
      {c.wear === 'crown' && <><path d="M16 17Q33 7 50 17" stroke="#4b8b3f" strokeWidth="4" fill="none" />{[17, 25, 33, 41, 49].map((x, i) => <g key={x}><circle cx={x} cy={[16, 12, 10.5, 12, 16][i]} r="4.600" fill={i % 2 ? CREAM : c.tint} /><circle cx={x} cy={[16, 12, 10.5, 12, 16][i]} r="1.700" fill="#f3ab2c" /></g>)}</>}
      {c.wear === 'hat' && <><ellipse cx="33" cy="16" rx="25" ry="6" fill="#e9c77d" /><path d="M20 15Q21 1 33 1T46 15Z" fill="#f2d898" /><path d="M20 15Q33 20 46 15L45.500 10Q33 15 20.500 10Z" fill={c.tint} /></>}
      {c.wear === 'leaf' && <><path d="M33 15Q34 8 30 4" stroke="#4b8b3f" strokeWidth="2.400" fill="none" /><path d="M31 6Q42 -5 54 3Q46 13 31 6Z" fill="#6fae3f" /><path d="M33 6L50 3" stroke="#3f7f3f" strokeWidth="1.600" /></>}
    </g>
  );
}

/** Poses: sit, walk (facing right) and nap. Stands on the bottom of a 104 by 80 box. */
export function CatBody({ look, pose = 'sit' }) {
  const c = catOf(look), dark = mix(c.coat, INK, 0.28), far = mix(c.coat, INK, 0.16);
  const tip = c.marks === 'points' ? mix(c.coat, '#3a2420', 0.72) : c.marks === 'calico' ? '#3a3236' : c.marks === 'tabby' ? dark : c.coat;
  const leg = c.marks === 'points' ? tip : c.coat, sock = c.marks === 'tuxedo' || c.marks === 'calico' ? CREAM : null;
  const blots = (pts) => pts.map(([x, y, r, f]) => <ellipse key={`${x}${y}`} cx={x} cy={y} rx={r * 1.25} ry={r} fill={f} />);
  if (pose === 'nap') return (
    <g><ellipse cx="50" cy="61" rx="37" ry="17" fill={c.coat} />
      {c.marks === 'tabby' && <path d="M34 48q-3 7 -2 13M46 45q-3 8 -2 15M58 45q-2 8 0 14" stroke={dark} strokeWidth="3.600" fill="none" strokeLinecap="round" />}
      {c.marks === 'calico' && blots([[32, 56, 8, '#e08a3c'], [54, 51, 7, '#3a3236']])}{c.marks === 'spots' && blots([[28, 58, 3, dark], [40, 51, 3.4, dark], [52, 54, 2.8, dark]])}
      <g transform="translate(43 26)"><Head c={{ ...c, wear: c.wear === 'scarf' ? 'collar' : c.wear }} shut /></g>
      <path d="M16 64Q22 80 50 77Q64 76 70 73" stroke={tip} strokeWidth="9" fill="none" strokeLinecap="round" />
      <g className="cat-z" fill="none" stroke="#fff3e2" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M22 34h8l-8 9h8" /><path d="M10 16h10l-10 12h10" /></g></g>
  );
  if (pose === 'walk') {
    const Leg = ({ x, back }) => <g className={cx('cat-leg', back && 'b')} style={{ transformOrigin: `${x}px 54px` }}><path d={`M${x} 52V74`} stroke={back ? far : leg} strokeWidth="8.500" strokeLinecap="round" />{sock && <path d={`M${x} 70V74.500`} stroke={sock} strokeWidth="8.500" strokeLinecap="round" />}</g>;
    return (
      <g><g className="cat-tail" style={{ transformOrigin: '20px 48px' }}><path d="M22 48Q6 44 9 26T18 10" stroke={c.coat} strokeWidth="7.500" fill="none" strokeLinecap="round" /><path d="M10 22Q11 14 18 10" stroke={tip} strokeWidth="7.500" fill="none" strokeLinecap="round" /></g>
        <Leg x={31} back /><Leg x={63} back />
        <path d="M16 50Q16 36 34 37H62Q76 38 76 50T62 64H32Q16 64 16 50Z" fill={c.coat} />
        {c.marks === 'tabby' && <path d="M30 37v12M40 37v14M50 37v12" stroke={dark} strokeWidth="3.600" strokeLinecap="round" />}
        {c.marks === 'calico' && blots([[30, 45, 7, '#e08a3c'], [50, 42, 5.5, '#3a3236']])}{c.marks === 'spots' && blots([[26, 46, 3, dark], [37, 43, 3.2, dark], [48, 48, 3, dark], [56, 42, 2.4, dark]])}
        {sock && <path d="M34 64H62Q70 63 73 58Q52 54 34 64Z" fill={CREAM} />}
        <Leg x={25} /><Leg x={57} />
        <g transform="translate(44 4)"><Head c={c} /></g></g>
    );
  }
  return (
    <g><g className="cat-tail slow" style={{ transformOrigin: '70px 70px' }}><path d="M68 72Q92 72 86 46" stroke={c.coat} strokeWidth="8.500" fill="none" strokeLinecap="round" /><path d="M88 58Q89 52 86 46" stroke={tip} strokeWidth="8.500" fill="none" strokeLinecap="round" /></g>
      <path d="M28 76Q23 42 46 40T72 76Z" fill={c.coat} />
      {c.marks === 'tabby' && <path d="M57 54q8 2 11 8M55 64q8 0 13 5M33 54q-3 2 -4 6" stroke={dark} strokeWidth="3.400" fill="none" strokeLinecap="round" />}
      {c.marks === 'calico' && blots([[62, 62, 7.5, '#e08a3c'], [33, 58, 5, '#3a3236']])}{c.marks === 'spots' && blots([[60, 56, 3, dark], [65, 67, 3, dark], [33, 60, 2.6, dark]])}
      {(c.marks !== 'points' && c.marks !== 'plain') && <path d="M38 50Q45 46 52 50L50 70H40Z" fill={CREAM} />}
      <path d="M39 60V74M51 60V74" stroke={leg} strokeWidth="9" strokeLinecap="round" />{sock && <path d="M39 70V74.500M51 70V74.500" stroke={sock} strokeWidth="9" strokeLinecap="round" />}
      <g transform="translate(12 2)"><Head c={c} /></g></g>
  );
}
export const CatArt = ({ look, pose }) => <svg className={`decor-art cat-art is-${pose || 'sit'}`} viewBox="0 0 104 80" aria-hidden><g filter="url(#gouache)"><CatBody look={look} pose={pose} /></g></svg>;

