(function () {

const $ = (s, ctx=document) => ctx.querySelector(s);

const state = {
  user: null,
  orders: [],
  consultations: [],
  cartItems: [],
  notifications: [],
  profile: null
};

async function api(url, options={}) {
  const res = await fetch(url, {
    credentials: 'include',
    headers: { 'accept': 'application/json' },
    ...options
  });

  if (res.status === 401) { window.location.href = "./login.html"; return; }
  if (!res.ok) throw new Error("API Error");
  return res.json();
}

function formatPrice(n) {
  const val = parseFloat(n) || 0;
  return new Intl.NumberFormat('en-IN', { style:'currency', currency:'INR' }).format(val);
}

function statusBadge(status) {
  const s = (status||'').toLowerCase();
  if (s.includes('delivered')) return '<span class="badge badge--ok">✅ Delivered</span>';
  if (s.includes('shipped')) return '<span class="badge badge--low">🚚 Shipped</span>';
  if (s.includes('processing') || s.includes('pending')) return '<span class="badge badge--low">⏳ Processing</span>';
  if (s.includes('cancel')) return '<span class="badge badge--out">❌ Cancelled</span>';
  return `<span class="badge badge--low">${status||'Pending'}</span>`;
}

function consultationBadge(status) {
  const s = (status||'').toLowerCase();
  if (s.includes('resolved')) return '<span class="badge badge--ok">Resolved</span>';
  if (s.includes('progress')) return '<span class="badge badge--low">In Progress</span>';
  return '<span class="badge badge--low">Open</span>';
}

async function loadDashboard(){
  const [me, orders, consultations, cart, notifications, profile] = await Promise.all([
    api('/api/auth/me'),
    api('/api/orders'),
    api('/api/consultations'),
    api('/api/cart'),
    api('/api/notifications'),
    api('/api/auth/profile')
  ]);

  state.user = me;
  state.orders = orders?.data || orders || [];
  state.consultations = consultations?.data || consultations || [];
  // 🔹 Use server cart or fallback to localStorage
  const localCart = JSON.parse(localStorage.getItem('ravimart_cart') || '{}');
  const localCartItems = Object.values(localCart || {});
  state.cartItems = (cart?.items && cart.items.length > 0) ? cart.items : localCartItems;

  state.notifications = notifications?.data || notifications || [];
  state.profile = profile || {};

  console.log('Cart Items:', state.cartItems); // debug

  renderAll();
}

function renderAll() {
  renderGreeting();
  renderStats();
  renderOrders();
  renderConsultations();
  renderNotifications();
  renderCart();
  renderProfile();
}

function renderGreeting() {
  $("#greet").textContent = `Welcome back, ${state.user?.name||'Customer'}`;
}

function renderStats() {
  console.log("State orders:", state.orders); // debug: see what orders array contains

  let totalSpent = 0;

  state.orders.forEach((o, idx) => {
    let amount = 0;

    if (o.totals?.total != null) {
      amount = Number(o.totals.total);
      console.log(`Order ${idx} total:`, o.totals.total, "->", amount);
    } else if (o.total != null) {
      amount = Number(o.total);
      console.log(`Order ${idx} total field:`, o.total, "->", amount);
    } else {
      console.log(`Order ${idx} has no total field`, o);
    }

    if (isNaN(amount)) amount = 0;

    totalSpent += amount;
  });

  const cartCount = state.cartItems.reduce((s, i) => s + (i.qty || 0), 0);
  const activeConsultations = state.consultations.filter(c => !c.status?.toLowerCase().includes('resolved')).length;

  console.log("Total Spent calculated:", totalSpent);

  $("#totalOrders").textContent = state.orders.length;
  $("#totalSpent").textContent = formatPrice(totalSpent); // ✅ now should show
  $("#activeConsultations").textContent = activeConsultations;
  $("#cartItems").textContent = cartCount;
}

function renderOrders() {
  const recentBody = $("#recentOrdersBody");
  const allBody = $("#allOrdersBody");

  if (!recentBody || !allBody) return;

  if (!state.orders.length) {
    const emptyRow = '<tr><td colspan="4" class="empty">No orders yet.</td></tr>';
    recentBody.innerHTML = emptyRow;
    allBody.innerHTML = emptyRow;
    return;
  }

  // Sort orders by date (latest first)
  const sortedOrders = state.orders.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  // Latest 3 orders for Recent Orders
  const recent = sortedOrders.slice(0, 3);

  recentBody.innerHTML = recent.map(o => `
<tr>
  <td>${(o.orderNumber || o._id || '').slice(-8)}</td>
  <td>${new Date(o.createdAt).toLocaleDateString()}</td>
  <td>${formatPrice(o.totals?.total ?? o.total ?? 0)}</td>
  <td>${statusBadge(o.status || o.orderStatus)}</td>
</tr>
  `).join('');

  // All orders (full list)
  allBody.innerHTML = sortedOrders.map(o => `
<tr>
  <td>${(o.orderNumber || o._id || '').slice(-8)}</td>
  <td>${new Date(o.createdAt).toLocaleDateString()}</td>
  <td>${formatPrice(o.totals?.total ?? o.total ?? 0)}</td>
  <td>${statusBadge(o.status || o.orderStatus)}</td>
</tr>
  `).join('');
}

function renderConsultations() {
  const tbody = document.getElementById("consultBody");
  if (!tbody) return;

  if (!state.consultations || state.consultations.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" class="empty">No consultations yet.</td></tr>';
    return;
  }

  console.log("State consultations:", state.consultations); // debug

  tbody.innerHTML = state.consultations.map(c => {
    // Safely get last 8 chars of _id
    const id = (c._id || '').slice(-8);

    // Safely handle orderId, order, orderID (object or string)
    let order = '-';
    if (c.orderId) order = typeof c.orderId === 'object' ? c.orderId._id || '-' : c.orderId;
    else if (c.order) order = typeof c.order === 'object' ? c.order._id || '-' : c.order;
    else if (c.orderID) order = typeof c.orderID === 'object' ? c.orderID._id || '-' : c.orderID;

    order = order !== '-' ? String(order).slice(-8) : '-';

    // Safely handle status (string or object)
    const statusText = typeof c.status === 'object' ? c.status.label || JSON.stringify(c.status) : c.status;

    // Format date
    const date = new Date(c.updatedAt || c.createdAt).toLocaleDateString();

    return `
      <tr>
        <td>${id}</td>
        <td>${order}</td>
        <td>${consultationBadge(statusText)}</td>
        <td>${date}</td>
      </tr>
    `;
  }).join('');
}


function renderNotifications() {
  const wrap = $("#notifications");
  if(!wrap) return;

  if(!state.notifications.length){
    wrap.innerHTML='<div class="empty">🔕 No notifications</div>';
    return;
  }

  wrap.innerHTML = state.notifications.map(n=>`
<div class="notif__item">
<div class="notif__title">${n.title||'Update'}</div>
<div>${n.message||''}</div>
<div class="notif__meta">${new Date(n.sentAt||Date.now()).toLocaleString()}</div>
</div>
  `).join('');
}

function renderCart() {
  const count = state.cartItems.reduce((sum, item) => {
    const qty = parseInt(item.qty || item.quantity) || 1; // fallback for qty
    return sum + qty;
  }, 0);

  // Update header cart button
  const badge = document.getElementById("cartCount");
  if (badge) badge.textContent = count;
  else console.warn("#cartCount not found");

  // Update dashboard stats card
  const stats = document.getElementById("cartItems");
  if (stats) stats.textContent = count;
  else console.warn("#cartItems not found");

  console.log("Cart count:", count); // debug
}

function renderProfile() {
  const p = state.profile;
  if(!p) return;
  $("#prof_name").value = p.name||'';
  $("#prof_email").value = p.email||'';
  $("#prof_phone").value = p.phone||'';
  $("#prof_address").value = p.address||'';
}

async function saveProfile(e){
  e.preventDefault();
  const payload={
    name: $("#prof_name").value,
    phone: $("#prof_phone").value,
    address: $("#prof_address").value
  };
  await api('/api/auth/profile',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
  alert("Profile updated");
}

async function logout(){
  await fetch('/api/auth/logout',{method:'POST',credentials:'include'});
  location.replace('./index.html');
}

async function refreshAll(){
  const btn=$("#refreshAll");
  btn.disabled=true;
  btn.innerHTML="⏳ Refreshing...";
  await loadDashboard();
  btn.disabled=false;
  btn.innerHTML='<i class="fas fa-sync-alt"></i> Refresh All';
}

document.addEventListener("DOMContentLoaded",async()=>{
  try{ await loadDashboard(); }
  catch(e){ console.error(e); }

  $("#logoutBtn")?.addEventListener("click",logout);
  $("#refreshAll")?.addEventListener("click",refreshAll);
  $("#refreshConsultations")?.addEventListener("click",renderConsultations);
  $("#profileForm")?.addEventListener("submit",saveProfile);
  $("#clearNotifications")?.addEventListener("click",()=>{
    state.notifications=[];
    renderNotifications();
  });
});
})();