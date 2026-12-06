(() => {
  const STORE_KEY = 'energia-em-casa.readings.v1';
  const REMOTE_FILE = 'consumo-semanal.json';
  const THEME_KEY = 'energia-em-casa.theme.v1';
  const $ = (id) => document.getElementById(id);
  let readings = loadLocal();
  let msalApp = null;
  let account = null;
  let toastTimer;

  function loadLocal() {
    try { const data = JSON.parse(localStorage.getItem(STORE_KEY) || '[]'); return Array.isArray(data) ? data : []; }
    catch { return []; }
  }
  function saveLocal() { localStorage.setItem(STORE_KEY, JSON.stringify(readings)); }
  function setTheme(theme) {
    const dark = theme === 'dark';
    document.body.classList.toggle('dark', dark);
    $('themeButton').setAttribute('aria-label', dark ? 'Ativar modo claro' : 'Ativar modo escuro');
    $('themeButton').title = dark ? 'Ativar modo claro' : 'Ativar modo escuro';
    $('themeIcon').textContent = dark ? '☀' : '☾';
    $('themeButton').querySelector('.theme-label').textContent = dark ? 'Claro' : 'Escuro';
    document.querySelector('meta[name="theme-color"]').content = dark ? '#151d19' : '#f5f6f2';
    localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
  }
  function dateValue(s) { const [y,m,d] = s.split('-').map(Number); return new Date(y,m-1,d); }
  function dateKey(d) { return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
  function fmtDate(s, options={day:'2-digit',month:'short',year:'numeric'}) { return dateValue(s).toLocaleDateString('pt-BR',options).replace(' de ',' '); }
  function fmtNumber(n, digits=1) { return new Intl.NumberFormat('pt-BR',{minimumFractionDigits:digits,maximumFractionDigits:digits}).format(n); }
  function sorted() { return [...readings].sort((a,b) => a.date.localeCompare(b.date)); }
  function withConsumption() { return sorted().map((r,i,a) => ({...r, consumption:i ? r.value-a[i-1].value : null, days:i ? Math.max(1,Math.round((dateValue(r.date)-dateValue(a[i-1].date))/86400000)) : null})); }
  function selectedRows() {
    const rows=withConsumption(), days=$('periodSelect').value==='all'?Infinity:Number($('periodSelect').value), cutoff=new Date(); cutoff.setDate(cutoff.getDate()-days);
    return rows.filter(r=>days===Infinity||dateValue(r.date)>=cutoff);
  }
  function render() {
    const rows=withConsumption(), visible=selectedRows();
    const total=visible.reduce((sum,r)=>sum+(r.consumption||0),0);
    $('periodConsumption').textContent=visible.length>1?fmtNumber(total):'—';
    $('periodCaption').textContent=visible.length>1?`${visible.length-1} intervalo${visible.length>2?'s':''} entre leituras`:'Registre mais uma leitura para ver o consumo';
    const avg=rows.filter(r=>r.consumption!==null).map(r=>r.consumption*7/r.days);
    $('weeklyAverage').textContent=avg.length?fmtNumber(avg.reduce((a,b)=>a+b,0)/avg.length):'—';
    const latest=rows.at(-1);
    $('lastReading').textContent=latest?fmtDate(latest.date,{day:'2-digit',month:'short'}):'—';
    $('lastReadingNote').textContent=latest?`${fmtNumber(latest.value,2)} kWh no medidor`:'Ainda sem leituras';
    renderTable(rows); renderChart(visible);
  }
  function renderTable(rows) {
    const body=$('readingRows');
    if(!rows.length){body.innerHTML='<tr class="empty-row"><td colspan="5">Nenhuma leitura registrada ainda.</td></tr>';return;}
    body.innerHTML=[...rows].reverse().map((r,i)=>{
      const prior=rows[rows.length-1-i-1];
      const consumption=prior?`<span class="consumption-pill">${fmtNumber(r.value-prior.value)} kWh</span>`:'<span style="color:#a3aca5">— início</span>';
      return `<tr><td>${fmtDate(r.date,{day:'2-digit',month:'short',year:'numeric'})}</td><td class="reading-main">${fmtNumber(r.value,2)} kWh</td><td>${consumption}</td><td>${escapeHtml(r.note||'—')}</td><td><button class="delete-button" data-delete="${r.id}" title="Excluir leitura" aria-label="Excluir leitura">×</button></td></tr>`;
    }).join('');
    body.querySelectorAll('[data-delete]').forEach(btn=>btn.addEventListener('click',()=>removeReading(btn.dataset.delete)));
  }
  function renderChart(rows) {
    const el=$('chart'), points=rows.filter(r=>r.consumption!==null);
    if(!points.length){el.innerHTML='<div class="empty-chart"><span>⌁</span><p>Seu gráfico aparece aqui<br>depois da primeira leitura.</p></div>';$('chartRange').textContent='';return;}
    const data=points.slice(-9), max=Math.max(...data.map(p=>p.consumption),1), w=620,h=210,pad={l:34,r:13,t:20,b:29}, iw=w-pad.l-pad.r,ih=h-pad.t-pad.b;
    const x=i=>pad.l+(data.length===1?iw/2:i*iw/(data.length-1)), y=v=>pad.t+ih-v/max*ih;
    const line=data.map((p,i)=>`${i?'L':'M'} ${x(i)} ${y(p.consumption)}`).join(' '), area=`${line} L ${x(data.length-1)} ${pad.t+ih} L ${x(0)} ${pad.t+ih} Z`;
    const guides=[0,.5,1].map(v=>`<line x1="${pad.l}" y1="${pad.t+ih-v*ih}" x2="${w-pad.r}" y2="${pad.t+ih-v*ih}" stroke="#edf0ec" stroke-dasharray="3 4"/><text x="0" y="${pad.t+ih-v*ih+3}" fill="#a5aea7" font-size="9">${fmtNumber(max*v,0)}</text>`).join('');
    const labels=data.map((p,i)=>`<text x="${x(i)}" y="${h-5}" text-anchor="middle" fill="#98a39b" font-size="9">${fmtDate(p.date,{day:'2-digit',month:'short'})}</text>`).join('');
    const dots=data.map((p,i)=>`<circle cx="${x(i)}" cy="${y(p.consumption)}" r="4" fill="#fff" stroke="#70a94e" stroke-width="2"><title>${fmtNumber(p.consumption)} kWh · ${fmtDate(p.date)}</title></circle>`).join('');
    el.innerHTML=`<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-label="Consumo semanal em kWh">${guides}<path d="${area}" fill="#a8cf7b" opacity=".16"/><path d="${line}" fill="none" stroke="#76a952" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>${dots}${labels}</svg>`;
    $('chartRange').textContent=`${fmtDate(data[0].date,{day:'2-digit',month:'short'})} – ${fmtDate(data.at(-1).date,{day:'2-digit',month:'short'})}`;
  }
  function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function notify(message){const el=$('toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2800);}
  function setStatus(message,connected=false){$('syncStatus').innerHTML=`<i></i> ${message}`;$('syncStatus').classList.toggle('connected',connected);$('footerSync').textContent=connected?'· Sincronizado com o OneDrive.':'· Os dados ficam neste dispositivo.';}
  function removeReading(id){readings=readings.filter(r=>r.id!==id);saveLocal();render();if(account) syncCloud(true).catch(()=>setStatus('Falha na sincronização',false));}
  $('readingDate').value=dateKey(new Date());
  setTheme(localStorage.getItem(THEME_KEY) || 'light');
  $('themeButton').addEventListener('click',()=>setTheme(document.body.classList.contains('dark')?'light':'dark'));
  $('readingForm').addEventListener('submit',async e=>{
    e.preventDefault();const date=$('readingDate').value,value=Number($('readingValue').value),note=$('readingNote').value.trim();
    if(readings.some(r=>r.date===date)){ $('formMessage').textContent='Já existe uma leitura nessa data.';$('formMessage').classList.add('error');return; }
    const previous=sorted().at(-1);if(previous&&value<previous.value){$('formMessage').textContent='A leitura precisa ser maior que a anterior.';$('formMessage').classList.add('error');return;}
    readings.push({id:crypto.randomUUID(),date,value,note});saveLocal();render();e.target.reset();$('readingDate').value=dateKey(new Date());$('formMessage').classList.remove('error');$('formMessage').textContent='Leitura salva.';setTimeout(()=>$('formMessage').textContent='',2500);
    if(account){try{await syncCloud();notify('Leitura salva e sincronizada.');}catch{notify('Salva neste dispositivo; sincronização pendente.');}}
  });
  $('periodSelect').addEventListener('change',render);
  $('exportButton').addEventListener('click',()=>{if(!readings.length){notify('Adicione uma leitura antes de exportar.');return;}const lines=[['Data','Leitura do medidor (kWh)','Consumo desde anterior (kWh)','Observação'],...withConsumption().map(r=>[r.date,r.value,r.consumption===null?'':r.consumption,r.note||''])];const csv='\uFEFF'+lines.map(row=>row.map(v=>`"${String(v).replaceAll('"','""')}"`).join(';')).join('\r\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='consumo-de-energia.csv';a.click();URL.revokeObjectURL(a.href);});

  function graphReady(){return !!(window.APP_CONFIG?.microsoftClientId&&window.msal?.PublicClientApplication);}
  async function initMicrosoft(){
    if(!graphReady())return null;
    msalApp=new msal.PublicClientApplication({auth:{clientId:window.APP_CONFIG.microsoftClientId,authority:'https://login.microsoftonline.com/consumers',redirectUri:location.origin+location.pathname},cache:{cacheLocation:'localStorage'}});
    await msalApp.initialize();const result=await msalApp.handleRedirectPromise();account=result?.account||msalApp.getAllAccounts()[0]||null;
    if(account){msalApp.setActiveAccount(account);await syncCloud();}
    return msalApp;
  }
  async function graphToken(interactive=false){const request={scopes:['Files.ReadWrite.AppFolder'],account};try{return (await msalApp.acquireTokenSilent(request)).accessToken;}catch(e){if(interactive)return (await msalApp.acquireTokenPopup(request)).accessToken;throw e;}}
  async function syncCloud(forceLocal=false){
    if(!account||!msalApp)return;setStatus('Sincronizando…',false);const token=await graphToken(false),url=`https://graph.microsoft.com/v1.0/me/drive/special/approot:/${REMOTE_FILE}:/content`,headers={Authorization:`Bearer ${token}`};
    let remote=[];const get=await fetch(url,{headers});if(get.ok){const data=await get.json();if(Array.isArray(data.readings))remote=data.readings;}else if(get.status!==404)throw Error(`OneDrive ${get.status}`);
    if(!forceLocal){const merged=new Map(remote.map(r=>[r.id,r]));for(const r of readings)merged.set(r.id,r);readings=[...merged.values()].sort((a,b)=>a.date.localeCompare(b.date));saveLocal();}
    const put=await fetch(url,{method:'PUT',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({version:1,updatedAt:new Date().toISOString(),readings})});if(!put.ok)throw Error(`OneDrive ${put.status}`);
    setStatus('Sincronizado com OneDrive',true);render();
  }
  $('accountButton').addEventListener('click',async()=>{
    if(!graphReady()){notify('A sincronização precisa ser configurada. Veja o README.');return;}
    try{if(!msalApp)await initMicrosoft();if(!account){const result=await msalApp.loginPopup({scopes:['Files.ReadWrite.AppFolder']});account=result.account;msalApp.setActiveAccount(account);await syncCloud();}else{await msalApp.logoutPopup({account});account=null;setStatus('Somente neste dispositivo',false);$('accountButton').textContent='Conectar OneDrive';notify('Conta Microsoft desconectada.');return;}$('accountButton').textContent='Desconectar';notify('OneDrive conectado.');}
    catch(e){console.error(e);setStatus('Falha na sincronização',false);notify('Não foi possível conectar ao OneDrive. Confira a configuração e tente novamente.');}
  });
  $('accountButton').textContent=graphReady()?'Conectar OneDrive':'Configurar OneDrive';
  render();
  if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
  if(graphReady())initMicrosoft().then(()=>{if(account)$('accountButton').textContent='Desconectar';}).catch(e=>{console.error(e);setStatus('Falha na sincronização',false);});
})();
