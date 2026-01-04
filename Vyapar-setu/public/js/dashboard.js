// public/js/dashboard.js
document.addEventListener('DOMContentLoaded', () => {
  const tbody = document.getElementById('recent-orders-body');
  if (!tbody) return;

  async function renderList() {
    try {
      const res = await fetch('/dashboard/recent-orders?limit=10', { credentials: 'same-origin' });
      if (!res.ok) return;
      const d = await res.json();
      if (!d.ok || !Array.isArray(d.invoices)) return;
      const list = d.invoices;
      if (!list.length) {
        tbody.innerHTML = '<tr><td colspan="7">No recent orders available</td></tr>';
        return;
      }
      tbody.innerHTML = '';
      list.forEach(order => {
        const tr = document.createElement('tr');
        const isDb = !!order._id;
        const txn = isDb ? (order.invoice_number || order._id) : (order.transaction_id || order.invoice_number || '—');
        const franchise = order.franchise_name || order.franchise || '—';
        const items = isDb ? (order.items || []).map(i=>`${i.name} × ${i.quantity}`).join('<br/>') : (order.product_name || '—');
        const qty = isDb ? (order.items || []).reduce((s,i)=>s + (Number(i.quantity)||0), 0) : (order.quantity || '—');
        const total = (Number(order.total_amount || order.total || 0)).toFixed(2);
        const date = new Date(order.createdAt || order.date || Date.now()).toLocaleString();

        tr.innerHTML = `
          <td>${txn}</td>
          <td>${franchise}</td>
          <td>${items}</td>
          <td>${qty}</td>
          <td>₹${total}</td>
          <td>${date}</td>
          <td>${isDb ? `<a href="/api/v1/pos/invoice/${order._id}" target="_blank">Print</a>` : '-'}</td>
        `;
        tbody.appendChild(tr);
      });
    } catch (err) {
      console.error('dashboard renderList error', err);
    }
  }

  // initial render and periodic refresh
  renderList();
  setInterval(renderList, 30_000); // refresh every 30s
});
