
import React,{useEffect,useState,useRef} from 'react';
import {supabase,configured} from './supabase';

const PHONE='2349059731754';

export default function App(){
 const [session,setSession]=useState(null);
 const [profile,setProfile]=useState(null);
 const [customers,setCustomers]=useState([]);
 const [messages,setMessages]=useState([]);
 const [active,setActive]=useState(null);
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [fullName,setFullName]=useState('');
 const [phone,setPhone]=useState('');
 const [draft,setDraft]=useState('');
 const [notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false);
 const [recording,setRecording]=useState(false);

 const recorderRef=useRef(null);
 const streamRef=useRef(null);

 useEffect(()=>{
  if(!configured)return;

  supabase.auth.getSession().then(({data})=>{
   setSession(data.session);
  });

  const {data:{subscription}}=
   supabase.auth.onAuthStateChange((_e,s)=>{
    setSession(s);
   });

  return ()=>subscription.unsubscribe();
 },[]);

 useEffect(()=>{
  if(session)loadProfile();
  else{
   setProfile(null);
   setCustomers([]);
   setMessages([]);
   setActive(null);
  }
 },[session]);

 useEffect(()=>{
  if(!session||!profile)return;

  const timer=setInterval(()=>{
   if(profile.role==='admin')loadCustomers();
   if(active)loadMessages(active);
  },5000);

  return ()=>clearInterval(timer);
 },[session,profile,active]);

 async function loadProfile(){
  const {data,error}=await supabase
   .from('profiles')
   .select('*')
   .eq('id',session.user.id)
   .single();

  if(error){
   setNotice(error.message);
   return;
  }

  setProfile(data);

  if(data.role==='admin'){
   loadCustomers();
  }else{
   setActive(session.user.id);
   loadMessages(session.user.id);
  }
 }

 async function loadCustomers(){
  const {data,error}=await supabase
   .from('profiles')
   .select('id,full_name,email,phone')
   .neq('role','admin')
   .order('created_at',{ascending:false});

  if(error){
   setNotice(error.message);
  }else{
   setCustomers(data||[]);
   if(!active&&data?.length){
    setActive(data[0].id);
   }
  }
 }

 async function loadMessages(userId){
  const {data,error}=await supabase
   .from('chat_messages')
   .select('*')
   .eq('customer_id',userId)
   .order('created_at',{ascending:true});

  if(error){
   setNotice(error.message);
   return;
  }

  const prepared=await Promise.all(
   (data||[]).map(async m=>{
    if(!m.audio_path)return m;

    const {data:file,error:fileError}=await supabase.storage
     .from('voice-notes')
     .createSignedUrl(m.audio_path,3600);

    return {
     ...m,
     audioUrl:fileError?null:file?.signedUrl
    };
   })
  );

  setMessages(prepared);
 }

 async function auth(signup){
  if(!configured){
   setNotice('Please connect Supabase first.');
   return;
  }

  setBusy(true);
  setNotice('');

  const result=signup
   ?await supabase.auth.signUp({
     email,
     password,
     options:{
      data:{
       full_name:fullName,
       phone
      }
     }
    })
   :await supabase.auth.signInWithPassword({
     email,
     password
    });

  setBusy(false);

  setNotice(
   result.error?.message||
   (signup
    ?'Account created. Check your email if confirmation is enabled.'
    :'Welcome back.')
  );
 }

 async function sendMessage(e){
  e.preventDefault();

  if(!draft.trim()||!active)return;

  setBusy(true);

  const {error}=await supabase
   .from('chat_messages')
   .insert({
    customer_id:active,
    sender_id:session.user.id,
    sender_role:profile.role,
    body:draft.trim()
   });

  setBusy(false);

  if(error){
   setNotice(error.message);
  }else{
   setDraft('');
   loadMessages(active);
   if(profile.role==='admin')loadCustomers();
  }
 }

 async function startRecording(){
  if(!active||busy)return;

  try{
   if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){
    setNotice('Voice recording is not supported by this browser.');
    return;
   }

   const stream=await navigator.mediaDevices.getUserMedia({
    audio:true
   });

   streamRef.current=stream;

   let options={};

   if(MediaRecorder.isTypeSupported('audio/webm')){
    options.mimeType='audio/webm';
   }else if(MediaRecorder.isTypeSupported('audio/mp4')){
    options.mimeType='audio/mp4';
   }

   const recorder=new MediaRecorder(stream,options);
   recorderRef.current=recorder;

   const chunks=[];

   recorder.ondataavailable=(event)=>{
    if(event.data.size>0){
     chunks.push(event.data);
    }
   };

   recorder.onstop=async()=>{
    try{
     setBusy(true);
     setNotice('Sending voice note...');

     const blob=new Blob(chunks,{
      type:recorder.mimeType||'audio/webm'
     });

     const extension=blob.type.includes('mp4')?'m4a':'webm';

     const path=`${active}/${Date.now()}.${extension}`;

     const {error:uploadError}=await supabase.storage
      .from('voice-notes')
      .upload(path,blob,{
       contentType:blob.type
      });

     if(uploadError)throw uploadError;

     const {error:messageError}=await supabase
      .from('chat_messages')
      .insert({
       customer_id:active,
       sender_id:session.user.id,
       sender_role:profile.role,
       body:'',
       message_type:'audio',
       audio_path:path
      });

     if(messageError)throw messageError;

     await loadMessages(active);

     setNotice('Voice note sent successfully!');
    }catch(error){
     setNotice(error.message);
    }finally{
     setBusy(false);

     if(streamRef.current){
      streamRef.current.getTracks().forEach(track=>track.stop());
      streamRef.current=null;
     }
    }
   };

   recorder.start();
   setRecording(true);
   setNotice('Recording... Tap Stop & Send when finished.');
  }catch(error){
   if(streamRef.current){
    streamRef.current.getTracks().forEach(track=>track.stop());
    streamRef.current=null;
   }

   setNotice('Microphone error: '+error.message);
  }
 }

 function stopRecording(){
  if(recorderRef.current?.state==='recording'){
   recorderRef.current.stop();
  }

  setRecording(false);
 }

 async function logout(){
  await supabase.auth.signOut();
  setSession(null);
 }

 const admin=profile?.role==='admin';
 const selected=customers.find(c=>c.id===active);

 function voiceControls(){
  return (
   <>
    <button
     type="button"
     className="secondary"
     disabled={busy||!active||recording}
     onClick={startRecording}
    >
     🎙️ Record voice
    </button>

    {recording&&(
     <button
      type="button"
      className="secondary"
      onClick={stopRecording}
     >
      ⏹ Stop & Send
     </button>
    )}
   </>
  );
 }

 function showMessages(){
  return messages.length===0
   ?<p className="muted">No messages yet. Start the conversation below.</p>
   :messages.map(m=>(
    <div
     key={m.id}
     className={`bubble ${m.sender_role==='admin'?'mine':'theirs'}`}
    >
     {m.body&&<p>{m.body}</p>}

     {m.audio_path&&(
      <div className="voice-message">
       {m.audioUrl
        ?<audio controls preload="none" src={m.audioUrl}/>
        :<small>Audio unavailable. Refresh messages.</small>
       }
      </div>
     )}

     <small>{new Date(m.created_at).toLocaleString()}</small>
    </div>
   ));
 }

 return (
  <div className="app">

   <header>
    <div className="brandmark">GM</div>
    <div>
     <b>GIFTED MIND</b>
     <small>CYBER CAFE PLATFORM</small>
    </div>
    <a
     className="call"
     href={`https://wa.me/${PHONE}?text=Hello%20Gifted%20Mind`}
    >
     WhatsApp
    </a>
   </header>

   <main>
    <section className="hero">
     <span className="eyebrow">
      CUSTOMER CARE • ONLINE SERVICES
     </span>

     <h1>
      How can we<br/>
      <em>help you today?</em>
     </h1>

     <p>
      Chat directly with Gifted Mind Cyber Cafe.
      Ask questions, request assistance and get personal support.
     </p>

     <a className="primary" href="#account">
      Start a chat
     </a>
    </section>

    {!configured&&(
     <div className="alert">
      <b>Preview mode</b><br/>
      Connect Supabase using the included setup guide.
     </div>
    )}

    {!session?(
     <section className="panel" id="account">
      <h2>Customer chat login</h2>

      <p className="muted">
       Create an account to chat with our team,
       or log in to continue your conversation.
      </p>

      <label>Your name (new account)</label>
      <input
       value={fullName}
       onChange={e=>setFullName(e.target.value)}
       placeholder="Enter your name"
      />

      <label>Phone number (new account)</label>
      <input
       value={phone}
       onChange={e=>setPhone(e.target.value)}
       placeholder="e.g. 08012345678"
      />

      <label>Email address</label>
      <input
       type="email"
       value={email}
       onChange={e=>setEmail(e.target.value)}
       placeholder="you@example.com"
      />

      <label>Password</label>
      <input
       type="password"
       value={password}
       onChange={e=>setPassword(e.target.value)}
       placeholder="At least 6 characters"
      />

      <div className="actions">
       <button disabled={busy} onClick={()=>auth(true)}>
        Create account
       </button>

       <button
        className="secondary"
        disabled={busy}
        onClick={()=>auth(false)}
       >
        Log in
       </button>
      </div>
     </section>
    ):(
     <>
      <nav>
       <button className="selected">
        {admin?'Customer inbox':'My chat'}
       </button>

       <button
        className="secondary small"
        onClick={logout}
       >
        Log out
       </button>
      </nav>

      {admin?(
       <section className="panel">
        <h2>Customer messages</h2>

        <p className="muted">
         Select a customer to read and reply to their messages.
        </p>

        <div className="inbox">
         <aside className="customer-list">
          {customers.length===0
           ?<p className="muted">No customers yet.</p>
           :customers.map(c=>(
            <button
             key={c.id}
             className={`customer ${active===c.id?'active':''}`}
             onClick={()=>{
              setActive(c.id);
              loadMessages(c.id);
             }}
            >
             <b>{c.full_name||'Customer'}</b>
             <small>{c.email}</small>
            </button>
           ))
          }
         </aside>

         <div className="chat">
          <div className="chat-head">
           {selected?.full_name||'Select a customer'}
           <small>{selected?.phone||selected?.email||''}</small>
          </div>

          <div className="messages">
           {showMessages()}
          </div>

          <form className="reply" onSubmit={sendMessage}>
           <textarea
            value={draft}
            onChange={e=>setDraft(e.target.value)}
            placeholder="Write your reply..."
            rows="2"
           />

           {voiceControls()}

           <button disabled={busy||!active||!draft.trim()}>
            Send reply
           </button>
          </form>
         </div>
        </div>
       </section>
      ):(
       <section className="panel">
        <h2>
         Hello{profile?.full_name?`, ${profile.full_name}`:''} 👋
        </h2>

        <p className="muted">
         Send us a message below. Our team will reply here.
         Please do not send passwords, OTPs or bank card details.
        </p>

        <div className="chat customer-chat">
         <div className="messages">
          {showMessages()}
         </div>

         <form className="reply" onSubmit={sendMessage}>
          <textarea
           value={draft}
           onChange={e=>setDraft(e.target.value)}
           placeholder="Type your message..."
           rows="2"
          />

          {voiceControls()}

          <button disabled={busy||!draft.trim()}>
           Send message
          </button>
         </form>
        </div>
       </section>
      )}
     </>
    )}

    {notice&&(
     <div className="notice">{notice}</div>
    )}

    <section className="services">
     <h2>Our services</h2>

     <div className="tiles">
      {[
       'JAMB and admission guidance',
       'Online registrations',
       'NIN and profile assistance',
       'Printing, scanning and documents',
       'Forms and application support',
       'General cyber cafe services'
      ].map((s,i)=>(
       <div className="tile" key={s}>
        <span>0{i+1}</span>
        <b>{s}</b>
       </div>
      ))}
     </div>
    </section>
   </main>

   <footer>
    <b>GIFTED MIND CYBER CAFE PLATFORM</b>

    <p>Friendly service. Fast response. Personal support.</p>

    <a href={`https://wa.me/${PHONE}`}>
     0905 973 1754
    </a>

    <small>
     Never share your password, OTP or bank card details in chat.
     JAMB biometric capture must be completed at an officially
     accredited CBT centre.
    </small>
   </footer>
  </div>
 );
}
 
