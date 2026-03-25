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

  function getPaymentMethodName(method) {
    const methods = {
      'upi': 'UPI',
      'card': 'Credit/Debit Card',
      'cod': 'Cash on Delivery',
      'qr': 'QR Code'
    };
    return methods[method] || method;
  }

  async function loadOrderDetails() {
    console.log('=== LOAD ORDER DETAILS STARTED ===');
    
    const url = new URL(window.location.href);
    const orderId = url.searchParams.get('orderId');
    
    console.log('Order ID from URL:', orderId);
    console.log('Full URL:', window.location.href);
    
    if (orderId) {
      try {
        console.log('Fetching order details for ID:', orderId);
        
        const res = await timeoutFetch(`/api/orders/${orderId}`, { 
          headers: { 'accept': 'application/json' },
          credentials: 'include'  // Include credentials for authenticated access
        });
        
        console.log('Order API response status:', res.status);
        
        if (res.ok) {
          const json = await res.json();
          const order = json?.data || json;
          
          console.log('Order data received:', order);
          
          if (order) {
            // Update order details
            const orderIdEl = $('#orderId');
            const orderDateEl = $('#orderDate');
            const paymentMethodEl = $('#paymentMethod');
            const totalAmountEl = $('#totalAmount');
            
            console.log('Updating elements:', {
              orderIdEl,
              orderDateEl,
              paymentMethodEl,
              totalAmountEl
            });
            
            if (orderIdEl) orderIdEl.textContent = order._id || order.orderId || 'N/A';
            if (orderDateEl) orderDateEl.textContent = new Date(order.createdAt).toLocaleString();
            if (paymentMethodEl) paymentMethodEl.textContent = getPaymentMethodName(order.paymentMethod);
            if (totalAmountEl) totalAmountEl.textContent = formatPrice(order.totals?.total || 0);
            
            // Store order in localStorage for customer dashboard
            const LS_LAST_ORDER = 'ravimart_last_order';
            try {
              localStorage.setItem(LS_LAST_ORDER, JSON.stringify(order));
              console.log('Order stored in localStorage');
            } catch (error) {
              console.error('Failed to store order in localStorage:', error);
            }
          } else {
            console.error('No order data found in response');
          }
        } else {
          console.error('Order API request failed with status:', res.status);
          const errorText = await res.text().catch(() => 'Unknown error');
          console.error('Error response:', errorText);
        }
      } catch (error) {
        console.error('Failed to load order details:', error);
        console.error('Error stack:', error.stack);
        
        // Fallback to basic display
        const orderIdEl = $('#orderId');
        const orderDateEl = $('#orderDate');
        const paymentMethodEl = $('#paymentMethod');
        const totalAmountEl = $('#totalAmount');
        
        if (orderIdEl) orderIdEl.textContent = orderId || 'N/A';
        if (orderDateEl) orderDateEl.textContent = new Date().toLocaleString();
        if (paymentMethodEl) paymentMethodEl.textContent = 'Payment Method';
        if (totalAmountEl) totalAmountEl.textContent = 'Amount';
      }
    } else {
      console.error('No order ID found in URL');
      console.error('URL parameters:', url.searchParams.toString());
    }
  }

  function updateCartCount() {
    const LS_KEY = 'ravimart_cart';
    try {
      const cart = JSON.parse(localStorage.getItem(LS_KEY) || '{}');
      const count = Object.values(cart).reduce((sum, item) => sum + (item.qty || 1), 0);
      const cartCountEl = document.getElementById('cartCount');
      if (cartCountEl) cartCountEl.textContent = count;
    } catch {}
  }

  document.addEventListener('DOMContentLoaded', () => {
    console.log('=== ORDER SUCCESS PAGE LOADED ===');
    console.log('Current URL:', window.location.href);
    console.log('Page elements found:', {
      orderId: !!$('#orderId'),
      orderDate: !!$('#orderDate'),
      paymentMethod: !!$('#paymentMethod'),
      totalAmount: !!$('#totalAmount')
    });
    
    loadOrderDetails();
    updateCartCount();
    
    // Initialize footer year
    const yearEl = document.getElementById('year');
    if (yearEl) {
      yearEl.textContent = new Date().getFullYear();
      console.log('Footer year set');
    }
    
    console.log('=== ORDER SUCCESS PAGE INITIALIZATION COMPLETE ===');
  });
})();
