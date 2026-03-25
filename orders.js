(function(){
  const $ = (sel, ctx=document) => ctx.querySelector(sel);

  function timeoutFetch(resource, options={}) {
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

  async function getMe(){
    try {
      const res = await timeoutFetch('/api/auth/me', { credentials: 'include', headers: { 'accept': 'application/json' } });
      if(res.status === 401) throw new Error('unauthorized');
      return await res.json();
    } catch (error) {
      console.error('getMe error:', error);
      return null;
    }
  }

  // Fetch all consultations for a user
  async function getConsultations() {
    try {
      const res = await timeoutFetch('/api/consultations', { credentials:'include' });
      if(!res.ok) return [];
      const data = await res.json();
      return data.data || data || [];
    } catch (err) {
      console.error('Failed to fetch consultations:', err);
      return [];
    }
  }

  async function renderOrders(orders){
    const tbody = $('#ordersBody');
    if(!tbody) return;
    tbody.innerHTML = '';

    if(!orders || !orders.length){
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 6; td.textContent = 'No orders yet.'; td.className = 'empty';
      tr.appendChild(td); tbody.appendChild(tr); 
      return;
    }

    // Fetch user's existing consultations
    const consultations = await getConsultations();

    orders.forEach(o => {
      const tr = document.createElement('tr');

      const oid = String(o._id || o.orderId || '');
      const idTd = document.createElement('td');
      const link = document.createElement('a');
      link.href = `./invoice.html?orderId=${encodeURIComponent(oid)}`;
      link.textContent = oid.slice(-8) || '—';
      idTd.appendChild(link);

      const dateTd = document.createElement('td');
      dateTd.textContent = o.createdAt ? new Date(o.createdAt).toLocaleString() : '-';

      const statusTd = document.createElement('td');
      statusTd.textContent = o.orderStatus || 'Pending';

      const totalTd = document.createElement('td');
      totalTd.textContent = formatPrice(o.totals?.total || 0);

      const actionsTd = document.createElement('td');
      const invoiceBtn = document.createElement('a');
      invoiceBtn.className='btn btn--pill'; 
      invoiceBtn.textContent='Invoice';
      invoiceBtn.href = `./invoice.html?orderId=${encodeURIComponent(oid)}`;

      const trackBtn = document.createElement('a');
      trackBtn.className='btn btn--pill'; 
      trackBtn.textContent='Track';
      trackBtn.style.marginLeft='6px';
      trackBtn.href = `./tracking.html?orderId=${encodeURIComponent(oid)}`;

      actionsTd.appendChild(invoiceBtn);
      actionsTd.appendChild(trackBtn);

      // Check if user already has an open consultation for this order
      const existing = consultations.find(c => c.orderId === oid && c.status !== 'Solved');

      if(!existing){
        const consultBtn = document.createElement('a');
        consultBtn.className = 'btn btn--pill';
        consultBtn.textContent = 'Consultation';
        consultBtn.style.marginLeft = '6px';
        consultBtn.href = `./create-consultation.html?orderId=${encodeURIComponent(oid)}`;
        actionsTd.appendChild(consultBtn);
      }

      tr.appendChild(idTd);
      tr.appendChild(dateTd);
      tr.appendChild(statusTd);
      tr.appendChild(totalTd);
      tr.appendChild(actionsTd);

      tbody.appendChild(tr);
    });
  }

  async function loadOrders(){
    const user = await getMe();
    if(!user){
      window.location.href = './login.html';
      return;
    }

    const pageTitle = $('#pageTitle');
    if(pageTitle && user.name) pageTitle.textContent = `${user.name}'s Orders`;

    try {
      const res = await timeoutFetch('/api/orders', { headers:{'accept':'application/json'}, credentials:'include' });
      if(!res.ok) throw new Error('Failed to fetch orders');
      const json = await res.json();
      const items = json?.data || json || [];
      await renderOrders(items);
    } catch(err){
      console.error('Failed to load orders:', err);
      const tbody = $('#ordersBody');
      tbody.innerHTML = '<tr><td colspan="6" class="empty">Failed to load orders</td></tr>';
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('refreshOrders')?.addEventListener('click', loadOrders);
    loadOrders();
  });
})();