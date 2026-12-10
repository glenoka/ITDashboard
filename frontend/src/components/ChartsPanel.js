import React, { useEffect, useState, useCallback } from 'react';
import { Line } from 'react-chartjs-2';
import axios from 'axios';
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement,
  LineElement, Title, Tooltip, Legend, Filler
} from 'chart.js';
import Icon from './Icon';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler);

const API = process.env.REACT_APP_API_URL || '';

function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#64748B';
}

export default function ChartsPanel({ hosts = [], alerts = [] }) {
  const [selectedHostId, setSelectedHostId] = useState(null);
  const [latencyHistory, setLatencyHistory] = useState([]);
  const [loading, setLoading] = useState(false);

  const accent = cssVar('--accent');
  const muted = cssVar('--text-muted');
  const faint = cssVar('--text-faint');
  const text = cssVar('--text');
  const border = cssVar('--border');
  const card2 = cssVar('--card-2');

  // Set default selected host
  useEffect(() => {
    if (hosts.length > 0 && !selectedHostId) {
      setSelectedHostId(hosts[0].id);
    }
  }, [hosts, selectedHostId]);

  // Load latency history whenever selectedHostId changes
  const loadHistory = useCallback(async (hostId) => {
    if (!hostId) return;
    setLoading(true);
    try {
      const res = await axios.get(`${API}/api/hosts/${hostId}/history`);
      setLatencyHistory(res.data || []);
    } catch (e) {
      setLatencyHistory([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!selectedHostId) return;
    loadHistory(selectedHostId);
    const t = setInterval(() => loadHistory(selectedHostId), 15000);
    return () => clearInterval(t);
  }, [selectedHostId, loadHistory]);

  const upCount = hosts.filter(h => h.status === 'UP').length;
  const downCount = hosts.filter(h => h.status === 'DOWN').length;
  const unknownCount = hosts.filter(h => !h.status || h.status === 'UNKNOWN').length;

  // Filter valid latency points
  const validHistory = latencyHistory.filter(l => l.latency != null && l.latency > 0);

  const latencyLabels = validHistory.map(l => {
    const d = new Date(l.checked_at);
    return isNaN(d) ? l.checked_at : d.toLocaleTimeString('id-ID', { hour12: false, hour: '2-digit', minute: '2-digit' });
  });
  const latencyValues = validHistory.map(l => parseFloat(l.latency).toFixed(1));

  const lineData = {
    labels: latencyLabels,
    datasets: [{
      label: 'Latency (ms)',
      data: latencyValues,
      borderColor: accent,
      backgroundColor: accent + '0A',
      borderWidth: 1.5,
      pointRadius: 0,
      pointHoverRadius: 4,
      fill: true,
      tension: 0.35,
    }]
  };

  const lineOptions = {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 300 },
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: card2,
        borderColor: border,
        borderWidth: 1,
        titleColor: muted,
        bodyColor: text,
        padding: 10,
        callbacks: { label: ctx => ` ${ctx.parsed.y} ms` }
      }
    },
    scales: {
      x: {
        grid: { color: 'transparent' },
        ticks: { maxTicksLimit: 8, color: faint, font: { size: 10 } },
        border: { color: border }
      },
      y: {
        grid: { color: border },
        ticks: { color: faint, callback: v => `${v}ms`, font: { size: 10 } },
        border: { color: border },
        beginAtZero: true,
      }
    }
  };

  const selectedHost = hosts.find(h => h.id === selectedHostId);

  return (
    <div className="dash-chart-grid">
      {/* Latency Chart */}
      <div className="card chart-main">
        <div className="chart-head">
          <div className="chart-head-left">
            <span className="chart-title">Riwayat Latency</span>
            <span className="badge badge-neutral">1 jam</span>
            {loading && <span className="chart-note tone-warning">memuat…</span>}
            {!loading && validHistory.length > 0 && (
              <span className="chart-note">{validHistory.length} titik data</span>
            )}
          </div>
          {hosts.length > 0 && (
            <select
              className="input chart-select"
              value={selectedHostId || ''}
              onChange={e => {
                setLatencyHistory([]);
                setSelectedHostId(parseInt(e.target.value));
              }}
            >
              {hosts.map(h => (
                <option key={h.id} value={h.id}>{h.name} ({h.type === 'ip' ? 'ICMP' : 'HTTP'})</option>
              ))}
            </select>
          )}
        </div>

        {selectedHost && (
          <div className="chart-host-meta">
            <span className="mono faint">{selectedHost.target}</span>
            {selectedHost.status && (
              <span className={`badge badge-${selectedHost.status === 'UP' ? 'success' : 'danger'}`}>
                {selectedHost.status === 'UP' ? 'Up' : 'Down'}
              </span>
            )}
            {selectedHost.latency && (
              <span className="chart-note tone-warning">Saat ini: {Math.round(selectedHost.latency)}ms</span>
            )}
          </div>
        )}

        <div className="chart-canvas">
          {validHistory.length > 0 ? (
            <Line data={lineData} options={lineOptions} />
          ) : (
            <div className="empty-state empty-state-sm">
              <span className="empty-icon">
                <Icon name="RadioTower" size={20} />
              </span>
              <div className="empty-text">
                {loading ? 'Memuat data…' : hosts.length === 0 ? 'Tambahkan host untuk monitoring' : 'Mengumpulkan data latency…'}
              </div>
              {!loading && hosts.length > 0 && (
                <div className="empty-hint">Data muncul setelah beberapa siklus monitoring</div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Status breakdown */}
      <div className="card chart-side">
        <div className="chart-head">
          <span className="chart-title">Status Host</span>
          <span className="badge badge-neutral">{hosts.length}</span>
        </div>

        <div className="breakdown">
          {[
            { label: 'Up', count: upCount, tone: 'success' },
            { label: 'Down', count: downCount, tone: 'danger' },
            { label: 'Unknown', count: unknownCount, tone: 'muted' },
          ].map(r => (
            <div key={r.label} className={`breakdown-row tone-${r.tone}`}>
              <div className="breakdown-top">
                <span className="breakdown-label">
                  <span className="dot" />
                  {r.label}
                </span>
                <span className="breakdown-count">{r.count}</span>
              </div>
              <div className="breakdown-track">
                <div
                  className="breakdown-fill"
                  style={{ width: `${hosts.length ? (r.count / hosts.length) * 100 : 0}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="breakdown-foot">
          <div>
            <div className="kpi-label">Uptime</div>
            <div className="breakdown-uptime">
              {hosts.length ? Math.round((upCount / hosts.length) * 100) : 0}%
            </div>
          </div>
          {hosts.length > 0 && (
            <span className={`badge badge-${downCount > 0 ? 'danger' : 'success'}`}>
              {downCount > 0 ? `${downCount} down` : 'Semua up'}
            </span>
          )}
        </div>

        {alerts.length > 0 && (
          <div className="breakdown-alert">
            <Icon name="Bell" size={16} />
            <span>{alerts.length} alert aktif</span>
          </div>
        )}
      </div>
    </div>
  );
}
