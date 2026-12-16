import * as THREE from 'three';
import {pedestal} from './capture.js';
import {carving} from './carving.js';

export function createAngelStone(){
  const {quad,tube,oval,tri,surface,wing,finish,vertexCount}=carving();
  const {sin,cos,PI,pow}=Math, tau=2*PI, lerp=THREE.MathUtils.lerp;
  const bronze=0x507f80, ridge=0x8db4ab, low=0x203738, shadow=0x112222;
  const gold=0xb79a5b, stone=0xaeac97, lip=0xc6c2aa, edge=0x706f61;
  // Bevelled limestone.
  function course(x,z,levels,cut=.06){
    const rings=levels.map(([y,w,d,color,shade=1])=>{
      const a=w/2,b=d/2,k=Math.min(cut,b*.65,a*.65);
      return [[-a+k,b],[a-k,b],[a,b-k],[a,-b+k],[a-k,-b],[-a+k,-b],[-a,-b+k],[-a,b-k]]
        .map(([dx,dz])=>[x+dx,y,z+dz,color,shade]);
    });
    for(let j=0;j<rings.length;j++)for(let i=0;i<8;i++){
      const k=(i+1)%8,a=rings[j];
      if(j)quad(rings[j-1][i],rings[j-1][k],a[k],a[i]);
      if(!j||j===rings.length-1)tri([x,a[i][1],z,a[i][3]],a[i],a[k]);
    }
  }
  // A full-width cap supports the figure. The name reads from the front.
  course(0,0,[[0,2.62,1.94,edge],[.12,2.62,1.94,stone],[.18,2.54,1.88,lip],[.20,2.52,1.86,stone]]);
  course(0,0,[[.2,2.26,1.38,edge],[.28,2.26,1.38,stone],[.34,2.12,1.29,lip],
    [.38,2.10,1.28,edge],[.53,1.94,1.18,stone],[.60,1.90,1.14,stone],
    [.64,2.00,1.23,edge],[.71,2.00,1.23,lip],[.755,1.88,1.11,stone]]);
  course(0,0,[[.75,1.85,1.10,edge],[.8,1.86,1.11,stone],[1.85,1.86,1.11,stone],
    [1.89,1.94,1.19,edge],[1.96,2.04,1.26,stone],[2.01,2.12,1.34,lip]]);
  course(0,0,[[2,2.08,1.32,edge],[2.05,2.31,1.54,stone],[2.09,2.38,1.61,lip],
    [2.18,2.38,1.61,stone],[2.23,2.31,1.54,lip]],.10);
  course(0,.57,[[.93,1.54,.045,edge],[.97,1.60,.10,lip],[1.68,1.60,.10,lip],[1.72,1.54,.045,stone]],.025);
  for(const y of [1.02,1.63])tube([[-.706,y,.622],[.706,y,.622]],.009,edge,5);
  for(const x of [-.714,.714])for(const y of [1.065,1.585])oval(x,y,.625,.024,.024,.014,gold,7);
  for(const [x,y,z,d] of [[.89,2.17,.807,-1],[-.85,1.86,.566,1],[.7,.71,.617,-1],[-.84,.19,.968,1]]){
    tube([[x,y,z],[x+.045*d,y-.078,z],[x+.029*d,y-.088,z],[x+.084*d,y-.14,z]],[.009,.008,.006,.001],edge,4);
  }
  for(const [x,y,z] of [[.84,2.18,.807],[-.99,2.14,.806],[.7,.71,.618],[-.62,.184,.94],[.21,.19,.945]]){
    for(let i=0;i<18;i++){
      const X=x+.012*i,Y=y-.012*(1+sin(i*4)),depth=.018+.022*(1+sin(i*11));
      const c=i%3?0x435337:0x677451;
      quad([X,Y,z+.01,c],[X+.026,Y+.004,z+.01,c],[X+.024,Y-depth,z+.011,c],[X,Y-depth*.67,z+.013,c]);
    }
  }
  const cx=-.305;
  // A wide train rests on the top slab. Folds converge at the waist,
  // then diverge at the shoulders under the cowl.
  const skirtStart=vertexCount();
  const robe=[
    [.69,.67,.433,cx,.408],[.752,.623,.412,cx,.407],[.837,.526,.372,cx,.412],
    [.959,.433,.324,cx,.415],[1.18,.361,.284,cx,.42],[1.53,.285,.247,cx,.43],
    [1.93,.26,.22,cx,.41],[2.28,.29,.235,cx,.41],[2.68,.335,.167,cx,.334],
    [2.91,.334,.163,cx,.347],[3.03,.205,.14,cx,.34]
  ];
  // Leave the front of the bodice open. The rear half of the skirt
  // is continuous across the spine, even at maximum spread.
  surface(64,robe.length-1,(u,v,i,j)=>{
    const [y,w,d,x,z]=robe[j],a=(2*u-1)*(PI-1.45*THREE.MathUtils.smoothstep(y,1.35,2.6));
    const t=a+PI+.043*sin(2*a+v*6)+.08*cos(a*3+v*3);
    const fold=.6*cos(t*12)+.32*sin(t*7)+.32*cos(t*17), depth=1+fold*(.118+.081*(1-v));
    return [x+w*depth*sin(a),y+(.047+.05*cos(a*5))*(j>0&&j<5?1:0),
      z-d*depth*cos(a),bronze,(.82+.52*fold)*(.65+.35*sin(PI*v)),u,v,0];
  });
  // A single hollow cowl extends down to the waist. Each section runs
  // around the back from one lapel to the other. There is no face panel.
  const hoodStart=vertexCount();
  // height, half width, centre depth, radius in depth, half aperture angle
  const hood=[
    [1.62,.294,.475,.351,.10],[1.91,.342,.49,.37,.26],
    [2.14,.413,.502,.39,.40],[2.39,.445,.514,.395,.315],
    [2.61,.456,.519,.405,.395],[2.79,.418,.532,.405,.395],
    [2.96,.375,.538,.425,.44],[3.18,.343,.544,.417,.406],
    [3.36,.315,.546,.410,.38],[3.47,.272,.548,.368,.29],
    [3.53,.211,.552,.285,.06],[3.584,.128,.566,.196,0],[3.622,0,.592,0,0]
  ];
  surface(72,hood.length-1,(u,v,i,j)=>{
    const [y,w,mid,depth,opening]=hood[j],a=(2*u-1)*(PI-opening);
    const fold=.038*cos(14*a+v*2.6)+.023*sin(23*a-1.4*v);
    const trim=Math.min(i,72-i);
    const edge=trim<2&&j<11;
    const r=1+fold+(edge?.079:trim===2?-.024:0);
    return [cx+w*sin(a)*r,y+.013*sin(7*a)*w,mid-depth*cos(a)*r,
      edge?0x769f91:bronze,(.90+4.7*fold)*(.86+.14*v),u,v,0];
  });
  const foldsStart=vertexCount();
  // Successive catenaries are a continuous sheet, with deep valleys and
  // shallower highlights along the lip of each carved pleat.
  surface(32,42,(u,v)=>{
    const t=u*2-1,fold=cos(tau*6*v),waist=1-t*t;
    const seam=sin(PI*v),lift=pow(Math.abs(t),2.5);
    return [cx+t*(.296+.124*v+.012*fold),lerp(2.35,1.27,v)+lift*(.52+.79*v)
      -.052*t+.028*fold, .908-.063*v+.063*seam-.23*t*t+.037*fold,
      fold>.62?0x658688:bronze,(.85+.44*fold)*(.74+.26*waist),u,v,0];
  });
  // The upper arm curves around the outside of the hood. The forearms
  // cross the centre line at two heights, so the hands can rest on cloth.
  function sleeve(side){
    const high=side<0,h=high?2.749:2.403,z=high?1.061:1.113;
    const path=new THREE.CatmullRomCurve3([
      [.25,2.89,.46],[.424,2.73,.57],[.466,high?2.672:2.368,.82],
      [.327,h-.123,1.012],[.082,h-.075,z+.038],[-.185,h,z]
    ].map(([x,y,d])=>new THREE.Vector3(cx+side*x,y,d)));
    const line=path.getSpacedPoints(36).map(p=>p.toArray());
    const radius=u=>.082+.06*sin(PI*(.10+.87*u))+.026*cos(14*u)*u*u;
    tube(line,line.map((_,i)=>radius(i/36)),bronze,12,true);
    // Pleats hang from the elbow, shortening under the crossed wrists.
    for(const dir of [1,-1])surface(36,13,(u,v,i)=>{
      const [x,y,d]=line[i];
      const rib=cos(12*PI*u+.84*v+sin(7*u)*.4);
      const hem=.37+.90*pow(sin(PI*u),1.45)+.09*sin(19*u);
      const drop=hem*(1-.91*THREE.MathUtils.smoothstep(u,high?.36:.55,high?.69:1));
      const tuck=THREE.MathUtils.smoothstep(u,.4,1);
      const flare=.035*dir+.042*rib;
      return [x+side*(v*(.085+.117*tuck)+flare*(1-tuck)),y-v*drop+.019*rib,
        d+(.038+.066*(1-v))*dir*tuck+.037*rib-.24*v*(1-tuck)-.065*v,
        u>.96?ridge:bronze,.89+.32*rib-.21*v,u,v,dir];
    });
    // Relaxed fingers curl inwards over the opposite fold.
    const x=cx-side*.185;
    oval(x-side*.058,h,z-.003,.10,.078,.053,0x92b6a4);
    for(let i=0;i<4;i++){
      const y=h+.049-.034*i,len=.22-.008*(i-1)**2;
      tube([[x-side*.084,y,z+.024],[x-side*.147,y+.01,z+.005],
        [x-side*len,y+.018,z-.058],[x-side*(len+.037),y+.013,z-.133]],
        [.021,.018,.014,.009],0xa4bfa9,6);
    }
    tube([[x-side*.022,h+.045,z],[x-side*.065,h+.095,z-.017],
      [x-side*.125,h+.109,z-.049]],[.029,.022,.011],0x94b6a5,6);
  }
  const sleevesStart=vertexCount();
  sleeve(-1);
  const secondSleeve=vertexCount();
  sleeve(1);
  const sleevesEnd=vertexCount();
  // Wing feathers share a shoulder joint. The relief on both sides matters
  // when the dead spectator walks around the back of a monument.
  for(const s of [-1,1]){
    wing(s);
    const reach=1.166;
    const root=cx+s*.166;
    function point(u,v){
      const hump=sin(PI*pow(u,.78));
      return [root+s*reach*(u-.095*v*(1-u)),2.92+(s<0?.89:.74)*hump+.15*u-.64*u*u-v*(.57+.49*hump),
        .11-.48*u+.08*hump-.049*v];
    }
    surface(24,8,(u,v)=>{
      const [x,y,z]=point(u,v);
      return [x,y,z,low,.86-.45*v];
    });
    const spine=Array.from({length:18},(_,i)=>point(i/17,0));
    tube(spine,spine.map((_,i)=>.168-.152*pow(i/17,2)),bronze,10);
    for(let layer=0;layer<3;layer++){
      const count=layer===0?14:layer===1?12:10;
      for(let i=0;i<count;i++){
        const a=i/count, length=(layer===0?.42:layer===1?.29:.17);
        const start=point(a*.88,[.29,.09,-.02][layer]);
        const end=point(.116+.884*a,[1.09,.7,.32][layer]+.051*sin(i*5.7));
        const width=(.068+.04*sin(PI*a))*.92;
        const featherColor=[0x395b5c,0x497170,0x638781][layer];
        surface(4,5,(u,v)=>{
          const edge=u*2-1, taper=pow(sin(PI*(.12+.88*v)),.62);
          const barb=edge*width*taper,rachis=(1-Math.abs(edge))*taper;
          const bend=.093*sin(PI*v);
          return [lerp(start[0],end[0],v)+s*(barb+.05*sin(PI*v)),
            lerp(start[1],end[1],v)+barb*.31-bend*(layer===0?1:.33),
            lerp(start[2],end[2],v)+.068+layer*.071+.048*rachis+length*.097*taper-.049*edge,
            u===.5&&layer>0?0x719892:featherColor,.65+.36*rachis+.14*sin(i*4.6)-.14*v];
        });
      }
    }
  }
  const geometry=finish();
  // Give each triangle across the centre seam a single side. The two
  // vertices sharing the seam can then separate without stretching a face.
  const position=geometry.attributes.position;
  // Resize the limestone only. The robe and skeleton retain their scale.
  for(let i=0;i<skirtStart;i++){
    position.setXYZ(i,position.getX(i)*pedestal.footprint,
      position.getY(i)*pedestal.heightScale,position.getZ(i)*pedestal.footprint);
  }
  geometry.computeVertexNormals();
  const cloak=new Int8Array(position.count);
  for(let i=skirtStart;i<sleevesEnd;i+=3){
    const centre=(position.getX(i)+position.getX(i+1)+position.getX(i+2))/3;
    const part=i<hoodStart?1:i<foldsStart?2:i<sleevesStart?3:4;
    cloak.fill(centre<-cx?-part:part,i,i+3);
  }
  // A hand belongs to its original arm even across the centre line.
  cloak.fill(4,sleevesStart,secondSleeve);
  cloak.fill(-4,secondSleeve,sleevesEnd);
  // The bronze stays green after the last motes fade.
  const color=geometry.attributes.color;
  for(let i=skirtStart;i<position.count;i++){
    position.setXYZ(i,position.getX(i)+pedestal.x,position.getY(i)+pedestal.y,position.getZ(i)+pedestal.z);
    color.setXYZ(i,color.getX(i)*.71,color.getY(i)*1.16,color.getZ(i)*1.01);
  }
  geometry.setAttribute('cloak',new THREE.BufferAttribute(cloak,1));
  const material=new THREE.MeshStandardMaterial({map:weatherStone(geometry),vertexColors:true,
    roughness:.78,metalness:.09,side:THREE.DoubleSide,flatShading:true});
  const angel=new THREE.Mesh(geometry,material);
  angel.name='Ange funéraire';angel.castShadow=true;angel.receiveShadow=true;
  return angel;
}
// Stone grain follows the broadest plane of each facet. One tiled texture for
// all statues, with mipmaps so tiny flecks do not flicker across the circle.
function weatherStone(geometry){
  const {position:p,normal:n}=geometry.attributes;
  const uv=[];
  for(let i=0;i<p.count;i++){
    const x=Math.abs(n.getX(i)),y=Math.abs(n.getY(i)),z=Math.abs(n.getZ(i));
    uv.push((x>y&&x>z?p.getZ(i):p.getX(i))*.72,(y>x&&y>z?p.getZ(i):p.getY(i))*.72);
  }
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const size=128,pixels=new Uint8Array(size*size*4);
  const noise=(x,y,width)=>{
    const h=Math.imul((x%width)+width*(y%width)+17,205773941);
    return (Math.imul(h^(h>>>16),1190494759)>>>0)/4294967296;
  };
  const mix=THREE.MathUtils.lerp;
  function grain(i,j,step){
    const x=Math.floor(i/step),y=Math.floor(j/step),u=i/step-x,v=j/step-y,w=size/step;
    return mix(mix(noise(x,y,w),noise(x+1,y,w),u),mix(noise(x,y+1,w),noise(x+1,y+1,w),u),v);
  }
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const spot=grain(i,j,16)*.42+grain(i,j,4)*.33+noise(i,j,size)*.25;
    const lum=THREE.MathUtils.clamp(156+spot*163-(spot<.29?30:0),95,255);
    const lichen=spot<.32?14:0;
    pixels.set([lum-lichen,lum,lum-lichen,255],(j*size+i)*4);
  }
  const map=new THREE.DataTexture(pixels,size,size);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.magFilter=THREE.NearestFilter;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.generateMipmaps=map.needsUpdate=true;
  return map;
}
