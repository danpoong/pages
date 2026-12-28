"use strict";
(function(){
  var root=document.documentElement;
  var $=function(s){return document.querySelector(s)};
  var still=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var clamp=function(v){return v<0?0:v>1?1:v};
  var ease=function(v){return v*v*(3-2*v)};

  /* ---------- 예식까지 남은 시간 ---------- */
  var ceremony=invitationTime.ceremony;
  var countdown=$(".countdown"), title=$("#countdown-title"), clock=$(".clock");
  var digits=clock.querySelectorAll("b"), tick;
  function updateCountdown(){
    clearTimeout(tick);
    if(document.hidden||compact()||!Number.isFinite(ceremony))return;
    var now=invitationTime.now(), days=invitationTime.koreanDay(ceremony)-invitationTime.koreanDay(now);
    var seconds=Math.ceil((ceremony-now)/1000);
    var message=days>1?"두 사람이 부부가 되기까지":
      days===1?"내일, 저희 결혼합니다.":
      days===0?"오늘, 저희 결혼합니다.":"함께해 주셔서 감사합니다.";
    if(title.textContent!==message)title.textContent=message;
    countdown.hidden=false;
    clock.hidden=seconds<=0;
    if(seconds<=0){
      // 예식 시각이 지나면 다음 한국 자정에 한 번만 갱신한다.
      if(days===0)tick=setTimeout(updateCountdown,invitationTime.tomorrow-now);
      return;
    }
    var values=[Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60];
    digits.forEach(function(el,i){
      var value=String(values[i]).padStart(2,"0");
      if(el.textContent!==value)el.textContent=value;
    });
    tick=setTimeout(updateCountdown,1000-now%1000);
  }
  /* ---------- 같은 주소에서 한국 날짜에 맞게 안내 전환 ---------- */
  var notice=$("#new-guide"), phaseTimer;
  function compact(){return root.classList.contains("compact")}
  function showGuide(show){
    root.classList.toggle("compact",show);
    if(show)bar.classList.remove("on");
    root.classList.toggle("ready",tracks.length>0&&!show);
    var target=$(show&&root.dataset.phase!=="thanks"?"#guide":"#full");
    target.focus({preventScroll:true});
    window.scrollTo({top:0,behavior:"instant"});
    updateCountdown();
    queue();
  }
  function enterGuide(phase){
    var veil=$(".veil");
    if(veil.open){veil.classList.remove("lifting");veil.close()}
    notice.hidden=true;
    root.dataset.phase=phase;
    history.replaceState(null,"","#guide");
    showGuide(true);
  }
  function refresh(){
    clearTimeout(phaseTimer);
    if(document.hidden){clearTimeout(tick);return}
    var now=invitationTime.now(), phase=invitationTime.phaseAt(now);
    var photos=invitationTime.photoState();
    document.querySelectorAll(".photo-go").forEach(function(link){
      link.hidden=photos!=="open";
      link.href="/guestphoto"+invitationTime.previewQuery;
    });
    $(".photo-period span").hidden=photos!=="closed";
    $(".guestphoto").classList.toggle("receiving",photos==="open");
    var current=root.dataset.phase;
    if(phase==="started"&&current==="today"){
      root.dataset.phase=phase;
    }else if(phase!==current){
      // Keep reading position, open photos and unfinished forms through midnight.
      if(window.scrollY>1||root.classList.contains("locked")||
          $("form:focus-within, details[open], .map.live, .rsvp-dialog[open]")||(!invitationTime.preview&&$("form .send:disabled"))||
          $("#msg").value||$("#guest-name").value||($("#rsvp-name").value&&$("#rsvp-name").getClientRects().length)){
        notice.textContent=phase==="thanks"?"감사장 보기":"오늘의 예식 안내 보기";
        notice.hidden=false;
      }else enterGuide(phase);
    }
    updateCountdown();
    var next=phase==="before"?invitationTime.midnight:phase==="today"?ceremony:phase==="started"?invitationTime.tomorrow:invitationTime.close;
    if(next>now)phaseTimer=setTimeout(refresh,Math.min(next-now,86400000));
  }
  notice.addEventListener("click",function(){enterGuide(invitationTime.phaseAt(invitationTime.now()))});
  window.addEventListener("hashchange",function(){
    if(root.dataset.phase==="before")return;
    if(location.hash==="#guide"||!location.hash)return showGuide(true);
    if(location.hash==="#full")return showGuide(false);
    // The same #words or #way can be opened in either view. Restore that view on Back.
    if(history.state&&typeof history.state.guide==="boolean"){
      if(compact()!==history.state.guide){
        showGuide(history.state.guide);
        var target=document.getElementById(location.hash.slice(1));
        if(target)target.scrollIntoView({behavior:"instant"});
      }
    }else if(!history.state){
      history.replaceState({guide:compact()},"");
    }
  });
  document.addEventListener("visibilitychange",refresh);
  window.addEventListener("pageshow",refresh);

  /* ---------- 스크롤에 붙은 움직임 ---------- */
  var bar=$(".bar"), coverNames=$(".open-date");
  var tracks=[];

  // el이 화면 근처에 있을 때만 fn(요소 위치, 화면 높이)을 부른다
  function track(el,fn){tracks.push({el:el,fn:fn,near:true})}

  // 스크롤이 툭 멈춰도 그림은 같은 감속으로 따라와 멎는다
  function glide(el,goal,draw){
    var now=-1, at=0;
    track(el,function(r,h){
      var to=goal(r,h), time=performance.now(), gap=Math.min(50,time-at);
      at=time;
      now=now<0?to:now+(to-now)*(1-Math.exp(-gap/85));
      if(Math.abs(to-now)<.0008)now=to;
      draw(now,h);
      if(now!==to)queue();
    });
  }

  if(!still&&!compact()){
    root.classList.add("ready");

    // 첫 사진은 글보다 조금 늦게 올라간다
    var firstImg=$(".open-photo img");
    track(firstImg.parentElement,function(r,h){
      firstImg.style.transform="translate3d(0,"+(Math.min(h,Math.max(0,-r.top))*.1).toFixed(1)+"px,0)";
    });

    // 마지막 사진은 거꾸로, 화면 전체에서 작은 한 장으로 돌아간다
    var last=$(".last"), lastView=$(".last-view"), lastImg=$(".last-view img"), lastText=$(".last-text");
    glide(last,function(r,h){return clamp(-r.top/Math.max(1,r.height-h))},function(t,h){
      var p=ease(clamp(t/.86));
      var wide=window.innerWidth>h, side=(wide?29:14)*p, foot=(wide?25:30)*p;
      var c="inset("+(14*p).toFixed(2)+"% "+side.toFixed(2)+"% "+foot.toFixed(2)+"% "+side.toFixed(2)+"%)";
      lastView.style.webkitClipPath=c; lastView.style.clipPath=c;
      lastImg.style.transform="translate3d(0,"+(h*.14*p).toFixed(1)+"px,0) scale("+(1-.3*p).toFixed(4)+")";
      lastText.style.opacity=ease(clamp((t-.55)/.35));
    });
  }

  if("IntersectionObserver" in window){
    var near=new IntersectionObserver(function(list){
      list.forEach(function(e){
        tracks.forEach(function(t){if(t.el===e.target)t.near=e.isIntersecting});
      });
      queue();
    },{rootMargin:"30% 0px"});
    tracks.forEach(function(t){near.observe(t.el)});
  }

  var queued=false, viewH=window.innerHeight, viewW=window.innerWidth;
  function frame(){
    queued=false;
    if(compact()){
      bar.classList.toggle("on",root.dataset.phase!=="thanks"&&$("#guide h1").getBoundingClientRect().bottom<=0);
      return;
    }
    var pastCover=coverNames.getBoundingClientRect().bottom<=0;
    var active=tracks.filter(function(t){return t.near});
    var rects=active.map(function(t){return t.el.getBoundingClientRect()});
    active.forEach(function(t,i){t.fn(rects[i],viewH)});
    bar.classList.toggle("on",pastCover||root.dataset.phase!=="before");
  }
  function queue(){if(!queued){queued=true;requestAnimationFrame(frame)}}
  window.addEventListener("scroll",queue,{passive:true});
  window.addEventListener("resize",function(){
    // 주소창이 접히고 펴지는 정도의 높이 변화는 무시한다
    if(window.innerWidth!==viewW||Math.abs(window.innerHeight-viewH)>140){
      viewW=window.innerWidth; viewH=window.innerHeight; queue();
    }
  });
  window.addEventListener("load",queue);
  // The photo and map above the shuttle stop take their final heights in deferred scripts.
  if(location.hash==="#rides"||location.hash==="#guestphoto"){
    document.addEventListener("DOMContentLoaded",function(){
      if(location.hash==="#rides"||location.hash==="#guestphoto")$(location.hash).scrollIntoView({behavior:"instant"});
    },{once:true});
  }
  refresh();
  frame();

  /* 달력 아래에서만 재생한다. 로딩에 실패하면 기존 야경 사진을 유지한다. */
  (function(){
    var view=$(".city-view"), video=view.querySelector("video"), play=$(".city-play");
    if(still||!("IntersectionObserver" in window)||!video.canPlayType("video/mp4"))return;
    var visible=false, blocked=false, failed=false;
    function loadFilm(){
      if(!view.clientHeight)return;
      var source=view.clientWidth/view.clientHeight>=.49?"/assets/sample1/wide-v8-dusk.mp4?v=plain":"/assets/sample1/dusk-v8.mp4?v=plain";
      if(video.getAttribute("src")===source)return;
      view.classList.remove("film");
      play.hidden=true;
      blocked=failed=false;
      video.muted=true;
      video.preload="auto";
      video.src=source;
      sync();
    }
    function sync(){
      if(!video.src||failed)return;
      if(!visible||document.hidden||root.matches(".locked,.rsvp-open,.veiled,.compact")){
        video.pause();
        return;
      }
      if(blocked||video.ended||!video.paused)return;
      video.play().catch(function(error){
        if(error.name==="NotAllowedError"&&!failed){
          blocked=true;
          play.textContent="영상 재생";
          play.hidden=false;
        }
      });
    }
    play.addEventListener("click",function(){
      if(!visible)view.scrollIntoView({block:"center",behavior:"instant"});
      if(video.ended)video.currentTime=0;
      blocked=false;
      sync();
    });
    video.addEventListener("loadeddata",function(){view.classList.add("film")});
    video.addEventListener("playing",function(){play.hidden=true});
    video.addEventListener("ended",function(){
      play.textContent="다시 보기";
      play.hidden=false;
    });
    video.addEventListener("error",function(){
      failed=true;
      view.classList.remove("film");
      play.hidden=true;
    });
    // 표지와 달력을 먼저 불러오고, 영상이 가까워질 때만 한 가지 크기를 받는다.
    var preload=new IntersectionObserver(function(entries){
      if(!entries[0].isIntersecting)return;
      preload.disconnect();
      loadFilm();
      if("ResizeObserver" in window)new ResizeObserver(loadFilm).observe(view);
    },{rootMargin:Math.round(innerHeight*.85)+"px 0px"});
    preload.observe(view);
    new IntersectionObserver(function(entries){
      visible=entries[entries.length-1].intersectionRatio>=.72;
      sync();
    },{threshold:.72}).observe(view);
    document.addEventListener("visibilitychange",sync);
    new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:["class"]});
  })();

  /* ---------- 사진 크게 보기 ---------- */
  var album=document.querySelectorAll("#album [data-photo]");
  var viewer=$("#viewer"), reel=$("#reel"), count=$("#v-count"), prev=$("#v-prev"), next=$("#v-next");
  var behind=[$("main"),$(".last"),bar], at=0, opener=null, built=false;

  // 창가 사진 한 장만 앨범과 확대 화면에서 같은 영상을 사용한다.
  var lap=$("#album [data-photo='lap']"), replay=null, watchLap=null;
  if(lap&&!still&&"IntersectionObserver" in window){
    var film=document.createElement("video");
    if(film.canPlayType("video/mp4")){
      film.className="lap-film";
      film.muted=film.defaultMuted=film.loop=film.playsInline=true;
      film.hidden=true;
      film.disablePictureInPicture=true;
      film.setAttribute("aria-hidden","true");
      var inAlbum=false, inViewer=false, playingAt=null;
      var syncLap=function(){
        var target=viewer.hidden?(inAlbum?lap:null):(inViewer?replay:null);
        if(document.hidden||root.matches(".rsvp-open,.veiled"))target=null;
        if(target===playingAt)return;
        playingAt=target;
        if(!target){
          film.pause();
          return;
        }
        // 확대하거나 닫을 때는 보던 프레임과 재생 위치를 유지한다.
        if(film.parentNode!==target)target.appendChild(film);
        if(!film.src)film.src="/assets/sample1/gallery-lap-v6.mp4";
        film.play().catch(function(){ /* 정지 사진 유지 */ });
      };
      film.addEventListener("playing",function(){if(playingAt)film.hidden=false});
      film.addEventListener("error",function(){film.hidden=true});
      watchLap=new IntersectionObserver(function(entries){
        entries.forEach(function(entry){
          if(entry.target===lap)inAlbum=entry.intersectionRatio>=.45;
          else inViewer=entry.intersectionRatio>=.85;
        });
        syncLap();
      },{threshold:[.45,.85]});
      watchLap.observe(lap);
      document.addEventListener("visibilitychange",syncLap);
      new MutationObserver(syncLap).observe(root,{attributes:true,attributeFilter:["class"]});
    }
  }

  function build(){
    built=true;
    var lastPhoto=$(".last-view").dataset.photo;
    album.forEach(function(a){
      var source=a.querySelector("img");
      var fig=document.createElement("figure"), img=document.createElement("img");
      img.alt=source.alt;
      img.width=Number(source.getAttribute("width"));
      img.height=Number(source.getAttribute("height"));
      img.decoding="async"; img.draggable=false;
      img.dataset.sizes="min(100vw, "+(img.width/img.height*84).toFixed(0)+"vh)";
      img.dataset.srcset=source.srcset;
      img.dataset.src=source.src;
      fig.appendChild(img);
      if(a===lap&&watchLap){
        fig.className="lap-shot";
        replay=document.createElement("button");
        replay.type="button";
        replay.setAttribute("aria-label","창가 사진 다시 재생");
        replay.addEventListener("click",function(){
          if(film.parentNode!==replay)return;
          film.currentTime=0;
          film.play().catch(function(){});
        });
        fig.appendChild(replay);
        watchLap.observe(fig);
      }
      if(a.dataset.photo===lastPhoto){
        fig.className="last-shot";
        fig.appendChild($("#farewell").content.cloneNode(true));
      }
      reel.appendChild(fig);
    });
  }
  function load(i){
    var fig=reel.children[i], img=fig&&fig.firstChild;
    if(!img||img.src)return;
    img.sizes=img.dataset.sizes; img.srcset=img.dataset.srcset; img.src=img.dataset.src;
  }
  function show(i){
    at=i; load(i); load(i+1); load(i-1);
    count.textContent=(i+1)+" / "+album.length;
    prev.disabled=i===0; next.disabled=i===album.length-1;
  }
  function go(i,smooth){
    i=Math.max(0,Math.min(album.length-1,i));
    var left=i*reel.clientWidth;
    if(smooth&&!still&&"scrollBehavior" in root.style)reel.scrollTo({left:left,behavior:"smooth"});
    else reel.scrollLeft=left;
    show(i);
  }
  function openViewer(name,from){
    if(!built)build();
    opener=from;
    viewer.classList.toggle("from-ending",from.classList.contains("last-view"));
    viewer.hidden=false;
    root.classList.add("locked");
    behind.forEach(function(el){el.inert=true;el.setAttribute("aria-hidden","true")});
    var i=0; album.forEach(function(a,n){if(a.dataset.photo===name)i=n});
    go(i,false);
    if(watchLap){
      inViewer=album[i]===lap;
      syncLap();
    }
    history.pushState({viewer:1},"");
    $("#v-close").focus({preventScroll:true});
  }
  function closeViewer(){
    if(viewer.hidden)return;
    viewer.hidden=true;
    if(watchLap){
      inViewer=false;
      syncLap();
    }
    root.classList.remove("locked");
    behind.forEach(function(el){el.inert=false;el.removeAttribute("aria-hidden")});
    if(opener)opener.focus({preventScroll:true});
  }
  if(history.state&&history.state.viewer)history.replaceState(null,"");
  window.addEventListener("popstate",closeViewer);
  [].forEach.call(document.querySelectorAll("[data-photo]"),function(a){
    a.addEventListener("click",function(e){
      if(e.metaKey||e.ctrlKey||e.shiftKey)return;
      e.preventDefault(); openViewer(a.dataset.photo,a);
    });
  });
  $("#v-close").addEventListener("click",function(){history.back()});
  prev.addEventListener("click",function(){go(at-1,true)});
  next.addEventListener("click",function(){go(at+1,true)});
  var settle;
  reel.addEventListener("scroll",function(){
    clearTimeout(settle);
    settle=setTimeout(function(){
      var i=Math.round(reel.scrollLeft/Math.max(1,reel.clientWidth));
      if(i!==at&&!viewer.hidden)show(i);
    },70);
  },{passive:true});
  window.addEventListener("resize",function(){if(!viewer.hidden)go(at,false)});
  document.addEventListener("keydown",function(e){
    if(viewer.hidden)return;
    if(e.key==="Escape"){e.preventDefault();history.back()}
    else if(e.key==="ArrowLeft"){e.preventDefault();go(at-1,true)}
    else if(e.key==="ArrowRight"){e.preventDefault();go(at+1,true)}
    else if(e.key==="Tab"){
      var f=[prev,next,$("#v-close")].filter(function(b){return !b.disabled});
      if(replay&&album[at]===lap)f.unshift(replay);
      var n=f.indexOf(document.activeElement);
      e.preventDefault(); f[(n+(e.shiftKey?-1:1)+f.length)%f.length].focus();
    }
  });

  /* ---------- 주소 복사 ---------- */
  var address="서울특별시 강남구 언주로126길 23", copyBtn=$("#copy"), copyStatus=$("#copy-status");
  copyBtn.hidden=false;
  function oldCopy(){
    var t=document.createElement("textarea"), ok=false;
    t.value=address; t.readOnly=true;
    t.style.cssText="position:fixed;top:0;left:0;width:1px;height:1px;min-height:0;padding:0;border:0;opacity:0;font-size:16px";
    document.body.appendChild(t);
    t.focus({preventScroll:true}); t.select(); t.setSelectionRange(0,address.length);
    try{ok=document.execCommand("copy")}catch(e){}
    t.remove(); copyBtn.focus({preventScroll:true});
    return ok;
  }
  function copied(ok){
    if(ok){copyStatus.textContent="주소를 복사했어요.";return}
    copyStatus.textContent="위 주소를 길게 눌러 복사해 주세요.";
    var range=document.createRange(), s=getSelection();
    range.selectNodeContents($("#addr")); s.removeAllRanges(); s.addRange(range);
  }
  copyBtn.addEventListener("click",function(){
    if(navigator.clipboard&&navigator.clipboard.writeText){
      navigator.clipboard.writeText(address).then(function(){copied(true)},function(){copied(oldCopy())});
    }else copied(oldCopy());
  });

  /* ---------- 덕담 ---------- */
  function guestId(){
    if(typeof crypto.randomUUID==="function")return crypto.randomUUID();
    var bytes=crypto.getRandomValues(new Uint8Array(16));
    bytes[6]=(bytes[6]&15)|64;
    bytes[8]=(bytes[8]&63)|128;
    var hex=Array.from(bytes,function(b){return ("0"+b.toString(16)).slice(-2)}).join("");
    return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join("-");
  }
  var pendingGuest, edition="sample1";
  if(invitationTime.preview){
    $("#guest-submit").disabled=true;
    $("#guest-submit").textContent="미리보기에서는 덕담이 전송되지 않아요";
  }
  $("#guest").addEventListener("submit",async function(e){
    e.preventDefault();
    var form=e.currentTarget, button=$("#guest-submit"), status=$("#guest-status");
    if(button.disabled)return;
    var name=$("#guest-name").value.trim(), message=$("#msg").value.trim(), timeout;
    if(!name||!message){status.textContent="이름과 덕담을 모두 적어 주세요.";return}
    button.disabled=true;
    status.textContent="덕담을 보내고 있어요…";
    try{
      if(!pendingGuest||pendingGuest.name!==name||pendingGuest.message!==message){
        pendingGuest={name:name,message:message,edition:edition,id:guestId()};
      }
      var controller=new AbortController();
      timeout=setTimeout(function(){controller.abort()},15000);
      var res=await fetch("/api/guestbook",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(Object.assign({},pendingGuest,{website:$("#guest-website").value})),signal:controller.signal});
      if(res.status===429){status.textContent="잠시 후 다시 시도해 주세요. 적은 글은 그대로 남아 있어요.";return}
      var data=await res.json();
      if(!res.ok||data.saved!==true)throw Error("save");
      if($("#guest-name").value.trim()===name&&$("#msg").value.trim()===message)form.reset();
      pendingGuest=null;
      status.textContent="덕담을 잘 받았어요. 따뜻한 마음 고맙습니다!";
    }catch(err){
      status.textContent="아직 저장을 확인하지 못했어요. 적은 글은 그대로 있으니 다시 눌러 주세요.";
    }finally{
      if(timeout!==undefined)clearTimeout(timeout);
      button.disabled=false;
    }
  });
})();
