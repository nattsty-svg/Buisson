import{initializeApp}from'https://www.gstatic.com/firebasejs/11.7.1/firebase-app.js';
import{getFirestore,collection,doc,addDoc,deleteDoc,setDoc,getDoc,onSnapshot,query,orderBy,getDocs,where,arrayUnion,arrayRemove,updateDoc}from'https://www.gstatic.com/firebasejs/11.7.1/firebase-firestore.js';
import{getAuth,createUserWithEmailAndPassword,signInWithEmailAndPassword,onAuthStateChanged,signOut,updateProfile,sendPasswordResetEmail}from'https://www.gstatic.com/firebasejs/11.7.1/firebase-auth.js';

const app=initializeApp({apiKey:"AIzaSyDtrdNdMXgqR2k-PAMvLtp3uwCEPg6kpyw",authDomain:"compta-priere.firebaseapp.com",projectId:"compta-priere",storageBucket:"compta-priere.firebasestorage.app",messagingSenderId:"71669022367",appId:"1:71669022367:web:78cd24b49e8ed02da86caa"});
const db=getFirestore(app),auth=getAuth(app);
let members=[],participations=[],quetes=[],adminEmails=[],users=[],isAdmin=false,currentUser=null;
let cDM=new Date().getMonth(),cDY=new Date().getFullYear(),cPM=new Date().getMonth(),cPY=new Date().getFullYear();
let pendingDelete=null,unsubs=[];
const MO=['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
const $=id=>document.getElementById(id),toast=(m,t='success')=>{const e=document.createElement('div');e.className=`toast toast-${t}`;e.textContent=m;$('toast-container').appendChild(e);setTimeout(()=>e.remove(),3000)};
const openM=id=>$(id).classList.add('active'),closeM=id=>$(id).classList.remove('active');
const fD=s=>{const d=new Date(s+'T00:00:00');return d.toLocaleDateString('fr-FR',{day:'2-digit',month:'long',year:'numeric'})};
const fMY=(m,y)=>MO[m]+' '+y,mkK=(m,y)=>y+'-'+String(m+1).padStart(2,'0');
const ini=n=>n.split(' ').map(w=>w[0]).join('').toUpperCase().slice(0,2);
const fMo=s=>{const[y,m]=s.split('-').map(Number);return MO[m-1]+' '+y},gM=id=>members.find(m=>m.id===id);

function hideAllScreens(){['auth-screen','pending-screen','rejected-screen'].forEach(id=>$(id).classList.add('hidden'));$('app-container').style.display='none'}

onAuthStateChanged(auth,async u=>{
  if(!u){currentUser=null;isAdmin=false;hideAllScreens();$('auth-screen').classList.remove('hidden');document.body.classList.remove('is-admin');unsubs.forEach(u=>u());unsubs=[];return}
  currentUser=u;
  const snap=await getDoc(doc(db,'config','admins'));
  if(!snap.exists()){await setDoc(doc(db,'config','admins'),{emails:[u.email]});adminEmails=[u.email]}
  else adminEmails=snap.data().emails||[];
  isAdmin=adminEmails.includes(u.email);
  // Save/update user doc
  const uDoc=await getDoc(doc(db,'users',u.uid));
  if(!uDoc.exists()){
    await setDoc(doc(db,'users',u.uid),{name:u.displayName||u.email,email:u.email,status:isAdmin?'approved':'pending',createdAt:new Date().toISOString(),lastLogin:new Date().toISOString()});
  }else{await updateDoc(doc(db,'users',u.uid),{lastLogin:new Date().toISOString()})}
  const userData=(await getDoc(doc(db,'users',u.uid))).data();
  const status=isAdmin?'approved':(userData.status||'pending');
  hideAllScreens();
  if(status==='pending'){$('pending-screen').classList.remove('hidden');
    // Listen for approval
    unsubs.push(onSnapshot(doc(db,'users',u.uid),s=>{if(s.exists()&&s.data().status==='approved')location.reload()}));
    return}
  if(status==='rejected'){$('rejected-screen').classList.remove('hidden');return}
  // Approved
  document.body.classList.toggle('is-admin',isAdmin);
  $('app-container').style.display='';
  $('user-info').innerHTML=`<span class="user-name">${u.displayName||u.email}</span><span class="user-role ${isAdmin?'admin':'member'}">${isAdmin?'⚙️ Admin':'👤 Membre'}</span>`;
  setupListeners();
});

function setupListeners(){
  unsubs.forEach(u=>u());unsubs=[];
  unsubs.push(onSnapshot(query(collection(db,'members'),orderBy('name')),s=>{members=s.docs.map(d=>({id:d.id,...d.data()}));refresh()}));
  unsubs.push(onSnapshot(collection(db,'participations'),s=>{participations=s.docs.map(d=>({id:d.id,...d.data()}));refresh()}));
  unsubs.push(onSnapshot(query(collection(db,'quetes'),orderBy('date','desc')),s=>{quetes=s.docs.map(d=>({id:d.id,...d.data()}));refresh()}));
  unsubs.push(onSnapshot(doc(db,'config','admins'),s=>{if(s.exists()){adminEmails=s.data().emails||[];isAdmin=adminEmails.includes(currentUser?.email);document.body.classList.toggle('is-admin',isAdmin)}}));
  unsubs.push(onSnapshot(collection(db,'users'),s=>{users=s.docs.map(d=>({id:d.id,...d.data()}));if(isAdmin)renderAdmin()}));
}

function refresh(){const p=document.querySelector('.nav-item.active')?.dataset.page;if(p==='dashboard')rDash();else if(p==='members')rMem($('member-search')?.value||'');else if(p==='participations')rPart();else if(p==='quetes')rQ();else if(p==='historique')rHist();else if(p==='admin')renderAdmin()}
function navTo(p){document.querySelectorAll('.page').forEach(e=>e.classList.remove('active'));document.querySelectorAll('.nav-item').forEach(e=>e.classList.remove('active'));$('page-'+p)?.classList.add('active');document.querySelector(`.nav-item[data-page="${p}"]`)?.classList.add('active');$('sidebar').classList.remove('open');refresh()}

// DASHBOARD
function rDash(){
  const mk=mkK(cDM,cDY);$('dashboard-month-display').textContent=fMY(cDM,cDY);$('dashboard-total-members').textContent=members.length;
  const mp=participations.filter(p=>p.month===mk);$('dashboard-total-participations').textContent=mp.reduce((s,p)=>s+p.amount,0).toFixed(0)+' €';
  const mq=quetes.filter(q=>{const d=new Date(q.date);return d.getMonth()===cDM&&d.getFullYear()===cDY});
  $('dashboard-total-quetes').textContent=mq.reduce((s,q)=>s+q.amount,0).toFixed(0)+' €';
  $('dashboard-total-global').textContent=(participations.reduce((s,p)=>s+p.amount,0)+quetes.reduce((s,q)=>s+q.amount,0)).toFixed(0)+' €';
  const pct=members.length?Math.round(mp.length/members.length*100):0;
  $('dashboard-paid-count').textContent=mp.length+'/'+members.length;$('dashboard-progress-fill').style.width=pct+'%';$('dashboard-progress-text').textContent=pct+'%';
  $('dashboard-member-status-list').innerHTML=members.length===0?'<div class="empty-state" style="padding:20px"><div class="empty-state-text">Ajoutez des membres</div></div>':members.map(m=>`<div class="member-status-item"><span class="name">${m.name}</span><span class="status-badge ${mp.find(p=>p.memberId===m.id)?'paid':'unpaid'}">${mp.find(p=>p.memberId===m.id)?'Payé':'Non payé'}</span></div>`).join('');
  const rq=quetes.slice(0,5);$('dashboard-recent-quetes').innerHTML=rq.length===0?'<div class="empty-state" style="padding:20px"><div class="empty-state-text">Aucune quête</div></div>':rq.map(q=>`<div class="quete-item"><span class="quete-date">${fD(q.date)}</span><span class="quete-notes-small">${q.notes||''}</span><span class="quete-amount">${q.amount.toFixed(2)} €</span></div>`).join('');
}

// MEMBERS
function rMem(f=''){
  const g=$('members-grid');let list=members;if(f){const fl=f.toLowerCase();list=list.filter(m=>m.name.toLowerCase().includes(fl))}
  if(!list.length){g.innerHTML=`<div class="empty-state"><div class="empty-state-icon">👥</div><div class="empty-state-text">${f?'Aucun résultat':'Aucun membre'}</div></div>`;return}
  g.innerHTML=list.map(m=>{const tp=participations.filter(p=>p.memberId===m.id).reduce((s,p)=>s+p.amount,0),pc=participations.filter(p=>p.memberId===m.id).length;
    return`<div class="member-card" onclick="window._sd('${m.id}')"><div class="member-card-header"><div class="member-avatar">${ini(m.name)}</div><div><div class="member-card-name">${m.name}</div>${m.phone?`<div class="member-card-phone">${m.phone}</div>`:''}</div></div><div class="member-card-stats"><div class="member-stat"><span class="member-stat-value" style="color:var(--accent-success)">${tp.toFixed(0)} €</span><span class="member-stat-label">Total</span></div><div class="member-stat"><span class="member-stat-value" style="color:var(--accent-info)">${pc}</span><span class="member-stat-label">Mois payés</span></div></div>${isAdmin?`<div class="member-card-actions"><button class="btn btn-secondary btn-sm" onclick="event.stopPropagation();window._del('member','${m.id}','${m.name.replace(/'/g,"\\'")}')">Supprimer</button></div>`:''}</div>`}).join('');
}
window._sd=id=>{const m=gM(id);if(!m)return;$('member-detail-name').textContent=m.name;const pts=participations.filter(p=>p.memberId===id).sort((a,b)=>b.month.localeCompare(a.month));$('member-detail-body').innerHTML=`<div class="detail-stats"><div class="detail-stat"><span class="detail-stat-value" style="color:var(--accent-success)">${pts.reduce((s,p)=>s+p.amount,0).toFixed(0)} €</span><span class="detail-stat-label">Total</span></div><div class="detail-stat"><span class="detail-stat-value" style="color:var(--accent-info)">${pts.length}</span><span class="detail-stat-label">Mois payés</span></div></div>${m.phone?`<p style="font-size:0.85rem;color:var(--text-secondary)">📞 ${m.phone}</p>`:''}${m.email?`<p style="font-size:0.85rem;color:var(--text-secondary);margin-bottom:12px">✉️ ${m.email}</p>`:''}<div class="detail-section"><h3>Historique</h3>${!pts.length?'<p style="color:var(--text-muted);font-size:0.85rem">Aucune participation</p>':`<div class="detail-list">${pts.map(p=>`<div class="detail-list-item"><span>${fMo(p.month)}</span><span style="font-weight:700;color:var(--accent-success)">${p.amount.toFixed(2)} €</span></div>`).join('')}</div>`}</div>`;openM('modal-member-detail')};

// PARTICIPATIONS
function rPart(){
  const mk=mkK(cPM,cPY);$('part-month-display').textContent=fMY(cPM,cPY);
  const rows=members.map(m=>{const p=participations.find(x=>x.memberId===m.id&&x.month===mk);const ac=isAdmin?(p?`<td><button class="btn btn-secondary btn-sm" onclick="window._del('participation','${p.id}')">Supprimer</button></td>`:`<td><button class="btn btn-primary btn-sm" onclick="window._qp('${m.id}','${mk}')">Enregistrer</button></td>`):'';return p?`<tr><td><strong>${m.name}</strong></td><td style="color:var(--accent-success);font-weight:700">${p.amount.toFixed(2)} €</td><td>${fD(p.payDate)}</td><td><span class="status-badge paid">Payé</span></td>${ac}</tr>`:`<tr><td><strong>${m.name}</strong></td><td style="color:var(--text-muted)">—</td><td style="color:var(--text-muted)">—</td><td><span class="status-badge unpaid">Non payé</span></td>${ac}</tr>`});
  $('participations-tbody').innerHTML=rows.length?rows.join(''):'<tr><td colspan="5" class="empty-state"><div class="empty-state-text">Ajoutez des membres</div></td></tr>';
  const paid=participations.filter(p=>p.month===mk),tp=paid.reduce((s,p)=>s+p.amount,0),exp=members.length*10;
  $('participation-summary').innerHTML=`<div class="summary-item"><span class="summary-value" style="color:var(--accent-success)">${tp.toFixed(0)} €</span><span class="summary-label">Collecté</span></div><div class="summary-item"><span class="summary-value" style="color:var(--accent-info)">${exp} €</span><span class="summary-label">Attendu</span></div><div class="summary-item"><span class="summary-value" style="color:${exp-tp>0?'var(--accent-danger)':'var(--accent-success)'}">${(exp-tp).toFixed(0)} €</span><span class="summary-label">Restant</span></div><div class="summary-item"><span class="summary-value" style="color:var(--accent-primary)">${paid.length}/${members.length}</span><span class="summary-label">Membres</span></div>`;
}
window._qp=async(mid,mk)=>{if(participations.find(p=>p.memberId===mid&&p.month===mk)){toast('Déjà payé','error');return}await addDoc(collection(db,'participations'),{memberId:mid,amount:10,month:mk,payDate:new Date().toISOString().split('T')[0],createdAt:new Date().toISOString()});toast('Participation enregistrée !')};

// QUÊTES
function rQ(){const g=$('quetes-grid');if(!quetes.length){g.innerHTML='<div class="empty-state"><div class="empty-state-icon">🙏</div><div class="empty-state-text">Aucune quête</div></div>';return}g.innerHTML=quetes.map(q=>`<div class="quete-card"><div class="quete-card-header"><span class="quete-card-date">📅 ${fD(q.date)}</span></div><div class="quete-card-amount">${q.amount.toFixed(2)} €</div>${q.notes?`<div class="quete-card-notes">📝 ${q.notes}</div>`:''}${isAdmin?`<div class="quete-card-actions"><button class="btn btn-secondary btn-sm" onclick="window._del('quete','${q.id}')">Supprimer</button></div>`:''}</div>`).join('')}

// HISTORIQUE
function rHist(){const mf=$('history-member-filter'),cv=mf.value;mf.innerHTML='<option value="all">Tous</option>'+members.map(m=>`<option value="${m.id}">${m.name}</option>`).join('');mf.value=cv||'all';const tf=$('history-type-filter').value,mv=mf.value;let e=[];if(tf==='all'||tf==='participation')participations.forEach(p=>{if(mv!=='all'&&p.memberId!==mv)return;const m=gM(p.memberId);e.push({date:p.payDate,type:'Participation',member:m?m.name:'?',amount:p.amount,detail:fMo(p.month)})});if((tf==='all'||tf==='quete')&&mv==='all')quetes.forEach(q=>e.push({date:q.date,type:'Quête',member:'—',amount:q.amount,detail:q.notes||'Rencontre'}));e.sort((a,b)=>b.date.localeCompare(a.date));$('history-tbody').innerHTML=!e.length?'<tr><td colspan="5" class="empty-state"><div class="empty-state-text">Aucune transaction</div></td></tr>':e.map(x=>`<tr><td>${fD(x.date)}</td><td><span class="status-badge ${x.type==='Participation'?'paid':''}" style="${x.type==='Quête'?'background:var(--accent-warning-glow);color:var(--accent-warning)':''}">${x.type}</span></td><td>${x.member}</td><td style="font-weight:700;color:var(--accent-success)">${x.amount.toFixed(2)} €</td><td style="color:var(--text-secondary)">${x.detail}</td></tr>`).join('')}

// ADMIN PAGE
function renderAdmin(){
  const pending=users.filter(u=>u.status==='pending'),approved=users.filter(u=>u.status==='approved'),rejected=users.filter(u=>u.status==='rejected');
  $('pending-count').textContent=pending.length;
  const mkItem=(u,cls,actions)=>`<div class="user-item ${cls}"><div class="member-avatar" style="width:40px;height:40px;font-size:0.85rem">${ini(u.name||u.email)}</div><div class="user-item-info"><div class="user-item-name">${u.name||'—'}</div><div class="user-item-email">${u.email}</div><div class="user-item-date">Inscrit le ${u.createdAt?fD(u.createdAt.split('T')[0]):'—'}</div></div><div class="user-item-actions">${actions}</div></div>`;
  $('pending-list').innerHTML=pending.length?pending.map(u=>mkItem(u,'pending',`<button class="btn btn-sm btn-approve" onclick="window._approveUser('${u.id}')">✓ Valider</button><button class="btn btn-sm btn-reject" onclick="window._rejectUser('${u.id}')">✕ Refuser</button>`)).join(''):'<p class="empty-admin">Aucune demande en attente</p>';
  $('approved-list').innerHTML=approved.length?approved.map(u=>mkItem(u,'approved',`<button class="btn btn-sm btn-reject" onclick="window._rejectUser('${u.id}')">Désactiver</button>`)).join(''):'<p class="empty-admin">Aucun membre validé</p>';
  $('rejected-list').innerHTML=rejected.length?rejected.map(u=>mkItem(u,'rejected',`<button class="btn btn-sm btn-approve" onclick="window._approveUser('${u.id}')">Réactiver</button><button class="btn btn-sm btn-danger" onclick="window._delUser('${u.id}')">Supprimer</button>`)).join(''):'<p class="empty-admin">Aucun membre refusé</p>';
  $('admin-list').innerHTML=adminEmails.map(e=>`<div class="admin-item"><span class="admin-email">${e}</span><span class="admin-badge">Admin</span>${adminEmails.length>1?`<button class="btn btn-secondary btn-sm" onclick="window._rmAdmin('${e}')">Retirer</button>`:''}</div>`).join('');
}
window._approveUser=async id=>{await updateDoc(doc(db,'users',id),{status:'approved'});toast('Utilisateur validé !')};
window._rejectUser=async id=>{await updateDoc(doc(db,'users',id),{status:'rejected'});toast('Utilisateur refusé')};
window._delUser=async id=>{await deleteDoc(doc(db,'users',id));toast('Utilisateur supprimé')};
window._rmAdmin=async email=>{if(adminEmails.length<=1){toast('Il doit rester au moins un admin','error');return}await setDoc(doc(db,'config','admins'),{emails:arrayRemove(email)},{merge:true});toast(`${email} retiré`)};

// DELETE
window._del=(t,id,n)=>{$('confirm-delete-message').textContent=t==='member'?`Supprimer "${n}" et ses participations ?`:'Supprimer cet élément ?';pendingDelete={t,id};openM('modal-confirm-delete')};
async function execDel(){if(!pendingDelete)return;const{t,id}=pendingDelete;try{if(t==='member'){const ps=await getDocs(query(collection(db,'participations'),where('memberId','==',id)));for(const d of ps.docs)await deleteDoc(doc(db,'participations',d.id));await deleteDoc(doc(db,'members',id))}else if(t==='participation')await deleteDoc(doc(db,'participations',id));else if(t==='quete')await deleteDoc(doc(db,'quetes',id));toast('Supprimé !')}catch(e){toast('Erreur: '+e.message,'error')}pendingDelete=null;closeM('modal-confirm-delete')}

// INIT
document.addEventListener('DOMContentLoaded',()=>{
  $('form-login').addEventListener('submit',async e=>{e.preventDefault();$('login-error').textContent='';try{await signInWithEmailAndPassword(auth,$('login-email').value,$('login-password').value)}catch(err){$('login-error').textContent=err.code==='auth/invalid-credential'?'Email ou mot de passe incorrect':'Erreur: '+err.message}});
  $('form-register').addEventListener('submit',async e=>{e.preventDefault();$('register-error').textContent='';try{const c=await createUserWithEmailAndPassword(auth,$('register-email').value,$('register-password').value);await updateProfile(c.user,{displayName:$('register-name').value})}catch(err){const m={'auth/email-already-in-use':'Email déjà utilisé','auth/weak-password':'Mot de passe trop faible (min 6 car.)'};$('register-error').textContent=m[err.code]||'Erreur: '+err.message}});
  $('show-register').addEventListener('click',e=>{e.preventDefault();$('form-login').classList.remove('active');$('form-forgot')?.classList.remove('active');$('form-register').classList.add('active')});
  $('show-login').addEventListener('click',e=>{e.preventDefault();$('form-register').classList.remove('active');$('form-forgot')?.classList.remove('active');$('form-login').classList.add('active')});
  $('show-forgot').addEventListener('click',e=>{e.preventDefault();$('form-login').classList.remove('active');$('form-forgot').classList.add('active')});
  $('show-login-from-forgot').addEventListener('click',e=>{e.preventDefault();$('form-forgot').classList.remove('active');$('form-login').classList.add('active')});
  $('form-forgot').addEventListener('submit',async e=>{e.preventDefault();$('forgot-error').textContent='';$('forgot-success').textContent='';try{await sendPasswordResetEmail(auth,$('forgot-email').value);$('forgot-success').textContent='✅ Email envoyé ! Vérifiez votre boîte de réception.'}catch(err){$('forgot-error').textContent=err.code==='auth/user-not-found'?'Aucun compte avec cet email':'Erreur: '+err.message}});
  ['btn-logout','btn-pending-logout','btn-rejected-logout'].forEach(id=>$(id).addEventListener('click',()=>signOut(auth)));
  document.querySelectorAll('.nav-item').forEach(i=>i.addEventListener('click',()=>navTo(i.dataset.page)));
  $('hamburger-btn').addEventListener('click',()=>$('sidebar').classList.toggle('open'));
  document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>closeM(b.dataset.close)));
  document.querySelectorAll('.modal-overlay').forEach(o=>o.addEventListener('click',e=>{if(e.target===o)o.classList.remove('active')}));
  $('btn-add-member').addEventListener('click',()=>openM('modal-add-member'));
  $('form-add-member').addEventListener('submit',async e=>{e.preventDefault();const n=$('member-name').value.trim();if(!n)return;await addDoc(collection(db,'members'),{name:n,phone:$('member-phone').value.trim(),email:$('member-email').value.trim(),createdAt:new Date().toISOString()});e.target.reset();closeM('modal-add-member');toast(`${n} ajouté !`)});
  $('member-search').addEventListener('input',e=>rMem(e.target.value));
  $('btn-add-participation').addEventListener('click',()=>{const s=$('part-member');s.innerHTML='<option value="">Sélectionner</option>'+members.map(m=>`<option value="${m.id}">${m.name}</option>`).join('');$('part-month').value=mkK(cPM,cPY);$('part-date').value=new Date().toISOString().split('T')[0];$('part-amount').value=10;openM('modal-add-participation')});
  $('form-add-participation').addEventListener('submit',async e=>{e.preventDefault();const mid=$('part-member').value,mo=$('part-month').value;if(!mid)return;if(participations.find(p=>p.memberId===mid&&p.month===mo)){toast('Déjà payé ce mois','error');return}await addDoc(collection(db,'participations'),{memberId:mid,amount:parseFloat($('part-amount').value),month:mo,payDate:$('part-date').value,createdAt:new Date().toISOString()});closeM('modal-add-participation');toast('Participation enregistrée !')});
  $('part-prev-month').addEventListener('click',()=>{cPM--;if(cPM<0){cPM=11;cPY--}rPart()});
  $('part-next-month').addEventListener('click',()=>{cPM++;if(cPM>11){cPM=0;cPY++}rPart()});
  $('btn-add-quete').addEventListener('click',()=>{$('quete-date').value=new Date().toISOString().split('T')[0];openM('modal-add-quete')});
  $('form-add-quete').addEventListener('submit',async e=>{e.preventDefault();const d=$('quete-date').value,a=$('quete-amount').value;if(!d||!a)return;await addDoc(collection(db,'quetes'),{date:d,amount:parseFloat(a),notes:$('quete-notes').value.trim(),createdAt:new Date().toISOString()});e.target.reset();closeM('modal-add-quete');toast('Quête enregistrée !')});
  $('dashboard-prev-month').addEventListener('click',()=>{cDM--;if(cDM<0){cDM=11;cDY--}rDash()});
  $('dashboard-next-month').addEventListener('click',()=>{cDM++;if(cDM>11){cDM=0;cDY++}rDash()});
  $('btn-confirm-delete').addEventListener('click',execDel);
  $('history-type-filter').addEventListener('change',rHist);
  $('history-member-filter').addEventListener('change',rHist);
  $('form-add-admin').addEventListener('submit',async e=>{e.preventDefault();const email=$('new-admin-email').value.trim();if(!email)return;await setDoc(doc(db,'config','admins'),{emails:arrayUnion(email)},{merge:true});$('new-admin-email').value='';toast(`${email} ajouté comme admin !`)});
});
