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
  const leather = 0x865337;
  const weave = new THREE.Color(look.scarf).multiplyScalar(.62);
  const cut = look.style % 4;
  for (const y of [1.57,1.69,1.81]) addBody(metal,0,y,-.257,.042,.043,.023);
  for(const sign of [-1,1]){
    // Piped lapels follow the opening of the jacket.
    for(let i=0;i<4;i++){
      const x=sign*(.096+i*.044), y=1.59+i*.082;
      addBody(edge,x,y,-.251-i*.003,.103,.10,.05);
      addBody(bright,x-sign*.033,y,-.28-i*.003,.028,.086,.015);
    }
    addBody(leather,sign*.222,1.45,-.264,.052,.125,.032);
    addBody(metal,sign*.235,1.354,-.245,.14,.021,.014);
    if(cut===0 || (cut===1 && sign===1)){
      addBody(belt,sign*.255,1.59,-.265,.164,.153,.076);
      addBody(leather,sign*.255,1.633,-.302,.176,.074,.035);
      addBody(metal,sign*.255,1.61,-.326,.032,.027,.018);
    } else {
      for(let i=0;i<4;i++){
        const x=sign*(.267+(i%2)*.035);
        addBody(i%2?metal:bright,x,1.557+i*.069,-.258,.042,.054,.029);
      }
    }
    // Pleats on the reverse are visible from the opposing seats.
    addBody(weave,sign*.25,1.71,.301,.105,.61,.045);
    addBody(look.scarf,sign*.21,1.735,.324,.061,.586,.039);
    addBody(metal,sign*.21,1.455,.345,.064,.037,.014);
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
  if(cut===1 || cut===3){
    const side=cut===1?-1:1;
    for(let i=0;i<4;i++){
      addBody(i%2?weave:scarf,side*(.084+i*.032),1.833-i*.066,-.317-i*.004,.106,.086,.056);
    }
    addBody(metal,side*.18,1.61,-.356,.108,.028,.017);
  } else if(cut===2){
    for(const side of [-1,1]){
      addBody(weave,side*.12,1.401,-.267,.054,.14,.035);
      addBody(metal,side*.12,1.337,-.279,.056,.026,.023);
    }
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
    add(scarf,0,-.157,0,.262,.054,.37);
    add(belt,0,-.32,-.004,.252,.083,.355);
    add(leather,sign*.127,-.316,-.049,.029,.108,.139);
    add(metal,sign*.145,-.316,-.049,.023,.042,.053);
    add(edge, 0, -.52, -.015, .27, .095, .37);
    add(metal, 0, -.53, -.205, .19, .047, .024);
    add(liner, 0, -.595, -.02, .23, .073, .35);
    for(const dx of [-.066,0,.066])add(metal,dx,-.423+Math.abs(dx)*.48,-.182,.047,.04,.025);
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

    addFace(new THREE.Color(skin).lerp(new THREE.Color(0xb7514d),.38), sign * .214, -.065, -.275, .046, .026, .011);
  }
  addFace(skinShade, 0, -.035, -.286, .10, .108, .13);
  addFace(new THREE.Color(skin).lerp(new THREE.Color(0xffffff), .18), 0, -.05, -.358, .045, .025, .013);
  const style = look.style;
  const strand=new THREE.Color(hair).multiplyScalar(1.48);
  const sheen=new THREE.Color(hair).lerp(new THREE.Color(0xffc884),.095);
  const shade=new THREE.Color(hair).multiplyScalar(.63);
  const fade=new THREE.Color(hair).lerp(new THREE.Color(skin),.28);
  const capped=look.accessory!==0;
  addFace(hair,0,.325,0,.617,.138,.571);
  addFace(shade,0,.155,.267,.603,.335,.108);
  for(const sign of [-1,1]){
    addFace(style===6?fade:shade,sign*.288,.199,.034,.072,.234,.54);
    addFace(hair,sign*.286,.284,.018,.091,style===6?.09:.159,.54);
  }
  function lock(x,y,w,h,z=-.304,tone=hair){
    addFace(tone,x,y,z,w,h,.097);
    addFace(sheen,x-w*.11,y+h*.19,z-.051,w*.54,.018,.015);
  }
  if(style===0){
    for(let i=-2;i<=2;i++) lock(i*.121,.302+Math.abs(i)*.013,.126,.134-i%2*.02,-.293+Math.abs(i)*.006,i%2?strand:hair);
  } else if(style===1){
    for(let i=0;i<5;i++) lock(-.24+i*.125,.353-i*.029,.145,.139,-.294-i*.009,i%2?hair:strand);
    addFace(hair,.298,.109,-.251,.103,.215,.146);
  } else if(style===2){
    lock(-.211,.32,.174,.132);
    lock(.221,.316,.168,.113);
    lock(-.091,capped?.35:.411,.21,.18,-.31,strand);
    lock(.036,.316,.155,.193,-.352);
    lock(.08,.225,.074,.107,-.361,strand);
    if(!capped)addFace(hair,-.105,.417,-.132,.228,.144,.312);
  } else if(style===3){
    for(const sign of [-1,1]){
      for(let j=0;j<3;j++)lock(sign*(.066+j*.116),.354-j*.044,.118,.13,-.295+j*.006,j===1?strand:hair);
      addFace(hair,sign*.308,.029,.014,.126,.441,.467);
      addFace(strand,sign*.32,.056,-.225,.093,.332,.089);
    }
  } else if(style===4){
    addFace(hair,0,capped?.203:.343,.344,.302,.24,.237);
    addFace(scarf,0,capped?.168:.278,.365,.314,.052,.216);
    for(const sign of [-1,1]){
      lock(sign*.156,.339,.312,.111,-.287);
      addFace(hair,.294*sign,.156,-.177,.089,.299,.199);
      for(let j=0;j<4;j++)addFace(j%2?hair:strand,(.303+j%2*.022)*sign,-.047-j*.085,-.178+j*.015,.113,.099,.157);
      addFace(scarf,.32*sign,-.343,-.13,.116,.046,.151);
    }
  } else if(style===5){
    for(let i=-2;i<=2;i++){
      const y=.338-Math.abs(i)*.031;
      lock(i*.143,y,.161,.159,-.31+i%2*.021,i%2?hair:strand);
      addFace(i%2?strand:hair,i*.137,capped?.328:y+.081,-.038,.17,.152,.364);
    }
    for(const sign of [-1,1])addFace(strand,sign*.314,.169,-.127,.14,.155,.246);
  } else {
    addFace(strand,0,.365,-.238,.422,.117,.17);
    addFace(hair,0,.398,-.106,.387,capped?.051:.128,.34);
    for(const sign of [-1,1])addFace(shade,sign*.293,.226,.022,.076,.072,.553);
  }
  if (look.accessory === 1) {
    addFace(belt, 0, .45, .04, .78, .12, .70);
    addFace(belt, 0, .55, .12, .58, .17, .47);
    addFace(bright, 0, .43, -.375, .76, .06, .17);
    addFace(metal, seed(seat, 9) * .18, .55, -.126, .09, .04, .07);
  } else if (look.accessory === 2) {
    addFace(belt, 0, .42, .04, .69, .105, .65);
    addFace(metal, .18, .462, -.287, .105, .094, .049);
  } else if (look.accessory === 3) {
    addFace(0xb9a783, 0, .39, .02, .70, .085, .59);
    addFace(0xb9a783, -.29, .17, .04, .084, .40, .49);
  }
  for(const sign of [-1,1]){
    addFace(skin,.308*sign,-.032,-.035,.074,.134,.112);
    if(look.accessory===2)addFace(metal,.333*sign,-.101,-.097,.035,.049,.038);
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
      [new THREE.Color(look.scarf).lerp(new THREE.Color(ink),.55),0,-.024,-.011,.053,.029,.005],
      [0xffe7c0,sign*.015,-.023,-.015,.011,.011,.005],
      [0xffffff,-sign*.017,.029,-.011,.028,.029,.011],
    ]),fabric);
    iris.name='pupil';
    eye.add(iris);
    head.add(eye);
    eyes.push(eye);
    const brow=new THREE.Group();
    brow.position.set(sign*.125,.171,-.293);
    brow.add(new THREE.Mesh(buildGeometry([
      [shade,0,0,0,.13,.026+.004*(style%3),.03],
      [hair,sign*.055,-.012,0,.031,.023,.03],
    ]),fabric));
    brow.name='eyebrow';
    head.add(brow);
    brows.push(brow);
  }
  // Wrist, shoulder and eye motion never move the hit target.
  const wrists=[leftArm,rightArm].map((arm,index)=>{
    const wrist=new THREE.Group();
    wrist.position.set(0,-.615,-.02);
    wrist.add(new THREE.Mesh(buildGeometry([
      [skin,0,-.082,0,.21,.177,.289],
      [skin,index?-.071:.071,-.056,-.146,.079,.094,.083],
      [skinShade,0,-.144,-.14,.164,.041,.043],
    ]),fabric));
    wrist.name='hand';
    arm.add(wrist);
    return wrist;
  });
  let opening = 0, spread = .5, gaze = 0, verticalGaze=0, browLift = 0, gesture=0;
  const lids = new THREE.Mesh(buildGeometry([
    ...[-.125,.125].flatMap(x=>[
      [skin,x,.068,-.339,.143,.131,.019],
      [shade,x,.051,-.35,.104,.015,.012],
    ])
  ]), fabric);
  lids.visible = false;
  head.add(lids);

  const arms=[leftArm,rightArm];
  const dominant=seed(seat+style,17)>0?1:0;
  const temperament=(seat*.618034+style*.31)%1;
  const rest=[.043+.127*temperament,-.032+.075*temperament];
  const browAngle=[.036,-.062,.072,-.028,.012,.053,-.081][style];
  return {
    head, shoulders, leftArm, rightArm, legs,
    animate(t, speech, motion = 1, dt = 1/60, lookYaw = 0, lookPitch = 0, reaction = null) {
      const response=motion ? reaction?.intensity ?? 0 : 0;
      const surprise=reaction?.startled ? response : 0;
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
      // Round the lips on a silent intake of breath, yielding to voice.
      weights[0]+=(1-opening)*surprise*.67;
      mouth.scale.x=1+.038*(style%3-1)-response*.24;
      mouth.scale.y=1+surprise*.075;
      mouth.rotation.z=(1-opening)*(.043*(temperament-.5)+response*.068);
      const syllable=motion?Math.min(1,target):0;
      const speakingBeat=Math.max(0,Math.sin(t*2.2+seat*2.73))*.65+.35;
      browLift += (syllable*speakingBeat*.043-browLift)*ease(14);
      // The eyes lead the head (13–15/s), then recenter as it catches up.
      const eyeEase=motion?ease(42):1;
      gaze += ((motion?THREE.MathUtils.clamp(lookYaw,-.95,.95):0)-gaze)*eyeEase;
      verticalGaze += ((motion?THREE.MathUtils.clamp(lookPitch,-.75,.75):0)-verticalGaze)*eyeEase;
      for (const [i,brow] of brows.entries()) {
        const lead=i===dominant;
        brow.position.y=.171+(lead?.006:0)+motion*browLift*(lead?1:.74)
          +surprise*.032+(response-surprise)*(lead?.029:-.012);
        brow.rotation.z=(i===0?-1:1)*(browAngle+syllable*.087-response*.184);
        eyes[i].scale.y=1+surprise*.13-(response-surprise)*.09;
        eyes[i].position.x=(i===0?-.125:.125)+gaze*.028;
        eyes[i].position.y=.067+verticalGaze*.018;
      }
      // Short, staggered gestures leave quiet spaces between spoken phrases.
      const beat=(t*.68+seat*.337)%3.8;
      const gestureTarget=syllable>0.1 && beat<1.25 ? syllable*Math.sin(Math.PI*beat/1.25) : 0;
      gesture += (gestureTarget-gesture)*ease(gestureTarget>gesture?7:5);
      for(let i=0;i<2;i++){
        const lead=i===dominant, side=i===0?-1:1;
        const pulse=t*(lead?1.48:1.24)+seat*.94+i*2.07;
        const accent=gesture*(lead?.42:.19)*(.78+.22*Math.sin(pulse*2+i));
        const lift=motion*(.034*Math.sin(pulse)+accent+response*(lead?.166:.063));
        const arm=arms[i].rotation;
        arm.x+= (rest[lead?0:1]+lift-arm.x)*(motion?ease(lead?11:7):1);
        arm.z=side*(.035+.038*temperament+motion*(gesture*.055+response*.039));
        wrists[i].rotation.z=side*motion*gesture*(.15+.09*Math.sin(pulse*2.6));
      }
      const breath=motion?Math.sin(t*1.65+seat*.79):0;
      torso.scale.y=1+breath*.0038;
      head.position.y=2.39+breath*.009+motion*.014*Math.sin(t*.31+seat);
      head.position.z=surprise*.034;
      head.position.x=(temperament-.5)*.038+motion*.014*Math.sin(t*.25+seat*.56);
    }
  };
}

function seed(seat, multiplier) {
  return (seat * multiplier * .61803398875) % 1 < .5 ? -1 : 1;
}

