import React, { useState, useEffect, useMemo, useRef } from 'react';
import Icon from './Icon';
import ConfirmModal from './ConfirmModal';
import ActionMenu from './ActionMenu';

const STORAGE_KEY = 'dashboard_it_password_manager';

const TYPES = ['File Server', 'System', 'Web', 'Router', 'CCTV', 'Email'];
const LOGIN_TYPES = ['Password', 'SSH Key', 'Token / API Key', 'Certificate', 'SSO / OAuth'];

const TYPE_COLORS = {
  'File Server': { color: 'var(--info)', bg: 'rgba(59,130,246,0.12)' },
  'System': { color: 'var(--accent)', bg: 'rgba(99,102,241,0.12)' },
  'Web': { color: 'var(--success)', bg: 'rgba(16,185,129,0.12)' },
  'Router': { color: 'var(--warning)', bg: 'rgba(251,191,36,0.12)' },
  'CCTV': { color: '#ec4899', bg: 'rgba(236,72,153,0.12)' },
  'Email': { color: '#14b8a6', bg: 'rgba(20,184,166,0.12)' },
  'Lainnya': { color: 'var(--text-muted)', bg: 'var(--hover)' },
};

const LABEL = { fontSize: 11, color: 'var(--text-muted)', fontWeight: 700, display: 'block', marginBottom: 7 };
const LINK_BTN = {
  background: 'transparent', border: 'none', color: 'var(--accent)', cursor: 'pointer',
  fontSize: 11.5, fontWeight: 700, fontFamily: 'inherit', padding: 0,
};
const LINK_BTN_DANGER = { ...LINK_BTN, color: 'var(--danger)' };

const uid = () => {
  try { if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID(); } catch (e) {}
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
};

const emptyRow = () => ({
  _key: uid(), type: 'File Server', typeCustom: '', group: '',
  loginType: 'Password', loginTypeCustom: '', address: '',
  username: '', password: '', note: '',
});

function loadEntries() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) { return []; }
}

// ── CSV helpers (tanpa dependency tambahan) ──────────────────────────────────
function parseCSV(text) {
  const src = String(text || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [], field = '', inQuotes = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.some(v => String(v ?? '').trim() !== ''));
}

const norm = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const ALIASES = {
  type: ['type', 'tipe', 'jenis', 'kategori', 'category'],
  typeCustom: ['typecustom', 'tipeother', 'other type', 'jenislain'],
  group: ['group', 'grup', 'kelompok'],
  loginType: ['logintype', 'login', 'tipelogin', 'metodelogin', 'auth', 'authentication'],
  loginTypeCustom: ['logintypecustom', 'loginother', 'metodelain'],
  address: ['address', 'alamat', 'host', 'ip', 'url', 'target', 'server'],
  username: ['username', 'user', 'akun'],
  password: ['password', 'pass', 'pwd', 'katasandi'],
  note: ['note', 'notes', 'catatan', 'keterangan', 'remark', 'remarks'],
};
const HEADER_MAP = new Map();
Object.entries(ALIASES).forEach(([field, names]) => names.forEach(n => HEADER_MAP.set(norm(n), field)));

function normalizeType(value, known) {
  const val = String(value ?? '').trim();
  if (!val) return { value: known[0], custom: '' };
  const found = known.find(k => k.toLowerCase() === val.toLowerCase());
  if (found) return { value: found, custom: '' };
  return { value: 'Lainnya', custom: val };
}

function rowsToEntries(rows) {
  if (!rows.length) return { entries: [], skipped: 0 };
  const headers = rows[0].map(h => HEADER_MAP.get(norm(h)) || null);
  const entries = [];
  let skipped = 0;
  rows.slice(1).forEach(cells => {
    const raw = {};
    headers.forEach((field, i) => { if (field) raw[field] = String(cells[i] ?? '').trim(); });
    if (!Object.values(raw).some(v => v)) { skipped++; return; }
    const t = normalizeType(raw.type, TYPES);
    const l = normalizeType(raw.loginType, LOGIN_TYPES);
    entries.push({
      id: uid(),
      type: t.value,
      typeCustom: raw.typeCustom || t.custom,
      group: raw.group || '',
      loginType: l.value,
      loginTypeCustom: raw.loginTypeCustom || l.custom,
      address: raw.address || '',
      username: raw.username || '',
      password: raw.password || '',
      note: raw.note || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  });
  return { entries, skipped };
}

const csvEscape = v => `"${String(v ?? '').replace(/"/g, '""')}"`;

function makePassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*';
  let out = '';
  const len = 16;
  try {
    const buf = new Uint32Array(len);
    (globalThis.crypto || window.crypto).getRandomValues(buf);
    for (let i = 0; i < len; i++) out += chars[buf[i] % chars.length];
  } catch (e) {
    for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export default function PasswordManagerPage() {
  const [entries, setEntries] = useState(loadEntries);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [groupFilter, setGroupFilter] = useState('all');
  const [visible, setVisible] = useState({});
  const [toast, setToast] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [rows, setRows] = useState([emptyRow()]);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [importPreview, setImportPreview] = useState(null);
  const fileRef = useRef(null);
  const toastTimer = useRef(null);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(entries)); } catch (e) {}
  }, [entries]);

  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const notify = (msg) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 2400);
  };

  const groups = useMemo(
    () => Array.from(new Set(entries.map(e => e.group).filter(Boolean))).sort((a, b) => a.localeCompare(b)),
    [entries]
  );

  const filtered = useMemo(() => {
    const q = norm(search);
    return entries.filter(e => {
      if (typeFilter !== 'all' && e.type !== typeFilter) return false;
      if (groupFilter !== 'all' && e.group !== groupFilter) return false;
      if (!q) return true;
      return [e.type, e.typeCustom, e.group, e.loginType, e.address, e.username, e.note]
        .some(v => norm(v).includes(q));
    });
  }, [entries, search, typeFilter, groupFilter]);

  const openAdd = () => {
    setEditingId(null); setRows([emptyRow()]); setFormError(''); setShowForm(true);
  };

  const openEdit = (e) => {
    setEditingId(e.id);
    setRows([{
      _key: uid(), type: e.type || 'File Server', typeCustom: e.typeCustom || '',
      group: e.group || '', loginType: e.loginType || 'Password',
      loginTypeCustom: e.loginTypeCustom || '', address: e.address || '',
      username: e.username || '', password: e.password || '', note: e.note || '',
    }]);
    setFormError(''); setShowForm(true);
  };

  const setRowField = (idx, key, val) =>
    setRows(prev => prev.map((r, i) => (i === idx ? { ...r, [key]: val } : r)));

  const addRow = () => setRows(prev => [...prev, emptyRow()]);
  const removeRow = (idx) => setRows(prev => prev.filter((_, i) => i !== idx));

  const save = () => {
    const clean = rows.map(r => ({
      ...r,
      type: r.type === 'Lainnya' ? (r.typeCustom.trim() ? 'Lainnya' : '') : r.type,
      loginType: r.loginType === 'Lainnya' ? (r.loginTypeCustom.trim() ? 'Lainnya' : '') : r.loginType,
      address: (r.address || '').trim(),
      username: (r.username || '').trim(),
    }));
    const bad = clean.findIndex(r => !r.type || (!r.address && !r.username));
    if (bad >= 0) {
      setFormError(`Baris ${bad + 1}: Type dan (Address atau Username) wajib diisi.`);
      return;
    }
    setSaving(true);
    const now = new Date().toISOString();
    if (editingId) {
      const r = clean[0];
      setEntries(prev => prev.map(e => (e.id === editingId ? { ...e, ...r, id: editingId, updatedAt: now } : e)));
      notify('Data diperbarui');
    } else {
      const added = clean.map(r => ({ ...r, id: uid(), createdAt: now, updatedAt: now }));
      setEntries(prev => [...prev, ...added]);
      notify(`${added.length} password ditambahkan`);
    }
    setSaving(false); setShowForm(false);
  };

  const doDelete = () => {
    setEntries(prev => prev.filter(e => e.id !== confirm.id));
    setConfirm(null);
    notify('Data dihapus');
  };

  const copy = async (value, label) => {
    try {
      await navigator.clipboard.writeText(value || '');
      notify(`${label} disalin ke clipboard`);
    } catch (e) { notify('Gagal menyalin — izinkan akses clipboard'); }
  };

  const handleFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const rowsParsed = parseCSV(reader.result);
      if (rowsParsed.length < 2) { notify('CSV kosong atau tidak ada header + data'); return; }
      const parsed = rowsToEntries(rowsParsed);
      if (!parsed.entries.length) { notify('Tidak ada baris valid yang bisa diimpor'); return; }
      setImportPreview(parsed);
    };
    reader.onerror = () => notify('Gagal membaca file CSV');
    reader.readAsText(file, 'UTF-8');
  };

  const commitImport = () => {
    setEntries(prev => [...prev, ...importPreview.entries]);
    notify(`${importPreview.entries.length} baris diimpor${importPreview.skipped ? `, ${importPreview.skipped} dilewati` : ''}`);
    setImportPreview(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const exportCSV = () => {
    if (!filtered.length) { notify('Tidak ada data untuk diekspor'); return; }
    if (!window.confirm('Export CSV akan berisi PASSWORD dalam teks biasa. Simpan file di tempat aman. Lanjutkan?')) return;
    const header = ['Type', 'Group', 'Login Type', 'Address', 'Username', 'Password', 'Note'];
    const lines = [header.map(csvEscape).join(',')];
    filtered.forEach(e => {
      const type = e.type === 'Lainnya' ? (e.typeCustom || 'Lainnya') : e.type;
      const login = e.loginType === 'Lainnya' ? (e.loginTypeCustom || 'Lainnya') : e.loginType;
      lines.push([type, e.group, login, e.address, e.username, e.password, e.note].map(csvEscape).join(','));
    });
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `password-manager-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
    notify('CSV diunduh');
  };

  const typeOptions = Array.from(new Set([...TYPES, 'Lainnya', ...entries.map(e => e.type).filter(Boolean)]));
  const loginOptions = Array.from(new Set([
    ...LOGIN_TYPES,
    'Lainnya',
    ...entries.map(e => e.loginType).filter(Boolean),
  ]));

  return (
    <main className="max-w-screen-2xl mx-auto px-4 py-6 space-y-6"
      onDragOver={e => e.preventDefault()}
      onDrop={e => { e.preventDefault(); handleFile(e.dataTransfer.files?.[0]); }}>

      {/* Toolbar */}
      <div className="card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <input className="input toolbar-search" style={{ width: 230, maxWidth: '100%' }}
            placeholder="Cari type / group / address / user..." value={search} onChange={e => setSearch(e.target.value)} />
          <select className="input toolbar-select" style={{ width: 150 }} value={typeFilter} onChange={e => setTypeFilter(e.target.value)}>
            <option value="all">Semua Type</option>
            {typeOptions.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          <select className="input toolbar-select" style={{ width: 160 }} value={groupFilter} onChange={e => setGroupFilter(e.target.value)}>
            <option value="all">Semua Group</option>
            {groups.map(g => <option key={g} value={g}>{g}</option>)}
          </select>
          <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>
            {filtered.length} / {entries.length} entri
          </span>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <input ref={fileRef} type="file" accept=".csv,text/csv,text/plain" style={{ display: 'none' }}
            onChange={e => handleFile(e.target.files?.[0])} />
          <button className="btn-ghost" style={{ fontSize: 11, padding: '8px 14px' }}
            onClick={() => fileRef.current?.click()}>⬆ Import CSV</button>
          <button className="btn-ghost" style={{ fontSize: 11, padding: '8px 14px' }} onClick={exportCSV}>⬇ Export CSV</button>
          <button className="btn-primary" style={{ fontSize: 11, padding: '8px 14px' }} onClick={openAdd}>+ Tambah Password</button>
        </div>
      </div>

      <div style={{ fontSize: 10.5, color: 'var(--text-faint)', fontWeight: 600, paddingLeft: 2 }}>
        💡 Data disimpan di browser ini (localStorage). Bisa juga drag &amp; drop file CSV ke halaman ini.
      </div>

      {/* Table */}
      <div className="card table-scroll">
        <table>
          <thead>
            <tr>
              <th>Type</th><th>Group</th><th>Login Type</th><th>Address</th>
              <th>Username</th><th>Password</th><th>Note</th><th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr><td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 36 }}>
                Belum ada data. Klik <b>+ Tambah Password</b> atau import file CSV.
              </td></tr>
            )}
            {filtered.map(e => {
              const meta = TYPE_COLORS[e.type] || TYPE_COLORS.Lainnya;
              const typeLabel = e.type === 'Lainnya' ? (e.typeCustom || 'Lainnya') : e.type;
              const loginLabel = e.loginType === 'Lainnya' ? (e.loginTypeCustom || 'Lainnya') : e.loginType;
              const shown = visible[e.id];
              return (
                <tr key={e.id}>
                  <td><span className="badge" style={{ background: meta.bg, color: meta.color }}>{typeLabel}</span></td>
                  <td>{e.group || '-'}</td>
                  <td style={{ color: 'var(--text-muted)' }}>{loginLabel || '-'}</td>
                  <td style={{ fontFamily: 'var(--mono)', fontSize: 11.5, color: 'var(--info)' }}>{e.address || '-'}</td>
                  <td style={{ fontFamily: 'var(--mono)', fontSize: 11.5 }}>{e.username || '-'}</td>
                  <td>
                    <div className="flex items-center gap-1.5">
                      <span style={{ fontFamily: 'var(--mono)', fontSize: 11.5, letterSpacing: 1 }}>
                        {shown ? (e.password || '-') : (e.password ? '••••••••' : '-')}
                      </span>
                      {!!e.password && (
                        <>
                          <button title={shown ? 'Sembunyikan' : 'Lihat password'} onClick={() => setVisible(v => ({ ...v, [e.id]: !shown }))}
                            style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 2 }}>
                            <Icon name={shown ? 'EyeOff' : 'Eye'} size={13} />
                          </button>
                          <button title="Salin password" onClick={() => copy(e.password, 'Password')}
                            style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--accent)', padding: 2 }}>
                            <Icon name="Copy" size={13} />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                  <td style={{ maxWidth: 190 }}>
                    <span title={e.note || ''} style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text-muted)' }}>
                      {e.note || '-'}
                    </span>
                  </td>
                  <td>
                    <ActionMenu actions={[
                      { label: 'Edit', icon: '✏️', color: 'var(--info)', onClick: () => openEdit(e) },
                      !!e.username && { label: 'Salin username', icon: '📋', color: 'var(--success)', onClick: () => copy(e.username, 'Username') },
                      { label: 'Hapus', icon: '🗑️', color: 'var(--danger)', onClick: () => setConfirm({ id: e.id, name: e.address || e.username || typeLabel }) },
                    ].filter(Boolean)} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Form modal — multiple rows */}
      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <div className="modal" style={{ maxWidth: 920, padding: 22 }} onClick={e => e.stopPropagation()}>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', marginBottom: 4 }}>
              {editingId ? 'Edit Password' : 'Tambah Password Host'}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 18 }}>
              {editingId ? 'Ubah detail kredensial.' : 'Bisa menambah beberapa kredensial sekaligus dengan tombol + Tambah Baris.'}
            </div>

            <datalist id="pm-group-list">
              {groups.map(g => <option key={g} value={g} />)}
            </datalist>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 14 }}>
              {rows.map((r, idx) => (
                <div key={r._key} style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)' }}>Entri {idx + 1}</span>
                    {!editingId && rows.length > 1 && (
                      <button type="button" onClick={() => removeRow(idx)} style={LINK_BTN_DANGER}>× Hapus Baris</button>
                    )}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                    <div>
                      <label style={LABEL}>Type *</label>
                      <select className="input" value={r.type} onChange={e => setRowField(idx, 'type', e.target.value)}>
                        {typeOptions.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                    {r.type === 'Lainnya' && (
                      <div>
                        <label style={LABEL}>Type Lainnya *</label>
                        <input className="input" value={r.typeCustom} placeholder="cth: Firewall, Database..."
                          onChange={e => setRowField(idx, 'typeCustom', e.target.value)} />
                      </div>
                    )}
                    <div>
                      <label style={LABEL}>Group</label>
                      <input className="input" list="pm-group-list" value={r.group} placeholder="cth: Server, Kantor Pusat"
                        onChange={e => setRowField(idx, 'group', e.target.value)} />
                    </div>
                    <div>
                      <label style={LABEL}>Login Type</label>
                      <select className="input" value={r.loginType} onChange={e => setRowField(idx, 'loginType', e.target.value)}>
                        {loginOptions.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                    {r.loginType === 'Lainnya' && (
                      <div>
                        <label style={LABEL}>Login Type Lainnya</label>
                        <input className="input" value={r.loginTypeCustom} placeholder="cth: RADIUS, VPN..."
                          onChange={e => setRowField(idx, 'loginTypeCustom', e.target.value)} />
                      </div>
                    )}
                    <div>
                      <label style={LABEL}>Address</label>
                      <input className="input" value={r.address} placeholder="IP / hostname / URL"
                        onChange={e => setRowField(idx, 'address', e.target.value)} />
                    </div>
                    <div>
                      <label style={LABEL}>Username</label>
                      <input className="input" value={r.username} placeholder="user login"
                        onChange={e => setRowField(idx, 'username', e.target.value)} />
                    </div>
                    <div>
                      <label style={LABEL}>Password</label>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <input className="input" type="text" value={r.password} placeholder="password / token"
                          onChange={e => setRowField(idx, 'password', e.target.value)} />
                        <button type="button" title="Buat password acak" onClick={() => setRowField(idx, 'password', makePassword())}
                          style={{ background: 'var(--hover)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text-muted)', cursor: 'pointer', padding: '0 10px', flexShrink: 0 }}>
                          <Icon name="RefreshCw" size={14} />
                        </button>
                      </div>
                    </div>
                    <div style={{ gridColumn: '1 / -1' }}>
                      <label style={LABEL}>Note</label>
                      <textarea className="input" rows={2} value={r.note} placeholder="Catatan tambahan..."
                        style={{ resize: 'vertical', minHeight: 58, fontFamily: 'var(--ui)' }}
                        onChange={e => setRowField(idx, 'note', e.target.value)} />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {!editingId && (
              <div style={{ marginTop: 12 }}>
                <button type="button" onClick={addRow} style={LINK_BTN}>+ Tambah Baris</button>
              </div>
            )}

            {formError && (
              <div style={{ marginTop: 12, background: 'rgba(239,68,68,0.10)', border: '1px solid rgba(239,68,68,0.30)', color: 'var(--danger)', borderRadius: 10, padding: '9px 12px', fontSize: 11.5 }}>
                {formError}
              </div>
            )}

            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 20 }}>
              <button className="btn-ghost" onClick={() => setShowForm(false)} style={{ fontSize: 12, padding: '7px 14px' }}>Batal</button>
              <button className="btn-primary" onClick={save} disabled={saving} style={{ fontSize: 12 }}>
                {saving ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Import preview */}
      {importPreview && (
        <div className="modal-overlay" onClick={() => setImportPreview(null)}>
          <div className="modal" style={{ maxWidth: 760, padding: 22 }} onClick={e => e.stopPropagation()}>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>Preview Import CSV</div>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 14 }}>
              {importPreview.entries.length} baris siap diimpor
              {importPreview.skipped ? ` · ${importPreview.skipped} baris kosong dilewati` : ''}.
              Data akan <b>ditambahkan</b> ke entri yang sudah ada.
            </div>
            <div className="table-scroll" style={{ border: '1px solid var(--border)', borderRadius: 10 }}>
              <table>
                <thead><tr><th>Type</th><th>Group</th><th>Address</th><th>Username</th><th>Password</th></tr></thead>
                <tbody>
                  {importPreview.entries.slice(0, 10).map(e => (
                    <tr key={e.id}>
                      <td>{e.type === 'Lainnya' ? (e.typeCustom || e.type) : e.type}</td>
                      <td>{e.group || '-'}</td>
                      <td>{e.address || '-'}</td>
                      <td>{e.username || '-'}</td>
                      <td style={{ fontFamily: 'var(--mono)' }}>{e.password ? '••••••••' : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {importPreview.entries.length > 10 && (
              <div style={{ fontSize: 10.5, color: 'var(--text-faint)', marginTop: 8 }}>
                Menampilkan 10 baris pertama dari {importPreview.entries.length} baris.
              </div>
            )}
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 20 }}>
              <button className="btn-ghost" onClick={() => setImportPreview(null)} style={{ fontSize: 12, padding: '7px 14px' }}>Batal</button>
              <button className="btn-primary" onClick={commitImport} style={{ fontSize: 12 }}>Import {importPreview.entries.length} Baris</button>
            </div>
          </div>
        </div>
      )}

      {confirm && (
        <ConfirmModal title="Hapus Password"
          message={`Hapus entri "${confirm.name}"? Tindakan ini tidak bisa dibatalkan.`}
          onConfirm={doDelete} onCancel={() => setConfirm(null)} />
      )}

      {toast && (
        <div style={{ position: 'fixed', bottom: 22, right: 22, zIndex: 80, background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 16px', boxShadow: 'var(--shadow)', color: 'var(--text)', fontSize: 12, fontWeight: 600 }}>
          {toast}
        </div>
      )}
    </main>
  );
}
