// סלע: יעל נובי צעיר עם קפוצ'ון ותיק גב. מצויר כשהוא פונה שמאלה, בכיוון ההליכה.
const FUR = '#dca56a';
const FUR2 = '#bd8349';
const CREAM = '#f8e3c1';
const HORN = '#5d4031';
const HOOD = '#ef5b3f';
const HOOD2 = '#c9402a';
const PACK = '#0f7f8c';
const PACK2 = '#0a5b68';
const PANTS = '#1d4256';

const EXTRAS = {
  space: '<g class="extra"><circle cx="48" cy="38" r="37" fill="#cfeaff" opacity=".22"/><circle cx="48" cy="38" r="37" fill="none" stroke="#e9f6ff" stroke-width="3"/><path d="M22 26a30 30 0 0 1 14-14" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".8"/></g>',
  construction: '<g class="extra"><path d="M33 24a20 17 0 0 1 38-1z" fill="#ffc62e"/><path d="M26 25q24-7 48-3" stroke="#e29a00" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M51 8v13" stroke="#e29a00" stroke-width="5" stroke-linecap="round"/></g>',
  mountains: '<g class="extra"><path d="M42 68q14 8 30-1" stroke="#ffc62e" stroke-width="9" stroke-linecap="round" fill="none"/><path d="M70 69q8 8 6 20" stroke="#e8a800" stroke-width="8" stroke-linecap="round" fill="none"/></g>',
};

const leg = (side, color) => `
  <g class="thigh thigh-${side}"><path d="M61 110V126" stroke="${color}" stroke-width="13" stroke-linecap="round"/>
    <g class="shin shin-${side}"><path d="M61 126V143" stroke="${color}" stroke-width="11" stroke-linecap="round"/>
      <path d="M48 153q0-9 9-9h9q3 0 3 4v5z" fill="#fff"/><path d="M47 153h22" stroke="#ffb629" stroke-width="4" stroke-linecap="round"/></g></g>`;

export const heroSvg = (world) => `
<ellipse cx="60" cy="155" rx="29" ry="4" fill="#04121b" opacity=".22"/>
<g class="hero-body">
  <g transform="translate(-7 -1)">${leg('back', '#15313f')}</g>
  <g class="torso">
    <path d="M84 104q11-1 9-10" stroke="${FUR2}" stroke-width="7" stroke-linecap="round" fill="none"/>
    <g class="arm arm-back"><path d="M57 76Q48 88 45 97" stroke="${HOOD2}" stroke-width="11" stroke-linecap="round" fill="none"/><circle cx="44" cy="100" r="5.5" fill="${FUR2}"/></g>
    <g class="pack"><path d="M95 50l9 4-15 34-9-4z" fill="#ffb629"/><path d="M95 50l9 4-2 4-9-4z" fill="#ffd27a"/>
      <rect x="72" y="66" width="28" height="40" rx="9" fill="${PACK}"/><path d="M78 86h22v12a8 8 0 0 1-8 8H78z" fill="${PACK2}"/><path d="M84 90h10" stroke="#ffb629" stroke-width="3" stroke-linecap="round"/></g>
    <path d="M44 78q2-13 17-13t18 14l1 27q0 8-9 8H53q-9 0-9-8z" fill="${HOOD}"/>
    <path d="M44 100h36v6q0 8-9 8H53q-9 0-9-8z" fill="${HOOD2}" opacity=".45"/>
    <path d="M70 68q7 16 3 34" stroke="${PACK2}" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M52 74l-2 9M58 74v8" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
    <g class="head">
      <path d="M57 22C60 2 80-10 100 4q6 5 7 12-9-11-22-9Q71 10 68 26z" fill="${HORN}"/>
      <path d="M66 6l5 7M75 0l4 8M86-2l1 8M96 1l-3 7" stroke="#86624c" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M50 22C50 4 66-8 84-2q7 3 10 8-10-6-20-1Q63 11 62 25z" fill="#76533f"/>
      <path d="M56 8l6 6M64 1l4 7M74-2l2 7" stroke="#a07a60" stroke-width="2.4" stroke-linecap="round"/>
      <path class="ear" d="M69 36q14-7 19 1-6 9-18 6z" fill="${FUR2}"/><path d="M73 38q8-3 11 0-4 4-10 3z" fill="#f0b9a0"/>
      <path d="M40 24q9-9 21-5 13 5 13 20 0 20-17 25-12 3-20-3-15-1-18-10-1-8 10-13 3-9 11-14z" fill="${FUR}"/>
      <path d="M31 38q-13 4-12 13 3 9 18 10 9 0 11-9 0-13-17-14z" fill="${CREAM}"/>
      <path d="M19 47q1-5 7-6 3 1 1 5-4 3-8 1z" fill="#4a2f26"/>
      <path class="mouth" d="M25 55q7 4 14-1" stroke="#4a2f26" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <path class="mouth-sad" d="M25 58q7-5 13-1" stroke="#4a2f26" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <path class="mouth-open" d="M25 53q8 1 14-2-1 9-8 9-5 0-6-7z" fill="#8e2f2a"/>
      <path d="M38 61q2 9-3 13-5-4-5-13z" fill="${FUR2}"/>
      <g class="eye"><ellipse cx="46" cy="36" rx="5.6" ry="6.6" fill="#fff"/><ellipse class="pupil" cx="44.4" cy="36.8" rx="3.3" ry="4.2" fill="#23160f"/><circle cx="43.3" cy="35" r="1.3" fill="#fff"/></g>
      <path class="lid" d="M39.6 36a6.4 7.4 0 0 1 12.8 0q-6 3-12.8 0z" fill="${FUR2}"/>
      <path class="brow" d="M39 26q6-4 12-1" stroke="${HORN}" stroke-width="3" stroke-linecap="round" fill="none"/>
      <circle cx="54" cy="48" r="4.4" fill="#ef8a6a" opacity=".45"/>
      ${EXTRAS[world] ?? ''}
    </g>
  </g>
  <g transform="translate(5 0)">${leg('front', PANTS)}</g>
  <g class="arm arm-front"><path d="M67 77Q66 90 59 99" stroke="${HOOD2}" stroke-width="16" stroke-linecap="round" fill="none"/><path d="M67 77Q66 90 59 99" stroke="${HOOD}" stroke-width="12" stroke-linecap="round" fill="none"/><circle cx="57" cy="102" r="6.4" fill="${FUR}"/></g>
</g>`;

export const heroPortrait = (world = '') =>
  `<svg class="hero portrait" viewBox="8 -16 104 176" aria-hidden="true">${heroSvg(world)}</svg>`;
