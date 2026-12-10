const KEY = 'dashboard_it_hidden_tabs';

export const ALL_TABS = [
  { id: 'dashboard', icon: 'Gauge', label: 'Dashboard' },
  { id: 'hosts', icon: 'Monitor', label: 'Host Connection' },
  { id: 'cctv', icon: 'Video', label: 'CCTV' },
  { id: 'printer', icon: 'Printer', label: 'Printer' },
  { id: 'unifi', icon: 'Network', label: 'UniFi' },
  { id: 'ruijie', icon: 'Router', label: 'Ruijie' },
  { id: 'procurement', icon: 'Package', label: 'PR/Order' },
  { id: 'password-manager', icon: 'KeyRound', label: 'Password Manager' },
  { id: 'asset', icon: 'Boxes', label: 'Aset IT' },
  { id: 'reminders', icon: 'Bell', label: 'Reminder' },
  { id: 'sop', icon: 'FileText', label: 'SOP' },
  { id: 'checklist', icon: 'ListChecks', label: 'Checklist' },
  { id: 'history', icon: 'History', label: 'History' },
  { id: 'backup', icon: 'Database', label: 'Backup DB' },
];

export function loadHiddenTabs() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || [];
  } catch (e) {
    return [];
  }
}

export function saveHiddenTabs(hidden) {
  try {
    localStorage.setItem(KEY, JSON.stringify(hidden));
  } catch (e) {}
}
