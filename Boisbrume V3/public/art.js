import { roles } from './catalog.js';
import { getLook } from './appearance.js';
export { roles };

const paths = {
  play:'M5 2h3v2h3v2h3v2h3v2h3v4h-3v2h-3v2h-3v2H8v2H5z',
  users:'M7 3h6v2h2v6h-2v2H7v-2H5V5h2zm10 2h3v2h2v5h-2v2h-3zm0 11h4v2h2v3h-4v-3h-2zM5 15h10v2h2v5H2v-5h3z',
  key:'M12 2h8v2h2v8h-2v2h-8v2h-2v3H7v3H2v-6h2v-2h2v-2h2v-2h2V4h2zm3 3v4h4V5z',
  book:'M1 3h8v1h2v1h2V4h2V3h8v17h-8v1h-2v1h-2v-1H9v-1H1zm2 3v12h6v1h2V8H9V6zm12 0v2h-2v11h2v-1h6V6z',
  sound:'M2 9h4V7h2V5h2V3h2v18h-2v-2H8v-2H6v-2H2zm13-1h2v2h1v4h-1v2h-2zm3-4h2v2h2v3h1v6h-1v3h-2v2h-2v-3h2V7h-2z',
  mute:'M2 9h4V7h2V5h2V3h2v18h-2v-2H8v-2H6v-2H2zm13-1h2v2h3V8h2v3h-2v2h2v3h-2v-2h-3v2h-2v-3h2v-2h-2z',
  full:'M2 2h8v3H5v5H2zm12 0h8v8h-3V5h-5zM2 14h3v5h5v3H2zm17 0h3v8h-8v-3h5z',
  exit:'M2 2h10v3H5v14h7v3H2zm13 3h2v2h2v2h2v2h2v2h-2v2h-2v2h-2v2h-2v-5H8v-4h7z',
  stop:'M3 3h18v18H3z',
  close:'M3 3h4v2h2v2h2v2h2V7h2V5h2V3h4v4h-2v2h-2v2h-2v2h2v2h2v2h2v4h-4v-2h-2v-2h-2v-2h-2v2H9v2H7v2H3v-4h2v-2h2v-2h2v-2H7V9H5V7H3z',
  pen:'M16 2h3v2h2v3h-2v2l-5-5zm-4 4 5 5-10 10H2v-5z',
  copy:'M2 2h15v3H5v12H2zm6 6h14v14H8zm3 3v8h8v-8z',
  chat:'M2 3h20v15H10v2H8v2H5v-4H2zm3 5v2h14V8zm0 4v2h9v-2z',
  send:'M2 2l21 10L2 22l2-8 10-2-10-2z',
  crown:'M1 6h3v3h3v2h2V7h2V4h2v3h2v4h2V9h3V6h3l-3 11H4zm3 13h16v2H4z',
  moon:'M8 2h6v2h-3v3H9v6h2v2h2v2h7v-2h2v3h-2v2h-3v2H8v-2H5v-2H3v-3H2V8h2V5h2V4h2zm10 2h2v2h2v2h-2v2h-2V8h-2V6h2z',
  seer:'M1 10h2V8h2V6h3V4h8v2h3v2h2v2h2v4h-2v2h-2v2h-3v2H8v-2H5v-2H3v-2H1zm4 0v4h2v2h3v2h4v-2h3v-2h2v-4h-2V8h-3V6h-4v2H7v2zm4-1h6v6H9z',
  witch:'M8 1h8v3h-1v4h3v2h2v2h2v7h-2v2h-2v2H6v-2H4v-2H2v-7h2v-2h2V8h3V4H8zm3 4v5H8v2H6v2h5v-1h7v-1h-2v-2h-3V5zM6 16v3h3v-3z',
  hunter:'M2 2h6v2h5v2h3v2h2v3h2v5h2v6h-4v-2h1v-4h-2v-4h-2V9h-3V7H8V5H4v1H2zm0 15h3v-3h3v-3h3V8h2v5h-2v3H8v3H7v3H2z',
  villager:'M1 11h2V9h2V7h2V5h2V3h6v2h2v2h2v2h2v2h2v2h-3v9h-6v-7h-4v7H4v-9H1z',
  dog:'M2 8h4V5h3V3h6v2h3v3h4v5h-3v7h-4v-5H9v5H5v-7H2zm7-2v5h2v2h2v-2h2V6z',
  wild:'M5 2h3v3H5zm11 0h3v3h-3zM2 7h3v4H2zm17 0h3v4h-3zM9 8h6v2h2v2h2v4h-2v3H7v-3H5v-4h2v-2h2z',
  cupid:'M3 3h5v2h2v2h4V5h2V3h5v2h2v6h-2v2h-2v2h-2v2h-2v2h-2v2h-2v-2H9v-2H7v-2H5v-2H3v-2H1V5h2z',
  guard:'M12 1h2v2h7v11h-2v4h-3v3h-4v2H9v-2H6v-3H3v-4H1V3h8V1zm0 5H5v8h2v3h3v2h2V6z',
  medium:'M8 2h8v2h3v3h2v12h-3v-2h-3v2h-3v-2H9v2H6v-2H3V7h2V4h3zm0 7v3h2V9zm6 0v3h2V9z',
  dictator:'M2 18h20v4H2zM4 5h3v4h3V4h4v5h3V5h3v13H4z',
  girl:'M4 5h16v3h2v8h-2v3H4v-3H2V8h2zm4 4v6h2V9zm6 0v6h2V9z',
  red:'M8 2h8v2h3v3h2v14H3V7h2V4h3zm1 7v7h6V9z',
  detective:'M4 2h16v3h-2v2H6V5H4zM7 9h10v2h3v8h-3v-4H7v4H4v-8h3zm3 2v3h2v-3z',
  raven:'M2 7h8V4h7v3h5v2h-3v3h-3v4h-4v4H8v-4H4v-4H2z',
  pirate:'M3 3h18v3H3zM6 7h12v2h3v10h-3v3H6v-3H3V9h3zm2 5v3h3v-3zm6 0v3h3v-3z',
  priest:'M10 2h4v6h6v4h-6v10h-4V12H4V8h6z',
  reaper:'M17 2h3v3h2v3h-2v2h-2V7h-2v2h-2v13h-4V10L5 22H2l8-16h4V4h3z',
  bear:'M3 3h5v3h8V3h5v6h-2v12H5V9H3zm5 8v3h2v-3zm6 0v3h2v-3zm-4 6v2h4v-2z',
  jester:'M1 3h4v4h3V3h4v4h3V3h4v4h3V3h2v11h-3v5h-3v3H6v-3H3v-5H1zm7 8v3h2v-3zm6 0v3h2v-3z',
  angel:'M10 3h4v3h5v2h3v7h-3v-2h-3v8H8v-8H5v2H2V8h3V6h5z',
  survivor:'M9 2h6v2h3v3h2v4h2v3h-4v2h-2v5H8v-5H6v-2H2v-3h2V7h2V4h3z',
  assassin:'M17 2h5v5l-9 9-3-3zM7 15l2 2-4 5H2v-3z',
  pyro:'M12 1h3v5h3v4h2v3h2v5h-2v3H5v-3H3v-5h2V9h2v4h2V6h2V3h1zm-1 12v3H9v3h6v-3h-2v-3z',
  vampire:'M2 5h4v2h3v2h6V7h3V5h4v11h-3v-3h-3v6h-3v3h-2v-3H8v-6H5v3H2z',
  slayer:'M10 1h4v7h7v4h-7v10h-4V12H3V8h7z'
};
export function icon(name){
  if(['wolf','black','big','white'].includes(name))return '<img class="icon" src="/wolf.svg" alt="">';
  return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="'+(paths[name]||paths.book)+'"/></svg>';
}
export function face(seat,appearance){
  const index=Math.max(0,Math.trunc(Number(seat)||0))%20;
  const {skin,hair,coat,style,accessory,scarf}=getLook(seat,appearance);
  const rect=(x,y,w,h,fill)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
  const outline='#241e24';
  const shadow='#8d6556';
  const trim=index%3===0?'#e9bb6b':'#c7b688';
  const hairShape=[
    // Cropped bangs, swept fringe, high lock, side part, tied back and curls.
    `${rect(5,3,14,3,hair)}${rect(4,5,4,6,hair)}${rect(16,5,4,6,hair)}${rect(6,7,3,3,hair)}${rect(9,7,3,2,hair)}${rect(12,8,3,2,hair)}${rect(15,7,3,3,hair)}`,
    `${rect(5,3,14,3,hair)}${rect(4,5,3,7,hair)}${rect(17,5,3,5,hair)}${rect(6,6,9,3,hair)}${rect(6,8,4,3,hair)}${rect(10,7,3,3,hair)}`,
    `${rect(5,3,14,3,hair)}${rect(4,5,3,6,hair)}${rect(17,5,3,6,hair)}${rect(6,7,8,3,hair)}${rect(16,2,2,3,hair)}`,
    `${rect(5,3,14,3,hair)}${rect(4,5,3,7,hair)}${rect(17,5,3,9,hair)}${rect(10,6,8,3,hair)}${rect(8,7,3,2,hair)}`,
    `${rect(5,3,14,3,hair)}${rect(4,5,4,10,hair)}${rect(16,5,4,7,hair)}${rect(5,7,6,2,hair)}${rect(19,10,2,5,hair)}`,
    `${rect(5,4,14,3,hair)}${rect(4,6,3,5,hair)}${rect(17,6,3,5,hair)}${rect(5,2,4,3,hair)}${rect(10,2,4,3,hair)}${rect(15,2,4,3,hair)}${rect(7,7,4,2,hair)}`,
    `${rect(5,3,14,3,hair)}${rect(4,5,3,6,hair)}${rect(17,5,3,6,hair)}${rect(6,6,3,4,hair)}${rect(10,7,4,2,hair)}${rect(15,6,3,4,hair)}`
  ][style];
  const hat=accessory===1
    ?`${rect(3,3,18,2,'#46332b')}${rect(6,1,12,3,'#46332b')}${rect(6,3,12,1,trim)}${rect(15,3,2,1,'#f8e8be')}`
    :accessory===2
      ?`${rect(4,4,16,2,'#49332a')}${rect(8,2,9,2,'#49332a')}${rect(16,3,2,2,trim)}`
      :accessory===3
        ?`${rect(4,4,16,2,'#d1c09d')}${rect(5,3,14,1,'#f4e5c0')}`
        :'';
  // The neckline, belt and accessory colors follow characters.js. All twenty
  // seats keep their existing coat, skin and hair palette from world.js.
  return `<svg class="face" viewBox="0 0 24 24" shape-rendering="crispEdges" aria-hidden="true">
    ${rect(0,0,24,24,'#19313b')}
    ${rect(0,17,24,7,outline)}
    ${rect(2,18,20,6,coat)}${rect(2,18,4,6,'#30434a')}
    ${rect(6,17,12,2,scarf)}${rect(8,19,8,5,coat)}
    ${rect(10,18,4,5,'#f1d8aa')}${rect(11,21,2,2,trim)}
    ${rect(3,5,18,12,hair)}${rect(5,6,14,10,skin)}
    ${rect(5,15,2,2,shadow)}${rect(17,15,2,2,shadow)}${rect(7,16,10,2,skin)}
    ${hairShape}
    ${rect(7,9,4,1,hair)}${rect(14,9,4,1,hair)}
    ${rect(7,10,4,3,'#f9edd9')}${rect(14,10,4,3,'#f9edd9')}
    ${rect(9,10,2,3,outline)}${rect(14,10,2,3,outline)}
    ${rect(9,10,1,1,'#ffffff')}${rect(15,10,1,1,'#ffffff')}
    ${rect(5,13,2,1,'#c78372')}${rect(17,13,2,1,'#c78372')}
    ${rect(11,13,2,2,shadow)}${rect(10,16,4,1,'#673937')}
    ${hat}
  </svg>`;
}
