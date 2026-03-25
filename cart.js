(function(){
  const $ = (sel, ctx=document) => ctx.querySelector(sel);
  const $$ = (sel, ctx=document) => Array.from(ctx.querySelectorAll(sel));

  function timeoutFetch(resource, options={}){
    const { timeout = 8000 } = options;
    return Promise.race([
      fetch(resource, options),
      new Promise((_, rej) => setTimeout(() => rej(new Error('Request timed out')), timeout))
    ]);
  }

  function formatPrice(num){
    try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR' }).format(num); }
    catch { return `₹${num}`; }
  }

  // Helper function to get product icon as fallback
  function getProductIcon(product) {
    const name = (product.name || '').toLowerCase();
    if (name.includes('bulb') || name.includes('light')) return 'EL';
    if (name.includes('switch') || name.includes('socket')) return 'SW';
    if (name.includes('wire') || name.includes('cable')) return 'WR';
    if (name.includes('hammer')) return 'HM';
    if (name.includes('wrench') || name.includes('spanner')) return 'WR';
    if (name.includes('drill')) return 'DR';
    if (name.includes('pliers')) return 'PL';
    if (name.includes('tape')) return 'TP';
    return 'PR';
  }

  // Helper function to get appropriate product images
  function getProductImage(product) {
    // Only use database images - no fallback placeholders
    if (product.images && product.images.length > 0 && product.images[0]) {
      return product.images[0];
    }
    
    // If no database image, return null
    return null;
  }

  // Local fallback cart helpers
  const LS_KEY = 'ravimart_cart';
  function lsGet(){ try { return JSON.parse(localStorage.getItem(LS_KEY)||'{}'); } catch { return {}; } }
  function lsSet(data){ try { localStorage.setItem(LS_KEY, JSON.stringify(data||{})); } catch {} }

  function calcTotals(items){
    const subtotal = items.reduce((s,it) => s + (it.unitPrice||0) * (it.qty||0), 0);
    const tax = Math.round(subtotal * 0.18);
    const shipping = subtotal >= 500 ? 0 : (subtotal > 0 ? 50 : 0);
    const total = subtotal + tax + shipping;
    return { subtotal, tax, shipping, total };
  }

  function renderTotals(t){
    $('#subtotal').textContent = formatPrice(t.subtotal);
    $('#tax').textContent = formatPrice(t.tax);
    $('#shipping').textContent = formatPrice(t.shipping);
    $('#total').textContent = formatPrice(t.total);
  }

  function renderItems(items){
    console.log('=== RENDER ITEMS STARTED ===');
    console.log('Items to render:', items);
    console.log('Items count:', items.length);
    
    const wrap = $('#cartItems');
    if (!wrap) {
      console.error('cartItems element not found');
      return;
    }
    
    wrap.innerHTML = '';
    if(!items.length){
      console.log('Cart is empty, showing empty message');
      const div = document.createElement('div');
      div.className = 'empty';
      div.innerHTML = 'Your cart is empty. <a href="./shop.html" class="link">Continue shopping</a>.';
      wrap.appendChild(div);
      renderTotals(calcTotals(items));
      updateCartCount(items);
      return;
    }

    console.log('Rendering', items.length, 'items');
    items.forEach((it, index) => {
      console.log(`Rendering item ${index}:`, it);
      
      const row = document.createElement('div');
      row.className = 'item';

      const media = document.createElement('div');
      media.className = 'item__media';
      
      // Add proper product images
      const img = document.createElement('img');
      img.alt = it.name || 'Product';
      const imageSrc = getProductImage(it);
      
      if (imageSrc && imageSrc.trim() !== '') {
        img.src = imageSrc;
        img.onerror = function() {
          this.style.display = 'none';
          media.innerHTML = `<div style="font-size: 20px; font-weight: 600; color: var(--brand); opacity: 0.3; display: grid; place-items: center; width: 100%; height: 100%;">${getProductIcon(it)}</div>`;
        };
        media.appendChild(img);
      } else {
        // No image available, show icon fallback immediately
        media.innerHTML = `<div style="font-size: 20px; font-weight: 600; color: var(--brand); opacity: 0.3; display: grid; place-items: center; width: 100%; height: 100%;">${getProductIcon(it)}</div>`;
      }

      const details = document.createElement('div');
      details.className = 'item__details';

      const title = document.createElement('h3');
      title.className = 'item__title';
      title.textContent = it.name || 'Item';

      const meta = document.createElement('div');
      meta.className = 'item__meta';
      meta.textContent = `SKU: ${it.productId || it._id || 'N/A'}`;

      const price = document.createElement('div');
      price.className = 'item__price';
      price.textContent = formatPrice(it.unitPrice || it.price || 0);

      details.appendChild(title);
      details.appendChild(meta);
      details.appendChild(price);

      const actions = document.createElement('div');
      actions.className = 'item__actions';

      const qty = document.createElement('div');
      qty.className = 'qty';
      
      const qtyInput = document.createElement('input');
      qtyInput.type = 'number';
      qtyInput.min = '1';
      qtyInput.max = '99';
      qtyInput.value = String(it.qty || 1);
      qtyInput.addEventListener('change', () => updateQty(it, parseInt(qtyInput.value) || 1));
      qtyInput.addEventListener('blur', () => {
        if(qtyInput.value < 1) qtyInput.value = '1';
        if(qtyInput.value > 99) qtyInput.value = '99';
      });

      qty.appendChild(document.createTextNode('Qty:'));
      qty.appendChild(qtyInput);

      const removeBtn = document.createElement('button');
      removeBtn.className = 'btn btn--danger btn--sm';
      removeBtn.textContent = 'Remove';
      removeBtn.addEventListener('click', () => removeItem(it));

      actions.appendChild(qty);
      actions.appendChild(removeBtn);

      row.appendChild(media);
      row.appendChild(details);
      row.appendChild(actions);
      wrap.appendChild(row);

      // Remove old event listeners by cloning and replacing
      const newQtyInput = qtyInput.cloneNode(true);
      qtyInput.parentNode.replaceChild(newQtyInput, qtyInput);
      newQtyInput.addEventListener('change', () => updateQty(it, parseInt(newQtyInput.value) || 1));
      newQtyInput.addEventListener('blur', () => {
        if(newQtyInput.value < 1) newQtyInput.value = '1';
        if(newQtyInput.value > 99) newQtyInput.value = '99';
      });
      
      const newRemoveBtn = removeBtn.cloneNode(true);
      removeBtn.parentNode.replaceChild(newRemoveBtn, removeBtn);
      newRemoveBtn.addEventListener('click', () => removeItem(it));
    });

    renderTotals(calcTotals(items));
    updateCartCount(items);
  }

  function updateCartCount(items){
    const count = items.reduce((sum, item) => sum + (item.qty || 1), 0);
    $$('[id="cartCount"]').forEach(el => {
      el.textContent = String(count);
    });
  }

  async function getCart(){
  console.log('=== GET CART STARTED ===');

  const localCart = Object.values(lsGet());

  try {

    const res = await timeoutFetch('/api/cart', {
      headers: { 'accept': 'application/json' },
      credentials: 'include'
    });

    if(!res.ok) throw new Error('Server cart failed');

    const json = await res.json();

    const serverItems =
      json?.items ||
      json?.data ||
      (Array.isArray(json) ? json : []);

    // ⭐ if server cart empty but local cart exists → use local
    if(serverItems.length === 0 && localCart.length > 0){
      console.log('Using local cart instead of empty server cart');
      return localCart;
    }

    return serverItems;

  } catch (err) {

    console.log('Using local cart fallback');

    return localCart;
  }
}

  async function setCart(items){
    // Try server update in background when possible; always update local for now
    try {
      await timeoutFetch('/api/cart', {
        method: 'PUT',
        headers: { 'content-type': 'application/json', 'accept': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ items: items.map(it => ({ productId: it.productId, qty: it.qty })) })
      });
    } catch {}
    const map = {};
    items.forEach(it => {
  if(it.productId) map[it.productId] = it;
});
    lsSet(map);
  }

  async function updateQty(item, qty){
    const items = await getCart();
    const next = items.map(it => it.productId === item.productId ? { ...it, qty } : it);
    await setCart(next);
    renderItems(next);
  }

  async function removeItem(item){
    const items = await getCart();
    const next = items.filter(it => it.productId !== item.productId);
    await setCart(next);
    renderItems(next);
  }

  async function clearCart(){
    await setCart([]);
    renderItems([]);
  }

  async function addToCart(product){
    const qty = Math.max(1, Math.min(10, Number($('#qty')?.value || '1', 10) || 1, Number($('#qty')?.max || '10') ));
    try {
      if(product && product._id){
        const res = await timeoutFetch('/api/cart/add', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'accept': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ productId: product._id, qty })
        });
        if (res.ok) {
          if(window.showToast) window.showToast('success', 'Product added to cart!');
          // Refresh cart to show new item
          const items = await getCart();
          renderItems(items);
          updateCartCount(items);
        } else {
          if(window.showToast) window.showToast('error', 'Unable to add item to cart');
        }
      }
    } catch {
      if(window.showToast) window.showToast('error', 'Cart is not available yet. Please try again later.');
    }
  }

  async function proceedCheckout(){
    // Navigate to proper checkout page - don't try to create order here
    // as we don't have shipping address, payment method, etc.
    console.log('Proceeding to checkout page...');
    window.location.href = './checkout.html';
  }

  document.addEventListener('DOMContentLoaded', async () => {
    $('#refreshCart')?.addEventListener('click', async () => {
      const items = await getCart();
      renderItems(items);
      if(window.showToast) window.showToast('success', 'Cart refreshed');
    });
    
    $('#clearCart')?.addEventListener('click', async () => {
      if(!confirm('Are you sure you want to clear your entire cart?')) return;
      await clearCart();
      if(window.showToast) window.showToast('success', 'Cart cleared');
    });
    
    $('#checkoutBtn')?.addEventListener('click', () => {
      const items = $$('[id="cartItems"] .item');
      if(items.length === 0) {
        if(window.showToast) window.showToast('error', 'Your cart is empty');
        return;
      }
      // Navigate to checkout page
      window.location.href = './checkout.html';
    });
    
    const items = await getCart();
    renderItems(items);
  });
})();
