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
      Object.assign(item,{title:fields.title,body:fields.body,category:fields.category});
      if(action==='publish'){
        const terms=localForbidden(`${item.title}\n${item.body}`);
        if(terms.length)throw Object.assign(new Error('Publication bloquée : retire les termes interdits.'),{terms});
        item.published_at=new Date().toISOString();
        data.drafts=data.drafts.filter(draft=>draft.id!==item.id);
        data.updates.unshift(item);
      }else if(!existing){
        item.published_at=null;
        data.drafts.unshift(item);
      }
      localSave(data);
      return{ok:true};
    }
    if(action==='publish_draft'){const draft=data.drafts.find(x=>x.id===Number(fields.id));if(!draft)throw new Error('Brouillon introuvable.');const terms=localForbidden(`${draft.title}\n${draft.body}`);if(terms.length)throw Object.assign(new Error('Publication bloquée : corrige le brouillon.'),{terms});draft.published_at=new Date().toISOString();data.updates.unshift(draft);data.drafts=data.drafts.filter(x=>x.id!==draft.id);localSave(data);return{ok:true};}
    throw new Error('Action locale inconnue.');
  }
  const body=new URLSearchParams({action,code:accessCode,...fields});
  const response=await fetch(API,{method:'POST',body});
  const data=await response.json();
  if(!response.ok)throw Object.assign(new Error(data.error||'Erreur serveur.'),{terms:data.terms});
  return data;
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
    const remove=document.createElement('button');remove.type='button';remove.textContent='Supprimer';remove.addEventListener('click',async()=>{if(!confirm('Supprimer cette question ?'))return;try{await post('faq_delete',{id:item.id});await refresh();}catch(e){faqMessage(e.message,true);}});
    actions.append(edit,remove);row.append(title,actions);root.append(row);
  });
}
function dateFR(value){const normalized=String(value).includes('T')?value:String(value).replace(' ','T')+'Z';return new Date(normalized).toLocaleString('fr-FR',{dateStyle:'long',timeStyle:'short',timeZone:'Europe/Paris'});}
async function loadFeed(){
  try{
    let data;if(localMode){const saved=localState();data={faq:saved.faq.sort((a,b)=>a.sort_order-b.sort_order||a.id-b.id),updates:saved.updates};}
    else{const response=await fetch(API,{cache:'no-store'});if(!response.ok)throw new Error();data=await response.json();}
    renderFaq(data.faq);
    const root=$('#updates');root.replaceChildren();
    if(!data.updates.length){const p=document.createElement('p');p.className='feed-loading mono';p.textContent='Aucune communication publiée pour le moment.';root.append(p);return;}
    data.updates.forEach(u=>{const article=document.createElement('article');article.className='update-card';const meta=document.createElement('div');meta.className='update-meta';const category=document.createElement('span');category.textContent=`NOVA / ${u.category}`;const time=document.createElement('time');time.dateTime=u.published_at;time.textContent=dateFR(u.published_at);meta.append(category,time);const h=document.createElement('h3');h.textContent=u.title;const body=document.createElement('p');body.textContent=u.body;article.append(meta,h,body);root.append(article);});
  }catch{$('#updates').textContent='Journal momentanément indisponible.';}
}
async function refresh(){await loadFeed();}
function faqMessage(text,error=false){const el=$('#faq-message');el.textContent=text;el.style.color=error?'#ff9b9b':'#9dffd8';}
function updateMessage(text,error=false){const el=$('#admin-message');el.textContent=text;el.style.color=error?'#ff9b9b':'#9dffd8';}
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
        form.elements.title.value=d.title;
        form.elements.body.value=d.body;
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
$('#faq-form').addEventListener('submit',async e=>{e.preventDefault();const f=e.currentTarget;try{await post('faq_save',{id:f.elements.id.value,question:f.elements.question.value.trim(),answer:f.elements.answer.value.trim(),sort_order:f.elements.sort_order.value});f.reset();f.elements.id.value='';f.elements.sort_order.value='10';$('#faq-cancel').hidden=true;faqMessage('FAQ enregistrée.');await refresh();}catch(err){faqMessage(err.terms?.length?`Enregistrement bloqué. Termes à corriger : ${err.terms.join(', ')}`:err.message,true);}});
$('#faq-cancel').addEventListener('click',()=>{const f=$('#faq-form');f.reset();f.elements.id.value='';f.elements.sort_order.value='10';$('#faq-cancel').hidden=true;faqMessage('');});
$('#save-draft').addEventListener('click',async()=>{
  const f=$('#update-form');
  try{
    await post('save',{
      draft_id:f.elements.draft_id.value,
      category:f.elements.category.value.trim(),
      title:f.elements.title.value.trim(),
      body:f.elements.body.value.trim()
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
    await post('publish',{
      draft_id:f.elements.draft_id.value,
      category:f.elements.category.value.trim(),
      title:f.elements.title.value.trim(),
      body:f.elements.body.value.trim()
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
