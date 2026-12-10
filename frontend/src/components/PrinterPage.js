import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import axios from 'axios';
import Icon from './Icon';

const API = process.env.REACT_APP_API_URL || '';

const fieldStyle = {
  width: '100%', boxSizing: 'border-box', background: 'var(--input-bg)',
  border: '1px solid var(--border)', color: 'var(--text)',
  padding: '9px 12px', borderRadius: 10, fontSize: 12, outline: 'none', fontFamily: 'inherit',
};
const labelStyle = { fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.04em', marginBottom: 6 };

const REFRESH_OPTIONS = [
  { value: 0, label: 'Manual' },
  { value: 15000, label: '15 detik' },
  { value: 30000, label: '30 detik' },
  { value: 60000, label: '1 menit' },
];

function paperMeta(paper) {
  if (paper === 'empty') return { label: 'Kertas Habis', color: 'var(--danger)', icon: 'AlertTriangle' };
  if (paper === 'near') return { label: 'Kertas Hampir Habis', color: 'var(--warning)', icon: 'AlertTriangle' };
  if (paper === 'ok') return { label: 'Kertas OK', color: 'var(--success)', icon: 'CheckCircle2' };
  return { label: 'Kertas Tidak Diketahui', color: 'var(--text-faint)', icon: 'HelpCircle' };
}

function onlineMeta(status) {
  if (status.online === true) {
    return status.statusSupported === false
      ? { label: 'Online (status terbatas)', color: 'var(--warning)', icon: 'Wifi' }
      : { label: 'Online', color: 'var(--success)', icon: 'Wifi' };
  }
  if (status.online === false) return { label: 'Offline', color: 'var(--danger)', icon: 'WifiOff' };
  return { label: 'Tidak Diketahui', color: 'var(--text-faint)', icon: 'HelpCircle' };
}

function Badge({ label, color, icon }) {
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 5,
      fontSize: 10.5, fontWeight: 700, padding: '4px 10px', borderRadius: 999,
      background: 'transparent', color, border: `1px solid ${color}`,
      opacity: color === 'var(--text-faint)' ? 0.85 : 1, whiteSpace: 'nowrap',
    }}>
      <Icon name={icon} size={11} /> {label}
    </span>
  );
}

function fmtTime(iso) {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  } catch (e) { return '-'; }
}

export default function PrinterPage() {
  const [printers, setPrinters] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [interval_, setInterval_] = useState(30000);

  const [showForm, setShowForm] = useState(false);
  const [editPrinter, setEditPrinter] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState({ name: '', ip: '', port: 9100, model: '', location: '', enabled: true });

  const [confirmDelete, setConfirmDelete] = useState(null);
  const [testBusy, setTestBusy] = useState({});
  const [testResult, setTestResult] = useState({});

  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);

  const load = useCallback(async (silent) => {
    if (!silent) setLoading(true); else setRefreshing(true);
    try {
      const r = await axios.get(`${API}/api/printers`);
      if (!mounted.current) return;
      setPrinters(r.data.printers || []);
      setSummary(r.data.summary || null);
      setLoadError('');
    } catch (e) {
      if (!mounted.current) return;
      setLoadError(e?.response?.data?.error || 'Gagal memuat data printer');
    } finally {
      if (!mounted.current) return;
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!interval_) return undefined;
    const t = setInterval(() => load(true), interval_);
    return () => clearInterval(t);
  }, [interval_, load]);

  const openAdd = () => {
    setEditPrinter(null);
    setForm({ name: '', ip: '', port: 9100, model: '', location: '', enabled: true });
    setFormError('');
    setShowForm(true);
  };

  const openEdit = (p) => {
    setEditPrinter(p);
    setForm({
      name: p.name || '', ip: p.ip || '', port: p.port || 9100,
      model: p.model || '', location: p.location || '', enabled: !!p.enabled,
    });
    setFormError('');
    setShowForm(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      const payload = {
        name: form.name.trim(),
        ip: form.ip.trim(),
        port: parseInt(form.port, 10) || 9100,
        model: form.model.trim(),
        location: form.location.trim(),
        enabled: !!form.enabled,
      };
      if (editPrinter) await axios.put(`${API}/api/printers/${editPrinter.id}`, payload);
      else await axios.post(`${API}/api/printers`, payload);
      setShowForm(false);
      await load(true);
    } catch (e) {
      setFormError(e?.response?.data?.error || 'Gagal menyimpan printer');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!confirmDelete) return;
    try { await axios.delete(`${API}/api/printers/${confirmDelete.id}`); } catch (e) {}
    setConfirmDelete(null);
    await load(true);
  };

  const runTest = async (p) => {
    setTestBusy(b => ({ ...b, [p.id]: true }));
    setTestResult(r => ({ ...r, [p.id]: null }));
    try {
      const res = await axios.post(`${API}/api/printers/${p.id}/test`);
      setTestResult(r => ({ ...r, [p.id]: { ok: true, message: res.data.message || 'Perintah test print terkirim' } }));
    } catch (e) {
      setTestResult(r => ({ ...r, [p.id]: { ok: false, message: e?.response?.data?.error || 'Gagal mengirim test print' } }));
    } finally {
      setTestBusy(b => ({ ...b, [p.id]: false }));
      load(true);
    }
  };

  const refreshOne = async (p) => {
    try {
      const r = await axios.get(`${API}/api/printers/${p.id}/status`);
      setPrinters(list => list.map(x => x.id === p.id ? { ...x, status: r.data.status } : x));
    } catch (e) {}
  };

  const counts = useMemo(() => {
    const online = printers.filter(p => p.status?.online === true).length;
    const offline = printers.filter(p => p.status?.online === false).length;
    const paper = printers.filter(p => p.status?.paper === 'empty' || p.status?.paper === 'near').length;
    return { total: printers.length, online, offline, paper };
  }, [printers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return printers.filter(p => {
      if (filter === 'online' && p.status?.online !== true) return false;
      if (filter === 'offline' && p.status?.online !== false) return false;
      if (filter === 'paper' && p.status?.paper !== 'empty' && p.status?.paper !== 'near') return false;
      if (!q) return true;
      return `${p.name} ${p.ip} ${p.model} ${p.location}`.toLowerCase().includes(q);
    });
  }, [printers, filter, search]);

  const chip = (active, color, label) => ({
    fontSize: 10.5, padding: '5px 12px', borderRadius: 999, fontFamily: 'inherit',
    fontWeight: active ? 700 : 500, cursor: 'pointer',
    background: active ? color + '22' : 'transparent',
    color: active ? color : 'var(--text-muted)',
    border: '1px solid ' + (active ? color + '55' : 'var(--border)'),
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 84px)', background: 'var(--bg)', overflow: 'hidden' }}>
      {/* Toolbar */}
      <div style={{
        background: 'var(--card)', borderBottom: '1px solid var(--border)',
        padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 10,
        flexShrink: 0, flexWrap: 'wrap', minHeight: 52,
      }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.08em' }}>Monitoring Printer</span>
        <span style={{ fontSize: 11, color: 'var(--text-faint)' }}>{counts.total} printer</span>
        <input
          type="text" value={search} placeholder="Cari printer (nama, IP, lokasi)..."
          onChange={e => setSearch(e.target.value)}
          style={{
            flex: 1, minWidth: 180, maxWidth: 300, background: 'var(--input-bg)',
            border: '1px solid var(--border)', borderRadius: 10, padding: '7px 12px',
            fontSize: 11.5, color: 'var(--text)', fontFamily: 'inherit', outline: 'none',
          }}
        />
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 6, flexShrink: 0, alignItems: 'center' }}>
          <select
            value={interval_} onChange={e => setInterval_(parseInt(e.target.value, 10))}
            title="Interval refresh otomatis"
            style={{
              fontSize: 10.5, padding: '6px 8px', borderRadius: 999, background: 'transparent',
              border: '1px solid var(--border)', color: 'var(--text-muted)', fontFamily: 'inherit', cursor: 'pointer',
            }}>
            {REFRESH_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <button onClick={() => load(true)} disabled={refreshing}
            style={{ fontSize: 10.5, padding: '6px 12px', borderRadius: 999, background: 'transparent',
              border: '1px solid var(--border)', color: 'var(--text-muted)', cursor: 'pointer',
              fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 5 }}>
            <Icon name="RefreshCw" size={12} /> {refreshing ? 'Memuat...' : 'Refresh'}
          </button>
          <button onClick={openAdd} className="btn-primary"
            style={{ fontSize: 10.5, padding: '6px 14px', display: 'flex', alignItems: 'center', gap: 5 }}>
            <Icon name="Plus" size={12} /> Tambah Printer
          </button>
        </div>
      </div>

      {/* Filter chips */}
      <div style={{ padding: '10px 16px 0', display: 'flex', gap: 6, flexWrap: 'wrap', flexShrink: 0 }}>
        <button onClick={() => setFilter('all')} style={chip(filter === 'all', 'var(--info)', 'Semua')}>
          Semua ({counts.total})
        </button>
        <button onClick={() => setFilter('online')} style={chip(filter === 'online', 'var(--success)', 'Online')}>
          <Icon name="Wifi" size={12} style={{ verticalAlign: 'middle' }} /> Online ({counts.online})
        </button>
        <button onClick={() => setFilter('offline')} style={chip(filter === 'offline', 'var(--danger)', 'Offline')}>
          <Icon name="WifiOff" size={12} style={{ verticalAlign: 'middle' }} /> Offline ({counts.offline})
        </button>
        <button onClick={() => setFilter('paper')} style={chip(filter === 'paper', 'var(--warning)', 'Kertas')}>
          <Icon name="AlertTriangle" size={12} style={{ verticalAlign: 'middle' }} /> Kertas Bermasalah ({counts.paper})
        </button>
        <span style={{ marginLeft: 'auto', fontSize: 10.5, color: 'var(--text-faint)', alignSelf: 'center' }}>
          Status dibaca via ESC/POS (DLE EOT) — tidak mencetak apa pun
        </span>
      </div>

      {/* Device list */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px 20px' }}>
        {loadError && (
          <div style={{ fontSize: 11.5, color: 'var(--danger)', background: 'rgba(239,68,68,0.10)',
            border: '1px solid rgba(239,68,68,0.30)', borderRadius: 8, padding: '8px 12px', marginBottom: 12 }}>
            {loadError}
          </div>
        )}
        {loading && (
          <div style={{ textAlign: 'center', paddingTop: 40, color: 'var(--text-faint)', fontSize: 12.5 }}>Memuat...</div>
        )}
        {!loading && filtered.length === 0 && (
          <div style={{ textAlign: 'center', paddingTop: 60, color: 'var(--text-faint)', fontSize: 12.5 }}>
            {printers.length === 0 ? 'Belum ada printer terdaftar. Klik "Tambah Printer".' : 'Tidak ada printer yang cocok'}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: 10 }}>
          {filtered.map(p => {
            const st = p.status || {};
            const on = onlineMeta(st);
            const paper = paperMeta(st.paper);
            const severity = st.online === false ? 'var(--danger)'
              : (st.paper === 'empty' ? 'var(--danger)' : (st.paper === 'near' ? 'var(--warning)' : 'var(--border)'));
            const result = testResult[p.id];
            const rawKeys = Object.keys(st.raw || {});
            return (
              <div key={p.id} style={{
                background: 'var(--card)', border: `1px solid ${severity}`, borderRadius: 12,
                padding: 14, display: 'flex', flexDirection: 'column', gap: 10,
              }}>
                {/* Header */}
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                  <div style={{
                    width: 34, height: 34, borderRadius: 10, flexShrink: 0,
                    background: 'var(--input-bg)', border: '1px solid var(--border)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', color: on.color,
                  }}>
                    <Icon name="Printer" size={16} />
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', whiteSpace: 'nowrap',
                      overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--mono)' }}>
                      {p.ip}:{p.port}
                    </div>
                  </div>
                  {!p.enabled && (
                    <span style={{ fontSize: 9.5, fontWeight: 700, color: 'var(--text-faint)',
                      border: '1px solid var(--border)', borderRadius: 999, padding: '2px 8px' }}>NONAKTIF</span>
                  )}
                </div>

                {/* Status badges */}
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <Badge label={on.label} color={on.color} icon={on.icon} />
                  <Badge label={paper.label} color={paper.color} icon={paper.icon} />
                  {st.coverOpen === true && <Badge label="Cover Terbuka" color="var(--danger)" icon="AlertOctagon" />}
                  {st.hasError === true && <Badge label="Error Printer" color="var(--danger)" icon="XCircle" />}
                  {st.online === true && st.coverOpen === false && st.hasError === false && (
                    <Badge label="Siap Cetak" color="var(--success)" icon="CheckCheck" />
                  )}
                </div>

                {/* Info */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 11, color: 'var(--text-muted)' }}>
                  {p.model && <div><span style={{ color: 'var(--text-faint)' }}>Model:</span> {p.model}</div>}
                  {p.location && <div><span style={{ color: 'var(--text-faint)' }}>Lokasi:</span> {p.location}</div>}
                  {st.message && <div style={{ color: 'var(--warning)' }}>{st.message}</div>}
                </div>

                {/* Raw diagnostics */}
                <div style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', borderRadius: 8,
                  padding: '6px 9px', fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text-faint)',
                  display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span>ESC/POS:</span>
                  {rawKeys.length === 0
                    ? <span>tidak ada balasan</span>
                    : rawKeys.map(k => (
                      <span key={k} style={{ color: 'var(--text-muted)' }}>EOT{k}=0x{st.raw[k]}</span>
                    ))}
                  {st.responseMs != null && <span style={{ marginLeft: 'auto' }}>{st.responseMs} ms</span>}
                </div>

                {/* Test result */}
                {result && (
                  <div style={{
                    fontSize: 11, borderRadius: 8, padding: '7px 10px',
                    color: result.ok ? 'var(--success)' : 'var(--danger)',
                    background: result.ok ? 'rgba(34,197,94,0.10)' : 'rgba(239,68,68,0.10)',
                    border: `1px solid ${result.ok ? 'rgba(34,197,94,0.30)' : 'rgba(239,68,68,0.30)'}`,
                  }}>{result.message}</div>
                )}

                {/* Actions */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 'auto', paddingTop: 4 }}>
                  <button onClick={() => runTest(p)} disabled={!!testBusy[p.id]}
                    style={{ fontSize: 10.5, padding: '6px 12px', borderRadius: 8, cursor: testBusy[p.id] ? 'wait' : 'pointer',
                      background: 'rgba(59,130,246,0.12)', border: '1px solid rgba(59,130,246,0.35)',
                      color: 'var(--info)', fontFamily: 'inherit', fontWeight: 700,
                      display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Icon name="Printer" size={12} /> {testBusy[p.id] ? 'Mengirim...' : 'Test Print'}
                  </button>
                  <button onClick={() => refreshOne(p)} title="Cek status sekarang"
                    style={{ width: 28, height: 28, borderRadius: 8, background: 'transparent',
                      border: '1px solid var(--border)', color: 'var(--text-muted)', cursor: 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="RefreshCw" size={12} />
                  </button>
                  <button onClick={() => openEdit(p)} title="Edit printer"
                    style={{ width: 28, height: 28, borderRadius: 8, background: 'transparent',
                      border: '1px solid var(--border)', color: 'var(--text-muted)', cursor: 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="Pencil" size={12} />
                  </button>
                  <button onClick={() => setConfirmDelete(p)} title="Hapus printer"
                    style={{ width: 28, height: 28, borderRadius: 8, background: 'transparent',
                      border: '1px solid rgba(239,68,68,0.35)', color: 'var(--danger)', cursor: 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="Trash2" size={12} />
                  </button>
                  <span style={{ marginLeft: 'auto', fontSize: 10, color: 'var(--text-faint)' }}>
                    {st.checkedAt ? `cek ${fmtTime(st.checkedAt)}` : '-'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Form modal */}
      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <div className="modal pop-in" style={{ maxWidth: 520, padding: 24, width: '100%' }} onClick={e => e.stopPropagation()}>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', marginBottom: 4 }}>
              {editPrinter ? 'Edit Printer' : 'Tambah Printer'}
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-faint)', marginBottom: 16 }}>
              Printer thermal LAN (ESC/POS) — biasanya port 9100.
            </div>
            <form onSubmit={submit}>
              <div style={{ marginBottom: 12 }}>
                <div style={labelStyle}>Nama Printer</div>
                <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="Printer Kasir" style={fieldStyle} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 10, marginBottom: 12 }}>
                <div>
                  <div style={labelStyle}>IP Address</div>
                  <input value={form.ip} onChange={e => setForm(f => ({ ...f, ip: e.target.value }))}
                    placeholder="192.168.71.11" style={{ ...fieldStyle, fontFamily: 'var(--mono)' }} />
                </div>
                <div>
                  <div style={labelStyle}>Port</div>
                  <input value={form.port} onChange={e => setForm(f => ({ ...f, port: e.target.value }))}
                    placeholder="9100" style={{ ...fieldStyle, fontFamily: 'var(--mono)' }} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
                <div>
                  <div style={labelStyle}>Model</div>
                  <input value={form.model} onChange={e => setForm(f => ({ ...f, model: e.target.value }))}
                    placeholder="Epson TM-T82" style={fieldStyle} />
                </div>
                <div>
                  <div style={labelStyle}>Lokasi</div>
                  <input value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))}
                    placeholder="Kasir Depan" style={fieldStyle} />
                </div>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, cursor: 'pointer' }}>
                <input type="checkbox" checked={!!form.enabled}
                  onChange={e => setForm(f => ({ ...f, enabled: e.target.checked }))} />
                <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Monitoring aktif (status dicek otomatis)</span>
              </label>
              {formError && (
                <div style={{ fontSize: 11.5, color: 'var(--danger)', background: 'rgba(239,68,68,0.10)',
                  border: '1px solid rgba(239,68,68,0.30)', borderRadius: 8, padding: '8px 12px', marginBottom: 12 }}>{formError}</div>
              )}
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button type="button" className="btn-ghost" onClick={() => setShowForm(false)}
                  style={{ padding: '8px 16px', fontSize: 12 }}>Batal</button>
                <button type="submit" disabled={saving} className="btn-primary"
                  style={{ padding: '8px 20px', fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                  {saving ? 'Menyimpan...' : <><Icon name="Save" size={13} /> Simpan</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      {confirmDelete && (
        <div className="modal-overlay" onClick={() => setConfirmDelete(null)}>
          <div className="modal pop-in" style={{ maxWidth: 380, padding: 24 }} onClick={e => e.stopPropagation()}>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', marginBottom: 10 }}>Hapus Printer?</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 18 }}>
              <strong>{confirmDelete.name}</strong> ({confirmDelete.ip}:{confirmDelete.port}) akan dihapus dari daftar monitoring.
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button className="btn-ghost" onClick={() => setConfirmDelete(null)}
                style={{ padding: '8px 16px', fontSize: 12 }}>Batal</button>
              <button onClick={remove}
                style={{ padding: '8px 16px', fontSize: 12, borderRadius: 10, background: 'var(--danger)', color: 'white',
                  border: 'none', fontFamily: 'inherit', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5 }}>
                <Icon name="Trash2" size={13} /> Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
