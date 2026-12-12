import { fmtID } from './format';

// Teks WhatsApp untuk daftar PR berstatus Pending ('pr') — siap copy-paste
// ke WhatsApp (mis. kirim ke Accounting). Format per item:
// No. NoPR — Nama Item (Qty) — Order tgl. Urut berdasarkan tgl order.
export function formatPendingOrdersWaText(allOrders, now = new Date()) {
  const pending = (allOrders || [])
    .filter(o => String(o.status || 'pr') === 'pr')
    .sort((a, b) => String(a.order_date || '').localeCompare(String(b.order_date || '')) || (a.id - b.id));
  const lines = pending.map((o, i) => {
    const noPr = String(o.no_pr || '').trim() || '-';
    const item = String(o.item_name || '-').trim();
    const qty = `${o.qty ?? '-'}${o.unit ? ` ${o.unit}` : ''}`;
    return `${i + 1}. ${noPr} — ${item} (${qty}) — Order ${fmtID(o.order_date)}`;
  });
  return [
    `*Daftar PR Pending* — ${now.toLocaleDateString('id-ID')}`,
    '',
    ...(lines.length ? lines : ['- (tidak ada PR pending)']),
    '',
    `Jumlah: ${pending.length} item`,
  ].join('\n');
}
