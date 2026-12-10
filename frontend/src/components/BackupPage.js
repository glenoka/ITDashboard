import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import Icon from './Icon';
import ConfirmModal from './ConfirmModal';
import { API } from '../context/AuthContext';
import { authUrl } from '../api';

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(2)} MB`;
}

function formatDate(iso) {
  return new Date(iso).toLocaleString('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

const actionBtnStyle = {
  display: 'inline-flex', alignItems: 'center', gap: 5, padding: '6px 12px',
  fontSize: 11.5, borderRadius: 8, cursor: 'pointer', fontFamily: 'inherit',
  fontWeight: 600, textDecoration: 'none',
};

export default function BackupPage() {
  const [files, setFiles] = useState([]);
  const [retentionDays, setRetentionDays] = useState(7);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [msg, setMsg] = useState('');
  const [isErr, setIsErr] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await axios.get(`${API}/api/backup/list`);
      setFiles(r.data.files || []);
      if (r.data.retention_days) setRetentionDays(r.data.retention_days);
    } catch (e) {
      setMsg(e?.response?.data?.error || 'Gagal memuat daftar backup');
      setIsErr(true);
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleRun = async () => {
    setMsg(''); setIsErr(false); setRunning(true);
    try {
      const r = await axios.post(`${API}/api/backup/run`);
      setMsg(`Backup tersimpan di server: ${r.data.file} (${formatSize(r.data.size)})`);
      setIsErr(false);
      await load();
    } catch (e) {
      setMsg(e?.response?.data?.error || 'Gagal membuat backup');
      setIsErr(true);
    }
    setRunning(false);
  };

  const handleDelete = async () => {
    const f = deleteTarget;
    setDeleteTarget(null);
    try {
      await axios.delete(`${API}/api/backup/${encodeURIComponent(f)}`);
      await load();
    } catch (e) {
      setMsg(e?.response?.data?.error || 'Gagal menghapus backup');
      setIsErr(true);
    }
  };

  return (
    <main className="max-w-screen-2xl mx-auto px-4 py-6 space-y-6">
      <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 14, padding: '16px 20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <Icon name="Database" size={20} color="var(--accent)" />
          <div style={{ flex: 1, minWidth: 220 }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>Backup Database</div>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
              File disimpan di server (folder <span style={{ fontFamily: 'var(--mono)' }}>backup_database</span>),
              otomatis dihapus setelah {retentionDays} hari. Backup harian terjadwal juga tersimpan di sini.
            </div>
          </div>
          <button type="button" onClick={load} disabled={loading} className="btn-ghost"
            style={{ ...actionBtnStyle, background: 'var(--hover)', border: '1px solid var(--border)', color: 'var(--text)' }}>
            <Icon name="RefreshCw" size={13} /> Muat Ulang
          </button>
          <button type="button" onClick={handleRun} disabled={running} className="btn-primary"
            style={{ ...actionBtnStyle, padding: '8px 16px' }}>
            {running ? 'Membuat backup...' : <><Icon name="Save" size={13} /> Backup Sekarang</>}
          </button>
        </div>

        {msg && (
          <div style={{ marginTop: 12, fontSize: 11.5, color: isErr ? 'var(--danger)' : 'var(--success)',
            background: isErr ? 'rgba(239,68,68,0.10)' : 'rgba(16,185,129,0.10)',
            border: `1px solid ${isErr ? 'rgba(239,68,68,0.30)' : 'rgba(16,185,129,0.30)'}`,
            borderRadius: 8, padding: '8px 12px' }}>
            {msg}
          </div>
        )}
      </div>

      <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 14, overflow: 'hidden' }}>
        <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border)', fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>
          Daftar Backup di Server ({files.length})
        </div>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-faint)', fontSize: 12 }}>Memuat...</div>
        ) : files.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-faint)', fontSize: 12 }}>
            Belum ada file backup. Klik &quot;Backup Sekarang&quot; untuk membuat.
          </div>
        ) : (
          files.map(f => (
            <div key={f.file} style={{
              display: 'flex', alignItems: 'center', gap: 12, padding: '10px 20px', flexWrap: 'wrap',
              borderBottom: '1px solid var(--border)',
            }}>
              <Icon name="FileArchive" size={16} color="var(--text-muted)" />
              <div style={{ flex: 1, minWidth: 200 }}>
                <div style={{ fontSize: 12, color: 'var(--text)', fontFamily: 'var(--mono)', wordBreak: 'break-all' }}>{f.file}</div>
                <div style={{ fontSize: 10.5, color: 'var(--text-faint)', marginTop: 1 }}>{formatDate(f.modified_at)} · {formatSize(f.size)}</div>
              </div>
              <a href={authUrl(`/api/backup/download/${encodeURIComponent(f.file)}`)} download
                style={{ ...actionBtnStyle, background: 'var(--hover)', border: '1px solid var(--border)', color: 'var(--text)' }}>
                <Icon name="Download" size={13} /> Download
              </a>
              <button type="button" onClick={() => setDeleteTarget(f.file)} className="btn-danger"
                style={{ ...actionBtnStyle, border: 'none' }}>
                <Icon name="Trash2" size={13} /> Hapus
              </button>
            </div>
          ))
        )}
      </div>

      {deleteTarget && (
        <ConfirmModal
          title="Hapus File Backup"
          message={`Hapus file backup "${deleteTarget}" dari server? Tindakan ini tidak dapat dibatalkan.`}
          confirmText="Hapus"
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </main>
  );
}
