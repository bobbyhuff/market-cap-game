/* Market Cap v0.16 shell: time controls, updates digest, decisions, people, dashboard, milestones,
   interactive charts and the upgraded market views. Loaded after ui.js. */

/* Saves are ~1 MB, so they are written at most once a second. */
let saveTimer=null;
function saveThrottled(){if(saveTimer)return;saveTimer=setTimeout(()=>{saveTimer=null;save()},1000)}
window.addEventListener('beforeunload',()=>{clearTimeout(saveTimer);save()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(saveTimer);saveTimer=null;save()}});

/* ---------- Formatting ---------- */
function fmtVal(v,f='money'){if(!Number.isFinite(v))return '—';if(f==='pct')return pct(v);if(f==='num')return v.toLocaleString('en-US',{maximumFractionDigits:Math.abs(v)<10?2:0});return money(v)}
function compact(v){let a=Math.abs(v),sign=v<0?'−':'';if(a>=1e12)return sign+'$'+(a/1e12).toFixed(2)+'T';if(a>=1e9)return sign+'$'+(a/1e9).toFixed(2)+'B';if(a>=1e6)return sign+'$'+(a/1e6).toFixed(2)+'M';if(a>=1e4)return sign+'$'+(a/1e3).toFixed(1)+'K';return money(v)}
function signed(v,f=money){return (v>0?'+':v<0?'−':'')+f(Math.abs(v))}
function cls(v){return v>0?'gain':v<0?'loss':''}

/* ---------- Charts ---------- */
let chartSeq=0;
function chart(data,opt={}){
  let vals=(data||[]).map(v=>Number.isFinite(+v)?+v:0),labels=opt.labels||null;
  if(!vals.length)vals=[0];
  if(vals.length>260){let out=[],lab=[],step=(vals.length-1)/259;for(let i=0;i<260;i++){let k=Math.round(i*step);out.push(vals[k]);if(labels)lab.push(labels[k])}vals=out;if(labels)labels=lab}
  let lo=Math.min(...vals),hi=Math.max(...vals),span=hi-lo||Math.abs(hi)||1,W=600,H=160,pad=10;
  const x=i=>vals.length===1?W/2:i*W/(vals.length-1),y=v=>H-pad-(v-lo)/span*(H-2*pad);
  let col=opt.color||(vals.at(-1)>=vals[0]?'var(--green)':'var(--red)'),id='cg'+(++chartSeq),pts=vals.map((v,i)=>x(i).toFixed(1)+','+y(v).toFixed(1)).join(' '),f=opt.fmt||'money';
  let zero=lo<0&&hi>0?`<path d="M0 ${y(0).toFixed(1)}H${W}" stroke="var(--muted)" stroke-dasharray="5 5" opacity=".6" vector-effect="non-scaling-stroke"/>`:'';
  return `<div class="chart-wrap ${opt.size||''}" data-v="${vals.map(v=>+v.toPrecision(7)).join(',')}" data-l="${labels?esc(labels.join('|')):''}" data-f="${f}"><svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".26"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>${[.25,.5,.75].map(k=>`<path d="M0 ${H*k}H${W}" stroke="var(--line)" vector-effect="non-scaling-stroke"/>`).join('')}${zero}<polygon points="0,${H} ${pts} ${W},${H}" fill="url(#${id})"/><polyline points="${pts}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg><div class="chart-cursor"></div><div class="chart-tip"></div><div class="chart-axis"><span>Low ${fmtVal(lo,f)}</span><span>High ${fmtVal(hi,f)}</span></div></div>`;
}
function spark(data,w=90,h=26){let v=(data||[]).filter(Number.isFinite);if(v.length<2)return '';let lo=Math.min(...v),hi=Math.max(...v),sp=hi-lo||1,col=v.at(-1)>=v[0]?'var(--green)':'var(--red)';return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polyline points="${v.map((x,i)=>(i*w/(v.length-1)).toFixed(1)+','+(h-2-(x-lo)/sp*(h-4)).toFixed(1)).join(' ')}" fill="none" stroke="${col}" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>`}
document.addEventListener('mousemove',e=>{
  let w=e.target.closest?.('.chart-wrap');if(!w)return;
  let r=w.querySelector('svg').getBoundingClientRect(),v=w.dataset.v.split(',').map(Number),l=w.dataset.l?w.dataset.l.split('|'):null;
  let i=Math.round(Math.min(1,Math.max(0,(e.clientX-r.left)/r.width))*(v.length-1)),px=(v.length===1?.5:i/(v.length-1))*r.width;
  w.querySelector('.chart-cursor').style.left=px+'px';
  let tip=w.querySelector('.chart-tip');tip.style.left=Math.min(r.width-70,Math.max(70,px))+'px';tip.textContent=(l&&l[i]?l[i]+' · ':'')+fmtVal(v[i],w.dataset.f);
});

/* ---------- Toasts and modal ---------- */
function toast(title,text='',kind='info',onclick=null){
  let box=$('toasts');while(box.children.length>=4)box.firstChild.remove();
  let el=document.createElement('div');el.className='toast '+kind;el.innerHTML=`<b>${esc(title)}</b>${text?`<span>${esc(text)}</span>`:''}`;
  el.onclick=()=>{el.remove();onclick?.()};box.appendChild(el);
  setTimeout(()=>{el.classList.add('out');setTimeout(()=>el.remove(),300)},kind==='gold'?7000:4800);
}
window.alert=m=>toast('Heads up',String(m),'warn');
function openModal(html,lock=false){let m=$('modal');m.innerHTML=`<div class="modal-box">${html}</div>`;m.dataset.lock=lock?'1':'';m.classList.add('open');m.querySelector('button:not([disabled])')?.focus()}
function closeModal(noFlush){let m=$('modal');m.classList.remove('open');m.dataset.lock='';m.innerHTML='';if(!noFlush)setTimeout(()=>{try{flushModals()}catch(e){}},0)}

/* ---------- Updates digest and decisions ---------- */
/* Time only moves when the player presses +1 day, +1 week or +1 month. After time passes, every new message is
   shown in one digest. Life events are decisions: they block time until the player chooses. */
const ATTN_RE=/^(Job offer|Acquisition offer|Private funding opportunity|Private investment introduction|Strategic acquisition interest|Private secondary offer|Investor term sheets|Employment terminated|Property payment warning|Property forced sale|Business closure|Housing adjustment|Startup failure|Referral secured|Introduction|New contact|Meet your new team|Relationship update|Redemption notice|Redemption gated|Compliance gap|Auto-invest paused|Investor wants more time|Investor ready to talk|Leads went cold|Fund at capacity|Inbound inquiry)$|· (Missed obligations|Liquidity warning)$/;
let lastDigestId=0,lastDigestDay=0;
const isModalOpen=()=>$('modal').classList.contains('open');
function resetNotices(){lastDigestId=s.mail.reduce((v,m)=>Math.max(v,m.id),0);lastDigestDay=s.day;closeModal(true)}
function mailKind(t){if(t.startsWith('Milestone')||/^(Raise approved|Promotion|Pay increase|Graduation|Married|Engaged!|New investor|New hire|Fund launched|Investor added money|Your firm grew)/.test(t))return 'gold';if(/terminated|closure|forced sale|Missed|penalty|failure|declined|Housing adjustment|safety net|warning|ended|Redemption gated|Investor passed/i.test(t))return 'bad';if(ATTN_RE.test(t))return 'warn';return 'info'}
function openMailItem(id){let m=s.mail.find(m=>m.id===id);if(m){m.read=true;openMail=id}tab='Inbox';selected=null;closeModal(true);render()}
function openPerson(id){personOpen=id;peopleSection='Circle';tab='People';selected=null;closeModal(true);render()}

function digestRow(m){
  let kind=mailKind(m.title),text=m.title==='Pay statement'?'Net deposit '+((v=>Number.isFinite(v)?money(v):'—')(parseFloat((m.text.match(/Net deposit \$([\d.,]+)/)?.[1]||'').replace(/,/g,'')))):m.text.replaceAll(' | ',' · ').slice(0,190);
  let title=m.title==='Pay statement'?'Payday':m.title.replace('Milestone unlocked · ','🏆 ');
  let who=m.person&&(s.relations||[]).some(r=>r.id===m.person)?`<button class="link" onclick="openPerson(${m.person})">View profile</button>`:'';
  return `<div class="dg ${kind}"><span class="dot"></span><div><div class="row" style="gap:8px"><b>${esc(title)}</b><small class="muted">${dateLabel(m.day)}</small></div><span class="muted dg-text">${esc(text)}</span><div class="dg-acts"><button class="link" onclick="openMailItem(${m.id})">Read</button>${who}</div></div></div>`;
}
function showDigest(){
  let fresh=[];for(const m of s.mail){if(m.id<=lastDigestId)break;fresh.push(m)}
  let from=lastDigestDay;lastDigestId=Math.max(lastDigestId,fresh[0]?.id||0);lastDigestDay=s.day;
  if(!fresh.length)return false;
  fresh.reverse();let span=s.day-from;
  let attn=fresh.filter(m=>['warn','bad'].includes(mailKind(m.title))),good=fresh.filter(m=>mailKind(m.title)==='gold'),rest=fresh.filter(m=>mailKind(m.title)==='info');
  let ordered=[...attn,...good,...rest],shown=ordered.slice(0,14),more=ordered.length-shown.length;
  let head=span<=1?'Today':span<=8?'This week':'While time passed';
  openModal(`<small style="letter-spacing:1px">UPDATES</small><h1 style="margin:2px 0 4px">${head}</h1><p class="muted" style="margin:0 0 10px">${dateLabel(from)} → ${dateLabel(s.day)} · ${fresh.length} update${fresh.length>1?'s':''}${attn.length?` · <b>${attn.length} need${attn.length>1?'':'s'} a look</b>`:''}</p><div class="digest">${shown.map(digestRow).join('')}</div>${more>0?`<p class="muted" style="margin:8px 0 0">+ ${more} more in your inbox.</p>`:''}<div class="actions" style="justify-content:flex-end;margin-top:14px">${btn('Open inbox',"closeModal(true);go('Inbox')")}${btn('Continue','closeModal()',false,true)}</div>`);
  return true;
}
function flushModals(){
  if(!s||isModalOpen())return;
  if(s.pendingEvent){showEventModal();return}
  if(s.pendingReview!=null){let y=s.pendingReview;s.pendingReview=null;showReview(y);return}
  if(s.day>lastDigestDay)showDigest();
}
function afterRender(){flushModals();renderTicker()}

/* ---------- Decisions ---------- */
function eventHtml(){
  let e=s.pendingEvent;if(!e)return '';
  return `<div class="event-card"><small>LIFE EVENT · ${dateLabel(e.day)}</small><h2>${esc(e.title)}</h2><p style="margin:4px 0 0">${esc(e.text)}</p><div class="choices">${e.choices.map((c,i)=>`<button ${c.ok?'':'disabled'} onclick="chooseEvent(${i})"><b>${esc(c.label)}</b><small>${esc(c.detail)}${c.ok?'':' · not affordable'}</small></button>`).join('')}</div><p class="muted" style="margin:10px 0 0;font-size:12px">Time is paused until you decide.</p></div>`;
}
function showEventModal(){if(!s.pendingEvent)return;openModal(eventHtml(),true)}
function chooseEvent(i){
  let e=s.pendingEvent,r=E.resolveEvent(s,i);if(r==null)return toast('Not possible','You can no longer afford that option.','warn');
  let label=e.choices[i].label;render();
  openModal(`<div class="event-card"><small>OUTCOME</small><h2>${esc(e.title)}</h2><p style="margin:4px 0"><b>${esc(label)}</b></p><p style="margin:0">${esc(r)}</p></div><div class="actions" style="justify-content:flex-end">${btn('Continue','closeModal()',false,true)}</div>`);
}
/* While a decision is pending, nothing can pass time. */
const _tick=E.tick,_advance=E.advance;
function decisionPending(){if(s.pendingEvent&&s.lifeEvents){if(!isModalOpen())showEventModal();return true}return false}
E.tick=(...a)=>decisionPending()?0:_tick(...a);
E.advance=(...a)=>decisionPending()?0:_advance(...a);

/* ---------- Chrome: header, stats, nav, ticker ---------- */
const ICON={
  Overview:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',Inbox:'M3 5h18v14H3zM3 6l9 7 9-7',Goals:'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6-4.5-4.2 6.1-.7z',
  Profile:'M8 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0M4 21c0-4 4-6 8-6s8 2 8 6',People:'M9 11a3 3 0 1 0 0-6a3 3 0 0 0 0 6M3 20c0-3 3-5 6-5s6 2 6 5M16 11a2.5 2.5 0 1 0 0-5M17 15c2.5 0 4 1.5 4 4',Career:'M3 7h18v13H3zM8 7V4h8v3M3 12h18',Education:'M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5',Lifestyle:'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z',
  Portfolio:'M12 3v9h9M12 3a9 9 0 1 0 9 9',Markets:'M3 17l6-6 4 4 8-8M15 7h6v6',Banking:'M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18','Cash flow':'M4 20h16M7 16v-5M12 16V6M17 16v-8','Real Estate':'M3 11l9-7 9 7M6 10v10h12V10',
  Businesses:'M4 21V5h10v16M14 9h6v12M7 9h4M7 13h4M7 17h4',Funds:'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5','Private Markets':'M12 3l8 9-8 9-8-9z',
  News:'M4 5h13v14H4zM17 8h3v10a2 2 0 0 1-2 2M7 9h7M7 13h7',Rankings:'M5 20V10M12 20V4M19 20v-7',World:'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18'
};
const NAV=[['Home',['Overview','Inbox','Goals']],['You',['Profile','Career','People','Education','Lifestyle']],['Money',['Portfolio','Markets','Banking','Cash flow','Real Estate']],['Ventures',['Businesses','Funds','Private Markets']],['World',['News','Rankings','World']]];
const NAV_LABEL={Overview:'Dashboard',Goals:'Milestones'};
const icon=t=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${ICON[t]||''}"/></svg>`;
function worthAgo(days){let d=s.daily||[];let t=s.day-days,best=null;for(let i=d.length-1;i>=0;i--){if(d[i][0]<=t){best=d[i][1];break}}return best}
function investValue(){return E.indexValue(s)+E.holdingsValue(s,s.holdings)+s.privateHoldings.reduce((v,b)=>v+b.value*b.equity,0)+(s.fund?E.fundValue(s)*s.fund.ownerShare:0)}
function totalDebt(){return s.debt+s.studentDebt+s.properties.reduce((v,p)=>v+p.loan,0)}
function renderChrome(net=E.worth(s)){
  let age=(s.startAge||18)+Math.floor(s.day/365),weekend=!E.marketOpen(s);
  $('date').textContent=dateLabel(s.day);
  $('age').textContent=`Age ${age} · Day ${(s.day+1).toLocaleString()} · ${weekend?'Markets closed'+(E.marketHoliday(s.day)?' · '+E.marketHoliday(s.day):''):'Markets open'}`+((s.job||E.active(s))&&s.payday!=null?` · Payday ${s.payday-s.day<=0?'today':'in '+(s.payday-s.day)+'d'}`:'');
  let ago=worthAgo(30),d=ago==null?null:net-ago;
  let stats=[['Net worth',compact(net),d==null?'':`<span class="delta ${cls(d)}">${signed(d,compact)} · 30d</span>`],['Cash & savings',compact(s.cash+s.savings),`<span class="delta muted">Checking ${compact(s.cash)}</span>`],['Investments',compact(investValue()),''],['Debt',compact(totalDebt()),`<span class="delta muted">Credit score ${E.creditScore(s)}</span>`],['Reputation',Math.round(s.reputation),`<span class="delta muted">Knowledge ${s.knowledge.toFixed(0)}</span>`],['Satisfaction',Math.round(s.satisfaction)+'/100',`<div class="meter ${s.satisfaction<35?'red':s.satisfaction<55?'amber':''}" style="margin:5px 0 0"><i style="width:${s.satisfaction}%"></i></div>`]];
  $('stats').innerHTML=stats.map(([a,b,c])=>`<div class="stat"><small>${a}</small><b>${b}</b>${c}</div>`).join('');
  let unread=s.mail.filter(m=>!m.read).length,showVentures=s.reputation>=5||s.cash>=10000||!!s.fund||s.privateHoldings.length>0||s.privateDeals.length>0;
  let pa=peopleAlerts().length,badge={People:pa?`<span class="badge soft">${pa}</span>`:'',Inbox:unread?`<span class="badge">${unread>99?'99+':unread}</span>`:'',Career:s.offers.length?`<span class="badge soft">${s.offers.length}</span>`:'',Goals:(s.newMilestones||[]).length?`<span class="badge soft">${s.newMilestones.length}</span>`:'',Businesses:s.businesses.some(b=>!b.failed&&!b.sold&&(b.arrears>0||b.acquisition))?'<span class="badge">!</span>':'',Funds:(s.fund&&E.pipelineCount(s).total)?`<span class="badge soft">${E.pipelineCount(s).total}</span>`:'','Private Markets':s.privateDeals.length?`<span class="badge soft">${s.privateDeals.length}</span>`:'',Overview:s.pendingEvent?'<span class="badge">1</span>':''};
  $('nav').innerHTML=NAV.map(([g,items])=>`<div class="navgroup">${g}</div>`+items.filter(t=>!['Funds','Private Markets'].includes(t)||showVentures).map(t=>`<button class="${tab===t?'active':''}" onclick="go('${t}')">${icon(t)}<span>${NAV_LABEL[t]||t}</span>${badge[t]||''}</button>`).join('')).join('');
  $('inboxButton').innerHTML='Inbox'+(unread?`<span class="badge">${unread>99?'99+':unread}</span>`:'');
  $('feed').innerHTML=s.news.slice(0,7).map(n=>`<div class="feed">${esc(n.text)}<small>${dateLabel(n.day)}</small></div>`).join('')||'<small>No major events yet.</small>';
  $('log').innerHTML=s.log.slice(0,8).map(l=>`<div class="feed">${esc(l)}</div>`).join('');
  document.title=compact(net)+' · Market Cap';
}
let tickerDay=-1;
function renderTicker(){
  if(tickerDay===s.day&&$('ticker').firstChild)return;tickerDay=s.day;
  let list=s.companies.filter(c=>c.alive).sort((a,b)=>b.price*b.shares-a.price*a.shares).slice(0,32);
  let item=c=>{let ch=c.prev?c.price/c.prev-1:0;return `<span><b>${c.ticker}</b>${money(c.price)} <span class="${cls(ch)}">${ch>=0?'▲':'▼'} ${pct(Math.abs(ch))}</span></span>`};
  let html=`<span><b>MCX INDEX</b>${(s.market.index||1000).toFixed(1)}</span><span><b>RATE</b>${pct(s.market.rate)}</span><span><b>CPI</b>${pct(s.market.inflation)}</span>`+list.map(item).join('');
  let track=$('ticker').querySelector('.ticker-track');if(!track){track=document.createElement('div');track.className='ticker-track';$('ticker').appendChild(track)}
  track.innerHTML=html+html;
}

/* ---------- Dashboard ---------- */
let dashRange='1Y';
function worthSeries(range){
  let d=s.daily||[];
  if(d.length<2){let v=[...s.history,E.worth(s)];return {vals:v,labels:null}}
  let n={'1M':30,'3M':91,'1Y':365,'All':1e9}[range]||365,pts=d.filter(x=>x[0]>s.day-n);if(pts.length<2)pts=d.slice(-2);
  return {vals:pts.map(x=>x[1]),labels:pts.map(x=>dateLabel(x[0]))};
}
function deltaTxt(now,ago,label){if(ago==null)return `<span class="muted">${label}: —</span>`;let d=now-ago,p=Math.abs(ago)>1?d/Math.abs(ago):0;return `<span class="${cls(d)}">${signed(d)}${Math.abs(ago)>1?' ('+signed(p,pct)+')':''} <span class="muted">${label}</span></span>`}
function alerts(){
  let a=[],add=(kind,title,detail,label,code)=>a.push({kind,title,detail,label,code});
  if(s.pendingEvent)add('warn',s.pendingEvent.title,'A decision is needed before time can move on','Decide','showEventModal()');
  peopleAlerts().slice(0,3).forEach(x=>add('info',x.title,x.detail,'Open',`openPerson(${x.r.id})`));
  if(s.supportActive)add(s.job||E.active(s)?'info':'warn','Family support is covering essentials',s.job||E.active(s)?'Until your pay arrives on '+dateLabel(s.payday)+'. Discretionary spending is paused.':'You have no income. Find work or pick up odd jobs.',s.job||E.active(s)?'Lifestyle':'Career',s.job||E.active(s)?"go('Lifestyle')":"go('Career')");
  if(s.fund){let pc=E.pipelineCount(s);if(pc.total)add('info',pc.total+' investor'+(pc.total>1?'s':'')+' in your pipeline',(pc.leads?pc.leads+' new lead'+(pc.leads>1?'s':'')+' to pitch':'')+(pc.leads&&pc.ready?' · ':'')+(pc.ready?pc.ready+' ready to talk again':''),'Open',"fundTab='Fundraising';go('Funds')")}
  s.offers.forEach(o=>add('warn','Job offer: '+o.name,(company(o.company)?.name||'Employer')+' · '+money(o.pay*260)+'/yr · expires '+dateLabel(o.expires),'Review',"go('Inbox')"));
  s.businesses.forEach((b,i)=>{if(b.failed||b.sold)return;if(b.arrears>0)add('bad',b.name+' is in distress',money(b.arrears)+' overdue · day '+(b.distressDays||0)+' of 60','Open',`openBusiness(${i},'Capital')`);else if(b.liquidityWarning&&b.ceo)add('warn',b.name+': cash is tight','Marketing, R&D and CEO pay are paused','Open',`openBusiness(${i})`);if(b.acquisition)add('warn','Offer to buy '+b.name,money(b.acquisition.price)+' · expires '+dateLabel(b.acquisition.expires),'Review',`openBusiness(${i})`);if((b.fundingOffers||[]).some(o=>o.expires>s.day))add('warn','Term sheets for '+b.name,'Investors are waiting on you','Review',`openBusiness(${i},'Capital')`)});
  if(s.privateDeals.length)add('info',s.privateDeals.length+' private deal introduction'+(s.privateDeals.length>1?'s':''),'Each expires after 45 days','Review',"go('Private Markets')");
  [...s.privateHoldings,...(s.fund?.privateHoldings||[])].forEach(b=>{if(b.follow&&b.follow.expires>s.day)add('warn',b.name+' is raising a round','Pro-rata decision by '+dateLabel(b.follow.expires),'Review',"go('Private Markets')");if(b.exit&&b.exit.expires>s.day)add('warn','Buyer for your '+b.name+' stake','Offer expires '+dateLabel(b.exit.expires),'Review',"go('Private Markets')")});
  s.properties.forEach(p=>{if((p.distressDays||0)>0)add('bad',p.name+' can’t cover its costs','Day '+p.distressDays+' of 60 before a forced sale','Open',"go('Real Estate')");let apps=(p.units||[]).reduce((v,u)=>v+(u.tenant?0:u.applications.length),0);if(apps)add('info',apps+' rental application'+(apps>1?'s':''),p.name,'Review',"go('Real Estate')")});
  let pending=s.applications.filter(x=>x.status==='Pending').length;if(pending)add('info',pending+' job application'+(pending>1?'s':'')+' pending','Responses take 2–6 days','Career',"go('Career')");
  let unread=s.mail.filter(m=>!m.read).length;if(unread)add('info',unread+' unread message'+(unread>1?'s':''),'Pay statements, offers and company updates','Inbox',"go('Inbox')");
  return a;
}
function tips(){
  let t=[],exp=Object.values(E.expenses(s)).reduce((a,b)=>a+b,0),idle=!s.job&&!E.active(s)&&!s.study;
  let broke=s.cash+s.savings<5000*(s.costIndex||1);
  if(s.relations&&E.closeCount(s)<2&&s.day>60)t.push(['Invest in people','Your close relationships are thin. Calls, coffee and gifts keep bonds strong and open doors.','People',"go('People')"]);
  if(idle&&s.cash+s.savings<100000)t.push(['Get a job','Entry roles like Retail Associate or Warehouse Worker need no experience. Applying takes a day.','Career',"go('Career')"]);
  if(idle&&broke)t.push(['Earn while you search','Odd jobs pay cash every day with no application.','Work a week',"act('work',7)"]);
  if(s.cash>Math.max(2000,exp*90)&&s.savings<s.cash*.5)t.push(['Put idle cash to work','Savings earn '+pct(s.market.rate)+' a year. Keep a cushion in checking for daily costs.','Banking',"go('Banking')"]);
  if(s.debt>1&&s.cash>s.debt*1.2)t.push(['Pay down your loan','Personal debt costs '+pct(E.credit(s).rate)+' a year.','Banking',"go('Banking')"]);
  if(s.job&&!s.auto&&s.day>20)t.push(['Put saving on autopilot','Payday automation can sweep spare cash to savings and invest a share of every paycheck.','Automate',"go('Banking')"]);
  if(s.cash+s.savings>3000&&!Object.values(s.holdings).some(q=>q>0)&&!(s.index?.units>0))t.push(['Start investing','The MCX index fund owns the whole market in one click. Or pick individual stocks in Markets.','Index fund',"go('Banking')"]);
  if(s.debt>0&&E.creditScore(s)<620)t.push(['Repair your credit','Missed payments raised your borrowing costs. Keep cash for the monthly minimum.','Banking',"go('Banking')"]);
  if((s.relations||[]).length<6&&s.day>120)t.push(['Meet new people','You know few people. Clubs, volunteering, alumni events and networking open doors to jobs, introductions and friends.','People',"go('People')"]);
  if(!s.lease&&!s.properties.some(p=>p.primary)&&s.job&&s.cash>2500)t.push(['Move out','A basic apartment raises life satisfaction. Rent is charged daily.','Housing',"go('Real Estate')"]);
  if(s.job&&s.education==='High school'&&s.cash+s.savings>6000)t.push(['Level up your credentials','Degrees unlock roles like Financial Analyst and Software Engineer.','Education',"go('Education')"]);
  if(s.cash>=500&&!s.businesses.some(b=>!b.failed&&!b.sold)&&s.knowledge>15)t.push(['Become a founder','A consulting firm costs $500 to start. You’ll need to leave your job first.','Businesses',"go('Businesses')"]);
  if(s.satisfaction<35)t.push(['Look after yourself','Low satisfaction can lead to burnout. Adjust spending or book an experience.','Lifestyle',"go('Lifestyle')"]);
  return t.slice(0,3);
}
function actionCenter(){
  let a=alerts(),t=tips();
  let body=a.slice(0,7).map(x=>`<div class="alert ${x.kind}"><span class="dot"></span><div><b>${esc(x.title)}</b><small>${esc(x.detail)}</small></div>${btn(x.label,x.code)}</div>`).join('');
  if(a.length>7)body+=`<small class="muted">+${a.length-7} more</small>`;
  if(t.length)body+=`<h3 style="margin:14px 0 4px;font-size:12px;text-transform:uppercase;letter-spacing:.6px;color:var(--muted)">Suggested next steps</h3>`+t.map(([title,d,label,code])=>`<div class="alert"><span class="dot" style="background:var(--muted)"></span><div><b>${title}</b><small>${d}</small></div>${btn(label,code)}</div>`).join('');
  return `<div class="card" style="margin-bottom:14px"><div class="card-h"><h2>Action center</h2>${a.length?`<span class="pill ${a.some(x=>x.kind==='bad')?'red':a.some(x=>x.kind==='warn')?'amber':'blue'}">${a.length} item${a.length>1?'s':''}</span>`:''}</div>${body||'<p class="muted" style="margin:0">All clear. Press <span class="kbd">Space</span> to let time run.</p>'}</div>`;
}
function quickActions(){
  let canOdd=!s.job&&!E.active(s),half=s.study&&s.day%7<5,wage=Math.round((25+Math.floor(s.day/365.2425))*(half?.5:1));
  let q=[];
  if(canOdd){q.push([`Odd jobs · 1 day`,`+${money(wage)} cash${half?' (half pay on class days)':''}`,"act('work')"]);q.push([`Odd jobs · 1 week`,`about +${money(wage*7)} cash`,"act('work',7)"])}
  q.push(['Study finance · 1 day','+knowledge',"act('study')"],['Study finance · 1 week','+knowledge, faster growth',"act('study',7)"]);
  if(!s.job&&!E.active(s)&&!s.study)q.push(['Find a job','Open the job board',"go('Career')"]);
  q.push(['Browse markets','Stocks, movers and research',"go('Markets')"]);
  return `<div class="card" style="margin-bottom:14px"><div class="card-h"><h2>Spend your time</h2><small>Browsing is free. Actions advance the calendar.</small></div><div class="quick">${q.map(([a,b,c])=>`<button onclick="${c}"><b>${a}</b><small>${b}</small></button>`).join('')}</div></div>`;
}
function snapshot(){
  let exp=Object.values(E.expenses(s)).reduce((a,b)=>a+b,0),ceo=E.active(s),role=ceo?'CEO · '+esc(ceo.name):s.job?esc(s.job.name)+' · '+esc(company(s.job.company)?.name||'Employer'):s.study?'Student · '+esc(s.study.name):'Unemployed';
  let income=s.job?money(s.job.pay)+'/workday ('+compact(s.job.pay*260)+'/yr)':ceo?money(ceo.salary||0)+'/yr salary':'—';
  return `<div class="card"><div class="card-h"><h2>Your situation</h2><button class="link" onclick="go('Profile')">Profile →</button></div>${row('Role',role)}${row('Standing',E.repTier(s.reputation||0)+' · '+E.characterTier(s.character??50)+' character')}${row('Income',income)}${row('Accrued pay',money(s.payroll||0)+(s.payroll||s.job||ceo?' · payday '+dateLabel(s.payday):''))}${row('Housing',s.properties.some(p=>p.primary)?'Homeowner':s.lease?'Renting in '+esc(s.lease.region)+' · '+money(s.lease.rent)+'/mo':'Living with family')}${row('Daily living costs',money(exp)+'/day')}${row('Credit score',E.creditScore(s)+' · '+E.creditBand(E.creditScore(s)))}${row('Education',esc(s.education)+(s.study?' · studying ('+s.study.left+' days left)':''))}${row('Economy',`<span class="pill ${/Recession|crisis/.test(s.market.regime)?'red':/Stagnation/.test(s.market.regime)?'amber':''}">${esc(s.market.regime)}</span>`)}</div>`;
}
function milestoneProgress(m,w){if(!m.progress)return null;try{let [c,t]=m.progress(s,w);return Math.max(0,Math.min(1,c/t))}catch{return null}}
function goalsCard(w){
  let done=E.milestones.filter(m=>s.milestones?.[m.id]!=null),todo=E.milestones.filter(m=>s.milestones?.[m.id]==null).map(m=>({m,p:milestoneProgress(m,w)}));
  todo.sort((a,b)=>(b.p??-1)-(a.p??-1));
  let next=[...todo.filter(x=>x.p!=null&&x.p<1).slice(0,3),...todo.filter(x=>x.p==null).slice(0,2)].slice(0,4);
  return `<div class="card" style="margin-bottom:14px"><div class="card-h"><h2>Milestones</h2><button class="link" onclick="go('Goals')">${done.length}/${E.milestones.length} unlocked →</button></div><div class="meter"><i style="width:${done.length/E.milestones.length*100}%"></i></div>${next.map(({m,p})=>`<div class="goal"><div class="row"><span><b>${esc(m.name)}</b> <small>· ${esc(m.desc)}</small></span>${p!=null?`<small>${Math.floor(p*100)}%</small>`:''}</div>${p!=null?`<div class="meter"><i style="width:${p*100}%"></i></div>`:''}</div>`).join('')}</div>`;
}
const PART_COLORS=['var(--c1)','var(--c2)','var(--c3)','var(--c4)','var(--c5)','var(--c6)','var(--c7)','var(--c8)'];
function compositionCard(net){
  let parts=E.netBreakdown(s),pos=parts.filter(([k,v])=>k!=='Debt'&&v>0.5),gross=pos.reduce((a,[,v])=>a+v,0),debt=-parts.find(([k])=>k==='Debt')[1];
  let neg=parts.filter(([k,v])=>k!=='Debt'&&v<-0.5);
  return `<div class="card" style="margin-bottom:14px"><div class="card-h"><h2>Where your money is</h2><small>Assets ${compact(gross)}</small></div>${gross>0?`<div class="stack">${pos.map(([k,v],i)=>`<i title="${k} ${money(v)}" style="width:${v/gross*100}%;background:${PART_COLORS[i%8]}"></i>`).join('')}</div><div class="legend">${pos.map(([k,v],i)=>`<span><span><em style="background:${PART_COLORS[i%8]}"></em>${k}</span><b>${compact(v)}</b></span>`).join('')}</div>`:'<p class="muted">No assets yet. Your first paycheck will show up here.</p>'}${debt>0.5||neg.length?'<hr style="margin:10px 0">':''}${debt>0.5?row('<span class="loss">Personal & student debt</span>','<span class="loss">−'+compact(debt)+'</span>'):''}${neg.map(([k,v])=>row(`<span class="loss">${k} (negative equity)</span>`,`<span class="loss">${compact(v)}</span>`)).join('')}${row('<b>Net worth</b>','<b>'+money(net)+'</b>')}</div>`;
}
function marketPulse(){
  let alive=s.companies.filter(c=>c.alive&&c.prev),ch=c=>c.price/c.prev-1,sorted=[...alive].sort((a,b)=>ch(b)-ch(a));
  let mine=Object.entries(s.holdings).filter(([id,q])=>q>0&&company(id)).reduce((v,[id,q])=>{let c=company(id);return v+(c.price-(c.prev||c.price))*q},0);
  let line=c=>`<div class="row" style="padding:4px 0"><button class="link" onclick="selectCompany('${c.id}')">${c.ticker}</button><span class="${cls(ch(c))}">${signed(ch(c),pct)}</span></div>`;
  return `<div class="card"><div class="card-h"><h2>Market pulse</h2><button class="link" onclick="go('Markets')">Markets →</button></div><div class="row"><div><small>MCX index</small><div style="font-size:20px;font-weight:650">${(s.market.index||1000).toFixed(1)}</div></div>${spark([...(s.marketHistory||[]).map(x=>x.index),s.market.index||1000],140,36)}</div>${row('Policy rate · inflation',pct(s.market.rate)+' · '+pct(s.market.inflation))}${row('Unemployment',pct(s.market.unemployment))}${Object.keys(s.holdings).some(k=>s.holdings[k]>0)?row('Your stocks today',`<span class="${cls(mine)}">${signed(mine)}</span>`):''}<div class="movers" style="margin-top:8px"><div><small>Top gainers</small>${sorted.slice(0,3).map(line).join('')}</div><div><small>Top losers</small>${sorted.slice(-3).reverse().map(line).join('')}</div></div></div>`;
}
function dashboard(net,rank){
  let series=worthSeries(dashRange),h='';
  if(s.pendingEvent)h+=eventHtml(false);
  if(s.day<3&&!s.job&&!s.daysWorked)h+=`<div class="notice"><b>Welcome to your new life.</b><p>Start by finding work in <button class="link" onclick="go('Career')">Career</button> or picking up odd jobs below. Then use <b>+1 day</b>, <b>+1 week</b> or <b>+1 month</b> at the top to move time forward. Visit <button class="link" onclick="go('People')">People</button> to build your circle. Milestones give you goals to chase.</p></div>`;
  h+=`<div class="card" style="margin-bottom:14px"><div class="hero"><div><small style="letter-spacing:.8px">NET WORTH</small><div class="big">${money(net)}</div><div class="sub">${deltaTxt(net,worthAgo(30),'30 days')}${deltaTxt(net,worthAgo(365),'1 year')}</div><div class="sub muted" style="margin-top:10px"><span>In 2024 dollars ${compact(net/(s.costIndex||1))}</span><span>World rank #${rank.toLocaleString()}</span><span>Peak ${compact(Math.max(s.peakWorth||0,net))}</span></div></div><div><div class="row" style="justify-content:flex-end;margin-bottom:4px"><div class="range">${['1M','3M','1Y','All'].map(r=>`<button class="${dashRange===r?'on':''}" onclick="dashRange='${r}';render()">${r}</button>`).join('')}</div></div>${chart(series.vals,{labels:series.labels,size:'lg'})}</div></div></div>`;
  h+=`<div class="dash"><div>${actionCenter()}${quickActions()}${snapshot()}</div><div>${goalsCard(net)}${compositionCard(net)}${marketPulse()}</div></div>`;
  let ceo=E.active(s);if(ceo)h+=`<div class="card" style="margin-top:14px">${businessPanel(ceo,s.businesses.indexOf(ceo))}</div>`;
  return h;
}

/* ---------- Milestones view ---------- */
function goalsView(){
  let w=E.worth(s),fresh=new Set(s.newMilestones||[]);s.newMilestones=[];
  let groups=[...new Set(E.milestones.map(m=>m.group))],done=E.milestones.filter(m=>s.milestones?.[m.id]!=null).length;
  let h=`<p class="muted">Long-term goals for your financial life. ${done} of ${E.milestones.length} unlocked.</p><div class="meter" style="height:10px"><i style="width:${done/E.milestones.length*100}%"></i></div>`;
  for(const g of groups){h+=`<h2 style="margin-top:20px">${g}</h2><div class="milestones">`+E.milestones.filter(m=>m.group===g).map(m=>{let d=s.milestones?.[m.id],p=d==null?milestoneProgress(m,w):null;return `<div class="ms ${d!=null?'done':''}"><b>${d!=null?'🏆':'○'} ${esc(m.name)}${fresh.has(m.id)?' <span class="pill">New</span>':''}</b><small>${esc(m.desc)}</small>${d!=null?`<small style="display:block;margin-top:6px">Unlocked ${dateLabel(d)}</small>`:p!=null?`<div class="meter"><i style="width:${p*100}%"></i></div><small>${Math.floor(p*100)}%</small>`:''}</div>`}).join('')+'</div>'}
  h+=`<h2 style="margin-top:24px">Life story</h2>${(s.eventHistory||[]).map(x=>`<div class="item"><div class="row"><b>${esc(x.title)}</b><small>${dateLabel(x.day)}</small></div><small>${x.auto?'Default applied: ':'You chose: '}${esc(x.choice)}. ${esc(x.result||'')}</small></div>`).join('')||'<p class="muted">Life events will appear here as they happen.</p>'}`;
  return h;
}

/* ---------- Portfolio and markets ---------- */
function holdingRows(acct){
  return Object.entries(acct.holdings).filter(([id,q])=>q>0&&company(id)).map(([id,q])=>{let c=company(id),basis=acct.basis?.[id],val=c.price*q,pl=basis!=null?(c.price-basis)*q:null,day=(c.price-(c.prev||c.price))*q;return {c,q,basis,val,pl,day}}).sort((a,b)=>b.val-a.val);
}
function toggleWatch(id){s.watchlist??=[];let i=s.watchlist.indexOf(id);if(i>=0)s.watchlist.splice(i,1);else s.watchlist.push(id);render()}
const watched=id=>(s.watchlist||[]).includes(id);
function starBtn(id){return `<button class="star ${watched(id)?'on':''}" title="${watched(id)?'Remove from':'Add to'} watchlist" onclick="event.stopPropagation();toggleWatch('${id}')">${watched(id)?'★':'☆'}</button>`}
let coRange='3M';
function offerCards(){if(!s.offers.length)return '';return `<h2>Job offers</h2>`+s.offers.map((a,i)=>`<div class="offer-card"><div class="row"><strong>${esc(a.name)}</strong><span class="pill amber">Expires ${dateLabel(a.expires)}</span></div><small>${esc(company(a.company)?.name||'Employer')} · ${esc(a.field||'')} · ${money(a.pay)}/workday · ${money(a.pay*260)}/year${s.job?' · now '+money(s.job.pay)+'/workday':''}</small><div class="actions">${btn(s.job?'Switch jobs':'Accept offer',`accept(${i})`,!!s.study||!!E.active(s),true)}${btn('Decline',`declineOffer(${i})`)}</div></div>`).join('')+'<hr>'}

/* ---------- In-page forms (replace native prompt dialogs) ---------- */
function foundForm(i){let b=businessTypes[i];openModal(`<h1>Found a ${esc(b.name.toLowerCase())} company</h1><p>${esc(b.desc)}</p>${row('Startup capital from your cash',money(b.cost))}${row('Your cash',money(s.cash))}<label style="display:block;margin-top:12px">Company name<br><input id="coName" value="${esc(b.name+' Co.')}" maxlength="60" style="width:100%;margin-top:6px" onkeydown="if(event.key==='Enter')confirmFound(${i})"></label><p class="muted" style="font-size:12.5px">80% of the capital becomes company cash; 20% buys equipment. You become CEO and can set your own salary later.</p><div class="actions" style="justify-content:flex-end">${btn('Cancel','closeModal()')}${btn('Found company',`confirmFound(${i})`,false,true)}</div>`);$('coName').select()}
function confirmFound(i){let v=$('coName')?.value||'';closeModal();found(i,v)}
function rename(){openModal(`<h1>Your name</h1><input id="playerName" value="${esc(s.name)}" maxlength="40" style="width:100%" onkeydown="if(event.key==='Enter')confirmRename()"><div class="actions" style="justify-content:flex-end;margin-top:14px">${btn('Cancel','closeModal()')}${btn('Save','confirmRename()',false,true)}</div>`);$('playerName').select()}
function confirmRename(){let v=($('playerName')?.value||'').trim().slice(0,40);if(v)s.name=v;closeModal();render()}

/* ---------- Help and keyboard ---------- */
function showHelp(){
  openModal(`<h1>How to play Market Cap</h1><p>You start with a blank slate. Build wealth through a career, a degree, investing, companies, real estate, private deals or a fund. Build a life too: family, friends, a partner, mentors and a reputation all shape what is possible.</p><p><b>Time only moves when you move it.</b> Use +1 day, +1 week or +1 month. After time passes, a summary shows everything that happened. Life events are decisions: time stays paused until you choose.</p><p><b>People matter.</b> Relationships fade if you ignore them. Birthdays, anniversaries and requests from family and friends come up through the year. Visit the People page to call, meet, give, ask for referrals and introductions, and build your reputation.</p><p><b>Shortcuts:</b> D day · W week · M month · H dashboard · P people · I inbox · G milestones · K markets · ? this help.</p><div class="actions" style="justify-content:flex-end">${btn('Got it','closeModal()',false,true)}</div>`);
}
document.addEventListener('keydown',e=>{
  let t=e.target,typing=/INPUT|TEXTAREA|SELECT/.test(t.tagName)||t.isContentEditable;
  if(e.key==='Escape'&&isModalOpen()&&$('modal').dataset.lock!=='1'){closeModal();return}
  if(typing||e.ctrlKey||e.metaKey||e.altKey)return;
  if(isModalOpen()&&e.key!=='?')return;
  let k=e.key.toLowerCase();
  if(k==='d')act('rest');else if(k==='w')act('rest',7);else if(k==='m')advanceMonth();
  else if(k==='h')go('Overview');else if(k==='i')go('Inbox');else if(k==='g')go('Goals');else if(k==='k')go('Markets');else if(k==='p')go('People');
  else if(e.key==='?'&&!($('modal').dataset.lock==='1'))showHelp();
});

/* ---------- v0.15: confirmations and new game ---------- */
let askFn=null;
function ask(title,msg,fn,yes='Confirm'){askFn=fn;openModal(`<h1>${esc(title)}</h1><p>${esc(msg)}</p><div class="actions" style="justify-content:flex-end">${btn('Cancel','closeModal()')}${btn(esc(yes),'askYes()',false,true)}</div>`)}
function askYes(){let f=askFn;askFn=null;closeModal();f?.()}
let ngScenario='standard';
function pickScenario(k){ngScenario=k;document.querySelectorAll('[data-sc]').forEach(b=>b.classList.toggle('on',b.dataset.sc===k))}
function newGameForm(){
  
  openModal(`<h1>Start a new life</h1><p class="muted" style="margin-top:0">This replaces your current game on this device. Export it from Profile first if you want to keep it.</p><label>Your name<br><input id="ngName" value="${esc(s.name&&s.name!=='You'?s.name:'')}" placeholder="You" maxlength="40" style="width:100%;margin:6px 0 10px"></label><h3 style="margin:6px 0 0">Starting point</h3><div class="choices">${Object.entries(E.scenarios).map(([k,v])=>`<button class="${k===ngScenario?'on':''}" data-sc="${k}" onclick="pickScenario('${k}')"><b>${esc(v.name)}</b><small>${esc(v.desc)}</small></button>`).join('')}</div><details style="margin-top:12px"><summary>World seed</summary><input id="ngSeed" type="number" min="0" placeholder="Random" style="margin-top:8px"><p class="muted" style="font-size:12px;margin:6px 0 0">The same seed recreates the same companies, people and market history.</p></details><div class="actions" style="justify-content:flex-end;margin-top:14px">${btn('Cancel','closeModal()')}${btn('Start new life','startNewGame()',false,true)}</div>`);
}
function startNewGame(){
  let raw=$('ngSeed')?.value??'',seed=raw!==''&&Number.isFinite(+raw)?(+raw>>>0):(Date.now()>>>0),name=($('ngName')?.value||'').trim()||'You';
  s=E.applyScenario(E.start(seed),ngScenario,name);s.lifeEvents=true;
  closeModal();resetNotices();openMail=null;mailFilter='All';mailCat='All';bizSelected=null;save();go('Overview');
  toast('New life started',E.scenarios[ngScenario].name+' · seed '+s.seed,'info');
}

/* ---------- Inbox with categories ---------- */
let mailCat='All';
const MAIL_CATS=['Career','People','Money','Business','Investing','Property','Milestones','Life'];
function mailCategory(t){
  if(t.startsWith('Milestone unlocked'))return 'Milestones';
  if(/birthday|^(Introduction|New contact|Referral secured|Meet your new team|Drifting apart|Lost touch|Relationship|Engaged|Married|Moving in|Marriage strain)/i.test(t))return 'People';
  if(/· resolved$|^Friend’s/.test(t))return 'Life';
  if(/^(Job offer|Application declined|Employment|Pay statement|Promotion|Pay increase|Raise|Cost-of-living|Graduation|Education withdrawal|Job offer expired)/.test(t))return 'Career';
  if(/Property|Rental|Tenant|Lease|Rent payment|eviction|repair|Housing adjustment/i.test(t))return 'Property';
  if(/Private|Startup|Portfolio update|funding opportunity|Investment confirmed|secondary|Investor event|Strategic acquisition|Fund redemptions|Limit order|Secondary market/i.test(t))return 'Investing';
  if(/ · |Acquisition|Business closure|IPO|term sheets|Funding|Corporate loan|Investment closed|Board vote/.test(t))return 'Business';
  if(/loan|Loan|safety net|Living expenses|penalty|Lifestyle asset/.test(t))return 'Money';
  return 'Life';
}
function setMailCat(c){mailCat=c;openMail=null;inboxRefresh()}
function deleteRead(){let n=s.mail.filter(m=>m.read).length;s.mail=s.mail.filter(m=>!m.read);openMail=null;toast('Inbox cleaned',n+' read message'+(n===1?'':'s')+' deleted','info');inboxRefresh()}
function markShownRead(){shownMail().forEach(m=>m.read=true);inboxRefresh()}
function shownMail(){return s.mail.filter(m=>(mailFilter==='All'||(mailFilter==='Read')===!!m.read)&&(mailCat==='All'||mailCategory(m.title)===mailCat))}
function inboxView(){
  let messages=shownMail(),current=s.mail.find(m=>m.id===openMail),unreadBy={};
  for(const m of s.mail)if(!m.read){let c=mailCategory(m.title);unreadBy[c]=(unreadBy[c]||0)+1}
  let chips=['All',...MAIL_CATS].map(c=>{let n=c==='All'?s.mail.filter(m=>!m.read).length:unreadBy[c]||0;return `<button class="${mailCat===c?'on':''}" onclick="setMailCat('${c}')">${c}${n?` <span class="badge soft">${n}</span>`:''}</button>`}).join('');
  return `${offerCards()}<div class="inbox-tools"><div class="range">${chips}</div><div class="actions"><select onchange="filterMail(this.value)">${['All','Unread','Read'].map(f=>`<option ${f===mailFilter?'selected':''}>${f}</option>`).join('')}</select>${btn('Mark shown read','markShownRead()')}${btn('Delete read','deleteRead()',!s.mail.some(m=>m.read))}</div></div><div class="mail-layout"><div class="mail-list">${messages.map(m=>`<button class="mail-row ${m.read?'read':'unread'} ${openMail===m.id?'selected':''}" onclick="toggleMail(${m.id})"><span class="mail-status">${m.read?'':'●'}</span><span class="mail-summary"><span class="mail-subject">${esc(m.title)}</span><small>${esc(m.text.replaceAll(' | ',' · ').slice(0,80))}</small></span><time>${dateLabel(m.day)} · ${mailCategory(m.title)}</time></button>`).join('')||'<p class="muted" style="padding:14px">No messages here.</p>'}</div><div class="mail-reader">${current?`<small>${mailCategory(current.title)} · ${dateLabel(current.day)}</small><h2 style="margin-top:4px">${esc(current.title)}</h2><p class="messageBody">${esc(current.text).replaceAll(' | ','<br>')}</p><div class="actions">${btn('Mark unread',`markUnread(${current.id})`)}${current.dealId&&s.privateDeals.some(d=>d.id===current.dealId)?btn('Review investment',"go('Private Markets')",false,true):''}${current.person&&(s.relations||[]).some(r=>r.id===current.person)?btn('View profile',`openPerson(${current.person})`,false,true):''}</div>`:'<p class="muted">Select a message to read it.</p>'}</div></div>`;
}

/* ---------- Career: current job, raises, batch applications ---------- */
function currentJobCard(){
  if(!s.job)return '';
  let j=s.job,tenure=s.day-(j.startDay??s.day),wait=(j.nextRaiseAsk||0)>s.day;
  return `<div class="card" style="margin-bottom:14px"><div class="card-h"><div><h2 style="margin:0">${esc(j.name)}</h2><small>${esc(company(j.company)?.name||'Employer')} · ${esc(j.field||'General')}</small></div><span class="pill">Employed</span></div>${metricGrid([['Pay',money(j.pay)+'/day',compact(j.pay*260)+' a year'],['Tenure',tenure<60?tenure+' days':Math.floor(tenure/30)+' months'],['Raise odds today',pct(E.raiseChance(s)),'Tenure, knowledge, reputation, mood'],['Next promotion',esc(E.promoteTitle(j.name)),'Promotions come with experience']])}<div class="actions">${btn(wait?'Ask again on '+dateLabel(j.nextRaiseAsk):'Ask for a raise · 1 day','askForRaise()',wait,true)}${btn('Resign','quit()')}</div></div>`;
}
function askForRaise(){let r=E.askRaise(s);if(!r)return;if(r.chance!=null)E.tick(s);if(r.chance==null)toast('Not yet',r.text,'warn');render()}
function applyBest(){
  if(s.study||E.active(s))return;
  let jobs=E.jobBoard(s).filter(j=>j.chance>0&&(careerField==='All'||j.field===careerField)&&!s.applications.some(a=>a.id===j.id)).sort((a,b)=>b.chance*b.pay-a.chance*a.pay).slice(0,5);
  if(!jobs.length)return toast('No new matches','You have applied to every eligible opening on this board.','warn');
  for(const j of jobs)s.applications.push({...j,status:'Pending',due:s.day+2+Math.floor(E.rand(s)*5)});
  E.tick(s);toast('Applied to '+jobs.length+' job'+(jobs.length>1?'s':''),jobs.map(j=>j.name).join(', '),'info');render();
}

/* ---------- Banking: accounts, credit, loans, index fund, automation ---------- */
function nextDue(){let r=(15-s.day%30+30)%30;return s.day+(r||30)}
function gauge(score){let p=(score-300)/550;return `<div style="position:relative;height:12px;border-radius:6px;background:linear-gradient(90deg,var(--red),var(--amber) 45%,var(--green));margin:10px 0 4px"><i style="position:absolute;left:calc(${p*100}% - 7px);top:-3px;width:14px;height:18px;border-radius:4px;background:var(--text);border:2px solid var(--panel)"></i></div><div class="row muted" style="font-size:11px"><span>300</span><span>580</span><span>670</span><span>740</span><span>850</span></div>`}
function bankingView(){
  let c=E.credit(s),score=c.score,cf=s.creditFile||{missed:0,history:0},util=s.debt/Math.max(2000,c.income*.3),x=s.index||{units:0,cost:0},iv=E.indexValue(s),a=s.auto||{buffer:2000,investPct:0,sweep:false,payDebt:false};
  let h=`<div class="dash"><div>`;
  h+=`<div class="card" style="margin-bottom:14px"><div class="card-h"><h2>Accounts</h2><small>Each transfer takes a day</small></div>${row('Checking',money(s.cash))}${row('Savings',money(s.savings)+` <small class="muted">earning ${pct(s.market.rate)}</small>`)}<div class="actions" style="margin-top:10px"><input id="amount" type="number" min="1" value="${Math.max(100,Math.round(s.cash/2))}">${btn('Deposit',"bank('deposit')")}${btn('Withdraw',"bank('withdraw')")}${btn('Deposit all',"bank('depositAll')",s.cash<1)}</div></div>`;
  h+=`<div class="card" style="margin-bottom:14px"><div class="card-h"><h2>Loans</h2><small>Minimum payments are drawn on the 15th of each 30-day cycle</small></div>${row('Personal loan',money(s.debt)+(s.debt>0?` <small class="muted">${pct(c.rate)} APR</small>`:''))}${s.debt>0?row('Minimum payment',money(E.minimumPayment(s))+' · due '+dateLabel(nextDue())):''}${row('Student loans',money(s.studentDebt))}${s.studentDebt>0?row('Student minimum',s.study?'Deferred while studying':money(E.studentPayment(s))+' · due '+dateLabel(nextDue())):''}${row('Available credit',money(c.limit))}<p class="muted" style="font-size:12.5px">Approval depends on documented income, existing payments, collateral and your credit score.</p><div class="actions">${btn('Borrow',"bank('borrow')")}${btn('Repay personal',"bank('repay')",!s.debt)}${btn('Repay all personal',"bank('repayAll')",!s.debt||!s.cash)}${btn('Repay student',"bank('student')",!s.studentDebt)}${btn('Repay all student',"bank('studentAll')",!s.studentDebt||!s.cash)}</div><small class="muted">Uses the amount in the Accounts box.</small></div>`;
  h+=indexCardHtml();
  h+=`</div><div>`;
  h+=`<div class="card" style="margin-bottom:14px"><div class="card-h"><h2>Credit score</h2><span class="pill ${score>=740?'':score>=670?'blue':score>=580?'amber':'red'}">${E.creditBand(score)}</span></div><div style="font-size:40px;font-weight:750;font-variant-numeric:tabular-nums">${score}</div>${gauge(score)}${row('Payment history',cf.missed>.5?`<span class="loss">${Math.round(cf.missed)} recent missed payment${Math.round(cf.missed)>1?'s':''}</span>`:'<span class="gain">On time</span>')}${row('Credit history',Math.floor((cf.history||0)/30)+' months of active credit')}${row('Debt vs. income',`<span class="${util>.6?'loss':util>.3?'':'gain'}">${pct(util)}</span>`)}${row('Personal loan rate offered',pct(c.rate))}${row('Mortgage rate adjustment',signed(E.creditSpread(s),pct))}<p class="muted" style="font-size:12.5px">Pay on time, keep balances low relative to income, and let your history grow. Better scores mean cheaper loans and mortgages.</p></div>`;
  h+=`<div class="card"><div class="card-h"><h2>Payday automation</h2><span class="pill ${a.sweep||a.investPct>0||a.payDebt?'':'gray'}">${a.sweep||a.investPct>0||a.payDebt?'On':'Off'}</span></div><p class="muted" style="margin-top:0;font-size:12.5px">Runs automatically after every paycheck, in this order.</p><label class="row item"><span>Keep in checking</span><input id="autoBuffer" type="number" min="0" step="100" value="${Math.round(a.buffer??2000)}"></label><label class="row item"><span>1. Pay down personal debt above that buffer</span><input id="autoDebt" type="checkbox" ${a.payDebt?'checked':''}></label><label class="row item"><span>2. Invest this share of each paycheck in the index fund</span><select id="autoInvest">${[0,.05,.1,.15,.2,.3,.5].map(v=>`<option value="${v}" ${Math.abs((a.investPct||0)-v)<1e-9?'selected':''}>${v?pct(v):'Off'}</option>`).join('')}</select></label><label class="row item"><span>3. Sweep cash above the buffer into savings</span><input id="autoSweep" type="checkbox" ${a.sweep?'checked':''}></label><div class="actions" style="margin-top:10px">${btn('Save automation','saveAuto()',false,true)}</div></div>`;
  return h+`</div></div>`;
}
function indexBuy(){let v=+$('idxAmt').value;if(!E.investIndex(s,v))return alert('Enter an amount up to your checking balance.');E.log(s,'Invested '+money(v)+' in the MCX index fund');toast('Invested',money(v)+' in the index fund','info');render()}
function indexSell(all){let v=all?E.indexValue(s):+$('idxAmt').value;if(!E.sellIndex(s,v))return alert('Enter an amount up to your index fund value.');E.log(s,'Sold '+money(v)+' of the MCX index fund');toast('Sold',money(v)+' of the index fund','info');render()}
function saveAuto(){let b=+$('autoBuffer').value;if(!Number.isFinite(b)||b<0)return alert('Enter a non-negative buffer.');s.auto={buffer:b,payDebt:$('autoDebt').checked,investPct:+$('autoInvest').value,sweep:$('autoSweep').checked};toast('Automation saved','It runs after your next paycheck.','info');render()}

/* ---------- Cash flow ---------- */
let cfRange=12;
const monthLabel=k=>new Date(Date.UTC(Math.floor(k/12),k%12,1)).toLocaleDateString('en-US',{month:'short',year:'2-digit',timeZone:'UTC'});
function flowBars(L){
  let W=600,H=170,n=L.length,max=Math.max(1,...L.map(m=>Math.max(E.ledgerTotal(m,'in'),E.ledgerTotal(m,'out')))),gw=W/n,bw=Math.max(3,Math.min(18,gw*.32));
  let bars=L.map((m,i)=>{let a=E.ledgerTotal(m,'in'),b=E.ledgerTotal(m,'out'),x=i*gw+gw/2;return `<g><title>${monthLabel(m.k)} · in ${money(a)} · out ${money(b)} · net ${signed(a-b)}</title><rect x="${x-bw-1}" y="${H-a/max*(H-10)}" width="${bw}" height="${a/max*(H-10)}" rx="2" fill="var(--green)"/><rect x="${x+1}" y="${H-b/max*(H-10)}" width="${bw}" height="${b/max*(H-10)}" rx="2" fill="var(--red)" opacity=".8"/></g>`}).join('');
  let labels=L.map((m,i)=>i%Math.ceil(n/12)===0?`<span style="position:absolute;left:${(i+.5)/n*100}%;transform:translateX(-50%)">${monthLabel(m.k)}</span>`:'').join('');
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="width:100%;height:190px;display:block">${[.25,.5,.75].map(f=>`<path d="M0 ${H-f*(H-10)}H${W}" stroke="var(--line)" vector-effect="non-scaling-stroke"/>`).join('')}${bars}</svg><div style="position:relative;height:16px;font-size:11px;color:var(--muted)">${labels}</div><div class="legend" style="grid-template-columns:auto auto;justify-content:start;gap:4px 18px"><span><span><em style="background:var(--green)"></em>Money in</span></span><span><span><em style="background:var(--red)"></em>Money out</span></span></div>`;
}
function cashFlowView(){
  let all=s.ledger||[];if(!all.length)return '<p class="muted">Your monthly money in and out appears here after your first transactions.</p>';
  let L=all.slice(-cfRange),done=all.filter(m=>m.k<E.monthKey(s.day)),last=done.at(-1)||all.at(-1),inT=E.ledgerTotal(last,'in'),outT=E.ledgerTotal(last,'out'),cover=E.passiveCoverage(s);
  let h=`<p class="muted">Every dollar that entered or left your accounts. Buying stocks, property down payments and transfers between your own accounts are not spending.</p>`;
  h+=metricGrid([['Money in · '+monthLabel(last.k),money(inT)],['Money out · '+monthLabel(last.k),money(outT)],['Net',`<span class="${cls(inT-outT)}">${signed(inT-outT)}</span>`],['Savings rate',inT>0?pct((inT-outT)/inT):'—','Share of income kept'],['Passive coverage',pct(cover),'Dividends, interest and rent vs. spending']]);
  h+=`<div class="card" style="margin-bottom:14px"><div class="card-h"><h2>Monthly cash flow</h2><div class="range">${[[6,'6M'],[12,'1Y'],[24,'2Y'],[60,'5Y']].map(([n,l])=>`<button class="${cfRange===n?'on':''}" onclick="cfRange=${n};render()">${l}</button>`).join('')}</div></div>${flowBars(L)}</div>`;
  for(const dir of ['in','out']){
    let cats=[...new Set(L.flatMap(m=>Object.keys(m[dir])))],tot=k=>L.reduce((v,m)=>v+(m[dir][k]||0),0);cats.sort((a,b)=>tot(b)-tot(a));
    let grand=cats.reduce((v,k)=>v+tot(k),0);
    h+=`<h2 style="margin-top:18px">${dir==='in'?'Income':'Spending'} by category</h2>`+table(['Category',monthLabel(last.k),'Monthly average','Total','Share'],cats.map(k=>[k,money(last[dir][k]||0),money(tot(k)/L.length),money(tot(k)),`<div class="meter" style="margin:0;width:90px;display:inline-block;vertical-align:middle"><i style="width:${grand?tot(k)/grand*100:0}%;${dir==='out'?'background:var(--red)':''}"></i></div> ${pct(grand?tot(k)/grand:0)}`]));
  }
  return h;
}

/* ---------- Year in review ---------- */
function showReview(year){
  let r=(s.yearReviews||[]).find(x=>x.year===year);if(!r)return;
  let inc=Object.values(r.income).reduce((a,b)=>a+b,0),sp=Object.values(r.spending).reduce((a,b)=>a+b,0),d=r.endWorth-r.startWorth,top=o=>Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,4);
  openModal(`<small style="letter-spacing:1px">YEAR IN REVIEW</small><h1 style="font-size:30px;margin:2px 0 6px">${r.year}</h1><p class="muted" style="margin-top:0">Age ${r.age-1} → ${r.age} · ${esc(r.job)} · credit score ${r.score}${r.partial?' · partial year (tracking began mid-year)':''}</p>${metricGrid([['Net worth',compact(r.endWorth),`<span class="${cls(d)}">${signed(d,compact)}</span>`],['Earned',compact(inc)],['Spent',compact(sp)],['Saved',inc>0?pct((inc-sp)/inc):'—']])}<div class="dash" style="gap:16px"><div><h3 style="margin-top:0">Where it came from</h3>${top(r.income).map(([k,v])=>row(k,money(v))).join('')||'<small class="muted">No income</small>'}</div><div><h3 style="margin-top:0">Where it went</h3>${top(r.spending).map(([k,v])=>row(k,money(v))).join('')||'<small class="muted">No spending</small>'}</div></div>${r.milestones.length?`<h3>Milestones</h3><p>${r.milestones.map(m=>'🏆 '+esc(m)).join('<br>')}</p>`:''}<p class="muted" style="font-size:12.5px">${r.events} life event${r.events===1?'':'s'} this year. Past reviews are on your Profile.</p><div class="actions" style="justify-content:flex-end">${btn('Continue','closeModal()',false,true)}</div>`);
}
function reviewList(){let r=(s.yearReviews||[]).slice().reverse();if(!r.length)return '';return `<h2>Years in review</h2>`+table(['Year','Age','Net worth','Change',''],r.map(x=>[x.year,x.age,money(x.endWorth),`<span class="${cls(x.endWorth-x.startWorth)}">${signed(x.endWorth-x.startWorth)}</span>`,btn('Open',`showReview(${x.year})`)]))+'<hr>'}

/* ---------- v0.16: People, relationships and reputation ---------- */
let peopleSection='Circle',personOpen=null,socialNote=null;
const KIND_ORDER=['partner','family','friend','work','mentor','contact'];
const KIND_LABEL={partner:'Partner',family:'Family',friend:'Friends',work:'Work',mentor:'Mentors',contact:'Network'};
const initials=n=>n.split(' ').map(x=>x[0]).slice(0,2).join('');
const bondMeter=b=>`<div class="meter ${b<22?'red':b<40?'amber':''}"><i style="width:${Math.round(b)}%"></i></div>`;
function lastSeen(r){let d=s.day-r.last;return d<=0?'today':d===1?'yesterday':d<14?d+' days ago':d<60?Math.round(d/7)+' weeks ago':Math.round(d/30)+' months ago'}
function peopleAlerts(){
  if(!s.relations)return [];let a=[];
  for(const r of s.relations){
    let first=r.name.split(' ')[0];
    if(r.kind==='partner'&&r.stage!=='married'&&r.bond<30)a.push({r,title:`${first} feels distant`,detail:'The relationship is at risk.'});
    else if(r.stage==='married'&&r.bond<40)a.push({r,title:`Strain with ${first}`,detail:'Spend time together.'});
  }
  return a;
}
function socialAct(id,key,ok){
  let r=E.relById(s,id);if(!r)return;
  let guard={propose:['Propose to '+r.name.split(' ')[0]+'?','The ring costs money and they may say no. A refusal hurts the relationship.','Propose'],wedding0:['Courthouse wedding?','A quiet ceremony. You will be married.','Get married'],wedding1:['Small wedding?','Family and close friends. You will be married.','Get married'],wedding2:['Big wedding?','The whole circle. It is expensive. You will be married.','Get married'],breakup:['End the relationship?','This cannot be undone.','End it'],help3:['Give a large gift?','This is a substantial amount of money.','Give']};
  if(guard[key]&&!ok)return ask(guard[key][0],guard[key][1],()=>socialAct(id,key,true),guard[key][2]);
  let res=E.relate(s,id,key);
  if(!res.ok){toast('Not possible',res.text,'warn');return}
  socialNote={id,text:res.text};if(res.gone)personOpen=null;
  if(res.days>0)E.tick(s,'rest',res.days);
  render();
}
function socialMeet(key){
  let res=E.meetPeople(s,key);if(!res.ok){toast('Not possible',res.text,'warn');return}
  socialNote={id:null,text:res.text,made:res.made};if(res.days>0)E.tick(s,'rest',res.days);render();
}
function setPeople(sec){peopleSection=sec;personOpen=null;socialNote=null;render()}
function noteCard(){
  if(!socialNote)return '';let n=socialNote;socialNote=null;
  return `<div class="notice" style="margin-bottom:12px">${esc(n.text)}${(n.made||[]).map(id=>` <button class="link" onclick="personOpen=${id};render()">Open profile</button>`).join('')}</div>`;
}
function personCard(r){
  let tag=r.kind==='partner'?({dating:'Dating',together:'Together',engaged:'Engaged',married:'Married'})[r.stage]:'';
  let alert=r.bond<22&&r.kind!=='contact'&&r.kind!=='friend'?'<span class="pill red">Fading</span>':'';
  return `<button class="pcard" onclick="personOpen=${r.id};render()"><span class="avatar k-${r.kind}">${esc(initials(r.name))}</span><span class="pc-main"><b>${esc(r.name)}</b><small>${esc(r.role)}${tag?' · '+tag:''}</small>${bondMeter(r.bond)}<small class="muted">${E.bondLabel(r.bond)} · ${lastSeen(r)}</small></span>${alert}</button>`;
}
function profileCard(r){
  let f=E.knownFacts(s,r),first=r.name.split(' ')[0],h='';
  h+=`<div class="card" style="margin-bottom:14px"><div class="card-h"><h2>About ${esc(first)}</h2><small class="muted">${f.tier>=3?'You know them well':f.tier>=2?'You know them fairly well':f.tier>=1?'You know the basics':'You have just met'}</small></div>`;
  h+=row('Occupation',esc(f.title||'Unknown')+(f.employer?` at ${esc(f.employer)}`:''));
  if(f.region)h+=row('Lives in',esc(f.region));
  if(f.tier>=2){h+=row('Net worth',money(f.wealth));if(f.stake>0&&f.employer)h+=row('Ownership',`${(f.stake*100).toFixed(f.stake<.001?3:2)}% of ${esc(f.employer)}`)}
  else if(f.tier>=1)h+=row('Net worth',esc(f.band)+' <small class="muted">(estimate)</small>');
  else h+=`<p class="muted" style="margin:8px 0 0;font-size:12.5px">Spend time together to learn about their finances and who they know.</p>`;
  if(f.canHire&&!s.job&&!s.study)h+=row('Could refer you',`about ${Math.round(f.hireChance*100)}% chance${r.bond<30?' (closer ties help)':''}`);
  else if(f.employer&&!s.job&&!s.study)h+=row('Could refer you',`a lower chance, they are not in a hiring role`);
  if(f.tier>=3){
    h+=`<h3 style="margin-top:12px">Who they know</h3>`;
    if(!f.knows.length)h+='<p class="muted" style="margin:0;font-size:12.5px">Nobody useful that you have not already met.</p>';
    else h+=f.knows.map(k=>{let cd=((s.introCd||{})[k.id]||0)>s.day,act=E.relActions(s,r).find(a=>a.key==='intro');return `<div class="item row"><span><b>${esc(k.name)}</b><br><small class="muted">${esc(k.role||'')}${k.company?' · '+esc(k.company):''} · about ${Math.round(k.chance*100)}% they agree</small></span>${btn('Ask for intro',`socialAct(${r.id},'introTo:${k.id}')`,cd||!act?.ok)}</div>`}).join('');
  }else if(f.tier>=1)h+=`<p class="muted" style="margin:10px 0 0;font-size:12.5px">Get closer (bond 60) to learn who they know and ask for introductions.</p>`;
  return h+'</div>';
}
function personDetail(r){
  let acts=E.relActions(s,r),first=r.name.split(' ')[0],groups={time:'Spend time',give:'Give',ask:'Ask a favor',milestone:'Milestones',danger:''};
  let tag=r.kind==='partner'?({dating:'Dating',together:'Together',engaged:'Engaged',married:'Married'})[r.stage]:KIND_LABEL[r.kind];
  let by=r.introducedBy?E.relById(s,r.introducedBy):null;
  let h=`<div class="row" style="align-items:center;margin-bottom:12px"><button class="link" onclick="personOpen=null;render()">← Everyone</button><span></span></div>`;
  h+=noteCard();
  h+=`<div class="card" style="margin-bottom:14px"><div class="row" style="gap:14px;align-items:center;justify-content:flex-start"><span class="avatar big k-${r.kind}">${esc(initials(r.name))}</span><div style="flex:1"><h2 style="margin:0">${esc(r.name)}</h2><small class="muted">${esc(r.role)} · ${esc(tag)} · age ${r.age} · ${esc(r.trait)}</small></div><div style="text-align:right"><b style="font-size:20px">${Math.round(r.bond)}</b><small class="muted"> / 100</small><br><small>${E.bondLabel(r.bond)}</small></div></div>${bondMeter(r.bond)}${row('Last contact',lastSeen(r))}${row('Known since',dateLabel(r.met))}${by?row('Introduced by',`<button class="link" onclick="personOpen=${by.id};render()">${esc(by.name)}</button>`):''}${r.given?row('You have given',money(r.given)):''}${r.flags?.living?row('Living together','Yes'):''}</div>`;
  h+=profileCard(r);
  for(const [g,label] of Object.entries(groups)){
    let list=acts.filter(a=>a.group===g);if(!list.length)continue;
    h+=(label?`<h3>${label}</h3>`:'<h3 style="margin-top:18px"></h3>')+`<div class="acts">${list.map(a=>`<button class="act ${g==='danger'?'danger':''}" ${a.ok?'':'disabled'} onclick="socialAct(${r.id},'${a.key}')"><b>${esc(a.label)}</b><small>${a.cost?money(a.cost)+' · ':''}${a.days?a.days+' day'+(a.days>1?'s':'')+' · ':''}${esc(a.ok?a.desc:a.why)}</small></button>`).join('')}</div>`;
  }
  if(r.log?.length)h+=`<h3>History with ${esc(first)}</h3>`+r.log.map(l=>`<div class="item row"><span>${esc(l.text)}</span><small class="muted">${dateLabel(l.day)}</small></div>`).join('');
  return h;
}
function circleView(){
  let rels=s.relations,h='';
  let al=peopleAlerts();
  if(al.length)h+=`<div class="card" style="margin-bottom:14px"><h2>Needs attention</h2>${al.map(a=>`<div class="item row"><span><b>${esc(a.title)}</b><br><small class="muted">${esc(a.detail)}</small></span><button onclick="personOpen=${a.r.id};render()">Open</button></div>`).join('')}</div>`;
  for(const k of KIND_ORDER){
    let list=rels.filter(r=>r.kind===k).sort((a,b)=>b.bond-a.bond);if(!list.length)continue;
    h+=`<h2 style="margin-top:18px">${KIND_LABEL[k]} <small class="muted">${list.length}</small></h2><div class="pgrid">${list.map(personCard).join('')}</div>`;
  }
  if(!rels.some(r=>r.kind==='partner'))h+=`<p class="muted" style="margin-top:16px">You are single. <button class="link" onclick="setPeople('Meet')">Meet people</button> to find someone.</p>`;
  return h;
}
function meetView(){
  let h=`<p class="muted" style="margin-top:0">Your circle has ${s.relations.length} of 40 possible people. Each outing takes a day. Friendships fade without effort, so keep up with the people who matter.</p><div class="acts">`;
  h+=E.meetOptions(s).map(o=>`<button class="act" ${o.ok?'':'disabled'} onclick="socialMeet('${o.key}')"><b>${esc(o.label)}</b><small>${o.cost?money(o.cost)+' · ':'Free · '}${o.days} day · ${esc(o.ok?o.desc:o.why)}</small></button>`).join('');
  return h+'</div>';
}
function tierProgress(v,tiers){let next=tiers.find(t=>v<t[0]);return next?`<small class="muted">${(next[0]-v).toFixed(1)} to ${next[1]}</small>`:'<small class="muted">Highest tier</small>'}
function reputationView(){
  let rep=s.reputation||0,ch=s.character??50,boss=E.bossRel(s),net=E.networkScore(s),da=E.dealAccess(s);
  let h=`<div class="dash"><div class="card"><div class="card-h"><h2>Professional reputation</h2><span class="pill">${E.repTier(rep)}</span></div><div style="font-size:30px;font-weight:700">${rep.toFixed(1)}</div>${tierProgress(rep,[[8,'Emerging'],[20,'Established'],[40,'Respected'],[65,'Prominent'],[90,'Renowned']])}<p class="muted" style="font-size:12.5px">Earned through your work, businesses, public speaking and who you know. It opens doors.</p>${row('Hiring chance bonus','+'+Math.min(10,rep/6).toFixed(1)+' points')}${row('Raise odds from reputation','+'+(rep/250*100).toFixed(1)+' points')}${row('Private deal access score',da.score.toFixed(1))}${row('Network strength',net.toFixed(1)+' ('+s.relations.filter(r=>['work','mentor','contact'].includes(r.kind)).length+' professionals)')}</div>`;
  h+=`<div class="card"><div class="card-h"><h2>Character</h2><span class="pill ${ch<45?'amber':'blue'}">${E.characterTier(ch)}</span></div><div style="font-size:30px;font-weight:700">${ch.toFixed(0)}</div>${tierProgress(ch,[[28,'Questionable'],[45,'Decent'],[65,'Trusted'],[85,'Beyond reproach']])}<p class="muted" style="font-size:12.5px">How people judge your honesty and kindness. It builds slowly and breaks quickly.</p>${row('Referral success','+'+(((ch-50)/250)*100).toFixed(1)+' points')}${row('Raise odds from character',(((ch-50)/600)*100>=0?'+':'')+(((ch-50)/600)*100).toFixed(1)+' points')}${boss?row('Manager relationship',`<button class="link" onclick="personOpen=${boss.id};tab='People';peopleSection='Circle';render()">${E.bondLabel(boss.bond)} (${Math.round(boss.bond)})</button> · +${(boss.bond/450*100).toFixed(1)} raise points`):row('Manager relationship','No current job')}</div></div>`;
  h+=`<h2 style="margin-top:18px">How to build it</h2><div class="acts"><div class="act static"><b>Show up for people</b><small>Calls, coffee and thoughtful gifts keep bonds strong. Relationships are optional, but people you stay close to open doors.</small></div><div class="act static"><b>Be honest and generous</b><small>Return what is not yours, help family, give to charity and give honest advice.</small></div><div class="act static"><b>Do visible work</b><small>Lead projects, speak at events, attend conferences and build a business.</small></div><div class="act static"><b>Know the right people</b><small>Mentors, managers and investors open doors. Ask them for referrals and introductions once you are close.</small></div></div>`;
  let log=s.repLog||[];
  h+=`<h2 style="margin-top:18px">Recent changes</h2>`+(log.length?table(['When','','Change','Because'],log.slice(0,14).map(x=>[dateLabel(x.day),x.kind==='char'?'<span class="pill blue">Character</span>':'<span class="pill">Reputation</span>',`<span class="${cls(x.d)}">${x.d>0?'+':''}${x.d}</span>`,esc(x.why)])):'<p class="muted">Nothing yet. Your choices will show up here.</p>');
  return h;
}
function peopleView(){
  E.ensureRelations(s);
  let rels=s.relations,partner=E.partnerOf(s),close=E.closeCount(s);
  let h=metricGrid([['Circle',rels.length+' people'],['Close bonds',close],['Partner',partner?esc(partner.name.split(' ')[0])+' · '+({dating:'dating',together:'together',engaged:'engaged',married:'married'})[partner.stage]:'Single'],['Reputation',E.repTier(s.reputation||0)],['Character',E.characterTier(s.character??50)]]);
  h+=`<div class="actions" style="margin:12px 0">${[['Circle','Your circle'],['Meet','Meet people'],['Reputation','Reputation']].map(([k,l])=>btn(l,`setPeople('${k}')`,false,peopleSection===k&&personOpen==null)).join('')}</div>`;
  let r=personOpen!=null?E.relById(s,personOpen):null;if(personOpen!=null&&!r)personOpen=null;
  if(r)return h+personDetail(r);
  h+=noteCard();
  return h+(peopleSection==='Circle'?circleView():peopleSection==='Meet'?meetView():reputationView());
}

/* ---------- v0.16: Index fund card shared by Banking and Portfolio ---------- */
function indexCardHtml(){
  let x=s.index||{units:0,cost:0},iv=E.indexValue(s);
  return `<div class="card"><div class="card-h"><h2>MCX index fund</h2><span class="pill blue">0.05% fee · ~1.6% dividend</span></div><p class="muted" style="margin-top:0;font-size:12.5px">Owns the whole market in one fund. Trades instantly at today’s index level, any day.</p>${row('Fund price',money(E.indexPrice(s)))}${row('Your holding',money(iv)+(x.units?` <small class="muted">${x.units.toFixed(3)} units</small>`:''))}${x.units?row('Gain / loss',`<span class="${cls(iv-x.cost)}">${signed(iv-x.cost)} (${signed(x.cost?iv/x.cost-1:0,pct)})</span>`):''}<div class="actions" style="margin-top:10px"><input id="idxAmt" type="number" min="1" value="${Math.max(0,Math.floor(Math.min(s.cash,1000)))}">${btn('Invest','indexBuy()',s.cash<1,true)}${btn('Sell','indexSell()',iv<1)}${btn('Sell all','indexSell(true)',iv<1)}</div></div>`;
}

/* ---------- v0.16: Real estate ---------- */
let reMode='Overview',reRegion='All',reSort='price',reOnlyAffordable=false;
const HOME_SPECS={'Studio condo':[0,1,520],'Starter home':[2,1,1100],'Townhouse':[3,2,1500],'Family home':[4,3,2300],'Luxury condo':[2,2,1300],'Suburban home':[3,2,1900],'Lake house':[3,2,1800],'Executive home':[5,4,3500],'Duplex':[2,1,1000],'Fourplex':[2,1,850],'Small apartment building':[2,1,800],'Apartment complex':[2,1,800]};
function homeSpecs(p){let h=HOME_SPECS[p.type]||[2,1,1000];return {beds:h[0],baths:h[1],sqft:h[2]}}
function reQuote(p,primary,dp){
  let down=p.value*dp/100,loan=p.value-down,rate=s.market.rate+(primary?.018:.027),r=rate/365,payment=loan>0?loan*r/(1-Math.pow(1+r,-10950)):0,closing=p.value*.025,pmi=primary&&dp<20?loan*.005/12:0;
  let existing=s.properties.reduce((v,x)=>v+(x.loan>0?x.payment||0:0)*365/12,0)+s.debt*.025+s.studentDebt*.012,income=E.credit(s).income/12,expectedRent=primary?0:p.rent*p.unitCount*.65,monthly=payment*365/12;
  let noi=p.rent*p.unitCount*.88-p.value*.022/12,dscr=monthly>0?noi/monthly:Infinity;
  let eligible=s.cash>=down+closing&&(loan<1||income+expectedRent>0&&existing+monthly+pmi<=(income+expectedRent)*.43||!primary&&dp>=25&&dscr>=1.25);
  return {down,loan,rate,monthly,closing,pmi,eligible,cash:down+closing,carry:p.value*.022/12,noi,dscr};
}
const reHasPrimary=()=>s.properties.some(p=>p.primary);
function reTabs(){
  return `<div class="actions" style="margin-bottom:14px">${[['Overview','Overview'],['Buy','Buy a home'],['Invest','Invest'],['Markets','Markets']].map(([k,l])=>btn(l,`reMode='${k}';render()`,false,reMode===k)).join('')}</div>`;
}
function housingPanel(){
  let home=s.properties.find(p=>p.primary),where=home?esc(home.name):s.lease?'Renting in '+esc(s.lease.region):'Living with family';
  let note=home?'You own your home.':s.lease?`${money(s.lease.rent)}/month${s.lease.roommate?' (shared)':''} · lease renews ${dateLabel(s.lease.expires)}`:'Supported housing costs you nothing but offers no independence.';
  return `<h2 style="margin-top:0">Where you live</h2><div class="card" style="margin-bottom:14px"><div class="row"><span><b style="font-size:17px">${where}</b><br><small class="muted">${note}</small></span><span class="actions">${!home?btn(s.lease?'Change rental':'Rent a home','leaseForm()'):''}${s.lease?btn('Move back with family',"ask('Move back with family?','Your lease ends and your rent stops. You lose independence.',()=>endLease(),'Move back')"):''}${!home?btn('Buy a home to live in',"reMode='Buy';render()",false,true):''}</span></div></div>${reTabs()}`;
}
function reOverview(){
  let own=s.properties,eq=own.reduce((v,p)=>v+p.value-p.loan,0),val=own.reduce((v,p)=>v+p.value,0),debt=own.reduce((v,p)=>v+p.loan,0);
  let h='';
  if(own.length)h+=metricGrid([['Property value',money(val)],['Mortgages',money(debt)],['Equity',money(eq)],['Properties',own.length]]);
  h+=`<h2 style="margin-top:18px">Your properties</h2>${own.map(propertyPanel).join('')||'<p class="muted">You do not own any property yet. Use <b>Buy a home</b> to live in one, or <b>Invest</b> to buy rental property.</p>'}`;
  if(!own.length)h+=`<div class="card" style="margin-top:14px"><h2>How it works</h2>${row('Buy a home','Where you will live. 5% down, mortgage insurance may apply. Your lease ends when you buy.')}${row('Invest','Rental property. 20% down. Tenants pay rent and you cover costs. You do not live there.')}${row('Closing costs','About 2.5% of the price, paid at purchase.')}${row('Carrying costs','About 2.2% of value per year for tax, insurance and upkeep.')}</div>`;
  return h;
}
function reFilters(){
  return `<div class="actions" style="margin-bottom:10px"><select onchange="reRegion=this.value;render()">${['All',...Object.keys(s.regions)].map(r=>`<option ${r===reRegion?'selected':''}>${r}</option>`).join('')}</select><select onchange="reSort=this.value;render()"><option value="price" ${reSort==='price'?'selected':''}>Lowest price</option><option value="yield" ${reSort==='yield'?'selected':''}>Highest yield</option></select><label class="row" style="gap:6px;font-size:13px"><input type="checkbox" ${reOnlyAffordable?'checked':''} onchange="reOnlyAffordable=this.checked;render()">I can qualify</label></div>`;
}
function reBuy(){
  if(reHasPrimary())return `<div class="notice">You already own a home to live in. Sell it first from <button class="link" onclick="reMode='Overview';render()">Overview</button>, or use <button class="link" onclick="reMode='Invest';render()">Invest</button> to buy a rental.</div>`;
  let list=propertyBoard().filter(p=>p.unitCount===1&&(reRegion==='All'||p.region===reRegion)).map(p=>({p,q:reQuote(p,true,5)}));
  if(reOnlyAffordable)list=list.filter(x=>x.q.eligible);
  list.sort((a,b)=>a.p.value-b.p.value);
  return `<p class="muted" style="margin-top:0">These homes are <b>for you to live in</b>. Buying one ends your lease and you move in right away. Minimum 5% down, plus about 2.5% closing costs.</p>${reFilters()}`+(list.length?table(['Home','Size','Price','Cash to close','Est. monthly','Mortgage fit',''],list.map(({p,q})=>{let sp=homeSpecs(p);return [`<b>${esc(p.name)}</b><br><small class="muted">${p.condition}</small>`,`${sp.beds||'Studio'}${sp.beds?' bd':''} · ${sp.baths} ba<br><small class="muted">${sp.sqft.toLocaleString()} sqft · ${money(p.value/sp.sqft)}/sqft</small>`,money(p.value),money(q.cash),money(q.monthly+q.pmi+q.carry)+'<br><small class="muted">at 5% down incl. upkeep</small>',q.eligible?'<span class="pill">Likely</span>':'<span class="pill red">Out of reach</span>',btn('Review','buyProperty(\''+p.listingId+'\',\'primary\')')]})):'<p class="muted">No homes match. Try another region or clear the filter.</p>');
}
function reInvest(){
  let list=propertyBoard().filter(p=>reRegion==='All'||p.region===reRegion).map(p=>({p,q:reQuote(p,false,20)}));
  if(reOnlyAffordable)list=list.filter(x=>x.q.eligible);
  list.sort((a,b)=>reSort==='yield'?b.p.rent*b.p.unitCount/b.p.value-a.p.rent*a.p.unitCount/a.p.value:a.p.value-b.p.value);
  return `<p class="muted" style="margin-top:0">These are <b>investment properties</b>. You will not live here and you keep paying for your own housing. Tenants pay rent. Minimum 20% down.</p>${reFilters()}`+(list.length?table(['Property','Price','Units','Rent / unit','Gross yield','Cap rate','Cash to close',''],list.map(({p,q})=>[`<b>${esc(p.name)}</b><br><small class="muted">${p.condition}</small>`,money(p.value),p.unitCount,money(p.rent),pct(p.rent*p.unitCount*12/p.value),pct(q.noi*12/p.value),q.eligible?money(q.cash):`<span class="muted">${money(q.cash)}</span> <span class="pill red">Out of reach</span>`,btn('Analyze','buyProperty(\''+p.listingId+'\',\'rental\')')])):'<p class="muted">No properties match.</p>');
}
function reMarkets(){
  return `<h2 style="margin-top:0">Regional markets</h2>`+table(['Region','Growth outlook','Vacancy','Price index'],Object.entries(s.regions).map(([n,r])=>[n,pct(r.growth),pct(r.vacancy),r.priceIndex.toFixed(2)]))+`<p class="muted">Growth outlook and vacancy move prices and rents over time. New listings arrive every month.</p>`;
}
function realEstateView(){return reMode==='Buy'?reBuy():reMode==='Invest'?reInvest():reMode==='Markets'?reMarkets():reOverview()}
function buyProperty(id,purpose){
  let p=propertyBoard().find(p=>p.listingId===id);if(!p)return alert('Listing has expired. Refresh the property list.');
  if(purpose==='primary'&&(reHasPrimary()||p.unitCount!==1))return alert('You cannot buy this as your home.');
  propertyPending=p;let primary=purpose==='primary',min=primary?5:20,sp=homeSpecs(p);
  let banner=primary?`<div class="notice" style="border-left:4px solid var(--accent)"><b>🏠 You are buying a home to live in.</b><br>You move in right away${s.lease?' and your lease ends':''}. This property will not earn rent.</div>`:`<div class="notice" style="border-left:4px solid var(--blue)"><b>📈 You are buying an investment property.</b><br>You will <b>not</b> live here. Tenants pay rent and you cover costs and the mortgage. You keep paying for your own housing.</div>`;
  let other=primary?(p.unitCount>=1?`<button class="link" onclick="buyProperty('${id}','rental')">Buy this as an investment instead</button>`:''):(!reHasPrimary()&&p.unitCount===1?`<button class="link" onclick="buyProperty('${id}','primary')">Buy this to live in instead</button>`:'');
  $('content').innerHTML=`<h1>${primary?'Buy a home':'Buy an investment'}: ${esc(p.name)}</h1>${banner}<div class="card" style="margin:12px 0">${row('Listing price',money(p.value))}${row('Type',esc(p.type)+(p.unitCount>1?' · '+p.unitCount+' units':''))}${row('Condition',p.condition)}${p.unitCount===1?row('Size',`${sp.beds||'Studio'}${sp.beds?' bd':''} · ${sp.baths} ba · ${sp.sqft.toLocaleString()} sqft`):''}${row('Purpose',primary?'<b>Primary residence</b>':'<b>Investment property</b>')}<div style="margin-top:6px">${other}</div></div><input type="hidden" id="propertyPurpose" value="${primary?'primary':'rental'}"><div class="item"><label>Down payment (%) ${paired('choice',min,100,min,1)}</label></div><div id="propertyQuote" class="notice"></div>${btn('Review and buy','confirmProperty()',false,true)}${btn('Back',"go('Real Estate')")}`;
  propertyPurposeChanged();$('content').oninput=()=>updatePropertyQuote();
}
function confirmProperty(){
  let p=propertyPending;if(!p)return;let q=propertyQuote(),primary=q.primary;
  if(!q.eligible)return alert('Purchase not eligible. Check down payment, cash and documented income.');
  ask(primary?'Buy '+p.name+' as your home?':'Buy '+p.name+' as an investment?',(primary?'You will live here. ':'You will NOT live here. ')+'Cash needed now: '+money(q.down+q.closing)+' ('+money(q.down)+' down plus '+money(q.closing)+' closing). Mortgage '+money(q.loan)+' at '+pct(q.rate)+'. Monthly payment about '+money(q.monthly)+'.',()=>{reMode='Overview';closeProperty()},primary?'Buy my home':'Buy investment');
}

/* ---------- v0.18: the trading terminal (shared by your account and the fund) ---------- */
let T={acct:'me',view:'Trade',sel:null,q:'',sector:'All',screen:'All',sort:'cap',dir:-1,rows:30,range:'6M',rtab:'Overview',side:'Buy',type:'Market',mode:'%',val:'',limit:'',note:null,st:null,plan:null};
const SCREENS={
  All:{tip:'Every listed company'},
  Watchlist:{f:x=>watched(x.c.id),tip:'Companies you starred'},
  Held:{f:x=>tHeld(x.c.id)>0,sort:'val',dir:-1,tip:'Positions in this account'},
  Gainers:{f:x=>x.c.prev&&x.c.price>x.c.prev,sort:'day',dir:-1,tip:'Up today'},
  Losers:{f:x=>x.c.prev&&x.c.price<x.c.prev,sort:'day',dir:1,tip:'Down today'},
  Value:{f:x=>x.c.profit>0,sort:'ey',dir:-1,tip:'Cheapest earnings'},
  Growth:{f:x=>x.c.profit>0,sort:'growth',dir:-1,tip:'Fastest growing'},
  Income:{f:x=>x.yld>=.015&&x.c.profit>0,sort:'yld',dir:-1,tip:'Dividend payers'},
  Momentum:{f:x=>x.mom6>0,sort:'mom6',dir:-1,tip:'Strongest six months'},
  Quality:{f:x=>x.c.profit>0&&x.debtCap<.3,sort:'margin',dir:-1,tip:'High margins, low debt'},
  'Low vol':{f:x=>x.c.profit>0,sort:'vol',dir:1,tip:'Calmest prices'},
  'Small cap':{f:x=>x.cap<2e8,sort:'cap',dir:1,tip:'Under $200M'},
  'Large cap':{f:x=>x.cap>=2e9,sort:'cap',dir:-1,tip:'Over $2B'}
};
const tAcct=()=>T.acct==='fund'&&s.fund?s.fund:s;
const tIsFund=()=>T.acct==='fund'&&!!s.fund;
const tHeld=id=>tAcct().holdings[id]||0;
const tOpen=()=>E.marketOpen(s);
const dayCh=c=>c.prev?c.price/c.prev-1:0;
const retTxt=v=>v==null?'—':`<span class="${cls(v)}">${signed(v,pct)}</span>`;
function tBase(){let a=tAcct();return tIsFund()?E.fundValue(s):E.holdingsValue(s,s.holdings)+s.cash}
function tPickCompany(id){T.sel=id;T.rtab='Overview';T.val='';T.limit='';T.note=null}
function tSelect(id){tPickCompany(id);tRender();let e=$('tval');if(e&&window.innerWidth>1200)e.focus()}
function tSetAcct(a){T.acct=a==='fund'&&s.fund?'fund':'me';T.note=null;T.plan=null;T.st=null;tRender()}
function tView(v){T.view=v;T.plan=null;tRender()}
function tScreen(k){T.screen=k;let d=SCREENS[k];if(d.sort){T.sort=d.sort;T.dir=d.dir}T.rows=30;tRender()}
function tSort(k){if(T.sort===k)T.dir*=-1;else{T.sort=k;T.dir=k==='name'?1:-1}tRender()}
function tSearch(v){T.q=v;T.rows=30;tRender(true)}
function tSector(v){T.sector=v;T.rows=30;tRender()}
function tMore(){T.rows+=30;tRender()}
function tWatch(id){s.watchlist??=[];let i=s.watchlist.indexOf(id);if(i>=0)s.watchlist.splice(i,1);else s.watchlist.push(id);tRender()}
function tRange(r){T.range=r;tRender()}
function tTab(t){T.rtab=t;tRender()}
function tSide(v){T.side=v;tRender()}
function tType(v){T.type=v;tRender()}
function tMode(v){T.mode=v;T.val='';tRender()}
function tPreset(p){T.val=String(p);tRender();}
function tVal(v){T.val=v;tTicketUpdate()}
function tLimit(v){T.limit=v;tTicketUpdate()}
function tRefresh(){renderChrome();saveThrottled();let d=$('fdesk');if(d&&s.fund)d.innerHTML=fundDeskHtml(E.fundInit(s));tRender()}

/* ----- data ----- */
function tList(){
  let F=[...E.features(s).values()],q=T.q.trim().toLowerCase(),sc=SCREENS[T.screen]||SCREENS.All;
  let all=F;
  F=F.filter(x=>(T.sector==='All'||x.c.sector===T.sector)&&(!q||(x.c.name+' '+x.c.ticker+' '+x.c.sector).toLowerCase().includes(q))&&(!sc.f||sc.f(x)));
  let a=tAcct();
  const key={name:x=>x.c.name,price:x=>x.c.price,day:x=>dayCh(x.c),m1:x=>x.m1??-9,m3:x=>x.m3??-9,pe:x=>x.pe??1e9,yld:x=>x.yld,cap:x=>x.cap,growth:x=>x.growth,vol:x=>x.vol*Math.sqrt(252),ey:x=>x.ey,margin:x=>x.margin,mom6:x=>x.mom6??-9,val:x=>(a.holdings[x.c.id]||0)*x.c.price,pl:x=>{let b=a.basis?.[x.c.id];return b?(x.c.price-b)*(a.holdings[x.c.id]||0):-1e18}}[T.sort]||(x=>x.cap);
  F.sort((p,r)=>{let u=key(p),v=key(r);return (typeof u==='string'?u.localeCompare(v):u-v)*T.dir});
  return {rows:F,total:all.length};
}
function tHeader(k,label,cl=''){let on=T.sort===k;return `<th class="num sortable ${cl} ${on?'on':''}" scope="col" onclick="tSort('${k}')">${label}${on?(T.dir>0?' ▲':' ▼'):''}</th>`}
function tScreenerHtml(){
  let {rows,total}=tList(),a=tAcct(),held=T.screen==='Held';
  let chips=Object.keys(SCREENS).map(k=>`<button class="chip ${T.screen===k?'on':''}" title="${esc(SCREENS[k].tip)}" onclick="tScreen('${k}')">${k}${k==='Watchlist'&&(s.watchlist||[]).length?' '+(s.watchlist||[]).length:''}${k==='Held'?' '+Object.values(a.holdings).filter(q=>q>0).length:''}</button>`).join('');
  let h=`<div class="tfilters"><input id="tq" placeholder="Search name, ticker or sector" value="${esc(T.q)}" oninput="tSearch(this.value)"><select onchange="tSector(this.value)">${['All',...new Set(s.companies.map(c=>c.sector))].map(v=>`<option ${v===T.sector?'selected':''}>${esc(v)}</option>`).join('')}</select><span class="muted" style="font-size:12px">${rows.length} of ${total}</span></div><div class="chips">${chips}</div>`;
  let body=rows.slice(0,T.rows).map(x=>{
    let c=x.c,day=dayCh(c),sel=T.sel===c.id,hq=a.holdings[c.id]||0,b=a.basis?.[c.id];
    return `<tr class="trow ${sel?'sel':''}" onclick="tSelect('${c.id}')"><td><button class="star ${watched(c.id)?'on':''}" onclick="event.stopPropagation();tWatch('${c.id}')" title="Watchlist">★</button><b>${c.ticker}</b> <span class="muted">${esc(c.name)}</span>${hq?` <span class="pill blue">${held?'':'Held'}</span>`:''}</td><td class="num">${money(c.price)}</td><td class="num ${cls(day)}">${signed(day,pct)}</td><td class="num hide-s">${retTxt(x.m1)}</td><td class="num hide-s">${retTxt(x.m3)}</td><td class="num">${x.pe?x.pe.toFixed(1):'—'}</td><td class="num hide-m">${x.yld?pct(x.yld):'—'}</td><td class="num hide-m">${compact(x.cap)}</td><td class="num hide-m">${signed(x.growth,pct)}</td>${held?`<td class="num">${hq.toLocaleString()}</td><td class="num">${money(hq*c.price)}</td><td class="num">${b?`<span class="${cls(c.price-b)}">${signed((c.price-b)*hq)}</span>`:'—'}</td>`:`<td class="num hide-m">${pct(x.vol*Math.sqrt(252))}</td>`}</tr>`;
  }).join('');
  h+=`<div class="tscroll" id="tlist"><table class="tt"><thead><tr><th class="sortable ${T.sort==='name'?'on':''}" onclick="tSort('name')">Company${T.sort==='name'?(T.dir>0?' ▲':' ▼'):''}</th>${tHeader('price','Price')}${tHeader('day','Day')}${tHeader('m1','1M','hide-s')}${tHeader('m3','3M','hide-s')}${tHeader('pe','P/E')}${tHeader('yld','Yield','hide-m')}${tHeader('cap','Cap','hide-m')}${tHeader('growth','Growth','hide-m')}${held?tHeader('val','Shares')+tHeader('val','Value')+tHeader('pl','P/L'):tHeader('vol','Vol','hide-m')}</tr></thead><tbody>${body||`<tr><td colspan="11" class="muted" style="padding:20px">No companies match. Clear the search or pick another screen.</td></tr>`}</tbody></table></div>`;
  if(rows.length>T.rows)h+=`<div class="actions" style="justify-content:center;margin-top:8px">${btn('Show 30 more','tMore()')}</div>`;
  return h;
}

/* ----- order ticket ----- */
function tCalc(c){
  let a=tAcct(),f=tIsFund(),held=a.holdings[c.id]||0,open=tOpen(),mode=T.mode,raw=+T.val;
  let side=T.side==='Sell'?-1:1,qty=0,price=c.price;
  if(T.val!==''&&Number.isFinite(raw)&&raw>0){
    if(mode==='sh')qty=Math.floor(raw);
    else if(mode==='$')qty=Math.floor(raw/(price*1.002));
    else if(mode==='%')qty=side>0?Math.floor(a.cash*Math.min(raw,100)/100/(price*1.01)):Math.floor(held*Math.min(raw,100)/100);
    else if(mode==='tw'){let target=tBase()*Math.min(raw,100)/100,diff=target-held*price;side=diff>=0?1:-1;qty=Math.floor(Math.abs(diff)/price)}
  }
  let tq=qty>0?E.tradeQuote(s,c.id,side*qty,f):null,why='';
  let lim=T.type==='Limit'?+T.limit:null;
  if(!qty)why=T.val===''?'Enter a size.':'That size is too small for one share.';
  else if(!tq)why='That order is not valid.';
  else if(T.type==='Market'&&!open)why='Markets are closed'+(E.marketHoliday(s.day)?' for '+E.marketHoliday(s.day):' on weekends')+'. Place a limit order to queue it.';
  else if(T.type==='Market'&&qty>tq.limit)why=`Over the daily order limit of ${tq.limit.toLocaleString()} shares.`;
  else if(side>0&&qty>tq.float)why=`Only ${tq.float.toLocaleString()} shares are available to buy.`;
  else if(side>0&&T.type==='Market'&&tq.total>a.cash)why=`Needs ${money(tq.total)} but the account has ${money(a.cash)}.`;
  else if(side<0&&qty>held)why=`The account holds only ${held.toLocaleString()} shares.`;
  else if(T.type==='Limit'&&!(lim>0))why='Enter a limit price.';
  let shares=held+side*qty,weight=shares*c.price/Math.max(1,tBase());
  return {qty,side,tq,why,held,lim,shares,weight,cashAfter:tq?a.cash-side*tq.total:a.cash};
}
function tTicketHtml(c){
  let a=tAcct(),f=tIsFund(),held=a.holdings[c.id]||0,open=tOpen(),k=tCalc(c),buy=k.side>0;
  let modes=[['%',T.side==='Sell'?'% of position':'% of cash'],['$','Dollars'],['sh','Shares'],['tw','Target weight']];
  let presets=T.mode==='tw'?[2,5,10,15]:T.mode==='%'?[10,25,50,100]:[];
  let h=`<div class="card tticket"><div class="card-h"><h2>${f?'Fund order':'Order'}</h2><span class="pill ${open?'':'gray'}">${open?'Market open':'Closed · weekend'}</span></div>
  <div class="seg"><button class="${T.side==='Buy'?'on buy':''}" onclick="tSide('Buy')">Buy</button><button class="${T.side==='Sell'?'on sell':''}" onclick="tSide('Sell')" ${held?'':'disabled'}>Sell</button></div>
  <div class="trow2"><label>Type<select onchange="tType(this.value)"><option ${T.type==='Market'?'selected':''}>Market</option><option ${T.type==='Limit'?'selected':''}>Limit</option></select></label><label>Size by<select onchange="tMode(this.value)">${modes.map(([v,l])=>`<option value="${v}" ${T.mode===v?'selected':''}>${l}</option>`).join('')}</select></label></div>
  <div class="trow2"><label>${T.mode==='sh'?'Shares':T.mode==='$'?'Dollars':'Percent'}<input id="tval" type="number" min="0" step="any" value="${esc(T.val)}" oninput="tVal(this.value)" placeholder="${T.mode==='tw'?'e.g. 5':T.mode==='%'?'e.g. 25':''}"></label>${T.type==='Limit'?`<label>Limit price<input id="tlim" type="number" min="0" step="0.01" value="${esc(T.limit||c.price.toFixed(2))}" oninput="tLimit(this.value)"></label>`:''}</div>
  ${presets.length?`<div class="chips" style="margin:4px 0 8px">${presets.map(p=>`<button class="chip" onclick="tPreset(${p})">${p}%</button>`).join('')}</div>`:''}
  <div id="tsummary">${tSummaryHtml(c,k)}</div></div>`;
  return h;
}
function tSummaryHtml(c,k){
  if(T.type==='Limit'&&!T.limit)T.limit=c.price.toFixed(2);
  let a=tAcct(),buy=k.side>0,f=tIsFund(),lim=k.tq?`${money(k.tq.fill)} est. fill`:'—';
  let h='';
  if(k.tq){h+=`${row('Estimated '+(buy?'cost':'proceeds'),money(k.tq.total))}${row('Spread and price impact',pct(Math.abs(k.tq.fill/c.price-1)))}${row('Position after',k.shares.toLocaleString()+' shares · '+pct(k.weight)+' of account')}${row('Cash after',money(k.cashAfter))}${row('Daily limit',k.tq.limit.toLocaleString()+' shares')}`}
  let label=k.qty?`${k.side>0?'Buy':'Sell'} ${k.qty.toLocaleString()} ${c.ticker}${k.tq?' · '+money(k.tq.total):''}`:'Enter a size';
  let maxq=k.tq?Math.min(k.tq.limit,k.side>0?Math.min(k.tq.float,Math.floor(a.cash/(c.price*1.01))):k.held):0;
  h+=`<div class="actions" style="margin-top:10px"><button class="${buy?'primary':''} ${buy?'':'sellbtn'}" ${k.why?'disabled':''} onclick="tExecute()">${T.type==='Limit'?'Queue limit · ':''}${label}</button>${k.side>0&&a.cash>c.price?`<button onclick="tMax(${buy?1:-1})">Max</button>`:''}${k.side<0&&k.held?`<button onclick="tMax(-1)">Sell all</button>`:''}</div>`;
  if(k.why&&T.val!=='')h+=`<p class="muted" style="margin:8px 0 0;font-size:12.5px">${esc(k.why)}</p>`;
  return h;
}
function tTicketUpdate(){let c=company(T.sel),el=$('tsummary');if(!c||!el)return;el.innerHTML=tSummaryHtml(c,tCalc(c))}
function tMax(sign){
  let c=company(T.sel);if(!c)return;let a=tAcct(),f=tIsFund(),q1=E.tradeQuote(s,c.id,1,f);if(!q1)return;
  let q;if(sign<0)q=Math.min(a.holdings[c.id]||0,T.type==='Market'?q1.limit:1e12);
  else{let lo=0,hi=Math.min(T.type==='Market'?q1.limit:1e12,q1.float,Math.floor(a.cash/c.price));while(lo<hi){let mid=Math.ceil((lo+hi)/2),t=E.tradeQuote(s,c.id,mid,f);if(t&&t.total<=a.cash)lo=mid;else hi=mid-1}q=lo}
  T.side=sign<0?'Sell':'Buy';T.mode='sh';T.val=String(q);tRender();
}
function tExecute(){
  let c=company(T.sel);if(!c)return;let k=tCalc(c),f=tIsFund();if(k.why)return toast('Order not possible',k.why,'warn');
  let side=k.side>0?'Buy':'Sell';
  if(T.type==='Limit'){
    if(!E.placeOrder(s,c.id,side,k.qty,k.lim,30,f))return toast('Order not placed','Check the quantity and price. You can have up to 30 open orders.','warn');
    T.note=`Limit order queued: ${side} ${k.qty.toLocaleString()} ${c.ticker} at ${money(k.lim)}. It is checked every trading day for 30 days.`;T.val='';tRefresh();return;
  }
  if(!E.trade(s,c.id,k.side*k.qty,f))return toast('Order not possible','Conditions changed. Check the quote and try again.','warn');
  T.note=`${side==='Buy'?'Bought':'Sold'} ${k.qty.toLocaleString()} ${c.ticker} at about ${money(k.tq.fill)} (${money(k.tq.total)}).${f?' Fund trade.':''}`;T.val='';tRefresh();
}

/* ----- research ----- */
function pctRank(vals,v){if(v==null||!vals.length)return null;let n=vals.filter(x=>x<=v).length;return n/vals.length}
function medianOf(a){a=a.filter(Number.isFinite).sort((x,y)=>x-y);return a.length?a[Math.floor(a.length/2)]:null}
function rangeBar(lo,hi,mark,marks=[]){
  let sp=hi-lo||1,pos=v=>clamp01((v-lo)/sp)*100;
  return `<div class="rbar"><i style="left:${pos(mark)}%" class="now" title="Price"></i>${marks.map(m=>`<i style="left:${pos(m[0])}%" class="mk ${m[2]||''}" title="${m[1]}"></i>`).join('')}</div>`;
}
const clamp01=v=>Math.max(0,Math.min(1,v));
function tChartHtml(c){
  let n={'1M':22,'3M':64,'6M':128,'1Y':260}[T.range]||128,hist=c.history.slice(-n),ch=dayCh(c);
  return `<div class="row" style="align-items:flex-end"><div><div style="font-size:28px;font-weight:700;font-variant-numeric:tabular-nums">${money(c.price)} <span class="${cls(ch)}" style="font-size:15px">${signed(ch,pct)} today</span></div></div><div class="range">${['1M','3M','6M','1Y'].map(r=>`<button class="${T.range===r?'on':''}" onclick="tRange('${r}')">${r}</button>`).join('')}</div></div>${chart(hist,{size:'sm'})}`;
}
function tResearchHtml(c){
  let F=E.features(s),x=F.get(c.id);if(!x)return '<div class="notice loss">This company is delisted.</div>';
  let all=[...F.values()],peers=all.filter(y=>y.c.sector===c.sector),hist=c.history,lo=Math.min(...hist),hi=Math.max(...hist),a=E.analyst(s,c),rating=a.upside>.15?'Buy':a.upside<-.15?'Sell':'Hold';
  let tabs=['Overview','Financials','Valuation','Ownership','Peers','News'];
  let h=`<div class="rtabs">${tabs.map(t=>`<button class="${T.rtab===t?'on':''}" onclick="tTab('${t}')">${t}</button>`).join('')}</div>`;
  let ann=x.vol*Math.sqrt(252);
  if(T.rtab==='Overview'){
    let hv=tIsFund()||s.fund?E.houseView(s,c):null;
    h+=metricGrid([['Market cap',compact(x.cap)],['P/E',x.pe?x.pe.toFixed(1):'Loss-making'],['EPS',money(c.profit/c.shares)],['Dividend yield',x.yld?pct(x.yld):'None'],['Beta',c.beta.toFixed(2)],['Volatility',pct(ann)+' a year']]);
    h+=`<div class="item"><div class="row"><span>52-week range</span><b>${money(lo)} – ${money(hi)}</b></div>${rangeBar(lo,hi,c.price)}</div>`;
    h+=`<div class="item"><div class="row"><span>Analyst consensus</span><b><span class="pill ${rating==='Buy'?'':rating==='Sell'?'red':'gray'}">${rating}</span> target ${money(a.base)} (${signed(a.upside,pct)})</b></div>${rangeBar(Math.min(a.bear,c.price)*.95,Math.max(a.bull,c.price)*1.05,c.price,[[a.bear,'Bear '+money(a.bear),'bear'],[a.base,'Base '+money(a.base),'base'],[a.bull,'Bull '+money(a.bull),'bull']])}<div class="row muted" style="font-size:11.5px"><span>Bear ${money(a.bear)}</span><span>Base ${money(a.base)}</span><span>Bull ${money(a.bull)}</span></div></div>`;
    h+=`<div class="item"><div class="row"><span>Returns</span><span>1M ${retTxt(x.m1)} · 3M ${retTxt(x.m3)} · 6M ${retTxt(x.mom6)} · 1Y ${retTxt(x.mom12)}</span></div></div>`;
    if(s.fund){
      if(hv)h+=`<div class="item"><div class="row"><span><b>Your research team</b><br><small class="muted">${esc(hv.analysts.join(', '))} · ${hv.conviction.toLowerCase()} conviction</small></span><b><span class="pill ${hv.rating==='Overweight'?'':hv.rating==='Underweight'?'red':'gray'}">${hv.rating}</span> target ${money(hv.target)} (${signed(hv.upside,pct)})</b></div></div>`;
      else h+=`<div class="item"><span class="muted">No analyst on your fund team covers ${esc(c.sector)}. <button class="link" onclick="setFundTab('Firm');go('Funds');setFundTab('Firm')">Hire one</button> for a house view on every ${esc(c.sector)} company.</span></div>`;
    }
  }else if(T.rtab==='Financials'){
    h+=metricGrid([['Annual revenue',compact(c.revenue)],['Net income',`<span class="${cls(c.profit)}">${compact(c.profit)}</span>`],['Net margin',pct(c.margin)],['Growth outlook',signed(c.growth,pct)],['Debt',compact(c.debt)],['Cash',compact(c.cash||0)],['Net cash',`<span class="${cls(x.netCash)}">${compact((c.cash||0)-(c.debt||0))}</span>`],['Debt to market cap',pct(x.debtCap)]]);
    h+=`<h3>Earnings history</h3>`+((c.earnings||[]).length?table(['Reported','Revenue','Net income','Surprise'],(c.earnings||[]).slice(-8).reverse().map(e=>[dateLabel(e.day),compact(e.revenue),compact(e.profit),`<span class="${cls(e.surprise)}">${signed(e.surprise,pct)}</span>`])):'<p class="muted">No reports yet.</p>');
  }else if(T.rtab==='Valuation'){
    let pes=peers.map(y=>y.pe).filter(Boolean),mpe=medianOf(all.map(y=>y.pe).filter(Boolean)),spe=medianOf(pes),sy=medianOf(peers.map(y=>y.yld));
    const rk=(label,v,fn,hi)=>{let r=pctRank(all.map(fn).filter(Number.isFinite),fn(x));return row(label,r==null?'—':`${v} <span class="pill ${hi?(r>=.7?'':r<=.3?'red':'gray'):(r<=.3?'':r>=.7?'red':'gray')}">${hi?(r>=.7?'High':r<=.3?'Low':'Mid'):(r<=.3?'Cheap':r>=.7?'Rich':'Fair')}</span>`)};
    h+=rk('P/E',x.pe?x.pe.toFixed(1):'—',y=>y.pe??Infinity,false)+row('Sector median P/E',spe?spe.toFixed(1):'—')+row('Market median P/E',mpe?mpe.toFixed(1):'—');
    h+=row('Earnings yield',x.pe?pct(x.ey):'—')+row('Price to sales',(x.cap/Math.max(1,c.revenue)).toFixed(2))+row('Dividend yield',x.yld?pct(x.yld):'None')+row('Sector median yield',sy?pct(sy):'—');
    h+=row('Implied upside to consensus',signed(a.upside,pct));
    let z=(fn)=>{let vals=all.map(fn),mu=vals.reduce((p,q)=>p+q,0)/vals.length,sd=Math.sqrt(vals.reduce((p,q)=>p+(q-mu)*(q-mu),0)/vals.length)||1;return (fn(x)-mu)/sd};
    const tag=v=>v>.5?'<span class="pill">High</span>':v<-.5?'<span class="pill red">Low</span>':'<span class="pill gray">Average</span>';
    h+=`<h3>Style profile</h3><div class="row item"><span>Value</span>${tag(z(y=>y.ey))}</div><div class="row item"><span>Growth</span>${tag(z(y=>y.growth))}</div><div class="row item"><span>Quality (margins, low debt)</span>${tag(z(y=>y.margin-y.debtCap*.5))}</div><div class="row item"><span>Momentum</span>${tag(z(y=>y.mom6??0))}</div><div class="row item"><span>Volatility</span>${tag(z(y=>y.vol))}</div>`;
  }else if(T.rtab==='Ownership'){
    let holders=s.people.filter(p=>!p.deceased&&((p.company===c.id&&p.shares>0)||(p.investments?.[c.id]>0))).map(p=>({p,q:(p.company===c.id?p.shares:0)+(p.investments?.[c.id]||0)})).sort((u,v)=>v.q-u.q).slice(0,8);
    let you=s.holdings[c.id]||0,fq=s.fund?.holdings[c.id]||0;
    h+=metricGrid([['Shares outstanding',c.shares.toLocaleString()],['You hold',you.toLocaleString()+' · '+pct(you/c.shares)],['Your fund holds',fq.toLocaleString()+' · '+pct(fq/c.shares)],['Daily liquidity',(E.tradeQuote(s,c.id,1,false)?.volume||0).toLocaleString()+' shares']]);
    h+=`<h3>Largest known holders</h3>`+(holders.length?table(['Holder','Role','Shares','Stake'],holders.map(({p,q})=>[esc(p.name),esc(p.role||'Investor'),q.toLocaleString(),pct(q/c.shares)])):'<p class="muted">No known large holders.</p>');
  }else if(T.rtab==='Peers'){
    h+=`<h3>${esc(c.sector)} peers</h3>`+table(['Company','Price','3M','P/E','Growth','Margin'],peers.sort((u,v)=>v.cap-u.cap).slice(0,10).map(y=>[`<button class="link" onclick="tSelect('${y.c.id}')">${y.c.ticker} · ${esc(y.c.name)}</button>`,money(y.c.price),retTxt(y.m3),y.pe?y.pe.toFixed(1):'—',signed(y.growth,pct),pct(y.margin)]));
  }else{
    let items=(s.news||[]).filter(n=>n.text.includes(c.name)).slice(0,10);
    h+=items.length?items.map(n=>`<div class="item row"><span>${esc(n.text)}</span><small class="muted">${dateLabel(n.day)}</small></div>`).join(''):`<p class="muted">No recent headlines about ${esc(c.name)}.</p>`;
  }
  return h;
}
function tDetailHtml(){
  let c=company(T.sel);
  if(!c)return `<div class="card tdetail"><h2>Research and trade</h2><p class="muted">Pick a company from the list to see its chart, financials, valuation and an order ticket. Starred companies appear under Watchlist.</p>${tMoversHtml()}</div>`;
  let a=tAcct(),held=a.holdings[c.id]||0,b=a.basis?.[c.id];
  let h=`<div class="tdetail"><div class="card"><div class="card-h"><h2>${c.ticker} · ${esc(c.name)}</h2><span><button class="star ${watched(c.id)?'on':''}" onclick="tWatch('${c.id}')" title="Watchlist">★</button> <button class="link" onclick="T.sel=null;tRender()">Close</button></span></div><small class="muted">${esc(c.sector)}${c.region?' · '+esc(c.region):''}</small>`;
  if(!c.alive)return h+'<div class="notice loss">This company has been delisted. Shares cannot be traded.</div></div></div>';
  h+=tChartHtml(c);
  if(held)h+=row('Your position in '+(tIsFund()?'the fund':'this account'),`${held.toLocaleString()} shares · ${money(held*c.price)}${b?` · <span class="${cls(c.price-b)}">${signed((c.price-b)*held)}</span>`:''}`);
  h+='</div>'+tTicketHtml(c)+`<div class="card" style="margin-top:12px">${tResearchHtml(c)}</div></div>`;
  return h;
}
function tMoversHtml(){
  let alive=[...E.features(s).values()].filter(x=>x.c.prev),sorted=[...alive].sort((u,v)=>dayCh(v.c)-dayCh(u.c)),m=x=>`<div class="row" style="padding:5px 0;border-bottom:1px solid var(--line)"><button class="link" onclick="tSelect('${x.c.id}')">${x.c.ticker} · ${esc(x.c.name)}</button><b class="${cls(dayCh(x.c))}">${signed(dayCh(x.c),pct)}</b></div>`;
  return `<div class="dash" style="margin-top:10px"><div><h3 style="margin-top:0">Top gainers</h3>${sorted.slice(0,5).map(m).join('')}</div><div><h3 style="margin-top:0">Top losers</h3>${sorted.slice(-5).reverse().map(m).join('')}</div></div>`;
}

/* ----- positions and orders ----- */
function tPositionsHtml(){
  let a=tAcct(),rows=holdingRows(a),tot=rows.reduce((v,r)=>v+r.val,0),base=tBase();
  if(!rows.length)return `<p class="muted">No stock positions in this account yet.</p>`;
  return table(['Holding','Shares','Avg cost','Price','Value','Weight','Day','P/L',''],rows.map(r=>[`<button class="link" onclick="tSelect('${r.c.id}')">${r.c.ticker} · ${esc(r.c.name)}</button>`,r.q.toLocaleString(),r.basis!=null?money(r.basis):'—',money(r.c.price),money(r.val),pct(r.val/Math.max(1,base)),`<span class="${cls(r.day)}">${signed(r.day)}</span>`,r.pl!=null?`<span class="${cls(r.pl)}">${signed(r.pl)} (${signed(r.basis?r.c.price/r.basis-1:0,pct)})</span>`:'—',btn('Sell',`tSelect('${r.c.id}');tSide('Sell')`)]));
}
function tOrdersHtml(){
  let f=tIsFund(),list=(s.orders||[]).filter(o=>!!o.fund===f).slice().reverse();
  let open=list.filter(o=>o.status==='Open');
  let h=`<h3 style="margin-top:0">Open orders</h3>`+(open.length?table(['Ticker','Side','Quantity','Limit','Expires',''],open.map(o=>[o.ticker,o.side,o.qty.toLocaleString(),money(o.limit),dateLabel(o.expires),btn('Cancel',`cancelOrder(${o.key});tRender()`)])):'<p class="muted">No open orders. Use a limit order on the ticket to buy or sell at a price you choose.</p>');
  let done=list.filter(o=>o.status!=='Open').slice(0,15);
  if(done.length)h+=`<h3>Recent</h3>`+table(['Ticker','Side','Quantity','Limit','Result'],done.map(o=>[o.ticker,o.side,o.qty.toLocaleString(),money(o.limit),o.status+(o.fill?' at '+money(o.fill):'')]));
  return h;
}

/* ----- auto-invest ----- */
function tStInit(){
  if(T.st&&T.st.acct===T.acct)return T.st;
  let a=tAcct(),c=a.strategy,f=tIsFund();
  T.st={acct:T.acct,id:c?.id||'dividend',positions:c?.positions||20,maxWeight:Math.round((c?.maxWeight||.1)*100),cash:Math.round((c?.cashPct??(f?.05:0))*100),reserve:c?.reserve??(f?0:Math.round(2000*(s.costIndex||1))),freq:c?.freq||'monthly',existing:!!c?.manageExisting};
  return T.st;
}
function tStSet(k,v){let st=T.st;st[k]=k==='freq'||k==='id'?v:k==='existing'?!!v:+v;if(k==='id')T.plan=null}
function tStPick(id){tStInit().id=id;T.plan=null;tRender()}
function tStCfg(on){let st=tStInit();return {id:st.id,positions:st.positions,maxWeight:st.maxWeight/100,cashPct:st.cash/100,reserve:st.reserve,freq:st.freq,on,manageExisting:st.existing}}
function tStPreview(){
  let f=tIsFund(),key=f?'fund':'me',a=tAcct(),st=tStInit(),why=E.strategyCheck(s,key,st.id);
  if(why){T.plan={err:why};tRender();return}
  let cfg=tStCfg(false);cfg.locked=cfg.manageExisting?[]:Object.entries(a.holdings).filter(([,q])=>q>0).map(([x])=>x);
  T.plan=E.strategyPlan(s,key,cfg);tRender();
}
function tStSave(on){
  let f=tIsFund(),key=f?'fund':'me',r=E.setStrategy(s,key,tStCfg(on));
  if(!r.ok)return toast('Cannot start',r.text,'warn');
  T.note=r.text;if(on&&tOpen()){let run=E.strategyRun(s,key);T.note=run.ok?run.text:r.text}
  T.plan=null;tRefresh();
}
function tStStop(){E.stopStrategy(s,tIsFund()?'fund':'me');T.note='Auto-invest is paused. Your positions stay as they are.';tRefresh()}
function tStRunNow(){let r=E.strategyRun(s,tIsFund()?'fund':'me',true);if(!r.ok)return toast('Not now',r.text,'warn');T.note=r.text;tRefresh()}
function tPlanHtml(){
  let p=T.plan;if(!p)return '';if(p.err)return `<div class="notice loss">${esc(p.err)}</div>`;
  let st=tStInit(),sells=p.orders.filter(o=>o.side==='Sell'),buys=p.orders.filter(o=>o.side==='Buy'),nm=o=>o.kind==='index'?'Index':(company(o.id)?company(o.id).ticker+' · '+company(o.id).name:o.id);
  let turn=p.orders.reduce((v,o)=>v+o.value,0);
  let h=`<h3>Preview</h3><p class="muted" style="margin-top:0">${p.note?esc(p.note)+' ':''}${p.universe!=null?`Choosing from ${p.universe} companies${tIsFund()&&E.STRATS[st.id].research?' in the sectors your analysts cover':''}. `:''}Managing ${money(p.base)}${p.reserve?`, keeping ${money(p.reserve)} in cash`:''}. Fills will differ slightly as prices move.</p>`;
  if(p.picks.length)h+=`<div class="item"><b>Target portfolio (${p.picks.length})</b><br><small class="muted">${p.picks.map(id=>{let c=company(id);return c?c.ticker:id}).join(' · ')}</small></div>`;
  h+=p.orders.length?table(['Action','Holding','Amount','Reason'],[...sells,...buys].map(o=>[`<span class="pill ${o.side==='Buy'?'':'red'}">${o.side}</span>`,esc(nm(o)),money(o.value),esc(o.why||'')])):'<p class="muted">Nothing to trade today. The account already matches the strategy.</p>';
  if(p.orders.length)h+=`<p class="muted" style="font-size:12.5px">Turnover ${money(turn)}. Trading costs come from spread and price impact.</p>`;
  return h;
}
function tStrategyHtml(){
  let f=tIsFund(),key=f?'fund':'me',a=tAcct(),c=a.strategy,st=tStInit(),fund=s.fund;
  let h='';
  if(f){
    let an=E.staffActive(s,fund,'analyst').length+E.staffActive(s,fund,'senior').length,pend=(fund.staff||[]).filter(x=>['analyst','senior'].includes(x.role)).length-an;
    h+=`<div class="notice">The fund trades itself on the strategy you pick. Research-based strategies only trade sectors that an analyst covers. You have ${an} analyst${an===1?'':'s'}${pend>0?` (${pend} still settling in)`:''}. <button class="link" onclick="go('Funds');setFundTab('Firm')">Manage team</button></div>`;
  }else{
    h+=`<div class="notice">Your investing assistant runs the strategy for about ${money(tAssistFee())} a month (0.3% a year of what it manages, with a minimum). Research strategies need ${STRAT_K} knowledge. Trades use your checking cash above the reserve.</div>`;
  }
  h+=`<div class="sgrid">${Object.entries(E.STRATS).map(([id,d])=>{let why=E.strategyCheck(s,key,id),on=c&&c.id===id&&c.on;return `<button class="scard ${st.id===id?'sel':''} ${why?'locked':''}" onclick="tStPick('${id}')"><b>${esc(d.label)}</b>${on?' <span class="pill">Running</span>':''}<small>${esc(d.desc)}</small><small class="muted">${why?esc(why):'Available'}</small></button>`}).join('')}</div>`;
  h+=`<div class="card" style="margin-top:12px"><div class="card-h"><h2>${esc(E.STRATS[st.id].label)}</h2><small class="muted">${c?.on?'Running':c?'Paused':'Not started'}</small></div>
  <div class="trow2"><label>Number of holdings<input type="number" min="3" max="${f?60:40}" value="${st.positions}" onchange="tStSet('positions',this.value)" ${st.id==='index'?'disabled':''}></label><label>Max per holding %<input type="number" min="3" max="60" value="${st.maxWeight}" onchange="tStSet('maxWeight',this.value)" ${st.id==='index'?'disabled':''}></label></div>
  <div class="trow2">${f?`<label>Cash to keep %<input type="number" min="2" max="60" value="${st.cash}" onchange="tStSet('cash',this.value)"></label>`:`<label>Cash to keep ($)<input type="number" min="0" step="500" value="${st.reserve}" onchange="tStSet('reserve',this.value)"></label>`}<label>Rebalance<select onchange="tStSet('freq',this.value)">${Object.keys(E.FREQ).map(k=>`<option ${st.freq===k?'selected':''}>${k}</option>`).join('')}</select></label></div>
  <small class="muted">Nothing trades between rebalances. On a rebalance day it only trades positions that have drifted about 30% from their target, or dropped out of the ranking, and it invests spare cash at the same time. A few trades a quarter is normal.</small>
  ${st.id==='index'?'':`<label class="chk"><input type="checkbox" ${st.existing?'checked':''} onchange="tStSet('existing',this.checked)"> Also manage the positions I already hold (otherwise they are left alone)</label>`}
  <div class="actions" style="margin-top:10px">${btn('Preview',"tStPreview()")}${btn(c?.on?'Update and keep running':'Turn on',"tStSave(true)",false,true)}${c?btn(c.on?'Pause':'Save paused',c.on?'tStStop()':'tStSave(false)'):''}${c?btn('Run now','tStRunNow()',!tOpen()):''}</div></div>`;
  h+=`<div id="tplan">${tPlanHtml()}</div>`;
  if(c?.log?.length)h+=`<h3>Recent activity</h3>`+table(['Date','Buys','Sells','Bought','Sold','Details'],c.log.slice(0,8).map(l=>[dateLabel(l.day),l.buys,l.sells,money(l.bought),money(l.sold),esc(l.trades.slice(0,4).map(t=>t.side[0]+' '+t.ticker).join(', ')+(l.partial?' · more tomorrow (liquidity)':''))]));
  return h;
}
const STRAT_K=15;
function tAssistFee(){let eq=E.holdingsValue(s,s.holdings)+E.indexValue(s);return Math.max(25*(s.costIndex||1),eq*.003/12)}

/* ----- shell of the terminal ----- */
function tStrip(){
  let a=tAcct(),f=tIsFund(),rows=holdingRows(a),stocks=rows.reduce((v,r)=>v+r.val,0),day=rows.reduce((v,r)=>v+r.day,0),c=a.strategy;
  let sw=s.fund?`<div class="seg" style="display:inline-flex"><button class="${!f?'on':''}" onclick="tSetAcct('me')">You</button><button class="${f?'on':''}" onclick="tSetAcct('fund')">${esc(s.fund.name)}</button></div>`:'';
  let idx=s.marketHistory||[];
  return `<div class="card" style="margin-bottom:12px"><div class="row" style="flex-wrap:wrap;gap:12px;align-items:center"><div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><span class="pill ${tOpen()?'':'gray'}">${tOpen()?'● Market open':'Closed · weekend'}</span>${sw}<span class="muted">MCX ${(s.market.index||1000).toFixed(1)}</span></div><div style="display:flex;gap:18px;flex-wrap:wrap;font-variant-numeric:tabular-nums"><span><small class="muted">${f?'Fund cash':'Cash to trade'}</small><br><b>${money(a.cash)}</b></span><span><small class="muted">Stocks</small><br><b>${money(stocks)}</b></span><span><small class="muted">Today</small><br><b class="${cls(day)}">${signed(day)}</b></span><span><small class="muted">Auto-invest</small><br><b>${c?.on?esc(E.STRATS[c.id].label):'Off'}</b></span></div></div></div>`;
}
function termHtml(){
  let f=tIsFund();if(T.acct==='fund'&&!s.fund)T.acct='me';
  let h=tStrip();
  h+=`<div class="actions" style="margin:0 0 12px">${[['Trade','Trade'],['Strategy','Auto-invest'],['Orders','Orders']].map(([k,l])=>btn(l,`tView('${k}')`,false,T.view===k)).join('')}</div>`;
  if(T.note){h+=`<div class="notice" style="margin-bottom:12px">${esc(T.note)}</div>`;T.note=null}
  if(T.view==='Strategy')return h+tStrategyHtml();
  if(T.view==='Orders')return h+`<div class="card">${tOrdersHtml()}</div>`;
  h+=`<div class="tgrid"><div class="tleft"><div class="card" style="padding:12px">${tScreenerHtml()}</div></div><div class="tright">${tDetailHtml()}</div></div>`;
  h+=`<h2 style="margin-top:18px">Positions</h2>${tPositionsHtml()}`;
  return h;
}
function tRender(keepFocus){
  let el=$('term');if(!el){render();return}
  let list=$('tlist'),top=list?list.scrollTop:0,hadFocus=keepFocus&&document.activeElement&&document.activeElement.id==='tq',pos=hadFocus?document.activeElement.selectionStart:0,sy=window.scrollY;
  el.innerHTML=termHtml();
  let l2=$('tlist');if(l2)l2.scrollTop=top;
  if(hadFocus){let q=$('tq');if(q){q.focus();q.setSelectionRange(pos,pos)}}
  window.scrollTo(0,sy);
}
function termShell(){return `<div id="term">${termHtml()}</div>`}
function marketsView(){
  let h=`<div class="row" style="margin-bottom:8px"><small class="muted">Fictional exchange. Orders fill instantly at the quoted price, including spread and price impact. Time only moves when you advance it.</small></div>`;
  return h+termShell();
}
function companyView(c){tPickCompany(c.id);selected=null;return marketsView()}
function selectCompany(id,forFund=false){
  if(!company(id)){alert('Company no longer available.');return}
  tPickCompany(id);T.view='Trade';T.acct=forFund&&s.fund?'fund':T.acct;if(T.acct==='fund'&&!s.fund)T.acct='me';selected=null;fundTrade=false;tab='Markets';query='';render();
}

/* ---------- v0.18: fund desk header and team ---------- */
function fundDeskHtml(f){
  let h=E.fundHealth(s),open=E.marketOpen(s),out='';
  out+=metricGrid([['Fund cash',money(f.cash)],['Invested',money(h.stocks+h.index+h.private)],['Cash weight',pct(h.cashPct)],['Largest position',h.topName?h.topName+' · '+pct(h.top):'None'],['Positions',h.positions]]);
  let due=f.redemptions.reduce((v,r)=>{let i=f.investors.find(x=>x.id===r.invId);return v+(i?i.units*f.nav*r.share:0)},0);
  if(due>0)out+=`<div class="notice ${due>f.cash?'loss':''}" style="margin-top:12px">Redemptions of ${money(due)} are coming due. The fund holds ${money(f.cash)}.</div>`;
  let ix=(f.index?.units||0)*E.indexPrice(s),cut=E.fundTraderCut(s);
  out+=`<details class="card" style="margin:12px 0"><summary><b>Index sleeve and raising cash</b> <small class="muted">${ix?money(ix)+' in the index · ':''}trading costs ${cut?'cut '+Math.round(cut*100)+'% by your traders':'at standard rates'}</small></summary><div class="dash" style="margin-top:10px"><div><h3 style="margin-top:0">Index sleeve</h3>${row('Held',money(ix))}${f.index?.cost?row('Cost',money(f.index.cost)+` · <span class="${cls(ix-f.index.cost)}">${signed(ix-f.index.cost)}</span>`):''}<label>Amount ($)<input id="fidx" type="number" min="1" step="100" placeholder="e.g. ${Math.round(f.cash*.25)}"></label><div class="actions">${btn('Buy index',"fundIdx('buy')",f.cash<1,true)}${btn('Sell',"fundIdx('sell')",!ix)}${btn('Sell all',"fundIdx('sell',true)",!ix)}</div><small class="muted">0.05% trading cost, settles instantly.</small></div>
  <div><h3 style="margin-top:0">Raise cash</h3><label>Target cash ($)<input id="fraise" type="number" min="1" step="1000" value="${Math.max(1000,Math.ceil(due))}"></label><div class="actions">${btn('Raise cash','fundRaise()',!open,true)}</div><small class="muted">Sells the index sleeve, then the biggest positions. Use it before a redemption date.</small></div></div></details>`;
  return out;
}
function fundTrading(f){T.acct='fund';return `<div id="fdesk">${fundDeskHtml(f)}</div>`+termShell()}
const skillWord=v=>v>=1.5?'Star':v>=1.15?'Strong':v>=.95?'Solid':'Junior';
function fundHireNow(role){
  let sec=$('hs-'+role)?.value,r=E.fundHire(s,role,sec);if(!r.ok)return toast('Cannot hire',r.text,'warn');
  fundNote=r.text;render();
}
function fundFireNow(id){let x=(s.fund.staff||[]).find(p=>p.id===id);if(!x)return;ask('Let '+x.name+' go?','Severance is one month of salary, paid by the firm.',()=>{let r=E.fundFire(s,id);fundNote=r.text;render()},'Let go')}
function fundAssignNow(id,slot,sector){let r=E.fundAssign(s,id,sector,slot);if(!r.ok)toast('Not possible',r.text,'warn');else fundNote=r.text;render()}
function fundTeamHtml(f){
  let staff=f.staff||[],cap=E.staffCap(f),cost=E.staffCostYear(f),secs=[...new Set(s.companies.map(c=>c.sector))],covered=E.coveredSectors(s,f),cut=E.fundTraderCut(s);
  let sales=E.staffSkill(s,f,'sales'),head=E.staffSkill(s,f,'head');
  let out=`<h2 style="margin-top:22px">Team <small class="muted">${staff.length} of ${cap} desks · payroll ${money(cost)} a year</small></h2>`;
  out+=metricGrid([['Sectors covered',covered.length+' of '+secs.length],['Trading cost savings',cut?Math.round(cut*100)+'%':'None'],['New leads a month',(sales*.7+head*1.1).toFixed(1)],['Compliance',E.complianceNeeded(s,f)?(E.hasCompliance(s,f)?'In place':'Required now'):'Needed past $25M']]);
  if(staff.length){
    out+=table(['Name','Role','Skill','Salary','Coverage','Status',''],staff.map(x=>{
      let r=E.STAFF_ROLES[x.role],ramp=x.hired+30>s.day,cov=x.sectors?x.sectors.map((k,i)=>`<select onchange="fundAssignNow(${x.id},${i},this.value)">${secs.map(v=>`<option ${v===k?'selected':''}>${esc(v)}</option>`).join('')}</select>`).join(' '):'—';
      return [esc(x.name),esc(r.label),skillWord(x.skill)+' '+x.skill.toFixed(1),money(x.salary),cov,ramp?`<span class="pill amber">Settling in · ${x.hired+30-s.day}d</span>`:'<span class="pill">Active</span>',btn('Let go',`fundFireNow(${x.id})`)];
    }));
  }else out+='<p class="muted">You run everything yourself. Hire analysts to widen research, sales staff to find investors, and traders to cut costs.</p>';
  out+=`<h3>Hire</h3><div class="hgrid">${Object.entries(E.STAFF_ROLES).map(([role,r])=>{let i=E.hireInfo(s,role);return `<div class="card"><b>${esc(r.label)}</b><div class="muted" style="font-size:12.5px;margin:4px 0">${esc(r.desc)}</div><div class="row" style="font-size:12.5px"><span>Salary</span><b>${money(i.salary)} / year</b></div><div class="row" style="font-size:12.5px"><span>Recruiter</span><b>${money(i.fee)}</b></div>${r.cover?`<label style="font-size:12.5px">Covers<select id="hs-${role}">${secs.map(k=>`<option ${covered.includes(k)?'':'selected'}>${esc(k)}</option>`).join('')}</select></label>`:''}<div class="actions" style="margin-top:8px">${btn('Hire',`fundHireNow('${role}')`,!i.ok,true)}</div>${i.ok?'':`<small class="muted">${esc(i.why)}</small>`}</div>`}).join('')}</div>`;
  out+=`<h3>Research coverage</h3>`+table(['Sector','Covered by','House view'],secs.map(k=>{let names=staff.filter(x=>x.sectors?.includes(k)).map(x=>x.name),sk=E.coverSkill(s,f,k);return [esc(k),names.length?esc(names.join(', ')):'<span class="muted">Nobody</span>',sk>0?(sk>=2.2?'High conviction':sk>=1?'Medium conviction':'Low conviction'):'Not available']}));
  return out;
}

/* ---------- v0.17: introductions with follow-through ---------- */
function introduce(id){
  let r=E.requestIntro(s,id);if(!r.ok)return toast('Not now',r.text,'warn');
  toast(r.accepted?'Introduction':'Declined',r.text,r.accepted?'info':'warn');
  if(r.days)E.tick(s,'rest',r.days);render();if(!isModalOpen())person(id);
}
/* ---------- v0.17: the fund as a business ---------- */
let fundTab='Overview',fundSel=null,fundQuery='',fundSort='cap',fundSector='All',fundNote=null;
const FUND_TABS=['Overview','Trading','Investors','Fundraising','Firm'];
function setFundTab(t){fundTab=t;fundSel=null;fundNote=null;render()}
function fundNoteHtml(){if(!fundNote)return '';let n=fundNote;fundNote=null;return `<div class="notice" style="margin-bottom:12px">${esc(n)}</div>`}
const moodLabel=v=>v>=75?'Delighted':v>=55?'Content':v>=40?'Uneasy':v>=25?'Unhappy':'Leaving';
const moodPill=v=>`<span class="pill ${v>=55?'':v>=40?'amber':'red'}">${moodLabel(v)}</span>`;
const fundTabs=()=>{let pc=E.pipelineCount(s),red=(s.fund?.redemptions||[]).length,low=(s.fund?.investors||[]).filter(i=>i.sat<40).length,bd={Fundraising:pc.total,Investors:red+low};return `<div class="actions" style="margin:12px 0">${FUND_TABS.map(t=>btn(t+(bd[t]?` <span class="badge soft">${bd[t]}</span>`:''),`setFundTab('${t}')`,false,fundTab===t)).join('')}</div>`};
const feePct=v=>(v*100).toFixed(2).replace(/\.?0+$/,'')+'%';
const monthsLabel=n=>n<1?'Not yet':n<12?n+' month'+(n>1?'s':''):(n/12).toFixed(1)+' years';

function fundLaunchView(){
  let fee=E.fundSetupFee(s),ok=(s.reputation||0)>=3;
  let h=(s.job?`<div class="notice loss" style="margin-bottom:12px">Running a fund is a full-time role. Resign from ${esc(s.job.name)} on the Career tab before you launch.</div>`:'')+`<h1>Run a fund</h1><p class="muted" style="max-width:720px">A fund pools money from you and from outside investors and invests it in the market. You earn a <b>management fee</b> on outside money every year, plus an optional <b>performance fee</b> on gains above the fund’s previous high. Investors can leave if you disappoint them, so the business is built on track record and trust.</p>`;
  h+=`<div class="dash"><div class="card"><h2>How the business works</h2>
    ${row('Your seed capital','Your own money, invested alongside investors')}${row('The firm','A separate company that earns the fees and pays the costs')}${row('Fees','Charged by cancelling investor units, so NAV is never distorted')}${row('Growing','Market to friends, your network and, over time, institutions')}${row('Risk','Poor results lead to redemptions and a shrinking firm')}</div>
    <div class="card"><h2>Launch ${ok?'':'<span class="pill amber">Needs 3 reputation</span>'}</h2>
    <label>Fund name<input id="fnName" value="${esc(s.name.split(' ')[0])} Capital" maxlength="40"></label>
    <label>Style<select id="fnStyle">${Object.entries(E.FUND_STYLES).map(([k,v])=>`<option value="${esc(k)}">${esc(k)}: ${esc(v)}</option>`).join('')}</select></label>
    <label>Seed capital from you ($)<input id="fnSeed" type="number" min="5000" step="1000" value="25000"></label>
    <label>Working capital for the firm ($)<input id="fnWork" type="number" min="0" step="1000" value="10000"></label>
    <div class="actions"><label>Management fee %<input id="fnMgmt" type="number" min="0" max="3" step="0.1" value="1.5"></label><label>Performance fee %<input id="fnPerf" type="number" min="0" max="30" step="1" value="0"></label></div>
    <div id="fnTotal" class="muted" style="margin:8px 0"></div>
    <div class="actions">${btn('Launch fund','submitFund()',!ok,true)}</div>
    <p class="muted" style="font-size:12px">Working capital pays the firm’s running costs (about ${money(E.FUND_TIERS[0].cost)} a year at first) and marketing until fees cover them. Setup fee ${money(fee)}.</p></div></div>`;
  return h;
}
function fundLaunchTotal(){
  let el=$('fnTotal');if(!el)return;let seed=+$('fnSeed').value||0,work=+$('fnWork').value||0,fee=E.fundSetupFee(s),tot=seed+work+fee;
  el.innerHTML=`Cash needed now: <b>${money(tot)}</b> (${money(seed)} seed + ${money(work)} working capital + ${money(fee)} setup). You have ${money(s.cash)}.`+(tot>s.cash?' <span class="loss">Not enough in checking.</span>':'');
}
function submitFund(){
  let r=E.launchFund(s,{name:$('fnName').value,style:$('fnStyle').value,seed:+$('fnSeed').value,working:+$('fnWork').value,mgmt:(+$('fnMgmt').value)/100,perf:(+$('fnPerf').value)/100});
  if(!r.ok)return toast('Cannot launch',r.text,'warn');
  fundTab='Overview';fundNote='Your fund is live. Seed capital is in and the firm is open. Head to Fundraising to bring in investors.';E.tick(s);render();
}
function launchFund(){go('Funds')}

function fundWarnings(f){
  let w=[],h=E.fundHealth(s),tier=E.fundTier(f);
  let due=f.redemptions.map(r=>{let i=f.investors.find(x=>x.id===r.invId);return i?{r,i,amt:i.units*f.nav*r.share}:null}).filter(Boolean);
  let need=due.reduce((v,x)=>v+x.amt,0);
  if(due.length)w.push([need>f.cash?'red':'amber',`Redemptions of ${money(need)} are due by ${dateLabel(Math.min(...due.map(x=>x.r.due)))}`,need>f.cash?`The fund holds ${money(f.cash)} in cash. Raise ${money(need-f.cash)} from the Trading tab or the redemption will be gated and investors will lose confidence.`:'You have enough cash to pay them.']);
  if(E.complianceNeeded(s,f)&&!E.hasCompliance(s,f))w.push(['red','Compliance and operations officer needed','The fund passed $25M. Investors are uneasy and institutions will not commit until you hire one in the Firm tab.']);
  if(f.firm.arrears>0)w.push(['red','The firm is behind on its costs',`${money(f.firm.arrears)} is owed. Move money into the firm from the Firm tab.`]);
  else if(h.burn>0&&h.runway<60)w.push(['amber','The firm is running low on cash',`About ${Math.max(0,Math.floor(h.runway))} days of running costs left (${money(f.firm.cash)}). Payroll is ${money(h.burn*365)} a year. Move money in from the Firm tab or bring in investors.`]);
  if(h.crowd>1.25)w.push(['blue','Size is raising your trading costs',`Price impact is ${Math.round((h.crowd-1)*100)}% higher than for a small fund. Hire traders or spread orders out.`]);
  if(h.top>.3)w.push(['amber',`${h.topName} is ${pct(h.top)} of the fund`,'Investors dislike concentration. Their mood slips while it stays this high.']);
  if(h.cashPct>.45&&E.fundAum(s)>0)w.push(['amber',`${pct(h.cashPct)} of the fund is idle cash`,'Investors pay fees for you to invest. Put it to work.']);
  let low=f.investors.filter(i=>i.sat<40);if(low.length)w.push(['amber',`${low.length} investor${low.length>1?'s are':' is'} uneasy`,'Send a quarterly letter, perform, or cut fees.']);
  if(E.fundAum(s)>=tier.cap*.9)w.push(['blue','The fund is near capacity',`A ${tier.name.toLowerCase()} team can manage ${compact(tier.cap)}. Upgrade from the Firm tab to take more money.`]);
  return w;
}
function perfTable(p){
  const c=(a,b)=>`<td class="num"><span class="${cls(a)}">${signed(a,pct)}</span></td><td class="num muted">${signed(b,pct)}</td><td class="num"><span class="${cls(a-b)}">${signed(a-b,pct)}</span></td>`;
  return `<div class="scroll"><table><thead><tr><th>Period</th><th class="num">You</th><th class="num">Index</th><th class="num">Versus</th></tr></thead><tbody><tr><td>This year (${p.year})${p.ytdMonths<1?'':''}</td>${c(p.ytd,p.ytdBench)}</tr><tr><td>Last 12 months</td>${c(p.r12,p.r12Bench)}</tr><tr><td>Since launch</td>${c(p.all,p.allBench)}</tr></tbody></table></div>`;
}
function fundOverview(f){
  let aum=E.fundValue(s),t=E.fundTrack(s),own=f.ownerShare*aum,out=aum-own,h=E.fundHealth(s),hist=f.history||[];
  let cum=[1];for(const x of hist)cum.push(cum.at(-1)*(1+(x.net??0)));
  let o=metricGrid([['Assets under management',money(aum)],['Your stake',money(own)+' · '+pct(f.ownerShare)],['Outside investors',money(out)+' · '+f.investors.length],['Value per unit',(f.nav||1).toFixed(3)],['Firm cash',money(f.firm.cash)]]);
  let ws=fundWarnings(f);
  if(ws.length)o+=`<div class="card" style="margin-top:12px"><h2>Needs attention</h2>${ws.map(([k,a,b])=>`<div class="item"><span class="pill ${k==='blue'?'blue':k}">${k==='red'?'Urgent':k==='amber'?'Watch':'Info'}</span> <b>${esc(a)}</b><br><small class="muted">${esc(b)}</small></div>`).join('')}</div>`;
  o+=`<div class="dash" style="margin-top:12px"><div class="card"><div class="card-h"><h2>Track record, net of fees</h2><small class="muted">${monthsLabel(t.months)}</small></div>${hist.length>=2?chart(cum.map(v=>(v-1)*100),{fmt:'num',size:'sm'}):'<p class="muted">Performance appears after the first month-end. Investors judge you on this record.</p>'}
    ${perfTable(E.fundPerf(s))}${row('Worst drawdown',t.months?pct(t.maxDD):'—')}${row('Volatility (annualized)',t.months>1?pct(t.vol):'—')}</div>
    <div class="card"><h2>Portfolio</h2>${row('Fund cash',money(f.cash)+' · '+pct(h.cashPct))}${row('Stocks',money(h.stocks))}${row('Index sleeve',money(h.index))}${row('Private holdings',money(h.private))}${row('Largest position',h.topName?h.topName+' · '+pct(h.top):'None')}${row('Positions',h.positions)}${row('Style',esc(f.style))}${row('Team',(f.staff||[]).length+' staff · '+money(E.staffCostYear(f))+' payroll')}${row('Auto-invest',f.strategy?.on?esc(E.STRATS[f.strategy.id].label):'Off')}${row('Fees',feePct(f.mgmtFee)+' management · '+feePct(f.perfFee)+' performance')}<div class="actions" style="margin-top:8px">${btn('Open trading desk',"setFundTab('Trading')",false,true)}</div></div></div>`;
  o+=`<h2 style="margin-top:18px">Private holdings</h2>${ventureHoldings(s.fund,true)}`;
  return o;
}

/* ----- trading desk ----- */
function fundIdx(dir,all){
  let f=s.fund,v=all?(f.index?.units||0)*E.indexPrice(s):+$('fidx').value;
  if(!Number.isFinite(v)||v<=0)return toast('Enter an amount','Use a dollar amount.','warn');
  let ok=dir==='buy'?E.fundInvestIndex(s,v):E.fundSellIndex(s,v);
  if(!ok)return toast('Not possible',dir==='buy'?'The fund does not have that much cash.':'The index sleeve is not that large.','warn');
  fundNote=`${dir==='buy'?'Bought':'Sold'} ${money(v)} of the index for the fund.`;render();
}
function fundRaise(){let t=+$('fraise').value;if(!Number.isFinite(t)||t<=0)return toast('Enter a target','How much cash should the fund hold?','warn');let r=E.fundRaiseCash(s,t);fundNote=r.text;if(r.ok)E.tick(s);render()}
/* ----- investors ----- */
function fundInvestors(f){
  let nav=f.nav||1,out='';
  out+=metricGrid([['Investors',f.investors.length],['Outside money',money(f.investors.reduce((v,i)=>v+i.units*nav,0))],['Your units',pct(f.ownerShare)],['Fund status',f.open?'Open to new money':'Closed'],['Pending redemptions',f.redemptions.length]]);
  out+=`<div class="actions" style="margin:12px 0">${btn('Write quarterly letter','fundLetterNow()',!f.investors.length,true)}${btn(f.open?'Close to new investors':'Reopen to investors','fundToggleOpen()')}</div>`;
  if(f.redemptions.length)out+=`<h2>Redemption notices</h2>`+table(['Investor','Withdrawing','Due'],f.redemptions.map(r=>{let i=f.investors.find(x=>x.id===r.invId);return [esc(i?.name||'Former investor'),i?money(i.units*nav*r.share):'—',dateLabel(r.due)]}));
  out+=`<h2 style="margin-top:18px">Your investors</h2>`;
  if(!f.investors.length)return out+'<p class="muted">No outside investors yet. Open the Fundraising tab to start marketing the fund.</p>';
  let rows=f.investors.slice().sort((a,b)=>b.units-a.units).map(i=>{let v=i.units*nav,g=v-i.invested;return [i.relId&&E.relById(s,i.relId)?`<button class="link" onclick="openPerson(${i.relId})">${esc(i.name)}</button>`:esc(i.name),esc(i.type),money(v),money(i.invested),`<span class="${cls(g)}">${signed(g)}</span>`,dateLabel(i.since),moodPill(i.sat)]});
  return out+table(['Investor','Type','Value','Invested','Gain','Since','Mood'],rows)+`<p class="muted" style="font-size:12.5px">Investors judge you on performance versus the market, fees, concentration and communication. Below about 30 mood they give notice, effective at the next quarter end.</p>`;
}
function fundLetterNow(){let r=E.fundLetter(s);if(!r.ok)return toast('Not yet',r.text,'warn');fundNote=r.text;passTime(r.days||0,'Writing the quarterly letter');render()}
function fundToggleOpen(){E.fundSetOpen(s,!s.fund.open);render()}

/* ----- fundraising ----- */
function fundApplyFees(){
  let m=+$('fmgmt').value/100,p=+$('fperf').value/100;
  if($('fmgmt').value===''||$('fperf').value===''||!Number.isFinite(m)||!Number.isFinite(p))return toast('Fees not changed','Enter both fees as percentages, for example 1.5 and 10.','warn');
  let r=E.fundSetFees(s,m,p);if(!r.ok)return toast('Fees not changed',r.text,'warn');fundNote=r.text;toast('Fees updated',r.text,'info');render();
}
function fundMarketNow(key){let r=E.fundMarket(s,key);if(!r.ok)return toast('Not available',r.text,'warn');fundNote=r.text;E.tick(s,'rest',r.days||1);render()}
function fundPitchNow(id){let r=E.fundPitch(s,id);if(!r.ok)return toast('Not yet',r.text,'warn');fundNote=r.text;E.tick(s,'rest',r.days||1);render()}
function typeGate(f,t){
  let aum=E.fundAum(s),m=E.fundTrack(s).months;
  if(m<t.track)return `${t.track} months of track record`;
  if(t.tier===1&&!(aum>=2e5||m>=6))return 'A $200K fund or 6 months of history';
  if(t.tier===2&&!(aum>=1.5e6&&f.team>=1))return 'A $1.5M fund and the Boutique team';
  if(t.tier===3&&!(aum>=8e6&&f.team>=2))return 'An $8M fund and the Institutional team';
  if(t.tier===3&&E.complianceNeeded(s,f)&&!E.hasCompliance(s,f))return 'A compliance and operations officer';
  return '';
}
function fundFundraising(f){
  let out='',t=E.fundTrack(s),a=E.fundAppeal(s,'Wealthy individual'),ci=s.costIndex||1;
  let verdict=a.score>=.55?'Strong':a.score>=.35?'Decent':a.score>=.18?'Modest':'Weak';
  out+=`<div class="dash"><div class="card"><div class="card-h"><h2>Your pitch</h2><span class="pill ${a.score>=.35?'':'amber'}">${verdict}</span></div>${row('Track record',t.months<3?'Too early to judge':signed(t.alpha,pct)+' versus the market')}${row('Reputation',E.repTier(s.reputation||0))}${row('Fees',a.feeScore>=.85?'Attractive':a.feeScore>=.55?'Competitive':'Expensive')}${row('Extras',[f.deck?'Pitch deck':'',f.rated?'Rated':'',(f.audited||-999)>s.day-400?'Audited':''].filter(Boolean).join(', ')||'None yet')}<p class="muted" style="font-size:12.5px">A fund with a short record can still raise small amounts from people who know you. Larger investors need history, assets and a credible team.</p></div>
  <div class="card"><h2>Fees</h2><div class="actions"><label>Management fee % <small class="muted">0 to 3</small><input id="fmgmt" type="number" min="0" max="3" step="any" value="${(f.mgmtFee*100).toFixed(2)}"></label><label>Performance fee % <small class="muted">0 to 30</small><input id="fperf" type="number" min="0" max="30" step="any" value="${(f.perfFee*100).toFixed(0)}"></label></div><div class="actions">${btn('Apply fees','fundApplyFees()',false,true)}</div><p class="muted" style="font-size:12.5px">The management fee is charged yearly on outside money. The performance fee is charged quarterly on gains above the high-water mark. Typical funds charge 1 to 2% and 10 to 20%. Raising fees upsets current investors and scares off new ones.</p></div></div>`;
  out+=`<h2 style="margin-top:18px">Who could invest</h2>`+table(['Investor type','Typical check','Needs','Appeal'],E.INVESTOR_TYPES.map(tp=>{let g=typeGate(f,tp),ap=E.fundAppeal(s,tp.type).score;return [esc(tp.type),compact(tp.min*ci)+' – '+compact(tp.max*ci),g?`<span class="muted">${esc(g)}</span>`:'<span class="pill">Open</span>',g?'—':ap>=.5?'High':ap>=.3?'Medium':'Low']}));
  out+=`<h2 style="margin-top:18px">Marketing</h2><p class="muted" style="margin-top:0">The firm pays for marketing from its own cash (${money(f.firm.cash)}). Campaigns produce leads you then pitch.</p><div class="acts">${E.fundMarketInfo(s).map(m=>`<button class="act" ${m.ok?'':'disabled'} onclick="fundMarketNow('${m.key}')"><b>${esc(m.label)}</b><small>${m.cost?money(m.cost)+' · ':'Free · '}${esc(m.ok?m.desc:m.why)}</small></button>`).join('')}</div>`;
  let pros=f.prospects.slice().sort((a,b)=>b.day-a.day);
  out+=`<h2 style="margin-top:18px">Pipeline</h2>`+(pros.length?table(['Prospect','Type','Could invest','Source','Status',''],pros.map(p=>{let act=p.status==='Lead'||(p.status==='Reviewing'&&p.due<=s.day)?btn('Send pitch',`fundPitchNow(${p.id})`,false,true):p.status==='Pitched'?`<small class="muted">Answer by ${dateLabel(p.due)}</small>`:p.status==='Reviewing'?`<small class="muted">Back on ${dateLabel(p.due)}</small>`:'';return [esc(p.name),esc(p.type),'up to '+money(p.capacity),esc(p.source),`<span class="pill ${p.status==='Committed'?'':p.status==='Passed'?'red':'gray'}">${p.status==='Committed'?'Invested '+money(p.amount||0):p.status}</span>`,act]})):'<p class="muted">No prospects yet. Run a campaign or ask your connections below.</p>');
  let cons=(s.relations||[]).filter(r=>['family','friend','work','mentor','contact'].includes(r.kind)&&r.bond>=20&&!f.investors.some(i=>i.relId===r.id)).map(r=>({r,k:E.knownFacts(s,r)})).sort((a,b)=>(b.k.wealth??0)-(a.k.wealth??0)||b.r.bond-a.r.bond);
  out+=`<h2 style="margin-top:18px">Ask your connections</h2><p class="muted" style="margin-top:0">People you know may invest, decline, or start small. Closer relationships say yes more often. Their means are only visible once you know them well.</p>`;
  out+=cons.length?table(['Person','Relationship','Means',''],cons.slice(0,12).map(({r,k})=>{let cd=(r.cd?.fund??0)>s.day;return [`<button class="link" onclick="openPerson(${r.id})">${esc(r.name)}</button>`,esc(r.role)+' · '+E.bondLabel(r.bond),k.wealth!=null?money(k.wealth):k.band||'Unknown',btn(cd?'Again '+dateLabel(r.cd.fund):'Pitch the fund',`socialAct(${r.id},'fund')`,cd||r.bond<25,false)]})):'<p class="muted">Get to know more people from the People page first.</p>';
  return out;
}

/* ----- firm ----- */
function moveMoneyHtml(f){
  let nav=E.fundNav?E.fundNav(s):f.nav||1,stake=f.ownerUnits*(f.nav||1),opt=(id,sel)=>[['me','Your checking',s.cash],['firm','The firm',f.firm.cash],['fund','Your fund stake',Math.min(stake,f.cash)]].map(([k,l,v])=>`<option value="${k}" ${k===sel?'selected':''}>${l} (${money(v)})</option>`).join('');
  return `<div class="form"><label>From<select id="mvFrom" onchange="mvSync()">${opt('','me')}</select></label><label>To<select id="mvTo">${opt('','firm')}</select></label><label>Amount ($)<input id="mvAmt" type="number" min="1" step="1000" placeholder="0"></label><div class="actions">${btn('Move money','fundMoveNow()',false,true)}${btn('Move max','fundMoveMax()')}</div></div><small class="muted">The fund pays fees to the firm on its own. Your stake can only be drawn from the fund’s spare cash, at today’s value per unit, so raise cash on the Trading tab first if needed. Every move is between your own pockets: nothing is taxed or counted as spending.</small>`;
}
function mvSync(){let f=$('mvFrom').value,t=$('mvTo');if(t.value===f){for(const o of t.options)if(o.value!==f){t.value=o.value;break}}}
function fundMoveMax(){let f=s.fund,from=$('mvFrom').value,v=from==='me'?s.cash:from==='firm'?f.firm.cash:Math.min(f.ownerUnits*(f.nav||1),f.cash);$('mvAmt').value=Math.floor(v*100)/100}
function fundMoveNow(){let r=E.fundTransfer(s,+$('mvAmt').value,$('mvFrom').value,$('mvTo').value);if(!r.ok)return toast('Not possible',r.text,'warn');fundNote=r.text;render()}
function fundUpgradeNow(){let r=E.fundUpgrade(s);if(!r.ok)return toast('Not possible',r.text,'warn');fundNote=r.text;render()}
function fundFirm(f){
  let tier=E.fundTier(f),nx=E.FUND_TIERS[f.team+1],months=f.firm.months.slice(-12),rev=months.reduce((v,m)=>v+m.rev,0),exp=months.reduce((v,m)=>v+m.exp,0);
  let outside=f.investors.reduce((v,i)=>v+i.units*(f.nav||1),0),yearFee=outside*f.mgmtFee,breakEven=f.mgmtFee>0?tier.cost/f.mgmtFee:Infinity;
  let out=metricGrid([['Firm cash',money(f.firm.cash)],['Platform',tier.name],['Running costs',money(tier.cost)+' / year'],['Fees earned, lifetime',money(f.fees||0)],['Capacity',compact(tier.cap)]]);
  out+=`<div class="dash" style="margin-top:12px"><div class="card"><h2>The business</h2>${row('Management fees at today’s size',money(yearFee)+' / year')}${row('Running costs',money(tier.cost)+' / year')}${row('Profit at today’s size',`<span class="${cls(yearFee-tier.cost)}">${signed(yearFee-tier.cost)}</span> / year`)}${row('Break-even outside money',Number.isFinite(breakEven)?money(breakEven):'Needs a fee')}${row('Revenue, last 12 months',money(rev))+row('Costs, last 12 months',money(exp))+row('Net, last 12 months',`<span class="${cls(rev-exp)}">${signed(rev-exp)}</span>`)}${f.perfPaid?row('Performance fees, lifetime',money(f.perfPaid)):''}${f.firm.arrears>0?row('Unpaid costs',`<span class="loss">${money(f.firm.arrears)}</span>`):''}<p class="muted" style="font-size:12.5px">Fees are paid by the fund to the firm. The firm pays salaries, rent, data and marketing. Firm cash counts toward your net worth, but you cannot spend it until you pay it out.</p></div>
  <div class="card"><h2>Move money</h2>${moveMoneyHtml(f)}</div></div>`;
  out+=`<div class="card" style="margin-top:12px"><h2>Platform: ${esc(tier.name)}</h2><p class="muted" style="margin-top:0">${esc(tier.desc)} Hiring staff is separate and lives in the Team section below.</p>`+(nx?`${row('Next: '+nx.name,esc(nx.desc))}${row('Upgrade cost',money(nx.upgrade)+' from the firm')}${row('New running costs',money(nx.cost)+' / year')}${row('New capacity',compact(nx.cap))}<div class="actions">${btn('Upgrade the team','fundUpgradeNow()',f.firm.cash<nx.upgrade,true)}</div>`:'<p>You run the largest platform available.</p>')+`</div>`;
  out+=fundTeamHtml(f);
  if(months.length)out+=`<h2 style="margin-top:18px">Monthly results</h2>`+table(['Month','Revenue','Costs','Profit'],months.slice().reverse().map(m=>[dateLabel(m.day),money(m.rev),money(m.exp),`<span class="${cls(m.rev-m.exp)}">${signed(m.rev-m.exp)}</span>`]));
  return out;
}
function fundsView(){
  if(!s.fund)return fundLaunchView();
  let f=E.fundInit(s),body=fundTab==='Trading'?fundTrading(f):fundTab==='Investors'?fundInvestors(f):fundTab==='Fundraising'?fundFundraising(f):fundTab==='Firm'?fundFirm(f):fundOverview(f);
  return `<h1 style="margin-bottom:0">${esc(f.name)}</h1><p class="muted" style="margin:2px 0 0">${esc(f.style)} · ${E.fundTier(f).name} · founded ${dateLabel(f.founded)}</p>${fundTabs()}${fundNoteHtml()}${body}`;
}
const _afterRender=afterRender;
afterRender=function(){_afterRender();{let L=document.querySelector('.layout');if(L)L.classList.toggle('wide',tab==='Markets'||(tab==='Funds'&&fundTab==='Trading'&&!!s.fund))}if(tab==='Funds'){if($('fqty')){$('content').oninput=updateFundQuote;updateFundQuote()}else if($('fnSeed')){$('content').oninput=fundLaunchTotal;fundLaunchTotal()}}};

/* ---------- v0.20: safer saves, research tools, accessibility ---------- */
window.alert=msg=>toast('Notice',String(msg),'warn');

/* custom and saved screens */
const CUST_FIELDS=[['peMax','Max P/E'],['peMin','Min P/E'],['growthMin','Min growth %'],['yldMin','Min yield %'],['marginMin','Min margin %'],['capMin','Min cap ($M)'],['capMax','Max cap ($M)'],['volMax','Max volatility %'],['momMin','Min 6M return %']];
function customOk(x,f){
  const num=k=>f[k]===''||f[k]==null||!Number.isFinite(+f[k])?null:+f[k];let v;
  if((v=num('peMax'))!=null&&!(x.pe!=null&&x.pe>0&&x.pe<=v))return false;
  if((v=num('peMin'))!=null&&!(x.pe!=null&&x.pe>=v))return false;
  if((v=num('growthMin'))!=null&&!(x.growth*100>=v))return false;
  if((v=num('yldMin'))!=null&&!(x.yld*100>=v))return false;
  if((v=num('marginMin'))!=null&&!(x.margin*100>=v))return false;
  if((v=num('capMin'))!=null&&!(x.cap/1e6>=v))return false;
  if((v=num('capMax'))!=null&&!(x.cap/1e6<=v))return false;
  if((v=num('volMax'))!=null&&!(x.vol*Math.sqrt(252)*100<=v))return false;
  if((v=num('momMin'))!=null&&!((x.mom6??-9)*100>=v))return false;
  return true;
}
SCREENS.Custom={f:x=>customOk(x,T.custom||{}),tip:'Build and save your own filters'};
function tCustom(k,v){T.custom={...(T.custom||{}),[k]:v};T.rows=30;tRender()}
function tSaveScreen(){let name=($('tscname')?.value||'').trim().slice(0,24),f={...(T.custom||{})};if(!name)return toast('Name it first','Type a name for the screen.','warn');if(!Object.values(f).some(v=>v!==''&&v!=null))return toast('Nothing to save','Set at least one filter.','warn');s.savedScreens??=[];if(s.savedScreens.length>=12)return toast('Too many screens','Delete one first.','warn');s.savedScreens.push({name,f});saveThrottled();tRender()}
function tLoadScreen(i){let x=(s.savedScreens||[])[i];if(!x)return;T.screen='Custom';T.custom={...x.f};T.rows=30;tRender()}
function tDelScreen(i){(s.savedScreens||[]).splice(i,1);saveThrottled();tRender()}
const _tScreenerHtml20=tScreenerHtml;
tScreenerHtml=function(){
  let h=_tScreenerHtml20(),extra='',saved=s.savedScreens||[];
  if(saved.length)extra+=`<div class="chips" style="margin-bottom:6px"><small class="muted">Saved:</small> ${saved.map((x,i)=>`<span class="chip"><span onclick="tLoadScreen(${i})">${esc(x.name)}</span> <span title="Delete" aria-label="Delete ${esc(x.name)}" role="button" tabindex="0" onclick="tDelScreen(${i})" onkeydown="if(event.key==='Enter')tDelScreen(${i})">×</span></span>`).join(' ')}</div>`;
  if(T.screen==='Custom'){let f=T.custom||{};extra+=`<div class="card" style="margin-bottom:8px"><div class="trow3" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px">${CUST_FIELDS.map(([k,l])=>`<label style="font-size:12px">${l}<input type="number" step="any" value="${f[k]??''}" onchange="tCustom('${k}',this.value)"></label>`).join('')}</div><div class="actions" style="margin-top:8px"><input id="tscname" placeholder="Name this screen" maxlength="24" style="max-width:180px">${btn('Save screen','tSaveScreen()')}${btn('Clear','T.custom={};tRender()')}</div></div>`}
  return h.includes('<div class="tfilters">')?h.replace('<div class="tfilters">',extra+'<div class="tfilters">'):extra+h;
};

/* notes and price alerts in the research panel */
function tNoteSave(id){E.setNote(s,id,$('tnote')?.value||'');saveThrottled();toast('Note saved','','info')}
function tAlertAdd(id){let dir=$('talDir').value,p=+$('talPx').value,r=E.addAlert(s,id,dir,p);if(!r.ok)return toast('Alert not set',r.text,'warn');toast('Alert set',r.text,'info');saveThrottled();tRender()}
function tAlertDel(id){E.removeAlert(s,id);saveThrottled();tRender()}
const _tResearchHtml20=tResearchHtml;
tResearchHtml=function(c){
  let h=_tResearchHtml20(c);
  h=h.replace(`onclick="tTab('News')">News</button>`,`onclick="tTab('News')">News</button><button class="${T.rtab==='Notes'?'on':''}" onclick="tTab('Notes')">Notes &amp; alerts</button>`);
  if(T.rtab!=='Notes')return h;
  let note=(s.notes||{})[c.id],al=(s.alerts||[]).filter(a=>a.cid===c.id);
  h+=`<div class="card" style="margin-top:10px"><h3 style="margin-top:0">Your notes on ${esc(c.ticker)}</h3><textarea id="tnote" rows="5" maxlength="1200" style="width:100%" placeholder="Thesis, risks, what would change your mind">${esc(note?.text||'')}</textarea><div class="actions">${btn('Save note',`tNoteSave('${c.id}')`,false,true)}</div>${note?`<small class="muted">Last saved ${dateLabel(note.day)}</small>`:''}</div>`;
  h+=`<div class="card" style="margin-top:10px"><h3 style="margin-top:0">Price alerts</h3><p class="muted" style="margin:0 0 8px;font-size:12.5px">Now ${money(c.price)}. You get a message when the price crosses your level.</p><div class="actions"><select id="talDir"><option value="above">Goes above</option><option value="below">Falls below</option></select><input id="talPx" type="number" step="0.01" min="0.01" placeholder="Price" value="${(c.price*1.1).toFixed(2)}" style="max-width:120px">${btn('Set alert',`tAlertAdd('${c.id}')`,false,true)}</div>${al.map(a=>`<div class="item row"><span>${a.dir==='above'?'Above':'Below'} ${money(a.price)}</span>${btn('Remove',`tAlertDel(${a.id})`)}</div>`).join('')}</div>`;
  return h;
};

/* strategy results */
const _tStrategyHtml20=tStrategyHtml;
tStrategyHtml=function(){
  let h=_tStrategyHtml20(),key=tIsFund()?'fund':'me',r=E.strategyReport(s,key);
  if(!r||r.days<1)return h;
  let d=r.ret-r.idxRet;
  return `<div class="card" style="margin-bottom:12px"><div class="card-h"><h2>Results so far</h2><small class="muted">${r.days} days running</small></div>${row('Account value change',`<span class="${cls(r.ret)}">${signed(r.ret,pct)}</span> <small class="muted">(${money(r.base)} to ${money(r.now)})</small>`)}${row('Index over the same time',`<span class="${cls(r.idxRet)}">${signed(r.idxRet,pct)}</span>`)}${row('Versus index',`<span class="${cls(d)}">${signed(d,pct)}</span>`)}${row('Trades made',r.trades)}${key==='me'?row('Assistant fees paid',money(r.fees)):''}<small class="muted">Account change includes any deposits or withdrawals since the start.</small></div>`+h;
};

/* fund growth plan and capacity */
const _fundOverview20=fundOverview;
fundOverview=function(f){
  let h=_fundOverview20(f),hl=E.fundHealth(s),aum=E.fundValue(s),sales=(f.staff||[]).some(x=>['sales','head'].includes(x.role));
  let steps=[[f.open,'Fund is open to new money'],[f.investors.length>0,'At least one outside investor'],[f.prospects.some(p=>['Pitched','Committed'].includes(p.status))||f.investors.length>=3,'Prospects in the pipeline (ask contacts or run marketing)'],[sales,'A salesperson on the team'],[hl.runway>=90,'At least 90 days of firm cash']];
  let plan=aum<5e6*(s.costIndex||1)?`<div class="card" style="margin-top:12px"><h2>Growth plan</h2>${steps.map(([ok,t])=>`<div class="item"><span class="pill ${ok?'':'amber'}">${ok?'Done':'To do'}</span> ${esc(t)}</div>`).join('')}<small class="muted">Without marketing, a small fund adds an investor every couple of years.</small></div>`:'';
  let burn=`<div class="muted" style="margin-top:8px;font-size:12.5px">Firm burn ${money(hl.burn*365)} a year · runway ${hl.runway>900?'long':Math.max(0,Math.floor(hl.runway))+' days without fee income'}${hl.crowd>1.25?` · trading costs are ${Math.round((hl.crowd-1)*100)}% higher at this size`:''}</div>`;
  return h+burn+plan;
};

/* save size */
const _saveTools20=saveTools;
saveTools=function(){let kb=0;try{kb=Math.round(pack().length/1024)}catch{}return _saveTools20()+`<p class="muted">This save is about ${kb} KB. Browsers allow around 5 MB per site; the game warns you if it cannot save.</p>`};

/* lifestyle preview */
const _lifestyleView20=lifestyleView;
lifestyleView=function(){
  let plan={...(s.lifestylePlan||{})},ci=s.costIndex||1,now=E.satisfactionTarget(s),levels=['Essential','Comfortable','Premium','Luxury','Extravagant'];
  let rows=Object.keys(E.lifestylePrices).map(k=>{let i=plan[k]||0;if(i>=4)return `<div class="item row"><span>${esc(k[0].toUpperCase()+k.slice(1))}</span><span class="muted">Top tier already</span></div>`;let up={...plan,[k]:i+1},gain=E.satisfactionTarget(s,up)-now,extra=(E.lifestylePrices[k][i+1]-E.lifestylePrices[k][i])*ci;return `<div class="item row"><span>${esc(k[0].toUpperCase()+k.slice(1))}: ${levels[i]} to ${levels[i+1]}</span><span><b>+${gain.toFixed(1)}</b> satisfaction · <b>${money(extra*365)}</b> a year</span></div>`}).join('');
  return `<div class="card" style="margin-bottom:12px"><div class="card-h"><h2>What your choices do</h2><small class="muted">Satisfaction drifts toward ${Math.round(E.clamp(now,0,100))}/100 (now ${Math.round(s.satisfaction)})</small></div>${rows}<small class="muted">Gains shrink as you go up. Housing and owning a few assets also count. Debt lowers it.</small></div>`+_lifestyleView20();
};

/* accessibility pass */
function a11y(){
  for(const b of document.querySelectorAll('button:not([aria-label])')){if(!b.textContent.trim())b.setAttribute('aria-label',b.title||'Button')}
  for(const b of document.querySelectorAll('#nav button')){b.setAttribute('aria-current',b.classList.contains('active')?'page':'false')}
  for(const c of document.querySelectorAll('.chart-wrap:not([role])')){let v=(c.dataset.v||'').split(',');c.setAttribute('role','img');c.setAttribute('aria-label','Chart, '+v.length+' points, latest '+(v.at(-1)||''))}
  for(const t of document.querySelectorAll('th:not([scope])'))t.setAttribute('scope','col');
  for(const x of document.querySelectorAll('[onclick]:not(button):not(a):not(input):not(select):not([tabindex])')){if(x.closest('#modal')||x.classList.contains('chart-wrap'))continue;x.setAttribute('tabindex','0');x.setAttribute('role','button')}
}
document.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&e.target?.getAttribute?.('role')==='button'&&e.target.tagName!=='BUTTON')e.target.click();
  if(e.key==='Tab'&&isModalOpen()){let m=$('modal'),f=[...m.querySelectorAll('button:not([disabled]),input,select,textarea,[tabindex="0"]')].filter(x=>x.offsetParent!==null);if(!f.length)return;let i=f.indexOf(document.activeElement);if(e.shiftKey&&i<=0){f.at(-1).focus();e.preventDefault()}else if(!e.shiftKey&&(i===f.length-1||i<0)){f[0].focus();e.preventDefault()}}
});
let _lastFocus=null;const _openModal20=openModal;openModal=function(h,l){_lastFocus=document.activeElement;_openModal20(h,l)};
const _closeModal20=closeModal;closeModal=function(n){_closeModal20(n);try{_lastFocus?.focus?.()}catch{}};
const _afterRender20=afterRender;afterRender=function(){_afterRender20();a11y()};

/* ---------- v0.21: clearer portfolio, honest returns, fund track record ---------- */
function allocStack(parts){
  let tot=parts.reduce((v,p)=>v+Math.max(0,p[1]),0)||1,cols=['var(--c1)','var(--c2)','var(--c3)','var(--c4)','var(--c5)','var(--c6)','var(--c7)','var(--c8)'];
  return `<div class="stack" role="img" aria-label="Allocation">${parts.map((p,i)=>p[1]>0?`<i title="${esc(p[0])} ${pct(p[1]/tot)}" style="width:${p[1]/tot*100}%;background:${cols[i%8]}"></i>`:'').join('')}</div><div class="chips" style="font-size:12.5px">${parts.filter(p=>p[1]>0).map((p,i)=>`<span class="chip"><span style="display:inline-block;width:9px;height:9px;border-radius:3px;background:${cols[parts.indexOf(p)%8]};margin-right:5px"></span>${esc(p[0])} ${money(p[1])} · ${pct(p[1]/tot)}</span>`).join(' ')}</div>`;
}
function portfolio(){
  let rows=holdingRows(s),stocks=rows.reduce((v,r)=>v+r.val,0),ix=E.indexValue(s),x=s.index||{units:0,cost:0},invested=stocks+ix;
  let cost=rows.reduce((v,r)=>v+(r.basis!=null?r.basis*r.q:r.val),0)+(x.units?x.cost:0),open=invested-cost,day=rows.reduce((v,r)=>v+r.day,0);
  let p=s.perf,ret=p?p.twr-1:0,idxRet=p?E.indexPrice(s)/p.idx0-1:0,since=p?dateLabel(p.since):'';
  let h=`<p class="muted" style="margin:0 0 4px;max-width:760px">Your stocks and index fund. Money you add is never counted as profit: returns below are measured on what you hold, not on what you deposit.</p>`;
  h+=metricGrid([['Invested',money(invested),'stocks and index fund'],['Open gain or loss',`<span class="${cls(open)}">${signed(open)}</span>`,cost>0?signed(open/cost,pct)+' on '+money(cost)+' cost':'Nothing invested'],['Return on investments',p&&p.eq>1?`<span class="${cls(ret)}">${signed(ret,pct)}</span>`:'—','since '+(since||'now')+', deposits excluded'],['Index, same period',p?`<span class="${cls(idxRet)}">${signed(idxRet,pct)}</span>`:'—',p&&p.eq>1?(ret>=idxRet?'You are ahead by ':'You trail by ')+pct(Math.abs(ret-idxRet)):''],['Today',`<span class="${cls(day)}">${signed(day)}</span>`,'stocks only'],['Cash waiting',money(s.cash),'in checking']]);
  let own=s.fund?E.fundValue(s)*s.fund.ownerShare:0,priv=s.privateHoldings.reduce((v,b)=>v+b.value*b.equity,0),biz=s.businesses.reduce((v,b)=>v+(b.publicId?0:E.businessValue(b)*b.owner),0),re=s.properties.reduce((v,q)=>v+q.value-q.loan,0);
  h+=`<div class="card" style="margin-bottom:14px"><div class="card-h"><h2>Where your wealth sits</h2><small class="muted">Net of loans on property</small></div>${allocStack([['Stocks',stocks],['Index fund',ix],['Checking',Math.max(0,s.cash)],['Savings',s.savings],['Property equity',re],['Private holdings',priv],['Businesses',biz],['Your fund stake',own]])}</div>`;
  h+=indexCardHtml();
  h+=`<h3 style="margin-top:18px">Stocks you own</h3>`;
  if(rows.length){
    h+='<div class="hold">'+table(['Holding','Shares','Avg cost','Price','Value','Gain or loss','Weight','Tax status'],rows.map(r=>{let held=s.basisDay?.[r.c.id],age=held!=null?s.day-held:null,lt=age!=null&&age>365;return [`<button class="link" onclick="selectCompany('${r.c.id}')"><b>${esc(r.c.ticker)}</b> <small class="muted">${esc(r.c.name)}</small></button>`,r.q.toLocaleString(),r.basis!=null?money(r.basis):'—',`${money(r.c.price)}<br><small class="${cls(r.day)}">${signed(r.c.prev?r.c.price/r.c.prev-1:0,pct)}</small>`,money(r.val),r.pl!=null?`<span class="${cls(r.pl)}">${signed(r.pl)}</span><br><small class="${cls(r.pl)}">${signed(r.basis?r.c.price/r.basis-1:0,pct)}</small>`:'—',pct(stocks?r.val/stocks:0),age==null?'—':lt?'<span class="pill">Long-term</span>':`<span class="pill amber">Short-term</span><br><small class="muted">long-term in ${Math.max(0,366-age)}d</small>`]}))+'</div>';
    let sec={};for(const r of rows)sec[r.c.sector]=(sec[r.c.sector]||0)+r.val;
    h+=`<div class="muted" style="margin-top:8px;font-size:12.5px">By sector: ${Object.entries(sec).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${esc(k)} ${pct(v/stocks)}`).join(' · ')}</div>`;
  }else h+='<p class="muted">No stocks yet. Browse <button class="link" onclick="go(\'Markets\')">Markets</button> to buy your first shares, or put money in the index fund above.</p>';
  h+=`<div class="dash" style="margin-top:16px"><div class="card"><h2>Results</h2>${row('Realized gains, lifetime',`<span class="${cls(s.realizedPnl||0)}">${signed(s.realizedPnl||0)}</span>`)}${row('Tax paid on sales and dividends',money(s.taxes||0))}${row('Loss carry-forward',money(s.taxLoss||0))}</div><div class="card"><h2>Other assets</h2>${row('Savings',money(s.savings))}${row('Private investments',money(priv))}${row('Private businesses',money(biz))}${row('Property equity',money(re))}${s.fund?row('Fund ownership',money(own)):''}</div></div>`;
  return h;
}
const _tStrategyHtml21=tStrategyHtml;
tStrategyHtml=function(){
  let h=_tStrategyHtml20(),key=tIsFund()?'fund':'me',r=E.strategyReport(s,key);
  if(!r||r.days<1)return h;
  let d=r.ret-r.idxRet;
  return `<div class="card" style="margin-bottom:12px"><div class="card-h"><h2>Results so far</h2><small class="muted">${r.days} days running</small></div>${row('Return on investments',`<span class="${cls(r.ret)}">${signed(r.ret,pct)}</span> <small class="muted">deposits and withdrawals excluded</small>`)}${row('Profit or loss',`<span class="${cls(r.gain)}">${signed(r.gain)}</span>`)}${row('Index over the same time',`<span class="${cls(r.idxRet)}">${signed(r.idxRet,pct)}</span>`)}${row('Versus index',`<span class="${cls(d)}">${signed(d,pct)}</span>`)}${row('Trades made',r.trades)}${key==='me'?row('Assistant fees paid',money(r.fees)):''}<small class="muted">Measured on what is invested, so adding cash or buying more does not look like a gain.</small></div>`+h;
};
/* fund: track record, risk and peers */
const _fundOverview21=fundOverview;
fundOverview=function(f){
  let h=_fundOverview21(f),k=E.fundRisk(s),L=E.fundLeague(s),out='';
  if(k&&k.ready){
    const m=(l,v,d)=>cardMetric(l,v,d||'');
    out+=`<div class="card" style="margin-top:12px"><div class="card-h"><h2>Risk and quality of returns</h2><small class="muted">${k.months} months, after fees</small></div><div class="metrics">${m('Per year',`<span class="${cls(k.ann)}">${signed(k.ann,pct)}</span>`,'index '+signed(k.bann,pct))}${m('Volatility',pct(k.vol),'annualized')}${m('Worst drop',pct(k.maxDD),'peak to trough')}${m('Sharpe ratio',k.sharpe.toFixed(2),'return per unit of risk')}${m('Beta',k.beta.toFixed(2),'1.00 moves with market')}${m('Alpha',`<span class="${cls(k.alpha)}">${signed(k.alpha,pct)}</span>`,'a year, beta-adjusted')}${m('Beat the index',pct(k.hit),'of months')}</div><small class="muted">Best month ${signed(k.best,pct)} · worst ${signed(k.worst,pct)}${k.up!=null&&k.down!=null?` · captures ${Math.round(k.up*100)}% of up months and ${Math.round(k.down*100)}% of down months`:''}. Institutions look at risk-adjusted numbers, not just return.</small></div>`;
  }else out+=`<div class="card" style="margin-top:12px"><h2>Risk and quality of returns</h2><p class="muted" style="margin:0">Risk statistics appear after three months of history.</p></div>`;
  if(L&&L.rows.length){
    out+=`<div class="card" style="margin-top:12px"><div class="card-h"><h2>League table</h2><small class="muted">${L.months<12?'Since launch':'Trailing 12 months'}, after fees</small></div><p style="margin:0 0 8px">You rank <b>${L.rank}</b> of ${L.of} funds. ${L.months>=12?'Allocators read this table twice a year.':'A full year of history is needed before investors react to your ranking.'}</p>${table(['#','Fund','Style','Assets','Return'],L.rows.slice(0,8).map((r,i)=>[i+1,r.you?`<b>${esc(r.name)} (you)</b>`:esc(r.name),esc(r.style),compact(r.aum),`<span class="${cls(r.ret)}">${signed(r.ret,pct)}</span>`]))}${L.rank>8?`<small class="muted">…you are at ${L.rank}</small>`:''}</div>`;
  }
  return h+out;
};

/* ---------- v0.21: profile, education and heading cleanup ---------- */
function profileView21(){
  let age=(s.startAge||18)+Math.floor(s.day/365),net=E.worth(s),rank=E.rank(s),ce=E.active(s);
  let role=ce?'CEO · '+esc(ce.name):s.fund?'Fund manager · '+esc(s.fund.name):s.job?esc(s.job.name):s.study?'Full-time student':'Unemployed';
  let fx=Object.entries(s.fieldExperience||{});
  let h=`<div class="dash"><div class="card"><div class="card-h"><h2>${esc(s.name)}</h2>${btn('Rename','rename()')}</div>${row('Age',age)}${row('Current role',role)}${row('Education',esc(s.education))}${row('Reputation',E.repTier(s.reputation)+' <small class="muted">'+Math.round(s.reputation)+'</small>')}${row('World wealth rank','#'+rank.toLocaleString()+' of '+E.population(s).toLocaleString()+' <small class="muted">estimated</small>')}</div>
  <div class="card"><div class="card-h"><h2>Career and skills</h2></div>${row('Knowledge',s.knowledge.toFixed(1))}${row('Work experience',s.experience+' days')}${row('Days worked',s.daysWorked)}${fx.map(([f,d])=>row(esc(f)+' experience',d+' days')).join('')}${row('Lifetime wages',money(s.wages))}<small class="muted">Investing, running a business and study all build knowledge. It improves hiring, fundraising and fund inflows.</small></div></div>
  <div class="card" style="margin-top:12px"><div class="card-h"><h2>Lifetime totals</h2></div><div class="metrics" style="margin:0">${cardMetric('Taxes paid',money(s.taxes))}${cardMetric('Living expenses',money(s.expenseTotal))}${cardMetric('Companies owned',s.businesses.length)}${cardMetric('Net worth',money(net))}</div></div>
  <div class="card" style="margin-top:12px"><div class="card-h"><h2>Net worth over time</h2></div>${chart([...s.history,net])}</div>${reviewList()}${saveTools()}<p class="muted" style="font-size:11.5px;margin-top:14px">World seed ${s.seed}</p>`;
  return h;
}
function educationView21(){
  let h=(s.job||E.active(s)?'<div class="notice" style="margin-bottom:12px">Full-time education means leaving employment or your CEO role first.</div>':'')+(s.fund?'':'');
  if(s.study)return h+`<div class="card"><div class="card-h"><h2>${esc(s.study.name)}</h2><span class="pill">Enrolled</span></div><p>${s.study.left} class days remaining. Class days are weekdays; you cannot hold a job while enrolled.</p><div class="actions">${btn('Withdraw from program','leaveSchool()')}</div></div>`;
  h+=`<p class="muted" style="margin-top:0;max-width:720px">Degrees raise your hiring odds, speed up knowledge and open doors. Tuition comes from your cash first; any shortfall becomes student debt.</p><div class="hgrid">`;
  h+=education.map((e,i)=>{let done=E.educationRank(e.name)<=E.educationRank(s.education),gate=i===3&&E.educationRank(s.education)<3,blocked=!!s.job||!!E.active(s);
    return `<div class="card"><div class="card-h"><h3 style="margin:0">${esc(e.name)}</h3>${done?'<span class="pill">Completed</span>':gate?'<span class="pill amber">Locked</span>':''}</div>${row('Length',e.days+' class days <small class="muted">about '+(e.days/260).toFixed(1)+' years</small>')}${row('Tuition',money(e.cost))}${gate?'<small class="muted">Requires a bachelor’s degree.</small>':''}${done?'':`<div class="actions">${btn('Enroll · 1 day',`enroll(${i})`,blocked||gate,true)}</div>`}</div>`}).join('')+'</div>';
  return h;
}
function demoteHeadings(){const c=document.getElementById('content');if(!c)return;const hs=c.querySelectorAll('h1');for(let i=1;i<hs.length;i++){const h2=document.createElement('h2');h2.innerHTML=hs[i].innerHTML;h2.className=hs[i].className;h2.setAttribute('style',hs[i].getAttribute('style')||'');hs[i].replaceWith(h2)}}
const _afterRender21=afterRender;afterRender=function(){_afterRender21();demoteHeadings()};

/* ---------- v0.22: market themes ---------- */
const _macroPanel22=macroPanel;
macroPanel=function(){
  let h=_macroPanel22(),t=s.theme,hist=(s.themeHistory||[]).filter(x=>x.end).slice(-4).reverse(),T=E.THEMES;
  let card='';
  if(t){
    let d=T[t.key],age=Math.floor((s.day-t.start)/30),ph=t.turned?(d.down||{}):d.up,secs=Object.keys(ph);
    card=`<div class="card" style="margin:12px 0"><div class="card-h"><h2>${esc(d.name)}</h2><span class="pill ${t.turned?'amber':'blue'}">${t.turned?'Unwinding':'Building'}</span></div><p style="margin:0 0 8px">${esc(t.turned?d.turn:d.start)}</p>${row('Running for',age+' months')}${row('Sectors in play',esc(secs.join(', ')||'Broad market'))}<small class="muted">Themes tilt sector growth and sentiment for a year or two. They are the stories behind big sector moves.</small></div>`;
  }else card=`<div class="card" style="margin:12px 0"><h2>Market theme</h2><p class="muted" style="margin:0">No big story is driving sectors right now. Themes such as booms, credit crunches and energy shocks come along every few years.</p></div>`;
  if(hist.length)card+=`<div class="muted" style="font-size:12.5px;margin-bottom:10px">Past themes: ${hist.map(x=>`${esc(T[x.key].name)} (${dateLabel(x.start).slice(-4)})`).join(' · ')}</div>`;
  return h+card;
};

/* v0.22: insurance and stress tests */
function insuranceToggle(k){let r=E.setInsurance(s,k,!(s.insurance||{})[k]);toast('Insurance',r.text,'info');saveThrottled();render()}
const _lifestyleView22=lifestyleView;
lifestyleView=function(){
  let h=_lifestyleView22();
  const card=`<div class="card" style="margin-top:14px"><div class="card-h"><h2>Insurance</h2><small class="muted">Premiums come out of daily living costs</small></div>${Object.entries(E.INSURANCE).map(([k,d])=>{let on=!!(s.insurance||{})[k];return `<div class="item row"><span><b>${esc(d.label)}</b> ${on?'<span class="pill">Covered</span>':'<span class="pill amber">Not covered</span>'}<br><small class="muted">${esc(d.desc)} ${money(d.daily(s)*365)} a year.</small></span>${btn(on?'Cancel':'Buy',`insuranceToggle('${k}')`,false,!on)}</div>`}).join('')}</div>`;
  return h+card;
};
function stressCard(key){
  let r=E.stressTest(s,key);if(!r.length||!(r[0].total>0))return '';
  return `<div class="card" style="margin-top:12px"><div class="card-h"><h2>Stress test</h2><small class="muted">What a bad scenario would do today</small></div>${r.map(x=>row(esc(x.name),`<span class="${cls(x.pnl)}">${signed(x.pnl)}</span> <small class="muted">${signed(x.pct,pct)}</small>`)).join('')}<small class="muted">Rough estimates from each holding’s beta, sector and valuation. Real moves can be larger.</small></div>`;
}
const _portfolio22=portfolio;portfolio=function(){let h=_portfolio22();return h+stressCard('me')};
const _fundOverview22=fundOverview;fundOverview=function(f){return _fundOverview22(f)+stressCard('fund')};

/* ---------- v0.23: sales desk, pipeline, owner pay, closing, private funds, life and time rules ---------- */
function passTime(days,why){if(days>0){E.tick(s,'rest',days);toast(days+(days===1?' day':' days')+' passed',why||'','info')}}
function fundPitchNow(id){let r=E.fundPitch(s,id);if(!r.ok)return toast('Not yet',r.text,'warn');fundNote=r.text;render()}
function fundPitchAll(){
  let n=E.readyProspects(s,s.fund).length;if(!n)return toast('Nobody to pitch','No leads are ready.','info');
  ask('Pitch '+n+' prospect'+(n>1?'s':'')+'?','Each one gets the fund materials now and answers within about two weeks.',()=>{let r=E.fundPitchReady(s);fundNote=r.text;render()},'Pitch all');
}
function fundMarketNow(key){let r=E.fundMarket(s,key);if(!r.ok)return toast('Not available',r.text,'warn');fundNote=r.text;passTime(r.days||0,'Spent running the campaign');render()}
function fundRetainerNow(key,on){let r=E.fundRetainer(s,key,!!on);if(!r.ok)return toast('Not possible',r.text,'warn');fundNote=r.text;render()}
function fundSalesSave(){
  let r=E.fundSetSales(s,{auto:$('sdAuto').checked,perMonth:+$('sdPer').value,minTicket:+$('sdMin').value,budget:+$('sdBud').value,pause:+$('sdPause').value/100});
  if(!r.ok)return toast('Not saved',r.text,'warn');fundNote=r.text;toast('Sales desk',r.text,'info');render();
}
function fundPaySave(){let r=E.fundSetPay(s,+$('payAmt').value);if(!r.ok)return toast('Not saved',r.text,'warn');fundNote=r.text;toast('Owner pay',r.text,'info');render()}
function fundAutoCoverNow(){E.autoCover(s,s.fund);fundNote='Coverage reassigned automatically across the team.';render()}
function fundCloseAsk(){
  let q=E.fundCloseQuote(s);if(!q)return;
  openModal(`<h1>Close ${esc(s.fund.name)}?</h1><p class="muted" style="margin-top:0">This cannot be undone. Here is what winding up would do today.</p>${row('Positions and cash realised',money(q.net)+(q.haircut>.006?` <small class="muted">after ${pct(q.haircut)} of selling costs</small>`:''))}${q.illiquid>0?row('Private stakes sold at a discount',money(q.direct+q.lp)):''}${row('Paid to '+q.investors+' investor'+(q.investors===1?'':'s'),money(q.outside)+` <small class="muted">they put in ${money(q.invested)}</small>`)}${q.loss>0?row('Shortfall for investors',`<span class="loss">${money(q.loss)}</span> <small class="muted">costs reputation</small>`):''}${row('Your stake',money(q.owner)+(q.ownerTax>0?` <small class="muted">${money(q.ownerTax)} tax</small>`:''))}${row('Left in the firm after severance',money(q.firmNet)+(q.firmTax>0?` <small class="muted">${money(q.firmTax)} tax</small>`:''))}${q.unpaid>0?row('Unpaid staff costs',`<span class="loss">${money(q.unpaid)}</span>`):''}${row('<b>You receive</b>','<b>'+money(q.toYou)+'</b>')}<div class="actions" style="margin-top:12px">${btn('Close the fund for good','fundCloseNow()',false,true)}${btn('Keep it open','closeModal()')}</div>`);
}
function fundCloseNow(){let r=E.fundClose(s,{reason:'closed'});closeModal();if(!r.ok)return toast('Not possible',r.text,'warn');toast('Fund closed',r.text,'info');fundTab='Overview';fundNote='';render()}
function closeBizAsk(i){
  let b=s.businesses[i],q=E.businessCloseQuote(s,b);if(!q)return toast('Not possible','Sell your shares instead.','warn');
  ask('Close '+b.name+'?',`Winding up pays you about ${money(q.payout)} after debts.${q.unpaid>0?' Creditors would be short '+money(q.unpaid)+', which hurts your reputation.':''} This cannot be undone.`,()=>{let r=E.closeBusiness(s,i);toast('Business closed',r.text,'info');bizSelected=null;render()},'Close it');
}

/* ----- pipeline and fundraising ----- */
function pipelineGroups(f){
  let g={ready:[],leads:[],wait:[],later:[],hist:[]};
  for(const p of f.prospects){
    if(p.status==='Reviewing'&&p.due<=s.day)g.ready.push(p);else if(p.status==='Lead')g.leads.push(p);else if(p.status==='Pitched')g.wait.push(p);else if(p.status==='Reviewing')g.later.push(p);else g.hist.push(p);
  }
  g.ready.sort((a,b)=>b.capacity-a.capacity);g.leads.sort((a,b)=>b.capacity-a.capacity);g.wait.sort((a,b)=>a.due-b.due);g.later.sort((a,b)=>a.due-b.due);g.hist.sort((a,b)=>b.day-a.day);return g;
}
function pipelineTable(list,kind){
  if(!list.length)return '';
  return table(['Prospect','Type','Could invest','Source',kind==='act'?'Status':kind==='hist'?'Result':'When',''],list.map(p=>{
    let age=s.day-p.day,st=kind==='act'?(p.status==='Reviewing'?'<span class="pill">Ready to talk</span>':`<span class="pill blue">${age<=0?'New today':'New · '+age+'d'}</span> <small class="muted">cold in ${Math.max(0,150-age)}d</small>`):kind==='wait'?`Answer by ${dateLabel(p.due)}`:kind==='later'?`Back on ${dateLabel(p.due)}`:`<span class="pill ${p.status==='Committed'?'':'red'}">${p.status==='Committed'?'Invested '+money(p.amount||0):p.status}</span>`;
    return [esc(p.name)+(p.by==='team'?' <small class="muted">· sales desk</small>':''),esc(p.type),'up to '+money(p.capacity),esc(p.source),st,kind==='act'?btn('Send pitch',`fundPitchNow(${p.id})`,false,true):''];
  }));
}
function salesDeskCard(f){
  let q=E.pitchQuota(s,f),sl=E.salesInit(f);
  if(q<=0)return `<div class="card" style="margin-top:12px"><h2>Sales desk</h2><p class="muted" style="margin:0">Hire a salesperson on the Firm tab and you can hand pitching to them. You set the limits and they do the rest, which matters once the pipeline is bigger than you can handle yourself.</p></div>`;
  let cap=sl.perMonth>0?sl.perMonth:q;
  return `<div class="card" style="margin-top:12px"><div class="card-h"><h2>Sales desk</h2><span class="pill ${sl.auto?'':'gray'}">${sl.auto?'Handling pitches':'Manual'}</span></div><p class="muted" style="margin-top:0">Your team can pitch about ${q} prospects a month. Set limits and it works without you: it only contacts leads, never changes your fees or promises anything.</p>
  <div class="form2"><label class="chk"><input type="checkbox" id="sdAuto" ${sl.auto?'checked':''}> Let the sales desk send pitches for me</label>
  <label>Most pitches a month <small class="muted">0 means as many as the team can manage (${q})</small><input id="sdPer" type="number" min="0" max="40" value="${sl.perMonth}"></label>
  <label>Skip prospects who could invest less than ($)<input id="sdMin" type="number" min="0" step="1000" value="${sl.minTicket}"></label>
  <label>Monthly marketing budget ($) <small class="muted">0 means none</small><input id="sdBud" type="number" min="0" step="500" value="${sl.budget}"></label>
  <label>Stop pitching when the fund reaches this share of capacity (%)<input id="sdPause" type="number" min="50" max="100" value="${Math.round(sl.pause*100)}"></label></div>
  <div class="actions">${btn('Save limits','fundSalesSave()',false,true)}</div>${row('Pitched this month',sl.pitched+' of '+cap)}<small class="muted">With a budget set, the team runs the cheapest available campaigns each month from firm cash, keeping 120 days of costs in reserve. Commission on investors it wins is 1% of the commitment.</small></div>`;
}
function fundFundraising(f){
  let g=pipelineGroups(f),act=[...g.ready,...g.leads],out='',a=E.fundAppeal(s,'Wealthy individual'),tv=a.tv,ci=s.costIndex||1;
  let verdict=a.score>=.55?'Strong':a.score>=.35?'Decent':a.score>=.18?'Modest':'Weak';
  out+=`<div class="card"><div class="card-h"><h2>Pipeline</h2>${act.length?btn('Pitch all ('+act.length+')','fundPitchAll()',false,true):''}</div>${metricGrid([['Need a pitch',act.length],['Waiting for answers',g.wait.length],['Following up later',g.later.length],['Invested so far',g.hist.filter(p=>p.status==='Committed').length]])}`;
  out+=act.length?`<h3>Needs you</h3>`+pipelineTable(act,'act')+`<small class="muted">New leads go cold after about five months. Pitching is instant: the investor answers within two weeks.</small>`:`<p class="muted" style="margin:10px 0 0">Nobody is waiting on you. Run a campaign below, ask your connections, or set up your sales desk.</p>`;
  if(g.wait.length)out+=`<h3>Waiting for an answer</h3>`+pipelineTable(g.wait,'wait');
  if(g.later.length)out+=`<h3>Asked you to come back later</h3>`+pipelineTable(g.later,'later');
  if(g.hist.length)out+=`<details style="margin-top:10px"><summary>Closed (${g.hist.length})</summary>${pipelineTable(g.hist,'hist')}</details>`;
  out+=`</div>`;
  let yearRow=tv.months<3?row('This year','Too early to judge'):tv.ytdMonths<1?row('This year','Just started · '+signed(tv.r12Alpha,pct)+' over the last 12 months versus the market'):row('This year ('+tv.year+')',`<span class="${cls(tv.ytd)}">${signed(tv.ytd,pct)}</span> <small class="muted">versus the index ${signed(tv.ytdBench,pct)}</small>`);
  out+=`<div class="dash" style="margin-top:12px"><div class="card"><div class="card-h"><h2>Your pitch</h2><span class="pill ${a.score>=.35?'':'amber'}">${verdict}</span></div>${yearRow}${tv.months>=12&&tv.ytdMonths<3?row('Last 12 months',`<span class="${cls(tv.r12Alpha)}">${signed(tv.r12Alpha,pct)}</span> <small class="muted">versus the market</small>`):''}${row('Reputation',E.repTier(s.reputation||0))}${row('Fees',a.feeScore>=.85?'Attractive':a.feeScore>=.55?'Competitive':'Expensive')}${row('Your own money in the fund',a.skin>0?pct(f.ownerShare)+' of units':'Not much yet')}${row('Extras',[f.deck!=null&&s.day-f.deck<540?'Pitch deck':'',f.rated!=null&&s.day-f.rated<365?'Rated':'',(f.audited||-999)>s.day-400?'Audited':''].filter(Boolean).join(', ')||'None current')}<p class="muted" style="font-size:12.5px">Investors judge mostly on this year and the last 12 months. Older results fade, so one bad stretch will not follow you forever. Big institutions also look at a longer record.</p></div>
  <div class="card"><h2>Fees</h2><div class="actions"><label>Management fee % <small class="muted">0 to 3</small><input id="fmgmt" type="number" min="0" max="3" step="any" value="${(f.mgmtFee*100).toFixed(2)}"></label><label>Performance fee % <small class="muted">0 to 30</small><input id="fperf" type="number" min="0" max="30" step="any" value="${(f.perfFee*100).toFixed(0)}"></label></div><div class="actions">${btn('Apply fees','fundApplyFees()',false,true)}</div><p class="muted" style="font-size:12.5px">The management fee is charged yearly on outside money. The performance fee is charged quarterly on gains above the high-water mark. Typical funds charge 1 to 2% and 10 to 20%. Raising fees upsets current investors and scares off new ones.</p></div></div>`;
  out+=salesDeskCard(f);
  out+=`<h2 style="margin-top:18px">Marketing</h2><p class="muted" style="margin-top:0">The firm pays from its own cash (${money(f.firm.cash)}). Costs grow with the size of the fund. Campaigns produce leads you then pitch, or your sales desk pitches for you.</p><div class="acts">${E.fundMarketInfo(s).map(m=>`<button class="act" ${m.ok?'':'disabled'} onclick="fundMarketNow('${m.key}')"><b>${esc(m.label)}</b><small>${m.cost?money(m.cost)+' · ':'Free · '}${esc(m.ok?m.desc:m.why)}</small></button>`).join('')}</div>`;
  out+=`<h3>Ongoing programs</h3><p class="muted" style="margin-top:0">Monthly retainers that keep leads trickling in. Cancel any time.</p>`+E.retainerInfo(s).map(r=>`<div class="item row"><span><b>${esc(r.label)}</b> <small class="muted">${money(r.cost)} a month · ${esc(r.on?'Running. '+r.desc:r.why||r.desc)}</small></span>${r.on?btn('Cancel',`fundRetainerNow('${r.key}',0)`):btn('Start',`fundRetainerNow('${r.key}',1)`,!!r.why)}</div>`).join('');
  out+=`<h2 style="margin-top:18px">Who could invest</h2>`+table(['Investor type','Typical check','Needs','Appeal'],E.INVESTOR_TYPES.map(tp=>{let gt=typeGate(f,tp),ap=E.fundAppeal(s,tp.type).score;return [esc(tp.type),compact(tp.min*ci)+' – '+compact(tp.max*ci),gt?`<span class="muted">${esc(gt)}</span>`:'<span class="pill">Open</span>',gt?'—':ap>=.5?'High':ap>=.3?'Medium':'Low']}));
  let cons=(s.relations||[]).filter(r=>['family','friend','work','mentor','contact'].includes(r.kind)&&r.bond>=20&&!f.investors.some(i=>i.relId===r.id)).map(r=>({r,k:E.knownFacts(s,r)})).sort((x,y)=>(y.k.wealth??0)-(x.k.wealth??0)||y.r.bond-x.r.bond);
  out+=`<h2 style="margin-top:18px">Ask your connections</h2><p class="muted" style="margin-top:0">People you know may invest, decline, or start small. Closer relationships say yes more often. Their means are only visible once you know them well.</p>`;
  out+=cons.length?table(['Person','Relationship','Means',''],cons.slice(0,12).map(({r,k})=>{let cd=(r.cd?.fund??0)>s.day;return [`<button class="link" onclick="openPerson(${r.id})">${esc(r.name)}</button>`,esc(r.role)+' · '+E.bondLabel(r.bond),k.wealth!=null?money(k.wealth):k.band||'Unknown',btn(cd?'Again '+dateLabel(r.cd.fund):'Pitch the fund',`socialAct(${r.id},'fund')`,cd||r.bond<25,false)]})):'<p class="muted">Get to know more people from the People page first.</p>';
  return out;
}

/* ----- team: automatic coverage ----- */
function fundTeamHtml(f){
  let staff=f.staff||[],cap=E.staffCap(f),cost=E.staffCostYear(f),secs=[...new Set(s.companies.map(c=>c.sector))],cut=E.fundTraderCut(s),rd=E.researchDesk(s,f),auto=f.coverAuto!==false,q=E.pitchQuota(s,f);
  let out=`<h2 style="margin-top:22px">Team <small class="muted">${staff.length} of ${cap} desks · payroll ${money(cost)} a year</small></h2>`;
  out+=metricGrid([['Sectors covered',rd.covered+' of '+secs.length],['Research quality',Math.round(rd.quality*100)+'%'],['Trading cost savings',cut?Math.round(cut*100)+'%':'None'],['Sales capacity',q?q+' pitches a month':'None'],['Compliance',E.complianceNeeded(s,f)?(E.hasCompliance(s,f)?'In place':'Required now'):'Needed past $25M']]);
  out+=`<p class="muted" style="margin:8px 0 0;max-width:760px">Analysts improve every auto-invest strategy on the fund: they warn it off stocks they rate Underweight, and research-based strategies lean on the sectors they cover. Coverage is spread across the team automatically as you hire, so there is nothing to assign.</p>`;
  if(staff.length){
    out+=table(['Name','Role','Skill','Salary','Coverage','Status',''],staff.map(x=>{
      let r=E.STAFF_ROLES[x.role],ramp=x.hired+30>s.day;
      return [esc(x.name),esc(r.label),skillWord(x.skill)+' '+x.skill.toFixed(1),money(x.salary),x.sectors?.length?esc(x.sectors.join(', ')):'—',ramp?`<span class="pill amber">Settling in · ${x.hired+30-s.day}d</span>`:'<span class="pill">Active</span>',btn('Let go',`fundFireNow(${x.id})`)];
    }));
  }else out+='<p class="muted">You run everything yourself. Hire analysts to sharpen research, sales staff to bring in and pitch investors, and traders to cut costs.</p>';
  out+=`<h3>Hire</h3><div class="hgrid">${Object.entries(E.STAFF_ROLES).map(([role,r])=>{let i=E.hireInfo(s,role);return `<div class="card"><b>${esc(r.label)}</b><div class="muted" style="font-size:12.5px;margin:4px 0">${esc(r.desc)}</div><div class="row" style="font-size:12.5px"><span>Salary</span><b>${money(i.salary)} / year</b></div><div class="row" style="font-size:12.5px"><span>Recruiter</span><b>${money(i.fee)}</b></div><div class="actions" style="margin-top:8px">${btn('Hire',`fundHireNow('${role}')`,!i.ok,true)}</div>${i.ok?'':`<small class="muted">${esc(i.why)}</small>`}</div>`}).join('')}</div>`;
  if(rd.analysts){
    out+=`<h3>Research coverage <span class="pill ${auto?'':'amber'}" style="vertical-align:middle">${auto?'Automatic':'Manual'}</span></h3>`+table(['Sector','Covered by','House view'],secs.map(k=>{let names=staff.filter(x=>x.sectors?.includes(k)).map(x=>x.name),sk=E.coverSkill(s,f,k);return [esc(k),names.length?esc(names.join(', ')):'<span class="muted">Nobody</span>',sk>0?(sk>=2.2?'High conviction':sk>=1?'Medium conviction':'Low conviction'):'Not available']}));
    out+=`<details style="margin-top:8px"><summary>Assign coverage by hand</summary><p class="muted" style="font-size:12.5px">Changing a sector by hand turns off automatic coverage, and re-learning a sector takes about two weeks.</p>${staff.filter(x=>x.sectors).map(x=>`<div class="item row"><span>${esc(x.name)}</span><span>${x.sectors.map((k,i)=>`<select onchange="fundAssignNow(${x.id},${i},this.value)">${secs.map(v=>`<option ${v===k?'selected':''}>${esc(v)}</option>`).join('')}</select>`).join(' ')}</span></div>`).join('')}<div class="actions">${btn('Back to automatic coverage','fundAutoCoverNow()',auto)}</div></details>`;
  }
  return out;
}

/* ----- firm: pay, move money, closing ----- */
const _moveMoneyHtml22x=moveMoneyHtml;
moveMoneyHtml=function(f){
  return _moveMoneyHtml22x(f).replace(/<small class="muted">The fund pays fees[\s\S]*?<\/small>/,`<small class="muted">The fund pays fees to the firm on its own. Moving money between your checking and the firm or fund stake is just your money changing pockets. Taking profits out is taxed: money the firm hands you beyond what you put in is taxed at about 22%, and gains on your fund stake at 15%. Your stake can only be drawn from the fund’s spare cash, at today’s value per unit.</small>`);
};
function ownerPayCard(f){
  let m=f.pay?.monthly||0,months=f.firm.months.slice(-6),avg=months.length?months.reduce((v,x)=>v+x.rev-x.exp,0)/months.length:0;
  return `<div class="card" style="margin-top:12px"><h2>Your pay</h2><p class="muted" style="margin-top:0">The fund’s assets belong to its investors, so you cannot pay yourself from the fund. The firm earns the fees, so it pays you: a salary, taxed like any wage, or a distribution of profit through Move money. Your own stake can be withdrawn too, but a smaller stake looks worse to investors.</p>
  <div class="form"><label>Monthly salary from the firm ($)<input id="payAmt" type="number" min="0" step="500" value="${m}"></label></div><div class="actions">${btn('Set salary','fundPaySave()',false,true)}</div>${row('Paid to you so far',money(f.pay?.paid||0))}${row('Firm profit, monthly average',`<span class="${cls(avg)}">${signed(avg)}</span>`)}${m?row('Costs the firm',money(m*1.0765)+' a month with payroll tax'):''}<small class="muted">The firm only pays when it keeps a 75-day cash cushion after paying you.</small></div>`;
}
function closeFundCard(f){return `<div class="card" style="margin-top:12px"><h2>Close the fund</h2><p class="muted" style="margin-top:0">Winding up sells every position, pays investors their share at net asset value, settles the firm and returns the rest to you after tax. Private stakes sell at a discount, and investors who lose money on the way out cost you reputation. Closing to new money only, with no wind-down, is on the Investors tab.</p><div class="actions">${btn('See what closing would do','fundCloseAsk()')}</div></div>`}
const _fundFirm22x=fundFirm;
fundFirm=function(f){
  let h=_fundFirm22x(f),extra=ownerPayCard(f),tail=closeFundCard(f),mark='<h2 style="margin-top:18px">Monthly results</h2>';
  if(h.includes(mark))return h.replace(mark,extra+mark+'')+tail;return h+extra+tail;
};
const _fundWarnings22x=fundWarnings;
fundWarnings=function(f){
  let w=_fundWarnings22x(f),tier=E.fundTier(f),top=f.team>=E.FUND_TIERS.length-1;
  if(top)w=w.map(x=>x[1]==='The fund is near capacity'?['blue','The fund is at the largest scale there is',`You run the biggest platform available, with room for ${compact(tier.cap)}. Past that, close the fund to new money from the Investors tab, or accept rising trading costs.`]:x);
  let acct=f,priv=E.lpNav(f)+E.lpCommitted(f),aum=E.fundAum(s);
  if(aum>0&&priv>aum*.2)w.push([priv>aum*.3?'red':'amber',`${pct(priv/aum)} of the fund is tied up in private funds`,'Private funds cannot be sold quickly. If investors ask for money back you may not be able to pay. Keep the total under about 20%.']);
  let call=(f.privateHoldings||[]).filter(b=>b.kind==='lp').reduce((v,b)=>v+Math.max(0,b.commitment-b.called)/Math.max(1,(E.LP_CLASSES[b.cls].callYears*12)),0);
  if(call>0&&f.cash<call*3)w.push(['amber','Capital calls are coming',`Private funds may call about ${money(call)} a month. The fund holds ${money(f.cash)} in cash. Missed calls carry penalties.`]);
  return w;
};

/* ----- private markets ----- */
function lpResearch(id){let o=(s.pmOffers||[]).find(x=>x.id===id);if(!o)return;o.researched=true;passTime(1,'Spent on due diligence');render()}
function lpCommitForm(id,useFund){
  let o=(s.pmOffers||[]).find(x=>x.id===id);if(!o)return;let c=E.LP_CLASSES[o.cls],acc=E.lpAccess(s,useFund),a=useFund?s.fund:s;
  openModal(`<h1>${esc(o.name)}</h1><p class="muted" style="margin-top:0">${esc(c.desc)}</p>${row('Minimum commitment',money(o.min))}${row('Term',c.life+' years, called over about '+c.callYears)}${row('Fees',pct(c.fee)+' a year on the commitment')}${row('Investing for',useFund?esc(s.fund.name):'yourself')}${row('Promised to private funds already',money(E.lpCommitted(a)))}${acc.ok?row('Limit on promised capital',money(acc.limit)):''}<label>How much to commit ($)<input id="lpAmt" type="number" min="${o.min}" max="${o.max}" step="10000" value="${o.min}"></label><p class="muted" style="font-size:12.5px">10% is called now. The manager calls the rest as it finds deals, so keep cash ready. Missing calls triggers penalties.</p><div class="actions">${btn('Commit',`lpCommitNow(${id},${useFund?1:0})`,false,true)}${btn('Cancel','closeModal()')}</div>`);
}
function lpCommitNow(id,useFund){let r=E.lpCommit(s,id,+$('lpAmt').value,!!useFund);if(!r.ok)return toast('Not possible',r.text,'warn');closeModal();toast('Committed',r.text,'info');render()}
function lpSellAsk(i,f){
  let a=f?s.fund:s,b=a?.privateHoldings?.[i];if(!b)return;let q=E.lpSellQuote(s,b);
  ask('Sell '+b.name+'?',`A buyer would pay ${money(q.price)}, a ${Math.round(q.discount*100)}% discount to its value of ${money(b.nav)}. The buyer takes over the ${money(q.unfunded)} still to be called. This cannot be undone.`,()=>{let r=E.lpSell(s,i,!!f);toast('Sold',r.text,'info');render()},'Sell');
}
function lpCard(a,b,i,f){
  let c=E.LP_CLASSES[b.cls],age=(s.day-b.start)/365.25,left=Math.max(0,c.life-age),moic=(b.nav+b.distributed)/Math.max(1,b.called),q=E.lpSellQuote(s,b);
  return `<div class="company-card"><h3>${esc(b.name)}</h3><small>${esc(c.label)} · vintage ${b.vintage} · ${left.toFixed(1)} years left · ${age>1?esc(E.lpRank(b.quality)):'too early to rank'}</small>${metricGrid([['Promised',money(b.commitment)],['Called so far',money(b.called)],['Still to be called',money(Math.max(0,b.commitment-b.called))],['Current value',money(b.nav)],['Returned to you',money(b.distributed)],['Multiple of called capital',moic.toFixed(2)+'x']])}${b.history?.length>1?chart(b.history.map(x=>x.value)):''}${row('Fees so far',money(b.fees))}${b.missed?row('Missed capital calls',`<span class="loss">${b.missed}</span>`):''}<div class="actions">${btn('Sell on the secondary market',`lpSellAsk(${i},${f?1:0})`)}</div><small class="muted">A sale today would fetch ${money(q.price)}, ${Math.round(q.discount*100)}% below value. Early on, private funds usually show losses because of fees (the J-curve).</small></div>`;
}
const _ventureHoldings22x=ventureHoldings;
ventureHoldings=function(a,f){
  let parts=(a.privateHoldings||[]).map((b,i)=>{if(b.kind==='lp')return lpCard(a,b,i,f);let arr=[];arr[i]=b;return _ventureHoldings22x({privateHoldings:arr},f)}).join('');
  return parts||'<p class="muted">No private investments.</p>';
};
function pmSection(){
  let acc=E.lpAccess(s,false),facc=s.fund?E.lpAccess(s,true):{ok:false},offers=s.pmOffers||[];
  let h=`<h2>Private funds</h2><p class="muted" style="margin-top:0;max-width:780px">Professional managers pool money and call it over several years. It is locked up for 6 to 12 years, but you can sell early on the secondary market at a discount. Because managers call capital when they find deals, keep cash ready.</p>`;
  h+=metricGrid([['Promised, not yet called',money(E.lpCommitted(s))],['Value of your private funds',money(E.lpNav(s))],...(s.fund?[['Promised by your fund',money(E.lpCommitted(s.fund))],['Value in your fund',money(E.lpNav(s.fund))]]:[])]);
  if(!acc.ok&&!facc.ok)h+=`<div class="notice" style="margin-top:10px">${esc(acc.why)}${s.fund?' '+esc(facc.why||''):''}</div>`;
  h+=offers.length?table(['Fund','Type','Minimum','Term','Fees','Manager record',''],offers.map(o=>{let c=E.LP_CLASSES[o.cls];return [esc(o.name),esc(c.label),money(o.min),c.life+' years',pct(c.fee),o.researched?`<b>${esc(E.lpRank(o.quality))}</b>`:'<span class="muted">Not reviewed</span>',`<div class="actions">${btn('Due diligence · 1 day',`lpResearch(${o.id})`,!!o.researched)}${btn('Invest',`lpCommitForm(${o.id},0)`,!acc.ok,true)}${s.fund?btn('Invest from fund',`lpCommitForm(${o.id},1)`,!facc.ok):''}</div>`]})):'<p class="muted">No offerings right now. New ones arrive most months and stay open for about three months.</p>';
  return h;
}
const _ventureView22x=ventureView;
ventureView=function(){
  let h=_ventureView22x();
  return h.includes('<h2>Current introductions</h2>')?h.replace('<h2>Current introductions</h2>',pmSection()+'<h2>Direct start-up deals</h2><p class="muted" style="margin-top:0">Early-stage companies introduced by your network. Choose how much of each round you take.</p>'):h+pmSection();
};
const _deal22x=deal;
deal=function(id,yes,useFund=false,frac){
  if(!yes)return _deal22x(id,false,useFund);
  let d=s.privateDeals.find(x=>x.id===id);if(!d||!d.researched)return;
  if(frac==null){
    let a=useFund?s.fund:s;
    openModal(`<h1>How much of ${esc(d.name)}?</h1><p class="muted" style="margin-top:0">The company asks for ${money(d.ask)} for ${pct(d.equity)}. You can take a smaller slice of the round.</p>${[.25,.5,.75,1].map(f=>row(Math.round(f*100)+'% of the round',money(d.ask*f)+' for '+pct(d.equity*f)+' '+btn('Invest',`closeModal();deal(${id},true,${useFund?'true':'false'},${f})`,a.cash<d.ask*f,f===1))).join('')}<div class="actions">${btn('Cancel','closeModal()')}</div>`);
    return;
  }
  let a=useFund?s.fund:s;if(a.cash<d.ask*frac)return toast('Not enough cash','You do not have '+money(d.ask*frac)+'.','warn');
  d.cash=d.cash-d.ask*(1-frac);d.ask=Math.round(d.ask*frac);d.equity*=frac;
  return _deal22x(id,true,useFund);
};
const _fundOverview22x=fundOverview;
fundOverview=function(f){
  let h=_fundOverview22x(f),priv=E.lpNav(f)+E.lpCommitted(f),aum=E.fundAum(s);
  return h.replace('<h2 style="margin-top:18px">Private holdings</h2>',`<div class="card-h" style="margin-top:18px"><h2 style="margin:0">Private holdings</h2>${btn('Private markets',"go('Private Markets')")}</div>${priv>0?`<p class="muted" style="margin-top:4px">${pct(priv/Math.max(1,aum))} of the fund is in private funds (including ${money(E.lpCommitted(f))} still to be called).</p>`:''}`);
};

/* ----- life, time and the end of the story ----- */
let legacySeen=false;
function legacyModal(){
  let e=s.ended;if(!e)return;let L=e.legacy;
  openModal(`<h1>${e.cause==='died'?'Your story has ended':'You ended your story'}</h1><p class="muted" style="margin-top:0">${esc(s.name)}, age ${e.age}, after ${e.years} years.</p>${row('Net worth at the end',money(e.worth))}${e.cause==='died'?row('Estate tax',money(e.estateTax)+(e.planned?' <small class="muted">reduced by your estate planning</small>':' <small class="muted">a trust would have cut this</small>')):''}${row('Left to your heirs',money(e.net))}${row('Rank among the world’s wealthiest',e.rank?'#'+e.rank:'—')}<h3>Legacy score: ${L.total}</h3>${row('Wealth',L.wealth)}${row('Reputation',L.reputation)}${row('Relationships',L.relationships)}${row('Milestones',L.milestones)}${row('Giving',L.giving)}<div class="actions" style="margin-top:12px">${btn('Start a new life','closeModal();newGameForm()',false,true)}${btn('Keep looking around','closeModal()')}</div>`);
}
function retireAsk(){
  let age=E.ageYears(s);ask(age>=55?'Retire and end your story?':'End your story now?','Your fund is wound up, your estate is totalled and the game ends with your legacy score. This cannot be undone. You can export your save from Profile first.',()=>{E.retireNow(s);legacySeen=true;render();legacyModal()},age>=55?'Retire':'End it');
}
function storyCard(){
  let age=E.ageYears(s),h=E.mortalityRate(s),pl=!!s.estatePlan;
  return `<div class="card" style="margin-top:12px"><div class="card-h"><h2>Your story</h2><span class="pill ${s.ended?'gray':''}">${s.ended?'Ended':'Age '+age}</span></div>${row('Wealth tier',E.TIER_NAMES[E.wealthTier(s)])}${row('Health risk',age<55?'None before 55':'About '+(h*100).toFixed(1)+'% a year')}${row('Estate planning',pl?'In place':'None yet')}<p class="muted" style="font-size:12.5px;margin-bottom:0">The game ends when you choose to retire or when you die. There is no risk of death before 55, and then it rises each year. Health insurance, checkups and a good mood help. An estate trust cuts the tax your heirs pay from 40% to 25%. Your legacy score counts wealth, reputation, relationships, milestones and giving.</p><div class="actions">${btn(age>=55?'Retire and end my story':'End my story','retireAsk()',!!s.ended)}</div></div>
  <div class="card" style="margin-top:12px"><h2>How time works</h2><p class="muted" style="margin:0;font-size:12.5px"><b>Instant:</b> trading, moving money, repaying debt, changing fees, strategies, limits and settings. Orders are limited by each stock’s daily volume.<br><b>Takes a day or more:</b> anything that needs other people or paperwork, such as job applications, due diligence, marketing campaigns, moving house and studying. These say how long they take. Waiting for answers (investors, employers) happens as days pass.</p></div>`;
}
const _profileView21bx=profileView21;
profileView21=function(){
  let h=_profileView21bx(),mark='<div class="card" style="margin-top:12px"><div class="card-h"><h2>Lifetime totals</h2>';
  return h.includes(mark)?h.replace(mark,storyCard()+mark):h+storyCard();
};
const _afterRender23x=afterRender;
afterRender=function(){
  _afterRender23x();
  if(s.ended){
    let c=$('content');if(c&&!$('endBanner'))c.insertAdjacentHTML('afterbegin',`<div id="endBanner" class="notice" style="margin-bottom:12px">Your story has ended${s.ended.cause==='died'?' with your death':''}. Time no longer moves. ${btn('See your legacy','legacyModal()')} ${btn('Start a new life','newGameForm()',false,true)}</div>`);
    if(!legacySeen){legacySeen=true;legacyModal()}
  }
};

/* ---------- v0.24: firm statements, audit and the simpler sales desk ---------- */
function downloadStatements(){
  let csv=E.statementCsv(s);if(!csv)return toast('Nothing yet','No statements have been produced.','warn');
  let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='firm-statements.csv';document.body.appendChild(a);a.click();setTimeout(()=>a.remove(),500);
}
function firmAuditHtml(f,a){
  let col={red:'loss',amber:'',green:'',blue:''};
  return `<div class="card" style="margin-top:12px"><div class="card-h"><h2>Audit</h2><span class="pill ${a.net<0?'red':'blue'}">${a.net<0?'Losing money':'Healthy'}</span></div>`+
   (a.find.length?a.find.map(x=>`<div class="notice ${x.level==='red'?'loss':''}" style="margin:8px 0"><b>${esc(x.title)}</b><br><span style="font-size:13px">${esc(x.text)}</span></div>`).join(''):'<p class="muted">Nothing unusual. Statements below itemise every dollar.</p>')+
   `<small class="muted">Revenue is fees the fund actually paid the firm. Costs are what the firm incurred, including bills it has not yet paid. Trading costs are paid by the fund and show up as a lower return for investors, so they appear as a memo line.</small></div>`;
}
function firmStatementsHtml(f,a){
  let ms=a.months.slice(-6).reverse();if(!ms.length)return `<h2 style="margin-top:18px">Statements</h2><p class="muted">The first monthly statement arrives after 30 days.</p>`;
  let rl=[...new Set(ms.flatMap(m=>Object.keys(m.items?.rev||{})))],xl=[...new Set(ms.flatMap(m=>Object.keys(m.items?.exp||{})))].sort((x,y)=>(a.exp[y]||0)-(a.exp[x]||0));
  let head=['Line',...ms.map(m=>dateLabel(m.day)),'Last 12 months'],R=[],money0=v=>v?money(v):'<span class="muted">·</span>';
  let sec=t=>R.push([`<b>${t}</b>`,...ms.map(()=>''),'']);
  sec('Revenue');for(const k of rl)R.push([esc(k),...ms.map(m=>money0(m.items?.rev?.[k]||0)),money0(a.rev[k]||0)]);
  R.push(['<b>Total revenue</b>',...ms.map(m=>`<b>${money(m.rev)}</b>`),`<b>${money(a.rT)}</b>`]);
  sec('Costs');for(const k of xl)R.push([esc(k),...ms.map(m=>money0(m.items?.exp?.[k]||0)),money0(a.exp[k]||0)]);
  if(ms.some(m=>!m.items))R.push(['Not itemised (older months)',...ms.map(m=>m.items?'<span class="muted">·</span>':money(m.exp)),money0(a.exp['Not itemised (older months)']||0)]);
  R.push(['<b>Total costs</b>',...ms.map(m=>`<b>${money(m.exp)}</b>`),`<b>${money(a.eT)}</b>`]);
  R.push(['<b>Profit or loss</b>',...ms.map(m=>`<span class="${cls(m.rev-m.exp)}"><b>${signed(m.rev-m.exp)}</b></span>`),`<span class="${cls(a.net)}"><b>${signed(a.net)}</b></span>`]);
  sec('Cash and memo lines');
  R.push(['Firm cash at month end',...ms.map(m=>m.close==null?'':money(m.close)),'']);
  R.push(['You moved in or (out)',...ms.map(m=>m.items?money0(m.move):''),'']);
  R.push(['Bills added to unpaid',...ms.map(m=>m.items?money0(m.dArr):''),'']);
  if(ms.some(m=>Math.abs(m.other||0)>=1))R.push(['Other cash movements',...ms.map(m=>m.items?money0(m.other):''),'']);
  R.push(['Fund trading costs (paid by the fund)',...ms.map(m=>m.items?money0(m.tradeCost):''),money0(a.tradeCost)]);
  R.push(['Fees the fund owes and has not paid',...ms.map(m=>m.items?money0(m.feeOwed):''),'']);
  return `<div class="card-h" style="margin-top:18px"><h2 style="margin:0">Itemised statements</h2><span>${btn('Download all (CSV)','downloadStatements()')}</span></div><div style="overflow-x:auto">${table(head,R)}</div><small class="muted">A statement is also mailed to your inbox each month. Opening cash plus revenue, less costs paid, plus what you moved in or out, equals closing cash.</small>`;
}
const _fundFirm24=fundFirm;
fundFirm=function(f){
  let h=_fundFirm24(f),a=E.fundAudit(s,12),tier=E.fundTier(f);
  let i=h.indexOf('<div class="card"><h2>The business</h2>');
  if(i>=0){let j=h.indexOf('</p></div>',i);if(j>=0){
    let card=`<div class="card"><h2>The business</h2>${row('Fee income at today’s size',money(a.feeNow*12)+' / year')}${row('Recurring costs at today’s size',money(a.recurring*12)+' / year')}<div class="muted" style="font-size:12.5px;margin:-2px 0 6px">Platform ${money(tier.cost)} · staff ${money(E.staffCostYear(f))}${f.pay?.monthly?` · your pay and tax ${money(f.pay.monthly*1.0765*12)}`:''}${a.variable?` · marketing and commissions ~${money(a.variable*12)}`:''}</div>${row('Run-rate profit',`<span class="${cls(a.run)}">${signed(a.run*12)}</span> / year`)}${row('Break-even outside money',Number.isFinite(a.breakeven)?money(a.breakeven):'Needs a fee')+row('You have',money(a.outside))}${row('Revenue, last 12 months',money(a.rT))+row('Costs, last 12 months',money(a.eT))+row('Net, last 12 months',`<span class="${cls(a.net)}">${signed(a.net)}</span>`)}${f.perfPaid?row('Performance fees, lifetime',money(f.perfPaid)):''}${a.feeOwed>1?row('Fees owed by the fund, unpaid',`<span class="loss">${money(a.feeOwed)}</span>`):''}${a.billsOwed>0?row('Unpaid firm bills',`<span class="loss">${money(a.billsOwed)}</span>`):''}<p class="muted" style="font-size:12.5px">The firm earns fees, pays every cost, and its cash counts toward your net worth. You cannot spend it until you pay it out.</p></div>`;
    h=h.slice(0,i)+card+h.slice(j+'</p></div>'.length)}}
  let mk='<h2 style="margin-top:18px">Monthly results</h2>',k=h.indexOf(mk);
  if(k>=0){let e=h.indexOf('</table>',k);if(e>=0)h=h.slice(0,k)+firmAuditHtml(f,a)+firmStatementsHtml(f,a)+h.slice(e+8)}
  else h+=firmAuditHtml(f,a)+firmStatementsHtml(f,a);
  return h;
};
function fundSalesSave(){
  let r=E.fundSetSales(s,{auto:$('sdAuto').checked,level:$('sdLevel').value,minTicket:+$('sdMin').value||0,budget:0});
  if(!r.ok)return toast('Not saved',r.text,'warn');fundNote=r.text;toast('Sales desk',r.text,'info');render();
}
function salesDeskCard(f){
  let q=E.pitchQuota(s,f),sl=E.salesInit(f),ready=E.readyProspects(s,f).length,rp=sl.rep;
  if(q<=0)return `<div class="card" style="margin-top:12px"><h2>Sales desk</h2><p class="muted" style="margin:0">Hire a salesperson on the Firm tab. They pitch every lead as soon as it is ready, look after your existing investors and ask them to add money when they have room. You only decide how much to spend on marketing.</p></div>`;
  let lv=E.MARKET_LEVELS[sl.level]||E.MARKET_LEVELS.steady,bud=E.salesBudget(s,f);
  return `<div class="card" style="margin-top:12px"><div class="card-h"><h2>Sales desk</h2><span class="pill ${sl.auto&&f.open?'':'gray'}">${!f.open?'Fund closed to new money':sl.auto?'Working':'Manual'}</span></div>
  <p class="muted" style="margin-top:0">${f.open?'Your team pitches every lead the moment it is ready and keeps calling existing investors who have room to add more. It never stops while the fund is open and has room.':'The fund is closed to new money, so the desk is idle. Reopen it to resume.'}</p>
  ${metricGrid([['Waiting to pitch',ready],['Pitched this month',rp.pitched],['Investors who added money',rp.upsold||0],['Marketing this month',money(bud)]])}
  <div class="form2"><label>Marketing level<select id="sdLevel">${Object.entries(E.MARKET_LEVELS).map(([k,v])=>`<option value="${k}" ${k===sl.level?'selected':''}>${v.label}</option>`).join('')}</select><small class="muted">${esc(lv.desc)} About ${money(bud)} a month now.</small></label>
  <label>Skip prospects who could invest less than ($) <small class="muted">optional</small><input id="sdMin" type="number" min="0" step="1000" value="${sl.minTicket}"></label>
  <label class="chk"><input type="checkbox" id="sdAuto" ${sl.auto?'checked':''}> Let the sales desk handle pitching and existing investors</label></div>
  <div class="actions">${btn('Save','fundSalesSave()',false,true)}${btn(f.open?'Close fund to new investors':'Reopen fund to new investors','fundToggleOpen()')}</div>
  <small class="muted">Commission is 1% of a new investor’s commitment and 0.5% when an existing investor adds money. Marketing is limited to your level and never takes the firm below 120 days of costs.</small></div>`;
}

/* ---------- v0.24: guided fund launch ---------- */
const LAUNCH_FEES=[['Friends and family','1% a year, no performance fee','1','0'],['Standard','1.5% a year, no performance fee','1.5','0'],['Hedge fund','2% a year and 20% of gains','2','20']];
let launchStyle='Blend';
function launchPickStyle(k){launchStyle=k;document.querySelectorAll('.opt[data-style]').forEach(x=>x.classList.toggle('sel',x.dataset.style===k));launchSum()}
function launchPickFee(m,p){$('fnMgmt').value=m;$('fnPerf').value=p;document.querySelectorAll('.opt[data-fee]').forEach(x=>x.classList.toggle('sel',x.dataset.fee===m+'/'+p));launchSum()}
function launchPickAmt(id,v){$(id).value=Math.round(v);launchSum()}
function fundLaunchView(){
  let fee=E.fundSetupFee(s),ci=s.costIndex||1,rep=(s.reputation||0),repOk=rep>=3,jobOk=!s.job,tier=E.FUND_TIERS[0],cash=s.cash,minSeed=5000;
  let seedDef=Math.max(minSeed,Math.min(Math.round(cash*.5/1000)*1000,Math.round(25000*ci))),workDef=Math.max(0,Math.min(Math.round((cash-seedDef-fee)*.4/1000)*1000,Math.round(10000*ci)));
  let chk=(ok,t,hint)=>`<div><span class="tick ${ok?'':'no'}">${ok?'✓':'✕'}</span><span>${t}${!ok&&hint?` <small class="muted">· ${hint}</small>`:''}</span></div>`;
  let h=`<h1 style="margin-bottom:4px">Start your own fund</h1><p class="muted" style="max-width:760px;margin-top:0">You pool your money with outside investors and invest it. The firm earns a <b>management fee</b> on outside money each year and, if you choose, a <b>performance fee</b> on gains. Investors leave if you disappoint them, so the business rests on track record and trust.</p>`;
  h+=`<div class="launch"><div>`;
  h+=`<div class="card" style="margin-bottom:12px"><div class="step"><i>1</i><h3>Name and style</h3></div><label style="display:grid;gap:4px;font-size:12.5px;color:var(--muted);margin-bottom:10px">Fund name<input id="fnName" value="${esc(s.name.split(' ')[0])} Capital" maxlength="40"></label><div class="optgrid" role="radiogroup" aria-label="Fund style">${Object.entries(E.FUND_STYLES).map(([k,v])=>`<label class="opt ${k===launchStyle?'sel':''}" data-style="${esc(k)}"><input type="radio" name="fnStyle" value="${esc(k)}" ${k===launchStyle?'checked':''} onchange="launchPickStyle(this.value)"><b>${esc(k)}</b><small>${esc(v)}</small></label>`).join('')}</div></div>`;
  h+=`<div class="card" style="margin-bottom:12px"><div class="step"><i>2</i><h3>Fees</h3></div><div class="optgrid">${LAUNCH_FEES.map(([n,d,m,p],i)=>`<label class="opt ${i===1?'sel':''}" data-fee="${m}/${p}" onclick="launchPickFee('${m}','${p}')"><b>${n}</b><small>${d}</small></label>`).join('')}</div><div class="form2" style="margin-top:8px"><label>Management fee %<input id="fnMgmt" type="number" min="0" max="3" step="0.1" value="1.5" oninput="launchSum()"></label><label>Performance fee %<input id="fnPerf" type="number" min="0" max="30" step="1" value="0" oninput="launchSum()"></label></div><small class="muted">Lower fees are easier to sell. You can change them later from the Fundraising tab.</small></div>`;
  h+=`<div class="card" style="margin-bottom:12px"><div class="step"><i>3</i><h3>Capital</h3></div><div class="form2"><label>Your seed capital ($) <small>invested alongside investors</small><input id="fnSeed" type="number" min="5000" step="1000" value="${seedDef}" oninput="launchSum()"></label><label>Working capital for the firm ($) <small>pays costs until fees cover them</small><input id="fnWork" type="number" min="0" step="1000" value="${workDef}" oninput="launchSum()"></label></div>
   <div class="chips" style="margin-top:8px"><small class="muted">Seed:</small> ${[.25,.5,.75].map(x=>`<span class="chip" onclick="launchPickAmt('fnSeed',${Math.floor(cash*x/1000)*1000})">${Math.round(x*100)}% of cash</span>`).join('')} <small class="muted" style="margin-left:8px">Working capital:</small> ${[3,6,12].map(x=>`<span class="chip" onclick="launchPickAmt('fnWork',${Math.round(tier.cost/12*x)})">${x} months of costs</span>`).join('')}</div></div>`;
  h+=`</div><div class="side"><div class="card"><h3 style="margin-top:0">Ready to launch?</h3><div class="checks">${chk(jobOk,'No full-time job','Resign on the Career tab first, running a fund is a full-time role')}${chk(repOk,'Reputation of 3 or more',`you have ${Math.floor(rep)}`)}<div id="chkCash"></div></div>
   <div id="fnTotal"></div><div class="actions" style="margin-top:10px">${btn('Launch fund','submitFund()',false,true)}</div><small class="muted">Setup fee ${money(fee)}. A starting platform costs about ${money(tier.cost)} a year to run and holds up to ${compact(tier.cap)}.</small></div>
   <div class="card" style="margin-top:12px"><h3 style="margin-top:0">What happens next</h3><div class="checks"><div><span class="tick" style="background:var(--blue)">1</span><span>Run it from the Trading tab, or set a strategy to auto-invest.</span></div><div><span class="tick" style="background:var(--blue)">2</span><span>Ask friends and contacts to invest from the Fundraising tab.</span></div><div><span class="tick" style="background:var(--blue)">3</span><span>Hire analysts and salespeople as the firm grows. A monthly statement shows every dollar in and out.</span></div></div></div></div></div>`;
  setTimeout(launchSum,0);
  return h;
}
function launchSum(){
  let el=$('fnTotal');if(!el)return;let seed=+$('fnSeed').value||0,work=+$('fnWork').value||0,fee=E.fundSetupFee(s),tot=seed+work+fee,left=s.cash-tot,ok=left>=0&&seed>=5000;
  el.innerHTML=`<div class="sumrow"><span>Seed capital</span><span>${money(seed)}</span></div><div class="sumrow"><span>Firm working capital</span><span>${money(work)}</span></div><div class="sumrow"><span>Setup fee</span><span>${money(fee)}</span></div><div class="sumrow tot"><span>Cash needed</span><span>${money(tot)}</span></div><div class="sumrow"><span>Your checking balance</span><span>${money(s.cash)}</span></div><div class="sumrow tot"><span>After launch</span><span class="${left<0?'loss':''}">${money(left)}</span></div>`;
  let c=$('chkCash');if(c)c.innerHTML=`<span class="tick ${ok?'':'no'}">${ok?'✓':'✕'}</span><span>${seed<5000?'Seed capital of at least $5,000':left<0?'Enough cash for these amounts <small class="muted">· short by '+money(-left)+'</small>':'Enough cash for these amounts'}</span>`;
  c&&(c.style.cssText='display:flex;gap:8px;align-items:center;font-size:13px');
}
function fundLaunchTotal(){launchSum()}
function submitFund(){
  let r=E.launchFund(s,{name:$('fnName').value,style:launchStyle,seed:+$('fnSeed').value,working:+$('fnWork').value,mgmt:(+$('fnMgmt').value)/100,perf:(+$('fnPerf').value)/100});
  if(!r.ok)return toast('Cannot launch',r.text,'warn');
  launchStyle='Blend';fundNote=r.text;fundTab='Overview';render();
}

/* ---------- v0.24: markets beyond stocks ---------- */
let mkMode='Stocks',optUnd='MCX',optExp=0,optShow='chain';
const MK_MODES=[['Stocks','Stocks'],['Funds','Funds and ETFs'],['Bonds','Bonds and gold'],['Crypto','Crypto'],['Options','Options']];
function mkSet(m){mkMode=m;render()}
function mkBar(){return `<div class="actions" style="margin:0 0 12px;flex-wrap:wrap">${MK_MODES.map(([k,l])=>btn(l,`mkSet('${k}')`,false,mkMode===k)).join('')}</div>`}
const rpct=v=>v==null?'<span class="muted">·</span>':`<span class="${cls(v)}">${signed(v,x=>(x*100).toFixed(1)+'%')}</span>`;
function assetHeld(id){if(id==='MCX')return {value:E.indexValue(s),cost:(s.index||{}).cost||0,units:(s.index||{}).units||0};let a=(s.assets||{})[id];return a?{value:a.units*E.mkPrice(s,id),cost:a.cost,units:a.units,cold:a.cold}:{value:0,cost:0,units:0}}
function instrTable(items){
  let rows=items.map(x=>{let st=E.instrStats(s,x.id),h=assetHeld(x.id),note=x.kind==='crypto'?'':x.yld!=null?`${(x.yld*100).toFixed(1)}% yield · ${(x.er*100).toFixed(2)}% fee`:x.dur!=null?`duration ${x.dur} yrs · ${(x.er*100).toFixed(2)}% fee`:`${(x.er*100).toFixed(2)}% fee`;
    return [`<b>${esc(x.name)}</b><br><small class="muted">${esc(x.tick||x.id)}${note?' · '+note:''}</small>`,money(st.px)+'<br>'+spark(st.hist.slice(-60),70,20),rpct(st.r1m),rpct(st.r3m),rpct(st.r12),h.value>0.005?`${money(h.value)}<br><small class="${cls(h.value-h.cost)}">${signed(h.value-h.cost)}</small>`:'<span class="muted">·</span>',btn('Trade',`instrTicket('${x.id}')`)]});
  return `<div style="overflow-x:auto">${table(['Fund','Price','1M','3M','12M','You hold',''],rows)}</div>`;
}
function instrTicket(id){
  let x=E.instrById(s,id);if(!x)return;let st=E.instrStats(s,id),h=assetHeld(id),q=id==='MCX'?{ok:E.marketOpen(s)||true,spread:.0005,fee:0}:E.assetQuote(s,id),crypto=x.kind==='crypto';
  openModal(`<h1 style="margin-bottom:2px">${esc(x.name)}</h1><p class="muted" style="margin:0 0 8px">${esc(x.desc)}</p>${chart(st.hist,{})}${metricGrid([['Price',money(st.px)],['1 month',st.r1m==null?'—':signed(st.r1m,v=>(v*100).toFixed(1)+'%')],['12 months',st.r12==null?'—':signed(st.r12,v=>(v*100).toFixed(1)+'%')],['You hold',money(h.value)]])}
   ${q&&!q.ok?`<div class="notice" style="margin:8px 0">${esc(q.why)}</div>`:''}
   <div class="form2" style="margin-top:8px"><label>Amount to buy ($)<input id="aAmt" type="number" min="1" step="100" placeholder="e.g. ${Math.max(100,Math.round(s.cash*.1/100)*100)}"></label><label>Sell ($ of holding)<input id="aSell" type="number" min="1" step="100" placeholder="${h.value>0?Math.round(h.value):0}"></label></div>
   <small class="muted">Trading cost ${((q?.spread||0)*100).toFixed(2)}%${crypto?' plus a 0.1% exchange fee':''}. ${id==='MCX'?'Pays a cash dividend each quarter.':'Income is reinvested for you. Tax is due when you sell.'} Checking: ${money(s.cash)}.</small>
   <div class="actions" style="margin-top:10px">${btn('Buy',`instrBuy('${id}')`,false,true)}${btn('Sell this much',`instrSell('${id}')`,h.value<=0)}${btn('Sell all',`instrSell('${id}',true)`,h.value<=0)}${btn('Close',"closeModal()")}</div>
   ${crypto&&h.units>0?`<div class="row" style="margin-top:8px"><span>Custody: <b>${h.cold?'Cold storage':'Exchange'}</b><br><small class="muted">Exchanges can be hacked. A hardware wallet costs ${money(E.scale?E.scale(s,90):90)}.</small></span>${btn(h.cold?'Move to exchange':'Move to cold storage',`assetCold('${id}',${!h.cold})`)}</div>`:''}`);
}
function assetCold(id,cold){let r=E.assetCustody(s,id,cold);toast(r.ok?'Custody':'Not possible',r.text,r.ok?'info':'warn');if(r.ok){closeModal();render()}}
function instrBuy(id){
  let v=+$('aAmt').value;
  if(id==='MCX'){if(!E.investIndex(s,v))return toast('Not possible','Enter an amount up to your checking balance.','warn');E.log(s,'Invested '+money(v)+' in the index fund');closeModal();render();return}
  let r=E.assetBuy(s,id,v);if(!r.ok)return toast('Not possible',r.text,'warn');toast('Bought',r.text,'info');closeModal();render();
}
function instrSell(id,all){
  let h=assetHeld(id),v=all?h.value:+$('aSell').value;
  if(id==='MCX'){if(!E.sellIndex(s,all?E.indexValue(s):v))return toast('Not possible','Enter an amount up to your index fund value.','warn');closeModal();render();return}
  let px=E.mkPrice(s,id),r=all?E.assetSell(s,id,0,true):E.assetSell(s,id,v/px);if(!r.ok)return toast('Not possible',r.text,'warn');toast('Sold',r.text,'info');closeModal();render();
}
function fundsMarketView(){
  let g=E.instruments(s).filter(x=>x.group==='Funds'),secs=g.filter(x=>x.sector),core=g.filter(x=>!x.sector);
  return `<p class="muted" style="margin-top:0">Funds spread your money over many companies. They trade only when markets are open, with a small spread. Dividends are reinvested and tax is due when you sell.</p><h2 style="margin-top:0">Broad and style funds</h2>${instrTable(core)}<h2 style="margin-top:18px">Sector ETFs</h2>${instrTable(secs)}<small class="muted">A sector ETF owns every company in one sector, so it moves with that part of the economy.</small>`;
}
function bondsMarketView(){
  let g=E.instruments(s).filter(x=>x.group==='Bonds'||x.group==='Commodities'),r=s.market.rate;
  return `<p class="muted" style="margin-top:0">Policy rate ${pct(r)}. Bond funds earn interest, but their price <b>falls when rates rise</b> and rises when they fall. The longer the duration, the bigger the move: a 1 point rise in rates costs a fund with 6.5 years duration about 6.5% of its price. Commodities pay nothing and depend on inflation and demand.</p><h2 style="margin-top:0">Bonds</h2>${instrTable(g.filter(x=>x.group==='Bonds'))}<h2 style="margin-top:18px">Commodities</h2>${instrTable(g.filter(x=>x.group==='Commodities'))}`;
}
function cryptoMarketView(){
  let g=E.instruments(s).filter(x=>x.group==='Crypto');
  return `<div class="notice" style="margin-bottom:12px"><b>Crypto is speculative.</b> Prices can fall 80% or more in a bust and a coin can fade to nothing. It trades every day, including weekends. Coins on an exchange can be lost to a hack. There is no deposit insurance.</div>${instrTable(g)}<small class="muted">Booms and busts run in multi-year cycles. Gains are taxed like stocks: 24% if held under a year, 15% after.</small>`;
}
/* ----- options ----- */
function optUndList(){return [{id:'MCX',label:'MCX Index (buy only)'},...s.companies.filter(c=>c.alive).sort((a,b)=>a.ticker<b.ticker?-1:1).map(c=>({id:c.id,label:c.ticker+' · '+c.name}))]}
function optSet(k,v){if(k==='und'){optUnd=v;optExp=0}else if(k==='exp')optExp=+v;render()}
function optTicket(side,type,strike){
  let q=E.optionQuote(s,optUnd,type,strike,optExp);if(!q)return;let long=side==='buy',px=long?q.ask:q.bid,u=E.optUnder(s,optUnd),held=optUnd==='MCX'?0:(s.holdings[optUnd]||0)-E.optPledged(s,optUnd);
  let be=type==='call'?strike+(long?px:-px):strike-(long?px:-px);
  let risk=long?`You can lose at most the premium. Break-even at expiry: ${money(be)}.`:type==='call'?`Covered by ${q.mult} shares per contract (you have ${held} free). If the stock finishes above ${money(strike)} the shares are sold at that price and you give up the extra gain.`:`Cash-secured: ${money(strike*q.mult)} per contract is set aside. If the stock finishes below ${money(strike)} you buy the shares at that price, with an effective cost of ${money(be)}.`;
  openModal(`<h1 style="margin-bottom:2px">${long?'Buy':'Sell'} ${esc(q.ticker)} ${money(strike)} ${type}</h1><p class="muted" style="margin:0 0 8px">Expires ${dateLabel(optExp)} · ${Math.max(0,optExp-s.day)} days · ${q.mult} ${optUnd==='MCX'?'× the index':'shares'} per contract</p>${metricGrid([['Bid / ask',money(q.bid)+' / '+money(q.ask)],['Delta',q.delta.toFixed(2)],['Time decay a day',money(q.theta*q.mult)],['Implied volatility',(q.iv*100).toFixed(0)+'%']])}
   <label style="display:grid;gap:4px;font-size:12.5px;margin-top:8px">Contracts<input id="oN" type="number" min="1" max="100" value="1" oninput="optTotal('${side}')"></label><div id="oTot" class="muted" style="margin:8px 0"></div><div class="notice" style="font-size:13px">${risk}</div>
   <div class="actions" style="margin-top:10px">${btn(long?'Buy to open':'Sell to open',`optConfirm('${side}','${type}',${strike})`,false,true)}${btn('Cancel','closeModal()')}</div>`);
  window._optQ={q,side};optTotal(side);
}
function optTotal(side){let q=window._optQ?.q,n=Math.max(1,Math.floor(+$('oN').value||1)),el=$('oTot');if(!q||!el)return;let fee=E.OPT_FEE*n;el.innerHTML=side==='buy'?`Cost: <b>${money(q.ask*q.mult*n+fee)}</b> (${money(q.ask*q.mult*n)} premium + ${money(fee)} fees)`:`You receive: <b>${money(q.bid*q.mult*n-fee)}</b> now`}
function optConfirm(side,type,strike){let r=E.optionOpen(s,{und:optUnd,type,strike,exp:optExp,side,n:+$('oN').value});if(!r.ok)return toast('Not possible',r.text,'warn');closeModal();toast('Order filled',r.text,'info');render()}
function optCloseNow(id){let r=E.optionClose(s,id);toast(r.ok?'Closed':'Not possible',r.text,r.ok?'info':'warn');render()}
function optionPositionsHtml(){
  let L=s.options||[];if(!L.length)return `<p class="muted">You have no open options.</p>`;
  return `<div style="overflow-x:auto">${table(['Position','Expires','Entry','Now','Profit or loss','Status',''],L.map(o=>{let m=E.optionMark(s,o),q=m.q,long=o.side==='long',now=long?m.bid:m.ask,pl=(long?now-o.px:o.px-now)*o.mult*o.n,itm=q&&q.intrinsic>0;
    return [`<b>${long?'Long':'Short'} ${o.n} × ${esc(o.ticker)} ${money(o.strike)} ${o.type}</b><br><small class="muted">${long?'':o.type==='call'?'Covered by '+o.n*o.mult+' shares':'Cash set aside '+money(o.col)}</small>`,dateLabel(o.exp)+'<br><small class="muted">'+Math.max(0,o.exp-s.day)+' days</small>',money(o.px),money(now),`<span class="${cls(pl)}">${signed(pl)}</span>`,itm?'<span class="pill amber">In the money</span>':'<span class="pill gray">Out of the money</span>',btn('Close',`optCloseNow(${o.id})`)]}))}</div>`;
}
function optionsMarketView(){
  let ex=E.optExpiries(s);if(!ex.includes(optExp))optExp=ex[1];let ch=E.optionChain(s,optUnd,optExp);if(!ch){optUnd='MCX';ch=E.optionChain(s,optUnd,optExp)}
  let open=E.marketOpen(s),u=ch.u;
  let h=`<details class="card" style="margin-bottom:12px"><summary><b>How options work</b> <small class="muted">read this first</small></summary><div style="margin-top:8px;font-size:13.5px;line-height:1.5"><p><b>A call</b> gives you the right to buy a stock at the strike price. It gains when the stock rises. <b>A put</b> gives you the right to sell at the strike. It gains when the stock falls.</p><p><b>Buying</b> an option costs a premium and you can lose at most that. Most options expire worthless, and time decay eats value every day.</p><p><b>Selling</b> earns premium now but takes on an obligation. To keep risk bounded here you can only sell <b>covered calls</b> (you own 100 shares per contract) and <b>cash-secured puts</b> (cash is set aside to buy the shares). At expiry in-the-money contracts settle automatically. Early exercise is not modelled.</p><p>One contract covers 100 shares (10 index units for the MCX Index). Fee $0.65 a contract.</p></div></details>`;
  h+=`<div class="card"><div class="form2"><label>Underlying<select onchange="optSet('und',this.value)">${optUndList().map(o=>`<option value="${o.id}" ${o.id===optUnd?'selected':''}>${esc(o.label)}</option>`).join('')}</select></label><label>Expiry<select onchange="optSet('exp',this.value)">${ex.map(d=>`<option value="${d}" ${d===optExp?'selected':''}>${dateLabel(d)} · ${d-s.day} days</option>`).join('')}</select></label></div>
   <div class="row" style="margin-top:8px"><span><b>${esc(u.name)}</b> ${money(u.S)}<br><small class="muted">Volatility about ${(u.vol*100).toFixed(0)}% · yield ${(u.q*100).toFixed(1)}%${u.idx?'':` · you hold ${(s.holdings[optUnd]||0)-E.optPledged(s,optUnd)} free shares`}</small></span>${open?'':'<span class="pill amber">Markets closed</span>'}</div>
   <div style="overflow-x:auto;margin-top:8px"><table><thead><tr><th colspan="3" style="text-align:center">Calls</th><th>Strike</th><th colspan="3" style="text-align:center">Puts</th></tr><tr><th>Buy</th><th>Sell</th><th>Δ</th><th></th><th>Δ</th><th>Sell</th><th>Buy</th></tr></thead><tbody>${ch.rows.map(r=>{let atm=r.strike===ch.atm,c=r.call,p=r.put,bt=(side,type,q)=>`<button class="mini" ${open&&(side==='buy'?q.ask>0:q.bid>0&&!u.idx)?'':'disabled'} onclick="optTicket('${side}','${type}',${r.strike})">${money(side==='buy'?q.ask:q.bid)}</button>`;
     return `<tr ${atm?'style="background:var(--accentSoft)"':''}><td>${bt('buy','call',c)}</td><td>${bt('sell','call',c)}</td><td>${c.delta.toFixed(2)}</td><td style="text-align:center"><b>${money(r.strike)}</b></td><td>${p.delta.toFixed(2)}</td><td>${bt('sell','put',p)}</td><td>${bt('buy','put',p)}</td></tr>`}).join('')}</tbody></table></div><small class="muted">Prices include the bid-ask spread. Thin stocks have wider spreads. Δ (delta) is roughly the chance of finishing in the money.</small></div>`;
  h+=`<h2 style="margin-top:18px">Your options</h2>${optionPositionsHtml()}`;
  return h;
}
const _marketsView24=marketsView;
marketsView=function(){
  if(mkMode==='Stocks')return mkBar()+_marketsView24();
  let body=mkMode==='Funds'?fundsMarketView():mkMode==='Bonds'?bondsMarketView():mkMode==='Crypto'?cryptoMarketView():optionsMarketView();
  return mkBar()+body;
};
/* positions on the portfolio screen */
function otherHoldingsHtml(){
  let A=Object.entries(s.assets||{}).filter(([,a])=>a.units>0),O=s.options||[];if(!A.length&&!O.length)return '';
  let h=`<div class="card" style="margin-top:12px"><div class="card-h"><h2>Funds, bonds, commodities and crypto</h2><button class="link" onclick="mkMode='Funds';go('Markets')">Markets →</button></div>`;
  if(A.length)h+=`<div style="overflow-x:auto">${table(['Holding','Units','Price','Value','Profit or loss',''],A.map(([id,a])=>{let x=E.instrById(s,id),px=E.mkPrice(s,id),v=a.units*px;return [`<b>${esc(x?.name||id)}</b>`,a.units.toFixed(a.units<10?4:2),money(px),money(v),`<span class="${cls(v-a.cost)}">${signed(v-a.cost)}</span>`,btn('Trade',`instrTicket('${id}')`)]}))}</div>`;
  if(O.length)h+=`<h3>Options</h3>`+optionPositionsHtml();
  return h+'</div>';
}
const _portfolio24=portfolio;
portfolio=function(){return _portfolio24()+otherHoldingsHtml()};

/* ---------- v0.24: real estate screens ---------- */
propertyBoard=function(){return E.reListings(s)};
let reKind='All',reFin={id:null,purpose:'rental',dp:25,type:'fixed30'};
const RE_KINDS=['All','Residential','Multifamily','Retail','Office','Industrial','Storage','Mixed'];
reTabs=function(){
  return `<div class="actions" style="margin-bottom:14px;flex-wrap:wrap">${[['Overview','Portfolio'],['Buy','Buy a home'],['Invest','Find deals'],['Develop','Develop'],['Statements','Statements'],['Markets','Markets']].map(([k,l])=>btn(l,`reMode='${k}';render()`,false,reMode===k)).join('')}</div>`;
};
const reMo=v=>(v>=0?'':'−')+money(Math.abs(v));
function rePct(v){return v==null||!Number.isFinite(v)?'—':(v*100).toFixed(1)+'%'}
/* ----- portfolio overview ----- */
function rePortfolioHtml(){
  let pf=E.rePortfolio(s);if(!pf.count&&!pf.devs)return '';
  let h=metricGrid([['Property value',money(pf.value)],['Debt',money(pf.debt)],['Equity',money(pf.equity)],['Loan to value',rePct(pf.ltv)]]);
  h+=metricGrid([[pf.est?'Net income, est. a year':'Net operating income, a year',money(pf.noi)],['Cap rate on value',rePct(pf.cap)],['Cash-on-cash return',rePct(pf.coc)],['Debt coverage',pf.dscr==null?'—':pf.dscr.toFixed(2)+'x'],['Occupancy',rePct(pf.occ)],['Cash flow after debt, a year',reMo(pf.cashFlow)]]);
  return h+(pf.est?'<small class="muted">Estimates until you have three months of statements.</small>':'');
}
function reAlerts(){
  let a=[];for(const p of s.properties){E.reInit(s,p);
    if(p.balloon&&p.loan>0&&p.balloon-s.day<365)a.push(['amber',`Balloon due ${dateLabel(p.balloon)} on ${esc(p.name)}`,`${money(p.loan)} comes due. Refinance it or have the cash.`]);
    if(!p.primary&&p.stm.length>=3){let m=p.stm.slice(-3);if(m.every(x=>x.net<0))a.push(['amber',`${esc(p.name)} has lost money for three months`,'Check vacancy, the asking rent and the loan on its card.'])}
    if(p.missedCosts>0)a.push(['red',`${esc(p.name)} has ${money(p.missedCosts)} of unpaid costs`,'Pay them down or the property can be forced to sell.'])}
  return a.map(([l,t,x])=>`<div class="notice ${l==='red'?'loss':''}" style="margin-bottom:8px"><b>${t}</b><br><span style="font-size:13px">${x}</span></div>`).join('');
}
const _propertyPanel24=propertyPanel;
propertyPanel=function(p,i){
  E.reInit(s,p);let o=_propertyPanel24(p,i),det=(o.match(/<details>[\s\S]*<\/details>/)||[''])[0],occ=p.units.filter(u=>u.tenant).length;
  let st=p.stm.slice(-12),k=12/Math.max(1,st.length),noi=st.reduce((v,m)=>v+m.rent+m.reimb-m.mgmt-m.tax-m.ins-m.maint,0)*k,svc=st.reduce((v,m)=>v+m.int+m.prin,0)*k;
  let title=`${esc(p.name)} <span class="pill ${p.primary?'blue':'gray'}">${p.primary?'Your home':esc(p.kind)}</span>${p.reno?' <span class="pill amber">Renovating</span>':''}`;
  let kp=[['Market value',money(p.value)],['Loan',money(p.loan)],['Equity',money(p.value-p.loan-(p.missedCosts||0))],['Monthly payment',money((p.loan>0?p.payment:0)*365/12)]];
  if(!p.primary)kp.push(['Occupancy',occ+' / '+p.unitCount],[st.length>=3?'Net income a year':'Net income',st.length>=3?money(noi):'—'],['Cap rate',st.length>=3?rePct(noi/p.value):'—'],['Debt coverage',st.length>=3&&svc>0?(noi/svc).toFixed(2)+'x':'—']);
  let loanTxt=p.loan>0?`${E.RE_LOANS[p.loanType]?.label||'Mortgage'} · ${(p.rate*100).toFixed(2)}%${p.balloon?' · balloon '+dateLabel(p.balloon):''}${p.loanType==='arm51'&&p.armReset?' · resets '+dateLabel(p.armReset):''}`:'No mortgage';
  let h=`<div class="company-card"><h2>${title}</h2>${metricGrid(kp)}${row('Loan',loanTxt)}${row('Condition',(p.condition||'Good')+' · about '+Math.round(p.age||0)+' years old')}${p.reno?row('Project',E.RE_RENO[p.reno.key].label+' until '+dateLabel(p.reno.end)):''}${!p.primary?row('Property tax rate',(p.taxRate*100).toFixed(2)+'% of value')+row('Depreciation taken',money(p.deprec||0))+row('Lifetime cash flow',reMo(p.rentTotal-p.costTotal-(p.capexTotal||0))):''}`;
  if(!p.primary)h+=row('Asking rent per unit / month',money(p.rent))+row('Local market rent',money(p.marketRent))+row('Management',p.manager?'Managed · 10% of collected rent':'Self-managed')+`<div class="actions">${btn('Toggle vacancy advertising',`rentalAction(${i},'list')`,occ===p.unitCount)}${btn(p.manager?'Self-manage':'Hire manager (10%)',`rentalAction(${i},'manager')`)}${btn('Set asking rent',`rentForm(${i})`)}</div>${det}`;
  h+=`<div class="actions" style="margin-top:8px">${btn('Statement',`reStatementModal(${i})`)}${btn('Refinance',`reRefiModal(${i})`,!p.loan&&p.primary)}${btn('Renovate',`reRenoModal(${i})`,!!p.reno)}${btn('Repay principal',`propertyRepayForm(${i})`,!p.loan)}${btn('Sell',`reSellAsk(${i})`)}</div></div>`;
  return h;
};
reOverview=function(){
  let own=s.properties,h=rePortfolioHtml()+reAlerts();
  h+=`<h2 style="margin-top:18px">Your properties</h2>${own.map(propertyPanel).join('')||'<p class="muted">You do not own any property yet. <b>Buy a home</b> to live in one, <b>Find deals</b> for rentals and commercial property, or <b>Develop</b> new buildings.</p>'}`;
  if((s.devs||[]).length)h+=`<h2 style="margin-top:18px">Projects in progress</h2>${devListHtml()}`;
  if(!own.length)h+=`<div class="card" style="margin-top:14px"><h2>How it works</h2>${row('Buy a home','Where you live. 5% down. Your lease ends when you buy.')}${row('Find deals','Rentals, apartments, shops, offices, warehouses and storage. 20 to 30% down.')}${row('Develop','Buy land, win planning approval and build. Higher risk, higher reward.')}${row('Statements','Every month, itemised by property, plus an annual rental tax.')}</div>`;
  return h;
};
/* ----- deals ----- */
reInvest=function(){
  let list=propertyBoard().filter(p=>p.kind!=='Land'&&(reRegion==='All'||p.region===reRegion)&&(reKind==='All'||p.kind===reKind)).map(p=>({p,q:E.reFinanceQuote(s,p,{purpose:'rental',dp:25,type:'fixed30'})}));
  if(reOnlyAffordable)list=list.filter(x=>x.q.eligible);
  list.sort((a,b)=>reSort==='yield'?b.q.cap-a.q.cap:reSort==='size'?b.p.value-a.p.value:a.p.value-b.p.value);
  let filt=`<div class="actions" style="margin-bottom:10px;flex-wrap:wrap"><select onchange="reKind=this.value;render()">${RE_KINDS.map(k=>`<option ${k===reKind?'selected':''}>${k}</option>`).join('')}</select><select onchange="reRegion=this.value;render()">${['All',...Object.keys(s.regions)].map(r=>`<option ${r===reRegion?'selected':''}>${r}</option>`).join('')}</select><select onchange="reSort=this.value;render()"><option value="price" ${reSort==='price'?'selected':''}>Lowest price</option><option value="yield" ${reSort==='yield'?'selected':''}>Highest cap rate</option><option value="size" ${reSort==='size'?'selected':''}>Largest</option></select><label class="row" style="gap:6px;font-size:13px"><input type="checkbox" ${reOnlyAffordable?'checked':''} onchange="reOnlyAffordable=this.checked;render()">I can qualify at 25% down</label></div>`;
  return `<p class="muted" style="margin-top:0">Investment property. You will not live here. Cap rate is net income divided by price. New listings arrive every month. Land is on the Develop tab.</p>${filt}`+(list.length?`<div style="overflow-x:auto">${table(['Property','Price','Units','Rent / unit','Cap rate','Cash to close at 25% down',''],list.map(({p,q})=>[`<b>${esc(p.name)}</b><br><small class="muted">${esc(p.kind)} · ${p.condition} · ${p.age} yrs</small>`,money(p.value),p.unitCount,money(p.rent),rePct(q.cap),q.eligible?money(q.down+q.closing):`<span class="muted">${money(q.down+q.closing)}</span> <span class="pill red">Out of reach</span>`,btn('Analyze',`reAnalyze('${p.listingId}','rental')`)]))}</div>`:'<p class="muted">No properties match. Change the filters.</p>');
};
buyProperty=function(id,purpose){reAnalyze(id,purpose==='primary'?'primary':'rental')};
function reAnalyze(id,purpose){
  let l=propertyBoard().find(x=>x.listingId===id);if(!l)return toast('Expired','That listing is no longer available.','warn');
  reFin={id,purpose,dp:purpose==='primary'?5:25,type:'fixed30'};
  openModal(`<h1 style="margin-bottom:2px">${esc(l.name)}</h1><p class="muted" style="margin:0 0 8px">${esc(l.kind)} · ${l.condition} · ${l.age} years old${l.sqft?' · '+l.sqft.toLocaleString()+' sqft':''}${l.unitCount>1?' · '+l.unitCount+' units':''}</p><div id="reAn"></div>`);
  reAnalyzeUpdate();
}
function reAnalyzeUpdate(){
  let id=reFin.id,l=propertyBoard().find(x=>x.listingId===id),el=$('reAn');if(!l||!el)return;
  if($('reDp')){reFin.dp=+$('reDp').value;reFin.type=$('reType').value}
  let primary=reFin.purpose==='primary',ins=(s.inspections||{})[id],q=E.reFinanceQuote(s,l,{primary,dp:reFin.dp,type:reFin.type,credit:ins?.credit||0}),min=primary?5:(l.kind==='Residential'?20:25);
  let types=Object.entries(E.RE_LOANS).filter(([k])=>k!=='io'||(!primary&&(l.kind!=='Residential'&&l.unitCount>4||['Retail','Office','Industrial','Storage','Mixed'].includes(l.kind))));
  el.innerHTML=`<div class="form2"><label>Down payment %<input id="reDp" type="number" min="${min}" max="100" step="1" value="${reFin.dp}" onchange="reAnalyzeUpdate()"></label><label>Loan<select id="reType" onchange="reAnalyzeUpdate()">${types.map(([k,v])=>`<option value="${k}" ${k===reFin.type?'selected':''}>${v.label}</option>`).join('')}</select></label></div><small class="muted">${esc(E.RE_LOANS[q.type].desc)}</small>
  ${metricGrid([['Price',money(q.price)],['Cash to close',money(q.down+q.closing)],['Loan',money(q.loan)],['Rate',(q.rate*100).toFixed(2)+'%']])}
  ${row('Monthly payment',money(q.monthly+q.pmi))}${!primary?row('Gross rent a year at full occupancy',money(q.gross))+row('Net operating income a year (estimate)',money(q.noi))+row('Cap rate',rePct(q.cap))+row('Cash-on-cash return',rePct(q.coc))+row('Debt coverage',Number.isFinite(q.dscr)?q.dscr.toFixed(2)+'x':'no loan'):''}${q.balloon?row('Balloon','The whole balance is due in 10 years'):''}
  <div class="row" style="margin-top:6px"><span><b>Inspection</b><br><small class="muted">${ins?(ins.found?`Found ${money(ins.cost)} of problems. Seller credit ${(ins.credit*100).toFixed(1)}% off the price.`:'No major problems found.'):'About 0.35% of the price. Sellers do not always disclose defects. Skipping it risks a nasty surprise after closing.'}</small></span>${ins?'<span class="pill">Done</span>':btn('Order inspection',`reInspectNow('${id}')`)}</div>
  <div class="${q.eligible?'notice':'notice loss'}" style="margin-top:8px">${q.eligible?'You qualify for this loan.':esc(q.why)}</div>
  <div class="actions" style="margin-top:10px">${btn(primary?'Buy as my home':'Buy property','reBuyNow()',!q.eligible,true)}${btn('Cancel','closeModal()')}</div>`;
}
function reInspectNow(id){let r=E.reInspect(s,id);toast(r.ok?'Inspection':'Not possible',r.text,r.ok?'info':'warn');reAnalyzeUpdate()}
function reBuyNow(){
  let id=reFin.id,primary=reFin.purpose==='primary',r=E.reBuyListing(s,id,{primary,dp:reFin.dp,type:reFin.type,inspected:!!(s.inspections||{})[id]});
  if(!r.ok)return toast('Not possible',r.text,'warn');closeModal();toast('Closed',r.text,'info');reMode='Overview';render();
}
/* ----- per-property tools ----- */
function reStatementModal(i){
  let p=s.properties[i];if(!p)return;E.reInit(s,p);let ms=p.stm.slice(-6).reverse();
  if(!ms.length)return openModal(`<h1>${esc(p.name)}</h1><p class="muted">The first monthly statement arrives after 30 days of ownership.</p><div class="actions">${btn('Close','closeModal()')}</div>`);
  let L=[['Rent collected','rent'],['Tenant reimbursements','reimb'],['Management fees','mgmt'],['Property tax','tax'],['Insurance','ins'],['Repairs and upkeep','maint'],['Mortgage interest and other','int'],['Principal repaid (builds equity)','prin'],['Improvements and renovations','capex']];
  let rows=L.map(([l,k])=>[l,...ms.map(m=>m[k]?money(m[k]):'<span class="muted">·</span>')]);
  rows.push(['<b>Net cash flow</b>',...ms.map(m=>`<span class="${cls(m.net)}"><b>${reMo(m.net)}</b></span>`)]);rows.push(['Occupancy',...ms.map(m=>Math.round(m.occ*100)+'%')]);rows.push(['Value',...ms.map(m=>money(m.value))]);rows.push(['Loan balance',...ms.map(m=>money(m.loan))]);
  openModal(`<h1 style="margin-bottom:2px">${esc(p.name)}</h1><p class="muted" style="margin:0 0 8px">Monthly statement, newest first. Net cash flow is rent and reimbursements minus every cost, including principal and improvements.</p><div style="overflow-x:auto">${table(['Line',...ms.map(m=>dateLabel(m.day))],rows)}</div><div class="actions" style="margin-top:10px">${btn('Close','closeModal()')}</div>`);
}
function reSellAsk(i){
  let p=s.properties[i];if(!p)return;let q=E.reSaleQuote(s,p);
  openModal(`<h1 style="margin-bottom:2px">Sell ${esc(p.name)}?</h1><p class="muted" style="margin:0 0 8px">Estimated at today's value. This cannot be undone.</p>${row('Sale price',money(q.price))}${row('Agent and closing costs',reMo(-q.costs))}${row('Mortgage payoff',reMo(-q.loan))}${q.missed?row('Unpaid costs',reMo(-q.missed)):''}${q.excl?row('Home sale tax exclusion applied',money(q.excl)):''}${row('Gain after costs and improvements',reMo(q.gain))}${q.tax?row('Tax on the gain',reMo(-q.tax))+`<small class="muted">Includes ${money(q.recap)} of depreciation recapture at 25% and ${money(q.cg)} of capital gains at 15%.</small>`:row('Tax on the gain',money(0))}<div class="row" style="font-size:16px"><b>You receive</b><b class="${cls(q.net)}">${reMo(q.net)}</b></div><div class="actions" style="margin-top:10px">${btn('Sell',`reSellNow(${i})`,false,true)}${btn('Cancel','closeModal()')}</div>`);
}
function reSellNow(i){let r=E.reSell(s,i);if(!r.ok)return toast('Not possible',r.text,'warn');closeModal();toast('Sold',r.text,'info');render()}
function reRefiModal(i,type,cash){
  let p=s.properties[i];if(!p)return;type=type||(p.loanType!=='none'&&E.RE_LOANS[p.loanType]?p.loanType:'fixed30');cash=cash??0;let q=E.reRefiQuote(s,p,{type,cashOut:cash});
  let allowIo=!p.primary&&(['Retail','Office','Industrial','Storage','Mixed'].includes(p.kind)||p.unitCount>4),maxOut=Math.max(0,Math.floor(p.value*(p.primary?.8:.75)-p.loan));
  openModal(`<h1 style="margin-bottom:2px">Refinance ${esc(p.name)}</h1><p class="muted" style="margin:0 0 8px">Replace the loan with a new one. Fees about 1.5% of the new loan. You can wait 180 days between refinances.</p>${row('Current loan',money(p.loan)+' at '+(p.rate*100).toFixed(2)+' %')}${row('Current payment',money(q.old)+' a month')}
  <div class="form2" style="margin-top:8px"><label>New loan<select id="rfType" onchange="reRefiModal(${i},this.value,+($('rfCash')||{value:0}).value)">${Object.entries(E.RE_LOANS).filter(([k])=>k!=='io'||allowIo).map(([k,v])=>`<option value="${k}" ${k===type?'selected':''}>${v.label}</option>`).join('')}</select></label><label>Cash out ($) <small>up to ${money(maxOut)}</small><input id="rfCash" type="number" min="0" max="${maxOut}" step="1000" value="${cash}" onchange="reRefiModal(${i},$('rfType').value,+this.value)"></label></div>
  ${metricGrid([['New loan',money(q.newLoan)],['New rate',(q.rate*100).toFixed(2)+'%'],['New payment',money(q.monthly)+' / mo'],['Cash to you after fees',reMo(q.net)]])}${row('Change in payment',`<span class="${cls(q.saving)}">${q.saving>=0?'saves':'costs'} ${money(Math.abs(q.saving))} a month</span>`)}<div class="${q.eligible?'notice':'notice loss'}" style="margin-top:8px">${q.eligible?'Eligible.':esc(q.why)}</div><div class="actions" style="margin-top:10px">${btn('Refinance',`reRefiNow(${i})`,!q.eligible,true)}${btn('Cancel','closeModal()')}</div>`);
}
function reRefiNow(i){let r=E.reRefi(s,i,{type:$('rfType').value,cashOut:+$('rfCash').value||0});if(!r.ok)return toast('Not possible',r.text,'warn');closeModal();toast('Refinanced',r.text,'info');render()}
function reRenoModal(i){
  let p=s.properties[i];if(!p)return;
  openModal(`<h1 style="margin-bottom:2px">Renovate ${esc(p.name)}</h1><p class="muted" style="margin:0 0 8px">Improvements raise value and rent and add to your tax basis. Projects can run over budget.</p>${Object.keys(E.RE_RENO).map(k=>{let q=E.reRenoQuote(s,p,k);return `<div class="card" style="margin-bottom:8px"><div class="row"><span><b>${esc(q.label)}</b><br><small class="muted">${esc(q.desc)} About ${q.days} days.</small></span>${btn('Start',`reRenoGo(${i},'${k}')`,!q.eligible,true)}</div>${row('Cost',money(q.cost))}${row('Expected value gain','about '+money(q.value))}${row('Expected rent gain',(q.rent*100).toFixed(0)+'%')}${q.eligible?'':`<small class="muted">${esc(q.why)}</small>`}</div>`}).join('')}<div class="actions">${btn('Close','closeModal()')}</div>`);
}
function reRenoGo(i,k){let r=E.reRenoStart(s,i,k);if(!r.ok)return toast('Not possible',r.text,'warn');closeModal();toast('Started',r.text,'info');render()}
/* ----- development ----- */
function devListHtml(){
  let L=s.devs||[];if(!L.length)return '<p class="muted">No projects yet.</p>';
  return L.map(d=>{let pct0=d.state==='Building'?Math.min(100,Math.round(d.drawn/Math.max(1,d.months)*100)):0;
    return `<div class="card" style="margin-bottom:8px"><div class="card-h"><h3 style="margin:0">${esc(d.name)}</h3><span class="pill ${d.state==='Denied'?'red':d.state==='Building'?'blue':'amber'}">${d.state==='Entitlement'?'Awaiting approval':d.state==='Building'?'Building':'Denied'}</span></div>${row('Land',money(d.land))}${row('Spent on construction',money(d.spent))}${d.loan>0?row('Construction loan',money(d.loan)):''}${d.state==='Entitlement'?row('Decision expected',dateLabel(d.entEnd)+' · about '+Math.round(d.entP*100)+'% chance'):d.state==='Building'?row('Progress',pct0+'% · finishes about '+dateLabel(d.end)):''}<div class="actions">${d.state==='Denied'?btn('Sell the land (85%)',`reDevSell(${d.id})`):(d.state==='Entitlement'||d.drawn===0)?btn('Abandon and sell land (85%)',`reDevAbandon(${d.id})`):''}</div></div>`}).join('');
}
function reDevSell(id){let r=E.reDevSellLand(s,id);toast(r.ok?'Sold':'Not possible',r.text,r.ok?'info':'warn');render()}
function reDevAbandon(id){ask('Abandon this project?','You get back 85% of the land price. Anything else is lost.',()=>{let r=E.reDevCancel(s,id);toast(r.ok?'Done':'Not possible',r.text,r.ok?'info':'warn');render()},'Abandon')}
function reDevelop(){
  let land=propertyBoard().filter(p=>p.kind==='Land'&&(reRegion==='All'||p.region===reRegion));
  let h=`<p class="muted" style="margin-top:0">Buy cleared land, apply for planning approval, then build. Approval takes a few months and can be denied. Construction is paid in monthly draws and can run over budget. When it is finished the building is valued by its income, and you hold it or sell.</p>`;
  if((s.devs||[]).length)h+=`<h2>Your projects</h2>${devListHtml()}`;
  h+=`<h2 style="margin-top:18px">Land for sale</h2><div class="actions" style="margin-bottom:10px"><select onchange="reRegion=this.value;render()">${['All',...Object.keys(s.regions)].map(r=>`<option ${r===reRegion?'selected':''}>${r}</option>`).join('')}</select></div>`;
  h+=land.length?table(['Parcel','Price','Region supply',''],land.map(l=>[`<b>${esc(l.name)}</b>`,money(l.value),(s.regions[l.region].supply).toFixed(2)+(s.regions[l.region].supply>1.1?' · crowded':s.regions[l.region].supply<.9?' · undersupplied':''),btn('Plan a project',`reDevModal('${l.listingId}')`)])):'<p class="muted">No land listed right now. New parcels appear every month.</p>';
  return h;
}
let devSel={id:null,key:'townhomes',fin:true};
function reDevModal(id,key,fin){
  let l=propertyBoard().find(x=>x.listingId===id);if(!l)return toast('Expired','That parcel is no longer available.','warn');devSel={id,key:key||devSel.key||'townhomes',fin:fin??devSel.fin};
  let q=E.reDevQuote(s,l,devSel.key,devSel.fin);
  openModal(`<h1 style="margin-bottom:2px">${esc(l.name)}</h1><p class="muted" style="margin:0 0 8px">Land ${money(l.value)}. Choose what to build.</p><div class="form2"><label>Project<select onchange="reDevModal('${id}',this.value,devSel.fin)">${Object.entries(E.RE_DEV).map(([k,v])=>`<option value="${k}" ${k===devSel.key?'selected':''}>${v.label} · ${v.units} units</option>`).join('')}</select></label><label class="chk"><input type="checkbox" ${devSel.fin?'checked':''} onchange="reDevModal('${id}',devSel.key,this.checked)"> Use a construction loan (65% of building costs)</label></div>
   ${metricGrid([['Building cost',money(q.hard)],['Total with land',money(q.total)],['Value when finished',money(q.valueDone)],['Expected profit',reMo(q.profit)]])}${row('Build time',q.d.months+' months after approval')}${row('Rent per unit when finished',money(q.rent)+' a month')}${row('Market cap rate',rePct(q.cap))}<small class="muted">Costs can run over by 10 to 35%. Approval is not guaranteed, and a denied project loses 15% of the land price.</small><div class="${q.eligible?'notice':'notice loss'}" style="margin-top:8px">${q.eligible?'You can start this project.':esc(q.why)}</div><div class="actions" style="margin-top:10px">${btn('Buy the land and apply',`reDevGo()`,!q.eligible,true)}${btn('Cancel','closeModal()')}</div>`);
}
function reDevGo(){let r=E.reDevStart(s,devSel.id,devSel.key,devSel.fin);if(!r.ok)return toast('Not possible',r.text,'warn');closeModal();toast('Project started',r.text,'info');reMode='Develop';render()}
/* ----- statements ----- */
const calLabel=day=>new Date(Date.UTC(2024,0,1+day)).toISOString().slice(0,7);
function reStatements(){
  let P=s.properties.filter(p=>!p.primary);if(!P.length)return '<p class="muted">You own no investment property yet. Statements are produced every month once you do.</p>';
  P.forEach(p=>E.reInit(s,p));let months=[...new Set(P.flatMap(p=>p.stm.map(m=>m.day)))].sort((a,b)=>a-b).slice(-6).reverse();
  if(!months.length)return '<p class="muted">The first monthly statement arrives after 30 days of ownership.</p>';
  const sum=(day,k)=>P.reduce((v,p)=>v+(p.stm.find(m=>m.day===day)?.[k]||0),0);
  const L=[['Rent collected','rent'],['Tenant reimbursements','reimb'],['Management fees','mgmt'],['Property tax','tax'],['Insurance','ins'],['Repairs and upkeep','maint'],['Mortgage interest and other','int'],['Principal repaid','prin'],['Improvements and renovations','capex']];
  let rows=L.map(([l,k])=>[l,...months.map(d=>sum(d,k)?money(sum(d,k)):'<span class="muted">·</span>')]);
  rows.push(['<b>Net cash flow</b>',...months.map(d=>`<span class="${cls(sum(d,'net'))}"><b>${reMo(sum(d,'net'))}</b></span>`)]);
  let h=`<h2 style="margin-top:0">Portfolio statement</h2><div style="overflow-x:auto">${table(['Line',...months.map(dateLabel)],rows)}</div><div class="card-h" style="margin-top:18px"><h2 style="margin:0">By property, last 12 months</h2><span>${btn('Download (CSV)','reCsv()')}</span></div>`;
  h+=`<div style="overflow-x:auto">${table(['Property','Net income','Interest and principal','Net cash flow','Improvements'],P.map(p=>{let st=p.stm.slice(-12),noi=st.reduce((v,m)=>v+m.rent+m.reimb-m.mgmt-m.tax-m.ins-m.maint,0),svc=st.reduce((v,m)=>v+m.int+m.prin,0),cf=st.reduce((v,m)=>v+m.net,0),cx=st.reduce((v,m)=>v+m.capex,0);return [esc(p.name),money(noi),money(svc),`<span class="${cls(cf)}">${reMo(cf)}</span>`,money(cx)]}))}</div>`;
  h+=`<div class="card" style="margin-top:12px"><h3 style="margin-top:0">Rental income tax</h3>${row('Passive losses carried forward',money(s.reLoss||0))}<small class="muted">Each December 31 the game works out taxable rental income: rent minus costs and interest (not principal) minus depreciation. Residential buildings depreciate over 27.5 years and commercial over 39. Profit is taxed at 22 to 35% depending on your wealth. Losses carry forward. Depreciation is recaptured at 25% when you sell.</small></div>`;
  return h;
}
function reCsv(){
  let rows=[['Property','Month','Rent','Reimbursements','Management','Tax','Insurance','Repairs','Interest and other','Principal','Improvements','Net cash flow']];
  for(const p of s.properties.filter(p=>!p.primary)){E.reInit(s,p);for(const m of p.stm)rows.push([p.name,calLabel(m.day),m.rent,m.reimb,m.mgmt,m.tax,m.ins,m.maint,m.int,m.prin,m.capex,m.net].map(v=>typeof v==='number'?v.toFixed(2):v))}
  let csv=rows.map(r=>r.map(x=>/[",\n]/.test(String(x))?'"'+String(x).replace(/"/g,'""')+'"':x).join(',')).join('\n');
  let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='property-statements.csv';document.body.appendChild(a);a.click();setTimeout(()=>a.remove(),500);
}
reMarkets=function(){
  return `<h2 style="margin-top:0">Regional markets</h2><div style="overflow-x:auto">${table(['Region','Growth outlook','Vacancy','Price index','Cap rate','Supply','Rules'],Object.entries(s.regions).map(([n,r])=>[n,pct(r.growth),pct(r.vacancy),r.priceIndex.toFixed(2),rePct(E.reCapRate(s,r)),r.supply.toFixed(2),r.rentCap?`<span class="pill amber">Rent increases capped at ${Math.round(r.rentCap*100)}%</span>`:'<span class="muted">Free market</span>']))}</div><p class="muted">Cap rates follow interest rates: when rates rise, commercial values fall. Growth and vacancy move prices and rents over time. Supply above 1 means many new buildings and weaker rents. The Real Estate ETF on the Markets screen is a way to own property without managing it.</p>`;
};
realEstateView=function(){return reMode==='Buy'?reBuy():reMode==='Invest'?reInvest():reMode==='Markets'?reMarkets():reMode==='Develop'?reDevelop():reMode==='Statements'?reStatements():reOverview()};

/* ---------- Boot ---------- */
resetNotices();
render();
try{if(!localStorage.getItem('marketcap-welcomed')){localStorage.setItem('marketcap-welcomed','1');showHelp()}}catch{}
