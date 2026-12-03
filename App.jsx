import React, { useEffect, useState } from 'react'
import { supabase, configured } from './supabase'
import { Home, Users, PlusSquare, CalendarDays, LogOut, GraduationCap, MessageCircle, Heart, Send, Menu, X } from 'lucide-react'

const years = Array.from({length: 60}, (_,i) => String(new Date().getFullYear()-i))
export default function App() {
  const [session,setSession] = useState(null)
  const [profile,setProfile] = useState(null)
  const [tab,setTab] = useState('home')
  const [posts,setPosts] = useState([])
  const [members,setMembers] = useState([])
  const [loading,setLoading] = useState(false)
  const [authMode,setAuthMode] = useState('signup')
  const [name,setName] = useState('')
  const [year,setYear] = useState('')
  const [email,setEmail] = useState('')
  const [password,setPassword] = useState('')
  const [body,setBody] = useState('')
  const [notice,setNotice] = useState('')
  const [mobileMenu,setMobileMenu] = useState(false)

  useEffect(() => {
    if (!configured) return
    supabase.auth.getSession().then(({data}) => setSession(data.session))
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event,s) => setSession(s))
    return () => subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (!session) { setProfile(null); return }
    loadProfile()
  }, [session])
  useEffect(() => {
    if (session) { loadPosts(); loadMembers() }
  }, [session,tab])
  async function loadProfile() {
    const {data} = await supabase.from('profiles').select('*').eq('id',session.user.id).maybeSingle()
    if (data) { setProfile(data); setName(data.full_name || ''); setYear(data.graduation_year || '') }
    else {
      const meta = session.user.user_metadata || {}
      const row = {id:session.user.id, full_name:meta.full_name || session.user.email?.split('@')[0] || 'Alumni', graduation_year:meta.graduation_year || null}
      const {data:created} = await supabase.from('profiles').upsert(row).select().single()
      setProfile(created || row)
    }
  }
  async function loadPosts() {
    setLoading(true)
    const {data,error} = await supabase.from('posts').select('id,body,created_at,author_id,profiles(full_name,graduation_year)').order('created_at',{ascending:false}).limit(50)
    if (!error) setPosts(data || [])
    setLoading(false)
  }
  async function loadMembers() {
    const {data} = await supabase.from('profiles').select('id,full_name,graduation_year,created_at').order('full_name').limit(100)
    setMembers(data || [])
  }
  async function authenticate(e) {
    e.preventDefault(); setNotice('')
    if (!configured) return
    setLoading(true)
    if (authMode === 'signup') {
      const {data,error} = await supabase.auth.signUp({email,password,options:{data:{full_name:name,graduation_year:year || null}}})
      if (error) setNotice(error.message)
      else if (data.session) setNotice('Welcome to the alumni community!')
      else setNotice('Registration successful. Check your email if email confirmation is enabled.')
    } else {
      const {error} = await supabase.auth.signInWithPassword({email,password})
      if (error) setNotice(error.message)
    }
    setLoading(false)
  }
  async function publish(e) {
    e.preventDefault()
    if (!body.trim()) return
    const {error} = await supabase.from('posts').insert({author_id:session.user.id,body:body.trim()})
    if (error) setNotice(error.message)
    else { setBody(''); setNotice('Your post has been published.'); loadPosts() }
  }
  async function saveProfile(e) {
    e.preventDefault()
    const {error} = await supabase.from('profiles').upsert({id:session.user.id,full_name:name.trim(),graduation_year:year || null})
    setNotice(error ? error.message : 'Profile saved.')
    if (!error) { loadProfile(); loadMembers() }
  }
  async function like(postId) {
    const {error} = await supabase.from('likes').insert({post_id:postId,user_id:session.user.id})
    if (error && !error.message.toLowerCase().includes('duplicate')) setNotice(error.message)
    loadPosts()
  }
  async function signOut() { await supabase.auth.signOut(); setTab('home') }

  if (!configured) return <div className="setup"><div className="brand-mark">M</div><p className="eyebrow">ALUMNI ASSOCIATION</p><h1>MASIFA COMMUNITY<br/>GRAMMAR SCHOOL</h1><p className="tagline">One School. One Family. One Legacy.</p><div className="setup-card"><h2>Website starter is ready</h2><p>To activate registration, posts and the alumni directory, connect this website to its own Supabase project.</p><ol><li>Create a new Supabase project for Masifa Alumni.</li><li>Run the SQL in <code>supabase/schema.sql</code> in the Supabase SQL Editor.</li><li>Copy <code>.env.example</code> to <code>.env</code> and add the new project's URL and publishable key.</li></ol><p className="muted">Do not use your Gifted Mind secret/service-role key in this website.</p></div></div>

  if (!session) return <div className="auth-shell"><header className="hero"><div className="brand-mark">M</div><p className="eyebrow">ALUMNI ASSOCIATION</p><h1>MASIFA COMMUNITY<br/>GRAMMAR SCHOOL</h1><p className="tagline">One School. One Family. One Legacy.</p><p className="intro">Reconnect with classmates, share memories and help build our alumni community.</p></header><form className="auth-card" onSubmit={authenticate}><div className="tabs"><button type="button" className={authMode==='signup'?'active':''} onClick={()=>setAuthMode('signup')}>Create account</button><button type="button" className={authMode==='login'?'active':''} onClick={()=>setAuthMode('login')}>Log in</button></div><h2>{authMode==='signup'?'Join the alumni community':'Welcome back'}</h2>{authMode==='signup' && <><label>Full name<input required value={name} onChange={e=>setName(e.target.value)} placeholder="Enter your full name"/></label><label>Year of graduation<select value={year} onChange={e=>setYear(e.target.value)}><option value="">Choose year (optional)</option>{years.map(y=><option key={y}>{y}</option>)}</select></label></>}<label>Email address<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label><label>Password<input required minLength="6" type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 6 characters"/></label><button className="primary full" disabled={loading}>{loading?'Please wait…':authMode==='signup'?'Create my account':'Log in'}</button>{notice && <p className="notice">{notice}</p>}<p className="small muted">Registration is open to everyone. Please use your real name so old classmates can find you.</p></form><footer>© {new Date().getFullYear()} Masifa Community Grammar School Alumni</footer></div>

  return <div className="app-shell"><header className="topbar"><div className="mini-brand"><span className="mini-mark">M</span><div><b>MASIFA ALUMNI</b><small>One School. One Family.</small></div></div><button className="menu-button" onClick={()=>setMobileMenu(!mobileMenu)}>{mobileMenu?<X/>:<Menu/>}</button><nav className={mobileMenu?'open':''}>{[['home','Home',Home],['members','Alumni',Users],['events','Events',CalendarDays],['profile','My profile',GraduationCap]].map(([id,label,Icon])=><button key={id} className={tab===id?'selected':''} onClick={()=>{setTab(id);setMobileMenu(false)}}><Icon size={17}/>{label}</button>)}<button onClick={signOut}><LogOut size={17}/>Sign out</button></nav></header>
  <main className="main"><section className="welcome"><p className="eyebrow">WELCOME TO YOUR ALUMNI COMMUNITY</p><h1>Good to see you, {profile?.full_name?.split(' ')[0] || 'Alumni'}.</h1><p>Stay connected to the people and memories that make Masifa special.</p></section>
  {notice && <div className="notice banner">{notice}<button onClick={()=>setNotice('')}>×</button></div>}
  {tab==='home' && <><form className="composer" onSubmit={publish}><div className="composer-head"><div className="avatar">{profile?.full_name?.[0] || 'A'}</div><b>Share something with the alumni</b></div><textarea value={body} onChange={e=>setBody(e.target.value)} placeholder="Share a memory, update or announcement…" rows="3"/><div className="composer-foot"><span className="muted small">Keep it friendly and respectful.</span><button className="primary" disabled={!body.trim()}><Send size={16}/> Publish post</button></div></form><div className="section-heading"><h2>Community feed</h2><button className="text-button" onClick={loadPosts}>Refresh</button></div>{loading?<p className="muted">Loading posts…</p>:posts.length===0?<div className="empty"><MessageCircle size={28}/><h3>Start the conversation</h3><p>No posts yet. Be the first to share an update with fellow alumni.</p></div>:posts.map(p=><article className="post" key={p.id}><div className="post-author"><div className="avatar">{p.profiles?.full_name?.[0]||'A'}</div><div><b>{p.profiles?.full_name||'Alumni member'}</b><small>{p.profiles?.graduation_year?`Class of ${p.profiles.graduation_year} · `:''}{new Date(p.created_at).toLocaleString()}</small></div></div><p className="post-body">{p.body}</p><div className="post-actions"><button onClick={()=>like(p.id)}><Heart size={17}/> Like</button></div></article>)}</>}
  {tab==='members' && <><div className="section-heading"><h2>Find your classmates</h2><span className="muted small">{members.length} members shown</span></div><div className="member-grid">{members.map(m=><article className="member" key={m.id}><div className="avatar large">{m.full_name?.[0]||'A'}</div><b>{m.full_name}</b><span className="muted small">{m.graduation_year?`Class of ${m.graduation_year}`:'Graduation year not added'}</span></article>)}</div>{members.length===0&&<div className="empty">No alumni have joined yet.</div>}</>}
  {tab==='events' && <div className="empty"><CalendarDays size={30}/><h2>Alumni events</h2><p>Reunions and community events will be announced here.</p><p className="muted small">An administrator can publish event details as this section is expanded.</p></div>}
  {tab==='profile' && <form className="profile-form" onSubmit={saveProfile}><h2>Your alumni profile</h2><label>Full name<input required value={name} onChange={e=>setName(e.target.value)}/></label><label>Year of graduation<select value={year} onChange={e=>setYear(e.target.value)}><option value="">Not specified</option>{years.map(y=><option key={y}>{y}</option>)}</select></label><label>Email address<input disabled value={session.user.email||''}/></label><button className="primary">Save profile</button></form>}
  </main><footer>© {new Date().getFullYear()} Masifa Community Grammar School Alumni · One School. One Family. One Legacy.</footer></div>
}
