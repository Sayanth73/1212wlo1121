// Radial coordinates keep both planting and masonry aligned with the gaps
// between cottages. The first few metres pass straight through the fences.
export const trails = [172, 90, -70, -150, 49].map((degrees, i) => {
  const angle = degrees * Math.PI / 180;
  const sx = Math.sin(angle), sz = Math.cos(angle);
  const bend = r => (i % 2 ? -1 : 1) * 2.4 * Math.sin(Math.max(0, r - 19) * .23);
  function at(r, side = 0) {
    const offset = bend(r) + side;
    return [sx*r + sz*offset, sz*r - sx*offset];
  }
  return {angle, sx, sz, bend, at};
});

export function byTrail(x, z, margin = 1.8) {
  return trails.some(({sx, sz, bend}) => {
    const r = sx*x + sz*z;
    return r > 11 && r < 42 && Math.abs(sz*x - sx*z - bend(r)) < margin;
  });
}

export function paveTrails(put) {
  for (const {at, bend, angle} of trails) {
    // Descending steps clear the sloping lip of the council floor.
    for (let j = 0; j < 4; j++) {
      const [x,z] = at(12.25 + j*.54);
      put('stone', x, .26 - j*.067, z, 2.18 - .08*j, .75 - j*.134, .56, 2, angle);
    }
    for (let j = 0; j < 35; j++) {
      const r = 14.5 + .76*j;
      const yaw = angle + Math.atan(bend(r+.5) - bend(r-.5));
      const width = 2.15 - .028*j + .18*Math.sin(j*2.3);
      const [x,z] = at(r);
      put('stone', x, -.055 + .014*(j%3), z, width, .15, .94, 4+j%3, yaw);
      if (j%3 === 1) continue;
      const [bx,bz] = at(r, (j%2 ? 1 : -1)*width*.49);
      put('stone', bx, .043, bz, .42, .16, .35+.14*(j%3), j%4, yaw+.25);
    }
  }
}

// The remains of a gatehouse and a shorter, collapsed wall. Leave an open
// passage under the stepped arch. Return walls recede into the tree line.
export function buildRuins(put) {
  for (const index of [0, 2]) {
    const {angle, at} = trails[index];
    const radius = index ? 31 : 34;
    function stone(side,y,depth,w,h,d,shade,turn=0) {
      const [x,z] = at(radius, side);
      put('stone', x+Math.sin(angle)*depth, y, z+Math.cos(angle)*depth,
        w,h,d,shade,angle+turn);
    }
    for (const sign of [-1,1]) {
      const courses = sign < 0 ? (index ? 10 : 16) : (index ? 5 : 11);
      for (let j=0; j<courses; j++) {
        const reach = j<6 ? 0 : Math.min(index ? .74 : 1.65,(j-5)*.41);
        const outer = 3.5 - (j>=courses-2 ? .4 : 0);
        const inner = j>=10 ? .65 : 1.64-reach;
        stone(sign*(outer+inner)/2, .24+j*.66, 0, outer-inner, .65, 1.42, (j+index)%4);
        if (j<courses-3) stone(sign*2.98, .24+j*.66, 1.78, 1.04, .65, 2.15, (j+2)%4);
        if (j<6) stone(sign*3.04, .24+j*.66, -.86, 1.13-j*.09, .65, .56, j%4);
      }
      stone(sign*2.61, .23+courses*.66, .06, .87, .63, 1.19, 1);
      for(let j=0;j<9;j++) stone(sign*(2.2+j*.35), .08, -1.6+Math.sin(3*j)*1.09,
        .61,.42+.24*(j%3),.83,j%4,j*.8);
    }
    if (!index) stone(0, 6.84, 0, 1.30, .65, 1.48, 2);
  }
}

// Broken trunks lean out over the verges. Build each limb between its joints
// in the local vertical plane, so adjoining branches share an endpoint.
export function deadTrees(parts, point) {
  trails.forEach(({angle, at},i) => {
    for (const sign of [-1,1]) {
      const [x,z] = at(sign>0 ? 25+i%3 : 29+i%2, sign*2.84);
      const scale = .86 + .13*((i+sign+1)%4);
      function limb(a,b,c,d,width,shade=0) {
        const mid = (a+c)*.5*sign*scale;
        parts.push(point(x+Math.cos(angle)*mid,(b+d)*.5*scale,z-Math.sin(angle)*mid,
          width*scale, (Math.hypot(c-a,d-b)+.09)*scale,width*scale,shade,
          angle,0,Math.atan2((a-c)*sign,d-b)));
      }
      limb(0,-.12,.15,2.2,.69);
      limb(.15,2.2,-.33,3.78,.51);
      limb(-.33,3.78,-.18,5.27,.36);
      limb(-.18,5.27,-.54,6.12,.18,1);
      limb(.1,2.14,1.42,3.55,.31);
      limb(1.42,3.55,1.46,4.78,.19);
      limb(1.42,3.55,2.27,3.86,.15,1);
      limb(-.33,3.78,-1.69,4.34,.23);
      limb(-1.69,4.34,-1.99,5.38,.13);
      limb(-1.69,4.34,-2.55,4.55,.12);
      limb(-.22,4.85,.41,5.62,.15);
      limb(.41,5.62,.4,6.64,.10,1);
      for (const dir of [-1,1]) limb(0,.62,dir*.94,-.11,.29);
    }
  });
}
