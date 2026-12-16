import * as THREE from 'three';

// One shared box and a few instances keep the animated fire inexpensive.
const box = new THREE.BoxGeometry(1, 1, 1);
const matrix = new THREE.Object3D();
const color = new THREE.Color();

function place(mesh, i, x, y, z, w, h, d, yaw = 0, roll = 0) {
  matrix.position.set(x, y, z);
  matrix.scale.set(w, h, d);
  matrix.rotation.set(0, yaw, roll);
  matrix.updateMatrix();
  mesh.setMatrixAt(i, matrix.matrix);
}

export function buildHearth({ scene }) {
  const stones = new THREE.InstancedMesh(box,
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .94 }), 26);
  stones.castShadow = true;
  stones.receiveShadow = true;
  for (let i = 0; i < 26; i++) {
    const outer = i < 18;
    const j = outer ? i : i - 18;
    const n = outer ? 18 : 8;
    const angle = j * Math.PI * 2 / n + (outer ? 0 : .22);
    const radius = outer ? 1.03 + .024 * Math.sin(j * 8.1) : .66;
    const size = outer ? .34 + .045 * Math.sin(j * 5.2) : .27;
    place(stones, i, Math.sin(angle) * radius,
      .78 + (outer ? 0 : -.045) + (j % 3) * .013,
      Math.cos(angle) * radius, size, outer ? .26 : .15,
      outer ? .40 : .29, angle);
    color.setHex([0x736b5d, 0x9c9382, 0xc3b69b, 0x887e72, 0x565c5a][i % 5]);
    stones.setColorAt(i, color);
  }
  scene.add(stones);

  // Each timber has a pale cut end and a small row of glowing coals beneath it.
  const timbers = new THREE.InstancedMesh(box,
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), 18);
  timbers.castShadow = true;
  timbers.receiveShadow = true;
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3 + .16;
    const x = Math.sin(angle) * .26, z = Math.cos(angle) * .26;
    place(timbers, i, x, .84 + (i % 2) * .035, z, .23, .15, 1.10, angle, (i % 2 ? 1 : -1) * .12);
    timbers.setColorAt(i, color.setHex(i % 2 ? 0x493023 : 0x66402b));
    for (let end = 0; end < 2; end++) {
      const sign = end ? 1 : -1;
      const ox = x + sign * Math.sin(angle) * .50;
      const oz = z + sign * Math.cos(angle) * .50;
      const k = 6 + i * 2 + end;
      place(timbers, k, ox, .84 + (i % 2) * .035, oz, .19, .12, .035, angle);
      timbers.setColorAt(k, color.setHex(i % 3 ? 0xc19b66 : 0xdeb87c));
    }
  }
  scene.add(timbers);

  const coals = new THREE.InstancedMesh(box,
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), 28);
  for (let i = 0; i < 28; i++) {
    const angle = i * 2.3999632;
    const radius = .18 + (i % 7) * .068;
    place(coals, i, Math.sin(angle) * radius, .754 + .025 * (i % 3),
      Math.cos(angle) * radius, .08 + (i % 3) * .025, .04, .08);
    coals.setColorAt(i, color.setHex([0xff5d25, 0xffb34c, 0xef4325, 0xffdb8c][i % 4]));
  }
  scene.add(coals);

  const glow = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false,
      uniforms: { glow: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 vUv;uniform float glow;void main(){float r=length(vUv-.5)*2.;float a=pow(max(0.,1.-r),2.)*.32*glow;gl_FragColor=vec4(.98,.31,.065,a);}'
    }));
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = .713;
  glow.renderOrder = 2;
  scene.add(glow);

  // Jagged tongues are stacks of tiny ember-coloured blocks. Their size and
  // position vary out of phase to avoid a synchronized, candle-like pulse.
  const count = 48;
  const fire = new THREE.InstancedMesh(box,
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true,
      opacity: .94, depthWrite: false, side: THREE.DoubleSide,
      toneMapped: false }), count);
  fire.frustumCulled = false;
  for (let i = 0; i < count; i++) {
    const ring = Math.floor(i / 12), k = i % 12;
    const palette = ring === 0 ? [0xff812d, 0xffbe53, 0xff682b] :
      ring === 1 ? [0xffe274, 0xffbd4b, 0xff9134] :
        [0xffec9b, 0xffd460, 0xffa437];
    fire.setColorAt(i, color.setHex(palette[(k + ring) % palette.length]));
  }
  scene.add(fire);

  const sparks = new THREE.InstancedMesh(box,
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false,
      transparent: true, opacity: .82, depthWrite: false }), 22);
  sparks.frustumCulled = false;
  for (let i = 0; i < 22; i++)
    sparks.setColorAt(i, color.setHex(i % 4 ? 0xffb95c : 0xffe8b3));
  scene.add(sparks);

  const light = new THREE.PointLight(0xffad65, 12.5, 18, 1.7);
  light.position.set(0, 1.95, 0);
  scene.add(light);

  function update(t, dark = 0, motion = 1, rain = 0) {
    const time = motion ? t : 0;
    for (let i = 0; i < count; i++) {
      const ring = Math.floor(i / 12), k = i % 12;
      const angle = k * Math.PI / 6 + ring * 1.37;
      const radius = ring === 0 ? .47 : ring === 1 ? .30 : ring === 2 ? .19 : .09;
      const wave = Math.sin(time * (5.4 + k % 3) + i * 2.1);
      const pulse = 1 + motion * wave * .18;
      const x = Math.sin(angle) * radius + motion * Math.sin(time * 2.9 + i) * .026;
      const z = Math.cos(angle) * radius + motion * Math.cos(time * 3.4 + i) * .024;
      const y = .95 + ring * .19 + (k % 3) * .07 + motion * wave * .045;
      const h = (.26 + ring * .035 + (k % 4) * .07) * pulse;
      place(fire, i, x, y, z,
        (.12 + (i % 3) * .026) * pulse, h,
        (.11 + (i % 2) * .023) * pulse,
        angle, motion * Math.sin(time * 2.8 + i) * .11);
    }
    fire.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 22; i++) {
      const life = (time * (.35 + i % 4 * .07) + i * .618034) % 1;
      const angle = i * 2.3999632;
      const radius = .21 + life * (.49 + i % 3 * .06);
      const size = .014 + (1 - life) * .035;
      place(sparks, i, Math.sin(angle) * radius,
        1.12 + life * (1.15 + i % 3 * .21),
        Math.cos(angle) * radius, size, size, size);
    }
    sparks.instanceMatrix.needsUpdate = true;
    sparks.material.opacity = .82 * (1 - rain * .52);
    light.intensity = (10.5 + dark * 48) * (1-rain*.2) *
      (1 + motion * (.08 * Math.sin(time * 8.3) + .035 * Math.sin(time * 19.1)));
    glow.material.uniforms.glow.value = (.75 + dark * .48 + motion * .07 * Math.sin(time * 7.3)) * (1-rain*.18);
  }
  update(0, 0, 0);
  return { update };
}
