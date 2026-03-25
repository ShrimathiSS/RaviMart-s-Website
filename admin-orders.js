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

  const FLOW = ['Pending', 'Packed', 'Shipped', 'Delivered'];

  // Fallback local orders store
  const LS_KEY = 'ravimart_admin_orders';
  function lsGet(){ try { return JSON.parse(localStorage.getItem(LS_KEY)||'[]'); } catch { return []; } }
  function lsSet(items){ try { localStorage.setItem(LS_KEY, JSON.stringify(items||[])); } catch {} }
  function seedIfEmpty(){
    const items = lsGet();
    if(items.length) return;
    const now = Date.now();
    lsSet([
      { _id:'SIM-1001', user:{ name:'Ravi Kumar' }, createdAt:new Date(now-86400000).toISOString(), totals:{ total:1299 }, orderStatus:'Pending' },
      { _id:'SIM-1002', user:{ name:'Sita Devi' }, createdAt:new Date(now-5400000).toISOString(), totals:{ total:2599 }, orderStatus:'Packed' },
      { _id:'SIM-1003', user:{ name:'Amit Shah' }, createdAt:new Date(now-3600000).toISOString(), totals:{ total:499 }, orderStatus:'Shipped' },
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

  async function fetchOrders({ search, status }={}){
    try {
      const q = new URLSearchParams();
      if(search) q.set('q', search);
      if(status) q.set('status', status);
      q.set('limit','200');
      const res = await timeoutFetch(`/api/admin/orders?${q.toString()}`, { headers: { 'accept': 'application/json' }, credentials: 'include' });
      if(!res.ok) throw new Error('fail');
      const json = await res.json();
      const items = json?.data || json || [];
      return Array.isArray(items) ? items : [];
    } catch {
      seedIfEmpty();
      let items = lsGet();
      if(search){
        const ql = search.toLowerCase();
        items = items.filter(o => String(o._id||'').toLowerCase().includes(ql) || (o.user?.name||'').toLowerCase().includes(ql));
      }
      if(status){ items = items.filter(o => (o.orderStatus||'').toLowerCase() === status.toLowerCase()); }
      return items;
    }
  }

  async function updateStatus(id, status){
    try {
      const res = await timeoutFetch(`/api/admin/orders/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', 'accept': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status })
      });
      if(!res.ok) throw new Error('fail');
      // optional: trigger notification
      try { await timeoutFetch(`/api/admin/orders/${encodeURIComponent(id)}/notify`, { method: 'POST', credentials: 'include' }); } catch {}
      return true;
    } catch {
      // Fallback local
      const items = lsGet();
      const idx = items.findIndex(o => o._id === id);
      if(idx>=0){ items[idx].orderStatus = status; lsSet(items); }
      return true;
    }
  }

  function badge(status){
    const s = (status||'').toLowerCase();
    if(s==='pending') return '<span class="badge badge--pending">Pending</span>';
    if(s==='packed') return '<span class="badge badge--packed">Packed</span>';
    if(s==='shipped') return '<span class="badge badge--shipped">Shipped</span>';
    if(s==='delivered') return '<span class="badge badge--delivered">Delivered</span>';
    return status||'—';
  }

  function renderRows(items){
    const tbody = $('#tbody');
    tbody.innerHTML = '';
    if(!items || !items.length){
      const tr = document.createElement('tr');
      const td = document.createElement('td'); td.colSpan = 6; td.className = 'muted'; td.textContent = 'No orders found.';
      tr.appendChild(td); tbody.appendChild(tr); return;
    }
    items.forEach(o => {
      const tr = document.createElement('tr');
      const id = document.createElement('td');
      const link = document.createElement('a'); link.href = `./tracking.html?orderId=${encodeURIComponent(o._id||'')}`; link.textContent = String(o._id||'').slice(-8);
      id.appendChild(link);
      const cust = document.createElement('td'); cust.textContent = o.user?.name || o.customerName || '—';
      const dt = document.createElement('td'); dt.textContent = o.createdAt ? new Date(o.createdAt).toLocaleString() : '—';
      const total = document.createElement('td'); total.textContent = formatPrice(o.totals?.total ?? o.totals?.grandTotal ?? o.total ?? 0);
      const status = document.createElement('td'); status.innerHTML = badge(o.orderStatus || o.status);
      const actions = document.createElement('td'); actions.className = 'actions';

      const sel = document.createElement('select'); sel.className = 'select'; FLOW.forEach(s => { const op = document.createElement('option'); op.value = s; op.textContent = s; if((o.orderStatus||'')===s) op.selected=true; sel.appendChild(op); });
      const upd = document.createElement('button'); upd.className='btn'; upd.textContent='Update';
      upd.addEventListener('click', async () => { upd.disabled=true; upd.textContent='Updating...'; await updateStatus(o._id, sel.value); await refresh(); upd.disabled=false; upd.textContent='Update'; });

      actions.appendChild(sel); actions.appendChild(upd);

      tr.appendChild(id); tr.appendChild(cust); tr.appendChild(dt); tr.appendChild(total); tr.appendChild(status); tr.appendChild(actions);
      tbody.appendChild(tr);
    });
  }

  async function refresh(){
    const search = $('#search')?.value?.trim() || '';
    const status = $('#statusFilter')?.value || '';
    const items = await fetchOrders({ search, status });
    renderRows(items);
  }

  async function logout(){
    try { await timeoutFetch('/api/admin/logout', { method: 'POST', credentials: 'include' }); } catch {}
    window.location.href = './admin-login.html';
  }

  document.addEventListener('DOMContentLoaded', async () => {
    await guard();
    $('#applyFilters')?.addEventListener('click', refresh);
    $('#refresh')?.addEventListener('click', refresh);
    $('#logoutBtn')?.addEventListener('click', logout);
    await refresh();
  });
})();
