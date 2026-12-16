import * as THREE from 'three';

import {byTrail, paveTrails, buildRuins} from './trails.js';

// Garden detail stays outside the playing circle. The six instanced batches
// keep the number of draw calls fixed when the room fills with players.
export function buildGarden({scene, houseAngles = []}) {
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const parts = {stone: [], timber: [], foliage: [], flower: [], metal: [], glow: []};
  const put = (kind, x, y, z, w, h, d, shade = 0, turn = 0) => {
    if (Math.hypot(x, z) < 11.88) return;
    parts[kind].push({x, y, z, w, h, d, shade, turn});
  };
  let seed = 521144;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const nearHouse = (x, z, distance = 3.5) => houseAngles.some(([hx, hz]) => Math.hypot(x - hx, z - hz) < distance);
  const nearPath = (x, z) => houseAngles.some(([hx, hz]) => {
    const hr = Math.hypot(hx, hz), r = Math.hypot(x, z);
    const cross = Math.abs(hx * z - hz * x) / hr;
    return hx*x+hz*z > 0 && cross < 1.05 && r > 11.9 && r < hr - 3.8;
  });

  paveTrails(put);
  buildRuins(put);

  // Nine irregular stone walks meet the timber ring at the edges of the set.
  for (const [hx, hz] of houseAngles) {
    const angle = Math.atan2(hx, hz), radius = Math.hypot(hx, hz);
    for (let r = 12.18, i = 0; r < radius - 3.65; r += .66, i++) {
      const lateral = .13 * Math.sin(i * 1.7 + angle * 4);
      const x = Math.sin(angle) * r + Math.cos(angle) * lateral;
      const z = Math.cos(angle) * r - Math.sin(angle) * lateral;
      put('stone', x, .09 + (i % 3) * .006, z,
        .90 + .12 * Math.sin(i), .13, .55, i % 4, angle);
      if (i % 3 === 0) {
        for (const side of [-1, 1]) {
          const bx = x + Math.cos(angle) * 1.00 * side;
          const bz = z - Math.sin(angle) * 1.00 * side;
          put('foliage', bx, .21, bz, .74, .42, .62, i % 3);
        }
      }
    }
  }

  // Flower beds belong to the perimeter. Their tiny leaves and petals have
  // distinct silhouettes rather than a single solid coloured block.
  for (let i = 0; i < 290; i++) {
    const angle = i * 2.39996323 + random() * .35;
    const radius = 12.45 + random() * 11.8;
    const x = Math.sin(angle) * radius, z = Math.cos(angle) * radius;
    if (nearHouse(x, z, 3.9) || nearPath(x, z) || byTrail(x,z)) continue;
    const broad = .66 + random() * .82;
    put('foliage', x, .065, z, broad, .41, broad * .77, i % 3);
    // Alternate small mushroom colonies, stepped fern fronds and wildflowers.
    // Keep a single dominant flower shade in each patch.
    if (i % 5 === 0) {
      for (let j = -1; j <= 1; j++) {
        const h = j === 0 ? .34 : .18;
        const px = x + j * .32, pz = z + j * .13;
        put('flower', px, .26 + h / 2, pz, .11, h, .11, 1);
        put('flower', px, .29 + h, pz, h + .08, .11, h + .08, 3);
        put('flower', px, .38 + h, pz, h * .78, .09, h * .78, 3);
      }
      continue;
    }
    if (i % 3 === 0) {
      for (let j = 0; j < 4; j++) {
        const a = angle + j * Math.PI / 2;
        for (let k = 0; k < 2; k++) {
          const r = (.14 + k * .25) * broad;
          put('foliage', x + Math.sin(a) * r, .33 + k * .14, z + Math.cos(a) * r,
            .19, .17, .32 * broad, (j % 2) + k, a);
        }
      }
      continue;
    }
    const shade = Math.floor(random() * 6);
    for (let j = 0; j < 3; j++) {
      const ox = (random() - .5) * broad, oz = (random() - .5) * broad;
      const tall = .34 + random() * .32;
      put('foliage', x + ox, .2 + tall * .5, z + oz, .06, tall, .07, (i + j) % 3);
      put('flower', x + ox, .25 + tall, z + oz, .18, .11, .16, shade);
      if ((i + j) % 3 === 0) {
        put('flower', x + ox - .12, .26 + tall, z + oz, .11, .09, .10, shade);
        put('flower', x + ox + .12, .26 + tall, z + oz, .11, .09, .10, shade);
      }
    }
  }

  // Barrels, stacked cut logs and low lamps give the cottage entrances scale.
  for (let i = 0; i < houseAngles.length; i++) {
    const [hx, hz] = houseAngles[i];
    const hr = Math.hypot(hx, hz), ax = hx / hr, az = hz / hr;
    const tx = az, tz = -ax;
    const bx = hx - ax * 3.72 + tx * 2.5;
    const bz = hz - az * 3.72 + tz * 2.5;
    // Polygonal barrel body, dark iron straps and a shallow lid.
    for (let j = 0; j < 8; j++) {
      const angle = j * Math.PI / 4;
      put('timber', bx + Math.sin(angle) * .31, .44,
        bz + Math.cos(angle) * .31, .20, .74, .22, j % 3, angle);
    }
    for (const y of [.20, .69]) {
      for (let j = 0; j < 8; j++) {
        const angle = j * Math.PI / 4;
        put('metal', bx + Math.sin(angle) * .34, y,
          bz + Math.cos(angle) * .34, .24, .055, .24, 0, angle);
      }
    }
    put('timber', bx, .81, bz, .78, .09, .78, 2);

    if (i % 2 === 0) {
      const lx = hx - ax * 3.9 - tx * 2.75, lz = hz - az * 3.9 - tz * 2.75;
      for (let row = 0; row < 2; row++) for (let j = 0; j < 3 - row; j++) {
        const ox = (j - 1 + row * .5) * .48;
        put('timber', lx + tx * ox, .23 + row * .35,
          lz + tz * ox, .43, .35, 1.04, j % 3, Math.atan2(ax, az));
        put('stone', lx + tx * ox - ax * .55, .23 + row * .35,
          lz + tz * ox - az * .55, .36, .30, .35, 3);
      }
    }

    const lampX = hx - ax * 4.9 - tx * 2.25;
    const lampZ = hz - az * 4.9 - tz * 2.25;
    put('stone', lampX, .17, lampZ, .52, .34, .52, 3);
    put('timber', lampX, .92, lampZ, .14, 1.28, .14, 1);
    put('metal', lampX, 1.60, lampZ, .49, .11, .49);
    put('glow', lampX, 1.82, lampZ, .28, .35, .28);
    put('metal', lampX, 2.04, lampZ, .53, .12, .53);
  }

  const palettes = {
    bois: {
      stone: [0x807c6f, 0x77766b, 0x999487, 0x5b5b53, 0x987656, 0xac8963, 0xa8825b],
      timber: [0x754d35, 0x8e603d, 0x9b714e],
      foliage: [0x315a3c, 0x508052, 0x637f4c],
      flower: [0xffe6be, 0xf6f4e1, 0xe4a757, 0xc3665a, 0xadbecb, 0xe0c982],
      metal: [0x3e4041], glow: [0xffc878],
    },
    automne: {
      stone: [0x907967, 0x867164, 0xb4a08a, 0x645348, 0x986544, 0xae7956, 0xb58158],
      timber: [0x805339, 0x956341, 0xad7850],
      foliage: [0x645638, 0x887137, 0x9c7d3b],
      flower: [0xffdb96, 0xefb960, 0xe09152, 0xb85953, 0xb299cf, 0xefc46d],
      metal: [0x3f3d40], glow: [0xffbf75],
    },
    neige: {
      stone: [0xa5b7bb, 0x879ca4, 0xd9e6e7, 0x687e84, 0x879699, 0x99abae, 0x93a4a6],
      timber: [0x6f6861, 0x86766c, 0xa08d7d],
      foliage: [0xa0bfba, 0x729693, 0xc9d9d3],
      flower: [0xecf7f3, 0xd8edf1, 0xbbd4d7, 0xb3d3df, 0xdbe9e4, 0xf5f4e8],
      metal: [0x3e5258], glow: [0xffd6a6],
    },
  };
  const meshes = {};
  const dummy = new THREE.Object3D();
  const lightMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: .40, emissive: 0xf2a74e, emissiveIntensity: .6,
  });
  for (const [kind, list] of Object.entries(parts)) {
    if (!list.length) continue;
    const material = kind === 'glow' ? lightMaterial :
      new THREE.MeshStandardMaterial({color: 0xffffff, roughness: kind === 'metal' ? .62 : .92});
    const mesh = new THREE.InstancedMesh(cube, material, list.length);
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = kind !== 'glow' && kind !== 'flower';
    for (let i = 0; i < list.length; i++) {
      const {x, y, z, w, h, d, turn} = list[i];
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, turn, 0);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    scene.add(mesh);
    meshes[kind] = mesh;
  }
  let currentMap = null;
  const color = new THREE.Color();
  function setMap(map) {
    const next = palettes[map] ? map : 'bois';
    if (next === currentMap) return;
    currentMap = next;
    for (const [kind, mesh] of Object.entries(meshes)) {
      const palette = palettes[next][kind];
      parts[kind].forEach((item, i) => mesh.setColorAt(i, color.setHex(palette[item.shade % palette.length])));
      mesh.instanceColor.needsUpdate = true;
    }
  }
  function update(t, dark, motion) {
    lightMaterial.emissiveIntensity = .40 + dark * 1.55 + motion * dark * Math.sin(t * 5.7) * .045;
  }
  setMap('bois');
  return {setMap, update};
}
