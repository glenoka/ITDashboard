import React from 'react';
import Icon from './Icon';
import SummaryCards from './SummaryCards';
import ChartsPanel from './ChartsPanel';
import MonitoringTable from './MonitoringTable';

export default function DashboardPage({
  hosts = [],
  stats = {},
  alerts = [],
  onEdit,
  onDelete,
  onDetail,
  onAdd,
  loading = false,
  error = null,
}) {
  const isEmpty = !loading && !error && hosts.length === 0;

  return (
    <div className="dash-page">
      <div className="dash-page-head">
        <div>
          <h1 className="dash-title">Dashboard</h1>
          <p className="dash-subtitle">Ringkasan kesehatan infrastruktur IT secara real-time.</p>
        </div>
        <div className="dash-head-meta">
          <span className="badge badge-neutral">{hosts.length} host</span>
          {alerts.length > 0 && (
            <span className="badge badge-warning">{alerts.length} alert</span>
          )}
        </div>
      </div>

      {error ? (
        <div className="card empty-state">
          <span className="empty-icon tone-danger">
            <Icon name="AlertTriangle" size={20} />
          </span>
          <div className="empty-title">Gagal memuat data</div>
          <div className="empty-text">
            {typeof error === 'string' ? error : 'Terjadi kesalahan saat mengambil data monitoring.'}
          </div>
        </div>
      ) : loading ? (
        <div className="card empty-state">
          <span className="spinner" />
          <div className="empty-title">Memuat dashboard…</div>
          <div className="empty-text">Mengambil status host dan metrik monitoring.</div>
        </div>
      ) : (
        <>
          <SummaryCards stats={stats} />

          {isEmpty ? (
            <div className="card empty-state">
              <span className="empty-icon">
                <Icon name="Server" size={20} />
              </span>
              <div className="empty-title">Belum ada host</div>
              <div className="empty-text">
                Tambahkan host pertama Anda untuk mulai memantau ketersediaan dan latency.
              </div>
              {onAdd && (
                <button className="btn btn-primary" onClick={onAdd}>
                  <Icon name="Plus" size={16} /> Tambah Host
                </button>
              )}
            </div>
          ) : (
            <>
              <ChartsPanel hosts={hosts} alerts={alerts} />
              <MonitoringTable
                hosts={hosts}
                onEdit={onEdit}
                onDelete={onDelete}
                onDetail={onDetail}
                onAdd={onAdd}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}
