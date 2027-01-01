// The photo remains visible under the motion layer until a frame is playing.
const livePlayers = new Set();
const liveKeys = new Set(works.flatMap(w=>w.live || []));
let galleryPlayer;
function syncLive(){
  livePlayers.forEach(player=>player.sync());
}
function removeLive(scope){
  for(const player of livePlayers)if(scope.contains(player.host))player.destroy();
}
function mountLive(host,code,mode){
  const inViewer=mode==='viewer', leaf=mode==='leaf';
  const video=document.createElement('video');
  video.className='live-video';
  video.muted=true;
  video.defaultMuted=true;
  video.playsInline=true;
  video.loop=true;
  video.preload='none';
  video.setAttribute('aria-hidden','true');
  $('img',host).after(video);
  const control=document.createElement('button');
  control.className='live-control';
  control.type='button';
  if(inViewer)$('.view-label').after(control);
  else if(leaf)host.parentElement.append(control);
  else host.after(control);
  let visible=mode!=='page',gone=false,manual=null,preview=!inViewer,failed=false;
  const source=()=>'./films/live/'+code+(preview?'-preview':'')+'.mp4';
  function label(){
    const paused=video.paused;
    const action=failed?'重试':paused?'播放':'暂停';
    control.setAttribute('aria-label',action+'，'+altFor(code));
    control.title=action;
    control.classList.toggle('needs-play',failed||manual===false||(!manual&&(motion.matches || navigator.connection?.saveData)));
    control.innerHTML=icon(paused||failed?'play':'pause');
  }
  function sync(){
    if(gone)return;
    const enabled=manual ?? !(motion.matches || navigator.connection?.saveData);
    if(leaf){
      visible=host.getAttribute('aria-expanded')==='true';
      control.hidden=!visible;
    }
    if(failed||!enabled||!visible||document.hidden||viewer.open!==inViewer||about.open){
      video.pause();
      return;
    }
    if(!video.hasAttribute('src'))video.src=source();
    if(video.paused)video.play().catch(e=>{
      if(!gone && e.name==='NotAllowedError'){manual=false;label()}
    });
  }
  video.onplaying=()=>{video.classList.add('ready');label()};
  video.onpause=label;
  video.onerror=()=>{
    if(gone)return;
    video.pause();
    video.classList.remove('ready');
    if(!preview){
      preview=true;
      video.removeAttribute('src');
      sync();
      return;
    }
    failed=true;
    label();
  };
  control.onclick=()=>{
    manual=video.paused||failed;
    if(failed){failed=false;video.removeAttribute('src')}
    sync();
    label();
  };
  const observer=mode==='page'?new IntersectionObserver(entries=>{
    const entry=entries[entries.length-1];
    visible=entry.isIntersecting && entry.intersectionRatio>=.12;
    sync();
  },{rootMargin:'-'+$('.subline',detail).offsetHeight+'px 0px 0px',threshold:[0,.12]}):null;
  const player={host,sync,destroy(){
    if(gone)return;
    gone=true;
    observer?.disconnect();
    livePlayers.delete(player);
    video.onpause=video.onplaying=video.onerror=null;
    video.pause();video.removeAttribute('src');video.load();
    video.remove();control.remove();
  }};
  livePlayers.add(player);
  observer?.observe(host);
  label();
  sync();
  return player;
}
