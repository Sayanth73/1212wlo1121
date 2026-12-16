import * as THREE from 'three';

const {smoothstep:smooth,lerp:mix}=THREE.MathUtils;
const XAXIS=new THREE.Vector3(1,0,0);
const YAXIS=new THREE.Vector3(0,1,0);
const down=new THREE.Vector3(0,-1,0);
const shoulderOffset=new THREE.Vector3();
const chestOffset=new THREE.Vector3();
const neckOffset=new THREE.Vector3();
const anchor=new THREE.Vector3();
const endpoint=new THREE.Vector3();
const delta=new THREE.Vector3();
const middle=new THREE.Vector3();
const perpendicular=new THREE.Vector3();
const line=new THREE.Vector3();

const armBias=new THREE.Vector3();

function placeSegment(mesh,from,to){
  line.subVectors(to,from);
  mesh.position.copy(from).add(to).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(down,line.normalize());
}

// Two fixed-length segments make the elbow and knee stay attached when the
// pelvis drops. The bend is projected away from the line between the joints.
function solvePair(first,second,from,to,preferred,length){
  delta.subVectors(to,from);
  const span=delta.length();
  if(span<1e-5)return;
  delta.divideScalar(span);
  perpendicular.copy(preferred).addScaledVector(delta,-preferred.dot(delta)).normalize();
  const reach=Math.min(span,length*1.99);
  middle.copy(from).addScaledVector(delta,reach*.5)
    .addScaledVector(perpendicular,Math.sqrt(Math.max(0,length*length-reach*reach*.25)));
  placeSegment(first,from,middle);
  placeSegment(second,middle,to);
}

function softMax(a,b,width){
  const h=Math.max(0,width-Math.abs(a-b));
  return Math.max(a,b)+h*h/(4*width);
}

// Account for the lateral shift of the hips, then solve in the YZ plane.
// -Z is forward. The knee travels in front of the ankle until the heel lifts.
function bendLeg(age,hip,side,{s,thigh,shin,foot}){
  const delay=s===side?0:.052;
  const trail=smooth(age,3.32+delay,3.94+delay);
  const roll=2.57*smooth(age,.952+delay,1.74+delay)-.9*trail;
  const boards=softMax(.705,1.123-.52*smooth(age,.81,1.16),.055);
  const ankleY=boards+softMax(.067,.015+.032*Math.cos(roll)+.22*Math.sin(roll),.02);
  anchor.copy(hip.position);
  anchor.x+=s*.19;
  const drift=smooth(age,1.01+delay,1.69+delay);
  const dx=(side*.19*drift+s*.035*drift-hip.position.x)*.5;
  const radius=Math.sqrt(.334*.334-dx*dx);
  const dy=anchor.y-ankleY,dz=-anchor.z;
  const bend=Math.acos(Math.min(1,Math.hypot(dy,dz)/(2*radius)));
  const planted=Math.atan2(dz,dy)-bend;
  // Once the weight shifts to the arms, the knee comes down first.
  // Let the lower leg trail with a small offset between the two heels.
  const drop=-.41+1.64*smooth(age,1.07+delay*.35,1.55+delay*.35);
  const angle=mix(planted,drop,smooth(age,.97,1.14))-.98*smooth(age,3.07+delay,3.76+delay);
  middle.set(anchor.x+dx,anchor.y-radius*Math.cos(angle),anchor.z+radius*Math.sin(angle));
  const heel=Math.max(ankleY,middle.y-radius*(.67+.20*trail));
  const run=Math.sqrt(Math.max(0,radius*radius-(middle.y-heel)**2));
  endpoint.set(middle.x+dx,heel,middle.z+run);
  placeSegment(thigh,anchor,middle);
  placeSegment(shin,middle,endpoint);
  thigh.scale.y=shin.scale.y=.334/.36;
  foot.position.copy(endpoint);
  foot.rotation.set(-roll,s*.22*drift,0,'YXZ');
}

// All positions are local to the same monument group used by createRemains.
// The head is derived from the thorax every frame, including at impact.
export function createCollapse({hip,ribs,head,limbs,side=1,yaw=0}){
  return function collapse(age){
    const support=smooth(age,.51,.89);
    const buckle=smooth(age,.68,1.11);
    // Yield to gravity. Keep downward velocity until the hands and
    // shoulder meet the boards instead of easing to a stop in mid-air.
    const descent=THREE.MathUtils.clamp((age-.88)/.61,0,1);
    const fall=descent*descent*(1.74-.74*descent);
    const settle=smooth(age,1.49,1.91);
    const contact=age<1.49?0:.024*Math.sin(Math.PI*smooth(age,1.49,1.64));
    // The back uncoils first, then the pelvis and heels follow the pull.
    const lift=smooth(age,2.84,3.68);
    const drag=smooth(age,3.09,3.85);
    const torsoAngle=-.23*buckle-1.49*fall+1.03*lift;
    const spineAngle=-.12*buckle-.92*fall+.65*smooth(age,2.89,3.59);
    const slip=side*(.060*support+.30*fall);

    chestOffset.set(0,.378,0).applyAxisAngle(XAXIS,spineAngle);
    neckOffset.set(0,.758,0).applyAxisAngle(XAXIS,torsoAngle);
    neckOffset.applyAxisAngle(YAXIS,-side*.075*fall);
    const pelvisY=Math.max(.88,1.804-.33*buckle-.57*fall,
      .990-chestOffset.y-neckOffset.y,fall>.999?.910:0);
    hip.position.set(slip,pelvisY+.50*drag,.28*fall+.025*buckle-.32*drag);
    hip.rotation.set(-.31*fall,-side*.10*fall,side*.105*support,'YXZ');

    ribs.position.copy(hip.position).add(chestOffset);
    ribs.position.x+=side*.025*fall;
    ribs.position.y+=contact;
    ribs.rotation.set(torsoAngle,-side*.075*fall,-side*.065*fall,'YXZ');
    head.position.copy(ribs.position).add(neckOffset);
    head.rotation.set(torsoAngle*.70+1.02*settle-.91*lift-.25*Math.sin(Math.PI*lift),
      yaw*(1-fall)-side*.66*fall+side*.50*lift,side*(.08*support+.40*settle),'YXZ');
    head.scale.setScalar(.89);

    for(const limb of limbs){
      const {s,arm,upper,lower}=limb;
      const weaker=s===side;
      bendLeg(age,hip,side,limb);

      shoulderOffset.set(s*.397,.226,0).applyEuler(ribs.rotation);
      anchor.copy(ribs.position).add(shoulderOffset);
      const brace=smooth(age,weaker?.73:.86,weaker?1.29:1.43);
      const reachX=weaker?.66:.38,handY=weaker?.775:.83,handZ=weaker?-1.01:-.55;
      endpoint.set(hip.position.x+s*mix(.49,reachX,brace),mix(1.645,handY,brace),
        mix(-.09-.34*Math.sin(arm||0),handZ,brace));
      const slack=smooth(age,weaker?2.88:2.96,weaker?3.68:3.75);
      endpoint.x=mix(endpoint.x,hip.position.x+s*.37,slack);
      endpoint.y=mix(Math.max(handY,endpoint.y),Math.max(.82,anchor.y-.74),slack);
      endpoint.z=mix(endpoint.z,anchor.z-.17,slack);
      endpoint.y=Math.max(handY,endpoint.y);
      endpoint.sub(anchor).clampLength(0,.75).add(anchor);
      const braceOut=smooth(age,1.13,1.47);
      armBias.set(s*mix(weaker?.11:.02,.45,braceOut),mix(.50,.15,braceOut),.55);
      solvePair(upper,lower,anchor,endpoint,armBias,.39);
    }
  };
}
