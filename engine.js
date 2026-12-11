/* Deterministic simulation. All money is fictional. */
const Engine=(()=>{
const sectors=['Technology','Finance','Energy','Retail','Healthcare','Industrial','Logistics','Utilities'];
const first=['Alder','Brightwell','Copperline','Dovetail','Evergreen','Foxglove','Granite','Harbor','Ironwood','Kestrel','Larkspur','Mosaic','Novara','Orchard','Palisade','Quarry','Redwood','Solstice','Tandem','Union','Valewood','Willow','Xylo','Yellowfin','Zephyr','Bluejay','Cairn','Driftwood','Elmstone','Fern','Garnet','Highland','Ivory','Jasper','Keystone','Linden','Marble','Nightingale','Osprey','Prairie','Quartz','Riverton','Saffron','Thistle','Upland','Veridian','Wren','Yarrow','Acorn','Brookfield','Cypress','Delmar','Eastwick','Fairhaven','Goldcrest','Hearth','Indigo','Kingsley','Longleaf','Meadow','Norwick','Onyx','Portwell','Rainier'];
const last=['Morgan','Chen','Sterling','Mercer','Rhodes','Bennett','Park','Sullivan','Hayes','Reed','Keller','Shaw'];
const names=['Alex','Victoria','Daniel','Elena','Marcus','Sophia','Adrian','Amelia','Noah','Maya','Julian','Clara'];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function rand(s){s.rng=(Math.imul(s.rng,1664525)+1013904223)>>>0;return s.rng/4294967296}
function norm(s){return (rand(s)+rand(s)+rand(s)+rand(s)+rand(s)+rand(s)-3)*Math.sqrt(2)}
function pick(s,a){return a[Math.floor(rand(s)*a.length)]}
/* US market holidays, observed on the nearest weekday */
const _hc={};
function marketHoliday(day){
  let d=new Date(Date.UTC(2024,0,1+day)),y=d.getUTCFullYear();
  if(!_hc[y]){
    const nth=(m,dow,n)=>{let c=0;for(let k=1;k<=31;k++){let x=new Date(Date.UTC(y,m,k));if(x.getUTCMonth()!==m)break;if(x.getUTCDay()===dow&&++c===n)return k}},last=(m,dow)=>{for(let k=31;k>0;k--){let x=new Date(Date.UTC(y,m,k));if(x.getUTCMonth()===m&&x.getUTCDay()===dow)return k}};
    let a=y%19,b=Math.floor(y/100),c=y%100,dd=Math.floor(b/4),ee=b%4,ff=Math.floor((b+8)/25),g=Math.floor((b-ff+1)/3),h=(19*a+b-dd-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*ee+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mo=Math.floor((h+l-7*m+114)/31)-1,da=((h+l-7*m+114)%31)+1;
    const H=[[0,1,'New Year’s Day'],[0,nth(0,1,3),'Martin Luther King Jr. Day'],[1,nth(1,1,3),'Presidents’ Day'],[mo,da-2,'Good Friday'],[4,last(4,1),'Memorial Day'],[5,19,'Juneteenth'],[6,4,'Independence Day'],[8,nth(8,1,1),'Labor Day'],[10,nth(10,4,4),'Thanksgiving'],[11,25,'Christmas Day']];
    const map={};for(let [mm,dd2,name] of H){let x=new Date(Date.UTC(y,mm,dd2)),w=x.getUTCDay();if(w===6)x=new Date(Date.UTC(y,mm,dd2-1));else if(w===0)x=new Date(Date.UTC(y,mm,dd2+1));if(x.getUTCFullYear()===y)map[Math.round((x-Date.UTC(2024,0,1))/864e5)]=name}
    _hc[y]=map;
  }
  return _hc[y][day]||null;
}
const marketOpen=s=>s.day%7<5&&!marketHoliday(s.day);
function makeTicker(name,sector,taken){
  let w=name.toUpperCase().replace(/[^A-Z ]/g,'').split(' ').filter(Boolean),a=w[0]||'XX',b=w[1]||'',h=0;for(const ch of name)h=(h*31+ch.charCodeAt(0))>>>0;
  const dev=x=>x.replace(/[AEIOU]/g,''),cons=dev(a.slice(1));
  let long=sector==='Technology'||sector==='Healthcare'||h%3===0,c=[];
  if(long){c.push(a.slice(0,4),a[0]+cons.slice(0,3),a.slice(0,3)+(b[0]||'X'),a.slice(0,2)+(b.slice(0,2)||'X'))}
  else{c.push(a.slice(0,3),a[0]+cons.slice(0,2),a.slice(0,2)+(b[0]||'X'),a.slice(0,4))}
  c.push(a[0]+(b[0]||'')+cons.slice(0,2),a.slice(0,3)+a.slice(-1));
  for(const t of c)if(t.length>=2&&t.length<=4&&!taken.has(t))return t;
  for(let i=0;i<400;i++){let t=a.slice(0,2)+String.fromCharCode(65+(h+i*7)%26)+(long?String.fromCharCode(65+(h+i*11)%26):'');if(!taken.has(t))return t}
  return 'Z'+(taken.size+1);
}
function fixTickers(s){
  let old=s.companies.filter(c=>/^C\d{3}$/.test(c.ticker||''));if(!old.length)return 0;
  let taken=new Set(s.companies.filter(c=>!/^C\d{3}$/.test(c.ticker||'')).map(c=>c.ticker)),map={};
  for(const c of old){let t=makeTicker(c.name,c.sector,taken);taken.add(t);map[c.ticker]=t;c.ticker=t}
  for(const o of s.orders||[])if(map[o.ticker])o.ticker=map[o.ticker];
  for(const x of [s,s.fund].filter(Boolean))for(const t of x.trades||[])if(map[t.ticker])t.ticker=map[t.ticker];
  return old.length;
}
function makeCompany(s,i){let sector=sectors[i%sectors.length],price=8+rand(s)*180,cap=Math.exp(Math.log(9e7)+rand(s)*Math.log(14000)),shares=Math.max(100000,Math.round(cap/price)),margin=.035+rand(s)*.25,quality=.25+rand(s)*.65,growth=clamp(.02+norm(s)*.14,-.15,.5),multiple=sector==='Technology'?24:sector==='Utilities'?13:17,profit=cap/(multiple*(.65+rand(s)*.9));let base=first[(i+(s.seed%first.length))%first.length], suffix=({Technology:['Systems','Labs','Networks','Digital','Semiconductor'],Finance:['Financial','Capital','Bank','Partners'],Energy:['Resources','Power','Energy'],Retail:['Brands','Markets','Stores'],Healthcare:['Medical','Health','Therapeutics'],Industrial:['Industries','Works','Manufacturing'],Logistics:['Freight','Logistics','Transport'],Utilities:['Utilities','Grid','Water']})[sector];let name=base+' '+suffix[Math.floor(i/8)%suffix.length],used=new Set(s.companies.map(c=>c.name));for(let k=1;used.has(name)&&k<12;k++)name=base+' '+suffix[(Math.floor(i/8)+k)%suffix.length];if(used.has(name))name=first[(i*5+17)%first.length]+' '+suffix[i%suffix.length];return {id:'c'+i,name,ticker:makeTicker(name,sector,new Set(s.companies.map(c=>c.ticker))),sector,price,prev:price,shares,revenue:profit/margin,profit,debt:cap*rand(s)*.22,cash:profit*(.4+rand(s)*1.8),growth,quality,vol:.009+rand(s)*.027,yield:rand(s)<.25?0:rand(s)*.045,history:[price],alive:true,founder:null,margin,multiple,beta:.65+rand(s)*.9,expectedProfit:profit,earnings:[],sentiment:0}}
function start(seed=Date.now()>>>0){let s={version:13,seed:seed>>>0,rng:seed>>>0,day:0,name:'You',mail:[],payroll:0,payday:14,payDays:0,satisfaction:45,lifestyleTier:0,lifestyleAssets:[], lifestylePlan:{food:0,leisure:0,travel:0,wellness:0}, lifestylePaid:0, supportDays:0, supportActive:false, experienceHistory:[], dealArchive:[], nextDealScan:0,propertyIndex:1,properties:[],expenseTotal:0,lifestyle:0,studentDebt:0,cash:0,savings:0,debt:0,knowledge:0,experience:0,reputation:0,education:'High school',study:null,job:null,applications:[],offers:[],holdings:{},businesses:[],privateDeals:[],privateHoldings:[],fund:null,companies:[],people:[],news:[],log:[],history:[0],wages:0,daysWorked:0,taxes:0,market:{rate:.035,unemployment:.045,growth:.025,inflation:.025,regime:'Expansion',next:180},sectorReturns:{},nextId:1};s.market.rate=.02+rand(s)*.04;s.market.regime=pick(s,['Expansion','Expansion','Recovery','Recession']);s.market.growth=s.market.regime==='Recession'?-.025:.025;s.market.unemployment=s.market.regime==='Recession'?.095:.045;
for(let i=0;i<96;i++)s.companies.push(makeCompany(s,i));for(let i=0;i<240;i++){let c=s.companies[i%96];s.people.push({id:i,name:FIRST[(i*7)%FIRST.length]+' '+SURNAMES[(i+Math.floor(i/FIRST.length)*5)%SURNAMES.length],age:25+Math.floor(rand(s)*45),company:c.id,shares:Math.floor(c.shares*(i<96?.015+rand(s)*.22:.001+rand(s)*.025)),cash:Math.round(c.price*c.shares*(.0001+rand(s)*.002)),reputation:30+Math.floor(rand(s)*65)})}s.marketRng=(seed^0x9e3779b9)>>>0;s.regions={};for(let name of ['Northport','Cedar Valley','Bay City','Westhaven','Fairhaven','Gold Coast'])s.regions[name]={priceIndex:.85+rand(s)*.35,rentIndex:.85+rand(s)*.3,growth:-.015+rand(s)*.065,vacancy:.035+rand(s)*.065,supply:.8+rand(s)*.4};s.marketHistory=[];s.sectorState={};for(let k of sectors)s.sectorState[k]={growth:.02,stress:0,momentum:0};for(let i=0;i<252;i++)marketDay(s,false);s.day=0;initWorld(s);s.news=[];s.log=['Day 1: You turned 18. Your financial journey begins.'];return s}

function worldRandom(s,fn){let old=s.rng;s.rng=s.worldRng??((s.seed^0x72ab199d)>>>0);try{return fn()}finally{s.worldRng=s.rng;s.rng=old}}
function initWorld(s){worldRandom(s,()=>{s.worldEvents=[];s.worldHistory=[];s.network={};s.dealNetwork=0;s.privateExits=[];s.regionalPopulation={};let regions=Object.keys(s.regions);let weights=regions.map(()=>.6+rand(s));let sum=weights.reduce((a,b)=>a+b,0);regions.forEach((r,i)=>{s.regionalPopulation[r]=weights[i]/sum;});for(let i=240;i<600;i++){let c=pick(s,s.companies);s.people.push({id:i,name:pick(s,names)+' '+pick(s,last)+' '+(i-239),age:18+Math.floor(rand(s)*45),company:c.id,shares:0,cash:Math.round(Math.exp(5+rand(s)*6)),reputation:Math.floor(rand(s)*20),ordinary:true});}for(let p of s.people){p.region=pick(s,regions);p.role=p.ordinary?pick(s,['Retail employee','Engineer','Accountant','Teacher','Sales representative','Technician','Analyst','Small business owner']):p.id<96?'Founder / executive':pick(s,['Investor','Executive','Entrepreneur','Asset manager']);p.skill=.25+rand(s)*.7;p.risk=.1+rand(s)*.8;p.education=pick(s,['Bachelor’s degree','MBA','High school','Master’s degree']);p.career=[{day:0,text:p.role+' in '+(s.companies.find(c=>c.id===p.company)?.name||'private markets')}];p.investments={};p.retired=false;p.annualIncome=p.ordinary?28000+Math.round(rand(s)*90000):Math.max(60000,Math.min(2e7,p.cash*.035));p.employed=true;p.monthlyNeeds=p.ordinary?1000+rand(s)*2400:Math.min(150000,p.annualIncome/24);p.initialRegion=p.region;p.connections=[];}for(let p of s.people){let candidates=s.people.filter(q=>q.id!==p.id&&q.region===p.region);p.connections=Array.from(new Set(Array.from({length:5},()=>pick(s,candidates)?.id))).filter(x=>x!=null);}for(let c of s.companies){c.leader=s.people.find(p=>p.company===c.id)?.id;c.founded=-365*(3+Math.floor(rand(s)*45));c.region=pick(s,regions);}s.privateUniverse=[];s.nextVentureId=1;for(let i=0;i<45;i++)s.privateUniverse.push(backgroundVenture(s)); });}
function worldEvent(s,text,person=null){s.worldEvents.unshift({day:s.day,text,person});s.worldEvents=s.worldEvents.slice(0,200);}
function npcWorth(s,p){return Math.max(0,p.cash+p.shares*(s.companies.find(c=>c.id===p.company)?.price||0)+holdingsValue(s,p.investments||{}));}
function backgroundVenture(s){let founder=pick(s,s.people.filter(p=>!p.deceased&&!p.retired)),sector=pick(s,sectors),serial=s.nextVentureId++,size=rand(s),costIndex=s.costIndex||1,ask=Math.round(Math.exp(Math.log(25000)+size*Math.log(100))*costIndex/1000)*1000,equity=.08+rand(s)*.18,value=ask/equity,annualRevenue=ask*(rand(s)<.22?0:.2+rand(s)*1.9);return {id:'pv'+serial,name:pick(s,first)+' '+pick(s,['Ventures','Labs','Works','Innovations','Studio','Solutions'])+' '+serial,founder:founder.name,founderId:founder.id,founderSkill:clamp(founder.skill+.1*norm(s),.2,.98),sector,region:founder.region,ask,equity,value,annualRevenue,operating:ask*(.4+rand(s)*1.4),grossMargin:.35+rand(s)*.45,cash:ask*(.3+rand(s)*1.8),growth:rand(s)*.7-.18,stage:0,day:s.day-Math.floor(rand(s)*365),history:[],status:'Operating',availableAfter:0};}
function privateWorldDay(s){let stress=clamp((s.market.rate-.035)*4+Math.max(0,-s.market.growth)*6+(s.market.regime==='Recession'?.18:0),0,.85);s.ventureClimate=clamp((s.ventureClimate??.7)*.82+(1-stress)*.18+norm(s)*.035,.12,1);for(let v of s.privateUniverse){if(v.status==='Invested'){let h=[...s.privateHoldings,...(s.fund?.privateHoldings||[])].find(b=>b.universeId===v.id);if(h){for(let k of ['cash','annualRevenue','operating','grossMargin','growth','stage','value','history'])v[k]=h[k];if(h.failed){v.status='Closed';v.closedDay=s.day;}}continue;}if(v.status!=='Operating')continue;let sector=s.sectorState[v.sector]||{growth:0};v.annualRevenue=Math.max(0,v.annualRevenue*Math.exp(clamp((v.growth+sector.growth+s.market.growth)/12+norm(s)*.08,-.3,.35))+(v.annualRevenue===0&&rand(s)<.12?v.ask*.06:0));v.operating*=Math.exp(clamp(s.market.inflation/12+norm(s)*.02,-.05,.08));v.cash+=(v.annualRevenue*v.grossMargin-v.operating)/12;v.value=Math.max(1000,v.cash+Math.max(v.annualRevenue*(1.8+v.founderSkill*2.5),Math.max(0,v.annualRevenue*v.grossMargin-v.operating)*10));if(v.cash<0){v.cash=0;v.value=0;v.status='Closed';v.closedDay=s.day;if(rand(s)<.2)worldEvent(s,v.name+' closed after exhausting its funding.',v.founderId);}else if(v.stage<5&&s.day>=(v.nextRaise??v.day+540)&&(v.cash<v.operating*.65||v.annualRevenue>v.operating)&&rand(s)<.12*(s.ventureClimate??.7)*v.founderSkill){let pre=v.value*(.65+rand(s)*.55),raise=pre*(.14+rand(s)*.18);v.cash+=raise;v.value=pre+raise;v.stage++;v.nextRaise=s.day+540+Math.floor(rand(s)*360);(v.roundHistory??=[]).push({day:s.day,stage:v.stage,pre,raise,post:v.value,kind:'Priced round'});if(rand(s)<.25)worldEvent(s,v.name+' completed a new private funding round.',v.founderId);}v.ask=Math.max(10000,Math.round(v.value*v.equity/1000)*1000);v.history.push({day:s.day,value:v.value,revenue:v.annualRevenue});v.history=v.history.slice(-24);let offer=s.privateDeals.find(d=>d.universeId===v.id);if(offer){if(v.status==='Closed'){s.privateDeals=s.privateDeals.filter(d=>d.id!==offer.id);s.dealArchive.unshift({...offer,status:'Withdrawn: business closed'});mail(s,'Private introduction withdrawn',v.name+' ceased operations before the round closed.');}else{for(let k of ['cash','annualRevenue','operating','grossMargin','growth','stage'])offer[k]=v[k];}}}for(let d of [...s.privateDeals]){let v=s.privateUniverse.find(x=>x.id===d.universeId);if(v?.status==='Closed'){s.privateDeals=s.privateDeals.filter(x=>x.id!==d.id);s.dealArchive.unshift({...d,status:'Withdrawn: company closed'});mail(s,'Private introduction withdrawn',d.name+' ceased operations.');}}let alive=s.privateUniverse.filter(v=>v.status==='Operating').length;for(let i=0;i<Math.min(4,Math.max(0,55-alive));i++){let v=backgroundVenture(s);s.privateUniverse.push(v);if(rand(s)<.25)worldEvent(s,v.founder+' founded '+v.name+' in '+v.region+'.',v.founderId);}s.privateUniverse=s.privateUniverse.filter(v=>v.status==='Operating'||s.day-(v.closedDay||v.day)<730).slice(-250);}
function worldDay(s){if(s.day%30!==0)return;worldRandom(s,()=>{privateWorldDay(s);for(let p of [...s.people]){if(p.deceased)continue;let c=s.companies.find(c=>c.id===p.company);if(p.ordinary&&!p.retired){if(p.employed&&rand(s)<.003+s.market.unemployment*.12){p.employed=false;p.career.unshift({day:s.day,text:'Lost employment'});}else if(!p.employed&&rand(s)<clamp(.32-s.market.unemployment*1.5,.05,.3)){p.employed=true;p.annualIncome*=.9+rand(s)*.25;p.career.unshift({day:s.day,text:'Accepted a new job'});}}p.cash=Math.max(0,p.cash+Math.max(0,p.annualIncome||0)/12*(p.retired?.25:p.employed===false?0:1)-(p.monthlyNeeds||0)*(s.costIndex||1));if(!p.retired&&p.age>=65&&rand(s)<.04+(p.age-65)*.008){p.retired=true;p.career.unshift({day:s.day,text:'Retired from active management'});worldEvent(s,p.name+' retired from active management.',p.id);if(c?.leader===p.id){let q=s.people.find(q=>q.id!==p.id&&!q.retired&&!q.deceased&&q.company===c.id&&!q.ordinary);if(q){c.leader=q.id;q.role='Chief executive';q.career.unshift({day:s.day,text:'Appointed chief executive of '+c.name});worldEvent(s,q.name+' appointed chief executive of '+c.name,q.id);}}}if(p.age>=78&&rand(s)<.003+(p.age-78)*.0015){p.deceased=true;p.retired=true;let heir={...p,id:Math.max(...s.people.map(x=>x.id))+1,name:pick(s,names)+' '+p.name.split(' ').slice(1).join(' ')+' II',age:30+Math.floor(rand(s)*25),cash:p.cash*.9,shares:p.shares,investments:{...p.investments},deceased:false,retired:false,role:p.ordinary?'Employee':'Investor',employed:true,reputation:p.ordinary?5:20,career:[{day:s.day,text:'Inherited family holdings'}],connections:[...p.connections]};p.cash=0;p.shares=0;p.investments={};s.people.push(heir);if(c?.leader===p.id){let q=s.people.find(q=>q.id!==p.id&&!q.deceased&&!q.retired&&q.company===c.id&&!q.ordinary);c.leader=q?.id??heir.id;}worldEvent(s,p.name+' died; family holdings passed to '+heir.name,p.id);continue;}if(rand(s)<.055&&p.cash>Math.max(10000,(p.monthlyNeeds||0)*6)){let target=pick(s,s.companies.filter(x=>x.alive&&x.id!==p.company));if(target){let amount=p.cash*(.05+rand(s)*.15),qty=Math.floor(amount/target.price);if(qty){p.cash-=qty*target.price;p.investments[target.id]=(p.investments[target.id]||0)+qty;if(rand(s)<.06)worldEvent(s,p.name+' diversified into '+target.name,p.id);}}}if(rand(s)<.025&&!p.retired){p.annualIncome*=1.02+rand(s)*.08;p.reputation=clamp(p.reputation+1,0,100);p.career.unshift({day:s.day,text:'Expanded professional responsibilities'});}p.career=p.career.slice(0,30);}if(s.day%90===0){for(let [name,r] of Object.entries(s.regions)){let shock=norm(s)*.007;r.localEmployment=clamp((r.localEmployment??s.market.unemployment)*.65+s.market.unemployment*.35+shock,.02,.25);if(rand(s)<.12){let boom=rand(s)<.55;r.growth=clamp(r.growth+(boom?.014:-.018),-.12,.18);r.vacancy=clamp(r.vacancy+(boom?-.008:.012),.015,.25);worldEvent(s,name+(boom?' experiences an investment and hiring boom.':' faces weaker demand and rising vacancies.'));}}}for(let p of s.people.filter(p=>!p.deceased)){let old=s.network[p.id]||0;if(old>0&&rand(s)<.15)s.network[p.id]=Math.max(0,old-1);}s.worldHistory.push({day:s.day,population:population(s),index:s.market.index||1000,inflation:s.market.inflation,unemployment:s.market.unemployment,gdp:s.realGDPIndex||1,listed:s.companies.filter(c=>c.alive).length});s.worldHistory=s.worldHistory.slice(-240);});}
function connectPerson(s,id){let p=s.people.find(p=>p.id===id&&!p.deceased);if(!p)return false;let old=s.network[id]||0;if(old>=100)return false;let common=s.job?.company===p.company? .18:0;let chance=clamp(.20+s.reputation/150+s.knowledge/400+old/300+common-(p.reputation/200),.04,.85);if(worldRandom(s,()=>rand(s))<chance){s.network[id]=Math.min(100,old+8);s.dealNetwork=Math.min(100,(s.dealNetwork||0)+2);mail(s,'Professional connection',p.name+' accepted your introduction.');}else mail(s,'Introduction declined',p.name+' was unavailable.');return true;}
function advance(s,n=1){
  const before=s.day;
  tick(s,'rest',n);
  return s.day-before;
}
function ventureRisk(s,b){let profit=b.annualRevenue*b.grossMargin-b.operating,runway=profit<0?Math.max(0,b.cash)/(-profit/12):60;let monthly=.002+(profit<0?.007:0)+(runway<4?.024:0)+(1-(b.quality??b.founderSkill))*.008;let chance=(b.listedForSale?.016:.003)+(b.stage>=3?.007:0)+(profit>0?.003:0);return {profit,runway,risk:1-Math.pow(1-monthly,12),liquidity:b.failed?0:1-Math.pow(1-chance,12)};}
function ventureFollow(s,b,a,amount){let r=b.follow;if(!r||r.expires<=s.day||!Number.isFinite(amount)||amount<0||amount>r.raise||amount>a.cash)return false; // committed contribution closes with the round
 a.cash-=amount;b.investment=(b.investment??b.ask)+amount;let oldValue=r.pre;b.equity=(b.equity*oldValue+amount)/(oldValue+r.raise);finishVentureRound(s,b,r,amount);return true;}
function ventureSell(s,b,a,fraction){if(b.failed||b.follow||!b.exit||b.exit.expires<=s.day||!Number.isFinite(fraction)||fraction<=0||fraction>1)return false;let buyer=b.exit.buyer&&s.companies.find(c=>c.id===b.exit.buyer),gross=b.exit.value*b.equity*fraction;if(b.exit.buyer&&(!buyer?.alive||buyer.cash<gross))return false;if(buyer){buyer.cash-=gross;(buyer.privateAssets??={})[b.universeId||b.id]=(buyer.privateAssets[b.universeId||b.id]||0)+b.equity*fraction;}let proceeds=gross*.95,basis=(b.investment??b.ask)*fraction;a.cash+=proceeds;s.privateExits.push({day:s.day,name:b.name,proceeds,basis,fund:a!==s});b.equity*=1-fraction;b.investment=(b.investment??b.ask)-basis;b.exit=null;b.listedForSale=false;if(b.equity<1e-10){a.privateHoldings.splice(a.privateHoldings.indexOf(b),1);if(b.universeId){let original=s.privateUniverse.find(v=>v.id===b.universeId),updated={...b,id:b.universeId,equity:.15,ask:Math.max(10000,Math.round(b.value*.15/1000)*1000),status:'Operating',availableAfter:s.day+365,offeredUntil:0,exit:null,follow:null};if(original)Object.assign(original,updated);else s.privateUniverse.push(updated);}}s.reputation+=proceeds>basis?2:0;mail(s,'Private shares sold',b.name+' · net proceeds '+Math.round(proceeds).toLocaleString());return true;}

function news(s,t){s.news.unshift({day:s.day,text:t});s.news=s.news.slice(0,40)}
function log(s,t){s.log.unshift('Day '+(s.day+1)+': '+t);s.log=s.log.slice(0,100)}
function marketDay(s,events=true){let previous=s.rng;s.rng=s.marketRng??s.rng;try{marketCore(s,events)}finally{s.marketRng=s.rng;s.rng=previous}}
function cashOut(s,c,offer){let a=[s,s.fund].filter(Boolean);for(const x of a){let q=x.holdings?.[c.id]||0;if(!q)continue;let gain=Math.max(0,(offer-(x.basis?.[c.id]||0))*q),tx=x===s?gain*.15:0;x.cash+=q*offer-tx;pFlow(x,-q*offer);if(x===s){s.taxes+=tx;book(s,'in','Takeover proceeds',q*offer-tx)}x.realizedPnl=(x.realizedPnl||0)+(offer-(x.basis?.[c.id]||0))*q;delete x.holdings[c.id];if(x.basis)delete x.basis[c.id];if(x===s)log(s,'Shares of '+c.ticker+' were bought out at $'+offer.toFixed(2))}for(const p of s.people){if(p.deceased)continue;let q=(p.company===c.id?p.shares:0)+(p.investments?.[c.id]||0);if(q){p.cash+=q*offer;if(p.company===c.id)p.shares=0;if(p.investments)delete p.investments[c.id]}}}
function corporateActions(s){for(const c of s.companies){if(!c.alive||c.id.startsWith('ipo'))continue;let distressed=c.profit<0&&c.debt>c.revenue*.3&&c.price<(c.history[0]||0)*.5||c.profit<0&&c.cash<=0&&c.debt>c.revenue*.5;if(rand(s)<(distressed?.045:.0003)){c.alive=false;let was=c.price;c.price=0;c.history.push(0);for(const x of [s,s.fund].filter(Boolean)){if(x.holdings?.[c.id]){delete x.holdings[c.id];if(x.basis)delete x.basis[c.id]}}news(s,c.name+' files for bankruptcy. Shareholders are wiped out.');continue}
 if(c.profit>0&&rand(s)<.0013){let prem=.22+rand(s)*.28,offer=c.price*(1+prem);cashOut(s,c,offer);c.alive=false;c.price=0;c.history.push(0);news(s,c.name+' agrees to be acquired at a '+Math.round(prem*100)+'% premium.')}}}
/* ---------- v0.22: market themes (multi-month stories that tilt sectors and the macro picture) ---------- */
const THEMES={
  techBoom:{name:'Technology boom',months:[16,28],weight:2,
    start:'A wave of excitement is lifting Technology. Money is flowing into software, chips and networks.',
    up:{Technology:{g:.011,m:.022}},macro:{growth:.0015},
    turn:'The Technology rally is cracking. Expectations ran ahead of earnings.',
    down:{Technology:{g:-.014,m:-.03}},crash:.006,end:'The Technology shakeout is over and valuations look saner.'},
  creditCrunch:{name:'Credit crunch',months:[10,20],weight:1.4,
    start:'Lenders are pulling back. Banks and financial firms are under strain.',
    up:{Finance:{g:-.012,m:-.025,st:.05}},macro:{growth:-.003},crash:.008,
    turn:'Central banks and regulators step in to restore lending.',
    down:{Finance:{g:.01,m:.02,st:-.05}},end:'Credit markets have normalized.'},
  energyShock:{name:'Energy price shock',months:[8,16],weight:1.4,
    start:'Oil and gas prices are surging after a supply disruption.',
    up:{Energy:{g:.012,m:.02},Industrial:{g:-.006,m:-.01,st:.02},Logistics:{g:-.008,m:-.012,st:.03},Retail:{g:-.005,m:-.008,st:.02}},macro:{infl:.0035,growth:-.001},
    turn:'Energy prices are easing as supply returns.',down:{Energy:{g:-.012,m:-.02},Logistics:{g:.007,m:.01}},end:'Energy markets have calmed down.'},
  pandemic:{name:'Health emergency',months:[6,12],weight:.8,
    start:'A fast-spreading illness is disrupting travel, shops and supply chains.',
    up:{Healthcare:{g:.012,m:.02},Retail:{g:-.012,m:-.02,st:.04},Logistics:{g:-.01,m:-.015,st:.04}},macro:{growth:-.004},crash:.012,
    turn:'Treatments and reopening plans are lifting spirits.',down:{Retail:{g:.012,m:.02},Logistics:{g:.01,m:.015},Healthcare:{g:-.004,m:-.008}},end:'Life is returning to normal.'},
  tradeWar:{name:'Trade war',months:[8,18],weight:1.1,
    start:'New tariffs are raising costs for makers, shippers and retailers.',
    up:{Industrial:{g:-.009,m:-.016,st:.03},Retail:{g:-.007,m:-.01,st:.02},Logistics:{g:-.009,m:-.014,st:.03}},macro:{infl:.0015,growth:-.002},
    turn:'A trade deal is announced and tariffs are scaled back.',down:{Industrial:{g:.008,m:.014},Retail:{g:.006,m:.01},Logistics:{g:.008,m:.012}},end:'Trade tensions have faded.'},
  productivity:{name:'Productivity boom',months:[14,26],weight:1.2,
    start:'New tools and cheaper inputs are lifting output across industry.',
    up:{Industrial:{g:.009,m:.015},Technology:{g:.006,m:.01},Utilities:{g:.003,m:.004}},macro:{growth:.002,infl:-.0015},
    turn:'Gains are spreading and growth is cooling back to normal.',down:{Industrial:{g:-.004,m:-.006}},end:'The boom has settled into a higher trend.'}
};
function themeMonth(s){
  let m=s.market;s.themeHistory??=[];
  let t=s.theme;
  if(!t){
    if(s.day<270||rand(s)>.016)return;
    let keys=Object.keys(THEMES),tot=keys.reduce((v,k)=>v+THEMES[k].weight,0),r=rand(s)*tot,key=keys[0];for(const k of keys){r-=THEMES[k].weight;if(r<=0){key=k;break}}
    let d=THEMES[key],len=d.months[0]+Math.floor(rand(s)*(d.months[1]-d.months[0]+1));
    s.theme=t={key,start:s.day,len,turned:false,ended:false};
    news(s,d.name+': '+d.start);mail(s,'Market theme · '+d.name,d.start+' Analysts expect it to last roughly '+Math.round(len/12*10)/10+' years. Watch the sectors it touches.');
    s.themeHistory.push({key,start:s.day});
  }
  let d=THEMES[t.key],age=Math.floor((s.day-t.start)/30),turn=Math.floor(t.len*.65);
  if(!t.turned&&age>=turn){t.turned=true;news(s,d.name+': '+d.turn);if(d.crash&&!(m.shockDays>0)){m.shockDays=9+Math.floor(rand(s)*8);m.shockSize=d.crash*.45+rand(s)*.002}}
  if(age>=t.len){news(s,d.name+': '+d.end);s.theme=null;let h=s.themeHistory.at(-1);if(h)h.end=s.day;return}
  let ph=t.turned?(d.down||{}):d.up;
  for(const [k,v] of Object.entries(ph)){let x=s.sectorState[k];if(!x)continue;x.growth=clamp(x.growth+(v.g||0),-.2,.24);x.momentum=clamp(x.momentum+(v.m||0),-.35,.35);x.stress=clamp(x.stress+(v.st||0),-.4,.9)}
  if(d.macro&&!t.turned){m.supplyShock=clamp((m.supplyShock||0)+(d.macro.infl||0),-.02,.065);m.growth=clamp(m.growth+(d.macro.growth||0)*(d.macro.growth<0?.5:1),-.09,.09)}
}
const STRESS=[
  {name:'Market falls 20%',f:c=>-.2*(c.beta||1)},
  {name:'Technology sell-off',f:c=>c.sector==='Technology'?-.32:-.07*(c.beta||1)},
  {name:'Rates rise 2 points',f:c=>c.sector==='Finance'?.02:-.045*Math.min(2,(c.multiple||18)/18)},
  {name:'Credit crunch',f:c=>c.sector==='Finance'?-.35:-.12*(c.beta||1)},
  {name:'Energy price spike',f:c=>c.sector==='Energy'?.2:['Logistics','Retail','Industrial'].includes(c.sector)?-.15:-.03},
  {name:'Recession',f:c=>-.15*(c.beta||1)-(c.profit<0?.08:0)}
];
function stressTest(s,key){
  let a=key==='fund'?s.fund:s;if(!a)return [];
  let rows=Object.entries(a.holdings||{}).filter(([,q])=>q>0).map(([id,q])=>{let c=s.companies.find(x=>x.id===id);return c&&c.alive?{c,v:q*c.price}:null}).filter(Boolean);
  let idx=(a.index?.units||0)*indexPrice(s),live=s.companies.filter(c=>c.alive),cap=live.reduce((v,c)=>v+c.price*c.shares,0)||1,total=rows.reduce((v,r)=>v+r.v,0)+idx;
  return STRESS.map(sc=>{let p=rows.reduce((v,r)=>v+r.v*sc.f(r.c),0)+idx*live.reduce((v,c)=>v+sc.f(c)*c.price*c.shares,0)/cap;return {name:sc.name,pnl:p,pct:total>0?p/total:0,total}});
}
function marketCore(s,events){let m=s.market, weekday=s.day%7<5;
if(events&&s.day%30===0&&s.day>90)corporateActions(s);
if(events&&s.day>=m.next){let transitions={Expansion:['Expansion','Expansion','Speculative boom','Inflation crisis','Recession'],Recovery:['Expansion','Expansion','Expansion','Stagnation','Recession'],Recession:['Recovery','Recovery','Recovery','Stagnation'],'Inflation crisis':['Stagnation','Recession','Recovery','Recovery'],'Speculative boom':['Expansion','Expansion','Recession','Inflation crisis'],Stagnation:['Recovery','Expansion','Expansion','Recession']};m.regime=pick(s,transitions[m.regime]||['Expansion','Recession']);{let span=({Recession:[90,240],Recovery:[180,360],Expansion:[420,900],Stagnation:[180,420],'Inflation crisis':[150,360],'Speculative boom':[120,300]})[m.regime]||[150,500];m.next=s.day+span[0]+Math.floor(rand(s)*(span[1]-span[0]));}m.targetGrowth=({Expansion:.019,Recovery:.034,Recession:-.035,'Inflation crisis':-.006,'Speculative boom':.05,Stagnation:.003})[m.regime];news(s,'Economic cycle shifts toward '+m.regime.toLowerCase()+'.')}
if(events&&s.day%30===0){themeMonth(s);// Lagged real borrowing costs cool demand; persistent supply shocks push prices upward.
m.policyLag=(m.policyLag??m.rate)*.88+m.rate*.12;m.supplyShock=clamp((m.supplyShock||0)*.86+(m.regime==='Inflation crisis'?.009:0)+norm(s)*.003,-.02,.065);
let realRate=m.policyLag-m.inflation,monetaryDrag=clamp((realRate-.012)*.55,-.025,.045);
m.growth=clamp(m.growth*.78+((m.targetGrowth??m.growth)-monetaryDrag)*.22+norm(s)*.005,-.09,.09);
let pricePressure=.021+m.supplyShock+(m.growth-.022)*.38-(m.unemployment-.05)*.22-(realRate-.012)*.18;
m.inflation=clamp(m.inflation*.86+pricePressure*.14+norm(s)*.0025,-.025,.15);
let policyTarget=clamp(.015+m.inflation+1.1*(m.inflation-.02)+.35*(m.growth-.022),.002,.16);
m.rate=clamp(m.rate+clamp((policyTarget-m.rate)*.18,-.004,.004)+norm(s)*.0006,.002,.16);m.unemployment=clamp(m.unemployment*.85+clamp(.055-m.growth*1.1,.025,.22)*.15,.02,.25);for(let k of sectors){let x=s.sectorState[k];x.growth=clamp(x.growth*.8+(m.growth+.012)*.2+norm(s)*.018,-.18,.22);x.stress=clamp(x.stress*.85+norm(s)*.08+(m.growth<0?.08:0),-.4,.8);x.momentum=clamp(x.momentum*.8+norm(s)*.05,-.3,.3);}if(rand(s)<.16){let k=pick(s,sectors),x=s.sectorState[k],up=rand(s)<.53;x.growth+=up?.08:-.07;x.momentum+=up?.18:-.14;news(s,k+' sector '+(up?'receives a new demand tailwind.':'faces a demand slowdown.'));}s.marketHistory.push({day:s.day,rate:m.rate,inflation:m.inflation,growth:m.growth,unemployment:m.unemployment,index:m.index||1000});s.marketHistory=s.marketHistory.slice(-120);}
if(events&&!weekday)return;
if(events&&s.day%30===0&&!(m.shockDays>0)&&rand(s)<.007){m.shockDays=8+Math.floor(rand(s)*10);m.shockSize=.006+rand(s)*.009;news(s,'Markets tumble as credit conditions tighten and buyers disappear.')}let shocked=m.shockDays>0?m.shockSize:0;if(m.shockDays>0)m.shockDays--;let common=norm(s)*(m.regime==='Recession'?.012:.007)+(m.growth+.026)/252-shocked,sector={};for(let k of sectors)sector[k]=norm(s)*.004+(s.sectorState[k]?.momentum||0)/252;
let weighted=0,weight=0;for(let c of s.companies){if(!c.alive)continue;c.prev=c.price;let x=s.sectorState[c.sector]||{growth:0,stress:0,momentum:0};c.cash??=Math.max(0,c.profit);c.multiple??=18;c.beta??=1;c.margin??=c.profit/Math.max(1,c.revenue);c.expectedProfit??=c.profit;c.earnings??=[];c.sentiment??=0;
let linked=c.id.startsWith('ipo'), shock=0;if(events&&s.day%91===0){let expected=c.expectedProfit;if(!linked){let salesGrowth=clamp(c.growth*.55+m.growth*.7+x.growth*.65+norm(s)*.12,-.7,.85);c.revenue*=Math.exp((salesGrowth+m.inflation)/4);c.margin0??=c.margin;c.margin=clamp(c.margin+(c.margin0-c.margin)*.12+norm(s)*.015-Math.max(0,m.inflation-.025)*.08-x.stress*.009-(m.rate-.035)*.07,-.22,.38);c.profit=c.revenue*c.margin-c.debt*m.rate;c.cash+=c.profit/4;if(c.cash<0){let need=-c.cash,room=Math.max(0,c.revenue*.8-c.debt);if(need>room){c.alive=false;c.price=0;c.cash=0;c.history.push(0);news(s,c.name+' defaults after exhausting its borrowing capacity.');continue;}c.debt+=need;c.cash=0;}else if(c.debt>0&&c.profit>0){let repay=Math.min(c.debt,c.cash*.04);c.debt-=repay;c.cash-=repay;}if(c.profit<0&&c.debt>c.revenue*.75&&rand(s)<.2){c.alive=false;c.price=0;c.history.push(0);news(s,c.name+' files for bankruptcy.');continue;}}
let surprise=clamp((c.profit-expected)/Math.max(Math.abs(expected),c.revenue*.035,1),-1.5,1.5);shock=clamp(surprise*.12,-.23,.23);c.expectedProfit=c.profit*(1+clamp(c.growth+x.growth,-.4,.6)/4);c.earnings.push({day:s.day,revenue:c.revenue,profit:c.profit,surprise});c.earnings=c.earnings.slice(-16);if(Math.abs(surprise)>.15)news(s,c.name+(surprise>0?' beats':' misses')+' earnings expectations.');}
if(events&&rand(s)<.0009){let event=norm(s)*.095;shock+=event;c.growth=clamp(c.growth+event*.2,-.35,.55);news(s,c.name+(event>0?' announces an encouraging development.':' reports an unexpected setback.'));}
c.sentiment=clamp(c.sentiment*.985+norm(s)*.006+shock*.18,-.4,.4);let multiple=c.multiple*Math.exp(clamp((c.growth+x.growth)*1.8-(m.rate-.035)*5+c.sentiment+(m.regime==='Speculative boom'?.30:0),-1,1.25));let fair=Math.max(c.revenue*.07,Math.max(0,c.profit)*multiple+Math.max(0,c.cash)-c.debt*.5)/Math.max(1,c.shares);let pull=clamp(Math.log(Math.max(.001,fair)/Math.max(.01,c.price))*.0002,-.0002,.0002);let r=common*c.beta+sector[c.sector]+(c.growth*.07)/252+pull+norm(s)*c.vol-.25*c.vol*c.vol+shock;c.price=Math.max(.01,c.price*Math.exp(clamp(r,-.5,.5)));let oldcap=c.prev*c.shares;weighted+=(c.price/c.prev-1)*oldcap;weight+=oldcap;
if(events&&s.day%91===0&&c.yield>0&&c.profit>0){let b=linked?s.businesses.find(b=>b.publicId===c.id):null;let total=Math.min(c.price*c.yield*c.shares/4,c.profit/4,(b?b.cash:c.cash)*.25),dividend=Math.max(0,total/c.shares);if(b){b.cash-=total;b.cashFlow.financing-=total;}else c.cash-=total;{let dv=(s.holdings[c.id]||0)*dividend,dt=dv*.15;s.cash+=dv-dt;s.taxes+=dt;book(s,'in','Dividends',dv-dt);}if(s.fund)s.fund.cash+=(s.fund.holdings[c.id]||0)*dividend;for(let p of s.people)if(!p.deceased)p.cash+=((p.company===c.id?p.shares:0)+(p.investments?.[c.id]||0))*dividend;c.price=Math.max(.01,c.price-dividend);}
c.history.push(c.price);if(c.history.length>260)c.history.shift();}
m.index=(m.index||1000)*Math.max(.7,1+(weight?weighted/weight:0));if(events&&s.day%91===0&&s.companies.filter(c=>c.alive).length<110&&rand(s)<.8){let c=makeCompany(s,s.companies.length);c.name+=' Holdings';s.companies.push(c);news(s,c.name+' debuts on the stock exchange.');}}
function analyst(s,c){let x=s.sectorState[c.sector]||{growth:0};let base=Math.max(.01,(Math.max(c.revenue*.1,c.profit*(c.multiple||18)*Math.exp(clamp(c.growth*1.6-(s.market.rate-.035)*4,-.8,.8)))+(c.cash||0)-c.debt*.5)/c.shares),growth=clamp(c.growth+x.growth,-.5,.8),mid=base*(1+growth*.5),spread=.16+c.vol*5;return {bear:Math.max(.01,mid*(1-spread)),base:mid,bull:mid*(1+spread),upside:mid/c.price-1};}

const holdingsValue=(s,h)=>Object.entries(h).reduce((v,[id,q])=>v+q*(s.companies.find(c=>c.id===id)?.price||0),0);
const businessValue=b=>b.failed||b.sold?0:Math.max(0,b.cash+(b.receivablesTotal||0)*.9-(b.loan||0)-(b.arrears||0)+Math.max((b.assets||0)*.55,Math.max(0,b.normalProfit||0)*(b.multiple||5))); 
const active=s=>s.businesses.find(b=>b.ceo&&!b.failed&&!b.sold);
const lifestylePrices={food:[0,8,30,100,350],leisure:[0,6,25,80,250],travel:[0,5,20,100,400],wellness:[0,4,15,50,150]};
const satisfactionTarget=(s,plan=s.lifestylePlan||{})=>40+Object.values(plan).reduce((v,x)=>v+Math.sqrt(x)*6,0)+(s.properties.some(p=>p.primary)?8:s.lease?4:0)+Math.min(12,(s.lifestyleAssets||[]).length*2)-Math.min(10,s.debt/10000)+(s.experienceBoost||0);
const lifestyleCost=s=>Object.entries(lifestylePrices).reduce((v,[k,a])=>v+a[s.lifestylePlan?.[k]||0],0)*(s.costIndex||1);
const ageYears=s=>(s.startAge||18)+Math.floor(s.day/365.2425);
const INSURANCE={
  health:{label:'Health insurance',desc:'Pay a monthly premium; medical bills then cost you about a fifth.',daily:s=>230*(s.costIndex||1)*12/365},
  home:{label:'Home or renters insurance',desc:'Covers storm damage and similar losses for a small yearly premium. Without it you pay repairs in full.',daily:s=>{let h=s.properties.find(p=>p.primary);return h?Math.max(300,h.value*.0045)/365:190*(s.costIndex||1)/365}}
};
function setInsurance(s,key,on){if(!INSURANCE[key])return {ok:false,text:'Unknown policy.'};s.insurance??={};if(!!s.insurance[key]===!!on)return {ok:true,text:'No change.'};s.insurance[key]=!!on;log(s,(on?'Bought ':'Cancelled ')+INSURANCE[key].label.toLowerCase());return {ok:true,text:(on?'You are now covered: ':'Cancelled: ')+INSURANCE[key].label+'. '+(on?'Premium '+fmt(INSURANCE[key].daily(s)*365)+' a year.':'You are exposed to the full cost of claims.')}}
const expenses=s=>{let home=s.properties.some(p=>p.primary),independent=home||!!s.lease,inflation=s.costIndex||1,working=!!(s.job||active(s)),age=ageYears(s),grown=!independent&&age>=22&&!s.study&&working,late=grown&&age>=26;return {Food:(independent?16:grown?12:working?3:0)*inflation,Housing:(home?(s.insurance?.home?INSURANCE.home.daily(s):0):s.lease?s.lease.rent*12/365+(s.insurance?.home?INSURANCE.home.daily(s):0):late?70*inflation:grown?45*inflation:0),Transportation:(independent?10:s.job||active(s)?6:0)*inflation,Utilities:(independent?6:grown?3:0)*inflation,Healthcare:(independent?8:grown?5:0)*inflation+(s.insurance?.health?INSURANCE.health.daily(s):0),Lifestyle:lifestyleCost(s)+(s.lifestyleAssets||[]).reduce((a,x)=>a+x.upkeep*inflation,0)};};
function takeCash(s,amount,allowSavings=true){let paid=Math.min(s.cash,amount);s.cash-=paid;if(allowSavings&&paid<amount){let v=Math.min(s.savings,amount-paid);s.savings-=v;paid+=v;}return paid;}
// Bridge one pay period for basic rentals. If earnings still cannot cover
// essentials at payday, fall back to supported housing.
function bridgeBasicLease(s){
  if(s.lease.tier!==0||!s.job)return false;
  s.lease.supportThrough??=s.payday;
  return s.day<s.lease.supportThrough;
}
function settleLiving(s){let essential=Object.entries(expenses(s)).filter(([k])=>k!=='Lifestyle').reduce((v,[k,x])=>v+x,0);let paid=takeCash(s,essential),short=essential-paid;s.expenseTotal+=paid;{let hx=expenses(s).Housing||0,hs=essential>0?Math.min(1,hx/essential):0;book(s,'out','Housing',paid*hs);book(s,'out','Living costs',paid*(1-hs));}
if(short>1e-7){s.supportDays=(s.supportDays||0)+1;if(!s.supportActive){mail(s,'Living expenses · safety net','Cash and savings could not cover essentials. Family/community support covers the shortfall without adding debt. Discretionary spending is suspended.');s.supportActive=true;}if(s.lease&&!bridgeBasicLease(s)){s.lease=null;s.housing='family';mail(s,'Housing adjustment','Your rental was surrendered because you could not afford essentials. You moved to supported housing. No new personal debt was created.');}}else {s.supportActive=false;if(s.lease&&s.day>=s.lease.supportThrough)delete s.lease.supportThrough;}
// Rental operating costs and mortgages are contractual obligations, not ordinary living expenses. Sell insolvent properties instead of silently creating personal loans.
for(let p of [...s.properties]){let oldLoan=p.loan,cost=rentalDay(s,p),pPaid=takeCash(s,cost);s.expenseTotal+=pPaid;book(s,'out',p.primary?'Home ownership':'Property costs',pPaid);let missed=Math.max(0,cost-pPaid);if(missed>.01){let restore=Math.min(oldLoan-p.loan,missed);p.loan+=restore;p.principalTotal-=restore;p.missedCosts=(p.missedCosts||0)+missed-restore;p.distressDays=(p.distressDays||0)+1;if(p.distressDays===1)mail(s,'Property payment warning',p.name+' could not cover its carrying costs. You have a 60-day hardship period to restore cash flow or sell.');}else{let recovery=takeCash(s,p.missedCosts||0);book(s,'out',p.primary?'Home ownership':'Property costs',recovery);p.missedCosts=Math.max(0,(p.missedCosts||0)-recovery);s.expenseTotal+=recovery;if(p.missedCosts<.01)p.distressDays=0;}if((p.distressDays||0)>=60){let proceeds=Math.max(0,p.value*.90-p.loan-(p.missedCosts||0));s.cash+=proceeds;s.properties.splice(s.properties.indexOf(p),1);mail(s,'Property forced sale',p.name+' was sold after prolonged financial distress. Remaining equity: $'+Math.round(proceeds).toLocaleString()+'. No new personal loan is created.');if(p.primary)s.housing='family';}}
let upkeep=(s.lifestyleAssets||[]).reduce((v,x)=>v+x.upkeep*(s.costIndex||1),0),upPaid=0;if(!s.supportActive){upPaid=takeCash(s,upkeep,false);s.expenseTotal+=upPaid;book(s,'out','Lifestyle',upPaid);}if(upkeep>upPaid+.01&&s.lifestyleAssets.length){let x=s.lifestyleAssets.pop();s.cash+=x.cost*.5;mail(s,'Lifestyle asset sold',x.name+' sold because upkeep was unaffordable.');}
let desired=lifestyleCost(s),discretionary=s.supportActive?0:takeCash(s,desired,false);book(s,'out','Lifestyle',discretionary);s.expenseTotal+=discretionary;s.lifestylePaid=(s.lifestylePaid||0)+discretionary;s.lastLifestylePaid=discretionary;let fraction=desired?discretionary/desired:0;let target=40+Object.values(s.lifestylePlan||{}).reduce((v,x)=>v+Math.sqrt(x)*6,0)*fraction+(s.properties.some(p=>p.primary)?8:s.lease?4:0)+Math.min(12,s.lifestyleAssets.length*2)-(s.supportActive?15:0)-Math.min(10,s.debt/10000);s.experienceBoost=(s.experienceBoost||0)*.985;target+=s.experienceBoost;s.satisfaction=clamp((s.satisfaction||45)+(target-(s.satisfaction||45))*.025,0,100);}
const mail=(s,title,text,dealId=null,person=null)=>{let routine=title==='Pay statement';s.mail.unshift({id:s.nextId++,day:s.day,title,text,dealId,person,read:routine,routine});while(s.mail.length>150){let i=s.mail.map(m=>m.routine&&m.read).lastIndexOf(true);if(i<0)i=s.mail.map(m=>m.read).lastIndexOf(true);if(i<0)i=s.mail.length-1;s.mail.splice(i,1)}};
const models={Finance:{label:'Professional services',sales:320000,capacity:1.15,elasticity:1.2,churn:.006,term:90,collection:14,credit:.55,cost:.18,unit:6000},Retail:{label:'Retail / consumer transactions',sales:450000,capacity:1.4,elasticity:2.5,churn:.022,term:28,collection:2,credit:.04,cost:.62,unit:400},Technology:{label:'Subscription software',sales:540000,capacity:2.15,elasticity:1.45,churn:.004,term:180,collection:30,credit:.6,cost:.17,unit:2400},Industrial:{label:'Manufacturing contracts',sales:680000,capacity:1.65,elasticity:1.6,churn:.005,term:180,collection:45,credit:.65,cost:.5,unit:25000},Logistics:{label:'Logistics services',sales:440000,capacity:1.35,elasticity:1.7,churn:.009,term:90,collection:21,credit:.5,cost:.46,unit:9000},Healthcare:{label:'Healthcare services',sales:360000,capacity:1.1,elasticity:.9,churn:.005,term:90,collection:30,credit:.5,cost:.33,unit:4500}};
function businessModel(b){return models[b.sector]||models.Industrial}
function setupBusiness(s,b){if(b.initialized)return;b.initialized=true;let model=businessModel(b);b.productivity=(65000+rand(s)*55000)*(s.costIndex||1);b.wage=(30000+rand(s)*18000)*(s.costIndex||1);b.quality=.65+rand(s)*.55;b.competition=.7+rand(s)*.6;b.marketSize=Math.max(2e6,b.demand*(100+rand(s)*200));b.multiple=3+rand(s)*4;b.normalProfit=0;b.demand=Math.max(10000,b.demand*(.65+rand(s)*.65));b.sector=b.sector||'Retail';b.staff={operations:0,sales:0,product:0};b.pipeline=0;b.cashFlow={operating:0,financing:0,investing:0};b.loan=0;b.months=[];b.competitors=s.companies.filter(c=>c.sector===b.sector&&c.alive).slice(0,4).map(c=>({id:c.id,pressure:.8+rand(s)*.4,price:.85+rand(s)*.3,quality:.65+rand(s)*.6,share:.08+rand(s)*.12,strategy:'Balanced'}));b.reputation=.5+rand(s)*.3;b.lastEvent='Opened for business. Build a customer base before committing to major fixed costs.';b.costRatio=clamp(model.cost*(.85+rand(s)*.3),.08,.8);b.brand=.2+rand(s)*.35;b.salesEfficiency=.7+rand(s)*.6;b.seasonPhase=rand(s)*Math.PI*2;b.receivables=[];b.receivablesTotal=0;b.cohorts=[{id:s.nextId++,value:b.demand,expires:s.day+model.term,source:'Founding customers'}];b.leads=[];b.contractStats={won:0,lost:0,renewed:0};b.historyCash=[];b.wagePolicy=1;b.creditPolicy='Standard';b.supplier='Balanced';b.retainedEarnings=0;b.taxLoss=0;b.researchProjects=[];b.marketEntries=[];b.priceIndex=1;b.annualProfit=0;b.annualRevenue=0;b.efficiency=1;b.lastDrivers={};b.startCash=b.cash;b.baseCPI=s.costIndex||1;b.arrears=0;b.distressDays=0;b.lastInflationYear=0;}
const departmentWages={operations:1,sales:1.15,product:1.35};
function staffPayroll(b,staff=b.staff){
  return Object.entries(departmentWages).reduce((sum,[dept,multiplier])=>sum+staff[dept]*multiplier,0)*b.wage*(b.wagePolicy||1);
}
function staffPlan(b,targets){
  if(!b?.ceo||b.failed||b.sold||!b.staff)return null;
  const staff={};
  let headcount=0,hires=0,cuts=0;
  for(const dept of Object.keys(departmentWages)){
    const target=targets[dept];
    if(!Number.isSafeInteger(target)||target<0)return null;
    staff[dept]=target;
    headcount+=target;
    const change=target-b.staff[dept];
    hires+=Math.max(0,change);
    cuts+=Math.max(0,-change);
  }
  const cost=hires*3000+cuts*1000;
  if(!Number.isSafeInteger(headcount+1)||!Number.isSafeInteger(cost))return null;
  return {staff,headcount,hires,cuts,cost,payroll:staffPayroll(b,staff),capacity:capacity({...b,staff})};
}
function commitStaffPlan(b,targets){
  const plan=staffPlan(b,targets);
  if(!plan||plan.cost<=0)return false;
  if(plan.cost>b.cash){
    // Hiring needs cash up front. Pure reductions remain possible in a cash
    // crunch: unpaid severance becomes an overdue operating obligation.
    if(plan.hires>0)return false;
    const paid=Math.max(0,b.cash);
    b.cash-=paid;
    b.cashFlow.operating-=paid;
    b.overdueOperating=(b.overdueOperating||0)+plan.cost-paid;
    b.arrears=(b.overdueOperating||0)+(b.overduePrincipal||0);
    b.staff=plan.staff;
    b.employees=plan.headcount+1;
    return true;
  }
  b.cash-=plan.cost;
  b.cashFlow.operating-=plan.cost;
  b.staff=plan.staff;
  b.employees=plan.headcount+1;
  return true;
}
function capacity(b){let model=businessModel(b),staff=b.staff||{},labor=((b.ceo?1:.8)+(staff.operations||0)*(1+.4*((b.wagePolicy||1)-1)))*b.productivity;let management=1/(1+Math.max(0,(staff.operations||0)+(staff.sales||0)+(staff.product||0)-25)/350);return Math.max(1,labor*model.capacity*(b.efficiency||1)*management*(1+Math.log1p(b.infrastructure||0)*.25))}
function businessDiagnostics(b){let cap=capacity(b),demand=b.demand||0,share=demand/Math.max(1,b.marketSize),p=b.priceIndex||1,recent=(b.dailyResults||[]).slice(-30),burn=recent.length?-(recent.reduce((v,r)=>v+r.operating,0)/recent.length)+(b.loanPayment||0):-(b.annualProfit||0)/365,days=burn>0?b.cash/burn:Infinity;let limit=(b.arrears||0)>0||days<60?'Cash runway':demand>cap*1.07?'Operations capacity':share>.75?'Market saturation':demand<cap*.8?'Customer acquisition':'Balanced';return {cap,demand,share,utilization:Math.min(1,demand/cap),limit,potential:Math.max(0,demand-cap)*p,days}}
function expandBusiness(s,b){if(!b.ceo||b.failed||b.sold)return false;let cost=Math.max(10000,b.marketSize*.015);if(b.cash<cost||b.marketEntries?.some(x=>x.due>s.day))return false;b.cash-=cost;b.cashFlow.investing-=cost;b.assets=(b.assets||0)+cost*.25;b.marketEntries??=[];b.marketEntries.push({due:s.day+30+Math.floor(rand(s)*61),size:b.marketSize*(.45+rand(s)*.65),cost});b.lastEvent='New market entry underway. Launch takes 30–90 days.';mail(s,b.name+' · Expansion approved',b.lastEvent);return true}
function investCapacity(s,b,amount){if(!b.ceo||b.failed||b.sold||!Number.isFinite(amount)||amount<=0||amount>b.cash)return false;b.cash-=amount;b.cashFlow.investing-=amount;b.assets=(b.assets||0)+amount*.85;b.infrastructure=(b.infrastructure||0)+amount/Math.max(10000,capacity(b)*.18);b.lastEvent='Invested in delivery infrastructure.';return true}
function finance(s,b){let rate=b.loanRate||s.market.rate+.06,interest=(b.loan||0)*rate/365,principal=Math.min(b.loan||0,b.loanPayment||0);return {interest,principal}}
function syncDemand(b){b.cohorts=b.cohorts.filter(c=>c.value>1);b.demand=b.cohorts.reduce((a,c)=>a+c.value,0);b.pipeline=b.leads.reduce((a,c)=>a+c.value,0);}
function businessDay(s,b){if(b.failed||b.sold)return;setupBusiness(s,b);let model=businessModel(b),staff=b.staff,infl=(s.costIndex||1)/(b.baseCPI||1),price=b.priceIndex||1,strategy=b.direction||'Balanced',cap=capacity(b),x=s.sectorState[b.sector]||{growth:0,stress:0,momentum:0};
// Liquidity protection pauses discretionary costs. Staffing remains a management decision.
if(b.arrears>0||b.cash<Math.max(0,(staffPayroll(b)+(b.overhead+Math.max(0,b.employees-1)*1800)*infl)/365*7)){
 if(!b.liquidityWarning){b.liquidityWarning=true;mail(s,b.name+' · Liquidity warning','Cash is tight. Discretionary spending will be paused; raise capital or reduce costs.');}
}else b.liquidityWarning=false;
cap=capacity(b);
// Expansion is a project, not an immediate revenue multiplier.
for(let entry of b.marketEntries||[])if(!entry.done&&entry.due<=s.day){entry.done=true;b.marketSize+=entry.size;b.expansionLevel=(b.expansionLevel||0)+1;mail(s,b.name+' · Market launched','Addressable market increased by $'+Math.round(entry.size).toLocaleString()+'. Sales still need to be won.');}
let seasonal=1+.13*Math.sin(s.day/365*2*Math.PI+b.seasonPhase);let coverage=clamp(cap/Math.max(1,b.demand),0,1),rivals=b.competitors.filter(r=>s.companies.find(c=>c.id===r.id)?.alive),rivalPrice=rivals.reduce((v,r)=>v+r.price,0)/Math.max(1,rivals.length)||1,rivalQuality=rivals.reduce((v,r)=>v+r.quality,0)/Math.max(1,rivals.length)||1;
let pressure=clamp((b.competition||1)*(price/rivalPrice)**model.elasticity*(rivalQuality/Math.max(.4,b.quality))**.8,.35,4),headroom=clamp(1-b.demand/Math.max(1,b.marketSize),.002,1);let dailyMarketing=b.liquidityWarning?0:(b.marketing||0)/365,dailyResearch=b.liquidityWarning?0:(b.research||0)/365;
b.marketingMomentum??=0;b.marketingMomentum+=(dailyMarketing-b.marketingMomentum)*.045;let marketingLead=b.marketingMomentum*(model.label.includes('software')?7:4)*b.salesEfficiency/(1+b.marketingMomentum/Math.max(30,b.marketSize/365*.09));let outreach=(b.ceo?130:70)+staff.sales*model.sales/365;let generated=(outreach+marketingLead)*seasonal*(.6+rand(s)*.8)*Math.sqrt(headroom)*(strategy==='Growth'?1.2:strategy==='Efficiency'?.85:1)/Math.sqrt(pressure)*clamp(1+x.growth*2+s.market.growth*2,.55,1.5);b.pendingLeads=(b.pendingLeads||0)+generated;
if(s.day%7===0){let manual=b.manualLeads||0;b.manualLeads=0;let amount=b.pendingLeads+manual;b.pendingLeads=0;if(amount>0)b.leads.push({value:amount,due:s.day+7+Math.floor(rand(s)*21)});let conv=clamp((.19-(b.arrears>0?.07:0)+.10*b.quality+.05*b.brand+.04*b.reputation+(b.creditPolicy==='Flexible'?.035:b.creditPolicy==='Upfront'?-.035:0))/pressure,.025,.65);let won=0,lost=0,renewed=0;let ready=b.leads.filter(l=>l.due<=s.day);for(let l of ready){let v=l.value*conv*(.65+rand(s)*.7);v=Math.min(v,Math.max(0,b.marketSize-b.demand-won));if(v>1){won+=v;b.cohorts.push({id:s.nextId++,value:v,expires:s.day+model.term+Math.floor(rand(s)*Math.max(7,model.term*.3)),source:'New sales'});}}b.leads=b.leads.filter(l=>l.due>s.day);
let retention=clamp(.92-(b.arrears>0?.12:0)+(b.quality-1)*.065+(b.brand-.5)*.035-(pressure-1)*.12-(1-coverage)*.16-(model.churn*2),.42,.995);for(let c of b.cohorts){if(c.expires<=s.day){let kept=c.value*clamp(retention+norm(s)*.06,.15,.999);lost+=c.value-kept;renewed+=kept;c.value=kept;c.expires=s.day+model.term+Math.floor(rand(s)*Math.max(7,model.term*.3));}else{let reduction=c.value*clamp(model.churn*(.4+(1-coverage)*2)*pressure,0,.15);c.value-=reduction;lost+=reduction;}}b.contractStats.won+=won;b.contractStats.lost+=lost;b.contractStats.renewed+=renewed;syncDemand(b);b.lastDrivers={...b.lastDrivers,won,lost,renewed,conversion:conv,retention};let rdIntensity=(staff.product*20000+dailyResearch*365)/Math.max(25000,(b.annualRevenue||0));b.quality=clamp(b.quality+Math.log1p(rdIntensity)*.023-.0016,.4,2);b.efficiency=clamp(b.efficiency+Math.log1p(rdIntensity)*.009-.0003,.8,2.2);b.brand=clamp(b.brand+Math.log1p(dailyMarketing/50)*.004-.001,.08,1.5);b.reputation=clamp(b.reputation+(coverage>.97?.002:-.007),.15,1.3);}
// Revenue is recognized at delivery; credit customers pay later.
b.nominalFactor=infl;let annualSales=Math.max(0,Math.min(cap,b.demand*seasonal*clamp(1+norm(s)*.045,.85,1.15))*price*infl);let revenue=annualSales/365;let supplier=b.supplier||'Balanced',supplierFactor=supplier==='Economy'?.91:supplier==='Premium'?1.12:1;let variable=revenue/Math.max(.05,price)*clamp(b.costRatio*supplierFactor*(1+Math.max(0,x.stress)*.13),.05,.88);let payroll=staffPayroll(b)/365;let overhead=(b.overhead+Math.max(0,b.employees-1)*1800)*infl/365,salary=(b.ceo?b.salary||0:Math.max(25000,Math.min(annualSales*.035,450000)))/365;let f=finance(s,b),dep=Math.min(b.assets||0,(b.assets||0)*.12/365);if(b.ceo){if(b.liquidityWarning||b.arrears>0)salary=0;let dueCollections=b.receivables.filter(r=>r.due<=s.day).reduce((v,r)=>v+r.amount*.92,0);let immediateShare=model.credit*(b.creditPolicy==='Upfront'?.35:b.creditPolicy==='Flexible'?1.25:1);salary=Math.min(salary,Math.max(0,b.cash+revenue*(1-Math.min(.95,immediateShare))+dueCollections-variable-payroll-overhead-dailyMarketing-dailyResearch-f.interest-f.principal));}let cost=variable+payroll+overhead+dailyMarketing+dailyResearch+salary+f.interest+dep,pretax=revenue-cost,usedLoss=Math.min(b.taxLoss||0,Math.max(0,pretax)),tax=Math.max(0,(pretax-usedLoss)*.2);b.taxLoss=Math.max(0,(b.taxLoss||0)-usedLoss+Math.max(0,-pretax));let net=pretax-tax;
let creditShare=model.credit,lag=model.collection;if(b.creditPolicy==='Upfront'){creditShare*=.35;lag=Math.max(2,Math.round(lag*.5));}if(b.creditPolicy==='Flexible'){creditShare=Math.min(.95,creditShare*1.25);lag+=15;}
let invoice=revenue*creditShare, immediate=revenue-invoice,collected=0,badDebt=0;for(let r of b.receivables){if(r.due<=s.day){let loss=clamp((s.market.unemployment-.04)*.2+Math.max(0,x.stress)*.015,0,.08);let paid=r.amount*(1-loss);collected+=paid;badDebt+=r.amount-paid;r.done=true;}}b.receivables=b.receivables.filter(r=>!r.done);if(invoice>0)b.receivables.push({due:s.day+lag,amount:invoice});b.receivablesTotal=b.receivables.reduce((a,r)=>a+r.amount,0);b.assets=Math.max(0,(b.assets||0)-dep);let operating=immediate+collected-(cost-dep)-tax,flow=operating-f.principal;net-=badDebt;
// Record unpaid obligations as liabilities, not imaginary cash or immediate closure.
let available=b.cash+flow,unpaid=Math.max(0,-available);
// Allocate missed payments to financing or operating liabilities separately.
let unpaidPrincipal=Math.min(f.principal,unpaid),unpaidOperating=unpaid-unpaidPrincipal;
b.overduePrincipal=(b.overduePrincipal||0)+unpaidPrincipal;b.overdueOperating=(b.overdueOperating||0)+unpaidOperating;
b.cash=Math.max(0,available);operating+=unpaidOperating;
let cureOperating=Math.min(b.cash,b.overdueOperating);b.cash-=cureOperating;b.overdueOperating-=cureOperating;operating-=cureOperating;
let curePrincipal=Math.min(b.cash,b.overduePrincipal);b.cash-=curePrincipal;b.overduePrincipal-=curePrincipal;
let principalCash=f.principal-unpaidPrincipal+curePrincipal;b.arrears=b.overdueOperating+b.overduePrincipal;
b.distressDays=b.arrears>.01?(b.distressDays||0)+1:0;
if(unpaid>0&&!b.defaultNotified){b.defaultNotified=true;mail(s,b.name+' · Missed obligations','Unpaid bills are now corporate liabilities. You have up to 60 consecutive days to cure the shortfall.');}if(b.arrears<.01)b.defaultNotified=false;
b.loan=Math.max(0,(b.loan||0)-f.principal);b.retainedEarnings+=net;b.cashFlow.operating+=operating;b.cashFlow.financing-=principalCash;if(b.ceo&&salary>0){s.payroll+=salary;s.payrollSources??={};s.payrollSources[b.name]=(s.payrollSources[b.name]||0)+salary;s.payDays++;s.wages+=salary;b.ceoPaid=(b.ceoPaid||0)+salary;}
b.runRate=annualSales;b.dailyResults??=[];b.dailyResults.push({revenue,cost:cost+badDebt,net,operating,collections:immediate+collected,payroll,salary,marketing:dailyMarketing,research:dailyResearch,variable,tax,interest:f.interest,dep,principalCash,unpaidOperating,unpaidPrincipal});if(b.dailyResults.length>365)b.dailyResults.shift();let recent=b.dailyResults.slice(-30),annualize=365/recent.length;b.annualRevenue=recent.reduce((v,r)=>v+r.revenue,0)*annualize;b.annualCosts=recent.reduce((v,r)=>v+r.cost,0)*annualize;b.annualProfit=recent.reduce((v,r)=>v+r.net,0)*annualize;b.trailingRevenue=b.dailyResults.reduce((v,r)=>v+r.revenue,0);b.normalProfit=b.normalProfit*.989+b.annualProfit*.011;b.lastDrivers={...b.lastDrivers,leads:generated,campaign:marketingLead,seasonal,coverage};
b.monthRevenue=(b.monthRevenue||0)+revenue;b.monthCosts=(b.monthCosts||0)+cost+badDebt;b.monthTax=(b.monthTax||0)+tax;b.monthNet=(b.monthNet||0)+net;b.monthFlow=(b.monthFlow||0)+operating-principalCash;b.monthOperating=(b.monthOperating||0)+operating;b.monthCollections=(b.monthCollections||0)+immediate+collected;
if(s.day%30===0){b.historyCash.push({day:s.day,cash:b.cash,revenue:b.annualRevenue,profit:b.annualProfit});b.historyCash=b.historyCash.slice(-60);b.lastMonth={revenue:b.monthRevenue,costs:b.monthCosts,tax:b.monthTax,net:b.monthNet,flow:b.monthFlow,operating:b.monthOperating,collections:b.monthCollections};b.months.push({...b.lastMonth,day:s.day});b.months=b.months.slice(-60);b.monthRevenue=b.monthCosts=b.monthTax=b.monthNet=b.monthFlow=b.monthOperating=b.monthCollections=0;b.marketSize*=Math.exp((s.market.growth+.025+x.growth*.4)/12);
for(let r of rivals){let c=s.companies.find(c=>c.id===r.id);let aggressive=rand(s)<.3+(s.market.growth<0?.1:0);r.strategy=aggressive?'Price competition':rand(s)<.55?'Product investment':'Margin protection';r.price=clamp(r.price+(aggressive?-.045:.018)+norm(s)*.022,.65,1.45);r.quality=clamp(r.quality+(r.strategy==='Product investment'?.035:-.006)+norm(s)*.012,.5,1.8);r.share=clamp(r.share*(1+(c.growth||0)/12+norm(s)*.025),.02,.35);}b.competition=clamp(b.competition*.85+(1+Math.max(0,x.stress)*.5)*.15+norm(s)*.025,.5,2);
b.wage*=Math.exp(clamp(s.market.inflation*.85+(.05-s.market.unemployment)*.35+norm(s)*.012,-.035,.18)/12);if(rand(s)<.12){b.wage*=1.005+rand(s)*.015;}if(supplier==='Economy')b.quality=clamp(b.quality-.012,.4,2);if(supplier==='Premium')b.quality=clamp(b.quality+.008,.4,2);
if(rand(s)<.28){let ev=pick(s,[['Competitor discounts trigger customer losses',.88,0],['Major account expands its contract',1.13,0],['Supplier price increase',1,.025],['New customer segment emerges',1.07,0],['Large account terminates',.82,0],['Competitor retreats',1.12,0],['Service disruption',.92,.018],['Supplier negotiates better rates',1,-.025]]);for(let c of b.cohorts)c.value*=ev[1];syncDemand(b);b.costRatio=clamp(b.costRatio+ev[2],.07,.83);b.lastEvent=ev[0];mail(s,b.name+' · Business update',ev[0]);news(s,b.name+': '+ev[0]);}
if(!b.publicId&&!b.acquisition&&s.day-(b.founded||0)>90&&rand(s)<(b.forSale?.3:b.normalProfit>0?.06:.005)){let buyer=pick(s,s.companies.filter(c=>c.alive&&c.sector===b.sector));if(buyer){b.acquisition={buyer:buyer.name,buyerId:buyer.id,price:businessValue(b)*(.7+rand(s)*.75),expires:s.day+30};mail(s,'Acquisition offer',buyer.name+' offers $'+Math.round(b.acquisition.price).toLocaleString()+' for '+b.name+'.');}}}
if(b.acquisition&&s.day>=b.acquisition.expires)b.acquisition=null;
if(b.distressDays>=60){b.cashShortfall=b.arrears;b.failed=true;b.ceo=false;b.annualProfit=0;mail(s,'Business closure',b.name+' entered liquidation after 60 consecutive days of unpaid obligations. Equity is written off.');}
if(b.publicId){let c=s.companies.find(c=>c.id===b.publicId);if(c){c.profit=b.annualProfit;c.revenue=b.annualRevenue;c.debt=(b.loan||0)+(b.arrears||0);c.cash=b.cash;c.growth=clamp((b.lastDrivers.won-b.lastDrivers.lost)*52/Math.max(1,b.demand)||0,-.4,.65);if(b.failed){c.alive=false;c.price=0;}}}}
function operatingForecast(s,b,days=90){let copy=JSON.parse(JSON.stringify(s)),target=copy.businesses.find(x=>x.id===b.id);let initial=target.cash;for(let i=0;i<days&&!target.failed;i++){copy.day++;businessDay(copy,target);}return {cash:target.cash,change:target.cash-initial,revenue:target.annualRevenue,profit:target.annualProfit,failed:target.failed};}

function creditLegacy(s){let income=(s.job?.pay||0)*260+(active(s)?.salary||0), collateral=s.savings*.7+holdingsValue(s,s.holdings)*.25, monthlyIncome=income/12, obligations=s.properties.reduce((v,p)=>v+(p.loan>0?(p.payment||0)*365/12:0),0)+s.studentDebt*.012+s.debt*.025, service=Math.max(0,monthlyIncome*.35-obligations), limit=Math.max(0,Math.min(income*.3,service/.025)+collateral-s.debt);return {income,collateral,obligations,limit,rate:s.market.rate+.04+(s.experience<90?.03:0)}}
function fedTax(a,ci=1){let t=Math.max(0,a-14600*ci),last=0,tax=0;for(const [lim,r] of [[11600,.10],[47150,.12],[100525,.22],[191950,.24],[243725,.32],[609350,.35],[1e15,.37]]){let L=lim*ci;if(t>last){tax+=(Math.min(t,L)-last)*r;last=L}}return tax}
function withholding(s,gross){let ci=s.costIndex||1,a=Math.max(1,gross*26),fed=fedTax(a,ci)/a*gross,state=Math.max(0,a-7300*ci)*.04/a*gross,fica=(.062*Math.min(a,168600*ci)+.0145*a+.009*Math.max(0,a-200000*ci))/a*gross;return {fed,state,fica}}
function pay(s){let gross=s.payroll||0;if(!gross){s.payPeriodStart=s.day;return;}let w=withholding(s,gross),federal=w.fed+w.state, payrollTax=w.fica, tax=federal+payrollTax;s.cash+=gross-tax;book(s,'in','Salary',gross-tax);s.taxes+=tax;s.payroll=0;mail(s,'Pay statement',`Pay period: ${new Date(Date.UTC(2024,0,1+(s.payPeriodStart||0))).toISOString().slice(0,10)} to ${new Date(Date.UTC(2024,0,s.day)).toISOString().slice(0,10)} | Employers: ${Object.entries(s.payrollSources||{}).map(([k,v])=>k+' $'+v.toFixed(2)).join('; ')||'Final wages'} | Workdays: ${s.payDays||0} | Gross $${gross.toFixed(2)} | Income tax $${federal.toFixed(2)} | Payroll tax $${payrollTax.toFixed(2)} | Net deposit $${(gross-tax).toFixed(2)} | Lifetime gross $${s.wages.toFixed(2)}`);s.payrollSources={};s.payDays=0;s.payPeriodStart=s.day;runAutomation(s,gross-tax);}
const population=s=>Math.round(8.12e9*Math.exp(.009*(1-Math.exp(-s.day/365/65))*65));
function rank(s){let nominal=worth(s),w=nominal/(s.costIndex||1),modeled=rankings(s).filter(p=>p.id!=="you"&&p.wealth>nominal).length;let anchors=[[0,7e9],[1000,5e9],[10000,3e9],[100000,6e8],[1e6,6e7],[1e7,2e6],[1e8,80000],[1e9,2500],[1e10,200],[1e11,10],[1e12,1]];let background=1;if(w<=0)background=7e9;else for(let i=1;i<anchors.length;i++){let [hi,rhi]=anchors[i],[lo,rlo]=anchors[i-1];if(w<=hi){let f=(Math.log(1+w)-Math.log(1+lo))/(Math.log(1+hi)-Math.log(1+lo));background=Math.exp(Math.log(rlo)+(Math.log(rhi)-Math.log(rlo))*f);break;}}return Math.min(population(s),Math.max(modeled+1,Math.round(background*population(s)/7e9)+1));}
const fundValue=s=>s.fund?s.fund.cash+(s.fund.index?.units||0)*((s.market.index||1000)/10)+holdingsValue(s,s.fund.holdings)+(s.fund.privateHoldings||[]).reduce((v,b)=>v+b.value*b.equity,0):0;
const worth=s=>indexValue(s)+assetsValue(s)+optionsValue(s)+devValue(s)+(s.lifestyleAssets||[]).reduce((v,x)=>v+x.cost*.5,0)+s.cash+s.savings+(s.payroll||0)*.8235-s.debt-(s.studentDebt||0)+(s.properties||[]).reduce((v,p)=>v+p.value-p.loan-(p.missedCosts||0),0)+holdingsValue(s,s.holdings)+s.businesses.reduce((v,b)=>v+(b.publicId?0:businessValue(b)*(b.owner??1)),0)+s.privateHoldings.reduce((v,b)=>v+b.value*b.equity,0)+(s.fund?s.fund.ownerShare*fundValue(s)+(s.fund.firm?.cash||0):0);
const jobs=[['Retail Associate',65,0,0,'Retail'],['Store Manager',175,0,540,'Retail'],['Warehouse Worker',85,0,0,'Operations'],['Logistics Coordinator',125,0,180,'Operations'],['Operations Manager',220,0,700,'Operations'],['Bank Teller',110,0,60,'Finance'],['Financial Analyst',280,1,0,'Finance'],['Senior Analyst',420,1,730,'Finance'],['Portfolio Manager',650,1,1460,'Finance'],['Sales Representative',125,0,0,'Sales'],['Account Executive',240,0,365,'Sales'],['Sales Director',500,0,1400,'Sales'],['IT Support',110,0,90,'Technology'],['Software Engineer',320,1,0,'Technology'],['Engineering Manager',540,1,1100,'Technology'],['Medical Administrator',150,0,180,'Healthcare'],['Research Scientist',350,1,500,'Healthcare'],['Executive',1200,1,3000,'Management'],['Apprentice Technician',80,0,0,'Trades'],['Skilled Technician',180,0,500,'Trades'],['Accounting Clerk',95,0,0,'Finance'],['Accountant',240,1,365,'Finance'],['Investment Associate',360,1,540,'Finance'],['Risk Manager',430,1,1100,'Finance'],['Product Manager',400,1,700,'Technology'],['Data Analyst',260,1,180,'Technology'],['Marketing Coordinator',140,0,180,'Sales'],['Regional Director',580,1,1500,'Management'],['Plant Supervisor',280,0,800,'Operations'],['Supply Chain Analyst',225,1,365,'Operations'],['Medical Operations Director',460,1,1800,'Healthcare']];
function jobBoard(s){let period=Math.floor(s.day/14),out=[];for(let i=0;i<jobs.length*2;i++){let j=jobs[i%jobs.length],c=s.companies[(i*7+period*3+s.seed%s.companies.length)%s.companies.length];if(!c.alive||((i*13+period*7+s.seed)%100)<s.market.unemployment*180)continue;let relevant=(s.fieldExperience||{})[j[4]]||0,exp=relevant+.25*Math.max(0,s.experience-relevant),degree=s.education.includes('degree')||s.education.includes('MBA');out.push({id:c.id+'-'+i+'-'+period,name:j[0],company:c.id,pay:Math.round(j[1]*(s.costIndex||1)*(.85+c.quality*.3+((i*17+period*11)%20)/100)),degree:j[2],exp:j[3],field:j[4],chance:j[2]&&!degree?0:clamp(.55+(exp-j[3])/Math.max(500,j[3]*1.2)+s.knowledge*(j[4]==='Finance'?.003:.0008)-s.market.unemployment*2+((s.referral&&s.referral.expires>s.day)?s.referral.bonus:0)+Math.min(.1,(s.reputation||0)/600),.015,.96)})}return out}
function regionDay(s){if(s.day%30!==0)return;for(let r of Object.values(s.regions||{})){r.growth=clamp(r.growth*.82+(s.market.growth+.02)*.18+norm(s)*.014,-.10,.14);r.vacancy=clamp(r.vacancy*.86+(.055+s.market.unemployment*.3-r.growth*.5+(r.supply-1)*.04)*.14+norm(s)*.006,.015,.22);r.priceIndex*=Math.exp((r.growth+s.market.inflation-(s.market.rate-.035)*.65)/12+norm(s)*.012);r.rentIndex*=Math.exp((s.market.inflation+r.growth*.35)/12+norm(s)*.007);r.supply=clamp(r.supply+norm(s)*.012+r.growth*.015,.7,1.5);}}
function initProperty(s,p){if(p.initialized)return;p.initialized=true;p.unitCount=Math.max(1,p.unitCount||1);p.units=Array.from({length:p.primary?0:p.unitCount},(_,i)=>({id:i,tenant:null,applications:[],listed:false,rent:p.rent,arrears:0,leaseEnd:0,nextRent:0}));p.costTotal??=0;p.rentTotal??=0;p.principalTotal??=0;p.maintenanceTotal??=0;p.taxTotal??=0;p.insuranceTotal??=0;p.regionMark=s.regions?.[p.region]?.priceIndex||1;p.regionRentMark=s.regions?.[p.region]?.rentIndex||1;p.purchasePrice??=p.value;p.history=[];}
function rentalDay(s,p){initProperty(s,p);let r=s.regions?.[p.region]||{vacancy:.07,priceIndex:1,rentIndex:1},rate=p.rate??s.market.rate+.02,interest=p.loan*rate/365,payment=Math.min(p.loan+interest,p.payment||0),principal=Math.max(0,payment-interest);p.loan=Math.max(0,p.loan-principal);let maintenance=p.value*(p.condition==='Needs work'?.016:.008)/365,propertyTax=p.value*(p.taxRate||.010)/365,insurance=p.value*.004/365,pmi=p.primary&&p.loan>p.purchasePrice*.8?p.loan*.005/365:0;let cost=maintenance+propertyTax+insurance+pmi+interest+principal,rent=0;p.principalTotal+=principal;p.maintenanceTotal+=maintenance;p.taxTotal+=propertyTax;p.insuranceTotal+=insurance+pmi;
if(!p.primary){for(let u of p.units){if(p.manager)u.listed=true;if(!u.tenant&&u.listed&&rand(s)<clamp(.065*(1-r.vacancy*3)*Math.exp(-3*(p.rent/Math.max(1,p.marketRent)-1)),.003,.16)){let applicant={id:s.nextId++,name:pick(s,names)+' '+pick(s,last),income:Math.round(p.rent*(2+rand(s)*4.5)),credit:Math.round(490+rand(s)*330),risk:rand(s),expires:s.day+14};if(p.manager&&applicant.credit>=625&&applicant.income>=p.rent*3){placeTenant(s,p,u,applicant);mail(s,'Tenant placed',p.name+' · Unit '+(u.id+1)+' has a new lease.');}else if(!p.manager){u.applications.push(applicant);u.applications=u.applications.slice(-8);mail(s,'Rental application',applicant.name+' applied for '+p.name+' · unit '+(u.id+1)+'.');}}u.applications=u.applications.filter(a=>a.expires>s.day);
if(u.tenant&&s.day>=u.nextRent){u.nextRent+=30;if(rand(s)<clamp(.012+u.tenant.risk*.07+(s.market.unemployment-.045)*.8,.005,.28)){u.arrears+=u.rent;mail(s,'Rent payment missed',p.name+' unit '+(u.id+1)+' has '+Math.round(u.arrears)+' in arrears.');}else{rent+=u.rent;if(u.arrears>0&&rand(s)<.3){rent+=Math.min(u.arrears,u.rent);u.arrears-=Math.min(u.arrears,u.rent);}}if(p.manager&&u.arrears>=u.rent*2){cost+=650;u.tenant=null;u.arrears=0;u.listed=true;mail(s,'Managed eviction',p.name+' unit '+(u.id+1)+' is now vacant.');}}
if(u.tenant&&s.day>=u.leaseEnd){let renewal=clamp(.76-(p.rent/u.rent-1)*1.4-r.vacancy*.4,.2,.96);if(rand(s)<renewal){let rcap=r.rentCap;u.rent=rcap?Math.min(p.rent,Math.round(u.rent*(1+rcap))):p.rent;u.leaseEnd=s.day+(p.leaseDays||365);mail(s,'Lease renewed',p.name+' unit '+(u.id+1)+' renewed at $'+Math.round(u.rent)+'/month.');}else{u.tenant=null;u.arrears=0;u.listed=true;mail(s,'Lease ended',p.name+' unit '+(u.id+1)+' is vacant.');}}}
if(p.manager){p.mgmtTotal=(p.mgmtTotal||0)+rent*.1;rent*=.9}if(rand(s)<.0015*Math.sqrt(p.unitCount)){let repair=p.value*(.0008+rand(s)*.004);cost+=repair;p.maintenanceTotal+=repair;mail(s,'Property repair',p.name+' repair cost $'+Math.round(repair));}}
p.rentTotal+=rent;p.costTotal+=cost;s.cash+=rent;book(s,'in','Rent',rent);if(s.day%30===0){p.value*=r.priceIndex/Math.max(.0001,p.regionMark);p.marketRent*=r.rentIndex/Math.max(.0001,p.regionRentMark);p.regionMark=r.priceIndex;p.regionRentMark=r.rentIndex;p.history.push({day:s.day,value:p.value,occupancy:p.primary?1:p.units.filter(u=>u.tenant).length/p.unitCount});p.history=p.history.slice(-60);}return cost}
function placeTenant(s,p,u,a){if(u.tenant||!a||a.expires<=s.day)return false;u.tenant=a;u.rent=p.rent;u.leaseEnd=s.day+(p.leaseDays||365);u.nextRent=s.day+30;u.arrears=0;u.applications=[];u.listed=false;return true;}
function makeVenture(s){let sector=pick(s,sectors),founder=pick(s,s.people.filter(p=>!p.deceased&&!p.retired)),cashAvailable=Math.max(s.cash+s.savings,s.fund?.cash||0,dealAccess(s).capital*.15),ask=Math.max(10000,Math.round(Math.min(cashAvailable*.35,10000+rand(s)*Math.min(cashAvailable*.35,3e6))/1000)*1000),equity=.055+rand(s)*.19,value=ask/equity,annualRevenue=ask*(rand(s)<.2?0:.3+rand(s)*1.3),operating=ask*(.45+rand(s)*1.05);return {id:s.nextId++,name:pick(s,first)+' '+pick(s,['Ventures','Labs','Works','Innovations','Studio'])+' '+s.nextId,founder:founder.name,founderId:founder.id,founderSkill:clamp(founder.skill+.1*norm(s),.2,.98),ask,equity,value,sector,day:s.day,expires:s.day+45,growth:rand(s)*.65-.12,annualRevenue,operating,cash:rand(s)*ask*.3,grossMargin:.35+rand(s)*.45,stage:0,history:[],exit:null};}
function dealAccess(s){let wins=(s.privateExits||[]).filter(x=>x.proceeds>x.basis).length,network=s.dealNetwork||0,connections=Object.values(s.network||{}).filter(x=>x>=16).length,capital=Math.max(s.cash,s.fund?.cash||0),score=s.reputation*.55+Math.min(20,network*.25)+Math.min(15,connections*3)+Math.min(20,wins*5)+Math.min(15,(s.businessExperience||0)/365*2)+(s.fund?12:0);let eligible=capital>=100000*(s.costIndex||1)&&score>=35&&(s.reputation>=40||connections>=3||wins>=2||s.fund&&s.reputation>=25);return {score,capital,eligible,target:(score>=75?2:1)+(s.fund?Math.min(3,Math.floor(Math.log10(Math.max(1,fundAum(s)/1e6)))):0),chance:clamp(.04+(score-35)*.003+(s.market.growth-.02)*1.2-Math.max(0,s.market.rate-.04)*2+(s.fund?Math.min(.08,fundAum(s)/1e9):0),.015,.3)};}
function refreshDeals(s){s.dealArchive??=[];for(let d of s.privateDeals.filter(d=>d.expires<=s.day))s.dealArchive.unshift({...d,status:'Expired'});s.privateDeals=s.privateDeals.filter(d=>d.expires>s.day);s.dealArchive=s.dealArchive.slice(0,100);let a=dealAccess(s);if(s.day<(s.nextDealScan||0))return 0;s.nextDealScan=s.day+30;if(!a.eligible||s.privateDeals.length>=a.target)return 0;return worldRandom(s,()=>{if(rand(s)>a.chance)return 0;let candidates=s.privateUniverse.filter(v=>v.status==='Operating'&&v.availableAfter<=s.day&&!(v.offeredUntil>s.day)&&v.ask<=a.capital*.35&&v.value>0&&v.cash<v.operating*1.5);if(!candidates.length)return 0;let related=candidates.filter(v=>(s.network[v.founderId]||0)>=8),v=pick(s,related.length&&rand(s)<.7?related:candidates);let d={...v,id:s.nextId++,universeId:v.id,day:s.day,expires:s.day+45,value:v.value+v.ask,equity:v.ask/(v.value+v.ask),source:related.includes(v)?'Founder referral':s.fund?'Fund network':'Professional referral',history:[]};v.offeredUntil=d.expires;v.availableAfter=d.expires+730;s.privateDeals.push(d);mail(s,'Private investment introduction',d.name+' seeks $'+Math.round(d.ask).toLocaleString()+' for '+(d.equity*100).toFixed(1)+'% equity.',d.id);return 1;});}
function industryMetrics(b){let rev=b.annualRevenue||0,model=businessModel(b),annualDemand=b.demand*(b.priceIndex||1)*(b.nominalFactor||1),recent=(b.dailyResults||[]).slice(-30),gross=recent.reduce((v,r)=>v+r.revenue-r.variable,0),sales=recent.reduce((v,r)=>v+r.revenue,0),margin=sales?gross/sales:0;let rows=[];if(b.sector==='Technology')rows=[['Contracted ARR',annualDemand,'Annual value of recurring subscription cohorts'],['MRR',annualDemand/12,'Contracted monthly recurring revenue']];else if(b.sector==='Retail')rows=[['Annualized transactions',rev/(model.unit*(b.nominalFactor||1)*(b.priceIndex||1)),'Estimated based on typical basket size'],['Gross margin',margin,'ratio']];else if(b.sector==='Industrial'||b.sector==='Logistics')rows=[['Annual contracted order value',annualDemand,'Active customer book'],['Unserved demand',Math.max(0,annualDemand-rev),'Potential revenue not fulfilled']];else rows=[['Annual client book',annualDemand,'Active service contracts'],['Revenue per staff',rev/Math.max(1,b.employees),'Annualized']];return rows;}
function initVenture(s,b){if(b.vcInitialized)return;b.vcInitialized=true;b.roundHistory=b.roundHistory||[];b.lastRound=s.day;b.nextRaise=s.day+540+Math.floor(rand(s)*360);b.execution=.55+rand(s)*.9;b.quality=clamp(b.founderSkill*.6+rand(s)*.4,.15,.99);b.lastPrice=b.value;b.failures=0;b.investedDay=s.day;}
function finishVentureRound(s,b,r,amount=0){b.cash+=r.raise;b.value=r.pre+r.raise;b.lastPrice=b.value;b.stage=Math.min(5,b.stage+(r.bridge?0:1));b.lastRound=s.day;b.nextRaise=s.day+(r.bridge?240:540)+Math.floor(rand(s)*360);b.roundHistory??=[];b.roundHistory.push({day:s.day,stage:b.stage,kind:r.bridge?'Bridge':r.pre<(r.prior||0)?'Down round':'Priced round',pre:r.pre,raise:r.raise,post:b.value,ownership:b.equity,contribution:amount});b.follow=null;b.failures=0;mail(s,'Private funding closed',b.name+' · '+(r.bridge?'Bridge round':'New priced round')+' · capital $'+Math.round(r.raise).toLocaleString()+' · ownership '+(b.equity*100).toFixed(2)+'%.');}
function ventureDay(s,b,a){if(b.kind==='lp')return lpDay(s,b,a);if(b.failed)return;initVenture(s,b);if(b.follow&&b.follow.expires<=s.day){let r=b.follow;b.equity*=r.pre/(r.pre+r.raise);finishVentureRound(s,b,r,0);}if(b.exit&&b.exit.expires<=s.day)b.exit=null;if(s.day%30!==0)return;let x=s.sectorState[b.sector]||{growth:0};let growth=clamp((b.growth*b.execution+x.growth+s.market.growth)/12+norm(s)*.13,-.5,.4);if(rand(s)<.025){growth-=.25+rand(s)*.25;b.quality*=.92;mail(s,'Portfolio update',b.name+' lost a major customer or missed a product milestone.');}b.annualRevenue=Math.max(0,b.annualRevenue*Math.exp(growth)+(b.annualRevenue<1000&&rand(s)<.12?b.ask*.04:0));b.operating*=Math.exp(clamp(s.market.inflation/12+Math.max(0,growth)*.20+norm(s)*.025,-.06,.13));let profit=(b.annualRevenue*b.grossMargin-b.operating)/12;b.cash+=profit;let runway=profit<0?b.cash/-profit:99;let mark=Math.max(0,b.cash+Math.max(b.annualRevenue*(1.2+b.quality*3+Math.max(0,b.growth)*3),Math.max(0,profit*12)*9));b.value=Math.max(0,mark*.22+b.value*.78);b.history??=[];b.history.push({day:s.day,value:b.value,revenue:b.annualRevenue,cash:Math.max(0,b.cash)});b.history=b.history.slice(-120);
// Fundraising has a calendar and a runway trigger; profitable ventures can still raise for expansion.
if(!b.follow&&b.stage<5&&s.day>=Math.max(b.lastRound+180,b.retryAfter||0)&&(s.day>=b.nextRaise||runway<7)){let bridge=s.day<b.nextRaise||b.failures>0,success=clamp(.13+b.quality*.36+Math.min(.18,b.annualRevenue/Math.max(1,b.operating)*.08)+growth*.5-(1-(s.ventureClimate??.7))*.22-Math.max(0,s.market.rate-.035)*3-Math.max(0,4-runway)*.035,.05,.70);if(rand(s)<success&&b.cash>0){let prior=b.lastPrice||b.value,pre=Math.max(1000,b.value*(.75+rand(s)*.5));if(rand(s)<.18)pre=Math.min(pre,prior*(.45+rand(s)*.45));let eq=bridge?.10+rand(s)*.12:.12+rand(s)*.13;let raise=Math.max(pre*eq/(1-eq),Math.max(0,-profit)*(bridge?9:20));raise=Math.min(raise,pre*.65);b.follow={pre,raise,expires:s.day+45,bridge,prior};mail(s,'Private funding opportunity',b.name+' is raising $'+Math.round(raise).toLocaleString()+' · '+(bridge?'bridge financing':pre<prior?'down round':'priced round')+'. Review your pro-rata rights.');}else{b.failures++;b.retryAfter=s.day+120;mail(s,'Startup fundraising setback',b.name+' could not secure a lead investor. Cash runway is '+Math.max(0,runway).toFixed(1)+' months.');}}
if(b.cash<0||rand(s)<(.002+(profit<0?.007:0)+(runway<4?.024:0)+(1-b.quality)*.008)){b.failed=true;b.cash=0;b.value=0;b.follow=null;b.exit=null;b.closedDay=s.day;s.privateExits.push({day:s.day,name:b.name,proceeds:0,basis:b.investment??b.ask,fund:a!==s});mail(s,'Startup failure',b.name+' ceased operations; your equity was written off.');return;}
if(!b.exit&&!b.follow&&s.day-b.investedDay>730&&b.annualRevenue>0&&rand(s)<.004+(b.stage>=3?.009:0)){let buyer=s.companies.filter(c=>c.alive&&c.sector===b.sector&&c.cash>b.value*1.2).sort((a,c)=>c.cash-a.cash)[0];if(buyer){b.exit={value:b.value*(.9+rand(s)*.6),expires:s.day+60,buyer:buyer.id};mail(s,'Strategic acquisition interest',buyer.name+' is exploring a purchase of your '+b.name+' shares.');}}
if(!b.exit&&!b.follow&&s.day-b.investedDay>365&&rand(s)<(b.listedForSale?.016:.003)+(b.stage>=3?.007:0)+(profit>0?.003:0)){b.exit={value:b.value*(b.listedForSale?.45+rand(s)*.4:.7+rand(s)*.6),expires:s.day+60};mail(s,'Private secondary offer',b.name+' received a buyer proposal. Review your private holdings.');}
}
function tick(s,action='rest',n=1){for(let i=0;i<n;i++){if(s.ended)return;if(!active(s)){if(s.job&&!s.study&&s.day%7<5){let w=s.job.pay;s.payroll+=w;s.payrollSources??={};let employer=s.companies.find(c=>c.id===s.job.company)?.name||s.job.name;s.payrollSources[employer]=(s.payrollSources[employer]||0)+w;s.payDays++;s.wages+=w;s.daysWorked++;s.experience++;s.fieldExperience??={};let field=s.job.field||"General";s.fieldExperience[field]=(s.fieldExperience[field]||0)+1;}else if(!s.job&&action==='work'){let wage=Math.round((25+Math.floor(s.day/365.2425))*(s.study&&s.day%7<5?.5:1));s.cash+=wage;book(s,'in','Odd jobs',wage);s.wages+=wage;s.daysWorked++;}}if(Object.values(s.holdings).some(q=>q>0)||s.fund)s.knowledge=Math.min(100,s.knowledge+.012*(1-s.knowledge/125));if(active(s)){s.knowledge=Math.min(100,s.knowledge+.022*(1-s.knowledge/125));s.businessExperience=(s.businessExperience||0)+1;}if(action==='study')s.knowledge=Math.min(100,s.knowledge+.25*(1-s.knowledge/125));if(s.study&&s.day%7<5){s.study.left--;s.knowledge=Math.min(100,s.knowledge+.04);if(s.study.left<=0){let done=s.study.name;(s.credentials??=[]).push({name:done,day:s.day});if(educationRank(done)>educationRank(s.education))s.education=done;s.study=null;s.reputation+=5;log(s,'Graduated: '+done);mail(s,'Graduation',`You completed the ${done}. Highest credential: ${s.education}.`)}}s.day++;s.costIndex=(s.costIndex||1)*Math.exp(s.market.inflation/365);s.realGDPIndex=(s.realGDPIndex||1)*Math.exp(s.market.growth/365);{let si=s.savings*s.market.rate/365;s.savings+=si;book(s,'in','Interest',si);}s.debt*=1+credit(s).rate/365;s.studentDebt*=1+(s.market.rate+.02)/365;s.offers=s.offers.filter(a=>{if(a.expires>s.day)return true;a.status="Expired";let app=s.applications.find(x=>x.id===a.id&&x.status==='Offer');if(app)app.status='Expired';mail(s,"Job offer expired",a.name+" is no longer available.");return false;});if(s.day%30===0)s.propertyIndex*=Math.exp((s.market.growth+.025-(s.market.rate-.035)*.7)/12+norm(s)*.012);regionDay(s);if(s.lease&&s.day>=s.lease.expires){s.lease.rent*=1+s.market.inflation;s.lease.expires=s.day+365;mail(s,"Lease renewed","Your annual residential lease renewed at $"+Math.round(s.lease.rent)+"/month.");}marketDay(s);runOrders(s);for(let a of s.applications){if(a.status==='Pending'&&a.due<=s.day){a.status=rand(s)<a.chance?'Offer':'Rejected';log(s,a.name+': '+a.status);if(a.status==='Offer'){a.expires=s.day+7;s.offers.push(a);mail(s,'Job offer',a.name+' offer expires in 7 days.');}else mail(s,'Application declined',a.name+' at '+(s.companies.find(c=>c.id===a.company)?.name||'the employer')+' was not successful. Relevant experience, education and hiring conditions affect your odds.');}}if(s.job&&s.day%30===0&&(!s.companies.find(c=>c.id===s.job.company)?.alive||rand(s)<s.market.unemployment*.07)){log(s,'You lost your job.');mail(s,'Employment terminated',s.job.name+' position has ended. Accrued wages will be paid on payday.');s.job=null;}if(s.job&&s.day%30===0&&rand(s)<.045){let promotion=s.experience>180&&rand(s)<.35;let raise=promotion?.12+rand(s)*.15:.015+rand(s)*.04;s.job.pay=Math.round(s.job.pay*(1+raise));if(promotion)s.job.name=promoteTitle(s.job.name);mail(s,promotion?'Promotion':'Pay increase',s.job.name+' now pays $'+s.job.pay+'/workday.');}for(let b of s.businesses)businessDay(s,b);if(s.fund)fundDay(s);strategyDay(s);perfDay(s);alertsDay(s);remindersDay(s);if(s.day>=s.payday){pay(s);s.payday+=14;}settleLiving(s);playerFinanceDay(s);worldRandom(s,()=>{for(let b of s.privateHoldings)ventureDay(s,b,s);for(let b of s.fund?.privateHoldings||[])ventureDay(s,b,s.fund);});refreshDeals(s);worldDay(s);lifeDay(s);if(s.day%30===0){s.history.push(worth(s));s.netHistory??=[];s.netHistory.push({day:s.day,worth:worth(s),cash:s.cash,savings:s.savings,stocks:holdingsValue(s,s.holdings),debt:s.debt+s.studentDebt});}if(s.day%365===0){for(let p of s.people)if(!p.deceased)p.age++;let prior=s.lastAnnualCPI||1,annual=(s.costIndex||1)/prior-1;s.lastAnnualCPI=s.costIndex||1;if(s.job){let cola=clamp(annual*(.35+rand(s)*.65),0,.15);if(cola>.005){s.job.pay=Math.round(s.job.pay*(1+cola));mail(s,'Cost-of-living adjustment',s.job.name+' daily wage adjusted by '+(cola*100).toFixed(1)+'%.');}}}}return s}
function runOrders(s){if(!marketOpen(s))return;s.orders??=[];for(let o of s.orders){if(o.status!=='Open')continue;if(s.day>=o.expires){o.status='Expired';mail(s,'Limit order expired',o.ticker+' '+o.side+' order expired.');continue;}let c=s.companies.find(c=>c.id===o.id);if(!c?.alive){o.status='Cancelled';continue;}let q=tradeQuote(s,o.id,o.side==='Buy'?o.qty:-o.qty,!!o.fund);if(q&&((o.side==='Buy'&&q.fill<=o.limit)||(o.side==='Sell'&&q.fill>=o.limit))){if(trade(s,o.id,o.side==='Buy'?o.qty:-o.qty,!!o.fund)){o.status='Filled';o.fill=q.fill;mail(s,'Limit order filled',(o.fund?'Fund: ':'')+o.side+' '+o.qty+' '+o.ticker+' at $'+q.fill.toFixed(2));}else{o.status='Rejected';mail(s,'Limit order rejected','Insufficient available cash or shares.');}}}s.orders=s.orders.slice(-150);}
function placeOrder(s,id,side,qty,limit,days=30,fund=false){if(fund&&!s.fund)return false;let c=s.companies.find(c=>c.id===id);if(!c?.alive||!['Buy','Sell'].includes(side)||!Number.isInteger(qty)||qty<=0||!Number.isFinite(limit)||limit<=0)return false;s.orders??=[];if(s.orders.filter(x=>x.status==='Open').length>=30)return false;s.orders.push({key:s.nextId++,id,ticker:c.ticker,side,qty,limit,expires:s.day+days,status:'Open',fund:!!fund});return true;}
function tradeQuote(s,id,q,fund=false){let c=s.companies.find(c=>c.id===id),a=fund?s.fund:s;if(!a||!c||!c.alive||!Number.isInteger(q)||q===0)return null;let qty=Math.abs(q),owned=(s.holdings[id]||0)+(s.fund?.holdings[id]||0)+s.people.filter(p=>p.company===id).reduce((v,p)=>v+p.shares,0),float=Math.max(0,Math.floor(c.shares-owned)),volume=Math.max(100,Math.floor(c.shares*(.0015+c.vol*.15))),limit=Math.max(0,Math.floor(volume*4)-(a.dayVol&&a.dayVol.day===s.day?a.dayVol[id]||0:0));let cut=fund?1-fundTraderCut(s):1,crowd=fund?1+Math.min(3,fundAum(s)/(20e6*(s.costIndex||1))):1,impact=clamp(Math.sqrt(qty/volume)*c.vol*.38*crowd,.0002,.10)*cut,spread=(.0008+c.vol*.015)*cut,fill=c.price*(q>0?1+spread+impact:1-spread-impact),total=fill*qty;return {fill,total,impact,volume,float,limit,eligible:marketOpen(s)&&qty<=limit&&(q>0?qty<=float&&total<=a.cash:qty<=(a.holdings[id]||0)-(fund?0:optPledged(s,id)))};}
function trade(s,id,q,fund=false){let c=s.companies.find(c=>c.id===id),a=fund?s.fund:s,t=tradeQuote(s,id,q,fund);if(!t?.eligible)return false;a.basis??={};let old=a.holdings[id]||0,cost=t.total*Math.sign(q),realized=q<0?(t.fill-(a.basis[id]||0))*-q:0;if(q>0)a.basis[id]=((a.basis[id]||0)*old+cost)/(old+q);a.cash-=cost;a.holdings[id]=old+q;a.dayVol=a.dayVol&&a.dayVol.day===s.day?a.dayVol:{day:s.day};a.dayVol[id]=(a.dayVol[id]||0)+Math.abs(q);if(!a.holdings[id])delete a.basis[id];if(!fund){a.basisDay??={};if(q>0&&!old)a.basisDay[id]=s.day;if(q<0){if(realized<0)s.taxLoss=(s.taxLoss||0)-realized;else if(realized>0){let off=Math.min(s.taxLoss||0,realized);s.taxLoss=(s.taxLoss||0)-off;let rate=s.day-(a.basisDay[id]??s.day)>365?.15:.24,tx=(realized-off)*rate;if(tx>0){a.cash-=tx;s.taxes+=tx;book(s,'out','Taxes',tx)}}if(!a.holdings[id])delete a.basisDay[id]}}if(fund){a.tradeCost=(a.tradeCost||0)+Math.abs(t.fill-c.price)*Math.abs(q);a.tradeVol=(a.tradeVol||0)+t.total}a.realizedPnl=(a.realizedPnl||0)+realized;a.trades??=[];a.trades.push({day:s.day,id,ticker:c.ticker,qty:q,fill:t.fill,realized});a.trades=a.trades.slice(-200);pFlow(a,q*c.price);c.price*=1+Math.sign(q)*t.impact*.25;c.history[c.history.length-1]=c.price;log(s,(q>0?'Bought ':'Sold ')+Math.abs(q)+' '+c.ticker+' @ $'+t.fill.toFixed(2));return true;}
/* ---------- v0.15: personal ledger, credit, index fund, automation ---------- */
const calDate=day=>new Date(Date.UTC(2024,0,1+day));
const monthKey=day=>{let d=calDate(day);return d.getUTCFullYear()*12+d.getUTCMonth()};
// Records personal cash moving in or out by category, by calendar month.
// Transfers between the player's own accounts and asset purchases are not booked.
function book(s,dir,cat,amount){
  if(!(amount>1e-9))return;
  let L=(s.ledger??=[]),k=monthKey(s.day),m=L[L.length-1];
  if(!m||m.k!==k){m={k,in:{},out:{}};L.push(m);if(L.length>60)L.shift();}
  m[dir][cat]=(m[dir][cat]||0)+amount;
}
const ledgerTotal=(m,dir)=>Object.values(m?.[dir]||{}).reduce((a,b)=>a+b,0);
const PASSIVE=['Dividends','Interest','Rent'];
function passiveCoverage(s){let m=(s.ledger||[]).filter(x=>x.k<monthKey(s.day)).at(-1);if(!m)return 0;let out=ledgerTotal(m,'out');let passive=PASSIVE.reduce((v,k)=>v+(m.in[k]||0),0);return out>0?passive/out:0}

const promotionLevels=['','Senior ','Lead ','Principal '];
function promoteTitle(name){
  let base=String(name).replace(/^((Senior|Lead|Principal) )+/,''),m=String(name).match(/^(Senior|Lead|Principal) /),level=m?promotionLevels.indexOf(m[1]+' '):0;
  return promotionLevels[Math.min(3,level+1)]+base;
}

// Credit score (300-850): on-time history, utilization, missed payments and property distress.
function creditScore(s){
  let c=s.creditFile??={missed:0,history:0};
  let income=(s.job?.pay||0)*260+(active(s)?.salary||0);
  let util=s.debt/Math.max(2000,income*.3);
  let score=620+Math.min(130,c.history/365*26)+Math.min(40,s.experience/365*8)-Math.min(160,c.missed*55)-Math.min(120,util*70)+(s.properties.some(p=>p.loan>0)?15:0)-(s.properties.some(p=>(p.distressDays||0)>0)?70:0);
  return Math.round(clamp(score,300,850));
}
const creditBand=v=>v>=800?'Exceptional':v>=740?'Very good':v>=670?'Good':v>=580?'Fair':'Poor';
function creditSpread(s){return clamp((740-creditScore(s))/100*.012,-.004,.04)}
function credit(s){
  let c=creditLegacy(s),score=creditScore(s);
  let rate=s.market.rate+.025+clamp((760-score)/100*.035,-.01,.12);
  let limit=Math.max(0,(c.limit+s.debt)*clamp((score-500)/250,0,1.2)-s.debt);
  return {...c,rate,limit,score};
}
function minimumPayment(s){return s.debt>.01?Math.min(s.debt,Math.max(25*(s.costIndex||1),s.debt*.03)):0}
function studentPayment(s){return s.studentDebt>.01&&!s.study?Math.min(s.studentDebt,Math.max(25*(s.costIndex||1),s.studentDebt*.01)):0}

// Index fund: a low-cost fund that tracks the broad market index.
const indexPrice=s=>(s.market.index||1000)/10;
const pFlow=(a,v)=>{if(a&&Number.isFinite(v))a.pFlow=(a.pFlow||0)+v};
function investedValue(s,a){let v=Object.entries(a.holdings||{}).reduce((t,[id,q])=>t+q*(s.companies.find(x=>x.id===id)?.price||0),0);return v+(a.index?.units||0)*indexPrice(s)}
// Time-weighted performance: deposits and purchases are flows, not gains.
function perfDay(s){for(const a of [s,s.fund]){if(!a)continue;let p=a.perf??={twr:1,eq:investedValue(s,a),gain:0,since:s.day,idx0:indexPrice(s)},eq=investedValue(s,a),flow=a.pFlow||0;a.pFlow=0;if(p.eq>1){let adj=eq-flow;p.twr*=Math.max(.01,adj/p.eq);p.gain+=adj-p.eq}p.eq=eq}}
const indexValue=s=>(s.index?.units||0)*indexPrice(s);
function investIndex(s,amount,from='cash'){
  if(!Number.isFinite(amount)||amount<=0)return false;
  if(from==='cash'&&amount>s.cash+1e-9)return false;
  if(from==='cash')s.cash-=amount;
  let x=s.index??={units:0,cost:0};x.units+=amount*(1-.0005)/indexPrice(s);x.cost+=amount;pFlow(s,amount*(1-.0005));
  return true;
}
function sellIndex(s,amount){
  let x=s.index,value=indexValue(s);
  if(!x||!Number.isFinite(amount)||amount<=0||amount>value+1e-6)return false;
  let frac=Math.min(1,amount/value);x.cost*=1-frac;x.units*=1-frac;s.cash+=amount*(1-.0005);pFlow(s,-amount);
  if(x.units<1e-9){x.units=0;x.cost=0}
  return true;
}

// Payday automation: debt paydown, then auto-invest a share of net pay, then sweep extra cash to savings.
function runAutomation(s,net){
  let a=s.auto;if(!a)return;
  let buffer=Math.max(0,a.buffer??2000);
  if(a.payDebt&&s.debt>0){let pay=Math.min(s.debt,Math.max(0,s.cash-buffer));if(pay>0){s.cash-=pay;s.debt-=pay;book(s,'out','Debt payments',pay);}}
  if(a.investPct>0&&net>0){let amt=Math.min(net*clamp(a.investPct,0,1),Math.max(0,s.cash-buffer*.5));if(amt>1)investIndex(s,amt);}
  if(a.sweep&&s.cash>buffer){s.savings+=s.cash-buffer;s.cash=buffer;}
}

function playerFinanceDay(s){
  let c=s.creditFile??={missed:0,history:0};
  if(s.day%30===15){
    for(const [kind,due] of [['personal',minimumPayment(s)],['student',studentPayment(s)]]){
      if(due<=0)continue;
      let paid=takeCash(s,due);if(kind==='personal')s.debt-=paid;else s.studentDebt-=paid;book(s,'out','Debt payments',paid);
      if(paid<due-.01){c.missed+=1;c.lastMissed=s.day;mail(s,'Missed loan payment',`Your ${kind==='personal'?'personal loan':'student loan'} payment of $${Math.round(due).toLocaleString()} was not fully paid. Your credit score dropped to ${creditScore(s)}.`);}
    }
    c.missed*=.94;
  }
  if(s.day-(c.lastMissed??-999)>90)c.history+=(s.debt>1||s.studentDebt>1||s.properties.some(p=>p.loan>0))?1:.5;
  if(s.index?.units>0&&s.day%91===0){let dv=indexValue(s)*.016/4;s.cash+=dv;book(s,'in','Dividends',dv);}
  // Year in review on January 1.
  let d=calDate(s.day);
  s.yearStartDay??=s.day;s.yearStartWorth??=worth(s);
  if(d.getUTCMonth()===0&&d.getUTCDate()===1&&s.day>0&&s.lastReviewYear!==d.getUTCFullYear()-1){
    let y=d.getUTCFullYear()-1,months=(s.ledger||[]).filter(m=>Math.floor(m.k/12)===y),sum=dir=>{let o={};for(const m of months)for(const [k,v] of Object.entries(m[dir]))o[k]=(o[k]||0)+v;return o};
    let w=worth(s),ms=Object.entries(s.milestones||{}).filter(([,day])=>day>=s.yearStartDay&&day<s.day).map(([id])=>milestones.find(m=>m.id===id)?.name).filter(Boolean);
    let review={year:y,startWorth:s.yearStartWorth,endWorth:w,income:sum('in'),spending:sum('out'),milestones:ms,events:(s.eventHistory||[]).filter(e=>e.day>=s.yearStartDay&&e.day<s.day).length,partial:s.yearStartDay>0&&!(calDate(s.yearStartDay).getUTCMonth()===0&&calDate(s.yearStartDay).getUTCDate()===1),age:(s.startAge||18)+Math.floor(s.day/365),rank:null,job:s.job?.name||(active(s)?'CEO':s.study?'Student':'Unemployed'),score:creditScore(s)};
    (s.yearReviews??=[]).push(review);s.yearReviews=s.yearReviews.slice(-40);s.pendingReview=review.year;s.lastReviewYear=y;s.yearStartWorth=w;s.yearStartDay=s.day;
  }
}

function askRaise(s){
  if(!s.job)return null;
  if(s.day<(s.job.nextRaiseAsk||0))return {ok:false,text:'You asked recently. Wait until '+calDate(s.job.nextRaiseAsk).toISOString().slice(0,10)+'.'};
  s.job.startDay??=s.day;
  let tenure=s.day-s.job.startDay,chance=clamp(.18+Math.min(.3,tenure/900)+s.knowledge/300+s.reputation/250+bossBond(s)/450+((s.character??50)-50)/600+(s.satisfaction-50)/400-(s.market.unemployment-.045)*3,.05,.75);
  s.job.nextRaiseAsk=s.day+180;
  return eventRandom(s,()=>{
    if(rand(s)<chance){let r=.04+rand(s)*.08;s.job.pay=Math.round(s.job.pay*(1+r));s.raisesWon=(s.raisesWon||0)+1;mail(s,'Raise approved',`Your manager approved a ${(r*100).toFixed(1)}% raise. ${s.job.name} now pays $${s.job.pay}/workday.`);return {ok:true,text:'Raise approved: +'+(r*100).toFixed(1)+'%.',chance}}
    s.satisfaction=clamp(s.satisfaction-3,0,100);mail(s,'Raise request declined','Your manager said not this cycle. Tenure, knowledge and reputation improve your odds. You can ask again in six months.');return {ok:false,text:'Declined this time.',chance};
  });
}
function raiseChance(s){if(!s.job)return 0;let tenure=s.day-(s.job.startDay??s.day);return clamp(.18+Math.min(.3,tenure/900)+s.knowledge/300+s.reputation/250+bossBond(s)/450+((s.character??50)-50)/600+(s.satisfaction-50)/400-(s.market.unemployment-.045)*3,.05,.75)}

const scenarios={
  standard:{name:'Standard start',desc:'Age 18, no money, a high-school diploma.',apply:s=>{}},
  grad:{name:'College graduate',desc:'Age 22 with a bachelor’s degree, $1,500 and $28,000 of student loans.',apply:s=>{s.startAge=22;s.education='Bachelor’s degree';(s.credentials??=[]).push({name:'Bachelor’s degree',day:0});s.studentDebt=28000;s.cash=1500;s.knowledge=18;s.hadDebt=true}},
  hustler:{name:'Street-smart hustler',desc:'Age 24, $12,000 saved, four years of sales experience. Built to found a company.',apply:s=>{s.startAge=24;s.cash=12000;s.experience=900;s.fieldExperience={Sales:900};s.knowledge=12;s.reputation=6}},
  trust:{name:'Trust fund',desc:'Age 18 with $150,000 in savings. Easy mode.',apply:s=>{s.savings=150000;s.satisfaction=55;s.reputation=4}},
  rough:{name:'Rough start',desc:'Age 18 with $6,000 of personal debt and low morale. Hard mode.',apply:s=>{s.debt=6000;s.satisfaction=32;s.hadDebt=true}},
};
function applyScenario(s,key,name){let sc=scenarios[key]||scenarios.standard;sc.apply(s);s.scenario=key in scenarios?key:'standard';if(name)s.name=String(name).slice(0,40);s.log=[`Day 1: ${sc.name}. You are ${s.startAge||18}. Your financial journey begins.`];return s}

/* ---------- v0.14: life events, milestones and daily history ---------- */
const educationLevels=['High school','Trade certificate','Associate degree','Bachelor’s degree','MBA'];
function educationRank(name){return Math.max(0,educationLevels.indexOf(name))}
// Life events draw from their own stream so the market, world and existing
// regressions are unaffected by whether the player sees an event.
let eventDepth=0;
function eventRandom(s,fn){if(eventDepth>0)return fn();eventDepth++;let old=s.rng;s.rng=s.eventRng??((s.seed^0x51ed270b)>>>0);try{return fn()}finally{s.eventRng=s.rng;s.rng=old;eventDepth--}}
const liquid=s=>s.cash+s.savings;
const roundTo=(v,n=10)=>Math.max(n,Math.round(v/n)*n);
// Each event: when(s) gates eligibility, make(s) builds text and amounts,
// choices list label/detail, pick(s,e,i) applies the outcome. Choice index
// `fallback` is applied automatically if the player ignores the event.
const lifeEvents={
  car:{weight:3,when:s=>!!s.job,make:s=>{let cost=roundTo((350+rand(s)*900)*(s.costIndex||1));return {title:'Car trouble',text:`Your ride to work broke down on the way in. The mechanic quotes ${fmt(cost)} for the repair.`,cost,choices:[['Pay for the repair',`${fmt(cost)} from cash or savings`,liquid(s)>=cost],['Take public transit for a while','No cost · −6 life satisfaction',true]],fallback:1}},pick:(s,e,i)=>{if(i===0){takeCash(s,e.cost);s.expenseTotal+=e.cost;return 'Repaired. Back on the road.'}s.satisfaction=clamp(s.satisfaction-6,0,100);return 'You adjusted to the bus schedule.'}},
  refund:{weight:2,when:s=>s.taxes>800,make:s=>{let amount=roundTo(Math.min(s.taxes*.05,6000*(s.costIndex||1)));return {title:'Tax refund',text:`Your annual return found ${fmt(amount)} of over-withheld tax.`,amount,choices:[['Deposit to checking','Cash available immediately',true],['Send it to savings','Earns the savings rate',true]],fallback:0}},pick:(s,e,i)=>{s.taxes=Math.max(0,s.taxes-e.amount);if(i===1)s.savings+=e.amount;else s.cash+=e.amount;return fmt(e.amount)+' refunded.'}},
  friendStartup:{weight:2,when:s=>liquid(s)>=1500*(s.costIndex||1)&&s.day>90,make:s=>{let amount=roundTo(Math.min(liquid(s)*.2,6000*(s.costIndex||1)),100),biz=pick(s,['food truck','coffee cart','mobile app','barbershop','print shop','fitness studio']);return {title:'A friend’s startup',text:`A friend is opening a ${biz} and asks you to invest ${fmt(amount)} for a share of profits. Most small ventures fail; some pay back several times over within a year.`,amount,biz,choices:[['Invest '+fmt(amount),'Settles in about a year: big win, break even, or a total loss',liquid(s)>=amount],['Offer advice instead','+1 reputation',true],['Politely decline','No effect',true]],fallback:2}},pick:(s,e,i)=>{if(i===0){takeCash(s,e.amount);(s.scheduled??=[]).push({day:s.day+330+Math.floor(rand(s)*70),kind:'friendStartup',amount:e.amount,biz:e.biz});return 'Invested in the '+e.biz+'.'}if(i===1){s.reputation+=1;return 'Your friend appreciated the advice.'}return 'You passed.'}},
  medical:{weight:2,when:s=>s.day>30,make:s=>{let cost=roundTo((400+rand(s)*2600)*(s.costIndex||1)*(s.insurance?.health?.22:1)),low=credit(s).income<32000*(s.costIndex||1);return {title:'Unexpected medical bill',text:`An urgent-care visit left you with a ${fmt(cost)} bill${s.insurance?.health?' after insurance':''}.`,cost,low,choices:[['Pay in full',fmt(cost)+' from cash or savings',liquid(s)>=cost],['Payment plan','Adds '+fmt(cost*1.05)+' to personal debt',true],['Apply for financial assistance',low?'Low income: charity care covers the full bill':'Covers 25%; the rest goes on a payment plan',true]],fallback:2}},pick:(s,e,i)=>{if(i===0){takeCash(s,e.cost);s.expenseTotal+=e.cost;return 'Bill paid.'}if(i===2&&e.low)return 'Charity care covered the bill.';if(e.auto){let due=e.cost*.75,paid=takeCash(s,due);s.expenseTotal+=paid;return paid>=due-1e-6?'Assistance covered 25%; you paid the rest.':'Assistance covered 25%. You paid '+fmt(paid)+' and a hardship program forgave the remainder.'}let owed=i===1?e.cost*1.05:e.cost*.75*1.05;s.debt+=owed;s.hadDebt=true;return fmt(owed)+' added to a payment plan.'}},
  freelance:{weight:3,when:s=>s.experience>40||s.knowledge>8,make:s=>{let pay=roundTo((250+rand(s)*700+s.knowledge*12+Math.min(s.experience,1500)*.4)*(s.costIndex||1));return {title:'Freelance gig',text:`A former contact needs help with a weekend project and offers ${fmt(pay)}.`,pay,choices:[['Take the gig','+'+fmt(pay)+' · −3 satisfaction from the lost weekend',true],['Pass','Keep your weekend',true]],fallback:1}},pick:(s,e,i)=>{if(i===1)return 'You enjoyed the weekend off.';s.cash+=e.pay;s.wages+=e.pay;s.satisfaction=clamp(s.satisfaction-3,0,100);s.experience+=2;return 'Earned '+fmt(e.pay)+'.'}},
  mixer:{weight:2,when:s=>s.day>45,make:s=>{let cost=roundTo(120*(s.costIndex||1));return {title:'Industry mixer',text:`Local investors and executives are meeting downtown. Tickets are ${fmt(cost)}.`,cost,choices:[['Attend',fmt(cost)+' · +reputation, +deal network, a new contact',s.cash>=cost],['Skip it','No effect',true]],fallback:1}},pick:(s,e,i)=>{if(i===1)return 'You stayed in.';takeCash(s,e.cost,false);s.reputation+=1;s.dealNetwork=Math.min(100,(s.dealNetwork||0)+2);let p=pick(s,s.people.filter(p=>!p.deceased&&!p.ordinary));if(p){s.network[p.id]=Math.min(100,(s.network[p.id]||0)+8);return 'You met '+p.name+'.'}return 'Good conversations all night.'}},
  inheritance:{weight:.5,when:s=>true,make:s=>{let amount=roundTo((2000+Math.pow(rand(s),3)*40000)*(s.costIndex||1),100);return {title:'An unexpected inheritance',text:`A distant relative left you ${fmt(amount)} in their will.`,amount,choices:[['Accept it',fmt(amount)+' to checking',true],['Donate half to charity',fmt(amount/2)+' to you · +3 reputation · +6 satisfaction',true]],fallback:0}},pick:(s,e,i)=>{if(i===1){s.cash+=e.amount/2;s.reputation+=3;s.satisfaction=clamp(s.satisfaction+6,0,100);return 'Half donated. The local paper noticed.'}s.cash+=e.amount;return fmt(e.amount)+' deposited.'}},
  phone:{weight:2,when:s=>true,make:s=>{let cost=roundTo(650*(s.costIndex||1));return {title:'Phone stolen',text:`Your phone was taken on the train. A replacement costs ${fmt(cost)}.`,cost,choices:[['Replace it',fmt(cost),liquid(s)>=cost],['Use an old phone','−3 satisfaction',true]],fallback:1}},pick:(s,e,i)=>{if(i===0){takeCash(s,e.cost);s.expenseTotal+=e.cost;return 'New phone, same number.'}s.satisfaction=clamp(s.satisfaction-3,0,100);return 'The old phone still works. Mostly.'}},
  course:{weight:2,when:s=>!!s.job&&s.experience>60,make:s=>{let cost=roundTo(900*(s.costIndex||1),50);return {title:'Certification offer',text:`Your manager suggests a weekend certification. You pay ${fmt(cost)}; completing it usually earns a raise.`,cost,choices:[['Enroll',fmt(cost)+' · +6% pay · +2 knowledge',liquid(s)>=cost],['Not now','No effect',true]],fallback:1}},pick:(s,e,i)=>{if(i===1||!s.job)return 'Maybe next year.';takeCash(s,e.cost);s.job.pay=Math.round(s.job.pay*1.06);s.knowledge=Math.min(100,s.knowledge+2);return 'Certified. Pay is now '+fmt(s.job.pay)+'/workday.'}},
  burnout:{weight:4,when:s=>!!s.job&&s.satisfaction<35,make:s=>({title:'Burnout warning',text:'Long hours and little downtime are catching up with you.',choices:[['Take a week of unpaid leave','Forfeit up to 5 days of accrued pay · +12 satisfaction',true],['Push through','−6 satisfaction · −1 reputation',true]],fallback:1}),pick:(s,e,i)=>{if(i===0){let lost=Math.min(s.payroll||0,(s.job?.pay||0)*5);s.payroll-=lost;s.wages-=lost;s.satisfaction=clamp(s.satisfaction+12,0,100);return 'You came back rested.'}s.satisfaction=clamp(s.satisfaction-6,0,100);s.reputation=Math.max(0,s.reputation-1);return 'You kept grinding.'}},
  landlord:{weight:2,when:s=>!!s.lease,make:s=>{let pay=roundTo(s.lease.rent*1.5);return {title:'Your building is being sold',text:`The new owner offers ${fmt(pay)} if you move out, or you can stay at an 8% higher rent.`,pay,choices:[['Take the buyout and move home','+'+fmt(pay)+' · lease ends',true],['Stay at the higher rent','Rent becomes '+fmt(s.lease.rent*1.08)+'/month',true]],fallback:1}},pick:(s,e,i)=>{if(!s.lease)return 'The sale fell through.';if(i===0){s.cash+=e.pay;s.lease=null;s.housing='family';return 'You moved back with family and banked the buyout.'}s.lease.rent*=1.08;return 'Rent increased.'}},
  bonus:{weight:2,when:s=>!!s.job&&s.experience>120,make:s=>{let amount=roundTo(s.job.pay*(4+rand(s)*8));return {title:'Performance bonus',text:`Your team beat its targets. Your bonus of ${fmt(amount)} gross will be paid on the next payday.`,amount,choices:[['Nice','Paid with your next pay statement',true]],fallback:0}},pick:(s,e)=>{s.payroll+=e.amount;s.payrollSources??={};s.payrollSources['Bonus']=(s.payrollSources['Bonus']||0)+e.amount;s.wages+=e.amount;return 'Bonus added to your next paycheck.'}},
  volunteer:{weight:1.5,when:s=>true,make:s=>({title:'Community volunteering',text:'A neighborhood group needs volunteers this weekend.',choices:[['Volunteer','+1 reputation · +4 satisfaction',true],['Skip','No effect',true]],fallback:1}),pick:(s,e,i)=>{if(i===1)return 'Maybe next time.';s.reputation+=1;s.satisfaction=clamp(s.satisfaction+4,0,100);return 'A rewarding weekend.'}},
  insiderTip:{weight:1.5,when:s=>!!s.job&&liquid(s)>=2000*(s.costIndex||1),make:s=>{let stake=roundTo(Math.min(liquid(s)*.25,12000*(s.costIndex||1)),100);return {title:'An insider tip',text:`A colleague at another firm hints at an unannounced acquisition and urges you to buy before Friday. Trading on inside information is illegal.`,stake,choices:[['Decline and walk away','+1 reputation',true],['Trade on it ('+fmt(stake)+')','Could pay well. Regulators catch about a third of these trades.',liquid(s)>=stake]],fallback:0}},pick:(s,e,i)=>{if(i===0){s.reputation+=1;return 'You kept your hands clean.'}let paid=takeCash(s,e.stake);if(rand(s)<.67){s.cash+=paid*1.45;return 'The deal was announced. You made '+fmt(paid*.45)+'.'}let fine=Math.min(liquid(s),paid*.5);takeCash(s,fine);s.reputation=Math.max(0,s.reputation-8);s.satisfaction=clamp(s.satisfaction-8,0,100);mail(s,'Regulatory penalty','The trade was flagged. Your stake of '+fmt(paid)+' was confiscated and you paid a '+fmt(fine)+' fine.');return 'You were caught. The stake and a fine are gone.'}},
  wedding:{weight:1.5,when:s=>s.day>300,make:s=>{let gift=roundTo(250*(s.costIndex||1));return {title:'Wedding invitation',text:`A close friend is getting married out of town. Travel and a gift come to about ${fmt(gift)}.`,gift,choices:[['Attend','−'+fmt(gift)+' · +7 satisfaction',liquid(s)>=gift],['Send your regrets','−2 satisfaction',true]],fallback:1}},pick:(s,e,i)=>{if(i===0){takeCash(s,e.gift);s.satisfaction=clamp(s.satisfaction+7,0,100);return 'A great weekend with old friends.'}s.satisfaction=clamp(s.satisfaction-2,0,100);return 'You sent a card.'}},
  scholarship:{weight:4,when:s=>!!s.study&&s.studentDebt>500,make:s=>{let amt=roundTo(Math.min(s.studentDebt,(2000+rand(s)*6000)*(s.costIndex||1)),100);return {title:'Scholarship awarded',text:`Your grades earned a ${fmt(amt)} merit scholarship.`,amt,choices:[['Apply it to my student loans','−'+fmt(amt)+' student debt',true]],fallback:0}},pick:(s,e)=>{s.studentDebt=Math.max(0,s.studentDebt-e.amt);return 'Student debt reduced by '+fmt(e.amt)+'.'}},
  roommate:{weight:1.5,when:s=>!!s.lease&&!s.lease.roommate,make:s=>({title:'Looking for a roommate?',text:`A coworker needs a place and offers to cover 40% of your ${fmt(s.lease.rent)} rent.`,choices:[['Take the roommate','Rent drops to '+fmt(s.lease.rent*.6)+'/month · −5 satisfaction',true],['Keep your own space','No change',true]],fallback:1}),pick:(s,e,i)=>{if(i===1||!s.lease)return 'You kept the place to yourself.';s.lease.rent*=.6;s.lease.roommate=true;s.satisfaction=clamp(s.satisfaction-5,0,100);return 'Rent cut by 40%.'}},
  tenantDamage:{weight:2,when:s=>s.properties.some(p=>!p.primary&&(p.units||[]).some(u=>u.tenant)),make:s=>{let p=s.properties.find(p=>!p.primary&&(p.units||[]).some(u=>u.tenant)),cost=roundTo(p.value*.006,50);return {title:'Burst pipe at '+p.name,text:`A tenant reports water damage. A proper repair costs ${fmt(cost)}.`,cost,pid:p.listingId||p.name,choices:[['Repair it properly',fmt(cost),liquid(s)>=cost],['Patch it cheaply','Condition becomes “Needs work” (higher upkeep)',true]],fallback:1}},pick:(s,e,i)=>{let p=s.properties.find(x=>(x.listingId||x.name)===e.pid);if(!p)return 'The property was sold.';if(i===0){takeCash(s,e.cost);p.maintenanceTotal=(p.maintenanceTotal||0)+e.cost;p.costTotal=(p.costTotal||0)+e.cost;if(p.condition==='Needs work')p.condition='Good';return 'Repaired. The tenant is happy.'}p.condition='Needs work';return 'Patched for now.'}},
  marketPanic:{weight:6,when:s=>{let h=(s.marketHistory||[]).slice(-12).map(x=>x.index);return h.length>3&&(s.market.index||1000)<Math.max(...h)*.85&&(indexValue(s)>500||Object.values(s.holdings).some(q=>q>0))},make:s=>{let buy=roundTo(Math.max(0,s.cash*.25),10);return {title:'Markets in free fall',text:`The broad market is down more than 15% from its recent high. Headlines are grim and your portfolio is red.`,buy,choices:[['Hold steady','+1 knowledge',true],['Buy the dip','Invest '+fmt(buy)+' of cash in the index fund',buy>=10],['Sell your index fund','Lock in today’s price',indexValue(s)>1]],fallback:0}},pick:(s,e,i)=>{if(i===1&&s.cash>=e.buy){investIndex(s,e.buy);s.knowledge=Math.min(100,s.knowledge+1);return 'You bought the dip.'}if(i===2&&indexValue(s)>1){sellIndex(s,indexValue(s));return 'You sold your index fund.'}s.knowledge=Math.min(100,s.knowledge+1);return 'You held your nerve.'}},
  poach:{weight:3,when:s=>{let b=active(s);return b&&b.staff&&Object.values(b.staff).some(x=>x>0)},make:s=>{let b=active(s),dept=Object.entries(b.staff).sort((a,c)=>c[1]-a[1])[0][0],cost=roundTo(b.wage*(departmentWages[dept]||1)*.35,100);return {title:'Rival poaching your team',text:`A competitor is recruiting one of ${b.name}’s best ${dept} people. Matching the offer costs ${fmt(cost)} in retention pay.`,cost,dept,bizId:b.id,choices:[['Pay the retention bonus',fmt(cost)+' from company cash',b.cash>=cost],['Let them go','−1 '+dept+' headcount · small efficiency loss',true]],fallback:1}},pick:(s,e,i)=>{let b=s.businesses.find(x=>x.id===e.bizId);if(!b||b.failed||b.sold)return 'The situation resolved itself.';if(i===0&&b.cash>=e.cost){b.cash-=e.cost;b.cashFlow.operating-=e.cost;return 'They stayed.'}if(b.staff[e.dept]>0){b.staff[e.dept]--;b.employees=Math.max(1,b.employees-1);}b.efficiency=clamp((b.efficiency||1)*.985,.8,2.2);return 'They left for the competitor.'}},
  press:{weight:2,when:s=>!!active(s),make:s=>{let b=active(s);return {title:'Press feature request',text:`A business reporter wants to profile ${b.name}.`,bizId:b.id,choices:[['Do the interview','+brand and a burst of new customers',true],['Decline','No effect',true]],fallback:1}},pick:(s,e,i)=>{let b=s.businesses.find(x=>x.id===e.bizId);if(i===1||!b||b.failed||b.sold)return 'No story ran.';setupBusiness(s,b);b.brand=clamp(b.brand+.06,.08,1.5);let v=Math.max(2000,b.demand*.05);b.cohorts.push({id:s.nextId++,value:v,expires:s.day+businessModel(b).term,source:'Press coverage'});syncDemand(b);s.reputation+=1;return 'The story ran. New customers came in.'}},
};
function fmt(v){return '$'+Math.round(v).toLocaleString('en-US')}
function annualReview(s){
  if(!s.job||s.study||active(s)||!(s.job.pay>0)||s.day<200)return;
  let perf=erand(s),roll=erand(s),u=s.market.unemployment,pay0=s.job.pay,name=s.job.name;
  if(perf<.1&&(roll<.35||u>.065)||u>.07&&roll<.04){let sev=Math.round(pay0*10);s.cash+=sev;book(s,'in','Severance',sev);s.job=null;s.satisfaction=clamp(s.satisfaction-8,0,100);mail(s,'Laid off',`${name} cut your role. You received ${fmt(sev)} in severance. Applications are open in Career.`);log(s,'Laid off from '+name);return}
  if(perf>.85){let r=.06+erand(s)*.05;s.job.pay=Math.round(pay0*(1+r));s.satisfaction=clamp(s.satisfaction+4,0,100);mail(s,'Pay increase',`A strong review brought a ${(r*100).toFixed(1)}% raise. ${name} now pays $${s.job.pay}/workday.`)}
  else if(perf>.35){let r=.015+erand(s)*.035;s.job.pay=Math.round(pay0*(1+r));mail(s,'Pay increase',`A solid review brought a ${(r*100).toFixed(1)}% raise. ${name} now pays $${s.job.pay}/workday.`)}
  else if(perf<.12){s.satisfaction=clamp(s.satisfaction-4,0,100);mail(s,'Review warning','Your review was poor. No raise this year, and your manager wants to see improvement.')}
}
function lifeDay(s){
  s.scheduled??=[];
  if(s.day%365===200)annualReview(s);
  for(const x of s.scheduled.filter(x=>x.day<=s.day)){
    if(x.kind==='friendStartup'){let roll=eventRandom(s,()=>rand(s)),mult=roll<.33?2.5+roll*3:roll<.58?1:0,back=x.amount*mult;s.cash+=back;book(s,'in','Life events',back);mail(s,'Friend’s '+x.biz+' update',mult>1?`It took off. Your ${fmt(x.amount)} stake returned ${fmt(back)}.`:mult===1?`It broke even. Your ${fmt(x.amount)} came back.`:`It closed. Your ${fmt(x.amount)} stake was lost.`);}
  }
  s.scheduled=s.scheduled.filter(x=>x.day>s.day);
  if(s.pendingEvent&&s.day>=s.pendingEvent.expires)resolveEvent(s,s.pendingEvent.fallback,true);
  if(s.lifeEvents)relationsDay(s);
  if(s.lifeEvents&&!s.pendingEvent&&(s.scheduledEvents||[]).length){let due=s.scheduledEvents.find(x=>x.day<=s.day);if(due){s.scheduledEvents=s.scheduledEvents.filter(x=>x!==due);eventRandom(s,()=>spawnEvent(s,due.key,due.params))}}
  if(s.lifeEvents&&!s.pendingEvent&&s.day>=(s.nextEventDay??30))eventRandom(s,()=>{
    s.nextEventDay=s.day+Math.round((22+Math.floor(rand(s)*40))*(1+wealthTier(s)*.18));
    let recent=(s.eventHistory||[]).slice(0,30).map(x=>x.key),cats=(s.eventHistory||[]).slice(0,3).map(x=>EV_META[x.key]?.cat);
    let pool=Object.entries(lifeEvents).filter(([k,e])=>!e.forced&&k!==s.lastEventKey&&e.when(s)).map(([k,e])=>[k,e.weight*(recent.includes(k)?.2:1)*evFactor(s,k,cats)]),total=pool.reduce((v,[,w])=>v+w,0),r=rand(s)*total;
    for(const [key,w] of pool){r-=w;if(r<=0){spawnEvent(s,key);let pe=s.pendingEvent;if(pe&&EV_SILENT.has(pe.key)&&pe.cost>0&&pe.cost<=Math.max(30*(s.costIndex||1),liquid(s)*.0012)&&pe.choices[0].ok){pe.silent=true;resolveEvent(s,0,true)}break;}}
  });
  s.hadDebt||=s.debt>1||s.studentDebt>1;
  let w=worth(s);s.daily??=[];s.daily.push([s.day,Math.round(w),Math.round(s.cash+s.savings)]);if(s.daily.length>1100)s.daily.splice(0,s.daily.length-1100);
  s.peakWorth=Math.max(s.peakWorth||0,w);
  checkMilestones(s,w);
  v23Day(s);v24Day(s);
}
function resolveEvent(s,i,auto=false){
  let e=s.pendingEvent;if(!e)return null;let def=lifeEvents[e.key],c=e.choices[i];
  if(!def||!c)return null;
  // Re-check affordability at resolution: cash may have changed since the event appeared.
  if(!auto&&!c.ok)return null;
  if(!auto&&c.cost&&liquid(s)<c.cost)return null;
  if(e.cost&&i===0&&['car','medical','phone','course','tenantDamage'].includes(e.key)&&liquid(s)<e.cost)return null;
  if(e.key==='insiderTip'&&i===1&&liquid(s)<e.stake)return null;
  if(e.key==='wedding'&&i===0&&liquid(s)<e.gift)return null;
  if(e.key==='friendStartup'&&i===0&&liquid(s)<e.amount)return null;
  if(e.key==='mixer'&&i===0&&s.cash<e.cost)return null;
  e.auto=auto;
  let before=s.cash+s.savings;
  let result=eventRandom(s,()=>def.pick(s,e,i));
  {let d=s.cash+s.savings-before;if(d>0)book(s,'in','Life events',d);else book(s,'out','Life events',-d);}
  s.pendingEvent=null;
  (s.eventHistory??=[]).unshift({day:s.day,key:e.key,title:e.title,choice:c.label,result,auto});s.eventHistory=s.eventHistory.slice(0,60);
  if(auto&&!e.silent)mail(s,e.title+' · resolved',`You didn't respond, so the default was applied: ${c.label}. ${result}`);
  return result;
}
/* ---------- v0.16: people, reputation and calendar life ---------- */
const relKinds={family:'Family',partner:'Partner',friend:'Friends',work:'Work',mentor:'Mentors',contact:'Network'};
const FEMALE=['Imani','Sienna','Callie','Noor','Beatriz','Yuki','Freya','Leila','Mara','Esme','Talia','Ingrid','Camila','Soren','Anika','Delia','Greta','Joss','Kira','Lucia','Marisol','Nadia','Odette','Paloma','Renata','Sabine','Tamsin','Vera','Wendy','Yara','Zora','Adaeze','Bianca','Carys','Dalia','Emi','Farah','Gia','Holly','Ines','Priya','Lena','Hana','Nora','Iris','Rosa','Zoe','Amara','Mina','Tess','Dana','Elena','Sophia','Maya','Clara','Victoria','Avery','Riley','Jordan','Casey'];
const MALE=['Andre','Bram','Caleb','Dario','Emeka','Finn','Gideon','Hamza','Ivan','Jonas','Kofi','Leon','Mikael','Nico','Oren','Pablo','Rafael','Silas','Tomas','Uriel','Viktor','Wes','Xavier','Yusuf','Zane','Anton','Bruno','Cyrus','Dev','Elias','Franco','Gus','Hector','Idris','Jude','Mateo','Omar','Diego','Theo','Kai','Eli','Felix','Luca','Hugo','Ravi','Marcus','Daniel','Julian','Noah','Sam','Alex','Jamie','Morgan','Taylor','Quinn'];
const FIRST=[...FEMALE,...MALE];
const FEMALE_ROLES=['Mother','Sister'],MALE_ROLES=['Father','Brother'];
const SURNAMES=[...last,'Alvarez','Nguyen','Okafor','Patel','Kowalski','Larsen','Brooks','Ibrahim','Santos','Fischer','Nakamura','Cohen','Abbott','Banerjee','Castillo','Delgado','Ellison','Faulkner','Grayson','Hollis','Iverson','Jensen','Khan','Lindqvist','Mbeki','Novak','Ortega','Pruitt','Quincy','Rinaldi','Soto','Tanaka','Underhill','Vasquez','Whitlock','Yamamoto','Zielinski','Adeyemi','Bishop','Calloway','Dunmore','Eriksen','Foster','Gallagher','Hartley','Imbert','Jovanovic','Kramer','Lombardi','Maddox','Nolan','Oyelaran','Prescott','Quigley','Rasmussen','Sandoval','Thorne','Voss','Wexler'];
const TRAITS=['warm','ambitious','funny','dependable','blunt','generous','private','adventurous','anxious','curious'];
const PRO_ROLES=['Venture investor','Hiring manager','Startup founder','Recruiter','Fund manager','Real estate agent','Accountant','Business reporter','Bank officer','Operations director'];
const HOBBIES=['Running club','Book club','Board game night','Pickup soccer','Cooking class','Climbing gym','Trivia team','Volunteer crew'];
const erand=s=>eventRandom(s,()=>rand(s));
const epick=(s,a)=>a[Math.floor(erand(s)*a.length)];
function usedNames(s){let u=new Set();for(const r of s.relations||[])u.add(r.name);for(const p of s.people||[])u.add(p.name);const f=s.fund;if(f){for(const x of [...(f.investors||[]),...(f.prospects||[]),...(f.staff||[])])u.add(x.name)}return u}
function freshName(s,gen){let u=usedNames(s),n=gen();for(let i=0;i<60&&u.has(n);i++)n=gen();if(u.has(n)){let k=2;while(u.has(n+' '+k))k++;n=n+' '+k}return n}
const scale=(s,v,n=5)=>roundTo(v*(s.costIndex||1),n);
const relById=(s,id)=>(s.relations||[]).find(r=>r.id===id);
const partnerOf=s=>(s.relations||[]).find(r=>r.kind==='partner');
const bump=(r,d)=>{r.bond=clamp(r.bond+d,0,100)};
const closeCount=s=>(s.relations||[]).filter(r=>r.bond>=60&&['family','friend','partner','mentor'].includes(r.kind)).length;
const bossRel=s=>s.job?(s.relations||[]).find(r=>r.boss&&r.employer===s.job.company):null;
const bossBond=s=>bossRel(s)?.bond||0;
function doyOf(day){let d=calDate(day);return Math.floor((Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())-Date.UTC(d.getUTCFullYear(),0,1))/864e5)}
function repTier(v){return v>=90?'Renowned':v>=65?'Prominent':v>=40?'Respected':v>=20?'Established':v>=8?'Emerging':'Unknown'}
function characterTier(v){return v>=85?'Beyond reproach':v>=65?'Trusted':v>=45?'Decent':v>=28?'Questionable':'Shady'}
function bondLabel(b){return b>=80?'Inseparable':b>=60?'Close':b>=35?'Friendly':b>=18?'Distant':'Fading'}
function addRep(s,d,why,kind='pro'){
  if(kind==='char')s.character=clamp((s.character??50)+d,0,100);else s.reputation=Math.max(0,(s.reputation||0)+d);
  (s.repLog??=[]).unshift({day:s.day,d:Math.round(d*10)/10,why,kind});s.repLog=s.repLog.slice(0,50);s._repSeen=s.reputation;
}
function networkScore(s){return (s.relations||[]).filter(r=>['work','mentor','contact'].includes(r.kind)).reduce((v,r)=>v+r.bond/100,0)}
function makePerson(s,kind,role,o={}){
  s.relations??=[];s.relId=(s.relId||0)+1;
  let name='';for(let i=0;i<8;i++){name=epick(s,FEMALE_ROLES.includes(role)?FEMALE:MALE_ROLES.includes(role)?MALE:FIRST)+' '+(o.surname||epick(s,SURNAMES));if(!s.relations.some(r=>r.name===name))break}
  let p={id:s.relId,name,kind,role,bond:o.bond??20,met:s.day,last:s.day,bday:Math.floor(erand(s)*365),age:o.age??(['friend','partner'].includes(kind)?Math.max(18,(s.startAge||18)+Math.floor(s.day/365)-3+Math.floor(erand(s)*8)):24+Math.floor(erand(s)*26)),trait:epick(s,TRAITS),flags:{},log:[],cd:{}};
  Object.assign(p,o.fields||{});s.relations.push(p);seedProfile(s,p);logRel(s,p,o.note||'You met.');return p;
}
function logRel(s,r,text){(r.log??=[]).unshift({day:s.day,text});r.log=r.log.slice(0,8)}
function ensureRelations(s){
  if(s.relations)return;s.relations=[];s.character??=50;
  let sur=epick(s,SURNAMES),base=s.startAge||18;s.familyName=sur;
  makePerson(s,'family','Mother',{surname:sur,bond:62+Math.floor(erand(s)*18),age:base+24+Math.floor(erand(s)*8),note:'Family.'});
  makePerson(s,'family','Father',{surname:sur,bond:56+Math.floor(erand(s)*20),age:base+25+Math.floor(erand(s)*9),note:'Family.'});
  if(erand(s)<.7)makePerson(s,'family',epick(s,['Sister','Brother']),{surname:sur,bond:48+Math.floor(erand(s)*25),age:Math.max(10,base-3+Math.floor(erand(s)*7)),note:'Family.'});
  makePerson(s,'friend',epick(s,['Childhood friend','Best friend','Old roommate']),{bond:54+Math.floor(erand(s)*18),note:'Old friends.'});
  if(erand(s)<.6)makePerson(s,'friend','High-school friend',{bond:42+Math.floor(erand(s)*14),note:'Old friends.'});
}
function touch(s,r){r.last=s.day;return ''}

/* Actions available for one person. Each entry says whether it can be done right now. */
function relActions(s,r){
  let out=[],now=s.day,L=liquid(s),k=r.kind,c=v=>scale(s,v);
  const add=(key,label,desc,cost=0,days=0,o={})=>{
    let cdKey=o.cd||key,cd=r.cd?.[cdKey]??0,why=o.block||'';
    if(!why&&cd>now)why='Again in '+(cd-now)+' day'+(cd-now>1?'s':'');
    if(!why&&cost>L)why='Needs '+fmt(cost);
    out.push({key,label,desc,cost,days,ok:!why,why,group:o.group||'time',cd:cdKey,cdDays:o.cdDays??0});
  };
  const married=r.stage==='married';
  add('call','Call','A quick catch-up. Free.',0,0,{cdDays:2});
  add('coffee','Coffee','Grab a coffee together.',c(30),1,{cdDays:4});
  if(k!=='contact')add('dinner','Dinner','A proper evening out.',c(95),1,{cdDays:9});
  if(['family','friend','partner','mentor'].includes(k))add('gift','Send a gift','Something thoughtful.',c(65),0,{cdDays:14});
  if(['family','friend'].includes(k))add('visit','Visit','Travel to see them. Takes two days.',c(180),2,{cdDays:21});
  if(k==='partner')add('date','Date night','Plan something special.',c(110),1,{cdDays:6});
  if(['family','friend','partner'].includes(k)){
    add('help1','Give '+fmt(c(100)),'Help with bills or a rough month.',c(100),0,{group:'give',cd:'help',cdDays:7});
    add('help2','Give '+fmt(c(500)),'A meaningful gift.',c(500),0,{group:'give',cd:'help',cdDays:7});
    add('help3','Give '+fmt(c(2000)),'Life-changing help.',c(2000),0,{group:'give',cd:'help',cdDays:7});
  }
  let need=n=>r.bond>=n?'':'Needs a closer bond ('+n+')';
  if(['mentor','work','friend','family'].includes(k))add('advice','Ask for advice','Career and money guidance. Builds knowledge.',0,0,{group:'ask',cdDays:30,block:need(30)});
  if(['work','mentor','friend','contact'].includes(k))add('referral','Ask for a referral','They put in a word with hiring managers for 45 days.',0,0,{group:'ask',cdDays:40,block:need(40)});
  if(['work','mentor','friend','contact','family'].includes(k))add('intro','Ask for an introduction','They connect you with someone useful from their circle.',0,0,{group:'ask',cdDays:20,block:need(35)});
  {let pf=profileOf(s,r);if(pf.employerId&&['family','friend','work','mentor','contact'].includes(k)&&!s.job&&!s.study)add('job','Ask about a job at '+pf.employer,'They may recommend you for an opening there.',0,0,{group:'ask',cdDays:60,block:need(30)});}
  if(s.fund&&!['partner'].includes(k))add('fund','Pitch your fund','Ask them to invest in '+s.fund.name+'. They may decline or start small.',0,0,{group:'ask',cdDays:45,block:need(25)});
  if(k==='partner'){
    let q=r.stage;
    if(q==='dating')add('official','Make it official','Become a couple.',0,0,{group:'milestone',block:need(50)});
    if(q==='together'||q==='engaged'){
      let housed=!!s.lease||s.properties.some(p=>p.primary);
      add('moveIn','Move in together','Share a home. Rent drops 40% if you rent.',0,0,{group:'milestone',block:r.flags.living?'Already living together':!housed?'You need your own place first':r.bond<60?'Needs a closer bond (60)':''});
    }
    if(q==='together')add('propose','Propose','Ring: '+fmt(c(2500))+'. They may say no.',c(2500),0,{group:'milestone',block:r.bond<78?'Needs a closer bond (78)':now-r.met<200?'You have not been together long enough':''});
    if(q==='engaged'){
      add('wedding0','Courthouse wedding','Quiet and simple.',c(600),1,{group:'milestone'});
      add('wedding1','Small wedding','Family and close friends.',c(7000),2,{group:'milestone'});
      add('wedding2','Big wedding','The whole circle.',c(24000),3,{group:'milestone'});
    }
    if(!married)add('breakup','End the relationship','This cannot be undone.',0,0,{group:'danger'});
  }
  return out;
}

const SAY=['filled you in on work and weekend plans.','shared some good news.','talked through a rough week with you.','told you about a new hobby.','asked how your plans are going.','caught you up on everyone else.'];
function relate(s,id,key){
  ensureRelations(s);
  let r=relById(s,id);if(!r)return {ok:false,text:'They are no longer in your life.'};
  let a=relActions(s,r).find(x=>x.key===(key.startsWith('introTo:')?'intro':key));if(!a)return {ok:false,text:'That is not available.'};if(!a.ok)return {ok:false,text:a.why};
  let t=r.trait,first=r.name.split(' ')[0];
  const g=b=>b*(t==='warm'?1.2:t==='private'?.85:1)*(r.bond>85?.5:r.bond>70?.75:1);
  let paid=0;if(a.cost>0){paid=takeCash(s,a.cost,true);book(s,'out','Social',paid)}
  let text='',before=r.bond;
  const basic={call:3,coffee:6,dinner:10,gift:8,visit:14,date:11};
  if(basic[key]!=null){
    bump(r,g(basic[key]));text=`${first} ${epick(s,SAY)}`;
    if(['coffee','dinner','visit','date'].includes(key))s.satisfaction=clamp(s.satisfaction+({coffee:1,dinner:2,visit:3,date:3})[key],0,100);
  }else if(key.startsWith('help')){
    let amt=paid;bump(r,Math.min(26,6+amt/scale(s,60,1)));s.satisfaction=clamp(s.satisfaction+1,0,100);
    r.given=(r.given||0)+amt;addRep(s,Math.min(1.2,.2+amt/scale(s,2500,1)),'Generosity','char');text=`${first} was moved by your generosity.`;
  }else if(key==='advice'){
    let gain=r.kind==='mentor'?1.2:r.kind==='work'?.6:.3;s.knowledge+=gain;bump(r,1);
    text=`${first} shared advice that sharpened your thinking. Knowledge +${gain.toFixed(1)}.`;
  }else if(key==='referral'){
    let chance=clamp(.35+r.bond/200+((s.character??50)-50)/250+(s.reputation||0)/300,.2,.92);
    if(erand(s)<chance){s.referral={from:r.id,name:r.name,expires:s.day+45,bonus:r.kind==='mentor'?.24:.18};bump(r,-3);text=`${first} will vouch for you for 45 days. Hiring chances +${Math.round(s.referral.bonus*100)} points.`;mail(s,'Referral secured',`${r.name} is putting in a word for you. Your hiring chances improve for 45 days.`,null,r.id)}
    else{bump(r,-2);text=`${first} does not know anyone hiring right now.`}
  }else if(key==='intro'){
    let t=networkOf(s,r,profileOf(s,r)).filter(x=>!((s.introCd||{})[x.id]>s.day))[0];
    if(!t){bump(r,-1);text=`${first} could not think of the right person this time.`}
    else text=attemptIntro(s,r,t).text;
  }else if(key.startsWith('introTo:')){
    let t=s.people.find(x=>x.id===+key.slice(8));if(!t){return {ok:false,text:'They are no longer available.'}}
    text=attemptIntro(s,r,t).text;
  }else if(key==='job'){
    let p=profileOf(s,r),f=knownFacts(s,r),roll=erand(s);
    if(!p.employerId){text=`${first} is not working anywhere that is hiring.`}
    else if(roll<f.hireChance){let o=offerFor(s,p.employerId,r.name);if(giveOffer(s,o,first)){bump(r,2);text=`${first} put in a good word. An offer for ${o.name} at ${p.employer} is in your Career page.`}else{text=`${first} could not find a role that fits your background right now.`}}
    else{bump(r,-1);text=`${first} asked around, but ${p.employer} has nothing for you right now.`}
  }else if(key==='fund'){
    let res=fundAskContact(s,r);text=res.text;if(!res.ok){return {ok:false,text}}
  }else if(key==='official'){
    r.stage='together';r.role='Partner';r.flags.since=s.day;bump(r,6);s.satisfaction=clamp(s.satisfaction+4,0,100);text=`You and ${first} are officially together.`;mail(s,'Relationship update',`You and ${r.name} are officially a couple.`,null,r.id);
  }else if(key==='moveIn'){
    r.flags.living=true;bump(r,6);s.satisfaction=clamp(s.satisfaction+3,0,100);
    if(s.lease&&!s.lease.roommate){s.lease.rent=Math.round(s.lease.rent*.6);s.lease.roommate='partner'}
    text=`${first} moved in. Sharing a home brings you closer.`;mail(s,'Moving in together',`${r.name} moved in with you.${s.lease?.roommate==='partner'?' Your rent dropped to '+fmt(s.lease.rent)+' a month.':''}`,null,r.id);
  }else if(key==='propose'){
    let yes=erand(s)<clamp(.55+r.bond/200,.5,.97);
    if(yes){r.stage='engaged';r.role='Fiancé(e)';bump(r,6);s.satisfaction=clamp(s.satisfaction+8,0,100);text=`${first} said yes. You are engaged.`;mail(s,'Engaged!',`${r.name} said yes.`,null,r.id)}
    else{bump(r,-15);s.satisfaction=clamp(s.satisfaction-6,0,100);text=`${first} was not ready. It hurt, and it will take time.`}
  }else if(key.startsWith('wedding')){
    let tier=+key.slice(7);r.stage='married';r.role='Spouse';s.spouse=r.id;r.flags.living=true;bump(r,[5,9,12][tier]);s.satisfaction=clamp(s.satisfaction+[8,12,15][tier],0,100);
    for(let o of s.relations)if(o.id!==r.id&&['family','friend'].includes(o.kind))bump(o,[1,5,8][tier]);
    if(s.lease&&!s.lease.roommate){s.lease.rent=Math.round(s.lease.rent*.6);s.lease.roommate='partner'}
    addRep(s,[.2,.6,1][tier],'Wedding','char');text=`You married ${first}.`;mail(s,'Married',`You and ${r.name} are married.`,null,r.id);
  }else if(key==='breakup'){
    s.relations=s.relations.filter(x=>x.id!==r.id);s.satisfaction=clamp(s.satisfaction-(r.stage==='engaged'?10:6),0,100);
    mail(s,'Relationship ended',`You and ${r.name} went separate ways.`);return {ok:true,text:`You and ${first} went separate ways.`,days:a.days,gone:true};
  }
  r.cd[a.cd]=s.day+a.cdDays;
  text+=touch(s,r);logRel(s,r,a.label+(a.cost?' ('+fmt(a.cost)+')':'')+(r.bond!==before?` · bond ${r.bond>before?'+':''}${Math.round(r.bond-before)}`:''));
  return {ok:true,text,days:a.days};
}

const MEET={
  event:{label:'Networking event',desc:'Meet investors, founders and hiring managers.',cost:120,days:1,cdDays:14},
  club:{label:'Join a club night',desc:'Hobby groups are where friendships start.',cost:45,days:1,cdDays:14},
  volunteer:{label:'Volunteer shift',desc:'Free. Builds character standing and community ties.',cost:0,days:1,cdDays:10},
  alumni:{label:'Alumni mixer',desc:'Reconnect with people from your school days.',cost:60,days:1,cdDays:30,needs:s=>/degree|MBA|certificate|diploma/i.test(s.education)&&!/^High school/.test(s.education)},
  dating:{label:'Dating app',desc:'Meet someone new.',cost:20,days:1,cdDays:21,needs:s=>!partnerOf(s)}
};
function meetOptions(s){return Object.entries(MEET).filter(([,m])=>!m.needs||m.needs(s)).map(([key,m])=>{let cd=(s.meetCd?.[key]??0),why='';let cost=scale(s,m.cost);if(cd>s.day)why='Again in '+(cd-s.day)+' days';else if(cost>liquid(s))why='Needs '+fmt(cost);else if((s.relations||[]).length>=40)why='Your circle is full';return {key,label:m.label,desc:m.desc,cost,days:m.days,ok:!why,why}})}
function meetPeople(s,key){
  ensureRelations(s);let m=MEET[key],o=meetOptions(s).find(x=>x.key===key);if(!m||!o)return {ok:false,text:'Not available.'};if(!o.ok)return {ok:false,text:o.why};
  if(o.cost>0){let paid=takeCash(s,o.cost,true);book(s,'out','Social',paid)}
  (s.meetCd??={})[key]=s.day+m.cdDays;let made=[],text='';
  if(key==='event'){let n=1+(erand(s)<.35?1:0);for(let i=0;i<n;i++)made.push(makePerson(s,'contact',epick(s,PRO_ROLES),{bond:14+Math.floor(erand(s)*9),note:'Met at a networking event.'}));s.dealNetwork=Math.min(100,(s.dealNetwork||0)+1.5);addRep(s,.5,'Networking event')}
  else if(key==='club'){if(erand(s)<.85)made.push(makePerson(s,'friend',epick(s,HOBBIES),{bond:20+Math.floor(erand(s)*9),note:'Met through a club.'}));s.satisfaction=clamp(s.satisfaction+2,0,100)}
  else if(key==='volunteer'){addRep(s,.9,'Volunteering','char');if(erand(s)<.4)made.push(makePerson(s,'friend','Volunteer crew',{bond:16+Math.floor(erand(s)*8),note:'Met volunteering.'}));s.satisfaction=clamp(s.satisfaction+2,0,100)}
  else if(key==='alumni'){if(erand(s)<.8)made.push(makePerson(s,'contact',epick(s,['Classmate','Alumni mentor','Fellow graduate']),{bond:18+Math.floor(erand(s)*10),note:'Met at an alumni mixer.'}))}
  else if(key==='dating'){if(erand(s)<.75)made.push(makePerson(s,'partner','Dating',{bond:24,fields:{stage:'dating'},note:'Matched on a dating app.'}))}
  text=made.length?'You met '+made.map(p=>p.name+' ('+p.role+')').join(' and ')+'.':(key==='dating'?'No spark this time.':'Nobody memorable this time.');
  if(made.length)mail(s,'New contact',text,null,made[0].id);
  return {ok:true,text,days:m.days,made:made.map(p=>p.id)};
}

function forfeitPay(s,days){
  if(!s.job||!(s.payroll>0))return 0;let loss=Math.min(s.payroll,s.job.pay*days);
  if(loss<=0)return 0;let f=(s.payroll-loss)/s.payroll;s.payroll-=loss;s.payroll=Math.max(0,s.payroll);
  if(s.payrollSources)for(let k of Object.keys(s.payrollSources))s.payrollSources[k]*=f;
  return loss;
}
function bondAll(s,kinds,d){for(let r of s.relations||[])if(kinds.includes(r.kind))bump(r,d)}
function relationsDay(s){
  ensureRelations(s);let doy=doyOf(s.day),year=calDate(s.day).getUTCFullYear();
  for(let r of s.relations.slice()){
    if(r.bday===doy)r.age++;
  }
  if(s.day>0&&s.day%365===0){
    let age=(s.startAge||18)+Math.floor(s.day/365),parents=s.relations.filter(r=>r.kind==='family'&&['Mother','Father'].includes(r.role)&&r.bond>=50);
    let gift=0;if(age<=32&&parents.length){gift=scale(s,60+erand(s)*140,10);s.cash+=gift;book(s,'in','Gifts',gift)}
    bondAll(s,['family'],1);if(gift)mail(s,'Family gift',`Family sent ${fmt(gift)} for your birthday.`);
  }
  if(s.day%7===3)relationsWeek(s);
  if(!s.pendingEvent){
    s.seasonal??={};let tryForce=key=>{if(s.seasonal[key+'@'+year])return;s.seasonal[key+'@'+year]=1;eventRandom(s,()=>{if(lifeEvents[key].when(s))spawnEvent(s,key)})};
    if(doy===104&&s.day>200)tryForce('taxSeason');
    else if(doy===353&&s.day>60)tryForce('holidays');
    else if(doy===60&&s.fund&&(s.fund.investors||[]).length)tryForce('fundAudit');
  }
}
function relationsWeek(s){
  let rels=s.relations;
  if(!s.job)s.relEmployer=null;
  else if(s.relEmployer!==s.job.company){
    s.relEmployer=s.job.company;let emp=s.companies.find(c=>c.id===s.job.company)?.name||'your employer';
    let boss=makePerson(s,'work','Manager',{bond:26+Math.floor(erand(s)*14),fields:{employer:s.job.company,boss:true},note:`Your manager at ${emp}.`});
    let co=makePerson(s,'work','Colleague',{bond:24+Math.floor(erand(s)*18),fields:{employer:s.job.company},note:`Met at ${emp}.`});
    mail(s,'Meet your new team',`${boss.name} is your manager at ${emp}, and ${co.name} sits near you. Early relationships shape how your career goes.`,null,boss.id);
  }
  let knowledgeGain=0;
  for(let r of rels.slice()){
    let k=r.kind,idle=s.day-r.last,decay=({family:.25,friend:.55,partner:.9,work:.7,mentor:.45,contact:.8})[k]||.5;
    if(r.stage==='married')decay=.3;if(idle<10)decay*=.3;
    if(r.employer!=null&&s.job?.company!==r.employer){decay*=1.6;if(!r.former){r.former=true;r.role='Former '+r.role.toLowerCase()}}
    else if(r.employer!=null&&s.job&&r.bond<55&&s.satisfaction>=25)bump(r,.7);
    let floor=r.stage==='married'?30:k==='family'?12:k==='friend'?8:0;
    r.bond=Math.max(floor,r.bond-decay);
    if(r.kind==='mentor'&&r.bond>=40)knowledgeGain+=.04;
    if(k==='partner'&&r.stage!=='married'&&r.bond<12){
      s.relations=s.relations.filter(x=>x.id!==r.id);s.satisfaction=clamp(s.satisfaction-(r.stage==='engaged'?10:6),0,100);
      mail(s,'Relationship ended',`You and ${r.name} drifted apart.`);
    }else if(['work','contact'].includes(k)&&r.bond<7&&idle>90){
      s.relations=s.relations.filter(x=>x.id!==r.id);
    }
  }
  s.knowledge+=knowledgeGain;
  let warm=s.relations.filter(r=>r.bond>=50&&['family','friend','partner'].includes(r.kind)).length,ties=s.relations.some(r=>r.bond>=35&&['family','friend','partner'].includes(r.kind));
  s.satisfaction=clamp(s.satisfaction+Math.min(.8,warm*.25)+((partnerOf(s)?.bond||0)>=55?.5:0)+(s.pet?.4:0)+((s.gymUntil||0)>s.day?.2:0)-(ties?0:.7),0,100);
  let seen=s._repSeen??s.reputation;
  if(Math.abs((s.reputation||0)-seen)>=.5){s.repLog??=[];s.repLog.unshift({day:s.day,d:Math.round((s.reputation-seen)*10)/10,why:'Business and market results',kind:'pro'});s.repLog=s.repLog.slice(0,50)}
  s._repSeen=s.reputation;
}

/* Events built on people and daily life */
const evCost=(s,v,n=5)=>scale(s,v,n);
const pickRel=(s,kinds,min=0)=>{let p=(s.relations||[]).filter(r=>kinds.includes(r.kind)&&r.bond>=min);return p.length?p[Math.floor(rand(s)*p.length)]:null};
const hasRel=(s,kinds,min=0)=>(s.relations||[]).some(r=>kinds.includes(r.kind)&&r.bond>=min);
const bondText=(r,d)=>`${r.name.split(' ')[0]} · bond ${d>0?'+':''}${d}`;
const moreEvents={
  taxSeason:{forced:true,weight:0,when:s=>Math.max(0,s.taxes-(s.taxMark||0))>400,make:s=>{
    let base=Math.max(0,s.taxes-(s.taxMark||0)),refund=rand(s)<.65,amount=roundTo(base*(refund?.01+rand(s)*.05:.01+rand(s)*.03),10);
    return refund?{title:'Tax refund',text:`Filing season. Your return shows ${fmt(amount)} over-withheld.`,refund,amount,choices:[['Deposit to checking','Available immediately',true],['Send it to savings','Earns the savings rate',true],['Pay down personal debt',s.debt>0?'Reduces what you owe':'You owe nothing, so it goes to checking',true]],fallback:0}
    :{title:'Taxes due',text:`Filing season. Your return shows you owe ${fmt(amount)}.`,refund,amount,choices:[['Pay it now',fmt(amount)+' from cash or savings',liquid(s)>=amount,amount],['Take a payment plan','Adds '+fmt(amount*1.05)+' to your personal debt',true]],fallback:1}},
    pick:(s,e,i)=>{s.taxMark=s.taxes;if(e.refund){if(i===1){s.savings+=e.amount;return `${fmt(e.amount)} went to savings.`}if(i===2&&s.debt>0){let p=Math.min(s.debt,e.amount);s.debt-=p;s.cash+=e.amount-p;return `${fmt(p)} paid down your debt.`}s.cash+=e.amount;return `${fmt(e.amount)} refunded.`}
      if(i===0){takeCash(s,e.amount);return `You paid ${fmt(e.amount)}.`}s.debt+=e.amount*1.05;return `You agreed to a payment plan.`}},
  holidays:{forced:true,weight:0,when:s=>s.day>60,make:s=>{let big=evCost(s,420),mid=evCost(s,160);return {title:'Holiday season',text:'The holidays are here. Family and friends are making plans.',big,mid,choices:[['Go all out','Gifts and travel · bonds +6 · +4 satisfaction',liquid(s)>=big,big],['Keep it modest','Cards and small gifts · bonds +3',liquid(s)>=mid,mid],['Skip the festivities','Free · family and friends bonds −3',true]],fallback:2}},
    pick:(s,e,i)=>{let d=[6,3,-3][i];bondAll(s,['family','friend','partner'],d);if(i===0){takeCash(s,e.big);s.satisfaction=clamp(s.satisfaction+4,0,100);return 'A warm holiday with everyone.'}if(i===1){takeCash(s,e.mid);s.satisfaction=clamp(s.satisfaction+1,0,100);return 'Small gifts and good company.'}s.satisfaction=clamp(s.satisfaction-1,0,100);return 'A quiet holiday. People noticed.'}},
  parking:{weight:2,when:s=>s.day>20,make:s=>{let c=evCost(s,65);return {title:'Parking ticket',text:`A ticket on your windshield: ${fmt(c)}.`,cost:c,choices:[['Pay it',fmt(c),liquid(s)>=c,c],['Contest it','Free to try. About 45% succeed; a loss adds a late fee.',true]],fallback:0}},
    pick:(s,e,i)=>{if(i===0){takeCash(s,e.cost);return 'Paid.'}if(rand(s)<.45)return 'The ticket was dismissed.';takeCash(s,Math.min(liquid(s),e.cost+evCost(s,25)));return 'You lost, and paid the fine plus a late fee.'}},
  speeding:{weight:1.5,when:s=>!!s.job,make:s=>{let c=evCost(s,240),school=evCost(s,90);return {title:'Speeding ticket',text:`You were clocked a little over the limit. The fine is ${fmt(c)}.`,cost:c,choices:[['Pay the fine',fmt(c),liquid(s)>=c,c],['Take traffic school',fmt(school)+' · keeps your record clean',liquid(s)>=school,school]],fallback:0}},
    pick:(s,e,i)=>{if(i===0){takeCash(s,e.cost);return 'Paid.'}takeCash(s,evCost(s,90));s.knowledge+=.2;return 'Class finished. Your record stays clean.'}},
  jury:{weight:1.5,when:s=>s.day>150,make:s=>({title:'Jury duty',text:'A summons arrived. Court is in session next week.',choices:[['Serve','Lose up to 3 days of pay · +character · +reputation',true],['Request a deferral','No effect now · small character cost',true]],fallback:1}),
    pick:(s,e,i)=>{if(i===1){addRep(s,-.4,'Dodged jury duty','char');return 'Deferred.'}let lost=forfeitPay(s,3);addRep(s,1.2,'Jury duty','char');addRep(s,.2,'Civic duty');s.satisfaction=clamp(s.satisfaction+1,0,100);return lost?`You served and gave up ${fmt(lost)} in pay.`:'You served.'}},
  wallet:{weight:1.5,when:s=>true,make:s=>({title:'A lost wallet',text:'You find a wallet on the sidewalk with an ID and cash in it.',choices:[['Return it','Character +2.5 · maybe a reward',true],['Keep the cash',`+${fmt(evCost(s,120))} · character −3`,true]],fallback:0}),
    pick:(s,e,i)=>{if(i===1){let c=evCost(s,120);s.cash+=c;addRep(s,-3,'Kept a lost wallet','char');return `You kept ${fmt(c)}. It sits uneasily.`}addRep(s,2.5,'Returned a lost wallet','char');s.satisfaction=clamp(s.satisfaction+2,0,100);if(rand(s)<.6){let c=evCost(s,40);s.cash+=c;return `The owner thanked you with ${fmt(c)}.`}return 'The owner was very grateful.'}},
  appliance:{weight:2.5,when:s=>s.properties.some(p=>p.primary),make:s=>{let c=evCost(s,450+rand(s)*700,10);return {title:'Appliance breakdown',text:`Your water heater failed. A replacement and install costs ${fmt(c)}.`,cost:c,choices:[['Replace it',fmt(c),liquid(s)>=c,c],['Patch it for now',fmt(c*.35)+' · −2 satisfaction',liquid(s)>=c*.35,c*.35]],fallback:1}},
    pick:(s,e,i)=>{if(i===0){takeCash(s,e.cost);return 'Fixed properly.'}takeCash(s,e.cost*.35);s.satisfaction=clamp(s.satisfaction-2,0,100);return 'A patch will hold for now.'}},
  utilities:{weight:2,when:s=>!!s.lease||s.properties.some(p=>p.primary),make:s=>{let c=evCost(s,120+rand(s)*180);return {title:'Utility bill spike',text:`A heat wave pushed your utilities up by ${fmt(c)} this month.`,cost:c,choices:[['Pay it',fmt(c),liquid(s)>=c,c],['Cut back',fmt(c*.5)+' · −2 satisfaction',liquid(s)>=c*.5,c*.5]],fallback:1}},
    pick:(s,e,i)=>{if(i===0){takeCash(s,e.cost);return 'Paid.'}takeCash(s,e.cost*.5);s.satisfaction=clamp(s.satisfaction-2,0,100);return 'It was a sweaty month.'}},
  flu:{weight:3,when:s=>!!s.job,make:s=>({title:'You caught the flu',text:'You woke up feverish. It is a workday.',choices:[['Stay home and rest','Lose up to 2 days of pay · +1 satisfaction',true],['Push through','−3 satisfaction · colleagues may notice',true]],fallback:1}),
    pick:(s,e,i)=>{if(i===0){let l=forfeitPay(s,2);s.satisfaction=clamp(s.satisfaction+1,0,100);return l?`You rested and gave up ${fmt(l)}.`:'You rested.'}s.satisfaction=clamp(s.satisfaction-3,0,100);let co=pickRel(s,['work']);if(co&&rand(s)<.35){bump(co,-3);addRep(s,-.4,'Came to work sick');return `${co.name.split(' ')[0]} caught it from you.`}return 'You got through the day.'}},
  pet:{weight:1.5,when:s=>!s.pet&&s.day>200&&liquid(s)>evCost(s,800),make:s=>{let c=evCost(s,300);return {title:'A pet needs a home',text:`A coworker’s cat had kittens, and one has your name on it. Adoption and supplies run ${fmt(c)}.`,cost:c,choices:[['Adopt','+6 satisfaction · a steady little boost',liquid(s)>=c,c],['Not right now','No change',true]],fallback:1}},
    pick:(s,e,i)=>{if(i===1)return 'Maybe another time.';takeCash(s,e.cost);s.pet={name:epick(s,['Mochi','Biscuit','Pixel','Juniper','Waffles','Pepper']),day:s.day};s.satisfaction=clamp(s.satisfaction+6,0,100);return `${s.pet.name} moved in.`}},
  vet:{weight:3,when:s=>!!s.pet,make:s=>{let c=evCost(s,150+rand(s)*700,10);return {title:`${s.pet.name} needs the vet`,text:`The vet recommends treatment: ${fmt(c)}.`,cost:c,choices:[['Full treatment',fmt(c),liquid(s)>=c,c],['Basic care only',fmt(c*.4)+' · −2 satisfaction',liquid(s)>=c*.4,c*.4]],fallback:1}},
    pick:(s,e,i)=>{if(i===0){takeCash(s,e.cost);return 'Treated, and on the mend.'}takeCash(s,e.cost*.4);s.satisfaction=clamp(s.satisfaction-2,0,100);return 'Basic care for now.'}},
  gym:{weight:2,when:s=>s.day>60&&(s.gymUntil||0)<s.day,make:s=>{let c=evCost(s,420);return {title:'Gym membership deal',text:`A neighborhood gym offers a year for ${fmt(c)}.`,cost:c,choices:[['Join for the year','Small steady boost to mood · +2 satisfaction now',liquid(s)>=c,c],['Skip it','No change',true]],fallback:1}},
    pick:(s,e,i)=>{if(i===1)return 'Skipped.';takeCash(s,e.cost);s.gymUntil=s.day+365;s.satisfaction=clamp(s.satisfaction+2,0,100);return 'You are a member for a year.'}},
  neighbor:{weight:1.5,when:s=>!!s.lease||s.properties.some(p=>p.primary),make:s=>({title:'Noisy neighbors',text:'The apartment next door has had loud parties all week.',choices:[['Talk to them','Character +1 · −1 satisfaction',true],['File a complaint','Character −1',true],['Put up with it','−2 satisfaction',true]],fallback:2}),
    pick:(s,e,i)=>{if(i===0){addRep(s,1,'Handled a dispute calmly','char');s.satisfaction=clamp(s.satisfaction-1,0,100);return 'They apologized.'}if(i===1){addRep(s,-1,'Filed a neighbor complaint','char');return 'The parties stopped. The hallway got chilly.'}s.satisfaction=clamp(s.satisfaction-2,0,100);return 'You wore earplugs.'}},
  garageSale:{weight:1.5,when:s=>s.day>120,make:s=>{let c=evCost(s,120+rand(s)*380,10);return {title:'Time to clear things out',text:'Your closet and garage are overflowing.',cash:c,choices:[['Hold a garage sale','+'+fmt(c)+' for a weekend of work',true],['Donate it all','Character +1.5 · +1 satisfaction',true]],fallback:0}},
    pick:(s,e,i)=>{if(i===0){s.cash+=e.cash;return `You made ${fmt(e.cash)}.`}addRep(s,1.5,'Donated belongings','char');s.satisfaction=clamp(s.satisfaction+1,0,100);return 'A load of belongings went to a good home.'}},
  scam:{weight:2,when:s=>liquid(s)>evCost(s,500),make:s=>({title:'A suspicious text',text:'A message says a package is held and asks you to click a link and confirm your card.',choices:[['Ignore and delete it','No effect · knowledge +0.1',true],['Click the link','Likely to cost you',true]],fallback:0}),
    pick:(s,e,i)=>{if(i===0){s.knowledge+=.1;return 'Deleted. Good instincts.'}let l=Math.min(liquid(s),evCost(s,180+rand(s)*500,10));takeCash(s,l);s.satisfaction=clamp(s.satisfaction-4,0,100);return `It was a scam. You lost ${fmt(l)}.`}},
  idTheft:{weight:1,when:s=>s.day>200,make:s=>({title:'Fraud alert',text:'Your bank flagged unfamiliar charges and a credit inquiry you did not make.',choices:[['Freeze credit and file a report','Free · −1 satisfaction · knowledge +0.3',true],['Ignore it','Risk losing money and credit standing',true]],fallback:0}),
    pick:(s,e,i)=>{if(i===0){s.satisfaction=clamp(s.satisfaction-1,0,100);s.knowledge+=.3;return 'You locked it down quickly.'}let l=Math.min(liquid(s),evCost(s,300+rand(s)*900,10));takeCash(s,l);(s.creditFile??={missed:0,history:0}).missed+=1;return `Thieves took ${fmt(l)} and your credit took a hit.`}},
  conference:{weight:2,when:s=>!!s.job&&s.experience>180,make:s=>{let c=evCost(s,700);return {title:'Industry conference',text:`A leading conference in your field has seats for ${fmt(c)} including travel.`,cost:c,choices:[['Attend','Knowledge +1.5 · reputation · new contacts',liquid(s)>=c,c],['Skip it','No change',true]],fallback:1}},
    pick:(s,e,i)=>{if(i===1)return 'You skipped it.';takeCash(s,e.cost);s.knowledge+=1.5;addRep(s,.8,'Conference');s.dealNetwork=Math.min(100,(s.dealNetwork||0)+2);let n=[];for(let k=0;k<2&&s.relations.length<40;k++)n.push(makePerson(s,'contact',epick(s,PRO_ROLES),{bond:16+Math.floor(rand(s)*8),note:'Met at an industry conference.'}));return n.length?'You met '+n.map(p=>p.name).join(' and ')+'.':'A productive trip.'}},
  projectLead:{weight:2,when:s=>!!s.job&&s.experience>150&&!!bossRel(s),make:s=>({title:'Lead a project?',text:'Your manager wants you to lead a high-visibility project. It is a lot of work and a big chance to shine.',choices:[['Lead it','Reputation + · −4 satisfaction · manager bond +, risk of failure',true],['Politely decline','No risk · manager bond −2',true]],fallback:1}),
    pick:(s,e,i)=>{let b=bossRel(s);if(i===1){if(b)bump(b,-2);return 'Your manager understood.'}s.satisfaction=clamp(s.satisfaction-4,0,100);if(rand(s)<.25+Math.max(0,(40-s.knowledge))/200){addRep(s,-1,'A project missed its target');if(b)bump(b,-6);return 'The project fell short. It stung.'}addRep(s,1.5,'Led a successful project');if(b)bump(b,8);return 'The project landed. Everyone noticed.'}},
  recruiter:{weight:2.5,when:s=>!!s.job&&s.experience>200,make:s=>({title:'A recruiter calls',text:'A recruiter says a competitor is hiring people with your background.',choices:[['Take the call','Hiring chances +15 points for 30 days',true],['Use it as leverage','Resets your raise cooldown · manager bond −3',true],['Not interested','No change',true]],fallback:2}),
    pick:(s,e,i)=>{if(i===0){s.referral={from:null,name:'A recruiter',expires:s.day+30,bonus:.15};return 'Your phone will be busy for a month.'}if(i===1){if(s.job)s.job.nextRaiseAsk=0;let b=bossRel(s);if(b)bump(b,-3);return 'You can ask for a raise right away.'}return 'You politely passed.'}},
  layoffs:{weight:2,when:s=>!!s.job&&s.market.unemployment>.05,make:s=>({title:'Layoff rumors',text:'Whispers say your department may be cut next quarter.',choices:[['Update your resume','Hiring chances +10 points for 30 days · −2 satisfaction',true],['Ask your manager','Honest answer depends on your relationship',!!bossRel(s)],['Keep your head down','No change',true]],fallback:2}),
    pick:(s,e,i)=>{if(i===0){s.referral={from:null,name:'Your updated resume',expires:s.day+30,bonus:.1};s.satisfaction=clamp(s.satisfaction-2,0,100);return 'You are ready if you need to move.'}if(i===1){let b=bossRel(s);if(b&&b.bond>=45){bump(b,3);return 'Your manager was candid and reassuring.'}if(b)bump(b,-2);return 'Your manager brushed you off.'}return 'You kept working.'}},
  coworkerSpat:{weight:2,when:s=>hasRel(s,['work']),make:s=>{let r=pickRel(s,['work']);return {title:`Tension with ${r.name.split(' ')[0]}`,text:`${r.name} took credit for part of your work in a meeting.`,relId:r.id,choices:[['Address it directly','Bond +4 · reputation + · −1 satisfaction',true],['Escalate to your manager','Bond −12 · character −1',true],['Let it go','−3 satisfaction',true]],fallback:2}},
    pick:(s,e,i)=>{let r=relById(s,e.relId);if(i===0){if(r)bump(r,4);addRep(s,.3,'Handled a conflict directly');s.satisfaction=clamp(s.satisfaction-1,0,100);return 'You cleared the air.'}if(i===1){if(r)bump(r,-12);addRep(s,-1,'Escalated a dispute','char');return 'It got resolved, but not warmly.'}s.satisfaction=clamp(s.satisfaction-3,0,100);return 'It still bothers you.'}},
  rumor:{weight:1.5,when:s=>s.day>200&&(!!s.job||(s.reputation||0)>8),make:s=>({title:'A rumor about you',text:'A rumor about your work is going around the office. It is not true.',choices:[['Address it openly','Reputation + · character + · −2 satisfaction',true],['Ignore it','Reputation −1.2',true],['Spread one back','Character −4 · +1 satisfaction',true]],fallback:1}),
    pick:(s,e,i)=>{if(i===0){addRep(s,.5,'Addressed a rumor');addRep(s,.5,'Addressed a rumor honestly','char');s.satisfaction=clamp(s.satisfaction-2,0,100);return 'People respected the directness.'}if(i===1){addRep(s,-1.2,'A rumor went unchallenged');return 'It faded, but it left a mark.'}addRep(s,-4,'Spread a rumor back','char');addRep(s,-.5,'Office feud');s.satisfaction=clamp(s.satisfaction+1,0,100);return 'It felt good for a day.'}},
  speaking:{weight:1.2,when:s=>(s.reputation||0)>=10,make:s=>({title:'Speaking invitation',text:'A local industry group asks you to give a talk next month.',choices:[['Accept','Reputation +2 · knowledge +0.5 · −2 satisfaction',true],['Decline','No change',true]],fallback:1}),
    pick:(s,e,i)=>{if(i===1)return 'You declined.';addRep(s,2,'Gave a talk');s.knowledge+=.5;s.satisfaction=clamp(s.satisfaction-2,0,100);if(s.relations.length<40){let n=makePerson(s,'contact',epick(s,PRO_ROLES),{bond:20,note:'Approached after your talk.'});return `Your talk went well. ${n.name} introduced themself afterward.`}return 'Your talk went well.'}},
  viral:{weight:1,when:s=>s.day>200,make:s=>({title:'Your post goes viral',text:'Something you wrote online is spreading fast.',choices:[['Enjoy it','Reputation +, with some risk of backlash',true],['Delete it','No change',true]],fallback:1}),
    pick:(s,e,i)=>{if(i===1)return 'Gone.';if(rand(s)<.3){addRep(s,-1.5,'Online backlash');s.satisfaction=clamp(s.satisfaction-3,0,100);return 'It turned into a pile-on.'}addRep(s,1.5,'A post went viral');s.satisfaction=clamp(s.satisfaction+2,0,100);return 'Thousands of new people know your name.'}},
  adviceAsk:{weight:1.5,when:s=>hasRel(s,['friend','family'],25)&&(indexValue(s)>200||Object.values(s.holdings).some(q=>q>0)),make:s=>{let r=pickRel(s,['friend','family'],25);return {title:`${r.name.split(' ')[0]} asks about investing`,text:`${r.name} knows you follow the markets and asks what to buy.`,relId:r.id,choices:[['Explain index funds honestly','Bond +3 · character +1',true],['Hype a hot pick','Bond +1 · it could backfire',true],['Say you are not an expert','No change',true]],fallback:2}},
    pick:(s,e,i)=>{let r=relById(s,e.relId);if(i===0){if(r)bump(r,3);addRep(s,1,'Gave honest advice','char');return 'They appreciated the honesty.'}if(i===1){if(r)bump(r,1);if(rand(s)<.35){if(r)bump(r,-10);addRep(s,-1,'Hyped a pick that fell','char');return 'The pick fell. They were not happy.'}return 'It worked out, this time.'}return 'Fair enough.'}},
  familyHelp:{weight:3,when:s=>hasRel(s,['family'],20)&&liquid(s)>evCost(s,600),make:s=>{let r=pickRel(s,['family'],20),c=evCost(s,300+rand(s)*1500,50);return {title:`${r.name.split(' ')[0]} needs help`,text:`${r.name} (${r.role.toLowerCase()}) is behind on bills and asks if you can help with ${fmt(c)}.`,relId:r.id,cost:c,choices:[['Give '+fmt(c),'Bond +14 · character +1',liquid(s)>=c,c],['Give half','Bond +7',liquid(s)>=c/2,c/2],['Say you cannot','Bond −8',true]],fallback:2}},
    pick:(s,e,i)=>{let r=relById(s,e.relId);if(i===0){takeCash(s,e.cost);if(r){bump(r,14);r.given=(r.given||0)+e.cost}addRep(s,1,'Helped family','char');return 'It meant everything to them.'}if(i===1){takeCash(s,e.cost/2);if(r){bump(r,7);r.given=(r.given||0)+e.cost/2}return 'They were grateful.'}if(r)bump(r,-8);if(r&&r.bond>55)addRep(s,-.5,'Turned family away','char');return 'The conversation was awkward.'}},
  friendMove:{weight:2,when:s=>hasRel(s,['friend'],20),make:s=>{let r=pickRel(s,['friend'],20),c=evCost(s,40);return {title:`${r.name.split(' ')[0]} is moving`,text:`${r.name} is moving apartments this weekend and needs hands.`,relId:r.id,choices:[['Help carry boxes','Bond +9 · −1 satisfaction',true],['Send pizza money',fmt(c)+' · bond +4',liquid(s)>=c,c],['Say you cannot make it','Bond −3',true]],fallback:2}},
    pick:(s,e,i)=>{let r=relById(s,e.relId);if(i===0){if(r)bump(r,9);s.satisfaction=clamp(s.satisfaction-1,0,100);return 'Sore arms, good friend.'}if(i===1){takeCash(s,evCost(s,40));if(r)bump(r,4);return 'Pizza was a hit.'}if(r)bump(r,-3);return 'They understood.'}},
  concert:{weight:2,when:s=>hasRel(s,['friend'],20)&&liquid(s)>evCost(s,300),make:s=>{let r=pickRel(s,['friend'],20),c=evCost(s,180);return {title:'Concert tickets',text:`${r.name} has two tickets to a show this weekend: ${fmt(c)} for your seat.`,relId:r.id,cost:c,choices:[['Go','Bond +8 · +5 satisfaction',liquid(s)>=c,c],['Pass','Bond −2',true]],fallback:1}},
    pick:(s,e,i)=>{let r=relById(s,e.relId);if(i===1){if(r)bump(r,-2);return 'Maybe next time.'}takeCash(s,e.cost);if(r)bump(r,8);s.satisfaction=clamp(s.satisfaction+5,0,100);return 'A night to remember.'}},
  anniversary:{weight:2.5,when:s=>{let p=partnerOf(s);return p&&['together','engaged','married'].includes(p.stage)},make:s=>{let p=partnerOf(s),big=evCost(s,220),small=evCost(s,40);return {title:'Your anniversary',text:`It is your anniversary with ${p.name.split(' ')[0]}.`,relId:p.id,choices:[['Splurge on a special night',fmt(big)+' · bond +14 · +3 satisfaction',liquid(s)>=big,big],['Cook dinner at home',fmt(small)+' · bond +7',liquid(s)>=small,small],['Let it slip','Bond −14 · −3 satisfaction',true]],fallback:2}},
    pick:(s,e,i)=>{let r=relById(s,e.relId);if(i===0){takeCash(s,evCost(s,220));if(r)bump(r,14);s.satisfaction=clamp(s.satisfaction+3,0,100);return 'An evening you will both remember.'}if(i===1){takeCash(s,evCost(s,40));if(r)bump(r,7);return 'Simple and sweet.'}if(r)bump(r,-14);s.satisfaction=clamp(s.satisfaction-3,0,100);return 'It did not go unnoticed.'}},
  argument:{weight:2,when:s=>!!partnerOf(s),make:s=>{let p=partnerOf(s);return {title:`An argument with ${p.name.split(' ')[0]}`,text:'A small disagreement about money and time turned into a real fight.',relId:p.id,choices:[['Talk it through','Bond +5 · −1 satisfaction',true],['Give each other space','Bond −2',true],['Storm out','Bond −10',true]],fallback:1}},
    pick:(s,e,i)=>{let r=relById(s,e.relId);if(i===0){if(r)bump(r,5);s.satisfaction=clamp(s.satisfaction-1,0,100);return 'You came out of it closer.'}if(i===1){if(r)bump(r,-2);return 'Things cooled down.'}if(r)bump(r,-10);s.satisfaction=clamp(s.satisfaction-2,0,100);return 'It will take a while to repair.'}},
  mentorOffer:{weight:3,when:s=>!!s.job&&s.experience>240&&!hasRel(s,['mentor']),make:s=>({title:'A mentor steps forward',text:'A senior leader who admires your work offers to mentor you.',choices:[['Accept','A mentor who boosts your knowledge over time',(s.relations||[]).length<40],['Politely decline','No change',true]],fallback:1}),
    pick:(s,e,i)=>{if(i===1)return 'You thanked them.';let m=makePerson(s,'mentor',epick(s,['Senior director','Retired executive','Industry veteran']),{bond:32,age:46+Math.floor(rand(s)*18),note:'Offered to mentor you.'});addRep(s,.5,'Found a mentor');return `${m.name} will guide you.`}},
  oldFriend:{weight:2,when:s=>s.day>120&&s.relations&&s.relations.length<30,make:s=>({title:'An old friend reaches out',text:'Someone from your past sends a message out of the blue: "Hey, it has been forever."',choices:[['Reconnect','A new friend in your circle',true],['Reply later','No change',true]],fallback:1}),
    pick:(s,e,i)=>{if(i===1)return 'You never replied.';let p=makePerson(s,'friend',epick(s,['Old classmate','Former teammate','Summer friend']),{bond:34,note:'Reconnected after years.'});s.satisfaction=clamp(s.satisfaction+2,0,100);return `You and ${p.name} picked up right where you left off.`}},
  introOffer:{weight:2.5,when:s=>hasRel(s,['work','mentor','friend','contact'],45)&&s.relations.length<40,make:s=>{let r=pickRel(s,['work','mentor','friend','contact'],45);return {title:`${r.name.split(' ')[0]} offers an introduction`,text:`${r.name} wants to introduce you to someone they think you should know.`,relId:r.id,choices:[['Meet them','A new professional contact · deal network +1.5',true],['Not now','Bond −1',true]],fallback:1}},
    pick:(s,e,i)=>{let r=relById(s,e.relId);if(i===1){if(r)bump(r,-1);return 'Maybe later.'}let n=makePerson(s,'contact',epick(s,PRO_ROLES),{bond:22,fields:{introducedBy:e.relId},note:`Introduced by ${r?.name||'a contact'}.`});s.dealNetwork=Math.min(100,(s.dealNetwork||0)+1.5);addRep(s,.2,'Introduction');return `You met ${n.name} (${n.role}).`}},
  reunion:{weight:1.5,when:s=>s.day>400&&hasRel(s,['family'],20),make:s=>{let c=evCost(s,160);return {title:'Family reunion',text:'The whole family is getting together this weekend.',cost:c,choices:[['Go','Family bonds +6 · +4 satisfaction · '+fmt(c),liquid(s)>=c,c],['Skip it','Family bonds −3',true]],fallback:1}},
    pick:(s,e,i)=>{if(i===1){bondAll(s,['family'],-3);return 'You were missed.'}takeCash(s,e.cost);bondAll(s,['family'],6);s.satisfaction=clamp(s.satisfaction+4,0,100);return 'A great weekend.'}},
  propertyTax:{weight:2,when:s=>s.properties.length>0,make:s=>{let v=s.properties.reduce((a,p)=>a+p.value,0),c=evCost(s,Math.min(v*.002,6000),10),fee=evCost(s,200);return {title:'Property tax reassessment',text:`The county raised its assessment. You owe an extra ${fmt(c)}.`,cost:c,fee,choices:[['Pay it',fmt(c),liquid(s)>=c,c],['Appeal',fmt(fee)+' fee · about 55% chance to win',liquid(s)>=fee,fee]],fallback:0}},
    pick:(s,e,i)=>{if(i===0){takeCash(s,e.cost);return 'Paid.'}takeCash(s,e.fee);if(rand(s)<.55)return 'Your appeal won. Nothing extra is owed.';takeCash(s,e.cost);return 'The appeal failed. You pay the original amount too.'}},
  storm:{weight:1.5,when:s=>s.properties.some(p=>p.primary),make:s=>{let h=s.properties.find(p=>p.primary),c=evCost(s,Math.min(h.value*.012,15000),10);return {title:'Storm damage',text:`A storm damaged your roof. Repairs are about ${fmt(c)}.`,cost:c,ins:!!s.insurance?.home,choices:[['File an insurance claim',s.insurance?.home?'You pay 30% · '+fmt(c*.3):'You have no home insurance',!!s.insurance?.home&&liquid(s)>=c*.3,c*.3],['Repair it yourself',fmt(c*.5)+' · risk of surprises',liquid(s)>=c*.5,c*.5]],fallback:s.insurance?.home?0:1}},
    pick:(s,e,i)=>{if(i===0){takeCash(s,e.cost*.3);return 'Insurance covered the rest.'}takeCash(s,e.cost*.5);if(rand(s)<.25){let x=Math.min(liquid(s),e.cost*.2);takeCash(s,x);return `You found more damage and spent another ${fmt(x)}.`}return 'The patch job held.'}},
  vacation:{weight:2,when:s=>!!s.job&&liquid(s)>evCost(s,1500),make:s=>{let big=evCost(s,1400),small=evCost(s,200);return {title:'Time for a vacation',text:'You have time off saved up. Where to?',choices:[['Take a real trip',fmt(big)+' · +9 satisfaction · closer to your partner',liquid(s)>=big,big],['A staycation',fmt(small)+' · +3 satisfaction',liquid(s)>=small,small],['Work through it','Reputation + · −2 satisfaction',true]],fallback:2}},
    pick:(s,e,i)=>{if(i===0){takeCash(s,evCost(s,1400));s.satisfaction=clamp(s.satisfaction+9,0,100);let p=partnerOf(s);if(p)bump(p,4);return 'You came back rested.'}if(i===1){takeCash(s,evCost(s,200));s.satisfaction=clamp(s.satisfaction+3,0,100);return 'A restful week at home.'}addRep(s,.3,'Always available');s.satisfaction=clamp(s.satisfaction-2,0,100);return 'Your manager noticed.'}},
  donation:{weight:1.5,when:s=>liquid(s)>evCost(s,500),make:s=>{let c=evCost(s,100);return {title:'Charity drive',text:'A local charity is asking neighbors for donations.',cost:c,choices:[['Give '+fmt(c),'Character +1.5 · reputation +0.2',liquid(s)>=c,c],['Pass','No change',true]],fallback:1}},
    pick:(s,e,i)=>{if(i===1)return 'Next time.';takeCash(s,e.cost);addRep(s,1.5,'Charitable giving','char');addRep(s,.2,'Charitable giving');return 'Thank you.'}},
  investClub:{weight:1.5,when:s=>liquid(s)>evCost(s,4000),make:s=>{let c=evCost(s,100);return {title:'Investment club invite',text:`A neighborhood investment club meets monthly. Dues are ${fmt(c)} a year.`,cost:c,choices:[['Join','Knowledge +0.8 · a new contact',liquid(s)>=c&&(s.relations||[]).length<40,c],['Pass','No change',true]],fallback:1}},
    pick:(s,e,i)=>{if(i===1)return 'Not for you.';takeCash(s,e.cost);s.knowledge+=.8;let p=makePerson(s,'contact','Investment club member',{bond:20,note:'Met at an investment club.'});return `You joined and met ${p.name}.`}},
  review:{weight:2.5,when:s=>!!s.job&&!!bossRel(s)&&s.day-(s.job.startDay??0)>120,make:s=>{let b=bossRel(s),good=(s.knowledge*2+b.bond+s.satisfaction)/3>45;return {title:'Performance review',text:good?`${b.name} says you are meeting expectations and then some.`:`${b.name} says you are meeting the minimum and wants to see more.`,good,relId:b.id,choices:[[good?'Thank them':'Take it on board','Understood',true]],fallback:0}},
    pick:(s,e,i)=>{let b=relById(s,e.relId);if(e.good){if(b)bump(b,4);if(s.job)s.job.nextRaiseAsk=0;addRep(s,.4,'A strong review');return 'Good news: you can ask for a raise right away.'}if(b)bump(b,-4);s.satisfaction=clamp(s.satisfaction-2,0,100);return 'You will aim higher next quarter.'}},
  parentHelp:{weight:1.6,when:s=>s.day>500&&hasRel(s,['family'],20)&&liquid(s)>evCost(s,3000),make:s=>{let p=s.relations.find(r=>r.kind==='family'&&['Mother','Father'].includes(r.role))||s.relations.find(r=>r.kind==='family'),c=evCost(s,1200),half=Math.round(c/2);return {title:'A parent needs help',text:`${p.name.split(' ')[0]} is short on money this month and is too proud to ask directly. A repair bill is about ${fmt(c)}.`,cost:c,half,relId:p.id,choices:[['Cover it','Family bond +8 · '+fmt(c),liquid(s)>=c,c],['Help with half','Family bond +4 · '+fmt(half),liquid(s)>=half,half],['Say you cannot','Family bond −4',true]],fallback:2}},
    pick:(s,e,i)=>{let p=relById(s,e.relId);if(i===2){if(p)bump(p,-4);return 'They said they understood. It stung a little.'}let amt=i===0?e.cost:e.half;takeCash(s,amt);if(p)bump(p,i===0?8:4);addRep(s,.2,'Looking after family','char');return 'They were grateful. You will not see this money again.'}},
  siblingNews:{weight:1.2,when:s=>s.day>600&&hasRel(s,['family'],15),make:s=>{let c=evCost(s,250);return {title:'Family milestone',text:'A relative is celebrating a new baby, a graduation or a move. The family is sending gifts.',cost:c,choices:[['Send a gift','Family bond +4 · '+fmt(c),liquid(s)>=c,c],['Send a card','Family bond +1',true]],fallback:1}},
    pick:(s,e,i)=>{if(i===1){bondAll(s,['family'],1);return 'A card is better than nothing.'}takeCash(s,e.cost);bondAll(s,['family'],4);s.satisfaction=clamp(s.satisfaction+2,0,100);return 'They loved it.'}},
  coworkerCoffee:{weight:1.8,when:s=>!!s.job&&(s.relations||[]).length<40&&s.day>200,make:s=>({title:'Coffee with a coworker',text:'A coworker from another team asks if you want to grab coffee and talk shop.',choices:[['Go','A new contact · 1 hour of your day',true],['Too busy','No change',true]],fallback:1}),
    pick:(s,e,i)=>{if(i===1)return 'Maybe another time.';let p=makePerson(s,'contact','Colleague',{bond:22,note:'Met over coffee at work.'});return `You hit it off with ${p.name}.`}}
};
for(const [k,v] of Object.entries(moreEvents))lifeEvents[k]=v;
function spawnEvent(s,key,params){
  let e=lifeEvents[key];if(!e||s.pendingEvent)return false;let ev=e.make(s,params);if(!ev)return false;
  s.pendingEvent={...ev,key,day:s.day,expires:s.day+10,choices:ev.choices.map(([label,detail,ok,cost])=>({label,detail,ok:!!ok,cost:cost||0}))};
  let pe=s.pendingEvent;if(!pe.choices.some(c=>c.ok)){let i=pe.choices.reduce((b,c,k)=>c.cost<pe.choices[b].cost?k:b,0);pe.choices[i].ok=true;pe.choices[i].cost=0}
  s.lastEventKey=key;return true;
}
const peopleApi={ensureRelations,makePerson,relActions,relate,meetOptions,meetPeople,relById,partnerOf,addRep,repTier,characterTier,bondLabel,networkScore,closeCount,bossRel,bossBond,relationsDay,relationsWeek,spawnEvent,relKinds,MEET,forfeitPay,doyOf};

const dateStr=day=>calDate(day).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
/* ---------- v0.17: the fund as a business ---------- */
/* Three separate balances: the player's cash, the management firm's cash, and the fund's own cash and holdings.
   Investors own units of the fund. Fees are paid by cancelling investor units, so they never change NAV. */
const FUND_TIERS=[
  {name:'Solo manager',cap:2e6,cost:6000,upgrade:0,desc:'You run everything yourself.'},
  {name:'Boutique',cap:25e6,cost:90000,upgrade:40000,desc:'A small team: an analyst and an operations lead.'},
  {name:'Institutional',cap:250e6,cost:650000,upgrade:300000,desc:'Dedicated research, risk and investor relations.'},
  {name:'Global platform',cap:5e9,cost:4.5e6,upgrade:2.5e6,desc:'A full platform with compliance, trading and offices.'},
  {name:'Multi-strategy house',cap:5e10,cost:28e6,upgrade:15e6,desc:'Several strategy teams, a risk office and worldwide distribution.'},
  {name:'Global franchise',cap:1e12,cost:150e6,upgrade:80e6,desc:'A household name managing money for sovereigns and pensions.'}
];
const FUND_STYLES={Blend:'Balanced across the market','Value':'Cheap companies with solid earnings','Growth':'Fast-growing companies','Income':'Dividend payers','Index plus':'Track the index with small tilts'};
const STYLE_FIT={Blend:{},Value:{'Family office':.08,Endowment:.08,'Pension fund':.1},Growth:{'Angel investor':.1,'Wealthy individual':.08},Income:{'Pension fund':.12,'Friends & family':.05},'Index plus':{'Fund of funds':.1,'Pension fund':.06}};
const INVESTOR_TYPES=[
  {type:'Friends & family',min:2e3,max:4e4,tier:0,track:0,w:5},
  {type:'Angel investor',min:2.5e4,max:2.5e5,tier:0,track:3,w:3},
  {type:'Wealthy individual',min:1e5,max:2e6,tier:1,track:6,w:2.5},
  {type:'Family office',min:1e6,max:2.5e7,tier:2,track:12,w:1.6},
  {type:'Endowment',min:5e6,max:1.2e8,tier:3,track:24,w:.8},
  {type:'Fund of funds',min:1e7,max:1.5e8,tier:3,track:24,w:.8},
  {type:'Pension fund',min:2e7,max:3e8,tier:3,track:36,w:.6}
];
const ORG_A=['Harbor','Westmark','Cedar','Summit','Granite','Northgate','Silverline','Bluewater','Oakridge','Meridian','Ironwood','Lakeshore','Aldine','Brookhaven','Castlegate','Dunmore','Eastbridge','Fairmount','Glenrock','Hollin','Inverness','Juniper','Kingsfield','Lindenhurst','Marlowe','Newfield','Orrin','Pinecrest','Quillon','Ridgeway','Stonebrook','Tallgrass','Upland','Vantage','Whitcombe','Yorkshire','Ashford','Bellmont','Copperfield','Dalton','Elmhurst','Fenwick','Greystone','Hartwell','Ivybridge','Jasper Hill','Kestrel','Longmeadow','Mapleton','Northfield','Oldham','Prospect','Redfern','Sutton','Thornbury','Wycliffe']
const ORG_B={'Family office':'Family Office',Endowment:'University Endowment','Fund of funds':'Capital (fund of funds)','Pension fund':'Pension Fund'};
function campScale(s){return (s.costIndex||1)*(1+Math.min(4,Math.log10(Math.max(1,(s.fund?fundAum(s):0)/1e6))*.9))}
const FUND_CAMPAIGNS={
  network:{label:'Reach out to your network',desc:'Tell friends, family and colleagues about the fund. Free.',cost:s=>0,cd:21,leads:[1,2],days:1},
  referral:{label:'Ask investors for referrals',desc:'Happy investors introduce people like themselves. Free.',cost:s=>0,cd:60,leads:[1,2],days:1,opt:{maxTier:2,source:'Investor referral'},needs:s=>s.fund.investors.filter(i=>i.sat>=60).length>=2?'':'Needs two investors in a good mood'},
  letters:{label:'Send cold letters',desc:'Introduce the fund to wealthy individuals.',cost:s=>800*campScale(s),cd:30,leads:[1,3],days:2,opt:{maxTier:1,source:'Cold letter'}},
  webinar:{label:'Host an investor webinar',desc:'Walk prospects through your approach online.',cost:s=>1800*campScale(s),cd:45,leads:[1,3],days:1,opt:{maxTier:1,source:'Webinar'}},
  media:{label:'Media interview and guest column',desc:'Press builds your name. Needs 12 reputation.',cost:s=>3500*campScale(s),cd:75,leads:[1,3],days:1,opt:{maxTier:2,source:'Press'},needs:s=>(s.reputation||0)>=12?'':'Needs 12 reputation'},
  conference:{label:'Speak at an investment conference',desc:'A booth and a speaking slot.',cost:s=>6000*campScale(s),cd:45,leads:[2,4],days:2,opt:{maxTier:2,source:'Conference'}},
  investorday:{label:'Host an investor day',desc:'A yearly event. Cheers up investors and brings introductions. Needs three investors.',cost:s=>14000*campScale(s),cd:300,leads:[2,4],days:2,opt:{maxTier:2,source:'Investor day'},needs:s=>s.fund.investors.length>=3?'':'Needs three investors'},
  placement:{label:'Hire a placement agent',desc:'Introduces family offices and institutions. They keep 1.5% of what they raise.',cost:s=>12000*campScale(s),cd:120,leads:[1,3],days:1,opt:{minTier:2,source:'Placement agent'},needs:s=>fundTrack(s).months<12?'Needs 12 months of track record':fundAum(s)<1e6*(s.costIndex||1)?'Needs $1M in the fund':''},
  roadshow:{label:'Institutional roadshow',desc:'Meet endowments, pensions and funds of funds. Needs the Institutional team and 18 months of history.',cost:s=>90000*campScale(s),cd:120,leads:[2,4],days:3,opt:{minTier:2,source:'Roadshow'},needs:s=>s.fund.team<2?'Needs the Institutional team':fundTrack(s).months<18?'Needs 18 months of track record':''},
  deck:{label:'Professional pitch deck and data room',desc:'Raises how many investors say yes. Fresh for about 18 months, then refresh it.',cost:s=>15000*(s.costIndex||1),cd:0,once:'deck',refresh:540,days:3},
  rating:{label:'Third-party due diligence and rating',desc:'A respected review, good for about a year. Needs 12 months of history.',cost:s=>40000*(s.costIndex||1),cd:0,once:'rating',refresh:365,days:10,needs:s=>fundTrack(s).months>=12?'':'Needs 12 months of track record'}
};
const fundTier=f=>FUND_TIERS[Math.min(f.team||0,FUND_TIERS.length-1)];
const fundAum=s=>s.fund?fundValue(s):0;
function fundInit(s){
  let f=s.fund;if(!f)return null;
  f.name??='Your Fund';f.style??='Blend';f.mgmtFee??=.015;f.perfFee??=0;f.team??=0;f.open??=true;
  f.firm??={cash:0,revenue:0,expenses:0,arrears:0,months:[],curRev:0,curExp:0};
  f.investors??=[];f.prospects??=[];f.redemptions??=[];
  {let seen=new Set(),org=/Family Office|Endowment|Pension|fund of funds/i;for(const x of [...f.investors,...f.prospects,...(f.staff||[])]){if(seen.has(x.name)){let o=x.name,k=(x.id||1)*13+seen.size,n;do{k++;n=org.test(o)?ORG_A[k%ORG_A.length]+o.slice(o.indexOf(' ')):FIRST[k%FIRST.length]+' '+SURNAMES[(k*7)%SURNAMES.length]}while(seen.has(n));x.name=n}seen.add(x.name)}}
  f.units??=fundValue(s);f.ownerUnits??=f.units*(f.ownerShare||1);f.nav??=1;f.history??=[];f.fees??=0;
  f.ownerBasis??=Math.max(0,f.ownerUnits*(f.nav||1));f.firm.basis??=Math.max(0,f.firm.cash);
  f.founded??=s.day;f.launchIndex??=f.lastIndex??(s.market.index||1000);f.hwm??=f.nav||1;f.feeArrears??=0;f.perfDue??=0;
  if(!f.migrated){
    let outside=f.units-f.ownerUnits-f.investors.reduce((v,i)=>v+i.units,0);
    if(outside>1e-6)f.investors.push({id:f.nextId++,name:'Early supporters',type:'Friends & family',units:outside,invested:outside*(f.nav||1),since:f.founded,sat:60,legacy:true});
    f.migrated=true;
  }
  if(f.coverAuto!==false&&(f.staff||[]).some(x=>STAFF_ROLES[x.role]?.cover&&(x.sectors||[]).length<STAFF_ROLES[x.role].cover))autoCover(s,f);
  return f;
}
const syncUnits=f=>{f.units=f.ownerUnits+f.investors.reduce((v,i)=>v+i.units,0);f.ownerShare=f.units>0?f.ownerUnits/f.units:1};
const outsideUnits=f=>f.investors.reduce((v,i)=>v+i.units,0);
const fundNav=s=>s.fund.units>0?fundValue(s)/s.fund.units:1;
function fundPerf(s){
  let f=s.fund,h=(f.history||[]).map(x=>({y:calDate(x.day).getUTCFullYear(),net:x.net??0,b:x.bench??0}));
  let last=(f.history||[]).at(-1),d0=last?last.day:f.founded??0,days=Math.max(0,s.day-d0);
  if(days>0&&f.nav&&f.lastNav){let ret=f.nav/f.lastNav-1,idx=(s.market.index||1000)/Math.max(1e-6,f.lastIndex||s.market.index||1000)-1;h.push({y:calDate(s.day).getUTCFullYear(),net:ret-f.mgmtFee*days/365-(f.perfFee>0&&ret>0?ret*f.perfFee:0),b:idx,partial:true})}
  const comp=(a,k)=>a.reduce((v,x)=>v*(1+x[k]),1)-1,yr=calDate(s.day).getUTCFullYear(),ytd=h.filter(x=>x.y===yr),r12=h.slice(-12);
  let part=h.length&&h[h.length-1].partial?h[h.length-1]:null,allNet=comp(h,'net'),allBench=comp(h,'b');
  if(f.history&&(f.history.length>=120||f.cumNet!=null)){
    let base=f.cumNet??sinceLaunchNetSeed(s,f,f.history);allNet=base*(part?1+part.net:1)-1;
    if(f.launchIndex>0)allBench=(s.market.index||1000)/f.launchIndex-1;
  }
  return {ytd:comp(ytd,'net'),ytdBench:comp(ytd,'b'),r12:comp(r12,'net'),r12Bench:comp(r12,'b'),all:allNet,allBench:allBench,months:h.length,ytdMonths:ytd.length,year:yr};
}
function fundTrack(s){
  let f=s.fund,h=f.history||[],net=h.reduce((v,x)=>v*(1+(x.net??0)),1)-1,peak=1,v=1,dd=0;
  for(const x of h){v*=1+(x.net??0);peak=Math.max(peak,v);dd=Math.max(dd,1-v/peak)}
  let r=h.map(x=>x.net??0),mean=r.length?r.reduce((a,b)=>a+b,0)/r.length:0,vol=r.length>1?Math.sqrt(r.reduce((a,b)=>a+(b-mean)*(b-mean),0)/(r.length-1))*Math.sqrt(12):0;
  let bench=h.reduce((v,x)=>v*(1+(x.bench??0)),1)-1;
  let r12=h.slice(-12),n12=r12.reduce((v,x)=>v*(1+(x.net??0)),1)-1,b12=r12.reduce((v,x)=>v*(1+(x.bench??0)),1)-1,pk=1,vv=1,dd12=0;for(const x of r12){vv*=1+(x.net??0);pk=Math.max(pk,vv);dd12=Math.max(dd12,1-vv/pk)}
  return {months:h.length,ret:net,bench,alpha:net-bench,maxDD:dd,vol,alpha12:n12-b12,maxDD12:dd12};
}
function trackView(s){
  let f=s.fund,p=fundPerf(s),t=fundTrack(s),h=f.history||[],m=t.months,aY=p.ytd-p.ytdBench,a12=p.r12-p.r12Bench,aAll=p.all-p.allBench;
  let ytdA=p.ytdMonths>=1?clamp(aY*12/Math.max(3,p.ytdMonths),-.5,.5):null,recent=null;
  if(m>=3){recent=m>=12?(p.ytdMonths>=3?a12*.5+ytdA*.5:a12):aAll}
  let long=null;if(m>=30){let l=h.slice(-36),n=l.length,net=l.reduce((v,x)=>v*(1+(x.net??0)),1)-1,b=l.reduce((v,x)=>v*(1+(x.bench??0)),1)-1;long=(net-b)*12/n}
  return {months:m,year:p.year,ytd:p.ytd,ytdBench:p.ytdBench,ytdAlpha:aY,ytdMonths:p.ytdMonths,r12:p.r12,r12Bench:p.r12Bench,r12Alpha:a12,recent,long,dd:m>=12?t.maxDD12:t.maxDD};
}
function fundAppeal(s,type){
  let f=s.fund,tv=trackView(s),feeScore=clamp(1.15-(f.mgmtFee*16+f.perfFee*1.2),.1,1.15),tp=INVESTOR_TYPES.find(x=>x.type===type),wl=tp?[.1,.15,.25,.4][Math.min(3,tp.tier)]:.15;
  let al=tv.recent==null?0:tv.recent;if(tv.long!=null)al=al*(1-wl)+Math.max(-.08,tv.long)*wl;
  let track=tv.months<3?-.05:clamp(.35+al*1.6-tv.dd*.8,-.25,.8);
  let rep=clamp((s.reputation||0)/90+((s.character??50)-50)/250,0,.55);
  let deckB=f.deck!=null&&f.deck!==false?.08*clamp(1.4-(s.day-f.deck)/540,0,1):0,rateB=f.rated!=null&&f.rated!==false?.14*clamp(1.5-(s.day-f.rated)/365,0,1):0;
  let aum=fundAum(s),stake=(f.ownerUnits||0)*(f.nav||1),skin=aum>0&&(f.investors||[]).length&&stake>=10000*(s.costIndex||1)?clamp(stake/aum,0,.3)*.15:0;
  let bonus=deckB+rateB+((f.audited||-999)>s.day-400?.05:0)+(STYLE_FIT[f.style]?.[type]||0)+skin;
  return {score:clamp(.1+track*.5+rep*.5+bonus,.02,.95)*feeScore,track,rep,feeScore,bonus,skin,tv,al};
}
const typeOpen=(s,f,t)=>{let aum=fundAum(s),m=fundTrack(s).months;if(m<t.track)return false;if(t.tier===1)return aum>=2e5||m>=6;if(t.tier===2)return aum>=1.5e6&&f.team>=1;if(t.tier===3)return aum>=8e6&&f.team>=2&&!(complianceNeeded(s,f)&&!hasCompliance(s,f));return true};
function fundMonthExp(f,amount,cat='Other'){f.firm.expenses+=amount;f.firm.curExp+=amount;let it=(f.firm.curItems??={});it['x:'+cat]=(it['x:'+cat]||0)+amount}
function fundMonthRev(f,amount,cat='Management fees'){f.firm.revenue+=amount;f.firm.curRev+=amount;let it=(f.firm.curItems??={});it['r:'+cat]=(it['r:'+cat]||0)+amount}
function firmMove(f,amount){f.firm.curMove=(f.firm.curMove||0)+amount}
function newProspect(s,f,opt={}){
  let pool=INVESTOR_TYPES.filter(t=>opt.type?t.type===opt.type:typeOpen(s,f,t)&&(opt.maxTier==null||t.tier<=opt.maxTier)&&(opt.minTier==null||t.tier>=opt.minTier));
  if(!pool.length)pool=[INVESTOR_TYPES[0]];
  let total=pool.reduce((v,t)=>v+t.w,0),r=erand(s)*total,t=pool[0];for(const x of pool){r-=x.w;if(r<=0){t=x;break}}
  let ci=s.costIndex||1,lo=t.min*ci,hi=t.max*ci,reach=.3+.7*clamp((s.reputation||0)/60,0,1);
  let capacity=roundTo(lo*Math.pow(hi/lo,erand(s)*reach),100);
  let name=opt.name||freshName(s,()=>['Friends & family','Angel investor','Wealthy individual'].includes(t.type)?epick(s,FIRST)+' '+epick(s,SURNAMES):epick(s,ORG_A)+' '+(ORG_B[t.type]||t.type));
  let p={id:f.nextId++,name,type:t.type,capacity:opt.capacity??capacity,interest:Math.round(30+erand(s)*35),status:'Lead',day:s.day,source:opt.source||'Marketing',relId:opt.relId||null};
  f.prospects.push(p);return p;
}
function fundMarketInfo(s){
  let f=s.fund,out=[];
  for(const [key,c] of Object.entries(FUND_CAMPAIGNS)){
    let why='',cd=f.cd[key]??0,cost=Math.round(c.cost(s)),stamp=c.once?f[c.once==='rating'?'rated':c.once]:null;
    if(c.once&&stamp!=null&&stamp!==false&&s.day-stamp<c.refresh)why='Current until '+dateStr(stamp+c.refresh);
    else if(cd>s.day)why='Again in '+(cd-s.day)+' days';
    else if(c.needs&&(why=c.needs(s)))why=why;
    else if(cost>f.firm.cash)why='The firm needs '+fmt(cost)+' (firm cash '+fmt(f.firm.cash)+')';
    out.push({key,label:c.label,desc:c.desc,cost,ok:!why,why,once:!!c.once});
  }
  return out;
}
function fundMarket(s,key){
  let f=fundInit(s),c=FUND_CAMPAIGNS[key],info=fundMarketInfo(s).find(x=>x.key===key);
  if(!f||!c||!info)return {ok:false,text:'Not available.'};if(!info.ok)return {ok:false,text:info.why};
  f.firm.cash-=info.cost;fundMonthExp(f,info.cost,'Marketing');f.cd[key]=s.day+c.cd;
  if(c.once){f[c.once==='rating'?'rated':c.once]=s.day;return {ok:true,text:key==='deck'?'Your deck and data room are ready. Investors will take you more seriously.':'A respected firm reviewed the fund and gave it a positive rating.',days:c.days}}
  let n=c.leads[0]+Math.floor(erand(s)*(c.leads[1]-c.leads[0]+1))+((s.reputation||0)>=25?1:0),made=[];
  for(let i=0;i<n&&f.prospects.length<40;i++){
    if(key==='network'){
      let used=new Set([...f.investors,...f.prospects].map(x=>x.relId).filter(Boolean));
      let pool=(s.relations||[]).filter(r=>['family','friend','work','mentor','contact'].includes(r.kind)&&r.bond>=15&&!used.has(r.id)&&(profileOf(s,r).wealth||0)>=20000);
      if(pool.length&&erand(s)<.7){let r=epick(s,pool);made.push(newProspect(s,f,{type:profileOf(s,r).wealth>=250000?'Wealthy individual':'Angel investor',name:r.name,relId:r.id,source:'Your network',capacity:roundTo(Math.min(profileOf(s,r).wealth*.25,2e6*(s.costIndex||1)),100)}));continue}
      made.push(newProspect(s,f,{maxTier:0,source:'Word of mouth'}));
    }else made.push(newProspect(s,f,c.opt));
  }
  if(key==='investorday')for(const i of f.investors)i.sat=clamp(i.sat+5,0,100);
  if(key==='referral')for(const i of f.investors)if(i.sat>=60)i.sat=clamp(i.sat+2,0,100);
  if(key==='media')addRep(s,.4,'Press coverage');
  if(key==='conference'||key==='webinar')addRep(s,.15,'Spoke about the fund');
  return {ok:true,text:`${made.length} new lead${made.length===1?'':'s'}${made.length?': '+made.map(p=>p.name).join(', '):''}.`,days:c.days};
}
function fundPitch(s,pid){
  let f=fundInit(s),p=f?.prospects.find(x=>x.id===pid);
  if(!p||!['Lead','Reviewing'].includes(p.status))return {ok:false,text:'Not available.'};
  if(p.status==='Reviewing'&&p.due>s.day)return {ok:false,text:'They asked you to come back on '+dateStr(p.due)+'.'};
  p.status='Pitched';p.by='you';p.due=s.day+4+Math.floor(erand(s)*10);return {ok:true,text:`You sent ${p.name} the fund materials. Expect an answer within two weeks.`,days:0};
}

function acceptCapacity(s,f,amount){let room=fundTier(f).cap-fundAum(s);return !f.open||room<=0?0:Math.min(amount,room)}
function logFlow(s,f,kind,amt,inv){(f.flows??=[]).push({day:s.day,kind,amt,id:inv?.id,name:inv?.name||'Investor',type:inv?.type});if(f.flows.length>800)f.flows=f.flows.slice(-800)}
function flowSeed(f){if(f.flows)return;f.flows=(f.investors||[]).filter(i=>i.invested>0).map(i=>({day:i.since??0,kind:'new',amt:i.invested,id:i.id,name:i.name,type:i.type,legacy:true}))}
function fundFlows(s){
  let f=s.fund;if(!f)return null;flowSeed(f);
  const win=(days)=>{let from=days?s.day-days:-1,r={days,newN:0,newAmt:0,addN:0,addAmt:0,outN:0,outAmt:0,net:0,top:null};
    for(const x of f.flows){if(x.day<=from)continue;if(x.kind==='new'){r.newN++;r.newAmt+=x.amt;if(!r.top||x.amt>r.top.amt)r.top=x}else if(x.kind==='add'){r.addN++;r.addAmt+=x.amt}else{r.outN++;r.outAmt+=x.amt}}
    r.net=r.newAmt+r.addAmt-r.outAmt;return r};
  return {month:win(30),quarter:win(91),year:win(365),all:win(0),recent:f.flows.slice(-12).reverse(),legacy:f.flows.some(x=>x.legacy)};
}
function fundSubscribe(s,f,inv,amount){
  flowSeed(f);logFlow(s,f,(inv.invested||0)>0?'add':'new',amount,inv);
  let units=amount/Math.max(1e-6,fundNav(s));f.cash+=amount;inv.units+=units;inv.invested+=amount;f.flowMonth=(f.flowMonth||0)+amount;syncUnits(f);return units;
}
function decideProspect(s,f,p){
  let a=fundAppeal(s,p.type),rel=p.relId?relById(s,p.relId):null,chance=clamp(.1+a.score*.9+(p.interest-45)/250+(rel?rel.bond/300:0)+Math.min(.14,staffSkill(s,f,'sales')*.03+staffSkill(s,f,'head')*.06),.03,.9),roll=erand(s);
  if(roll<chance){
    let want=roundTo(p.capacity*clamp(.15+erand(s)*.7*chance+.1,.1,1),50),amt=acceptCapacity(s,f,want);
    if(amt<=0){p.status='Passed';mail(s,'Investor passed',`${p.name} liked the fund but it is closed to new money. ${f.open?'Upgrade your team to raise capacity.':'It is closed to new investors.'}`);return}
    let inv={id:f.nextId++,name:p.name,type:p.type,units:0,invested:0,since:s.day,sat:62+Math.round(erand(s)*8),relId:p.relId||null,capacity:Math.round(p.capacity)};
    f.investors.push(inv);fundSubscribe(s,f,inv,amt);p.status='Committed';p.amount=amt;{let rate=p.source==='Sales team'?.01:p.source==='Placement agent'?.015:0;if(rate){let com=amt*rate,pd=Math.min(f.firm.cash,com);f.firm.cash-=pd;f.firm.arrears+=com-pd;fundMonthExp(f,com,'Sales commissions')}if(p.by==='team')salesInit(f).rep.won++}
    mail(s,'New investor',`${p.name} (${p.type.toLowerCase()}) invested ${fmt(amt)} in ${f.name}${amt<p.capacity*.4?'. It is a modest first commitment and could grow.':'.'}`,null,p.relId);
    addRep(s,Math.min(1.5,.1+amt/scale(s,2e6,1)),'A new investor backed your fund');
  }else if(roll<chance+.3&&(p.tries||0)<2){
    p.status='Reviewing';p.tries=(p.tries||0)+1;p.due=s.day+60;mail(s,'Investor wants more time',`${p.name} is interested but wants to see more results first. Come back after ${dateStr(p.due)}.`);
  }else{
    let weakest=Math.min(a.track,a.rep*.7,a.feeScore-.6),why=weakest===a.track?'want a longer or stronger track record':weakest===a.feeScore-.6?'felt the fees were too high':'want to see a more established manager';
    p.status='Passed';mail(s,'Investor passed',`${p.name} passed. They ${why}.`);
  }
}
function fundAskContact(s,r){
  let f=fundInit(s);if(!f)return {ok:false,text:'You do not run a fund.'};
  let wealth=profileOf(s,r).wealth||0;if(wealth<30000)return {ok:false,text:'They do not have the means.'};
  if(f.investors.some(i=>i.relId===r.id))return {ok:false,text:'They already invest with you.'};
  let a=fundAppeal(s,wealth>3e6?'Family office':wealth>8e5?'Wealthy individual':'Angel investor'),first=r.name.split(' ')[0];
  let chance=clamp(.08+r.bond/170+a.score*.35+(a.feeScore-.7)*.15,.05,.82),roll=erand(s);
  if(roll<chance){
    let want=roundTo(Math.max(1000,wealth*(.004+erand(s)*.04)*(.5+chance)),100),amt=acceptCapacity(s,f,want);
    if(amt<=0)return {ok:true,text:`${first} would invest but the fund has no room right now.`};
    let inv={id:f.nextId++,name:r.name,type:wealth>3e6?'Family office':wealth>8e5?'Wealthy individual':wealth>1.2e5?'Angel investor':'Friends & family',units:0,invested:0,since:s.day,sat:68,relId:r.id};
    f.investors.push(inv);fundSubscribe(s,f,inv,amt);bump(r,3);
    mail(s,'New investor',`${r.name} invested ${fmt(amt)} in ${f.name}.`,null,r.id);
    return {ok:true,text:amt<want*.99?`${first} invested ${fmt(amt)}, the most the fund can take right now.`:amt<wealth*.01?`${first} invested a small ${fmt(amt)} to start. That is a vote of confidence you can build on.`:`${first} invested ${fmt(amt)}.`};
  }
  bump(r,-2);return {ok:true,text:erand(s)<.5?`${first} said it is not the right time and wants to see more performance first.`:`${first} politely passed. They prefer to keep their money elsewhere for now.`};
}
function fundLetter(s){
  let f=fundInit(s);if(!f||!f.investors.length)return {ok:false,text:'You have no investors to write to.'};
  if((f.cd.letter??0)>s.day)return {ok:false,text:'Again in '+(f.cd.letter-s.day)+' days'};
  f.cd.letter=s.day+90;for(const i of f.investors)i.sat=clamp(i.sat+4,0,100);
  return {ok:true,text:'Your quarterly letter explained performance and positioning. Investors feel better informed.',days:1};
}
function fundSetFees(s,mgmt,perf){
  let f=fundInit(s);if(!f||!Number.isFinite(mgmt)||!Number.isFinite(perf))return {ok:false,text:'Enter valid fees.'};
  if(mgmt<0||mgmt>.03+1e-9)return {ok:false,text:'The management fee must be between 0% and 3%.'};
  if(perf<0||perf>.3+1e-9)return {ok:false,text:'The performance fee must be between 0% and 30%.'};
  mgmt=Math.round(mgmt*1e4)/1e4;perf=Math.round(perf*1e4)/1e4;
  if(Math.abs(mgmt-f.mgmtFee)<1e-6&&Math.abs(perf-f.perfFee)<1e-6)return {ok:false,text:'Those are already your fees. Change a number first.'};
  let d=(mgmt-f.mgmtFee)*10+(perf-f.perfFee)*1.2;
  for(const i of f.investors)i.sat=clamp(i.sat-(d>0?d*100:d*60),0,100);
  f.mgmtFee=mgmt;f.perfFee=perf;
  return {ok:true,text:d>0?'Fees raised. Investors are unhappy about paying more.':d<0?'Fees cut. Investors welcome it.':'Fees unchanged.'};
}
function fundSetOpen(s,open){let f=fundInit(s);if(!f)return false;f.open=!!open;return true}
function fundUpgrade(s){
  let f=fundInit(s);if(!f||f.team>=FUND_TIERS.length-1)return {ok:false,text:'You already run the largest platform.'};
  let nx=FUND_TIERS[f.team+1];if(f.firm.cash<nx.upgrade)return {ok:false,text:'The firm needs '+fmt(nx.upgrade)+'.'};
  f.firm.cash-=nx.upgrade;fundMonthExp(f,nx.upgrade,'Platform upgrade');f.team++;mail(s,'Your firm grew',`${f.name} is now a ${nx.name.toLowerCase()} operation. Capacity rises to ${fmt(nx.cap)}. Running costs rise to ${fmt(nx.cost)} a year.`);
  return {ok:true,text:`You upgraded to ${nx.name}.`};
}
function fundFirmMove(s,amount,dir){
  let f=fundInit(s);if(!f||!Number.isFinite(amount)||amount<=0)return false;
  if(dir==='in'){if(s.cash<amount)return false;s.cash-=amount;f.firm.cash+=amount;firmMove(f,amount);f.firm.basis=(f.firm.basis||0)+amount;return true}
  if(f.firm.cash<amount)return false;f.firm.cash-=amount;firmMove(f,-amount);let roc=Math.min(amount,Math.max(0,f.firm.basis||0)),tax=(amount-roc)*.22;f.firm.basis=(f.firm.basis||0)-roc;s.cash+=amount-tax;book(s,'in','Fund firm draws',amount);if(tax>0){s.taxes+=tax;book(s,'out','Taxes',tax)}return true;
}
function fundCapital(s,amount,dir){
  let f=fundInit(s);if(!f||!Number.isFinite(amount)||amount<=0)return false;let nav=fundNav(s);
  if(dir==='in'){if(s.cash<amount)return false;s.cash-=amount;f.cash+=amount;f.ownerUnits+=amount/nav;f.ownerBasis=(f.ownerBasis||0)+amount;syncUnits(f);return true}
  let units=amount/nav;if(f.cash<amount||units>f.ownerUnits-1e-6)return false;let cost=(f.ownerBasis||0)*Math.min(1,units/Math.max(1e-9,f.ownerUnits)),tax=Math.max(0,amount-cost)*.15;f.ownerBasis=Math.max(0,(f.ownerBasis||0)-cost);f.cash-=amount;f.ownerUnits-=units;s.cash+=amount-tax;if(tax>0){s.taxes+=tax;book(s,'out','Taxes',tax)}syncUnits(f);return true;
}
function fundTransfer(s,amount,from,to){
  let f=fundInit(s);if(!f)return {ok:false,text:'You do not run a fund.'};
  amount=Math.round(+amount*100)/100;
  if(!Number.isFinite(amount)||amount<=0)return {ok:false,text:'Enter a dollar amount above zero.'};
  const N={me:'your checking',firm:'the firm',fund:'your fund stake'};
  if(!N[from]||!N[to]||from===to)return {ok:false,text:'Choose two different places.'};
  let nav=Math.max(1e-6,fundNav(s)),stake=f.ownerUnits*nav;
  if(from==='me'&&s.cash<amount-1e-6)return {ok:false,text:'Your checking holds '+fmt(s.cash)+'.'};
  if(from==='firm'&&f.firm.cash<amount-1e-6)return {ok:false,text:'The firm holds '+fmt(f.firm.cash)+'.'};
  if(from==='fund'){
    if(stake<amount-1e-6)return {ok:false,text:'Your stake is worth '+fmt(stake)+'.'};
    if(f.cash<amount-1e-6)return {ok:false,text:'The fund holds only '+fmt(f.cash)+' in cash. Sell positions or raise cash first.'};
  }
  let tax=0,cost=0,roc=0;
  if(from==='me')s.cash-=amount;
  else if(from==='firm'){f.firm.cash-=amount;firmMove(f,-amount);roc=Math.min(amount,Math.max(0,f.firm.basis||0));f.firm.basis=(f.firm.basis||0)-roc}
  else{cost=(f.ownerBasis||0)*Math.min(1,amount/Math.max(1e-9,stake));f.cash-=amount;f.ownerUnits=Math.max(0,f.ownerUnits-amount/nav);f.ownerBasis=Math.max(0,(f.ownerBasis||0)-cost)}
  if(to==='me'){
    tax=from==='firm'?(amount-roc)*.22:from==='fund'?Math.max(0,amount-cost)*.15:0;
    s.cash+=amount-tax;if(from==='firm')book(s,'in','Fund firm draws',amount);if(tax>0){s.taxes+=tax;book(s,'out','Taxes',tax)}
  }else if(to==='firm'){f.firm.cash+=amount;firmMove(f,amount);f.firm.basis=(f.firm.basis||0)+(from==='me'?amount:cost)}
  else{f.cash+=amount;f.ownerUnits+=amount/nav;f.ownerBasis=(f.ownerBasis||0)+amount}
  syncUnits(f);
  return {ok:true,tax,net:amount-tax,text:'Moved '+fmt(amount)+' from '+N[from]+' to '+N[to]+'.'+(tax>0?' '+fmt(tax)+' of tax was withheld, so you received '+fmt(amount-tax)+'.':'')};
}
const fundSetupFee=s=>scale(s,2500);
function fundInvestIndex(s,amount){
  let f=fundInit(s);if(!f||!Number.isFinite(amount)||amount<1||amount>f.cash)return false;
  let fee=amount*.0005,units=(amount-fee)/indexPrice(s);f.cash-=amount;f.index??={units:0,cost:0};f.index.units+=units;f.index.cost+=amount-fee;pFlow(f,amount-fee);return true;
}
function fundSellIndex(s,amount){
  let f=fundInit(s);if(!f||!f.index||!Number.isFinite(amount)||amount<1)return false;let v=f.index.units*indexPrice(s);if(amount>v+1e-6)return false;
  let frac=Math.min(1,amount/v),fee=amount*.0005;f.index.units*=1-frac;f.index.cost*=1-frac;f.cash+=amount-fee;pFlow(f,-amount);if(f.index.units<1e-9)f.index={units:0,cost:0};return true;
}
function fundRaiseCash(s,target){
  let f=fundInit(s);if(!f)return {ok:false,text:'No fund.'};if(!marketOpen(s))return {ok:false,text:'Markets are closed'+(marketHoliday(s.day)?' for '+marketHoliday(s.day):' on weekends')+'.'};
  let sold=0,names=[];
  if(f.cash<target&&f.index?.units>0){let v=f.index.units*indexPrice(s),amt=Math.min(v,(target-f.cash)/.9995);if(fundSellIndex(s,amt)){sold+=amt;names.push('index sleeve')}}
  let list=Object.entries(f.holdings).filter(([id,q])=>q>0).map(([id,q])=>{let c=s.companies.find(c=>c.id===id);return {id,q,c,val:q*(c?.price||0)}}).filter(x=>x.c?.alive).sort((a,b)=>b.val-a.val);
  for(const x of list){
    if(f.cash>=target)break;let need=target-f.cash,qty=Math.min(x.q,Math.ceil(need/x.c.price*1.02)),tq=tradeQuote(s,x.id,qty,true);
    if(!tq)continue;if(!tq.eligible){qty=Math.min(qty,tq.limit,x.q);tq=tradeQuote(s,x.id,qty,true);if(!tq?.eligible)continue}
    if(trade(s,x.id,-qty,true)){sold+=tq.total;names.push(x.c.ticker)}
  }
  return {ok:sold>0,text:sold>0?`Raised ${fmt(sold)} by selling ${names.join(', ')}.`:'Nothing could be sold right now.'};
}

/* Daily fund engine: fees, costs, performance fees, investor sentiment, flows and redemptions. */
function pipelineCount(s){let f=s.fund;if(!f)return {leads:0,ready:0,total:0};let leads=f.prospects.filter(p=>p.status==='Lead').length,ready=f.prospects.filter(p=>p.status==='Reviewing'&&p.due<=s.day).length;return {leads,ready,total:leads+ready}}
function fundDay(s){
  let f=fundInit(s);if(!f)return;
  for(const p of f.prospects)if(p.status==='Reviewing'&&p.due<=s.day&&!p.readyMail){p.readyMail=true;mail(s,'Investor ready to talk',`${p.name} said to come back after ${dateStr(p.due)}. They are ready to hear from you again. Pitch them from the Fundraising tab.`)}
  if(s.job){let nm=s.job.name;s.job=null;mail(s,'You left your job',`Running ${f.name} is a full-time role, so you resigned from ${nm}. Accrued wages are still paid on payday.`)}
  syncUnits(f);f.nav=fundNav(s);let nav=f.nav,outside=feeUnits(f);
  // management fee: accrues daily on outside capital and is paid by cancelling investor units
  let accrual=outside*nav*f.mgmtFee/365+f.feeArrears,pay=Math.min(f.cash,accrual);
  if(pay>0){f.cash-=pay;f.firm.cash+=pay;f.fees+=pay;fundMonthRev(f,pay,'Management fees');cancelOutside(f,pay/Math.max(1e-6,nav))}
  f.feeArrears=Math.max(0,accrual-pay);
  // performance fee crystallizes each quarter on gains above the high-water mark
  if(s.day>0&&s.day%91===0&&f.perfFee>0&&nav>f.hwm&&outside>0){f.perfDue+=(nav-f.hwm)*outside*f.perfFee;f.hwm=nav}
  else if(nav>f.hwm&&f.perfFee===0)f.hwm=nav;
  if(f.perfDue>0){let p=Math.min(f.cash,f.perfDue);if(p>0){f.cash-=p;f.firm.cash+=p;f.fees+=p;f.perfDue-=p;fundMonthRev(f,p,'Performance fees');cancelOutside(f,p/Math.max(1e-6,nav));f.perfPaid=(f.perfPaid||0)+p}}
  // the firm pays its running costs
  let cost=(fundTier(f).cost+staffCostYear(f))/365,due=cost+f.firm.arrears,paid=Math.min(f.firm.cash,due);f.firm.cash-=paid;fundMonthExp(f,fundTier(f).cost/365,'Platform and office');fundMonthExp(f,staffCostYear(f)/365,'Staff payroll');f.firm.arrears=due-paid;
  if(s.day%30===0){let run=cost>0?f.firm.cash/cost:999;if(run<60&&s.day-(f.lowMail??-999)>=90){f.lowMail=s.day;mail(s,run<=0?'Firm cannot pay its bills':'Firm running low on cash',`The firm has about ${Math.max(0,Math.floor(run))} days of running costs left${f.firm.arrears>0?' and owes '+fmt(f.firm.arrears):''}. Move cash into the firm, raise fees or bring in investors. Unpaid salaries make staff leave.`)}if(f.firm.arrears>cost*60&&(f.staff||[]).length){let x=f.staff.pop();mail(s,'Staff walk out',x.name+' left because the firm could not pay salaries.')}}
  syncUnits(f);f.nav=fundNav(s);
  if(s.day%30===0)fundMonth(s,f);
  if(s.day%91===0)processRedemptions(s,f);
  // decisions from investors who were pitched
  staffDay(s,f);
  for(const p of f.prospects)if(p.status==='Pitched'&&p.due<=s.day)eventRandom(s,()=>decideProspect(s,f,p));
}
const feeUnits=f=>f.investors.reduce((v,i)=>v+(i.nofee?0:i.units),0);
function cancelOutside(f,units){
  let o=feeUnits(f);if(o<=0||units<=0)return;let k=Math.min(1,units/o);for(const i of f.investors)if(!i.nofee)i.units-=i.units*k;
}
// Running since-launch net multiple. The monthly history is capped at 120 entries, so it cannot be recomputed from history alone.
function sinceLaunchNetSeed(s,f,h){
  if(h.length<120)return h.reduce((v,x)=>v*(1+(x.net??0)),1);
  let years=Math.max(0,(s.day-(f.founded??0))/365);return Math.max(.01,(f.nav||1)*Math.pow(1-(f.mgmtFee||0),years));
}
function fundMonth(s,f){
  ownerPayMonth(s,f);
  let nav=f.nav,idx=s.market.index||1000;
  let ret=nav/Math.max(1e-6,f.lastNav||1)-1,bench=idx/Math.max(1e-6,f.lastIndex||idx)-1,net=ret-f.mgmtFee/12-(f.perfFee>0&&ret>0?ret*f.perfFee:0);
  let aum=fundValue(s),h=f.history;
  f.cumNet??=sinceLaunchNetSeed(s,f,h);f.cumNet*=1+net;h.push({day:s.day,nav,index:idx,aum,alpha:ret-bench,ret,net,bench,flow:f.flowMonth||0});f.history=h.slice(-120);f.flowMonth=0;f.lastNav=nav;f.lastIndex=idx;peerMonth(s,f,bench);peerEffects(s,f);
  firmStatement(s,f);
  eventRandom(s,()=>{
    let top=0,values=Object.entries(f.holdings).map(([id,q])=>q*(s.companies.find(c=>c.id===id)?.price||0));if(aum>0&&values.length)top=Math.max(...values)/aum;
    let cashPct=aum>0?f.cash/aum:0;
    for(const i of f.investors.slice()){
      let d=clamp((ret-bench)*120,-6,6)+clamp(ret*40,-4,4)+(top>.3?-1.2:0)+(cashPct>.45?-.5:0)+(f.firm.arrears>0?-1:0)+((i.sat<55?1:-1)*Math.min(2,Math.abs(55-i.sat)*.05));
      i.sat=clamp(i.sat+d,0,100);
      if(i.units<=1e-9){f.investors=f.investors.filter(x=>x!==i);continue}
      let pending=f.redemptions.some(x=>x.invId===i.id);
      if(!pending&&i.sat<32&&erand(s)<.35+(32-i.sat)/60){
        let share=erand(s)<.5?1:.5,due=Math.ceil((s.day+30)/91)*91;f.redemptions.push({invId:i.id,share,due,notice:s.day});
        mail(s,'Redemption notice',`${i.name} gave notice to withdraw ${share===1?'everything':'half'} at the end of the quarter (${dateStr(due)}). Keep enough cash to pay.`);
      }else if(!pending&&i.sat>=72&&f.open&&erand(s)<.1){
        let want=i.invested*(.1+erand(s)*.4),amt=acceptCapacity(s,f,want);
        if(amt>0){fundSubscribe(s,f,i,amt);mail(s,'Investor added money',`${i.name} added ${fmt(amt)} to ${f.name}.`)}
      }
    }
    if(fundTrack(s).months>=3&&(fundTrack(s).alpha>0||(s.reputation||0)>=15)&&erand(s)<.12+Math.max(0,fundTrack(s).alpha)*.4){
      let p=newProspect(s,f,{source:'Inbound inquiry'});mail(s,'Inbound inquiry',`${p.name} (${p.type.toLowerCase()}) asked about ${f.name}. Pitch them from the Fundraising tab.`);
    }
    {let cold=f.prospects.filter(p=>p.status==='Lead'&&s.day-p.day>150);if(cold.length)mail(s,'Leads went cold',`${cold.length===1?cold[0].name+' was':cold.length+' leads ('+cold.slice(0,3).map(p=>p.name).join(', ')+(cold.length>3?', …':'')+') were'} never pitched and lost interest. Pitch new leads within a few months.`)}
    f.prospects=f.prospects.filter(p=>!(['Lead','Passed','Committed'].includes(p.status)&&s.day-p.day>150));
    if(fundAum(s)>=fundTier(f).cap*.97&&!f.capMail){f.capMail=true;mail(s,'Fund at capacity',f.team>=FUND_TIERS.length-1?`${f.name} has reached the largest scale there is. Close it to new money to protect returns, or let it grow and accept that trading costs will rise.`:`${f.name} is near the limit of what a ${fundTier(f).name.toLowerCase()} team can manage. Upgrade to take more money.`)}
    if(fundAum(s)<fundTier(f).cap*.8)f.capMail=false;
  });
  staffMonth(s,f);
  for(const x of [1e5,1e6,1e7,1e8,1e9]){if(aum>=x&&!(f.aumMarks||[]).includes(x)){(f.aumMarks??=[]).push(x);mail(s,'Fund milestone',`${f.name} passed ${fmt(x)} in assets.`)}}
}
function processRedemptions(s,f){
  let due=f.redemptions.filter(r=>r.due<=s.day);if(!due.length)return;
  for(const r of due){
    let inv=f.investors.find(i=>i.id===r.invId);if(!inv){f.redemptions=f.redemptions.filter(x=>x!==r);continue}
    let nav=fundNav(s),want=inv.units*nav*r.share,paid=Math.min(f.cash,want);
    if(paid>0){flowSeed(f);logFlow(s,f,'out',paid,inv);f.cash-=paid;inv.units-=paid/Math.max(1e-6,nav);f.flowMonth=(f.flowMonth||0)-paid;syncUnits(f)}
    if(paid>=want-1){f.redemptions=f.redemptions.filter(x=>x!==r);mail(s,'Redemption paid',`${inv.name} withdrew ${fmt(paid)}.`);if(inv.units*nav<50)f.investors=f.investors.filter(x=>x!==inv)}
    else{r.share=r.share*(1-paid/Math.max(1,want));r.due=s.day+91;inv.sat=clamp(inv.sat-8,0,100);mail(s,'Redemption gated',`${f.name} could only pay ${fmt(paid)} of ${fmt(want)} to ${inv.name}. Raise cash from the Trading tab before the next quarter.`)}
  }
}
function fundHealth(s){
  let f=s.fund,aum=fundValue(s),rows=Object.entries(f.holdings).filter(([,q])=>q>0).map(([id,q])=>{let c=s.companies.find(c=>c.id===id);return {id,c,val:q*(c?.price||0)}}).filter(x=>x.c);
  let idx=(f.index?.units||0)*indexPrice(s),priv=(f.privateHoldings||[]).reduce((v,b)=>v+b.value*b.equity,0);
  let sectors={};for(const x of rows)sectors[x.c.sector]=(sectors[x.c.sector]||0)+x.val;
  rows.sort((a,b)=>b.val-a.val);
  let burn=(fundTier(f).cost+staffCostYear(f))/365;return {runway:burn>0?f.firm.cash/burn:999,burn,crowd:1+Math.min(3,aum/(20e6*(s.costIndex||1))),aum,cash:f.cash,cashPct:aum>0?f.cash/aum:1,top:rows[0]?rows[0].val/aum:0,topName:rows[0]?.c.ticker,positions:rows.length,index:idx,private:priv,sectors,stocks:rows.reduce((v,x)=>v+x.val,0)};
}
function launchFund(s,o={}){
  let seed=+o.seed,work=+(o.working??5000),mgmt=o.mgmt??.015,perf=o.perf??0,fee=fundSetupFee(s);
  if(s.fund)return {ok:false,text:'You already run a fund.'};
  if(s.job)return {ok:false,text:'Resign from your job first. Running a fund is a full-time role.'};
  if((s.reputation||0)<3)return {ok:false,text:'You need at least 3 reputation before investors will take you seriously.'};
  if(!Number.isFinite(seed)||seed<5000)return {ok:false,text:'Seed capital must be at least $5,000.'};
  if(!Number.isFinite(work)||work<0)return {ok:false,text:'Enter a valid working capital amount.'};
  if(s.cash<seed+work+fee)return {ok:false,text:'You need '+fmt(seed+work+fee)+' in checking: seed, working capital and a '+fmt(fee)+' setup fee.'};
  s.cash-=seed+work+fee;book(s,'out','Fund setup',fee);
  s.fund={name:String(o.name||'Your Fund').slice(0,40),style:FUND_STYLES[o.style]?o.style:'Blend',cash:seed,holdings:{},ownerShare:1,units:seed,ownerUnits:seed,nav:1,history:[],lastNav:1,lastIndex:s.market.index,launchIndex:s.market.index,fees:0,mgmtFee:clamp(mgmt,0,.03),perfFee:clamp(perf,0,.3),hwm:1,team:0,open:true,founded:s.day,firm:{cash:work,basis:work,revenue:0,expenses:0,arrears:0,months:[],curRev:0,curExp:0},ownerBasis:seed,investors:[],prospects:[],redemptions:[],cd:{},nextId:1,migrated:true};
  addRep(s,2,'Launched a fund');mail(s,'Fund launched',`${s.fund.name} is open. Seed capital ${fmt(seed)}. Market it from the Fundraising tab to bring in investors.`);
  return {ok:true,text:'Your fund is live.'};
}
Object.assign(lifeEvents,{
  fundInvestor:{weight:2.5,when:s=>!!s.fund&&(s.fund.investors||[]).length>=1,make:s=>{
    let f=s.fund,i=f.investors.reduce((b,x)=>x.sat<b.sat?x:b,f.investors[0]),v=i.units*(f.nav||1),gift=roundTo(v*.004,10);
    return {title:i.name+' has concerns',text:`${i.name} wants a call about how the fund is doing and whether the fees are worth it.`,invId:i.id,gift,choices:[['Take the call','Satisfaction +10 · takes a day',true],['Waive a quarter’s fee for them','Costs the firm '+fmt(gift)+' · satisfaction +18',f.firm.cash>=gift],['Send a short email','Satisfaction +3',true]],fallback:2}},
    pick:(s,e,i)=>{let f=s.fund,inv=f.investors.find(x=>x.id===e.invId);if(!inv)return 'They had already moved on.';
      if(i===0){inv.sat=clamp(inv.sat+10,0,100);return 'The call reassured them.'}
      if(i===1){let g=Math.min(e.gift,f.firm.cash);f.firm.cash-=g;fundMonthExp(f,g,'Investor concessions');f.cash+=g;inv.units+=g/Math.max(1e-6,fundNav(s));syncUnits(f);inv.sat=clamp(inv.sat+18,0,100);return `You credited them ${fmt(g)}. They were grateful.`}
      inv.sat=clamp(inv.sat+3,0,100);return 'A short note helped a little.'}},
  seedOffer:{weight:1.5,when:s=>!!s.fund&&s.fund.open&&(s.fund.team||0)<3&&fundTrack(s).months>=2&&acceptCapacity(s,s.fund,50000)>=50000,make:s=>{
    let f=s.fund,amt=roundTo(Math.max(50000,Math.min(acceptCapacity(s,f,1e15),fundAum(s)*(.3+erand(s)*.7))),1000),cut=Math.min(.005,f.mgmtFee);
    let oname=freshName(s,()=>epick(s,ORG_A)+' Family Office');return {title:'A large investor makes an offer',oname,text:`${oname} will invest ${fmt(amt)} if you cut your management fee by ${(cut*100).toFixed(2)} points.`,amt,cut,choices:[['Accept the fee cut','New investor with '+fmt(amt)+' · fee falls to '+((f.mgmtFee-cut)*100).toFixed(2)+'%',acceptCapacity(s,f,amt)>0],['Counter with half the cut','About a 55% chance they say yes',true],['Decline','No change',true]],fallback:2}},
    pick:(s,e,i)=>{let f=s.fund;if(i===2)return 'You passed on the offer.';
      if(i===1&&erand(s)>=.55){return 'They declined your counter-offer.'}
      let cut=i===1?e.cut/2:e.cut,amt=acceptCapacity(s,f,e.amt);if(amt<=0)return 'The fund no longer had room.';
      let name=e.oname||freshName(s,()=>epick(s,ORG_A)+' Family Office'),inv={id:f.nextId++,name,type:'Family office',units:0,invested:0,since:s.day,sat:70};f.investors.push(inv);fundSubscribe(s,f,inv,amt);
      fundSetFees(s,f.mgmtFee-cut,f.perfFee);return `${name} invested ${fmt(amt)}. Your fee is now ${(f.mgmtFee*100).toFixed(2)}%.`}},
  fundAudit:{forced:true,weight:0,when:s=>!!s.fund&&(s.fund.investors||[]).length>=1,make:s=>{
    let f=s.fund,full=roundTo(3000+fundTier(f).cost*.12,100),lite=roundTo(full*.4,100);
    return {title:'Annual fund audit',text:'Investors expect an annual audit of the fund and the firm.',full,lite,choices:[['Full independent audit',fmt(full)+' from the firm · investor confidence +5',f.firm.cash>=full],['Limited review',fmt(lite)+' from the firm · investor confidence +1',f.firm.cash>=lite],['Postpone it','Free · investor confidence −5',true]],fallback:2}},
    pick:(s,e,i)=>{let f=s.fund;if(i===0){f.firm.cash-=e.full;fundMonthExp(f,e.full,'Audit and legal');f.audited=s.day;for(const x of f.investors)x.sat=clamp(x.sat+5,0,100);addRep(s,.4,'A clean audit');return 'The audit came back clean.'}
      if(i===1){f.firm.cash-=e.lite;fundMonthExp(f,e.lite,'Audit and legal');for(const x of f.investors)x.sat=clamp(x.sat+1,0,100);return 'A light review. Investors want more next year.'}
      for(const x of f.investors)x.sat=clamp(x.sat-5,0,100);return 'Investors were not pleased by the delay.'}}
});
/* ---------- v0.21: track record, risk and the peer league table ---------- */
const PEERS=[['Meridian Capital','Blend',.95],['Harrow Partners','Value',.8],['Northgate Asset Mgmt','Growth',1.15],['Pellam & Rowe','Quality',.85],['Silverline Fund','Blend',1],['Tidewater Investors','Value',.75],['Ashby Hill Capital','Growth',1.2],['Corvid Macro','Blend',.55],['Brightmoor Partners','Quality',.9],['Kellan Street Fund','Growth',1.1],['Foxhall Advisers','Value',.85],['Wexford Equity','Blend',1],['Dunmore Capital','Quality',.8],['Ostrander Fund','Growth',1.25],['Larchmont Partners','Value',.7],['Rivermark Asset Mgmt','Blend',.95]];
function hz(a,b,c){let x=(a*374761393+b*668265263+c*2147483647)>>>0;x=(x^(x>>>13))*1274126177>>>0;x=(x^(x>>>16))>>>0;let u=(x+1)/4294967297;x=(x*1103515245+12345)>>>0;x=(x^(x>>>15))>>>0;let v=(x+1)/4294967297;return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)}
function peersInit(s,f){
  if(f.peers)return;
  f.peers=PEERS.map(([name,style,beta],i)=>({name,style,beta,alpha:(hz(s.seed,i,1)*.025),vol:.012+Math.abs(hz(s.seed,i,2))*.006,aum:Math.round((8e6+Math.abs(hz(s.seed,i,3))*60e6)*(s.costIndex||1)),nav:1,hist:[]}));
}
function peerMonth(s,f,bench){
  peersInit(s,f);let m=(f.history||[]).length;
  f.peers.forEach((p,i)=>{let r=p.beta*bench+p.alpha/12+p.vol*hz(s.seed,i+7,m);r=clamp(r,-.4,.5);p.nav*=1+r;p.hist.push(r);p.hist=p.hist.slice(-24);p.aum*=1+r+hz(s.seed,i+40,m)*.004});
}
const comp=(a,n)=>a.slice(-n).reduce((v,x)=>v*(1+x),1)-1;
function fundLeague(s){
  let f=s.fund;if(!f)return null;peersInit(s,f);let h=f.history||[],n=Math.min(12,h.length);
  if(n<1)return {months:0,rows:[],rank:null,of:f.peers.length+1};
  let mine=comp(h.map(x=>x.net??0),n),rows=f.peers.map(p=>({name:p.name,style:p.style,aum:p.aum,ret:comp(p.hist,n),you:false}));
  rows.push({name:f.name,style:f.style,aum:fundAum(s),ret:mine,you:true});rows.sort((a,b)=>b.ret-a.ret);
  let rank=rows.findIndex(x=>x.you)+1;return {months:n,rows,rank,of:rows.length,mine};
}
function fundRisk(s){
  let f=s.fund;if(!f)return null;let h=f.history||[],n=h.length;if(n<3)return {months:n,ready:false};
  let r=h.map(x=>x.net??0),b=h.map(x=>x.bench??0),mean=a=>a.reduce((v,x)=>v+x,0)/a.length,mr=mean(r),mb=mean(b);
  let sd=Math.sqrt(r.reduce((v,x)=>v+(x-mr)**2,0)/(n-1)),sb=Math.sqrt(b.reduce((v,x)=>v+(x-mb)**2,0)/(n-1));
  let cov=r.reduce((v,x,i)=>v+(x-mr)*(b[i]-mb),0)/(n-1),beta=sb>0?cov/sb**2:1,alphaM=mr-beta*mb;
  let eq=1,peak=1,dd=0;for(const x of r){eq*=1+x;peak=Math.max(peak,eq);dd=Math.max(dd,1-eq/peak)}
  let cum=comp(r,n),bcum=comp(b,n),yrs=n/12,ann=Math.pow(1+cum,1/yrs)-1,bann=Math.pow(1+bcum,1/yrs)-1,vol=sd*Math.sqrt(12),rf=s.market.rate||.03;
  let up=b.map((x,i)=>[x,r[i]]).filter(x=>x[0]>0),dn=b.map((x,i)=>[x,r[i]]).filter(x=>x[0]<0);
  let cap=a=>a.length?mean(a.map(x=>x[1]))/Math.max(1e-9,Math.abs(mean(a.map(x=>x[0])))):null;
  return {ready:true,months:n,cum,bcum,ann,bann,vol,beta,alpha:alphaM*12,maxDD:dd,sharpe:vol>0?(ann-rf)/vol:0,best:Math.max(...r),worst:Math.min(...r),hit:r.filter((x,i)=>x>b[i]).length/n,up:cap(up),down:cap(dn)};
}
function peerEffects(s,f){
  if(s.day-(f.leagueDay??-999)<180)return;let L=fundLeague(s);if(!L||L.months<12)return;f.leagueDay=s.day;
  if(L.rank<=Math.ceil(L.of/4)){for(const x of f.investors)x.sat=clamp(x.sat+3,0,100);addRep(s,.3,'Top quartile fund');mail(s,'League table: top quartile',`${f.name} ranks ${L.rank} of ${L.of} peer funds over the last year (${(L.mine*100).toFixed(1)}%). Investors noticed, and allocators are asking about you.`)}
  else if(L.rank>L.of-Math.ceil(L.of/4)){for(const x of f.investors)x.sat=clamp(x.sat-3,0,100);mail(s,'League table: bottom quartile',`${f.name} ranks ${L.rank} of ${L.of} peer funds over the last year (${(L.mine*100).toFixed(1)}%). Some investors are comparing you with the competition.`)}
}
Object.assign(lifeEvents,{
  fundExam:{weight:1.2,when:s=>!!s.fund&&fundAum(s)>=1e7*(s.costIndex||1)&&(s.fund.investors||[]).length>=2&&s.day-(s.fund.examDay??-999)>500,make:s=>{
    let f=s.fund,counsel=roundTo(6000+fundTier(f).cost*.1,100),needs=complianceNeeded(s,f)&&!hasCompliance(s,f);
    return {title:'Regulatory examination',text:'A securities regulator has sent a routine examination letter asking for your trade blotters, fee calculations and investor communications.'+(needs?' You have no compliance officer, which will not go unnoticed.':''),counsel,needs,choices:[['Hire outside counsel',fmt(counsel)+' from the firm · very likely clean',f.firm.cash>=counsel],['Handle it yourself','Free · takes your week, riskier'+(needs?' without compliance staff':''),true]],fallback:1}},
    pick:(s,e,i)=>{let f=s.fund;f.examDay=s.day;
      if(i===0){f.firm.cash-=e.counsel;fundMonthExp(f,e.counsel,'Audit and legal');if(erand(s)<(e.needs?.82:.95)){addRep(s,.3,'A clean exam');return 'The regulator closed the exam with no findings.'}let fine=roundTo(e.counsel*1.5,100),p=Math.min(f.firm.cash,fine);f.firm.cash-=p;fundMonthExp(f,p);return `A minor deficiency letter, resolved with a ${fmt(p)} penalty.`}
      if(erand(s)<(e.needs?.45:.8)){return 'You answered every request in time. No findings.'}
      let fine=roundTo(8000+fundTier(f).cost*.2,100),p=Math.min(f.firm.cash,fine);f.firm.cash-=p;fundMonthExp(f,p,'Fines and losses');for(const x of f.investors)x.sat=clamp(x.sat-4,0,100);addRep(s,-.4,'A regulatory finding');return `The exam found record-keeping gaps. The firm paid a ${fmt(p)} penalty and investors heard about it.`}},
  fundPoach:{weight:1.2,when:s=>!!s.fund&&(s.fund.staff||[]).length>=1&&fundTrack(s).months>=6,make:s=>{
    let f=s.fund,x=epick(s,f.staff),raise=roundTo(x.salary*.12,100);
    return {title:x.name+' has another offer',text:`A rival firm is trying to hire ${x.name}, your ${(STAFF_ROLES[x.role]?.label||x.role).toLowerCase()}. They would like a conversation about pay.`,sid:x.id,raise,choices:[['Match with a raise','Salary +'+fmt(raise)+' a year · they stay',true],['Let them go','Free · you will need to hire a replacement',true]],fallback:1}},
    pick:(s,e,i)=>{let f=s.fund,x=(f.staff||[]).find(p=>p.id===e.sid);if(!x)return 'They had already moved on.';
      if(i===0){x.salary+=e.raise;return `${x.name} accepted the raise and stayed.`}
      f.staff=f.staff.filter(p=>p!==x);return `${x.name} left for the rival firm.`}}
});
const fund21Api={fundLeague,fundRisk,peersInit,peerMonth,peerEffects};
const fundApi={fundTransfer,fundCapital,fundSetupFee,fundInit,fundTrack,fundAppeal,fundMarketInfo,fundMarket,fundPitch,fundAskContact,fundLetter,fundSetFees,fundSetOpen,fundUpgrade,fundFirmMove,fundInvestIndex,fundSellIndex,fundRaiseCash,fundHealth,launchFund,fundTier,fundAum,FUND_TIERS,FUND_STYLES,INVESTOR_TYPES,typeOpen,fundNav,newProspect};

/* ---------- v0.17: contacts have lives ---------- */
const STAFF_TITLES=['Analyst','Engineer','Nurse','Teacher','Accountant','Sales representative','Technician','Designer','Operations associate'];
const MGR_TITLES=['Operations manager','Regional manager','Store manager','Engineering manager','Sales director','Finance manager'];
const EXEC_TITLES=['Chief operating officer','VP of finance','Chief technology officer','Managing director','President'];
const npcOf=(s,r)=>r.npc!=null?s.people.find(p=>p.id===r.npc):null;
function seedProfile(s,r){
  let ci=s.costIndex||1,k=r.kind,rich=s.scenario==='trust'&&k==='family'?12:1,u=erand(s);
  let wealth=({family:Math.exp(10.6+erand(s)*1.5)*rich,friend:Math.exp(9.2+erand(s)*1.4),work:Math.exp(10+erand(s)*1.0)*(r.boss?2:1),mentor:Math.exp(13+erand(s)*1.5),contact:Math.exp(12.5+erand(s)*2),partner:Math.exp(9.6+erand(s)*1.4)})[k]||Math.exp(10+erand(s))*1;
  let level=k==='mentor'?(u<.5?'executive':'retired'):k==='work'?(r.boss?'manager':'staff'):u<.07?'retired':u<.15?'owner':u<.25?'executive':u<.5?'manager':'staff';
  let comp=r.employer!=null?s.companies.find(c=>c.id===r.employer):s.companies[Math.floor(erand(s)*s.companies.length)];
  if(level==='owner'||level==='retired')comp=null;
  let title=level==='executive'?epick(s,EXEC_TITLES):level==='manager'?epick(s,MGR_TITLES):level==='owner'?'Business owner':level==='retired'?'Retired':epick(s,STAFF_TITLES);
  let stake=level==='executive'?.0003+erand(s)*.008:level==='manager'?erand(s)*.0006:0;
  r.prof={wealth:Math.round(wealth*ci),employerId:comp?.id??null,employerName:comp?.name||null,level,title,stake,region:epick(s,Object.keys(s.regions||{Northport:1}))};
  return r.prof;
}
function profileOf(s,r){
  let np=npcOf(s,r);
  if(np){
    let c=s.companies.find(c=>c.id===np.company),stake=c&&np.shares?np.shares/c.shares:0,role=np.role||'';
    let exec=/executive|Founder/i.test(role),owner=/Entrepreneur/i.test(role)||stake>=.05,inv=/Investor|Asset manager/i.test(role);
    let level=np.retired?'retired':exec?'executive':owner?'owner':inv?'investor':'staff';
    return {wealth:npcWorth(s,np),employerId:c?.alive?c.id:null,employer:c?.name||null,title:role||'Investor',level,stake,npc:np,region:np.region};
  }
  if(!r.prof)seedProfile(s,r);
  let p=r.prof,c=p.employerId!=null?s.companies.find(c=>c.id===p.employerId):null;
  return {...p,employerId:c?.alive?c.id:null,employer:c?.name||p.employerName||null,npc:null};
}
function wealthBand(w){return w<5e4?'Under $50K':w<2.5e5?'$50K to $250K':w<1e6?'$250K to $1M':w<5e6?'$1M to $5M':w<2.5e7?'$5M to $25M':w<1e8?'$25M to $100M':w<1e9?'$100M to $1B':'Over $1B'}
function networkOf(s,r,p){
  let me=p.npc?.id,have=new Set((s.relations||[]).map(x=>x.npc).filter(x=>x!=null)),pool=new Map();
  const add=x=>{if(x&&!x.deceased&&x.id!==me&&!have.has(x.id)&&!x.ordinary)pool.set(x.id,x)};
  for(const id of p.npc?.connections||[])add(s.people.find(x=>x.id===id));
  if(p.employerId!=null)for(const x of s.people)if(x.company===p.employerId)add(x);
  if(!p.npc&&p.region)for(const x of s.people)if(x.region===p.region&&(x.reputation||0)>=60)add(x);
  let list=[...pool.values()].filter(x=>(x.reputation||0)>=30);
  list.sort((a,b)=>npcWorth(s,b)-npcWorth(s,a));return list.slice(0,6);
}
const hireWeight=p=>p.level==='executive'||p.level==='owner'?.35:p.level==='manager'?.22:p.stake>=.01?.15:p.level==='staff'?.1:0;
function knownFacts(s,r){
  let p=profileOf(s,r),tier=r.bond<20?0:r.bond<40?1:r.bond<60?2:3,f={tier,title:p.title,level:p.level,employer:p.employer,region:p.region};
  if(tier>=1)f.band=wealthBand(p.wealth);
  if(tier>=2){f.wealth=p.wealth;f.stake=p.stake}
  if(tier>=3)f.knows=networkOf(s,r,p).map(x=>({id:x.id,name:x.name,role:x.role,company:s.companies.find(c=>c.id===x.company)?.name||'',reputation:x.reputation,chance:introChance(s,r,x)}));
  f.canHire=!!p.employerId&&['executive','owner','manager'].includes(p.level);
  f.hireChance=p.employerId?clamp(.12+hireWeight(p)+r.bond/260+(s.reputation||0)/500+((s.character??50)-50)/600-(s.market.unemployment-.04)*2,.05,.8):0;
  return f;
}
function introChance(s,r,t){return clamp(.14+r.bond/170+(s.reputation||0)/220+((s.character??50)-50)/500-(t.reputation||0)/230-(npcWorth(s,t)>5e8?.06:0),.04,.78)}
function makeNpcContact(s,np,o={}){
  s.relations??=[];let have=s.relations.find(r=>r.npc===np.id);if(have){bump(have,o.bump??3);return have}
  if(s.relations.length>=40){let weak=s.relations.filter(r=>r.kind==='contact'&&r.bond<20).sort((a,b)=>a.bond-b.bond)[0];if(!weak)return null;s.relations=s.relations.filter(r=>r!==weak)}
  s.relId=(s.relId||0)+1;let c=s.companies.find(c=>c.id===np.company);
  let r={id:s.relId,name:np.name,kind:'contact',role:np.role||'Investor',bond:o.bond??12+Math.floor(erand(s)*8),met:s.day,last:s.day,bday:Math.floor(erand(s)*365),age:np.age,trait:epick(s,TRAITS),flags:{},log:[],cd:{},npc:np.id,introducedBy:o.via??null};
  s.relations.push(r);logRel(s,r,o.note||'You met.');(s.network??={})[np.id]=Math.round(r.bond);return r;
}
function scheduleEvent(s,key,params,delay){(s.scheduledEvents??=[]).push({day:s.day+delay,key,params})}
const INTRO_NO=['is traveling this month and is not taking meetings','does not take cold introductions','had an assistant pass on your note politely','asked you to come back with more of a track record','is heads-down on a deal and cannot spare the time'];
function requestIntro(s,id){
  ensureRelations(s);let p=s.people.find(x=>x.id===id&&!x.deceased);if(!p)return {ok:false,text:'They are no longer available.'};
  let cd=(s.introCd||{})[id]||0;if(cd>s.day)return {ok:false,text:`${p.name}’s office asked you to wait until ${dateStr(cd)}.`};
  if(s.relations.some(r=>r.npc===id))return {ok:false,text:'You already know them. Use your connection from the People page.'};
  let via=s.relations.filter(r=>r.bond>=40).find(r=>networkOf(s,r,profileOf(s,r)).some(x=>x.id===id));
  let chance=clamp(.1+(s.reputation||0)/180+s.knowledge/500+((s.character??50)-50)/400+(s.job?.company===p.company?.1:0)+(via?.22:0)-(p.reputation||0)/190-(npcWorth(s,p)>5e8?.05:0),.03,.75);
  if(erand(s)<chance){
    let c=makeNpcContact(s,p,{via:via?.id,note:via?`Introduced through ${via.name}.`:'Reached out cold and they agreed to talk.'});
    if(!c)return {ok:false,text:'Your circle is full. Let a weaker contact fade first.'};
    scheduleEvent(s,'introCall',{relId:c.id},1+Math.floor(erand(s)*3));
    s.dealNetwork=Math.min(100,(s.dealNetwork||0)+1);
    mail(s,'Introduction',`${p.name} agreed to a short call${via?` after ${via.name} vouched for you`:''}. It will be in a few days.`,null,c.id);
    return {ok:true,accepted:true,text:`${p.name} agreed to a short call${via?`, thanks to ${via.name}`:''}. Expect it in a few days.`,days:1};
  }
  (s.introCd??={})[id]=s.day+25+Math.floor(erand(s)*25);
  return {ok:true,accepted:false,text:`${p.name} ${epick(s,INTRO_NO)}. You can try again later.`,days:1};
}
function attemptIntro(s,r,t){
  let chance=introChance(s,r,t),first=r.name.split(' ')[0];
  if((s.introCd||{})[t.id]>s.day)return {ok:true,text:`${t.name} is not available yet.`};
  if(erand(s)<chance){
    let c=makeNpcContact(s,t,{via:r.id,note:`Introduced by ${r.name}.`});if(!c)return {ok:true,text:'Your circle is full.'};
    scheduleEvent(s,'introCall',{relId:c.id},1+Math.floor(erand(s)*3));s.dealNetwork=Math.min(100,(s.dealNetwork||0)+1.5);addRep(s,.2,'Introduction through '+first);bump(r,-1);
    mail(s,'Introduction',`${first} introduced you to ${t.name}, who agreed to a short call.`,null,c.id);
    return {ok:true,text:`${first} introduced you to ${t.name}. A short call is being set up.`};
  }
  (s.introCd??={})[t.id]=s.day+30+Math.floor(erand(s)*30);bump(r,-1);
  return {ok:true,text:`${first} asked, but ${t.name} ${epick(s,INTRO_NO)}.`};
}
function offerFor(s,companyId,via){
  let c=s.companies.find(x=>x.id===companyId&&x.alive);if(!c||s.study||active(s))return null;
  let degree=/degree|MBA/.test(s.education),best=null;
  for(const j of jobs){
    if(j[2]&&!degree)continue;let rel=(s.fieldExperience||{})[j[4]]||0,exp=rel+.25*Math.max(0,s.experience-rel);if(exp+365<j[3])continue;
    let pay=Math.round(j[1]*(s.costIndex||1)*(.85+c.quality*.3+.1));if(!best||pay>best.pay)best={name:j[0],pay,degree:j[2],exp:j[3],field:j[4]};
  }
  return best?{...best,id:'ref-'+companyId+'-'+s.day,company:companyId,chance:1,status:'Offer',expires:s.day+10,via}:null;
}
function giveOffer(s,o,who){
  if(!o)return false;if(s.offers.some(x=>x.company===o.company&&x.expires>s.day))return false;s.offers.push(o);
  mail(s,'Job offer',`${o.name} at ${s.companies.find(c=>c.id===o.company)?.name||'the employer'} through ${who}. Offer expires in 10 days.`);return true;
}
Object.assign(lifeEvents,{
  introCall:{forced:true,weight:0,when:s=>true,make:(s,params)=>{
    let r=relById(s,params?.relId);if(!r)return null;let p=profileOf(s,r),keys=['advice'],ch=[['Ask for career advice','Low pressure · learn how they got here · bond +',true]];
    if(p.employerId){keys.push('job');ch.push([`Pitch yourself for a role at ${p.employer}`,'A real shot, but a stretch on a first call',true])}
    keys.push('invest');ch.push(['Ask how they approach investing','Knowledge + · bond +',true]);
    if(s.fund&&p.wealth>=50000){keys.push('fund');ch.push([`Pitch ${s.fund.name}`,'Cold pitches to new contacts rarely land',true])}
    keys.push('casual');ch.push(['Keep it casual and build rapport','Bond +9 · safest',true]);
    let first=r.name.split(' ')[0];
    return {title:`A call with ${first}`,text:`${r.name}${p.title?`, ${p.title.toLowerCase()}${p.employer?' at '+p.employer:''},`:''} has 20 minutes for a quick call. How do you want to use it?`,relId:r.id,keys,choices:ch,fallback:ch.length-1}},
    pick:(s,e,i)=>{
      let r=relById(s,e.relId);if(!r)return 'They were unreachable.';let p=profileOf(s,r),key=e.keys[i],first=r.name.split(' ')[0],roll=rand(s);
      let imp=.35+(s.reputation||0)/140+s.knowledge/220+((s.character??50)-50)/320+(r.flags.warm?.08:0)-(p.npc?(p.npc.reputation||0)/330:0);
      let out='';touch(s,r);
      if(key==='casual'){bump(r,9);r.flags.warm=true;out=`${first} enjoyed the chat. You left on good terms.`}
      else if(key==='invest'){bump(r,5);s.knowledge+=.8;out=`${first} shared how they think about risk and patience. Knowledge +0.8.`}
      else if(key==='advice'){
        bump(r,7+Math.floor(rand(s)*5));s.knowledge+=.5;out=`${first} walked you through their path. Knowledge +0.5.`;
        if(r.kind==='contact'&&roll<imp*.3&&(s.reputation||0)>=8&&!hasRel(s,['mentor'])){r.kind='mentor';r.role='Mentor, '+(p.title||'advisor').toLowerCase();bump(r,10);addRep(s,.5,'Found a mentor');out+=` ${first} offered to mentor you.`}
        else if(roll<imp*.5){let t=networkOf(s,r,p)[0];if(t&&!((s.introCd||{})[t.id]>s.day)){let c=makeNpcContact(s,t,{via:r.id,note:`Introduced by ${r.name}.`});if(c){scheduleEvent(s,'introCall',{relId:c.id},2+Math.floor(rand(s)*4));out+=` ${first} also offered to introduce you to ${t.name}.`}}}
      }
      else if(key==='job'){
        if(roll<clamp(imp*.8-.1,.05,.75)){let o=offerFor(s,p.employerId,r.name);if(giveOffer(s,o,first)){bump(r,3);out=`${first} liked you and passed your name to hiring. An offer for ${o.name} is on its way.`}else{bump(r,3);out=`${first} had nothing that fit your background right now but will keep you in mind.`}}
        else{bump(r,2);out=`${first} said there were no openings that fit right now.`}
      }
      else if(key==='fund'){let res=fundAskContact(s,r);out=res.text}
      logRel(s,r,'Intro call');return out;}},
  familyJob:{weight:1.2,when:s=>!s.job&&!s.study&&!active(s)&&s.day>30&&(s.relations||[]).some(r=>['family','friend'].includes(r.kind)&&r.bond>=35&&offerFor(s,profileOf(s,r).employerId)),make:s=>{
    let list=s.relations.filter(r=>['family','friend'].includes(r.kind)&&r.bond>=35&&offerFor(s,profileOf(s,r).employerId)),r=list[Math.floor(rand(s)*list.length)],p=profileOf(s,r),first=r.name.split(' ')[0];
    return {title:`${first} can get you in the door`,text:`${r.name} (${r.role.toLowerCase()}) works at ${p.employer} and says the team is hiring. ${first} offers to put in a word for you.`,relId:r.id,choices:[['Accept the help','An offer to consider · bond +3',true],['Thank them and decline','No change',true]],fallback:1}},
    pick:(s,e,i)=>{if(i===1)return 'You thanked them for thinking of you.';let r=relById(s,e.relId);if(!r)return 'The moment passed.';let p=profileOf(s,r),o=offerFor(s,p.employerId,r.name);if(!giveOffer(s,o,r.name.split(' ')[0]))return 'Nothing came of it this time.';bump(r,3);addRep(s,-.1,'Got a job through family');return `${r.name.split(' ')[0]} came through. An offer for ${o.name} is waiting in your Career page.`}}
});
const contactsApi={profileOf,knownFacts,networkOf,requestIntro,attemptIntro,offerFor,makeNpcContact,wealthBand,introChance,scheduleEvent,hireWeight};

/* ---------- v0.18: research staff, trading costs and auto-invest strategies ---------- */
/* Strategies run on a personal account (key 'me', needs an assistant) or on the fund (key 'fund', needs the right staff).
   Scores use deterministic noise (a hash of the company and the month), so a preview and a real run always agree. */
const STAFF_ROLES={
  analyst:{label:'Analyst',salary:95000,skill:[.8,1.1],min:0,cover:2,desc:'Covers two sectors, assigned automatically. Sharpens auto-invest picks, flags risky stocks and writes monthly ideas.'},
  senior:{label:'Senior analyst',salary:210000,skill:[1.3,1.7],min:1,cover:4,desc:'Covers four sectors with a stronger track record. Needs the Boutique team.'},
  trader:{label:'Trader',salary:110000,skill:[.8,1.2],min:1,desc:'Works orders carefully. Cuts spread and price impact on every fund trade.'},
  sales:{label:'Sales and investor relations',salary:90000,skill:[.8,1.2],min:0,desc:'Finds new investors, sends pitches within the limits you set on the Sales desk and keeps investors informed.'},
  head:{label:'Head of distribution',salary:240000,skill:[1.3,1.7],min:2,desc:'Opens doors to institutions and lifts every pitch. Needs the Institutional team.'},
  compliance:{label:'Compliance and operations',salary:100000,skill:[1,1],min:0,desc:'Required once the fund passes $25M. Keeps investors confident and institutions interested.'}
};
const STAFF_CAP=[2,8,30,120,400,1200];
const STRATS={
  index:{label:'Index tracker',desc:'Hold the broad market index. Lowest cost, no stock picking.',analysts:0,knowledge:0,research:false},
  dividend:{label:'Dividend income',desc:'Profitable companies with covered dividends and modest debt.',analysts:0,knowledge:0,research:false},
  momentum:{label:'Momentum',desc:'Buy what has risen over six months, with a penalty for wild swings.',analysts:0,knowledge:0,research:false},
  lowvol:{label:'Low volatility',desc:'Steady, profitable companies with the calmest price history.',analysts:0,knowledge:0,research:false},
  value:{label:'Value',desc:'Cheap earnings, solid cash and manageable debt. Uses research.',analysts:1,knowledge:15,research:true},
  growth:{label:'Growth',desc:'Fast revenue and profit growth at a sensible price. Uses research.',analysts:1,knowledge:15,research:true},
  quality:{label:'Quality',desc:'High margins, net cash and steady earnings. Uses research.',analysts:1,knowledge:15,research:true},
  blend:{label:'Multi-factor blend',desc:'Combines value, quality and momentum. Uses research.',analysts:2,knowledge:25,research:true}
};
const FREQ={weekly:7,monthly:30,quarterly:91};
const acctOf=(s,key)=>key==='fund'?s.fund:s;
const hnoise=(s,id,month,salt)=>{let h=(s.seed^0x9e3779b9)>>>0,str=id+'|'+month+'|'+salt;for(let i=0;i<str.length;i++)h=Math.imul(h^str.charCodeAt(i),16777619)>>>0;h^=h>>>13;h=Math.imul(h,0x5bd1e995)>>>0;h^=h>>>15;return (h%2000)/1000-1};
function staffInit(f){f.staff??=[];f.staffId??=1;return f.staff}
const staffActive=(s,f,role)=>(f?.staff||[]).filter(x=>x.role===role&&x.hired+30<=s.day);
const staffSkill=(s,f,role)=>staffActive(s,f,role).reduce((v,x)=>v+x.skill,0);
const staffCostYear=f=>(f?.staff||[]).reduce((v,x)=>v+x.salary,0);
const fundTraderCut=s=>s.fund?Math.min(.4,staffSkill(s,s.fund,'trader')*.12):0;
const complianceNeeded=(s,f)=>fundAum(s)>=2.5e7*(s.costIndex||1);
const hasCompliance=(s,f)=>staffActive(s,f,'compliance').length>0;
function coverSkill(s,f,sector){
  let v=0;for(const x of staffActive(s,f,'analyst'))if((x.sectors||[]).includes(sector))v+=x.skill;
  for(const x of staffActive(s,f,'senior'))if((x.sectors||[]).includes(sector))v+=x.skill*1.15;return v;
}
function coveredSectors(s,f){return sectors.filter(k=>coverSkill(s,f,k)>0)}
function staffUsed(f){return (f.staff||[]).length}
function staffCap(f){return STAFF_CAP[Math.min(f.team||0,STAFF_CAP.length-1)]}
function hireInfo(s,role){
  let f=fundInit(s),r=STAFF_ROLES[role];if(!f||!r)return {ok:false,why:'Not available'};
  let sal=Math.round(r.salary*(s.costIndex||1)/1000)*1000,fee=Math.round(sal*.25),why='';
  if((f.team||0)<r.min)why='Needs the '+FUND_TIERS[r.min].name+' team';
  else if(staffUsed(f)>=staffCap(f))why='Your '+fundTier(f).name.toLowerCase()+' team has no more desks ('+staffCap(f)+')'+(f.team<FUND_TIERS.length-1?'. Upgrade the platform to add desks.':'');
  else if(f.firm.cash<fee)why='The firm needs '+fmt(fee)+' for the recruiter';
  return {ok:!why,why,salary:sal,fee};
}
function fundHire(s,role,sector){
  let f=fundInit(s),r=STAFF_ROLES[role],info=hireInfo(s,role);if(!f||!r)return {ok:false,text:'Not available.'};if(!info.ok)return {ok:false,text:info.why};
  staffInit(f);let sk=r.skill[0]+erand(s)*(r.skill[1]-r.skill[0]);
  let name=freshName(s,()=>epick(s,FIRST)+' '+epick(s,SURNAMES)),x={id:f.staffId++,role,name,skill:Math.round(sk*100)/100,salary:Math.round(info.salary*(.92+sk*.08)/1000)*1000,hired:s.day};
  if(r.cover)x.sectors=[];
  f.firm.cash-=info.fee;fundMonthExp(f,info.fee,'Recruiting');f.staff.push(x);
  if(r.cover){if(f.coverAuto!==false)autoCover(s,f);else{let have=new Set(f.staff.flatMap(a=>a.sectors||[]));let free=sectors.filter(k=>!have.has(k));x.sectors=[sectors.includes(sector)?sector:free[0]||sectors[0]];while(x.sectors.length<r.cover){let nx=free.find(k=>!x.sectors.includes(k))||sectors.find(k=>!x.sectors.includes(k));x.sectors.push(nx)}}}
  mail(s,'New hire',`${x.name} joined ${f.name} as ${r.label.toLowerCase()}${x.sectors?', covering '+x.sectors.join(' and '):''}. Salary ${fmt(x.salary)} a year. They are fully effective in 30 days.`);
  return {ok:true,text:`${x.name} joined as ${r.label.toLowerCase()}. Recruiter fee ${fmt(info.fee)}.`,person:x};
}
function fundFire(s,id){
  let f=fundInit(s),x=(f?.staff||[]).find(p=>p.id===id);if(!x)return {ok:false,text:'No such employee.'};
  let sev=Math.round(x.salary/12),paid=Math.min(f.firm.cash,sev);f.firm.cash-=paid;fundMonthExp(f,sev,'Severance');f.firm.arrears+=sev-paid;f.staff=f.staff.filter(p=>p!==x);if(f.coverAuto!==false)autoCover(s,f);
  return {ok:true,text:`${x.name} left. Severance ${fmt(sev)}.`};
}
function fundAssign(s,id,sector,slot=0){
  let f=fundInit(s),x=(f?.staff||[]).find(p=>p.id===id);if(!x||!x.sectors||!sectors.includes(sector))return {ok:false,text:'Not possible.'};
  if(x.sectors.some((k,i)=>k===sector&&i!==slot))return {ok:false,text:'They already cover that sector.'};
  f.coverAuto=false;x.sectors[slot]=sector;x.hired=Math.max(x.hired,s.day-15);return {ok:true,text:`${x.name} now covers ${x.sectors.join(' and ')}. Re-learning a sector takes about two weeks.`};
}
function houseView(s,c){
  let f=s.fund;if(!f)return null;let k=coverSkill(s,f,c.sector);if(k<=0)return null;
  let a=analyst(s,c),t=(c.quality-.5)*.5+clamp(c.expectedProfit/Math.max(1,c.profit)-1,-.5,.5)*.4,month=Math.floor(s.day/30);
  let upside=a.upside*.55+t*Math.min(1,.35+k*.3)+hnoise(s,c.id,month,'hv')*.12/(1+k);
  let rating=upside>.18?'Overweight':upside<-.12?'Underweight':'Neutral',conv=k<1?'Low':k<2.2?'Medium':'High';
  return {rating,conviction:conv,upside,target:c.price*(1+upside),skill:k,analysts:staffActive(s,f,'analyst').concat(staffActive(s,f,'senior')).filter(x=>x.sectors.includes(c.sector)).map(x=>x.name)};
}
/* ----- features and scoring ----- */
let featCache={s:null,day:-1,map:null};
function features(s){
  if(featCache.s===s&&featCache.day===s.day)return featCache.map;
  let m=new Map();
  for(const c of s.companies){
    if(!c.alive||!(c.price>0))continue;
    let h=c.history,n=h.length,cap=c.price*c.shares,last=h[n-1],ret=(k)=>n>k?last/h[n-1-k]-1:null;
    let rs=[];for(let i=Math.max(1,n-60);i<n;i++)rs.push(h[i]/h[i-1]-1);let mu=rs.length?rs.reduce((a,b)=>a+b,0)/rs.length:0,vol=rs.length>5?Math.sqrt(rs.reduce((a,b)=>a+(b-mu)*(b-mu),0)/(rs.length-1)):c.vol;
    let sur=(c.earnings||[]).slice(-4).map(e=>e.surprise),surprise=sur.length?sur.reduce((a,b)=>a+b,0)/sur.length:0;
    m.set(c.id,{c,cap,pe:c.profit>0?cap/c.profit:null,ey:c.profit/cap,yld:c.yield,mom6:ret(126)??ret(Math.max(1,n-2))??0,mom12:ret(251),m1:ret(21),m3:ret(63),vol,debtCap:(c.debt||0)/cap,netCash:((c.cash||0)-(c.debt||0))/cap,surprise,margin:c.margin,growth:c.growth,t:(c.quality-.5)*2+clamp(c.expectedProfit/Math.max(1,c.profit)-1,-.5,.5)});
  }
  featCache={s,day:s.day,map:m};return m;
}
function zmap(list,fn){
  let v=list.map(fn),mu=v.reduce((a,b)=>a+b,0)/Math.max(1,v.length),sd=Math.sqrt(v.reduce((a,b)=>a+(b-mu)*(b-mu),0)/Math.max(1,v.length))||1,o=new Map();list.forEach((x,i)=>o.set(x.c.id,clamp((v[i]-mu)/sd,-3,3)));return o;
}
function strategyUniverse(s,key,id){
  let fs=[...features(s).values()],def=STRATS[id];
  fs=fs.filter(x=>!x.c.id.startsWith('ipo')&&x.c.history.length>=25&&x.cap>=2e7);
  if(key==='fund'){fs=fs.filter(x=>{let hv=houseView(s,x.c);return !(hv&&hv.rating==='Underweight'&&hv.skill>=1)})}
  return fs;
}
function strategyScores(s,key,id,fs){
  let def=STRATS[id],scores=new Map();
  if(id==='index'||!fs.length)return scores;
  let comp={};
  const zs=(name,fn,list=fs)=>comp[name]=zmap(list,fn);
  let elig=fs;
  if(id==='dividend')elig=fs.filter(x=>x.c.profit>0&&x.yld>0&&x.debtCap<.5);
  if(id==='lowvol'||id==='value'||id==='quality')elig=fs.filter(x=>x.c.profit>0);
  if(id==='growth')elig=fs.filter(x=>x.c.profit>0&&(x.pe==null||x.pe<90));
  if(id==='blend')elig=fs.filter(x=>x.c.profit>0);
  if(!elig.length)return scores;
  let f=key==='fund'?s.fund:null,month=Math.floor(s.day/30);
  let value=zmap(elig,x=>x.ey*(1-Math.min(.6,x.debtCap))+x.netCash*.1),qual=zmap(elig,x=>x.margin*1.4+x.netCash*.4-x.debtCap*.5+x.surprise*.15),mom=zmap(elig,x=>(x.mom6||0)-x.vol*4),
    grow=zmap(elig,x=>x.growth*1.2+x.margin*.4-Math.max(0,(x.pe||20)-45)*.01),div=zmap(elig,x=>x.yld*1.2-x.debtCap*.2+x.margin*.1),low=zmap(elig,x=>-x.vol-Math.max(0,x.debtCap-.3)*.01),tz=zmap(elig,x=>x.t);
  for(const x of elig){
    let id2=x.c.id,base=id==='value'?value.get(id2):id==='quality'?qual.get(id2):id==='momentum'?mom.get(id2):id==='growth'?grow.get(id2):id==='dividend'?div.get(id2):id==='lowvol'?low.get(id2):(value.get(id2)+qual.get(id2)+mom.get(id2))/2.2;
    let skill=f?coverSkill(s,f,x.c.sector):0,sd=def.research?(f?.9/(1+skill*1.3):Math.max(.25,.7-s.knowledge/160)):.15,edge=def.research&&f?Math.min(.8,skill*.22):0;
    scores.set(id2,base-(def.research&&f&&skill<=0?2:0)+edge*tz.get(id2)+hnoise(s,id2,month,id)*sd);
  }
  return scores;
}
function strategyCheck(s,key,id){
  let def=STRATS[id];if(!def)return 'Unknown strategy';
  if(key==='fund'){let f=s.fund;if(!f)return 'You do not run a fund';let a=staffActive(s,f,'analyst').length+staffActive(s,f,'senior').length;if(a<def.analysts){let pending=(f.staff||[]).filter(x=>['analyst','senior'].includes(x.role)).length;return pending>=def.analysts?'Your new analysts need 30 days to settle in':`Needs ${def.analysts} analyst${def.analysts>1?'s':''} on the team`}if(def.research&&!coveredSectors(s,f).length)return 'Assign your analysts to sectors first'}
  else if(s.knowledge<def.knowledge)return `Needs ${def.knowledge} knowledge for your assistant to run it`;
  return '';
}
function strategyAccount(s,key,cfg){
  let a=acctOf(s,key),stocks=0,locked=new Set(cfg.locked||[]);
  for(const [id,q] of Object.entries(a.holdings||{})){if(q>0&&!locked.has(id)){let c=s.companies.find(c=>c.id===id);stocks+=q*(c?.price||0)}}
  let total=key==='fund'?fundAum(s):stocks+Math.max(0,a.cash)+(key==='me'?indexValue(s):0);
  let due=0;if(key==='fund'){let f=s.fund;for(const r of f.redemptions||[]){let i=f.investors.find(x=>x.id===r.invId);if(i&&r.due<=s.day+120)due+=i.units*(f.nav||1)*r.share}}
  let reserve=Math.max(cfg.reserve||0,(cfg.cashPct||0)*total,due);
  return {a,stocks,total,reserve,avail:Math.max(0,a.cash-reserve),locked,due};
}
function strategyPlan(s,key,cfgIn){
  let a=acctOf(s,key),cfg=cfgIn||a?.strategy;if(!a||!cfg)return null;let id=cfg.id,def=STRATS[id];
  let info=strategyAccount(s,key,cfg),out={id,orders:[],picks:[],base:0,reserve:info.reserve,note:''};
  if(id==='index'){
    let cur=key==='fund'?(a.index?.units||0)*indexPrice(s):indexValue(s),want=cur+info.avail,diff=want-cur;out.base=want;
    if(Math.abs(diff)>Math.max(100*(s.costIndex||1),want*.01)&&diff>0)out.orders.push({kind:'index',side:'Buy',value:diff});
    if(info.avail<=0&&cur>0&&info.reserve>a.cash+1){out.orders.push({kind:'index',side:'Sell',value:Math.min(cur,info.reserve-a.cash)})}
    return out;
  }
  let fs=strategyUniverse(s,key,id),scores=strategyScores(s,key,id,fs);out.universe=fs.length;
  let ranked=[...scores.entries()].sort((x,y)=>y[1]-x[1]).map(([id2])=>id2);if(!ranked.length){out.note='No eligible companies right now.';return out}
  let N=clamp(Math.round(cfg.positions||10),3,60),keep=Math.ceil(N*2),rank=new Map(ranked.map((x,i)=>[x,i]));
  let locked=info.locked,held=Object.entries(a.holdings).filter(([x,q])=>q>0&&!locked.has(x)).map(([x])=>x);
  let picks=held.filter(x=>rank.has(x)&&rank.get(x)<keep).sort((x,y)=>rank.get(x)-rank.get(y)).slice(0,N);
  for(const x of ranked){if(picks.length>=N)break;if(!picks.includes(x)&&!locked.has(x))picks.push(x)}
  let base=info.stocks+info.avail,maxW=clamp(cfg.maxWeight||.15,.03,.6),w=Math.min(maxW,1/picks.length);out.base=base;out.picks=picks;
  const val=x=>(a.holdings[x]||0)*(s.companies.find(c=>c.id===x)?.price||0);
  let minTrade=Math.max(150*(s.costIndex||1),base*.012);
  for(const x of held)if(!picks.includes(x))out.orders.push({kind:'stock',id:x,side:'Sell',value:val(x),why:'Dropped out of the strategy'});
  for(const x of picks){let target=base*w,diff=target-val(x);if(diff<-Math.max(minTrade,target*.35))out.orders.push({kind:'stock',id:x,side:'Sell',value:-diff,why:'Trim to target'});else if(diff>(held.includes(x)?Math.max(minTrade,target*.3):minTrade))out.orders.push({kind:'stock',id:x,side:'Buy',value:diff,rank:rank.get(x),why:held.includes(x)?'Top up to target':'New position'})}
  return out;
}
function strategyRun(s,key,force=false){
  let a=acctOf(s,key),cfg=a?.strategy;if(!a||!cfg)return {ok:false,text:'No strategy is set.'};
  if(!marketOpen(s))return {ok:false,text:'Markets are closed'+(marketHoliday(s.day)?' for '+marketHoliday(s.day):' on weekends')+'.'};
  let why=strategyCheck(s,key,cfg.id);if(why){cfg.on=false;return {ok:false,text:why}}
  let plan=strategyPlan(s,key,cfg),res={buys:0,sells:0,bought:0,sold:0,partial:false,trades:[]};if(!plan)return {ok:false,text:'No plan.'};
  let before=a.cash;
  for(const o of plan.orders.filter(o=>o.side==='Sell')){
    if(o.kind==='index'){let ok=key==='fund'?fundSellIndex(s,o.value):sellIndex(s,o.value);if(ok){res.sells++;res.sold+=o.value;res.trades.push({side:'Sell',ticker:'INDEX',value:o.value})}continue}
    let c=s.companies.find(c=>c.id===o.id);if(!c)continue;let held=a.holdings[o.id]||0,want=Math.min(held,Math.ceil(o.value/c.price)),tq=tradeQuote(s,o.id,-Math.max(1,want),key==='fund');
    if(!tq)continue;let qty=Math.max(1,want);if(tq.limit<qty){qty=tq.limit;res.partial=true;if(qty<1)continue}
    if(trade(s,o.id,-qty,key==='fund')){res.sells++;res.sold+=qty*tq.fill;res.trades.push({side:'Sell',ticker:c.ticker,qty,value:qty*tq.fill})}
  }
  let buys=plan.orders.filter(o=>o.side==='Buy').sort((x,y)=>(x.rank??0)-(y.rank??0));
  for(const o of buys){
    let info=strategyAccount(s,key,cfg),room=info.avail;if(room<=0)break;
    if(o.kind==='index'){let amt=Math.min(o.value,room);if(amt>=1&&(key==='fund'?fundInvestIndex(s,amt):investIndex(s,amt))){res.buys++;res.bought+=amt;res.trades.push({side:'Buy',ticker:'INDEX',value:amt})}continue}
    let c=s.companies.find(c=>c.id===o.id);if(!c)continue;let spend=Math.min(o.value,room),qty=Math.floor(spend/(c.price*1.01));if(qty<1)continue;
    let tq=tradeQuote(s,o.id,qty,key==='fund');if(!tq)continue;if(!tq.eligible){qty=Math.min(qty,tq.limit,tq.float);while(qty>0){let q2=tradeQuote(s,o.id,qty,key==='fund');if(q2&&q2.total<=a.cash-info.reserve&&q2.eligible)break;qty=Math.floor(qty*.9);if(qty<1)break}if(qty<1)continue;res.partial=true;tq=tradeQuote(s,o.id,qty,key==='fund')}
    if(tq&&trade(s,o.id,qty,key==='fund')){res.buys++;res.bought+=tq.total;res.trades.push({side:'Buy',ticker:c.ticker,qty,value:tq.total})}
  }
  cfg.last=s.day;cfg.retry=res.partial?(cfg.retry||0)+1:0;cfg.working=res.partial&&cfg.retry<=5;cfg.next=s.day+(FREQ[cfg.freq]||30);
  (cfg.log??=[]).unshift({day:s.day,buys:res.buys,sells:res.sells,bought:Math.round(res.bought),sold:Math.round(res.sold),partial:res.partial,trades:res.trades.slice(0,12)});cfg.log=cfg.log.slice(0,20);
  return {ok:true,text:res.buys+res.sells?`Auto-invest made ${res.buys} buy${res.buys===1?'':'s'} and ${res.sells} sell${res.sells===1?'':'s'}.`:'Auto-invest checked the portfolio. Nothing needed to change.',...res};
}
function setStrategy(s,key,o){
  let a=acctOf(s,key);if(!a)return {ok:false,text:'Not available.'};if(key==='fund')fundInit(s);
  if(!STRATS[o.id])return {ok:false,text:'Choose a strategy.'};
  let why=strategyCheck(s,key,o.id);if(why)return {ok:false,text:why};
  let cfg={id:o.id,positions:clamp(Math.round(+o.positions||10),3,key==='fund'?60:40),maxWeight:clamp(+o.maxWeight||.15,.03,.6),cashPct:clamp(+o.cashPct||0,0,.6),reserve:Math.max(0,+o.reserve||0),freq:FREQ[o.freq]?o.freq:'monthly',on:!!o.on,manageExisting:!!o.manageExisting,log:a.strategy?.log||[],next:s.day,last:a.strategy?.last||null,working:false};
  if(key==='fund')cfg.cashPct=Math.max(cfg.cashPct,.02);
  cfg.locked=cfg.manageExisting?[]:Object.entries(a.holdings||{}).filter(([,q])=>q>0).map(([x])=>x);
  let prev=a.strategy;cfg.since=prev?.since??s.day;cfg.idx0=prev?.idx0??indexPrice(s);cfg.base=prev?.base??strategyEquity(s,key);cfg.twr0=prev?.twr0??acctOf(s,key).perf?.twr??1;cfg.gain0=prev?.gain0??acctOf(s,key).perf?.gain??0;cfg.fees=prev?.fees||0;a.strategy=cfg;return {ok:true,text:cfg.on?'Auto-invest is on. It will start on the next trading day.':'Strategy saved but paused.'};
}
const strategyEquity=(s,key)=>key==='fund'?fundAum(s):Object.entries(s.holdings).reduce((v,[id,q])=>v+q*(s.companies.find(x=>x.id===id)?.price||0),0)+Math.max(0,s.cash)+indexValue(s);
function strategyReport(s,key){let a=acctOf(s,key),c=a?.strategy;if(!c||c.base==null)return null;let eq=strategyEquity(s,key);c.twr0??=a.perf?.twr??1;c.gain0??=a.perf?.gain??0;let p=a.perf||{twr:1,gain:0},ret=p.twr/c.twr0-1;return {days:s.day-c.since,base:c.base,now:eq,ret,gain:p.gain-c.gain0,idxRet:indexPrice(s)/c.idx0-1,fees:c.fees||0,trades:(a.trades||[]).filter(x=>x.day>=c.since).length}}
function addAlert(s,id,dir,price){let c=s.companies.find(c=>c.id===id);if(!c||!c.alive)return {ok:false,text:'That company is not listed.'};if(!(price>0))return {ok:false,text:'Enter a price above zero.'};s.alerts??=[];if(s.alerts.length>=20)return {ok:false,text:'You can keep up to 20 alerts.'};s.alerts.push({id:s.nextId++,cid:id,dir:dir==='below'?'below':'above',price,made:s.day});return {ok:true,text:'Alert set for '+c.ticker+' '+(dir==='below'?'below':'above')+' $'+(+price).toFixed(2)+'.'}}
function removeAlert(s,id){s.alerts=(s.alerts||[]).filter(a=>a.id!==id);return true}
function alertsDay(s){if(!s.alerts?.length)return;let keep=[];for(const a of s.alerts){let c=s.companies.find(c=>c.id===a.cid);if(!c||!c.alive)continue;if(a.dir==='above'?c.price>=a.price:c.price<=a.price)mail(s,'Price alert · '+c.ticker,c.name+' is at $'+c.price.toFixed(2)+', '+(a.dir==='above'?'above':'below')+' your alert of $'+a.price.toFixed(2)+'.');else keep.push(a)}s.alerts=keep}
function setNote(s,id,text){s.notes??={};text=String(text||'').slice(0,1200);if(text.trim())s.notes[id]={text,day:s.day};else delete s.notes[id];return true}
function stopStrategy(s,key){let a=acctOf(s,key);if(a?.strategy)a.strategy.on=false;return true}
const assistantFee=s=>{let c=s.strategy;if(!c)return 0;let eq=Object.entries(s.holdings).reduce((v,[id,q])=>v+q*(s.companies.find(x=>x.id===id)?.price||0),0)+indexValue(s);return Math.max(25*(s.costIndex||1),eq*.003/12)};
function strategyDay(s){
  for(const key of ['me','fund']){
    let a=acctOf(s,key),cfg=a?.strategy;if(!cfg?.on)continue;
    if(key==='me'&&s.day%30===0){let fee=assistantFee(s);if(s.cash+s.savings>=fee){let paid=takeCash(s,fee,true);cfg.fees=(cfg.fees||0)+paid;book(s,'out','Investing assistant',paid)}else{cfg.on=false;mail(s,'Auto-invest paused','You could not pay your investing assistant, so auto-invest is off.')}}
    if(!cfg.on)continue;
    if(!marketOpen(s))continue;if(!cfg.working&&s.day<(cfg.next??0))continue;
    let r=strategyRun(s,key);
    if(!r.ok&&!cfg.on)mail(s,'Auto-invest paused',(key==='fund'?s.fund.name+': ':'')+r.text);
  }
}
/* ----- sales, compliance and analyst effects on the fund ----- */
function remindersDay(s){
  for(const o of s.offers||[])if(!o.warned&&o.expires-s.day<=3&&o.expires>s.day){o.warned=true;mail(s,'Job offer expires soon',`${o.name} expires on ${dateStr(o.expires)}. Accept or decline it in Career.`)}
  for(const d of s.privateDeals||[])if(!d.warned&&d.expires-s.day<=3&&d.expires>s.day){d.warned=true;mail(s,'Private deal closing soon',`${d.name||'A private deal'} expires on ${dateStr(d.expires)}.`)}
}
function staffDay(s,f){
  for(const x of f.staff||[])if(x.hired+30===s.day)mail(s,'Up to speed',`${x.name} has finished settling in and is now fully contributing at ${f.name}.`);
  salesDesk(s,f);
}
function staffMonth(s,f){
  let sales=staffSkill(s,f,'sales'),head=staffSkill(s,f,'head'),n=0;
  eventRandom(s,()=>{
    let leads=sales*.7+head*1.1,k=Math.floor(leads)+(erand(s)<leads%1?1:0);
    for(let i=0;i<k&&f.prospects.length<40;i++){newProspect(s,f,{source:'Sales team',minTier:head>0&&erand(s)<.5?2:undefined,maxTier:head>0?undefined:1});n++}
    if(sales+head>0)for(const i of f.investors)i.sat=clamp(i.sat+Math.min(2,(sales+head)*.5),0,100);
    if(complianceNeeded(s,f)&&!hasCompliance(s,f)){for(const i of f.investors)i.sat=clamp(i.sat-1.5,0,100);if(!f.compMail||s.day-f.compMail>180){f.compMail=s.day;mail(s,'Compliance gap',`${f.name} has passed $25M without a compliance and operations officer. Investors are uneasy and institutions will not commit. Hire one from the Firm tab.`)}}
    let best=null;for(const c of s.companies){if(!c.alive)continue;let v=houseView(s,c);if(v&&v.rating==='Overweight'&&(!best||v.upside>best.v.upside))best={c,v}}
    if(best&&erand(s)<.7)mail(s,'Analyst idea',`${best.v.analysts[0]||'Your team'} likes ${best.c.name} (${best.c.ticker}): target ${fmt(best.v.target)} versus ${fmt(best.c.price)}, ${Math.round(best.v.upside*100)}% upside, ${best.v.conviction.toLowerCase()} conviction. Open the trading desk to research it.`);
  });
  if(n){salesInit(f).rep.found+=n;let nm=f.prospects.slice(-n).map(p=>p.name);mail(s,'New leads',`Your sales team found ${n} new prospect${n>1?'s':''} for ${f.name}: ${nm.slice(0,4).join(', ')}${n>4?', …':''}. ${salesInit(f).auto?'The sales desk will pitch them within your limits.':'Pitch them from the Fundraising tab.'}`)}
  salesMonth(s,f);retainersMonth(s,f);
}
const stratApi={stressTest,INSURANCE,setInsurance,THEMES,themeMonth,fundPerf,pipelineCount,marketOpen,marketHoliday,perfDay,investedValue,makeTicker,fixTickers,cashOut,corporateActions,withholding,fedTax,ageYears,satisfactionTarget,annualReview,strategyReport,addAlert,removeAlert,alertsDay,setNote,strategyEquity,STAFF_ROLES,STAFF_CAP,STRATS,FREQ,staffActive,staffSkill,staffCostYear,hireInfo,fundHire,fundFire,fundAssign,houseView,coverSkill,coveredSectors,staffCap,staffUsed,complianceNeeded,hasCompliance,strategyPlan,strategyRun,setStrategy,stopStrategy,strategyCheck,assistantFee,features,fundTraderCut};

/* ---------- v0.23: sales desk, owner pay, closing, private funds, life and wealth-aware events ---------- */
const wealthTier=s=>{let w=Math.max(0,worth(s))/(s.costIndex||1);return w<2.5e4?0:w<2.5e5?1:w<2.5e6?2:w<2.5e7?3:4};
const TIER_NAMES=['Getting started','Building','Comfortable','Wealthy','Ultra-wealthy'];

/* ----- sales desk: delegate pitching within guardrails ----- */
const MARKET_LEVELS={off:{label:'Off',pct:0,floor:0,desc:'No paid marketing. Leads come only from your reputation and network.'},lean:{label:'Lean',pct:.08,floor:400,desc:'Small, steady spend. Good while the firm is still unprofitable.'},steady:{label:'Steady',pct:.15,floor:1200,desc:'A sensible share of fee income reinvested in finding investors.'},aggressive:{label:'Aggressive',pct:.3,floor:3500,desc:'Grow fast. Costs a large share of fees and needs cash in the firm.'}};
function salesInit(f){let sl=(f.sales??={auto:true,level:'steady',budget:0,minTicket:0,pitched:0,rep:{found:0,pitched:0,spent:0,won:0}});sl.level??='steady';sl.rep.upsold??=0;sl.rep.upsoldAmt??=0;return sl}
const pitchQuota=(s,f)=>{let sk=staffSkill(s,f,'sales')+staffSkill(s,f,'head')*1.4;return sk>0?Math.max(6,Math.round(sk*8)):0};
function fundSetSales(s,o){
  let f=fundInit(s);if(!f)return {ok:false,text:'You do not run a fund.'};let sl=salesInit(f);
  if(o.level!=null&&!MARKET_LEVELS[o.level])return {ok:false,text:'Pick a marketing level.'};
  let min=+o.minTicket||0,bud=+o.budget||0;if(min<0||bud<0)return {ok:false,text:'Amounts cannot be negative.'};
  if(o.level!=null)sl.level=o.level;sl.auto=o.auto==null?sl.auto:!!o.auto;sl.minTicket=Math.round(min);sl.budget=Math.round(bud);
  return {ok:true,text:sl.auto?'The sales desk will pitch every prospect and look after your existing investors.':'The sales desk will only find leads. You pitch them yourself.'};
}
function readyProspects(s,f){return f.prospects.filter(p=>(p.status==='Lead')||(p.status==='Reviewing'&&p.due<=s.day))}
function fundPitchReady(s,max=99){
  let f=fundInit(s);if(!f)return {ok:false,text:'No fund.',n:0};let list=readyProspects(s,f).sort((a,b)=>b.capacity-a.capacity).slice(0,max),n=0;
  for(const p of list){if(fundPitch(s,p.id).ok)n++}
  return {ok:n>0,n,text:n?`Sent the fund materials to ${n} prospect${n>1?'s':''}. Expect answers within two weeks.`:'Nobody is ready to pitch.'};
}
function salesDesk(s,f){
  let sl=salesInit(f);if(!sl.auto||pitchQuota(s,f)<=0||!f.open)return;
  if(fundAum(s)>=fundTier(f).cap)return;
  let ci=s.costIndex||1,list=f.prospects.filter(p=>((p.status==='Lead'&&s.day-p.day>=2)||(p.status==='Reviewing'&&p.due<=s.day))&&p.capacity>=sl.minTicket*ci).sort((a,b)=>(a.status==='Reviewing'?-1:0)-(b.status==='Reviewing'?-1:0)||b.capacity-a.capacity);
  for(const p of list){p.status='Pitched';p.by='team';p.due=s.day+4+Math.floor(erand(s)*8);sl.rep.pitched++}
}
const invRoom=i=>Math.max(0,(i.capacity??i.invested*2.5)-i.invested);
function salesBudget(s,f){
  let sl=salesInit(f),lv=MARKET_LEVELS[sl.level]||MARKET_LEVELS.steady;if(sl.budget>0)return sl.budget;
  let m=(f.firm.months||[]).slice(-3),avg=m.length?m.reduce((v,x)=>v+x.rev,0)/m.length:0;return Math.round(Math.max(lv.floor*(s.costIndex||1),lv.pct*avg)*(lv.pct>0?1:0));
}
function salesMonth(s,f){
  let sl=salesInit(f),quota=pitchQuota(s,f);if(quota<=0)return;
  let budget=salesBudget(s,f);
  if(sl.auto&&f.open&&budget>0&&readyProspects(s,f).length<quota){
    let left=budget,reserve=(fundTier(f).cost+staffCostYear(f))/365*120;
    for(const key of ['network','referral','letters','webinar','media','conference','investorday','placement']){
      let info=fundMarketInfo(s).find(x=>x.key===key);if(!info||!info.ok||info.cost>left||f.firm.cash-info.cost<reserve)continue;
      let before=f.prospects.length,r=fundMarket(s,key);if(r.ok){left-=info.cost;sl.rep.spent+=info.cost;sl.rep.found+=Math.max(0,f.prospects.length-before)}
    }
  }
  if(sl.auto&&f.open&&f.investors.length){
    let skill=staffSkill(s,f,'sales')+staffSkill(s,f,'head')*1.4,calls=Math.min(f.investors.length,Math.ceil(skill*2)),list=f.investors.filter(i=>i.sat>=58&&invRoom(i)>=Math.max(500*(s.costIndex||1),i.invested*.08)&&!f.redemptions.some(r=>r.invId===i.id)).sort((a,b)=>invRoom(b)-invRoom(a)).slice(0,calls);
    for(const inv of list){
      if(erand(s)>.16+(inv.sat-58)/160+Math.min(.12,skill*.02))continue;
      let amt=acceptCapacity(s,f,roundTo(invRoom(inv)*(.2+erand(s)*.4),50));if(amt<=0)continue;
      fundSubscribe(s,f,inv,amt);sl.rep.upsold++;sl.rep.upsoldAmt+=amt;
      let com=amt*.005,pd=Math.min(f.firm.cash,com);f.firm.cash-=pd;f.firm.arrears+=com-pd;fundMonthExp(f,com,'Sales commissions');
      mail(s,'Investor added money',`${inv.name} added ${fmt(amt)} to ${f.name} after a call from your sales desk.`);
    }
  }
  let r=sl.rep;
  if(r.pitched||r.found||r.won||r.upsold){mail(s,'Sales desk report',`Last month your sales desk found ${r.found} lead${r.found===1?'':'s'}, pitched ${r.pitched}${r.spent?', spent '+fmt(r.spent)+' on marketing':''}${r.won?`, and signed ${r.won} new investor${r.won>1?'s':''}`:''}${r.upsold?`. Existing investors added ${fmt(r.upsoldAmt)}`:''}.`)}
  sl.rep={found:0,pitched:0,spent:0,won:0,upsold:0,upsoldAmt:0};
}

/* ----- recurring marketing retainers ----- */
const RETAINERS={
  newsletter:{label:'Monthly market letter',desc:'A steady trickle of readers who become prospects.',cost:s=>450*campScale(s),rate:.5,maxTier:1,source:'Newsletter'},
  pr:{label:'PR and investor-relations firm',desc:'Keeps the fund in the press and in front of allocators.',cost:s=>2800*campScale(s),rate:1.1,maxTier:2,source:'PR firm',needs:s=>(s.reputation||0)>=10?'':'Needs 10 reputation'}
};
function retainerInfo(s){let f=s.fund;return Object.entries(RETAINERS).map(([key,r])=>({key,label:r.label,desc:r.desc,cost:Math.round(r.cost(s)),on:!!(f.retainers||{})[key],why:r.needs?r.needs(s):''}))}
function fundRetainer(s,key,on){
  let f=fundInit(s),r=RETAINERS[key];if(!f||!r)return {ok:false,text:'Not available.'};f.retainers??={};
  if(on){let why=r.needs?r.needs(s):'';if(why)return {ok:false,text:why};f.retainers[key]=true;return {ok:true,text:`${r.label} started. ${fmt(Math.round(r.cost(s)))} a month from the firm. Cancel any time.`}}
  delete f.retainers[key];return {ok:true,text:`${r.label} cancelled.`};
}
function retainersMonth(s,f){
  for(const [key,r] of Object.entries(RETAINERS)){
    if(!(f.retainers||{})[key])continue;let cost=r.cost(s);
    if(f.firm.cash<cost){delete f.retainers[key];mail(s,'Retainer cancelled',`The firm could not pay for the ${r.label.toLowerCase()}, so it was cancelled.`);continue}
    f.firm.cash-=cost;fundMonthExp(f,cost,'Marketing retainers');
    let rate=r.rate*(.8+Math.min(.6,(s.reputation||0)/100)),k=Math.floor(rate)+(erand(s)<rate%1?1:0);
    for(let i=0;i<k&&f.prospects.length<40;i++){let p=newProspect(s,f,{maxTier:r.maxTier,source:r.source});mail(s,'New lead',`${p.name} (${p.type.toLowerCase()}) came in through your ${r.label.toLowerCase()}. Pitch them from the Fundraising tab.`)}
  }
}

/* ----- owner pay ----- */
function fundSetPay(s,monthly){
  let f=fundInit(s);if(!f)return {ok:false,text:'You do not run a fund.'};monthly=Math.round(+monthly);
  if(!Number.isFinite(monthly)||monthly<0)return {ok:false,text:'Enter a monthly amount of zero or more.'};
  if(monthly>1e6*(s.costIndex||1))return {ok:false,text:'That is more than the firm could ever sensibly pay you.'};
  f.pay={...(f.pay||{}),monthly};
  return {ok:true,text:monthly?`The firm will pay you ${fmt(monthly)} a month as wages, taxed like any salary, when it can afford to.`:'The firm will stop paying you a salary.'};
}
function ownerPayMonth(s,f){
  let m=f.pay?.monthly||0;if(m<=0)return;
  let total=m*1.0765,reserve=(fundTier(f).cost+staffCostYear(f))/365*75;
  if(f.firm.cash-total<reserve){f.pay.skipped=(f.pay.skipped||0)+1;if(s.day-(f.pay.mail??-999)>=90){f.pay.mail=s.day;mail(s,'Owner pay skipped',`${f.name} could not pay your ${fmt(m)} salary without dipping below a 75-day cash cushion. It will try again next month.`)}return}
  f.firm.cash-=total;fundMonthExp(f,m,'Your salary');fundMonthExp(f,total-m,'Payroll tax on your salary');s.payroll+=m;s.wages+=m;s.payrollSources??={};s.payrollSources['Your firm']=(s.payrollSources['Your firm']||0)+m;f.pay.paid=(f.pay.paid||0)+m;
}

/* ----- closing the fund ----- */
function lpDiscount(s){return clamp(.1+Math.max(0,-(s.market.growth||0))*2+(s.market.regime==='Recession'?.08:0),.08,.35)}
function fundCloseQuote(s){
  let f=fundInit(s);if(!f)return null;
  let ci=s.costIndex||1,aum0=fundAum(s),hair=.004+Math.min(.05,aum0/(5e8*ci)*.02);
  let stocks=holdingsValue(s,f.holdings)*(1-hair),idx=(f.index?.units||0)*indexPrice(s)*.9995,direct=0,lp=0;
  for(const b of f.privateHoldings||[]){let v=b.value*b.equity;if(b.kind==='lp')lp+=v*(1-lpDiscount(s));else if(!b.failed)direct+=v*.7}
  let gross=f.cash+stocks+idx+direct+lp,perf=Math.min(Math.max(0,f.perfDue||0),Math.max(0,gross)*.2),arrears=Math.min(f.feeArrears||0,Math.max(0,gross-perf)*.1),net=Math.max(0,gross-perf-arrears);
  let units=Math.max(1e-9,f.units),nav=net/units,outside=outsideUnits(f)*nav,owner=f.ownerUnits*nav,invested=f.investors.reduce((v,i)=>v+i.invested,0);
  let sev=(f.staff||[]).reduce((v,x)=>v+x.salary/12,0),firmGross=f.firm.cash+perf+arrears,firmDebts=sev+(f.firm.arrears||0),firmNet=Math.max(0,firmGross-firmDebts),unpaid=Math.max(0,firmDebts-firmGross);
  let ownerTax=Math.max(0,owner-(f.ownerBasis??owner))*.15,roc=Math.min(firmNet,Math.max(0,f.firm.basis||0)),firmTax=(firmNet-roc)*.22;
  return {gross,net,nav,outside,owner,invested,loss:invested-outside>invested*.03?invested-outside:0,sev,firmNet,unpaid,ownerTax,firmTax,toYou:owner-ownerTax+firmNet-firmTax,investors:f.investors.length,illiquid:direct+lp,haircut:hair,staff:(f.staff||[]).length,stocks,idx,direct,lp,cash:f.cash,perf,arrears};
}
function fundClose(s,o={}){
  let f=fundInit(s);if(!f)return {ok:false,text:'You do not run a fund.'};let q=fundCloseQuote(s);
  for(const b of f.privateHoldings||[]){if(b.universeId){let v=(s.privateUniverse||[]).find(x=>x.id===b.universeId);if(v){v.status='Operating';v.availableAfter=s.day+365;v.offeredUntil=0}}}
  s.cash+=q.toYou;if(q.toYou>0)book(s,'in','Fund wound up',q.toYou);s.taxes+=q.ownerTax+q.firmTax;if(q.ownerTax+q.firmTax>0)book(s,'out','Taxes',q.ownerTax+q.firmTax);
  (s.closedFunds??=[]).push({name:f.name,founded:f.founded,closed:s.day,investors:q.investors,returned:q.outside,invested:q.invested,loss:q.loss,toYou:q.toYou,reason:o.reason||'closed'});
  let name=f.name;s.fund=null;
  if(!o.silent){
    let rep=q.loss>0?-Math.min(5,1+q.loss/Math.max(1,q.invested)*10):q.investors?.5:0;if(q.unpaid>0)rep-=2;addRep(s,rep,'Wound up '+name);
    mail(s,'Fund wound up',`${name} is closed. ${q.investors?`${q.investors} investor${q.investors>1?'s':''} received ${fmt(q.outside)} (${q.loss>0?'a shortfall of '+fmt(q.loss)+' against what they put in':'no loss on what they put in'}). `:''}You received ${fmt(q.toYou)} after tax${q.unpaid>0?`. The firm could not cover ${fmt(q.unpaid)} of staff costs`:''}.`);
  }
  return {ok:true,text:`${name} is closed. You received ${fmt(q.toYou)}.`,quote:q};
}

/* ----- closing a business ----- */
function businessCloseQuote(s,b){
  if(!b||b.failed||b.publicId)return null;let own=b.owner??1,debt=(b.loan||0)+(b.arrears||0),net=(b.cash||0)-debt,payout=Math.max(0,net)*own*.92;
  return {net,payout,unpaid:Math.max(0,-net),own};
}
function closeBusiness(s,i){
  let b=s.businesses[i],q=businessCloseQuote(s,b);if(!q)return {ok:false,text:'That business cannot be closed here. Sell your shares instead.'};
  s.cash+=q.payout;if(q.payout>0)book(s,'in','Business wound up',q.payout);b.failed=true;b.closedDay=s.day;b.cash=0;b.loan=0;b.ceo=false;
  if(q.unpaid>0)addRep(s,-2,'Closed '+b.name+' owing creditors');else addRep(s,0,'Closed '+b.name);
  mail(s,b.name+' · closed',`You wound up ${b.name}. ${q.payout>0?'You received '+fmt(q.payout)+' after liquidating assets.':'There was nothing left to pay out.'}${q.unpaid>0?' Creditors were short '+fmt(q.unpaid)+'.':''}`);
  return {ok:true,text:`${b.name} is closed.`,quote:q};
}

/* ----- private funds (limited partnerships) ----- */
const LP_CLASSES={
  venture:{label:'Venture capital fund',life:10,callYears:4,dist:5,beta:.55,drift:.085,vol:.34,fee:.02,min:250e3,desc:'Early-stage startups. Most lose, a few win big. Locked up about ten years.'},
  growth:{label:'Growth equity fund',life:8,callYears:3,dist:4,beta:.8,drift:.08,vol:.17,fee:.02,min:250e3,desc:'Profitable companies that need capital to expand. Locked up about eight years.'},
  buyout:{label:'Buyout fund',life:9,callYears:4,dist:4,beta:.9,drift:.075,vol:.18,fee:.02,min:500e3,desc:'Buys whole companies, adds debt and improves them. Locked up about nine years.'},
  credit:{label:'Private credit fund',life:6,callYears:2,dist:1,beta:.25,drift:.08,vol:.06,fee:.012,yield:.07,min:250e3,desc:'Loans to mid-sized companies. Steady income with some defaults.'},
  realestate:{label:'Real estate fund',life:8,callYears:3,dist:2,beta:.5,drift:.07,vol:.09,fee:.015,yield:.04,min:250e3,desc:'Apartments, offices and warehouses. Rental income plus sale gains.'},
  infra:{label:'Infrastructure fund',life:12,callYears:3,dist:2,beta:.3,drift:.065,vol:.05,fee:.012,yield:.045,min:1e6,desc:'Toll roads, power and pipelines. Slow, inflation-linked income.'}
};
const LP_WORDS={venture:['Ventures','Venture Partners','Seed & Growth'],growth:['Growth Partners','Growth Equity','Expansion Capital'],buyout:['Capital Partners','Buyout Partners','Equity Partners'],credit:['Credit Opportunities','Direct Lending','Credit Partners'],realestate:['Real Estate Partners','Property Fund','Realty Income'],infra:['Infrastructure Partners','Infrastructure Income','Core Infrastructure']};
const ROMAN=['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
function lpAccess(s,useFund){
  let ci=s.costIndex||1;
  if(useFund){let f=s.fund;if(!f)return {ok:false,why:'You do not run a fund.'};if(fundAum(s)<2e6*ci)return {ok:false,why:'The fund needs $2M or more in assets to be taken seriously by private fund managers.'};return {ok:true,limit:fundAum(s)*.3,base:fundAum(s)}}
  let w=worth(s);if(w<1e6*ci)return {ok:false,why:'Private funds only take accredited investors: about $1M of net worth.'};return {ok:true,limit:w*.5,base:w};
}
const lpCommitted=a=>(a.privateHoldings||[]).filter(b=>b.kind==='lp').reduce((v,b)=>v+Math.max(0,b.commitment-b.called),0);
const lpNav=a=>(a.privateHoldings||[]).filter(b=>b.kind==='lp').reduce((v,b)=>v+b.nav,0);
function lpOffersMonth(s){
  s.pmOffers=(s.pmOffers||[]).filter(o=>o.expires>s.day);if(s.pmOffers.length>=6)return;
  worldRandom(s,()=>{
    if(rand(s)>.55)return;let keys=Object.keys(LP_CLASSES),cls=pick(s,keys),c=LP_CLASSES[cls],ci=s.costIndex||1,sponsor=pick(s,ORG_A),seq=1+Math.floor(rand(s)*7),min=Math.round(c.min*ci*(.8+rand(s)*.8)/10000)*10000;
    s.pmOffers.push({id:s.nextId++,cls,sponsor,name:`${sponsor} ${pick(s,LP_WORDS[cls])} ${ROMAN[seq-1]}`,min,max:min*40,quality:.2+rand(s)*.75,expires:s.day+90,day:s.day,vintage:calDate(s.day).getUTCFullYear(),seq});
  });
}
function lpRank(q){return q>=.75?'Top quartile':q>=.5?'Above median':q>=.3?'Median':'Below median'}
function lpCommit(s,offerId,amount,useFund=false){
  let a=useFund?s.fund:s,o=(s.pmOffers||[]).find(x=>x.id===offerId);if(!a||!o||o.expires<=s.day)return {ok:false,text:'That offering has closed.'};
  let acc=lpAccess(s,useFund);if(!acc.ok)return {ok:false,text:acc.why};amount=Math.round(+amount);
  if(!Number.isFinite(amount)||amount<o.min)return {ok:false,text:'The minimum commitment is '+fmt(o.min)+'.'};if(amount>o.max)return {ok:false,text:'The maximum commitment is '+fmt(o.max)+'.'};
  let c=LP_CLASSES[o.cls],open=lpCommitted(a)+amount;if(open>acc.limit)return {ok:false,text:'That would put '+fmt(open)+' of promised capital into private funds, above the '+fmt(acc.limit)+' limit for '+(useFund?'this fund':'your finances')+'.'};
  let first=Math.round(amount*.1);if(first>(useFund?a.cash:liquid(s)))return {ok:false,text:'The first capital call is '+fmt(first)+' and is due now.'};
  if(useFund)a.cash-=first;else takeCash(s,first);
  let b={kind:'lp',id:'lp'+s.nextId++,cls:o.cls,name:o.name,sponsor:o.sponsor,quality:o.quality,commitment:amount,called:first,nav:first,value:first,equity:1,investment:first,start:s.day,vintage:calDate(s.day).getUTCFullYear(),distributed:0,fees:0,missed:0,lastIdx:s.market.index||1000,history:[],listedForSale:false,failed:false,sector:c.label,founder:o.sponsor,roundHistory:[]};
  (a.privateHoldings??=[]).push(b);s.pmOffers=s.pmOffers.filter(x=>x!==o);addRep(s,.5,'Committed to a private fund');
  mail(s,'Private fund commitment',`${o.name} accepted your ${fmt(amount)} commitment. ${fmt(first)} was called now; the rest is called over about ${c.callYears} years. Keep cash ready.`);
  return {ok:true,text:`Committed ${fmt(amount)} to ${o.name}.`,holding:b};
}
function lpSellQuote(s,b){let d=lpDiscount(s)+(b.quality<.3?.05:0);return {discount:d,price:b.nav*(1-d),unfunded:Math.max(0,b.commitment-b.called)}}
function lpSell(s,idx,useFund=false){
  let a=useFund?s.fund:s,b=a?.privateHoldings?.[idx];if(!b||b.kind!=='lp')return {ok:false,text:'Not available.'};
  let q=lpSellQuote(s,b);a.cash+=q.price;a.privateHoldings.splice(idx,1);
  mail(s,'Fund interest sold',`${b.name} was sold on the secondary market at a ${Math.round(q.discount*100)}% discount for ${fmt(q.price)}. The buyer takes over the ${fmt(q.unfunded)} still to be called.`);
  return {ok:true,text:'Sold '+b.name+' for '+fmt(q.price)+'.',price:q.price};
}
function lpDay(s,b,a){
  if(s.day%30!==0||b.failed)return;
  let c=LP_CLASSES[b.cls],age=(s.day-b.start)/365.25,mi=s.market.index||1000,mret=mi/Math.max(1,b.lastIdx||mi)-1;b.lastIdx=mi;
  let fund=a!==s,cash=()=>fund?a.cash:liquid(s);
  // capital calls
  if(b.called<b.commitment-1&&age<c.callYears){
    let months=Math.max(1,Math.round((c.callYears-age)*12)),call=months<=1?b.commitment-b.called:Math.min(b.commitment-b.called,(b.commitment-b.called)/months*(.6+rand(s)*.9));
    if(fund&&a.cash<call)fundRaiseCash(s,call+1);
    if(cash()>=call){if(fund)a.cash-=call;else takeCash(s,call);b.called+=call;b.nav+=call;b.investment=b.called;b.missed=0}
    else{b.missed++;let pen=call*.12;b.nav=Math.max(0,b.nav-pen);b.fees+=pen;mail(s,'Capital call missed',`${b.name} called ${fmt(call)} and ${fund?s.fund.name:'you'} could not pay. A penalty of ${fmt(pen)} was charged. Miss another and the manager may seize your stake.`);
      if(b.missed>=3){b.failed=true;b.closedDay=s.day;b.nav=0;b.value=0;mail(s,'Fund interest forfeited',`${b.name} took your stake after repeated missed capital calls.`);return}}
  }
  // returns
  let q=b.quality,yld=(c.yield||0)/12,y=age>=.5?yld:0,drift=(c.drift+(q-.5)*.2)/12,ret=drift+c.beta*mret*.6+norm(s)*c.vol/Math.sqrt(12)*.55;
  if(age<2&&c.fee>=.02)ret-=.004; // J-curve drag early on
  let fee=(age<c.callYears?b.commitment:b.nav)*c.fee/12;b.fees+=fee;
  if(rand(s)<.004*(1-q)*(b.cls==='venture'||b.cls==='buyout'?1.5:1))ret-=.12+rand(s)*.12;
  let before=b.nav,income=before*y;b.nav=Math.max(0,before*(1+ret-y)-fee);
  let ex=0;
  if(age>=c.dist&&age<c.life&&rand(s)<.35){let p=(age-c.dist)/Math.max(1,c.life-c.dist);ex=b.nav*clamp(.012+.05*p,0,.09)*2;b.nav-=ex}
  if(age>=c.life){ex+=b.nav;b.nav=0}
  let out=income+ex;
  if(out>0){let roc=Math.min(out,Math.max(0,b.called-b.distributed)),gain=out-roc,tax=fund?0:gain*.2;a.cash+=out-tax;if(tax>0){s.taxes+=tax;book(s,'out','Taxes',tax)}b.distributed+=out}
  b.value=b.nav;b.history.push({day:s.day,value:b.nav});b.history=b.history.slice(-120);
  if(age>=c.life){a.privateHoldings.splice(a.privateHoldings.indexOf(b),1);s.privateExits.push({day:s.day,name:b.name,proceeds:b.distributed,basis:b.called,fund});mail(s,'Private fund wound up',`${b.name} reached the end of its life and returned ${fmt(b.distributed)} on ${fmt(b.called)} called (${(b.distributed/Math.max(1,b.called)).toFixed(2)}x).`);if(b.distributed>b.called)s.reputation+=1.5}
}

/* ----- life, retirement and the end of the story ----- */
function mortalityRate(s){
  let age=ageYears(s);if(age<75)return 0;let h=.004*Math.pow(2,(age-55)/7);
  if(s.insurance?.health)h*=.8;if((s.checkupUntil||0)>s.day)h*=.85;if((s.satisfaction||50)>70)h*=.92;return Math.min(.6,h);
}
function legacyOf(s,net){
  let rel=(s.relations||[]).filter(r=>['family','partner','friend'].includes(r.kind)),bond=rel.length?rel.reduce((v,r)=>v+r.bond,0)/rel.length:0,ms=Object.keys(s.milestones||{}).length;
  let parts={wealth:Math.round(Math.log10(Math.max(10,net/(s.costIndex||1)))*45),reputation:Math.round((s.reputation||0)*1.2),relationships:Math.round(bond*.8+Math.min(20,rel.length*2)),milestones:ms*3,giving:Math.round(Math.min(60,Math.log10(Math.max(1,(s.donated||0)/(s.costIndex||1)))*12))};
  parts.total=Object.values(parts).reduce((v,x)=>v+x,0);return parts;
}
function endGame(s,cause){
  if(s.ended)return s.ended;
  if(s.fund)fundClose(s,{silent:true,reason:cause});
  let ci=s.costIndex||1,w=worth(s),exempt=13e6*ci,tax=cause==='died'?Math.max(0,w-exempt)*(s.estatePlan?.25:.4):0,net=w-tax;
  let heirs=(s.relations||[]).filter(r=>['family','partner'].includes(r.kind)&&!r.deceased).length;
  let rk=rankings(s).findIndex(x=>x.id==='you')+1;
  s.ended={day:s.day,age:ageYears(s),cause,worth:w,estateTax:tax,net,heirs,rank:rk,legacy:legacyOf(s,net),planned:!!s.estatePlan,years:Math.round((s.day/365.2425)*10)/10};
  mail(s,cause==='died'?'Your story ends':'You retired',cause==='died'?`You died at ${s.ended.age}. After ${fmt(tax)} of estate tax your estate was worth ${fmt(net)}.`:`You chose to end your story at ${s.ended.age} with ${fmt(net)}.`);
  return s.ended;
}
function lifeMonth(s){
  if(s.ended||s.day%30!==0||s.day<=0)return;let h=mortalityRate(s);if(h<=0)return;
  let p=1-Math.pow(1-h,1/12);if(eventRandom(s,()=>rand(s))<p)endGame(s,'died');
}
function retireNow(s){if(s.ended)return {ok:false,text:'Your story has already ended.'};let e=endGame(s,'retired');return {ok:true,text:'You ended your story.',ended:e}}

/* ----- wealth-aware life events ----- */
const EV_META={
  parking:{max:1,cat:'bill'},speeding:{max:1,cat:'bill'},wallet:{max:1,cat:'bill'},phone:{max:2,cat:'bill'},appliance:{max:2,cat:'bill'},utilities:{max:2,cat:'bill'},car:{max:2,cat:'bill'},vet:{max:3,cat:'bill'},pet:{max:3,cat:'bill'},gym:{max:2,cat:'money'},
  garageSale:{max:1,cat:'money'},scam:{max:3,cat:'risk'},idTheft:{max:4,cat:'risk'},medical:{max:3,cat:'health'},flu:{max:2,cat:'health'},freelance:{max:2,cat:'money'},roommate:{max:1,cat:'home'},tenantDamage:{max:3,cat:'home'},scholarship:{max:1,cat:'money'},
  neighbor:{max:2,cat:'social'},concert:{max:3,cat:'social'},mixer:{max:3,cat:'career'},volunteer:{max:3,cat:'social'},refund:{max:3,cat:'money'},friendStartup:{max:3,cat:'money'},storm:{max:4,cat:'home'},propertyTax:{max:4,cat:'home'},
  bill:{cat:'bill'},windfall:{cat:'money'},friendLoan:{cat:'social'},angelPitch:{cat:'money'},charityGala:{cat:'social'},almaMater:{cat:'social'},artAuction:{cat:'money'},homeRenovation:{cat:'home'},burglary:{cat:'home'},
  fundSideLetter:{cat:'fund'},fundOpsError:{cat:'fund'},fundCyber:{cat:'fund'},fundMerger:{cat:'fund'},analystApplies:{cat:'fund'},fundInvestor:{cat:'fund'},seedOffer:{cat:'fund'},fundAudit:{cat:'fund'},fundExam:{cat:'fund'},fundPoach:{cat:'fund'}
};
const EV_SILENT=new Set(['parking','speeding','car','phone','appliance','utilities','vet','medical','tenantDamage','bill']);
function evFactor(s,k,cats){
  let m=EV_META[k],t=wealthTier(s),f=1;
  if(m){if(m.max!=null&&t>m.max)f*=Math.pow(.12,t-m.max);if(m.min!=null&&t<m.min)f*=Math.pow(.1,m.min-t);if(m.cat&&cats.filter(c=>c===m.cat).length>=2)f*=.35}
  return f;
}
const BILLS=[
  ['Dental filling','A cavity needed attention.',.9],['Cracked phone screen','It slipped out of your hand.',.5],['Laptop battery','It stopped holding a charge.',.6],['Tire blowout','A pothole made its mark.',.8],['Annual vet checkup','Shots and a clean bill of health.',.7],['Prescription refill','Not covered by insurance this month.',.4],['Eyeglasses','A new prescription.',.8],['Bike repair','The gears gave out.',.4],['Broken dishwasher','The repairman was blunt.',1.2],['Water heater','It leaked through the night.',1.6],
  ['Roof patch','A few shingles blew off.',2.2],['Furnace service','Better before winter.',1.4],['Plumber on a Sunday','A pipe under the sink burst.',1.3],['Fence repair','A storm took out a section.',1.5]
];
const BILLS_RICH=[
  ['Boat engine service','The marina quoted the season’s maintenance.',1],['Pool resurfacing','The surface needed redoing.',1.1],['Estate roof repair','Slate tiles are not cheap.',1.4],['Wine cellar cooling','The compressor failed.',.8],['Private tutor','Your family hired a specialist.',.6],['Gardening and grounds','A landscaping contract renewed.',.9],['Security system upgrade','The firm recommended new cameras.',1],['Art insurance appraisal','Annual valuation of the collection.',.7],['Housekeeping staff bonuses','The holiday round.',.8],['Vehicle fleet service','Several cars were due.',1.1]
];
const WINDFALLS=[
  ['Class action settlement','A settlement check arrived.',.5],['Forgotten account','A dormant account turned up.',.8],['Royalty check','Something you did long ago still pays.',.7],['Dividend surprise','A holding paid a special dividend.',.6],['Sold something online','A buyer paid more than you hoped.',.4],['Utility rebate','A billing error ran in your favor.',.3]
];
const evBill=(s,list,rich,base)=>{let t=wealthTier(s),ci=s.costIndex||1,[title,text,k]=pick(s,list),cost=roundTo(clamp(liquid(s)*(rich?.0018:.012)*k*(.7+rand(s)*.6),base*ci*k,(rich?400000:12000)*ci));return {title,text:text+' The bill is '+fmt(cost)+'.',cost,choices:[['Pay it',fmt(cost),liquid(s)>=cost,cost],['Put it on credit','Adds '+fmt(cost*1.08)+' to personal debt',true]],fallback:1}};
const ev$=(s,frac,min,max)=>roundTo(clamp(liquid(s)*frac,min*(s.costIndex||1),max*(s.costIndex||1)),10);
Object.assign(lifeEvents,{
  bill:{weight:3.5,when:s=>s.day>20,make:s=>evBill(s,wealthTier(s)>=3?BILLS_RICH:BILLS,wealthTier(s)>=3,70),pick:(s,e,i)=>{if(i===0){takeCash(s,e.cost);s.expenseTotal+=e.cost;return 'Paid.'}s.debt+=e.cost*1.08;return 'Put on credit.'}},
  windfall:{weight:1.6,when:s=>s.day>40,make:s=>{let [title,text,k]=pick(s,WINDFALLS),amt=roundTo(clamp(liquid(s)*.01*k*(.5+rand(s)),40*k*(s.costIndex||1),60000*k*(s.costIndex||1)),10);return {title,text:text+' It came to '+fmt(amt)+'.',amount:amt,choices:[['Spend some, save the rest','+'+fmt(amt)+' to checking · +2 satisfaction',true],['Put it all in savings','+'+fmt(amt)+' to savings',true]],fallback:1}},pick:(s,e,i)=>{if(i===0){s.cash+=e.amount;s.satisfaction=clamp(s.satisfaction+2,0,100)}else s.savings+=e.amount;return fmt(e.amount)+' added.'}},
  friendLoan:{weight:2,when:s=>hasRel(s,['friend','family'],25)&&liquid(s)>400*(s.costIndex||1),make:s=>{let r=pickRel(s,['friend','family'],25),amt=ev$(s,.04,150,400000);return {title:'A loan request',text:`${r.name} is in a bind and asks to borrow ${fmt(amt)}. They swear they will pay it back.`,amount:amt,relId:r.id,choices:[['Lend '+fmt(amt),'Maybe repaid in about a year',liquid(s)>=amt,amt],['Give '+fmt(Math.round(amt/3))+' as a gift','No repayment expected · they are grateful',liquid(s)>=amt/3,Math.round(amt/3)],['Say no','They may take it badly',true]],fallback:2}},pick:(s,e,i)=>{let r=(s.relations||[]).find(x=>x.id===e.relId);if(i===0){takeCash(s,e.amount);(s.scheduled??=[]).push({day:s.day+300+Math.floor(rand(s)*160),kind:'payback',title:'Loan repayment',amount:e.amount,odds:[[.55,1],[.2,.5],[.25,0]],who:r?.name||'Your friend'});if(r)r.bond=Math.min(100,r.bond+2);return 'You lent the money.'}if(i===1){takeCash(s,Math.round(e.amount/3));if(r)r.bond=Math.min(100,r.bond+5);return 'A generous gift.'}if(r)r.bond=Math.max(0,r.bond-4);return 'They understood, mostly.'}},
  angelPitch:{weight:1.2,when:s=>wealthTier(s)>=2&&liquid(s)>20000*(s.costIndex||1),make:s=>{let amt=ev$(s,.05,2000,2e6),biz=pick(s,['a meal-kit service','a software tool for dentists','an electric scooter brand','a craft distillery','a telehealth app','a drone delivery start-up','a vertical farm']);return {title:'An acquaintance pitches you',text:`Someone from your circle is raising money for ${biz} and wants ${fmt(amt)} from you. It is a long shot with a big upside.`,amount:amt,biz,choices:[['Invest '+fmt(amt),'Settles in four to six years',liquid(s)>=amt,amt],['Make a small bet of '+fmt(Math.round(amt/4)),'Same odds, a smaller stake',liquid(s)>=amt/4,Math.round(amt/4)],['Pass','No effect',true]],fallback:2}},pick:(s,e,i)=>{if(i===2)return 'You passed.';let amt=i===0?e.amount:Math.round(e.amount/4);takeCash(s,amt);(s.scheduled??=[]).push({day:s.day+1500+Math.floor(rand(s)*700),kind:'payback',title:'Start-up outcome',amount:amt,odds:[[.1,8],[.18,2.2],[.25,.7],[.47,0]],who:e.biz});return 'You wrote the check.'}},
  charityGala:{weight:1.6,when:s=>wealthTier(s)>=2&&liquid(s)>30000*(s.costIndex||1),make:s=>{let amt=ev$(s,.004,150,150000);return {title:'Charity gala invitation',text:`A hospital foundation invites you to its annual gala. A table is ${fmt(amt)} and the room is full of people worth meeting.`,amount:amt,choices:[['Buy a table',fmt(amt)+' · +1.5 reputation · +3 satisfaction',liquid(s)>=amt,amt],['Make a smaller gift',fmt(Math.round(amt/4))+' · +0.3 reputation',liquid(s)>=amt/4,Math.round(amt/4)],['Decline politely','No effect',true]],fallback:2}},pick:(s,e,i)=>{if(i===0){takeCash(s,e.amount);s.donated=(s.donated||0)+e.amount;s.reputation+=1.5;s.satisfaction=clamp(s.satisfaction+3,0,100);return 'A wonderful evening.'}if(i===1){let a=Math.round(e.amount/4);takeCash(s,a);s.donated=(s.donated||0)+a;s.reputation+=.3;return 'Your gift was noted.'}return 'You sent regrets.'}},
  almaMater:{weight:1,when:s=>wealthTier(s)>=2&&s.day>1000&&liquid(s)>60000*(s.costIndex||1),make:s=>{let amt=ev$(s,.006,300,250000);return {title:'Your school asks for a gift',text:`A development officer from your old school would like ${fmt(amt)} for a scholarship fund.`,amount:amt,choices:[['Give '+fmt(amt),'+1 reputation',liquid(s)>=amt,amt],['Give a token '+fmt(Math.round(amt/5)),'+0.2 reputation',true,Math.round(amt/5)],['Not this year','No effect',true]],fallback:2}},pick:(s,e,i)=>{if(i===0){takeCash(s,e.amount);s.donated=(s.donated||0)+e.amount;s.reputation+=1;return 'The scholarship carries your name.'}if(i===1){let a=Math.round(e.amount/5);takeCash(s,a);s.donated=(s.donated||0)+a;s.reputation+=.2;return 'A kind note came back.'}return 'They will ask again.'}},
  taxAudit:{weight:1.2,when:s=>wealthTier(s)>=2&&(s.taxes||0)>8000*(s.costIndex||1),make:s=>{let fee=roundTo(clamp((s.taxes||0)*.01,400*(s.costIndex||1),250000*(s.costIndex||1)),10),risk=roundTo(clamp((s.taxes||0)*.05,600*(s.costIndex||1),600000*(s.costIndex||1)),10);return {title:'Audit letter',text:'The tax authority wants to review your returns. A professional can handle it, or you can answer yourself.',fee,risk,choices:[['Hire a tax attorney',fmt(fee)+' · low risk',liquid(s)>=fee,fee],['Handle it yourself','Free · a 40% chance of a '+fmt(risk)+' penalty',true],['Ask a friend who knows taxes','Free · 25% chance of a penalty, but costs a favor',hasRel(s,['friend','mentor','work'],35)]],fallback:1}},pick:(s,e,i)=>{if(i===0){takeCash(s,e.fee);return rand(s)<.1?'A small adjustment, nothing more.':'Cleared with no changes.'}if(i===1){if(rand(s)<.4){takeCash(s,e.risk);return 'You missed something and paid '+fmt(e.risk)+'.'}return 'Cleared. A lot of work, no penalty.'}let r=pickRel(s,['friend','mentor','work'],35);if(r)r.bond=Math.max(0,r.bond-3);if(rand(s)<.25){takeCash(s,e.risk);return 'It still cost '+fmt(e.risk)+'.'}return 'Your friend pulled it off.'}},
  homeRenovation:{weight:1.5,when:s=>s.properties.some(p=>p.primary)&&wealthTier(s)>=1&&liquid(s)>12000*(s.costIndex||1),make:s=>{let p=s.properties.find(x=>x.primary),big=roundTo(p.value*.035,100),small=roundTo(p.value*.01,100);return {title:'Time to fix up the house',text:`A contractor walked through your house and priced two options.`,big,small,choices:[['Full remodel',fmt(big)+' · adds about 4.5% to the value',liquid(s)>=big,big],['Essential repairs',fmt(small)+' · adds about 1%',liquid(s)>=small,small],['Wait','Costs may rise',true]],fallback:2}},pick:(s,e,i)=>{let p=s.properties.find(x=>x.primary);if(!p)return 'You had moved on.';if(i===0){takeCash(s,e.big);p.value*=1.045;s.satisfaction=clamp(s.satisfaction+3,0,100);return 'The house looks wonderful.'}if(i===1){takeCash(s,e.small);p.value*=1.01;return 'Fixed.'}return 'It can wait.'}},
  burglary:{weight:.9,when:s=>wealthTier(s)>=1&&s.day>200,make:s=>{let loss=ev$(s,.006,150,300000),home=!!s.insurance?.home,own=home?Math.round(loss*.15):loss;return {title:'A break-in',text:`Someone broke in while you were out and took things worth about ${fmt(loss)}.${home?' Your home insurance will cover most of it.':''}`,loss,own,choices:[['File a report'+(home?' and claim':''),fmt(own)+' out of pocket',liquid(s)>=own,own],['Install better security',fmt(own+Math.round(loss*.2))+' · fewer problems later',liquid(s)>=own+loss*.2,own+Math.round(loss*.2)]],fallback:0}},pick:(s,e,i)=>{takeCash(s,e.own+(i===1?Math.round(e.loss*.2):0));s.expenseTotal+=e.own;s.satisfaction=clamp(s.satisfaction-4,0,100);return i===1?'The house feels safer.':'The police took notes.'}},
  artAuction:{weight:1,when:s=>wealthTier(s)>=3&&liquid(s)>400000*(s.costIndex||1),make:s=>{let amt=ev$(s,.03,5000,8e6),what=pick(s,['a mid-century painting','a rare watch','a classic sports car','a first-edition manuscript','a case of vintage Burgundy']);return {title:'Auction house calls',text:`${what[0].toUpperCase()+what.slice(1)} is coming up at auction. A specialist expects it to fetch ${fmt(amt)}. Collectibles can appreciate, or not.`,amount:amt,what,choices:[['Bid '+fmt(amt),'Resells in about three years: could double or lose a third',liquid(s)>=amt,amt],['Admire it in the catalog','No effect',true]],fallback:1}},pick:(s,e,i)=>{if(i===1)return 'You enjoyed the catalog.';takeCash(s,e.amount);(s.scheduled??=[]).push({day:s.day+1000+Math.floor(rand(s)*400),kind:'payback',title:'Collectible sold',amount:e.amount,odds:[[.2,2],[.35,1.25],[.3,.85],[.15,.55]],who:e.what});s.satisfaction=clamp(s.satisfaction+2,0,100);return 'You won the lot.'}},
  estatePlanning:{weight:1.6,when:s=>!s.estatePlan&&worth(s)>6e6*(s.costIndex||1),make:s=>{let fee=roundTo(clamp(worth(s)*.0012,5000*(s.costIndex||1),3e6*(s.costIndex||1)),100);return {title:'Estate planning',text:'An estate lawyer explains that a trust and a few gifts would cut what your heirs lose to estate tax from 40% to about 25%.',fee,choices:[['Set up the trust',fmt(fee)+' · estate tax falls to 25%',liquid(s)>=fee,fee],['Not now','Ask again later',true]],fallback:1}},pick:(s,e,i)=>{if(i===0){takeCash(s,e.fee);s.estatePlan=true;return 'The trust is set up.'}return 'It can wait, but not forever.'}},
  securityThreat:{weight:.9,when:s=>wealthTier(s)>=3,make:s=>{let fee=ev$(s,.002,3000,500000);return {title:'A security concern',text:'A stranger has been photographing your house. Your insurer suggests a security consultant.',fee,choices:[['Hire security',fmt(fee)+' · peace of mind',liquid(s)>=fee,fee],['Keep an eye on it','Free · a 25% chance of trouble costing '+fmt(fee*3),true]],fallback:1}},pick:(s,e,i)=>{if(i===0){takeCash(s,e.fee);return 'The consultant found nothing worrying.'}if(rand(s)<.25){takeCash(s,e.fee*3);s.satisfaction=clamp(s.satisfaction-6,0,100);return 'There was an incident.'}return 'Nothing came of it.'}},
  lawsuit:{weight:1,when:s=>wealthTier(s)>=3,make:s=>{let settle=ev$(s,.003,4000,6e6);return {title:'You are being sued',text:'A visitor claims they were injured on property you own. Their lawyer offers to settle.',settle,choices:[['Settle',fmt(settle),liquid(s)>=settle,settle],['Fight it','Costs '+fmt(settle*.35)+' in fees. 55% you win, else you pay '+fmt(settle*2.2),liquid(s)>=settle*.35,Math.round(settle*.35)]],fallback:0}},pick:(s,e,i)=>{if(i===0){takeCash(s,e.settle);return 'Settled.'}takeCash(s,e.settle*.35);if(rand(s)<.55){s.reputation+=.5;return 'You won.'}takeCash(s,e.settle*2.2);return 'You lost, and paid '+fmt(e.settle*2.2)+'.'}},
  pressProfile:{weight:1.2,when:s=>wealthTier(s)>=3&&(s.reputation||0)>=20,make:s=>({title:'A magazine wants a profile',text:'A business magazine wants to write about how you built your wealth.',choices:[['Say yes','+3 reputation · a little loss of privacy',true],['Decline','Stay private',true]],fallback:1}),pick:(s,e,i)=>{if(i===0){s.reputation+=3;s.satisfaction=clamp(s.satisfaction-1,0,100);return 'The piece ran. Friends called.'}return 'You stayed out of the spotlight.'}},
  bucketList:{weight:1.4,when:s=>ageYears(s)>=55&&liquid(s)>30000*(s.costIndex||1),make:s=>{let amt=ev$(s,.03,3000,2e6);return {title:'The trip you always meant to take',text:'You have been putting off a long trip for years.',amount:amt,choices:[['Go for it',fmt(amt)+' · +12 satisfaction',liquid(s)>=amt,amt],['Stay home','Maybe next year',true]],fallback:1}},pick:(s,e,i)=>{if(i===0){takeCash(s,e.amount);s.expenseTotal+=e.amount;s.satisfaction=clamp(s.satisfaction+12,0,100);return 'It was everything you hoped.'}return 'Next year, then.'}},
  healthScare:{weight:1.6,when:s=>ageYears(s)>=50,make:s=>{let c=ev$(s,.003,500,150000),cost=s.insurance?.health?Math.round(c*.25):c;return {title:'A health scare',text:`A doctor recommends a full checkup after some symptoms. It costs ${fmt(cost)}${s.insurance?.health?' after insurance':''}.`,cost,choices:[['Get checked',fmt(cost)+' · lowers health risk for two years',liquid(s)>=cost,cost],['Wait and see','Free · but risk stays higher',true]],fallback:1}},pick:(s,e,i)=>{if(i===0){takeCash(s,e.cost);s.expenseTotal+=e.cost;s.checkupUntil=s.day+730;return 'The doctor found nothing serious and gave you a plan.'}return 'You hoped for the best.'}},
  fundSideLetter:{weight:1.6,when:s=>!!s.fund&&s.fund.investors.length>=2,make:s=>{let f=s.fund,i=f.investors.reduce((b,x)=>x.units>b.units?x:b,f.investors[0]);return {title:i.name+' wants a better deal',text:`${i.name}, one of your largest investors, asks for a side letter: a fee break on its holding.`,invId:i.id,choices:[['Agree','Mood +15, but they pay no performance fee',true],['Counter with a smaller break','Mood +6',true],['Decline','Mood −8, and they may leave',true]],fallback:2}},pick:(s,e,i)=>{let inv=s.fund?.investors.find(x=>x.id===e.invId);if(!inv)return 'They had already moved on.';if(i===0){inv.sat=clamp(inv.sat+15,0,100);inv.nofee=true;return 'The side letter is signed.'}if(i===1){inv.sat=clamp(inv.sat+6,0,100);return 'A compromise.'}inv.sat=clamp(inv.sat-8,0,100);return 'They did not like it.'}},
  fundOpsError:{weight:1.2,when:s=>!!s.fund&&fundAum(s)>3e6*(s.costIndex||1),make:s=>{let f=s.fund,loss=roundTo(clamp(fundAum(s)*.0004,800*(s.costIndex||1),6e6),100);return {title:'A trading error',text:`An order was keyed in wrong and the fund lost ${fmt(loss)} before it was caught.`,loss,choices:[['Make the fund whole from the firm',fmt(loss)+' · investors never know',f.firm.cash>=loss,loss],['Disclose it to investors','The fund bears the loss · mood −4',true],['Quietly absorb it in the fund','The fund bears the loss · 30% chance it comes out · mood −10',true]],fallback:1}},pick:(s,e,i)=>{let f=s.fund;if(!f)return 'Nothing to fix.';if(i===0){f.firm.cash-=e.loss;fundMonthExp(f,e.loss);f.cash+=e.loss;return 'The firm covered it.'}let k=Math.min(f.cash,e.loss);f.cash-=k;if(i===1){for(const x of f.investors)x.sat=clamp(x.sat-4,0,100);return 'Investors valued the honesty, mostly.'}if(rand(s)<.3){for(const x of f.investors)x.sat=clamp(x.sat-10,0,100);s.reputation-=1;return 'It came out and trust took a hit.'}return 'It never came out.'}},
  fundCyber:{weight:.9,when:s=>!!s.fund&&fundAum(s)>5e6*(s.costIndex||1),make:s=>{let f=s.fund,fee=roundTo(clamp(fundAum(s)*.0002,1500*(s.costIndex||1),3e6),100);return {title:'A cyber attack on the firm',text:'Someone got into the firm’s email and is demanding payment.',fee,choices:[['Call in incident response',fmt(fee)+' from the firm',f.firm.cash>=fee,fee],['Handle it in house','Free · 50% chance client data leaks (mood −8)',true]],fallback:1}},pick:(s,e,i)=>{let f=s.fund;if(!f)return 'Nothing to fix.';if(i===0){f.firm.cash-=e.fee;fundMonthExp(f,e.fee);return 'Contained.'}if(rand(s)<.5){for(const x of f.investors)x.sat=clamp(x.sat-8,0,100);return 'Client data leaked.'}return 'You got lucky.'}},
  fundMerger:{weight:.8,when:s=>!!s.fund&&s.fund.firm.months.slice(-12).reduce((v,m)=>v+m.rev,0)>150000*(s.costIndex||1)&&fundTrack(s).months>=24,make:s=>{let f=s.fund,rev=f.firm.months.slice(-12).reduce((v,m)=>v+m.rev,0),price=roundTo(rev*2.2,1000);return {title:'A rival wants to buy your firm',text:`A larger manager offers ${fmt(price)} for the firm and would take over your investors. Your fund would be wound up at fair value.`,price,choices:[['Accept the offer','Investors are paid at net asset value and you take '+fmt(price)+' on top',true],['Counter at 30% more','60% they agree, 40% they walk away',true],['Decline','Keep building',true]],fallback:2}},pick:(s,e,i)=>{let take=false,price=e.price;if(i===0)take=true;else if(i===1){if(rand(s)<.6){take=true;price=Math.round(price*1.3)}else return 'They walked away.'}if(!take)return 'You stayed independent.';let r=fundClose(s,{reason:'sold'});s.cash+=price;book(s,'in','Firm sale',price);s.taxes+=price*.2;s.cash-=price*.2;book(s,'out','Taxes',price*.2);s.reputation+=2;return 'Sold. '+fmt(price)+' before tax, plus '+fmt(r.quote.toYou)+' from winding up.'}},
  analystApplies:{weight:1.3,when:s=>!!s.fund&&(s.fund.team||0)>=1&&(s.fund.staff||[]).length<staffCap(s.fund),make:s=>{let f=s.fund,sk=1.1+rand(s)*.6;return {title:'A strong analyst applies',text:`An experienced analyst wants to join ${f.name} and would start without the usual recruiter fee.`,skill:Math.round(sk*100)/100,choices:[['Hire them','No recruiter fee · a strong skill',true],['Pass','No effect',true]],fallback:1}},pick:(s,e,i)=>{if(i===1)return 'You passed.';let f=s.fund;if(!f||staffUsed(f)>=staffCap(f))return 'There was no desk free.';let info=hireInfo(s,'analyst'),name=freshName(s,()=>epick(s,FIRST)+' '+epick(s,SURNAMES)),x={id:f.staffId++,role:'analyst',name,skill:e.skill,salary:Math.round(info.salary*(.92+e.skill*.08)/1000)*1000,hired:s.day,sectors:[]};f.staff.push(x);autoCover(s,f);return name+' joined the team.'}}
});
Object.assign(EV_META,{bill:{cat:'bill'}});
function paybackDay(s){
  for(const x of (s.scheduled||[]).filter(x=>x.kind==='payback'&&x.day<=s.day)){
    let roll=eventRandom(s,()=>rand(s)),acc=0,mult=0;for(const [p,m] of x.odds){acc+=p;if(roll<acc){mult=m;break}}
    let back=x.amount*mult;s.cash+=back;if(back>0)book(s,'in','Life events',back);
    mail(s,x.title+' · '+(x.who||''),mult>1?`It paid off. Your ${fmt(x.amount)} returned ${fmt(back)}.`:mult===1?`You got your ${fmt(x.amount)} back.`:mult>0?`You recovered ${fmt(back)} of the ${fmt(x.amount)}.`:`Nothing came back from your ${fmt(x.amount)}.`);
  }
  s.scheduled=(s.scheduled||[]).filter(x=>!(x.kind==='payback'&&x.day<=s.day));
}

/* ----- analysts: automatic coverage ----- */
function autoCover(s,f){
  let list=[...staffActive2(f,'senior'),...staffActive2(f,'analyst')].sort((a,b)=>b.skill-a.skill),load={};for(const k of sectors)load[k]=0;
  for(const x of list){let n=STAFF_ROLES[x.role].cover||1,pickd=[];for(let i=0;i<n;i++){let free=sectors.filter(k=>!pickd.includes(k)).sort((a,b)=>load[a]-load[b]||sectors.indexOf(a)-sectors.indexOf(b));let k=free[0];pickd.push(k);load[k]+=x.skill}x.sectors=pickd}
  f.coverAuto=true;return list.length;
}
const staffActive2=(f,role)=>(f.staff||[]).filter(x=>x.role===role);
function researchDesk(s,f){
  let cov=sectors.map(k=>({sector:k,skill:coverSkill(s,f,k)})),covered=cov.filter(x=>x.skill>0).length,avg=cov.reduce((v,x)=>v+Math.min(2.5,x.skill),0)/sectors.length;
  return {cov,covered,quality:clamp(avg/1.6,0,1),analysts:(f.staff||[]).filter(x=>['analyst','senior'].includes(x.role)).length};
}

function v23Day(s){if(s.day%30===0){lpOffersMonth(s);lifeMonth(s)}paybackDay(s)}
const fund23Api={wealthTier,TIER_NAMES,fundSetSales,fundPitchReady,readyProspects,pitchQuota,salesInit,RETAINERS,retainerInfo,fundRetainer,fundSetPay,fundCloseQuote,fundClose,businessCloseQuote,closeBusiness,LP_CLASSES,lpAccess,lpCommitted,lpNav,lpCommit,lpSell,lpSellQuote,lpRank,lpDiscount,mortalityRate,fundFlows,endGame,retireNow,legacyOf,autoCover,researchDesk,trackView,campScale};
/* ---------- v0.24: itemised firm statements and audit ---------- */
function firmStatement(s,f){
  let fm=f.firm,rev={},exp={};
  for(const [k,v] of Object.entries(fm.curItems||{})){if(k[0]==='r')rev[k.slice(2)]=v;else exp[k.slice(2)]=v}
  let open=fm.stOpen??fm.cash,arrOpen=fm.stArr??(fm.arrears||0),close=fm.cash,move=fm.curMove||0,dArr=(fm.arrears||0)-arrOpen;
  let other=close-(open+fm.curRev-fm.curExp+dArr+move),tc=(f.tradeCost||0)-(fm.stTrade??(f.tradeCost||0)),tv=(f.tradeVol||0)-(fm.stVol??(f.tradeVol||0));
  let outside=feeUnits(f)*(f.nav||1),m={day:s.day,rev:fm.curRev,exp:fm.curExp,items:{rev,exp},open,close,move,dArr,other:Math.abs(other)<1?0:other,tradeCost:tc,tradeVol:tv,outside,feeOwed:f.feeArrears||0,perfOwed:f.perfDue||0,billsOwed:fm.arrears||0};
  fm.months.push(m);fm.months=fm.months.slice(-60);
  fm.curRev=0;fm.curExp=0;fm.curItems={};fm.curMove=0;fm.stOpen=close;fm.stArr=fm.arrears||0;fm.stTrade=f.tradeCost||0;fm.stVol=f.tradeVol||0;
  let lines=Object.entries(exp).sort((a,b)=>b[1]-a[1]),net=m.rev-m.exp;
  mail(s,'Firm statement',`Revenue ${fmt(m.rev)}${Object.entries(rev).map(([k,v])=>` (${k.toLowerCase()} ${fmt(v)})`).join('')}. Costs ${fmt(m.exp)}${lines.slice(0,4).map(([k,v])=>` · ${k.toLowerCase()} ${fmt(v)}`).join('')}. Result ${net>=0?'profit':'loss'} of ${fmt(Math.abs(net))}. Firm cash ${fmt(close)}${m.feeOwed>1?`. Fees owed by the fund and not yet paid: ${fmt(m.feeOwed)}`:''}. Full itemised statements are on the Firm tab.`);
}
function fundAudit(s,count=12){
  let f=fundInit(s);if(!f)return null;let fm=f.firm,all=fm.months,st=all.slice(-count),tier=fundTier(f);
  let rev={},exp={},rT=0,eT=0;for(const m of st){rT+=m.rev;eT+=m.exp;for(const [k,v] of Object.entries(m.items?.rev||{}))rev[k]=(rev[k]||0)+v;for(const [k,v] of Object.entries(m.items?.exp||{}))exp[k]=(exp[k]||0)+v;if(!m.items)exp['Not itemised (older months)']=(exp['Not itemised (older months)']||0)+m.exp}
  let n=Math.max(1,st.length),outside=feeUnits(f)*(f.nav||1),feeNow=outside*f.mgmtFee/12;
  let perfAvg=(rev['Performance fees']||0)/n,last3=all.slice(-3),avg3=k=>last3.length?last3.reduce((v,m)=>v+(m.items?.exp?.[k]||0),0)/last3.length:0;
  let retain=Object.entries(RETAINERS).reduce((v,[k,r])=>v+((f.retainers||{})[k]?r.cost(s):0),0),pay=(f.pay?.monthly||0)*1.0765;
  let fixed=tier.cost/12+staffCostYear(f)/12+pay+retain,variable=avg3('Marketing')+avg3('Sales commissions')+avg3('Recruiting'),recurring=fixed+variable;
  let breakeven=f.mgmtFee>0?(fixed+variable)*12/f.mgmtFee:Infinity,run=feeNow+perfAvg*.5-recurring;
  let find=[],add=(lvl,title,text)=>find.push({level:lvl,title,text});
  let net=rT-eT,top=Object.entries(exp).sort((a,b)=>b[1]-a[1]);
  if(st.length&&net<0)add('red',`The firm lost ${fmt(-net)} over the last ${st.length} month${st.length>1?'s':''}`,`Revenue was ${fmt(rT)} and costs were ${fmt(eT)}. The largest costs were ${top.slice(0,3).map(([k,v])=>`${k.toLowerCase()} (${fmt(v)}, ${Math.round(v/Math.max(1,eT)*100)}%)`).join(', ')}.`);
  else if(st.length)add('green',`The firm made ${fmt(net)} over the last ${st.length} month${st.length>1?'s':''}`,`Revenue ${fmt(rT)}, costs ${fmt(eT)}.`);
  if(run<0)add('red',`Today’s run rate is ${fmt(-run*12)} a year below break-even`,`At the fund’s current size the firm earns about ${fmt((feeNow+perfAvg*.5)*12)} a year in fees and spends about ${fmt(recurring*12)} on recurring costs (platform ${fmt(tier.cost)}, staff ${fmt(staffCostYear(f))}${pay?`, your salary and tax ${fmt(pay*12)}`:''}${retain?`, retainers ${fmt(retain*12)}`:''}${variable?`, marketing and commissions about ${fmt(variable*12)}`:''}). Break-even needs about ${isFinite(breakeven)?fmt(breakeven):'more fee income'} of outside money; you have ${fmt(outside)}.`);
  if(f.feeArrears>Math.max(200,feeNow*.6))add('amber',`The fund owes the firm ${fmt(f.feeArrears)} in management fees it cannot pay`,`Fees accrue every day but are only paid out of the fund’s cash. The fund is almost fully invested, so the fees pile up on paper while the firm’s own bank balance falls. Sell some holdings from the Trading tab, or hold more cash, to let the fees flow.`);
  if(f.perfDue>Math.max(500,feeNow))add('amber',`${fmt(f.perfDue)} of performance fees are owed and unpaid`,'They are paid out of fund cash as it becomes available.');
  if(pay>0&&rT>0&&pay*st.length/rT>.4)add('amber',`Your salary and payroll tax are ${Math.round(pay*st.length/rT*100)}% of revenue`,'The firm is paying you more than it can sustainably earn. Lower your pay on the Firm tab, or grow outside money first.');
  if(rT>0&&(exp['Marketing']||0)+(exp['Marketing retainers']||0)>rT*.35)add('amber','Marketing is more than a third of revenue',`Marketing and retainers cost ${fmt((exp['Marketing']||0)+(exp['Marketing retainers']||0))} against ${fmt(rT)} of revenue. Lower the marketing level on the Fundraising tab until fee income catches up.`);
  if((exp['Sales commissions']||0)>rT*.2&&rT>0)add('blue','Sales commissions are a large share of revenue',`Commissions of ${fmt(exp['Sales commissions'])}. They are a one-off cost per investor won and pay back through fees over time.`);
  let tcYear=st.reduce((v,m)=>v+(m.tradeCost||0),0),aum=fundAum(s);
  if(aum>0&&tcYear/n*12/aum>.006)add('amber',`Trading costs are about ${(tcYear/n*12/aum*100).toFixed(1)}% of the fund a year`,`That cost comes out of investors’ returns, not the firm’s revenue. It makes the fund harder to grow. Lower turnover with a slower rebalance or wider drift tolerance.`);
  let runway=recurring>0?fm.cash/recurring:99;
  if(runway<4)add(runway<2?'red':'amber',`The firm has about ${Math.max(0,runway).toFixed(1)} months of cash`,`Move cash into the firm from the Firm tab, cut costs, or raise outside money.`);
  let rec=st.filter(m=>m.items).map(m=>Math.abs(m.other||0)).reduce((a,b)=>a+b,0);
  return {months:st,rev,exp,rT,eT,net,top,find,recurring,fixed,variable,feeNow,run,breakeven,outside,runway,tradeCost:tcYear,unreconciled:rec,feeOwed:f.feeArrears||0,billsOwed:fm.arrears||0};
}
function statementCsv(s){
  let f=fundInit(s);if(!f)return '';let rows=[['Month','Line','Type','Amount']];
  for(const m of f.firm.months){let d=calDate(m.day).toISOString().slice(0,7);if(m.items){for(const [k,v] of Object.entries(m.items.rev))rows.push([d,k,'Revenue',v.toFixed(2)]);for(const [k,v] of Object.entries(m.items.exp))rows.push([d,k,'Cost',v.toFixed(2)])}else{rows.push([d,'Revenue','Revenue',m.rev.toFixed(2)]);rows.push([d,'Costs (not itemised)','Cost',m.exp.toFixed(2)])}rows.push([d,'Firm cash at month end','Balance',(m.close??0).toFixed(2)])}
  return rows.map(r=>r.map(x=>/[",\n]/.test(String(x))?'"'+String(x).replace(/"/g,'""')+'"':x).join(',')).join('\n');
}
const fund24Api={fundSubscribe,acceptCapacity,MARKET_LEVELS,salesBudget,invRoom,fundAudit,statementCsv,firmStatement};

/* ---------- v0.24: funds, bonds, commodities, crypto and options ---------- */
function mkRand(s){let m=(s.mkRng??((s.seed^0x4b1d77c3)>>>0||1));m=(m+0x6D2B79F5)>>>0;s.mkRng=m;let t=m;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}
function mkNorm(s){return (mkRand(s)+mkRand(s)+mkRand(s)+mkRand(s)+mkRand(s)+mkRand(s)-3)*Math.SQRT2}
const INSTR_BASE=[
  {id:'DIVD',name:'High Dividend ETF',kind:'etf',group:'Funds',desc:'The twelve highest-yielding companies, equal weight. Steadier ride, income reinvested.',er:.0035,yld:.034,sp:.0008},
  {id:'VALU',name:'Value ETF',kind:'etf',group:'Funds',desc:'Twelve companies with the lowest price to earnings. Does best when markets rotate to cheap stocks.',er:.003,yld:.02,sp:.0008},
  {id:'GRWT',name:'Growth ETF',kind:'etf',group:'Funds',desc:'The twelve fastest-growing companies. Big swings, big upside.',er:.003,yld:.005,sp:.0008},
  {id:'REIT',name:'Real Estate ETF',kind:'reit',group:'Funds',desc:'A basket of listed property owners. Follows regional property prices and falls when interest rates rise.',er:.004,yld:.03,sp:.0012},
  {id:'BOND',name:'Aggregate Bond Fund',kind:'bond',group:'Bonds',dur:6.5,prem:.012,er:.0005,desc:'A broad mix of government and corporate bonds. Rises when rates fall, falls when they rise.',sp:.0008},
  {id:'TBIL',name:'Treasury Bill Fund',kind:'bond',group:'Bonds',dur:.3,prem:-.002,er:.0005,desc:'Very short government bills. About as safe as it gets and earns roughly the policy rate.',sp:.0003},
  {id:'HYLD',name:'High-Yield Bond Fund',kind:'bond',group:'Bonds',dur:3.8,prem:.045,beta:.3,er:.004,desc:'Lower-rated corporate bonds. Pays more, but can drop sharply in a recession.',sp:.002},
  {id:'GOLD',name:'Gold',kind:'cmdty',group:'Commodities',vol:.15,er:.004,desc:'A store of value that tends to hold up when inflation is high and real rates are low. Pays nothing.',sp:.0008},
  {id:'OIL',name:'Crude Oil Fund',kind:'cmdty',group:'Commodities',vol:.34,er:.007,desc:'Follows the oil price. Volatile and cyclical.',sp:.002},
  {id:'NKC',name:'Nakamoto Coin',kind:'crypto',group:'Crypto',vol:.62,desc:'The original cryptocurrency. Moves in boom-and-bust cycles of a few years.',sp:.004},
  {id:'LMN',name:'Lumen',kind:'crypto',group:'Crypto',vol:.85,desc:'A programmable-money platform. Rises faster in booms and falls harder in busts.',sp:.007},
  {id:'MEME',name:'MoonDog',kind:'crypto',group:'Crypto',vol:1.4,desc:'A joke coin with no purpose. Rare enormous spikes, and a strong tendency to fade to nothing.',sp:.02}
];
const instrTick=sec=>'X'+String(sec).replace(/[^A-Za-z]/g,'').slice(0,3).toUpperCase();
function instruments(s){
  let secs=[...new Set(s.companies.map(c=>c.sector))];
  return [{id:'MCX',name:'MCX Index Fund',kind:'index',group:'Funds',desc:'Owns the whole market at a tiny cost. Bought and sold from Banking or here.',er:.0005,yld:.016,sp:.0005},
    ...secs.map(x=>({id:'S:'+x,name:x+' Select ETF',tick:instrTick(x),kind:'etf',group:'Funds',sector:x,desc:'Every '+x.toLowerCase()+' company, weighted by size. Concentrated in one part of the economy.',er:.0030,yld:.015,sp:.001})),
    ...INSTR_BASE];
}
const instrById=(s,id)=>instruments(s).find(x=>x.id===id);
function mkInit(s){
  if(s.mk)return s.mk;
  let mk=s.mk={px:{},hist:{},mh:{},cyc:mkRand(s)*6.2832,prevRate:s.market.rate,idx:[s.market.index||1000],last:s.day,lastPI:1,fac:{},facDay:-99,start:{}};
  for(const x of instruments(s)){if(x.id==='MCX')continue;mk.px[x.id]=100;mk.hist[x.id]=[100];mk.mh[x.id]=[100]}
  return mk;
}
const regPI=s=>{let r=Object.values(s.regions||{});return r.length?r.reduce((v,x)=>v+x.priceIndex,0)/r.length:1};
function mkPrice(s,id){if(id==='MCX')return indexPrice(s);let mk=mkInit(s);return mk.px[id]??100}
function mkDay(s){
  let mk=mkInit(s);if(mk.last===s.day)return;mk.last=s.day;
  for(const x of instruments(s)){if(x.id!=='MCX'&&mk.px[x.id]==null){mk.px[x.id]=100;mk.hist[x.id]=[100];mk.mh[x.id]=[100]}}
  let open=marketOpen(s),idx=s.market.index||1000,idxRet=idx/Math.max(1,mk.idx.at(-1))-1;mk.idx.push(idx);if(mk.idx.length>90)mk.idx.shift();
  let dr=s.market.rate-mk.prevRate;mk.prevRate=s.market.rate;
  let rets={},sec={},allW=0,allR=0;
  for(const c of s.companies){if(!c.alive)continue;let h=c.history,n=h?.length||0;if(n<2)continue;let r=h[n-1]/h[n-2]-1;if(!Number.isFinite(r))continue;rets[c.id]=r;let e=sec[c.sector]??={w:0,r:0},w=Math.max(1,c.price*c.shares);e.w+=w;e.r+=w*r;allW+=w;allR+=w*r}
  if(s.day-mk.facDay>=30||!mk.fac.DIVD){mk.facDay=s.day;let L=s.companies.filter(c=>c.alive&&c.price*c.shares>2e8),top=(f)=>L.slice().sort(f).slice(0,12).map(c=>c.id);mk.fac={DIVD:top((a,b)=>b.yld-a.yld),VALU:top((a,b)=>(a.pe>0?a.pe:99)-(b.pe>0?b.pe:99)),GRWT:top((a,b)=>b.growth-a.growth)}}
  let pi=regPI(s),piRet=pi/Math.max(1e-6,mk.lastPI)-1;if(piRet!==0)mk.lastPI=pi;
  mk.cyc=(mk.cyc+6.2832/1460)%6.2832;
  let infl=s.market.inflation||.025,rec=s.market.regime==='Recession';
  for(const x of instruments(s)){
    if(x.id==='MCX')continue;let px=mk.px[x.id],ret=0,crypto=x.kind==='crypto';
    if(!crypto&&!open)continue;
    let mktR=allW?allR/allW:0;
    if(x.sector){let e=sec[x.sector];ret=idxRet+.5*((e&&e.w?e.r/e.w:0)-mktR)+(x.yld-x.er)/365+.0003*mkNorm(s)}
    else if(mk.fac[x.id]){let l=mk.fac[x.id].map(id=>rets[id]||0);ret=idxRet+.3*(l.reduce((a,b)=>a+b,0)/Math.max(1,l.length)-mktR)+(x.yld-x.er)/365+.0004*mkNorm(s)}
    else if(x.kind==='reit'){ret=x.yld/365+piRet*.5+.25*idxRet-8*dr+.004*mkNorm(s)-x.er/365}
    else if(x.kind==='bond'){
      let y=Math.max(0,s.market.rate+x.prem+(x.id==='HYLD'&&rec?.025:0));ret=y/365-x.dur*dr+.0011*mkNorm(s)*Math.min(2,x.dur/3+.3)-x.er/365+(x.beta||0)*idxRet;
      if(x.id==='HYLD'&&mkRand(s)<(rec?.0016:.0003))ret-=.025+mkRand(s)*.04;
    }else if(x.id==='GOLD'){ret=(infl+.012-Math.max(0,s.market.rate-infl)*.3)/365+x.vol/Math.sqrt(365)*mkNorm(s)-.1*idxRet-x.er/365+(rec?.0002:0)}
    else if(x.id==='OIL'){ret=(infl+.025+(s.market.growth||0)*.5)/365+x.vol/Math.sqrt(365)*mkNorm(s)-x.er/365+.15*idxRet}
    else if(crypto){
      let amp=x.id==='NKC'?.7:x.id==='LMN'?.8:.3,base=(x.id==='NKC'?.3:x.id==='LMN'?.36:-.5)+amp*Math.sin(mk.cyc+(x.id==='LMN'?.5:x.id==='MEME'?1.1:0))-Math.max(0,s.market.rate-.04)*2;
      ret=Math.exp((base-.5*x.vol*x.vol)/365+x.vol/Math.sqrt(365)*mkNorm(s)+.5*idxRet)-1;
      let jp=x.id==='NKC'?.0007:x.id==='LMN'?.0013:.003;if(mkRand(s)<jp){let up=x.id==='MEME'?mkRand(s)<.45:mkRand(s)<.3;ret+=up?(x.id==='MEME'?.6+mkRand(s)*1.4:.12+mkRand(s)*.15):-(.2+mkRand(s)*(x.id==='MEME'?.5:.25))}
    }
    px=Math.max(x.kind==='crypto'?.01:1,px*(1+Math.max(-.6,ret)));mk.px[x.id]=+px.toFixed(4);let h=mk.hist[x.id];h.push(mk.px[x.id]);if(h.length>150)h.shift();
  }
  if(s.day%30===0){for(const x of instruments(s)){if(x.id==='MCX')continue;let m=mk.mh[x.id]??=[100];m.push(mk.px[x.id]);if(m.length>120)m.shift()}if(s.day%90===0)cryptoRisk(s)}
}
function instrStats(s,id){
  let mk=mkInit(s),h=mk.hist[id]||[],m=mk.mh[id]||[],px=mkPrice(s,id),at=(a,k)=>a.length>k?a[a.length-1-k]:a[0];
  if(id==='MCX'){let i=mk.idx;return {px,r1m:null,r3m:null,r12:null,hist:i.slice(-80).map(v=>v/(i.at(-1)||1)*px)}}
  return {px,r1m:px/Math.max(1e-6,at(h,21))-1,r3m:m.length>3?px/Math.max(1e-6,at(m,3))-1:null,r12:m.length>12?px/Math.max(1e-6,at(m,12))-1:null,hist:h.slice()};
}
function cryptoRisk(s){
  let held=Object.entries(s.assets||{}).filter(([id,a])=>a.units>0&&id&&instrById(s,id)?.kind==='crypto'&&!a.cold);if(!held.length)return;
  if(mkRand(s)<.05){let lost=0;for(const [id,a] of held){let loss=.35;lost+=a.units*mkPrice(s,id)*loss;a.units*=1-loss;a.cost*=1-loss}mail(s,'Crypto exchange hacked',`An exchange where you keep coins was hacked. About ${fmt(lost)} of your holdings there was lost and will not come back. Coins moved to cold storage are not exposed.`)}
}
/* ----- trading the assets ----- */
function assetQuote(s,id){
  let x=instrById(s,id);if(!x||id==='MCX')return null;let px=mkPrice(s,id),crypto=x.kind==='crypto',ok=crypto||marketOpen(s);
  return {x,px,spread:x.sp,fee:crypto?.001:0,ok,why:ok?'':'Markets are closed'+(marketHoliday(s.day)?' for '+marketHoliday(s.day):' on weekends')+'. Crypto trades every day.'};
}
function assetBuy(s,id,amount){
  let q=assetQuote(s,id);if(!q)return {ok:false,text:'Not available.'};amount=+amount;
  if(!Number.isFinite(amount)||amount<1)return {ok:false,text:'Enter an amount of at least $1.'};
  if(!q.ok)return {ok:false,text:q.why};if(amount>s.cash+1e-6)return {ok:false,text:'You only have '+fmt(s.cash)+' in checking.'};
  let units=amount*(1-q.spread-q.fee)/q.px,a=(s.assets??={})[id]??={units:0,cost:0,since:s.day,cold:false};
  a.since=(a.since*a.units+s.day*units)/Math.max(1e-9,a.units+units);a.units+=units;a.cost+=amount;s.cash-=amount;
  log(s,'Bought '+q.x.name+' for '+fmt(amount));return {ok:true,text:`Bought ${units.toFixed(units<10?4:2)} ${q.x.tick||q.x.id} at ${fmt(q.px*(1+q.spread))}. Spread and fees cost ${fmt(amount*(q.spread+q.fee))}.`,units};
}
function taxRealize(s,gain,heldDays,note='Taxes'){
  let tax=0;if(gain<0)s.taxLoss=(s.taxLoss||0)-gain;
  else if(gain>0){let off=Math.min(s.taxLoss||0,gain);s.taxLoss=(s.taxLoss||0)-off;tax=(gain-off)*(heldDays>365?.15:.24)}
  if(tax>0){s.taxes+=tax;book(s,'out',note,tax)}return tax;
}
function assetSell(s,id,units,all=false){
  let q=assetQuote(s,id),a=(s.assets||{})[id];if(!q||!a||a.units<=0)return {ok:false,text:'You do not hold any.'};
  if(!q.ok)return {ok:false,text:q.why};units=all?a.units:+units;if(!Number.isFinite(units)||units<=0||units>a.units+1e-9)return {ok:false,text:'Enter a quantity up to '+a.units.toFixed(4)+'.'};
  units=Math.min(units,a.units);let frac=units/a.units,proceeds=units*q.px*(1-q.spread-q.fee),basis=a.cost*frac,tax=taxRealize(s,proceeds-basis,s.day-a.since);
  s.cash+=proceeds-tax;a.units-=units;a.cost-=basis;if(a.units<1e-9)delete s.assets[id];
  log(s,'Sold '+q.x.name+' for '+fmt(proceeds));return {ok:true,text:`Sold for ${fmt(proceeds)}${tax>0?', paying '+fmt(tax)+' in tax on the gain':proceeds<basis?'. The loss can offset future gains':''}.`,proceeds,tax};
}
function assetCustody(s,id,cold){
  let a=(s.assets||{})[id];if(!a)return {ok:false,text:'You do not hold any.'};if(instrById(s,id)?.kind!=='crypto')return {ok:false,text:'Only crypto has custody options.'};
  let fee=scale(s,90);if(cold&&!a.cold){if(s.cash<fee)return {ok:false,text:'A hardware wallet costs '+fmt(fee)+'.'};s.cash-=fee;book(s,'out','Hardware wallet',fee);a.cold=true;return {ok:true,text:'Moved to cold storage. It cannot be hacked from an exchange, but selling takes the same time.'}}
  a.cold=!!cold;return {ok:true,text:cold?'In cold storage.':'Moved back to an exchange.'};
}
function assetsValue(s){let v=0;for(const [id,a] of Object.entries(s.assets||{}))v+=a.units*mkPrice(s,id);return v}
/* ----- options ----- */
const OPT_FEE=.65,OPT_MAX=300;
function ncdf(x){let t=1/(1+.2316419*Math.abs(x)),d=.3989423*Math.exp(-x*x/2),p=d*t*(.3193815+t*(-.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));return x>0?1-p:p}
function bs(S,K,T,r,q,v,type){
  if(T<=0){return {price:Math.max(0,type==='call'?S-K:K-S),delta:type==='call'?(S>K?1:0):(S<K?-1:0),theta:0}}
  let sq=v*Math.sqrt(T),d1=(Math.log(S/K)+(r-q+v*v/2)*T)/sq,d2=d1-sq,eq=Math.exp(-q*T),er=Math.exp(-r*T);
  let call=S*eq*ncdf(d1)-K*er*ncdf(d2),put=K*er*ncdf(-d2)-S*eq*ncdf(-d1),phi=Math.exp(-d1*d1/2)*.3989423;
  let theta=(-(S*eq*phi*v)/(2*Math.sqrt(T))-(type==='call'?1:-1)*r*K*er*ncdf(type==='call'?d2:-d2)+(type==='call'?1:-1)*q*S*eq*ncdf(type==='call'?d1:-d1))/365;
  return {price:type==='call'?call:put,delta:type==='call'?eq*ncdf(d1):eq*(ncdf(d1)-1),theta,vega:S*eq*phi*Math.sqrt(T)/100};
}
function optUnder(s,und){
  if(und==='MCX'){let mk=mkInit(s),i=mk.idx.slice(-41),rs=[];for(let k=1;k<i.length;k++)rs.push(Math.log(i[k]/Math.max(1,i[k-1])));let m=rs.reduce((a,b)=>a+b,0)/Math.max(1,rs.length),sd=Math.sqrt(rs.reduce((a,b)=>a+(b-m)*(b-m),0)/Math.max(1,rs.length)),rv=sd*Math.sqrt(252);return {S:s.market.index||1000,mult:10,q:.016,vol:clamp(rv*.6+.15*.4,.1,.8),name:'MCX Index',alive:true,liq:0,idx:true}}
  let c=s.companies.find(x=>x.id===und);if(!c)return null;
  return {S:c.price,mult:100,q:Math.max(0,c.yld||0),vol:clamp((c.vol||.015)*Math.sqrt(252),.1,1.6),name:c.name,ticker:c.ticker,alive:c.alive,liq:clamp(1-Math.log10(Math.max(1e6,c.price*c.shares)/1e6)/4,0,1),idx:false};
}
function optStep(S){return S<25?1:S<100?2.5:S<250?5:S<1000?10:25}
function optExpiries(s){let out=[];for(const n of [7,14,28,56,91,182]){let d=s.day+n;d+=(4-d%7+7)%7;if(!out.includes(d))out.push(d)}return out}
function optionQuote(s,und,type,strike,exp){
  let u=optUnder(s,und);if(!u)return null;let T=Math.max(0,exp-s.day)/365,S=u.alive?u.S:0.01,k=strike,mny=Math.log(Math.max(1e-6,k)/S);
  let iv=clamp(u.vol*(1.08+(s.market.regime==='Recession'?.12:0))+.45*Math.max(0,-mny)*(1/Math.sqrt(Math.max(.05,T)+.2))*.35-.06*Math.max(0,mny)+(T<.1?.04:0),.12,2.5);
  let g=bs(S,k,T,s.market.rate,u.q,iv,type),mid=g.price,half=Math.max(.02,mid*(.012+.05*u.liq)+.01*S*u.liq*.05+(u.idx?.01:0));
  let bid=Math.max(0,+(mid-half).toFixed(2)),ask=+(Math.max(.05,mid+half)).toFixed(2);if(bid<.05)bid=0;
  return {und,type,strike:k,exp,T,S,mult:u.mult,mid:+mid.toFixed(2),bid,ask,iv,delta:g.delta,theta:g.theta,vega:g.vega,name:u.name,ticker:u.ticker||'MCX',intrinsic:Math.max(0,type==='call'?S-k:k-S)};
}
function optionChain(s,und,exp){
  let u=optUnder(s,und);if(!u)return null;let step=optStep(u.S),atm=Math.round(u.S/step)*step,rows=[];
  for(let i=-6;i<=6;i++){let k=+(atm+i*step).toFixed(2);if(k<=0)continue;rows.push({strike:k,call:optionQuote(s,und,'call',k,exp),put:optionQuote(s,und,'put',k,exp)})}
  return {u,rows,step,atm};
}
const optPledged=(s,und)=>(s.options||[]).filter(o=>o.und===und&&o.side==='short'&&o.type==='call').reduce((v,o)=>v+o.n*o.mult,0);
function optionOpen(s,o){
  let n=Math.floor(+o.n),u=optUnder(s,o.und);if(!u||!u.alive)return {ok:false,text:'That underlying is not available.'};
  if(!(n>=1&&n<=100))return {ok:false,text:'Trade 1 to 100 contracts at a time.'};
  if(!['call','put'].includes(o.type)||!['buy','sell'].includes(o.side))return {ok:false,text:'Choose a call or put and buy or sell.'};
  if(!marketOpen(s))return {ok:false,text:'Markets are closed.'};
  if(!optExpiries(s).includes(o.exp)&&!(s.options||[]).some(x=>x.exp===o.exp))return {ok:false,text:'That expiry is not listed.'};
  let step=optStep(u.S);if(!Number.isFinite(+o.strike)||Math.abs((+o.strike/step)-Math.round(+o.strike/step))>1e-6||Math.abs(Math.log(+o.strike/u.S))>.5)return {ok:false,text:'That strike is not listed.'};
  if((s.options||[]).reduce((v,x)=>v+x.n,0)+n>OPT_MAX)return {ok:false,text:'You can hold at most '+OPT_MAX+' contracts.'};
  let q=optionQuote(s,o.und,o.type,+o.strike,o.exp),fee=OPT_FEE*n;s.options??=[];
  if(o.side==='buy'){
    if(q.ask<=0)return {ok:false,text:'No offer.'};let cost=q.ask*q.mult*n+fee;if(cost>s.cash+1e-6)return {ok:false,text:'You need '+fmt(cost)+' in checking.'};
    s.cash-=cost;s.options.push({id:s.nextId++,und:o.und,type:o.type,strike:q.strike,exp:o.exp,n,mult:q.mult,side:'long',px:q.ask,day:s.day,col:0,name:q.name,ticker:q.ticker});
    log(s,'Bought '+n+' '+q.ticker+' '+q.strike+' '+o.type+'s');return {ok:true,text:`Bought ${n} ${q.ticker} ${q.strike} ${o.type}${n>1?'s':''} expiring ${dateStr(o.exp)} for ${fmt(cost)}. You can lose at most that.`};
  }
  if(u.idx)return {ok:false,text:'You cannot sell index options. You can only buy them.'};
  if(q.bid<=0)return {ok:false,text:'No bid. The premium is too small to sell.'};
  let col=0;
  if(o.type==='call'){let free=(s.holdings[o.und]||0)-optPledged(s,o.und);if(free<u.mult*n)return {ok:false,text:`A covered call needs ${u.mult*n} shares of ${u.ticker} that are not already pledged. You have ${Math.max(0,free)} free.`}}
  else{col=q.strike*q.mult*n;if(col>s.cash+1e-6)return {ok:false,text:'A cash-secured put sets aside '+fmt(col)+' in case you are assigned shares. You have '+fmt(s.cash)+'.'}}
  let credit=q.bid*q.mult*n-fee;s.cash+=credit-col;s.optCol=(s.optCol||0)+col;
  s.options.push({id:s.nextId++,und:o.und,type:o.type,strike:q.strike,exp:o.exp,n,mult:q.mult,side:'short',px:q.bid,day:s.day,col,name:q.name,ticker:q.ticker});
  log(s,'Sold '+n+' '+q.ticker+' '+q.strike+' '+o.type+'s');return {ok:true,text:`Sold ${n} ${o.type==='call'?'covered call':'cash-secured put'}${n>1?'s':''} for ${fmt(credit)} of premium. ${o.type==='call'?'If the stock is above '+fmt(q.strike)+' at expiry your shares are sold at that price.':fmt(col)+' is set aside. If the stock is below '+fmt(q.strike)+' at expiry you buy the shares at that price.'}`};
}
function optionMark(s,o){let q=optionQuote(s,o.und,o.type,o.strike,o.exp);if(!q)return {bid:0,ask:0,q:null};return {bid:q.bid,ask:q.ask,q}}
function optionClose(s,id){
  let i=(s.options||[]).findIndex(x=>x.id===id),o=s.options?.[i];if(!o)return {ok:false,text:'Position not found.'};if(!marketOpen(s))return {ok:false,text:'Markets are closed.'};
  let m=optionMark(s,o),fee=OPT_FEE*o.n,gain,held=s.day-o.day;
  if(o.side==='long'){let pr=m.bid*o.mult*o.n-fee;s.cash+=pr;gain=pr-(o.px*o.mult*o.n+fee);let tax=taxRealize(s,gain,held);s.cash-=tax;s.options.splice(i,1);return {ok:true,text:`Sold to close for ${fmt(pr)}. ${gain>=0?'Gain':'Loss'} ${fmt(Math.abs(gain))}${tax>0?', tax '+fmt(tax):''}.`}}
  let cost=m.ask*o.mult*o.n+fee;if(cost>s.cash+o.col+1e-6)return {ok:false,text:'You need '+fmt(cost)+' to buy it back.'};
  s.cash+=o.col-cost;s.optCol=Math.max(0,(s.optCol||0)-o.col);gain=o.px*o.mult*o.n-cost;let tax=taxRealize(s,gain,0);s.cash-=tax;s.options.splice(i,1);
  return {ok:true,text:`Bought back for ${fmt(cost)}. ${gain>=0?'Kept':'Lost'} ${fmt(Math.abs(gain))} of the premium${tax>0?', tax '+fmt(tax):''}.`};
}
function optionsValue(s){
  if(!(s.options||[]).length)return s.optCol||0;let v=s.optCol||0;
  for(const o of s.options){let m=optionMark(s,o);v+=(o.side==='long'?m.bid:-m.ask)*o.mult*o.n}return v;
}
function optionsDay(s){
  if(!(s.options||[]).length||!marketOpen(s))return;
  for(const o of s.options.slice()){
    if(o.exp>s.day)continue;let u=optUnder(s,o.und),S=u&&u.alive?u.S:0,itm=o.type==='call'?S>o.strike:S<o.strike,intr=Math.max(0,o.type==='call'?S-o.strike:o.strike-S),held=s.day-o.day,label=`${o.ticker} ${o.strike} ${o.type}`;
    s.options=s.options.filter(x=>x!==o);
    if(o.side==='long'){
      let val=intr*o.mult*o.n,gain=val-o.px*o.mult*o.n-OPT_FEE*o.n,tax=taxRealize(s,gain,held);s.cash+=val-tax;
      mail(s,'Option expired',itm&&val>0?`Your ${o.n} ${label}${o.n>1?'s':''} expired in the money and paid ${fmt(val)}.`:`Your ${o.n} ${label}${o.n>1?'s':''} expired worthless. You lost the ${fmt(o.px*o.mult*o.n)} premium.`);
    }else if(o.type==='call'){
      if(itm){let sh=o.mult*o.n,have=Math.min(sh,s.holdings[o.und]||0),basis=(s.basis?.[o.und]||0),proceeds=o.strike*have,gain=(o.strike-basis)*have+o.px*o.mult*o.n,tax=taxRealize(s,gain,Math.max(366*0,s.day-(s.basisDay?.[o.und]??s.day)));
        s.cash+=proceeds-tax;s.holdings[o.und]=(s.holdings[o.und]||0)-have;if(s.holdings[o.und]<=0){delete s.holdings[o.und];delete s.basis?.[o.und];delete s.basisDay?.[o.und]}
        mail(s,'Shares called away',`Your covered ${label} finished in the money. ${have} shares were sold at ${fmt(o.strike)} for ${fmt(proceeds)}. You kept the ${fmt(o.px*o.mult*o.n)} premium.`)}
      else{let gain=o.px*o.mult*o.n,tax=taxRealize(s,gain,0);s.cash-=tax;mail(s,'Option expired',`Your covered ${label} expired worthless. You kept the ${fmt(gain)} premium.`)}
    }else{
      s.optCol=Math.max(0,(s.optCol||0)-o.col);
      if(itm){let sh=o.mult*o.n,cost=o.strike*sh;s.holdings[o.und]=(s.holdings[o.und]||0)+sh;s.basis??={};let old=(s.holdings[o.und]-sh),ub=o.strike-o.px/1;s.basis[o.und]=((s.basis[o.und]||0)*old+ub*sh)/(old+sh);s.basisDay??={};if(!old)s.basisDay[o.und]=s.day;s.cash+=o.col-cost;
        mail(s,'Shares put to you',`Your cash-secured ${label} finished in the money. You bought ${sh} shares at ${fmt(o.strike)} for ${fmt(cost)}, which was set aside. The ${fmt(o.px*o.mult*o.n)} premium lowers your cost to ${fmt(ub)} a share.`)}
      else{s.cash+=o.col;let gain=o.px*o.mult*o.n,tax=taxRealize(s,gain,0);s.cash-=tax;mail(s,'Option expired',`Your cash-secured ${label} expired worthless. ${fmt(o.col)} was released and you kept the ${fmt(gain)} premium.`)}
    }
  }
}
function v24Day(s){mkDay(s);optionsDay(s);v24RE(s)}
const mk24Api={scale,INSTR_BASE,instruments,instrById,mkInit,mkPrice,instrStats,assetQuote,assetBuy,assetSell,assetCustody,assetsValue,optUnder,optStep,optExpiries,optionQuote,optionChain,optionOpen,optionClose,optionMark,optionsValue,optPledged,bs,OPT_FEE};

/* ---------- v0.24: real estate engine ---------- */
const RE_CATALOG=[
  {t:'Studio condo',u:1,v:85000,k:'Residential',beds:0,baths:1,sf:520},{t:'Starter home',u:1,v:145000,k:'Residential',beds:2,baths:1,sf:1100},{t:'Townhouse',u:1,v:190000,k:'Residential',beds:3,baths:2,sf:1500},
  {t:'Family home',u:1,v:290000,k:'Residential',beds:4,baths:3,sf:2300},{t:'Luxury condo',u:1,v:550000,k:'Residential',beds:2,baths:2,sf:1300},{t:'Suburban home',u:1,v:250000,k:'Residential',beds:3,baths:2,sf:1900},
  {t:'Lake house',u:1,v:430000,k:'Residential',beds:3,baths:2,sf:1800},{t:'Executive home',u:1,v:680000,k:'Residential',beds:5,baths:4,sf:3500},
  {t:'Duplex',u:2,v:270000,k:'Multifamily',sf:2000},{t:'Fourplex',u:4,v:490000,k:'Multifamily',sf:3400},{t:'Small apartment building',u:8,v:900000,k:'Multifamily',sf:6400},{t:'Apartment complex',u:16,v:1900000,k:'Multifamily',sf:12800},
  {t:'Retail strip center',u:6,v:1600000,k:'Retail',lease:1095,nnn:.85,yld:.078,sf:9000},{t:'Office building',u:8,v:2400000,k:'Office',lease:1825,nnn:0,yld:.075,sf:16000},
  {t:'Industrial warehouse',u:4,v:1900000,k:'Industrial',lease:1825,nnn:.85,yld:.07,sf:24000},{t:'Self-storage facility',u:12,v:1100000,k:'Storage',lease:365,nnn:0,yld:.085,sf:18000},
  {t:'Mixed-use building',u:6,v:1300000,k:'Mixed',lease:730,nnn:.3,yld:.075,sf:7000},{t:'Land parcel',u:0,v:260000,k:'Land',sf:0}
];
const reCat=t=>RE_CATALOG.find(x=>x.t===t);
function reRegionInit(s){
  let names=Object.keys(s.regions||{});if(!names.length)return;
  for(const [i,n] of names.entries()){let r=s.regions[n];if(r.rentCap===undefined)r.rentCap=((s.seed>>>i)&7)<2?.04:0}
}
const reCapRate=(s,r)=>clamp((s.market.rate||.04)+.028+((r?.supply||1)-1)*.01-(r?.growth||0)*.2,.045,.11);
function reListings(s){
  reRegionInit(s);let regions=Object.keys(s.regions||{}),period=Math.floor(s.day/30),L=RE_CATALOG.length,out=[];
  for(let i=0;i<40;i++){
    let n=(Math.imul(s.seed^period^((i+1)*2654435761),1664525)+1013904223)>>>0,t=(i%16===3?RE_CATALOG[L-1]:RE_CATALOG[(i*7+period*3+(n>>>9))%L]),region=regions[(i+Math.floor(n/100))%regions.length],r=s.regions[region];
    if(t.k==='Land'&&i%16!==3)continue;
    let cond=n%10<2?'Needs work':n%10>7?'Excellent':'Good',value=Math.round(t.v*r.priceIndex*(.8+(n%401)/1000)*(cond==='Needs work'?.85:cond==='Excellent'?1.12:1)),y=t.yld?t.yld-.012+(n%25)/1000:.055+(n%35)/1000;
    let rent=t.u?Math.max(300,Math.round(t.v*r.rentIndex*y/12/t.u)):0,hidden=t.k!=='Land'&&((n>>>5)%100)<24?+(.02+((n>>>12)%50)/1000).toFixed(3):0;
    out.push({listingId:period+'-'+i,name:region+' · '+t.t,type:t.t,kind:t.k,value,rent,region,unitCount:t.u,condition:t.k==='Land'?'Cleared':cond,sqft:t.sf,beds:t.beds,baths:t.baths,age:t.k==='Land'?0:3+((n>>>8)%55),hidden,lease:t.lease||365,nnn:t.nnn||0});
  }
  return out.filter(p=>!(s.purchasedListings||[]).includes(p.listingId));
}
function reInit(s,p){
  initProperty(s,p);if(p.re24)return p;p.re24=true;let cat=reCat(p.type)||{k:p.unitCount>1?'Multifamily':'Residential'};
  p.kind??=cat.k;p.leaseDays??=cat.lease||365;p.nnn??=cat.nnn||0;p.age??=8+((s.seed+String(p.name||'').length*7)%38);p.taxRate??=.010;p.loanType??=(p.loan>0?'fixed30':'none');p.basis??=p.purchasePrice||p.value;p.deprec??=0;p.capexTotal??=0;p.mgmtTotal??=0;p.stm??=[];p.invested??=Math.max(0,p.basis-(p.loan||0));
  p.capMark??=reCapRate(s,s.regions?.[p.region]);p.snap??=reSnap(p);p.yrSnap??=reSnap(p);p.termEnd??=s.day+10950;p.since??=s.day;return p;
}
const reSnap=p=>({rent:p.rentTotal||0,cost:p.costTotal||0,maint:p.maintenanceTotal||0,tax:p.taxTotal||0,ins:p.insuranceTotal||0,prin:p.principalTotal||0,mgmt:p.mgmtTotal||0,capex:p.capexTotal||0,dep:p.deprec||0});
const DEP_YRS=p=>['Residential','Multifamily'].includes(p.kind)?27.5:39;
/* financing */
const RE_LOANS={
  fixed30:{label:'30-year fixed',n:10950,adj:0,desc:'Lowest payment. The rate never changes.'},
  fixed15:{label:'15-year fixed',n:5475,adj:-.0045,desc:'Higher payment, lower rate, and the loan is paid off in half the time.'},
  arm51:{label:'5/1 adjustable',n:10950,adj:-.006,desc:'A lower rate for five years, then it resets each year to the market (up to 2 points a year).'},
  io:{label:'Interest-only, 10-year balloon',n:3650,adj:.0035,desc:'Interest only, so cash flow is highest. The full balance is due in ten years and must be refinanced or paid. Commercial and apartment properties only.'}
};
function rePmt(loan,rate,days){let r=rate/365;return loan>0?(r>0?loan*r/(1-Math.pow(1+r,-days)):loan/days):0}
function reFinanceQuote(s,l,o={}){
  let primary=!!o.primary,dp=+o.dp,type=RE_LOANS[o.type]?o.type:'fixed30',c=RE_LOANS[type],price=Math.round(l.value*(1-(o.credit||0))),min=primary?5:(['Residential'].includes(l.kind)?20:25);
  let commercial=!['Residential'].includes(l.kind)&&!(l.kind==='Multifamily'&&l.unitCount<=4);
  let down=price*dp/100,loan=price-down,base=s.market.rate+(primary?.018:.027)+(commercial?.004:0),rate=Math.max(.005,base+c.adj),days=type==='io'?3650:c.n,r=rate/365;
  let payment=type==='io'?loan*r:rePmt(loan,rate,days),closing=price*(commercial?.03:.025),pmi=primary&&dp<20?loan*.005/12:0,insp=o.inspected?0:0;
  let reg=s.regions[l.region]||{},occ=1-clamp((reg.vacancy||.07)+.03,.04,.3),gross=l.rent*l.unitCount*12,nnnLoad=1-(l.nnn||0);
  let opex=price*(.010+.004+(l.condition==='Needs work'?.016:.008))*(l.nnn?nnnLoad+.15*(1-nnnLoad):1)+gross*occ*(l.kind==='Office'?.04:.02),noi=gross*occ-opex,debtSvc=payment*365,dscr=debtSvc>0?noi/debtSvc:Infinity;
  let existing=s.properties.reduce((v,x)=>v+(x.loan>0?x.payment||0:0)*365/12,0)+s.debt*.025+(s.studentDebt||0)*.012,income=credit(s).income/12,expected=primary?0:gross/12*.65,monthly=payment*365/12;
  let why='';
  if(!(dp>=min&&dp<=100))why=`Down payment must be between ${min}% and 100%.`;
  else if(type==='io'&&(primary||l.unitCount<=4||l.kind==='Residential'))why='Interest-only loans are for commercial and larger apartment properties.';
  else if(primary&&(l.unitCount!==1||s.properties.some(x=>x.primary)))why='You cannot buy this as your home.';
  else if(s.cash<down+closing+(o.fees||0))why='You need '+fmt(down+closing+(o.fees||0))+' in checking.';
  else if(loan>=1){
    let dti=income+expected>0&&existing+monthly+pmi<=(income+expected)*.43,dsOk=!primary&&dp>=25&&dscr>=1.25;
    if(commercial||type==='io'){if(!dsOk)why=`Lenders want 25% down and a debt-service coverage of at least 1.25. This deal shows ${Number.isFinite(dscr)?dscr.toFixed(2):'n/a'}.`}
    else if(!(dti||dsOk))why='Your income and existing payments do not support this loan. Put more down or find a cheaper property.';
  }
  return {price,down,loan,rate,payment,monthly,closing,pmi,eligible:!why,why,noi,dscr,cap:price>0?noi/price:0,coc:down+closing>0?(noi-debtSvc)/(down+closing):0,type,balloon:type==='io',commercial,gross};
}
function reInspect(s,id){
  let l=reListings(s).find(x=>x.listingId===id);if(!l)return {ok:false,text:'That listing is no longer available.'};
  s.inspections??={};if(s.inspections[id])return {ok:true,text:'Already inspected.',...s.inspections[id]};
  let fee=Math.max(scale(s,400),Math.round(l.value*.0035/10)*10);if(s.cash<fee)return {ok:false,text:'An inspection costs '+fmt(fee)+'.'};
  s.cash-=fee;book(s,'out','Property inspection',fee);let cost=Math.round(l.value*l.hidden/100)*100;s.inspections[id]={day:s.day,found:l.hidden>0,cost,credit:l.hidden>0?+Math.min(.07,l.hidden*.9).toFixed(3):0,fee};
  return {ok:true,text:l.hidden>0?`The inspector found problems that would cost about ${fmt(cost)} to fix. The seller will credit ${(s.inspections[id].credit*100).toFixed(1)}% off the price.`:'The inspector found no major problems.',...s.inspections[id]};
}
function reBuyListing(s,id,o){
  let l=reListings(s).find(x=>x.listingId===id);if(!l)return {ok:false,text:'That listing is no longer available.'};if(l.kind==='Land')return {ok:false,text:'Land is bought through the Develop tab.'};
  let ins=(s.inspections||{})[id],q=reFinanceQuote(s,l,{...o,credit:ins?.credit||0});if(!q.eligible)return {ok:false,text:q.why};
  s.cash-=q.down+q.closing;let surprise=0;
  if(!ins&&l.hidden>0){surprise=Math.round(l.value*l.hidden/100)*100}
  let p={...l,value:q.price,purchasePrice:q.price,marketRent:l.rent,primary:!!o.primary,loan:q.loan,rate:q.rate,payment:q.payment,manager:false,loanType:q.loan>0?q.type:'none',basis:q.price+q.closing,invested:q.down+q.closing,inspected:!!ins,termEnd:s.day+(q.type==='fixed15'?5475:q.type==='io'?3650:10950),balloon:q.type==='io'?s.day+3650:0,armReset:q.type==='arm51'?s.day+1825:0,armCap:q.rate+.05};
  initProperty(s,p);reInit(s,p);p.since=s.day;s.properties.push(p);(s.purchasedListings??=[]).push(l.listingId);if(o.primary)s.lease=null;
  if(surprise>0){let paid=Math.min(s.cash,surprise);s.cash-=paid;p.missedCosts=(p.missedCosts||0)+surprise-paid;p.capexTotal+=surprise;p.basis+=surprise;mail(s,'Hidden defects found',`Soon after closing on ${p.name} you found problems the seller had not mentioned: about ${fmt(surprise)} of repairs. An inspection beforehand would have shown them and earned a price credit.`)}
  mail(s,'Property closing statement',`${p.name} · price ${fmt(q.price)} · down ${fmt(q.down)} · closing ${fmt(q.closing)} · ${q.loan>0?RE_LOANS[q.type].label+' loan '+fmt(q.loan)+' at '+(q.rate*100).toFixed(2)+'%':'no loan'}`);
  return {ok:true,text:`You bought ${p.name}.`,p};
}
function reSaleQuote(s,p){
  reInit(s,p);let price=p.value,costs=price*(p.primary?.06:.055),gain=price-costs-p.basis,ci=s.costIndex||1,tax=0,recap=0,cg=0,excl=0;
  if(gain>0){if(p.primary&&s.day-(p.since||0)>=730){excl=Math.min(gain,250000*ci);gain-=excl}recap=Math.min(gain,p.deprec||0)*.25;cg=Math.max(0,gain-(p.deprec||0))*.15;tax=recap+cg}
  let net=price-costs-p.loan-(p.missedCosts||0)-tax;return {price,costs,loan:p.loan,missed:p.missedCosts||0,tax,recap,cg,excl,net,gain:price-costs-p.basis};
}
function reSell(s,i){
  let p=s.properties[i];if(!p)return {ok:false,text:'No such property.'};let q=reSaleQuote(s,p);if(q.net<0&&s.cash<-q.net)return {ok:false,text:'You need '+fmt(-q.net)+' of cash to cover the mortgage shortfall.'};
  if(q.gain<0&&!p.primary)s.taxLoss=(s.taxLoss||0)-q.gain;s.cash+=q.net;if(q.tax>0){s.taxes+=q.tax;book(s,'out','Taxes',q.tax)}s.properties.splice(i,1);
  mail(s,'Property sale statement',`${p.name} sold for ${fmt(q.price)}. Selling costs ${fmt(q.costs)}, mortgage ${fmt(q.loan)}${q.missed?', unpaid costs '+fmt(q.missed):''}${q.tax?', tax '+fmt(q.tax)+' (depreciation recapture '+fmt(q.recap)+')':''}. You received ${fmt(q.net)}.`);
  return {ok:true,text:`Sold for ${fmt(q.price)}. You received ${fmt(q.net)} after costs, the mortgage and tax.`,net:q.net};
}
function reRefiQuote(s,p,o={}){
  reInit(s,p);let type=RE_LOANS[o.type]?o.type:'fixed30',c=RE_LOANS[type],commercial=!['Residential'].includes(p.kind)&&!(p.kind==='Multifamily'&&p.unitCount<=4),maxLtv=p.primary?.8:.75,cashOut=Math.max(0,+o.cashOut||0);
  let rate=Math.max(.005,s.market.rate+(p.primary?.018:.027)+(commercial?.004:0)+c.adj),newLoan=cashOut>0?Math.min(p.value*maxLtv,p.loan+cashOut):p.loan,out=Math.max(0,newLoan-p.loan),fee=Math.round(newLoan*.015),days=type==='io'?3650:c.n;
  let payment=type==='io'?newLoan*rate/365:rePmt(newLoan,rate,days),why='';
  if(p.value<=0||p.loan>p.value*maxLtv&&cashOut>0)why='The loan is already above the maximum '+Math.round(maxLtv*100)+'% of value.';
  else if(p.refiDay&&s.day-p.refiDay<180)why='You refinanced recently. Wait until '+dateStr(p.refiDay+180)+'.';
  else if(type==='io'&&(p.primary||!commercial&&p.unitCount<5))why='Interest-only loans are for commercial and larger apartment properties.';
  else if(newLoan<p.loan-1e-6)why='';
  let net=out-fee,short=Math.max(0,fee-out);if(!why&&short>s.cash+1e-6)why='You need '+fmt(short)+' for the refinance fee.';
  if(!why&&!p.primary&&type==='io'&&p.value>0){let r=s.regions[p.region]||{},occ=1-clamp((r.vacancy||.07)+.03,.04,.3),noi=p.rent*p.unitCount*12*occ*.62;if(noi/Math.max(1,payment*365)<1.2)why='The property does not earn enough to cover the interest-only payment.'}
  return {rate,newLoan,cashOut:out,fee,net,payment,monthly:payment*365/12,old:p.payment*365/12,type,eligible:!why,why,saving:(p.payment-payment)*365/12};
}
function reRefi(s,i,o){
  let p=s.properties[i];if(!p)return {ok:false,text:'No such property.'};let q=reRefiQuote(s,p,o);if(!q.eligible)return {ok:false,text:q.why};
  let fee=q.fee;s.cash+=q.cashOut-fee;if(fee>0)book(s,'out','Refinance fees',fee);p.loan=q.newLoan;p.rate=q.rate;p.payment=q.payment;p.loanType=q.type;p.refiDay=s.day;p.basis+=fee;
  p.termEnd=s.day+(q.type==='io'?3650:RE_LOANS[q.type].n);p.balloon=q.type==='io'?s.day+3650:0;p.armReset=q.type==='arm51'?s.day+1825:0;p.armCap=q.rate+.05;
  return {ok:true,text:`Refinanced into a ${RE_LOANS[q.type].label.toLowerCase()} loan of ${fmt(q.newLoan)} at ${(q.rate*100).toFixed(2)}%.${q.cashOut>0?' You took out '+fmt(q.cashOut)+' in cash.':''} Fees ${fmt(fee)}.`};
}
const RE_RENO={
  refresh:{label:'Cosmetic refresh',pct:.025,days:45,value:.045,rent:.06,desc:'Paint, floors, fixtures. Tenants can stay.'},
  gut:{label:'Major renovation',pct:.085,days:120,value:.14,rent:.16,desc:'Kitchens, baths, systems. Units are emptied while work is done.'}
};
function reRenoQuote(s,p,key){
  reInit(s,p);let r=RE_RENO[key];if(!r||p.kind==='Land')return null;let cost=Math.round(p.value*r.pct/100)*100,why='';
  if(p.reno)why='A project is already under way.';else if(s.cash<cost)why='You need '+fmt(cost)+'.';else if(p.condition==='Excellent'&&key==='refresh')why='Already in excellent condition.';
  return {cost,days:r.days,value:Math.round(p.value*r.value),rent:r.rent,eligible:!why,why,...r};
}
function reRenoStart(s,i,key){
  let p=s.properties[i],q=p&&reRenoQuote(s,p,key);if(!q)return {ok:false,text:'Not available.'};if(!q.eligible)return {ok:false,text:q.why};
  s.cash-=q.cost;book(s,'out','Property renovation',q.cost);p.capexTotal+=q.cost;p.basis+=q.cost;p.reno={key,start:s.day,end:s.day+q.days,cost:q.cost,over:mkRand(s)<.25?.12+mkRand(s)*.3:0};
  if(key==='gut'&&!p.primary){for(const u of p.units){if(u.tenant){let c=u.rent;s.cash-=c;p.capexTotal+=c;u.tenant=null;u.arrears=0}u.listed=false}}
  return {ok:true,text:`${q.label} started on ${p.name}. Cost ${fmt(q.cost)}, finished in about ${q.days} days.`};
}
function reRenoDay(s){
  for(const p of s.properties){if(!p.reno||s.day<p.reno.end)continue;let r=RE_RENO[p.reno.key],extra=Math.round(p.reno.cost*p.reno.over);
    if(extra>0){let paid=Math.min(s.cash,extra);s.cash-=paid;p.missedCosts=(p.missedCosts||0)+extra-paid;p.capexTotal+=extra;p.basis+=extra}
    let lift=r.value*(.8+mkRand(s)*.5);p.value=Math.round(p.value*(1+lift));p.marketRent=Math.round((p.marketRent||p.rent)*(1+r.rent));p.rent=Math.max(p.rent,Math.round(p.marketRent*.97));p.condition='Excellent';
    if(!p.primary)for(const u of p.units)if(!u.tenant)u.listed=true;
    mail(s,'Renovation finished',`${r.label} on ${p.name} is complete${extra?`, but ran ${fmt(extra)} over budget`:''}. Estimated value is now ${fmt(p.value)} and the asking rent is ${fmt(p.rent)} a unit.`);p.reno=null}
}
/* development */
const RE_DEV={
  townhomes:{label:'Townhome row',units:6,kind:'Multifamily',type:'Townhome row',cost:215000,months:10,rent:2300,cap:.063,lease:365,nnn:0},
  apartments:{label:'Apartment building',units:24,kind:'Multifamily',type:'Apartment building',cost:190000,months:16,rent:1950,cap:.058,lease:365,nnn:0},
  retail:{label:'Retail center',units:8,kind:'Retail',type:'Retail center',cost:245000,months:12,rent:3700,cap:.07,lease:1095,nnn:.85},
  warehouse:{label:'Warehouse',units:6,kind:'Industrial',type:'Warehouse',cost:265000,months:11,rent:3300,cap:.062,lease:1825,nnn:.85},
  storage:{label:'Self-storage',units:16,kind:'Storage',type:'Self-storage facility',cost:96000,months:8,rent:1150,cap:.065,lease:365,nnn:0}
};
function reDevQuote(s,l,key,fin){
  let d=RE_DEV[key],r=s.regions[l.region]||{priceIndex:1,rentIndex:1},ci=s.costIndex||1,hard=Math.round(d.units*d.cost*ci*(.7+.3*r.priceIndex)/1000)*1000,rent=Math.round(d.rent*ci*r.rentIndex),cap=reCapRate(s,r)+(d.kind==='Retail'?.004:0);
  let noi=d.units*rent*12*.62,valueDone=Math.round(noi/Math.max(.045,cap)/1000)*1000,loanPct=fin?.65:0,upfront=l.value+Math.round(hard*(1-loanPct)/d.months*3),why='';
  if(s.cash<l.value+Math.round(hard*(1-loanPct)/d.months*2))why='You need '+fmt(l.value+Math.round(hard*(1-loanPct)/d.months*2))+' for the land and the first draws.';
  return {d,hard,rent,cap,noi,valueDone,total:l.value+hard,profit:valueDone-l.value-hard,loanPct,eligible:!why,why};
}
function reDevStart(s,id,key,fin){
  let l=reListings(s).find(x=>x.listingId===id);if(!l||l.kind!=='Land')return {ok:false,text:'That parcel is not available.'};if(!RE_DEV[key])return {ok:false,text:'Choose a project.'};
  if((s.devs||[]).length>=4)return {ok:false,text:'You can run four projects at once.'};
  let q=reDevQuote(s,l,key,fin);if(!q.eligible)return {ok:false,text:q.why};
  s.cash-=l.value;book(s,'out','Land purchase',l.value);(s.purchasedListings??=[]).push(l.listingId);
  let ent=90+Math.floor(mkRand(s)*60),over=mkRand(s)<.45?.08+mkRand(s)*.3:mkRand(s)*.06,p=Math.max(.6,Math.min(.95,.72+(s.reputation||0)/250+((s.regions[l.region]?.supply||1)<1?.05:-.05)));
  (s.devs??=[]).push({id:s.nextId++,name:l.region+' · '+q.d.label,region:l.region,key,land:l.value,budget:q.hard,over,spent:0,drawn:0,loan:0,fin:!!fin,state:'Entitlement',start:s.day,entEnd:s.day+ent,entP:p,end:0,rent:q.rent,cap:q.cap,stalled:0});
  return {ok:true,text:`You bought the land for ${fmt(l.value)}. Planning approval takes about ${Math.round(ent/30)} months and is not guaranteed.`};
}
function devValue(s){return (s.devs||[]).reduce((v,d)=>v+(d.state==='Denied'?d.land*.85:d.land+d.spent)-d.loan,0)}
function reDevMonth(s){
  for(const d of (s.devs||[]).slice()){
    let spec=RE_DEV[d.key];
    if(d.state==='Entitlement'&&s.day>=d.entEnd){
      if(mkRand(s)<d.entP){d.state='Building';d.end=s.day+spec.months*30;d.months=spec.months;mail(s,'Planning approved',`${d.name} was approved. Construction starts now and takes about ${spec.months} months.`)}
      else{d.state='Denied';mail(s,'Planning denied',`The council turned down ${d.name}. You can sell the land at a loss from the Develop tab.`)}
      continue}
    if(d.state==='Building'){
      if(d.loan>0){let int=d.loan*(s.market.rate+.045)/12,pd=Math.min(s.cash,int);s.cash-=pd;d.spent+=0;if(pd<int)d.loan+=int-pd}
      let draw=Math.round(d.budget*(1+d.over)/d.months),own=d.fin?draw*.35:draw;
      if(s.cash<own){d.stalled++;if(d.stalled===1)mail(s,'Construction stalled',`${d.name} needs ${fmt(own)} for this month's contractor draw and you do not have it. Work stops until you pay. Delays cost money.`);d.end+=30;continue}
      s.cash-=own;d.spent+=draw;d.loan+=d.fin?draw*.65:0;d.drawn++;
      if(s.day>=d.end||d.drawn>=d.months){
        let cost=d.land+d.spent,noi=spec.units*d.rent*12*.62,value=Math.round(clamp(noi/Math.max(.045,d.cap),cost*.8,cost*1.7)),r=s.regions[d.region]||{priceIndex:1,rentIndex:1};
        let loan=Math.round(d.loan),rate=s.market.rate+.03,p={listingId:'dev-'+d.id,name:d.name,type:spec.type,kind:spec.kind,value,rent:d.rent,marketRent:d.rent,region:d.region,unitCount:spec.units,condition:'Excellent',age:0,lease:spec.lease,nnn:spec.nnn,leaseDays:spec.lease,primary:false,loan,rate,payment:rePmt(loan,rate,10950),manager:false,purchasePrice:Math.round(cost),basis:Math.round(cost),invested:Math.round(cost-loan),loanType:loan>0?'fixed30':'none',since:s.day,inspected:true};
        initProperty(s,p);reInit(s,p);for(const u of p.units)u.listed=true;s.properties.push(p);s.devs=s.devs.filter(x=>x!==d);
        mail(s,'Development complete',`${d.name} is finished. It cost ${fmt(cost)} and is valued at ${fmt(value)} (${value>=cost?'a profit of '+fmt(value-cost):'a loss of '+fmt(cost-value)}). Units are being marketed. ${spec.units} to lease.`)}
    }
  }
}
function reDevSellLand(s,id){
  let d=(s.devs||[]).find(x=>x.id===id);if(!d||d.state!=='Denied')return {ok:false,text:'Only land that was denied approval can be sold.'};
  let v=Math.round(d.land*.85);s.cash+=v;s.devs=s.devs.filter(x=>x!==d);return {ok:true,text:`Sold the land for ${fmt(v)}.`};
}
function reDevCancel(s,id){
  let d=(s.devs||[]).find(x=>x.id===id);if(!d)return {ok:false,text:'Not found.'};if(d.state==='Building'&&d.drawn>0)return {ok:false,text:'Construction has started. You must finish it.'};
  let v=Math.round(d.land*.85);s.cash+=v;s.devs=s.devs.filter(x=>x!==d);return {ok:true,text:`Abandoned the project and sold the land for ${fmt(v)}.`};
}
/* monthly operations, statements and tax */
function reMonth(s){
  reRegionInit(s);let rows=[],tot={rent:0,reimb:0,mgmt:0,tax:0,ins:0,maint:0,int:0,prin:0,capex:0,net:0};
  for(const p of s.properties.slice()){
    reInit(s,p);let sn=p.snap,cur=reSnap(p),d={};for(const k of Object.keys(cur))d[k]=cur[k]-sn[k];
    let reimb=p.nnn&&!p.primary?p.nnn*(d.tax+d.ins+d.maint):0;if(reimb>0){s.cash+=reimb;p.rentTotal+=reimb;book(s,'in','Rent',reimb)}
    let int=Math.max(0,d.cost-d.maint-d.tax-d.ins-d.prin),net=d.rent+reimb-d.cost-d.capex;
    if(!p.primary){let dep=p.basis*.8/DEP_YRS(p)/12;p.deprec+=dep}
    let occ=p.primary?1:p.units.filter(u=>u.tenant).length/Math.max(1,p.unitCount);
    p.stm.push({day:s.day,rent:d.rent,reimb,mgmt:d.mgmt,tax:d.tax,ins:d.ins,maint:d.maint,int,prin:d.prin,capex:d.capex,net,occ,value:p.value,loan:p.loan});p.stm=p.stm.slice(-36);p.snap=reSnap(p);
    if(!p.primary){tot.rent+=d.rent;tot.reimb+=reimb;tot.mgmt+=d.mgmt;tot.tax+=d.tax;tot.ins+=d.ins;tot.maint+=d.maint;tot.int+=int;tot.prin+=d.prin;tot.capex+=d.capex;tot.net+=net}
    // adjustable rate reset
    if(p.loanType==='arm51'&&p.armReset&&s.day>=p.armReset&&p.loan>0){let target=s.market.rate+(p.primary?.018:.027)-.006,nr=clamp(target,p.rate-.02,Math.min(p.armCap||1,p.rate+.02));if(Math.abs(nr-p.rate)>1e-6){p.rate=nr;p.payment=rePmt(p.loan,nr,Math.max(365,p.termEnd-s.day));mail(s,'Adjustable rate reset',`The rate on ${p.name} reset to ${(nr*100).toFixed(2)}%. The monthly payment is now ${fmt(p.payment*365/12)}.`)}p.armReset=s.day+365}
    // balloon due
    if(p.balloon&&p.loan>0){
      if(s.day>=p.balloon-120&&!p.balloonWarn){p.balloonWarn=true;mail(s,'Balloon payment approaching',`The interest-only loan on ${p.name} comes due on ${dateStr(p.balloon)}. Refinance it from the Real Estate tab or have ${fmt(p.loan)} ready.`)}
      if(s.day>=p.balloon){let i=s.properties.indexOf(p),q=reRefiQuote(s,p,{type:'fixed30'});p.refiDay=-999;q=reRefiQuote(s,p,{type:'fixed30'});
        if(q.eligible&&q.newLoan>=p.loan-1){let r=reRefi(s,i,{type:'fixed30'});mail(s,'Balloon refinanced',`${p.name}: ${r.text}`)}
        else if(s.cash>=p.loan){let owed=p.loan;s.cash-=owed;p.loan=0;p.balloon=0;p.loanType='none';p.payment=0;mail(s,'Balloon paid',`You paid off the ${fmt(owed)} balloon on ${p.name} in cash.`)}
        else{let sq=reSaleQuote(s,p);let price=p.value*.9;p.value=price;let r=reSell(s,i);mail(s,'Forced sale',`The lender called the balloon on ${p.name} and you could not refinance or repay it. It was sold at auction for 90% of value. ${r.text||''}`)}}
    }
    // reassessment, capex events, cap-rate repricing
    if(mkRand(s)<.004&&!p.primary){let up=.001+mkRand(s)*.0015;p.taxRate+=up;mail(s,'Property tax reassessed',`${p.name} was reassessed. The tax rate rose to ${(p.taxRate*100).toFixed(2)}% of value.`)}
    if(mkRand(s)<.004+p.age*.00015+(p.condition==='Needs work'?.006:0)){let cost=Math.round(p.value*(.005+mkRand(s)*.02)/100)*100,paid=Math.min(s.cash,cost);s.cash-=paid;p.missedCosts=(p.missedCosts||0)+cost-paid;p.capexTotal+=cost;p.basis+=cost;mail(s,'Major repair',`${p.name} needed a ${['roof','boiler','HVAC system','parking lot','foundation repair'][Math.floor(mkRand(s)*5)]}: ${fmt(cost)}.`)}
    if(!['Residential'].includes(p.kind)&&!(p.kind==='Multifamily'&&p.unitCount<=4)&&p.value>0){let cap=reCapRate(s,s.regions[p.region]);if(p.capMark){p.value=Math.round(p.value*clamp(1-(cap-p.capMark)/p.capMark*.5,.9,1.1))}p.capMark=cap}
    p.age+=1/12;
  }
  if(tot.rent+tot.reimb>0)mail(s,'Property statement',`Rent ${fmt(tot.rent)}${tot.reimb?' and tenant reimbursements '+fmt(tot.reimb):''}. Management ${fmt(tot.mgmt)}, property tax ${fmt(tot.tax)}, insurance ${fmt(tot.ins)}, repairs ${fmt(tot.maint)}, mortgage interest and other ${fmt(tot.int)}, principal ${fmt(tot.prin)}${tot.capex?', improvements '+fmt(tot.capex):''}. Net cash flow ${tot.net>=0?'+':'−'}${fmt(Math.abs(tot.net))}. See the Statements tab.`);
  reRenoDay(s);reDevMonth(s);
}
function reTaxYear(s){
  let props=s.properties.filter(p=>!p.primary);if(!props.length)return;let taxable=0,rows=[];
  for(const p of props){reInit(s,p);let c=reSnap(p),y=p.yrSnap,rev=(c.rent-y.rent),exp=(c.cost-y.cost)-(c.prin-y.prin),dep=c.dep-y.dep,net=rev-exp-dep;p.yrSnap=c;taxable+=net;rows.push([p.name,net])}
  let carry=s.reLoss||0,t2=taxable-carry,rate=clamp(.22+.03*wealthTier(s),.22,.35),tax=0;
  if(t2>0){tax=t2*rate;s.reLoss=0}else s.reLoss=-t2;
  if(tax>0){let paid=Math.min(s.cash,tax);s.cash-=paid;if(tax>paid)s.debt+=tax-paid;s.taxes+=tax;book(s,'out','Taxes',tax)}
  mail(s,'Rental income tax',`Taxable rental income for the year: ${fmt(taxable)} after depreciation${carry?' and '+fmt(carry)+' of losses carried forward':''}. ${tax>0?`Tax at ${Math.round(rate*100)}%: ${fmt(tax)}.`:t2<0?`A loss of ${fmt(-t2)} carries forward against future rental profit.`:'No tax due.'}`);
}
function rePortfolio(s){
  let P=s.properties.filter(p=>!p.primary),val=0,debt=0,noi=0,svc=0,gross=0,inv=0,units=0,occU=0,cash=0,n12=0;
  for(const p of P){reInit(s,p);val+=p.value;debt+=p.loan;units+=p.unitCount;occU+=p.units.filter(u=>u.tenant).length;inv+=p.invested||0;let st=p.stm.slice(-12);n12=Math.max(n12,st.length);
    for(const m of st){noi+=m.rent+m.reimb-m.mgmt-m.tax-m.ins-m.maint;svc+=m.int+m.prin;cash+=m.net}}
  let est=false;if(n12<3){est=true;noi=0;svc=0;for(const p of P){let occ=p.units.filter(u=>u.tenant).length;let g=occ*p.rent*12;noi+=g*(p.manager?.9:1)-p.value*(p.taxRate+.004+.008)*(1-p.nnn*.85);svc+=(p.loan>0?p.payment*365:0)}}
  else{let k=12/Math.max(1,n12);noi*=k;svc*=k;cash*=k}
  return {count:P.length,value:val,debt,equity:val-debt,ltv:val>0?debt/val:0,noi,svc,dscr:svc>0?noi/svc:null,cap:val>0?noi/val:0,coc:inv>0?(noi-svc)/inv:null,cashFlow:est?noi-svc:cash,units,occ:units?occU/units:0,est,invested:inv,devs:(s.devs||[]).length};
}
function v24RE(s){
  if(s.day%30===0)reMonth(s);
  let d=calDate(s.day);if(d.getUTCMonth()===11&&d.getUTCDate()===31)reTaxYear(s);
}
const re24Api={RE_CATALOG,RE_LOANS,RE_RENO,RE_DEV,reListings,reInit,reFinanceQuote,reInspect,reBuyListing,reSaleQuote,reSell,reRefiQuote,reRefi,reRenoQuote,reRenoStart,reDevQuote,reDevStart,reDevSellLand,reDevCancel,devValue,rePortfolio,reCapRate,rePmt,reTaxYear,reMonth};

const tierMoney=[[1e3,'Four figures'],[1e4,'Five figures'],[1e5,'Six figures'],[1e6,'Millionaire'],[1e7,'Decamillionaire'],[1e8,'Centimillionaire'],[1e9,'Billionaire'],[1e10,'Ten billion'],[1e11,'Hundred billion']];
const milestones=[
  {id:'job',name:'Clocked in',desc:'Land your first job',group:'Career',test:s=>!!s.job||s.daysWorked>0},
  {id:'payday',name:'First paycheck',desc:'Receive a pay statement',group:'Career',test:s=>s.taxes>0},
  {id:'year',name:'One year in',desc:'Survive your first year',group:'Life',test:s=>s.day>=365,progress:s=>[s.day,365]},
  ...tierMoney.map(([v,name])=>({id:'nw'+v,name,desc:'Reach '+fmt(v)+' net worth',group:'Wealth',test:(s,w)=>w>=v,progress:(s,w)=>[Math.max(0,w),v]})),
  {id:'saver',name:'Rainy-day fund',desc:'Hold $5,000 in savings',group:'Wealth',test:s=>s.savings>=5000,progress:s=>[s.savings,5000]},
  {id:'stock',name:'Shareholder',desc:'Buy your first stock',group:'Investing',test:s=>Object.values(s.holdings).some(q=>q>0)},
  {id:'diversified',name:'Diversified',desc:'Own 5 different stocks',group:'Investing',test:s=>Object.values(s.holdings).filter(q=>q>0).length>=5,progress:s=>[Object.values(s.holdings).filter(q=>q>0).length,5]},
  {id:'trader',name:'Active trader',desc:'Make 25 trades',group:'Investing',test:s=>(s.trades||[]).length>=25,progress:s=>[(s.trades||[]).length,25]},
  {id:'profit',name:'In the green',desc:'Realize $10,000 of stock profit',group:'Investing',test:s=>(s.realizedPnl||0)>=1e4,progress:s=>[Math.max(0,s.realizedPnl||0),1e4]},
  {id:'grad',name:'Graduate',desc:'Earn a post-secondary credential',group:'Career',test:s=>s.education!=='High school'},
  {id:'mba',name:'Master of business',desc:'Earn an MBA',group:'Career',test:s=>s.education==='MBA'},
  {id:'founder',name:'Founder',desc:'Start a company',group:'Business',test:s=>s.businesses.length>0},
  {id:'profitable',name:'Profitable',desc:'Run a company with sustained profit',group:'Business',test:s=>s.businesses.some(b=>!b.failed&&(b.normalProfit||0)>0&&s.day-(b.founded||0)>90)},
  {id:'employer',name:'Employer',desc:'Employ 10 people',group:'Business',test:s=>s.businesses.some(b=>!b.failed&&!b.sold&&(b.employees||0)>=11),progress:s=>[Math.max(0,...s.businesses.filter(b=>!b.failed&&!b.sold).map(b=>(b.employees||1)-1)),10]},
  {id:'exit',name:'The exit',desc:'Sell a company',group:'Business',test:s=>s.businesses.some(b=>b.sold)},
  {id:'ipo',name:'Ring the bell',desc:'Take a company public',group:'Business',test:s=>s.businesses.some(b=>b.publicId)},
  {id:'renter',name:'Own place',desc:'Move out on your own',group:'Life',test:s=>!!s.lease||s.properties.some(p=>p.primary)},
  {id:'home',name:'Homeowner',desc:'Buy a primary residence',group:'Life',test:s=>s.properties.some(p=>p.primary)},
  {id:'landlord',name:'Landlord',desc:'Have a paying tenant',group:'Real estate',test:s=>s.properties.some(p=>(p.units||[]).some(u=>u.tenant))},
  {id:'mogul',name:'Property mogul',desc:'Own 10 rental units',group:'Real estate',test:s=>s.properties.filter(p=>!p.primary).reduce((v,p)=>v+(p.unitCount||1),0)>=10,progress:s=>[s.properties.filter(p=>!p.primary).reduce((v,p)=>v+(p.unitCount||1),0),10]},
  {id:'debtfree',name:'Debt free',desc:'Pay off every personal and student loan',group:'Wealth',test:s=>s.hadDebt&&s.debt<1&&s.studentDebt<1},
  {id:'angel',name:'Angel investor',desc:'Make a private investment',group:'Investing',test:s=>s.privateHoldings.length>0||(s.privateExits||[]).some(x=>!x.fund)},
  {id:'fund',name:'Fund manager',desc:'Launch an investment fund',group:'Investing',test:s=>!!s.fund},
  {id:'connected',name:'Well connected',desc:'Build 10 professional relationships',group:'Life',test:s=>Object.values(s.network||{}).filter(x=>x>0).length>=10,progress:s=>[Object.values(s.network||{}).filter(x=>x>0).length,10]},
  {id:'happy',name:'Living well',desc:'Reach 80 life satisfaction',group:'Life',test:s=>s.satisfaction>=80,progress:s=>[s.satisfaction,80]},
  {id:'index',name:'Set and forget',desc:'Invest in the index fund',group:'Investing',test:s=>(s.index?.units||0)>0},
  {id:'auto',name:'On autopilot',desc:'Turn on payday automation',group:'Wealth',test:s=>!!(s.auto&&(s.auto.sweep||s.auto.investPct>0||s.auto.payDebt))},
  {id:'credit800',name:'Excellent credit',desc:'Reach an 800 credit score',group:'Wealth',test:s=>creditScore(s)>=800,progress:s=>[creditScore(s)-300,500]},
  {id:'fi',name:'Financially independent',desc:'Passive income covers a full month of spending',group:'Wealth',test:s=>passiveCoverage(s)>=1,progress:s=>[passiveCoverage(s),1]},
  {id:'young',name:'Young millionaire',desc:'Reach $1M net worth before age 30',group:'Wealth',test:(s,w)=>w>=1e6&&(s.startAge||18)+s.day/365<30},
  {id:'raise',name:'Know your worth',desc:'Win a raise you asked for',group:'Career',test:s=>(s.raisesWon||0)>0},
  {id:'principal',name:'Top of the ladder',desc:'Reach a Principal title',group:'Career',test:s=>/^Principal /.test(s.job?.name||'')},
  {id:'top50',name:'The Capital 50',desc:'Join the 50 wealthiest modeled people',group:'Wealth',test:(s,w)=>s.day%30===0&&w>1e6&&rankings(s).findIndex(p=>p.id==='you')<50},
];
milestones.push(
  {id:'circle',name:'Inner circle',desc:'Have 5 close friends, family or mentors (bond 60+)',group:'Life',test:s=>closeCount(s)>=5,progress:s=>[closeCount(s),5]},
  {id:'together',name:'Together',desc:'Start a relationship',group:'Life',test:s=>!!partnerOf(s)&&partnerOf(s).stage!=='dating'},
  {id:'married',name:'Married',desc:'Get married',group:'Life',test:s=>!!s.spouse},
  {id:'mentored',name:'Mentored',desc:'Find a mentor',group:'Life',test:s=>(s.relations||[]).some(r=>r.kind==='mentor')},
  {id:'connector',name:'Connector',desc:'Know 15 people',group:'Life',test:s=>(s.relations||[]).length>=15,progress:s=>[(s.relations||[]).length,15]},
  {id:'respected',name:'Respected',desc:'Reach 20 reputation',group:'Career',test:s=>(s.reputation||0)>=20,progress:s=>[s.reputation||0,20]},
  {id:'trusted',name:'Pillar of the community',desc:'Reach 80 character standing',group:'Life',test:s=>(s.character??50)>=80,progress:s=>[s.character??50,80]}
);
milestones.push(
  {id:'fundlaunch',name:'Fund founder',desc:'Launch a fund',group:'Investing',test:s=>!!s.fund},
  {id:'investor1',name:'Someone believes in you',desc:'Win your first outside investor',group:'Investing',test:s=>(s.fund?.investors||[]).length>0},
  {id:'aum1m',name:'Seven figures under management',desc:'Reach $1M in fund assets',group:'Investing',test:s=>fundAum(s)>=1e6,progress:s=>[fundAum(s),1e6]},
  {id:'aum100m',name:'Institutional',desc:'Reach $100M in fund assets',group:'Investing',test:s=>fundAum(s)>=1e8,progress:s=>[fundAum(s),1e8]},
  {id:'firmprofit',name:'A profitable firm',desc:'Earn more fees in a year than the firm costs',group:'Investing',test:s=>{let m=(s.fund?.firm?.months||[]).slice(-12);return m.length>=12&&m.reduce((v,x)=>v+x.rev-x.exp,0)>0}}
);

function checkMilestones(s,w=worth(s)){
  let first=!s.milestones;s.milestones??={};let unlocked=[];
  for(const m of milestones){if(s.milestones[m.id]!=null)continue;let ok=false;try{ok=m.test(s,w)}catch{}if(ok){s.milestones[m.id]=s.day;if(!first){unlocked.push(m);mail(s,'Milestone unlocked · '+m.name,m.desc+'.');}}}
  if(unlocked.length)(s.newMilestones??=[]).push(...unlocked.map(m=>m.id));
  return unlocked;
}
function netBreakdown(s){
  let lifestyle=(s.lifestyleAssets||[]).reduce((v,x)=>v+x.cost*.5,0),stocks=holdingsValue(s,s.holdings),property=(s.properties||[]).reduce((v,p)=>v+p.value-p.loan-(p.missedCosts||0),0),business=s.businesses.reduce((v,b)=>v+(b.publicId?0:businessValue(b)*(b.owner??1)),0),priv=s.privateHoldings.reduce((v,b)=>v+b.value*b.equity,0),fund=s.fund?s.fund.ownerShare*fundValue(s)+(s.fund.firm?.cash||0):0;
  return [['Cash',s.cash+(s.payroll||0)*.8235],['Savings',s.savings],['Stocks',stocks],['Index fund',indexValue(s)],['Funds, bonds & crypto',assetsValue(s)],['Options',optionsValue(s)],['Business',business],['Private',priv],['Fund',fund],['Property',property+devValue(s)],['Assets',lifestyle],['Debt',-(s.debt+(s.studentDebt||0))]];
}
function rankings(s){return [...s.people.filter(p=>!p.deceased).map(p=>({...p,wealth:npcWorth(s,p)})),{id:'you',name:s.name,age:(s.startAge||18)+Math.floor(s.day/365),wealth:worth(s),reputation:s.reputation}].sort((a,b)=>b.wealth-a.wealth)}
return {...peopleApi,...fundApi,...fund21Api,...fund23Api,...fund24Api,...mk24Api,...re24Api,...stratApi,placeOrder,...contactsApi,book,ledgerTotal,passiveCoverage,monthKey,promoteTitle,creditScore,creditBand,creditSpread,minimumPayment,studentPayment,indexPrice,indexValue,investIndex,sellIndex,runAutomation,askRaise,raiseChance,scenarios,applyScenario,resolveEvent,milestones,netBreakdown,educationRank,educationLevels,checkMilestones,staffPlan,staffPayroll,commitStaffPlan,advance,connectPerson,npcWorth,ventureRisk,ventureFollow,ventureSell,industryMetrics,dealAccess,refreshDeals,lifestylePrices,lifestyleCost,tradeQuote,initProperty,placeTenant,makeVenture,businessModel,analyst,operatingForecast,placeOrder,setupBusiness,capacity,businessDiagnostics,expandBusiness,investCapacity,credit,population,active,expenses,mail,pay,rank,start,rand,tick,trade,worth,holdingsValue,businessValue,fundValue,jobBoard,rankings,log,news,clamp};})();
if(typeof module!=='undefined')module.exports=Engine;
