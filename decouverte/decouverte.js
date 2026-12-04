const API='api.php';
const $=(s,r=document)=>r.querySelector(s);
const localHosts=new Set(['localhost','127.0.0.1','::1']);
const localMode=localHosts.has(location.hostname.toLowerCase().replace(/^\[|\]$/g,''));
const stateKey='aurora-discovery-state-v1';
const codeKey='cca-code';
const forbidden=['vie','extraterrestre','alien','organisme','créature'];
let accessCode=sessionStorage.getItem(codeKey)||sessionStorage.getItem('nova-access')||'';
let faqItems=[];
let faqSignature='';
let pendingAdminOpen=false;

function localState(){
  try{const saved=localStorage.getItem(stateKey);if(saved){const data=JSON.parse(saved);if(Array.isArray(data.faq)&&Array.isArray(data.updates)&&Array.isArray(data.drafts)){data.faq.forEach(item=>{if(typeof item.answer==='string')item.answer=item.answer.replaceAll('47 secondes','4,7 secondes');});return data;}}}catch{}
  const initial={faq:[
    {id:1,question:'Quelle est la hauteur de la structure ?',answer:'La structure observée par Laurent et Wong atteint une hauteur de 3,2 mètres.',sort_order:10},
    {id:2,question:'Comment varie sa lumière ?',answer:'Les relevés montrent une variation lumineuse qui se répète selon un cycle de 4,7 secondes.',sort_order:20},
    {id:3,question:'D’où venait le signal détecté ?',answer:'Le signal détecté précédemment provient de la zone de la structure. Les analyses se poursuivent pour en caractériser l’origine.',sort_order:30},
    {id:4,question:'Qu’a détecté l’équipe ?',answer:'Les instruments ont relevé un champ électromagnétique faible. La mesure est confirmée et fait l’objet d’analyses complémentaires.',sort_order:40}
  ],updates:[],drafts:[],nextId:5};localStorage.setItem(stateKey,JSON.stringify(initial));return initial;
}
function localSave(data){localStorage.setItem(stateKey,JSON.stringify(data));}
function localForbidden(text){return forbidden.filter(word=>new RegExp(`(?<![\\p{L}\\p{N}])${word}(?![\\p{L}\\p{N}])`,'iu').test(text));}

async function post(action,fields={}){
  if(localMode){
    if(action==='verifier'){if(accessCode!=='local')throw new Error('Code d’accès incorrect.');return{ok:true,recommended:['phénomène naturel inexpliqué','structure d’origine inconnue','découverte scientifique majeure','anomalie géologique active']};}
    if(accessCode!=='local')throw new Error('Code d’accès incorrect.');const data=localState();
    if(action==='drafts')return{drafts:data.drafts};
    if(action==='updates_reset'){
      data.updates=[];
      data.drafts=[];
      localSave(data);
      return{ok:true};
    }
    if(action==='faq_save'){const terms=localForbidden(`${fields.question}\n${fields.answer}`);if(terms.length)throw Object.assign(new Error('Enregistrement bloqué : retire les termes interdits.'),{terms});const id=Number(fields.id);if(id){const item=data.faq.find(x=>x.id===id);if(!item)throw new Error('FAQ introuvable.');Object.assign(item,{question:fields.question,answer:fields.answer,sort_order:Number(fields.sort_order)});}else data.faq.push({id:data.nextId++,question:fields.question,answer:fields.answer,sort_order:Number(fields.sort_order)});localSave(data);return{ok:true};}
    if(action==='faq_delete'){data.faq=data.faq.filter(x=>x.id!==Number(fields.id));localSave(data);return{ok:true};}
    if(action==='save'||action==='publish'){
      const draftId=Number(fields.draft_id)||0;
      const existing=draftId?data.drafts.find(item=>item.id===draftId):null;
      if(draftId&&!existing)throw new Error('Brouillon introuvable.');
      const item=existing||{id:data.nextId++,created_at:new Date().toISOString()};
      const newImages=[];
      for(const image of (Array.isArray(fields.images)?fields.images:[])){
        if(typeof image==='string'){
          newImages.push(image);
        }else{
          if(image.size>450*1024)throw new Error('En mode aperçu, chaque image doit rester sous 450 Ko après compression.');
          newImages.push(await readImage(image));
        }
      }
      const science=JSON.parse(fields.metrics||'{}');
      const selectedDate=fields.published_at?new Date(fields.published_at):new Date();
      if(Number.isNaN(selectedDate.getTime()))throw new Error('Choisis une date et une heure valides.');
      Object.assign(item,{title:fields.title,body:fields.body,category:fields.category,metrics:science,published_at:selectedDate.toISOString()});
      item.images=[...(item.images||[]),...newImages];
      if(item.images.length>5)throw new Error('Une actualité peut contenir au maximum 5 images.');
      if(action==='publish'){
        const terms=localForbidden(`${item.title}\n${item.body}`);
        if(terms.length)throw Object.assign(new Error('Publication bloquée : retire les termes interdits.'),{terms});
        data.drafts=data.drafts.filter(draft=>draft.id!==item.id);
        data.updates.unshift(item);
      }else if(!existing){
        data.drafts.unshift(item);
      }
      localSave(data);
      return{ok:true};
    }
    if(action==='publish_draft'){const draft=data.drafts.find(x=>x.id===Number(fields.id));if(!draft)throw new Error('Brouillon introuvable.');const terms=localForbidden(`${draft.title}\n${draft.body}`);if(terms.length)throw Object.assign(new Error('Publication bloquée : corrige le brouillon.'),{terms});draft.published_at=draft.published_at||new Date().toISOString();data.updates.unshift(draft);data.drafts=data.drafts.filter(x=>x.id!==draft.id);localSave(data);return{ok:true};}
    throw new Error('Action locale inconnue.');
  }
  const files=Array.isArray(fields.images)&&fields.images.some(file=>file instanceof File);
  let body;
  if(files){
    body=new FormData();
    body.append('action',action);
    body.append('code',accessCode);
    Object.entries(fields).forEach(([key,value])=>{
      if(key==='images')value.forEach(file=>{if(file instanceof File)body.append('images[]',file);});
      else body.append(key,String(value??''));
    });
  }else{
    const formFields={...fields};
    if(Array.isArray(formFields.images))formFields.images=JSON.stringify(formFields.images);
    body=new URLSearchParams({action,code:accessCode,...formFields});
  }
  const response=await fetch(API,{method:'POST',body});
  const data=await readJsonResponse(response);
  if(!response.ok)throw Object.assign(new Error(data.error||'Erreur serveur.'),{terms:data.terms});
  return data;
}
async function readJsonResponse(response){
  const text=await response.text();
  if(!text.trim())throw new Error(`Le serveur a renvoyé une réponse vide (HTTP ${response.status}).`);
  try{
    return JSON.parse(text);
  }catch{
    throw new Error(`Le serveur a renvoyé une réponse invalide (HTTP ${response.status}).`);
  }
}
function renderFaq(items){
  items=items||[];const signature=JSON.stringify(items);if(signature===faqSignature)return;faqSignature=signature;faqItems=items;
  const left=$('#faq-left'),right=$('#faq-right');left.replaceChildren();right.replaceChildren();
  faqItems.forEach((item,index)=>{
    const card=document.createElement('article');card.className='question-card';
    const button=document.createElement('button');button.type='button';button.className='question-toggle';button.setAttribute('aria-expanded','false');
    const label=document.createElement('span');label.className='mono';label.textContent=`QUESTION ${String(index+1).padStart(2,'0')}`;
    const question=document.createElement('strong');question.textContent=item.question;
    const icon=document.createElement('i');icon.textContent='+';button.append(label,question,icon);
    const answer=document.createElement('div');answer.className='faq-answer';answer.hidden=true;const text=document.createElement('p');text.textContent=item.answer;answer.append(text);
    button.addEventListener('click',()=>{const open=button.getAttribute('aria-expanded')==='true';button.setAttribute('aria-expanded',String(!open));icon.textContent=open?'+':'−';answer.hidden=open;});
    card.style.order=String(index+1);card.append(button,answer);(index%2===0?left:right).append(card);
  });
  if(!faqItems.length){const p=document.createElement('p');p.className='mono faq-hint';p.textContent='FAQ EN COURS DE PRÉPARATION';left.append(p);}
  renderFaqAdmin();
}
function renderFaqAdmin(){
  const root=$('#faq-admin-list');if(!root)return;root.replaceChildren();
  faqItems.forEach(item=>{
    const row=document.createElement('div');row.className='draft-item';const title=document.createElement('p');title.textContent=`${item.sort_order} · ${item.question}`;
    const actions=document.createElement('div');actions.className='faq-actions';
    const edit=document.createElement('button');edit.type='button';edit.textContent='Modifier';edit.addEventListener('click',()=>{const f=$('#faq-form');f.elements.id.value=item.id;f.elements.question.value=item.question;f.elements.answer.value=item.answer;f.elements.sort_order.value=item.sort_order;$('#faq-cancel').hidden=false;f.scrollIntoView({behavior:'smooth',block:'center'});});
    const remove=document.createElement('button');remove.type='button';remove.textContent='Supprimer';remove.addEventListener('click',async()=>{if(!confirm('Supprimer cette question ?'))return;try{const result=await post('faq_delete',{id:item.id});faqSignature='';renderFaq(faqItems.filter(faq=>Number(faq.id)!==Number(result.deleted_id)));faqMessage('FAQ supprimée.');}catch(e){faqMessage(e.message,true);}});
    actions.append(edit,remove);row.append(title,actions);root.append(row);
  });
}
function addMetricRow(metric={}){
  const root=$('#metric-rows');
  const row=document.createElement('div');
  row.className='metric-input-row';

  const category=document.createElement('input');
  category.type='text';
  category.name='metric-category';
  category.placeholder='Catégorie, ex. Distance';
  category.setAttribute('list','metric-category-suggestions');
  category.value=metric.category||'';
  category.setAttribute('aria-label','Catégorie de la donnée');

  const value=document.createElement('input');
  value.type='text';
  value.name='metric-value';
  value.placeholder='Valeur, ex. 3,2';
  value.maxLength=80;
  value.value=metric.value||'';
  value.setAttribute('aria-label','Valeur de la donnée');

  const unit=document.createElement('input');
  unit.type='text';
  unit.name='metric-unit';
  unit.placeholder='Unité, ex. km';
  unit.maxLength=20;
  unit.value=metric.unit||'';
  unit.setAttribute('aria-label','Unité de la donnée');

  const remove=document.createElement('button');
  remove.type='button';
  remove.className='metric-remove-button';
  remove.textContent='Retirer';
  remove.addEventListener('click',()=>row.remove());

  row.append(category,value,unit,remove);
  root.append(row);
}

function collectMetrics(){
  return [...document.querySelectorAll('.metric-input-row')]
    .map(row=>({
      category:row.querySelector('[name="metric-category"]').value.trim(),
      value:row.querySelector('[name="metric-value"]').value.trim(),
      unit:row.querySelector('[name="metric-unit"]').value.trim()
    }))
    .filter(metric=>metric.category||metric.value||metric.unit);
}

function addEvolutionPoint(point={}){
  const row=document.createElement('div');
  row.className='evolution-point-row';
  row.innerHTML='<input type="text" name="point-label" maxlength="40" placeholder="Date ou étape"><input type="number" name="point-value" step="any" placeholder="Valeur"><button type="button" class="metric-remove-button">Retirer</button>';
  row.querySelector('[name="point-label"]').value=point.label||'';
  row.querySelector('[name="point-value"]').value=point.value??'';
  row.querySelector('button').addEventListener('click',()=>row.remove());
  $('#evolution-points').append(row);
}

function addChartEditor(chart={}){
  const card=document.createElement('section');
  card.className='chart-editor-card';
  const heading=document.createElement('div');
  heading.className='chart-editor-card-heading';
  const title=document.createElement('input');
  title.type='text';
  title.name='chart-title';
  title.maxLength=80;
  title.placeholder='Titre du graphique';
  title.value=chart.title||'';
  const type=document.createElement('select');
  type.name='chart-type';
  [['bar','Barres'],['pie','Camembert'],['doughnut','Anneau'],['line','Courbe']].forEach(([value,label])=>{
    const option=document.createElement('option');
    option.value=value;
    option.textContent=label;
    type.append(option);
  });
  type.value=chart.type||'bar';
  const removeChart=document.createElement('button');
  removeChart.type='button';
  removeChart.className='metric-remove-button';
  removeChart.textContent='Supprimer le graphique';
  removeChart.addEventListener('click',()=>card.remove());
  heading.append(title,type,removeChart);

  const points=document.createElement('div');
  points.className='chart-data-points';
  (chart.points?.length?chart.points:[{}]).forEach(point=>addChartPoint(points,point));

  const addPoint=document.createElement('button');
  addPoint.type='button';
  addPoint.className='metric-add-button';
  addPoint.textContent='Ajouter une valeur';
  addPoint.addEventListener('click',()=>{
    if(points.children.length>=12)return;
    addChartPoint(points);
  });
  card.append(heading,points,addPoint);
  $('#chart-editors').append(card);
}

function addChartPoint(root,point={}){
  const row=document.createElement('div');
  row.className='chart-point-row';
  row.innerHTML='<input type="text" name="chart-label" maxlength="40" placeholder="Nom"><input type="number" name="chart-value" min="0" step="any" placeholder="Valeur"><button type="button" class="metric-remove-button">Retirer</button>';
  row.querySelector('[name="chart-label"]').value=point.label||'';
  row.querySelector('[name="chart-value"]').value=point.value??'';
  row.querySelector('button').addEventListener('click',()=>row.remove());
  root.append(row);
}

function collectScienceData(){
  const pointRows=[...document.querySelectorAll('.evolution-point-row')];
  const evolutionPoints=pointRows.map(row=>({
    label:row.querySelector('[name="point-label"]').value.trim(),
    value:row.querySelector('[name="point-value"]').value
  })).filter(point=>point.label&&point.value!=='').map(point=>({...point,value:Number(point.value)}));
  const evolutionName=$('#evolution-name').value.trim();
  const charts=[...document.querySelectorAll('.chart-editor-card')].map(card=>({
    title:card.querySelector('[name="chart-title"]').value.trim(),
    type:card.querySelector('[name="chart-type"]').value,
    points:[...card.querySelectorAll('.chart-point-row')].map(row=>({
      label:row.querySelector('[name="chart-label"]').value.trim(),
      value:row.querySelector('[name="chart-value"]').value
    })).filter(point=>point.label&&point.value!=='').map(point=>({...point,value:Number(point.value)}))
  })).filter(chart=>chart.points.length>=1);

  return {
    metrics:collectMetrics(),
    evolution:evolutionPoints.length>=2?{name:evolutionName||'Évolution',points:evolutionPoints}:null,
    charts
  };
}

function validatePieChartTotals(science){
  science.charts.forEach(chart=>{
    if(chart.type!=='pie'&&chart.type!=='doughnut')return;
    const total=chart.points.reduce((sum,point)=>sum+Number(point.value||0),0);
    if(total>100+1e-9){
      const title=chart.title||'Ce graphique';
      throw new Error(`${title} totalise ${total.toLocaleString('fr-FR')} %. La somme des valeurs d’un camembert ne peut pas dépasser 100 %.`);
    }
  });
}

function renderScienceChart(container,chart){
  if(!chart.points?.length)return;
  const figure=document.createElement('figure');
  figure.className='science-chart';
  const caption=document.createElement('figcaption');
  caption.textContent=chart.title||'Graphique scientifique';
  const canvas=document.createElement('canvas');
  canvas.height=150;
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label',`${caption.textContent} : ${chart.points.map(point=>`${point.label}, ${point.value}`).join('; ')}`);
  const legend=document.createElement('ul');
  legend.className='chart-legend';
  const total=chart.points.reduce((sum,point)=>sum+Math.max(0,Number(point.value)||0),0)||1;
  chart.points.forEach((point,index)=>{
    const item=document.createElement('li');
    const swatch=document.createElement('span');
    swatch.className='chart-legend-swatch';
    swatch.style.setProperty('--chart-color',`hsl(${174+index*47} 90% 68%)`);
    const text=document.createElement('span');
    const share=Math.round((Math.max(0,Number(point.value)||0)/total)*1000)/10;
    text.textContent=chart.type==='pie'||chart.type==='doughnut'
      ?`${point.label} · ${point.value} (${share} %)`
      :`${point.label} · ${point.value}`;
    item.append(swatch,text);
    legend.append(item);
  });
  figure.append(caption,canvas,legend);
  container.append(figure);

  const draw=()=>{
    const width=Math.max(280,canvas.clientWidth);
    const height=150;
    const ratio=window.devicePixelRatio||1;
    canvas.width=width*ratio;
    canvas.height=height*ratio;
    const context=canvas.getContext('2d');
    context.scale(ratio,ratio);
    const values=chart.points.map(point=>Math.max(0,Number(point.value)||0));
    const labels=chart.points.map(point=>String(point.label));
    const colors=values.map((_,index)=>`hsl(${174+index*47} 90% 68%)`);
    const max=Math.max(...values,1);
    context.font='12px sans-serif';
    context.fillStyle='#d9caef';
    context.strokeStyle='#86fff644';
    if(chart.type==='pie'||chart.type==='doughnut'){
      const total=values.reduce((sum,value)=>sum+value,0)||1;
      const radius=Math.min(88,height/2-12);
      let angle=-Math.PI/2;
      values.forEach((value,index)=>{
        const next=angle+(value/total)*Math.PI*2;
        context.beginPath();
        context.moveTo(width/2,height/2);
        context.arc(width/2,height/2,radius,angle,next);
        context.closePath();
        context.fillStyle=colors[index];
        context.fill();
        angle=next;
      });
      if(chart.type==='doughnut'){
        context.beginPath();
        context.arc(width/2,height/2,radius*.55,0,Math.PI*2);
        context.fillStyle='#000b41';
        context.fill();
      }
      return;
    }
    const left=42,right=12,top=18,bottom=45;
    const plotWidth=width-left-right,plotHeight=height-top-bottom;
    context.beginPath();
    context.moveTo(left,top);
    context.lineTo(left,top+plotHeight);
    context.lineTo(width-right,top+plotHeight);
    context.stroke();
    if(chart.type==='line'){
      context.beginPath();
      values.forEach((value,index)=>{
        const x=left+(values.length===1?plotWidth/2:index*plotWidth/(values.length-1));
        const y=top+plotHeight-(value/max)*plotHeight;
        index?context.lineTo(x,y):context.moveTo(x,y);
      });
      context.strokeStyle='#86fff6';
      context.lineWidth=2;
      context.stroke();
      values.forEach((value,index)=>{
        const x=left+(values.length===1?plotWidth/2:index*plotWidth/(values.length-1));
        const y=top+plotHeight-(value/max)*plotHeight;
        context.beginPath();
        context.arc(x,y,4,0,Math.PI*2);
        context.fillStyle=colors[index];
        context.fill();
      });
    }else{
      const slot=plotWidth/values.length;
      values.forEach((value,index)=>{
        const barWidth=slot*.62;
        const barHeight=(value/max)*plotHeight;
        context.fillStyle=colors[index];
        context.fillRect(left+index*slot+(slot-barWidth)/2,top+plotHeight-barHeight,barWidth,barHeight);
      });
    }
    labels.forEach((label,index)=>{
      const x=left+(index+.5)*plotWidth/labels.length;
      context.save();
      context.translate(x,height-12);
      context.rotate(-.25);
      context.fillStyle='#d9caef';
      context.fillText(label.slice(0,18),0,0);
      context.restore();
    });
  };
  new ResizeObserver(draw).observe(canvas);
  draw();
}

function readImage(file){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.addEventListener('load',()=>resolve(reader.result));
    reader.addEventListener('error',()=>reject(new Error('Impossible de lire une image.')));
    reader.readAsDataURL(file);
  });
}

async function prepareImages(files){
  if(files.length>5)throw new Error('Choisis au maximum 5 images par actualité.');
  const prepared=[];

  for(const file of files){
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)){
      throw new Error('Choisis des images JPG, PNG ou WebP.');
    }
    if(file.size>10*1024*1024)throw new Error('Chaque image d’origine doit faire moins de 10 Mo.');

    let bitmap;
    try{
      bitmap=await createImageBitmap(file);
    }catch{
      throw new Error('Impossible de décoder une image.');
    }
    if(bitmap.width*bitmap.height>60000000){bitmap.close();throw new Error('Une image dépasse la taille maximale autorisée.');}

    const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
    const imageCanvas=document.createElement('canvas');
    imageCanvas.width=Math.round(bitmap.width*scale);
    imageCanvas.height=Math.round(bitmap.height*scale);
    const imageContext=imageCanvas.getContext('2d');
    imageContext.drawImage(bitmap,0,0,imageCanvas.width,imageCanvas.height);
    bitmap.close();

    const blob=await new Promise(resolve=>imageCanvas.toBlob(resolve,'image/jpeg',.8));
    if(!blob)throw new Error('Impossible de préparer une image.');
    if(blob.size>1024*1024)throw new Error('Une image reste trop lourde après compression (maximum 1 Mo).');
    prepared.push(new File([blob],`discovery-${Date.now()}-${prepared.length}.jpg`,{type:'image/jpeg'}));
  }

  return prepared;
}

function dateFR(value){const normalized=String(value).includes('T')?value:String(value).replace(' ','T')+'Z';return new Date(normalized).toLocaleString('fr-FR',{dateStyle:'long',timeStyle:'short',timeZone:'Europe/Paris'});}
function dateTimeLocalValue(value=new Date()){
  const date=value instanceof Date?value:new Date(String(value).includes('T')?value:String(value).replace(' ','T')+'Z');
  if(Number.isNaN(date.getTime()))return '';
  return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
}
function dateTimeUtcValue(value){
  if(!value)return '';
  const date=new Date(value);
  return Number.isNaN(date.getTime())?'':date.toISOString();
}
async function loadFeed(){
  try{
    let data;if(localMode){const saved=localState();data={faq:saved.faq.sort((a,b)=>a.sort_order-b.sort_order||a.id-b.id),updates:saved.updates};}
    else{
      const response=await fetch(API,{cache:'no-store'});
      data=await readJsonResponse(response);
      if(!response.ok)throw new Error(data.error||`Erreur du serveur (HTTP ${response.status}).`);
      if(!Array.isArray(data.faq)||!Array.isArray(data.updates)){
        throw new Error('La réponse du journal est incomplète.');
      }
    }
    renderFaq(data.faq);
    const root=$('#updates');root.replaceChildren();
    if(!data.updates.length){const p=document.createElement('p');p.className='feed-loading mono';p.textContent='Aucune communication publiée pour le moment.';root.append(p);return;}
    data.updates.forEach(update=>{
      const article=document.createElement('article');
      article.className='update-card';
      const meta=document.createElement('div');
      meta.className='update-meta';
      const category=document.createElement('span');
      category.textContent=`NOVA / ${update.category}`;
      const time=document.createElement('time');
      time.dateTime=update.published_at;
      time.textContent=dateFR(update.published_at);
      meta.append(category,time);

      const title=document.createElement('h3');
      title.textContent=update.title;
      const body=document.createElement('p');
      body.textContent=update.body;
      article.append(meta,title,body);

      const science=Array.isArray(update.metrics)?{metrics:update.metrics}:update.metrics||{};
      if(Array.isArray(science.metrics)&&science.metrics.length){
        const metrics=document.createElement('div');
        metrics.className='update-metrics';
        science.metrics.forEach(metric=>{
          const item=document.createElement('div');
          const normalizedCategory=String(metric.category||'').trim().toLowerCase();
          item.className=`update-metric${normalizedCategory==='note'?' update-metric-score':''}`;
          const label=document.createElement('span');
          label.className='update-metric-label';
          label.textContent=metric.category;
          const value=document.createElement('strong');
          value.className='update-metric-value';
          value.textContent=[metric.value,metric.unit].filter(Boolean).join(' ');
          item.append(label,value);

          const score=String(metric.value||'').match(/^\s*(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)\s*$/);
          if(normalizedCategory==='note'&&score){
            const progress=document.createElement('meter');
            progress.min=0;
            progress.max=Number(score[2].replace(',','.'));
            progress.value=Number(score[1].replace(',','.'));
            progress.setAttribute('aria-label',`${metric.category} : ${metric.value}`);
            item.append(progress);
          }
          metrics.append(item);
        });
        article.append(metrics);
      }

      if(science.evolution?.points?.length>=2){
        const evolution=document.createElement('section');
        evolution.className='update-science-block';
        const chartPoints=science.evolution.points.map(point=>({label:point.label,value:point.value}));
        renderScienceChart(evolution,{title:science.evolution.name||'Évolution',type:'line',points:chartPoints});
        article.append(evolution);
      }

      if(Array.isArray(science.charts)&&science.charts.length){
        const charts=document.createElement('section');
        charts.className='update-science-block update-science-charts';
        science.charts.forEach(chart=>renderScienceChart(charts,chart));
        article.append(charts);
      }

      if(Array.isArray(update.images)&&update.images.length){
        const gallery=document.createElement('div');
        gallery.className='update-images';
        update.images.forEach((source,index)=>{
          const open=document.createElement('button');
          open.type='button';
          open.className='update-image-open';
          open.setAttribute('aria-label',`Agrandir l’image ${index+1} de ${update.title}`);
          const image=document.createElement('img');
          image.src=source;
          image.alt=`Visuel ${index+1} : ${update.title}`;
          image.loading='lazy';
          image.decoding='async';
          open.append(image);
          gallery.append(open);
        });
        article.append(gallery);
      }

      root.append(article);
    });
  }catch(error){
    console.error('Chargement du journal Découverte :',error);
    $('#updates').textContent=error.message||'Journal momentanément indisponible.';
  }
}
async function refresh(){await loadFeed();}
function faqMessage(text,error=false){const el=$('#faq-message');el.textContent=text;el.style.color=error?'#a51f25':'#176147';}
function updateMessage(text,error=false){const el=$('#admin-message');el.textContent=text;el.style.color=error?'#a51f25':'#176147';}
async function loadDrafts(){
  try{
    const data=await post('drafts');
    const root=$('#draft-list');
    root.replaceChildren();
    if(!data.drafts.length){root.textContent='Aucun brouillon.';return;}

    data.drafts.forEach(d=>{
      const row=document.createElement('div');
      row.className='draft-item';
      const title=document.createElement('p');
      title.textContent=d.title;
      const actions=document.createElement('div');
      actions.className='draft-actions';

      const edit=document.createElement('button');
      edit.type='button';
      edit.textContent='Modifier';
      edit.addEventListener('click',()=>{
        const form=$('#update-form');
        form.elements.draft_id.value=d.id;
        form.elements.category.value=d.category||'Observation';
        form.elements.published_at.value=dateTimeLocalValue(d.published_at||new Date());
        form.elements.title.value=d.title;
        form.elements.body.value=d.body;
        form.elements.images.value='';
        $('#metric-rows').replaceChildren();
        const science=Array.isArray(d.metrics)?{metrics:d.metrics}:d.metrics||{};
        (science.metrics||[]).forEach(addMetricRow);
        $('#evolution-name').value=science.evolution?.name||'';
        $('#evolution-points').replaceChildren();
        (science.evolution?.points||[]).forEach(addEvolutionPoint);
        $('#chart-editors').replaceChildren();
        (science.charts||[]).forEach(addChartEditor);
        form.querySelector('h3').textContent='Modifier le brouillon';
        form.querySelector('[type="submit"]').textContent='Publier la mise à jour';
        $('#save-draft').textContent='Enregistrer les modifications';
        $('#cancel-draft-edit').hidden=false;
        form.scrollIntoView({behavior:'smooth',block:'center'});
        form.elements.title.focus({preventScroll:true});
      });

      const publish=document.createElement('button');
      publish.type='button';
      publish.textContent='Publier';
      publish.addEventListener('click',async()=>{
        try{
          await post('publish_draft',{id:d.id});
          updateMessage('Mise à jour publiée.');
          await loadDrafts();
          await loadFeed();
        }catch(e){
          updateMessage(e.terms?.length?`Publication bloquée. Termes à corriger : ${e.terms.join(', ')}`:e.message,true);
        }
      });

      actions.append(edit,publish);
      row.append(title,actions);
      root.append(row);
    });
  }catch(e){
    updateMessage(e.message,true);
  }
}

function clearDraftEdit(){
  const form=$('#update-form');
  form.reset();
  form.elements.draft_id.value='';
  form.elements.images.value='';
  form.elements.published_at.value=dateTimeLocalValue();
  $('#metric-rows').replaceChildren();
  $('#evolution-name').value='';
  $('#evolution-points').replaceChildren();
  $('#chart-editors').replaceChildren();
  form.querySelector('h3').textContent='Créer une mise à jour';
  $('#save-draft').textContent='Enregistrer comme brouillon';
  $('#cancel-draft-edit').hidden=true;
}
function showAdmin(result){
  $('#recommended-words').replaceChildren(...result.recommended.map(word=>{const tag=document.createElement('span');tag.textContent=word;return tag;}));
  renderFaqAdmin();loadDrafts();$('#admin-dialog').showModal();
}
document.querySelectorAll('#admin-open').forEach(button=>button.addEventListener('click',async()=>{accessCode=sessionStorage.getItem(codeKey)||accessCode;if(!accessCode){pendingAdminOpen=true;window.dispatchEvent(new Event('cca:request-auth'));return;}try{const result=await post('verifier');sessionStorage.setItem(codeKey,accessCode);sessionStorage.removeItem('nova-access');showAdmin(result);}catch(e){accessCode='';sessionStorage.removeItem(codeKey);alert(e.message);}}));
$('#admin-close').addEventListener('click',()=>$('#admin-dialog').close());
$('#admin-dialog').addEventListener('click',event=>{if(event.target===$('#admin-dialog'))$('#admin-dialog').close();});
window.addEventListener('cca:auth-changed',async event=>{accessCode=event.detail?.code||'';if(!accessCode){pendingAdminOpen=false;$('#admin-dialog').close();return;}if(pendingAdminOpen){pendingAdminOpen=false;try{showAdmin(await post('verifier'));}catch(e){accessCode='';sessionStorage.removeItem(codeKey);alert(e.message);}}});
$('#faq-form').addEventListener('submit',async e=>{
  e.preventDefault();
  const f=e.currentTarget;
  try{
    const result=await post('faq_save',{
      id:f.elements.id.value,
      question:f.elements.question.value.trim(),
      answer:f.elements.answer.value.trim(),
      sort_order:f.elements.sort_order.value
    });
    if(result.faq){
      const next=faqItems.filter(item=>Number(item.id)!==Number(result.faq.id));
      next.push(result.faq);
      next.sort((a,b)=>Number(a.sort_order)-Number(b.sort_order)||Number(a.id)-Number(b.id));
      faqSignature='';
      renderFaq(next);
    }
    f.reset();
    f.elements.id.value='';
    f.elements.sort_order.value='10';
    $('#faq-cancel').hidden=true;
    faqMessage('FAQ enregistrée et affichée autour du cristal.');
  }catch(err){
    faqMessage(err.terms?.length?`Enregistrement bloqué. Termes à corriger : ${err.terms.join(', ')}`:err.message,true);
  }
});
$('#faq-cancel').addEventListener('click',()=>{const f=$('#faq-form');f.reset();f.elements.id.value='';f.elements.sort_order.value='10';$('#faq-cancel').hidden=true;faqMessage('');});
$('#save-draft').addEventListener('click',async()=>{
  const f=$('#update-form');
  try{
    const science=collectScienceData();
    validatePieChartTotals(science);
    const images=await prepareImages([...f.elements.images.files]);
    await post('save',{
      draft_id:f.elements.draft_id.value,
      published_at:dateTimeUtcValue(f.elements.published_at.value),
      category:f.elements.category.value.trim(),
      title:f.elements.title.value.trim(),
      body:f.elements.body.value.trim(),
      metrics:JSON.stringify(science),
      images
    });
    clearDraftEdit();
    updateMessage('Brouillon enregistré.');
    await loadDrafts();
  }catch(e){
    updateMessage(e.message,true);
  }
});

$('#update-form').addEventListener('submit',async e=>{
  e.preventDefault();
  const f=e.currentTarget;
  try{
    const science=collectScienceData();
    validatePieChartTotals(science);
    const images=await prepareImages([...f.elements.images.files]);
    await post('publish',{
      draft_id:f.elements.draft_id.value,
      published_at:dateTimeUtcValue(f.elements.published_at.value),
      category:f.elements.category.value.trim(),
      title:f.elements.title.value.trim(),
      body:f.elements.body.value.trim(),
      metrics:JSON.stringify(science),
      images
    });
    clearDraftEdit();
    updateMessage('Mise à jour publiée.');
    await loadFeed();
    await loadDrafts();
  }catch(err){
    updateMessage(err.terms?.length?`Publication bloquée. Termes à corriger : ${err.terms.join(', ')}`:err.message,true);
  }
});

$('#cancel-draft-edit').addEventListener('click',clearDraftEdit);

$('#add-metric').addEventListener('click',()=>{
  if(document.querySelectorAll('.metric-input-row').length>=12){
    updateMessage('Tu peux ajouter au maximum 12 données scientifiques.',true);
    return;
  }
  addMetricRow();
});

$('#add-evolution-point').addEventListener('click',()=>{
  if(document.querySelectorAll('.evolution-point-row').length>=12){
    updateMessage('Tu peux ajouter au maximum 12 points d’évolution.',true);
    return;
  }
  addEvolutionPoint();
});

$('#add-chart').addEventListener('click',()=>{
  if(document.querySelectorAll('.chart-editor-card').length>=6){
    updateMessage('Tu peux créer au maximum 6 graphiques par actualité.',true);
    return;
  }
  addChartEditor();
});

$('#updates').addEventListener('click',event=>{
  const button=event.target.closest('.update-image-open');
  if(!button)return;
  const image=button.querySelector('img');
  $('#discovery-lightbox-image').src=image.src;
  $('#discovery-lightbox-image').alt=image.alt;
  $('#discovery-lightbox-caption').textContent=image.alt;
  $('#discovery-image-lightbox').showModal();
});

const discoveryLightbox=$('#discovery-image-lightbox');
discoveryLightbox.addEventListener('click',event=>{
  if(event.target===discoveryLightbox||event.target.closest('.discovery-lightbox-close')){
    discoveryLightbox.close();
  }
});
discoveryLightbox.addEventListener('close',()=>{
  $('#discovery-lightbox-image').removeAttribute('src');
  $('#discovery-lightbox-image').alt='';
  $('#discovery-lightbox-caption').textContent='';
});

$('#reset-updates').addEventListener('click',async()=>{
  const confirmed=confirm('Réinitialiser les mises à jour ? Toutes les mises à jour publiées et tous les brouillons seront supprimés définitivement.');
  if(!confirmed)return;

  try{
    await post('updates_reset');
    clearDraftEdit();
    updateMessage('Les mises à jour et les brouillons ont été supprimés.');
    await loadDrafts();
    await loadFeed();
  }catch(error){
    updateMessage(error.message,true);
  }
});
if(accessCode)post('verifier').then(result=>$('#recommended-words').replaceChildren(...result.recommended.map(word=>{const tag=document.createElement('span');tag.textContent=word;return tag;}))).catch(()=>{accessCode='';sessionStorage.removeItem(codeKey);sessionStorage.removeItem('nova-access');});
loadFeed();setInterval(loadFeed,30000);
$('#update-published-at').value=dateTimeLocalValue();
