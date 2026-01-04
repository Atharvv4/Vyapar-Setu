// public/js/lowStockAdmin.js
document.addEventListener('DOMContentLoaded', () => {
  function showMessage(msg, isError) {
    const el = document.querySelector('.lowstock-admin') || document.body;
    let node = document.getElementById('ls-msg');
    if (!node) {
      node = document.createElement('div');
      node.id = 'ls-msg';
      node.style.margin = '8px 0';
      el.prepend(node);
    }
    node.textContent = msg;
    node.style.color = isError ? 'red' : 'green';
    setTimeout(() => { if (node) node.textContent = ''; }, 5000);
  }

  document.querySelectorAll('button.approve').forEach(b => {
    b.addEventListener('click', async (e) => {
      const id = e.target.dataset.id;
      if (!confirm('Approve this request and add stock to products?')) return;
      try {
        const res = await fetch(`/order/low-stock/admin/requests/${encodeURIComponent(id)}/approve`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin'
        });
        const data = await res.json();
        if (!data.ok) return showMessage(data.error || 'Approve failed', true);
        showMessage('Request approved');
        // reload to reflect changes
        setTimeout(() => location.reload(), 700);
      } catch (err) {
        console.error(err);
        showMessage('Network error', true);
      }
    });
  });

  document.querySelectorAll('button.reject').forEach(b => {
    b.addEventListener('click', async (e) => {
      const id = e.target.dataset.id;
      if (!confirm('Reject this request?')) return;
      try {
        const res = await fetch(`/order/low-stock/admin/requests/${encodeURIComponent(id)}/reject`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin'
        });
        const data = await res.json();
        if (!data.ok) return showMessage(data.error || 'Reject failed', true);
        showMessage('Request rejected');
        setTimeout(() => location.reload(), 700);
      } catch (err) {
        console.error(err);
        showMessage('Network error', true);
      }
    });
  });
});
