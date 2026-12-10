import React, { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import Icon from './Icon';
import SummaryCards from './SummaryCards';
import ChartsPanel from './ChartsPanel';
import MonitoringTable from './MonitoringTable';
import { fmtID } from '../utils/format';

const API = process.env.REACT_APP_API_URL || '';
const TWO_WEEKS = 14 * 24 * 60 * 60 * 1000;
const TASK_PREVIEW = 5;

export default function DashboardPage({
  hosts = [],
  stats = {},
  alerts = [],
  onEdit,
  onDelete,
  onDetail,
  onAdd,
  onNavigate,
  loading = false,
  error = null,
}) {
  const [cctv, setCctv] = useState([]);
  const [unifiDevices, setUnifiDevices] = useState([]);
  const [ruijieDevices, setRuijieDevices] = useState([]);
  const [orders, setOrders] = useState([]);
  const [projects, setProjects] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [savingId, setSavingId] = useState(null);
  const [quickAdd, setQuickAdd] = useState('');
  const [quickAddSaving, setQuickAddSaving] = useState(false);
  const [projectsExpanded, setProjectsExpanded] = useState(false);
  const timerRef = useRef(null);

  const load = useCallback(async () => {
    const [cctvRes, unifiRes, ruijieRes, ordersRes, projectsRes, remindersRes] =
      await Promise.allSettled([
        axios.get(`${API}/api/cctv`),
        axios.get(`${API}/api/unifi/devices`),
        axios.get(`${API}/api/ruijie/devices`),
        axios.get(`${API}/api/orders`),
        axios.get(`${API}/api/checklist/projects`),
        axios.get(`${API}/api/asset-reminders?status=active`),
      ]);

    if (cctvRes.status === 'fulfilled') setCctv(cctvRes.value.data || []);
    if (unifiRes.status === 'fulfilled') setUnifiDevices(unifiRes.value.data?.devices || []);
    if (ruijieRes.status === 'fulfilled') setRuijieDevices(ruijieRes.value.data?.devices || []);
    if (ordersRes.status === 'fulfilled') setOrders(ordersRes.value.data?.orders || []);
    if (projectsRes.status === 'fulfilled') setProjects(projectsRes.value.data?.tasks || []);
    if (remindersRes.status === 'fulfilled') setReminders(remindersRes.value.data?.reminders || []);
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    timerRef.current = setInterval(load, 15000);
    const onVis = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(timerRef.current);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [load]);

  const go = (page) => { if (onNavigate) onNavigate(page); };

  const downHosts = hosts.filter(h => h.status === 'DOWN');
  const downCctv = cctv.filter(c => c.online === false);
  const downUnifi = unifiDevices.filter(d => d.online === false);
  const downRuijie = ruijieDevices.filter(d => d.online === false);

  const oldOrders = orders.filter(o => {
    if (o.status === 'arrived' || o.status === 'cancelled') return false;
    const stamp = o.order_date ? new Date(o.order_date).getTime() : new Date(o.created_at).getTime();
    return stamp < Date.now() - TWO_WEEKS;
  });

  const activeProjects = projects.filter(p => !p.completed);
  const activeReminders = reminders
    .filter(r => r.status === 'active')
    .sort((a, b) => new Date(a.next_reminder || 0) - new Date(b.next_reminder || 0));

  const downCount = downHosts.length + downCctv.length + downUnifi.length + downRuijie.length;
  const allOk = downCount === 0 && oldOrders.length === 0;

  const toggleProject = (task) => {
    setSavingId(task.id);
    axios.post(`${API}/api/checklist/projects/${task.id}/toggle`, { completed: !task.completed })
      .then(() => load())
      .catch(() => {})
      .finally(() => setSavingId(null));
  };

  const addQuickProject = (e) => {
    e.preventDefault();
    if (!quickAdd.trim()) return;
    setQuickAddSaving(true);
    axios.post(`${API}/api/checklist/projects`, { title: quickAdd.trim() })
      .then(() => { setQuickAdd(''); load(); })
      .catch(() => {})
      .finally(() => setQuickAddSaving(false));
  };

  const daysSince = (dateStr) => {
    if (!dateStr) return 0;
    return Math.floor((Date.now() - new Date(dateStr).getTime()) / 86400000);
  };

  const reminderBadge = (dateStr) => {
    if (!dateStr) return null;
    const days = Math.ceil((new Date(dateStr).getTime() - Date.now()) / 86400000);
    if (Number.isNaN(days)) return null;
    if (days <= 0) return 'Hari ini';
    return `H-${days}`;
  };

  const reminderSub = (dateStr) => {
    if (!dateStr) return null;
    const time = String(dateStr).slice(11, 16);
    return time ? `${fmtID(dateStr)} · ${time}` : fmtID(dateStr);
  };

  const visibleProjects = projectsExpanded
    ? activeProjects
    : activeProjects.slice(0, TASK_PREVIEW);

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
          {allOk && (
            <div className="ov-allok">
              <span className="ov-allok-icon">
                <Icon name="CheckCircle2" size={18} />
              </span>
              <div>
                <div className="ov-allok-title">Semua normal</div>
                <div className="ov-allok-text">
                  Tidak ada device yang down dan tidak ada PR menua. Semua berjalan dengan baik.
                </div>
              </div>
            </div>
          )}

          {(downCount > 0 || oldOrders.length > 0) && (
            <div className="ov-chips">
              <DownChip icon="Monitor" label="Jaringan" count={downHosts.length}
                tone="danger" onClick={() => go('hosts')} />
              <DownChip icon="Video" label="CCTV" count={downCctv.length}
                tone="warning" onClick={() => go('cctv')} />
              <DownChip icon="Network" label="UniFi" count={downUnifi.length}
                tone="violet" onClick={() => go('unifi')} />
              <DownChip icon="Router" label="Ruijie" count={downRuijie.length}
                tone="pink" onClick={() => go('ruijie')} />
              <DownChip icon="Package" label="PR Lama" count={oldOrders.length}
                tone="info" onClick={() => go('procurement')} />
            </div>
          )}

          <div className="ov-grid">
            <OverviewCard
              icon="BellRing"
              title="Reminder"
              tone="info"
              count={activeReminders.length}
              onMore={() => go('reminders')}
              moreLabel="Lihat semua"
              emptyText="Tidak ada reminder aktif"
              items={activeReminders.slice(0, 6).map(r => ({
                id: r.id,
                name: r.title || r.asset_name || `Aset #${r.asset_id}`,
                sub: reminderSub(r.next_reminder),
                badge: reminderBadge(r.next_reminder),
              }))}
            />

            <OverviewCard
              icon="FolderKanban"
              title="Task / Checklist"
              tone="violet"
              count={activeProjects.length}
              onMore={() => go('checklist')}
              moreLabel="Buka checklist"
            >
              <form className="ov-quick-add" onSubmit={addQuickProject}>
                <Icon name="Plus" size={14} />
                <input
                  value={quickAdd}
                  onChange={e => setQuickAdd(e.target.value)}
                  placeholder="Tambah task baru…"
                  disabled={quickAddSaving}
                />
              </form>

              {activeProjects.length === 0 ? (
                <div className="ov-empty">
                  <Icon name="CheckCircle2" size={14} className="ov-empty-icon" />
                  <span>Tidak ada project aktif</span>
                </div>
              ) : (
                <>
                  {visibleProjects.map(task => (
                    <div key={task.id} className="ov-row">
                      <button
                        type="button"
                        className="ov-check"
                        title="Tandai selesai"
                        onClick={() => toggleProject(task)}
                        disabled={savingId === task.id}
                      />
                      <div className="ov-row-main">
                        <div className="ov-row-name">{task.title}</div>
                        {task.note && <div className="ov-row-sub">{task.note}</div>}
                      </div>
                    </div>
                  ))}
                  {activeProjects.length > TASK_PREVIEW && (
                    <button
                      type="button"
                      className="ov-expand"
                      onClick={() => setProjectsExpanded(v => !v)}
                    >
                      {projectsExpanded
                        ? 'Sembunyikan'
                        : `Lihat semua (${activeProjects.length})`}
                      <Icon name={projectsExpanded ? 'ChevronUp' : 'ChevronDown'} size={12} />
                    </button>
                  )}
                </>
              )}
            </OverviewCard>

            <OverviewCard
              icon="Video"
              title="CCTV Down"
              tone="warning"
              count={downCctv.length}
              onMore={() => go('cctv')}
              items={downCctv.map(c => ({
                id: c.id,
                name: c.name,
                sub: c.ip,
                badge: c.location || null,
              }))}
            />

            <OverviewCard
              icon="Monitor"
              title="Jaringan Down"
              tone="danger"
              count={downHosts.length}
              onMore={() => go('hosts')}
              items={downHosts.map(h => ({
                id: h.id,
                name: h.name,
                sub: h.target,
                badge: h.latency ? `${Math.round(h.latency)}ms` : null,
              }))}
            />

            <OverviewCard
              icon="Network"
              title="UniFi Down"
              tone="violet"
              count={downUnifi.length}
              onMore={() => go('unifi')}
              items={downUnifi.map(d => ({
                id: d.mac || d.id,
                name: d.name,
                sub: d.ip || d.model || '-',
                badge: d.type || null,
              }))}
            />

            <OverviewCard
              icon="Router"
              title="Ruijie Down"
              tone="pink"
              count={downRuijie.length}
              onMore={() => go('ruijie')}
              items={downRuijie.map(d => ({
                id: d.mac || d.id,
                name: d.name,
                sub: d.ip || d.model || '-',
                badge: d.type || null,
              }))}
            />

            <OverviewCard
              icon="Package"
              title="PR / Order > 2 Minggu"
              tone="info"
              count={oldOrders.length}
              onMore={() => go('procurement')}
              items={oldOrders.map(o => ({
                id: o.id,
                name: o.item_name,
                sub: `${o.no_pr || ''}${o.vendor ? ' — ' + o.vendor : ''}`.trim(),
                badge: `${daysSince(o.order_date || o.created_at)}h`,
              }))}
            />
          </div>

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

function DownChip({ icon, label, count, tone, onClick }) {
  return (
    <button type="button" className={`ov-chip tone-${tone}`} onClick={onClick}>
      <Icon name={icon} size={12} />
      {label}
      <span className="ov-chip-count">{count}</span>
    </button>
  );
}

function OverviewCard({
  icon,
  title,
  tone = 'muted',
  count = 0,
  items = [],
  onMore,
  moreLabel = 'Lihat semua',
  emptyText = 'Semua normal',
  children,
}) {
  return (
    <div className={`card ov-card tone-${tone}`}>
      <div className="ov-card-head">
        <span className="ov-card-icon">
          <Icon name={icon} size={15} />
        </span>
        <span className="ov-card-title">{title}</span>
        <span className={`ov-count${count > 0 ? ' is-active' : ''}`}>{count}</span>
      </div>

      <div className="ov-card-body">
        {children || (
          items.length === 0 ? (
            <div className="ov-empty">
              <Icon name="CheckCircle2" size={14} className="ov-empty-icon" />
              <span>{emptyText}</span>
            </div>
          ) : (
            items.map(item => (
              <div key={item.id} className="ov-row">
                <span className="ov-dot" />
                <div className="ov-row-main">
                  <div className="ov-row-name">{item.name}</div>
                  {item.sub && <div className="ov-row-sub">{item.sub}</div>}
                </div>
                {item.badge && <span className="ov-row-badge">{item.badge}</span>}
              </div>
            ))
          )
        )}
      </div>

      {onMore && count > 0 && (
        <button type="button" className="ov-more" onClick={onMore}>
          {moreLabel}
          <Icon name="ArrowRight" size={11} />
        </button>
      )}
    </div>
  );
}
