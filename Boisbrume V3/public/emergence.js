import {pedestal} from './capture.js';
import * as THREE from 'three';

// The transient material bends the existing carved cloth. All deformations
// reach zero before it hands back to the original, shared stone material.
export function revealStone(mesh,capture){
  const original=mesh.material,material=original.clone();
  const time={value:0};
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{capHeight:{value:pedestal.top},offset:{value:new THREE.Vector3(pedestal.x,pedestal.y,pedestal.z)},age:time,lapels:{value:capture.lapels},pose:{value:capture.pose},palms:{value:capture.hands},hood:{value:capture.hood},cloth:{value:capture.cloth}});
    shader.vertexShader=`
      uniform float capHeight;
      uniform vec3 offset;
      uniform float age;
      uniform vec4 hood,cloth,lapels,pose,palms[2];
      attribute vec3 seam;
      attribute float wing,cloak;
      varying float edge,shadow,ground;
      mat2 rotate2(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 local=position-offset;
      float part=abs(cloak),side=sign(cloak);
      float loose=1.-smoothstep(4.17,5.12,age);
      float y=local.y,dx=local.x-.305;
      float lift=smoothstep(4.13,5.04,age);
      shadow=0.;
      edge=0.;
      if(part>.5){
        vec3 pivot=vec3(.305,3.156,-.599);
        vec3 p=local-pivot;
        float bow=pose.x,carry=pose.y,nest=pose.z,settle=pose.w;
        float looseArm=1.-settle;
        float gap=cloth.x;
        float parting=side<0.?lapels.x:lapels.y;
        float front=abs(2.*seam.x-1.);
        if(part<1.5){
          shadow=gap*(1.-smoothstep(.33,.58,-local.z));
          p.x*=1.+.26*gap+.43*bow*(1.-nest)*(1.-smoothstep(1.8,2.8,y));
          // Rotate the free edges outwards. Never split the back seam.
          p.x+=side*parting*.33*smoothstep(.35,.98,front);
        }else if(part<2.5){
          float crown=1.-smoothstep(3.22,3.57,y);
          float mouth=smoothstep(.29,1.,front);
          float flare=parting*crown*mouth;
          // Bottom edges meet below the arms before the collar settles.
          float wrap=smoothstep(3.54,4.18,age)*(1.-smoothstep(4.37,4.96,age));
          flare*=1.-wrap*(1.-smoothstep(2.71,3.19,y));
          p.x+=side*flare*(.182+.171*(1.-smoothstep(2.6,3.02,y)));
          p.z+=.06*flare-.15*wrap*mouth*(1.-smoothstep(2.55,3.12,y));
          p.y+=.08*parting*smoothstep(3.20,3.50,y);
          shadow=.15*(1.-mouth);
        }else if(part<3.5){
          float unfasten=parting*(1.-smoothstep(.0,1.,front))*(1.-smoothstep(3.48,3.92,age));
          p.x+=side*unfasten*(.52-.16*seam.y);
          p.z+=.20*unfasten;
          float tuck=smoothstep(3.32,3.81,age)*(1.-smoothstep(4.28,4.98,age));
          p.z-=tuck*(.18+.15*seam.y);
          p.x*=1.+.48*tuck;
          p.y-=.145*tuck;
          p.y+=.11*unfasten;
        }
        p.yz=rotate2(-cloth.y)*p.yz;
        p.xz=rotate2(hood.w)*p.xz;
        transformed=p+hood.xyz;
        if(part<1.5){
          // The bottom ring rides the cap. Gather only the loose folds
          // above the hem, so its contact points cannot skid on the stone.
          float rear=1.-smoothstep(.16,.93,front);
          float support=smoothstep(2.54,3.63,age);
          float tension=smoothstep(3.64,4.92,age);
          float back=smoothstep(.70,2.81,y);
          float pooling=1.-smoothstep(2.63,4.54,age);
          vec3 base=position;
          float flex=smoothstep(.69,1.13,y);
          base.z+=rear*1.48*pooling*flex;
          base.z+=1.64*(1.-smoothstep(2.35,3.18,age))*(1.-rear)*flex;
          base.x+=rear*pooling*flex*(hood.x+.3*dx);
          float edgeHeight=mix(-.74,.028,support);
          edgeHeight=mix(edgeHeight,.04,rear*smoothstep(1.84,2.46,age));
          base.y=mix(edgeHeight+(y-.69)*.19,y-.69,tension)+capHeight*lift;
          base.y=mix(base.y,capHeight*lift+.19*(y-.69),smoothstep(3.79,4.13,age)*(1.-smoothstep(.69,.75,y)));
          transformed=mix(base,transformed,back);
          float floorHeight=.023*rear*(1.-smoothstep(3.79,4.13,age))-1.3*(1.-smoothstep(1.85,2.35,age));
          transformed.y=max(transformed.y,floorHeight-.71*(1.-rear)*(1.-support));
        }else if(part>3.5&&part<4.5){
          // Bind each sleeve vertex to the shoulder-to-wrist curve.
          // The radius of the outside elbow stays wide as the hands meet.
          vec4 palm=side<0.?palms[0]:palms[1];
          vec3 root=vec3(side*.265,-.21,.16);
          root.yz=rotate2(-cloth.y)*root.yz;
          root+=hood.xyz;
          vec3 wrist=side>0.?vec3(.12,2.749,-1.061):vec3(.49,2.403,-1.113);
          float u=seam.x,v=seam.y;
          float close=palm.w;
          vec3 deformed;
          if(seam.z==0.){
            vec3 fingers=local-wrist;
            fingers.xz=rotate2(side*(1.72-1.72*close))*fingers.xz;
            deformed=palm.xyz+fingers;
          }else{
            float arc=4.*u*(1.-u);
            vec3 line=mix(root,palm.xyz,u);
            line.x+=side*arc*(.25+.30*close-.22*smoothstep(3.78,4.45,age));
            line.y-=arc*(.11+.095*close);
            line.z+=arc*(.14-.10*close);
            if(seam.z>1.5){
              // Rebuild each cross-section perpendicular to the posed
              // forearm so that it keeps its thickness in the embrace.
              float bend=.25+.30*close-.22*smoothstep(3.78,4.45,age);
              vec3 tangent=normalize(palm.xyz-root+(4.-8.*u)*vec3(side*bend,-.11-.095*close,.14-.1*close));
              vec3 width=normalize(cross(tangent,vec3(0.,1.,0.)));
              vec3 high=cross(width,tangent);
              float radius=.066+.052*sin(3.141593*(.065+.83*u));
              deformed=line+(seam.z>2.5?0.:radius)*(width*cos(v)+high*sin(v));
            }else{
              float rib=cos(u*6.283185*(side>0.?7.:6.)+1.2*v+.43*sin(9.*u+v));
              vec2 across=normalize(vec2((palm.z-root.z)-.01,root.x-palm.x-side*(1.-2.*u)*4.*(.25+.30*close)));
              float depth=.051+.041*sin(3.141593*u)+.032*rib;
              vec3 train=line;
              train.y=max(.025+.022*cos(20.*u),line.y-(.79+.61*u+.33*close+.06*rib))-.95*(1.-smoothstep(1.72,2.37,age));
              // Shorten the inner folds of the top sleeve as the hands cross.
              // Its edge rests above the second forearm, clear of the wrist.
              if(side>0.)train.y=mix(train.y,line.y-.069,close*smoothstep(.40,.78,u)*smoothstep(4.24,4.88,age));
              float drape=(1.-smoothstep(.0,.71,u))*bow;
              train.x+=side*(.07+.054*rib-.098*drape)*(1.-close*u);
              train.x+=side*.13*close*smoothstep(.55,1.,u);
              train.x+=side*.065*sin(10.*u+3.*v)*v;
              train.z+=drape*(1.51-.62*carry-.21*nest);
              train.z+=.25*(1.-close)-.12*close*u+.07*rib;
              if(side>0.)train.z+=.19*close*u;
              else train.x+=.37*close*smoothstep(.79,1.,u);
              // The back seam follows the hem while the forward seam
              // is carried by the wrists. Leave the elbow rounded.
              deformed=mix(line,train,v);
              if(side>0.)deformed.z+=.175*close*smoothstep(.57,.98,u)*smoothstep(.0,.14,v)*(1.-smoothstep(.19,.53,v));
              deformed.x+=side*(.012+.046*rib)*sin(3.14159*v);
              deformed.y+=.04*sin(3.14159*v)*rib;
              deformed.xz+=across*(seam.z*depth+.018*rib);
            }
          }
          transformed=mix(deformed,transformed,settle);
        }
        if(part>3.5&&part<4.5&&seam.x>.95)shadow=.46*looseArm;
        edge=loose*smoothstep(.56,.78,-local.z);
      }else if(wing!=0.){
        // Fold about the scapula. The primaries follow the shoulder with
        // a small delay, keeping the feather lengths and the wing silhouette.
        vec3 pivot=vec3(.305-wing*.166,2.92,-.11);
        vec3 arm=local-pivot;
        float span=smoothstep(.22,1.34,abs(arm.x));
        float trail=.096*span*sin(3.14159265*smoothstep(3.56,4.95,age));
        arm.xz=rotate2(-wing*(cloth.z+trail))*arm.xz;
        arm.xy=rotate2(-wing*.16*(1.-cloth.w))*arm.xy;
        // Unfurl from the shoulder blades, well above the rising slab.
        vec3 scapula=vec3(-wing*.166,-.236,.489);
        scapula.yz=rotate2(-cloth.y)*scapula.yz;
        transformed=hood.xyz+scapula+arm*cloth.w;
        edge=loose*.42;
      }else{
        transformed.y-=(1.-lift)*capHeight;
      }
      ground=transformed.y;
    `);
    shader.fragmentShader=`
      varying float edge,shadow,ground;
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      if(ground<0.)discard;
      vec3 jade=outgoingLight*vec3(.46,1.06,.82)+vec3(.003,.032,.018);
      outgoingLight=mix(outgoingLight,jade,edge)*(1.-.78*shadow);
      outgoingLight*=.51+.49*smoothstep(.0,.16,ground);
      #include <opaque_fragment>
    `);
  };
  mesh.material=material;
  mesh.castShadow=false;
  return {
    animate(age){time.value=age;},
    dispose(){mesh.material=original;mesh.castShadow=true;material.dispose();}
  };
}

// A single draw call moves the fine embers. Their paths continue the spin
// of the larger fragments before opening into a fan along the wings.
export function kindle(parent){
  const count=970,points=new Float32Array(count*3);
  // A fixed seed keeps the distribution independent of the frame rate.
  let seed=52711;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(let i=0;i<count;i++){
    points[i*3]=(i+.5)/count;
    points[i*3+1]=random();
    points[i*3+2]=random();
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(points,3));
  const time={value:0};
  const mat=new THREE.ShaderMaterial({
    uniforms:{age:time},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`
      uniform float age;
      varying vec3 tint;
      void main(){
        float h=position.x,r=position.y,q=position.z;
        float start=.045+h*.54+.18*q;
        float t=clamp((age-start)/(1.15+.74*r),0.,1.);
        float a=floor(r*3.)*2.094+6.7*t+q*1.33;
        float radius=.18+.29*q+sin(3.14159*t)*(.5+.66*r);
        vec3 p=vec3(cos(a)*radius,1.1+2.88*h+t*(1.98+.52*q-1.62*h),sin(a)*radius*.77);
        vec3 color=mix(vec3(1.,.41,.065),vec3(1.,.87,.54),q*q);
        if(h>.61){
          t=clamp((age-2.56-1.41-.52*q)/(.58+.37*r),0.,1.);
          float side=h>.805?1.:-1.;
          float dist=.26+.88*q+t*(.42+r*.95)+.2*sin(36.*r);
          p=vec3(.31+side*dist,3.68+.84*r+.83*t-1.51*t*t-.86*q,1.8*h-1.56-.82*t*q);
          color=mix(vec3(.20,.78,.85),vec3(.84,.97,1.),r);
        }
        // Motes caught in the travelling edge of the casting.
        if(h>.35 && h<.61){
          float s=(h-.35)/.26;
          t=clamp((age-2.56-.54-s*1.15)/.67,0.,1.);
          float y=4.83*smoothstep(.47,2.08,.54+s*1.15);
          float x=(r-.5)*(y>2.28?1.42:2.93);
          p=vec3(x+.42*t*sin(q*26.),.72+.90*y+t*(.27+.97*q),-.69+.52*r-.49*t*q);
          color=mix(vec3(1.,.48,.12),vec3(.21,.97,1.),smoothstep(.18,.77,s));
        }
        if(h>.46&&h<.61){
          float u=(h-.46)/.15;
          t=clamp((age-1.79-u*.94)/1.39,0.,1.);
          float beta=5.5*t+q*6.28;
          float d=(1.09-.91*t)*(.55+.71*r);
          p=vec3(cos(beta)*d,.77+(.41+2.71*u)*t+.16*q,sin(beta)*d);
          color=mix(vec3(.08,.21,.18),vec3(.54,.83,.72),q*r);
        }
        float alive=smoothstep(0.,.16,t)*(1.-smoothstep(.48,1.,t));
        tint=color*alive*(.41+.59*pow(abs(sin(17.*age+q*62.)),2.));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((31.+91.*q*q)/max(.8,-mv.z),1.,30.)*alive;
      }
    `,
    fragmentShader:`
      varying vec3 tint;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        float falloff=max(0.,1.-dot(q,q));
        gl_FragColor=vec4(tint,falloff*falloff*(.33+2.3*pow(falloff,12.)));
      }
    `
  });
  const dust=new THREE.Points(geo,mat);
  dust.frustumCulled=false;
  parent.add(dust);
  return {animate(age){time.value=age;},dispose(){parent.remove(dust);geo.dispose();mat.dispose();}};
}

// Small dark pinions separate from the two unfolding wings, catch the
// updraft, turn edge-on and drift back towards the floor.
export function pinions(parent){
  const feathers=new THREE.InstancedMesh(quill(),plumage,18);
  feathers.frustumCulled=false;
  const pose=new THREE.Object3D();
  parent.add(feathers);
  return {
    animate(age){
      feathers.visible=age>1.54;
      if(!feathers.visible)return;
      for(let i=0;i<feathers.count;i++){
        const side=i%2?1:-1,k=(i*.381966)%1,h=(i*.6771)%1;
        const t=THREE.MathUtils.clamp((age-1.54-k*.38)/(.83+.19*h),0,1);
        const flutter=Math.sin(i*15+t*8),s=.67+h*.73;
        const out=.46+.73*k+(.65+h)*Math.sin(t*2.24);
        pose.position.set(.32+side*(out+.14*flutter),3.69-k*.63+.53*h+t*(.84+h)-t*t*3.27,
          -.1+.33*flutter-.87*t);
        pose.rotation.set(i*1.32+t*5,flutter*1.22,side*(1.3+3.81*t)+flutter*.47);
        pose.scale.setScalar(s*Math.pow(Math.sin(Math.PI*t),.64));
        pose.updateMatrix();
        feathers.setMatrixAt(i,pose.matrix);
      }
      feathers.instanceMatrix.needsUpdate=true;
    },
    dispose(){parent.remove(feathers);feathers.dispose();}
  };
}
const plumage=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.64});
let plume;
function quill(){
  if(plume)return plume;
  const p=[],c=[],index=[];
  const colors=[0x315656,0x18272f,0x89b7a4].map(hex=>new THREE.Color(hex));
  for(let i=0;i<=7;i++){
    const u=i/7,w=.033*Math.sin(Math.PI*u);
    for(let j=-1;j<=1;j++){
      p.push(w*j+.024*u*u,.27*(u-.5),j===0?.012:0);
      c.push(...colors[j+1].toArray());
      const n=i*3+j+1;
      if(i&&j>-1)index.push(n-4,n-3,n,n-4,n,n-1);
    }
  }
  plume=new THREE.BufferGeometry();
  plume.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  plume.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
  plume.setIndex(index);
  plume.computeVertexNormals();
  return plume;
}

// Two intersecting curtains of soot travel up from the bones. The lighter
// wisps in front stay thin so the joints remain legible from a player's seat.
export function veilOfAsh(parent,seat=0){
  const time={value:0};
  const geo=new THREE.PlaneGeometry(1,1);
  const mat=new THREE.ShaderMaterial({
    uniforms:{age:time,seed:{value:seat*1.713}},transparent:true,depthWrite:false,side:THREE.DoubleSide,
    vertexShader:`
      varying vec2 st;
      varying float layer;
      void main(){
        st=uv;
        layer=position.z;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      uniform float age,seed;
      varying vec2 st;
      varying float layer;
      float hash(vec2 p){return fract(sin(dot(p,vec2(43.73,91.137)))*43758.54);}
      float noise(vec2 p){
        vec2 j=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(j),hash(j+vec2(1,0)),f.x),mix(hash(j+vec2(0,1)),hash(j+1.),f.x),f.y);
      }
      float fog(vec2 p){
        return noise(p)*.53+noise(p*2.1)*.28+noise(p*4.3)*.13+noise(p*8.7)*.06;
      }
      void main(){
        float rise=smoothstep(2.44,3.68,age);
        float fade=smoothstep(1.45,2.37,age)*(1.-smoothstep(3.37,4.83,age));
        vec2 p=vec2(2.*st.x-1.,st.y);
        vec2 q=vec2(p.x*3.+layer+seed,p.y*4.5-age*2.6+layer);
        float spin=fog(q*.8+age*.34);
        float f=fog(q+vec2(2.5*spin+sin(8.*p.y-age*3.)*.49,spin*2.));
        float x=p.x+.19*(spin-.5)+.095*sin(8.*p.y+age*4.);
        float d=abs(x)/(.83-.36*p.y)+p.y/(.22+.33*rise);
        float body=1.-smoothstep(.59,1.36,d+(.47-f)*1.01);
        float smoke=smoothstep(.16,.65,f)*body;
        float edge=smoothstep(.51,.76,f)*smoothstep(.32,.95,d);
        vec3 ink=mix(vec3(.009,.017,.022),vec3(.11,.24,.23),edge);
        float alpha=fade*smoke*smoothstep(.0,.066,p.y)*(1.-smoothstep(.72,.99,abs(p.x)))*(1.-smoothstep(.81,1.,p.y));
        if(layer<0.)alpha*=.18+.31*smoothstep(.2,.5,abs(x));
        gl_FragColor=vec4(ink,min(.75,alpha*.87));
      }
    `
  });
  geo.translate(0,.5,0);
  const bank=new THREE.Group();
  for(let i=0;i<3;i++){
    const layer=geo.clone();
    layer.translate(0,0,[.66,.17,-.78][i]);
    const mesh=new THREE.Mesh(layer,mat);
    mesh.rotation.y=[-.52,.38,-.085][i];
    mesh.scale.set(4.43,4.12,1);
    mesh.position.y=.712;
    mesh.renderOrder=i+1;
    bank.add(mesh);
  }
  parent.add(bank);
  return {
    animate(age){time.value=age;bank.visible=age>1.21&&age<4.83;},
    dispose(){parent.remove(bank);bank.children.forEach(m=>m.geometry.dispose());geo.dispose();mat.dispose();}
  };
}
