import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import ConfirmModal from './ConfirmModal';
import MarkdownExportModal from './MarkdownExportModal';
import ActionMenu from './ActionMenu';
import { toMarkdownTable, fmtID, rupiah } from '../utils/format';

const API = process.env.REACT_APP_API_URL || '';

const STATUS_META = {
  pr:       { label: 'Pending', color: 'var(--warning)', bg: 'rgba(251,191,36,0.12)' },
  ordered:  { label: 'Dipesan', color: 'var(--info)', bg: 'rgba(59,130,246,0.12)' },
  arrived:  { label: 'Tiba',    color: 'var(--success)', bg: 'rgba(14,159,110,0.12)' },
  cancelled:{ label: 'Batal',   color: 'var(--text-muted)', bg: 'rgba(100,116,139,0.15)' },
};

const LABEL_STYLE = { fontSize: 11, color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.04em', display: 'block', marginBottom: 6 };

// Tombol teks tanpa padding, mengikuti tampilan tombol lama.
const LINK_BTN = { background: 'transparent', border: 'none', color: 'var(--accent)', cursor: 'pointer', fontSize: 11, fontWeight: 700 };
const LINK_BTN_DANGER = { ...LINK_BTN, color: 'var(--danger)' };

const EMPTY_ITEM = { item_name: '', brand: '', qty: 1, unit: '', price: 0 };

const EMPTY_GROUP = () => ({ no_pr: '', items: [{ ...EMPTY_ITEM }] });

const EMPTY_FORM = {
  id: null,
  vendor: '',
  order_date: '',
  est_arrival: '',
  status: 'pr',
  notes: '',
  groups: [EMPTY_GROUP()],
};

export default function ProcurementPage({ wsRef }) {
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [exportData, setExportData] = useState(null);
  const [arrivingId, setArrivingId] = useState(null);

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (filter !== 'all') params.set('status', filter);
      if (search) params.set('search', search);
      const res = await axios.get(`${API}/api/orders?${params.toString()}`);
      setOrders(res.data.orders || []);
    } catch (e) {}
    setLoading(false);
  }, [filter, search]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!wsRef?.current) return;
    const onMsg = (e) => {
      const msg = JSON.parse(e.data);
      if (['order_added', 'order_updated', 'order_deleted'].includes(msg.type)) load();
    };
    wsRef.current.addEventListener('message', onMsg);
    return () => wsRef.current?.removeEventListener('message', onMsg);
  }, [wsRef, load]);

  const openAdd = () => {
    setForm({ ...EMPTY_FORM, groups: [EMPTY_GROUP()] });
    setFormError('');
    setShowForm(true);
  };
  const openEdit = (o) => {
    // Edit tetap satu record (backend menyimpan satu order per baris).
    setForm({
      ...EMPTY_FORM,
      ...o,
      groups: [{
        no_pr: o.no_pr || '',
        items: [{
          item_name: o.item_name || '',
          brand: o.brand || '',
          qty: o.qty ?? 1,
          unit: o.unit || '',
          price: o.price ?? 0,
        }],
      }],
    });
    setFormError('');
    setShowForm(true);
  };

  const save = async () => {
    const groups = form.groups || [];
    if (!groups.length) { setFormError('Minimal satu PR harus diisi'); return; }
    for (const g of groups) {
      if (!(g.items || []).length) { setFormError('Setiap PR harus punya minimal satu item'); return; }
      if (g.items.some(it => !String(it.item_name || '').trim())) {
        setFormError('Nama barang wajib diisi pada setiap item');
        return;
      }
    }
    setSaving(true);
    try {
      const shared = {
        vendor: form.vendor,
        order_date: form.order_date,
        est_arrival: form.est_arrival,
        status: form.status,
        notes: form.notes,
      };
      const normalize = (g, it) => ({
        ...shared,
        no_pr: g.no_pr,
        item_name: String(it.item_name).trim(),
        brand: it.brand,
        qty: parseInt(it.qty) || 1,
        unit: it.unit,
        price: parseFloat(it.price) || 0,
      });
      if (form.id) {
        await axios.put(`${API}/api/orders/${form.id}`, normalize(groups[0], groups[0].items[0]));
      } else {
        // Setiap blok PR berisi banyak item -> satu record backend per item.
        for (const g of groups) {
          for (const it of g.items) {
            await axios.post(`${API}/api/orders`, normalize(g, it));
          }
        }
      }
      setShowForm(false);
      load();
    } catch (e) {
      setFormError(e?.response?.data?.error || 'Gagal menyimpan order');
    }
    setSaving(false);
  };

  const remove = async () => {
    try { await axios.delete(`${API}/api/orders/${confirm.id}`); } catch (e) {}
    setConfirm(null);
    load();
  };

  const arrive = async (id) => {
    setArrivingId(id);
    try {
      const res = await axios.post(`${API}/api/orders/${id}/arrive`);
      load();
      setExportData({
        title: 'Barang Tiba',
        markdown: `*Barang sudah ditandai TIBA* (${new Date().toLocaleDateString('id-ID')})\n\n- ${res.data.order.item_name} (${res.data.order.brand || '-'}) — ${res.data.order.no_pr || '-'}\n\nBelum dicatat sebagai Aset. Gunakan tombol **→ Aset** apabila barang ini perlu dijadikan aset inventaris.`,
      });
    } catch (e) {
      alert('Gagal menandai tiba: ' + (e?.response?.data?.error || ''));
    }
    setArrivingId(null);
  };

  const createAssets = async (id) => {
    setArrivingId(id);
    try {
      const res = await axios.post(`${API}/api/orders/${id}/create-assets`);
      load();
      setExportData({
        title: 'Barang Tiba — Jadi Aset',
        markdown: `*Barang tiba & sudah dicatat sebagai Aset IT (${res.data.assets.length} unit)*\n\n${res.data.assets.map(a => `- ${a.asset_code} — ${a.item_name} (${a.brand || '-'})`).join('\n')}`,
      });
    } catch (e) {
      alert('Gagal membuat aset: ' + (e?.response?.data?.error || ''));
    }
    setArrivingId(null);
  };

  const doExport = async () => {
    let source = orders;
    try {
      const params = {};
      if (q) params.q = q;
      const res = await axios.get(`${API}/api/orders`, { params });
      source = res.data || [];
    } catch (e) {
      // fallback ke data yang sudah dimuat
    }
    const pending = source.filter(o => !String(o.no_pr || '').trim());
    const lines = pending.map((o, i) => {
      const tgl = fmtID(o.order_date);
      return `${i + 1}. ${o.item_name}${tgl && tgl !== '-' ? ` — ${tgl}` : ''}`;
    });
    const markdown = [
      `*Daftar PR/Order — Pending No PR*`,
      `Tanggal: ${new Date().toLocaleDateString('id-ID')}`,
      '',
      lines.length ? lines.join('\n') : '- (tidak ada data)',
      '',
      `Jumlah: ${pending.length} item`,
    ].join('\n');
    setExportData({ title: 'Export Markdown — PR/Order', markdown });
  };

  const setField = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const field = (label, key, type = 'text', placeholder = '', span = false) => (
    <div style={span ? { gridColumn: '1 / -1' } : {}}>
      <label style={LABEL_STYLE}>{label}</label>
      <input
        type={type}
        className="input"
        value={form[key] ?? ''}
        placeholder={placeholder}
        onChange={e => setField(key, e.target.value)}
      />
    </div>
  );

  const setGroupField = (gi, key, value) =>
    setForm(f => ({
      ...f,
      groups: f.groups.map((g, i) => (i === gi ? { ...g, [key]: value } : g)),
    }));

  const setItemField = (gi, ii, key, value) =>
    setForm(f => ({
      ...f,
      groups: f.groups.map((g, i) => (i === gi
        ? { ...g, items: g.items.map((it, j) => (j === ii ? { ...it, [key]: value } : it)) }
        : g)),
    }));

  const addGroup = () =>
    setForm(f => ({ ...f, groups: [...(f.groups || []), EMPTY_GROUP()] }));

  const removeGroup = (gi) =>
    setForm(f => ({ ...f, groups: f.groups.filter((_, i) => i !== gi) }));

  const addItem = (gi) =>
    setForm(f => ({
      ...f,
      groups: f.groups.map((g, i) => (i === gi
        ? { ...g, items: [...g.items, { ...EMPTY_ITEM }] }
        : g)),
    }));

  const removeItem = (gi, ii) =>
    setForm(f => ({
      ...f,
      groups: f.groups.map((g, i) => (i === gi
        ? { ...g, items: g.items.filter((_, j) => j !== ii) }
        : g)),
    }));

  const groupInput = (label, gi, key, type = 'text', placeholder = '') => (
    <div>
      <label style={LABEL_STYLE}>{label}</label>
      <input
        type={type}
        className="input"
        value={form.groups[gi][key] ?? ''}
        placeholder={placeholder}
        onChange={e => setGroupField(gi, key, e.target.value)}
      />
    </div>
  );

  const itemInput = (label, gi, ii, key, type = 'text', placeholder = '') => (
    <div>
      <label style={LABEL_STYLE}>{label}</label>
      <input
        type={type}
        className="input"
        value={form.groups[gi].items[ii][key] ?? ''}
        placeholder={placeholder}
        onChange={e => setItemField(gi, ii, key, e.target.value)}
      />
    </div>
  );

  return (
    <main className="max-w-screen-2xl mx-auto px-4 py-6 space-y-6">
      {/* Toolbar */}
      <div className="card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          {[{ id: 'all', label: 'Semua' }, { id: 'pr', label: 'Pending' }, { id: 'ordered', label: 'Dipesan' }, { id: 'arrived', label: 'Tiba' }, { id: 'cancelled', label: 'Batal' }].map(s => (
            <button key={s.id} onClick={() => setFilter(s.id)}
              style={{
                padding: '6px 14px', fontSize: 11, fontWeight: 700, borderRadius: 999, cursor: 'pointer',
                border: filter === s.id ? '1px solid var(--accent)' : '1px solid var(--border)',
                background: filter === s.id ? 'rgba(239,68,68,0.12)' : 'transparent',
                color: filter === s.id ? 'var(--accent)' : 'var(--text-muted)',
              }}>{s.label}</button>
          ))}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <input className="input toolbar-search" style={{ width: 220, maxWidth: '100%' }} placeholder="Cari barang / vendor / no PR..."
            value={search} onChange={e => setSearch(e.target.value)} />
          <button className="btn-ghost" onClick={doExport} style={{ fontSize: 11, padding: '8px 14px' }}>⬇ Export Markdown</button>
          <button className="btn-primary" onClick={openAdd} style={{ fontSize: 11, padding: '8px 14px' }}>+ Buat Order</button>
        </div>
      </div>

      {/* Table */}
      <div className="card table-scroll">
        <table>
          <thead>
            <tr>
              <th>No PR</th><th>Barang</th><th>Brand</th><th>Qty</th><th>Vendor</th><th>Harga</th>
              <th>Tgl Pesan</th><th>Est. Tiba</th><th>Status</th><th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {!loading && orders.length === 0 && (
              <tr><td colSpan={10} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 32 }}>
                Belum ada data order. Klik "+ Buat Order" untuk menambahkan PR/order.
              </td></tr>
            )}
            {loading && <tr><td colSpan={10} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 32 }}>Memuat...</td></tr>}
            {orders.map(o => {
              const st = STATUS_META[o.status] || STATUS_META.pr;
              return (
                <tr key={o.id}>
                  <td style={{ color: 'var(--info)', fontFamily: 'var(--mono)' }}>{o.no_pr || '-'}</td>
                  <td style={{ fontWeight: 600, color: 'var(--text)' }}>{o.item_name}</td>
                  <td>{o.brand || '-'}</td>
                  <td style={{ fontFamily: 'var(--mono)' }}>{o.qty}{o.unit ? ` ${o.unit}` : ''}</td>
                  <td>{o.vendor || '-'}</td>
                  <td style={{ fontVariantNumeric: 'tabular-nums', fontFamily: 'var(--mono)' }}>{rupiah(o.price)}</td>
                  <td style={{ fontFamily: 'var(--mono)' }}>{fmtID(o.order_date)}</td>
                  <td style={{ fontFamily: 'var(--mono)' }}>{fmtID(o.est_arrival)}</td>
                  <td><span className="badge" style={{ background: st.bg, color: st.color }}>{st.label}</span></td>
                  <td>
                    <ActionMenu actions={[
                      o.status !== 'arrived' && o.status !== 'cancelled'
                        ? { label: arrivingId === o.id ? '...' : 'Tandai Tiba', icon: '📦', color: 'var(--success)', onClick: () => arrive(o.id), disabled: arrivingId === o.id }
                        : null,
                      o.status === 'arrived' && !o.asset_count
                        ? { label: arrivingId === o.id ? '...' : 'Jadikan Aset', icon: '📋', color: 'var(--accent)', onClick: () => createAssets(o.id), disabled: arrivingId === o.id }
                        : null,
                      { label: 'Edit', icon: '✏️', color: 'var(--info)', onClick: () => openEdit(o) },
                      { label: 'Hapus', icon: '🗑️', color: 'var(--danger)', onClick: () => setConfirm({ id: o.id, name: o.item_name }) },
                    ]} />
                    {o.status === 'arrived' && !!o.asset_count && (
                      <span title="Aset sudah dibuat dari order ini" style={{
                        display: 'inline-block', marginLeft: 6, background: 'rgba(239,68,68,0.10)',
                        color: 'var(--accent)', border: '1px solid rgba(239,68,68,0.25)',
                        borderRadius: 999, padding: '3px 8px', fontSize: 9.5, fontWeight: 700,
                        fontFamily: 'var(--mono)',
                      }}>✓ {o.asset_count}</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Add/Edit Modal */}
      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <div className="modal pop-in" style={{ maxWidth: 820, padding: 24, maxHeight: '90vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', marginBottom: 4 }}>
              {form.id ? 'Edit Order' : 'Buat Order / PR'}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 16 }}>
              {form.id
                ? 'Ubah detail order ini.'
                : 'Setiap blok adalah 1 PR. Klik + Tambah Baris untuk PR baru, lalu + Tambah Item untuk barang di PR tersebut.'}
            </div>

            {/* Field bersama untuk seluruh PR */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              {field('Vendor / Supplier', 'vendor')}
              {field('Tgl Pesan', 'order_date', 'date')}
              {field('Estimasi Tiba', 'est_arrival', 'date')}
              {field('Catatan', 'notes', 'text', 'opsional', true)}
            </div>

            <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ ...LABEL_STYLE, marginBottom: 0, marginRight: 4 }}>Status</span>
              {['pr', 'ordered', 'arrived', 'cancelled'].map(s => (
                <button key={s} onClick={() => setField('status', s)} type="button"
                  style={{
                    padding: '6px 12px', fontSize: 10, fontWeight: 700, borderRadius: 999, cursor: 'pointer',
                    background: form.status === s ? STATUS_META[s].bg : 'transparent',
                    border: form.status === s ? `1px solid ${STATUS_META[s].color}` : '1px solid var(--border)',
                    color: form.status === s ? STATUS_META[s].color : 'var(--text-muted)',
                  }}>{STATUS_META[s].label}</button>
              ))}
            </div>

            {/* Daftar PR: tiap blok punya No PR + item-itemnya */}
            <div style={{ marginTop: 20, borderTop: '1px solid var(--border)', paddingTop: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>
                  Daftar PR {form.id ? '' : `(${form.groups.length})`}
                </div>
                {!form.id && (
                  <button type="button" onClick={addGroup} style={LINK_BTN}>+ Tambah Baris</button>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 14 }}>
                {(form.groups || []).map((g, gi) => (
                  <div key={gi} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)' }}>PR {gi + 1}</span>
                      {!form.id && form.groups.length > 1 && (
                        <button type="button" onClick={() => removeGroup(gi)} title="Hapus PR ini"
                          style={LINK_BTN_DANGER}>× Hapus PR</button>
                      )}
                    </div>

                    {groupInput('No PR', gi, 'no_pr', 'text', 'cth: PR-2026-001')}

                    <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px dashed var(--border)' }}>
                      {(g.items || []).map((it, ii) => (
                        <div key={ii} style={{ marginBottom: 10 }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                            <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)' }}>Item {ii + 1}</span>
                            {!form.id && g.items.length > 1 && (
                              <button type="button" onClick={() => removeItem(gi, ii)} title="Hapus item ini"
                                style={LINK_BTN_DANGER}>× Hapus Item</button>
                            )}
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 0.7fr 0.7fr 1fr', gap: 10 }}>
                            {itemInput('Nama Barang *', gi, ii, 'item_name', 'text', 'cth: Laptop ThinkPad')}
                            {itemInput('Brand', gi, ii, 'brand')}
                            {itemInput('Qty', gi, ii, 'qty', 'number')}
                            {itemInput('Satuan', gi, ii, 'unit', 'text', 'pcs')}
                            {itemInput('Harga (Rp)', gi, ii, 'price', 'number', '0')}
                          </div>
                        </div>
                      ))}
                      {!form.id && (
                        <button type="button" onClick={() => addItem(gi)} style={LINK_BTN}>+ Tambah Item</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {formError && (
              <div style={{ marginTop: 12, background: 'rgba(239,68,68,0.10)', border: '1px solid rgba(239,68,68,0.30)', color: 'var(--danger)', borderRadius: 10, padding: '9px 12px', fontSize: 11.5 }}>{formError}</div>
            )}
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 20 }}>
              <button className="btn-ghost" onClick={() => setShowForm(false)} style={{ fontSize: 12, padding: '7px 14px' }}>Batal</button>
              <button className="btn-primary" onClick={save} disabled={saving} style={{ fontSize: 12 }}>{saving ? 'Menyimpan...' : 'Simpan'}</button>
            </div>
          </div>
        </div>
      )}

      {confirm && (
        <ConfirmModal title="Hapus Order"
          message={`Hapus order "${confirm.name}"? Data aset yang sudah dibuat tidak akan terhapus.`}
          onConfirm={remove} onCancel={() => setConfirm(null)} />
      )}

      {exportData && (
        <MarkdownExportModal title={exportData.title} markdown={exportData.markdown} onClose={() => setExportData(null)} />
      )}
    </main>
  );
}
