/** Original vector art, rasterized at 2x in preload for crisp enlarged sprites.
 * Frames share a fixed canvas and foot baseline; no third-party art required.
 */
export function heroSvg(frame: 'idle' | 'jump' | 'attack' | number) {
  const stride = typeof frame === 'number' ? Math.sin(frame * Math.PI / 2) * 10 : 0;
  const jumping = frame === 'jump';
  const attacking = frame === 'attack';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="160" viewBox="0 0 128 160">
  <defs>
    <linearGradient id="coat" x2=".8" y2="1"><stop stop-color="#b39aef"/><stop offset="1" stop-color="#6c4caf"/></linearGradient>
    <linearGradient id="hat" x2=".5" y2="1"><stop stop-color="#a285e2"/><stop offset="1" stop-color="#5a3b96"/></linearGradient>
    <linearGradient id="skin" x2=".7" y2="1"><stop stop-color="#ffe4b2"/><stop offset="1" stop-color="#edac7a"/></linearGradient>
    <linearGradient id="scarf" x2="1" y2="1"><stop stop-color="#ffe18b"/><stop offset="1" stop-color="#efac58"/></linearGradient>
  </defs>
  <g stroke="#49345e" stroke-width="2.5" stroke-linejoin="round">
    <path d="M37 106 Q20 121 18 139 Q42 139 55 124 L82 115Z" fill="#60428e"/>
    <path d="M34 113 Q23 128 23 134" fill="none" stroke="#9971c8" stroke-width="3"/>
    <g transform="translate(${stride},${jumping ? -9 : 0})">
      <path d="M43 126 L41 146 L56 147 L61 126" fill="#443659"/>
      <path d="M40 143 Q26 144 28 154 Q41 158 58 154 L57 144Z" fill="#6a4965"/>
      <path d="M31 152 L55 152" stroke="#c6928d"/>
    </g>
    <g transform="translate(${-stride},${jumping ? -3 : 0})">
      <path d="M69 126 L70 146 L85 147 L87 124" fill="#443659"/>
      <path d="M70 143 L86 143 Q101 148 96 155 L69 155Z" fill="#6a4965"/>
      <path d="M73 152 L93 152" stroke="#c6928d"/>
    </g>
    ${!attacking ? `<g transform="rotate(${-stride * 2},38,96)"><path d="M36 88 Q24 98 27 114 L38 118 L47 97" fill="url(#coat)"/><ellipse cx="32" cy="117" rx="8" ry="9" fill="url(#skin)"/></g>` : ''}
    <path d="M44 85 Q64 77 84 87 Q96 104 90 132 Q66 141 36 131 L37 103Z" fill="url(#coat)"/>
    <path d="M48 99 L45 129" fill="none" stroke="#d3b9f4" stroke-width="3"/>
    <path d="M38 118 Q64 126 92 116 L92 125 Q63 134 37 127Z" fill="#735242"/>
    <rect x="61" y="120" width="13" height="10" rx="2" fill="#ffdb8d"/>
    <rect x="65" y="123" width="5" height="4" rx="1" fill="#826046" stroke="none"/>
    <path d="M83 100 L90 115 L80 118 L74 103Z" fill="#cb9e64"/>
    ${!attacking ? `<g transform="rotate(${stride * 2},86,96)"><path d="M86 89 Q103 95 102 113 L91 120 L80 99" fill="url(#coat)"/><ellipse cx="98" cy="117" rx="8" ry="9" fill="url(#skin)"/></g>` : ''}
    <path d="M73 87 Q94 95 109 88 L100 105 L80 99" fill="url(#scarf)"/>
    <path d="M44 81 Q63 91 86 79 L89 91 Q68 104 42 92Z" fill="url(#scarf)"/>
    <path d="M47 88 Q62 95 78 88" fill="none" stroke="#fff0b6" stroke-width="3"/>
    <ellipse cx="35" cy="63" rx="8" ry="11" fill="url(#skin)"/>
    <ellipse cx="94" cy="63" rx="7" ry="10" fill="url(#skin)"/>
    <path d="M34 43 Q38 24 65 25 Q94 25 96 48 L93 69 Q90 87 65 89 Q40 85 36 69Z" fill="url(#skin)"/>
    <path d="M35 55 L32 40 Q39 21 66 25 Q97 23 97 48 L89 57 L86 39 Q75 48 65 42 Q55 53 45 45 L40 59Z" fill="#755037"/>
    <path d="M43 33 Q58 27 71 30" fill="none" stroke="#a37549" stroke-width="4"/>
    <ellipse cx="54" cy="62" rx="5" ry="7" fill="#3c354b" stroke="none"/>
    <ellipse cx="79" cy="62" rx="5" ry="7" fill="#3c354b" stroke="none"/>
    <circle cx="55" cy="59" r="1.8" fill="#fff" stroke="none"/><circle cx="80" cy="59" r="1.8" fill="#fff" stroke="none"/>
    <path d="M49 51 L58 50 M75 50 L83 52" stroke="#765039" stroke-linecap="round"/>
    <ellipse cx="45" cy="72" rx="6" ry="3" fill="#ee9c90" stroke="none"/>
    <ellipse cx="87" cy="72" rx="6" ry="3" fill="#ee9c90" stroke="none"/>
    <path d="M61 76 Q68 ${attacking ? 86 : 82} 76 74" fill="${attacking ? '#8b4b55' : 'none'}" stroke="#a96957" stroke-width="2" stroke-linecap="round"/>
    <path d="M35 32 Q40 12 70 7 Q80 6 86 15 L94 35Z" fill="url(#hat)"/>
    <path d="M36 29 Q65 21 94 32 L95 39 Q65 31 35 39Z" fill="#ecc078"/>
    <path d="M23 39 Q29 31 62 32 Q96 30 106 40 Q109 48 64 48 Q22 48 23 39Z" fill="url(#hat)"/>
    <path d="M32 38 Q60 34 95 39" fill="none" stroke="#c2a5ed" stroke-width="3"/>
    <path d="M79 13 L82 19 L89 20 L84 25 L85 32 L79 29 L73 32 L74 25 L69 20 L76 19Z" fill="#ffe5a0" stroke="#b4855d" stroke-width="1"/>
  </g></svg>`;
}

export function monsterSvg(kind: 'blob' | 'hopper' | 'moth' = 'blob') {
  if (kind === 'hopper') return `<svg xmlns="http://www.w3.org/2000/svg" width="112" height="100" viewBox="0 0 112 100">
  <defs><radialGradient id="skin" cx=".35" cy=".2" r=".9"><stop stop-color="#def6a2"/><stop offset="1" stop-color="#79b466"/></radialGradient></defs>
  <g stroke="#547c53" stroke-width="2.5" stroke-linejoin="round">
  <ellipse cx="22" cy="79" rx="19" ry="12" fill="#6ba66a"/><ellipse cx="91" cy="79" rx="18" ry="12" fill="#6ba66a"/>
  <path d="M17 63 Q12 34 35 27 Q56 18 80 28 Q104 36 96 65 L87 84 Q56 98 25 84Z" fill="url(#skin)"/>
  <ellipse cx="32" cy="30" rx="17" ry="21" fill="url(#skin)"/><ellipse cx="79" cy="30" rx="17" ry="21" fill="url(#skin)"/>
  <ellipse cx="33" cy="29" rx="10" ry="14" fill="#fffbed"/><ellipse cx="78" cy="29" rx="10" ry="14" fill="#fffbed"/>
  <ellipse cx="35" cy="30" rx="4" ry="8" fill="#415f48" stroke="none"/><ellipse cx="76" cy="30" rx="4" ry="8" fill="#415f48" stroke="none"/>
  <circle cx="36" cy="26" r="2" fill="white" stroke="none"/><circle cx="77" cy="26" r="2" fill="white" stroke="none"/>
  <ellipse cx="56" cy="72" rx="23" ry="14" fill="#d9e8a3" stroke="none"/>
  <path d="M29 56 Q56 72 84 54" fill="none" stroke-linecap="round"/><circle cx="25" cy="56" r="6" fill="#e0b0a1" stroke="none"/><circle cx="88" cy="55" r="6" fill="#e0b0a1" stroke="none"/>
  <path d="M24 78 L17 90 L31 91 M86 78 L95 90 L81 91" fill="#96c47e"/>
  </g></svg>`;
  if (kind === 'moth') return `<svg xmlns="http://www.w3.org/2000/svg" width="112" height="100" viewBox="0 0 112 100">
  <defs><radialGradient id="wing"><stop stop-color="#d8e2ff"/><stop offset="1" stop-color="#9d8bdf"/></radialGradient></defs>
  <g stroke="#6b609f" stroke-width="2.5" stroke-linejoin="round">
  <path d="M49 49 Q12 2 4 25 Q-1 48 32 59 Q5 62 13 83 Q32 103 51 71Z" fill="url(#wing)"/>
  <path d="M63 49 Q100 2 108 25 Q114 48 81 59 Q107 62 99 83 Q80 103 61 71Z" fill="url(#wing)"/>
  <circle cx="24" cy="37" r="10" fill="#ffe5a0"/><circle cx="88" cy="37" r="10" fill="#ffe5a0"/>
  <circle cx="29" cy="76" r="6" fill="#bff7e4"/><circle cx="83" cy="76" r="6" fill="#bff7e4"/>
  <ellipse cx="56" cy="62" rx="15" ry="27" fill="#8f86c5"/>
  <ellipse cx="56" cy="39" rx="21" ry="22" fill="#dfd5f3"/>
  <path d="M46 20 Q36 5 31 12 M66 20 Q76 5 81 12" fill="none" stroke-linecap="round"/>
  <ellipse cx="49" cy="39" rx="4" ry="7" fill="#5b527d" stroke="none"/><ellipse cx="63" cy="39" rx="4" ry="7" fill="#5b527d" stroke="none"/>
  <path d="M51 51 Q56 56 62 50" fill="none" stroke-linecap="round"/>
  <path d="M48 62 L64 62 M48 73 L64 73" fill="none" stroke="#c6bddf" stroke-width="4"/>
  </g></svg>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="112" height="100" viewBox="0 0 112 100">
  <defs><radialGradient id="fur" cx=".35" cy=".25" r=".8"><stop stop-color="#ffd4e9"/><stop offset="1" stop-color="#c77cba"/></radialGradient></defs>
  <g stroke="#8c5287" stroke-width="2.5" stroke-linejoin="round">
  <path d="M19 48 Q5 19 23 8 L40 31 M74 32 Q93 5 102 16 L94 52" fill="#dba2d2"/>
  <path d="M22 35 L22 18 L31 33 M84 34 L95 20 L92 40" fill="#f7c4d9" stroke="none"/>
  <path d="M12 61 Q10 29 56 27 Q102 27 102 64 Q105 92 58 93 Q13 94 12 61Z" fill="url(#fur)"/>
  <path d="M27 89 Q16 96 29 97 L41 95 M74 94 L86 97 Q101 96 88 89" fill="#ac72a9"/>
  <path d="M43 35 L50 28 L56 35 L62 28 L68 36" fill="#edb7db" stroke="#edb7db"/>
  <ellipse cx="37" cy="57" rx="12" ry="15" fill="#fff9f3"/><ellipse cx="75" cy="57" rx="12" ry="15" fill="#fff9f3"/>
  <ellipse cx="41" cy="58" rx="5" ry="8" fill="#563854" stroke="none"/><ellipse cx="71" cy="58" rx="5" ry="8" fill="#563854" stroke="none"/>
  <circle cx="43" cy="54" r="2" fill="white" stroke="none"/><circle cx="73" cy="54" r="2" fill="white" stroke="none"/>
  <ellipse cx="24" cy="73" rx="7" ry="3" fill="#e58fba" stroke="none"/><ellipse cx="87" cy="73" rx="7" ry="3" fill="#e58fba" stroke="none"/>
  <path d="M46 76 Q56 85 66 76" fill="none" stroke-linecap="round"/><path d="M52 80 L55 85 L58 81" fill="#fff9f3" stroke-width="1"/>
  </g></svg>`;
}
