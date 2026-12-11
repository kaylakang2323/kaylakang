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

/* ---------- 프로필 (최대 3명) ---------- */
const MAX_PROFILES=3;
const DEFAULT_CITY=OD.CITIES[0];
/* 예시로 보여 주는 생년월일은 1990년 1월 1일 12:00 이다. 개인 생일은 코드·안내 문구에 두지 않고
   설정에서 직접 넣어 기기에만 저장한다. */
const DEFAULT_Y=1990,DEFAULT_M=1,DEFAULT_D=1,DEFAULT_HH=12,DEFAULT_MM=0;
function newProfile(name){
  return {id:'p'+Math.random().toString(36).slice(2,8),name:name||'',y:DEFAULT_Y,m:DEFAULT_M,d:DEFAULT_D,hh:DEFAULT_HH,mm:DEFAULT_MM,unknown:false,gender:'female',
    city:{n:'서울',lat:37.5665,lon:126.9780,tz:'Asia/Seoul'},manual:false,lat:37.5665,lon:126.9780,tz:'Asia/Seoul'};
}
/* 프로필은 저절로 만들지 않는다. 새 기기에서는 비어 있는 것이 정상이고,
   사용자가 설정에서 추가하거나 채팅에 생년월일을 적을 때 그때 만든다. */
function loadProfiles(){
  let ps=LS.get(OR.KEYS.profiles,null);
  if(!Array.isArray(ps))ps=[];
  ps=ps.filter(p=>p&&typeof p==='object'&&p.id&&p.y);
  /* 저장된 프로필이 3명을 넘으면 지금 쓰는 프로필을 남기고 앞에서부터 3명만 둔다 */
  if(ps.length>MAX_PROFILES){
    const id=LS.get(OR.KEYS.active,null);
    const act=ps.find(p=>p.id===id);
    const rest=ps.filter(p=>p.id!==id);
    ps=(act?[act].concat(rest):rest).slice(0,MAX_PROFILES);
    LS.set(OR.KEYS.profiles,ps);
  }
  const aid=LS.get(OR.KEYS.active,null);
  if(!ps.find(p=>p.id===aid)){if(ps.length)LS.set(OR.KEYS.active,ps[0].id);else LS.del(OR.KEYS.active);}
  return ps;
}
function saveProfiles(ps){LS.set(OR.KEYS.profiles,ps);}
function activeProfile(){
  const ps=loadProfiles();const id=LS.get(OR.KEYS.active,null);
  return ps.find(p=>p.id===id)||ps[0]||null;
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
OR.profile={newProfile,loadProfiles,saveProfiles,activeProfile,setActive,profilePoint,profileInstant,profileLabel,DEFAULT_CITY,DEFAULT_Y,DEFAULT_M,DEFAULT_D,DEFAULT_HH,DEFAULT_MM,MAX_PROFILES};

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
function hasJong(w){const x=String(w==null?'':w).trim();if(!x)return false;const c=x.charCodeAt(x.length-1);if(c>=0xAC00&&c<=0xD7A3)return (c-0xAC00)%28!==0;return false;}
function J(w,pair){const a=pair.split('/');return hasJong(w)?a[0]:a[1];}

/* ---------- 점성술 ---------- */
function astro(c,tr){
  const sun=c.planets[0],moon=c.planets[1],asc=c.ascSign;
  const out=[];
  out.push({h:'Big 3',p:[
    `태양은 ${sun.sign.n} ${fmtDeg(sun.deg)}. ${(OD.PS[sun.signIdx]||[])[0]}. 겉으로 드러나는 정체성과 삶의 방향이 여기에 있습니다.`,
    `달은 ${moon.sign.n} ${fmtDeg(moon.deg)} ${moon.house}하우스. ${(OD.PS[moon.signIdx]||[])[1]}. 감정이 안심하는 방식과 가까운 사람에게 기대는 방식입니다.`,
    `상승궁은 ${asc.sign.n} ${fmtDeg(asc.deg)}. ${asc.sign.asc} ${asc.sign.gift}이 첫인상으로 먼저 나옵니다.`
  ]});
  const order=Object.keys(c.el).sort((a,b)=>c.el[b]-c.el[a]);
  const many=order[0],few=order[order.length-1];
  const modeOrder=Object.keys(c.md).sort((a,b)=>c.md[b]-c.md[a]);
  out.push({h:'원소 균형',p:[
    `${many} ${c.el[many]} · ${order[1]} ${c.el[order[1]]} · ${order[2]} ${c.el[order[2]]} · ${few} ${c.el[few]}. ${el[many].k}${J(el[many].k,'이/가')} 중심을 잡고, ${el[few].k}${J(el[few].k,'은/는')} 상대적으로 적습니다.`,
    `${modeOrder[0]} ${c.md[modeOrder[0]]}개로 ${OD.MODE[modeOrder[0]].k}${J(OD.MODE[modeOrder[0]].k,'이/가')} 강합니다. ${c.md[modeOrder[0]]>=5?'한 방향으로 오래 밀어붙이는 힘이 크지만, 전환이 늦어질 수 있습니다.':'여러 힘이 고르게 섞여 있습니다.'}`
  ]});
  const hs={};c.planets.forEach(p=>hs[p.house]=(hs[p.house]||0)+1);
  const htop=Object.keys(hs).sort((a,b)=>hs[b]-hs[a])[0];
  if(hs[htop]>=3){
    const H=OD.HOUSES[htop-1];
    out.push({h:'하우스 강조',p:[`${htop}하우스에 행성 ${hs[htop]}개가 모여 있습니다. ${H.k} — ${H.d}가 이 사람의 삶에서 반복해서 중요해지는 주제입니다.`]});
  }
  if(c.aspects.length){
    const a=c.aspects.slice(0,3);
    out.push({h:'주요 각도',p:a.map(x=>`${x.a.name} ${x.type.n} ${x.b.name} (${fmtDeg(x.orb)}). ${OD.ASPECT_TEXT[x.type.id]([x.a.name,x.b.name])} ${x.a.key}${J(x.a.key,'과/와')} ${x.b.key}${J(x.b.key,'이/가')} 서로를 자극합니다.`)});
  }
  if(tr&&tr.list.length){
    out.push({h:'오늘의 트랜짓',p:tr.list.slice(0,3).map(t=>`지금 ${t.t.name}${J(t.t.name,'이/가')} 출생 ${t.n.name}에 ${t.type.n} (${fmtDeg(t.orb)}). ${OD.ASPECT_TEXT[t.type.id](['지금의 '+t.t.name,'타고난 '+t.n.name])} 오늘은 ${t.n.key} 쪽에서 변화가 감지됩니다.`)});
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
  out.push({h:'오행',p:[`${many}(${s.elW[many].toFixed(1)})이 가장 많고 ${none}(${s.elW[none].toFixed(1)})이 가장 적습니다. ${EL_TRAIT[many]}의 힘이 자연스럽게 나오고, ${EL_TRAIT[none]}${J(EL_TRAIT[none],'은/는')} 의식해서 채워야 합니다.`]});
  const godCnt={};s.gods.forEach(g=>godCnt[g.name]=(godCnt[g.name]||0)+1);
  const gtop=Object.keys(godCnt).sort((a,b)=>godCnt[b]-godCnt[a])[0];
  const gi=OD.TEN_GODS.find(g=>g.n===gtop);
  out.push({h:'십신',p:[`${gtop}${J(gtop,'이/가')} ${godCnt[gtop]}개로 가장 많습니다. ${gi?gi.d:''}`]});
  const cur=s.daeun.find(d=>{const age=(new Date().getFullYear())-s.instant.y+1;return age>=d.age&&age<d.age+10;});
  if(cur){
    const cs=OD.STEMS[cur.stem],cb=OD.BRANCHES[cur.branch];
    out.push({h:'현재 대운',p:[`${cur.age}세부터 ${OD.STEMS[cur.stem].n}${OD.BRANCHES[cur.branch].n} 대운입니다. ${cs.el}·${cb.el}의 기운이 ${OD.TEN_GODS.find(g=>g.n===OR.saju.tenGod(s.dp.stem,cur.stem))?.n||''}${J(OD.TEN_GODS.find(g=>g.n===OR.saju.tenGod(s.dp.stem,cur.stem))?.n||'','으로/로')} 작동하는 10년입니다.`]});
  }
  /* 올해·오늘은 '올해 · 오늘' 카드에서 원국과의 관계까지 길게 푼다. 여기서는 중복하지 않는다. */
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
  const pOf=nm=>{for(const q of z.palaces){if(q.major.some(x=>x.name===nm)||q.minor.some(x=>x.name===nm))return q;}return null;};
  const sp=pOf(soul),bp=pOf(body);
  out.push({h:'명주·신주',p:[`명주는 ${soul}, 신주는 ${body}입니다. `+(sp?`명주 ${soul}은 ${sp.name}궁에 앉아, 평생의 성향이 ${sp.name}궁의 주제에서 반복해서 드러납니다. `:'')+(bp?`신주 ${body}는 ${bp.name}궁에 앉아, 나이 들며 그 궁의 주제가 성향으로 굳습니다.`:'')]});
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
/* ===== 마음쉼터 종합관 · 자세히 풀어 쓴 해설 + 종합 리포트 ===== */
/* o-report.js 뒤에 붙는다. 계산 결과(점성술·사주·자미두수)를 초보자도 읽을 수 있는
   긴 우리말 문장으로 풀어 내는 것이 이 파일의 일이다. 전문 용어는 먼저 쓰고 바로 뜻을 붙인다. */
(function(){
'use strict';
const OR=window.OR,OD=window.OD;
const S=OD.SIGNS;
const fmtDeg=d=>OR.report.fmtDeg(d);
const sec=(h,s,p,l)=>({h:h,s:s||'',p:p||[],l:l||[]});
/* 한국어 조사: 앞 글자의 받침에 따라 '이/가', '은/는'을 고른다 */
function hasJong(w){const t=String(w==null?'':w).trim();if(!t)return false;const c=t.charCodeAt(t.length-1);if(c>=0xAC00&&c<=0xD7A3)return (c-0xAC00)%28!==0;return false;}
function J(w,pair){const a=pair.split('/');return hasJong(w)?a[0]:a[1];}
const el_h={불:'열정과 추진',흙:'현실과 지속',공기:'사고와 관계',물:'감정과 공감'};

/* ---------- 별자리별 긴 해석 ---------- */
const SUN_LONG=[
'태양이 양자리에 있으면 삶의 중심에 "먼저 시작하는 일"이 놓입니다. 결정이 빠르고, 남들이 아직 망설일 때 이미 첫발을 떼어 놓습니다. 새로운 판을 열고 앞장서는 자리에서 힘이 나며, 뒤에서 기다리는 일은 답답해합니다. 다만 시작한 일을 끝까지 끌고 가는 인내는 다른 자리에서 보충해야 합니다.',
'태양이 황소자리에 있으면 자기 가치를 천천히 쌓아 올리는 것이 삶의 축입니다. 감각이 좋아 좋은 것을 알아보는 눈이 있고, 한 번 정한 것을 쉽게 바꾸지 않습니다. 손에 잡히는 결과와 안정된 생활이 마음을 편하게 합니다. 변화가 필요할 때 몸이 먼저 굳는 것을 의식적으로 풀어 주면 훨씬 유연해집니다.',
'태양이 쌍둥이자리에 있으면 말과 글로 자신을 드러내는 사람입니다. 이해가 빠르고 궁금한 것이 많아, 대화 속에서 에너지가 살아납니다. 여러 가지를 동시에 다루는 데 능하고, 사람과 정보를 이어 주는 역할에서 빛납니다. 한 가지를 깊이 파는 힘을 의식해서 붙여 두면 재능이 오래갑니다.',
'태양이 게자리에 있으면 사람과 기억을 품는 것이 삶의 중심입니다. 정서가 깊고, 곁에 있는 사람이 편안한지를 늘 살핍니다. 익숙한 공간과 가족 같은 관계에서 힘을 얻고, 낯선 곳에서는 시간이 필요합니다. 기분의 파도에 휩쓸리지 않도록 자기만의 안전한 자리를 마련해 두면 좋습니다.',
'태양이 사자자리에 있으면 표현하고 인정받는 자리에서 빛이 납니다. 따뜻한 자신감이 있어 사람들이 자연스럽게 모이고, 무대가 커질수록 힘이 납니다. 존재 자체로 분위기를 밝히는 사람입니다. 인정이 없을 때 힘이 급격히 빠지는 것을 알아 두면 중심을 지키기가 훨씬 쉽습니다.',
'태양이 처녀자리에 있으면 다듬고 고쳐 완성도를 높이는 일이 삶의 축입니다. 관찰이 정확하고, 쓸모 있는 개선을 잘 만듭니다. 남들이 지나치는 작은 결함을 먼저 보고 고치려 합니다. 스스로에게 매기는 기준을 조금만 낮추면 같은 재능으로 훨씬 오래 갈 수 있습니다.',
'태양이 천칭자리에 있으면 관계와 균형 속에서 자신을 완성합니다. 상대의 입장을 먼저 읽고, 판을 매끄럽게 만드는 재주가 있습니다. 혼자보다 함께할 때 판단이 또렷해집니다. 결정을 미루는 습관만 다스리면 사람들 사이에서 가장 신뢰 받는 자리에 섭니다.',
'태양이 전갈자리에 있으면 얕게 넘어가지 않고 진실까지 파고드는 것이 삶의 축입니다. 한 번 마음을 준 곳에는 깊이 몰입하고, 겉으로 드러나지 않는 것을 알아차립니다. 위기에서 오히려 단단해집니다. 의심이 앞설 때 그 마음을 말로 꺼내는 연습이 관계를 살립니다.',
'태양이 사수자리에 있으면 더 넓은 세계와 의미를 향해 나아가는 사람입니다. 이야기에 힘이 있고 큰 그림을 잘 그리며, 사람들에게 방향을 제시합니다. 틀에 갇히는 것을 견디지 못합니다. 약속을 가볍게 만들지 않도록 현실의 세부를 챙기면 신뢰가 따라옵니다.',
'태양이 염소자리에 있으면 자기 자리를 직접 쌓아 올리는 것이 삶의 축입니다. 책임을 견디는 힘이 있고, 시간이 지날수록 단단해집니다. 화려함보다 오래 남는 것을 만드는 쪽에 끌립니다. 성취 뒤에 오는 감정을 미루지 말고 챙겨 주면 훨씬 오래 갑니다.',
'태양이 물병자리에 있으면 남과 다른 관점으로 세상을 보는 사람입니다. 집단의 흐름을 한 발 떨어져 읽고, 새로운 방식을 먼저 시도합니다. 개인의 자유와 공동의 이익을 함께 생각합니다. 그 거리감이 무관심으로 읽히지 않도록 마음을 한 번씩 내보이면 좋습니다.',
'태양이 물고기자리에 있으면 경계를 녹이며 사람과 세계를 이어 주는 사람입니다. 공감이 깊고 분위기를 잘 읽으며, 예술과 영성에서 큰 힘을 냅니다. 정해진 규칙보다 눈에 보이지 않는 흐름을 먼저 느낍니다. 경계를 세우는 연습이 이 재능을 지켜 줍니다.'
];
const MOON_LONG=[
'감정이 빠르게 일어나고 빠르게 지나갑니다. 화가 나면 그 자리에서 말하고, 끝나면 미련이 적은 편입니다. 안심은 "지금 바로 움직일 수 있다"는 감각에서 옵니다. 감정을 참는 것보다 빨리 표현하고 빨리 정리하는 쪽이 이 사람에게는 건강합니다.',
'감정이 천천히 데워지고 한 번 데워지면 오래갑니다. 몸이 편안하고 생활이 흔들리지 않을 때 마음이 놓입니다. 갑작스러운 변화는 감정의 소화가 늦어지므로, 시간을 두고 적응할 여지를 스스로에게 주면 좋습니다.',
'감정을 말로 풀어야 정리가 됩니다. 혼자 곱씹기보다 누군가에게 이야기할 때 마음이 가벼워집니다. 지루함이 곧 불안이 되어, 새로운 정보와 대화가 안심의 재료가 됩니다. 다만 말이 앞서 감정이 얕게 흘러가지는 않도록 한 번 더 듣는 것이 좋습니다.',
'감정이 깊고 기억이 오래 남습니다. 가까운 사람의 표정 하나에도 마음이 움직이고, 집처럼 익숙한 공간에서 회복합니다. 오래된 서운함은 말로 꺼내 놓아야 내려놓을 수 있습니다. 돌보는 마음이 크니, 그 돌봄을 자기에게도 쓰는 연습이 필요합니다.',
'감정이 따뜻하고 표현이 큽니다. 관심과 인정을 받으면 마음이 환해지고, 무시당했다고 느끼면 상처가 깊습니다. 사랑받고 있다는 확신이 있을 때 가장 너그러워집니다. 자존심을 건드리는 말보다 사실을 차분히 확인하는 습관이 관계를 지켜 줍니다.',
'감정을 정리하고 분석하며 다스립니다. 걱정이 먼저 앞서지만, 할 일을 하나씩 해치우면 마음이 가라앉습니다. 몸의 컨디션이 곧 기분이라는 것을 기억하면 좋습니다. 잘 챙기고 있다는 감각이 이 사람에게는 가장 큰 위로입니다.',
'감정이 사람 사이의 균형에 달려 있습니다. 분위기가 어긋나면 마음이 불편하고, 관계가 매끄러우면 편안합니다. 싫은 것을 싫다고 말하는 연습이 감정의 소모를 크게 줄여 줍니다. 혼자 있는 시간도 관계만큼 필요합니다.',
'감정의 깊이가 크고 쉽게 드러내지 않습니다. 한 번 상처받은 기억은 오래 남고, 신뢰를 회복하는 데 시간이 걸립니다. 그만큼 한 번 마음을 열면 끝까지 갑니다. 감정을 숨기기보다 한 사람에게는 보여 주는 것이 이 사람을 지켜 줍니다.',
'감정이 낙관 쪽으로 기울고, 답답함을 견디지 못합니다. 멀리 보는 관점이 생기면 상처가 줄어듭니다. 자유를 빼앗긴 느낌이 들 때 가장 크게 흔들립니다. 약속과 계획을 가볍게 여기면 관계에서 오해가 생기니 그 부분만 챙기면 좋습니다.',
'감정을 참고 미루는 편이라 겉으로는 담담해 보입니다. 혼자 견디다 보면 어느 순간 무거워지므로, 작게라도 표현하는 통로가 필요합니다. 성취로 안심하는 경향이 있어, 쉬는 일도 해야 할 일처럼 계획해 두면 마음이 놓입니다.',
'감정을 한 발 떨어져 관찰합니다. 격렬한 감정보다 이해하려는 태도가 먼저 나오고, 그래서 차갑게 보이기도 합니다. 가까운 사람에게는 설명을 조금 더 붙이면 오해가 사라집니다. 혼자만의 취미와 공부가 감정의 안식처가 됩니다.',
'감정이 스펀지처럼 주변을 흡수합니다. 분위기에 따라 마음이 크게 움직이고, 혼자 있는 시간에 회복합니다. 사람이 많은 자리 뒤에는 반드시 비우는 시간을 두면 좋습니다. 경계를 정해 두면 깊은 공감을 오래 유지할 수 있습니다.'
];
const ASC_LONG=[
'첫인상은 직진하는 눈빛과 빠른 말투입니다. 들어서는 순간 분위기가 앞으로 당겨지고, 망설임 없는 태도가 먼저 보입니다. 처음 만난 사람은 이 사람을 솔직하고 힘 있는 사람으로 기억합니다.',
'첫인상은 차분한 목소리와 편안한 존재감입니다. 서두르지 않는 태도가 안정감을 주고, 시간이 갈수록 신뢰가 쌓입니다. 처음에는 조금 느긋해 보일 수 있습니다.',
'첫인상은 호기심 많은 눈과 재치 있는 대화입니다. 가볍고 밝은 분위기로 금세 가까워지고, 말이 잘 통하는 사람으로 기억됩니다.',
'첫인상은 부드럽고 조심스러운 태도입니다. 낯선 자리에서는 한 걸음 물러서서 분위기를 살피고, 편해지면 다정함이 드러납니다.',
'첫인상은 당당한 자세와 밝은 에너지입니다. 존재감이 분명해 사람들의 시선이 자연스럽게 모이고, 분위기를 끌어올립니다.',
'첫인상은 단정하고 섬세한 태도입니다. 말이 정확하고 군더더기가 없어, 믿을 수 있는 사람으로 읽힙니다.',
'첫인상은 부드러운 미소와 예의입니다. 상대를 편하게 만드는 재주가 있어, 처음 만난 자리에서도 어색함이 적습니다.',
'첫인상은 조용하지만 꿰뚫는 시선입니다. 쉽게 속을 드러내지 않고, 말보다 분위기로 강한 집중을 전합니다.',
'첫인상은 시원한 웃음과 솔직한 말입니다. 자유로운 사람으로 읽히고, 답답한 자리에서 분위기를 트여 줍니다.',
'첫인상은 차분하고 단정한 태도입니다. 진지함과 책임감이 먼저 보이고, 시간이 지나야 유머가 드러납니다.',
'첫인상은 독특한 분위기와 거리감 있는 친절입니다. 남들과 다른 결이 보여 기억에 오래 남습니다.',
'첫인상은 부드럽고 몽환적인 분위기입니다. 말보다 공기로 기억되고, 사람들은 이 사람 앞에서 조금 마음을 놓습니다.'
];
const EL_HI={
불:'불이 많으면 먼저 움직이고 나중에 설명합니다. 추진력과 용기가 강점이고, 결정이 막히는 자리에서 앞장서는 힘이 납니다. 다만 열정이 꺼질 때의 공백을 견디는 힘을 함께 길러야 오래 갑니다.',
흙:'흙이 많으면 눈에 보이고 손에 잡히는 것만 믿습니다. 꾸준함과 현실감이 강점이고, 한 번 세운 기반은 쉽게 무너지지 않습니다. 새로운 방식이 들어올 때 문을 닫지 않도록 여유를 두는 것이 좋습니다.',
공기:'공기가 많으면 생각과 말로 관계를 만듭니다. 이해가 빠르고 관점이 유연해, 복잡한 상황을 정리하는 데 능합니다. 다만 감정의 결을 놓치면 설명이 차갑게 들릴 수 있습니다.',
물:'물이 많으면 분위기와 감정을 먼저 읽습니다. 공감이 깊고 사람의 마음을 잘 헤아립니다. 경계가 흐려지기 쉬우니, 자기를 지키는 선을 그려 두면 재능이 오래갑니다.'
};
const EL_LO={
불:'불이 적으면 결정 앞에서 한 번 더 생각하는 편입니다. 무리하지 않는 안정감이 장점이지만, 미룬 결정이 쌓이면 기회가 먼저 지나갑니다.',
흙:'흙이 적으면 일상의 루틴이 흔들리기 쉽습니다. 아이디어는 많은데 몸이 붙지 않으니, 정해진 시간과 자리를 하나 만드는 것이 큰 도움이 됩니다.',
공기:'공기가 적으면 말보다 감정과 경험으로 소통합니다. 진심은 전해지지만 설명이 부족해 오해가 생기기 쉬우니, 한 문장만 더 붙이면 좋습니다.',
물:'물이 적으면 감정을 뒤로 미루고 일을 먼저 합니다. 견디는 힘은 좋지만, 쌓인 감정을 비우는 시간이 꼭 필요합니다.'
};
const EL_MID={
불:'불은 적당히 있어 필요할 때 힘을 낼 수 있습니다.',
흙:'흙은 적당히 있어 현실을 챙기는 힘이 있습니다.',
공기:'공기는 적당히 있어 생각과 대화가 막히지 않습니다.',
물:'물은 적당히 있어 감정을 읽는 눈이 열려 있습니다.'
};
const MODE_HI={
활동:'활동이 많으면 시작하는 힘이 큽니다. 새 일을 벌이고 첫발을 떼는 데 능하지만, 마무리가 흐려지기 쉽습니다. 끝내는 사람을 곁에 두거나 마감을 작게 쪼개 두면 성과가 남습니다.',
고정:'고정이 많으면 한 번 잡은 것을 끝까지 밀고 갑니다. 지구력이 강점이고, 어려움이 와도 자리를 지킵니다. 변화가 필요할 때 몸이 늦게 반응하므로, 일부러 새 자극을 넣어 두면 굳지 않습니다.',
변통:'변통이 많으면 상황에 맞춰 빠르게 바꿉니다. 적응이 빠르고 여러 역할을 오가는 데 능합니다. 오래 붙잡아야 하는 일에서 집중이 흩어지니, 하나를 고르는 연습이 필요합니다.'
};
const MODE_LO={
활동:'활동이 적으면 스스로 판을 열기보다 주어진 틀 안에서 힘을 냅니다. 안정적이지만 시작이 늦어질 수 있어, 작은 첫 행동을 정해 두면 좋습니다.',
고정:'고정이 적으면 마무리와 유지가 약해집니다. 마음이 바뀌는 대로 흘러가니, 정해진 루틴 하나를 지키는 것이 중심을 잡아 줍니다.',
변통:'변통이 적으면 갑작스러운 변화에 시간이 필요합니다. 예측 가능한 환경에서 강하고, 변화가 올 때는 준비 기간을 미리 두면 흔들리지 않습니다.'
};
const MODE_MID={
활동:'활동은 적당히 있어 필요할 때 시작할 수 있습니다.',
고정:'고정은 적당히 있어 한 번 잡은 일을 지킬 힘이 있습니다.',
변통:'변통은 적당히 있어 상황이 바뀌면 맞춰 갈 수 있습니다.'
};
const PLANET_MEET={
sun:'정체성과 삶의 방향',moon:'감정과 안심의 조건',mercury:'생각과 말',venus:'애정과 가치',mars:'의지와 추진',
jupiter:'확장과 믿음',saturn:'책임과 한계',uranus:'변화와 독창성',neptune:'꿈과 영감',pluto:'변형과 집중',node:'성장의 방향'
};
const ASPECT_BODY={
conj:'두 힘이 한자리에 겹쳐 있어, 두 주제가 따로 움직이지 않고 같은 사건에서 함께 드러납니다. 한쪽이 기울면 다른 쪽도 함께 기울기 때문에, 하나를 다루면 둘이 같이 풀립니다.',
opp:'서로 반대편에서 당깁니다. 한쪽을 밀면 다른 쪽이 비어 버리므로, 어느 하나를 고르기보다 두 요구를 번갈아 채워 주는 방식이 필요합니다. 이 긴장은 사람 사이에서 특히 자주 나타납니다.',
tri:'편안한 각도로 이어져 노력하지 않아도 힘이 나옵니다. 다만 너무 자연스러워 스스로 장점으로 여기지 못할 수 있습니다. 의식해서 쓰면 가장 안정적인 재능이 됩니다.',
sqr:'부딪히며 서로를 자극합니다. 편하지는 않지만 이 마찰이 실제로 움직이게 만드는 힘입니다. 같은 자리에서 반복되는 갈등이 있다면 대개 이 각도가 원인입니다.',
sxt:'가볍게 연결되어 작은 계기로 기회가 열립니다. 먼저 말을 걸고 먼저 제안하는 쪽이 이 기회를 가져갑니다.'
};
const ASPECT_SHORT={conj:'두 주제가 한꺼번에 움직입니다.',opp:'반대편에서 당기니 균형을 잡아야 합니다.',tri:'자연스럽게 흘러 힘이 덜 듭니다.',sqr:'마찰이 생기지만 그만큼 실제로 움직입니다.',sxt:'작은 계기로 기회가 열립니다.'};
const TRANSIT_FEEL={
sun:'자기 자리와 방향을 다시 확인하게 되는',moon:'기분의 결이 하루 안에서 크게 흔들리는',mercury:'말과 계약, 문서가 오가는',
venus:'관계와 돈의 결이 부드러워지는',mars:'밀어붙이는 힘이 세지고 부딪히기 쉬운',jupiter:'기회가 넓어지고 동시에 과해지기 쉬운',
saturn:'미뤄 둔 책임이 정리되는',uranus:'예상하지 못한 변화가 들어오는',neptune:'경계가 흐려지고 영감이 스미는',pluto:'오래된 것이 끝나고 다시 짜이는'
};

/* ---------- 사주 ---------- */
const STEM_LONG={
갑:'갑목은 곧게 자라는 큰 나무입니다. 방향이 정해지면 밀고 나가는 힘이 있고, 이유와 명분이 분명해야 움직입니다. 자라나는 것을 좋아해 배움과 성장에 대한 욕구가 큽니다. 반대로 굽히는 일을 못 견뎌 답답함을 만들기도 하니, 때로는 유연하게 휘는 법을 익히면 훨씬 멀리 갑니다.',
을:'을목은 풀과 덩굴입니다. 단단한 바위 옆에서도 길을 찾아 뻗는 유연함이 있고, 사람과 관계 속에서 힘을 냅니다. 혼자 밀기보다 상황을 엮어 목표에 이르는 방식입니다. 기댈 곳이 없으면 힘이 빠지므로, 자기만의 뿌리를 함께 만들어 두면 좋습니다.',
병:'병화는 한낮의 태양입니다. 밝고 드러내는 힘이 강해 존재 자체로 분위기를 바꾸고, 숨기는 일을 어려워합니다. 사람들 앞에서 힘을 내고 인정받을 때 더 크게 빛납니다. 지나치게 밝히려다 자기 속을 비우지 않도록, 혼자 충전하는 시간을 챙기면 좋습니다.',
정:'정화는 촛불입니다. 가까운 곳을 밝히고 집중력이 좋으며, 섬세하게 사람을 살핍니다. 큰 무대보다 한 사람 곁에서 힘을 내고, 자기 사람을 위해 오래 타오릅니다. 연료를 아껴 쓰듯 자신을 돌보는 시간이 이 사람에게는 특히 중요합니다.',
무:'무토는 산입니다. 묵직하게 자리를 지키고 끝까지 견디는 힘이 있어, 어려울 때 사람들이 기대는 자리가 됩니다. 쉽게 흔들리지 않는 대신 바뀌어야 할 때도 움직이지 않을 수 있습니다. 유연함을 조금 더하면 같은 힘으로 훨씬 멀리 갑니다.',
기:'기토는 밭입니다. 받아들이고 길러 내는 실용적인 힘이 있고, 사람과 일을 키우는 데 능합니다. 겉으로 드러나는 성취보다 뒤에서 만드는 결실이 많습니다. 무엇을 심을지 고르는 일이 성과를 크게 좌우합니다.',
경:'경금은 바위와 칼입니다. 결단이 빠르고 의리를 중시하며, 불필요한 것을 잘라 내는 힘이 있습니다. 말이 직설적이어서 오해를 만들기도 하지만, 그만큼 믿을 수 있는 사람으로 읽힙니다. 자르기 전에 한 번 더 듣는 습관이 관계를 지켜 줍니다.',
신:'신금은 보석입니다. 결이 고운 감각과 완성도를 추구하고, 작은 차이를 알아보는 눈이 있습니다. 섬세함이 강점이지만 스스로에게 엄격해지기 쉬우니, 다그치지 않는 연습이 필요합니다.',
임:'임수는 바다입니다. 넓게 흐르며 크게 품는 스케일이 있고, 큰 그림을 보는 눈이 있습니다. 사람을 담아 내는 힘이 크지만 방향이 없으면 흘러 넘칩니다. 강과 배수로를 정하듯 기준을 세우면 힘이 한곳으로 모입니다.',
계:'계수는 비와 이슬입니다. 섬세하게 스며들어 사람과 상황을 읽고, 조용히 필요한 곳을 채웁니다. 강하게 밀어붙이는 방식보다 스며드는 방식이 잘 맞습니다. 물기가 고이지 않도록 흘려보내는 통로를 만들어 두면 마음이 가벼워집니다.'
};
const STEM_SHORT={갑:'곧게 뻗는 사람',을:'유연하게 엮는 사람',병:'밝게 드러내는 사람',정:'곁을 밝히는 사람',무:'자리를 지키는 사람',기:'길러 내는 사람',경:'결단하는 사람',신:'결을 다듬는 사람',임:'크게 품는 사람',계:'스며드는 사람'};
const EL_HI_S={목:'목이 많으면 계획과 성장에 대한 욕구가 앞섭니다. 시작하는 일이 많아지고 남을 이끌려는 마음도 커집니다. 결실을 만드는 화(火)와 마무리를 잡아 주는 금(金)의 역할이 함께 필요합니다.',
화:'화가 많으면 표현이 빠르고 열정이 앞섭니다. 감정도 빠르게 올라오고 빠르게 꺼집니다. 열기를 담아 둘 토(土)의 안정과, 결과를 남기는 금(金)의 마무리가 필요합니다.',
토:'토가 많으면 안정과 신뢰에 강하고 사람을 품는 힘이 큽니다. 다만 무거워지고 미루는 힘도 함께 커지니, 움직임을 만들어 두는 것이 좋습니다. 물(水)과 목(木)이 흐름을 열어 줍니다.',
금:'금이 많으면 결단과 정리가 빠릅니다. 기준이 분명한 대신 사람과 일을 자주 잘라 내게 되니, 남길 것을 남기는 연습이 필요합니다. 화(火)의 온기가 그 결단을 부드럽게 만듭니다.',
수:'수가 많으면 생각이 깊고 재치가 있으며 상대의 속을 잘 읽습니다. 머릿속이 넘치면 결단이 늦어지니, 기준을 숫자로 잡아 두면 좋습니다. 목(木)이 그 생각을 밖으로 꺼내 줍니다.'};
const EL_LO_S={목:'목이 적으면 새로 시작하고 키우는 힘이 약해집니다. 아이디어는 있어도 첫발이 무거우니, 배움과 새 시도를 작게 자주 해 보는 것이 좋습니다.',
화:'화가 적으면 속으로 삭이면서 겉으로 드러내지 않습니다. 열정이 안에서만 돌지 않도록 말과 표정으로 내보내는 연습이 좋습니다.',
토:'토가 적으면 일상의 기반이 흔들리기 쉽습니다. 생활의 틀과 몸을 붙여 두는 루틴이 곧 균형이 됩니다.',
금:'금이 적으면 정리가 늦어지고 붙잡는 힘이 강해집니다. 작은 결단을 자주 내리는 습관이 흐름을 만들어 줍니다.',
수:'수가 적으면 감정과 직관을 드러내는 데 익숙하지 않습니다. 쉬는 시간과 몸을 돌보는 일이 부족한 기운을 채워 줍니다.'};
const GOD_LINE={
비견:'내 일을 내 방식으로 해야 힘이 나고, 남과 같은 자리에 서면 경쟁심이 살아납니다.',
겁재:'판이 커질수록 힘이 나지만, 몫을 나누는 계산이 흐려지면 손해가 생깁니다.',
식신:'편안하게 잘하는 일이 있어, 그것을 반복하면 자연스럽게 성과가 됩니다.',
상관:'재주가 밖으로 드러나고 말이 세집니다. 기존 방식을 바꾸는 자리에서 빛납니다.',
편재:'기회를 잡는 감각이 있고 돈이 크게 도는 자리입니다. 관리보다 활동에서 벌이가 나옵니다.',
정재:'계획과 관리로 차곡차곡 쌓는 자리입니다. 성실함이 곧 돈이 됩니다.',
편관:'압박과 경쟁 속에서 단단해집니다. 위기 대응이 강점이지만 긴장을 오래 안고 삽니다.',
정관:'원칙과 책임으로 신뢰를 쌓습니다. 조직이나 제도 안에서 인정받는 자리입니다.',
편인:'남다른 시선과 몰입이 있어, 남이 가지 않는 길에서 답을 찾습니다.',
정인:'배움과 보호를 받는 자리입니다. 문서·공부·자격과 인연이 깊습니다.'
};
const PIL_MEAN={y:'년주는 초년과 뿌리, 집안의 분위기를 봅니다.',m:'월주는 청년기와 부모·직장, 사회로 나가는 문을 봅니다.',d:'일주는 나 자신과 배우자, 생활의 중심을 봅니다.',h:'시주는 말년과 자녀·후배, 미래의 방향을 봅니다.'};

/* ---------- 자미두수 ---------- */
const GONG_MEAN={
명궁:'나 자신과 타고난 성향',형제:'형제·친구·동료와의 거리',부처:'배우자와 가장 가까운 인연',자녀:'자녀와 창작물',
재백:'돈을 벌고 쓰는 방식',질액:'몸과 마음의 건강',천이:'집 밖에서의 활동과 이동',노복:'사람을 쓰고 곁에 두는 방식',
관록:'일과 사회적 자리',전택:'집과 재산',복덕:'마음의 여유와 즐거움',부모:'부모·윗사람·문서'
};
const MAIN_LONG={
자미:'자미성은 사람을 이끄는 중심별입니다. 스스로 판을 짜고 기준을 세우는 자리에서 빛나며, 책임을 지는 것을 자연스럽게 여깁니다. 인정욕이 강해 무시당했다고 느끼면 크게 흔들리지만, 그만큼 자존심을 지키려는 힘이 사람들을 이끕니다.',
천기:'천기성은 머리와 전략의 별입니다. 계산이 빠르고 계획적이며, 남보다 한 수 앞을 읽습니다. 생각이 많아 망설이는 순간이 있지만, 그 숙고가 위기를 미리 막아 줍니다.',
태양:'태양성은 드러남과 베풂의 별입니다. 밝고 공적인 역할에 강하며, 사람들 앞에서 존재감이 커집니다. 남을 위해 쓰다가 정작 자기를 비우기 쉬우니, 받는 일에도 익숙해질 필요가 있습니다.',
무곡:'무곡성은 실행과 재물의 별입니다. 추진력이 좋고 손에 잡히는 성과를 만듭니다. 말이 직설적이어서 오해를 만들 수 있지만, 그만큼 약속을 지키는 사람으로 읽힙니다.',
천동:'천동성은 복과 유연함의 별입니다. 낙천적이고 적응이 빨라 어디서든 편안함을 만듭니다. 편안함을 좋아해 추진이 느려지기도 하니, 마감을 정해 두면 장점만 남습니다.',
염정:'염정성은 집중과 정리의 별입니다. 결벽에 가까운 기준과 강한 몰입이 특징이고, 한번 파고들면 쉽게 나오지 않습니다. 스스로에게 엄격해지는 만큼 주변에도 기준이 높아질 수 있습니다.',
천부:'천부성은 재고와 안정의 별입니다. 관리와 축적에 강하고, 조직의 살림을 맡는 자리에 어울립니다. 크게 벌이기보다 지키고 늘리는 방식으로 재물이 모입니다.',
태음:'태음성은 감성과 재물의 별입니다. 섬세한 감각과 부드러운 관리 능력이 있고, 사람의 마음을 읽는 데 능합니다. 감정 기복이 생길 수 있어, 마음이 흔들릴 때 결정을 미루는 것이 좋습니다.',
탐랑:'탐랑성은 욕망과 호기심의 별입니다. 원하는 것을 향해 거침없이 가고, 여러 가지를 동시에 벌이기를 좋아합니다. 그 에너지가 삶을 넓히지만, 하나를 고르는 순간 성과가 커집니다.',
거문:'거문성은 말과 논리의 별입니다. 언변이 좋고 비판적이며, 말로 사람을 얻기도 잃기도 합니다. 설명이 정확해 신뢰를 얻는 자리가 있고, 말이 앞설 때 관계가 상할 수 있습니다.',
천상:'천상성은 원칙과 보좌의 별입니다. 규칙을 세우고 뒤에서 판을 정리하는 힘이 있습니다. 앞에 서기보다 구조를 만드는 쪽에서 오래 인정받습니다.',
천량:'천량성은 어른과 보호의 별입니다. 경험과 원칙으로 사람을 품고, 어려운 사람을 돕는 자리에 섭니다. 고집이 세질 수 있어, 새로운 세대의 방식을 들여오면 더 넓어집니다.',
칠살:'칠살성은 결단과 돌파의 별입니다. 위기에서 강하고 승부사 기질이 있습니다. 밀어붙여야 할 때 힘이 나지만, 쉬어야 할 때를 놓치면 소모가 커집니다.',
파군:'파군성은 개혁과 소모의 별입니다. 판을 뒤집는 힘이 있어 낡은 것을 끝내고 새로 시작합니다. 무엇이든 다시 시작해야 하는 대가가 따르므로, 한 번의 개혁에 힘을 모으는 것이 좋습니다.'
};
const SIHUA_MEAN=['화록 — 기회와 이득이 붙는 자리입니다. 돈과 인연이 이 별을 통해 들어옵니다.',
'화권 — 주도권과 권한이 붙는 자리입니다. 이 별의 주제에서 결정권을 쥐게 됩니다.',
'화과 — 인정과 평판이 붙는 자리입니다. 이름과 문서, 사람들의 신뢰가 따라붙습니다.',
'화기 — 걸림과 집착이 붙는 자리입니다. 이 별의 주제에서 막힘이 반복되고 마음이 오래 붙듭니다.'];
function mutKo(m){return ({'禄':'록','祿':'록','权':'권','權':'권','科':'과','忌':'기','록':'록','권':'권','과':'과','기':'기'})[m]||m||'';}
function mutName(m){return ({록:'화록',권:'화권',과:'화과',기:'화기'})[mutKo(m)]||mutKo(m);}
const SIHUA_NAME=['화록','화권','화과','화기'];
const SIHUA_SHORT=['기회와 이득이 붙습니다.','주도권이 붙습니다.','인정과 평판이 붙습니다.','걸림과 집착이 붙습니다.'];

/* ================= 점성술: 자세히 ================= */
function planetByName(c,n){return c.planets.find(p=>p.name===n)||null;}
function astroDeep(c,tr){
  const out=[];
  const sun=c.planets[0],moon=c.planets[1],asc=c.ascSign;
  const sunR=planetByName(c,sun.sign.ruler);
  out.push(sec('점성술은 이렇게 읽습니다','황도 12궁 · 행성 · 하우스 · 각도',[
    '점성술은 태양을 "나", 달을 "마음", 상승궁을 "처음 보이는 모습"으로 읽는 체계입니다. 나머지 행성은 각각 다른 기능을 맡고, 별자리는 그 기능이 작동하는 방식(색), 하우스는 그것이 펼쳐지는 삶의 영역(무대)을 말합니다.',
    '행성의 기능 — 태양 정체성 · 달 감정 · 수성 사고와 말 · 금성 애정과 가치 · 화성 의지와 추진 · 목성 확장 · 토성 책임 · 천왕성 변화 · 해왕성 영감 · 명왕성 변형.',
    '별자리는 황도를 30도씩 열둘로 나눈 구간이고, 하우스는 태어난 시각과 장소로 정해지는 열두 개의 삶의 영역입니다. 그래서 태양 별자리가 같아도 하우스와 상승궁이 다르면 전혀 다른 사람처럼 읽힙니다.',
    '각도는 두 행성이 만드는 관계입니다. 합(0도)·대립(180도)·삼분(120도)·사분(90도)·육분(60도) 다섯 가지를 각각의 오브(허용 오차) 안에서 보고, 오차가 작을수록 강하게 작동합니다. 아래 각도는 정확한 순서로 늘어놓았습니다.',
    `이 차트는 ${c.system==='whole'?'홀사인(상승궁 별자리에서 30도씩 나누는 방식)':'플라시디우스(출생지 위도와 시각, 하늘의 시간각으로 계산하는 방식)'} 하우스로 계산했습니다. 출생 시각이 정확할수록 상승궁과 하우스가 정확해집니다. 출생 시간을 모르면 정오를 기준으로 계산하므로, 그때는 하우스보다 별자리·각도 중심으로 읽는 편이 안전합니다.`
  ]));
  out.push(sec('태양 — 나는 어떤 사람인가','정체성과 삶의 방향',[
    `태양이 ${sun.sign.n} ${fmtDeg(sun.deg)}, ${sun.house}하우스에 있습니다. ${SUN_LONG[sun.signIdx]}`,
    `${sun.house}하우스는 ${OD.HOUSES[sun.house-1].k}의 자리입니다. 여기에 태양이 있으니 ${OD.HOUSES[sun.house-1].d}${J(OD.HOUSES[sun.house-1].d,'이/가')} 인생에서 반복해서 중요해집니다. 이 주제에 힘을 쏟을 때 스스로가 살아 있다고 느낍니다.`+
      (sunR?` 이 별자리를 이끄는 행성은 ${sun.sign.ruler}이고, 차트에서 ${sunR.name}은 ${sunR.sign.n} ${sunR.house}하우스에 있습니다. 태양의 힘은 그 자리를 통해 밖으로 나갑니다.`:'')
  ]));
  out.push(sec('달 — 마음이 안심하는 방식','감정과 가까운 관계',[
    `달이 ${moon.sign.n} ${fmtDeg(moon.deg)}, ${moon.house}하우스에 있습니다. ${MOON_LONG[moon.signIdx]}`,
    `달은 겉으로 드러나는 성격이 아니라, 문을 닫고 혼자 있을 때의 모습입니다. 가까운 사람에게만 보이는 이 결을 이해하면, 이 사람이 왜 어떤 순간에 지치고 어떤 순간에 회복하는지가 분명해집니다. ${moon.house}하우스에 달이 있어 ${OD.HOUSES[moon.house-1].d}${J(OD.HOUSES[moon.house-1].d,'이/가')} 마음의 안식처가 됩니다.`
  ]));
  out.push(sec('상승궁 — 사람들이 처음 보는 나','첫인상과 바깥으로 나가는 방식',[
    `상승궁은 ${asc.sign.n} ${fmtDeg(asc.deg)}입니다. ${ASC_LONG[asc.i]}`,
    `상승궁은 태어난 시각과 장소로 정해지므로, 출생 시간이 바뀌면 이 부분이 가장 크게 달라집니다. 지금은 ${OR.LS&&OR.LS.get?'' :''}${c.system==='whole'?'홀사인':'플라시디우스'} 하우스로 계산했고, 그래서 1하우스의 문이 ${asc.sign.n}에서 열립니다.`
  ]));
  const order=Object.keys(c.el).sort((a,b)=>c.el[b]-c.el[a]);
  const top=order[0],bottom=order[order.length-1];
  const elLines=order.map(e=>`${e}(${el_h[e]}) ${c.el[e]}개 — ${e===top?EL_HI[e]:e===bottom?EL_LO[e]:EL_MID[e]}`);
  out.push(sec('원소 균형 — 무엇으로 세상을 만나는가','불 · 흙 · 공기 · 물',[
    `열 개의 행성이 네 원소에 이렇게 나뉘어 있습니다. 가장 많은 ${top}${J(top,'이/가')} 이 사람의 기본 태도를 만들고, 가장 적은 ${bottom}${J(bottom,'은/는')} 의식해서 채워야 하는 자리입니다.`,
    ...elLines
  ]));
  const mo=Object.keys(c.md).sort((a,b)=>c.md[b]-c.md[a]);
  const mtop=mo[0],mbot=mo[mo.length-1];
  out.push(sec('모드 균형 — 일을 시작하고 끝내는 방식','활동 · 고정 · 변통',[
    ...mo.map(m=>`${m}(${OD.MODE[m].k}) ${c.md[m]}개 — ${m===mtop?MODE_HI[m]:m===mbot?MODE_LO[m]:MODE_MID[m]}`)
  ]));
  const hs={};c.planets.forEach(p=>hs[p.house]=(hs[p.house]||0)+1);
  const crowded=Object.keys(hs).filter(h=>hs[h]>=2).sort((a,b)=>hs[b]-hs[a]);
  if(crowded.length){
    out.push(sec('행성이 모인 자리','하우스 강조',crowded.slice(0,3).map(h=>{
      const H=OD.HOUSES[h-1];
      return `${h}하우스에 행성 ${hs[h]}개 — ${H.k}. ${H.d}${J(H.d,'이/가')} 이 사람의 삶에서 여러 번 되풀이되는 주제입니다. 여기에 에너지가 몰리므로, 이 영역은 잘 풀면 가장 큰 힘이 되고 막히면 가장 오래 붙잡습니다.`;
    })));
  }
  out.push(sec('행성별 자리 풀이','각 행성이 무슨 일을 하는가',[],
    c.planets.map((p,i)=>`${p.name}(${PLANET_MEET[p.id]}) — ${p.sign.n} ${p.house}하우스${p.retro?' 역행':''}. ${(OD.PS[p.signIdx]||[])[i]||p.sign.key}.`)));
  if(c.aspects.length){
    out.push(sec('주요 각도 — 타고난 힘의 배선','정확한 순서 상위 5개',c.aspects.slice(0,5).map(a=>
      `${a.a.name} ${a.type.gl} ${a.b.name} (${fmtDeg(a.orb)}, ${a.type.n}) — ${ASPECT_BODY[a.type.id]}`)));
    const tight=c.aspects[0];
    out.push(sec('가장 강한 각도 하나','',[
      `${tight.a.name}${J(tight.a.name,'과/와')} ${tight.b.name}의 ${tight.type.n}${J(tight.type.n,'이/가')} ${fmtDeg(tight.orb)}로 가장 정확합니다. 이 조합은 이 사람이 무의식적으로 가장 자주 쓰는 힘입니다. ${tight.a.name}${J(tight.a.name,'은/는')} ${PLANET_MEET[tight.a.id]}, ${tight.b.name}${J(tight.b.name,'은/는')} ${PLANET_MEET[tight.b.id]}${J(PLANET_MEET[tight.b.id],'을/를')} 맡고 있으니, 두 주제가 한 사건에서 같이 움직이는 패턴을 살펴보면 자기 이해가 빨라집니다.`
    ]));
  }else{
    out.push(sec('주요 각도','',['2.5° 안에 들어오는 주요 각도가 없습니다. 행성들이 각자 독립적으로 움직이는 배치로, 한 가지 일에 몰리기보다 여러 영역을 따로 운영하는 삶이 어울립니다.']));
  }
  if(tr){
    const tl=tr.list.slice(0,4);
    out.push(sec('오늘의 트랜짓 — 지금 하늘이 어디를 건드리는가','체감으로 읽기',[
      `오늘 달은 ${tr.moon.sign.n} ${tr.moon.house}하우스에 있습니다. 달은 하루에 한 별자리를 지나가므로, 오늘 하루의 기분은 ${tr.moon.sign.gift} 쪽으로 기울기 쉽습니다.`,
      ...(tl.length?tl.map(t=>`지금 ${t.t.name}${J(t.t.name,'이/가')} 출생 ${t.n.name}에 ${t.type.n} (${fmtDeg(t.orb)}) — ${TRANSIT_FEEL[t.t.id]||''} 시기입니다. ${ASPECT_SHORT[t.type.id]} 이 자극은 ${t.n.key} 쪽에서 먼저 느껴집니다.`)
        :['지금은 2.5° 안에 들어오는 주요 트랜짓이 없습니다. 하늘이 조용한 시기로, 큰 변화보다 해 오던 일을 정리하기에 좋습니다.'])
    ]));
  }
  /* 하우스 컬스: 계산된 열두 문의 위치를 값 그대로 */
  const cusp=[];
  for(let h=1;h<=12;h++){
    const sg=OR.astro.signOf(c.cusps[h]);
    cusp.push(`${h}하우스 ${sg.sign.n} ${fmtDeg(sg.deg)} — ${OD.HOUSES[h-1].k}`);
  }
  out.push(sec('하우스 컬스 — 열두 문이 열리는 자리','계산된 값 그대로',[
    '하우스는 1하우스가 상승궁에서 시작해 열둘을 돌아갑니다. 각 하우스가 어느 별자리 도수에서 열리는지를 적어 두었으니, 행성 위치와 대조하면 왜 그 행성이 그 하우스에 들어갔는지 확인할 수 있습니다.'
  ],cusp));
  const rx=c.planets.filter(p=>p.retro);
  if(rx.length)out.push(sec('역행하는 행성','안쪽으로 먼저 움직이는 힘',[
    `${rx.map(p=>p.name).join('·')}${J(rx.map(p=>p.name).join('·'),'이/가')} 역행 중입니다. 역행은 그 기능이 약하다는 뜻이 아니라, 밖으로 드러내기 전에 안쪽에서 먼저 작동한다는 뜻입니다. 이 행성이 맡은 주제는 남에게 보이기보다 혼자 오래 곱싹는 쪽으로 나타나고, 나중에 차오르면 오히려 남들보다 깊게 씁니다.`,
    rx.map(p=>`${p.name} — ${PLANET_MEET[p.id]}: ${p.sign.n} ${fmtDeg(p.deg)}, ${p.house}하우스에서 이 힘을 안으로 먼저 씁니다.`).join(' ')
  ]));
  return out;
}

/* ================= 사주: 자세히 ================= */
function godCounts(s){const o={};s.gods.forEach(g=>{o[g.name]=(o[g.name]||0)+1;});return o;}
function groupCount(gc,names){return names.reduce((a,n)=>a+(gc[n]||0),0);}

/* ---------- 사주: 지지 관계 (합·충·형·해·파) ---------- */
const HAP=[[0,1],[2,11],[3,10],[4,9],[5,8],[6,7]];
const CHUNG=[[0,6],[1,7],[2,8],[3,9],[4,10],[5,11]];
const HAE=[[0,7],[1,6],[2,5],[3,4],[8,11],[9,10]];
const PAIRPA=[[0,9],[1,4],[2,11],[3,6],[5,8],[7,10]];
const HYUNG=[[2,5],[2,8],[5,8],[1,10],[7,10],[1,7],[0,3]];
function inPairs(list,a,b){return list.some(x=>(x[0]===a&&x[1]===b)||(x[0]===b&&x[1]===a));}
function brRel(a,b){
  if(a==null||b==null)return null;
  if(a===b)return {t:'복음(伏吟)',d:'같은 글자가 겹쳐 그 기운이 두 배로 세집니다. 같은 주제가 한 해에 몰려 옵니다.'};
  if(inPairs(HAP,a,b))return {t:'육합(六合)',d:'두 글자가 합해 하나로 묶입니다. 사람과 일이 서로 붙어 움직이고, 혼자 결정하기보다 함께 정할 때 풀립니다.'};
  if(inPairs(CHUNG,a,b))return {t:'충(冲)',d:'정면으로 부딪혀 자리가 흔들립니다. 이동·변화·재배치로 나타나며, 미뤄 둔 일이 이때 드러납니다.'};
  if(inPairs(HYUNG,a,b))return {t:'형(刑)',d:'서로를 조이며 긴장을 만듭니다. 규칙과 책임의 압박, 사람 사이의 서운함으로 나타납니다.'};
  if(inPairs(HAE,a,b))return {t:'해(害)',d:'겉으로 드러나지 않는 어긋남입니다. 말하지 않은 것이 쌓여 나중에 문제가 됩니다.'};
  if(inPairs(PAIRPA,a,b))return {t:'파(破)',d:'묶인 것이 풀려 다시 짜입니다. 계획이 한 번 깨졌다가 다른 모양으로 다시 잡힙니다.'};
  return null;
}
function pillarBranches(s){
  const out=[['년주',s.yp.branch],['월주',s.mBr],['일주',s.dp.branch]];
  if(s.hp)out.push(['시주',s.hp.branch]);
  return out;
}
function relLines(s,branch,short){
  return pillarBranches(s).map(function(x){
    const r=brRel(branch,x[1]);if(!r)return null;
    const b=OD.BRANCHES[x[1]];
    const d=short?r.d.split('. ')[0]+'.':r.d;
    return x[0]+' '+b.n+'('+b.animal+')'+J(b.n,'과/와')+' '+r.t+' — '+d;
  }).filter(Boolean);
}
/* 지금이 어느 달(절기 기준 월지)인지 */
function curMonthBranch(){
  try{
    const lon=((OR.saju.sunLonAt(Date.now())%360)+360)%360;
    const mi=Math.floor(((((lon-315)%360)+360)%360)/30);
    return (2+mi)%12;
  }catch(e){return null;}
}
const GOD_YEAR={
  비견:'내 이름으로 하는 일이 늘어나는 해입니다. 동업·독립·새 프로젝트를 내 기준으로 시작하기 좋고, 반대로 남과 같은 자리에 서면 경쟁심이 살아납니다.',
  겁재:'판이 커지고 사람이 많이 오가는 해입니다. 함께 벌이는 일에 기회가 있지만, 몫을 나누는 계산이 흐려지면 손해가 남습니다.',
  식신:'만든 것을 편안하게 꺼내 놓는 해입니다. 콘텐츠·요리·돌봄·교육처럼 꾸준히 반복하는 일이 성과로 쌓입니다.',
  상관:'재주와 말이 밖으로 드러나는 해입니다. 발표·기획·비판이 빛나지만, 말이 앞서면 관계가 상합니다.',
  편재:'돈이 크게 도는 해입니다. 기회를 잡는 감각이 살아나지만 벌이는 만큼 나가는 것도 커집니다.',
  정재:'계획과 관리로 쌓는 해입니다. 급여·계약·보증금처럼 숫자가 정해진 돈이 움직이고, 성실함이 그대로 결과가 됩니다.',
  편관:'압박과 경쟁이 세지는 해입니다. 위기 대응이 강점이 되지만, 몸과 마음의 긴장을 오래 안고 갑니다.',
  정관:'자리와 책임이 오는 해입니다. 조직·제도·시험·계약처럼 규칙 안에서 인정받는 일이 생깁니다.',
  편인:'남다른 몰입과 연구의 해입니다. 남이 가지 않는 길을 파고들기 좋고, 대신 혼자 고립되기 쉽습니다.',
  정인:'배움과 보호를 받는 해입니다. 공부·자격·문서·집안의 도움처럼 나를 받쳐 주는 것이 들어옵니다.'
};
const GOD_ACT={
  비견:'내 이름을 걸고 할 일 하나를 정해 시작하세요. 남의 판에 얹혀 가는 일은 올해 잘 맞지 않습니다.',
  겁재:'돈이 오가는 약속은 숫자와 날짜로 남기세요. 같이 벌이는 일은 몫을 먼저 정해 두면 탈이 없습니다.',
  식신:'잘하는 것을 정해진 요일과 시간에 반복하세요. 반복이 그대로 실적이 되는 해입니다.',
  상관:'말과 글로 남기는 일 — 발표, 원고, 제안서. 보내기 전에 한 번 더 읽는 습관이 관계를 지켜 줍니다.',
  편재:'큰 지출은 한 번에 하지 말고 두 번에 나눠 집행하세요. 월 단위 현금 흐름표를 보면 기회가 보입니다.',
  정재:'통장·보험·구독을 정리하고 자동 저축을 하나 거세요. 숫자를 확인하는 것만으로 불안이 줄어듭니다.',
  편관:'할 일을 줄이고 한 가지에 집중하세요. 잠과 식사를 일정하게 두는 것이 올해의 실력입니다.',
  정관:'자격·계약·서류를 미루지 마세요. 규칙을 지키는 사람으로 보이는 것이 올해 가장 큰 자산입니다.',
  편인:'배움 하나를 끝까지 파고드세요. 사람 만나는 자리를 일부러 달력에 넣어 두면 고립을 막습니다.',
  정인:'공부·자격·문서에 투자하세요. 윗사람이나 집안의 도움을 거절하지 말고 받아 두세요.'
};
/* 올해(세운) — 원국과의 관계까지 붙여 길게 */
function sajuYear(s){
  const se=OD.STEMS[s.seun.stem],sb=OD.BRANCHES[s.seun.branch];
  const seg=OR.saju.tenGod(s.dp.stem,s.seun.stem);
  const me=OD.STEMS[s.dp.stem],mb=OD.BRANCHES[s.dp.branch];
  const gc=godCounts(s);
  const jae=groupCount(gc,['정재','편재']),gwan=groupCount(gc,['정관','편관']),sik=groupCount(gc,['식신','상관']),in_=groupCount(gc,['정인','편인']);
  const rels=relLines(s,s.seun.branch);
  const p=[
    s.seunYear+'년은 '+se.n+sb.n+'년입니다. '+se.img+' 쪽 기운이 '+me.n+'('+me.el+') 일간 위로 올라왔고, 한 해의 자리는 지지 '+sb.n+'('+sb.animal+'·'+sb.el+')'+J(sb.n,'이/가')+' 잡습니다. 일간에게 '+se.n+J(se.n,'은/는')+' '+seg+J(seg,'이/가')+' 되는 글자입니다.',
    seg+J(seg,'이/가')+' 되는 해의 성격 — '+(GOD_YEAR[seg]||'')
  ];
  if(rels.length){
    p.push('세운의 '+sb.n+J(sb.n,'이/가')+' 원국과 맺는 관계 — '+rels.join(' / ')+' 같은 사건이라도 합으로 얽히면 사람과 붙어서, 충으로 얽히면 자리가 흔들리며 움직입니다. 올해 벌어지는 일이 갑작스럽게 느껴진다면 대개 이 자리에서 나옵니다.');
  }else{
    p.push('세운의 '+sb.n+J(sb.n,'은/는')+' 원국의 어느 지지와도 합·충으로 얽히지 않습니다. 크게 흔들리기보다 이미 있던 흐름이 이어지는 해이고, 그래서 올해의 결과는 새 운보다 내가 쌓아 온 것에 가깝습니다.');
  }
  /* 오행·십신 구조와 세운이 만나는 지점 */
  if((seg==='정재'||seg==='편재')&&jae===0){
    p.push('원국 여덟 글자에는 재성(돈을 담는 그릇)이 하나도 없습니다. 평소에는 돈이 저절로 모이지 않는 구조인데, 올해만 '+seg+'가 문을 열어 줍니다. 이런 해의 돈은 벌리는 힘보다 담는 규칙에서 갈립니다 — 들어온 돈을 어디에 둘지 미리 정해 두지 않으면 연말에 남는 것이 없습니다.');
  }else if((seg==='정관'||seg==='편관')&&gwan>=3){
    p.push('원국에 이미 관성(책임·자리)이 '+gwan+'개로 두껍습니다. 거기에 세운까지 '+seg+'를 얹으니 올해는 맡는 일이 늘고 기준도 높아집니다. 잘 견디는 사주지만, 모든 요청을 받아들이면 몸이 먼저 신호를 보냅니다. 맡을 것과 넘길 것을 나누는 것이 올해의 핵심입니다.');
  }else if((seg==='식신'||seg==='상관')&&sik<=1){
    p.push('표현(식상)이 얇은 원국에 세운이 '+seg+'를 데려왔습니다. 그동안 만들어 두고 꺼내지 못한 것이 있다면, 올해가 그것을 밖으로 내놓을 때입니다. 내놓지 않으면 이 기운은 말이 세지는 쪽으로만 쓰입니다.');
  }else if((seg==='정인'||seg==='편인')&&in_===0){
    p.push('배움(인성)이 비어 있는 원국에 세운이 '+seg+'를 채워 줍니다. 공부·자격·문서처럼 나를 받쳐 주는 것이 올해 들어오니, 이 기회를 지나치면 다음 대운까지 기다려야 합니다.');
  }else{
    p.push('원국의 '+me.el+' 일간에 세운의 '+sb.el+' 기운이 더해집니다. '+(sb.el===me.el?'같은 결이라 힘이 보태지고, 내 방식이 그대로 통하는 해입니다.':(OR.saju.tenGod?'':'')+'다른 결이라 낯선 자극이 들어오고, 그 자극이 나를 넓히는 재료가 됩니다.'));
  }
  /* 계절 — 세운 지지의 기운이 가장 센 때 */
  const season={0:'겨울(12~1월)',1:'늦겨울(1~2월)',2:'봄(2~4월)',3:'봄(3~4월)',4:'늦봄(4~5월)',5:'초여름(5~6월)',6:'한여름(6~8월)',7:'늦여름(7~9월)',8:'가을(8~10월)',9:'가을(9~10월)',10:'늦가을(10~11월)',11:'초겨울(11~12월)'}[s.seun.branch];
  p.push('세운 '+sb.n+'의 기운은 '+season+'에 가장 세집니다. 큰 결정과 계약은 그 구간에 맞추면 같은 노력에도 결과가 잘 붙고, 반대 계절에는 확인과 정리에 쓰는 편이 낫습니다.');
  const act=GOD_ACT[seg]||'';
  const out=[{h:'올해 — '+s.seunYear+'년 '+se.n+sb.n+'년 · '+seg,s:'세운 · 원국과의 관계',p:p}];
  /* 이번 달 */
  const cmb=curMonthBranch();
  if(cmb!=null){
    const cbr=OD.BRANCHES[cmb];
    const r=brRel(s.seun.branch,cmb);
    const q=[
      '지금은 절기로 '+cbr.n+'월('+cbr.animal+'·'+cbr.el+')입니다. '+(r
        ? '이번 달의 기운이 세운의 '+sb.n+J(sb.n,'과/와')+' '+r.t+'으로 만납니다 — 올해의 큰 흐름이 이번 달에 한 번 눌리거나 풀리는 자리입니다.'
        : '이번 달은 세운의 흐름과 특별히 얽히지 않아, 세운의 기운이 그대로 이어집니다.')
    ];
    const mr=brRel(cmb,s.dp.branch);
    if(mr)q.push('이번 달 '+cbr.n+J(cbr.n,'이/가')+' 내 일지 '+mb.n+J(mb.n,'과/와')+' '+mr.t+J(mr.t,'을/를')+' 이룹니다 — '+mr.d+' 이번 달 결정은 내 생활의 중심(몸·집·가까운 사람)에 먼저 닿습니다.');
    q.push('남은 해는 정리와 마무리에 쓰세요. 올해 '+seg+'의 결론은 연말에 숫자로 확인하는 것이 가장 정확합니다 — 통장, 계약서, 일정표 중 하나를 골라 눈으로 확인하면 이 해가 남긴 것이 분명해집니다.');
    out.push({h:'이번 달과 남은 흐름',s:cbr.n+'월 · 연말',p:q});
  }
  out.push({h:'그래서 올해 할 일',s:'구체적으로',p:[act,'한 해를 마무리할 때는 올해 늘어난 것(사람·일·돈)과 줄어든 것을 같이 적어 보세요. '+seg+'의 해에 늘어난 것을 내년까지 끌고 가면 그것이 다음 대운의 바탕이 됩니다.']});
  return out;
}
/* 오늘(일진) — 원국·세운과의 관계까지 */
function sajuToday(s){
  const il=OD.STEMS[s.iljin.stem],ib=OD.BRANCHES[s.iljin.branch];
  const igod=OR.saju.tenGod(s.dp.stem,s.iljin.stem);
  const me=OD.STEMS[s.dp.stem];
  const rels=relLines(s,s.iljin.branch);
  const yr=brRel(s.seun.branch,s.iljin.branch);
  const p=[
    '오늘 일진은 '+il.n+ib.n+'일, '+me.n+' 일간 기준으로 '+igod+J(igod,'이/가')+' 되는 날입니다. '+((GOD_YEAR[igod]||'').replace(/해입니다/g,'날입니다').replace(/해에 /g,'날에 ')),
    '일진의 기운('+ib.el+')은 일간('+me.el+')에게 '+(function(){
      const g={목:'화',화:'토',토:'금',금:'수',수:'목'},c={목:'토',토:'수',수:'화',화:'금',금:'목'};
      if(ib.el===me.el)return '같은 결로 겹쳐 내 방식이 그대로 통하는 날';
      if(g[ib.el]===me.el)return '나를 낳아 주는(생) 기운이라 힘이 실리는 날';
      if(g[me.el]===ib.el)return '내가 꺼내 쓰는(설) 기운이라 에너지가 밖으로 나가는 날';
      if(c[ib.el]===me.el)return '나를 누르는(극) 기운이라 밖의 압박이 세지는 날';
      return '내가 다스리는(극) 기운이라 판을 쥐는 날';
    })()+'입니다. 일진은 하루짜리 기운이라, 큰 결정의 근거로 쓰기보다 그날의 컨디션과 만남의 결을 볼 때 씁니다.'
  ];
  const relsS=relLines(s,s.iljin.branch,true);
  if(relsS.length)p.push('오늘 '+ib.n+J(ib.n,'이/가')+' 원국의 지지와 맺는 관계 — '+relsS.join(' / ')+' 오늘 하루의 사건은 대개 이 자리에서 시작됩니다.');
  if(yr)p.push('세운의 '+OD.BRANCHES[s.seun.branch].n+J(OD.BRANCHES[s.seun.branch],'과/와')+' 오늘 '+ib.n+J(ib.n,'과/와')+' '+yr.t+J(yr.t,'을/를')+' 이뤄, 올해의 큰 흐름이 오늘 하루 한 번 눌리거나 풀립니다.');
  p.push('오늘 할 일 — '+((GOD_ACT[igod]||'').replace(/해입니다/g,'날입니다').replace(/해입니다\./g,'날입니다.').replace(/해에 /g,'날에 '))+' 하루의 결은 길게 잡지 말고, 오전에 하나·오후에 하나만 정해 두면 충분합니다.');
  return [{h:'오늘 — '+il.n+ib.n+'일 · '+igod,s:'일진',p:p}];
}
function sajuDeep(s){
  const out=[],me=OD.STEMS[s.dp.stem],mb=OD.BRANCHES[s.dp.branch];
  /* 원국(사주 여덟 글자)을 실제 값으로 한 장씩 풀어 쓴다. 보는 법 설명이 아니라 이 사람의 글자 이야기다. */
  const pilKey=[['y','년주','초년과 뿌리, 집안의 분위기'],['m','월주','청년기와 사회로 나가는 문, 직장과 부모'],['d','일주','나 자신과 배우자, 생활의 중심']];
  if(s.hp)pilKey.push(['h','시주','말년과 자녀·후배, 안으로 향하는 방향']);
  const godAt=(k,pos)=>{const g=s.gods.find(x=>x.pillar===k&&(pos==='천간'?x.pos==='천간':x.pos.indexOf('지지')===0));return g?g.name:'';};
  const pilLines=pilKey.map(function(x){
    const k=x[0],nm=x[1],mean=x[2];
    const st=k==='y'?s.yp.stem:(k==='m'?s.mStem:(k==='d'?s.dp.stem:s.hp.stem));
    const br=k==='y'?s.yp.branch:(k==='m'?s.mBr:(k==='d'?s.dp.branch:s.hp.branch));
    const S=OD.STEMS[st],B=OD.BRANCHES[br];
    const gs=godAt(k,'천간'),gb=godAt(k,'지지');
    return nm+'는 '+S.n+B.n+' — 위로 '+S.n+'('+S.el+'·'+S.img+')'+J(S.n,'이/가')+' '+gs+', 아래로 '+B.n+'('+B.el+'·'+B.animal+')'+J(B.n,'이/가')+' '+gb+'입니다. '+nm+'는 '+mean+J(mean,'을/를')+' 봅니다. '+(GOD_LINE[gs]||'')+' '+(GOD_LINE[gb]||'');
  });
  const natalRels=[];
  const pbs=pillarBranches(s);
  for(let x=0;x<pbs.length;x++)for(let y=x+1;y<pbs.length;y++){
    const r=brRel(pbs[x][1],pbs[y][1]);
    if(r)natalRels.push(pbs[x][0]+' '+OD.BRANCHES[pbs[x][1]].n+J(OD.BRANCHES[pbs[x][1]],'과/와')+' '+pbs[y][0]+' '+OD.BRANCHES[pbs[y][1]].n+' — '+r.t+': '+r.d);
  }
  out.push(sec('원국 — 이 여덟 글자를 한 장으로','년 · 월 · 일'+(s.hp?' · 시':'')+' 네 기둥',pilLines));
  if(natalRels.length){
    out.push(sec('원국 안에서 지지들이 서로 하는 일','합 · 충 · 형 · 해',natalRels.concat([
      '원국 안의 합과 충은 평생 반복되는 삶의 패턴입니다. 충이 많은 사주는 한자리에 오래 머무는 것보다 옮겨 다니며 판을 새로 짜는 쪽에서 기회를 만나고, 합이 많은 사주는 사람과 사람 사이에서 일이 풀립니다.'
    ])));
  }else{
    out.push(sec('원국 안에서 지지들이 서로 하는 일','합 · 충 · 형 · 해',[
      '네 지지가 서로 합이나 충으로 강하게 얽히지 않습니다. 각 기둥이 자기 역할을 따로 하는 구조라, 삶의 영역(집안·일·가족)이 서로 크게 끌려다니지 않습니다. 대신 스스로 연결하지 않으면 따로 놀기 쉬우니, 일과 생활을 잇는 의식적인 루틴이 도움이 됩니다.'
    ]));
  }
  out.push(sec('일간 — 타고난 성정','일주 천간',[
    `일간은 ${me.n}(${me.han}) ${me.el}·${me.yang?'양':'음'}, ${me.img}입니다. 사주에서 "나"를 뜻하는 글자이고, 모든 해석의 기준이 됩니다. ${STEM_LONG[me.n]}`,
    `일주(日柱)는 ${me.n}${mb.n}입니다. 겉으로 드러나는 천간과 속에 깔린 지지가 ${me.el}${J(me.el,'과/와')} ${mb.el}${J(mb.el,'을/를')} 이루고 있어, ${me.el===mb.el?'평소의 모습과 마음속 바탕이 크게 어긋나지 않습니다.':'겉으로 보이는 방식과 속에 깔린 바탕이 조금 다릅니다. 말과 행동이 따로 읽히는 순간이 있다면 여기서 나옵니다.'}`
  ]));
  const st=s.strength;
  const stMain=st.label==='신강'
    ?'힘이 강한 사주(신강)는 무엇이든 자기 뜻대로 밀 수 있다는 장점이 있습니다. 다만 주변의 도움을 굳이 쓰지 않으려 해 일이 무거워지기 쉽습니다. 재성(일과 돈)과 식상(표현)으로 그 힘을 밖으로 흘려보내고, 관성(규칙)으로 틀을 세우는 것이 균형에 좋습니다.'
    :st.label==='신약'
    ?'혼자 밀어붙이기보다 나를 도와주는 사람·환경·루틴이 결과를 크게 바꾸는 사주(신약)입니다. 인성(배움·보호)과 비겁(동료)을 가까이 두는 것이 개운의 핵심입니다. 무리하게 판을 키우기보다 잘 맞는 자리를 골라 안정을 만들고, 그 위에서 천천히 확장하는 방식이 오래 갑니다.'
    :'힘의 균형이 잡힌 사주(중화)입니다. 상황에 따라 밀기도 하고 물러서기도 하며, 어디에 놓여도 자기 몫을 해냅니다. 균형은 유지해야 하는 성질이라, 생활의 리듬과 몸 상태가 흐려지지 않게 관리하는 것이 곧 운을 지키는 일입니다.';
  out.push(sec(`일간의 힘 — ${st.label}`,'강약과 균형 잡기',[
    `월령과 주변의 도움을 점수로 계산하면 ${st.score.toFixed(1)}점, ${st.label}입니다. 강약은 좋고 나쁨이 아니라 힘을 쓰는 방식의 차이입니다.`,
    stMain,
    `개운(운을 여는 일)은 크게 보면 두 가지입니다. 부족한 기운을 채우는 일과, 넘치는 기운을 밖으로 흘려보내는 일. ${st.label==='신강'?'이 사주는 후자에 가깝습니다. 잘하는 일을 밖으로 꺼내 쓰고, 혼자 감당하지 말고 나눠 맡기는 습관이 운을 가볍게 만듭니다.':st.label==='신약'?'이 사주는 전자에 가깝습니다. 부족한 기운을 채우는 사람·배움·루틴을 가까이 두는 것이 먼저이고, 그다음에 밖으로 꺼내는 일을 늘리면 됩니다.':'이 사주는 둘 다 조금씩 필요합니다. 잘하는 일은 밖으로 꺼내 쓰고, 부족한 기운은 사람과 루틴으로 채우는 방식이 균형을 지켜 줍니다.'}`
  ]));
  const order=OD.EL_ORDER.slice().sort((a,b)=>s.elW[b]-s.elW[a]);
  const many=order[0],few=order[order.length-1];
  out.push(sec('오행 분포 — 어디에 힘이 쏠려 있는가','목 · 화 · 토 · 금 · 수',[
    ...OD.EL_ORDER.map(e=>{const v=s.elW[e];const tail=v>=3?EL_HI_S[e]:(v<=1?EL_LO_S[e]:`${e}${J(e,'은/는')} 무난한 편으로, 필요할 때 꺼내 쓸 수 있습니다.`);return `${e} ${v.toFixed(1)} — ${tail}`;}),
    `가장 강한 ${many}의 힘이 자연스럽게 나오고, 가장 적은 ${few}은 의식해서 채워야 합니다. 보통은 부족한 기운을 생활 속에서 더하는 쪽이 효과가 빠릅니다.`
  ]));
  const gc=godCounts(s);
  const PIL=['y','m','d','h'].filter(k=>k!=='h'||s.hp);
  const gl=[];
  PIL.forEach(k=>{
    s.gods.filter(g=>g.pillar===k).forEach(g=>{
      const tg=OD.TEN_GODS.find(x=>x.n===g.name);
      gl.push(`${({y:'년주',m:'월주',d:'일주',h:'시주'})[k]} ${g.pos} — ${g.name}(${tg?tg.k:''}): ${GOD_LINE[g.name]}`);
    });
  });
  out.push(sec('십신 — 어떤 자리가 열려 있는가','일간을 기준으로 본 관계',[
    ...gl,
    `${Object.keys(gc).sort((a,b)=>gc[b]-gc[a]).slice(0,2).map(n=>`${n} ${gc[n]}개`).join(', ')}${J('개','이/가')} 눈에 띄는 원국입니다. 십신은 많고 적음보다 '어디에 앉았는지'가 중요합니다 — 같은 십신이라도 년주에 있으면 집안·초년의 일로, 월주에 있으면 직장·사회의 일로, 일주에 있으면 내 몸과 배우자와의 일로 드러납니다. 그래서 위 목록의 자리를 함께 보세요.`
  ]));
  const nowAge=new Date().getFullYear()-s.instant.y+1;
  const cur=s.daeun.find(d=>nowAge>=d.age&&nowAge<d.age+10);
  const dl=[];
  s.daeun.slice(0,7).forEach(d=>{
    const tg=OR.saju.tenGod(s.dp.stem,d.stem);
    dl.push(`${d.age}세(${d.from}~${d.to}) ${OD.STEMS[d.stem].n}${OD.BRANCHES[d.branch].n} — ${tg}${cur&&cur.age===d.age?' ◀ 지금':''}: ${GOD_LINE[tg]}`);
  });
  out.push(sec('대운 — 10년 단위의 흐름',`${s.daeunDir} · ${s.daeunStart?s.daeunStart.years+'세 '+s.daeunStart.months+'개월부터':'계산 전'}`,dl));
  out.push(sec('올해와 오늘은 위 카드에서 더 길게','세운 · 일진',[
    `올해 ${s.seunYear}년 ${OD.STEMS[s.seun.stem].n}${OD.BRANCHES[s.seun.branch].n}년과 오늘 일진 ${OD.STEMS[s.iljin.stem].n}${OD.BRANCHES[s.iljin.branch].n}일은 위의 '올해 · 오늘' 카드에서 원국·이번 달과의 관계까지 붙여 길게 풀었습니다. 대운은 10년의 바탕, 세운은 한 해의 큰 흐름, 일진은 하루의 결입니다.`
  ]));
  /* 지장간 — 지지 속에 숨은 천간 */
  const pilMeta=[['년주',s.yp.branch],['월주',s.mBr],['일주',s.dp.branch]];
  if(s.hp)pilMeta.push(['시주',s.hp.branch]);
  out.push(sec('지지와 지장간 — 이 원국의 지지 속','지지 하나에 천간 두세 개가 숨어 있습니다',pilMeta.map(([nm,b])=>{
    const B=OD.BRANCHES[b];
    return `${nm} ${B.n}(${B.animal}·${B.el}) — 지장간 ${B.hidden.map((h,i)=>h+(i===0?'(본기)':'')).join(', ')}`;
  })));
  /* 십신 분포 */
  const gcount=godCounts(s);
  const groups=[['비견·겁재','자기 힘',['비견','겁재'],'내 일을 내 방식으로 하는 힘'],['식신·상관','표현',['식신','상관'],'재능을 밖으로 꺼내는 문'],['정재·편재','재물',['정재','편재'],'돈과 성과가 들어오는 문'],['정관·편관','책임',['정관','편관'],'자리와 책임이 오는 문'],['정인·편인','배움',['정인','편인'],'배움과 보호를 받는 문']];
  out.push(sec('십신 분포 — 어느 문이 열려 있는가','다섯 갈래로 묶어 보기',[
    '십신은 열 개지만, 실제로는 다섯 갈래로 묶어 읽으면 빠릅니다. 아래 숫자는 여덟 글자 안에서 그 갈래가 몇 번 나오는지입니다.'
  ],groups.map(([nm,key,arr,mean])=>`${key}(${nm}) ${groupCount(gcount,arr)}개 — ${mean}. ${groupCount(gcount,arr)>=3?'이 사주에서 가장 두꺼운 문입니다.':groupCount(gcount,arr)===0?'이 문은 닫혀 있어 다른 문으로 같은 것을 구해야 합니다.':'무난한 두께입니다.'}`).concat([
    `가장 두꺼운 문은 ${groups.slice().sort((a,b)=>groupCount(gcount,b[2])-groupCount(gcount,a[2]))[0][1]}입니다. 그 문으로 들어가는 일이 이 사람에게 유난히 잘 맞고, 반대로 가장 얇은 문으로만 밀어붙이면 같은 노력에도 결과가 더디게 나옵니다.`
  ])));
  return out;
}

/* ================= 자미두수: 자세히 ================= */
function gong(z,n){return z.palaces.find(p=>p.name===n)||null;}
function gongText(z,p){
  if(!p)return '';
  if(p.major.length){
    return p.major.map(s=>{const mu=s.mutagen?mutName(s.mutagen):'';return (MAIN_LONG[s.name]||`${s.name}성`)+(mu?` (${mu}${J(mu,'이/가')} 붙어 있습니다)`:'')}).join(' ');
  }
  const opp=z.palaces.find(x=>x.branch===(p.branch+6)%12);
  const om=opp?opp.major.map(x=>x.name):[];
  return `주성이 없는 공궁(空宮)입니다. 공궁은 비어 있다는 뜻이 아니라, 이 궁의 성격을 마주 보는 ${opp?opp.name+'궁':'대궁'}의 별에서 빌려 읽는다는 뜻입니다. ${om.length?`마주 보는 궁에 ${om.join('·')}${J(om.join('·'),'이/가')} 있으니, `+om.map(n=>MAIN_LONG[n]||'').join(' '):'마주 보는 궁에도 주성이 없어 주변 별의 도움을 받아 움직입니다.'}`;
}
function palaceStars(p){
  const mj=p.major.map(s=>s.name+(s.mutagen?`(${mutName(s.mutagen)})`:'')).join('·')||'공궁';
  const mn=p.minor.slice(0,3).map(s=>s.name).join('·');
  return `${mj}${mn?' / '+mn:''}`;
}

/* ---------- 자미두수: 사화가 어느 궁에 앉는지, 그 궁에서 무엇을 하라는지 ---------- */
const PALACE_LIFE={
  명궁:'나 자신의 상태와 선택',형제:'형제·친구·동료와의 거리',부처:'배우자와 가장 가까운 인연',
  자녀:'자녀와 창작물, 내가 낳은 것',재백:'돈을 버는 방식과 쓰는 습관',질액:'몸과 마음의 건강',
  천이:'집 밖의 활동과 이동',노복:'사람을 쓰고 곁에 두는 방식',관록:'일과 사회적 자리',
  전택:'집과 재산, 부동산과 생활의 기반',복덕:'마음의 여유와 즐거움',부모:'부모·윗사람·문서와 자격'
};
const PALACE_ACT={
  전택:{
    화록:'집이나 재산에서 이득이 붙는 자리입니다. 매매·임대·이사 계약을 이 해에 묶으면 조건이 좋아지고, 지금 가진 집을 어떻게 쓸지 결정하기 좋습니다. 다만 록은 들어오는 힘이라, 들어간 돈이 다시 돌아오는 구조(전세·임대·매도·용도 변경)까지 함께 짜야 남습니다.',
    화권:'집에 대한 결정권이 내게 오는 자리입니다. 가족과 상의하되 최종 결정은 내가 잡게 되니, 예산·지역·면적 기준을 종이에 먼저 적어 두면 흔들리지 않습니다.',
    화과:'집과 관련된 서류·등기·세금·수리 기록이 인정받는 자리입니다. 미뤄 둔 등기·전입·보험·재산세 정리를 이 해에 끝내면 오래 남는 이득이 됩니다.',
    화기:'집과 재산에서 막힘과 집착이 붙는 자리입니다. 이 해에는 큰 매수나 큰 공사를 서두르지 말고, 대출·명의·보증금 문제를 먼저 정리하세요. 집을 얻으려 무리한 조건을 받아들이면 그 조건이 몇 년을 따라옵니다. 지금 사는 집을 정비하고 버티는 쪽이 이깁니다.'},
  재백:{화록:'돈이 들어오는 문이 열립니다. 버는 방식을 하나 더 붙이기 좋은 해입니다.',화권:'돈을 쓰는 결정권이 내게 옵니다. 예산을 정하는 사람이 되면 새는 돈이 줄어듭니다.',화과:'돈에 관한 계약·정산·세금이 인정받습니다. 미뤄 둔 정산을 끝내세요.',화기:'돈이 새는 자리입니다. 보증·공동명의·큰 투자를 이 해에는 미루고 고정지출부터 줄이세요.'},
  관록:{화록:'일에서 이득이 붙습니다. 급여·기간 같은 조건을 다시 협의하기 좋습니다.',화권:'일에서 결정권이 커집니다. 책임이 늘지만 그만큼 발언권이 생깁니다.',화과:'일에서 평판이 붙습니다. 결과를 문서와 기록으로 남기면 그대로 인정받습니다.',화기:'일에서 막힘이 반복됩니다. 일을 더 벌이기보다 하나를 끝내는 데 집중하세요.'},
  부처:{화록:'배우자·가까운 인연에게서 도움이 옵니다.',화권:'가까운 관계에서 주도권이 생깁니다. 상대의 몫을 남겨 두는 것이 오래 갑니다.',화과:'관계에서 신뢰가 쌓입니다. 함께한 것을 기록해 두면 힘이 됩니다.',화기:'가까운 사이에 서운함이 쌓입니다. 말하지 않은 것을 오래 두면 굳으니 먼저 꺼내세요.'},
  천이:{화록:'집 밖에서 기회가 옵니다. 이동·여행·외부 활동이 이득이 됩니다.',화권:'밖에서 주도권을 잡습니다. 내가 자리를 만드는 해입니다.',화과:'밖에서 이름이 알려집니다.',화기:'이동에서 피로가 쌓입니다. 일정을 줄이고 한곳에 머무는 시간을 확보하세요.'},
  자녀:{화록:'자녀·창작물에서 기쁨과 이득이 옵니다.',화권:'자녀·창작에 대한 결정권이 생깁니다.',화과:'자녀·창작물이 인정받습니다. 결과물을 세상에 내놓기 좋은 해입니다.',화기:'자녀·창작에 마음이 붙들립니다. 완벽을 미루고 일단 내놓으세요.'},
  형제:{화록:'동료·친구에게서 도움이 옵니다.',화권:'또래 사이에서 주도권이 생깁니다.',화과:'동료 사이에서 평판이 오릅니다.',화기:'동료 사이에 엇갈림이 생깁니다. 돈과 역할을 말로 분명히 하세요.'},
  복덕:{화록:'쉬는 것에서 이득이 옵니다. 좋아하는 일에 시간을 쓰세요.',화권:'쉬는 방식을 내가 정합니다.',화과:'마음의 여유가 인정받습니다.',화기:'쉬어도 개운하지 않습니다. 자리를 바꿔 쉬어 보세요.'},
  질액:{화록:'몸의 회복이 빠른 해입니다.',화권:'몸을 관리하는 주도권을 잡습니다.',화과:'건강 관리가 성과로 나타납니다.',화기:'몸이 먼저 신호를 보냅니다. 검진과 수면을 미루지 마세요.'},
  부모:{화록:'윗사람·문서에서 도움이 옵니다.',화권:'윗사람과의 관계에서 발언권이 생깁니다.',화과:'자격·문서가 인정받습니다.',화기:'문서·서류에서 막힘이 생깁니다. 서명 전에 한 번 더 읽으세요.'},
  노복:{화록:'사람을 쓰는 자리에서 이득이 옵니다.',화권:'사람을 이끄는 권한이 생깁니다.',화과:'함께 일한 결과가 인정받습니다.',화기:'사람 때문에 마음이 상합니다. 역할을 문서로 나누세요.'}
};
/* 별 이름으로 그 별이 앉은 궁을 찾는다 (주성·보좌성 모두) */
function palaceOfStar(z,name){
  for(const p of z.palaces){
    if(p.major.some(x=>x.name===name)||p.minor.some(x=>x.name===name))return p;
  }
  return null;
}
/* [화록,화권,화과,화기] 별 목록 → 어느 궁에 앉았는지 */
function mutagenLands(z,list){
  if(!list||!list.length)return [];
  return list.map(function(name,i){
    const p=palaceOfStar(z,name);
    return {star:name,name:SIHUA_NAME[i],idx:i,palace:p?p.name:null,pal:p};
  });
}
function landLines(lands){
  return lands.map(function(L){
    const act=(PALACE_ACT[L.palace]||{})[L.name]||'';
    return L.star+' '+L.name+' → '+(L.palace?L.palace+'궁('+(PALACE_LIFE[L.palace]||'')+')':'궁을 찾지 못함')+(act?' · '+act:'');
  });
}
/* 집·재산: 이 명반의 전택궁과 올해 사화를 보고 '무엇을 하라'까지 정한다 */
function propAdvice(prop,lands){
  if(!prop)return [];
  const names=prop.major.map(x=>x.name).concat(prop.minor.map(x=>x.name));
  const g=lands.filter(function(L){return L.palace==='전택';}).map(function(L){return L.idx;});
  const hasJi=g.indexOf(3)>=0,hasLok=g.indexOf(0)>=0||names.indexOf('무곡')>=0||names.indexOf('천부')>=0,hasDoc=names.indexOf('문곡')>=0||names.indexOf('문창')>=0||g.indexOf(2)>=0;
  const out=[];
  out.push(hasJi
    ? '① 사고파는 결정 — 올해는 매수·매도를 서두르지 마세요. 화기가 전택궁에 닿는 해에는 조건이 좋아 보여도 뒤에 붙는 비용(대출·수리·명의·세금)이 커집니다. 지금 사는 집을 정비하고 버티는 쪽이 이깁니다.'
    : hasLok
      ? '① 사고파는 결정 — 이 명반의 전택궁에 재물의 별(무곡·천부)이 앉아 있어, 집은 버는 쪽으로 쓸 때 힘이 납니다. 매수는 서두르지 않되, 지금 가진 집을 임대·전세·용도 변경처럼 돌아오는 구조로 바꾸는 결정은 올해 검토할 만합니다.'
      : '① 사고파는 결정 — 올해는 새로 크게 사기보다 지금 가진 집의 조건을 다듬는 쪽이 맞습니다. 이사는 계약 조건을 두 번 확인한 뒤에 정하세요.');
  out.push(hasDoc
    ? '② 서류 — 이 명반은 전택궁에 문서의 별(문곡·문창)이 붙어 있어, 등기·계약서·보험·재산세·수리 견적서를 정리하는 것만으로 이득이 남습니다. 미뤄 둔 등기나 전입, 임대차 계약 갱신을 올해 안에 끝내세요.'
    : '② 서류 — 집에 관한 서류(등기·계약서·보험·세금)를 한곳에 모아 두세요. 서류가 흩어져 있으면 좋은 기회가 와도 결정이 늦어집니다.');
  out.push('③ 돈의 상한 — 집에 들어갈 돈(수리·이사·보증금)의 상한을 숫자로 먼저 정하고, 그 위로는 쓰지 마세요. 이 명반은 들어오는 돈보다 나가는 돈에서 갈리므로, 상한 하나가 1년의 재산을 지킵니다.');
  return out;
}
function landShort(lands){
  return lands.map(function(L){return L.star+'('+L.name+(L.palace?'·'+L.palace+'궁':'')+')';}).join(', ');
}
function ziweiDeep(z){
  const out=[];
  const ming=gong(z,'명궁');
  /* 명반을 실제 값으로 읽는다. '보는 법' 설명 대신 이 명반의 별·궁·사화가 무엇을 뜻하는지 쓴다. */
  const soulPal=palaceOfStar(z,z.soul),bodyPal=palaceOfStar(z,z.body);
  const majorPal=z.palaces.filter(p=>p.major.length),emptyPal=z.palaces.filter(p=>!p.major.length);
  out.push(sec('이 명반 — 한 장으로','음력 생년월일 · 열두 궁 · 사화',[
    `${z.lunar}생, 사주로는 ${z.chinese}, 오행국은 ${z.five}입니다. ${emptyPal.length?`열두 궁 중 ${majorPal.length}궁에 주성이 앉았고 ${emptyPal.length}궁이 공궁(주성이 없는 궁)입니다.`:'열두 궁 모두에 주성이 앉아 있습니다.'} 주성이 앉은 궁은 그 영역의 성격이 또렷하게 드러나고, 공궁은 마주 보는 궁의 별을 빌려 읽으므로 자리(환경)에 따라 모습이 달라집니다.`,
    `명궁은 ${ming?ming.stem+OR.ziwei.BR_NAME[ming.branch]:'-'}이고, 명주 ${z.soul}${soulPal?`은 ${soulPal.name}궁(${PALACE_LIFE[soulPal.name]})에`:''} 앉아 있습니다. 신주 ${z.body}${bodyPal?J(z.body,'은/는')+' '+bodyPal.name+'궁('+PALACE_LIFE[bodyPal.name]+')에':''} 앉아 있습니다. 명주는 평생 이어지는 성향, 신주는 나이 들며 몸에 붙는 성향입니다.`,
    (z.dec?`지금은 ${z.dec.range[0]}~${z.dec.range[1]}세 ${z.dec.palace}궁 대한입니다. 이 10년의 사건은 ${landShort(mutagenLands(z,z.dec.mutagen))} 네 별이 어느 궁에 앉았는지로 정해집니다.`:'')
  ]));
  if(ming){
    out.push(sec('명궁 — 나의 중심','타고난 성향과 인생의 축',[
      `명궁은 ${ming.stem}${OR.ziwei.BR_NAME[ming.branch]}에 있습니다. ${gongText(z,ming)}`,
      ming.major.length
        ? `명궁에 주성이 또렷하게 앉은 명반이라, 어떤 자리에 놓여도 자기 성향이 먼저 드러납니다. ${ming.major.map(x=>STAR_SHORT[x.name]||'').filter(Boolean).join(' · ')} — 이 결이 사람을 대할 때, 일을 고를 때 반복해서 나옵니다.`
        : `명궁이 공궁이라 성격이 하나로 정해져 있지 않습니다. 이 경우 사람은 '어떤 사람이냐'보다 '어느 자리에 놓였느냐'로 더 크게 바뀝니다 — 같은 사람도 판이 바뀌면 다른 얼굴이 나오고, 그래서 자리를 고르는 일이 곧 운을 고르는 일이 됩니다.`
    ]));
  }
  out.push(sec('명주와 신주 — '+z.soul+'과 '+z.body+J(z.body,'이/가')+' 앉은 자리','겉의 성향과 나이 들며 붙는 성향',[
    `명주는 ${z.soul}, 신주는 ${z.body}입니다. ${z.soul===z.body?'둘이 같아 평생 같은 방향으로 깊어지는 명반입니다.':'둘이 달라 젊을 때의 모습과 중년 이후의 모습이 꽤 달라지는 명반입니다.'}`,
    soulPal
      ? `명주 ${z.soul}${J(z.soul,'이/가')} ${soulPal.name}궁(${PALACE_LIFE[soulPal.name]})에 앉았습니다. 명주는 평생의 성향을 맡는 별이라, ${z.soul}의 결 — ${STAR_SHORT[z.soul]||MAIN_LONG[z.soul]||''} — 이 ${soulPal.name}궁의 주제에서 반복해서 쓰입니다. 즉 이 사람의 성향은 ${PALACE_LIFE[soulPal.name]} 쪽에서 가장 선명하게 드러납니다. ${soulPal.major.length?'그 궁에 '+palaceStars(soulPal)+'이 함께 앉아 결을 더합니다.':'그 궁이 공궁이라 결이 상황에 따라 달라집니다.'}`
      : `명주 ${z.soul}이 명반에서 궁을 찾지 못했습니다.`,
    bodyPal
      ? `신주 ${z.body}${J(z.body,'이/가')} ${bodyPal.name}궁(${PALACE_LIFE[bodyPal.name]})에 앉았습니다. 신주는 나이 들며 몸에 붙는 성향이라, 중년 이후에는 ${z.body}의 결 — ${STAR_SHORT[z.body]||''} — 이 삶의 중심으로 올라옵니다.${bodyPal.decadal&&bodyPal.decadal.range[0]<=(z.dec&&z.dec.age&&z.dec.age.nominalAge?z.dec.age.nominalAge+26:0)?` 이 궁이 ${bodyPal.decadal.range[0]}~${bodyPal.decadal.range[1]}세 대한이라, 그 시기에 신주의 성향이 사건으로 드러납니다.`:''}`
      : `신주 ${z.body}가 명반에서 궁을 찾지 못했습니다.`
  ]));
  const mainGongs=['재백','관록','부처','천이','복덕'];
  const gl=[];
  mainGongs.forEach(n=>{
    const p=gong(z,n);if(!p)return;
    const mut=p.major.reduce((a,s)=>a+(s.mutagen?` ${s.name}에 ${mutName(s.mutagen)}${J(mutName(s.mutagen),'이/가')} 붙어 ${SIHUA_SHORT[['록','권','과','기'].indexOf(mutKo(s.mutagen))]||''}`:''),'');
    gl.push(`${n}궁(${GONG_MEAN[n]}) ${p.stem}${OR.ziwei.BR_NAME[p.branch]} — ${palaceStars(p)}. ${gongText(z,p)}${mut?' '+mut:''}`);
  });
  out.push(sec('주요 궁 — 일과 돈, 관계의 자리','재백 · 관록 · 부처 · 천이 · 복덕',gl));
  if(z.dec){
    const d=z.dec;
    const dl=mutagenLands(z,d.mutagen);
    const dp=gong(z,d.palace);
    const dAct=dl.map(function(L){const a=(PALACE_ACT[L.palace]||{})[L.name];return a?L.palace+'궁 — '+a.split('. ')[0]+'.':'';}).filter(Boolean);
    const decP=[
      `지금은 ${d.range[0]}~${d.range[1]}세 ${d.stem}${d.branch} 대한, ${d.palace}궁에 머물고 있습니다. 대한은 그 10년 동안 사건이 집중되는 궁입니다. ${GONG_MEAN[d.palace]?`이 시기에는 ${GONG_MEAN[d.palace]}${J(GONG_MEAN[d.palace],'이/가')} 삶의 중심으로 떠오릅니다.`:''}${dp?' 그 궁에는 '+palaceStars(dp)+'이 앉아 있습니다.':''}`,
      `이 10년의 사화는 ${d.mutagen.map((s,i)=>`${s}(${SIHUA_NAME[i]})`).join(', ')}입니다. 사화는 별 하나하나에 붙는 것이 아니라, 그 별이 앉은 궁의 주제에 붙습니다. 이 명반에서는 이렇게 앉았습니다 —`,
      ...landLines(dl),
      dAct.length?`그래서 이 10년은 이렇게 쓰는 것이 맞습니다. ${dAct.join(' ')}`:'',
      `대한의 궁이 ${d.palace}궁이라는 것은, 이 10년의 크고 작은 사건이 결국 ${GONG_MEAN[d.palace]||d.palace} 문제로 모인다는 뜻입니다. 그 영역에서 오는 기회를 일부러 크게 잡고, 다른 영역은 욕심을 조금 덜어 내면 10년이 훨씬 가볍게 지나갑니다.`
    ].filter(Boolean);
    out.push(sec('대한 — 지금의 10년','10년마다 옮겨 가는 큰 흐름 · 사화가 앉은 궁',decP));
  }
  if(z.yr){
    const y=z.yr;
    const yl=mutagenLands(z,y.mutagen);
    const yp=gong(z,y.palace);
    const prop=gong(z,'전택'),jb=gong(z,'재백'),gr=gong(z,'관록');
    const propLands=yl.filter(function(L){return L.palace==='전택';});
    const yAct=yl.map(function(L){const a=(PALACE_ACT[L.palace]||{})[L.name];return a?L.palace+'궁 — '+a.split('. ')[0]+'.':'';}).filter(Boolean);
    const yP=[
      `올해는 ${y.stem}${y.branch}년으로 ${y.palace}궁에 닿습니다. ${GONG_MEAN[y.palace]?`유년이 ${y.palace}궁에 닿았으니, 올해의 사건은 ${GONG_MEAN[y.palace]} 쪽에서 가장 자주 생깁니다.`:''}${yp?' 그 궁에 '+palaceStars(yp)+'이 앉아 있어, 올해는 이 별의 결로 일이 풀립니다.':''} 유년 사화는 ${y.mutagen.map((s,i)=>`${s}(${SIHUA_NAME[i]})`).join(', ')}입니다.`,
      `사화는 그 별이 앉은 궁의 주제에 붙습니다. 올해 이 명반에서는 이렇게 앉았습니다 —`,
      ...landLines(yl),
      yAct.length?`그래서 올해는 이렇게 쓰세요. ${yAct.join(' ')}`:'',
      /* 집과 재산 — 유년이 어느 궁에 닿든, 전택궁과 재백궁은 따로 짚어 준다 */
      prop
        ? `집과 재산을 따로 보면 — 전택궁은 ${prop.stem}${OR.ziwei.BR_NAME[prop.branch]}에 ${palaceStars(prop)}이 앉아 있습니다. ${gongText(z,prop)} ${propLands.length?`올해 유년 사화 중 ${propLands.map(function(L){return L.star+'('+L.name+')';}).join(', ')}${J(propLands[0].star,'이/가')} 이 궁에 닿습니다 — 위에 적은 대로입니다.`:`올해 유년 사화는 전택궁에 직접 닿지 않습니다. 그래서 집과 재산은 새로 크게 벌어지기보다, 이미 가진 것을 정리하고 조건을 다듬는 쪽이 맞습니다.`} ${propAdvice(prop,yl).join(' ')}`
        : '',
      jb?`돈의 자리(재백궁)는 ${jb.stem}${OR.ziwei.BR_NAME[jb.branch]} ${palaceStars(jb)}입니다. ${yl.some(function(L){return L.palace==='재백';})?'올해 사화가 이 궁에 닿아 돈의 방식이 실제로 바뀝니다.':'올해 사화는 이 궁에 닿지 않아, 돈은 지금의 방식을 유지하는 해입니다. 새로 벌이기보다 새는 곳을 막는 쪽이 남습니다.'}`:'',
      gr?`일의 자리(관록궁)는 ${gr.stem}${OR.ziwei.BR_NAME[gr.branch]} ${palaceStars(gr)}입니다. ${yl.some(function(L){return L.palace==='관록';})?'올해 사화가 이 궁에 닿아 일의 조건이 실제로 움직입니다.':'올해 사화는 이 궁에 닿지 않아, 일은 큰 변화보다 쌓는 해입니다.'}`:'',
      `정리하면 — 올해는 ${GONG_MEAN[y.palace]||y.palace} 쪽에서 일이 생기고, 그 안에서 ${yl.filter(function(L){return L.idx===0;}).map(function(L){return L.palace+'궁의 이득';}).join('')||'이득'}과 ${yl.filter(function(L){return L.idx===3;}).map(function(L){return L.palace+'궁의 막힘';}).join('')||'막힘'}이 함께 옵니다. 이득이 오는 자리에는 일부러 기회를 만들고, 막히는 자리에는 새로 크게 걸지 마세요. 그 한 가지만 지켜도 한 해가 훨씬 편해집니다.`
    ].filter(Boolean);
    out.push(sec('유년 — 올해 '+y.stem+y.branch+'년','한 해의 자리 · 사화가 앉은 궁 · 집과 재산',yP));
  }
  /* 열두 궁 전체 */
  const all=z.palaces.slice().sort((a,b)=>a.branch-b.branch);
  out.push(sec('열두 궁 전체 — 명반을 한 줄씩','지지 순서',[
    '괄호 안은 그 궁이 맡는 삶의 영역이고, 뒤의 두 숫자는 그 궁이 맡는 대한의 나이 구간입니다. 특정 영역이 궁금할 때 다시 돌아오면 됩니다.'
  ],all.map(p=>`${p.name}(${GONG_MEAN[p.name]||''}) ${p.stem}${OR.ziwei.BR_NAME[p.branch]} — ${palaceStars(p)}${p.decadal&&p.decadal.range?' · '+p.decadal.range[0]+'–'+p.decadal.range[1]+'세':''}`)));
  /* 이 명반의 주성들 */
  const present=[];
  z.palaces.forEach(p=>p.major.forEach(st=>{if(!present.some(x=>x.name===st.name))present.push({name:st.name,palace:p.name,mut:st.mutagen});}));
  if(present.length)out.push(sec('이 명반의 주성들 — 어느 궁에 앉았는가','14주성의 실제 배치',[],present.map(x=>
    `${x.name} — ${/궁$/.test(x.palace)?x.palace:x.palace+'궁'}${x.mut?' ('+mutName(x.mut)+J(mutName(x.mut),'이/가')+' 붙음)':''}: ${MAIN_LONG[x.name]||''}`
  ).concat([`주성은 명궁 하나만 보지 않고, 재백·관록·부처·복덕까지 함께 봅니다. 같은 별이라도 어느 궁에 앉았느냐에 따라 다른 사건으로 나타나기 때문입니다.`])));
  return out;
}

/* ================= 종합 리포트 ================= */
/* ================= 종합 리포트 ================= */
/* 종합 탭은 '네 체계를 엮은 결론'만 쓴다. 체계별 원리·지표·긴 풀이는 각 탭(astroDeep 등)의 몫이라
   여기서는 같은 문장을 다시 쓰지 않고, 여러 체계의 값을 겹쳐 결론만 세운다. */
const EL2DAY={불:'화',흙:'토',공기:'금',물:'수'};
const MOON_EL_TONE={불:'불의 달 — 감정이 빠르게 올라오고 결정도 빠릅니다. 말이 앞서지 않게 한 박자만 두르면 좋습니다.',흙:'흙의 달 — 눈에 보이는 것과 몸의 컨디션, 생활의 순서가 기분을 좌우합니다. 산책과 정리가 잘 듣습니다.',공기:'공기의 달 — 대화와 정보가 마음을 가볍게 합니다. 누군가와 이야기하는 것만으로 정리가 됩니다.',물:'물의 달 — 분위기를 그대로 흡수합니다. 사람이 많은 자리 뒤에는 혼자 비우는 시간이 필요합니다.'};
const MODE_PACE={활동:'활동 모드 — 시작이 빠르고 오전에 힘이 몰립니다. 중요한 일은 오전에, 정리는 저녁에 두세요.',고정:'고정 모드 — 한번 잡으면 오래 갑니다. 오늘 시작한 일은 늦게까지 붙잡게 되니 끝낼 시간을 정해 두세요.',변통:'변통 모드 — 상황에 맞춰 빨리 바뀝니다. 계획이 틀어져도 넘어가는 힘이 있으니, 하나가 막히면 다른 일로 전환하세요.'};
const MOON_TONE={불:'감정이 빠르게 올라와 바로 움직이고 싶어지고,',흙:'몸이 편하고 생활의 순서가 잡혀야 마음이 놓이고,',공기:'말과 정보로 감정을 정리하고,',물:'분위기를 그대로 흡수해 마음이 깊어지고,'};
const EL_HI_ME={
불:'불이 많아 먼저 움직이고 나중에 설명하는 쪽입니다. 결정이 막힌 자리에서 앞장서는 힘이 납니다.',
흙:'흙이 많아 눈에 보이는 것과 손에 잡히는 것을 믿습니다. 한 번 세운 기반이 쉽게 무너지지 않습니다.',
공기:'공기가 많아 생각과 말로 관계를 만듭니다. 복잡한 상황을 정리하는 데 능합니다.',
물:'물이 많아 분위기와 감정을 먼저 읽습니다. 공감이 깊고 사람의 마음을 잘 헤아립니다.'};
const EL_LO_ME={
불:'결정 앞에서 한 번 더 생각하는 편이라 무리하지 않지만, 미룬 결정이 쌓이면 기회가 먼저 지나갑니다.',
흙:'일상의 루틴이 흔들리기 쉬워, 정해진 시간과 자리를 하나 만드는 것이 큰 도움이 됩니다.',
공기:'감정과 경험으로 소통하는 편이라 진심은 전해지지만, 설명을 한 문장만 더 붙이면 오해가 줄어듭니다.',
물:'감정을 뒤로 미루고 일을 먼저 합니다. 견디는 힘은 좋지만 쌓인 감정을 비우는 시간이 필요합니다.'};
const STAR_EL={자미:'토',천기:'목',태양:'화',무곡:'금',천동:'수',염정:'화',천부:'토',태음:'수',탐랑:'목',거문:'수',천상:'수',천량:'토',칠살:'금',파군:'수'};
const STAR_SHORT={
자미:'사람을 이끌고 판을 짜는 중심',천기:'한 수 앞을 읽는 전략',태양:'밝게 드러내고 베푸는 힘',무곡:'손에 잡히는 성과를 만드는 실행',
천동:'낙천적으로 적응하는 유연함',염정:'한곳에 깊이 몰입하는 집중',천부:'지키고 늘리는 관리',태음:'섬세하게 읽고 돌보는 감각',
탐랑:'원하는 것을 향해 거침없이 가는 추진',거문:'말과 논리로 사람을 얻는 힘',천상:'규칙을 세워 판을 정리하는 힘',천량:'경험으로 사람을 품는 힘',
칠살:'위기에서 강한 결단',파군:'판을 뒤집는 개혁'};
const HOUSE_BUCKET={1:'자기',2:'돈',3:'말',4:'가족',5:'표현',6:'일',7:'관계',8:'공유',9:'배움',10:'일',11:'관계',12:'회복'};
const PALACE_BUCKET={명궁:'자기',형제:'관계',부처:'관계',자녀:'관계',재백:'돈',질액:'건강',천이:'일',노복:'일',관록:'일',전택:'돈',복덕:'회복',부모:'배움'};
const GOD_BUCKET={비견:'자기',겁재:'자기',식신:'표현',상관:'표현',정재:'돈',편재:'돈',정관:'일',편관:'일',정인:'배움',편인:'배움'};
const PLANET_BUCKET={sun:'자기',moon:'회복',mercury:'말',venus:'관계',mars:'일',jupiter:'배움',saturn:'일',uranus:'자기',neptune:'회복',pluto:'자기'};
const BUCKET_KO={자기:'나 자신',돈:'돈과 재물',말:'말과 문서',가족:'가족과 집',표현:'표현과 창작',일:'일과 책임',관계:'관계',공유:'공유와 깊이',배움:'배움과 확장',회복:'쉼과 회복',건강:'몸과 건강'};

function namesOf(list){return list.map(x=>x.name).join('·');}
function curDaeun(s){const age=new Date().getFullYear()-s.instant.y+1;return s.daeun.find(d=>age>=d.age&&age<d.age+10)||null;}
function astroTop(a){const o=Object.keys(a.el).sort((x,y)=>a.el[y]-a.el[x]);return o[0];}
function tarotPicks(){const st=window.Oracle&&window.Oracle.state;return (st&&st.tarot&&st.tarot.picks)||[];}

function summary(a,s,z,tr,p){
  const sun=a.planets[0],moon=a.planets[1],asc=a.ascSign;
  const me=OD.STEMS[s.dp.stem],mb=OD.BRANCHES[s.dp.branch];
  const ming=z?gong(z,'명궁'):null;
  const mingStars=ming?ming.major.map(m=>m.name):[];
  const mingKey=mingStars.length?mingStars.join('·'):(ming?'공궁':'—');
  const alt=ming&&!ming.major.length?(function(){const o=z.palaces.find(x=>x.branch===(ming.branch+6)%12);return o&&o.major.length?o.name+'궁 '+o.major.map(x=>x.name).join('·'):'';})():'';
  const same=EL2DAY[sun.sign.el]===me.el;
  const sameMoon=EL2DAY[moon.sign.el]===me.el;
  const order=OD.EL_ORDER.slice().sort((x,y)=>s.elW[y]-s.elW[x]);
  const many=order[0],few=order[order.length-1];
  const gc=godCounts(s);
  const sik=groupCount(gc,['식신','상관']),jae=groupCount(gc,['정재','편재']),gwan=groupCount(gc,['정관','편관']);
  const injeong=groupCount(gc,['정인','편인']),bigyeon=groupCount(gc,['비견','겁재']);
  const h10=a.planets.filter(x=>x.house===10),h2=a.planets.filter(x=>x.house===2),h7=a.planets.filter(x=>x.house===7);
  const mc=a.mcSign,venus=a.planets[3];
  const gwanrok=z?gong(z,'관록'):null,jaebaek=z?gong(z,'재백'):null,buch=z?gong(z,'부처'):null;
  const cur=curDaeun(s);
  const se=OD.STEMS[s.seun.stem],sb=OD.BRANCHES[s.seun.branch],seg=OR.saju.tenGod(s.dp.stem,s.seun.stem);
  const chips=[`태양 ${sun.sign.n}`,`달 ${moon.sign.n}`,`상승 ${asc.sign.n}`,`${me.n}${mb.n} 일주`,`명궁 ${mingKey}`];
  const line=`${sun.sign.key}의 태양 · ${moon.sign.n}의 달 · ${me.n}(${me.el}) 일간 · 명궁 ${mingKey} — 겉과 속, 힘을 내는 자리가 여기서 만납니다.`;
  /* 이 카드들은 '네 체계를 엮은 결론'만 담는다. 체계별 지표와 긴 풀이는 점성술·사주·자미두수 탭에 있다. */
  const head=[
    `사람들이 먼저 보는 것은 ${asc.sign.n}의 상승궁이고, 대화가 길어지면 ${sun.sign.n} 태양의 결 — ${sun.sign.key} — 이 드러납니다. 그 아래에서 ${moon.sign.n}의 달이 ${moon.sign.gift} 쪽에서 안심하고, 사주로는 ${me.n}(${me.el}) 일간, ${STEM_SHORT[me.n]}이 실제 힘의 자리입니다. 자미두수 명궁은 ${ming?ming.stem+OR.ziwei.BR_NAME[ming.branch]:'-'}${mingStars.length?'의 '+mingKey:'의 공궁'+(alt?'('+alt+' 차용)':'')}입니다.`,
    `이 탭에는 네 체계를 겹친 결론만 두었습니다. 체계별 지표와 긴 풀이는 점성술·사주·자미두수 탭에 있고, 여기서는 '그래서 어떤 사람이고, 지금 무엇을 해야 하는가'만 정리합니다.`
  ];
  /* 성격과 기질 — 결론 + 근거 */
  const who=[
    sec('겉과 속, 힘의 자리','세 체계가 같은 방향을 가리키는 곳',[
      `겉으로는 ${asc.sign.n}${J(asc.sign.n,'이/가')} ${asc.sign.key}로 문을 열고, 편해지면 ${sun.sign.n}의 ${sun.sign.key}가 나옵니다. 그 아래에서 실제로 힘을 쓰는 자리는 ${me.n}(${me.el}) 일간입니다 — ${STEM_SHORT[me.n]}. ${same?'겉과 힘의 자리가 같은 계열이라, 처음 보이는 모습과 오래 곁에 있는 사람이 아는 모습이 크게 다르지 않습니다.':'겉과 힘의 자리가 다른 계열이라, 처음 보이는 모습보다 일을 맡겼을 때 드러나는 결이 진짜에 가깝습니다.'}`,
      `${sameMoon?'마음이 움직이는 방향(달 '+moon.sign.el+')과 힘을 쓰는 방향(일간 '+me.el+')이 같습니다. 컨디션이 좋을 때 일이 풀리고, 가라앉으면 몸이 먼저 멈춥니다.':'마음이 움직이는 방향(달 '+moon.sign.el+')과 힘을 쓰는 방향(일간 '+me.el+')이 다릅니다. 마음이 원하는 것과 해야 한다고 아는 것이 따로 움직이니, 기분이 나쁠 때 곧바로 판단하지 말고 하루를 두는 편이 안전합니다.'}`,
      `${ming&&!ming.major.length?`명궁이 공궁이라 자미두수는 성격을 하나로 정하지 않습니다. ${alt?alt+'의 결을 빌려 읽습니다. ':''}이 경우 사람은 성격보다 '놓인 자리'로 설명하는 편이 정확합니다 — 같은 사람도 판이 바뀌면 다른 얼굴이 나옵니다.`:`명궁 ${mingKey}${J(mingKey,'이/가')} 사람들 앞에서 쓰는 성격을 정합니다 — ${mingStars.map(n=>STAR_SHORT[n]||'').filter(Boolean).join(' · ')}.`}`
    ]),
    sec('이 결론의 근거','값으로 확인',[], [
      `점성술 — 상승 ${asc.sign.n}(${asc.sign.el}) · 태양 ${sun.sign.n}(${sun.sign.el}) · 달 ${moon.sign.n}(${moon.sign.el}) ${moon.house}하우스`,
      `사주 — 일간 ${me.n}(${me.el}·${me.yang?'양':'음'}) · ${s.strength.label} · ${many} ${s.elW[many].toFixed(1)} / ${few} ${s.elW[few].toFixed(1)}`,
      z?`자미두수 — 명궁 ${ming?ming.stem+OR.ziwei.BR_NAME[ming.branch]:'-'} ${mingKey} · 명주 ${z.soul} · 신주 ${z.body}`:''
    ])
  ];
  /* 일·재물 — 결론 */
  let workConc;
  if(h10.length&&sik>=2)workConc=`일이 사람 앞에 보이는 자리이고, 재능을 꺼내는 문(식상 ${sik})도 넓습니다. 발표·기획·가르침·콘텐츠처럼 만든 것을 드러내 평가받는 자리에서 성과가 남습니다.`;
  else if(h10.length&&sik<=1)workConc=`일이 사람 앞에 보이는 자리인데, 재능을 꺼내는 문(식상 ${sik})은 좁습니다. 실력을 말과 기록으로 남기지 않으면 묻히기 쉬우니, 결과를 문서·발표·기록으로 남기는 습관이 승부를 가릅니다.`;
  else if(sik>=2)workConc=`재능의 문(식상 ${sik})은 넓은데 사회적 자리(10하우스)는 비어 있습니다. 조직의 직함보다 결과물로 자리를 만드는 방식이 어울립니다.`;
  else workConc=`일의 자리도 재능의 문도 크지 않습니다. 넓게 벌이기보다 한 우물에서 오래 쌓는 쪽이 이 사람의 방식입니다.`;
  const moneyConc=jae>=2&&jaebaek&&jaebaek.major.length
    ?`버는 힘(재성 ${jae})과 지키는 자리(재백궁 ${palaceStars(jaebaek)})가 함께 있습니다. 다만 이 명반의 돈은 들어오는 쪽보다 나가는 쪽에서 갈리니, 자동으로 빠지는 저축 하나가 결론을 바꿉니다.`
    :jae?`돈이 들어오는 문(재성 ${jae})은 열려 있지만 관리가 결론을 바꿉니다. 월 단위로 자동으로 빠지는 저축을 하나 만들어 두면 나머지는 알아서 정리됩니다.`
    :`재성이 없는 사주입니다. 돈이 저절로 모이지 않는 구조라, 들어올 때마다 정해진 비율을 먼저 떼어 두는 규칙 하나가 이 사람에게는 가장 큰 재물운입니다.`;
  const work=[
    sec('일 — 어디서 성과가 남는가','결론',[
      workConc,
      `${h10.length?`10하우스에 ${namesOf(h10)}${J(namesOf(h10),'이/가')} 모여 있어, ${PLANET_MEET[h10[0].id]} 쪽이 일의 방식으로 드러납니다.`:'10하우스가 비어 있어 사회적 자리를 스스로 만드는 쪽에 가깝습니다.'} 사회에서 읽히는 인상은 MC ${mc.sign.n} — ${mc.sign.key}입니다. ${gwanrok?`자미두수 관록궁은 ${palaceStars(gwanrok)}${J(palaceStars(gwanrok),'이/가')} 맡고 있습니다.`:''}`
    ]),
    sec('돈 — 버는 문과 지키는 자리','결론',[
      moneyConc,
      `점성술 2하우스는 ${h2.length?namesOf(h2)+' — '+PLANET_MEET[h2[0].id]+' 쪽에서 돈이 움직입니다.':'비어 있어 돈의 방식이 상황을 따라 만들어집니다.'} ${jaebaek?`자미두수 재백궁은 ${jaebaek.stem}${OR.ziwei.BR_NAME[jaebaek.branch]} ${palaceStars(jaebaek)}입니다.`:''}`
    ]),
    sec('이 결론의 근거','값으로 확인',[], [
      `점성술 — 10하우스 ${h10.length?namesOf(h10):'비어 있음'} · MC ${mc.sign.n} · 2하우스 ${h2.length?namesOf(h2):'비어 있음'}`,
      `사주 — 식상 ${sik} · 재성 ${jae} · 관성 ${gwan} · 인성 ${injeong} · 비겁 ${bigyeon}`,
      gwanrok?`자미두수 — 관록궁 ${palaceStars(gwanrok)} · 재백궁 ${jaebaek?palaceStars(jaebaek):'-'}`:''
    ])
  ];
  /* 관계 */
  const partnerGod=p.gender==='male'?jae:gwan;
  const partnerName=p.gender==='male'?'재성':'관성';
  const loveConc=moon.sign.el==='물'?`감정을 먼저 읽는 쪽이라 상대가 편하게 느끼지만, 경계가 흐려지면 상대의 기분까지 떠안습니다. ${partnerGod?'인연의 문('+partnerName+' '+partnerGod+')이 열려 있어 다가오는 사람을 고르는 쪽이 유리합니다.':'인연의 문이 좁아 내가 먼저 손을 내밀 때 관계가 시작됩니다.'}`
    :moon.sign.el==='불'?`먼저 다가가 분위기를 열고 상처는 빨리 넘기는 쪽입니다. ${partnerGod?'인연의 문('+partnerName+' '+partnerGod+')이 열려 있으니 먼저 다가가는 쪽이 유리합니다.':'인연의 문이 좁아, 기다리기보다 내가 먼저 시작해야 관계가 열립니다.'}`
    :moon.sign.el==='공기'?`말과 생각으로 가까워지고 감정은 천천히 드러냅니다. 대화가 통해야 마음이 열리므로, 사람을 고르는 기준이 대화의 온도입니다.`
    :`말보다 행동으로 신뢰를 쌓고 쉽게 마음을 열지 않습니다. 한 번 열면 오래 가지만, 먼저 손을 내미는 데 시간이 걸립니다.`;
  const love=[
    sec('관계 — 어떤 방식으로 가까워지는가','결론',[
      loveConc,
      `가까운 사이에서 반복되는 결은 ${h7.length?namesOf(h7)+'('+PLANET_MEET[h7[0].id]+')':'"상대에 맞춰 만드는" 방식'}이고, 배우자 자리(일지)는 ${mb.n}(${mb.el})입니다. ${me.el===mb.el?'일간과 같은 결이라 말하지 않아도 통하는 부분이 큽니다.':'일간과 다른 결이라 서로의 방식을 설명해 주는 대화가 필요합니다.'} ${buch?`자미두수 부처궁은 ${palaceStars(buch)}입니다.`:''}`
    ]),
    sec('이 결론의 근거','값으로 확인',[], [
      `점성술 — 7하우스 ${h7.length?namesOf(h7):'비어 있음'} · 금성 ${venus.sign.n} ${venus.house}하우스 · 달 ${moon.sign.n}`,
      `사주 — 일지 ${mb.n}(${mb.el}) · ${partnerName} ${partnerGod}개`,
      buch?`자미두수 — 부처궁 ${palaceStars(buch)}`:''
    ])
  ];
  /* 지금 시기 */
  const dk=cur?GOD_BUCKET[OR.saju.tenGod(s.dp.stem,cur.stem)]:'';
  const zk=z&&z.dec?(PALACE_BUCKET[z.dec.palace]||''):'';
  const now=[
    sec('지금의 10년','대운 · 대한을 겹쳐서',[
      cur?`사주 대운은 ${cur.age}세부터 ${OD.STEMS[cur.stem].n}${OD.BRANCHES[cur.branch].n}, ${OR.saju.tenGod(s.dp.stem,cur.stem)}의 10년입니다. ${GOD_LINE[OR.saju.tenGod(s.dp.stem,cur.stem)]||''}`:'대운을 계산하지 못했습니다.',
      z&&z.dec?`자미두수 대한은 ${z.dec.range[0]}~${z.dec.range[1]}세 ${z.dec.palace}궁입니다. 이 10년의 사화는 ${z.dec.mutagen.map((x,i2)=>x+'('+SIHUA_NAME[i2]+')').join(', ')}이고, 사화가 앉은 궁이 이 10년의 사건을 만듭니다.`:'',
      dk&&zk?(dk===zk?`두 체계가 같은 주제(${BUCKET_KO[dk]})를 가리킵니다. 이 10년은 그 주제가 반복해서 커지는 시기입니다.`:`사주 대운은 ${BUCKET_KO[dk]} 쪽을, 자미두수 대한은 ${BUCKET_KO[zk]} 쪽을 말합니다. 두 흐름이 번갈아 오므로, 하나가 막히면 다른 쪽에서 성과를 만들어 균형을 잡는 방식이 맞습니다.`):''
    ]),
    sec('올해 한 줄','세운 · 유년',[
      `${s.seunYear}년은 ${se.n}${sb.n}년, 일간 기준 ${seg}의 자리입니다. ${GOD_YEAR[seg]||''}`,
      z&&z.yr?`자미두수 유년은 ${z.yr.palace}궁에 닿고, 사화는 ${landShort(mutagenLands(z,z.yr.mutagen))}로 앉습니다.`:''
    ]),
    sec('그래서 지금 할 일','세 가지',[
      GOD_ACT[seg]||'',
      jae===0?'돈이 저절로 모이지 않는 사주이니, 들어오는 돈의 일정 비율을 자동으로 떼어 두는 장치를 하나 만드세요.':'들어오는 돈과 나가는 돈을 월 단위로 한 번만 맞춰 보세요. 숫자가 보이면 결정이 빨라집니다.',
      s.strength.label==='신약'?'혼자 감당하지 말고 잘 맞는 사람·루틴을 곁에 두세요. 그것이 이 사주의 운을 여는 가장 빠른 길입니다.':s.strength.label==='신강'?'혼자 다 하지 말고 나눠 맡기세요. 그것이 이 사주의 운을 여는 가장 빠른 길입니다.':'생활의 리듬을 지키세요. 그것이 이 사주의 운을 지키는 가장 확실한 방법입니다.'
    ])
  ];
  return {chips,line,head,who,work:work.filter(x=>x.p.length||x.l.length),love,now};
}

/* ================= 교차 검증 (값을 붙인 근거 연결) ================= */
function crossCheck(a,s,z,tr,p){
  const sun=a.planets[0],moon=a.planets[1],asc=a.ascSign;
  const me=OD.STEMS[s.dp.stem],mb=OD.BRANCHES[s.dp.branch];
  const ming=z?gong(z,'명궁'):null;
  const mingStars=ming?ming.major.map(m=>m.name):[];
  const mingKey=mingStars.length?mingStars.join('·'):(ming?'공궁':'—');
  const starEl=mingStars.length?(STAR_EL[mingStars[0]]||''):'';
  const order=OD.EL_ORDER.slice().sort((x,y)=>s.elW[y]-s.elW[x]);
  const many=order[0],few=order[order.length-1];
  const at=astroTop(a),atDay=EL2DAY[at];
  const pairs=[
    {n:'태양–일간',ok:EL2DAY[sun.sign.el]===me.el,who:`점성술 태양 ${sun.sign.el} / 사주 일간 ${me.el}`},
    {n:'달–일간',ok:EL2DAY[moon.sign.el]===me.el,who:`점성술 달 ${moon.sign.el} / 사주 일간 ${me.el}`},
    {n:'주요 원소–주요 오행',ok:atDay===many,who:`점성술 ${at} 우세 / 사주 ${many} 과다`},
    {n:'상승–달',ok:EL2DAY[asc.sign.el]===EL2DAY[moon.sign.el],who:`점성술 상승 ${asc.sign.el} / 달 ${moon.sign.el}`}
  ];
  if(starEl)pairs.push({n:'명궁 주성–일간',ok:starEl===me.el,who:`자미두수 명궁 ${mingKey}(${starEl}) / 사주 일간 ${me.el}`});
  const okList=pairs.filter(x=>x.ok),diffList=pairs.filter(x=>!x.ok);
  const out=[];
  out.push(sec('대조표 — 같은 질문에 네 체계가 답한 값','일치 / 불일치',[
    `"이 사람은 어떤 결인가"라는 같은 질문에 네 체계가 이렇게 답했습니다. ${pairs.length}개 중 ${okList.length}개가 같은 계열을 가리킵니다.`,
    okList.length>=2
      ? `겹치는 ${okList.length}개(${okList.map(x=>x.n).join(', ')})는 이 사람의 확실한 기질로 봐도 됩니다 — 상황이 바뀌어도 되돌아오는 결입니다.`
      : `일치가 적은 것은 어느 체계가 틀렸다는 뜻이 아니라, 기질이 여러 층으로 나뉘어 있다는 뜻입니다 — 겉으로 쓰는 층, 혼자 있을 때의 층, 일할 때의 층이 서로 다릅니다. 그래서 이 사람은 "어떤 사람이냐"보다 "어떤 자리에 있느냐"로 설명하는 편이 정확합니다.`
  ],pairs.map(x=>`${x.n} · ${x.ok?'일치':'불일치'} — ${x.who}`)));
  const diffs=[];
  if(EL2DAY[sun.sign.el]!==me.el)diffs.push(`태양은 ${sun.sign.el}, 일간은 ${me.el} — 겉으로 드러나는 방식과 실제 힘의 자리가 다릅니다. 처음 보이는 인상보다, 일을 맡겼을 때 드러나는 결을 진짜로 보세요.`);
  if(EL2DAY[moon.sign.el]!==me.el)diffs.push(`달은 ${moon.sign.el}, 일간은 ${me.el} — 마음이 원하는 것과 몸이 해야 한다고 아는 것이 다릅니다. 기분이 나쁠 때 곧바로 결정하지 마세요.`);
  if(starEl&&starEl!==me.el)diffs.push(`명궁 주성은 ${starEl}, 일간은 ${me.el} — 사람들 앞에서 쓰는 성격과 혼자 결정할 때 쓰는 힘이 다릅니다. 두 모습이 다르다는 말을 자주 들었다면 여기서 나옵니다.`);
  if(atDay!==many)diffs.push(`점성술에서 가장 많은 원소는 ${at}, 사주에서 가장 많은 오행은 ${many} — 성격의 재료(${at})와 에너지의 재료(${many})가 다릅니다. 성격은 ${at}처럼 보이지만, 오래 쓰려면 ${many} 쪽을 채워야 합니다.`);
  if(ming&&!ming.major.length)diffs.push(`명궁이 공궁인데 다른 체계는 성격이 또렷합니다 — 자미두수는 이 사람을 "성격"보다 "놓인 자리"로 읽으라는 신호입니다. 같은 사람도 자리를 바꾸면 다르게 드러납니다.`);
  if(EL2DAY[asc.sign.el]!==EL2DAY[moon.sign.el])diffs.push(`상승궁은 ${asc.sign.el}, 달은 ${moon.sign.el} — 첫인상의 온도와 혼자 있을 때의 온도가 다릅니다. 낯선 자리에서 긴장하는 사람일수록 이 간극이 큽니다.`);
  if(!diffs.length)diffs.push('큰 어긋남이 없습니다. 네 체계가 같은 방향을 가리키니, 지금의 판단을 크게 의심하지 않아도 됩니다.');
  out.push(sec('어긋나는 지점과 읽는 법','값이 서로 다른 곳',[],diffs));
  const picks=tarotPicks();
  if(picks.length){
    const spNames=['원 카드','과거·현재·미래','갈림길','관계','꿈 해석'];
    const T=window.Oracle.state.tarot;
    out.push(sec('타로가 가리키는 곳','뽑은 카드와 계산의 대조',picks.map((x,k)=>{
      const c=OD.TAROT[x.i];const el=OD.SUITS[c.s].el;
      return `${spNames[T.sp]||'배열'} ${k+1}번 자리 — ${c.n}${x.rev?'(역방향)':''}: ${c.k.join('·')}. ${el}${J(el,'이/가')} 지금의 ${many}·${at} 흐름과 ${el===many?'같은 계열이라 그 주제가 지금 실제로 눌리고 있습니다.':'다른 계열이라 지금의 기운과 다른 각도에서 들어옵니다 — 카드가 말하는 것이 지금 하늘의 주제와 어떻게 다른지 비교해 보세요.'}`;
    }).concat([`타로는 같은 질문에 "지금의 장면"으로 답합니다. 계산이 기질을 말한다면, 카드는 그 기질이 오늘 어디에 걸려 있는지를 말합니다.`])));
  }else{
    out.push(sec('타로를 더하면','카드를 뽑으면 이 자리에 연결됩니다',[
      '지금은 카드를 뽑지 않아 교차 검증이 세 체계(점성술·사주·자미두수)로만 서 있습니다. 타로 탭에서 카드를 한 장이라도 뽑으면, 그 카드가 위의 어느 주제와 맞물리는지 이 자리에서 바로 대조해 드립니다.'
    ]));
  }
  return out;
}

/* ================= 오늘 하루 (입체적으로) ================= */
function today(a,s,z,tr,p){
  const out=[];
  const tz=(p&&OR.profile&&OR.profile.profilePoint)?OR.profile.profilePoint(p).tz:'Asia/Shanghai';
  const now=Date.now();
  const loc=OR.time.utcToLocal(now,tz);
  const at=(h,m)=>{const t=OR.time.localToUTC(loc.y,loc.m,loc.d,h,m||0,tz);return t.utc;};
  const cur=OR.astro.computeTransits(a,now);
  const moon=cur.moon;
  const mdeg=((moon.lon%360)+360)%360%30;
  const sunLon=OR.astro.bodyLon('Sun',OR.astro.makeTime(now));
  const phase=((moon.lon-sunLon)%360+360)%360;
  const illum=Math.round((1-Math.cos(phase*Math.PI/180))/2*100);
  const phaseName=phase<22.5?'삭(새 달)':phase<67.5?'초승달':phase<112.5?'상현달':phase<157.5?'차오르는 달':phase<202.5?'보름달':phase<247.5?'기우는 달':phase<292.5?'하현달':phase<337.5?'그믐달':'삭(새 달)';
  const phaseNote=phase<90?'달이 차오르는 중이라 시작하고 밀어붙이는 일에 힘이 붙습니다.':(phase<180?'보름을 향해 차오르니 감정도 일도 함께 커지고, 마무리가 시원합니다.':(phase<270?'기우는 중이라 정리하고 비우기에 알맞습니다. 새로 벌이기보다 매듭짓는 쪽이 잘 풀립니다.':'달이 해를 앞질러 새 달로 모이는 때입니다. 무리한 확장보다 정리와 휴식이 다음 달을 만듭니다.'));
  const natalMoon=a.planets[1];
  const dow=['일','월','화','수','목','금','토'][new Date(Date.UTC(loc.y,loc.m-1,loc.d)).getUTCDay()];
  const dateStr=`${loc.y}년 ${loc.m}월 ${loc.d}일 ${dow}요일`;
  /* 하루 스캔: 달이 별자리·하우스를 옮기는 시각 */
  const scan=[];
  for(let h=0;h<24;h++){const t=OR.astro.computeTransits(a,at(h,0));scan.push({h,sign:t.moon.sign,house:t.moon.house});}
  const changes=[];
  for(let i=1;i<scan.length;i++){
    if(scan[i].sign.n!==scan[i-1].sign.n)changes.push({h:i,type:'sign',from:scan[i-1],to:scan[i]});
    else if(scan[i].house!==scan[i-1].house)changes.push({h:i,type:'house',from:scan[i-1],to:scan[i]});
  }
  const slots=[[7,'아침'],[10,'오전'],[13,'낮'],[18,'저녁'],[21,'밤']].map(([h,n])=>({h,n,t:OR.astro.computeTransits(a,at(h,0))}));
  /* 같은 자리에 머무는 시간대는 하나로 묶어 반복을 없앤다 */
  const groups=[];
  slots.forEach(x=>{
    const key=x.t.moon.sign.n+'|'+x.t.moon.house;
    const last=groups[groups.length-1];
    if(last&&last.key===key)last.toH=x.h;
    else groups.push({key,fromH:x.h,toH:x.h,name:x.n,moon:x.t.moon});
  });
  const tsun=cur.sun.sign;
  const mtr=(cur.list||[]).filter(x=>x.t.id==='moon');
  const il=s.iljin,igod=OR.saju.tenGod(s.dp.stem,il.stem);
  const meEl=OD.STEMS[s.dp.stem].el;
  const ilEl=OD.STEMS[il.stem].el,ilBrEl=OD.BRANCHES[il.branch].el;
  const gen={목:'화',화:'토',토:'금',금:'수',수:'목'},ctl={목:'토',토:'수',수:'화',화:'금',금:'목'};
  let ilRel,ilAdvice;
  if(ilEl===meEl){ilRel='일간과 같은 기운';ilAdvice='같은 기운이 겹치는 날이라 자기 방식을 그대로 밀어도 통합니다. 대신 고집도 함께 세지니, 한 번만 더 들어 보세요.';}
  else if(gen[ilEl]===meEl){ilRel='일간을 낳아 주는(생) 기운';ilAdvice='오늘은 힘이 실리는 날입니다. 미뤄 둔 일을 밀어붙이면 평소보다 잘 됩니다.';}
  else if(gen[meEl]===ilEl){ilRel='일간이 꺼내 쓰는(설) 자리';ilAdvice='오늘은 힘이 밖으로 빠져나가는 날입니다. 말과 행동을 아끼고 회복에 쓰면 내일이 가벼워집니다.';}
  else if(ctl[ilEl]===meEl){ilRel='일간을 누르는(극) 기운';ilAdvice='오늘은 밖에서 오는 압박이 세지는 날입니다. 할 일을 줄이고 한 가지에 집중하세요.';}
  else {ilRel='일간이 다스리는(극) 자리';ilAdvice='오늘은 내가 판을 쥐는 날입니다. 정리와 결단, 미뤄 둔 정산에 좋습니다.';}
  const curD=curDaeun(s);
  const moodByHouse={1:'몸과 기분이 먼저 앞서니, 밖으로 나서는 일에 힘이 붙습니다.',2:'돈과 값어치가 눈에 들어오는 날 — 지출을 한 번만 더 확인하세요.',3:'말과 문서가 오가는 날 — 미뤄 둔 연락은 오늘이 좋습니다.',4:'집과 가족 쪽으로 마음이 쏠립니다. 안쪽을 정리하면 회복이 빠릅니다.',5:'표현하고 즐기고 싶은 날 — 창작이나 아이와의 시간이 잘 맞습니다.',6:'매일의 일과 몸이 신경 쓰입니다. 할 일을 하나 끝내면 마음이 가벼워집니다.',7:'사람 사이의 거리와 균형이 신경 쓰입니다. 먼저 말을 걸면 풀립니다.',8:'공유·돈·깊은 이야기가 오가는 날 — 감정을 서두르지 마세요.',9:'배움과 먼 곳이 당깁니다. 읽고 정리하는 일이 잘 풀립니다.',10:'일과 평판이 눈에 들어옵니다. 남에게 보이는 일을 하나 처리하세요.',11:'사람들 사이에서 에너지가 오갑니다. 약속을 만들면 의미 있는 만남이 붙습니다.',12:'혼자 비우고 싶은 날 — 쉬는 것이 게으름이 아니라 충전입니다.'};
  out.push(sec(`오늘의 달 — ${moon.sign.n} ${fmtDeg(mdeg)}`,'기분의 바탕',[
    `${dateStr}, 달은 ${moon.sign.n} ${fmtDeg(mdeg)}에 있고 출생 차트의 ${moon.house}하우스(${OD.HOUSES[moon.house-1].k})를 지납니다. ${MOON_EL_TONE[moon.sign.el]||''}`,
    `${phaseName} · 달의 밝기 ${illum}% — ${phaseNote}`,
    natalMoon.sign.n===moon.sign.n
      ?`태어난 날의 달과 같은 별자리(${moon.sign.n})를 지나는 날입니다. 익숙한 감정의 패턴이 그대로 반복되니, 잘 흘러가던 방식이 오늘도 잘 맞습니다.`
      :`태어난 날의 달은 ${natalMoon.sign.n}이었습니다. 오늘 달은 ${moon.sign.n}이라 평소와 감정의 결이 다릅니다 — ${moon.sign.gift} 쪽이 평소보다 더 세게 반응하고, 익숙한 감정 패턴이 오늘만큼은 낯설게 느껴질 수 있습니다.`,
    `오늘 태양은 ${tsun.n} ${fmtDeg(cur.sun.deg)} — 하루의 큰 방향은 ${tsun.key} 쪽입니다. 달이 ${moon.sign.el}의 결로 감정을 흔들고, 태양은 ${tsun.n}에서 방향을 잡으니, ${moon.sign.el===tsun.el?'두 힘이 같은 계열이라 감정과 판단이 따로 놀지 않는 하루입니다.':'감정의 결'+J(moon.sign.el,'과/와')+' 판단의 결이 달라, 마음이 먼저 움직여도 결정은 한 박자 뒤에 하는 편이 좋습니다.'}`,
    `달이 ${moon.sign.n}${J(moon.sign.n,'을/를')} 지나니 ${MODE_PACE[moon.sign.mode]||''}`
  ]));
  /* 달이 출생 행성과 가장 정확히 만나는 시각 (오브 1.2도 이내) */
  const hits=[];
  for(let h=0;h<24;h++){
    const t=OR.astro.computeTransits(a,at(h,0));
    (t.list||[]).forEach(x=>{
      if(x.t.id!=='moon')return;
      const key=x.n.name+'|'+x.type.id;
      const prev=hits.find(y=>y.key===key);
      if(!prev)hits.push({key,n:x.n,t:x.type,orb:x.orb,h});
      else if(x.orb<prev.orb){prev.orb=x.orb;prev.h=h;}
    });
  }
  const tight=hits.filter(x=>x.orb<=1.2).slice(0,3);
  const lonA=((slots[0].t.moon.lon%360)+360)%360%30, lonB=((slots[slots.length-1].t.moon.lon%360)+360)%360%30;
  const drift=Math.abs(lonB-lonA);
  const signMoves=changes.filter(c=>c.type==='sign');
  const pace=`하루 동안 달은 ${moon.sign.n} ${fmtDeg(lonA)}에서 ${fmtDeg(lonB)}까지 약 ${drift.toFixed(1)}도 움직입니다. ${signMoves.length?'중간에 별자리가 바뀌니 오후의 기분이 오전과 다를 수 있습니다.':'별자리를 바꾸지 않으니 감정의 결은 하루 종일 같은 방향에 머뭅니다.'}`;
  out.push(sec('하루의 흐름','아침 · 낮 · 저녁',[pace].concat(tight.map(x=>
    `${x.h}시 무렵 달과 출생 ${x.n.name}의 ${x.t.n}이 가장 정확해집니다(${fmtDeg(x.orb)}) — ${x.n.key} 쪽이 그 시간에 한 번 크게 반응합니다.`
  )),groups.map(g=>{
    const m=g.moon;
    const when=g.fromH===g.toH?`${g.name} ${g.fromH}시`:`${g.name} ${g.fromH}시~${g.toH}시`;
    return `${when} — 달 ${m.sign.n} ${m.house}하우스: ${moodByHouse[m.house]||OD.HOUSES[m.house-1].d+' 쪽이 감정의 중심입니다.'}`;
  }).concat(changes.slice(0,3).map(c=>c.type==='sign'
    ?`${c.h}시 무렵 달이 ${c.from.sign.n}에서 ${c.to.sign.n}로 옮겨갑니다. ${c.to.sign.gift} 쪽으로 기분의 결이 바뀌니, 성질이 다른 감정이 올라오는 것을 탓하지 마세요.`
    :`${c.h}시 무렵 달이 ${c.to.house}하우스로 들어갑니다 — ${OD.HOUSES[c.to.house-1].d} 쪽이 마음에 걸리기 시작하는 시간입니다.`))));
  out.push(sec('감정의 방아쇠 — 달이 만나는 각도','출생 차트와의 접점',[],(mtr.length?mtr.map(t=>
    `오늘 달 ${t.type.n} 출생 ${t.n.name}(${fmtDeg(t.orb)}) — ${PLANET_MEET[t.n.id]}${J(PLANET_MEET[t.n.id],'이/가')} 오늘의 방아쇠입니다. ${ASPECT_BODY[t.type.id]?ASPECT_BODY[t.type.id].split('. ')[0]+'.':ASPECT_SHORT[t.type.id]||''}`
  ):['오늘 달이 출생 행성과 2.5도 안에서 정확히 만나는 각도가 없습니다. 감정이 크게 튀기보다 평소의 결대로 흘러가는 하루입니다.','하루 중 기분이 흔들린다면 달의 각도보다 잠·식사·일정의 영향일 가능성이 큽니다. 컨디션을 먼저 챙기세요.'])));
  out.push(sec('일진 — 사주로 보는 오늘',`${OD.STEMS[il.stem].n}${OD.BRANCHES[il.branch].n}일 · ${igod}`, [
    `오늘 일진은 ${OD.STEMS[il.stem].n}${OD.BRANCHES[il.branch].n}일, 일간 ${OD.STEMS[s.dp.stem].n} 기준으로 ${igod}의 자리입니다. ${GOD_LINE[igod]||''}`,
    `일진의 기운(${ilEl}·${ilBrEl})은 ${ilRel}입니다. ${ilAdvice}`,
    curD?`이 날은 ${OD.STEMS[curD.stem].n}${OD.BRANCHES[curD.branch].n} 대운(${OR.saju.tenGod(s.dp.stem,curD.stem)}) 안의 하루입니다. 큰 흐름이 ${BUCKET_KO[GOD_BUCKET[OR.saju.tenGod(s.dp.stem,curD.stem)]]||'지금'} 쪽을 밀고 있으니, 오늘의 작은 선택도 그 방향에 맞추면 훨씬 덜 무겁습니다.`:''
  ]));
  if(z){
    const yr=z.yr;
    const pal=yr?z.palaces.find(x=>x.name===yr.palace):null;
    out.push(sec('유년과 대한이 오늘을 받치는 방식','자미두수',[
      yr?`올해 유년은 ${yr.stem}${yr.branch}년으로 ${yr.palace}궁에 닿습니다. ${GONG_MEAN[yr.palace]?GONG_MEAN[yr.palace]+J(GONG_MEAN[yr.palace],'이/가')+' 올해의 주제입니다.':''} ${pal&&pal.major.length?'그 궁의 주성은 '+pal.major.map(x=>x.name).join('·')+', 사화는 '+yr.mutagen.join('·')+'입니다.':''}`:'',
      z.dec?`대한은 ${z.dec.range[0]}~${z.dec.range[1]}세 ${z.dec.palace}궁 — 오늘 하루는 그 10년 안의 한 칸입니다.`:'',
      `자미두수에서 오늘은 따로 '일진'을 세우지 않습니다. 대신 유년의 궁과 대한의 자리를 읽고, 오늘의 일을 그 주제에 맞춰 배치하면 흐름을 타는 쪽이 됩니다.`
    ]));
  }
  const moodHouse=moon.house;
  const act=moodHouse===10||moodHouse===6?'오늘은 일 하나를 끝내는 데 쓰세요. 끝낸 일 하나가 기분을 가장 크게 바꿉니다.'
    :moodHouse===7||moodHouse===1?'오늘은 미뤄 둔 연락을 하나 하세요. 먼저 말을 거는 쪽이 관계의 균형을 잡습니다.'
    :moodHouse===4||moodHouse===12?'오늘은 사람을 덜 만나고 안쪽을 정리하세요. 집 안을 정리하는 일이 곧 충전입니다.'
    :moodHouse===2||moodHouse===8?'오늘은 돈과 서류를 한 번 정리하세요. 숫자를 확인하는 것만으로 불안이 줄어듭니다.'
    :moodHouse===3||moodHouse===9?'오늘은 읽고 쓰는 데 시간을 두세요. 메모 한 장이 다음 주를 가볍게 만듭니다.'
    :'오늘은 몸을 움직이세요. 걷거나 가볍게 뛰는 것이 머리를 비웁니다.';
  const avoid=moon.sign.el==='불'?'말이 앞서는 순간 — 보내기 전에 한 번만 읽어 보세요.'
    :moon.sign.el==='물'?'남의 기분을 대신 떠안는 것 — "그건 네 몫"이라고 말해도 괜찮습니다.'
    :moon.sign.el==='공기'?'생각만 하다 하루를 보내는 것 — 결정을 하나로 좁히세요.'
    :'몸을 방치하는 것 — 잠과 식사를 먼저 챙기세요.';
  out.push(sec('오늘 해볼 한 가지','구체적으로',[
    act,
    `피할 것 — ${avoid}`,
    picksNote()
  ]));
  return out;
}
function picksNote(){
  const picks=tarotPicks();
  return picks.length?'타로에서 뽑은 카드의 결도 오늘의 달과 함께 읽어 보세요 — 카드 해석은 타로 탭에 있고, 루나에게 물으면 네 체계로 다시 엮어 줍니다.':'카드를 한 장 뽑으면 오늘의 결에 한 겹이 더해집니다 — 탭에서 카드를 골라 보세요.';
}

const SD_REL={신강:'한 번 마음을 열면 오래 가지만, 먼저 손을 내미는 쪽이 되기까지 시간이 걸립니다.',신약:'상대의 태도에 마음이 크게 움직이므로, 편안한 사람 곁에서 관계가 깊어집니다.',중화:'상대에 맞춰 거리를 조절하는 감각이 좋아, 어떤 사람과도 무난하게 지냅니다.'};
function manyOf(s,key){const o=OD.EL_ORDER.slice().sort((a,b)=>s[key][b]-s[key][a]);return o[0];}
function fewOf(s,key){const o=OD.EL_ORDER.slice().sort((a,b)=>s[key][b]-s[key][a]);return o[o.length-1];}

OR.report.astroDeep=astroDeep;
OR.report.sajuDeep=sajuDeep;
OR.report.ziweiDeep=ziweiDeep;
OR.report.summary=summary;
OR.report.crossCheck=crossCheck;
OR.report.today=today;
OR.report.sajuYear=sajuYear;
OR.report.sajuToday=sajuToday;
})();
/* ===== 마음쉼터 종합관 · 화면 ===== */
(function(){
'use strict';
const OR=window.OR,OD=window.OD;
const $=s=>document.querySelector(s);
const esc=OR.util.esc;
const fmtDeg=OR.report.fmtDeg;
const state={tab:'all',p:null,inst:null,gate:true,astro:null,saju:null,ziwei:null,tr:null,
  tarot:{sp:1,picks:[],deck:[]},busy:false,tabInit:{}};

/* ---------- 프로필 ---------- */
function useProfile(p){state.p=p;state.tabInit={};compute();}
function compute(){
  const p=state.p||OR.profile.activeProfile();if(!p){state.p=null;state.inst=null;return;}
  state.p=p;
  const inst=OR.profile.profileInstant(p);state.inst=inst;
  const house=OR.LS.get(OR.KEYS.house,'placidus');
  try{state.astro=OR.astro.computeChart(inst,{house});}catch(e){state.astro=null;console.warn('[oracle] astro',e);}
  try{state.tr=state.astro?OR.astro.computeTransits(state.astro,Date.now()):null;}catch(e){state.tr=null;}
  try{state.saju=OR.saju.compute(inst,p.gender);}catch(e){state.saju=null;console.warn('[oracle] saju',e);}
  try{state.ziwei=OR.ziwei.compute(inst,p.gender,p.name);}catch(e){state.ziwei=null;console.warn('[oracle] ziwei',e);}
  $('#orProfBtn').textContent=p.name||'프로필';
  renderAll();
}

/* ---------- 프로필 선택 게이트 ----------
   상담실을 열면 저장된 생년월일로 바로 풀지 않고, 먼저 상담할 사람을 고르게 한다.
   고르기 전에는 종합·점성술·사주·자미두수를 계산해 보여 주지 않고, 타로와 설정만 연다. */
function gateOpen(){return !!state.gate;}
function showPick(){state.gate=true;paintPanels();renderPick();}
/* 지금 탭에 맞춰 패널·대화바를 켜고 끈다. 설정 탭에서는 하단 대화 입력바를 숨긴다. */
function paintPanels(){
  const t=state.tab,gate=!!state.gate;
  TABS.forEach(k=>{
    const el=$('#p'+k.charAt(0).toUpperCase()+k.slice(1));
    if(el)el.classList.toggle('on',k===t&&!(gate&&k==='all'));
  });
  const pick=$('#pPick');
  if(pick)pick.classList.toggle('on',gate&&t==='all');
  const sh=$('#shLuna');
  if(sh)sh.classList.toggle('setmode',t==='set');
  /* 프로필을 고르기 전에는 입력칸이 무엇을 적을 곳인지 바로 알려 준다 */
  const inp=$('#orIn');
  if(inp)inp.setAttribute('data-placeholder',gate&&t==='all'?'생년월일을 적어 주세요 (예: 1990.1.1 12:00, 여)':'루나에게 물어보세요');
}
function renderPick(){
  const box=$('#orPickList');if(!box)return;
  const list=OR.profile.loadProfiles();
  const act=OR.profile.activeProfile();
  box.innerHTML=list.map(x=>`<button class="pcard${act&&x.id===act.id?' recent':''}" type="button" data-pick="${x.id}">
      <span class="pav" aria-hidden="true">${esc((x.name||'?').trim().slice(0,1)||'?')}</span>
      <span class="pnm">${esc(x.name||'이름 없음')}</span>
      <span class="pdt">${profDate(x)}</span>
      <span class="pge">${profTime(x)}</span>
    </button>`).join('')
    +(list.length<(OR.profile.MAX_PROFILES||3)?`<button class="pcard add" type="button" id="orPickAdd"><span class="plus" aria-hidden="true">+</span><span class="pnm">프로필 추가</span><span class="pdt">${list.length}/${OR.profile.MAX_PROFILES||3}</span></button>`:'');
  box.querySelectorAll('[data-pick]').forEach(b=>b.addEventListener('click',()=>choose(b.dataset.pick)));
  /* 카드 자리의 '+'도 설정의 '+ 프로필 추가'와 같은 일을 한다: 설정 탭으로 가서 새 카드를 만들고 폼까지 내려 준다 */
  const add=$('#orPickAdd');
  if(add)add.addEventListener('click',()=>{setTab('set');addProfile();});
}
/* 카드를 골랐을 때: 그 프로필로 네 체계를 계산해 종합 탭을 연다 */
function choose(id,silent){
  OR.profile.setActive(id);
  state.gate=false;
  state.p=OR.profile.activeProfile();
  compute();
  setTab('all');
  if(!silent&&OR.chat&&OR.chat.picked)OR.chat.picked(state.p);
}

/* ---------- 탭 ---------- */
/* 탭 순서: 종합이 맨 앞이고, 상담실을 처음 열면 종합 리포트가 먼저 보인다 */
const TABS=['all','tarot','astro','saju','ziwei','set'];
function setTab(t,scroll){
  if(TABS.indexOf(t)<0)t='all';
  /* 프로필을 고르기 전에는 종합·점성술·사주·자미두수를 열지 않고 프로필 선택 화면으로 돌아간다 */
  if(state.gate&&(t==='all'||t==='astro'||t==='saju'||t==='ziwei'))t='all';
  state.tab=t;
  document.querySelectorAll('#orTabs .ltab').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.tab===t)));
  paintPanels();
  /* 설정 탭으로 옮기면 대화 입력칸에 남은 포커스를 풀어 키보드를 내린다 */
  if(t==='set'){const i=$('#orIn');if(i&&document.activeElement===i)i.blur();}
  const b=$('#orBody');if(b&&scroll!==false)b.scrollTop=0;
  OR.LS.set(OR.KEYS.lastTab,t);
  /* 탭을 열 때마다 지금 프로필로 다시 그린다 (설정 저장 뒤 옛 화면이 남지 않게) */
  renderTab(t);
}
function renderTab(t){
  if(t==='set'){fillSettings();return;}
  if(t==='tarot'){renderTarot();return;}
  if(state.gate){if(t==='all')renderPick();return;}
  if(!state.p)return;
  if(t==='astro')renderAstro();
  else if(t==='saju')renderSaju();
  else if(t==='ziwei')renderZiwei();
  else if(t==='all')renderSummary();
}

/* ---------- 공통 ---------- */
function rows(list){
  return list.map(g=>`<div style="margin-bottom:12px"><div class="eyebrow" style="margin-bottom:4px">${esc(g.h)}</div>${g.p.map(x=>`<p style="margin:0 0 6px">${esc(x)}</p>`).join('')}</div>`).join('');
}
function bars(obj,colors){
  const max=Math.max.apply(null,Object.keys(obj).map(k=>obj[k]).concat([1]));
  return Object.keys(obj).map(k=>`<div class="barrow"><span>${esc(k)}</span><span class="bar"><i style="width:${Math.round(obj[k]/max*100)}%;background:${colors[k]||'var(--gold)'}"></i></span><span style="text-align:right;color:var(--muted)">${obj[k]}</span></div>`).join('');
}
/* 자세히 풀어 쓴 해설: {h,s,p[],l[]} 목록을 제목·문단·목록으로 그린다 */
function deep(list){
  if(!list||!list.length)return '';
  return list.map(g=>`<h4>${esc(g.h)}${g.s?` <small>${esc(g.s)}</small>`:''}</h4>`
    +(g.p||[]).filter(Boolean).map(x=>`<p>${esc(x)}</p>`).join('')
    +((g.l||[]).length?`<ul>${g.l.filter(Boolean).map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'')).join('');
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
  $('#orAstroDeep').innerHTML=deep(OR.report.astroDeep(c,tr));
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
  /* 올해·오늘은 한 문장이 아니라 원국·이번 달과의 관계까지 붙여 길게 푼다 */
  const yrSec=(OR.report.sajuYear?OR.report.sajuYear(s):[]).concat(OR.report.sajuToday?OR.report.sajuToday(s):[]);
  $('#orSeun').innerHTML=yrSec.length?deep(yrSec)
    :`<p style="margin:0 0 4px">올해 ${s.seunYear}년 <b>${se.n}${sb.n}</b>년 · ${OR.saju.tenGod(s.dp.stem,s.seun.stem)}</p><p style="margin:0">오늘 일진 <b>${OD.STEMS[s.iljin.stem].n}${OD.BRANCHES[s.iljin.branch].n}</b>일</p>`;
  $('#orSajuText').innerHTML=rows(OR.report.saju(s));
  $('#orSajuDeep').innerHTML=deep(OR.report.sajuDeep(s));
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
  $('#orZwDeep').innerHTML=deep(OR.report.ziweiDeep(z));
}

/* ---------- 종합 ---------- */
/* 종합 탭은 '네 체계를 엮은 결론'만 둔다. 체계별 원리·지표·긴 풀어쓰기는 각 탭의 몫이다. */
function renderSummary(){
  const a=state.astro,s=state.saju,z=state.ziwei,tr=state.tr,p=state.p;
  if(!a||!s)return;
  const sub=$('#orAllSub');if(sub)sub.textContent=OR.profile.profileLabel(p);
  const set=(sel,html)=>{const el=$(sel);if(el)el.innerHTML=html;};
  /* 4체계를 하나로 엮은 종합 리포트 */
  const R=OR.report.summary(a,s,z,tr,p);
  set('#orSumHead',`<div class="rhead">${R.chips.map(c=>`<span>${esc(c)}</span>`).join('')}</div>`
    +`<p class="rline">${esc(R.line)}</p>`+R.head.map(x=>`<p>${esc(x)}</p>`).join(''));
  set('#orRepWho',deep(R.who));
  set('#orRepWork',deep(R.work));
  set('#orRepLove',deep(R.love));
  set('#orRepNow',deep(R.now));
  /* 교차 검증과 오늘 하루는 계산 근거를 그대로 붙여 보여 준다 */
  if(OR.report.crossCheck)set('#orCross',deep(OR.report.crossCheck(a,s,z,tr,p)));
  if(OR.report.today)set('#orToday',deep(OR.report.today(a,s,z,tr,p)));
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
let formCity=null,draftP=null;
/* 저장된 프로필이 아직 없으면(새 기기) 빈 입력폼을 예시 값으로 보여 준다. 이 상태에서는 프로필을 만들지 않고,
   '이 프로필 저장'을 눌렀을 때 처음 만든다. */
function formProfile(){
  if(state.p)return state.p;
  if(!draftP)draftP=OR.profile.newProfile('');
  return draftP;
}
/* 카드에 들어가는 짧은 표기: 1990.01.01 / 12:00 / 시간 모름 */
function profDate(p){
  return `${p.y}.${String(p.m).padStart(2,'0')}.${String(p.d).padStart(2,'0')}`;
}
function profTime(p){
  return (p.unknown?'시간 모름':String(p.hh).padStart(2,'0')+':'+String(p.mm).padStart(2,'0'))+' · '+(p.gender==='male'?'남':'여');
}
function renderProfiles(){
  const p=formProfile();
  const list=OR.profile.loadProfiles();
  const max=OR.profile.MAX_PROFILES||3;
  const cards=list.map(x=>`<button class="pcard${x.id===p.id?' on':''}" type="button" data-pid="${x.id}" aria-pressed="${x.id===p.id}">
      ${list.length>1?`<span class="pdel" data-del="${x.id}" role="button" tabindex="0" aria-label="${esc(x.name||'프로필')} 삭제">×</span>`:''}
      <span class="pav" aria-hidden="true">${esc((x.name||'?').trim().slice(0,1)||'?')}</span>
      <span class="pnm">${esc(x.name||'이름 없음')}</span>
      <span class="pdt">${profDate(x)}</span>
      <span class="pge">${profTime(x)}</span>
    </button>`).join('')
    +(list.length<max?`<button class="pcard add" type="button" id="orProfAdd"><span class="plus" aria-hidden="true">+</span><span class="pnm">프로필 추가</span><span class="pdt">${list.length}/${max}</span></button>`:'');
  const box=$('#orProfList');
  box.innerHTML=cards;
  box.querySelectorAll('[data-pid]').forEach(b=>b.addEventListener('click',e=>{
    if(e.target.closest('[data-del]'))return;
    const id=b.dataset.pid;
    if(state.p&&state.p.id===id)return;
    OR.profile.setActive(id);useProfile(OR.profile.activeProfile());fillSettings();
  }));
  box.querySelectorAll('[data-del]').forEach(b=>b.addEventListener('click',e=>{
    e.stopPropagation();e.preventDefault();
    const id=b.dataset.del,ps=OR.profile.loadProfiles().filter(x=>x.id!==id);
    if(!ps.length)return;
    OR.profile.saveProfiles(ps);
    if(!ps.find(x=>x.id===OR.LS.get(OR.KEYS.active)))OR.profile.setActive(ps[0].id);
    $('#orProfSaved').classList.remove('on');
    useProfile(OR.profile.activeProfile());fillSettings();
  }));
  box.querySelectorAll('[data-del]').forEach(b=>b.addEventListener('keydown',e=>{
    if(e.key==='Enter'||e.key===' '){e.preventDefault();b.click();}
  }));
  const add=$('#orProfAdd');
  if(add&&!add.disabled)add.addEventListener('click',addProfile);
  const err=$('#orProfErr');
  if(err&&list.length>=max)err.textContent='';
  const hint=$('#orProfHint');
  if(hint)hint.textContent=list.length>=max
    ?`프로필 ${max}명을 모두 채웠어요. 다른 사람으로 바꾸려면 카드의 ×로 지우고 새로 만들어 주세요. 카드를 누르면 그 사람의 차트로 바뀝니다.`
    :(list.length?`카드를 누르면 그 사람의 차트로 바뀝니다. 수정한 뒤 '이 프로필 저장'을 누르면 그 카드에 저장돼요. (최대 ${max}명)`
      :`저장된 프로필이 없어요. 아래에 이름과 생년월일을 넣고 '이 프로필 저장'을 누르면 이 기기에만 저장됩니다. (최대 ${max}명)`);
  const nb=$('#orNewProf');
  if(nb){nb.disabled=list.length>=max;nb.title=list.length>=max?'프로필은 최대 3명까지 저장할 수 있어요':'';}
}
function addProfile(){
  const ps=OR.profile.loadProfiles();
  const max=OR.profile.MAX_PROFILES||3;
  const err=$('#orProfErr');
  if(ps.length>=max){if(err)err.textContent='프로필은 최대 '+max+'명까지 저장할 수 있어요. 하나를 지우고 새로 만들어 주세요.';return;}
  if(err)err.textContent='';
  const p=OR.profile.newProfile('프로필 '+(ps.length+1));
  draftP=null;
  ps.push(p);OR.profile.saveProfiles(ps);OR.profile.setActive(p.id);
  useProfile(p);fillSettings();
  /* 새 카드를 만들었으니 바로 이름·생년월일 입력폼이 화면에 보이도록 스크롤한다 */
  scrollToForm();
}
/* '+ 프로필 추가' 뒤에는 폼이 화면 밖에 있어 찾아 내려가야 했다. 폼이 렌더된 직후 입력 영역으로 부드럽게 내린다. */
function scrollToForm(){
  const body=$('#orBody'),name=$('#orName');
  if(!body||!name)return;
  const target=name.closest('.setrow')||name;
  const go=()=>{
    const b=body.getBoundingClientRect(),r=target.getBoundingClientRect();
    const top=Math.max(0,body.scrollTop+(r.top-b.top)-12);
    try{body.scrollTo({top,behavior:'smooth'});}catch(e){body.scrollTop=top;}
  };
  requestAnimationFrame(()=>{go();setTimeout(go,280);setTimeout(go,620);});
}
function fillSettings(){
  const p=formProfile();
  const list=OR.profile.loadProfiles();
  renderProfiles();
  const pt=OR.profile.profilePoint(p);
  formCity={n:p.manual?'직접 입력':p.city.n,lat:pt.lat,lon:pt.lon,tz:pt.tz};
  $('#orName').textContent=p.name||'';
  $('#orDate').value=`${p.y}-${String(p.m).padStart(2,'0')}-${String(p.d).padStart(2,'0')}`;
  $('#orTime').value=p.unknown?'12:00':`${String(p.hh).padStart(2,'0')}:${String(p.mm).padStart(2,'0')}`;
  $('#orTime').disabled=!!p.unknown;
  $('#orNoTime').textContent=p.unknown?'시간 모름 ✓':'시간 모름';
  $('#orNoTime').classList.toggle('gold',!!p.unknown);
  $('#orNoTime').setAttribute('aria-pressed',p.unknown?'true':'false');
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
  $('#orKeyBox').textContent=key?'키 저장됨 · '+(OR.chat&&OR.chat.keyText?OR.chat.keyText(key):key.slice(0,4)+'····'+key.slice(-4)):'저장된 키 없음';
  $('#orKeyBox').classList.toggle('ok',!!key);
  /* 모델 목록과 기본값은 검증된 모듈(zh-reader.js)과 같은 목록을 쓴다 */
  const models=(OR.chat&&OR.chat.models)||[{id:'gemini-3.5-flash-lite',label:'gemini-3.5-flash-lite'}];
  const sel=$('#orModel');
  if(sel){
    const want=(OR.chat&&OR.chat.currentModel)?OR.chat.currentModel():models[0].id;
    sel.innerHTML=models.map(m=>`<option value="${m.id}">${m.label}</option>`).join('');
    sel.value=models.some(m=>m.id===want)?want:models[0].id;
  }
  const house=OR.LS.get(OR.KEYS.house,'placidus');
  $('#orHouse').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.h===house));
  dateNote();
}
/* 입력한 생년월일·시간을 글자로 한 번 더 보여준다 (iOS 날짜·시간 입력이 작게 보일 때 대조용) */
/* '시간 모름' 상태를 화면·입력칸에 함께 반영한다. unknown=true 일 때만 시간 입력을 잠근다. */
function setNoTime(on){
  const b=$('#orNoTime');if(!b)return;
  b.classList.toggle('gold',!!on);
  b.textContent=on?'시간 모름 ✓':'시간 모름';
  b.setAttribute('aria-pressed',on?'true':'false');
  const t=$('#orTime');
  if(t)t.disabled=!!on;
  dateNote();
}
function dateNote(){
  const el=$('#orDateNote');if(!el)return;
  const dv=$('#orDate').value;
  if(!dv){el.textContent='';return;}
  const [y,m,d]=dv.split('-').map(Number);
  if(!y||!m||!d){el.textContent='';return;}
  const dow=['일','월','화','수','목','금','토'][new Date(Date.UTC(y,m-1,d)).getUTCDay()];
  let t='';
  if($('#orNoTime').classList.contains('gold'))t='출생 시간 모름 — 정오를 기준으로 계산합니다';
  else{
    const tv=$('#orTime').value;
    if(tv){const [hh,mm]=tv.split(':').map(Number);t=`${hh<12?'오전':'오후'} ${hh%12===0?12:hh%12}:${String(mm).padStart(2,'0')}`;}
  }
  el.textContent=`${y}년 ${m}월 ${d}일 (${dow})`+(t?' · '+t:'');
}
function readForm(){
  const p=JSON.parse(JSON.stringify(formProfile()));
  p.name=($('#orName').textContent||'').trim()||'나';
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
  state.gate=false;
  draftP=null;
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
    const p=Object.assign({},formProfile(),{manual:false,city:{n:c.n,lat:c.lat,lon:c.lon,tz:c.tz}});
    if(state.p)state.p=p;else draftP=p;
    compute();
    $('#orCityMeta').textContent=`${c.lat.toFixed(3)}, ${c.lon.toFixed(3)} · ${c.tz}`;
  }));
}

/* ---------- 채팅으로 받은 생년월일 → 프로필 ----------
   "1990년 1월 1일 12:00, 여자, 이름은 하윤" 같은 문장에서 날짜·시간·성별·이름을
   읽어 프로필을 만들고 저장한 뒤 그 사람으로 네 체계를 연다. 못 읽으면 어떻게 적으면 되는지 알려 준다. */
const PERIOD={오전:'am',아침:'am',새벽:'am',오후:'pm',점심:'pm',저녁:'pm',밤:'pm',낮:'pm',정오:'noon',자정:'mid'};
function parseDate(s){
  let y=0,m=0,d=0,g;
  g=s.match(/(1[89]\d{2}|20\d{2})\s*[년.\-\/]\s*(\d{1,2})\s*[월.\-\/]\s*(\d{1,2})\s*일?/);
  if(g){y=+g[1];m=+g[2];d=+g[3];}
  else{
    g=s.match(/(?:^|[^\d])(\d{2})\s*[.\-\/]\s*(\d{1,2})\s*[.\-\/]\s*(\d{1,2})(?:[^\d]|$)/);
    if(g){const yy=+g[1];y=yy>30?1900+yy:2000+yy;m=+g[2];d=+g[3];}
    else{
      const md=s.match(/(?:^|[^\d])(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
      if(md){m=+md[1];d=+md[2];}
      const ys=s.match(/(1[89]\d{2}|20\d{2}|\d{2})\s*년\s*(?:생|출생)?/);
      if(ys){const v=+ys[1];y=v<100?(v>30?1900+v:2000+v):v;}
    }
  }
  if(y>=1900&&y<=2100&&m>=1&&m<=12&&d>=1&&d<=31){
    const t=new Date(Date.UTC(y,m-1,d));
    if(t.getUTCMonth()===m-1&&t.getUTCDate()===d)return {y,m,d};
  }
  return null;
}
function parseTime(s){
  let g=s.match(/(오전|오후|아침|점심|저녁|밤|낮|새벽|자정|정오)\s*(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분)?/);
  if(g){
    let h=+g[2];const mm=g[3]?+g[3]:(/시\s*반/.test(s)?30:0),p=PERIOD[g[1]];
    if(p==='noon')h=12;else if(p==='mid')h=0;
    else if(p==='pm'&&h<12)h+=12;else if(p==='am'&&h===12)h=0;
    if(h>=0&&h<=23&&mm<=59)return {hh:h,mm};
  }
  g=s.match(/(?:^|[^\d])(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분|\s*반)?/);
  if(g){
    const h=+g[1];let mm=g[2]?+g[2]:(/시\s*반/.test(s)?30:0);
    if(h>=0&&h<=23&&mm<=59)return {hh:h,mm};
  }
  g=s.match(/(?:^|[^\d])(\d{1,2}):(\d{2})(?:[^\d]|$)/);
  if(g){const h=+g[1],mm=+g[2];if(h<=23&&mm<=59)return {hh:h,mm};}
  if(/(시간|시각|몇\s*시)[^,.\n]{0,10}(모름|모르|몰라|모릅|unknown|기억\s*안)/.test(s))return {unknown:true};
  return null;
}
function parseGender(s){
  if(/(여자|여성|여아|female)/i.test(s))return 'female';
  if(/(남자|남성|남아|male)/i.test(s))return 'male';
  const g=s.match(/(?:^|[\s,·\/])(여|남)(?=[\s,·\/]|$)/);
  return g?(g[1]==='여'?'female':'male'):'';
}
const NAME_DENY=['여자','남자','여성','남성','생일','생년','상담','이름','프로필','사람','시간','모름'];
function parseName(s){
  let g=s.match(/이름(?:은|는|이|가)?\s*[:：]?\s*([가-힣A-Za-z][가-힣A-Za-z\s]{0,11})/);
  let v=g?g[1].trim().replace(/\s*(입니다|이에요|예요|이요|이라고\s*해요|라고\s*해요|라고|임)$/,'').trim().replace(/(님|씨)$/,'').trim():'';
  if(v&&NAME_DENY.indexOf(v)<0)return v;
  g=s.match(/(?:저는|나는|전|난)\s*([가-힣]{2,5})(?=이에요|입니다|이라고|라고|예요|이요|임|[\s,]|$)/);
  if(g&&NAME_DENY.indexOf(g[1])<0)return g[1];
  g=s.match(/(?:^|[\s,])([가-힣]{2,4})(?:입니다|이에요|예요|이라고\s*해요|라고\s*해요|라고\s*해)/);
  if(g&&NAME_DENY.indexOf(g[1])<0)return g[1];
  return '';
}
function parseCity(s,fallback){
  const list=(OD.CITIES||[]).slice().sort((a,b)=>b.n.length-a.n.length);
  const hit=list.find(c=>s.indexOf(c.n)>=0);
  return hit?{n:hit.n,lat:hit.lat,lon:hit.lon,tz:hit.tz}:fallback;
}
function gateRead(text){
  const s=String(text||'').trim();
  const dt=parseDate(s);
  if(!dt){
    return {ok:false,text:'생년월일을 찾지 못했어요. “1990년 1월 1일 12:00, 여자”처럼 연도까지 적어 주시면 그 자리에서 프로필을 만들어 저장하고 바로 풀이를 열어 드립니다. 이름은 “이름은 하윤”처럼 덧붙이시면 됩니다.'};
  }
  const tm=parseTime(s);
  const unknown=!tm||tm.unknown===true;
  const hh=unknown?12:tm.hh,mm=unknown?0:tm.mm;
  const g=parseGender(s);
  const ps=OR.profile.loadProfiles();
  const max=OR.profile.MAX_PROFILES||3;
  const same=ps.find(x=>x.y===dt.y&&x.m===dt.m&&x.d===dt.d&&(unknown?!!x.unknown:(!x.unknown&&x.hh===hh&&x.mm===mm)));
  if(same){
    choose(same.id,true);
    return {ok:true,text:`같은 생년월일의 카드가 이미 있어 그 프로필로 열었습니다 — ${same.name||'프로필'} · ${profDate(same)} ${profTime(same)}.`};
  }
  if(ps.length>=max){
    return {ok:false,text:`프로필이 이미 ${max}명이라 새로 저장하지 못했어요. 설정 탭에서 쓰지 않는 카드를 ×로 지운 뒤 다시 알려 주시거나, 위 카드 중 하나를 눌러 주세요.`};
  }
  const act=OR.profile.activeProfile();
  const ap=act?OR.profile.profilePoint(act):OR.profile.DEFAULT_CITY;
  const city=parseCity(s,{n:act?(act.manual?'직접 입력':act.city.n):OR.profile.DEFAULT_CITY.n,lat:ap.lat,lon:ap.lon,tz:ap.tz});
  const name=parseName(s);
  const p=OR.profile.newProfile(name||('프로필 '+(ps.length+1)));
  Object.assign(p,{y:dt.y,m:dt.m,d:dt.d,hh,mm,unknown,gender:g||'female',
    city:{n:city.n,lat:city.lat,lon:city.lon,tz:city.tz},manual:false,lat:city.lat,lon:city.lon,tz:city.tz});
  ps.push(p);OR.profile.saveProfiles(ps);OR.profile.setActive(p.id);
  choose(p.id,true);
  const notes=[];
  if(unknown)notes.push('출생 시간을 몰라 정오를 기준으로 계산했습니다. 설정에서 시간을 넣으면 상승궁·시주·하우스가 정확해집니다.');
  if(!g)notes.push('성별을 따로 말하지 않으셔서 여성으로 두었습니다. 다르면 설정에서 바꿀 수 있어요.');
  if(!name)notes.push('이름은 임시로 “'+p.name+'”으로 두었습니다. 설정에서 바꿀 수 있어요.');
  return {ok:true,text:`프로필을 만들어 저장했어요 — ${p.name} · ${profDate(p)} ${profTime(p)} · ${city.n}. 이 생년월일로 종합·점성술·사주·자미두수 네 문을 열었습니다. 아래 종합 리포트부터 천천히 보시고, 궁금한 것은 이 창에 바로 물어보세요.`,notes};
}

/* ---------- 초기화 ---------- */
function bind(){
  $('#orTabs').addEventListener('click',e=>{const b=e.target.closest('.ltab');if(b)setTab(b.dataset.tab);});
  $('#orProfBtn').addEventListener('click',()=>setTab('set'));
  /* 프로필 선택 화면의 두 가지 길: 설정에서 직접 추가 / 저장된 카드 다시 읽기 */
  const pickSet=$('#orPickSet');if(pickSet)pickSet.addEventListener('click',()=>setTab('set'));
  const pickAgain=$('#orPickReload');if(pickAgain)pickAgain.addEventListener('click',()=>renderPick());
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
  $('#orDate').addEventListener('input',dateNote);
  $('#orTime').addEventListener('input',dateNote);
  $('#orTime').addEventListener('change',dateNote);
  $('#orNoTime').addEventListener('click',()=>{
    const next=!$('#orNoTime').classList.contains('gold');
    setNoTime(next);
  });
  /* 날짜·시간 칸은 입력 자체가 내용 높이만 차지하므로, 테두리 상자(.dwrap)를 눌러도 입력이 열리게 한다 */
  document.querySelectorAll('#shLuna .dwrap').forEach(w=>{
    w.addEventListener('click',e=>{
      const i=w.querySelector('input');if(!i||i.disabled||e.target===i)return;
      try{if(i.showPicker)i.showPicker();else i.focus();}catch(_){try{i.focus();}catch(__){}}
    });
  });
  $('#orGender').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;$('#orGender').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));});
  $('#orHouse').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
    OR.LS.set(OR.KEYS.house,b.dataset.h);$('#orHouse').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));compute();});
  $('#orManual').addEventListener('change',()=>{$('#orManualBox').hidden=!$('#orManual').checked;});
  $('#orSaveProf').addEventListener('click',saveProfile);
  $('#orNewProf').addEventListener('click',addProfile);
  const city=$('#orCity');
  city.addEventListener('input',()=>citySearch(city.textContent||''));
  city.addEventListener('focus',()=>{if(city.textContent)citySearch(city.textContent);});
  document.addEventListener('click',e=>{if(!e.target.closest('.citybox'))$('#orCityList').classList.remove('on');});
  $('#orModel').addEventListener('change',e=>OR.LS.set(OR.KEYS.model,e.target.value));
  $('#orKeyEdit').addEventListener('click',()=>{$('#orKeyForm').hidden=false;$('#orKey').focus();});
  $('#orKeyCancel').addEventListener('click',()=>{$('#orKeyForm').hidden=true;$('#orKeyErr').textContent='';});
  $('#orKeySave').addEventListener('click',async()=>{
    const v=($('#orKey').value||'');const err=$('#orKeyErr');
    err.classList.remove('ok');err.textContent='';
    const prob=OR.chat.keyProblem(v);
    if(prob==='empty'){err.textContent='키를 입력해 주세요.';return;}
    if(prob==='space'){err.textContent='키 가운데에 공백이나 보이지 않는 문자가 섞여 있습니다. 다시 복사해 주세요.';return;}
    if(prob==='short'){err.textContent='키가 너무 짧습니다. AIza… 또는 AQ.…로 시작하는 키를 붙여 넣어 주세요.';return;}
    /* 모양이 맞으면 먼저 저장한다. 모델·키 문제로 저장 자체를 막지 않는다(검증된 모듈과 같은 방식). */
    const key=OR.chat.cleanKey(v);
    OR.LS.set(OR.KEYS.key,key);
    $('#orKey').value='';
    const btn=$('#orKeySave');btn.disabled=true;err.textContent='키를 확인하는 중…';
    let note='';
    try{
      const res=await OR.chat.testKey(key,OR.chat.currentModel());
      OR.LS.set(OR.KEYS.model,res.model);
      $('#orModel').value=res.model;
      err.classList.add('ok');
      err.textContent='키를 저장했고 연결됐어요 — '+res.model+' 로 답합니다.';
      $('#orKeyForm').hidden=true;
    }catch(e){
      if(e&&e.code==='bad_key'){
        /* 키가 거부되어도 지우지 않는다. 형식이 맞으면 저장해 두고 무료 모델로 답한다. */
        err.textContent='키는 저장했습니다. 다만 Google이 이 키를 받아 주지 않았어요 — '+OR.chat.errText(e)+'. 설정에서 키를 다시 확인해 주세요.';
      }else{
        err.classList.add('ok');
        err.textContent='키를 저장했어요. 지금 연결 확인은 실패했지만('+OR.chat.errText(e)+') 상담할 때 다시 시도합니다.';
      }
    }
    btn.disabled=false;fillSettings();
  });
  $('#orKeyDel').addEventListener('click',()=>{OR.LS.del(OR.KEYS.key);$('#orKey').value='';$('#orKeyForm').hidden=true;$('#orKeyErr').textContent='';$('#orKeyErr').classList.remove('ok');fillSettings();});
  /* 탭 기억: 페이지를 새로 열면 위 boot()에서 종합으로 맞춘다. 여기서는 마지막 탭을 되살리지 않는다. */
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
  state.inst=state.p?OR.profile.profileInstant(state.p):null;
  const pb=$('#orProfBtn');if(pb)pb.textContent=state.p?(state.p.name||'프로필'):'프로필 없음';
  bind();
  renderTarot();
  /* 상담실을 처음 열면 프로필 선택 화면이 먼저 보인다 (저장된 생년월일로 미리 풀지 않는다) */
  state.gate=true;
  setTab('all',false);
  if(window.innerWidth<820||window.innerHeight<600){const c=$('#orChat');c.classList.add('collapsed');$('#orChatToggle').textContent='펼치기';}
}
window.Oracle={
  open(){
    boot();
    /* 열 때마다 상담할 사람을 먼저 고르게 한다 */
    state.gate=true;
    setTab('all',false);
    if(window.msOpenSheet)window.msOpenSheet('shLuna');
    setTimeout(()=>{if(OR.chat)OR.chat.greet();},260);
  },
  refresh(){boot();if(!state.gate)compute();},
  choose,gateOpen,gateRead,state};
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
  /* 프로필을 고르기 전에는 저장된 생년월일의 차트를 프롬프트에 넣지 않는다 */
  const gated=!!(window.Oracle&&window.Oracle.gateOpen&&window.Oracle.gateOpen());
  const p=gated?null:st.p;
  const a=gated?null:st.astro,s=gated?null:st.saju,z=gated?null:st.ziwei,tr=gated?null:st.tr;
  const L=[];
  if(gated)L.push('[프로필] 아직 상담할 사람을 고르지 않았습니다. 저장된 생년월일을 먼저 말하지 말고, 상담 원하시는 분의 생년월일을 알려 달라고 물어보세요.');
  if(p)L.push(`[프로필] ${p.name||''} · ${p.y}-${p.m}-${p.d} ${p.unknown?'시간 모름(정오 기준)':String(p.hh).padStart(2,'0')+':'+String(p.mm).padStart(2,'0')} · ${p.manual?'직접 좌표':p.city.n} (${(p.manual?p.lat:p.city.lat).toFixed(2)}, ${(p.manual?p.lon:p.city.lon).toFixed(2)}) · ${p.gender==='male'?'남':'여'}`);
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

/* ---------- 모델 호출 ----------
   검증된 모듈(ml-repo/public/js/zh-reader.js)과 같은 규칙을 쓴다.
   · 키는 x-goog-api-key 헤더로 보낸다(쿼리 아님). AIza… 와 AQ.… 둘 다 이 방식이다.
   · 기본 모델은 실제로 살아 있는 gemini-3.5-flash-lite. 2.5-flash는 Google이 종료해 404가 난다.
   · 모델이 없거나 이름이 바뀌었으면(404) 다음 후보 모델로 넘어가고, 스트리밍이 막히면
     비스트리밍 generateContent로 한 번 더 시도한다(검증된 모듈이 쓰는 방식).
   · 오류는 키/모델/사용량/네트워크로 나눠 우리말로 알려 준다. */
const GEMINI_API='https://generativelanguage.googleapis.com/v1beta/models/';
const GEMINI_MODELS=[
  {id:'gemini-3.5-flash-lite',label:'gemini-3.5-flash-lite (기본 · 빠름)'},
  {id:'gemini-3.8-flash',label:'gemini-3.8-flash (더 깊은 해석)'},
  {id:'gemini-2.5-flash-lite',label:'gemini-2.5-flash-lite (가볍게)'}
];
function cleanKey(k){return String(k==null?'':k).trim();}
/* 키 모양 검사 — 검증된 모듈과 같은 규칙. 막는 것은 비어 있음·가운데 공백·너무 짧음뿐. */
function keyProblem(k){
  const v=cleanKey(k);
  if(!v)return 'empty';
  if(/\s/.test(v)||/[\u200B-\u200D\uFEFF]/.test(v))return 'space';
  if(v.length<8)return 'short';
  return '';
}
function keyText(k){return cleanKey(k).slice(0,4)+'····'+cleanKey(k).slice(-4);}
function geminiModel(){const m=cleanKey(OR.LS.get(OR.KEYS.model,''));return m||GEMINI_MODELS[0].id;}
function modelChain(){
  const m=geminiModel();
  const list=[m];
  GEMINI_MODELS.forEach(x=>{if(list.indexOf(x.id)<0)list.push(x.id);});
  return list;
}
function errFrom(res,detail){
  const s=res.status;
  const code=(s===400||s===401||s===403)?'bad_key':(s===404?'bad_model':(s===429?'rate':'failed'));
  return {code,status:s,message:(detail||'').slice(0,220)};
}
async function geminiBody(model,body,stream,signal){
  const key=cleanKey(OR.LS.get(OR.KEYS.key,''));
  if(!key)throw {code:'nokey'};
  const url=GEMINI_API+encodeURIComponent(model)+(stream?':streamGenerateContent?alt=sse':':generateContent');
  let r;
  try{
    r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify(body),signal});
  }catch(e){
    if(e&&e.name==='AbortError')throw e;
    throw {code:'net',message:String((e&&e.message)||e)};
  }
  return r;
}
function readText(json){
  try{return ((json.candidates[0].content.parts||[]).map(p=>p.text||'').join(''));}catch(e){return '';}
}
/* 채팅: 모델 후보를 차례로 시도한다 */
async function gemini(sys,msgs,onText,signal){
  const body={systemInstruction:{parts:[{text:sys}]},
    contents:msgs.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})),
    generationConfig:{temperature:.9,maxOutputTokens:1600}};
  let last=null;
  for(const model of modelChain()){
    /* 1) 스트리밍 */
    try{
      const r=await geminiBody(model,body,true,signal);
      if(!r.ok){
        let msg='http '+r.status;
        try{const j=await r.json();msg=(j.error&&j.error.message)||msg;}catch(e){}
        last=errFrom(r,msg);
        if(last.code==='bad_model')continue;   /* 다음 모델로 */
        throw last;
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
        text=readText(j);
        onText&&onText(text);
      }
      if(!text.trim())throw {code:'empty',message:'빈 응답'};
      return text.trim();
    }catch(e){
      if(e&&e.name==='AbortError')throw e;
      if(e&&e.code==='bad_model'){last=e;continue;}
      if(e&&e.code==='empty'){last=e;continue;}
      throw e;
    }
  }
  /* 2) 모든 모델의 스트리밍이 실패하면 비스트리밍으로 한 번 더 (검증된 모듈 방식) */
  for(const model of modelChain()){
    try{
      const r=await geminiBody(model,body,false,signal);
      if(!r.ok){
        let msg='http '+r.status;
        try{const j=await r.json();msg=(j.error&&j.error.message)||msg;}catch(e){}
        last=errFrom(r,msg);
        if(last.code==='bad_model')continue;
        throw last;
      }
      const j=await r.json();
      const text=readText(j);
      if(text.trim()){onText&&onText(text);return text.trim();}
      last={code:'empty',message:'빈 응답'};
    }catch(e){
      if(e&&e.name==='AbortError')throw e;
      if(e&&e.code==='bad_model'||e&&e.code==='empty'){last=e;continue;}
      throw e;
    }
  }
  throw last||{code:'failed',message:'응답 없음'};
}
/* 설정의 '키 저장' 확인 — 실제 요청 한 번을 보내 그 모델이 답하는지 본다 */
async function testKey(key,model){
  const k=cleanKey(key);
  const body={contents:[{role:'user',parts:[{text:'Reply with only this JSON: {"ok":true}'}]}],
    generationConfig:{temperature:0,maxOutputTokens:16}};
  const list=[cleanKey(model)||GEMINI_MODELS[0].id].concat(GEMINI_MODELS.map(x=>x.id)).filter((x,i,a)=>a.indexOf(x)===i);
  let last=null;
  for(const m of list){
    let r;
    try{
      r=await fetch(GEMINI_API+encodeURIComponent(m)+':generateContent',{
        method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':k},body:JSON.stringify(body)});
    }catch(e){throw {code:'net',message:String((e&&e.message)||e)};}
    if(r.ok){
      let text='';try{text=readText(await r.json());}catch(e){}
      return {model:m,text:text};
    }
    let msg='http '+r.status;
    try{const j=await r.json();msg=(j.error&&j.error.message)||msg;}catch(e){}
    last=errFrom(r,msg);
    if(last.code==='bad_model')continue;
    throw last;
  }
  throw last||{code:'failed'};
}
/* 오류를 사람이 읽는 짧은 우리말로 */
function errText(e){
  const c=(e&&e.code)||'';
  if(c==='nokey')return 'Gemini 키가 저장되어 있지 않습니다';
  if(c==='bad_key')return '키가 거부되었습니다'+(e.status?' (HTTP '+e.status+')':'')+(e.message?' — '+String(e.message).replace(/\.+$/,''):'');
  if(c==='bad_model')return '모델 이름을 찾지 못했습니다'+(e.message?' — '+String(e.message).replace(/\.+$/,''):'');
  if(c==='rate')return '사용량이 잠깐 넘었습니다 (HTTP 429)';
  if(c==='net')return 'Gemini에 연결하지 못했습니다 — 네트워크를 확인해 주세요';
  if(c==='empty')return 'Gemini가 빈 응답을 보냈습니다';
  return 'Gemini가 응답하지 못했습니다'+(e&&e.status?' (HTTP '+e.status+')':'');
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
  /* 프로필 선택 화면에서 생년월일을 말하면 루나가 읽어 프로필을 만들고 바로 풀이를 연다 */
  if(!internal&&window.Oracle&&window.Oracle.gateOpen&&window.Oracle.gateOpen()&&window.Oracle.gateRead){
    const inp0=$('#orIn');if(inp0)inp0.value='';
    const r=window.Oracle.gateRead(content);
    if(r){
      say('monk',r.text);
      (r.notes||[]).forEach(n=>say('sys',n,false));
      logEl().scrollTop=logEl().scrollHeight;
      /* 풀이가 열렸으니 입력칸 포커스를 놓아 키보드를 내린다 */
      try{if(inp0&&document.activeElement===inp0)inp0.blur();}catch(e){}
      return;
    }
  }
  busy=true;$('#orSend').disabled=true;const inp=$('#orIn');inp.value='';
  const bubble=say('monk','…');
  hist.push({role:'user',content});
  const sys=LUNA+'\n\n[상담 데이터 — 이 범위 안에서만 말합니다]\n'+context();
  abort=new AbortController();
  let text='',used='';
  try{
    if(cleanKey(OR.LS.get(OR.KEYS.key,''))){try{text=await gemini(sys,hist.slice(-8),t=>{bubble.textContent=plain(t);},abort.signal);used='gemini';}catch(e){
      if(e&&e.name==='AbortError')throw e;
      bubble.textContent='';
      say('sys','Gemini로 답하지 못했어요 — '+errText(e)+'. 무료 모델로 이어서 답할게요.');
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
  if(!st)return;
  /* 프로필을 고르기 전에는 저장된 생년월일로 인사하지 않고, 생년월일을 물어본다 */
  if(window.Oracle.gateOpen&&window.Oracle.gateOpen()){
    say('monk','어서 오세요. 오늘은 상담하실 분부터 여쭙겠습니다. 상담 원하시는 분의 생년월일을 알려주세요 — “1990년 1월 1일 12:00, 여자”처럼 이 창에 적어 주시면 그 자리에서 프로필을 만들어 저장하고 바로 풀이를 열어 드립니다. 이미 저장된 프로필이면 위 카드를 눌러 주세요. 설정에서 프로필을 먼저 추가하셔도 됩니다.',false);
    return;
  }
  if(!st.p)return;
  const p=st.p;
  const a=st.astro;
  const who=(p.name&&p.name!=='나'&&p.name!=='이름 없음')?', '+p.name+'님':'';
  const when=p.unknown?'정오를 기준으로':String(p.hh).padStart(2,'0')+':'+String(p.mm).padStart(2,'0')+'에';
  const city=p.manual?'':' '+p.city.n+'에서';
  const line=`어서 오세요${who}. ${p.y}년 ${p.m}월 ${p.d}일 ${when}${city} 문을 두드리신 그 순간의 하늘을 그대로 옮겨 왔습니다. `
    +(a?`타고난 태양은 ${a.planets[0].sign.n}, 달은 ${a.planets[1].sign.n}, 상승궁은 ${a.ascSign.sign.n}입니다. `:'')
    +`여기에 사주의 네 기둥과 자미두수 명반까지 — 점성술·사주·자미두수 세 장의 지도와 타로 카드, 네 가지 문을 한자리에 열어 두었습니다. `
    +`아래 종합 리포트에 성격과 기질, 일과 재물, 관계, 지금의 흐름을 하나로 엮어 두었으니 천천히 읽어 보세요. 궁금한 주제는 무엇이든 바로 물어보셔도 됩니다.`;
  say('monk',line,false);
}
function hint(){
  say('sys','출생 시간을 넣으면 상승궁·하우스·시주가 훨씬 정확해져요. 설정 탭에서 입력할 수 있습니다.',false);
}
function notice(t){if(!t)return;say('sys',t,false);}
/* 프로필 카드를 골랐을 때: 그 사람으로 네 체계를 새로 세웠다고 알린다 */
function picked(p){
  const st=window.Oracle&&window.Oracle.state;
  if(!st||!p)return;
  const a=st.astro,s=st.saju,z=st.ziwei;
  const when=p.unknown?'출생 시간 모름(정오 기준)':String(p.hh).padStart(2,'0')+':'+String(p.mm).padStart(2,'0');
  const who=(p.name&&p.name!=='이름 없음')?p.name+'님의 ':'';
  const bits=[];
  if(a)bits.push(`태양 ${a.planets[0].sign.n}, 달 ${a.planets[1].sign.n}, 상승궁 ${a.ascSign.sign.n}`);
  if(s)bits.push(`사주 ${OD.STEMS[s.yp.stem].n}${OD.BRANCHES[s.yp.branch].n}년 ${OD.STEMS[s.mStem].n}${OD.BRANCHES[s.mBr].n}월`);
  if(z){const m=z.palaces.find(x=>x.name==='명궁');if(m)bits.push(`자미두수 명궁 ${m.stem}${OR.ziwei.BR_NAME[m.branch]}`);}
  say('monk',`${who}${p.y}년 ${p.m}월 ${p.d}일 ${when} 생년월일로 사주·점성술·자미두수·타로 네 문을 열었습니다. `
    +(bits.length?bits.join(', ')+'입니다. ':'')
    +'아래 종합 리포트에 성격과 기질, 일과 재물, 관계, 지금의 흐름을 하나로 엮어 두었으니 천천히 읽어 보세요. 궁금한 주제는 무엇이든 이 창에 바로 물어보셔도 됩니다.');
}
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

/* 예전 화면이 저장해 둔 모델 이름 중 Google이 이미 닫은 것은 기본 모델로 옮긴다
   (gemini-2.5-flash·2.0-flash는 404가 나서 매번 실패한다). */
function migrateModel(){
  const m=cleanKey(OR.LS.get(OR.KEYS.model,''));
  if(!m)return;
  const dead=['gemini-2.5-flash','gemini-2.0-flash','gemini-1.5-flash'];
  if(dead.indexOf(m)>=0)OR.LS.set(OR.KEYS.model,GEMINI_MODELS[0].id);
}
function bind(){
  migrateModel();
  $('#orForm').addEventListener('submit',e=>{e.preventDefault();const inp=$('#orIn');ask(inp.value.trim());});
  const inp=$('#orIn');
  inp.addEventListener('keydown',e=>{
    if(e.key!=='Enter'||e.shiftKey||e.isComposing||e.keyCode===229)return;
    e.preventDefault();
    const f=$('#orForm');if(f.requestSubmit)f.requestSubmit();else f.dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}));
  });
  chips();
}
OR.chat={ask,context,greet,hint,notice,picked,profileUpdated,bind,
  /* 설정 화면이 함께 쓰는 검증된 키·모델 규칙 */
  models:GEMINI_MODELS,defaultModel:GEMINI_MODELS[0].id,
  keyProblem,cleanKey,keyText,currentModel:geminiModel,
  testKey,
  async verifyKey(key){return testKey(key,geminiModel());},
  errText};
if(document.readyState!=='loading')bind();else document.addEventListener('DOMContentLoaded',bind);
})();
