(function(){
  const $ = (sel, ctx=document) => ctx.querySelector(sel);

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

  const FLOW = ['Pending', 'Packed', 'Shipped', 'Delivered'];

  function getParams(){
    const url = new URL(window.location.href);
    return { orderId: url.searchParams.get('orderId') || '' };
  }

  async function fetchOrder(orderId){
    try {
      const res = await timeoutFetch(`/api/orders/${encodeURIComponent(orderId)}`, { headers: { 'accept': 'application/json' }, credentials: 'include' });
      if(!res.ok) throw new Error('fail');
      const json = await res.json();
      return json?.data || json || null;
    } catch {
      return null;
    }
  }

  // Simulated fallback for demo
  function simulateOrder(orderId){
    const start = Date.now() - Math.floor(Math.random() * 2 * 60 * 60 * 1000);
    const idx = Math.min(FLOW.length - 1, Math.floor((Date.now() - start) / (30 * 60 * 1000))); // advance every 30m
    return {
      _id: orderId || 'SIM-' + Math.random().toString(36).slice(2,8).toUpperCase(),
      orderStatus: FLOW[idx],
      updatedAt: new Date().toISOString(),
      shippingAddress: { name: 'Customer', addr1: '123 Street', city: 'City', state: 'State', pincode: '000000' },
      totals: { total: 1299 },
      timeline: FLOW.map((s, i) => ({ status: s, at: new Date(start + i*30*60*1000).toISOString() }))
    };
  }

  function renderTimeline(order){
    const stepsWrap = $('#steps');
    stepsWrap.innerHTML = '';
    const current = (order.orderStatus || order.status || 'Pending');
    const currentIdx = Math.max(0, FLOW.indexOf(current));
    FLOW.forEach((status, idx) => {
      const step = document.createElement('div');
      step.className = 'step' + (idx < currentIdx ? ' done' : idx === currentIdx ? ' current' : '');
      const dot = document.createElement('div'); dot.className = 'dot';
      const content = document.createElement('div');
      const label = document.createElement('div'); label.className = 'label'; label.textContent = status;
      const meta = document.createElement('div'); meta.className = 'meta';
      const ts = order.timeline?.find(t => t.status === status)?.at;
      meta.textContent = ts ? new Date(ts).toLocaleString() : '';
      content.appendChild(label); content.appendChild(meta);
      step.appendChild(dot); step.appendChild(content);
      stepsWrap.appendChild(step);
    });
  }

  function renderOrder(order){
    $('#orderId').textContent = order._id || order.orderId || '—';
    $('#updatedAt').textContent = order.updatedAt ? new Date(order.updatedAt).toLocaleString() : new Date().toLocaleString();
    const addr = order.shippingAddress || {};
    $('#custName').textContent = addr.name || '—';
    $('#custAddr').textContent = [addr.addr1, addr.addr2, addr.city, addr.state, addr.pincode].filter(Boolean).join(', ');
    const total = order.totals?.total ?? order.totals?.grandTotal ?? order.total ?? 0;
    $('#total').textContent = formatPrice(total);
    $('#status').textContent = order.orderStatus || order.status || 'Pending';
    renderTimeline(order);
  }

  async function lookup(orderId){
    if(!orderId){ $('#lookupError').textContent = 'Please enter an Order ID'; return; }
    $('#lookupError').textContent = '';
    const fromApi = await fetchOrder(orderId);
    const order = fromApi || simulateOrder(orderId);
    renderOrder(order);
    return order;
  }

  function startPolling(orderId){
    let timer = null;
    const poll = async () => {
      const data = await fetchOrder(orderId);
      if(data){ renderOrder(data); }
    };
    timer = setInterval(poll, 10000); // 10s
    return () => clearInterval(timer);
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const { orderId } = getParams();
    if(orderId){ await lookup(orderId); startPolling(orderId); }
    $('#findBtn')?.addEventListener('click', async () => {
      const id = $('#orderInput')?.value?.trim();
      if(id){ await lookup(id); startPolling(id); }
    });
  });
})();
