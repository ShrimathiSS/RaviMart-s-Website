(function(){
  const $ = (sel, ctx=document) => ctx.querySelector(sel);

  function timeoutFetch(resource, options={}){
    const { timeout = 10000 } = options;
    return Promise.race([
      fetch(resource, options),
      new Promise((_, rej) => setTimeout(() => rej(new Error('Request timed out')), timeout))
    ]);
  }

  function formatPrice(num){
    try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR' }).format(num); }
    catch { return `₹${num}`; }
  }

  // Fallback local persistence for admin products
  const LS_KEY = 'ravimart_admin_products';
  function lsGet(){ try { return JSON.parse(localStorage.getItem(LS_KEY)||'[]'); } catch { return []; } }
  function lsSet(items){ try { localStorage.setItem(LS_KEY, JSON.stringify(items||[])); } catch {} }
  function seedIfEmpty(){
    const items = lsGet();
    if(items.length) return;
    lsSet([
      { _id:'p1', name:'LED Bulb 12W', sku:'LED12W', price:199, discount:0, stock:12, isActive:true, category:'electricals' },
      { _id:'p2', name:'Hammer 16oz', sku:'HAM16', price:349, discount:0, stock:2, isActive:true, category:'hardware' },
      { _id:'p3', name:'Insulated Pliers', sku:'PLIERSI', price:299, discount:0, stock:0, isActive:false, category:'tools' },
    ]);
  }

  async function guard(){
    try {
      const res = await timeoutFetch('/api/admin/me', { headers: { 'accept': 'application/json' }, credentials: 'include' });
      if(res.status === 401 || res.status === 403) throw new Error('unauthorized');
    } catch {
      window.location.href = './admin-login.html';
    }
  }

  async function fetchProducts({ search }={}){
    // Try backend first
    try {
      const q = new URLSearchParams();
      if(search) q.set('q', search);
      q.set('limit','200');
      const res = await timeoutFetch(`/api/admin/products?${q.toString()}`, { headers: { 'accept': 'application/json' }, credentials: 'include' });
      if(!res.ok) throw new Error('fail');
      const json = await res.json();
      const items = json?.data || json || [];
      return Array.isArray(items) ? items : [];
    } catch {
      // Fallback from local storage
      seedIfEmpty();
      let items = lsGet();
      if(search){
        const ql = search.toLowerCase();
        items = items.filter(p => (p.name||'').toLowerCase().includes(ql) || (p.sku||'').toLowerCase().includes(ql));
      }
      return items;
    }
  }

  async function createProduct(payload){
    // Try backend
    try {
      const res = await timeoutFetch('/api/admin/products', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'accept': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      if(!res.ok) throw new Error('fail');
      const json = await res.json().catch(()=>({}));
      return json?.data || json || payload;
    } catch {
      // Fallback local
      const items = lsGet();
      const _id = 'LP-' + Math.random().toString(36).slice(2,10);
      const next = { ...payload, _id };
      items.push(next);
      lsSet(items);
      return next;
    }
  }

  async function updateProduct(id, payload){
    try {
      const res = await timeoutFetch(`/api/admin/products/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json', 'accept': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      if(!res.ok) throw new Error('fail');
      const json = await res.json().catch(()=>({}));
      return json?.data || json || payload;
    } catch {
      const items = lsGet();
      const idx = items.findIndex(p => p._id === id);
      if(idx >= 0){ items[idx] = { ...items[idx], ...payload }; lsSet(items); return items[idx]; }
      return payload;
    }
  }

  async function deleteProduct(id){
    try {
      const res = await timeoutFetch(`/api/admin/products/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { 'accept': 'application/json' },
        credentials: 'include',
      });
      if(!res.ok) throw new Error('fail');
    } catch {}
    // Always try to remove locally too
    const items = lsGet().filter(p => p._id !== id);
    lsSet(items);
  }

  async function adjustStock(id, delta){
    try {
      const res = await timeoutFetch(`/api/admin/products/${encodeURIComponent(id)}/stock`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', 'accept': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ delta })
      });
      if(!res.ok) throw new Error('fail');
      const json = await res.json().catch(()=>({}));
      return json?.data || json || null;
    } catch {
      const items = lsGet();
      const idx = items.findIndex(p => p._id === id);
      if(idx >=0){ items[idx].stock = Math.max(0, (items[idx].stock||0)+delta); lsSet(items); return items[idx]; }
      return null;
    }
  }

  function renderRows(items){
    const tbody = $('#tbody');
    tbody.innerHTML = '';
    if(!items || !items.length){
      const tr = document.createElement('tr');
      const td = document.createElement('td'); td.colSpan = 6; td.className = 'muted'; td.textContent = 'No products found.';
      tr.appendChild(td); tbody.appendChild(tr); return;
    }
    items.forEach(p => {
      const tr = document.createElement('tr');
      const name = document.createElement('td'); name.innerHTML = `<div style="font-weight:600;">${p.name||'—'}</div><div class="muted">${p.category||''}</div>`;
      const sku = document.createElement('td'); sku.textContent = p.sku || '—';
      const price = document.createElement('td'); price.innerHTML = `${formatPrice(p.price||0)}${p.discount?` <span class="muted">(-${formatPrice(p.discount)})</span>`:''}`;
      const stock = document.createElement('td');
      const stockWrap = document.createElement('div'); stockWrap.style.display='flex'; stockWrap.style.gap='6px'; stockWrap.style.alignItems='center';
      const dec = document.createElement('button'); dec.className='btn'; dec.textContent='-';
      const val = document.createElement('span'); val.textContent = String(p.stock ?? 0);
      const inc = document.createElement('button'); inc.className='btn'; inc.textContent='+';
      dec.addEventListener('click', async () => { await adjustStock(p._id, -1); await refresh(); });
      inc.addEventListener('click', async () => { await adjustStock(p._id, +1); await refresh(); });
      stockWrap.appendChild(dec); stockWrap.appendChild(val); stockWrap.appendChild(inc);
      stock.appendChild(stockWrap);
      const status = document.createElement('td'); status.textContent = (p.isActive===false)?'Inactive':'Active';
      const actions = document.createElement('td'); actions.className = 'actions';
      const edit = document.createElement('button'); edit.className='btn'; edit.textContent='Edit'; edit.addEventListener('click', () => openDrawer(p));
      const del = document.createElement('button'); del.className='btn'; del.textContent='Delete'; del.addEventListener('click', () => onDelete(p));
      actions.appendChild(edit); actions.appendChild(del);

      tr.appendChild(name); tr.appendChild(sku); tr.appendChild(price); tr.appendChild(stock); tr.appendChild(status); tr.appendChild(actions);
      tbody.appendChild(tr);
    });
  }

  function openDrawer(p){
    $('#drawerTitle').textContent = p? 'Edit Product' : 'Add Product';
    $('#_id').value = p?._id || '';
    $('#name').value = p?.name || '';
    $('#sku').value = p?.sku || '';
    $('#category').value = p?.category || '';
    $('#price').value = p?.price ?? '';
    $('#discount').value = p?.discount ?? '';
    $('#stock').value = p?.stock ?? '';
    $('#isActive').value = String(p?.isActive !== false);
    $('#description').value = p?.description || '';
    $('#formError').textContent = '';
    $('#nameError').textContent = '';
    $('#priceError').textContent = '';
    $('#stockError').textContent = '';

    $('#drawer').classList.add('open');
    $('#drawer').setAttribute('aria-hidden','false');
  }

  function closeDrawer(){
    $('#drawer').classList.remove('open');
    $('#drawer').setAttribute('aria-hidden','true');
  }

  function validateForm(){
    const data = {
      _id: $('#_id').value || undefined,
      name: $('#name').value.trim(),
      sku: $('#sku').value.trim(),
      category: $('#category').value.trim(),
      price: Number($('#price').value),
      discount: Number($('#discount').value||0),
      stock: parseInt($('#stock').value||'0', 10),
      isActive: $('#isActive').value === 'true',
      description: $('#description').value.trim(),
    };
    let ok = true;
    $('#nameError').textContent = '';
    $('#priceError').textContent = '';
    $('#stockError').textContent = '';
    if(!data.name){ $('#nameError').textContent = 'Name is required'; ok = false; }
    if(!(data.price >= 0)){ $('#priceError').textContent = 'Invalid price'; ok = false; }
    if(!(data.stock >= 0)){ $('#stockError').textContent = 'Invalid stock'; ok = false; }
    return { ok, data };
  }

  async function onSave(e){
    e.preventDefault();
    const btn = $('#saveBtn');
    const prev = btn.textContent; btn.disabled = true; btn.textContent = 'Saving...';
    $('#formError').textContent = '';
    const { ok, data } = validateForm();
    if(!ok){ btn.disabled=false; btn.textContent = prev; return; }

    try {
      if(data._id){ await updateProduct(data._id, data); }
      else { await createProduct(data); }
      closeDrawer();
      await refresh();
    } catch {
      $('#formError').textContent = 'Failed to save product.';
    } finally {
      btn.disabled=false; btn.textContent = prev;
    }
  }

  async function onDelete(p){
    if(!confirm(`Delete product: ${p.name}?`)) return;
    await deleteProduct(p._id);
    await refresh();
  }

  async function refresh(){
    const search = $('#search')?.value?.trim() || '';
    const items = await fetchProducts({ search });
    renderRows(items);
  }

  async function logout(){
    try { await timeoutFetch('/api/admin/logout', { method: 'POST', credentials: 'include' }); } catch {}
    window.location.href = './admin-login.html';
  }

  document.addEventListener('DOMContentLoaded', async () => {
    await guard();
    seedIfEmpty();
    $('#addProduct')?.addEventListener('click', () => openDrawer());
    $('#closeDrawer')?.addEventListener('click', closeDrawer);
    $('#productForm')?.addEventListener('submit', onSave);
    $('#applySearch')?.addEventListener('click', refresh);
    $('#logoutBtn')?.addEventListener('click', logout);
    await refresh();
  });
})();
