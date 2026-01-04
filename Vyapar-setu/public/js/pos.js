// public/js/pos.js
document.addEventListener('DOMContentLoaded', () => {
  const $ = sel => document.querySelector(sel);
  const searchInput = $('#product-search');
  const searchBtn = $('#search-btn');
  const results = $('#search-results');
  const quick = $('#quick-products');
  const cartTableBody = document.querySelector('#cart-table tbody');

  // Display elements (summary)
  const subtotalEl = $('#subtotal');
  const taxEl = $('#tax');
  const discountDisplayEl = $('#discount-display'); // display span
  const totalEl = $('#total');
  const taxRateDisplay = $('#tax-rate-display');

  // Input elements (modal)
  const taxRateInput = $('#tax-rate');        // input in modal
  const discountInput = $('#discount-input'); // input in modal

  const checkoutBtn = $('#checkout-btn');
  const modal = $('#checkout-modal');
  const confirmCheckout = $('#confirm-checkout');
  const cancelCheckout = $('#cancel-checkout');
  const paymentMethodInput = $('#payment-method');
  const customerNameInput = $('#customer-name');
  const checkoutError = $('#checkout-error');
  const message = $('#message');

  const required = [
    { el: searchInput, name: '#product-search' },
    { el: results, name: '#search-results' },
    { el: cartTableBody, name: '#cart-table tbody' },
    { el: subtotalEl, name: '#subtotal' },
    { el: totalEl, name: '#total' },
    { el: checkoutBtn, name: '#checkout-btn' },
    { el: confirmCheckout, name: '#confirm-checkout' },
  ];

  const missing = required.filter(r => !r.el).map(r => r.name);
  if (missing.length) {
    console.error('POS: missing required DOM elements:', missing);
    if (document.body) {
      const warn = document.createElement('div');
      warn.style.background = '#fff4e5';
      warn.style.border = '1px solid #f59e0b';
      warn.style.padding = '12px';
      warn.style.margin = '12px 0';
      warn.textContent = 'POS: Some required UI elements are missing: ' + missing.join(', ') + '. Check the template.';
      document.body.prepend(warn);
    }
    return;
  }

  let cart = [];

  function escapeHtml(s = '') {
    return String(s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function recalc() {
    const subtotal = cart.reduce((s, it) => s + (Number(it.unit_price || 0) * Number(it.qty || 0)), 0);

    // read numeric inputs from the modal inputs (not from display spans)
    const taxRate = Number(taxRateInput ? taxRateInput.value : (taxRateDisplay ? taxRateDisplay.textContent : 0));
    const tax = +(subtotal * (taxRate / 100));

    const discount = Number(discountInput ? discountInput.value : 0);

    const total = Math.max(0, subtotal + tax - discount);

    // update displays
    subtotalEl.textContent = subtotal.toFixed(2);
    taxEl.textContent = tax.toFixed(2);
    discountDisplayEl.textContent = discount.toFixed(2);
    totalEl.textContent = total.toFixed(2);

    // also update the tax-rate display (if you want it to reflect input changes)
    if (taxRateDisplay) taxRateDisplay.textContent = taxRate.toString();
  }

  function attachCartEvents() {
    document.querySelectorAll('.qty-input').forEach(inp => {
      inp.addEventListener('change', (e) => {
        const i = Number(e.target.dataset.i);
        const v = Math.max(1, Number(e.target.value) || 1);
        cart[i].qty = v;
        renderCart();
      });
    });
    document.querySelectorAll('.remove-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const i = Number(e.target.dataset.i);
        cart.splice(i, 1);
        renderCart();
      });
    });
  }

  function renderCart() {
    cartTableBody.innerHTML = '';
    cart.forEach((item, i) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${escapeHtml(item.name)}</td>
        <td>₹${Number(item.unit_price || 0).toFixed(2)}</td>
        <td><input data-i="${i}" class="qty-input" type="number" min="1" value="${item.qty}" style="width:70px"></td>
        <td>₹${(Number(item.unit_price || 0) * item.qty).toFixed(2)}</td>
        <td><button data-i="${i}" class="remove-btn">Remove</button></td>
      `;
      if (item.stock_left !== undefined && item.qty > item.stock_left) {
        tr.style.background = '#fff1f0';
        tr.title = `Available stock: ${item.stock_left}`;
      }
      cartTableBody.appendChild(tr);
    });
    attachCartEvents();
    recalc();
  }

  async function searchProducts(q) {
    results.innerHTML = '';
    if (!q) return;
    try {
      const url = `/api/v1/pos/search?q=${encodeURIComponent(q)}&limit=10`;
      const res = await fetch(url, { credentials: 'same-origin' });
      if (!res.ok) {
        results.innerHTML = `<li>Error searching products (status ${res.status})</li>`;
        return;
      }
      const data = await res.json();
      if (!data || !Array.isArray(data.products)) { results.innerHTML = `<li>No results</li>`; return; }
      data.products.forEach(p => {
        const li = document.createElement('li');
        li.className = 'search-item';
        li.innerHTML = `<strong>${escapeHtml(p.name)}</strong> (₹${Number(p.unit_price || 0).toFixed(2)}) - Stock: ${p.stock_left || 0} <button data-sku="${escapeHtml(p.sku)}" class="add-btn">Add</button>`;
        results.appendChild(li);
      });
      results.querySelectorAll('.add-btn').forEach(b => b.addEventListener('click', e => addItemToCartBySku(e.target.dataset.sku)));
    } catch (err) {
      results.innerHTML = `<li>Search failed</li>`;
      console.error('Search request failed', err);
    }
  }

  async function addItemToCartBySku(sku) {
    if (!sku) return;
    const existing = cart.find(x => String(x.sku) === String(sku));
    if (existing) { existing.qty = Number(existing.qty || 0) + 1; renderCart(); return; }

    try {
      const res = await fetch(`/api/v1/pos/product/${encodeURIComponent(sku)}`, { credentials: 'same-origin' });
      if (!res.ok) { alert('Product fetch failed: ' + res.status); return; }
      const d = await res.json();
      if (!d.ok || !d.product) { alert('Product not found'); return; }
      const p = d.product;
      cart.push({ sku: p.sku, product_id: p._id, name: p.name, unit_price: p.unit_price || 0, qty: 1, stock_left: typeof p.stock_left !== 'undefined' ? p.stock_left : null });
      renderCart();
    } catch (err) {
      console.error('addItemToCartBySku error', err);
      alert('Network error while fetching product');
    }
  }

  checkoutBtn.addEventListener('click', () => {
    if (cart.length === 0) { alert('Cart is empty'); return; }
    if (checkoutError) checkoutError.style.display = 'none';
    if (modal) modal.style.display = 'block';
  });

  if (cancelCheckout) cancelCheckout.addEventListener('click', () => modal.style.display = 'none');

  if (confirmCheckout) {
    confirmCheckout.addEventListener('click', async () => {
      const payload = {
        items: cart.map(i => ({ sku: i.sku, name: i.name, unit_price: Number(i.unit_price) || 0, quantity: Number(i.qty) || 1 })),
        customer_name: customerNameInput ? customerNameInput.value || null : null,
        payment_method: paymentMethodInput ? paymentMethodInput.value || 'Cash' : 'Cash',
        tax_rate: Number(taxRateInput ? taxRateInput.value || 0 : 0),
        discount: Number(discountInput ? discountInput.value || 0 : 0)
      };

      for (const it of payload.items) {
        const cartItem = cart.find(c => String(c.sku) === String(it.sku));
        if (cartItem && typeof cartItem.stock_left !== 'undefined' && it.quantity > cartItem.stock_left) {
          if (checkoutError) { checkoutError.style.display = 'block'; checkoutError.textContent = `Insufficient stock for ${cartItem.name}. Available: ${cartItem.stock_left}`; }
          else alert(`Insufficient stock for ${cartItem.name}. Available: ${cartItem.stock_left}`);
          return;
        }
      }

      try {
        const resp = await fetch('/api/v1/pos/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify(payload)
        });
        const data = await resp.json();
        if (!data.ok) {
          if (checkoutError) { checkoutError.style.display = 'block'; checkoutError.textContent = data.error || 'Checkout failed'; }
          else alert(data.error || 'Checkout failed');
          return;
        }
        if (modal) modal.style.display = 'none';
        if (message) { message.style.display = 'block'; message.innerHTML = `Invoice created: <a href="/api/v1/pos/invoice/${data.invoice._id}" target="_blank">View Invoice</a>`; }
        cart = [];
        renderCart();
      } catch (err) {
        console.error('checkout error', err);
        if (checkoutError) { checkoutError.style.display = 'block'; checkoutError.textContent = 'Network error'; } else alert('Network error');
      }
    });
  }

  async function loadQuick() {
    if (!quick) return;
    try {
      const res = await fetch('/api/v1/pos/search?quick=1&limit=8', { credentials: 'same-origin' });
      const d = await res.json();
      if (!d || !Array.isArray(d.products)) return;
      quick.innerHTML = '';
      d.products.forEach(p => {
        const b = document.createElement('button');
        b.className = 'quick-btn';
        b.textContent = `${p.name} (₹${Number(p.unit_price || 0).toFixed(0)})`;
        b.addEventListener('click', () => {
          const existing = cart.find(x => String(x.sku) === String(p.sku));
          if (existing) existing.qty += 1; else cart.push({ sku: p.sku, name: p.name, unit_price: p.unit_price, qty: 1, stock_left: p.stock_left });
          renderCart();
        });
        quick.appendChild(b);
      });
    } catch (err) { console.warn('loadQuick error', err); }
  }

  if (searchBtn) searchBtn.addEventListener('click', () => searchProducts(searchInput.value.trim()));
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const val = searchInput.value.trim();
      if (!val) return;
      if (/^\d+$/.test(val)) { addItemToCartBySku(val); } else { searchProducts(val); }
      searchInput.value = '';
      e.preventDefault();
    }
  });

  window.addItemToCartBySku = addItemToCartBySku;
  renderCart();
  loadQuick();
});
