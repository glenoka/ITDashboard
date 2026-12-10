import React, { useEffect, useState } from 'react';
import Icon from './Icon';

export default function AlertToast({ alert, onDismiss }) {
  const [visible, setVisible] = useState(false);
  const isDown = alert.status === 'DOWN';

  useEffect(() => {
    // Trigger fade-in
    const t = setTimeout(() => setVisible(true), 10);
    return () => clearTimeout(t);
  }, []);

  const color = isDown ? 'var(--danger)' : 'var(--success)';
  const border = isDown ? 'rgba(239,68,68,0.45)' : 'rgba(14,159,110,0.45)';
  const label = isDown ? 'Down' : 'Pulih';

  return (
    <div
      onClick={onDismiss}
      style={{
        background: 'var(--card)',
        border: `1px solid ${border}`,
        borderLeft: `3px solid ${color}`,
        borderRadius: 8,
        padding: '7px 8px 7px 9px',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        gap: 7,
        boxShadow: 'var(--shadow)',
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateX(0)' : 'translateX(16px)',
        transition: 'opacity 0.2s ease, transform 0.2s ease',
        width: 232,
        maxWidth: 'calc(100vw - 32px)',
      }}
    >
      <Icon name={isDown ? 'XCircle' : 'CheckCircle2'} size={14} color={color} style={{ flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
          <span style={{ fontSize: 9, fontWeight: 800, color, letterSpacing: '0.05em', textTransform: 'uppercase', flexShrink: 0 }}>
            {label}
          </span>
          <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {alert.hostName}
          </span>
        </div>
        <div style={{ fontSize: 9.5, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: 'var(--mono)', marginTop: 1 }}>
          {alert.target ? `${alert.target} · ` : ''}{new Date(alert.timestamp).toLocaleTimeString('id-ID', { hour12: false })}
        </div>
      </div>
      <button
        onClick={e => { e.stopPropagation(); onDismiss(); }}
        aria-label="Tutup notifikasi"
        style={{ color: 'var(--text-faint)', background: 'none', border: 'none', cursor: 'pointer', flexShrink: 0, padding: 1, display: 'flex' }}
      ><Icon name="X" size={12} /></button>
    </div>
  );
}
