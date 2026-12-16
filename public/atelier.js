import { APPEARANCE_OPTIONS, APPEARANCE_VERSION, getLook, normalizeAppearance } from './appearance.js';
import { face } from './art.js';

let activeClose;
const sections = [
  ['skin','Teint'],['hair','Cheveux'],['coat','Manteau'],['scarf','Écharpe'],
];
const builds=['Classique','Fine','Ronde','Athlétique'];
const styles=['Court','Balayé','Mèche','Raie','Attaché','Boucles','Dégradé'];
const accessories=['Aucun','Chapeau','Casquette','Bandeau'];
function loadStyle(){
  if (document.querySelector('link[data-atelier-style]')) return;
  const link=document.createElement('link');
  link.rel='stylesheet';link.href='/atelier.css';link.dataset.atelierStyle='';
  document.head.append(link);
}
function cloneLook(initial){
  return normalizeAppearance(initial) || { ...getLook(0,null),version:APPEARANCE_VERSION };
}
function renderSwatches(key,title,current){
  return APPEARANCE_OPTIONS[key].map((color,index)=>
    `<button class="atelier-swatch ${color===current?'is-picked':''}" type="button" data-key="${key}" data-value="${color}" style="--swatch:${color}" aria-label="${title}, nuance ${index+1} sur ${APPEARANCE_OPTIONS[key].length}" aria-pressed="${color===current}"><span></span></button>`
  ).join('');
}
function renderChoices(key,values,current){
  return values.map((name,index)=>`<button class="atelier-choice ${index===current?'is-picked':''}" type="button" data-key="${key}" data-value="${index}" aria-pressed="${index===current}">${name}</button>`).join('');
}

// Returns the saved appearance, or null when the dialog is dismissed.
export function openAtelier({ initial=null, onSave }={}) {
  if (activeClose) activeClose();
  loadStyle();
  let current=cloneLook(initial), closed=false, renderer, scene, camera, characterRoot, model, frame=0, hue='night', buildId=0, three, buildCharacter, keyLight, hemiLight, resizeObserver;
  let yaw=-.30, dragX=null;
  const motionQuery=window.matchMedia('(prefers-reduced-motion: reduce)');
  const dialog=document.createElement('dialog');
  dialog.className='atelier-dialog';
  dialog.setAttribute('aria-label','Personnaliser mon personnage');
  dialog.innerHTML=`
    <div class="atelier-shell">
      <header class="atelier-head"><div><h2>Ton personnage</h2><p>Une silhouette que tes amis reconnaîtront au premier regard.</p></div><button class="atelier-icon" type="button" data-action="close" aria-label="Fermer">×</button></header>
      <div class="atelier-main">
        <div class="atelier-stage">
          <div class="atelier-stage-bg"></div>
          <div class="atelier-canvas" role="img" aria-label="Aperçu du personnage"></div>
          <div class="atelier-fallback" aria-hidden="true"></div>
          <div class="atelier-stage-controls" role="group" aria-label="Orientation du personnage" hidden>
            <button type="button" data-action="left" aria-label="Tourner vers la gauche">↶</button>
            <button type="button" data-action="front">De face</button>
            <button type="button" data-action="right" aria-label="Tourner vers la droite">↷</button>
          </div>
          <button class="atelier-light" type="button" data-action="light" aria-label="Éclairage de jour" aria-pressed="false" hidden>☾ Nuit</button>
          <span class="atelier-hint">Glisser pour tourner</span>
        </div>
        <div class="atelier-options">
          <div class="atelier-portrait"><div class="atelier-mini"></div><div><strong>Ton portrait</strong><small>Visible dans le salon et en partie</small></div></div>
          ${[['build','Morphologie'],...sections,['style','Coiffure'],['accessory','Accessoire']].map(([key,title])=>
            `<section><h3>${title}</h3><div role="group" aria-label="${title}" class="${APPEARANCE_OPTIONS[key]?'atelier-swatches':'atelier-choices'}" data-section="${key}"></div></section>`
          ).join('')}
        </div>
      </div>
      <footer class="atelier-foot"><button class="atelier-random" type="button" data-action="random">Aléatoire</button><div><button class="atelier-cancel" type="button" data-action="close">Annuler</button><button class="atelier-save" type="button" data-action="save">Enregistrer</button></div></footer>
    </div>`;
  document.body.append(dialog);
  let resolvePromise;
  const result=new Promise(resolve=>{resolvePromise=resolve;});
  function disposeGroup(group){
    if(!group)return;
    const geometries=new Set(),materials=new Set();
    group.traverse(object=>{
      if(object.geometry)geometries.add(object.geometry);
      if(object.material)(Array.isArray(object.material)?object.material:[object.material]).forEach(material=>materials.add(material));
    });
    group.parent?.remove(group);
    geometries.forEach(geometry=>geometry.dispose());
    materials.forEach(material=>material.dispose());
  }
  function stop3D(){
    buildId++;
    if(frame)cancelAnimationFrame(frame);
    frame=0;
    resizeObserver?.disconnect();resizeObserver=null;
    motionQuery.removeEventListener('change',render);
    if(scene){
      for(const child of [...scene.children])disposeGroup(child);
    }
    renderer?.dispose();renderer?.forceContextLoss();renderer?.domElement.remove();
    renderer=scene=camera=characterRoot=model=null;
  }
  function resize(){
    if(!renderer||!camera)return;
    const host=dialog.querySelector('.atelier-canvas');
    const width=Math.max(1,host.clientWidth),height=Math.max(1,host.clientHeight);
    if(renderer.domElement.width!==Math.floor(width*renderer.getPixelRatio())||renderer.domElement.height!==Math.floor(height*renderer.getPixelRatio())){
      renderer.setSize(width,height,false);
      camera.aspect=width/height;camera.zoom=Math.min(1,camera.aspect*1.35);camera.updateProjectionMatrix();
    }
  }
  function render(){
    if(frame)cancelAnimationFrame(frame);
    frame=0;
    if(!renderer||!scene||closed)return;
    resize();
    characterRoot.rotation.y=yaw;
    model?.animate(performance.now()/1000,null,motionQuery.matches?0:1,1/60,0);
    renderer.render(scene,camera);
    if(!motionQuery.matches)frame=requestAnimationFrame(render);
  }
  function requestRender(){
    if(!renderer)return;
    if(motionQuery.matches){if(frame)cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{frame=0;render();});}
  }
  function updateLights(){
    if(!keyLight)return;
    keyLight.color.set(hue==='night'?0xaecfff:0xffe2ad);
    keyLight.intensity=hue==='night'?2.7:3.2;
    hemiLight.intensity=hue==='night'?2.3:3.0;
    requestRender();
  }
  function updateCharacter(){
    if(!scene||!three||!buildCharacter)return;
    disposeGroup(characterRoot);
    characterRoot=new three.Group();scene.add(characterRoot);
    model=buildCharacter({root:characterRoot,seat:0,appearance:current});
    requestRender();
  }
  function finish(saved){
    if(closed)return;
    closed=true;activeClose=null;stop3D();
    dialog.close();dialog.remove();
    resolvePromise(saved);
  }
  activeClose=()=>finish(null);
  dialog.addEventListener('close',()=>finish(null),{once:true});
  dialog.addEventListener('cancel',event=>{event.preventDefault();finish(null);});
  function draw2D(){
    const mini=dialog.querySelector('.atelier-mini');
    const fallback=dialog.querySelector('.atelier-fallback');
    mini.innerHTML=face(0,current);
    fallback.innerHTML=`<div class="atelier-avatar-2d" data-build="${current.build??0}"><div class="atelier-avatar-head">${face(0,current)}</div><div class="atelier-avatar-body" style="--coat:${current.coat};--scarf:${current.scarf}"></div></div>`;
  }
  function drawOptions(){
    // Keep the focused button in place when a choice changes.
    if(!dialog.querySelector('[data-key]')){
      for(const [key,title] of sections) dialog.querySelector(`[data-section="${key}"]`).innerHTML=renderSwatches(key,title,current[key]);
      for(const [key,values] of Object.entries({build:builds,style:styles,accessory:accessories})){
        dialog.querySelector(`[data-section="${key}"]`).innerHTML=renderChoices(key,values,current[key]??0);
      }
    }else{
      for(const button of dialog.querySelectorAll('[data-key]')){
        const picked=String(current[button.dataset.key]??0)===button.dataset.value;
        button.classList.toggle('is-picked',picked);
        button.setAttribute('aria-pressed',String(picked));
      }
    }
    draw2D();
  }
  async function build3D(){
    const requestId=++buildId;
    const canvasHost=dialog.querySelector('.atelier-canvas');
    const fallback=dialog.querySelector('.atelier-fallback');
    try {
      const [THREE,characters]=await Promise.all([import('three'),import('./characters.js')]);
      if(closed||requestId!==buildId)return;
      three=THREE;buildCharacter=characters.buildCharacter;
      // Renderer construction is the sole feature probe and creates one context.
      renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
      renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
      renderer.outputColorSpace=THREE.SRGBColorSpace;
      renderer.toneMapping=THREE.ACESFilmicToneMapping;
      canvasHost.append(renderer.domElement);
      scene=new THREE.Scene();
      camera=new THREE.PerspectiveCamera(31,1,.1,30);
      camera.position.set(0,2.32,-5.4);camera.lookAt(0,1.96,0);
      hemiLight=new THREE.HemisphereLight(0xdcecff,0x604038,2.3);scene.add(hemiLight);
      keyLight=new THREE.DirectionalLight(0xaecfff,2.7);keyLight.position.set(-3,6,-4);scene.add(keyLight);
      const rim=new THREE.DirectionalLight(0xbca7eb,2.6);rim.position.set(3,3,3);scene.add(rim);
      const ring=new THREE.Mesh(new THREE.CylinderGeometry(.9,.98,.16,32),new THREE.MeshStandardMaterial({color:0x334047,roughness:.9}));ring.position.y=.92;scene.add(ring);
      updateCharacter();updateLights();
      fallback.hidden=true;
      dialog.querySelector('.atelier-stage-controls').hidden=false;
      dialog.querySelector('.atelier-light').hidden=false;
      resizeObserver=new ResizeObserver(()=>requestRender());resizeObserver.observe(canvasHost);
      motionQuery.addEventListener('change',render);
      render();
    }catch(error){
      stop3D();fallback.hidden=false;
    }
  }
  dialog.addEventListener('click',event=>{
    const button=event.target.closest('button');if(!button)return;
    const action=button.dataset.action;
    if(action==='close')return finish(null);
    if(action==='save'){
      const saved=normalizeAppearance(current);
      if(!saved)return;
      if(onSave){try{onSave(saved);}catch(error){console.error('Atelier:',error);return;}}
      return finish(saved);
    }
    if(action==='front'){yaw=0;requestRender();return;}
    if(action==='left'||action==='right'){yaw+=(action==='left'?-1:1)*Math.PI/4;requestRender();return;}
    if(action==='light'){hue=hue==='night'?'day':'night';dialog.classList.toggle('is-day',hue==='day');button.setAttribute('aria-pressed',String(hue==='day'));button.textContent=hue==='night'?'☾ Nuit':'☀ Jour';updateLights();return;}
    if(action==='random'){
      for(const [key,options] of Object.entries(APPEARANCE_OPTIONS))current[key]=options[Math.floor(Math.random()*options.length)];
      current.build=Math.floor(Math.random()*builds.length);
      current.style=Math.floor(Math.random()*styles.length);
      current.accessory=Math.floor(Math.random()*accessories.length);
      drawOptions();updateCharacter();return;
    }
    if(button.dataset.key){
      const key=button.dataset.key,value=button.dataset.value;
      current[key]=APPEARANCE_OPTIONS[key]?value:Number(value);
      drawOptions();updateCharacter();
    }
  });
  const stage=dialog.querySelector('.atelier-canvas');
  stage.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0)return;dragX=e.clientX;stage.setPointerCapture(e.pointerId);});
  stage.addEventListener('pointermove',e=>{if(!stage.hasPointerCapture(e.pointerId)||dragX===null)return;yaw+=(e.clientX-dragX)*.012;dragX=e.clientX;requestRender();});
  stage.addEventListener('lostpointercapture',()=>{dragX=null;});
  drawOptions();dialog.showModal();build3D();
  return result;
}
