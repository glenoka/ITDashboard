import React from 'react';
import Icon from './Icon';

const TARGET = 99;

export default function SummaryCards({ stats = {} }) {
  const total = stats.total || 0;
  const up = stats.up || 0;
  const down = stats.down || 0;
  const availability = parseFloat(stats.availability) || 0;
  const avgLatency = Math.round(stats.avgLatency || 0);

  const delta = availability - TARGET;
  const trendUp = delta >= 0;
  const upPct = total ? Math.round((up / total) * 100) : 0;

  const supporting = [
    {
      label: 'Hosts Up',
      value: up,
      icon: 'CheckCircle2',
      tone: 'success',
      sub: total ? `${upPct}% dari ${total} host` : 'Belum ada host',
    },
    {
      label: 'Hosts Down',
      value: down,
      icon: 'XCircle',
      tone: down > 0 ? 'danger' : 'muted',
      sub: down > 0 ? 'Perlu perhatian' : 'Semua normal',
    },
    {
      label: 'Avg Latency',
      value: `${avgLatency}ms`,
      icon: 'Gauge',
      tone: avgLatency >= 300 ? 'warning' : 'muted',
      sub: avgLatency < 100 ? 'Responsif' : avgLatency < 300 ? 'Cukup baik' : 'Lambat',
    },
  ];

  return (
    <div className="dash-kpi-row">
      <div className="card kpi-hero fade-in">
        <div className="kpi-hero-top">
          <div>
            <div className="kpi-label">Availability</div>
            <div className="kpi-hero-value">
              {availability.toFixed(1)}<span>%</span>
            </div>
          </div>
          <span className="kpi-icon tone-success">
            <Icon name="Activity" size={20} />
          </span>
        </div>

        <div className={`trend trend-${trendUp ? 'up' : 'down'}`}>
          <Icon name={trendUp ? 'TrendingUp' : 'TrendingDown'} size={16} />
          <span>
            {delta >= 0 ? '+' : ''}{delta.toFixed(1)} pts vs target {TARGET}%
          </span>
        </div>

        <div className="kpi-hero-foot">
          <span><strong>{up}</strong> up</span>
          <span className="kpi-sep" />
          <span><strong>{down}</strong> down</span>
          <span className="kpi-sep" />
          <span><strong>{total}</strong> total</span>
        </div>
      </div>

      <div className="dash-kpi-grid">
        {supporting.map((k, i) => (
          <div
            key={k.label}
            className={`card kpi-card tone-${k.tone} fade-in`}
            style={{ animationDelay: `${80 + i * 60}ms` }}
          >
            <div className="kpi-card-head">
              <span className="kpi-label">{k.label}</span>
              <span className="kpi-icon">
                <Icon name={k.icon} size={20} />
              </span>
            </div>
            <div className="kpi-value">{k.value}</div>
            <div className="kpi-sub">{k.sub}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
