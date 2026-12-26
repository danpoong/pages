"use strict";
(function(){
  var root=document.documentElement;
  var $=function(s){return document.querySelector(s)};
  var still=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var clamp=function(v){return v<0?0:v>1?1:v};
  var ease=function(v){return v*v*(3-2*v)};

  /* ---------- 스크롤에 붙은 움직임 ---------- */
  var bar=$(".bar"), open=$(".open");
  var tracks=[], lastY=window.pageYOffset;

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

  if(!still){
    root.classList.add("ready");

    // 첫 사진은 글보다 조금 늦게 올라간다
    var firstImg=$(".open-photo img");
    track(open,function(r,h){
      firstImg.style.transform="translate3d(0,"+(Math.min(h,Math.max(0,-r.top))*.1).toFixed(1)+"px,0)";
    });

    // 13일에서 내려온 선이 예식 시각과 장소를 잇는다
    var dayText=$(".day-text"), thread=$(".thread");
    glide(dayText,function(r,h){return clamp((h*.8-r.top)/(r.height*1.05))},function(t){
      thread.style.transform="scaleY("+t.toFixed(4)+")";
    });

    // 흰 여백 속 작은 창이 도시 전체로 열린다. 창 위의 여백은 다른 단락 사이와 같다
    var city=$(".city"), view=$(".city-view"), cityImg=$(".city-view img");
    glide(city,function(r,h){return clamp((h*.25-r.top)/(r.height-h*.9))},function(t){
      var q=1-ease(t), s=(20*q).toFixed(3)+"%";
      var c="inset(calc(var(--gap)*"+q.toFixed(4)+") "+s+" "+(9*q).toFixed(3)+"% "+s+")";
      view.style.webkitClipPath=c; view.style.clipPath=c;
      cityImg.style.transform="scale("+(1+.09*q).toFixed(4)+")";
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
    var seen=new IntersectionObserver(function(list){
      list.forEach(function(e){
        if(e.isIntersecting){e.target.classList.add("seen");seen.unobserve(e.target)}
      });
    },{rootMargin:"0px 0px -18% 0px",threshold:.2});
    [$(".poem"),$(".week"),$(".walk.first")].forEach(function(el){seen.observe(el)});

    var near=new IntersectionObserver(function(list){
      list.forEach(function(e){
        tracks.forEach(function(t){if(t.el===e.target)t.near=e.isIntersecting});
      });
      queue();
    },{rootMargin:"30% 0px"});
    tracks.forEach(function(t){near.observe(t.el)});
  }else{[".poem",".week",".walk.first"].forEach(function(s){$(s).classList.add("seen")})}

  var queued=false, viewH=window.innerHeight, viewW=window.innerWidth;
  function frame(){
    queued=false;
    var y=window.pageYOffset;
    var active=tracks.filter(function(t){return t.near});
    var rects=active.map(function(t){return t.el.getBoundingClientRect()});
    active.forEach(function(t,i){t.fn(rects[i],viewH)});
    if(Math.abs(y-lastY)>6){
      bar.classList.toggle("on",y<lastY&&y>open.offsetHeight*.75);
      lastY=y;
    }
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
  frame();

  var roll=$("#album"), back=$("#album-prev"), forward=$("#album-next"), position=$("#album-count");
  function step(){return roll.children[1].offsetLeft-roll.children[0].offsetLeft}
  function current(){return Math.max(0,Math.min(roll.children.length-1,Math.round(roll.scrollLeft/step())))}
  function updateAlbum(){
    var i=current(), label=(i+1)+" / "+roll.children.length;
    if(position.textContent!==label)position.textContent=label;
    back.disabled=i===0;
    forward.disabled=i===roll.children.length-1;
  }
  function moveAlbum(delta){
    roll.scrollTo({left:(current()+delta)*step(),behavior:still?"auto":"smooth"});
  }
  back.onclick=function(){moveAlbum(-1)};
  forward.onclick=function(){moveAlbum(1)};
  roll.addEventListener("scroll",updateAlbum,{passive:true});
  window.addEventListener("resize",updateAlbum);
  $(".album-bar").hidden=false;
  updateAlbum();

  /* ---------- 사진 크게 보기 ---------- */
  var P="/assets/photos/";
  var album=[["garden",[640,1080,1568],2352],["salon",[640,1080,1600,2352],1568],["lap",[640,1080,1568],2352],["shades",[640,1080,1600,2352],1568],["night",[640,1080,1600,2324],1594]];
  var viewer=$("#viewer"), reel=$("#reel"), count=$("#v-count"), prev=$("#v-prev"), next=$("#v-next");
  var behind=[$("main"),$(".last"),bar], at=0, opener=null, built=false;

  function build(){
    built=true;
    album.forEach(function(a){
      var widths=a[1], big=widths[widths.length-1];
      var fig=document.createElement("figure"), img=document.createElement("img");
      var ratio=big/a[2];
      img.alt=$(".album [data-photo="+a[0]+"] img").alt;
      img.width=big; img.height=a[2]; img.decoding="async"; img.draggable=false;
      img.dataset.sizes="min(100vw, "+(ratio*84).toFixed(0)+"vh)";
      img.dataset.srcset=widths.map(function(w){return P+a[0]+"-"+w+".webp "+w+"w"}).join(", ");
      img.dataset.src=P+a[0]+"-1080.webp";
      fig.appendChild(img); reel.appendChild(fig);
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
    viewer.hidden=false;
    root.classList.add("locked");
    behind.forEach(function(el){el.inert=true;el.setAttribute("aria-hidden","true")});
    var i=0; album.forEach(function(a,n){if(a[0]===name)i=n});
    go(i,false);
    history.pushState({viewer:1},"");
    $("#v-close").focus({preventScroll:true});
  }
  function closeViewer(){
    if(viewer.hidden)return;
    viewer.hidden=true;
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
