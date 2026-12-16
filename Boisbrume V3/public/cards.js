import {roles} from './catalog.js';

const r=(x,y,w,h,fill,more='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${more}/>`;
const p=(d,fill,more='')=>`<path d="${d}" fill="${fill}" ${more}/>`;
const c=(x,y,rad,fill,more='')=>`<circle cx="${x}" cy="${y}" r="${rad}" fill="${fill}" ${more}/>`;
const line=(d,color,width=5)=>p(d,'none',`stroke="${color}" stroke-width="${width}" stroke-linecap="square" stroke-linejoin="bevel"`);
const heart=color=>p('M160 257 105 207 94 192 94 171 105 157 124 157 160 183 196 157 215 157 226 171 226 192 215 207Z',color);
const spark=(x,y,k,color)=>p(`M${x} ${y-11*k} ${x+3*k} ${y-3*k} ${x+11*k} ${y} ${x+3*k} ${y+3*k} ${x} ${y+11*k} ${x-3*k} ${y+3*k} ${x-11*k} ${y} ${x-3*k} ${y-3*k}Z`,color);
const wolf=(color,eye='#f1bf5c')=>p('M90 130 118 163 129 115 145 137 175 137 191 115 202 163 230 130 225 197 205 225 185 245 160 259 135 245 115 225 95 197Z',color)+p('M115 190 145 194 132 204 114 203Z M205 190 175 194 188 204 206 203Z',eye)+p('M146 221 174 221 160 239Z','#241e29')+line('M140 245 160 257 180 245','#9a7770',3);
const bottle=(x,y,glass,liquid)=>r(x+17,y,22,20,'#c9b4a4')+r(x+10,y+20,36,9,'#f5dbac')+p(`M${x+11} ${y+29}V${y+42}L${x} ${y+58}V${y+115}H${x+56}V${y+58}L${x+45} ${y+42}V${y+29}Z`,glass)+p(`M${x+4} ${y+78}H${x+52}V${y+110}H${x+4}Z`,liquid)+spark(x+28,y+91,.6,'#fff9db');
const shield=color=>p('M160 107 218 128 211 204 190 238 160 259 130 238 109 204 102 128Z',color)+p('M160 125 199 140 194 198 178 224 160 237Z','#ffffff30');
const hood=color=>p('M160 104 204 130 225 191 211 258 109 258 95 191 116 130Z',color)+p('M159 148 190 168 185 209 160 230 135 209 130 168Z','#d9a98b')+p('M131 167 160 142 189 167 177 174 160 159 143 174Z','#3b3037');
const wing=(color)=>p('M158 209 108 152 86 157 97 187 72 181 87 214 117 226 158 249Z M162 209 212 152 234 157 223 187 248 181 233 214 203 226 162 249Z',color)+line('M157 230 108 181 M163 230 212 181','#f6e9d4',3);
const flame=(color)=>p('M160 103 178 143 191 131 190 168 209 155 215 200 202 233 181 253 139 253 118 233 105 200 111 165 136 182 132 146Z',color)+p('M164 171 177 202 174 224 160 239 146 224 143 202Z','#ffe6a0');
const tree=(color)=>line('M161 243V160 M160 203 119 172 M161 190 204 157',color,10)+p('M111 158 121 131 145 130 151 106 173 106 188 132 214 139 224 162 212 187 191 187 183 202 133 200 116 189Z',color);
const spec={
  villager:['#e1b56a','#397d75',()=>r(104,185,112,75,'#634b46')+p('M90 185 160 137 230 185Z','#9b6e51')+r(149,211,22,49,'#e7b980')+r(115,203,20,20,'#f4d491')+r(186,203,20,20,'#f4d491')+spark(162,164,1,'#ffe8a0')],
  seer:['#bca6fa','#6457af',()=>c(160,189,61,'#6d5eaa')+c(160,189,51,'#b5adf3')+p('M112 206 178 141 210 196 160 239Z','#dae7ff99')+c(158,184,18,'#fff4cc')+spark(220,136,1.4,'#faf2ff')+r(119,252,82,10,'#d7bd9e')],
  witch:['#b7e797','#4b9c8d',()=>bottle(104,132,'#a3d4c2','#70e8a3')+bottle(166,146,'#d1a4a7','#d4788d')+spark(162,130,1,'#fff7b2')],
  hunter:['#dfba8c','#8d5c4b',()=>line('M89 218 211 133','#ad8656',10)+line('M102 133 202 218','#d8c398',8)+line('M83 132 215 220','#f8eed6',3)+p('M211 219 185 211 203 192Z','#e9c982')+r(132,224,58,12,'#5a4037')],
  guard:['#d3cf9a','#597e91',()=>shield('#91afb0')+p('M153 145H167V174H194V188H167V217H153V188H126V174H153Z','#f6e1a8')+spark(219,128,.8,'#fff2bb')],
  cupid:['#f3acb7','#aa6688',()=>heart('#df6683')+line('M81 254 239 148','#ffecb0',7)+p('M229 139 249 137 243 157 228 154Z','#ffecb0')+p('M90 248 69 244 77 268Z','#ffecb0')],
  detective:['#e5c58a','#627f8c',()=>c(152,179,48,'none','stroke="#dfd3b2" stroke-width="13"')+line('M186 213 229 254','#b4a180',16)+p('M125 189 137 165 156 157 179 169 158 200Z','#85bed499')+spark(145,177,.65,'#fff7df')],
  girl:['#e8c19e','#94709d',()=>hood('#97678d')+line('M192 244 218 137','#e8d7ad',5)+c(218,132,8,'#f8deb7')+spark(93,156,.7,'#ffe4b8')],
  medium:['#b7cdeb','#627894',()=>p('M160 120 201 143 215 188 205 243 186 230 170 246 151 231 132 247 113 229 105 192 119 145Z','#b9dbeb')+c(144,176,5,'#456886')+c(177,176,5,'#456886')+p('M145 208 Q160 219 175 208','none','stroke="#698eaa" stroke-width="5"')+spark(221,135,1,'#d7f6ff')],
  raven:['#9cacc7','#5a617e',()=>p('M111 222 99 174 121 159 154 178 194 158 219 169 204 198 185 206 174 226Z','#323b51')+p('M185 181 237 190 191 198Z','#d9b87a')+p('M119 188 166 199 140 213Z','#60718a')+c(181,181,5,'#eac584')+line('M91 242 231 242','#d6bb91',8)],
  bear:['#dfbd87','#8e674b',()=>c(116,158,19,'#6f4b3c')+c(204,158,19,'#6f4b3c')+p('M116 146 204 146 224 187 205 231 160 250 115 231 96 187Z','#8e654e')+c(139,190,7,'#e9cfa5')+c(181,190,7,'#e9cfa5')+p('M145 214 175 214 160 232Z','#2f3035')],
  red:['#ee9e88','#a85052',()=>hood('#b4424d')+r(105,234,110,22,'#8d333b')+spark(219,122,.85,'#ffe3a9')],
  dictator:['#e4c07d','#82666c',()=>p('M94 182 104 235H216L226 182 196 196 185 146 160 182 135 146 124 196Z','#e5bd67')+r(101,237,118,15,'#f3d990')+c(160,212,9,'#b85c57')+spark(185,137,.8,'#ffe4a3')],
  pirate:['#ddc99d','#657a83',()=>p('M79 161 134 143 160 164 186 143 241 161 215 194 105 194Z','#473845')+p('M124 194 196 194 190 240 130 240Z','#d8b69d')+r(131,208,58,12,'#31313d')+c(151,213,6,'#e8d1a6')+line('M128 212 177 212','#e9d6b4',2)],
  priest:['#e6d8a8','#a4968e',()=>p('M147 102H173V157H210V183H173V247H147V183H110V157H147Z','#f0e6c5')+p('M157 116H163V159H198V165H163V233H157V165H122V159H157Z','#d0aa74')+spark(212,128,.9,'#fff4c2')],
  reaper:['#aeb3c7','#555268',()=>p('M115 241 125 169 145 130 174 130 195 169 205 241Z','#393d50')+p('M136 158 160 142 184 158 173 192 147 192Z','#c5c2bb')+line('M207 256 137 126','#bfb8a4',8)+p('M137 126 204 122 244 149 218 130 172 132Z','#e3dfd2')],
  dog:['#d6b690','#735f59',()=>wolf('#8e6c55','#f2dfb6')+p('M95 138 78 180 99 181 120 160Z M225 138 242 180 221 181 200 160Z','#573e3e')],
  wild:['#dfba91','#639273',()=>tree('#507c67')+p('M140 194 180 194 196 250 124 250Z','#d2b180')+c(160,177,17,'#e3b293')],
  wolf:['#d2937b','#8b5355',()=>wolf('#6a3942')+spark(94,119,.65,'#f2c29a')],
  black:['#d49a8c','#543e5e',()=>wolf('#2d303f','#e2716b')+p('M205 111 223 105 214 137Z','#dc6267')],
  big:['#e5a87d','#774e60',()=>`<g transform="translate(160 185) scale(1.24) translate(-160 -185)">${wolf('#4a313b','#f0a76d')}</g>`+p('M93 227 74 256 104 242Z M227 227 246 256 216 242Z','#dcb598')],
  white:['#deeaf0','#7c9cad',()=>wolf('#d8e2e7','#c77766')+c(214,140,17,'#f7f3da')],
  vampire:['#c18e9e','#78455f',()=>p('M160 182 100 149 69 167 92 194 120 186 160 230 200 186 228 194 251 167 220 149Z','#67384f')+hood('#502f42')+p('M148 214 153 228 159 214 165 228 172 214Z','#fff6e6')],
  slayer:['#d7c09a','#715b5c',()=>line('M90 245 223 132','#c19c77',16)+p('M222 130 249 116 235 145Z','#efe1ba')+shield('#6d8591')+p('M146 148H158V174H180V185H158V218H146V185H124V174H146Z','#e3c085')],
  angel:['#ecddb8','#8c9eaa',()=>wing('#eee4cf')+c(160,133,30,'none','stroke="#ffebad" stroke-width="7"')+p('M149 176 171 176 181 241 139 241Z','#f6ead7')+spark(214,164,.6,'#fff9cc')],
  jester:['#d4adca','#895c83',()=>p('M111 174 96 126 137 151 160 116 183 151 224 126 209 174Z','#a55b8a')+p('M126 175 194 175 198 218 160 243 122 218Z','#ead5b5')+p('M130 195 148 195 141 202Z M172 195 190 195 179 202Z','#503d52')+c(119,145,8,'#f2d994')+c(201,145,8,'#f2d994')],
  survivor:['#d9cba0','#8f996e',()=>p('M129 137H191V247H129Z','#bd9a66')+r(139,148,42,70,'#f8d49a')+flame('#e8b85f')+r(121,234,78,14,'#604e42')],
  assassin:['#bea2b2','#654d6b',()=>hood('#35333f')+line('M110 243 220 155','#d9d0c1',9)+p('M215 152 245 137 233 167Z','#e6d9c7')+spark(94,143,.75,'#d9b1be')],
  pyro:['#edae83','#a95853',()=>flame('#d76d4c')+p('M128 249 192 249 198 261 122 261Z','#604743')+spark(221,140,.85,'#ffdb9f')]
};
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');

function illustration(role){
  const [accent,sky,subject]=spec[role];
  const seed=[...role].reduce((n,ch)=>n*31+ch.charCodeAt(0),3)>>>0;
  const stars=Array.from({length:14},(_,i)=>{
    const x=28+((seed+i*173+i*i*29)%263),y=34+((seed>>i%13)+i*41)%131;
    return i%5===0?spark(x,y,.3,'#fce7bc'):r(x,y,2,2,'#e9e1d5');
  }).join('');
  return `<svg class="bb-card-art" viewBox="0 0 320 390" role="img" aria-label="Illustration de ${escape(roles[role][0])}" xmlns="http://www.w3.org/2000/svg">
    ${r(0,0,320,390,'#111e2b')}${r(11,11,298,368,sky,'opacity=".42"')}
    ${c(161,129,78,accent,'opacity=".13"')}${c(160,137,61,accent,'opacity=".12"')}
    ${stars}
    ${p('M12 301 46 278 70 288 93 268 121 279 152 262 183 279 221 264 258 287 309 267V380H12Z','#172634')}
    ${p('M12 334 52 311 78 328 116 304 159 322 203 302 245 330 309 300V380H12Z','#11232c')}
    ${subject()}
    ${r(10,10,300,370,'none',`stroke="${accent}" stroke-width="3" opacity=".8"`)}
    ${r(20,20,280,350,'none',`stroke="#f4ddad" stroke-width="1" opacity=".48"`)}
    ${line('M26 42 26 26 42 26 M278 26 294 26 294 42 M26 347 26 363 42 363 M278 363 294 363 294 347',accent,4)}
    ${spark(160,32,.6,accent)}
    ${r(130,320,60,2,accent,'opacity=".7"')}
  </svg>`;
}

/** Private role card. Call only with a role the viewer is authorised to know. */
export function roleCard(role,{deal=false,mini=false}={}){
  if(!Object.hasOwn(roles,role))return '';
  const [name,description]=roles[role];
  const art=illustration(role);
  if(mini)return `<span class="bb-card-mini" data-role="${role}">${art}</span>`;
  return `<article class="bb-role-card${deal?' bb-card-deal':''}" data-role="${role}" aria-label="${escape(name)}">
    <div class="bb-card-rotor"><div class="bb-card-back" aria-hidden="true"><span class="bb-back-moon">☾</span><span class="bb-back-woods">◆ ◆ ◆</span></div>
    <div class="bb-card-front">${art}<div class="bb-card-caption"><h2>${escape(name)}</h2><p>${escape(description)}</p></div></div></div>
  </article>`;
}
