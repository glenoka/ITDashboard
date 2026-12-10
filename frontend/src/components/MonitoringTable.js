import React, { useState } from 'react';
import ActionMenu from './ActionMenu';
import Icon from './Icon';

const INTERVALS = { 10: '10s', 30: '30s', 60: '1m', 180: '3m', 600: '10m' };

const FILTERS = [
  { id: 'all', label: 'Semua' },
  { id: 'up', label: 'Up' },
  { id: 'down', label: 'Down' },
];

export default function MonitoringTable({ hosts, onEdit, onDelete, onDetail, onAdd }) {
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  const filtered = hosts.filter(h => {
    if (filter === 'up' && h.status !== 'UP') return false;
    if (filter === 'down' && h.status !== 'DOWN') return false;
    if (search && !h.name.toLowerCase().includes(search.toLowerCase()) && !h.target.toLowerCase().includes(search.toLowerCase()) && !(h.category || '').toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="card table-card">
      <div className="table-toolbar">
        <div className="table-toolbar-left">
          <span className="table-title">Monitoring</span>
          <span className="badge badge-neutral">{hosts.length} host</span>
        </div>

        <div className="table-toolbar-right">
          <div className="seg" role="tablist" aria-label="Filter status">
            {FILTERS.map(f => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={filter === f.id}
                className={`seg-btn${filter === f.id ? ' is-active' : ''}`}
                onClick={() => setFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <input
            className="input toolbar-search"
            placeholder="Cari host…"
            aria-label="Cari host"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />

          {onAdd && (
            <button className="btn btn-primary btn-sm" onClick={onAdd}>
              <Icon name="Plus" size={16} />
              Tambah Host
            </button>
          )}
        </div>
      </div>

      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Tipe</th>
              <th>Target</th>
              <th>Metode</th>
              <th>Status</th>
              <th>Latency</th>
              <th>Uptime</th>
              <th>Last Check</th>
              <th>Interval</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={10}>
                  <div className="table-empty">
                    <span className="empty-icon">
                      <Icon name={hosts.length === 0 ? 'ServerOff' : 'SearchX'} size={20} />
                    </span>
                    <div className="empty-text">
                      {hosts.length === 0
                        ? 'Belum ada host. Tambahkan host pertama Anda.'
                        : 'Tidak ada host yang cocok dengan filter.'}
                    </div>
                  </div>
                </td>
              </tr>
            ) : filtered.map(host => (
              <HostRow
                key={host.id}
                host={host}
                onEdit={onEdit}
                onDelete={onDelete}
                onDetail={onDetail}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function HostRow({ host, onEdit, onDelete, onDetail }) {
  const statusTone = host.status === 'UP' ? 'success' : host.status === 'DOWN' ? 'danger' : 'muted';
  const statusClass = host.status === 'UP' ? 'success' : host.status === 'DOWN' ? 'danger' : 'neutral';
  const statusLabel = host.status === 'UP' ? 'Up' : host.status === 'DOWN' ? 'Down' : 'Unknown';

  const uptimePct = parseFloat(host.uptime) || 0;
  const uptimeTone = uptimePct > 90 ? 'success' : uptimePct > 70 ? 'warning' : 'danger';

  const latencyTone = host.latency == null
    ? null
    : host.latency < 100 ? 'success' : host.latency < 300 ? 'warning' : 'danger';

  const lastCheck = host.lastCheck
    ? new Date(host.lastCheck).toLocaleTimeString('id-ID', { hour12: false })
    : '—';

  return (
    <tr className="slide-in" style={{ cursor: 'pointer' }} onClick={() => onDetail(host)}>
      <td>
        <div className="cell-name">
          <span className={`dot dot-pulse tone-${statusTone}`} />
          <span className="cell-strong">{host.name}</span>
        </div>
      </td>
      <td>
        {host.category
          ? <span className="badge badge-neutral">{host.category}</span>
          : <span className="faint">—</span>}
      </td>
      <td><span className="mono muted">{host.target}</span></td>
      <td>
        <span className={`badge badge-${host.type === 'ip' ? 'info' : 'violet'}`}>
          {host.type === 'ip' ? 'ICMP' : 'HTTP'}
        </span>
      </td>
      <td>
        <span className={`badge badge-${statusClass}`}>
          <span className={`dot tone-${statusTone}`} />
          {statusLabel}
        </span>
      </td>
      <td>
        {host.latency != null
          ? <span className={`mono tone-${latencyTone}`}>{Math.round(host.latency)}ms</span>
          : <span className="faint">—</span>}
      </td>
      <td>
        <div className="uptime-cell">
          <div className="uptime-track">
            <div className={`uptime-fill tone-${uptimeTone}`} style={{ width: `${uptimePct}%` }} />
          </div>
          <span className={`uptime-value mono tone-${uptimeTone}`}>{uptimePct}%</span>
        </div>
      </td>
      <td><span className="mono muted">{lastCheck}</span></td>
      <td><span className="mono muted">{INTERVALS[host.interval] || `${host.interval}s`}</span></td>
      <td onClick={e => e.stopPropagation()}>
        <ActionMenu actions={[
          { label: 'Edit', icon: <Icon name="Pencil" size={16} />, color: 'var(--info)', onClick: () => onEdit(host) },
          { label: 'Hapus', icon: <Icon name="Trash2" size={16} />, color: 'var(--danger)', onClick: () => onDelete(host.id) },
        ]} />
      </td>
    </tr>
  );
}
