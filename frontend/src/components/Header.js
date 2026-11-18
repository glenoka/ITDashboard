import React, { useState, useEffect } from 'react';
import { useTheme } from '../context/ThemeContext';
import Icon from './Icon';
import { ALL_TABS } from '../utils/tabs';

export default function Header({ wsStatus, notifStatus, onRequestNotif, activePage, onChangePage, onLogout, onOpenSettings, hiddenTabs }) {
  const [time, setTime] = useState(new Date());
  const [mobileOpen, setMobileOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const wsColor = wsStatus === 'connected' ? 'var(--success)' : wsStatus === 'connecting' ? 'var(--warning)' : 'var(--danger)';
  const wsLabel = wsStatus === 'connected' ? 'Live' : wsStatus === 'connecting' ? 'Menghubung' : 'Offline';
  const notifColor = notifStatus === 'granted' ? 'var(--success)' : notifStatus === 'denied' ? 'var(--danger)' : 'var(--warning)';

  const PAGE_TITLES = {
    dashboard: 'Ringkasan Operasional',
    hosts: 'Host Connection',
    cctv: 'CCTV Monitoring',
    printer: 'Monitoring Printer',
    unifi: 'UniFi Controller',
    ruijie: 'Ruijie Cloud',
    procurement: 'PR / Order — Market List',
    'password-manager': 'Password Manager Host',
    asset: 'Inventaris Aset IT',
    history: 'Status History Log',
    sop: 'SOP & Policy IT',
    checklist: 'Checklist IT',
  };

  const TABS = ALL_TABS.filter(t => !hiddenTabs.includes(t.id));

  const iconBtn = { background: 'var(--hover)', border: '1px solid var(--border)', color: 'var(--text-muted)', borderRadius: 12, padding: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' };

  const sidebar = (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Brand */}
      <div className="flex items-center gap-3" style={{ padding: '20px 18px 18px' }}>
        <div style={{ width: 36, height: 36, flexShrink: 0, background: 'var(--accent)', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
          <Icon name="Hexagon" size={20} />
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontFamily: 'var(--ui-heading)', fontWeight: 700, fontSize: 15, color: 'var(--text)', lineHeight: 1.1, whiteSpace: 'nowrap' }}>Dashboard IT</div>
          <div style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 500, letterSpacing: '0.1em', marginTop: 3, whiteSpace: 'nowrap' }}>SYSTEM MONITORING</div>
        </div>
      </div>

      {/* Current section label */}
      <div style={{ padding: '0 18px 10px', fontSize: 10, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-faint)' }}>
        Menu Utama
      </div>

      {/* Nav items */}
      <nav style={{ flex: 1, overflowY: 'auto', padding: '0 10px' }}>
        {TABS.map(tab => {
          const isActive = activePage === tab.id;
          return (
            <button key={tab.id} onClick={() => { onChangePage(tab.id); setMobileOpen(false); }}
              className="nav-item"
              style={{
                display: 'flex', alignItems: 'center', gap: 11, width: '100%', padding: '10px 12px', marginBottom: 2,
                fontSize: 13, fontWeight: isActive ? 600 : 500,
                color: isActive ? 'var(--accent)' : 'var(--text-muted)',
                background: isActive ? 'rgba(239, 68, 68, 0.10)' : 'transparent',
                border: '1px solid transparent', borderRadius: 12, textAlign: 'left', fontFamily: 'inherit',
              }}
              onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = 'var(--hover)'; }}
              onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = 'transparent'; }}>
              <Icon name={tab.icon} size={20} />
              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Footer */}
      <div style={{ padding: '12px 14px 14px', borderTop: '1px solid var(--border)' }}>
        <div className="flex items-center justify-between" style={{ marginBottom: 10, padding: '0 4px' }}>
          <div className="flex items-center gap-2">
            <span className="status-dot" style={{ color: wsColor }} />
            <span style={{ fontSize: 11, fontWeight: 600, color: wsColor }}>{wsLabel}</span>
          </div>
          <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>{time.toLocaleTimeString('id-ID', { hour12: false })}</span>
        </div>
        <div className="flex items-center gap-2">
          {notifStatus !== 'unsupported' && (
            <button title={notifStatus === 'granted' ? 'Notifikasi aktif' : 'Aktifkan notifikasi'}
              onClick={notifStatus !== 'granted' ? onRequestNotif : undefined} style={iconBtn}>
              <Icon name={notifStatus === 'granted' ? 'Bell' : 'BellOff'} size={18} color={notifColor} />
            </button>
          )}
          <button onClick={toggleTheme} title={theme === 'dark' ? 'Mode terang' : 'Mode gelap'} style={iconBtn}>
            <Icon name={theme === 'dark' ? 'Sun' : 'Moon'} size={18} />
          </button>
          <button onClick={onOpenSettings} title="Pengaturan" style={iconBtn}>
            <Icon name="Settings" size={18} />
          </button>
          <button onClick={onLogout} title="Keluar" style={iconBtn}>
            <Icon name="LogOut" size={18} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside style={{ position: 'fixed', top: 0, left: 0, bottom: 0, width: 'var(--sidebar-w)', background: 'var(--sidebar, #FFFFFF)', borderRight: '1px solid var(--border)', zIndex: 40 }}>
        {sidebar}
      </aside>

      {/* Mobile header */}
      <div className="sm:hidden" style={{ position: 'sticky', top: 0, zIndex: 40, background: 'var(--card)', borderBottom: '1px solid var(--border)', padding: '10px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div className="flex items-center gap-2">
          <div style={{ width: 30, height: 30, background: 'var(--accent)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
            <Icon name="Hexagon" size={18} />
          </div>
          <span style={{ fontFamily: 'var(--ui-heading)', fontWeight: 700, fontSize: 14 }}>Dashboard IT</span>
        </div>
        <button onClick={() => setMobileOpen(v => !v)} title="Menu" style={iconBtn}><Icon name={mobileOpen ? 'X' : 'Menu'} size={18} /></button>
      </div>
      {mobileOpen && (
        <div className="sm:hidden" style={{ position: 'fixed', inset: 0, zIndex: 39, background: 'rgba(15,23,42,0.35)' }} onClick={() => setMobileOpen(false)}>
          <aside style={{ position: 'absolute', top: 0, left: 0, bottom: 0, width: 'var(--sidebar-w)', background: 'var(--card)' }} onClick={e => e.stopPropagation()}>
            {sidebar}
          </aside>
        </div>
      )}
    </>
  );
}
