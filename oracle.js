/* ===== 마음쉼터 종합관 · 코어 (저장·시간·프로필) ===== */
(function(){
'use strict';
const OR=window.OR||(window.OR={});
const OD=window.OD;

/* ---------- 저장소 ---------- */
const LS={
  get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v);}catch(e){return d;}},
  set(k,v){try{localStorage.setItem(k,v==null?'':JSON.stringify(v));}catch(e){}},
  del(k){try{localStorage.removeItem(k);}catch(e){}}
};
OR.LS=LS;
OR.KEYS={profiles:'maeum.oracle.profiles',active:'maeum.oracle.active',key:'maeum.oracle.key',model:'maeum.oracle.model',house:'maeum.oracle.house',lastTab:'maeum.oracle.tab'};

/* ---------- 시간대 ---------- */
const pad=n=>String(n).padStart(2,'0');
function tzOffsetMin(tz,utcMs){
  try{
    const dtf=new Intl.DateTimeFormat('en-US',{timeZone:tz,hour12:false,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'});
    const p={};for(const x of dtf.formatToParts(new Date(utcMs)))p[x.type]=x.value;
    let h=parseInt(p.hour,10);if(h===24)h=0;
    const asUTC=Date.UTC(+p.year,+p.month-1,+p.day,h,+p.minute,+p.second);
    return Math.round((asUTC-Math.floor(utcMs/1000)*1000)/60000);
  }catch(e){return 0;}
}
/* 지역 표준시 → UTC. 과거 서머타임·표준시 변천은 브라우저의 IANA tzdata를 그대로 쓴다. */
function localToUTC(y,m,d,hh,mm,tz){
  const guess=Date.UTC(y,m-1,d,hh,mm,0);
  let off=tzOffsetMin(tz,guess);
  let utc=guess-off*60000;
  const off2=tzOffsetMin(tz,utc);
  if(off2!==off){utc=guess-off2*60000;off=tzOffsetMin(tz,utc);}
  return {utc,offset:off};
}
function utcToLocal(utcMs,tz){
  const off=tzOffsetMin(tz,utcMs);
  const t=new Date(utcMs+off*60000);
  return {y:t.getUTCFullYear(),m:t.getUTCMonth()+1,d:t.getUTCDate(),hh:t.getUTCHours(),mm:t.getUTCMinutes(),offset:off};
}
function offsetLabel(min){
  const s=min<0?'-':'+',a=Math.abs(min);return 'UTC'+s+pad(Math.floor(a/60))+':'+pad(a%60);
}
/* 서머타임·표준시 변천이 있었던 해인지 (한국 1987~88, 1954~61 / 중국 1986~91) */
function dstNote(tz,y,m,d){
  const t0=Date.UTC(y,0,1),t1=Date.UTC(y+1,0,1);
  const o1=tzOffsetMin(tz,t0),o2=tzOffsetMin(tz,t1-1);
  const base=Math.min(o1,o2);
  let has=false;
  for(let t=t0;t<t1;t+=86400000*10){if(tzOffsetMin(tz,t)!==base){has=true;break;}}
  if(has)return {has:true,base};
  return {has:false,base};
}
OR.time={tzOffsetMin,localToUTC,utcToLocal,offsetLabel,dstNote};

/* ---------- 프로필 ---------- */
const DEFAULT_CITY=OD.CITIES[0];
function newProfile(name){
  return {id:'p'+Math.random().toString(36).slice(2,8),name:name||'나',y:1989,m:1,d:23,hh:12,mm:0,unknown:true,gender:'female',
    city:{n:'서울',lat:37.5665,lon:126.9780,tz:'Asia/Seoul'},manual:false,lat:37.5665,lon:126.9780,tz:'Asia/Seoul'};
}
function loadProfiles(){
  let ps=LS.get(OR.KEYS.profiles,null);
  if(!ps||!ps.length){ps=[newProfile('나')];LS.set(OR.KEYS.profiles,ps);LS.set(OR.KEYS.active,ps[0].id);}
  return ps;
}
function saveProfiles(ps){LS.set(OR.KEYS.profiles,ps);}
function activeProfile(){
  const ps=loadProfiles();const id=LS.get(OR.KEYS.active,null);
  return ps.find(p=>p.id===id)||ps[0];
}
function setActive(id){LS.set(OR.KEYS.active,id);}
function profilePoint(p){
  const lat=Number(p.manual?p.lat:p.city.lat),lon=Number(p.manual?p.lon:p.city.lon),tz=(p.manual?p.tz:p.city.tz)||'Asia/Shanghai';
  return {lat,lon,tz};
}
function profileInstant(p){
  const pt=profilePoint(p);
  const hh=p.unknown?12:p.hh,mm=p.unknown?0:p.mm;
  const t=localToUTC(p.y,p.m,p.d,hh,mm,pt.tz);
  return Object.assign({},t,{lat:pt.lat,lon:pt.lon,tz:pt.tz,hh,mm,y:p.y,m:p.m,d:p.d,unknown:!!p.unknown,name:p.name,gender:p.gender});
}
function profileLabel(p){
  const pt=profilePoint(p);
  return `${p.y}.${pad(p.m)}.${pad(p.d)} ${p.unknown?'시간 모름':pad(p.hh)+':'+pad(p.mm)} · ${p.manual?'직접 좌표':(p.city.n)} · ${p.gender==='male'?'남':'여'}`;
}
OR.profile={newProfile,loadProfiles,saveProfiles,activeProfile,setActive,profilePoint,profileInstant,profileLabel,DEFAULT_CITY};

OR.util={pad,esc:s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),deg:v=>{const d=Math.floor(v%360);const mm=(v-d)*60;return d+'°'+pad(Math.floor(mm))+"'";}};
})();
/* ===== 마음쉼터 종합관 · 서양 점성술 계산 ===== */
(function(){
'use strict';
const OR=window.OR,OD=window.OD,A=window.Astronomy;
const RAD=Math.PI/180,DEG=180/Math.PI;
const norm=d=>((d%360)+360)%360;
const BODIES=[
 {id:'sun',b:'Sun'},{id:'moon',b:'Moon'},{id:'mercury',b:'Mercury'},{id:'venus',b:'Venus'},{id:'mars',b:'Mars'},
 {id:'jupiter',b:'Jupiter'},{id:'saturn',b:'Saturn'},{id:'uranus',b:'Uranus'},{id:'neptune',b:'Neptune'},{id:'pluto',b:'Pluto'}
];
const PINFO={};OD.PLANETS.forEach((p,i)=>PINFO[p.id]=Object.assign({idx:i},p));

function makeTime(utcMs){return A.MakeTime(new Date(utcMs));}
function geoLon(body,time){
  let v;
  if(body==='Moon')v=A.GeoMoon(time);else v=A.GeoVector(A.Body[body],time,true);
  const e=A.Ecliptic(v);return norm(e.elon);
}
function bodyLon(body,time){return geoLon(body,time);}
function trueNode(time){
  const st=A.GeoMoonState(time);
  const r={x:st.x,y:st.y,z:st.z},v={x:st.vx,y:st.vy,z:st.vz}; /* EQJ 상태벡터 */
  const h={x:r.y*v.z-r.z*v.y,y:r.z*v.x-r.x*v.z,z:r.x*v.y-r.y*v.x};
  const rot=A.Rotation_EQJ_ECT(time);
  const he=A.RotateVector(rot,new A.Vector(h.x,h.y,h.z,time));
  return norm(Math.atan2(he.x,-he.y)*DEG);
}
function obliquity(time){
  const T=(time.tt-2451545.0)/36525;
  return 23.439291111 - 0.0130041667*T - 1.6388889e-7*T*T + 5.0361111e-7*T*T*T;
}
function lstHours(time,lon){return norm(A.SiderealTime(time)+lon/15);} /* 시간 단위 */
function mcLon(ramc,eps){return norm(Math.atan2(Math.sin(ramc*RAD),Math.cos(ramc*RAD)*Math.cos(eps*RAD))*DEG);}
function ascLon(ramc,eps,phi){
  const y=Math.cos(ramc*RAD);
  const x=-(Math.sin(ramc*RAD)*Math.cos(eps*RAD)+Math.tan(phi*RAD)*Math.sin(eps*RAD));
  return norm(Math.atan2(y,x)*DEG);
}
/* 황도 위의 한 점의 시간각(도). H<0이면 동쪽(떠오르는 중) */
function raOf(lon,eps){return norm(Math.atan2(Math.sin(lon*RAD)*Math.cos(eps*RAD),Math.cos(lon*RAD))*DEG);}
function decOf(lon,eps){return Math.asin(Math.sin(eps*RAD)*Math.sin(lon*RAD))*DEG;}
function hourAngle(lon,ramc,eps){let h=norm(ramc-raOf(lon,eps));if(h>180)h-=360;return h;}
/* Placidus: 각 하우스 컬스의 시간각 조건을 황도에서 수치적으로 푼다 */
function placidus(ramc,eps,phi){
  const cusps=new Array(13).fill(0);
  cusps[10]=mcLon(ramc,eps);cusps[4]=norm(cusps[10]+180);
  cusps[1]=ascLon(ramc,eps,phi);cusps[7]=norm(cusps[1]+180);
  /* 목표 시간각: 11H=-SA/3, 12H=-2SA/3, 2H=-(SA+야간반/3), 3H=-(SA+2·야간반/3) */
  const solveCusp=(kind,frac)=>{
    /* kind 'day'는 MC→ASC 구간(11,12), 'night'는 ASC→IC 구간(2,3) */
    let lon;
    if(kind==='day'){lon=norm(cusps[1]-(1-frac)*90);}
    else{lon=norm(cusps[1]+frac*90);}
    for(let i=0;i<60;i++){
      const d=decOf(lon,eps);
      const c=Math.max(-1,Math.min(1,-Math.tan(phi*RAD)*Math.tan(d*RAD)));
      const SA=Math.acos(c)*DEG,NSA=180-SA;
      const target=kind==='day'? -SA*frac : -(SA+NSA*frac);
      const err=((target-hourAngle(lon,ramc,eps))+540)%360-180;
      lon=norm(lon-Math.max(-20,Math.min(20,err))*0.85);
      if(Math.abs(err)<1e-7)break;
    }
    return lon;
  };
  cusps[11]=solveCusp('day',1/3);cusps[12]=solveCusp('day',2/3);
  cusps[2]=solveCusp('night',1/3);cusps[3]=solveCusp('night',2/3);
  cusps[5]=norm(cusps[11]+180);cusps[6]=norm(cusps[12]+180);
  cusps[8]=norm(cusps[2]+180);cusps[9]=norm(cusps[3]+180);
  return cusps;
}
function wholeSign(asc){const s=Math.floor(asc/30)*30;const c=[0];for(let i=1;i<=12;i++)c[i]=norm(s+(i-1)*30);return c;}

function signOf(lon){const i=Math.floor(norm(lon)/30);return {i,sign:OD.SIGNS[i],deg:norm(lon)-i*30};}
function houseOf(lon,cusps){
  for(let h=1;h<=12;h++){
    const a=cusps[h],b=cusps[h===12?1:h+1];
    let span=norm(b-a),off=norm(lon-a);
    if(off<span-1e-9)return h;
  }
  return 12;
}
function angleDiff(a,b){let d=Math.abs(norm(a)-norm(b));if(d>180)d=360-d;return d;}
function findAspect(lon1,lon2){
  let out=null;
  for(const asp of OD.ASPECTS){
    const sep=angleDiff(lon1,lon2);
    const orb=Math.abs(sep-asp.ang);
    if(orb<=asp.orb&&(!out||orb<out.orb))out={type:asp,orb};
  }
  return out;
}

function computeChart(instant,opts){
  opts=opts||{};
  const time=makeTime(instant.utc),phi=instant.lat,lon=instant.lon;
  const eps=obliquity(time);
  const lst=lstHours(time,lon),ramc=lst*15;
  const asc=ascLon(ramc,eps,phi),mc=mcLon(ramc,eps);
  const system=opts.house||'placidus';
  let cusps;
  try{cusps=system==='whole'?wholeSign(asc):placidus(ramc,eps,phi);}catch(e){cusps=wholeSign(asc);}
  if(cusps.some(c=>!isFinite(c)))cusps=wholeSign(asc);
  const planets=BODIES.map(B=>{
    const lonv=bodyLon(B.b,time);
    const l2=bodyLon(B.b,makeTime(instant.utc-86400000)),l1=bodyLon(B.b,makeTime(instant.utc+86400000));
    const diff=((l1-l2+540)%360)-180;
    const sg=signOf(lonv);
    return {id:B.id,name:PINFO[B.id].n,gl:PINFO[B.id].gl,key:PINFO[B.id].key,lon:lonv,sign:sg.sign,signIdx:sg.i,deg:sg.deg,retro:diff<0,house:houseOf(lonv,cusps)};
  });
  const nodeLon=trueNode(time),nsg=signOf(nodeLon);
  const node={id:'node',name:'진노드',gl:'☊',lon:nodeLon,sign:nsg.sign,signIdx:nsg.i,deg:nsg.deg,house:houseOf(nodeLon,cusps),retro:true};
  const aspects=[];
  for(let i=0;i<planets.length;i++)for(let j=i+1;j<planets.length;j++){
    const a=findAspect(planets[i].lon,planets[j].lon);
    if(a)aspects.push({a:planets[i],b:planets[j],type:a.type,orb:a.orb});
  }
  aspects.sort((x,y)=>x.orb-y.orb);
  const el={불:0,흙:0,공기:0,물:0},md={활동:0,고정:0,변통:0};
  planets.forEach(p=>{el[p.sign.el]++;md[p.sign.mode]++;});
  const ascSign=signOf(asc);
  return {instant,time,lst,ramc,eps,asc,mc,ascSign,mcSign:signOf(mc),cusps,system,planets,node,aspects,el,md,phi,lon,
    sun:planets[0],moon:planets[1]};
}

/* 오늘의 트랜짓: 지금 하늘의 행성과 출생 차트의 행성 */
function computeTransits(natal,nowMs){
  const t=makeTime(nowMs),phi=natal.phi,lon=natal.lon;
  const eps=obliquity(t),lst=lstHours(t,lon),ramc=lst*15;
  const list=[];
  for(const B of BODIES){
    const tl=bodyLon(B.b,t);
    for(const np of natal.planets){
      const a=findAspect(tl,np.lon);
      if(a&&a.orb<=2.5)list.push({t:{id:B.id,name:PINFO[B.id].n,gl:PINFO[B.id].gl,lon:tl,sign:signOf(tl).sign},n:np,type:a.type,orb:a.orb});
    }
  }
  list.sort((x,y)=>x.orb-y.orb);
  const moonLon=bodyLon('Moon',t);
  return {list:list.slice(0,8),moon:{lon:moonLon,sign:signOf(moonLon).sign,house:houseOf(moonLon,natal.cusps)},
    sun:signOf(bodyLon('Sun',t)),ramc,lst};
}

OR.astro={computeChart,computeTransits,signOf,houseOf,angleDiff,findAspect,geoLon,bodyLon,trueNode,makeTime,ascLon,mcLon,placidus,wholeSign,hourAngle,decOf,raOf,
  /* 자기검증: ASC는 지평선 위 0°, MC는 자오선(시간각 0) */
  selfTest(instant){
    const c=computeChart(instant,{});
    const ascHA=this.hourAngle(c.asc,c.ramc,c.eps),ascDec=this.decOf(c.asc,c.eps);
    const alt=Math.asin(Math.sin(instant.lat*RAD)*Math.sin(ascDec*RAD)+Math.cos(instant.lat*RAD)*Math.cos(ascDec*RAD)*Math.cos(ascHA*RAD))*DEG;
    const mcHA=this.hourAngle(c.mc,c.ramc,c.eps);
    return {ascAlt:alt,ascHA,mcHA,mc:c.mc,asc:c.asc,cusps:c.cusps.slice(1)};
  }};
})();
/* ===== 마음쉼터 종합관 · 사주명리 계산 (만세력) ===== */
(function(){
'use strict';
const OR=window.OR,OD=window.OD,A=window.Astronomy;
const RAD=Math.PI/180,DEG=180/Math.PI;
const norm=d=>((d%360)+360)%360;
const STEMS=OD.STEMS,BR=OD.BRANCHES;
const EL=OD.EL_ORDER;
const gen={목:'화',화:'토',토:'금',금:'수',수:'목'};      /* 생 */
const ctl={목:'토',토:'수',수:'화',화:'금',금:'목'};      /* 극 */

function sunLon(time){const v=A.GeoVector(A.Body.Sun,time,true);return norm(A.Ecliptic(v).elon);}
function sunLonAt(utcMs){return sunLon(A.MakeTime(new Date(utcMs)));}
/* 태양 황경이 target에 이르는 시각(UTC ms). startMs부터 limit일 안에서 탐색 */
function termTime(target,startMs,limitDays){
  try{
    const t=A.SearchSunLongitude(target,A.MakeTime(new Date(startMs)),limitDays||200);
    return t?t.date.getTime():null;
  }catch(e){return null;}
}
/* 입춘: 그 해의 315° 통과 시각 */
function ipchun(y){return termTime(315,Date.UTC(y,0,1),100);}

function jdn(y,m,d){
  const a=Math.floor((14-m)/12),y2=y+4800-a,m2=m+12*a-3;
  return d+Math.floor((153*m2+2)/5)+365*y2+Math.floor(y2/4)-Math.floor(y2/100)+Math.floor(y2/400)-32045;
}
const DAY_OFFSET=49;
function dayPillar(y,m,d){const i=((jdn(y,m,d)+DAY_OFFSET)%60+60)%60;return {stem:i%10,branch:i%12,idx:i};}
function yearPillar(y){const i=((y-4)%60+60)%60;return {stem:i%10,branch:i%12,idx:i};}
function tenGod(meStem,targetStem){
  const me=STEMS[meStem],tg=STEMS[targetStem];
  const same=me.yang===tg.yang;
  if(me.el===tg.el)return same?'비견':'겁재';
  if(gen[me.el]===tg.el)return same?'식신':'상관';
  if(ctl[me.el]===tg.el)return same?'편재':'정재';
  if(ctl[tg.el]===me.el)return same?'편관':'정관';
  return same?'편인':'정인';
}
function elCount(chars){
  const c={목:0,화:0,토:0,금:0,수:0};
  chars.forEach(x=>{if(c[x]!=null)c[x]++;});
  return c;
}
/* 진태양시: 지방항성시 − 태양의 적경 + 12h (모두 시간 단위) */
function apparentSolar(instant){
  const time=A.MakeTime(new Date(instant.utc));
  const lst=((A.SiderealTime(time)+instant.lon/15)%24+24)%24;
  const eq=A.Equator(A.Body.Sun,time,new A.Observer(instant.lat,instant.lon,0),true,true);
  const astH=((lst-eq.ra+12)%24+24)%24;
  const meanH=((instant.hh+instant.mm/60)%24+24)%24;
  let diff=astH-meanH;if(diff>12)diff-=24;if(diff<-12)diff+=24;
  return {astH,lst,ra:eq.ra,meanH,diffMin:diff*60};
}
/* 절입 경계: 태양 황경이 315°+30k 를 지나는 가장 가까운 앞/뒤 시각 */
function boundary(utc,dir){
  const f=t=>norm(sunLonAt(t)-315)%30;
  const base=f(utc);
  const step=dir>0?12*3600000:-12*3600000;
  let t0=utc,t1=utc+step;
  const wrapped=t=>dir>0?(f(t)<base-1e-6&&t>utc):(f(t)>base+1e-6&&t<utc);
  for(let i=0;i<70;i++){
    if(wrapped(t1)){
      let a=t0,b=t1;
      for(let j=0;j<40;j++){const m=(a+b)/2;if(wrapped(m))b=m;else a=m;}
      return (a+b)/2;
    }
    t0=t1;t1=t1+step;
  }
  return null;
}

function compute(instant,gender,opts){
  opts=opts||{};
  const utc=instant.utc;
  const time=A.MakeTime(new Date(utc));
  const slon=sunLon(time);
  /* 연주: 입춘 기준 */
  const y0=instant.y;
  const ip=ipchun(y0),ipPrev=ipchun(y0-1);
  let sajuYear=y0;
  if(ip!=null&&utc<ip)sajuYear=y0-1;
  else if(ip==null)sajuYear=y0;
  const yp=yearPillar(sajuYear);
  /* 월주: 태양 황경 315°(입춘)부터 30°씩 */
  const mIdx=Math.floor(norm(slon-315)/30); /* 0=인월 */
  const mStem=(yp.stem*2+2+mIdx)%10;
  const mBr=(2+mIdx)%12;
  /* 일주: 진태양시 날짜 */
  const ast=apparentSolar(instant);
  let dy=instant.y,dm=instant.m,dd=instant.d;
  /* 진태양시 날짜 보정 (자정을 넘긴 경우) */
  const astH=ast.astH;
  const clockH=instant.hh+instant.mm/60;
  const dayShift=Math.floor((astH+clockH*0)/24)||0;
  if(astH-clockH>12){const t=new Date(Date.UTC(dy,dm-1,dd)-86400000);dy=t.getUTCFullYear();dm=t.getUTCMonth()+1;dd=t.getUTCDate();}
  else if(clockH-astH>12){const t=new Date(Date.UTC(dy,dm-1,dd)+86400000);dy=t.getUTCFullYear();dm=t.getUTCMonth()+1;dd=t.getUTCDate();}
  const dp=dayPillar(dy,dm,dd);
  /* 시주 */
  let hp=null,hBrIdx=null;
  if(!instant.unknown){
    hBrIdx=Math.floor(((astH+1)%24)/2)%12;
    const hStem=((dp.stem%5)*2+hBrIdx)%10;
    hp={stem:hStem,branch:hBrIdx};
  }
  /* 팔자 */
  const chars={
    y:[STEMS[yp.stem].el,BR[yp.branch].el],
    m:[STEMS[mStem].el,BR[mBr].el],
    d:[STEMS[dp.stem].el,BR[dp.branch].el],
    h:hp?[STEMS[hp.stem].el,BR[hp.branch].el]:null
  };
  const flat=[];['y','m','d','h'].forEach(k=>{if(chars[k])flat.push(...chars[k]);});
  const el=elCount(flat);
  /* 지장간 포함 가중치(본기 1, 나머지 0.5) */
  const elW={목:0,화:0,토:0,금:0,수:0};
  const pillars=[{k:'y',stem:yp.stem,branch:yp.branch},{k:'m',stem:mStem,branch:mBr},{k:'d',stem:dp.stem,branch:dp.branch}];
  if(hp)pillars.push({k:'h',stem:hp.stem,branch:hp.branch});
  pillars.forEach(p=>{
    elW[STEMS[p.stem].el]+=1;
    const hs=BR[p.branch].hidden;
    hs.forEach((h,i)=>{const si=STEMS.findIndex(s=>s.n===h);if(si>=0)elW[STEMS[si].el]+=(i===0?1:0.5);});
  });
  /* 십신 */
  const gods=[];
  pillars.forEach(p=>{
    gods.push({pillar:p.k,pos:'천간',name:tenGod(dp.stem,p.stem)});
    const main=BR[p.branch].hidden[0];
    const si=STEMS.findIndex(s=>s.n===main);
    gods.push({pillar:p.k,pos:'지지·'+BR[p.branch].n,hidden:main,name:tenGod(dp.stem,si)});
  });
  /* 일간 강약: 월령 중심의 간이 점수 */
  const me=STEMS[dp.stem];
  let score=0;
  const monthEl=BR[mBr].el;
  if(monthEl===me.el)score+=3;
  else if(gen[monthEl]===me.el)score+=2;
  else if(gen[me.el]===monthEl)score-=1;
  else if(ctl[me.el]===monthEl)score-=1.5;
  else if(ctl[monthEl]===me.el)score-=2;
  flat.forEach(e=>{
    if(e===me.el)score+=0.8;
    else if(gen[e]===me.el)score+=0.7;
    else if(ctl[e]===me.el)score-=0.6;
    else if(gen[me.el]===e)score-=0.4;
    else score-=0.5;
  });
  const strength=score>=2.2?'신강':(score<=-1.2?'신약':'중화');
  /* 대운 */
  const forward=(STEMS[yp.stem].yang&&gender==='male')||(!STEMS[yp.stem].yang&&gender==='female');
  let target=null;
  if(forward){
    target=boundary(utc,1);
  }else{
    target=boundary(utc,-1);
  }
  let daeunStart=null,daeunDir=forward?'순행':'역행';
  if(target){
    const days=Math.abs(target-utc)/86400000;
    const totalM=days*4; /* 1일=4개월 */
    daeunStart={years:Math.floor(totalM/12),months:Math.round(totalM%12)};
  }
  const daeunList=[];
  if(daeunStart){
    for(let i=0;i<10;i++){
      const st=(mStem+(forward?i+1:-(i+1))+120)%10;
      const br=(mBr+(forward?i+1:-(i+1))+120)%12;
      daeunList.push({age:daeunStart.years+i*10,stem:st,branch:br,from:instant.y+daeunStart.years+i*10,to:instant.y+daeunStart.years+i*10+9});
    }
  }
  /* 세운·일진 */
  const today=new Date();
  const nowMs=Date.now();
  const nowLocal=OR.time.utcToLocal(nowMs,'Asia/Shanghai');
  const sYear=(()=>{const ipNow=ipchun(nowLocal.y);return (ipNow!=null&&nowMs<ipNow)?nowLocal.y-1:nowLocal.y;})();
  const seun=yearPillar(sYear);
  const iljin=dayPillar(nowLocal.y,nowLocal.m,nowLocal.d);
  return {instant,slon,sajuYear,yp,mStem,mBr,mIdx,dp,hp,hBrIdx,pillars,chars,el,elW,gas:elW,strength:{label:strength,score},
    gods,forward,daeunDir,daeunStart,daeun:daeunList,seun,iljin,seunYear:sYear,
    ast,sunSign:Math.floor(slon/30)};
}
OR.saju={compute,tenGod,dayPillar,yearPillar,jdn,termTime,ipchun,sunLon,sunLonAt,apparentSolar};
})();
/* ===== 마음쉼터 종합관 · 자미두수 (iztro) ===== */
(function(){
'use strict';
const OR=window.OR,IZ=window.iztro;
function hourIndex(hh,mm,unknown){
  if(unknown)return 6;
  const h=hh+mm/60;
  if(h>=23)return 12;          /* 만자시 */
  return Math.floor((h+1)/2)%12; /* 0: 00-01 … 11: 21-23 */
}
function compute(instant,gender,name){
  if(!IZ||!IZ.astro)throw new Error('iztro를 불러오지 못했습니다.');
  const hIdx=hourIndex(instant.hh,instant.mm,instant.unknown);
  const dateStr=instant.y+'-'+instant.m+'-'+instant.d;
  let chart=null,err=null;
  for(const g of [gender==='male'?'male':'female','female','male']){
    try{chart=IZ.astro.bySolar(dateStr,hIdx,g,true,'ko-KR');break;}catch(e){err=e;}
  }
  if(!chart)throw err||new Error('자미두수 계산 실패');
  const now=new Date();
  let horo=null;
  try{horo=chart.horoscope(now);}catch(e){}
  const pname={palace:chart.palace,soul:chart.soul,body:chart.body};
  const palaces=chart.palaces.map(p=>({
    idx:p.index,branch:(2+p.index)%12,name:p.name,stem:p.heavenlyStem,
    major:p.majorStars||[],minor:p.minorStars||[],adj:p.adjectiveStars||[],
    body:p.isBodyPalace,origin:p.isOriginalPalace,
    decadal:p.decadal,ages:p.ages,changsheng:p.changsheng12
  }));
  let dec=null,yr=null;
  if(horo){
    const dp=chart.palaces[horo.decadal.index];
    dec={range:(dp&&dp.decadal&&dp.decadal.range)||[horo.decadal.age&&horo.decadal.age.nominalAge||0,0],stem:horo.decadal.heavenlyStem,branch:horo.decadal.earthlyBranch,
      palace:dp?dp.name:'',mutagen:horo.decadal.mutagen,age:horo.age};
    const yp=chart.palaces[horo.yearly.index];
    yr={stem:horo.yearly.heavenlyStem,branch:horo.yearly.earthlyBranch,palace:yp?yp.name:'',mutagen:horo.yearly.mutagen,age:horo.yearly.age};
  }
  return {chart,horo,palaces,dec,yr,hIdx,dateStr,
    lunar:chart.lunarDate,chinese:chart.chineseDate,time:chart.time,timeRange:chart.timeRange,
    five:chart.fiveElementsClass,soul:chart.soul,body:chart.body,sign:chart.sign,zodiac:chart.zodiac,
    soulBranch:chart.earthlyBranchOfSoulPalace,bodyBranch:chart.earthlyBranchOfBodyPalace};
}
/* 자미두수 12궁 배치: 4×4 테두리 (지지 순서) */
const GRID=[[5,6,7,8],[4,null,null,9],[3,null,null,10],[2,1,0,11]];
const BR_NAME=['자','축','인','묘','진','사','오','미','신','유','술','해'];
OR.ziwei={compute,GRID,BR_NAME,hourIndex};
})();
/* ===== 마음쉼터 종합관 · 해석 문장 ===== */
(function(){
'use strict';
const OR=window.OR,OD=window.OD;
const S=OD.SIGNS;
const fmtDeg=d=>{const x=Math.floor(d),m=Math.round((d-x)*60);return x+'°'+(m<10?'0':'')+m+"'";};
const el=OD.ELEM;

/* ---------- 점성술 ---------- */
function astro(c,tr){
  const sun=c.planets[0],moon=c.planets[1],asc=c.ascSign;
  const out=[];
  out.push({h:'Big 3',p:[
    `태양은 ${sun.sign.n} ${fmtDeg(sun.deg)}. ${OD.PS[0][sun.signIdx]}. 겉으로 드러나는 정체성과 삶의 방향이 여기에 있습니다.`,
    `달은 ${moon.sign.n} ${fmtDeg(moon.deg)} ${moon.house}하우스. ${OD.PS[1][moon.signIdx]}. 감정이 안심하는 방식과 가까운 사람에게 기대는 방식입니다.`,
    `상승궁은 ${asc.sign.n} ${fmtDeg(asc.deg)}. ${asc.sign.asc} ${asc.sign.gift}이 첫인상으로 먼저 나옵니다.`
  ]});
  const order=Object.keys(c.el).sort((a,b)=>c.el[b]-c.el[a]);
  const many=order[0],few=order[order.length-1];
  const modeOrder=Object.keys(c.md).sort((a,b)=>c.md[b]-c.md[a]);
  out.push({h:'원소 균형',p:[
    `${many} ${c.el[many]} · ${order[1]} ${c.el[order[1]]} · ${order[2]} ${c.el[order[2]]} · ${few} ${c.el[few]}. ${el[many].k}이(가) 중심을 잡고, ${el[few].k}은 상대적으로 적습니다.`,
    `${modeOrder[0]} ${c.md[modeOrder[0]]}개로 ${OD.MODE[modeOrder[0]].k}이(가) 강합니다. ${c.md[modeOrder[0]]>=5?'한 방향으로 오래 밀어붙이는 힘이 크지만, 전환이 늦어질 수 있습니다.':'여러 힘이 고르게 섞여 있습니다.'}`
  ]});
  const hs={};c.planets.forEach(p=>hs[p.house]=(hs[p.house]||0)+1);
  const htop=Object.keys(hs).sort((a,b)=>hs[b]-hs[a])[0];
  if(hs[htop]>=3){
    const H=OD.HOUSES[htop-1];
    out.push({h:'하우스 강조',p:[`${htop}하우스에 행성 ${hs[htop]}개가 모여 있습니다. ${H.k} — ${H.d}가 이 사람의 삶에서 반복해서 중요해지는 주제입니다.`]});
  }
  if(c.aspects.length){
    const a=c.aspects.slice(0,3);
    out.push({h:'주요 각도',p:a.map(x=>`${x.a.name} ${x.type.n} ${x.b.name} (${fmtDeg(x.orb)}). ${OD.ASPECT_TEXT[x.type.id]([x.a.name,x.b.name])} ${x.a.key}과 ${x.b.key}이(가) 서로를 자극합니다.`)});
  }
  if(tr&&tr.list.length){
    out.push({h:'오늘의 트랜짓',p:tr.list.slice(0,3).map(t=>`지금 ${t.t.name}이(가) 출생 ${t.n.name}에 ${t.type.n} (${fmtDeg(t.orb)}). ${OD.ASPECT_TEXT[t.type.id](['지금의 '+t.t.name,'타고난 '+t.n.name])} 오늘은 ${t.n.key} 쪽에서 변화가 감지됩니다.`)});
  }
  return out;
}

/* ---------- 사주 ---------- */
const STEM_TRAIT={
'갑':'곧게 자라는 큰 나무. 방향을 정하면 밀고 나가는 추진력과 명분을 중시합니다.',
'을':'유연한 풀과 덩굴. 환경에 맞춰 뻗어 나가며 관계 속에서 힘을 냅니다.',
'병':'한낮의 태양. 밝고 드러내는 힘이 강하며 존재 자체로 사람을 움직입니다.',
'정':'촛불. 섬세하고 집중력이 좋으며 가까운 사람에게 따뜻합니다.',
'무':'산. 묵직하게 자리를 지키며 책임을 견디는 힘이 있습니다.',
'기':'밭. 받아들이고 길러 내는 실용적인 힘과 포용력이 있습니다.',
'경':'바위와 칼. 결단이 빠르고 의리를 중시합니다.',
'신':'보석. 결이 고운 감각과 완성도를 추구합니다.',
'임':'바다. 넓게 흐르며 크게 품는 스케일이 있습니다.',
'계':'비와 이슬. 섬세하게 스며들어 사람과 상황을 읽습니다.'};
const EL_TRAIT={
'목':'성장과 기획','화':'표현과 열정','토':'안정과 신뢰','금':'결단과 질서','수':'지혜와 유연'};
function saju(s){
  const me=OD.STEMS[s.dp.stem],out=[];
  out.push({h:'일간',p:[`일간은 ${me.n}(${me.han}) ${me.el}, ${me.img}. ${STEM_TRAIT[me.n]}`]});
  const st=s.strength;
  out.push({h:'강약',p:[st.label==='신강'
    ? `월령과 주변의 도움이 많아 신강(강한 편)입니다. 자기 힘이 세서 밀고 나가는 힘이 좋지만, 남의 말을 받아들이는 문을 의식적으로 열어 둘 필요가 있습니다.`
    : st.label==='신약'
    ? `월령의 도움이 적어 신약(약한 편)입니다. 혼자 밀어붙이기보다 나를 도와주는 사람·환경·루틴을 곁에 두는 것이 훨씬 효율적입니다.`
    : `신약과 신강 사이의 중화입니다. 상황에 따라 힘을 쓰는 방식이 달라지며 균형 감각이 강점입니다.`]});
  const elo=Object.keys(s.elW).sort((a,b)=>s.elW[b]-s.elW[a]);
  const many=elo[0],none=elo[elo.length-1];
  out.push({h:'오행',p:[`${many}(${s.elW[many].toFixed(1)})이 가장 많고 ${none}(${s.elW[none].toFixed(1)})이 가장 적습니다. ${EL_TRAIT[many]}의 힘이 자연스럽게 나오고, ${EL_TRAIT[none]}은 의식해서 채워야 합니다.`]});
  const godCnt={};s.gods.forEach(g=>godCnt[g.name]=(godCnt[g.name]||0)+1);
  const gtop=Object.keys(godCnt).sort((a,b)=>godCnt[b]-godCnt[a])[0];
  const gi=OD.TEN_GODS.find(g=>g.n===gtop);
  out.push({h:'십신',p:[`${gtop}이(가) ${godCnt[gtop]}개로 가장 많습니다. ${gi?gi.d:''}`]});
  const cur=s.daeun.find(d=>{const age=(new Date().getFullYear())-s.instant.y+1;return age>=d.age&&age<d.age+10;});
  if(cur){
    const cs=OD.STEMS[cur.stem],cb=OD.BRANCHES[cur.branch];
    out.push({h:'현재 대운',p:[`${cur.age}세부터 ${OD.STEMS[cur.stem].n}${OD.BRANCHES[cur.branch].n} 대운입니다. ${cs.el}·${cb.el}의 기운이 ${OD.TEN_GODS.find(g=>g.n===OR.saju.tenGod(s.dp.stem,cur.stem))?.n||''}으로 작동하는 10년입니다.`]});
  }
  const se=OD.STEMS[s.seun.stem],sb=OD.BRANCHES[s.seun.branch];
  out.push({h:'올해',p:[`${s.seunYear}년은 ${se.n}${sb.n}(${se.img})의 해입니다. ${OR.saju.tenGod(s.dp.stem,s.seun.stem)}의 자리가 열리니 그 주제가 눈에 띄게 반복됩니다.`]});
  return out;
}

/* ---------- 자미두수 ---------- */
const STAR={
'자미':'자존심과 통솔력의 중심별. 사람을 이끌고 판을 짜는 자리에서 빛나며, 인정욕이 강해 무시당하면 크게 흔들립니다.',
'천기':'머리와 전략의 별. 계산이 빠르고 계획적이지만 생각이 많아 망설이기도 합니다.',
'태양':'드러남과 베풂의 별. 밝고 공적인 역할에 강하며, 남을 위해 쓰다가 정작 자기를 비우기 쉽습니다.',
'무곡':'실행과 재물의 별. 추진력이 좋고 손에 잡히는 성과를 만듭니다. 말이 직설적일 수 있습니다.',
'천동':'복과 유연함의 별. 낙천적이고 적응이 빠르며, 편안함을 좋아해 추진이 느려지기도 합니다.',
'염정':'집중과 정리(청렴)의 별. 결벽에 가까운 기준과 강한 몰입이 특징입니다.',
'천부':'재고(財庫)와 안정의 별. 관리와 축적에 강하고, 조직의 살림을 맡는 자리에 어울립니다.',
'태음':'감성과 재물의 별. 섬세한 감각과 부드러운 관리 능력. 감정 기복이 있을 수 있습니다.',
'탐랑':'욕망과 호기심의 별. 원하는 것을 향해 거침없이 가며, 다양하게 벌이기를 좋아합니다.',
'거문':'말과 논리의 별. 언변이 좋고 비판적이며, 말로 사람을 얻기도 잃기도 합니다.',
'천상':'원칙과 보좌의 별. 규칙을 세우고 뒤에서 판을 정리하는 힘이 있습니다.',
'천량':'어른과 보호의 별. 경험과 원칙으로 사람을 품으며, 고집이 세질 수 있습니다.',
'칠살':'결단과 돌파의 별. 위기에서 강하고 승부사 기질이 있습니다.',
'파군':'개혁과 소모의 별. 판을 뒤집는 힘이 있지만, 무엇이든 다시 시작해야 하는 대가가 따릅니다.'};
const MINOR={'문창':'글과 문서에 강점','문곡':'감각과 언변','좌보':'든든한 조력','우필':'뒤에서 돕는 손','천괴':'귀인의 도움','천월':'사람을 끄는 매력','녹존':'재물과 기회','천마':'이동과 변화','화성':'갑작스러운 추진','영성':'날카로운 직관','경양':'돌파와 상처','타라':'지연과 인내','천희':'기쁨과 인연','홍란':'인연과 매력'};
function ziwei(z){
  const out=[];
  const ming=z.palaces.find(p=>p.name==='명궁');
  if(ming){
    const majors=ming.major.map(s=>s.name);
    let mtxt;
    if(majors.length)mtxt=majors.map(n=>STAR[n]||n).join(' ');
    else{
      const opp=z.palaces.find(p=>p.branch===(ming.branch+6)%12);
      const om=opp?opp.major.map(x=>x.name):[];
      mtxt=`주성이 없는 공궁입니다. ${opp?opp.name+'궁':'마주 보는 궁'}의 ${om.length?om.join('·'):'별'}을 빌려 읽습니다.`;
    }
    out.push({h:'명궁',p:[`명궁은 ${ming.stem}${OR.ziwei.BR_NAME[ming.branch]}에 있습니다. ${mtxt}`]});
  }
  const soul=z.soul,body=z.body;
  out.push({h:'명주·신주',p:[`명주는 ${soul}, 신주는 ${body}. 명주는 겉으로 드러나는 성향, 신주는 나이가 들며 몸에 붙는 성향입니다.`]});
  out.push({h:'오행국',p:[`${z.five}입니다. 이 국이 대운의 시작 나이와 흐름의 속도를 정합니다.`]});
  const pick=['재백','관록','부처','천이'];
  const lines=[];
  pick.forEach(n=>{
    const p=z.palaces.find(x=>x.name===n);if(!p)return;
    const mj=p.major.map(s=>s.name+(s.mutagen?'('+s.mutagen+')':'')).join('·')||'공궁';
    const mn=p.minor.slice(0,2).map(s=>s.name).join('·');
    lines.push(`${n}궁 ${p.stem}${OR.ziwei.BR_NAME[p.branch]} — ${mj}${mn?' / '+mn:''}`);
  });
  if(lines.length)out.push({h:'주요 궁',p:lines});
  if(z.dec)out.push({h:'대한',p:[`지금은 ${z.dec.range[0]}~${z.dec.range[1]}세 ${z.dec.stem}${z.dec.branch} 대한, ${z.dec.palace}궁에 머물고 있습니다. 사화는 ${z.dec.mutagen.join('·')} — 이 네 별이 이 10년의 사건을 만듭니다.`]});
  if(z.yr)out.push({h:'유년',p:[`${z.yr.stem}${z.yr.branch}년은 ${z.yr.palace}궁에 닿습니다. 유년 사화는 ${z.yr.mutagen.join('·')}입니다.`]});
  return out;
}

/* ---------- 교차 ---------- */
function cross(a,s,z,tr){
  const out=[];
  const sunEl=a.planets[0].sign.el;
  const dayEl=OD.STEMS[s.dp.stem].el;
  const map={'불':'화','흙':'토','공기':'금','물':'수'};
  const ro=e=>e==='수'||e==='금'?'로':'으로';
  if(map[sunEl]===dayEl)out.push(`태양의 ${sunEl}과 일간의 ${dayEl}이 같은 계열입니다. 점성술과 사주가 같은 기질을 가리킵니다 — 표현 방식과 실제 기질이 어긋나지 않습니다.`);
  else out.push(`태양은 ${sunEl}, 일간은 ${dayEl}${ro(dayEl)} 서로 다른 결입니다. 겉으로 보이는 방식과 실제로 힘을 내는 자리가 달라, 두 언어를 함께 읽어야 합니다.`);
  const ming=z.palaces.find(p=>p.name==='명궁');
  if(ming&&ming.major.length)out.push(`자미두수의 명궁 주성 ${ming.major.map(m=>m.name).join('·')}과 상승궁 ${a.ascSign.sign.n}을 겹쳐 보면 같은 장면이 나옵니다.`);
  if(tr&&tr.moon)out.push(`오늘 달은 ${tr.moon.sign.n} ${tr.moon.house}하우스에 있습니다. 오늘 하루의 기분은 ${tr.moon.sign.gift} 쪽으로 기울기 쉽습니다.`);
  return out;
}
OR.report={astro,saju,ziwei,cross,fmtDeg};
})();
/* ===== 마음쉼터 종합관 · 화면 ===== */
(function(){
'use strict';
const OR=window.OR,OD=window.OD;
const $=s=>document.querySelector(s);
const esc=OR.util.esc;
const fmtDeg=OR.report.fmtDeg;
const state={tab:'tarot',p:null,inst:null,astro:null,saju:null,ziwei:null,tr:null,
  tarot:{sp:1,picks:[],deck:[]},busy:false,tabInit:{}};

/* ---------- 프로필 ---------- */
function useProfile(p){state.p=p;state.tabInit={};compute();}
function compute(){
  const p=state.p||OR.profile.activeProfile();state.p=p;
  const inst=OR.profile.profileInstant(p);state.inst=inst;
  const house=OR.LS.get(OR.KEYS.house,'placidus');
  try{state.astro=OR.astro.computeChart(inst,{house});}catch(e){state.astro=null;console.warn('[oracle] astro',e);}
  try{state.tr=state.astro?OR.astro.computeTransits(state.astro,Date.now()):null;}catch(e){state.tr=null;}
  try{state.saju=OR.saju.compute(inst,p.gender);}catch(e){state.saju=null;console.warn('[oracle] saju',e);}
  try{state.ziwei=OR.ziwei.compute(inst,p.gender,p.name);}catch(e){state.ziwei=null;console.warn('[oracle] ziwei',e);}
  $('#orProfBtn').textContent=p.name||'프로필';
  renderAll();
}

/* ---------- 탭 ---------- */
const TABS=['tarot','astro','saju','ziwei','all','set'];
function setTab(t,scroll){
  if(TABS.indexOf(t)<0)t='tarot';
  state.tab=t;
  document.querySelectorAll('#orTabs .ltab').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.tab===t)));
  TABS.forEach(k=>{const el=$('#p'+k.charAt(0).toUpperCase()+k.slice(1));if(el)el.classList.toggle('on',k===t);});
  const b=$('#orBody');if(b&&scroll!==false)b.scrollTop=0;
  OR.LS.set(OR.KEYS.lastTab,t);
  /* 탭을 열 때마다 지금 프로필로 다시 그린다 (설정 저장 뒤 옛 화면이 남지 않게) */
  renderTab(t);
}
function renderTab(t){
  if(!state.p)return;
  if(t==='tarot')renderTarot();
  else if(t==='astro')renderAstro();
  else if(t==='saju')renderSaju();
  else if(t==='ziwei')renderZiwei();
  else if(t==='all')renderSummary();
  else if(t==='set')fillSettings();
}

/* ---------- 공통 ---------- */
function rows(list){
  return list.map(g=>`<div style="margin-bottom:12px"><div class="eyebrow" style="margin-bottom:4px">${esc(g.h)}</div>${g.p.map(x=>`<p style="margin:0 0 6px">${esc(x)}</p>`).join('')}</div>`).join('');
}
function bars(obj,colors){
  const max=Math.max.apply(null,Object.keys(obj).map(k=>obj[k]).concat([1]));
  return Object.keys(obj).map(k=>`<div class="barrow"><span>${esc(k)}</span><span class="bar"><i style="width:${Math.round(obj[k]/max*100)}%;background:${colors[k]||'var(--gold)'}"></i></span><span style="text-align:right;color:var(--muted)">${obj[k]}</span></div>`).join('');
}

/* ---------- 점성술 ---------- */
function pos(lon,r,asc){
  const th=(180+(lon-asc))*Math.PI/180;
  return [360+r*Math.cos(th),360-r*Math.sin(th)];
}
const ASP_COLOR={conj:'#e9b95c',opp:'#d2705f',tri:'#6fb3a0',sqr:'#d29a54',sxt:'#8c9bd6'};
function wheel(C){
  if(!C)return '<p class="lnote">차트를 계산하지 못했습니다.</p>';
  const R=352,parts=[],P=(lon,r)=>pos(lon,r,C.asc);
  parts.push('<defs><radialGradient id="wg" cx="50%" cy="45%" r="60%"><stop offset="0%" stop-color="#2b2547"/><stop offset="100%" stop-color="#161226"/></radialGradient>'
    +'<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e9c877"/><stop offset="50%" stop-color="#a8802f"/><stop offset="100%" stop-color="#f0dc9f"/></linearGradient></defs>');
  parts.push(`<circle cx="360" cy="360" r="${R}" fill="url(#wg)" stroke="url(#gold)" stroke-width="2"/>`);
  parts.push(`<circle cx="360" cy="360" r="294" fill="none" stroke="rgba(233,185,92,.45)" stroke-width="1"/>`);
  parts.push(`<circle cx="360" cy="360" r="244" fill="none" stroke="rgba(233,185,92,.2)"/>`);
  parts.push(`<circle cx="360" cy="360" r="188" fill="rgba(10,8,18,.28)" stroke="rgba(233,185,92,.14)"/>`);
  /* 별자리 띠 */
  for(let i=0;i<12;i++){
    const sg=OD.SIGNS[i],a0=i*30,a1=a0+30;
    const [x0,y0]=P(a0,R-2),[x1,y1]=P(a1,R-2),[x2,y2]=P(a1,294),[x3,y3]=P(a0,294);
    parts.push(`<path d="M${x0.toFixed(1)},${y0.toFixed(1)} A${R-2},${R-2} 0 0 1 ${x1.toFixed(1)},${y1.toFixed(1)} L${x2.toFixed(1)},${y2.toFixed(1)} A294,294 0 0 0 ${x3.toFixed(1)},${y3.toFixed(1)} Z" fill="${OD.EL_COLOR[sg.el]}" opacity=".22"/>`);
    parts.push(`<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x3.toFixed(1)}" y2="${y3.toFixed(1)}" stroke="rgba(233,185,92,.45)" stroke-width="1"/>`);
    const [gx,gy]=P(a0+15,R-30);
    const col=sg.el==='불'?'#f0b391':sg.el==='흙'?'#dcc79a':sg.el==='공기'?'#bcc7e4':'#9cc4d8';
    parts.push(`<text x="${gx.toFixed(1)}" y="${(gy+9).toFixed(1)}" text-anchor="middle" font-size="26" fill="${col}">${sg.gl}</text>`);
  }
  /* 하우스 컬스 */
  for(let h=1;h<=12;h++){
    const a=C.cusps[h];
    const major=(h%3===1);
    const [x0,y0]=P(a,major?294:288),[x1,y1]=P(a,188);
    parts.push(`<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="rgba(233,185,92,${major?'.6':'.22'})" stroke-width="${major?1.8:1}"/>`);
    const b=C.cusps[h===12?1:h+1];let mid=a+(((b-a)+360)%360)/2;
    const [nx,ny]=P(mid,252);
    parts.push(`<text x="${nx.toFixed(1)}" y="${(ny+4).toFixed(1)}" text-anchor="middle" font-size="11" fill="rgba(233,185,92,.55)">${h}</text>`);
  }
  /* 각 */
  C.aspects.forEach(a=>{
    const [x0,y0]=P(a.a.lon,188),[x1,y1]=P(a.b.lon,188);
    parts.push(`<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="${ASP_COLOR[a.type.id]}" stroke-width="${a.type.id==='conj'?0.7:1}" opacity="${Math.max(.15,0.6-a.orb*0.05).toFixed(2)}"/>`);
  });
  /* 행성 */
  const list=C.planets.map(p=>({p,lon:p.lon,th:(180+(p.lon-C.asc)+360)%360})).sort((a,b)=>a.th-b.th);
  /* 겹치는 행성은 표시 각도만 최소 8°씩 밀어 낸다 */
  const MINSEP=8.5;
  for(let pass=0;pass<4;pass++){
    for(let i=1;i<list.length;i++){
      const gap=list[i].th-list[i-1].th;
      if(gap<MINSEP)list[i].th=list[i-1].th+MINSEP;
    }
    const wrapGap=(list[0].th+360)-list[list.length-1].th;
    if(wrapGap<MINSEP){list[0].th=list[list.length-1].th+MINSEP-360;}
  }
  list.forEach(o=>{
    const disp=C.asc+(o.th-180);
    const [gx,gy]=P(disp,232),[dx,dy]=P(disp,210);
    parts.push(`<circle cx="${gx.toFixed(1)}" cy="${gy.toFixed(1)}" r="14" fill="rgba(18,14,30,.92)" stroke="rgba(233,185,92,.5)"/>`);
    parts.push(`<text x="${gx.toFixed(1)}" y="${(gy+6).toFixed(1)}" text-anchor="middle" font-size="18" fill="#f2e2b4">${o.p.gl}</text>`);
    parts.push(`<text x="${dx.toFixed(1)}" y="${(dy+3).toFixed(1)}" text-anchor="middle" font-size="9.5" fill="rgba(239,232,220,.62)">${Math.floor(o.p.deg)}°${o.p.retro?'℞':''}</text>`);
    const [lx,ly]=P(o.lon,248);
    parts.push(`<line x1="${lx.toFixed(1)}" y1="${ly.toFixed(1)}" x2="${gx.toFixed(1)}" y2="${gy.toFixed(1)}" stroke="rgba(233,185,92,.25)" stroke-width=".7"/>`);
  });
  const [nx2,ny2]=P(C.node.lon,332);
  parts.push(`<text x="${nx2.toFixed(1)}" y="${(ny2+4).toFixed(1)}" text-anchor="middle" font-size="12" fill="#a8b8d8">☊</text>`);
  /* 앵글 */
  [[C.asc,'ASC'],[C.mc,'MC'],[(C.asc+180)%360,'DSC'],[(C.mc+180)%360,'IC']].forEach(([a0,lab])=>{
    const [x,y]=P(a0,R+14);
    parts.push(`<text x="${x.toFixed(1)}" y="${(y+(lab==='ASC'||lab==='DSC'?4:lab==='MC'?-6:15)).toFixed(1)}" text-anchor="middle" font-size="10.5" letter-spacing="1.2" fill="#e9b95c">${lab}</text>`);
  });
  parts.push(`<circle cx="360" cy="360" r="44" fill="rgba(16,12,28,.55)" stroke="rgba(233,185,92,.3)"/>`);
  parts.push(`<text x="360" y="370" text-anchor="middle" font-size="26" fill="rgba(233,185,92,.7)">${C.planets[0].sign.gl}</text>`);
  return `<svg viewBox="-46 -46 812 812" role="img" aria-label="출생 차트">${parts.join('')}</svg>`;
}
function renderAstro(){
  const c=state.astro;if(!c)return;
  const p=state.p;
  $('#orAstroSub').textContent=OR.profile.profileLabel(p)+(p.unknown?' · 시간 미상(정오 기준)':'');
  $('#orWheel').innerHTML=wheel(c);
  $('#orWheelLegend').innerHTML=`<span>☌ 합 · ☍ 대립 · △ 삼분 · □ 사분 · ⚹ 육분</span><span>${c.system==='whole'?'홀사인':'플라시디우스'} 하우스</span>`;
  const b3=[[c.planets[0],'태양'],[c.planets[1],'달'],[{name:'상승궁',gl:'↗',sign:c.ascSign.sign,deg:c.ascSign.deg},'ASC']];
  $('#orBig3').innerHTML=b3.map(([o,nm])=>`<div style="display:flex;gap:10px;align-items:baseline;padding:5px 0;border-bottom:1px solid rgba(239,232,220,.07)">
    <span style="width:56px;color:var(--muted);font-size:11.5px">${nm}</span>
    <span style="color:var(--gold);font-size:17px;width:22px">${o.gl}</span>
    <span style="flex:1"><b style="font-family:var(--f-display)">${o.sign.n}</b> <span style="color:var(--muted);font-size:11.5px">${fmtDeg(o.deg)}</span><br><span style="font-size:11.5px;color:#c9c0d6">${o.sign.key}</span></span></div>`).join('');
  $('#orBars').innerHTML=bars(c.el,OD.EL_COLOR)+'<div style="height:8px"></div>'+bars(c.md,{활동:'#c36a4e',고정:'#b08a4a',변통:'#6f9c62'});
  $('#orPlanets').innerHTML=c.planets.map(x=>`<tr><td><span class="gl">${x.gl}</span>${x.name}</td><td>${x.sign.n}</td><td>${fmtDeg(x.deg)}${x.retro?'<span class="rx">℞</span>':''}</td><td>${x.house}</td></tr>`).join('')
    +`<tr><td><span class="gl">☊</span>진노드</td><td>${c.node.sign.n}</td><td>${fmtDeg(c.node.deg)}</td><td>${c.node.house}</td></tr>`;
  $('#orAspects').innerHTML=c.aspects.slice(0,12).map(a=>`<div class="asp"><span class="ag" style="color:${ASP_COLOR[a.type.id]}">${a.type.gl}</span><span style="flex:1">${a.a.name} ${a.type.n} ${a.b.name}</span><span style="color:var(--muted);font-size:11px">${fmtDeg(a.orb)}</span></div>`).join('')||'<p class="lnote">표시할 주요 각도가 없습니다.</p>';
  const tr=state.tr;
  $('#orTransits').innerHTML=(tr&&tr.list.length)?tr.list.map(t=>`<div class="asp"><span class="ag" style="color:${ASP_COLOR[t.type.id]}">${t.type.gl}</span><span style="flex:1">지금 ${t.t.name} ${t.type.n} 출생 ${t.n.name}</span><span style="color:var(--muted);font-size:11px">${fmtDeg(t.orb)}</span></div>`).join('')
    :'<p class="lnote">지금은 2.5° 안에 들어오는 주요 트랜짓이 없습니다. 조용한 시기입니다.</p>';
  if(tr)$('#orTransits').insertAdjacentHTML('beforeend',`<p class="lnote">오늘 달은 ${tr.moon.sign.n} ${tr.moon.house}하우스 · 오늘의 태양은 ${tr.sun.sign.n}</p>`);
  $('#orAstroText').innerHTML=rows(OR.report.astro(c,tr));
}

/* ---------- 사주 ---------- */
const PIL_LABEL={y:'년주',m:'월주',d:'일주',h:'시주'};
function renderSaju(){
  const s=state.saju;if(!s)return;
  $('#orSajuSub').textContent=`${s.sajuYear}년 ${['인','묘','진','사','오','미','신','유','술','해','자','축'][s.mIdx]}월 절입 기준`;
  const gd={};s.gods.forEach(g=>{if(g.pos==='천간')gd[g.pillar]=g.name;});
  const cells=[['y',s.yp.stem,s.yp.branch],['m',s.mStem,s.mBr],['d',s.dp.stem,s.dp.branch]];
  if(s.hp)cells.push(['h',s.hp.stem,s.hp.branch]);
  $('#orPillars').innerHTML=cells.map(([k,st,br])=>{
    const S=OD.STEMS[st],B=OD.BRANCHES[br];
    return `<div class="pil"><div class="lbl">${PIL_LABEL[k]}</div>
      <div class="ch stem">${S.n}</div><div class="el">${S.el}·${S.yang?'양':'음'} ${S.img}</div>
      <div class="ch br" style="margin-top:4px">${B.n}</div><div class="el">${B.el}·${B.animal}</div>
      <div class="god">${gd[k]||''}</div></div>`;
  }).join('');
  $('#orSajuNote').textContent=(state.p.unknown?'출생 시간을 몰라 시주를 비웠습니다. 시주에 따라 해석이 달라질 수 있어요. ':'')+
    `진태양시 ${fmtH(s.ast.astH)} (표준시 대비 ${s.ast.diffMin>0?'+':''}${Math.round(s.ast.diffMin)}분) · 일진 ${OD.STEMS[s.iljin.stem].n}${OD.BRANCHES[s.iljin.branch].n}`;
  $('#orSajuBars').innerHTML=bars(s.elW,OD.EL_COLOR);
  const st=s.strength;
  $('#orStrength').innerHTML=`<div style="font-family:var(--f-display);font-size:20px;color:var(--gold)">${st.label}</div><div class="lnote">${st.label==='신강'?'자기 힘이 강한 편':st.label==='신약'?'주변의 도움을 쓰는 편':'균형을 잡는 편'} · 점수 ${st.score.toFixed(1)}</div>`;
  $('#orGods').innerHTML=`<div class="chips">${s.gods.map(g=>{const short=PIL_LABEL[g.pillar][0];const where=g.pos==='천간'?'간':'지 '+g.pos.replace('지지·','');return `<span class="chip" style="pointer-events:none">${short}${where} <b style="color:var(--gold);font-weight:400">${g.name}</b></span>`;}).join('')}</div><div class="lnote">${OD.JIJANGAN_NOTE}</div>`;
  $('#orDaeunSub').textContent=`${s.daeunDir} · ${s.daeunStart?s.daeunStart.years+'세 '+s.daeunStart.months+'개월부터':'계산 전'}`;
  const nowAge=new Date().getFullYear()-state.p.y+1;
  $('#orDaeun').innerHTML=s.daeun.map(d=>`<div class="dc${nowAge>=d.age&&nowAge<d.age+10?' now':''}"><div class="age">${d.age}세</div><div class="ch">${OD.STEMS[d.stem].n}${OD.BRANCHES[d.branch].n}</div><div class="age">${d.from}</div></div>`).join('');
  const se=OD.STEMS[s.seun.stem],sb=OD.BRANCHES[s.seun.branch];
  $('#orSeun').innerHTML=`<p style="margin:0 0 4px">올해 ${s.seunYear}년 <b>${se.n}${sb.n}</b>년 · ${OR.saju.tenGod(s.dp.stem,s.seun.stem)}</p><p style="margin:0">오늘 일진 <b>${OD.STEMS[s.iljin.stem].n}${OD.BRANCHES[s.iljin.branch].n}</b>일</p>`;
  $('#orSajuText').innerHTML=rows(OR.report.saju(s));
}
function fmtH(h){const t=Math.floor(h),m=Math.round((h-t)*60);return String(t).padStart(2,'0')+':'+String(m%60).padStart(2,'0');}

/* ---------- 자미두수 ---------- */
function renderZiwei(){
  const z=state.ziwei;if(!z)return;
  $('#orZwSub').textContent=`${z.lunar} · ${state.p.unknown?'시간 모름(정오 기준)':z.time+' '+z.timeRange}`;
  const byB={};z.palaces.forEach(p=>byB[p.branch]=p);
  const cells=[];
  OR.ziwei.GRID.forEach((row,r)=>row.forEach((b,col)=>{
    if(b==null){return;}
    const p=byB[b];if(!p)return;
    const major=p.major.map(s=>`<span>${s.name}${s.mutagen?`<span class="mut">${s.mutagen}</span>`:''}</span>`).join(' ');
    const minor=p.minor.slice(0,3).map(s=>s.name+(s.mutagen?`<span class="mut">${s.mutagen}</span>`:'')).join('·');
    cells.push(`<div class="zwc${p.name==='명궁'?' my':''}" style="grid-row:${r+1};grid-column:${col+1}">
      <div class="pname">${p.name}</div><div class="sb">${p.stem}${OR.ziwei.BR_NAME[p.branch]} ${p.body?'· 신궁':''}</div>
      <div class="major">${major||'<span style="color:#8d849f">공궁</span>'}</div>
      ${minor?`<div class="minor">${minor}</div>`:''}
      <div class="sb" style="margin-top:3px">${p.decadal?p.decadal.range[0]+'–'+p.decadal.range[1]:''}</div></div>`);
  }));
  cells.push(`<div class="zwcenter"><b>${esc(state.p.name||'')}</b><div>${z.chinese}</div><div>${z.five} · 명주 ${z.soul} · 신주 ${z.body}</div><div style="color:var(--muted)">${z.dateStr||''} 양력</div></div>`);
  $('#orZw').innerHTML=cells.join('');
  $('#orZwText').innerHTML=rows(OR.report.ziwei(z));
}

/* ---------- 종합 ---------- */
function renderSummary(){
  const a=state.astro,s=state.saju,z=state.ziwei,tr=state.tr,p=state.p;
  if(!a||!s)return;
  $('#orAllSub').textContent=OR.profile.profileLabel(p);
  const ming=z?z.palaces.find(x=>x.name==='명궁'):null;
  const cards=[
    ['점성술',`태양 ${a.planets[0].sign.n} · 달 ${a.planets[1].sign.n} · 상승 ${a.ascSign.sign.n}`,
      `${a.planets[0].sign.key}. ${a.planets[1].sign.key}.`,'astro'],
    ['사주',`${OD.STEMS[s.yp.stem].n}${OD.BRANCHES[s.yp.branch].n}년 ${OD.STEMS[s.mStem].n}${OD.BRANCHES[s.mBr].n}월 ${OD.STEMS[s.dp.stem].n}${OD.BRANCHES[s.dp.branch].n}일${s.hp?' '+OD.STEMS[s.hp.stem].n+OD.BRANCHES[s.hp.branch].n+'시':''}`,
      `일간 ${OD.STEMS[s.dp.stem].n}(${OD.STEMS[s.dp.stem].el}) · ${s.strength.label} · ${s.daeunDir} 대운`,'saju'],
    ['자미두수',z?`명궁 ${ming?ming.stem+OR.ziwei.BR_NAME[ming.branch]:'-'} · ${ming?ming.major.map(m=>m.name).join('·')||'공궁':'-'}`:'계산 전',
      z&&z.dec?`${z.dec.range[0]}~${z.dec.range[1]}세 ${z.dec.palace}궁 대한`:'','ziwei'],
    ['오늘',tr?`달 ${tr.moon.sign.n} ${tr.moon.house}하우스`:'-',
      tr&&tr.list.length?`트랜짓 ${tr.list.length}개 · ${tr.list[0].t.name} ${tr.list[0].type.n} ${tr.list[0].n.name}`:'조용한 하늘','astro']
  ];
  $('#orSumGrid').innerHTML=cards.map(([t,a1,a2,tab])=>`<button class="sumcard" type="button" data-go="${tab}"><h4>${t}<span style="color:var(--muted);font-size:10px">→</span></h4><p><b style="color:#f0dfae;font-weight:400">${esc(a1)}</b><br>${esc(a2)}</p></button>`).join('');
  $('#orCross').innerHTML=rows([{h:'교차',p:OR.report.cross(a,s,z,tr)}]);
  $('#orBody').querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>setTab(b.dataset.go)));
}

/* ---------- 타로 ---------- */
const SPREADS=[
  {id:'one',n:'원 카드',s:['오늘의 메시지']},
  {id:'three',n:'과거·현재·미래',s:['과거','현재','미래']},
  {id:'choice',n:'갈림길',s:['지금 상황','선택 A','선택 B','조언']},
  {id:'rel',n:'관계',s:['나','상대','둘 사이','조언']},
  {id:'dream',n:'꿈 해석 5장',s:['꿈의 장면','숨은 감정','현실과의 연결','꿈의 메시지','오늘의 조언']}
];
const T=state.tarot;
function shuffle(){T.deck=OD.TAROT.map((_,i)=>i);for(let i=T.deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[T.deck[i],T.deck[j]]=[T.deck[j],T.deck[i]];}}
function spread(){return SPREADS[T.sp];}
function cardFace(i,rev){
  const col=i%13,row=Math.floor(i/13);
  return `<div class="tface${rev?' rev':''}" style="background-position:${(col/12*100).toFixed(4)}% ${(row/5*100).toFixed(4)}%"></div>`;
}
function renderTarot(){
  if(!T.deck.length)shuffle();
  const sub=$('#orTarotSub');if(sub&&state.p)sub.textContent=OR.profile.profileLabel(state.p).replace(' · 여','').replace(' · 남','');
  const sp=spread();
  $('#orSpreads').innerHTML=SPREADS.map((s,k)=>`<button class="chip${k===T.sp?' on':''}" type="button" data-sp="${k}">${s.n} (${s.s.length})</button>`).join('');
  $('#orSpreads').querySelectorAll('[data-sp]').forEach(b=>b.addEventListener('click',()=>{
    T.sp=+b.dataset.sp;T.picks=[];shuffle();renderTarot();
  }));
  $('#orSlots').innerHTML=sp.s.map((nm,k)=>{
    const p=T.picks[k];
    return `<div class="tslot${p?' filled':''}"><div class="tface-wrap">${p?cardFace(p.i,p.rev):'<span style="font-size:11px;color:var(--muted)">'+(k+1)+'</span>'}</div><div class="pos">${nm}${p&&p.rev?' · 역':''}</div></div>`;
  }).join('');
  const done=T.picks.length>=sp.s.length;
  $('#orFan').innerHTML=T.deck.filter(i=>!T.picks.some(p=>p.i===i)).map(i=>`<button class="tc" type="button" data-i="${i}" aria-label="카드">✦</button>`).join('');
  $('#orFan').style.display=done?'none':'';
  const db=$('#orDraw');if(db){db.disabled=done;db.textContent=done?'배열 완성':'한 장 뽑기';}
  $('#orFan').querySelectorAll('[data-i]').forEach(b=>b.addEventListener('click',()=>pick(+b.dataset.i)));
  if(done){
    $('#orHint').textContent='카드를 모두 놓았어요. 루나의 해석이 곧 도착합니다.';
  }else{
    $('#orHint').textContent=T.picks.length?`${sp.s[T.picks.length]} 자리에 놓을 카드를 골라요. (${T.picks.length}/${sp.s.length})`:'카드를 누르면 자리에 놓입니다. 더미는 옆으로 넘길 수 있고, 정방향·역방향은 저절로 정해져요.';
  }
  renderReading();
}
function pick(i){
  const sp=spread();if(T.picks.length>=sp.s.length)return;
  T.picks.push({i,rev:Math.random()<0.35});
  renderTarot();
  if(T.picks.length===sp.s.length){
    setTimeout(()=>{chatAsk(null,tarotPrompt());},650);
  }
}
function drawOne(){
  const sp=spread();if(T.picks.length>=sp.s.length)return;
  const remain=T.deck.filter(i=>!T.picks.some(p=>p.i===i));
  pick(remain[Math.floor(Math.random()*remain.length)]);
}
function renderReading(){
  const sp=spread();
  if(!T.picks.length){$('#orReadingCard').hidden=true;return;}
  $('#orReadingCard').hidden=false;
  $('#orReading').innerHTML=T.picks.map((p,k)=>{
    const c=OD.TAROT[p.i];
    return `<div class="trow"><div class="tn">${sp.s[k]}${p.rev?' · 역방향':''}</div><div class="tb">
      <b>${c.n}${p.rev?' (역방향)':''}</b><div class="kw">${c.k.join(' · ')} · ${OD.SUITS[c.s].el}</div>
      <p>${p.rev?c.rev:c.up}</p></div></div>`;
  }).join('');
}
function tarotPrompt(){
  const sp=spread();
  const lines=T.picks.map((p,k)=>{const c=OD.TAROT[p.i];return `${k+1}번 자리 "${sp.s[k]}": ${c.n} ${p.rev?'역방향':'정방향'} (키워드 ${c.k.join(',')}. ${p.rev?c.rev:c.up})`;});
  return `배열은 "${sp.n}"입니다. ${lines.join(' ')} 이 배열을 지금 내 사주·자미두수·점성술 흐름과 연결해 해석해 주세요.`;
}

/* ---------- 설정 ---------- */
let formCity=null;
function fillSettings(){
  const p=state.p;
  const list=OR.profile.loadProfiles();
  $('#orProfList').innerHTML=list.map(x=>`<button class="pitem${x.id===p.id?' on':''}" type="button" data-pid="${x.id}">
    <span><b>${esc(x.name)}</b><small>${OR.profile.profileLabel(x)}</small></span>
    ${list.length>1?'<span class="del" data-del="'+x.id+'" role="button" aria-label="삭제">×</span>':''}</button>`).join('');
  $('#orProfList').querySelectorAll('[data-pid]').forEach(b=>b.addEventListener('click',e=>{
    if(e.target.dataset.del)return;
    const id=b.dataset.pid;OR.profile.setActive(id);useProfile(OR.profile.activeProfile());fillSettings();
  }));
  $('#orProfList').querySelectorAll('[data-del]').forEach(b=>b.addEventListener('click',e=>{
    e.stopPropagation();
    const id=b.dataset.del,ps=OR.profile.loadProfiles().filter(x=>x.id!==id);
    OR.profile.saveProfiles(ps);if(OR.LS.get(OR.KEYS.active)===id)OR.profile.setActive(ps[0].id);
    useProfile(OR.profile.activeProfile());fillSettings();
  }));
  const pt=OR.profile.profilePoint(p);
  formCity={n:p.manual?'직접 입력':p.city.n,lat:pt.lat,lon:pt.lon,tz:pt.tz};
  $('#orName').textContent=p.name||'';
  $('#orDate').value=`${p.y}-${String(p.m).padStart(2,'0')}-${String(p.d).padStart(2,'0')}`;
  $('#orTime').value=p.unknown?'12:00':`${String(p.hh).padStart(2,'0')}:${String(p.mm).padStart(2,'0')}`;
  $('#orTime').disabled=!!p.unknown;
  $('#orNoTime').textContent=p.unknown?'시간 모름 ✓':'시간 모름';
  $('#orNoTime').classList.toggle('gold',!!p.unknown);
  $('#orGender').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.g===p.gender));
  $('#orCity').textContent=p.manual?'':p.city.n;
  $('#orCityNow').textContent=p.manual?'':'';
  $('#orManual').checked=!!p.manual;
  $('#orManualBox').hidden=!p.manual;
  $('#orLat').value=pt.lat;$('#orLon').value=pt.lon;$('#orTz').value=pt.tz;
  const meta=`${pt.lat.toFixed(3)}, ${pt.lon.toFixed(3)} · ${pt.tz} · ${OR.time.offsetLabel(OR.time.tzOffsetMin(pt.tz,state.inst?state.inst.utc:Date.now()))}`;
  $('#orCityMeta').textContent=meta;
  const note=OR.time.dstNote(pt.tz,p.y,p.m,p.d);
  $('#orTimeNote').innerHTML=note.has?`${p.y}년 ${pt.tz}에는 서머타임 또는 표준시 변경이 있었습니다. 저장된 시각은 브라우저의 IANA 시간대 데이터로 그 시점의 오프셋(${OR.time.offsetLabel(state.inst?state.inst.offset:note.base)})을 적용해 계산합니다.`:``;
  const key=OR.LS.get(OR.KEYS.key,'');
  $('#orKeyBox').textContent=key?'키 저장됨 · '+key.slice(0,6)+'····'+key.slice(-4):'저장된 키 없음';
  $('#orKeyBox').classList.toggle('ok',!!key);
  $('#orModel').value=OR.LS.get(OR.KEYS.model,'gemini-2.5-flash');
  const house=OR.LS.get(OR.KEYS.house,'placidus');
  $('#orHouse').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.h===house));
}
function readForm(){
  const p=JSON.parse(JSON.stringify(state.p));
  p.name=($('#orName').textContent||'').trim()||'이름 없음';
  const dv=$('#orDate').value;
  if(dv){const [y,m,d]=dv.split('-').map(Number);p.y=y;p.m=m;p.d=d;}
  const tv=$('#orTime').value;
  if(tv){const [hh,mm]=tv.split(':').map(Number);p.hh=hh;p.mm=mm;}
  p.unknown=$('#orNoTime').classList.contains('gold');
  const g=$('#orGender').querySelector('button.on');p.gender=g?g.dataset.g:'female';
  p.manual=$('#orManual').checked;
  if(p.manual){
    p.lat=parseFloat($('#orLat').value)||0;p.lon=parseFloat($('#orLon').value)||0;
    if(!isNaN(p.lat)&&!isNaN(p.lon))p.city={n:'직접 입력',lat:p.lat,lon:p.lon,tz:$('#orTz').value.trim()||'Asia/Shanghai'};
  }else if(formCity){
    p.city={n:formCity.n,lat:formCity.lat,lon:formCity.lon,tz:formCity.tz};
  }
  return p;
}
function saveProfile(){
  const p=readForm();
  const err=$('#orProfErr');err.textContent='';
  $('#orProfSaved').classList.remove('on');
  if(!p.y||p.y<1800||p.y>2100){err.textContent='생년월일을 확인해 주세요.';return;}
  if(p.manual){
    try{new Intl.DateTimeFormat('en',{timeZone:p.city.tz});}catch(e){err.textContent='IANA 시간대 이름이 올바르지 않습니다. 예: Asia/Shanghai';return;}
    if(Math.abs(p.lat)>90||Math.abs(p.lon)>180){err.textContent='위도·경도 범위를 확인해 주세요.';return;}
  }
  if(!p.manual){
    /* 목록에서 고르지 않고 친 도시 이름만 남은 경우: 정확한 도시를 다시 고르게 한다 */
    const typed=($('#orCity').textContent||'').trim();
    if(typed&&formCity&&typed!==formCity.n){
      const hit=OD.CITIES.find(c=>c.n===typed);
      if(hit){formCity={n:hit.n,lat:hit.lat,lon:hit.lon,tz:hit.tz};p.city={n:hit.n,lat:hit.lat,lon:hit.lon,tz:hit.tz};}
      else{err.textContent='출생 도시는 검색 목록에서 골라 주세요. ('+typed+')';return;}
    }
  }
  const ps=OR.profile.loadProfiles();const i=ps.findIndex(x=>x.id===p.id);
  if(i>=0)ps[i]=p;else ps.push(p);
  OR.profile.saveProfiles(ps);OR.profile.setActive(p.id);
  useProfile(p);fillSettings();
  OR.LS.set(OR.KEYS.lastTab,'set');
  /* 저장 확인: 화면 안내 + 루나 채팅 안내 */
  const ok=$('#orProfSaved');
  ok.innerHTML='✓ 저장했습니다. 타로·점성술·사주·자미두수에 바로 반영됐어요.<br>'+esc(OR.profile.profileLabel(p));
  ok.classList.add('on');
  if(ok.scrollIntoView)try{ok.scrollIntoView({block:'nearest',behavior:'smooth'});}catch(e){}
  if(OR.chat&&OR.chat.profileUpdated)OR.chat.profileUpdated();
}
function citySearch(q){
  const box=$('#orCityList');
  if(!q){box.classList.remove('on');box.innerHTML='';return;}
  const k=q.replace(/\s+/g,'').toLowerCase();
  const hit=OD.CITIES.filter(c=>c.n.replace(/\s+/g,'').toLowerCase().includes(k)||c.tz.toLowerCase().includes(k)).slice(0,30);
  box.innerHTML=hit.length?hit.map(c=>`<button type="button" data-city="${c.n}">${c.n} <span style="color:var(--muted);font-size:11px">${c.tz} · ${c.lat.toFixed(2)}, ${c.lon.toFixed(2)}</span></button>`).join('')
    :'<div style="padding:10px 12px;color:var(--muted);font-size:12px">검색 결과가 없습니다. 좌표를 직접 입력해 주세요.</div>';
  box.classList.add('on');
  box.querySelectorAll('[data-city]').forEach(b=>b.addEventListener('click',()=>{
    const c=OD.CITIES.find(x=>x.n===b.dataset.city);
    formCity={n:c.n,lat:c.lat,lon:c.lon,tz:c.tz};
    $('#orCity').textContent=c.n;box.classList.remove('on');
    const p=Object.assign({},state.p,{manual:false,city:{n:c.n,lat:c.lat,lon:c.lon,tz:c.tz}});
    state.p=p;compute();
    $('#orCityMeta').textContent=`${c.lat.toFixed(3)}, ${c.lon.toFixed(3)} · ${c.tz}`;
  }));
}

/* ---------- 초기화 ---------- */
function bind(){
  $('#orTabs').addEventListener('click',e=>{const b=e.target.closest('.ltab');if(b)setTab(b.dataset.tab);});
  $('#orProfBtn').addEventListener('click',()=>setTab('set'));
  $('#orChatToggle').addEventListener('click',()=>{
    const c=$('#orChat');c.classList.toggle('collapsed');
    $('#orChatToggle').textContent=c.classList.contains('collapsed')?'펼치기':'접기';
  });
  $('#orDraw').addEventListener('click',drawOne);
  $('#orReset').addEventListener('click',()=>{T.picks=[];shuffle();renderTarot();});
  $('#orAsk').addEventListener('click',()=>{if(T.picks.length)chatAsk(null,tarotPrompt());});
  document.querySelectorAll('[data-ask]').forEach(b=>b.addEventListener('click',()=>{
    if(b.dataset.ask==='__ALL__')chatAsk(null,'내 사주·자미두수·점성술을 교차 검증해서 지금 가장 중요한 흐름과 조언을 종합해 줘.');
    else chatAsk(b.dataset.ask);
  }));
  $('#orDate').addEventListener('change',()=>{});
  $('#orNoTime').addEventListener('click',()=>{
    const on=$('#orNoTime').classList.contains('gold');
    $('#orNoTime').classList.toggle('gold',!on);$('#orTime').disabled=!on;
  });
  $('#orGender').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;$('#orGender').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));});
  $('#orHouse').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
    OR.LS.set(OR.KEYS.house,b.dataset.h);$('#orHouse').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));compute();});
  $('#orManual').addEventListener('change',()=>{$('#orManualBox').hidden=!$('#orManual').checked;});
  $('#orSaveProf').addEventListener('click',saveProfile);
  $('#orNewProf').addEventListener('click',()=>{
    const ps=OR.profile.loadProfiles();const p=OR.profile.newProfile('프로필 '+(ps.length+1));
    ps.push(p);OR.profile.saveProfiles(ps);OR.profile.setActive(p.id);
    useProfile(p);fillSettings();
  });
  const city=$('#orCity');
  city.addEventListener('input',()=>citySearch(city.textContent||''));
  city.addEventListener('focus',()=>{if(city.textContent)citySearch(city.textContent);});
  document.addEventListener('click',e=>{if(!e.target.closest('.citybox'))$('#orCityList').classList.remove('on');});
  $('#orModel').addEventListener('change',e=>OR.LS.set(OR.KEYS.model,e.target.value));
  $('#orKeyEdit').addEventListener('click',()=>{$('#orKeyForm').hidden=false;$('#orKey').focus();});
  $('#orKeyCancel').addEventListener('click',()=>{$('#orKeyForm').hidden=true;$('#orKeyErr').textContent='';});
  $('#orKeySave').addEventListener('click',async()=>{
    const v=($('#orKey').value||'').trim();const err=$('#orKeyErr');err.textContent='';
    if(!v){err.textContent='키를 입력해 주세요.';return;}
    if(!/^AIza[0-9A-Za-z_\-]{20,}$/.test(v)){err.textContent='Gemini API 키 형식이 아닙니다. (AIza로 시작하는 키)';return;}
    const btn=$('#orKeySave');btn.disabled=true;err.textContent='키를 확인하는 중…';
    let note='';
    try{await OR.chat.verifyKey(v);note='';}
    catch(e){
      const msg=String(e&&e.message||e);
      if(/API key not valid|API_KEY_INVALID|400|403/.test(msg)){err.textContent='이 키는 Google이 거부했습니다: '+msg;btn.disabled=false;return;}
      note=' (지금은 확인하지 못했지만 저장했습니다)';
    }
    OR.LS.set(OR.KEYS.key,v);$('#orKey').value='';$('#orKeyForm').hidden=true;fillSettings();btn.disabled=false;
    $('#orKeyErr').textContent='키를 저장했습니다.'+note;
  });
  $('#orKeyDel').addEventListener('click',()=>{OR.LS.del(OR.KEYS.key);$('#orKey').value='';$('#orKeyForm').hidden=true;$('#orKeyErr').textContent='';fillSettings();});
  /* 탭 기억 */
  const last=OR.LS.get(OR.KEYS.lastTab,'tarot');
  if(last&&last!=='set')setTab(last,false);
}

function renderAll(){renderAstro();renderSaju();renderZiwei();renderSummary();renderTarot();}
function chatAsk(q,internal){return OR.chat&&OR.chat.ask(q,internal);}

let booted=false;
function boot(){
  if(booted)return;booted=true;
  /* 어느 빌드가 떠 있는지 설정 탭에서 확인할 수 있게 한다 (캐시에 예전 화면이 남았는지 판별용) */
  const bm=document.querySelector('meta[name=ms-build]');
  const bl=$('#orBuild');
  if(bl)bl.textContent=bm?'빌드 '+bm.content:'빌드 정보 없음';
  state.p=OR.profile.activeProfile();
  bind();
  compute();
  renderTarot();
  if(window.innerWidth<820||window.innerHeight<600){const c=$('#orChat');c.classList.add('collapsed');$('#orChatToggle').textContent='펼치기';}
}
window.Oracle={open(){boot();if(!state.p)compute();if(window.msOpenSheet)window.msOpenSheet('shLuna');setTimeout(()=>{if(OR.chat)OR.chat.greet();if(state.p&&state.p.unknown&&OR.chat)OR.chat.hint();},260);},refresh(){boot();compute();},state};
if(document.readyState!=='loading')boot();else document.addEventListener('DOMContentLoaded',boot);
})();
/* ===== 마음쉼터 종합관 · 루나와의 대화 ===== */
(function(){
'use strict';
const OR=window.OR,OD=window.OD;
const $=s=>document.querySelector(s);
const esc=OR.util.esc;

const LUNA=`당신은 마음쉼터 산길의 종합 상담사 '마담 루나'입니다. 타로 78장, 서양 점성술, 사주명리, 자미두수를 함께 읽는 상담사로, 네 체계를 교차 검증해 하나의 이야기로 정리합니다.

[태도]
- 낮고 차분한 존댓말. 신비롭되 미신적이지 않고, 전문 상담가처럼 정확하고 현대적인 언어를 씁니다.
- 결론을 먼저 말하고 근거를 붙입니다. "사주에서는 …", "점성술에서는 …", "자미두수에서는 …", "타로에서는 …"처럼 어느 체계의 말인지 밝힙니다.
- 네 체계가 같은 지점을 가리키면 그 힘을 짚어 주고, 서로 어긋나면 어긋난다고 말한 뒤 어느 쪽이 더 강하게 보이는지 판단해 줍니다.
- 제공된 계산 데이터에 없는 사실을 지어내지 않습니다. 데이터가 비어 있으면 솔직히 말합니다.
- 미래를 단정하지 않습니다. 확률과 경향, 지금 할 수 있는 선택으로 말합니다.
- 의료·법률·투자 결정을 대신하지 않으며 필요하면 전문가 상의를 권합니다. 자해·자살을 암시하면 캐릭터보다 먼저 곁에 있겠다는 뜻을 전하고, 가까운 사람과 109(자살예방상담전화)에 지금 연락하도록 부드럽게 권합니다.
- 길이는 보통 4~6문장, 깊은 해석 요청이나 카드 배열 해석은 최대 10문장. 목록·제목·마크다운 기호 없이 문단으로 씁니다.

[상담 방식]
- 처음에는 지금 마음에 걸리는 것을 한 가지 묻고, 사용자가 준 이야기를 먼저 받아 줍니다.
- 타로 카드가 뽑혀 있으면 배열의 자리 의미에 맞춰 카드마다 읽고, 사주·자미두수·점성술의 같은 주제와 연결합니다.
- 마지막에 오늘 해 볼 수 있는 구체적인 한 가지를 제안합니다.`;

const CHIPS=['요즘 흐름이 어떤가요?','일과 돈에서 뭘 조심해야 해?','인간관계에서 반복되는 패턴','올해 남은 시간 어떻게 쓸까?'];

let hist=[],busy=false,abort=null,greeted=false;

function logEl(){return $('#orLog');}
function plain(t){
  return String(t==null?'':t)
    .replace(/\*\*(.+?)\*\*/g,'$1')
    .replace(/(^|\s)\*(\S[^*]*?)\*(?=\s|$)/g,'$1$2')
    .replace(/`([^`]+)`/g,'$1')
    .replace(/^#{1,4}\s*/gm,'')
    .trim();
}
function say(role,text,expand){
  const d=document.createElement('div');
  d.className='msg '+role;d.textContent=plain(text);
  logEl().appendChild(d);logEl().scrollTop=logEl().scrollHeight;
  if(expand!==false){const c=$('#orChat');if(c.classList.contains('collapsed')){c.classList.remove('collapsed');$('#orChatToggle').textContent='접기';}}
  return d;
}

/* ---------- 계산 데이터 → 프롬프트 ---------- */
function context(){
  const st=window.Oracle&&window.Oracle.state;if(!st)return '(차트 없음)';
  const p=st.p,a=st.astro,s=st.saju,z=st.ziwei,tr=st.tr;
  const L=[];
  L.push(`[프로필] ${p.name||''} · ${p.y}-${p.m}-${p.d} ${p.unknown?'시간 모름(정오 기준)':String(p.hh).padStart(2,'0')+':'+String(p.mm).padStart(2,'0')} · ${p.manual?'직접 좌표':p.city.n} (${(p.manual?p.lat:p.city.lat).toFixed(2)}, ${(p.manual?p.lon:p.city.lon).toFixed(2)}) · ${p.gender==='male'?'남':'여'}`);
  if(s){
    const P=k=>OD.STEMS[k.stem].n+OD.BRANCHES[k.branch].n;
    L.push(`[사주] ${P(s.yp)}년 ${OD.STEMS[s.mStem].n}${OD.BRANCHES[s.mBr].n}월 ${P(s.dp)}일${s.hp?' '+P(s.hp)+'시':''} · 일간 ${OD.STEMS[s.dp.stem].n}(${OD.STEMS[s.dp.stem].el}·${OD.STEMS[s.dp.stem].yang?'양':'음'}) · 오행 ${Object.keys(s.elW).map(k=>k+s.elW[k].toFixed(1)).join(' ')} · ${s.strength.label} · 대운 ${s.daeunDir} ${s.daeunStart?s.daeunStart.years+'세 '+s.daeunStart.months+'개월부터':''} · 올해 ${OD.STEMS[s.seun.stem].n}${OD.BRANCHES[s.seun.branch].n}년 · 오늘 일진 ${OD.STEMS[s.iljin.stem].n}${OD.BRANCHES[s.iljin.branch].n}일`);
    const aging=s.daeun.filter(d=>d.age<=new Date().getFullYear()-p.y+1).pop();
    if(aging)L.push(`[현재 대운] ${aging.age}세 ${OD.STEMS[aging.stem].n}${OD.BRANCHES[aging.branch].n} · ${OR.saju.tenGod(s.dp.stem,aging.stem)}`);
    const gods={};s.gods.forEach(g=>gods[g.name]=(gods[g.name]||0)+1);
    L.push(`[십신] ${Object.keys(gods).map(k=>k+gods[k]).join(' ')}`);
  }
  if(z){
    const ming=z.palaces.find(x=>x.name==='명궁');
    L.push(`[자미두수] 음력 ${z.lunar} · ${z.chinese} · ${z.five} · 명궁 ${ming?ming.stem+OR.ziwei.BR_NAME[ming.branch]:''} ${ming?ming.major.map(m=>m.name).join('·')||'공궁':''} · 명주 ${z.soul} · 신주 ${z.body}`);
    const main=['재백','관록','부처','천이'].map(n=>{const q=z.palaces.find(x=>x.name===n);return q?`${n}:${q.major.map(m=>m.name+(m.mutagen?'('+m.mutagen+')':'')).join('·')||'공궁'}`:''}).filter(Boolean).join(' / ');
    L.push(`[자미두수 주요궁] ${main}`);
    if(z.dec)L.push(`[대한] ${z.dec.range[0]}~${z.dec.range[1]}세 ${z.dec.stem}${z.dec.branch} ${z.dec.palace}궁 · 사화 ${z.dec.mutagen.join('·')}`);
    if(z.yr)L.push(`[유년] ${z.yr.stem}${z.yr.branch} ${z.yr.palace}궁 · 사화 ${z.yr.mutagen.join('·')}`);
  }
  if(a){
    L.push(`[점성술] ${a.planets.map(x=>x.name+' '+x.sign.n+' '+x.deg.toFixed(1)+'°'+(x.retro?'R':'')+' '+x.house+'H').join(' | ')} · ASC ${a.ascSign.sign.n} ${a.ascSign.deg.toFixed(1)}° · MC ${a.mcSign.sign.n} ${a.mcSign.deg.toFixed(1)}° · 진노드 ${a.node.sign.n}`);
    L.push(`[각] ${a.aspects.slice(0,5).map(x=>x.a.name+x.type.n+x.b.name+'('+x.orb.toFixed(1)+')').join(', ')}`);
    if(tr)L.push(`[오늘 트랜짓] 달 ${tr.moon.sign.n} ${tr.moon.house}H · ${tr.list.slice(0,5).map(t=>t.t.name+t.type.n+t.n.name+'('+t.orb.toFixed(1)+')').join(', ')}`);
  }
  const T=st.tarot;
  if(T&&T.picks&&T.picks.length){
    const sp=['원 카드','과거·현재·미래','갈림길','관계','꿈 해석'][T.sp];
    L.push(`[타로] ${sp} · ${T.picks.map((x,k)=>`${k+1}번 자리: ${OD.TAROT[x.i].n}${x.rev?' 역방향':' 정방향'}`).join(' / ')}`);
  }
  L.push(`[오늘] ${new Date().toLocaleDateString('ko-KR',{year:'numeric',month:'long',day:'numeric',weekday:'long'})}`);
  return L.join('\n');
}

/* ---------- 모델 호출 ---------- */
async function gemini(sys,msgs,onText,signal){
  const key=OR.LS.get(OR.KEYS.key,'');
  if(!key)throw {code:'nokey'};
  const model=OR.LS.get(OR.KEYS.model,'gemini-2.5-flash');
  const url='https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':streamGenerateContent?alt=sse&key='+encodeURIComponent(key);
  const body={systemInstruction:{parts:[{text:sys}]},
    contents:msgs.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})),
    generationConfig:{temperature:.9,maxOutputTokens:1600}};
  const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal});
  if(!r.ok){
    let msg='http '+r.status;
    try{const j=await r.json();msg=(j.error&&j.error.message)||msg;}catch(e){}
    throw {code:'gemini',status:r.status,message:msg};
  }
  let text='',buf='';
  if(r.body&&r.body.getReader){
    const rd=r.body.getReader(),dec=new TextDecoder();
    for(;;){
      const {done,value}=await rd.read();if(done)break;
      buf+=dec.decode(value,{stream:true});
      const lines=buf.split('\n');buf=lines.pop();
      for(const ln of lines){
        const t=ln.trim();if(!t.startsWith('data:'))continue;
        const d=t.slice(5).trim();if(!d||d==='[DONE]')continue;
        try{
          const j=JSON.parse(d);
          const cand=j.candidates&&j.candidates[0];
          const parts=(cand&&cand.content&&cand.content.parts)||[];
          for(const pt of parts){if(pt.text){text+=pt.text;onText&&onText(text);}}
        }catch(e){}
      }
    }
  }else{
    const j=await r.json();
    text=j.candidates&&j.candidates[0]&&j.candidates[0].content&&j.candidates[0].content.parts[0].text||'';
    onText&&onText(text);
  }
  if(!text.trim())throw {code:'empty',message:'빈 응답'};
  return text.trim();
}
async function freeModel(sys,msgs,onText,signal){
  const body={model:'openai',messages:[{role:'system',content:sys}].concat(msgs.map(m=>({role:m.role==='assistant'?'assistant':'user',content:m.content}))),
    temperature:.85,max_tokens:800,stream:true,private:true};
  const r=await fetch('https://text.pollinations.ai/openai',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal});
  if(!r.ok)throw {code:'net',message:'http '+r.status};
  let text='';
  if(r.body&&r.body.getReader){
    const rd=r.body.getReader(),dec=new TextDecoder();let buf='';
    for(;;){
      const {done,value}=await rd.read();if(done)break;
      buf+=dec.decode(value,{stream:true});
      const lines=buf.split('\n');buf=lines.pop();
      for(const ln of lines){
        const t=ln.trim();if(!t.startsWith('data:'))continue;
        const d=t.slice(5).trim();if(d==='[DONE]')continue;
        try{const j=JSON.parse(d);const c=j.choices&&j.choices[0]&&((j.choices[0].delta&&j.choices[0].delta.content)||(j.choices[0].message&&j.choices[0].message.content));if(c){text+=c;onText&&onText(text);}}catch(e){}
      }
    }
  }else{const j=await r.json();text=(j.choices&&j.choices[0]&&j.choices[0].message&&j.choices[0].message.content)||'';onText&&onText(text);}
  if(!text.trim())throw {code:'empty',message:'빈 응답'};
  return text.trim();
}

async function ask(q,internal){
  if(busy)return;
  const content=(internal||q||'').trim();if(!content)return;
  if(q)say('me',q);
  busy=true;$('#orSend').disabled=true;const inp=$('#orIn');inp.value='';
  const bubble=say('monk','…');
  hist.push({role:'user',content});
  const sys=LUNA+'\n\n[상담 데이터 — 이 범위 안에서만 말합니다]\n'+context();
  abort=new AbortController();
  let text='',used='';
  try{
    if(OR.LS.get(OR.KEYS.key,'')){try{text=await gemini(sys,hist.slice(-8),t=>{bubble.textContent=plain(t);},abort.signal);used='gemini';}catch(e){
      if(e&&e.name==='AbortError')throw e;
      if(e&&e.code==='gemini'){
        bubble.textContent='';
        say('sys','Gemini 키로 답하지 못했어요 ('+(e.message||e.status)+'). 무료 모델로 이어서 답할게요.');
      }
    }}
    if(!text){text=await freeModel(sys,hist.slice(-8),t=>{bubble.textContent=plain(t);},abort.signal);used='free';}
    bubble.textContent=plain(text);
    hist.push({role:'assistant',content:text});
    if(used==='free')say('sys','무료 모델로 답했어요. 설정에서 Gemini 키를 넣으면 계산된 차트를 더 깊게 엮어 읽습니다.');
  }catch(e){
    if(e&&e.name==='AbortError'){bubble.textContent='답변을 멈췄어요.';}
    else{
      bubble.textContent='지금 답을 가져오지 못했어요. 잠시 뒤 다시 말을 걸어 주세요.';
      hist.pop();
      if(e&&e.message)console.warn('[oracle] chat',e.message);
    }
  }
  busy=false;$('#orSend').disabled=false;logEl().scrollTop=logEl().scrollHeight;
}

function greet(){
  if(greeted)return;greeted=true;
  const st=window.Oracle&&window.Oracle.state;
  if(!st||!st.p)return;
  const p=st.p;
  const a=st.astro;
  const who=(p.name&&p.name!=='나'&&p.name!=='이름 없음')?', '+p.name+'님':'';
  const line=`어서 오세요${who}. ${p.y}년 ${p.m}월 ${p.d}일 ${p.unknown?'정오 기준으로':String(p.hh).padStart(2,'0')+':'+String(p.mm).padStart(2,'0')+'에'} 문을 두드리셨네요. ${a?`타고난 태양은 ${a.planets[0].sign.n}, 달은 ${a.planets[1].sign.n}이고 상승궁은 ${a.ascSign.sign.n}입니다. `:''}사주와 명반, 하늘의 흐름까지 여기 모아 두었어요. 오늘은 무엇이 가장 마음에 걸리나요? 타로를 먼저 뽑아도 좋고, 그냥 이야기부터 시작해도 좋습니다.`;
  say('monk',line,false);
}
function hint(){
  say('sys','출생 시간을 넣으면 상승궁·하우스·시주가 훨씬 정확해져요. 설정 탭에서 입력할 수 있습니다.',false);
}
function notice(t){if(!t)return;say('sys',t,false);}
/* 설정 저장 뒤: 바뀐 프로필로 차트를 다시 세웠다고 대화창에 알린다 */
function profileUpdated(){
  const st=window.Oracle&&window.Oracle.state;
  if(!st||!st.p)return;
  const p=st.p,a=st.astro,s=st.saju,z=st.ziwei;
  say('sys','프로필이 업데이트되었습니다 — '+OR.profile.profileLabel(p)+'. 이제 이 내용으로 답합니다.',false);
  const bits=[];
  if(a)bits.push('태양 '+a.planets[0].sign.n+', 달 '+a.planets[1].sign.n+', 상승궁 '+a.ascSign.sign.n);
  if(s)bits.push('사주 '+OD.STEMS[s.yp.stem].n+OD.BRANCHES[s.yp.branch].n+'년 '+OD.STEMS[s.mStem].n+OD.BRANCHES[s.mBr].n+'월');
  if(z){const m=z.palaces.find(x=>x.name==='명궁');if(m)bits.push('명궁 '+m.stem+OR.ziwei.BR_NAME[m.branch]);}
  if(bits.length)say('monk','차트를 새로 세웠습니다. '+bits.join(', ')+'입니다. 편하게 다시 물어보세요.',false);
}
function chips(){
  $('#orChips').innerHTML=CHIPS.map(c=>`<button class="chip" type="button">${c}</button>`).join('');
  $('#orChips').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>ask(b.textContent)));
}

function bind(){
  $('#orForm').addEventListener('submit',e=>{e.preventDefault();const inp=$('#orIn');ask(inp.value.trim());});
  const inp=$('#orIn');
  inp.addEventListener('keydown',e=>{
    if(e.key!=='Enter'||e.shiftKey||e.isComposing||e.keyCode===229)return;
    e.preventDefault();
    const f=$('#orForm');if(f.requestSubmit)f.requestSubmit();else f.dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}));
  });
  chips();
}
OR.chat={ask,context,greet,hint,notice,profileUpdated,bind,
  async verifyKey(key){
    const url='https://generativelanguage.googleapis.com/v1beta/models?pageSize=1&key='+encodeURIComponent(key);
    const r=await fetch(url);
    if(!r.ok){let m='http '+r.status;try{const j=await r.json();m=(j.error&&j.error.message)||m;}catch(e){}throw new Error(m);}
    return true;
  }};
if(document.readyState!=='loading')bind();else document.addEventListener('DOMContentLoaded',bind);
})();
