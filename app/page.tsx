'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

type News = { id: string; title: string; slug: string; excerpt: string | null; content: string; category: string; image_url: string | null; status: 'draft' | 'published'; created_at: string };
const emptyForm = { title: '', category: 'Teknologi', excerpt: '', content: '', status: 'draft' as 'draft' | 'published' };
const slugify = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Date.now().toString(36);

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [news, setNews] = useState<News[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<string | null>(null);
  const [image, setImage] = useState<File | null>(null);
  const [currentImage, setCurrentImage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    let alive = true;
    const init = async () => {
      const { data } = await supabase!.auth.getSession();
      if (alive && data.session?.user) await checkAdmin(data.session.user);
      if (alive) setLoading(false);
    };
    init();
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!alive) return;
      if (session?.user) { setUser(session.user); setTimeout(() => { void checkAdmin(session.user); }, 0); }
      else { setUser(null); setIsAdmin(false); setNews([]); }
    });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, []);

  async function checkAdmin(current: User) {
    if (!supabase) return;
    setUser(current);
    const { data, error } = await supabase.from('admins').select('user_id').eq('user_id', current.id).maybeSingle();
    if (error || !data) { setIsAdmin(false); setMessage('Akun berhasil login, tetapi belum terdaftar sebagai admin. Minta pemilik proyek menambahkan UID akun pada tabel admins.'); return; }
    setIsAdmin(true); setMessage(''); await loadNews();
  }
  async function loadNews() {
    if (!supabase) return;
    const { data, error } = await supabase.from('berita').select('*').order('created_at', { ascending: false });
    if (error) setMessage(error.message); else setNews((data ?? []) as News[]);
  }
  async function login(e: FormEvent) {
    e.preventDefault(); if (!supabase) return;
    setBusy(true); setMessage('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setMessage(error.message);
    setBusy(false);
  }
  async function logout() { await supabase?.auth.signOut(); setForm(emptyForm); setEditing(null); }
  function editItem(item: News) {
    setEditing(item.id); setForm({ title: item.title, category: item.category, excerpt: item.excerpt ?? '', content: item.content, status: item.status }); setCurrentImage(item.image_url); setImage(null); window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function resetForm() { setEditing(null); setForm(emptyForm); setImage(null); setCurrentImage(null); }
  async function saveNews(e: FormEvent) {
    e.preventDefault(); if (!supabase || !user) return;
    if (!form.title.trim() || !form.content.trim()) { setMessage('Judul dan isi berita wajib diisi.'); return; }
    setBusy(true); setMessage(''); let imageUrl = currentImage;
    try {
      if (image) {
        if (!image.type.startsWith('image/')) throw new Error('File harus berupa gambar.');
        if (image.size > 5 * 1024 * 1024) throw new Error('Ukuran foto maksimal 5 MB.');
        const ext = image.name.split('.').pop()?.toLowerCase() || 'jpg';
        const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
        const { error: uploadError } = await supabase.storage.from('berita-images').upload(path, image, { upsert: false, contentType: image.type });
        if (uploadError) throw uploadError;
        imageUrl = supabase.storage.from('berita-images').getPublicUrl(path).data.publicUrl;
      }
      const payload = { title: form.title.trim(), slug: slugify(form.title), category: form.category, excerpt: form.excerpt.trim() || null, content: form.content.trim(), status: form.status, image_url: imageUrl, author_id: user.id, updated_at: new Date().toISOString() };
      const result = editing ? await supabase.from('berita').update(payload).eq('id', editing) : await supabase.from('berita').insert(payload);
      if (result.error) throw result.error;
      setMessage(editing ? 'Berita berhasil diperbarui.' : 'Berita berhasil disimpan.'); resetForm(); await loadNews();
    } catch (err) { setMessage(err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan berita.'); }
    finally { setBusy(false); }
  }
  async function deleteNews(item: News) {
    if (!supabase || !window.confirm(`Hapus berita “${item.title}”?`)) return;
    const { error } = await supabase.from('berita').delete().eq('id', item.id);
    setMessage(error ? error.message : 'Berita berhasil dihapus.'); if (!error) await loadNews();
  }
  const filtered = useMemo(() => news.filter(n => `${n.title} ${n.category}`.toLowerCase().includes(search.toLowerCase())), [news, search]);

  if (!isSupabaseConfigured) return <main className="setup"><div className="setup-card"><div className="brand-mark">A</div><p className="eyebrow">AZRATECH SOLUTION</p><h1>Konfigurasi awal diperlukan</h1><p>Salin file <code>.env.example</code> menjadi <code>.env.local</code>, lalu isi URL proyek dan publishable/anon key dari Supabase.</p><p>Jangan pernah memasukkan <b>service_role</b> atau secret key ke variabel <code>NEXT_PUBLIC_*</code>.</p></div></main>;
  if (loading) return <main className="setup"><p>Memeriksa sesi admin…</p></main>;
  if (!user || !isAdmin) return <main className="login-wrap"><form className="login-card" onSubmit={login}><div className="brand-mark">A</div><p className="eyebrow">AZRATECH SOLUTION</p><h1>Admin Berita</h1><p className="muted">Masuk untuk mengelola publikasi Azratech-News.</p><label>Email admin<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="admin@domain.com" required /></label><label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Masukkan password" required /></label><button className="primary full" disabled={busy}>{busy ? 'Memproses…' : 'Masuk ke Dashboard'}</button>{message && <p className="notice">{message}</p>}<p className="tiny">Akun dibuat melalui Supabase Authentication. Pendaftaran publik tidak disediakan.</p></form></main>;

  return <main className="dashboard"><aside className="sidebar"><div className="brand"><div className="brand-mark small">A</div><div><b>AZRATECH</b><span>NEWS ADMIN</span></div></div><div className="side-label">MENU UTAMA</div><a className="nav active" href="#dashboard">▦　Dashboard</a><a className="nav" href="#editor">✎　Tulis Berita</a><a className="nav" href="#daftar">▤　Daftar Berita</a><div className="side-bottom"><span className="avatar">{user.email?.[0]?.toUpperCase()}</span><div className="account"><b>Administrator</b><span>{user.email}</span></div><button className="logout" onClick={logout} title="Keluar">↪</button></div></aside>
    <section className="main-area"><header className="topbar"><div><p className="eyebrow">CONTENT MANAGEMENT</p><h1>Dashboard Berita</h1></div><div className="top-right"><span className="online-dot"/> Sistem aktif <button className="outline" onClick={logout}>Keluar</button></div></header>
      {message && <div className="notice global-notice">{message}<button onClick={() => setMessage('')}>×</button></div>}
      <div className="stats" id="dashboard"><article className="stat"><span>Total Berita</span><b>{news.length}</b><small>Seluruh konten</small></article><article className="stat"><span>Dipublikasikan</span><b>{news.filter(n => n.status === 'published').length}</b><small>Tayang di website</small></article><article className="stat"><span>Draft</span><b>{news.filter(n => n.status === 'draft').length}</b><small>Belum diterbitkan</small></article></div>
      <section className="panel editor" id="editor"><div className="panel-heading"><div><p className="eyebrow">EDITOR KONTEN</p><h2>{editing ? 'Edit Berita' : 'Tulis Berita Baru'}</h2></div>{editing && <button className="outline" onClick={resetForm}>Batal edit</button>}</div>
        <form onSubmit={saveNews}><div className="form-grid"><label className="wide">Judul berita<input value={form.title} onChange={e => setForm({...form, title:e.target.value})} placeholder="Masukkan judul berita yang menarik" required /></label><label>Kategori<select value={form.category} onChange={e => setForm({...form, category:e.target.value})}><option>Teknologi</option><option>Digital</option><option>Jaringan & Infrastruktur</option><option>Keamanan Siber</option><option>Tips & Tutorial</option><option>Berita Perusahaan</option></select></label><label>Status publikasi<select value={form.status} onChange={e => setForm({...form, status:e.target.value as 'draft'|'published'})}><option value="draft">Draft</option><option value="published">Publikasikan</option></select></label><label className="wide">Ringkasan berita<textarea rows={2} value={form.excerpt} onChange={e => setForm({...form, excerpt:e.target.value})} placeholder="Ringkasan singkat untuk cuplikan berita…" /></label><label className="wide">Isi berita<textarea rows={8} value={form.content} onChange={e => setForm({...form, content:e.target.value})} placeholder="Tulis isi berita di sini…" required /></label><label className="wide">Foto utama <span className="hint">JPG, PNG, WebP — maksimal 5 MB</span><input className="file-input" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={e => setImage(e.target.files?.[0] ?? null)} />{image && <span className="hint">Dipilih: {image.name}</span>}{!image && currentImage && <span className="hint">Foto saat ini tersimpan. Pilih foto baru untuk menggantinya.</span>}</label></div><div className="form-actions"><button className="primary" disabled={busy}>{busy ? 'Menyimpan…' : editing ? 'Simpan Perubahan' : 'Simpan Berita'}</button><button type="button" className="outline" onClick={resetForm}>Kosongkan</button></div></form>
      </section>
      <section className="panel list-panel" id="daftar"><div className="panel-heading"><div><p className="eyebrow">DATABASE KONTEN</p><h2>Daftar Berita</h2></div><input className="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Cari judul atau kategori…" /></div><div className="table-wrap"><table><thead><tr><th>BERITA</th><th>KATEGORI</th><th>TANGGAL</th><th>STATUS</th><th>AKSI</th></tr></thead><tbody>{filtered.map(item => <tr key={item.id}><td><div className="news-cell">{item.image_url ? <img src={item.image_url} alt="" /> : <div className="image-placeholder">▧</div>}<div><b>{item.title}</b><small>{item.slug}</small></div></div></td><td>{item.category}</td><td>{new Date(item.created_at).toLocaleDateString('id-ID')}</td><td><span className={`status ${item.status}`}>{item.status === 'published' ? 'Tayang' : 'Draft'}</span></td><td><div className="actions"><button className="action edit" onClick={() => editItem(item)}>Edit</button><button className="action delete" onClick={() => deleteNews(item)}>Hapus</button></div></td></tr>)}{filtered.length === 0 && <tr><td colSpan={5} className="empty">Belum ada berita. Mulai tulis berita pertama Anda.</td></tr>}</tbody></table></div></section>
      <footer>© {new Date().getFullYear()} Azratech Solution · Admin Content Management</footer>
    </section></main>;
}
