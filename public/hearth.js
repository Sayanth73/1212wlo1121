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
    color.setHex([0x544d43, 0x706861, 0x8d8171, 0x655b52, 0x444847][i % 5]);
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
      const ox = x + sign * Math.sin(angle) * .55;
      const oz = z + sign * Math.cos(angle) * .55;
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
    const radius = .39 + (i % 7) * .047;
    place(coals, i, Math.sin(angle) * radius, .82 + .031 * (i % 3),
      Math.cos(angle) * radius, .08 + (i % 3) * .025, .04, .08);
    coals.setColorAt(i, color.setHex([0xeb431c, 0xff9134, 0xc72f15, 0xffc255][i % 4]));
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

  // Three connected steps per tongue. Opaque blocks keep the bright cores
  // behind the outer tips regardless of the camera angle.
  const tongues = Array.from({ length: 13 }, (_, i) => {
    const angle = i * 2.3999632;
    const radius = Math.sqrt(i / 12) * .52;
    return {
      x: Math.sin(angle) * radius, z: Math.cos(angle) * radius,
      height: (1.19 - radius * 1.22) * (1 + .16 * Math.sin(i * 4.7)),
      width: .34 - radius * .15, phase: angle
    };
  });
  const fire = new THREE.InstancedMesh(box,
    new THREE.MeshBasicMaterial({ toneMapped: false }), tongues.length * 3);
  fire.frustumCulled = false;
  fire.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const palettes = [
    [0xfff1ab, 0xffcf55, 0xff902e],
    [0xffd75b, 0xffa232, 0xff6321],
    [0xffae37, 0xff761e, 0xee4216]
  ];
  for (let i = 0; i < tongues.length; i++) {
    const palette = palettes[i < 4 ? 0 : i < 9 ? 1 : 2];
    for (let j = 0; j < 3; j++)
      fire.setColorAt(i * 3 + j, color.setHex(palette[j]));
  }
  scene.add(fire);

  const sparks = new THREE.InstancedMesh(box,
    new THREE.MeshBasicMaterial({ toneMapped: false,
      transparent: true, opacity: .82, depthWrite: false }), 12);
  sparks.frustumCulled = false;
  sparks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < sparks.count; i++)
    sparks.setColorAt(i, color.setHex(i % 4 ? 0xffb95c : 0xffe8b3));
  scene.add(sparks);

  const light = new THREE.PointLight(0xffb576, 12.5, 18, 1.7);
  light.position.set(0, 2.1, 0);
  scene.add(light);

  let lastStillHeight;
  function update(t, dark = 0, motion = 1, rain = 0, dread = 0) {
    const time = motion ? t : 0;
    const breath = .65 * Math.sin(time * 3.7) + .35 * Math.sin(time * 8.1);
    const height = (1 - rain * .14 - dread * .12) * (1 + .075 * breath);

    // Keep the face light steady enough to read expressions even in a storm.
    light.intensity = (11 + dark * 48) * (1 - rain * .1) * (1 + .052 * breath);
    glow.material.uniforms.glow.value = (.75 + dark * .48) * height;
    coals.material.color.setRGB(1, .86 + .14 * breath, .76 + .16 * breath);
    sparks.visible = !!motion;
    if (!motion && height === lastStillHeight) return;
    lastStillHeight = motion ? undefined : height;

    const drift = .075 * Math.sin(time * 2.1);
    for (let i = 0; i < tongues.length; i++) {
      const { x, z, phase, width, height: base } = tongues[i];
      const wave = Math.sin(time * (4 + i % 4) + phase);
      const step = base * height * (1 + wave * .14) / 3;
      const lean = drift + .054 * Math.sin(time * 3 + phase);
      for (let j = 0; j < 3; j++) {
        const size = width * (1 - .26 * j);
        place(fire, i * 3 + j, x + j * (lean - x * .15) * .5,
          .88 + (j + .5) * step, z * (1 - .08 * j),
          size, step + .012, size, phase);
      }
    }
    fire.instanceMatrix.needsUpdate = true;
    if (!motion) return;
    for (let i = 0; i < sparks.count; i++) {
      const life = (time * (.35 + i % 4 * .07) + i * .618034) % 1;
      const angle = i * 2.3999632;
      const radius = .21 + life * (.49 + i % 3 * .06);
      const size = .042 * Math.sin(life * Math.PI);
      place(sparks, i, Math.sin(angle) * radius + drift * life * 2,
        1.12 + life * (1.15 + i % 3 * .21) * height,
        Math.cos(angle) * radius, size, size, size);
    }
    sparks.instanceMatrix.needsUpdate = true;
    sparks.material.opacity = .82 * (1 - rain * .52 - dread * .2);
  }
  update(0, 0, 0);
  return { update };
}
