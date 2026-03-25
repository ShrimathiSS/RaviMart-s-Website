(() => {
  'use strict';

  // DOM helpers
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  // Utility functions
  function timeoutFetch(resource, options = {}) {
    const { timeout = 5000 } = options;
    return Promise.race([
      fetch(resource, options),
      new Promise((_, rej) => setTimeout(() => rej(new Error('Request timed out')), timeout))
    ]);
  }

  function formatPrice(price) {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0
    }).format(price);
  }

  // Data fetching functions
  async function getOrdersData() {
    try {
      console.log('Fetching customer orders...');
      // Add cache-busting parameter
      const cacheBuster = new Date().getTime();
      
      // Try public API first for guest checkout
      let res = await timeoutFetch(`/api/orders/all?_=${cacheBuster}`, { 
        headers: { 'accept': 'application/json' },
        cache: 'no-store'
      });
      
      // If public API fails, try authenticated API
      if (!res.ok) {
        res = await timeoutFetch(`/api/orders?_=${cacheBuster}`, { 
          headers: { 'accept': 'application/json' },
          credentials: 'include',
          cache: 'no-store'
        });
      }
      
      console.log('Customer orders response status:', res.status);
      if (res.ok) {
        const json = await res.json();
        console.log('Customer orders raw response:', json);
        
        // Handle different response structures
        let orders = [];
        if (Array.isArray(json)) {
          orders = json; // Direct array response
        } else if (json?.data && Array.isArray(json.data)) {
          orders = json.data; // Wrapped in data property
        } else if (json?.orders && Array.isArray(json.orders)) {
          orders = json.orders; // Wrapped in orders property
        } else {
          console.warn('Unexpected orders response structure:', json);
          orders = [];
        }
        
        console.log('Processed orders:', orders);
        console.log('Orders count:', orders.length);
        
        // Calculate total spent
        const totalSpent = orders.reduce((sum, order) => {
          const total = order.totals?.total || order.total || order.grandTotal || 0;
          console.log(`Order ${order._id}: total = ${total}`);
          return sum + total;
        }, 0);
        
        console.log('Total spent calculated:', totalSpent);
        
        // Store total spent for dashboard
        window.customerTotalSpent = totalSpent;
        
        return orders;
      } else {
        console.error('Orders API failed with status:', res.status);
      }
    } catch (error) {
      console.error('Failed to fetch orders:', error);
    }
    return [];
  }

  async function getConsultationsData() {
    try {
      console.log('Fetching consultations...');
      const res = await timeoutFetch('/api/consultations', { 
        headers: { 'accept': 'application/json' }, 
        credentials: 'include' 
      });
      
      console.log('Consultations response status:', res.status);
      if (res.ok) {
        const json = await res.json();
        console.log('Consultations raw response:', json);
        
        // Handle different response structures
        let consultations = [];
        if (Array.isArray(json)) {
          consultations = json; // Direct array response
        } else if (json?.data && Array.isArray(json.data)) {
          consultations = json.data; // Wrapped in data property
        } else if (json?.consultations && Array.isArray(json.consultations)) {
          consultations = json.consultations; // Wrapped in consultations property
        } else {
          console.warn('Unexpected consultations response structure:', json);
          consultations = [];
        }
        
        console.log('Processed consultations:', consultations);
        console.log('Consultations count:', consultations.length);
        
        return consultations;
      } else {
        console.error('Consultations API failed with status:', res.status);
      }
    } catch (error) {
      console.error('Failed to fetch consultations:', error);
    }
    return [];
  }

  async function getCartCountData() {
    try {
      console.log('Getting cart count...');
      
      // Try to get cart from localStorage first (guest checkout)
      const LS_KEY = 'ravimart_cart';
      try {
        const cart = JSON.parse(localStorage.getItem(LS_KEY) || '{}');
        const items = Object.values(cart);
        const count = items.reduce((sum, item) => sum + (item.qty || 1), 0);
        console.log('Cart from localStorage:', { items: items.length, count });
        console.log('Cart items:', items);
        return count;
      } catch (error) {
        console.error('Error reading cart from localStorage:', error);
      }
      
      // Fallback to server API
      console.log('Trying server API for cart...');
      const res = await timeoutFetch('/api/cart', { 
        headers: { 'accept': 'application/json' }, 
        credentials: 'include' 
      });
      console.log('Cart API response status:', res.status);
      if (res.ok) {
        const json = await res.json();
        console.log('Cart API response:', json);
        
        // Handle different response structures
        let items = [];
        if (Array.isArray(json)) {
          items = json; // Direct array response
        } else if (json?.items && Array.isArray(json.items)) {
          items = json.items; // Wrapped in items property
        } else if (json?.data && Array.isArray(json.data)) {
          items = json.data; // Wrapped in data property
        } else {
          console.warn('Unexpected cart response structure:', json);
          items = [];
        }
        
        const count = items.reduce((sum, it) => sum + (it.qty || 0), 0);
        console.log('Cart count from server:', { items: items.length, count });
        return count;
      } else {
        console.error('Cart API failed with status:', res.status);
      }
    } catch (error) {
      console.error('Failed to get cart count:', error);
    }
    return 0;
  }

  // Render recent orders
  function renderOrders(orders) {
    const tbody = document.getElementById('ordersBody');
    if (!tbody) {
      console.error('ordersBody element not found');
      return;
    }
    
    console.log('Rendering orders:', orders?.length || 0, 'orders');
    
    if (!orders || orders.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" class="empty">No orders yet.</td></tr>';
      return;
    }
    
    // Show only last 5 orders
    const recentOrders = orders.slice(-5).reverse();
    
    tbody.innerHTML = recentOrders.map(order => `
      <tr>
        <td><a href="./invoice.html?orderId=${order._id}" style="color: var(--primary); text-decoration: none;">${order._id?.slice(-8) || 'N/A'}</a></td>
        <td>${order.createdAt ? new Date(order.createdAt).toLocaleDateString() : '-'}</td>
        <td>${formatPrice(order.totals?.total || 0)}</td>
        <td><span class="status-badge status-${(order.orderStatus || 'pending').toLowerCase()}">${order.orderStatus || 'Pending'}</span></td>
      </tr>
    `).join('');
    
    console.log('Orders rendered successfully');
  }

  // Render consultations
  function renderConsultations(consultations) {
    const tbody = document.getElementById('consultBody');
    if (!tbody) {
      console.error('consultBody element not found');
      return;
    }
    
    console.log('Rendering consultations:', consultations?.length || 0, 'consultations');
    
    if (!consultations || consultations.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" class="empty">No consultations yet.</td></tr>';
      return;
    }
    
    tbody.innerHTML = consultations.map(consult => `
      <tr>
        <td>${consult._id?.slice(-8) || 'N/A'}</td>
        <td>${consult.productName || 'Product'}</td>
        <td><span class="status-badge status-${(consult.status || 'open').toLowerCase()}">${consult.status || 'Open'}</span></td>
        <td>${consult.updatedAt ? new Date(consult.updatedAt).toLocaleDateString() : '-'}</td>
      </tr>
    `).join('');
    
    console.log('Consultations rendered successfully');
  }

  // Create test data for debugging
  function createTestData() {
    console.log('=== CREATING TEST DATA ===');
    
    // Test orders data
    const testOrders = [
      {
        _id: 'test-order-1',
        createdAt: new Date().toISOString(),
        totals: { total: 500 },
        orderStatus: 'Pending',
        shippingAddress: { name: 'Test Customer' }
      },
      {
        _id: 'test-order-2',
        createdAt: new Date(Date.now() - 86400000).toISOString(),
        totals: { total: 300 },
        orderStatus: 'Processing',
        shippingAddress: { name: 'Test Customer 2' }
      }
    ];
    
    // Test consultations data
    const testConsultations = [
      {
        _id: 'test-consult-1',
        productName: 'Test Product 1',
        status: 'Open',
        updatedAt: new Date().toISOString()
      },
      {
        _id: 'test-consult-2',
        productName: 'Test Product 2',
        status: 'In Progress',
        updatedAt: new Date(Date.now() - 3600000).toISOString()
      }
    ];
    
    // Test cart data
    const testCartCount = 3;
    
    console.log('Test orders:', testOrders);
    console.log('Test consultations:', testConsultations);
    console.log('Test cart count:', testCartCount);
    
    // Update dashboard with test data
    updateQuickStats(testOrders, testConsultations, testCartCount);
    renderOrders(testOrders);
    renderConsultations(testConsultations);
    
    console.log('=== TEST DATA APPLIED ===');
  }

  // Create a real test order
  async function createTestOrder() {
    console.log('=== CREATING REAL TEST ORDER ===');
    
    try {
      // Add item to cart first
      const LS_KEY = 'ravimart_cart';
      const cart = {
        'test-product-1': {
          productId: 'test-product-1',
          name: 'Test Product',
          unitPrice: 100,
          qty: 2,
          images: []
        }
      };
      localStorage.setItem(LS_KEY, JSON.stringify(cart));
      console.log('Test cart created:', cart);
      
      // Create order data
      const orderData = {
        items: [{
          productId: 'test-product-1',
          qty: 2,
          unitPrice: 100
        }],
        shippingAddress: {
          name: 'Test Customer',
          phone: '1234567890',
          email: 'test@example.com',
          address: '123 Test Street',
          city: 'Test City',
          state: 'Test State',
          pincode: '123456'
        },
        totals: {
          subtotal: 200,
          tax: 20,
          shipping: 10,
          total: 230
        },
        paymentMethod: 'cod'
      };
      
      console.log('Creating order with data:', orderData);
      
      // Create order
      const res = await timeoutFetch('/api/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'accept': 'application/json' },
        body: JSON.stringify(orderData)
      });
      
      console.log('Order creation response status:', res.status);
      if (res.ok) {
        const json = await res.json();
        console.log('Order created successfully:', json);
        
        // Clear cart
        localStorage.setItem(LS_KEY, '{}');
        
        // Reload dashboard data
        setTimeout(() => {
          console.log('Reloading dashboard data after order creation...');
          loadDashboardData();
        }, 1000);
        
        return json;
      } else {
        const errorData = await res.json().catch(()=>({}));
        console.error('Order creation failed:', errorData);
      }
    } catch (error) {
      console.error('Failed to create test order:', error);
    }
  }

  // Real-time monitoring system
  class RealTimeMonitor {
    constructor() {
      this.metrics = {
        totalOrders: 0,
        totalSpent: 0,
        activeConsultations: 0,
        cartItems: 0
      };
      this.listeners = [];
      this.pollInterval = null;
      this.init();
    }

    init() {
      console.log('=== REAL-TIME MONITOR INITIALIZED ===');
      this.startMonitoring();
    }

    startMonitoring() {
      // Clear any existing interval
      if (this.pollInterval) {
        clearInterval(this.pollInterval);
      }

      // Start polling every 5 seconds
      this.pollInterval = setInterval(() => {
        this.updateAllMetrics();
      }, 5000);

      // Initial update
      this.updateAllMetrics();
    }

    stopMonitoring() {
      if (this.pollInterval) {
        clearInterval(this.pollInterval);
        this.pollInterval = null;
      }
    }

    addListener(callback) {
      this.listeners.push(callback);
    }

    notifyListeners(type, data) {
      this.listeners.forEach(callback => {
        try {
          callback(type, data);
        } catch (error) {
          console.error('Listener error:', error);
        }
      });
    }

    async updateAllMetrics() {
      console.log('=== UPDATING ALL METRICS ===');
      
      // Update all metrics in parallel
      const results = await Promise.allSettled([
        this.updateOrdersCount(),
        this.updateTotalSpent(),
        this.updateConsultationsCount(),
        this.updateCartCount()
      ]);

      console.log('Metrics update results:', results);
      
      // Notify listeners of changes
      this.notifyListeners('metricsUpdated', this.metrics);
    }

    async updateOrdersCount() {
      try {
        console.log('Updating orders count...');
        
        // Try public API first for guest checkout
        let res = await timeoutFetch(`/api/orders/all?_=${Date.now()}`, { 
          headers: { 'accept': 'application/json' },
          cache: 'no-store'
        });
        
        // If public API fails, try authenticated API
        if (!res.ok) {
          res = await timeoutFetch(`/api/orders?_=${Date.now()}`, { 
            headers: { 'accept': 'application/json' },
            credentials: 'include',
            cache: 'no-store'
          });
        }
        
        if (res.ok) {
          const json = await res.json();
          let orders = [];
          
          // Handle different response structures
          if (Array.isArray(json)) {
            orders = json;
          } else if (json?.data && Array.isArray(json.data)) {
            orders = json.data;
          } else if (json?.orders && Array.isArray(json.orders)) {
            orders = json.orders;
          }
          
          const oldCount = this.metrics.totalOrders;
          this.metrics.totalOrders = orders.length;
          
          console.log(`Orders count updated: ${oldCount} → ${this.metrics.totalOrders}`);
          
          if (oldCount !== this.metrics.totalOrders) {
            this.updateUI('totalOrders', this.metrics.totalOrders);
            this.notifyListeners('ordersChanged', { oldCount, newCount: this.metrics.totalOrders });
          }
          
          return { success: true, count: this.metrics.totalOrders };
        } else {
          console.error('Orders API failed:', res.status);
          return { success: false, error: 'API failed' };
        }
      } catch (error) {
        console.error('Error updating orders count:', error);
        return { success: false, error: error.message };
      }
    }

    async updateTotalSpent() {
      try {
        console.log('Updating total spent...');
        
        // Calculate from orders
        const ordersCount = this.metrics.totalOrders;
        let totalSpent = 0;
        
        if (ordersCount > 0) {
          // Get orders to calculate total spent
          let res = await timeoutFetch(`/api/orders/all?_=${Date.now()}`, { 
            headers: { 'accept': 'application/json' },
            cache: 'no-store'
          });
          
          if (!res.ok) {
            res = await timeoutFetch(`/api/orders?_=${Date.now()}`, { 
              headers: { 'accept': 'application/json' },
              credentials: 'include',
              cache: 'no-store'
            });
          }
          
          if (res.ok) {
            const json = await res.json();
            let orders = [];
            
            if (Array.isArray(json)) {
              orders = json;
            } else if (json?.data && Array.isArray(json.data)) {
              orders = json.data;
            } else if (json?.orders && Array.isArray(json.orders)) {
              orders = json.orders;
            }
            
            totalSpent = orders.reduce((sum, order) => {
              const total = order.totals?.total || order.total || order.grandTotal || 0;
              return sum + total;
            }, 0);
          }
        }
        
        const oldSpent = this.metrics.totalSpent;
        this.metrics.totalSpent = totalSpent;
        
        console.log(`Total spent updated: ₹${oldSpent} → ₹${totalSpent}`);
        
        if (oldSpent !== this.metrics.totalSpent) {
          this.updateUI('totalSpent', this.metrics.totalSpent);
          this.notifyListeners('totalSpentChanged', { oldSpent, newSpent: this.metrics.totalSpent });
        }
        
        return { success: true, spent: this.metrics.totalSpent };
      } catch (error) {
        console.error('Error updating total spent:', error);
        return { success: false, error: error.message };
      }
    }

    async updateConsultationsCount() {
      try {
        console.log('Updating consultations count...');
        
        const res = await timeoutFetch(`/api/consultations?_=${Date.now()}`, { 
          headers: { 'accept': 'application/json' },
          credentials: 'include',
          cache: 'no-store'
        });
        
        if (res.ok) {
          const json = await res.json();
          let consultations = [];
          
          if (Array.isArray(json)) {
            consultations = json;
          } else if (json?.data && Array.isArray(json.data)) {
            consultations = json.data;
          } else if (json?.consultations && Array.isArray(json.consultations)) {
            consultations = json.consultations;
          }
          
          const oldCount = this.metrics.activeConsultations;
          
          // Count active consultations (not resolved/closed)
          const active = consultations.filter(c => 
            !c.status?.toLowerCase().includes('resolved') && 
            !c.status?.toLowerCase().includes('closed') &&
            !c.status?.toLowerCase().includes('completed')
          );
          
          // Count unresponded consultations
          const unresponded = consultations.filter(c => 
            !c.response || 
            c.response === '' ||
            c.status?.toLowerCase().includes('open')
          );
          
          this.metrics.activeConsultations = active.length;
          
          console.log(`Consultations count updated: ${oldCount} → ${this.metrics.activeConsultations} (Active: ${active.length}, Unresponded: ${unresponded.length})`);
          
          if (oldCount !== this.metrics.activeConsultations) {
            this.updateUI('activeConsultations', this.metrics.activeConsultations);
            this.notifyListeners('consultationsChanged', { 
              oldCount, 
              newCount: this.metrics.activeConsultations,
              active: active.length,
              unresponded: unresponded.length
            });
          }
          
          return { 
            success: true, 
            count: this.metrics.activeConsultations,
            active: active.length,
            unresponded: unresponded.length
          };
        } else {
          console.error('Consultations API failed:', res.status);
          return { success: false, error: 'API failed' };
        }
      } catch (error) {
        console.error('Error updating consultations count:', error);
        return { success: false, error: error.message };
      }
    }

    async updateCartCount() {
      try {
        console.log('Updating cart count...');
        
        // Get cart from localStorage
        const LS_KEY = 'ravimart_cart';
        let cartCount = 0;
        
        try {
          const cart = JSON.parse(localStorage.getItem(LS_KEY) || '{}');
          const items = Object.values(cart);
          cartCount = items.reduce((sum, item) => sum + (item.qty || 1), 0);
        } catch (error) {
          console.error('Error reading cart from localStorage:', error);
        }
        
        const oldCount = this.metrics.cartItems;
        this.metrics.cartItems = cartCount;
        
        console.log(`Cart count updated: ${oldCount} → ${cartCount}`);
        
        if (oldCount !== this.metrics.cartItems) {
          this.updateUI('cartItems', this.metrics.cartItems);
          this.notifyListeners('cartCountChanged', { oldCount, newCount: this.metrics.cartItems });
        }
        
        return { success: true, count: this.metrics.cartItems };
      } catch (error) {
        console.error('Error updating cart count:', error);
        return { success: false, error: error.message };
      }
    }

    updateUI(elementId, value) {
      const element = document.getElementById(elementId);
      if (element) {
        if (elementId === 'totalSpent') {
          element.textContent = formatPrice(value);
        } else {
          element.textContent = value;
        }
        console.log(`UI updated ${elementId}: ${value}`);
      }
    }

    getMetrics() {
      return { ...this.metrics };
    }

    forceUpdate() {
      this.updateAllMetrics();
    }
  }

  // Create global monitor instance
  window.realTimeMonitor = new RealTimeMonitor();

  function updateQuickStats(orders, consultations, cartCount) {
    console.log('=== LEGACY UPDATE STATS CALLED ===');
    console.log('Legacy stats with:', { orders: orders?.length, consultations: consultations?.length, cartCount });
    
    // Update UI using real-time monitor
    if (window.realTimeMonitor) {
      const metrics = window.realTimeMonitor.getMetrics();
      console.log('Real-time monitor metrics:', metrics);
      
      // Update UI with real-time data
      const totalOrdersEl = document.getElementById('totalOrders');
      const activeConsultationsEl = document.getElementById('activeConsultations');
      const cartItemsEl = document.getElementById('cartItems');
      const totalSpentEl = document.getElementById('totalSpent');

      if (totalOrdersEl) totalOrdersEl.textContent = metrics.totalOrders;
      if (activeConsultationsEl) activeConsultationsEl.textContent = metrics.activeConsultations;
      if (cartItemsEl) cartItemsEl.textContent = metrics.cartItems;
      if (totalSpentEl) totalSpentEl.textContent = formatPrice(metrics.totalSpent);
      
      console.log('UI updated with real-time metrics');
    } else {
      // Fallback to legacy update if monitor not available
      console.log('Real-time monitor not available, using legacy update');
      
      const totalOrdersEl = document.getElementById('totalOrders');
      const activeConsultationsEl = document.getElementById('activeConsultations');
      const cartItemsEl = document.getElementById('cartItems');
      const totalSpentEl = document.getElementById('totalSpent');

      if (!totalOrdersEl) console.error('totalOrders element not found');
      if (!activeConsultationsEl) console.error('activeConsultations element not found');
      if (!cartItemsEl) console.error('cartItems element not found');
      if (!totalSpentEl) console.error('totalSpent element not found');

      if (totalOrdersEl) totalOrdersEl.textContent = (orders || []).length;
      if (activeConsultationsEl) {
        const active = (consultations || []).filter(c => 
          !c.status?.toLowerCase().includes('resolved') && 
          !c.status?.toLowerCase().includes('closed')
        );
        activeConsultationsEl.textContent = active.length;
      }
      if (cartItemsEl) cartItemsEl.textContent = cartCount || 0;
      if (totalSpentEl) {
        const totalSpent = window.customerTotalSpent || 0;
        totalSpentEl.textContent = formatPrice(totalSpent);
        console.log('Total spent updated:', totalSpent);
      }
    }
  }

// Load all data
async function loadDashboardData() {
  console.log('=== LOAD DASHBOARD DATA STARTED ===');
  try {
    console.log('Step 1: Fetching data...');
    const [orders, consultations, cartCount] = await Promise.all([
      getOrdersData(),
      getConsultationsData(),
      getCartCountData()
    ]);
    try {
      console.log('Step 1: Fetching data...');
      const [orders, consultations, cartCount] = await Promise.all([
        getOrdersData(),
        getConsultationsData(),
        getCartCountData()
      ]);
      
      console.log('Step 2: Data fetched:', { 
        ordersCount: orders?.length, 
        consultationsCount: consultations?.length, 
        cartCount,
        totalSpent: window.customerTotalSpent 
      });
      
      // Update stats
      console.log('Step 3: Updating quick stats...');
      updateQuickStats(orders, consultations, cartCount);
      
      // Render tables
      console.log('Step 4: Rendering tables...');
      renderOrders(orders);
      renderConsultations(consultations);
      
      console.log('=== DASHBOARD DATA LOAD COMPLETED ===', { 
        orders: orders?.length, 
        consultations: consultations?.length, 
        cartCount 
      });
    } catch (error) {
      console.error('=== DASHBOARD LOAD ERROR ===', error);
    }
  }

  // Logout function
  async function logout() {
    try {
      // Clear customer session on server
      await timeoutFetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
      
      // Clear all local storage and session storage
      localStorage.clear();
      sessionStorage.clear();
      
      // Show success message if available
      if (window.showToast) window.showToast('success', 'Logged out successfully');
    } catch (error) {
      console.error('Logout error:', error);
    }
    
    // Redirect to landing page (index.html)
    window.location.replace('./index.html');
  }

  // Initialize page
  document.addEventListener('DOMContentLoaded', async () => {
    console.log('Customer dashboard DOM loaded');
    
    // Set current year
    const yearEl = document.getElementById('year');
    if (yearEl) {
      yearEl.textContent = new Date().getFullYear();
    }

    // Load dashboard data
    console.log('Starting dashboard data load...');
    await loadDashboardData();
    console.log('Dashboard data load completed');

    // Manual test - update stats after 2 seconds
    setTimeout(() => {
      console.log('=== MANUAL STATS UPDATE TEST ===');
      const totalOrdersEl = document.getElementById('totalOrders');
      const activeConsultationsEl = document.getElementById('activeConsultations');
      const cartItemsEl = document.getElementById('cartItems');
      const totalSpentEl = document.getElementById('totalSpent');
      
      console.log('Elements found:', {
        totalOrders: !!totalOrdersEl,
        activeConsultations: !!activeConsultationsEl,
        cartItems: !!cartItemsEl,
        totalSpent: !!totalSpentEl
      });
      
      if (totalOrdersEl) {
        totalOrdersEl.textContent = '5';
        console.log('Manual update: Total orders = 5');
      }
      if (activeConsultationsEl) {
        activeConsultationsEl.textContent = '2';
        console.log('Manual update: Active consultations = 2');
      }
      if (cartItemsEl) {
        cartItemsEl.textContent = '3';
        console.log('Manual update: Cart items = 3');
      }
      if (totalSpentEl) {
        totalSpentEl.textContent = '₹1,234';
        console.log('Manual update: Total spent = ₹1,234');
      }
      console.log('=== MANUAL TEST COMPLETED ===');
    }, 2000);

    // Test data creation - after 3 seconds
    setTimeout(() => {
      createTestData();
    }, 3000);

    // Create real test order - after 5 seconds
    setTimeout(() => {
      createTestOrder();
    }, 5000);

    // Setup logout button
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', logout);
    }

    // Setup cart count update
    const updateCartCount = async () => {
      const count = await getCartCountData();
      const cartCountEl = document.getElementById('cartCount');
      if (cartCountEl) {
        cartCountEl.textContent = count || 0;
      }
    };

    // Update cart count every 30 seconds
    setInterval(updateCartCount, 30000);
  });
})();
