(() => {
  const STORE_KEY = 'agua-em-casa.readings.v1';
  const FILE_DB = 'agua-em-casa.files.v1';
  const THEME_KEY = 'agua-em-casa.theme.v1';
  const $ = (id) => document.getElementById(id);
  let readings = loadLocal();
  let fileHandle = null;
  let toastTimer;
  let chartRows = [];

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
  function latestDailyAverage(rows) { const last=rows.at(-1); return last?.consumption===null||!last?null:last.consumption/last.days; }
  function selectedRows() {
    const rows=withConsumption(),days=$('periodSelect').value==='all'?Infinity:Number($('periodSelect').value);
    if(days===Infinity)return rows;
    const cutoffDate=dateValue(dateKey(new Date()));cutoffDate.setDate(cutoffDate.getDate()-days);const cutoff=dateKey(cutoffDate),today=dateKey(new Date());
    return rows.filter(r=>r.date>=cutoff&&r.date<=today).map((r,i)=>i===0?{...r,consumption:null,days:null}:r);
  }
  function periodSummary(rows) {
    const selection=$('periodSelect').value,visible=selectedRows();
    if(selection==='30'){
      const today=dateKey(new Date()),startDate=dateValue(today);startDate.setDate(startDate.getDate()-30);const start=dateKey(startDate);
      const startReading=rows.find(r=>r.date===start),endReading=rows.find(r=>r.date===today);
      if(startReading&&endReading)return{visible,value:endReading.value-startReading.value,caption:`Medido pelas leituras de ${fmtDate(start)} a ${fmtDate(today)}`};
      const daily=latestDailyAverage(rows);
      if(daily!==null)return{visible,value:daily*30,caption:`Projeção para 30 dias · média recente de ${fmtNumber(daily*1000,0)} L/dia`};
      return{visible,value:null,caption:rows.length<2?'Registre duas leituras para projetar o consumo':'Não há média diária disponível para projetar'};
    }
    const intervals=visible.filter(r=>r.consumption!==null),value=intervals.reduce((sum,r)=>sum+r.consumption,0);
    return{visible,value:intervals.length?value:null,caption:intervals.length?`${intervals.length} intervalo${intervals.length>1?'s':''} medido${intervals.length>1?'s':''}`:'Registre mais leituras para ver o consumo'};
  }
  function render() {
    const rows=withConsumption(),summary=periodSummary(rows);
    $('periodConsumption').textContent=summary.value===null?'—':fmtNumber(summary.value);
    $('periodCaption').textContent=summary.caption;
    const avg=rows.filter(r=>r.consumption!==null).map(r=>r.consumption*7/r.days);
    $('weeklyAverage').textContent=avg.length?fmtNumber(avg.reduce((a,b)=>a+b,0)/avg.length):'—';
    const daily=latestDailyAverage(rows),previous=rows.at(-2),latest=rows.at(-1);
    $('dailyAverage').textContent=daily===null?'—':fmtNumber(daily*1000,0);
    $('dailyAverageCaption').textContent=daily===null?'Registre duas leituras para calcular':`Último intervalo · ${fmtDate(previous.date,{day:'2-digit',month:'short'})} a ${fmtDate(latest.date,{day:'2-digit',month:'short'})} (${latest.days} dias)`;
    $('lastReading').textContent=latest?fmtDate(latest.date,{day:'2-digit',month:'short'}):'—';
    $('lastReadingNote').textContent=latest?`${fmtNumber(latest.value,3)} m³ no hidrômetro`:'Ainda sem leituras';
    renderTable(rows); renderChart(summary.visible);
  }
  function renderTable(rows) {
    const body=$('readingRows');
    if(!rows.length){body.innerHTML='<tr class="empty-row"><td colspan="5">Nenhuma leitura registrada ainda.</td></tr>';return;}
    body.innerHTML=[...rows].reverse().map((r,i)=>{
      const prior=rows[rows.length-1-i-1];
      const consumption=prior?`<span class="consumption-pill">${fmtNumber(r.value-prior.value,3)} m³</span>`:'<span style="color:#a3aca5">— início</span>';
      return `<tr><td>${fmtDate(r.date,{day:'2-digit',month:'short',year:'numeric'})}</td><td class="reading-main">${fmtNumber(r.value,3)} m³</td><td>${consumption}</td><td>${escapeHtml(r.note||'—')}</td><td><button class="delete-button" data-delete="${r.id}" title="Excluir leitura" aria-label="Excluir leitura">×</button></td></tr>`;
    }).join('');
    body.querySelectorAll('[data-delete]').forEach(btn=>btn.addEventListener('click',()=>removeReading(btn.dataset.delete)));
  }
  function renderChart(rows) {
    const el=$('chart');chartRows=rows;const points=rows.filter(r=>r.consumption!==null);
    if(!points.length){el.innerHTML='<div class="empty-chart"><span>⌁</span><p>Seu gráfico aparece aqui<br>depois da primeira leitura.</p></div>';$('chartRange').textContent='';return;}
    const data=points.slice(-9), max=Math.max(...data.map(p=>p.consumption),0.1), w=Math.max(el.clientWidth,280),h=Math.max(el.clientHeight,180),pad={l:38,r:13,t:20,b:29}, iw=w-pad.l-pad.r,ih=h-pad.t-pad.b;
    const x=i=>pad.l+(data.length===1?iw/2:i*iw/(data.length-1)), y=v=>pad.t+ih-v/max*ih;
    const line=data.map((p,i)=>`${i?'L':'M'} ${x(i)} ${y(p.consumption)}`).join(' '), area=`${line} L ${x(data.length-1)} ${pad.t+ih} L ${x(0)} ${pad.t+ih} Z`;
    const guides=[0,.5,1].map(v=>`<line x1="${pad.l}" y1="${pad.t+ih-v*ih}" x2="${w-pad.r}" y2="${pad.t+ih-v*ih}" stroke="#edf0ec" stroke-dasharray="3 4"/><text x="0" y="${pad.t+ih-v*ih+3}" fill="#a5aea7" font-size="9">${fmtNumber(max*v,1)}</text>`).join('');
    const labels=data.map((p,i)=>`<text x="${x(i)}" y="${h-5}" text-anchor="middle" fill="#98a39b" font-size="9">${fmtDate(p.date,{day:'2-digit',month:'short'})}</text>`).join('');
    const dots=data.map((p,i)=>`<circle cx="${x(i)}" cy="${y(p.consumption)}" r="4" fill="#fff" stroke="#3280a9" stroke-width="2"><title>${fmtNumber(p.consumption,3)} m³ · ${fmtDate(p.date)}</title></circle>`).join('');
    el.innerHTML=`<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-label="Consumo semanal de água em m³">${guides}<path d="${area}" fill="#7bb8d8" opacity=".18"/><path d="${line}" fill="none" stroke="#3280a9" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>${dots}${labels}</svg>`;
    $('chartRange').textContent=`${fmtDate(data[0].date,{day:'2-digit',month:'short'})} – ${fmtDate(data.at(-1).date,{day:'2-digit',month:'short'})}`;
  }
  function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function notify(message){const el=$('toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2800);}
  function setStatus(message,connected=false){$('syncStatus').innerHTML=`<i></i> ${escapeHtml(message)}`;$('syncStatus').classList.toggle('connected',connected);$('footerSync').textContent=connected?'· Arquivo atualizado; o OneDrive sincroniza pela pasta escolhida.':'· Os dados ficam neste dispositivo.';}
  function csvCell(value){return `"${String(value??'').replaceAll('"','""')}"`;}
  function readingsCsv(){return '\uFEFF'+[['Data','Leitura do hidrômetro (m³)','Observação'],...sorted().map(r=>[r.date,r.value,r.note||''])].map(row=>row.map(csvCell).join(';')).join('\r\n')+'\r\n';}
  function parseCsv(text){
    const input=text.replace(/^\uFEFF/,'');const rows=[];let row=[],field='',quoted=false;
    for(let i=0;i<input.length;i++){const c=input[i];if(quoted){if(c==='"'&&input[i+1]==='"'){field+='"';i++;}else if(c==='"')quoted=false;else field+=c;}else if(c==='"')quoted=true;else if(c===';'){row.push(field);field='';}else if(c==='\n'||c==='\r'){if(c==='\r'&&input[i+1]==='\n')i++;row.push(field);if(row.some(v=>v!==''))rows.push(row);row=[];field='';}else field+=c;}
    if(quoted)throw Error('O CSV tem aspas sem fechamento.');if(field!==''||row.length){row.push(field);if(row.some(v=>v!==''))rows.push(row);}
    if(!rows.length||rows[0][0]?.trim().toLocaleLowerCase('pt-BR')!=='data')throw Error('O arquivo não parece ser um CSV de leituras de água.');
    const noteIndex=rows[0].findIndex(h=>h.trim().toLocaleLowerCase('pt-BR')==='observação');
    return rows.slice(1).map((r,i)=>{const date=(r[0]||'').trim(),value=Number((r[1]||'').trim().replace(',','.')),note=noteIndex>=0?(r[noteIndex]||''):r.slice(2).join(';');if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(value)||value<0)throw Error(`Confira a data e a leitura da linha ${i+2}.`);return{id:date,date,value,note};}).sort((a,b)=>a.date.localeCompare(b.date));
  }
  async function writeDataFile(){if(!fileHandle)return false;const permission=await fileHandle.queryPermission({mode:'readwrite'});if(permission!=='granted')throw Error('Autorize novamente o acesso ao arquivo com “Abrir arquivo”.');const writable=await fileHandle.createWritable();await writable.write(readingsCsv());await writable.close();return true;}
  async function persistChanges(){saveLocal();render();if(!fileHandle)return false;try{await writeDataFile();setStatus(fileHandle.name,true);return true;}catch(error){setStatus('Arquivo não atualizado',false);notify(error.message||'Não foi possível gravar no arquivo.');return false;}}
  function removeReading(id){readings=readings.filter(r=>r.id!==id);persistChanges();}
  function downloadCsv(){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([readingsCsv()],{type:'text/csv;charset=utf-8'}));a.href=url;a.download='consumo-de-agua.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  function openFileFallback(){const input=document.createElement('input');input.type='file';input.accept='.csv,text/csv';input.addEventListener('change',async()=>{const file=input.files?.[0];if(!file)return;try{readings=parseCsv(await file.text());saveLocal();fileHandle=null;await clearSavedHandle();render();setStatus(`${file.name} (somente leitura)`,false);notify('Arquivo importado. Exporte o CSV para salvar alterações.');}catch(error){notify(error.message||'Não foi possível abrir o arquivo.');}});input.click();}
  function downloadFallback(){downloadCsv();notify('CSV baixado. Escolha a pasta do OneDrive para salvá-lo.');}
  async function saveHandle(handle){const db=await openFileDb();return new Promise((resolve,reject)=>{const tx=db.transaction('handles','readwrite');tx.objectStore('handles').put(handle,'data');tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});}
  async function clearSavedHandle(){const db=await openFileDb();return new Promise((resolve,reject)=>{const tx=db.transaction('handles','readwrite');tx.objectStore('handles').delete('data');tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});}
  function openFileDb(){return new Promise((resolve,reject)=>{const request=indexedDB.open(FILE_DB,1);request.onupgradeneeded=()=>request.result.createObjectStore('handles');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});}
  async function restoreFileHandle(){try{const db=await openFileDb(),handle=await new Promise((resolve,reject)=>{const tx=db.transaction('handles','readonly'),request=tx.objectStore('handles').get('data');request.onsuccess=()=>resolve(request.result||null);request.onerror=()=>reject(request.error);});if(!handle)return;fileHandle=handle;if(await handle.queryPermission({mode:'readwrite'})==='granted'){readings=parseCsv(await(await handle.getFile()).text());saveLocal();render();setStatus(handle.name,true);}else setStatus(`Arquivo salvo: ${handle.name} · clique em Abrir arquivo`,false);}catch(error){console.warn('Não foi possível restaurar o arquivo escolhido.',error);fileHandle=null;}}
  async function chooseFile(open){
    if(!window.showOpenFilePicker||!window.showSaveFilePicker){open?openFileFallback():downloadFallback();return;}
    try{
      if(open){const [handle]=await window.showOpenFilePicker({multiple:false,types:[{description:'CSV de consumo de água',accept:{'text/csv':['.csv']}}]});if(await handle.requestPermission({mode:'readwrite'})!=='granted')throw Error('Permissão de gravação não concedida.');const imported=parseCsv(await(await handle.getFile()).text());readings=imported;fileHandle=handle;saveLocal();await saveHandle(handle);render();setStatus(handle.name,true);notify('Arquivo aberto. Novas leituras serão salvas nele.');}
      else{const handle=await window.showSaveFilePicker({suggestedName:'consumo-de-agua.csv',types:[{description:'CSV de consumo de água',accept:{'text/csv':['.csv']}}]});if(await handle.requestPermission({mode:'readwrite'})!=='granted')throw Error('Permissão de gravação não concedida.');fileHandle=handle;await saveHandle(handle);await writeDataFile();setStatus(handle.name,true);notify('Arquivo criado. O OneDrive sincronizará pela pasta escolhida.');}
    }catch(error){if(error.name!=='AbortError'){console.error(error);notify(error.message||'Não foi possível acessar o arquivo.');}}
  }
  $('readingDate').value=dateKey(new Date());
  setTheme(localStorage.getItem(THEME_KEY) || 'light');
  $('themeButton').addEventListener('click',()=>setTheme(document.body.classList.contains('dark')?'light':'dark'));
  $('openReadingDialog').addEventListener('click',()=>{ $('readingDate').value=dateKey(new Date());$('formMessage').textContent='';$('formMessage').classList.remove('error');$('readingDialog').showModal(); });
  $('closeReadingDialog').addEventListener('click',()=>$('readingDialog').close());
  $('readingDialog').addEventListener('click',e=>{if(e.target===$('readingDialog'))$('readingDialog').close();});
  $('readingForm').addEventListener('submit',async e=>{
    e.preventDefault();const date=$('readingDate').value,value=Number($('readingValue').value),note=$('readingNote').value.trim();
    if(readings.some(r=>r.date===date)){ $('formMessage').textContent='Já existe uma leitura nessa data.';$('formMessage').classList.add('error');return; }
    const previous=sorted().at(-1);if(previous&&value<previous.value){$('formMessage').textContent='A leitura precisa ser maior que a anterior.';$('formMessage').classList.add('error');return;}
    readings.push({id:date,date,value,note});const savedToFile=await persistChanges();e.target.reset();$('readingDialog').close();$('readingDate').value=dateKey(new Date());$('formMessage').classList.remove('error');$('formMessage').textContent='Leitura salva.';setTimeout(()=>$('formMessage').textContent='',2500);
    notify(savedToFile?'Leitura salva no arquivo.':fileHandle?'Leitura salva neste dispositivo; confira o acesso ao arquivo.':'Leitura salva neste dispositivo.');
  });
  $('periodSelect').addEventListener('change',render);
  $('exportButton').addEventListener('click',()=>{if(!readings.length){notify('Adicione uma leitura antes de exportar.');return;}downloadCsv();});
  $('openDataButton').addEventListener('click',()=>chooseFile(true));
  $('createDataButton').addEventListener('click',()=>chooseFile(false));
  render();
  if('ResizeObserver'in window){let chartWidth=0;new ResizeObserver(entries=>{const width=Math.round(entries[0].contentRect.width);if(width!==chartWidth){chartWidth=width;renderChart(chartRows);}}).observe($('chart'));}
  if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
  restoreFileHandle();
})();
