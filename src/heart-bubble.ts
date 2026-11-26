// Transparent plastic pouches: the welded outline stays put when the air escapes.
export const HEART_OUTLINE = 'M60 23C44 3 15 2 8 28C0 53 25 75 60 101C95 75 120 53 112 28C105 2 76 3 60 23Z'

const svgImage = (body: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 108">${body}</svg>`)}")`

export const heartSeam = svgImage(`
  <defs><linearGradient id="edge" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fcffff" stop-opacity=".55"/><stop offset=".32" stop-color="#c7cece" stop-opacity=".12"/><stop offset=".65" stop-color="#050606" stop-opacity=".8"/><stop offset="1" stop-color="#edf1ee" stop-opacity=".45"/></linearGradient></defs>
  <path d="${HEART_OUTLINE}" fill="#161819" fill-opacity=".05" stroke="#0a0b0c" stroke-opacity=".38" stroke-width="2.6"/>
  <path d="${HEART_OUTLINE}" fill="none" stroke="url(#edge)" stroke-width="1.7"/>
  <path d="${HEART_OUTLINE}" transform="translate(3.3 2.8) scale(.945)" fill="none" stroke="#b9c4c4" stroke-opacity=".12" stroke-width=".6"/>
`)

export const heartCrease = svgImage(`
  <defs><clipPath id="heart"><path d="${HEART_OUTLINE}"/></clipPath></defs>
  <g clip-path="url(#heart)">
    <path d="${HEART_OUTLINE}" fill="#181a1b" fill-opacity=".12"/>
    <g fill="none" stroke-linecap="round">
      <path d="M17 31 43 48 57 29 60 70 26 63 59 92 77 66 104 48 73 43 87 22M43 48 33 72M73 43 60 70 94 62M43 48 77 66" stroke="#070909" stroke-opacity=".7" stroke-width="2.2"/>
      <path d="M17 30 43 47 57 28M59 29 60 69 26 62 59 91 77 65 104 47M60 69 94 61M43 47 33 71M73 42 87 21" stroke="#f0f5f3" stroke-opacity=".21" stroke-width=".65"/>
      <path d="M23 24Q38 18 51 30M89 18Q105 28 101 40M83 78 65 94" stroke="#eef5f3" stroke-opacity=".28" stroke-width="1"/>
    </g>
  </g>
`)

export const heartPopRing = svgImage(`<path d="${HEART_OUTLINE}" fill="none" stroke="#f7fcf9" stroke-opacity=".65" stroke-width="1"/>`)

const reflections = [
  'M101 24C111 43 97 65 73 85L80 74 85 68 87 58 92 59 94 49 98 42 96 30Z',
  'M102 21C113 38 104 55 92 68L80 82 85 68 87 61 92 57 94 46 99 35 98 24Z',
  'M102 32 108 40 103 51 99 56 96 55 92 65 84 72 87 61 92 53 91 48 96 45 95 38Z',
  'M106 35C109 51 90 72 71 87L79 76 83 72 87 65 92 62 94 53 100 47 99 40Z',
  'M15 29C9 45 20 62 38 77L30 64 26 58 26 50 20 45 22 37 19 29Z',
  'M103 27C110 44 99 60 88 70L82 78 86 67 91 62 93 53 98 48 97 38Z',
]

export const heartDomes = reflections.map((reflection, index) => svgImage(`
  <defs>
    <clipPath id="heart"><path d="${HEART_OUTLINE}"/></clipPath>
    <radialGradient id="skin" cx=".46" cy=".4" r=".68"><stop stop-color="#aeb9bb" stop-opacity=".025"/><stop offset=".62" stop-color="#aeb9bb" stop-opacity=".035"/><stop offset=".84" stop-color="#b7c1c0" stop-opacity=".14"/><stop offset=".94" stop-color="#020405" stop-opacity=".36"/><stop offset="1" stop-color="#d9dfdc" stop-opacity=".2"/></radialGradient>
    <linearGradient id="rim" x1=".1" y1="0" x2=".85" y2="1"><stop stop-color="#fff" stop-opacity=".75"/><stop offset=".28" stop-color="#c4cccb" stop-opacity=".13"/><stop offset=".55" stop-color="#e5eae7" stop-opacity=".32"/><stop offset=".8" stop-color="#eef3ef" stop-opacity=".75"/><stop offset="1" stop-color="#a8b3b1" stop-opacity=".2"/></linearGradient>
    <linearGradient id="shine" x1="0" y1="0" x2=".6" y2="1"><stop stop-color="#fff" stop-opacity=".12"/><stop offset=".36" stop-color="#f6faf5" stop-opacity="${[.58, .9, .8, .38, .68, .5][index]}"/><stop offset=".65" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#e9eee9" stop-opacity=".16"/></linearGradient>
    <filter id="wrinkle" x="-15%" y="-15%" width="130%" height="130%"><feTurbulence type="fractalNoise" baseFrequency=".07 .19" numOctaves="2" seed="${index + 7}" result="noise"/><feDisplacementMap in="SourceGraphic" in2="noise" scale="2.6" xChannelSelector="R" yChannelSelector="G"/></filter>
  </defs>
  <g clip-path="url(#heart)">
    <path d="${HEART_OUTLINE}" fill="url(#skin)"/>
    <path d="${HEART_OUTLINE}" transform="translate(2.4 2) scale(.96)" fill="none" stroke="#050707" stroke-opacity=".32" stroke-width="1.2"/>
    <path d="${HEART_OUTLINE}" transform="translate(1.2 1) scale(.98)" fill="none" stroke="url(#rim)" stroke-width="1.2"/>
    <path d="M13 44C9 25 23 11 39 15 47 16 53 22 57 26M63 25C76 8 99 11 107 28M105 50C96 69 78 85 61 97" fill="none" stroke="#f5faf6" stroke-opacity=".26" stroke-width="1.15" stroke-linecap="round"/>
    <path d="M20 28C23 19 36 17 44 22M12 35 13 45M59 94 63 90" fill="none" stroke="#fff" stroke-opacity=".56" stroke-width=".9" stroke-linecap="round"/>
    <path d="M22 41Q41 29 56 49T97 47M28 58Q55 45 79 66" fill="none" stroke="#b2bfc0" stroke-opacity=".009" stroke-width="7"/>
    <g filter="url(#wrinkle)">
      <path d="${reflection}" fill="url(#shine)"/>
      <path d="M103 35 100 44 101 47 95 54 94 60 87 67 82 75" fill="none" stroke="#fff" stroke-opacity=".56" stroke-width=".75"/>
      <path d="M97 25 99 29 96 32 95 28ZM89 72 86 77 82 79 85 74ZM21 24 25 22 24 27Z" fill="#fff" fill-opacity=".65"/>
    </g>
    <g fill="#fafff8" fill-opacity=".65"><ellipse cx="${37 + index * 2}" cy="${23 + index % 3}" rx=".8" ry="1.3"/><ellipse cx="${74 - index}" cy="80" rx=".7" ry=".9"/></g>
    <path d="M16 48Q19 58 25 62M45 83 57 94" fill="none" stroke="#dce6e1" stroke-opacity=".13" stroke-width=".7"/>
  </g>
`))
