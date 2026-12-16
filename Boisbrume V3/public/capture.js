import {MathUtils,Vector4,Quaternion,Euler} from 'three';

const {smoothstep:s,lerp}=MathUtils;
// Centre the statue on the tablet without a forward move at the end.
const footprint=.92, heightScale=.86*.70, top=2.23*heightScale;
export const pedestal={footprint,heightScale,top,x:-.305,y:top-.69,z:.414};
export const defaultCapture='embrace';

// All joints share a single clock. The two cuffs can close a little apart
// in time, but neither starts to lift before both hands reach the ribs.
export function createCapture(style=defaultCapture){
  const spiral=style==='spiral',wings=style==='wings';
  const hood=new Vector4(),cloth=new Vector4(),rotation=new Quaternion(),euler=new Euler();
  const start=2.84,embraced=3.51,caught=4.24,rest=5.04;
  const lapels=new Vector4();
  const hands=[new Vector4(),new Vector4()],pose=new Vector4();
  function update(t,groundX=.29,width=1.23){
    const emerge=s(t,1.59,2.39),bow=s(t,2.15,2.90);
    const lift=s(t,start,3.68),hold=s(t,3.53,4.22);
    const stand=s(t,3.96,4.96);
    // The hood tips up to receive the occiput. It settles only once
    // the skull is behind the two front edges.
    const admit=s(t,3.31,3.97);
    const seated=s(t,3.54,caught);
    const pitch=.19*emerge+.78*bow-.48*lift-.36*admit+.15*hold-.28*stand;
    const open=s(t,2.45,3.51);
    const l=open*(1-s(t,4.11,4.78)),r=open*(1-s(t,4.20,4.90));
    lapels.set(l,r,seated,admit);
    const x=lerp(groundX,0,s(t,3.72,4.81));
    const y=-1.05+3.05*emerge-.93*bow+.64*lift+.12*hold+1.326*stand+pedestal.y*s(t,3.88,5.04)+.24*admit*(1-stand)+.178*s(t,3.34,3.84)*(1-s(t,3.98,4.42));
    const z=1.57-1.84*bow+.315*lift-.23*hold+.13*admit*(1-seated);
    const face=spiral?-.46*(1-s(t,1.91,2.78)):0;
    hood.set(x,y,z,face);
    rotation.setFromEuler(euler.set(-pitch,-face,0,'YXZ'));
    const nest=s(t,3.55,4.27);
    // Open the palms outwards, then come in under the armpits.
    for(let i=0;i<2;i++){
      const d=i?1:-1,delay=i?.052:0;
      const open=s(t,1.73+delay,2.32+delay);
      const reach=s(t,2.20+delay,2.79+delay);
      const touch=s(t,2.54+delay,2.81+delay);
      const close=s(t,2.91+delay,3.64+delay);
      const lock=s(t,3.54+delay,4.04+delay);
      const hx=.48+.67*open-.25*reach-.42*touch-.53*close-.14*lock;
      const hy=y-.63+.36*open-.65*reach+.10*lift+.27*close+.12*d*close-.067*lock*(1-d)*.5;
      const hz=z-.24-.37*open+.33*reach-.48*lift-.08*close+.038*d*close+.16*lock-.071*lock;
      hands[i].set(x+d*hx/width,hy,hz,close);
    }
    const settle=s(t,3.96,5.02);
    pose.set(bow,lift,nest,settle);
    const bloom=s(t,wings?3.32:3.61,4.94);
    const fold=(wings?1.04:1.17)*(1-s(t,4.20,5.27));
    cloth.set(1-stand,pitch,fold,bloom);
  }
  update(0);
  return {hood,cloth,lapels,rotation,spiral,wings,start,embraced,caught,rest,hands,pose,update};
}
