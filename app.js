'use strict';
const $ = (q, scope = document) => scope.querySelector(q);
const $$ = (q, scope = document) => [...scope.querySelectorAll(q)];
const pad = n => String(n).padStart(2,'0');
const icon = id => '<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const pathFor = (key, size = 'large') => './images/'+size+'/'+key+'.webp';
const pos = {Y5:'55% 33%', W3:'59% 52%', M10:'50% 47%', Y3:'62% 42%', Y2:'30% 44%', F5:'42% 33%', A1:'55% 50%', K3:'53% 51%', S11:'52% 50%', C5:'70% 38%', M7:'50% 41%'};
const image = (key, large, lazy = false) => {
  const [w,h] = dimensions[key];
  return '<img src="'+pathFor(key,large?'large':'small')+'" width="'+w+'" height="'+h+'" alt="'+altFor(key)+'" draggable="false" '+(lazy?'loading="lazy" ':'')+'decoding="async">';
};
function featureImage(w){
  const portrait={covers:'C8',paint:'A8'}[w.id];
  if(!portrait)return image(w.cover,true);
  return '<picture><source media="(max-aspect-ratio: 4/5)" srcset="'+pathFor(portrait)+'">'+image(w.cover,true)+'</picture>';
}
const groups = {
  personal: works.filter(w=>w.type==='personal'),
  company: works.filter(w=>w.type==='company')
};
const displayName = {personal:'个人创作', company:'公司作品'};
const store = { personal:0, company:0 };
const stage = $('.stage'), about = $('.about'), viewer = $('.viewer'), detail = $('#series');
// Photographs from the personal series 意. The small crops keep the
// subject in view while the active crop leaves room for the full gesture.
const folds = {
  Y2: ['白袍与长剑', '23% 49%', '37% 51%'],
  Y1: ['逆光下的剑锋', '32% 43%', '42% 46%'],
  Y3: ['环形墨迹', '63% 43%', '57% 44%'],
  Y4: ['贴地飞掠', '21% 38%', '51% 45%'],
  Y5: ['人马掠影', '58% 29%', '54% 42%']
};

function createAccordion(scene){

  const keys=selected().frames;
  const band=document.createElement('div');
  band.className='accordion';
  band.role='group';
  band.setAttribute('aria-label','意，'+keys.length+' 幅作品');
  scene.append(band);
  let chosen=0;
  const slides=keys.map((key,i)=>{
    const [caption,narrow,wide]=folds[key];
    const slide=document.createElement('button');
    slide.className='leaf';slide.type='button';
    slide.dataset.key=key;
    slide.style.setProperty('--narrow',narrow);
    slide.style.setProperty('--wide',wide);
    slide.setAttribute('aria-label',caption+'，'+altFor(key));
    slide.innerHTML=image(key,true)+'<span class="leaf-caption"><b>'+pad(i+1)+'</b><span>'+caption+'</span></span><span class="leaf-open" aria-hidden="true">'+icon('ne')+'</span>';
    $('img',slide).fetchPriority=i===0?'high':'auto';
    band.append(slide);
    if(liveKeys.has(key))mountLive(slide,key,'leaf');
    return slide;
  });
  function select(index){
    chosen=index;
    slides.forEach((btn,j)=>{
      btn.setAttribute('aria-expanded',j===index);
      btn.style.removeProperty('--mx');btn.style.removeProperty('--my');
    });
    band.dataset.focus=keys[index];
    syncLive();
  }
  select(0);
  slides.forEach((btn,i)=>{
    let opened=false;
    btn.addEventListener('pointerdown',e=>{
      opened=e.pointerType!=='mouse'&&chosen!==i;
    });
    btn.addEventListener('pointermove',e=>{
      if(e.pointerType!=='mouse'||e.buttons!==0)return;
      if(chosen!==i)select(i);
      if(motion.matches)return;
      const r=btn.getBoundingClientRect();
      btn.style.setProperty('--mx',((.5-(e.clientX-r.left)/r.width)*2.2)+'%');
      btn.style.setProperty('--my',((.5-(e.clientY-r.top)/r.height)*2.2)+'%');
    });
    btn.addEventListener('pointerleave',()=>{
      btn.style.removeProperty('--mx');btn.style.removeProperty('--my');
    });
    btn.addEventListener('focus',()=>{if(btn.matches(':focus-visible'))select(i)});
    btn.addEventListener('keydown',e=>{
      const dir=['ArrowRight','ArrowDown'].includes(e.key)?1:['ArrowLeft','ArrowUp'].includes(e.key)?-1:0;
      if(!dir&&e.key!=='Home'&&e.key!=='End')return;
      e.stopPropagation();e.preventDefault();
      const target=dir?cycle(chosen+dir,slides.length):e.key==='Home'?0:slides.length-1;
      slides[target].focus({preventScroll:true});select(target);
    });
    btn.addEventListener('click',e=>{
      if((opened&&e.detail)||chosen!==i){opened=false;select(i);return}
      if(performance.now()>ignoreUntil) openGallery(selected(), i);
    });
  });
}
const layout = $('.exhibition'), grid = $('.grid'), steps = $('.steps'), indexButton = $('#index-btn');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const cycle = (i,n) => (i+n)%n;
const selected = () => gallery[store[section]];
const projectURL = w => '#'+w.type+'/'+w.id;
const english = w => ({models:'Studies', heroine:'Heroine'})[w.id] || w.en;
const mediaCount = w => (w.films ? pad(w.films.length)+' 支短片　·　':'') + pad(w.frames.length)+' 幅作品';
const file = (f, ext='mp4') => './films/'+f.key+'.'+ext;
let section='personal', active, gallery=[], isIndex=false, ignoreUntil=0;
let previousTransition;
let resumeClip=null;
function animateLayout(update) {
  if (motion.matches || !document.startViewTransition) return update();
  previousTransition?.skipTransition();
  const next=document.startViewTransition(update);
  previousTransition=next;
  next.finished.finally(()=>{if(previousTransition===next)previousTransition=null});
}
function release(container) {
  removeLive(container);
  $$('video',container).forEach(v=>{v.pause();v.removeAttribute('src');v.load()});
}
function stopPreview(){
  const video = $('.scene:last-child video',stage);
  if (video && !video.paused) video.pause();
}
function cover(w){
  return '<div class="thumb" style="--pos:'+pos[w.cover]+';view-transition-name:cover-'+w.id+'">'+image(w.cover,false)+'</div>';
}
function drawStrip(){
  steps.innerHTML=gallery.map(w=>'<button aria-label="切换到'+w.name+'" data-label="'+w.name+'">'+cover(w)+'</button>').join('');
  $$('button',steps).forEach((b,i)=>b.onclick=()=>i===store[section]?enterProject(selected()):switchTo(i));
  $('#total').textContent=pad(gallery.length);
}
const featureHash=i=>'#'+section+'/feature/'+gallery[i].id;
function switchTo(index){
  if(active||isIndex||index===store[section])return;
  const next=cycle(index,gallery.length);
  const forward = next===(store[section]+1)%gallery.length || (next>store[section]&&next!==gallery.length-1);
  store[section]=next;
  history.replaceState(history.state,'',featureHash(next));
  displayCover(forward?1:-1);
}
function displayCover(dir=0) {
  const w=selected(), num=store[section];
  const old=stage.lastElementChild;
  if(old){
    old.style.viewTransitionName='none';
    old.inert=true;
    removeLive(old);
    $('video',old)?.pause();
    old.classList.add('retiring');
  }
  const scene = document.createElement('div');
  scene.className='scene';
  scene.style.viewTransitionName='cover-'+w.id;
  layout.dataset.id=w.id;
  stage.append(scene);
  let clip;
  if(w.id==='yi') createAccordion(scene);
  else {
    const film=w.films?.[0];
    const visual=film?'<video muted playsinline loop preload="metadata" poster="'+file(film,'jpg')+'" src="'+file(film)+'" aria-hidden="true"></video>':featureImage(w);
    scene.innerHTML='<button class="feature" aria-label="查看'+w.name+'系列" style="--pos:'+pos[w.cover]+'">'+visual+'</button>';
    $('.feature',scene).onclick=()=>{ if(performance.now()>ignoreUntil)enterProject(w) };
    clip=$('video',scene);
    const picture=$('img',scene);
    if(picture){
      picture.fetchPriority='high';
      if(picture.closest('picture')){
        const a11y=()=>{picture.alt=altFor((picture.currentSrc||picture.src).split('/').pop().split('.')[0])};
        picture.addEventListener('load',a11y);
        if(picture.complete)a11y();
      }
    }
    if(!motion.matches&&matchMedia('(hover:hover) and (pointer:fine)').matches){
      const btn=$('.feature',scene), tip=document.createElement('span');
      tip.setAttribute('aria-hidden','true');
      tip.className='pointer-tip';
      tip.innerHTML='VIEW'+icon('ne');
      btn.append(tip);
      let timer;
      btn.onpointermove=e=>{
        if(e.pointerType!=='mouse')return;
        tip.style.transform='translate3d('+e.clientX+'px,'+e.clientY+'px,0)';
        btn.classList.add('moving');
        clearTimeout(timer);timer=setTimeout(()=>btn.classList.remove('moving'),1650);
      };
      btn.onpointerleave=()=>btn.classList.remove('moving');
    }
  }
  const retire=()=>{
    if(!old)return;
    release(old);
    old.remove();
  };
  if(dir&&!motion.matches) {
    const anim = scene.animate([{clipPath:dir>0?'inset(0 0 0 100%)':'inset(0 100% 0 0)'},{clipPath:'inset(0 0 0 0)'}],
      {duration:630,easing:'cubic-bezier(.76,0,.16,1)'});
    anim.finished.then(retire,retire);
  } else retire();
  $('.current').innerHTML='<div class="caption"><span>'+w.name+'</span><i></i>'+mediaCount(w)+'</div>'+
    '<div class="headline"><a href="'+projectURL(w)+'" aria-label="查看系列 · '+w.name+'"><span>'+english(w)+'</span><b>'+icon('ne')+'</b></a></div>'+
    (clip?'<button class="preview-toggle" aria-label="暂停预览"></button>':'');
  if(clip){
    const toggle=$('.preview-toggle');
    const meter=document.createElement('span');
    meter.className='timecode';
    meter.setAttribute('aria-hidden','true');
    scene.append(meter);
    const clock=()=>{
      const t=clip.currentTime;
      meter.textContent='00:'+pad(Math.floor(t))+':'+pad(Math.floor(t%1*24));
    };
    clip.ontimeupdate=clock;
    clock();
    const update=()=>{
      toggle.setAttribute('aria-label',clip.paused?'播放预览':'暂停预览');
      toggle.innerHTML=icon(clip.paused?'play':'pause')+'<span>'+(clip.paused?'播放':'暂停')+'预览</span>';
    };
    toggle.onclick=()=>clip.paused?clip.play().catch(update):clip.pause();
    clip.onplay=clip.onpause=update;
    update();
    if(!motion.matches){
      if(document.hidden)resumeClip=clip;
      else clip.play().catch(update);
    }
  }
  $$('button',steps).forEach((b,i)=>{
    b.setAttribute('aria-pressed',i===num);
    $('.thumb',b).style.viewTransitionName=i===num?'none':'cover-'+gallery[i].id;
  });
  $('#now').textContent=pad(num+1);
  $('.position').style.setProperty('--progress',(num+1)/gallery.length);
}
function seriesIndex(){
  grid.dataset.group=section;
  grid.innerHTML=gallery.map((w,i)=>
    '<div class="tile"><button class="tile-zoom" aria-label="沉浸浏览'+w.name+'">'+cover(w)+
    '<span class="tile-no">'+pad(i+1)+'</span><span class="tile-enter">'+icon('scene')+' 沉浸浏览</span></button>'+
    '<a href="'+projectURL(w)+'" aria-label="查看系列 · '+w.name+'">'+w.name+'<span>'+mediaCount(w)+'</span>'+icon('ne')+'</a></div>').join('');
  $$('.tile-zoom',grid).forEach((btn,i)=>btn.onclick=()=>{
    store[section]=i;go(featureHash(i),true,true);
  });
}
function render() {
  const [group,slug,feature]=location.hash.slice(1).split('/');
  section=group==='company'?'company':'personal';
  gallery=groups[section];active=gallery.find(w=>w.id===slug);
  isIndex=slug==='index';
  if(slug&&!isIndex&&!active&&(slug!=='feature'||!gallery.some(w=>w.id===feature))){
    history.replaceState(null,'','#'+section+'/index');
    isIndex=true;
  }
  if(!slug)store[section]=0;
  if(slug==='feature')store[section]=Math.max(0,gallery.findIndex(w=>w.id===feature));
  if(viewer.open)viewer.close();
  if(about.open)about.close();
  release(document);
  [detail,grid,steps,stage].forEach(el=>el.replaceChildren());
  document.body.className=active?'detail':isIndex?'index':'home';
  document.title=(active?active.name+' · ':'')+displayName[section]+' · Portfolio';
  $('#section-name').textContent=displayName[section];
  $$('nav a').forEach(a=>{
    if(a.dataset.type===section)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
    a.href='#'+a.dataset.type+(isIndex?'/index':'');
  });
  indexButton.setAttribute('aria-pressed',isIndex);
  const title=isIndex?'沉浸浏览':'作品索引';
  indexButton.setAttribute('aria-label',title);
  indexButton.innerHTML=icon(isIndex?'scene':'tiled')+'<span>'+title+'</span>';
  detail.hidden=!active;grid.hidden=!isIndex;layout.hidden=!!active||isIndex;
  window.scrollTo(0,0);
  if(active){
    store[section]=gallery.indexOf(active);
    seriesPage(active);
    if(feature==='live')$('.live-photo',detail)?.scrollIntoView({block:'start'});
    else if(/^[1-9]\d*$/.test(feature)&&Number(feature)<=active.frames.length){
      $$('.photograph',detail)[Number(feature)-1]?.scrollIntoView({block:'center'});
    }
  }else if(isIndex){
    seriesIndex();
    window.scrollTo(0,history.state?.indexY||0);
  }else{
    drawStrip();displayCover();
  }
}
function go(hash, transition=false, replace=false, state={}) {
  const update=()=>{
    if(location.hash!==hash) history[replace?'replaceState':'pushState'](state,'',hash);
    render();
  };
  if(transition)animateLayout(update); else update();
}
function enterProject(w){
  if(isIndex)history.replaceState({indexY:scrollY},'',location.href);
  go(projectURL(w),false,false,{fromList:true});
}
function leaveProject(){
  if(history.state?.fromList)history.back();
  else go(featureHash(store[section]),false,true);
}
history.scrollRestoration='manual';
window.addEventListener('popstate',render);
document.addEventListener('click',e=>{
  const link=e.target.closest('a[href^="#"]');
  if(!link||e.defaultPrevented||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  e.preventDefault();
  if(link.matches('.brand'))store.personal=0;
  const w=works.find(item=>link.hash===projectURL(item));
  if(link.matches('.next-project'))go(link.hash,false,true,history.state);
  else if(w)enterProject(w);
  else go(link.hash);
});
indexButton.onclick=()=>go(isIndex?featureHash(store[section]):'#'+section+'/index',true,true);
$('.actions .back').onclick=()=>switchTo(store[section]-1);
$('.actions .forward').onclick=()=>switchTo(store[section]+1);
$('#info').onclick=()=>{stopPreview();about.showModal();syncLive()};
about.addEventListener('close',syncLive);
$('.info-close').onclick=()=>about.close();
about.onclick=e=>{
  if(e.target===about){
    const r=about.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)about.close();
  }
};
let start=null;
stage.onpointerdown=e=>{
  if(e.isPrimary&&e.button===0) start={x:e.clientX,y:e.clientY,id:e.pointerId};
};
window.addEventListener('pointercancel',()=>start=null);
window.addEventListener('pointerup',e=>{
  if(!start||start.id!==e.pointerId)return;
  const dx=e.clientX-start.x, dy=e.clientY-start.y;
  start=null;
  if(Math.abs(dx)>42&&Math.abs(dx)>1.3*Math.abs(dy)){
    ignoreUntil=performance.now()+350;
    switchTo(store[section]+(dx>0?-1:1));
  }
});
let lastWheel=0;
stage.addEventListener('wheel',e=>{
  if(e.ctrlKey||Math.abs(e.deltaX)<Math.abs(e.deltaY)||Math.abs(e.deltaX)<4)return;
  e.preventDefault();
  if(performance.now()-lastWheel>550)switchTo(store[section]+Math.sign(e.deltaX));
  lastWheel=performance.now();
},{passive:false});

// Projects share one player. The original clips retain their native sound and controls.
function filmBlock(w) {
  const films=w.films;
  if(!films)return '';
  return '<section class="cinema" aria-label="'+w.name+'短片">'+
    '<div class="screen"><video playsinline preload="metadata"></video><button class="play-film">'+icon('play')+'</button></div>'+
    '<div class="playlist">'+ films.map((f,i)=>'<button class="chapter" aria-label="播放短片 '+f.label+'">'+
       '<img alt="" src="'+file(f,'jpg')+'"><span class="chapter-text"><small>FILM '+pad(i+1)+' / '+f.time+'</small>'+f.label+'</span></button>').join('')+'</div></section>';
}
function initPlayer(w){
  const video=$('.screen video'), play=$('.play-film'), panels=$$('.chapter');
  let current=-1;
  function playback(){
    play.hidden=true;
    video.controls=true;
    video.play().catch(()=>{if(video.paused)play.hidden=false});
  }
  function load(i){
    const f=w.films[i];
    panels.forEach((el,index)=>el.setAttribute('aria-pressed',index===i));
    current=i;
    video.setAttribute('aria-label',w.name+' · '+f.label);
    play.setAttribute('aria-label','播放 '+f.label+' '+f.time);
    video.poster=file(f,'jpg');
    video.src=file(f);
    video.controls=false;
    play.hidden=false;
  }
  play.onclick=playback;
  video.onclick=()=>{if(!video.controls)playback()};
  video.onended=()=>{video.controls=false;play.hidden=false};
  video.onplay=()=>{play.hidden=true;video.controls=true};
  panels.forEach((el,i)=>el.onclick=()=>{
    if(current!==i)load(i);
    else video.currentTime=0;
    playback();
  });
  load(0);
}
function seriesPage(w){
  const next=gallery[cycle(store[section]+1,gallery.length)];
  let counter=0;
  const rows=w.rows.map((row,idx)=>{
    const items=row.map(code=>{
      const [width,height]=dimensions[code], n=counter++;
      const live=liveKeys.has(code);
      const photo='<button class="photograph" data-frame="'+n+'" aria-label="放大第'+(n+1)+'幅，'+altFor(code)+'" style="--ratio:'+width/height+'">'+image(code,!live,idx>0||!!w.films)+
        '<span class="mag" aria-hidden="true">'+icon('lens')+'</span></button>';
      return live?'<figure class="live-photo" data-live="'+code+'" style="--ratio:'+width/height+'">'+photo+'</figure>':photo;
    }).join('');
    return '<div class="picture-row row-'+(idx+1)+(row.length>1?' pair':' full')+'">'+items+'</div>';
  }).join('');
  detail.className=w.id;
  detail.innerHTML='<div class="subline"><button class="return">'+icon('long')+'返回'+w.section+'</button>'+
    '<span>'+w.name+'</span><button class="all-images">'+icon('tiled')+'图片总览</button></div>'+filmBlock(w)+
    '<div class="detail-head"><div class="lead"><div><small>'+mediaCount(w)+'</small><h2>'+w.name+'</h2></div><p>'+w.intro+'</p></div></div>'+
    '<div class="spread">'+rows+'</div>'+
    '<div class="endbar"><button class="return">'+icon('long')+'返回'+w.section+'</button><a class="next-project" href="'+projectURL(next)+'"><div><small>下一系列</small><strong>'+next.name+'</strong></div>'+
    '<div class="mini" style="--pos:'+pos[next.cover]+'">'+image(next.tile,false,true)+'</div>'+icon('long')+'</a></div>';
  if(w.films)initPlayer(w);
  $$('.live-photo',detail).forEach(figure=>mountLive($('.photograph',figure),figure.dataset.live,'page'));
  $$('.return',detail).forEach(btn=>btn.onclick=leaveProject);
  $('.all-images').onclick=()=>openGallery(w,0,true);
  $$('.photograph',detail).forEach(btn=>btn.onclick=()=>openGallery(w,+btn.dataset.frame));
  detail.tabIndex=-1;detail.focus({preventScroll:true});
}

const canvas=$('.canvas'),full=$('.gallery-art'),fullImage=$('img',full),strip=$('.framestrip'),overview=$('.overview');
let frames=[], frameIndex=0, tiled=false;
let enlarged=false,panX=0,panY=0,pointer=null;
function pan(x,y){
  const limitX=Math.max(0,(full.offsetWidth*2.2-canvas.clientWidth)/2);
  const limitY=Math.max(0,(full.offsetHeight*2.2-canvas.clientHeight)/2);
  panX=Math.min(limitX,Math.max(-limitX,x));panY=Math.min(limitY,Math.max(-limitY,y));
  full.style.transform='translate3d('+panX+'px,'+panY+'px,0) scale('+(enlarged?2.2:1)+')';
}
function zoom(value,point){
  enlarged=value; canvas.classList.toggle('zoomed',value);
  $('.zoom use').setAttribute('href',value?'#less':'#lens');
  $('.zoom').setAttribute('aria-label',value?'缩小图片':'放大图片');
  const area=canvas.getBoundingClientRect();
  pan(value&&point?(area.width/2+area.left-point.x)*1.2:0,value&&point?(area.height/2+area.top-point.y)*1.2:0);
}
function openGallery(w, n, gridMode=false){
  $('video',detail)?.pause();
  frames=w.frames;viewer.dataset.series=w.id;
  $('.view-label').textContent=w.name;
  strip.innerHTML=frames.map((code,i)=>'<button style="view-transition-name:frame-'+code+'" aria-label="第'+(i+1)+'幅，'+altFor(code)+'">'+image(code,false)+'</button>').join('');
  $$('button',strip).forEach((button,i)=>button.onclick=()=>{
    if(tiled)toggleOverview(i);else showFrame(i);
  });
  viewer.showModal();
  syncLive();
  strip.scrollTop=strip.scrollLeft=0;
  setTiled(gridMode,n);
}
function centerFrame(smooth=false){
  const item=strip.children[frameIndex];
  if(!item||tiled)return;
  strip.scrollTo({left:item.offsetLeft+(item.offsetWidth-strip.clientWidth)/2,top:0,behavior:smooth&&!motion.matches?'smooth':'instant'});
}
function showFrame(n){
  galleryPlayer?.destroy();galleryPlayer=null;
  frameIndex=cycle(n,frames.length);
  const code=frames[frameIndex];
  $('.view-count').textContent=pad(frameIndex+1)+' / '+pad(frames.length);
  $$('button',strip).forEach((btn,i)=>{
    btn.setAttribute('aria-pressed',i===frameIndex);
    btn.style.viewTransitionName=tiled||i!==frameIndex?'frame-'+frames[i]:'none';
  });
  full.style.viewTransitionName=tiled?'none':'frame-'+code;
  if(tiled)return;
  fullImage.alt=altFor(code);
  const [width,height]=dimensions[code];
  full.style.width='min(97%,'+(100*width/height)+'cqh)';
  full.style.aspectRatio=width+'/'+height;
  fullImage.src=pathFor(code);
  if(liveKeys.has(code))galleryPlayer=mountLive(full,code,'viewer');
  zoom(false);
  centerFrame(true);
  if(!motion.matches&&!previousTransition)full.animate([{opacity:.45},{opacity:1}],{duration:280});
}
function setTiled(value,n){
  tiled=value;
  viewer.classList.toggle('all',value);
  overview.setAttribute('aria-pressed',value);
  const label=tiled?'单张浏览':'图片总览';
  overview.setAttribute('aria-label',label);
  overview.innerHTML=icon(tiled?'scene':'tiled')+'<span>'+label+'</span>';
  showFrame(n);
  if(value) {
    const item=strip.children[n];
    strip.scrollTop=item.offsetTop+(item.offsetHeight-strip.clientHeight)/2;
  }else centerFrame();
}
function toggleOverview(n=frameIndex){
  animateLayout(()=>setTiled(!tiled,n));
}
overview.onclick=()=>toggleOverview();
$('.view-close').onclick=()=>viewer.close();
$('.zoom').onclick=()=>zoom(!enlarged);
$('.light-bottom .back').onclick=()=>showFrame(frameIndex-1);
$('.light-bottom .forward').onclick=()=>showFrame(frameIndex+1);
canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary)return;
  pointer={x:e.clientX,y:e.clientY,id:e.pointerId,px:panX,py:panY,onImage:e.target===full};
  canvas.setPointerCapture(e.pointerId);canvas.classList.add('panning');
});
canvas.addEventListener('pointermove',e=>{
  if(pointer&&pointer.id===e.pointerId&&enlarged)pan(pointer.px+e.clientX-pointer.x,pointer.py+e.clientY-pointer.y);
});
canvas.addEventListener('pointerup',e=>{
  if(!pointer||pointer.id!==e.pointerId)return;
  const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
  canvas.classList.remove('panning');
  if(Math.hypot(dx,dy)<7){
    if(pointer.onImage||enlarged)zoom(!enlarged,pointer);else viewer.close();
  }else if(!enlarged&&Math.abs(dx)>35&&Math.abs(dx)>Math.abs(dy))showFrame(frameIndex+(dx>0?-1:1));
  else if(!enlarged&&dy>80&&Math.abs(dx)<dy*.5)viewer.close();
  pointer=null;
});
canvas.onpointercancel=()=>{pointer=null;canvas.classList.remove('panning')};
viewer.addEventListener('close',()=>{
  galleryPlayer?.destroy();galleryPlayer=null;
  pointer=null;zoom(false);fullImage.removeAttribute('src');strip.replaceChildren();
  syncLive();
});
window.addEventListener('resize',()=>{if(viewer.open){zoom(false);centerFrame()}});
document.addEventListener('visibilitychange',()=>{
  syncLive();
  if(document.hidden){
    const current=$('.scene:last-child video:not(.live-video)',stage);
    resumeClip=current&&!current.paused?current:null;
    $$('video').forEach(v=>v.pause());
  }else if(resumeClip){
    if(resumeClip.isConnected&&!about.open)resumeClip.play().catch(()=>{});
    resumeClip=null;
  }
});
document.addEventListener('keydown',e=>{
  if(about.open||e.altKey||e.metaKey||e.ctrlKey)return;
  const offset=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
  if(viewer.open){
    if(tiled)return;
    if(offset){e.preventDefault();showFrame(frameIndex+offset)}
    if(e.key==='+'||e.key==='='||e.key==='-')zoom(e.key!=='-');
  }else if(active){
    if(e.key==='Escape'&&!document.fullscreenElement)leaveProject();
  }else if(isIndex){
    if(e.key==='Escape')indexButton.click();
  }else if(offset){
    e.preventDefault();switchTo(store[section]+offset);
  }
});
render();
