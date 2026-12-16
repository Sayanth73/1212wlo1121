import * as THREE from 'three';
import { getLook, normalizeAppearance } from './appearance.js';

// Every rigid part is one coloured mesh. The tiny voxel details are baked into
// its geometry so a full circle of twenty characters remains inexpensive.
const cube = new THREE.BoxGeometry(1, 1, 1);

function buildGeometry(parts) {
  const positions = [], normals = [], colors = [], indices = [];
  const p = cube.getAttribute('position');
  const n = cube.getAttribute('normal');
  const index = cube.getIndex();
  for (const [color, x, y, z, w, h, d] of parts) {
    const rgb = new THREE.Color(color).toArray();
    const offset = positions.length / 3;
    for (let i = 0; i < p.count; i++) {
      positions.push(x + p.getX(i) * w, y + p.getY(i) * h, z + p.getZ(i) * d);
      normals.push(n.getX(i), n.getY(i), n.getZ(i));
      const light=(p.getY(i)>0?1:.81)*(n.getY(i)<0?.8:1);
      colors.push(rgb[0]*light,rgb[1]*light,rgb[2]*light);
    }
    for (let i = 0; i < index.count; i++) indices.push(offset + index.getX(i));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  // Keep the original blocks for the public elimination effect.
  geometry.userData.voxels=parts;
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

const liner = 0xf1d8aa;
const ink = 0x352b31;

// One silhouette for the entire mouth, including the corners. Each pose uses
// the same seven boxes, so the GPU can blend them without a second smile.
function mouthPose(width, height, lift, cut, teeth, tongue) {
  const top = -.125, bottom = top - height;
  const dark = 0x542630;
  const parts = [[dark, 0, top - height/2, -.276, width*.60, height, .024]];
  for (const side of [-1,1]) {
    parts.push([dark, side*width*.36, top-height/2+lift*.4, -.275, width*.124, height-cut*.65, .023]);
    parts.push([dark, side*width*.46, top-height/2+lift, -.274, width*.084, height-cut, .022]);
  }
  parts.push([0xffe8cf, 0, top-.007-teeth/2, -.29, width*.69, teeth, teeth*.46]);
  parts.push([0xd36263, 0, bottom+.006+tongue/2, -.29, width*.52, tongue, tongue*.5]);
  return buildGeometry(parts);
}

function mouthGeometry() {
  const smile = mouthPose(.194,.022,.025,0,0,0);
  smile.morphAttributes.position = [
    mouthPose(.113,.098,0,.045,.006,.019), // rounded
    mouthPose(.188,.119,.004,.055,.022,.032), // open
    mouthPose(.213,.065,.011,.036,.024,.012) // wide
  ].map(pose => pose.getAttribute('position'));
  smile.computeBoundingSphere();
  return smile;
}

export function buildCharacter({root, seat, colors, appearance}) {
  const look=getLook(seat,appearance);
  const build=look.build??0;
  const shoulderWidth=[1,.84,1.10,1.17][build];
  const waistWidth=[1,.84,1.15,.96][build];
  const chosen=normalizeAppearance(appearance);
  const [coatHex, skinHex, hairHex] = chosen
    ? [look.coat,look.skin,look.hair] : (colors ?? [look.coat,look.skin,look.hair]);
  const coat = new THREE.Color(coatHex).multiplyScalar(1.24);
  const skin = skinHex;
  const hair = hairHex;
  const edge = coat.clone().multiplyScalar(.65);
  const bright = coat.clone().lerp(new THREE.Color(0xffedc0), .19);
  const belt = 0x4e352c;
  const metal = seat % 3 === 0 ? 0xe9bb6b : 0xc7b688;
  const trousers = [0x46352e, 0x3f4947, 0x4e3833, 0x414332][seat % 4];
  const boots = 0x302620;
  const body = [];
  const addBody = (c, x, y, z, w, h, d) => body.push([c, x, y, z, w, h, d]);

  // Boots rest at y=.94. Arrival offsets move each leg from the same origin.
  const fabric = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88,metalness:0});
  const legs=[];
  for (const side of [-1, 1]) {
    const x = side * .18;
    const leg=new THREE.Mesh(buildGeometry([
      [trousers, x, 1.18, .015, .26, .43, .34],
      [boots, x, 1.04, -.085, .3, .20, .47],
      [edge, x, 1.225, -.175, .245, .055, .025],
      [0x776149, x, 1.065, -.329, .24, .055, .045],
    ]),fabric);
    leg.castShadow=leg.receiveShadow=true;
    root.add(leg);
    legs.push(leg);
  }
  // Step the jacket out to the sleeves on broad shoulders. Match the trim
  // and cape to the chest instead of scaling them all to the belt.
  if(shoulderWidth!==waistWidth){
    addBody(coat, 0, 1.455, .012, .72, .38, .43);
    addBody(coat, 0, 1.71, .012, .72, .13, .43);
    addBody(coat, 0, 1.895, .012, .72, .24, .43);
  } else {
    addBody(coat, 0, 1.64, .012, .72, .75, .43);
  }
  addBody(edge, 0, 1.36, -.212, .75, .18, .052);
  addBody(bright, 0, 1.985, -.015, .8, .15, .46);
  // The throat overlaps the coat and the underside of the head, preventing a
  // dark gap when the character breathes or turns in the close-up atelier.
  addBody(skin, 0, 2.095, -.035, .27, .25, .28);
  addBody(liner, 0, 2.035, -.173, .36, .085, .08);
  addBody(look.scarf, -.155, 2.02, -.19, .11, .12, .09);
  addBody(look.scarf, .155, 2.02, -.19, .11, .12, .09);
  addBody(liner, 0, 1.81, -.216, .26, .39, .045);
  addBody(edge, -.255, 1.625, -.221, .055, .64, .045);
  addBody(edge, .255, 1.625, -.221, .055, .64, .045);
  addBody(belt, 0, 1.45, -.227, .75, .105, .06);
  addBody(metal, 0, 1.455, -.27, .155, .135, .035);
  addBody(ink, 0, 1.455, -.294, .073, .07, .016);
  addBody(metal, seed(seat, 31) * .255, 1.65, -.263, .095, .21, .024);
  addBody(0xd5b883, 0, 1.36, -.25, .21, .15, .045);
  for (let y = 1.59; y < 1.92; y += .16) addBody(metal, 0, y, -.267, .045, .042, .015);
  for(const sign of [-1,1]){
    for(let i=0;i<5;i++)addBody(metal,sign*(.302+i%2*.016),1.56+i*.08,-.247,.016,.024,.016);
    for(let i=0;i<4;i++)addBody(bright,sign*(.05+i*.053),1.85+i*.042,-.273,.066,.057,.03);
    addBody(metal,sign*.18,1.34,-.245,.11,.021,.014);
    addBody(metal,sign*.235,1.375,-.245,.022,.065,.014);
  }
  // A folded cape, a brass fastening and hand-stitched cuffs.
  const scarf=look.scarf;
  for(const sign of [-1,1]){
    for(let j=0;j<4;j++){
      const dx=.095+j*.075;
      addBody(scarf,sign*dx,1.92+j*.029,-.295,.09,.124,.12);
      addBody(metal,sign*dx,1.86+j*.029,-.355,.08,.017,.019);
    }
  }
  addBody(metal,0,1.909,-.351,.122,.117,.05);
  addBody(scarf,0,1.909,-.385,.068,.067,.031);
  addBody(scarf,0,1.69,.25,.84,.71,.105);
  addBody(metal,0,1.36,.307,.76,.027,.022);
  const emblem = seat % 4;
  if (emblem === 0) {
    for (const x of [-.12, .12]) addBody(metal, x, 1.81, -.267, .055, .16, .025);
    addBody(metal, 0, 1.83, -.27, .26, .045, .025);
  } else if (emblem === 1) {
    addBody(metal, -.12, 1.84, -.267, .11, .055, .025);
    addBody(metal, -.12, 1.77, -.267, .048, .16, .025);
  } else if (emblem === 2) {
    addBody(metal, .12, 1.84, -.267, .11, .055, .025);
    addBody(metal, .12, 1.77, -.267, .048, .16, .025);
  } else {
    addBody(metal, .15, 1.82, -.267, .13, .055, .025);
  }
  // The upper body turns a little after the head, around the chest rather
  // than around the feet. World interaction volumes stay on the seat root.
  const shoulders=new THREE.Group();
  shoulders.name='shoulders';
  shoulders.position.y=1.72;
  root.add(shoulders);
  if(build) for(const part of body){
    const factor=THREE.MathUtils.lerp(waistWidth,shoulderWidth,THREE.MathUtils.smoothstep(part[2],1.61,1.81));
    part[1]*=factor;
    part[4]*=factor;
  }
  const torso = new THREE.Mesh(buildGeometry(body), fabric);
  torso.position.y=-1.72;
  torso.castShadow = torso.receiveShadow = true;
  shoulders.add(torso);

  function arm(sign) {
    const group = new THREE.Group();
    group.position.set(sign * .49 * shoulderWidth, 1.94-shoulders.position.y, 0);
    group.scale.x=[1,.91,1.09,1.12][build];
    const parts = [];
    const add = (c, x, y, z, w, h, d) => parts.push([c, x, y, z, w, h, d]);
    add(coat, 0, -.24, 0, .245, .64, .35);
    add(bright, 0, -.055, -.02, .285, .19, .385);
    add(edge, 0, -.52, -.015, .27, .095, .37);
    add(metal, 0, -.53, -.205, .19, .047, .024);
    add(liner, 0, -.595, -.02, .23, .073, .35);
    for(const dx of [-.066,0,.066])add(metal,dx,-.423+Math.abs(dx)*.48,-.182,.047,.04,.025);
    add(skin, 0, -.70, -.015, .21, .17, .32);
    add(new THREE.Color(skin).multiplyScalar(.80), sign * .105, -.745, -.15, .037, .07, .04);
    const sleeve = new THREE.Mesh(buildGeometry(parts), fabric);
    sleeve.castShadow = true;
    group.add(sleeve);
    shoulders.add(group);
    return group;
  }
  const leftArm = arm(-1);
  const rightArm = arm(1);

  const head = new THREE.Group();
  head.position.y = 2.39;
  head.scale.set(build===1?.92:build===2?1.08:build===3?.97:1,build===1?1.05:build===2?.94:1,1);
  root.add(head);
  const face = [];
  const addFace = (c, x, y, z, w, h, d) => face.push([c, x, y, z, w, h, d]);
  addFace(skin, 0, .02, 0, .56, .57, .53);
  const skinShade = new THREE.Color(skin).multiplyScalar(.88);
  addFace(skinShade, -.29, .01, .01, .038, .28, .23);
  addFace(skinShade, .29, .01, .01, .038, .28, .23);
  // Layered eyebrows, white sclera, dark irises and two glints make a face
  // readable from the distant camera as well as at close range.
  for (const sign of [-1, 1]) {
    const x = sign * .125;
    addFace(0xf9edd9, x, .067, -.272, .122, .113, .021);
    addFace(hair, x, .125, -.29, .124, .013, .022);

    addFace(0xc78372, sign * .214, -.065, -.275, .046, .026, .011);
  }
  addFace(skinShade, 0, -.035, -.286, .10, .108, .13);
  addFace(new THREE.Color(skin).lerp(new THREE.Color(0xffffff), .18), 0, -.05, -.358, .045, .025, .013);
  // Hair shape rotates between cropped, swept, parted, tied and curled styles.
  const style = look.style;
  const top = style === 5 ? .32 : .295;
  addFace(hair, 0, top + .046, -.002, .63, .16, .58);
  addFace(hair, -.29, .20, .035, .105, style === 4 ? .46 : .30, .56);
  addFace(hair, .29, .20, .035, .105, style === 3 ? .45 : .30, .56);
  addFace(hair, 0, .195, .28, .62, style === 1 || style === 3 ? .40 : .20, .095);
  if (style === 0 || style === 6) {
    for (let i = -2; i <= 2; i++) addFace(hair, i*.113, .28 + .027*Math.abs(i), -.304, .13, .135, .075);
  } else if (style === 1) {
    for (let i = 0; i < 4; i++) addFace(hair, -.235+i*.137, .294-i*.048, -.308, .155, .105, .09);
  } else if (style === 2) {
    addFace(hair, -.148, .29, -.308, .27, .15, .09);
    addFace(hair, .20, .38, -.07, .14, .23, .25);
  } else if (style === 3) {
    addFace(hair, .165, .315, -.305, .29, .10, .10);
    addFace(hair, .31, .13, .17, .18, .26, .18);
  } else if (style === 4) {
    addFace(hair, -.175, .32, -.298, .30, .11, .1);
    addFace(hair, -.29, .02, .16, .15, .37, .18);
  } else if (style === 5) {
    for (let i = -2; i <= 2; i++) addFace(hair, i*.125, .415-(Math.abs(i)*.03), .025, .13, .13, .15);
  }
  if (look.accessory === 1) {
    addFace(belt, 0, .45, .04, .78, .12, .70);
    addFace(belt, 0, .55, .12, .58, .17, .47);
    addFace(bright, 0, .43, -.375, .76, .06, .17);
    addFace(metal, seed(seat, 9) * .18, .55, -.02, .09, .04, .07);
  } else if (look.accessory === 2) {
    addFace(belt, 0, .42, .04, .69, .105, .65);
    addFace(metal, .18, .49, -.13, .14, .09, .18);
  } else if (look.accessory === 3) {
    addFace(0xb9a783, 0, .39, .02, .70, .085, .59);
    addFace(0xb9a783, -.29, .17, .04, .084, .40, .49);
  }
  const strand=new THREE.Color(hair).multiplyScalar(1.62);
  const sheen=new THREE.Color(hair).lerp(new THREE.Color(0xffc884),.066);
  for(let i=0;i<7;i++){
    const u=i/6,x=(u-.5)*.56;
    const fringe=[.04,.075,.01,.09,.03,.06,.045][(i+style)%7];
    addFace(i%2?hair:strand,x,.346-fringe*.52,-.305,.093,.14+fringe,.085);
    if(i%3!==1)addFace(sheen,x,.33-fringe*.4,-.35,.058,.015,.012);
  }
  for(const sign of [-1,1]){
    addFace(hair,.294*sign,.145,-.207,.07,style%2?.30:.21,.18);
    addFace(skin,.308*sign,-.032,-.035,.074,.134,.112);
    if(look.accessory===2)addFace(metal,.333*sign,-.101,-.097,.035,.049,.038);
    if([1,3,4].includes(style)){
      addFace(hair,.282*sign,-.064,.167,.17,.49,.28);
      addFace(strand,.33*sign,-.041,.138,.095,.435,.08);
    }
    if(style===4){
      for(let j=0;j<4;j++)addFace(j%2?hair:strand,.296*sign,-.047-j*.085,-.178+j*.015,.113,.097,.157);
      addFace(scarf,.296*sign,-.363,-.13,.116,.049,.151);
    }
    for(const u of [.178,.205])addFace(skinShade,u*sign,-.032+u*.2,-.277,.012,.012,.011);
  }

  const headMesh = new THREE.Mesh(buildGeometry(face), fabric);
  headMesh.castShadow = headMesh.receiveShadow = true;
  head.add(headMesh);
  const mouth = new THREE.Mesh(mouthGeometry(), fabric);
  mouth.name = 'mouth';
  head.add(mouth);
  const eyes = [];
  const brows = [];
  for (const sign of [-1,1]) {
    const eye=new THREE.Group();
    eye.position.set(sign*.125,.067,-.311);
    const iris=new THREE.Mesh(buildGeometry([
      [ink,0,0,.01,.067,.084,.04],
      [0xffffff,-sign*.017,.029,-.011,.028,.029,.011],
    ]),fabric);
    iris.name='pupil';
    eye.add(iris);
    head.add(eye);
    eyes.push(eye);
    const brow=new THREE.Group();
    brow.position.set(sign*.125,.171,-.293);
    brow.add(new THREE.Mesh(buildGeometry([
      [hair,0,0,0,.13,.028,.03],
      [hair,sign*.055,-.012,0,.031,.023,.03],
    ]),fabric));
    brow.name='eyebrow';
    head.add(brow);
    brows.push(brow);
  }
  // The wrist accents move independently of the broad shoulder motion in
  // world.js, so a voice gesture cannot move the hit target or the seat.
  const wrists=[leftArm,rightArm].map((arm,index)=>{
    const wrist=new THREE.Group();
    wrist.position.set(0,-.67,-.19);
    wrist.add(new THREE.Mesh(buildGeometry([
      [skin,0,-.035,0,.115,.112,.065],
      [skin,(index?.065:-.065),-.04,-.014,.032,.12,.058],
    ]),fabric));
    wrist.name='hand';
    arm.add(wrist);
    return wrist;
  });
  let opening = 0, spread = .5, gaze = 0, verticalGaze=0, browLift = 0, gesture=0;
  const lids = new THREE.Mesh(buildGeometry([
    [skin, -.125, .07, -.318, .126, .13, .02],
    [skin, .125, .07, -.318, .126, .13, .02]
  ]), fabric);
  lids.visible = false;
  head.add(lids);

  return {
    head, shoulders, leftArm, rightArm, legs,
    animate(t, speech, motion = 1, dt = 1/60, lookYaw = 0, lookPitch = 0) {
      const phase = (t + seat * 1.37) % (3.7 + seat % 4 * .32);
      lids.visible = motion > 0 && phase < .14;
      const target = speech?.level ?? 0;
      const ease=rate=>1-Math.exp(-Math.max(0,dt)*rate);
      opening += (target-opening) * ease(target>opening ? 40 : 24);
      if (speech && target>.04) spread += (speech.spread-spread)*ease(26);
      if (!motion || !speech || opening<.008) opening = 0;
      const weights = mouth.morphTargetInfluences;
      weights[0] = opening*Math.max(0,1-2*spread);
      weights[2] = opening*Math.max(0,2*spread-1);
      weights[1] = opening-weights[0]-weights[2];
      const syllable=motion?Math.min(1,target):0;
      const speakingBeat=Math.max(0,Math.sin(t*2.2+seat*2.73))*.65+.35;
      browLift += (syllable*speakingBeat*.043-browLift)*ease(14);
      // The eyes lead the head (13–15/s), then recenter as it catches up.
      const eyeEase=motion?ease(42):1;
      gaze += ((motion?THREE.MathUtils.clamp(lookYaw,-.95,.95):0)-gaze)*eyeEase;
      verticalGaze += ((motion?THREE.MathUtils.clamp(lookPitch,-.75,.75):0)-verticalGaze)*eyeEase;
      for (const [i,brow] of brows.entries()) {
        brow.position.y=.171+browLift*(i===0?1.1:.9);
        brow.rotation.z=motion*(i===0?-1:1)*syllable*.055;
        eyes[i].position.x=(i===0?-.125:.125)+gaze*.028;
        eyes[i].position.y=.067+verticalGaze*.018;
      }
      // Short, staggered gestures leave quiet spaces between spoken phrases.
      const beat=(t*.68+seat*.337)%3.8;
      const gestureTarget=syllable>0.1 && beat<1.25 ? syllable*Math.sin(Math.PI*beat/1.25) : 0;
      gesture += (gestureTarget-gesture)*ease(gestureTarget>gesture?7:5);
      wrists[0].rotation.z=motion*gesture*(.18+.10*Math.sin(t*4.1+seat));
      wrists[1].rotation.z=-motion*gesture*(.15+.10*Math.sin(t*3.7+seat*.73));
      const breath=motion?Math.sin(t*1.65+seat*.79):0;
      torso.scale.y=1+breath*.0038;
      head.position.y=2.39+breath*.009+motion*.014*Math.sin(t*.31+seat);
      head.position.x=motion*.014*Math.sin(t*.25+seat*.56);
    }
  };
}

function seed(seat, multiplier) {
  return (seat * multiplier * .61803398875) % 1 < .5 ? -1 : 1;
}

