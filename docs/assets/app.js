// Theme
function setThemeIcon(theme){
  const btn = document.getElementById('themeToggle');
  const fixed = document.getElementById('themeToggleFixed');
  if(!btn && !fixed) return;
  const ico = btn.querySelector('.ico');
  if(!ico) return;
  if(fixed){
    const fIco = fixed.querySelector('.ico');
    if(fIco) fIco.textContent = (theme==='dark') ? '🌙' : (theme==='light' ? '☀️' : '🎩');
  }
}
function cycleTheme(current){
  const order = ['light','dark','tricolor'];
  const i = Math.max(0, order.indexOf(current || 'tricolor'));
  return order[(i+1) % order.length];
}
function applyTheme(t){
  const theme = t || 'tricolor';
  document.documentElement.setAttribute('data-theme', theme);
      setThemeIcon(theme);
  try{ localStorage.setItem('mdl_theme', theme); }catch(e){}
}
function initTheme(){
  let saved=null;
  try{ saved = localStorage.getItem('mdl_theme'); }catch(e){}
  const sel = document.getElementById('themeSelect');
  const theme = saved || 'light';
  applyTheme(theme);

  const fixed = document.getElementById('themeToggleFixed');
  if(fixed){
    fixed.addEventListener('click', ()=>{
      const next = cycleTheme(document.documentElement.getAttribute('data-theme'));
      applyTheme(next);
      if(sel) sel.value = next;
    });
  }

  const toggle = document.getElementById('themeToggle');
  if(toggle){
    toggle.addEventListener('click', ()=>{
      const next = cycleTheme(document.documentElement.getAttribute('data-theme'));
      applyTheme(next);
      if(sel) sel.value = next;
    });
  }

  if(sel){
    sel.value = theme;
    sel.addEventListener('change', ()=>applyTheme(sel.value));
  }
}


/* Mestre da Loteria - app unico (site estatico) */
const $ = (s, r=document)=>r.querySelector(s);
const $$ = (s, r=document)=>Array.from(r.querySelectorAll(s));
let toastTimer=null;
function toast(title, msg){
  const t=$('#toast');
  if(!t) return;
  t.classList.add('show');
  $('.t',t).textContent=title||'';
  $('.m',t).textContent=msg||'';
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>t.classList.remove('show'), 2600);
}

function pad2(n){return String(n).padStart(2,'0')}
function uniqSorted(arr){return Array.from(new Set(arr)).sort((a,b)=>a-b)}
function clampInt(v,min,max,def){
  const n=parseInt(v,10);
  if(Number.isNaN(n)) return def;
  return Math.max(min, Math.min(max, n));
}

async function fetchJson(url){
  const u = url + (url.includes('?')?'&':'?') + 'v=' + Date.now();
  const r = await fetch(u, {cache:'no-store'});
  if(!r.ok) throw new Error('Falha ao carregar dados: '+url);
  return await r.json();
}

function normItem(o){
  if(!o) return null;
  const concurso = Number(o.concurso ?? o.numero ?? o.concursoNumero ?? o.id ?? 0);
  const data = String(o.data ?? o.dataApuracao ?? o.dataPorExtenso ?? '');
  const dezenas = (o.dezenas ?? o.listaDezenas ?? o.dezenasSorteadas ?? o.numeros ?? []).map(Number);
  if(!concurso || !Array.isArray(dezenas) || !dezenas.length) return null;
  return {concurso, data, dezenas: dezenas.map(Number)};
}

async function loadHistory(game){
  const base = `./api/${game}`;
  let history=[];
  let latest=null;
  try{ history = await fetchJson(`${base}/history.json`); }catch(_){ history=[]; }
  try{ latest = await fetchJson(`${base}/latest.json`); }catch(_){ latest=null; }
  const normHist=[];
  if(Array.isArray(history)){
    for(const o of history){
      const it = normItem(o);
      if(it) normHist.push(it);
    }
  }
  return {history:normHist, latest:normItem(latest)};
}

function takeLast(arr, n){
  if(n<=0) return [];
  return arr.slice(Math.max(0, arr.length-n));
}

function buildStats(items, minN, maxN){
  const freq = new Map();
  const lastSeen = new Map();
  const totalDraws = items.length;
  for(let i=0;i<items.length;i++){
    const {concurso, dezenas} = items[i];
    for(const d of dezenas){
      freq.set(d, (freq.get(d)||0)+1);
      lastSeen.set(d, concurso);
    }
  }
  const latestConcurso = items.length ? items[items.length-1].concurso : 0;
  const rows=[];
  for(let n=minN;n<=maxN;n++){
    const f = freq.get(n)||0;
    const ls = lastSeen.get(n)||0;
    const delay = ls ? (latestConcurso - ls) : latestConcurso;
    const pct = totalDraws ? (f/totalDraws)*100 : 0;
    rows.push({n, f, pct, last: ls, delay});
  }
  return {rows, latestConcurso, totalDraws};
}

function buildTrend(items, minN, maxN, baseN){
  const base = takeLast(items, baseN);
  const prev = takeLast(items.slice(0, Math.max(0, items.length-baseN)), baseN);
  const freqOf = (arr)=>{
    const m=new Map();
    for(const it of arr){
      for(const d of it.dezenas) m.set(d, (m.get(d)||0)+1);
    }
    return m;
  };
  const b=freqOf(base), p=freqOf(prev);
  const out=new Map();
  for(let n=minN;n<=maxN;n++){
    const bv=b.get(n)||0;
    const pv=p.get(n)||0;
    let s='→';
    if(bv>pv) s='↑';
    else if(bv<pv) s='↓';
    out.set(n, {bv,pv,s});
  }
  return out;
}

function patternRepeated(items){
  const dist = new Map();
  for(let i=1;i<items.length;i++){
    const a=new Set(items[i-1].dezenas);
    const b=new Set(items[i].dezenas);
    let rep=0;
    for(const d of b) if(a.has(d)) rep++;
    dist.set(rep, (dist.get(rep)||0)+1);
  }
  return Array.from(dist.entries()).sort((a,b)=>a[0]-b[0]).map(([rep,count])=>({rep,count}));
}

function patternParity(items){
  const dist=new Map();
  for(const it of items){
    let p=0;
    for(const d of it.dezenas) if(d%2===0) p++;
    const i=it.dezenas.length-p;
    const key=`${p}P-${i}I`;
    dist.set(key,(dist.get(key)||0)+1);
  }
  return Array.from(dist.entries()).sort((a,b)=>b[1]-a[1]).map(([k,c])=>({k,c}));
}

function weightedPick(pool, weights){
  let total=0;
  for(const n of pool) total += (weights.get(n)||1);
  let r=Math.random()*total;
  for(const n of pool){
    r -= (weights.get(n)||1);
    if(r<=0) return n;
  }
  return pool[pool.length-1];
}

function makeWeights(statsRows){
  // peso: combina frequencia e atraso de forma equilibrada
  const maxF=Math.max(...statsRows.map(r=>r.f), 1);
  const maxD=Math.max(...statsRows.map(r=>r.delay), 1);
  const m=new Map();
  for(const r of statsRows){
    const fn=r.f/maxF;
    const dn=r.delay/maxD;
    const w = 1 + (fn*0.65) + (dn*0.35);
    m.set(r.n, w);
  }
  return m;
}

function genOne({minN,maxN,k}, fixedSet, excludedSet, weights, parityPref, tol){
  const fixed=uniqSorted([...fixedSet].filter(n=>!excludedSet.has(n)));
  if(fixed.length>k) return null;
  const pool=[];
  for(let n=minN;n<=maxN;n++){
    if(excludedSet.has(n)) continue;
    if(fixed.includes(n)) continue;
    pool.push(n);
  }
  const picked=[...fixed];
  const targetPairs = (parityPref===''||parityPref==null) ? null : Number(parityPref);
  for(let tries=0; tries<400; tries++){
    // tentativa inteira
    const localPool=pool.slice();
    const localPicked=picked.slice();
    while(localPicked.length<k && localPool.length){
      const n = weightedPick(localPool, weights);
      localPicked.push(n);
      localPool.splice(localPool.indexOf(n),1);
    }
    if(localPicked.length<k) return null;
    const pairs = localPicked.reduce((a,n)=>a+(n%2===0),0);
    if(targetPairs==null) return uniqSorted(localPicked);
    if(Math.abs(pairs - targetPairs) <= tol) return uniqSorted(localPicked);
  }
  // fallback: retorna sem forcar paridade
  return uniqSorted(picked.concat(pool.slice(0, Math.max(0,k-picked.length))));
}

function formatGame(arr){
  return arr.map(pad2).join(' ');
}

function renderTable(el, rows, cols){
  const thead = '<tr>'+cols.map(c=>`<th>${c.label}</th>`).join('')+'</tr>';
  const tbody = rows.map(r=>'<tr>'+cols.map(c=>`<td>${c.f(r)}</td>`).join('')+'</tr>').join('');
  el.innerHTML = `<div class="table-wrap"><table><thead>${thead}</thead><tbody>${tbody}</tbody></table></div>`;
}

function renderGrid(el, minN, maxN, state){
  el.innerHTML='';
  for(let n=minN;n<=maxN;n++){
    const b=document.createElement('div');
    b.className='num';
    b.dataset.n=String(n);
    b.textContent=pad2(n);
    el.appendChild(b);
  }
  const sync=()=>{
    $$('.num',el).forEach(node=>{
      const n=Number(node.dataset.n);
      node.classList.toggle('selected', state.selected.has(n));
      node.classList.toggle('excluded', state.excluded.has(n));
      node.classList.toggle('hot', state.hot.has(n));
      node.classList.toggle('repeated', state.repeated.has(n));
      node.classList.toggle('final', state.final.has(n));
    });
  };
  sync();
  el.addEventListener('click', (ev)=>{
    const node = ev.target.closest('.num');
    if(!node) return;
    const n=Number(node.dataset.n);
    if(state.mode==='exclude'){
      if(state.excluded.has(n)) state.excluded.delete(n);
      else{
        if(state.excluded.size>=5){toast('Limite','Voce pode excluir ate 5 dezenas.');return;}
        state.selected.delete(n);
        state.excluded.add(n);
      }
      state.hot.delete(n); state.repeated.delete(n); state.final.delete(n);
    }else{
      if(state.excluded.has(n)) {toast('Excluida','Remova a exclusao para selecionar esta dezena.');return;}
      if(state.selected.has(n)) state.selected.delete(n);
      else state.selected.add(n);
    }
    sync();
  });
  return {sync};
}

function setActiveView(root, viewId){
  $$('.view', root).forEach(v=>v.classList.toggle('active', v.id===viewId));
  $$('.side-actions button', root).forEach(b=>b.classList.toggle('active', b.dataset.view===viewId));
}

async function initGamePage(game){
  const root=document;
  const cfg = game==='megasena'
    ? {game, title:'Mega-Sena', minN:1, maxN:60, kMin:6, kMax:20, kDef:6, historyBase:200}
    : {game, title:'Lotofacil', minN:1, maxN:25, kMin:15, kMax:20, kDef:15, historyBase:200};

  // sidebar view buttons
  $$('.side-actions button').forEach(btn=>{
    btn.addEventListener('click', ()=>setActiveView(root, btn.dataset.view));
  });
  setActiveView(root, $$('.side-actions button')[0].dataset.view);

  // load data
  const {history, latest} = await loadHistory(game);
  const items = history.length ? history : (latest ? [latest] : []);
  const baseN = clampInt($('#baseN')?.value, 50, 600, cfg.historyBase);
  const baseItems = takeLast(items, baseN);
  const stats = buildStats(baseItems, cfg.minN, cfg.maxN);
  const trend = buildTrend(items, cfg.minN, cfg.maxN, baseN);
  const weights = makeWeights(stats.rows);

  // KPIs
  $('#kpiConcurso').textContent = latest?.concurso ? String(latest.concurso) : '-';
  $('#kpiData').textContent = latest?.data ? String(latest.data) : '-';
  $('#kpiBase').textContent = String(baseN);
  $('#kpiTotal').textContent = String(items.length);

  // Grid / selection state
  const state={selected:new Set(), excluded:new Set(), hot:new Set(), repeated:new Set(), final:new Set(), mode:'select'};
  const gridEl = $('#grid');
  gridEl.classList.add(game==='megasena'?'mega':'lf');
  const grid = renderGrid(gridEl, cfg.minN, cfg.maxN, state);

  // step buttons
  $('#step1')?.addEventListener('click', ()=>{state.mode='exclude'; toast('Etapa 1','Clique para excluir ate 5 dezenas.');});
  $('#step2')?.addEventListener('click', ()=>{
    state.mode='select';
    const hot = stats.rows.slice().sort((a,b)=>b.f-a.f).slice(0,5).map(r=>r.n);
    state.hot = new Set(hot.filter(n=>!state.excluded.has(n)));
    state.final = new Set();
    toast('Etapa 2','Marcamos 5 dezenas quentes (Top frequencia).');
    grid.sync();
  });
  $('#step3')?.addEventListener('click', ()=>{
    state.mode='select';
    const rep = (latest?.dezenas||[]).slice(0,5);
    state.repeated = new Set(rep.filter(n=>!state.excluded.has(n)));
    state.final = new Set();
    toast('Etapa 3','Marcamos dezenas do ultimo concurso.');
    grid.sync();
  });
  $('#step4')?.addEventListener('click', ()=>{
    state.mode='select';
    const k = clampInt($('#k')?.value, cfg.kMin, cfg.kMax, cfg.kDef);
    let picked = uniqSorted([...state.selected, ...state.hot, ...state.repeated].filter(n=>!state.excluded.has(n)));
    picked = picked.slice(0,k);
    const pool=[];
    for(let n=cfg.minN;n<=cfg.maxN;n++){
      if(state.excluded.has(n)) continue;
      if(picked.includes(n)) continue;
      pool.push(n);
    }
    while(picked.length<k && pool.length){
      const idx=Math.floor(Math.random()*pool.length);
      picked.push(pool.splice(idx,1)[0]);
    }
    picked = uniqSorted(picked);
    const pickedSet=new Set(picked);
    state.final = new Set(picked.filter(n=>!state.selected.has(n) && !state.hot.has(n) && !state.repeated.has(n)));
    state.selected = pickedSet;
    toast('Etapa 4','Selecao completada. Agora gere os jogos.');
    grid.sync();
  });
  $('#clearSel')?.addEventListener('click', ()=>{
    state.selected.clear(); state.excluded.clear(); state.hot.clear(); state.repeated.clear(); state.final.clear();
    state.mode='select'; grid.sync();
  });

  // Generator
  const out = $('#gamesOut');
  const btnGen = $('#generate');
  btnGen?.addEventListener('click', ()=>{
    const numGames = clampInt($('#numGames')?.value, 1, 50, 10);
    const k = clampInt($('#k')?.value, cfg.kMin, cfg.kMax, cfg.kDef);
    const parityPref = $('#parityPref')?.value || '';
    const tol = clampInt($('#parityTol')?.value, 0, 8, 1);
    // normalize selection if too big
    const sel = uniqSorted([...state.selected].filter(n=>!state.excluded.has(n)));
    if(sel.length>k){
      state.selected = new Set(sel.slice(0,k));
      toast('Selecao ajustada', `Voce marcou ${sel.length}. Mantivemos ${k}.`);
      grid.sync();
    }
    const games=[];
    const seen=new Set();
    for(let i=0;i<numGames;i++){
      const g=genOne({minN:cfg.minN,maxN:cfg.maxN,k}, state.selected, state.excluded, weights, parityPref, tol);
      if(!g) continue;
      const key=g.join(',');
      if(seen.has(key)) {i--; continue;}
      seen.add(key);
      games.push(g);
    }
    if(!games.length){out.innerHTML='<div class="notice">Nao foi possivel gerar com as restricoes atuais. Reduza exclusoes / ajuste paridade.</div>';return;}
    out.innerHTML = '<div class="card pad">'+games.map((g,i)=>`<div style="margin:6px 0"><b>Jogo ${i+1}:</b> <span style="font-family:var(--mono)">${formatGame(g)}</span></div>`).join('')+'</div>';
  });

  // Stats tables
  const rows = stats.rows.slice();
  const hotTop = rows.slice().sort((a,b)=>b.f-a.f).slice(0,10);
  const coldTop = rows.slice().sort((a,b)=>a.f-b.f).slice(0,10);
  const atrasoTop = rows.slice().sort((a,b)=>b.delay-a.delay).slice(0,10);

  const repDist = patternRepeated(baseItems);
  const parDist = patternParity(baseItems);

  $('#hotList').textContent = hotTop.map(r=>pad2(r.n)).join(' ');
  $('#coldList').textContent = coldTop.map(r=>pad2(r.n)).join(' ');
  $('#delayList').textContent = atrasoTop.map(r=>pad2(r.n)).join(' ');

  // full frequency table (sortable via selects)
  const sortSel = $('#sortBy');
  function renderFreq(){
    const key = sortSel?.value || 'freq';
    const data = rows.slice();
    if(key==='freq') data.sort((a,b)=>b.f-a.f);
    else if(key==='delay') data.sort((a,b)=>b.delay-a.delay);
    else if(key==='n') data.sort((a,b)=>a.n-b.n);
    else if(key==='trend') data.sort((a,b)=>{
      const ta=trend.get(a.n).bv - trend.get(a.n).pv;
      const tb=trend.get(b.n).bv - trend.get(b.n).pv;
      return tb-ta;
    });

    const cols=[
      {label:'Dezena', f:r=>pad2(r.n)},
      {label:'Frequencia', f:r=>r.f},
      {label:'% Base', f:r=>r.pct.toFixed(1)+'%'},
      {label:'Ultimo Concurso', f:r=>r.last||'-'},
      {label:'Atraso', f:r=>r.delay},
      {label:'Tendencia', f:r=>{const t=trend.get(r.n); return `${t.s} (${t.bv} vs ${t.pv})`;}},
    ];
    renderTable($('#freqTable'), data, cols);
  }
  sortSel?.addEventListener('change', renderFreq);
  renderFreq();

  // repetidas table
  renderTable($('#repTable'), repDist, [
    {label:'Qtd Repetidas', f:r=>r.rep},
    {label:'Ocorrencias', f:r=>r.count},
  ]);
  // parity table (top 12)
  renderTable($('#parTable'), parDist.slice(0,12), [
    {label:'Padrao', f:r=>r.k},
    {label:'Ocorrencias', f:r=>r.c},
  ]);

  // Historico (latest + table)
  const latestBox = $('#latestBox');
  if(latest){
    latestBox.innerHTML = `<div class="card pad"><div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap">
      <div><div style="color:var(--muted);font-size:12px">Concurso</div><div style="font-family:var(--mono);font-size:20px"><b>${latest.concurso}</b></div></div>
      <div><div style="color:var(--muted);font-size:12px">Data</div><div style="font-family:var(--mono);font-size:20px"><b>${latest.data||'-'}</b></div></div>
      <div style="flex:1;min-width:260px"><div style="color:var(--muted);font-size:12px">Dezenas</div><div style="font-family:var(--mono);font-size:18px"><b>${latest.dezenas.map(pad2).join(' ')}</b></div></div>
    </div></div>`;
  }else{
    latestBox.innerHTML = `<div class="notice">Ainda sem dados. Aguarde o GitHub Actions popular /docs/api.</div>`;
  }

  const q = $('#concursoQuery');
  function renderHist(){
    const val = (q?.value||'').trim();
    let list = items.slice().reverse();
    if(val){
      const n = Number(val);
      if(n) list = list.filter(it=>it.concurso===n);
    }
    list = list.slice(0,200);
    renderTable($('#histTable'), list, [
      {label:'Concurso', f:r=>r.concurso},
      {label:'Data', f:r=>r.data||'-'},
      {label:'Dezenas', f:r=>r.dezenas.map(pad2).join(' ')},
    ]);
  }
  q?.addEventListener('input', renderHist);
  renderHist();
}

function initNavActive(){
  const p=(location.pathname.split('/').pop()||'index.html').toLowerCase();
  $$('.nav a').forEach(a=>a.classList.toggle('active', (a.getAttribute('href')||'').toLowerCase().endsWith(p)));
}

async function boot(){
  try{ initTheme(); }catch(e){ console.error(e); }

  initNavActive();
  const page = document.body.dataset.page;
  if(page==='megasena' || page==='lotofacil'){
    try{ await initGamePage(page); }
    catch(e){
      console.error(e);
      toast('Erro', e.message || 'Falha ao carregar.');
    }
  }
}

document.addEventListener('DOMContentLoaded', boot);


// Example-style hook: stats base selector
function carregarEstatisticas(base){
  const baseN = document.getElementById('baseN');
  if(baseN){
    baseN.value = String(base);
    baseN.dispatchEvent(new Event('change'));
  }
}

// Fallback: delegação de clique para alternar tema (caso algum botão seja renderizado depois)
document.addEventListener('click', (e)=>{
  const el = e.target.closest && e.target.closest('#themeToggleFixed, #themeToggle');
  if(!el) return;
  const sel = document.getElementById('themeSelect');
  const next = cycleTheme(document.documentElement.getAttribute('data-theme'));
  applyTheme(next);
  if(sel) sel.value = next;
});
