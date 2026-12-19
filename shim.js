/* Firebase adapter: gives the app the same claude.use("db") / claude.use("user") interface it had on claude.ai */
(function(){
const V="10.14.1",B="https://www.gstatic.com/firebasejs/"+V+"/";
const cfg=window.FIREBASE_CONFIG;
let resolveReady;const ready=new Promise(r=>resolveReady=r);
let api=null;
function ui(html){let o=document.getElementById("fb-gate");if(!o){o=document.createElement("div");o.id="fb-gate";o.style.cssText="position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:#f6f4ef;font-family:system-ui,sans-serif;padding:20px";document.body.appendChild(o);}o.innerHTML='<div style="max-width:380px;text-align:center;background:#fff;border-radius:18px;padding:32px;box-shadow:0 8px 30px rgba(0,0,0,.08)"><div style="width:48px;height:48px;border-radius:14px;background:#1f3a5f;color:#fff;font:700 24px system-ui;display:flex;align-items:center;justify-content:center;margin:0 auto 14px">L</div><h2 style="margin:0 0 6px">LSAT Recall</h2>'+html+'</div>';return o;}
function hide(){const o=document.getElementById("fb-gate");if(o)o.remove();}
async function init(){
  if(!cfg||!cfg.apiKey){ui('<p style="color:#555">This site is not configured yet (missing Firebase settings).</p>');return;}
  ui('<p style="color:#555">Loading…</p>');
  const [A,Au,F]=await Promise.all([import(B+"firebase-app.js"),import(B+"firebase-auth.js"),import(B+"firebase-firestore.js")]);
  const app=A.initializeApp(cfg);const auth=Au.getAuth(app);
  const fs=F.initializeFirestore(app,{ignoreUndefinedProperties:true});
  const user=await new Promise(res=>{const un=Au.onAuthStateChanged(auth,u=>{un();res(u);});});
  let u=user;
  if(!u||!u.emailVerified){location.replace("index.html"+(u?"#verify":""));return;}
  ui('<p style="color:#555">Loading…</p>');
  // who is the teacher: first account to sign in claims it
  const ownerRef=F.doc(fs,"config/owner");let ownerUid=null;
  try{const s=await F.getDoc(ownerRef);if(s.exists())ownerUid=s.data().uid;else{await F.setDoc(ownerRef,{uid:u.uid,at:Date.now()});ownerUid=u.uid;}}catch(e){try{const s=await F.getDoc(ownerRef);ownerUid=s.exists()?s.data().uid:null;}catch(e2){}}
  try{await F.setDoc(F.doc(fs,"profiles/"+u.uid),{name:u.displayName||"",email:u.email||"",at:Date.now()});}catch(e){}
  const enc=d=>{if(d&&d.$raw){const r=Object.assign({},d);delete r.$raw;return r;}const o={j:JSON.stringify(d)};if(d&&typeof d.startedAt==="number")o.startedAt=d.startedAt;return o;};
  const dec=s=>{const x=s.data();if(!x)return x;if(typeof x.j==="string"){try{return JSON.parse(x.j);}catch(e){}}return x;};
  const wrapSnap=s=>({id:s.id,path:(s.ref&&s.ref.path)||"",exists:s.exists(),metadata:s.metadata,data:()=>dec(s)});
  const wrapQ=s=>({docs:s.docs.map(wrapSnap),metadata:s.metadata,size:s.size});
  const colQ=(path,cons)=>{const c=()=>cons.length?F.query(F.collection(fs,path),...cons):F.collection(fs,path);return{
    orderBy:(f,d)=>colQ(path,cons.concat([F.orderBy(f,d||"asc")])),limit:n=>colQ(path,cons.concat([F.limit(n)])),
    get:async()=>wrapQ(await F.getDocs(c())),onSnapshot:(cb,eb)=>F.onSnapshot(c(),{includeMetadataChanges:true},s=>cb(wrapQ(s)),eb)};};
  const colG=(name,cons)=>{const c=()=>cons.length?F.query(F.collectionGroup(fs,name),...cons):F.collectionGroup(fs,name);return{get:async()=>wrapQ(await F.getDocs(c())),onSnapshot:(cb,eb)=>F.onSnapshot(c(),{includeMetadataChanges:true},s=>cb(wrapQ(s)),eb)};};
  const db={collectionGroup:n=>colG(n,[]),rawAdd:async(p,d)=>{const r=await F.addDoc(F.collection(fs,p),d);return{id:r.id};},collection:p=>colQ(p,[]),doc:p=>{const r=()=>F.doc(fs,p);return{
    get:async()=>wrapSnap(await F.getDoc(r())),set:d=>F.setDoc(r(),enc(d)),delete:()=>F.deleteDoc(r()),
    onSnapshot:(cb,eb)=>F.onSnapshot(r(),{includeMetadataChanges:true},s=>cb(wrapSnap(s)),eb)};}};
  const usr={me:async()=>({id:u.uid,isOwner:ownerUid===u.uid,name:u.displayName||""}),isOwner:async()=>ownerUid===u.uid,canEdit:async()=>ownerUid===u.uid,can:async()=>true,
    profiles:async ids=>{const out={};if(ownerUid!==u.uid)return out;await Promise.all(ids.map(async id=>{try{const s=await F.getDoc(F.doc(fs,"profiles/"+id));out[id]={name:s.exists()?(s.data().name||s.data().email||""):""};}catch(e){out[id]={name:""};}}));return out;}};
  const prov=(u.providerData||[]).map(x=>x.providerId);
  window.ACCOUNT={email:u.email||"",name:u.displayName||"",verified:!!u.emailVerified,
    method:(prov.indexOf("google.com")>=0?"Google":"")+(prov.indexOf("google.com")>=0&&prov.indexOf("password")>=0?" and ":"")+(prov.indexOf("password")>=0?"Email and password":"")||"Email",
    created:u.metadata&&u.metadata.creationTime?Date.parse(u.metadata.creationTime):0,last:u.metadata&&u.metadata.lastSignInTime?Date.parse(u.metadata.lastSignInTime):0,
    setName:async n=>{await Au.updateProfile(auth.currentUser,{displayName:n});window.ACCOUNT.name=n;try{await F.setDoc(F.doc(fs,"profiles/"+u.uid),{name:n,email:u.email||"",at:Date.now()});}catch(e){}},
    sendReset:()=>Au.sendPasswordResetEmail(auth,u.email),
    signOut:async()=>{try{await Au.signOut(auth);}catch(e){}location.replace("index.html");}};
  window.ACCOUNT.claims=async force=>{try{const t=await auth.currentUser.getIdTokenResult(!!force);return t.claims||{};}catch(e){return {};}};
  window.ACCOUNT.portal=async returnUrl=>{const Fn=await import(B+"firebase-functions.js");const f=Fn.getFunctions(app,(window.BILLING&&window.BILLING.region)||"us-central1");const r=await Fn.httpsCallable(f,"ext-firestore-stripe-payments-createPortalLink")({returnUrl,locale:"auto"});return r.data.url;};
  api={db,user:usr};hide();resolveReady();

}
window.claude={use:async n=>{await ready;return api?api[n]||null:null;}};
window.addEventListener("DOMContentLoaded",()=>{init().catch(e=>{ui('<p style="color:#b00">Could not start: '+(e.message||e)+'</p>');});});
})();
