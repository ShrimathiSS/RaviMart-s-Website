(function(){
  const $ = (sel, ctx=document) => ctx.querySelector(sel);
  const $$ = (sel, ctx=document) => Array.from(ctx.querySelectorAll(sel));

  const defaultCategories = [
    { name: 'Electricals', slug: 'electricals' },
    { name: 'Hardware', slug: 'hardware' },
    { name: 'Tools', slug: 'tools' },
    { name: 'Accessories', slug: 'accessories' },
  ];

  const defaultFeatured = [
    { name: 'LED Bulb 12W', price: 199, slug: 'led-bulb-12w', category: 'Lighting' },
    { name: 'Claw Hammer 16oz', price: 349, slug: 'hammer-16oz', category: 'Tools' },
    { name: 'Insulated Pliers Set', price: 299, slug: 'insulated-pliers', category: 'Tools' },
    { name: 'Extension Board 4 Socket', price: 599, slug: 'extension-board', category: 'Electrical' },
  ];

  function timeoutFetch(resource, options={}){
    const { timeout = 5000 } = options;
    return Promise.race([
      fetch(resource, options),
      new Promise((_, rej) => setTimeout(() => rej(new Error('Request timed out')), timeout))
    ]);
  }

  // Global authentication function
  async function getMe(){
    try {
      console.log('Calling /api/auth/me...');
      const res = await timeoutFetch('/api/auth/me', { credentials: 'include', headers: { 'accept': 'application/json' } });
      
      console.log('Auth API response status:', res.status);

      if(res.status === 401) {
        console.log('401 - User not authenticated');
        return null;
      }

      const json = await res.json().catch(()=>null);
      console.log('Auth API response:', json);
      return json || null;
    } catch (error) {
      console.error('getMe error:', error);
      return null;
    }
  }

  // Make getMe globally available
  window.getMe = getMe;

  async function authAwareNav(){
    const nav = $('.nav');
    if(!nav) return;
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    const isAuthPage = ['login.html', 'register.html'].includes(currentPage);
    const isAdminPage = currentPage.includes('admin');
    const isAdminAccessPage = currentPage === 'admin-access.html';
    
    // Skip admin pages and admin access page - they have their own navigation
    if(isAdminPage || isAdminAccessPage) {
      return;
    }
    
    const hide = (sel)=> $$(sel, nav).forEach(el => el.style.display = 'none');
    const show = (sel)=> $$(sel, nav).forEach(el => el.style.display = '');
    
    // Clear existing dynamic nav items
    $$('.nav__link[style*="display"], .nav__link[style*="display: none"], #navAdminDashboard', nav).forEach(el => el.remove());
    
    // Determine role
    let isAdmin = false;
    let isCustomer = false;
    try {
      const adminRes = await fetch('/api/admin/me', { credentials: 'include', headers: { 'accept': 'application/json' } });
      if(adminRes.ok) isAdmin = true;
    } catch (error) {
      // Silently handle admin check failures - this is expected for non-admin users
      console.log('Admin check failed (expected for non-admin users):', error.message);
    }
    if(!isAdmin){
      try {
        const userRes = await fetch('/api/auth/me', { credentials: 'include', headers: { 'accept': 'application/json' } });
        if(userRes.ok) isCustomer = true;
      } catch {}
    }

    // FINAL FIX: Role-based navigation logic
    if(isAuthPage) {
      // Login/Register pages - show only auth-related items
      hide('.nav__link:not([href*="login.html"], [href*="register.html"])');
      hide('#logoutBtn');
      hide('#cartCount');
      hide('.admin-login-only'); // Hide Admin Login on auth pages
    } else if(isAdmin) {
      // Admin logged in - show Admin Dashboard + Logout only
      hide('.nav__link:not([href*="admin"])');
      hide('.admin-login-only'); // Hide Admin Login when admin is logged in
      hide('#cartCount');
      // Add admin navigation items
      const adminNav = [
        { href: './admin.html', text: 'Dashboard', id: 'navAdminDashboard', exclude: currentPage === 'admin.html' },
        { href: './admin-products.html', text: 'Products', id: 'navAdminProducts' },
        { href: './admin-orders.html', text: 'Orders', id: 'navAdminOrders' },
        { href: './admin-consultations.html', text: 'Consultations', id: 'navAdminConsults' },
        { href: './admin-reports.html', text: 'Reports', id: 'navAdminReports' }
      ];
      
      adminNav.forEach(item => {
        if(!item.exclude && !document.getElementById(item.id)) {
          const link = document.createElement('a');
          link.href = item.href;
          link.className = 'nav__link';
          link.id = item.id;
          link.textContent = item.text;
          if(currentPage.includes(item.href.split('./')[1])) {
            link.classList.add('is-active');
          }
          nav.appendChild(link);
        }
      });
      
      addLogoutButton(nav, './admin-login.html');
    } else if(isCustomer) {
      // Customer logged in - hide Admin Login completely
      hide('.admin-login-only'); // Hide Admin Login when customer is logged in
      hide('[href*="login.html"], [href*="register.html"]');
      hide('#logoutBtn');
      hide('#cartCount');
      
      // Show customer navigation items
      show('[href*="index.html"], [href*="shop.html"], [href*="cart.html"], [href*="customer.html"], [href*="orders.html"], [href*="profile.html"]');
      show('#cartCount');
      addLogoutButton(nav, './login.html');
    } else {
      // No user logged in - show Admin Login only on landing page
      if(currentPage === 'index.html') {
        show('.admin-login-only'); // Show Admin Login on landing page
      } else {
        hide('.admin-login-only'); // Hide Admin Login on other pages
      }
      
      // Show public navigation
      hide('[href*="cart.html"], [href*="customer.html"], [href*="orders.html"], [href*="profile.html"]');
      hide('#logoutBtn');
      hide('#cartCount');
      show('[href*="index.html"], [href*="shop.html"], [href*="login.html"], [href*="register.html"]');
    }
  }
  
  function addLogoutButton(nav, loginRedirect) {
    if(!document.getElementById('logoutBtn')) {
      const logout = document.createElement('button');
      logout.id = 'logoutBtn';
      logout.className = 'nav__link btn btn--outline';
      logout.style.border = 'none';
      logout.style.marginLeft = 'auto';
      logout.textContent = 'Logout';
      logout.addEventListener('click', async () => {
        try { 
          if(nav.querySelector('[href*="admin"]')) {
            // Admin logout
            await fetch('/api/admin/logout', { method: 'POST', credentials: 'include' }); 
            localStorage.clear();
            sessionStorage.clear();
            // Clear admin access session
            sessionStorage.removeItem('adminAccessGranted');
            if(window.showToast) window.showToast('success', 'Admin logged out successfully');
            window.location.replace('./admin-dashboard.html');
          } else {
            // Customer logout
            await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }); 
            localStorage.clear();
            sessionStorage.clear();
            if(window.showToast) window.showToast('success', 'Logged out successfully');
            window.location.replace('./index.html'); // Redirect to landing page
          }
        } catch (error) {
          console.error('Logout error:', error);
          // Still redirect on error
          if(nav.querySelector('[href*="admin"]')) {
            window.location.replace('./admin-access.html');
          } else {
            window.location.replace('./index.html');
          }
        }
      });
      nav.appendChild(logout);
    }
  }

  function initHeader(){
    const toggle = $('.nav__toggle');
    const nav = $('.nav');
    toggle?.addEventListener('click', () => {
      const isOpen = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(isOpen));
    });

    // Add role-based navigation handling
    const homeLink = nav?.querySelector('[href*="index.html"]');
    if(homeLink) {
      homeLink.addEventListener('click', async (e) => {
        e.preventDefault();
        
        // Check user role and redirect appropriately
        try {
          const adminRes = await fetch('/api/admin/me', { credentials: 'include', headers: { 'accept': 'application/json' } });
          if(adminRes.ok) {
            // User is admin, redirect to admin dashboard
            window.location.replace('./admin.html');
            return;
          }
        } catch (error) {
          // Silently handle admin check failures - this is expected for non-admin users
          console.log('Admin check failed on home link click (expected for non-admin users):', error.message);
        }
        
        try {
          const userRes = await fetch('/api/auth/me', { credentials: 'include', headers: { 'accept': 'application/json' } });
            if(userRes.ok) {
              // User is customer, redirect to customer dashboard
              window.location.replace('./customer.html');
              return;
            }
        } catch {}
        
        // User is not logged in, redirect to landing page
        window.location.replace('./index.html');
      });
    }
  }

  function initSearch(){
    const form = $('#searchForm');
    const input = $('#searchInput');
    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = (input?.value || '').trim();
      if(q){
        window.location.href = `./shop.html?q=${encodeURIComponent(q)}`;
      } else {
        window.location.href = './shop.html';
      }
    });
  }

  function renderCategories(items){
    const wrap = $('#categories');
    if(!wrap) return;
    wrap.innerHTML = '';
    items.forEach(cat => {
      const a = document.createElement('a');
      a.className = 'card fade-in';
      a.href = `./shop.html?category=${encodeURIComponent(cat.slug || cat.name?.toLowerCase() || '')}`;

      const media = document.createElement('div');
      media.className = 'card__media';
      media.innerHTML = `<div style="font-size: 24px; font-weight: 600; color: var(--brand); opacity: 0.6;">${getCategoryIcon(cat)}</div>`;

      const body = document.createElement('div');
      body.className = 'card__body';

      const title = document.createElement('h3');
      title.className = 'card__title';
      title.textContent = cat.name || 'Category';

      const meta = document.createElement('div');
      meta.className = 'card__meta';
      meta.innerHTML = `Explore products`;

      body.appendChild(title);
      body.appendChild(meta);
      a.appendChild(media);
      a.appendChild(body);
      wrap.appendChild(a);
    });
  }

  function formatPrice(num){
    try {
      return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR' }).format(num);
    } catch { return `₹${num}`; }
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

  // Helper function to get category icon
  function getCategoryIcon(category) {
    const name = (category.name || '').toLowerCase();
    if (name.includes('electric') || name.includes('light')) return 'EL';
    if (name.includes('hardware') || name.includes('tool')) return 'HW';
    if (name.includes('accessor')) return 'AC';
    return 'CT';
  }

  function renderFeatured(items){
    const wrap = $('#featured');
    const empty = $('#featuredEmpty');
    if(!wrap) return;
    wrap.innerHTML = '';
    if(!items || items.length === 0){
      empty?.classList.remove('hidden');
      return;
    }
    empty?.classList.add('hidden');
    items.forEach(p => {
      const card = document.createElement('div');
      card.className = 'card fade-in';

      const media = document.createElement('div');
      media.className = 'card__media';
      
      // Add proper product images
      const img = document.createElement('img');
      img.alt = p.name || 'Product';
      const imageSrc = getProductImage(p);
      
      if (imageSrc && imageSrc.trim() !== '') {
        img.src = imageSrc;
        img.onerror = function() {
          this.style.display = 'none';
          media.innerHTML = `<div style="font-size: 24px; font-weight: 600; color: var(--brand); opacity: 0.3; display: grid; place-items: center; width: 100%; height: 100%;">${getProductIcon(p)}</div>`;
        };
        media.appendChild(img);
      } else {
        // No image available, show icon fallback immediately
        media.innerHTML = `<div style="font-size: 24px; font-weight: 600; color: var(--brand); opacity: 0.3; display: grid; place-items: center; width: 100%; height: 100%;">${getProductIcon(p)}</div>`;
      }

      const body = document.createElement('div');
      body.className = 'card__body';

      const title = document.createElement('h3');
      title.className = 'card__title';
      title.textContent = p.name || 'Product';

      const price = document.createElement('div');
      price.className = 'card__price';
      if(typeof p.price === 'number') price.textContent = formatPrice(p.price);

      const actions = document.createElement('div');
      actions.className = 'card__actions';

      const view = document.createElement('a');
      const slug = p.slug || p._id || '';
      view.href = slug ? `./product.html?slug=${encodeURIComponent(slug)}` : './shop.html';
      view.className = 'btn btn--outline';
      view.innerHTML = 'View';

      actions.appendChild(view);
      body.appendChild(title);
      body.appendChild(price);
      body.appendChild(actions);

      card.appendChild(media);
      card.appendChild(body);
      wrap.appendChild(card);
    });
  }

  async function loadCategories(){
    try {
      const res = await timeoutFetch('/api/categories', { headers: { 'accept': 'application/json' }, timeout: 5000 });
      if(!res.ok) throw new Error('Failed');
      const json = await res.json();
      const items = json?.data || json || [];
      if(items.length) { renderCategories(items); return; }
      renderCategories(defaultCategories);
    } catch {
      renderCategories(defaultCategories);
    }
  }

  async function loadFeatured(){
    try {
      const res = await timeoutFetch('/api/products?featured=true&limit=8', { headers: { 'accept': 'application/json' }, timeout: 5000 });
      if(!res.ok) throw new Error('Failed');
      const json = await res.json();
      const items = json?.data || json || [];
      if(items.length) { renderFeatured(items); return; }
      renderFeatured([]);
    } catch {
      renderFeatured(defaultFeatured);
    }
  }

  function initFooter(){
    const y = $('#year');
    if(y) y.textContent = String(new Date().getFullYear());
  }

  document.addEventListener('DOMContentLoaded', () => {
    // Apply saved theme
    try {
      const saved = localStorage.getItem('ravimart_theme');
      if(saved === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
    } catch {}

    // Ensure toast container
    if(!document.querySelector('.toast-container')){
      const tc = document.createElement('div'); tc.className = 'toast-container'; document.body.appendChild(tc);
    }
    // expose toast utility
    window.showToast = (type='info', message='') => {
      const tc = document.querySelector('.toast-container'); if(!tc) return;
      const t = document.createElement('div');
      t.className = 'toast' + (type==='success' ? ' toast--success' : type==='error' ? ' toast--error' : '');
      t.textContent = message;
      tc.appendChild(t);
      setTimeout(()=>{ t.remove(); }, 2800);
    };

    // Page fade-in
    try { document.body.classList.add('fade-in'); } catch {}

    // Back-to-Top button (dedup)
    if(!document.getElementById('backToTop')){
      const btn = document.createElement('button');
      btn.id = 'backToTop';
      btn.className = 'btn btn--pill btn--soft';
      btn.type = 'button';
      btn.textContent = 'Top';
      document.body.appendChild(btn);
      const onScroll = () => {
        const y = window.scrollY || document.documentElement.scrollTop || 0;
        if(y > 300) btn.classList.add('show'); else btn.classList.remove('show');
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
      // Update cart count
      async function updateCartCount() {
        try {
          const res = await fetch('/api/cart', { 
            headers: { 'accept': 'application/json' },
            credentials: 'include'
          });
          if (res.ok) {
            const cart = await res.json();
            const count = cart?.items?.length || 0;
            const cartCountEl = $('#cartCount');
            if (cartCountEl) {
              cartCountEl.textContent = count;
              cartCountEl.style.display = count > 0 ? 'inline-flex' : 'none';
            }
          }
        } catch (error) {
          console.error('Failed to update cart count:', error);
        }
      }

      // Initialize cart count
      updateCartCount();
    }

    // Decorate section titles with icons
    const headings = Array.from(document.querySelectorAll('.section-title'));
    headings.forEach(h => {
      if(h.dataset.iconApplied === 'true') return;
      let key = h.dataset.icon || '';
      if(!key){
        const txt = (h.textContent || '').toLowerCase();
        if(txt.includes('order')) key = 'orders';
        else if(txt.includes('product') || txt.includes('shop')) key = 'products';
        else if(txt.includes('profile') || txt.includes('account')) key = 'profile';
        else if(txt.includes('cart')) key = 'cart';
        else if(txt.includes('consult')) key = 'consultations';
        else if(txt.includes('notify') || txt.includes('notification')) key = 'notifications';
        else if(txt.includes('checkout')) key = 'checkout';
        else if(txt.includes('payment')) key = 'payment';
      }
      if(key) decorateWithIcon(h, key);
    });

    initHeader();
    initSearch();
    initFooter();
    authAwareNav();
    loadCategories();
    loadFeatured();

    // Add dark mode toggle in header (dedup)
    const nav = document.querySelector('.nav');
    if(nav && !document.getElementById('navTheme')){
      const btn = document.createElement('button');
      //btn.id = 'navTheme'; btn.className = 'nav__link btn btn--pill'; btn.textContent = 'Theme';
      nav.appendChild(btn);
      btn.addEventListener('click', () => {
        const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
        const next = cur === 'dark' ? 'light' : 'dark';
        if(next === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
        else document.documentElement.removeAttribute('data-theme');
        try { localStorage.setItem('ravimart_theme', next); } catch {}
      });
    }
  });
})();
