
import React, {useEffect, useState} from 'react';
import {supabase, configured} from './supabase';

export default function App() {
  const [session,setSession] = useState(null);
  const [profile,setProfile] = useState(null);
  const [profiles,setProfiles] = useState([]);
  const [posts,setPosts] = useState([]);
  const [friends,setFriends] = useState([]);
  const [tab,setTab] = useState('Home');
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [name,setName] = useState('');
  const [draft,setDraft] = useState('');
  const [photo,setPhoto] = useState(null);
  const [chatUser,setChatUser] = useState(null);
  const [messages,setMessages] = useState([]);
  const [message,setMessage] = useState('');
  const [notice,setNotice] = useState('');
  const [busy,setBusy] = useState(false);

  useEffect(()=>{
    if(!configured) return;
    supabase.auth.getSession().then(({data})=>setSession(data.session));
    const {data:{subscription}} =
      supabase.auth.onAuthStateChange((_event,s)=>setSession(s));
    return ()=>subscription.unsubscribe();
  },[]);

  useEffect(()=>{
    if(session) loadData();
    else {
      setProfile(null);
      setPosts([]);
      setProfiles([]);
    }
  },[session]);

  async function loadData(){
    const {data:p} = await supabase.from('profiles')
      .select('*').eq('id',session.user.id).single();
    setProfile(p);
    await loadPosts();
    await loadPeople();
    await loadFriends();
  }

  async function loadPosts(){
    const {data,error} = await supabase.from('posts')
      .select('*').order('created_at',{ascending:false});
    if(error){setNotice(error.message);return;}
    setPosts(data||[]);
  }

  async function loadPeople(){
    const {data,error} = await supabase.from('profiles')
      .select('id,full_name,email')
      .neq('id',session.user.id);
    if(!error)setProfiles(data||[]);
  }

  async function loadFriends(){
    const {data,error} = await supabase.from('friendships')
      .select('*')
      .or(`sender_id.eq.${session.user.id},receiver_id.eq.${session.user.id}`);
    if(!error)setFriends(data||[]);
  }

  async function signup(){
    if(!email||!password||!name){setNotice('Fill in all fields.');return;}
    setBusy(true);
    const {error} = await supabase.auth.signUp({
      email,password,
      options:{data:{full_name:name}}
    });
    setBusy(false);
    setNotice(error?.message||'Account created. Check your email if verification is required.');
  }

  async function login(){
    setBusy(true);
    const {error} = await supabase.auth.signInWithPassword({email,password});
    setBusy(false);
    setNotice(error?.message||'Welcome back!');
  }

  async function createPost(){
    if(!draft.trim()&&!photo)return;
    setBusy(true);
    let image_url=null;

    if(photo){
      const path=`${session.user.id}/${Date.now()}-${photo.name}`;
      const {error:uploadError} = await supabase.storage
        .from('social-photos').upload(path,photo);
      if(uploadError){setNotice(uploadError.message);setBusy(false);return;}
      const {data} = supabase.storage.from('social-photos').getPublicUrl(path);
      image_url=data.publicUrl;
    }

    const {error} = await supabase.from('posts').insert({
      user_id:session.user.id,
      body:draft.trim(),
      image_url
    });
    setBusy(false);
    if(error)setNotice(error.message);
    else {
      setDraft('');
      setPhoto(null);
      setNotice('Post published!');
      loadPosts();
    }
  }

  async function likePost(postId){
    const {data} = await supabase.from('post_likes')
      .select('id').eq('post_id',postId)
      .eq('user_id',session.user.id).maybeSingle();

    if(data){
      await supabase.from('post_likes').delete().eq('id',data.id);
    }else{
      const {error} = await supabase.from('post_likes').insert({
        post_id:postId,user_id:session.user.id
      });
      if(error)setNotice(error.message);
    }
    loadPosts();
  }

  async function addFriend(userId){
    const {error} = await supabase.from('friendships').insert({
      sender_id:session.user.id,
      receiver_id:userId,
      status:'pending'
    });
    setNotice(error?.message||'Friend request sent!');
    loadFriends();
  }

  async function acceptFriend(id){
    const {error} = await supabase.from('friendships')
      .update({status:'accepted'}).eq('id',id);
    setNotice(error?.message||'Friend request accepted!');
    loadFriends();
  }

  async function comment(postId){
    const value=prompt('Write your comment:');
    if(!value?.trim())return;
    const {error} = await supabase.from('post_comments').insert({
      post_id:postId,
      user_id:session.user.id,
      body:value.trim()
    });
    setNotice(error?.message||'Comment added!');
  }

  async function openChat(person){
    setChatUser(person);
    setTab('Messages');
    await loadMessages(person.id);
  }

  async function loadMessages(userId){
    const {data,error} = await supabase.from('direct_messages')
      .select('*')
      .or(
        `and(sender_id.eq.${session.user.id},receiver_id.eq.${userId}),and(sender_id.eq.${userId},receiver_id.eq.${session.user.id})`
      ).order('created_at',{ascending:true});
    if(error)setNotice(error.message);
    else setMessages(data||[]);
  }

  async function sendMessage(){
    if(!message.trim()||!chatUser)return;
    const {error} = await supabase.from('direct_messages').insert({
      sender_id:session.user.id,
      receiver_id:chatUser.id,
      body:message.trim()
    });
    if(error)setNotice(error.message);
    else {
      setMessage('');
      loadMessages(chatUser.id);
    }
  }

  async function logout(){
    await supabase.auth.signOut();
    setSession(null);
  }

  const isFriend=(id)=>friends.some(f=>
    f.status==='accepted' &&
    (f.sender_id===id||f.receiver_id===id)
  );

  if(!configured)return <main style={styles.page}>Connect Supabase first.</main>;

  if(!session)return (
    <main style={styles.page}>
      <section style={styles.auth}>
        <h1>GIFTED MIND CONNECT</h1>
        <p>Connect. Share. Chat. Grow.</p>
        <input style={styles.input} placeholder="Full name (for registration)"
          value={name} onChange={e=>setName(e.target.value)}/>
        <input style={styles.input} placeholder="Email"
          value={email} onChange={e=>setEmail(e.target.value)}/>
        <input style={styles.input} type="password" placeholder="Password"
          value={password} onChange={e=>setPassword(e.target.value)}/>
        <button style={styles.button} onClick={signup} disabled={busy}>Create account</button>
        <button style={styles.secondary} onClick={login} disabled={busy}>Log in</button>
        <p>{notice}</p>
      </section>
    </main>
  );

  return (
    <main style={styles.page}>
      <header style={styles.header}>
        <div>
          <h2>GIFTED MIND</h2>
          <small>CONNECT</small>
        </div>
        <button style={styles.logout} onClick={logout}>Log out</button>
      </header>

      <nav style={styles.nav}>
        {['Home','People','Friends','Messages','Profile'].map(t=>
          <button key={t} style={tab===t?styles.active:styles.navButton}
            onClick={()=>setTab(t)}>{t}</button>
        )}
      </nav>

      {notice&&<p style={styles.notice}>{notice}</p>}

      {tab==='Home'&&<>
        <section style={styles.card}>
          <h3>What's on your mind?</h3>
          <textarea style={styles.textarea} value={draft}
            onChange={e=>setDraft(e.target.value)}
            placeholder="Share something with everyone..."/>
          <input type="file" accept="image/*"
            onChange={e=>setPhoto(e.target.files?.[0]||null)}/>
          <button style={styles.button} onClick={createPost} disabled={busy}>
            Publish post
          </button>
        </section>

        {posts.map(post=>
          <article style={styles.card} key={post.id}>
            <b>{profiles.find(p=>p.id===post.user_id)?.full_name||'Member'}</b>
            <p>{post.body}</p>
            {post.image_url&&<img src={post.image_url} style={styles.photo} alt="Post"/>}
            <button style={styles.secondary} onClick={()=>likePost(post.id)}>♥ Like</button>
            <button style={styles.secondary} onClick={()=>comment(post.id)}>Comment</button>
          </article>
        )}
      </>}

      {tab==='People'&&<section style={styles.card}>
        <h2>Discover people</h2>
        {profiles.map(person=><div style={styles.person} key={person.id}>
          <div><b>{person.full_name||'Member'}</b><p>{person.email}</p></div>
          <button style={styles.button} onClick={()=>addFriend(person.id)}>Add friend</button>
          <button style={styles.secondary} onClick={()=>openChat(person)}>Message</button>
        </div>)}
      </section>}

      {tab==='Friends'&&<section style={styles.card}>
        <h2>Friend requests and friends</h2>
        {friends.map(f=>{
          const other=f.sender_id===session.user.id?f.receiver_id:f.sender_id;
          const person=profiles.find(p=>p.id===other);
          return <div style={styles.person} key={f.id}>
            <b>{person?.full_name||'Member'}</b>
            {f.status==='pending'&&f.receiver_id===session.user.id?
              <button style={styles.button} onClick={()=>acceptFriend(f.id)}>Accept</button>:
              <span>{f.status}</span>}
            {f.status==='accepted'&&person&&
              <button style={styles.secondary} onClick={()=>openChat(person)}>Message</button>}
          </div>;
        })}
      </section>}

      {tab==='Messages'&&<section style={styles.card}>
        <h2>Private messages</h2>
        {!chatUser?<p>Choose someone from Discover people to start chatting.</p>:<>
          <h3>{chatUser.full_name}</h3>
          <div style={styles.messageBox}>
            {messages.map(m=><p key={m.id} style={{
              textAlign:m.sender_id===session.user.id?'right':'left'
            }}>{m.body}</p>)}
          </div>
          <textarea style={styles.textarea} value={message}
            onChange={e=>setMessage(e.target.value)} placeholder="Write a message..."/>
          <button style={styles.button} onClick={sendMessage}>Send</button>
        </>}
      </section>}

      {tab==='Profile'&&<section style={styles.card}>
        <h2>My profile</h2>
        <h3>{profile?.full_name||session.user.email}</h3>
        <p>{session.user.email}</p>
        <p>Welcome to Gifted Mind Connect!</p>
      </section>}

      <footer style={styles.footer}>GIFTED MIND CONNECT · Connect. Share. Chat. Grow.</footer>
    </main>
  );
}

const styles={
  page:{fontFamily:'Arial,sans-serif',background:'#f1f4f8',minHeight:'100vh',color:'#18243a',padding:'14px',maxWidth:'850px',margin:'auto'},
  header:{background:'#102b50',color:'white',padding:'18px',borderRadius:'14px',display:'flex',justifyContent:'space-between',alignItems:'center'},
  auth:{background:'white',padding:'25px',borderRadius:'15px',margin:'50px auto',maxWidth:'420px',textAlign:'center'},
  input:{display:'block',width:'100%',padding:'13px',margin:'12px 0',boxSizing:'border-box',border:'1px solid #ccd3df',borderRadius:'8px'},
  textarea:{width:'100%',minHeight:'75px',padding:'12px',boxSizing:'border-box',margin:'10px 0',border:'1px solid #ccd3df',borderRadius:'8px'},
  button:{background:'#1264bd',color:'white',border:0,padding:'11px 16px',borderRadius:'8px',margin:'5px',cursor:'pointer'},
  secondary:{background:'#e6edf6',color:'#183653',border:0,padding:'10px 14px',borderRadius:'8px',margin:'5px',cursor:'pointer'},
  logout:{background:'#dce7f4',border:0,padding:'10px',borderRadius:'8px'},
  nav:{display:'flex',gap:'5px',overflowX:'auto',margin:'15px 0'},
  navButton:{padding:'10px',border:0,borderRadius:'8px',background:'#dce5f0',whiteSpace:'nowrap'},
  active:{padding:'10px',border:0,borderRadius:'8px',background:'#1264bd',color:'white',whiteSpace:'nowrap'},
  card:{background:'white',padding:'17px',borderRadius:'13px',margin:'14px 0',boxShadow:'0 2px 8px #0000000a'},
  person:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:'8px',flexWrap:'wrap',borderBottom:'1px solid #eee',padding:'12px 0'},
  photo:{width:'100%',maxHeight:'420px',objectFit:'cover',borderRadius:'10px',marginTop:'10px'},
  messageBox:{background:'#f4f6fa',padding:'12px',minHeight:'120px',maxHeight:'300px',overflowY:'auto'},
  notice:{background:'#fff2ce',padding:'10px',borderRadius:'8px'},
  footer:{textAlign:'center',padding:'25px',color:'#667'},
};

 
