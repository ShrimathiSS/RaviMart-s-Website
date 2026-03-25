(function(){
  const $ = (sel, ctx=document) => ctx.querySelector(sel);

  function timeoutFetch(resource, options={}){
    const { timeout = 10000 } = options;
    return Promise.race([
      fetch(resource, options),
      new Promise((_, rej) => setTimeout(() => rej(new Error('Request timed out')), timeout))
    ]);
  }

  const LS_CART = 'ravimart_cart';
  const LS_LAST_ORDER = 'ravimart_last_order';

  function lsGet(key){ try { return JSON.parse(localStorage.getItem(key)||'{}'); } catch { return {}; } }
  function lsSet(key, val){ try { localStorage.setItem(key, JSON.stringify(val)); } catch {} }

  function formatPrice(num){
    try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR' }).format(num); }
    catch { return `₹${num}`; }
  }

  function calcTotals(items){
    const subtotal = items.reduce((s,it) => s + (it.unitPrice||0) * (it.qty||0), 0);
    const tax = Math.round(subtotal * 0.18);
    const shipping = subtotal > 999 ? 0 : (subtotal > 0 ? 49 : 0);
    const total = subtotal + tax + shipping;
    return { subtotal, tax, shipping, total };
  }

  function renderTotals(t){
    $('#subtotal').textContent = formatPrice(t.subtotal);
    $('#tax').textContent = formatPrice(t.tax);
    $('#shipping').textContent = formatPrice(t.shipping);
    $('#total').textContent = formatPrice(t.total);
  }

  async function getCartItems(){
    // For guest checkout, use localStorage directly
    const map = lsGet(LS_CART);
    return Object.values(map);
  }

  function validateAddress(){
    const data = {
      name: $('#name')?.value?.trim() || '',
      phone: $('#phone')?.value?.trim() || '',
      addr1: $('#addr1')?.value?.trim() || '',
      addr2: $('#addr2')?.value?.trim() || '',
      city: $('#city')?.value?.trim() || '',
      state: $('#state')?.value?.trim() || '',
      pincode: $('#pincode')?.value?.trim() || '',
      email: $('#email')?.value?.trim() || '',
    };
    const errs = {};
    if(data.name.length < 2) errs.name = 'Enter full name';
    if(!/^\+?\d[\d\s-]{6,}$/.test(data.phone)) errs.phone = 'Enter valid phone';
    if(!data.addr1) errs.addr1 = 'Address required';
    if(!data.city) errs.city = 'City required';
    if(!data.state) errs.state = 'State required';
    if(!/^\d{6}$/.test(data.pincode)) errs.pincode = 'PIN must be 6 digits';
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email)) errs.email = 'Enter valid email';

    // Clear
    ['name','phone','addr1','city','state','pincode','email'].forEach(k => { const el = $('#'+k+'Error'); if(el) el.textContent=''; });
    Object.entries(errs).forEach(([k,v]) => { const el = $('#'+k+'Error'); if(el) el.textContent = v; });

    return { valid: Object.keys(errs).length===0, data };
  }

  function setupTabs(){
    const tabs = Array.from(document.querySelectorAll('.tab'));
    const panels = { upi: $('#pay_upi'), card: $('#pay_card'), cod: $('#pay_cod'), qr: $('#pay_qr') };
    const payNowBtn = $('#payNow');
    
    tabs.forEach(t => t.addEventListener('click', () => {
      tabs.forEach(x => { x.classList.toggle('active', x===t); x.setAttribute('aria-selected', String(x===t)); });
      const k = t.dataset.tab;
      Object.entries(panels).forEach(([key, el]) => el?.classList.toggle('active', key===k));
      
      // Hide/show Pay Now button based on payment method
      if(k === 'qr') {
        // For QR, hide Pay Now button initially
        payNowBtn.style.display = 'none';
      } else {
        // For other methods, show Pay Now button
        payNowBtn.style.display = '';
      }
      
      // Reset QR paid state when switching away from QR
      if(k !== 'qr') {
        $('#qrPaid').dataset.paid = 'false';
      }
    }));
  }

  function validatePayment(){
    const activeTab = document.querySelector('.tab.active')?.dataset.tab || 'upi';
    const errors = {};
    
    // UPI validation - only check for @upi, allow otherwise
    if(activeTab === 'upi'){
      let upi = $('#upiId')?.value?.trim() || 'user@upi';
      // If no @upi, add it
      if(!upi.includes('@upi')) {
        upi = upi + '@upi';
      }
      $('#upiError').textContent = '';
      return { method: 'upi', valid: true, payload: { upiId: upi } };
    }
    
    // Card validation - check 12+ digits, expiry format MM/YY, and CVV exists
    if(activeTab === 'card'){
      const num = ($('#cardNumber')?.value || '').replace(/\s+/g,'');
      const exp = $('#expiry')?.value?.trim() || '';
      const cvv = $('#cvv')?.value?.trim() || '';
      
      let cardValid = true;
      let expValid = true;
      let cvvValid = true;
      
      // Check card number has at least 12 digits
      if(!num || !/^\d{12,}$/.test(num)) {
        $('#cardNumberError').textContent = 'Card must have at least 12 digits';
        cardValid = false;
      } else {
        $('#cardNumberError').textContent = '';
      }
      
      // Check expiry format MM/YY or MM/YYYY
      if(!exp || !/^\d{2}\/\d{2,4}$/.test(exp)) {
        $('#expiryError').textContent = 'Expiry must be MM/YY format';
        expValid = false;
      } else {
        $('#expiryError').textContent = '';
      }
      
      // Check CVV exists (3-4 digits)
      if(!cvv || !/^\d{3,4}$/.test(cvv)) {
        $('#cvvError').textContent = 'CVV must be 3-4 digits';
        cvvValid = false;
      } else {
        $('#cvvError').textContent = '';
      }
      
      const isValid = cardValid && expValid && cvvValid;
      return { method: 'card', valid: isValid, payload: { cardNumber: num, expiry: exp, cvv: cvv } };
    }
    
    // QR validation - always allow
    if(activeTab === 'qr'){
      // QR payment always marked as paid
      $('#payError').textContent = '';
      return { method: 'qr', valid: true, payload: { qrPaid: true } };
    }
    
    // Cash on Delivery validation - always allow
    if(activeTab === 'cod'){
      // Cash on Delivery is always valid
      return { method: 'cod', valid: true, payload: {} };
    }
    
    return { method: activeTab, valid: true, payload: {} };
  }

  async function getMe(){
    try {
      const res = await timeoutFetch('/api/auth/me', { credentials: 'include', headers: { 'accept': 'application/json' } });
      if(res.status === 401) throw new Error('unauthorized');
      const json = await res.json().catch(()=>null);
      return json || null;
    } catch {
      return null;
    }
  }

  async function createOrder(address, items, totals, payment){
    // Check if user is authenticated
    const user = await getMe();
    const isAuthenticated = !!user;
    
    console.log('Creating order for user:', isAuthenticated ? `${user.name} (${user._id})` : 'Guest user');

    // Try backend create order
    try {
      // 1) Create dummy payment intent
      try {
        const iRes = await timeoutFetch('/api/payments/intent', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'accept': 'application/json' },
          body: JSON.stringify({ amount: totals.total, currency: 'INR', method: payment.method })
        });
        if(iRes.ok){
          const intent = await iRes.json().catch(()=>({}));
          
          // Skip payment confirmation for Cash on Delivery and QR (user marks as paid)
          if(payment.method !== 'cod' && payment.method !== 'qr') {
            // 2) Confirm dummy payment
            try {
              const cRes = await timeoutFetch('/api/payments/confirm', {
                method: 'POST',
                headers: { 'content-type': 'application/json', 'accept': 'application/json' },
                body: JSON.stringify({ paymentId: intent.paymentId, clientSecret: intent.clientSecret })
              });
              if(cRes.ok){
                if(window.showToast) window.showToast('success', 'Payment succeeded');
                payment.paymentId = intent.paymentId;
              } else {
                if(window.showToast) window.showToast('error', 'Payment confirmation failed');
                return { ok:false };
              }
            } catch {}
          } else {
            // For COD and QR, no payment confirmation needed
            if(window.showToast) window.showToast('success', payment.method === 'cod' ? 'Cash on Delivery selected' : 'QR payment marked as received');
            payment.paymentId = payment.method === 'qr' ? 'qr_' + Date.now() : null;
          }
        } else {
          // Show actual error message
          const errorData = await iRes.json().catch(()=>({}));
          console.error('Payment intent error:', errorData);
          if(window.showToast) window.showToast('error', errorData.message || 'Payment setup failed');
          return { ok:false };
        }
      } catch {}

      // Optional: sync current cart items to backend to ensure server-side totals
      try {
        await timeoutFetch('/api/cart', {
          method: 'PUT',
          headers: { 'content-type': 'application/json', 'accept': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ items: items.map(i => ({ productId: i.productId, qty: i.qty })) })
        });
      } catch {}

      console.log('Creating order with data:', {
        items: items.map(i => ({ productId: i.productId, qty: i.qty, unitPrice: i.unitPrice })),
        shippingAddress: address,
        totals,
        paymentMethod: payment.method,
        userId: isAuthenticated ? user._id : 'Not authenticated (guest order)',
      });

      const res = await timeoutFetch('/api/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'accept': 'application/json' },
        credentials: 'include',  // Includes JWT token with user ID for authenticated users
        body: JSON.stringify({
          items: items.map(i => ({ productId: i.productId, qty: i.qty, unitPrice: i.unitPrice })),
          shippingAddress: address,
          totals,
          paymentMethod: payment.method
        })
      });
      console.log('Order creation request sent with credentials');
      console.log('Order creation response status:', res.status);
      if(res.ok){
        const json = await res.json().catch(()=>({}));
        console.log('Order creation response:', json);
        
        // Log whether order was associated with user ID
        if(isAuthenticated) {
          console.log(`✅ Order ${json?.orderId} successfully associated with user: ${user.name} (${user._id})`);
        } else {
          console.log(`📝 Order ${json?.orderId} created for guest user (no user association)`);
        }
        
        return { ok: true, orderId: json?.orderId || json?._id || json?.id || null };
      } else {
        // Show actual error message
        const errorData = await res.json().catch(()=>({}));
        console.error('Order creation error:', errorData);
        if(window.showToast) window.showToast('error', errorData.message || 'Order creation failed');
        return { ok:false };
      }
    } catch {
      // Fallback: synthesize order
      const orderId = 'SIM-' + Math.random().toString(36).slice(2,10).toUpperCase();
      const order = { orderId, date: new Date().toISOString(), items, totals, shippingAddress: address, paymentMethod: payment.method, status: 'Paid' };
      lsSet(LS_LAST_ORDER, order);
      console.log(`🔧 Fallback order ${orderId} created for ${isAuthenticated ? `user ${user.name}` : 'guest user'}`);
      return { ok: true, orderId };
    }
  }

  // Function to update order status after successful payment
  async function updateOrderStatus(orderId, status) {
    try {
      const res = await timeoutFetch(`/api/orders/${orderId}`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json', 'accept': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status })
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async function payNow(){
    console.log('Pay Now button clicked');
    $('#payError').textContent = '';
    const btn = $('#payNow');
    console.log('Pay Now button found:', !!btn);
    
    if(!btn) {
      console.error('Pay Now button not found!');
      return;
    }
    
    const addr = validateAddress();
    console.log('Address validation:', addr);
    if(!addr.valid){ 
      console.log('Address validation failed');
      $('#payError').textContent = 'Please fix address errors.'; 
      return; 
    }
    
    const pay = validatePayment();
    console.log('Payment validation:', pay);
    if(!pay.valid){ 
      console.log('Payment validation failed');
      if(pay.method!=='qr') $('#payError').textContent = 'Please fix payment errors.'; 
      return; 
    }

    const items = await getCartItems();
    if(!items || !items.length){ $('#payError').textContent = 'Your cart is empty.'; return; }
    const totals = calcTotals(items);

    // Show confirmation popup for Card and UPI with debit amount
    if(pay.method === 'card' || pay.method === 'upi') {
      const confirmMsg = `A total of ${formatPrice(totals.total)} will be debited from your account.\n\nDo you want to proceed?`;
      if(!confirm(confirmMsg)) {
        console.log('User cancelled payment');
        return;
      }
    }

    const prev = btn.textContent; 
    btn.disabled = true; 
    btn.textContent = 'Processing...';
    console.log('Button disabled, processing started');

    try {
      // Optionally create payment intent here; we simulate immediate success
      const result = await createOrder(addr.data, items, totals, pay);
      if(!result.ok){ throw new Error('order-failed'); }

      // Update order status to Processing after successful payment
      if(result.orderId) {
        await updateOrderStatus(result.orderId, 'Processing');
      }

      // Clear local cart on success
      lsSet(LS_CART, {});

      // Clear server cart if authenticated
      try {
        await timeoutFetch('/api/cart', {
          method: 'PUT',
          headers: { 'content-type': 'application/json', 'accept': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ items: [] })
        });
      } catch {}

      // Redirect to order success page
      const url = new URL(window.location.href);
      url.pathname = url.pathname.replace(/checkout\.html$/, 'order-success.html');
      url.searchParams.set('orderId', result.orderId || '');
      window.location.href = url.toString();
    } catch(e){
      $('#payError').textContent = 'Payment failed. Please try again.';
      if(window.showToast) window.showToast('error', 'Payment failed.');
    } finally {
      btn.disabled = false; btn.textContent = prev;
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    // Check user authentication and show status
    console.log('=== CHECKOUT PAGE LOADING ===');
    const user = await getMe();
    console.log('Authentication check result:', user ? `User: ${user.name} (${user._id})` : 'Not authenticated');
    
    const userInfoEl = $('#userInfo');
    const userStatusEl = $('#userStatus');
    
    if(userInfoEl && userStatusEl) {
      userInfoEl.style.display = 'block';
      if(user) {
        userStatusEl.innerHTML = `✅ <strong>${user.name}</strong> - Your orders will be saved to your account`;
        userStatusEl.style.color = '#059669';
        console.log('User is authenticated - orders will be associated with user ID');
      } else {
        userStatusEl.innerHTML = `👤 Guest Checkout - <a href="./login.html" style="color: #0ea5e9;">Login</a> to save your orders to an account`;
        userStatusEl.style.color = '#6b7280';
        console.log('User is not authenticated - orders will be created as guest orders');
      }
    }

    setupTabs();
    const items = await getCartItems();
    const totals = calcTotals(items);
    renderTotals(totals);

    const payNowBtn = $('#payNow');
    
    $('#qrPaid')?.addEventListener('click', () => { 
      $('#qrPaid').dataset.paid = 'true'; 
      $('#payError').textContent = ''; 
      // Show Pay Now button after marking as paid
      payNowBtn.style.display = '';
      alert('Payment marked as received. Click Pay Now to complete the order.'); 
    });
    $('#payNow')?.addEventListener('click', payNow);
  });
})();
