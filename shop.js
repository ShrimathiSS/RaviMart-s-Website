(function(){
  const $ = (sel, ctx=document) => ctx.querySelector(sel);

  function timeoutFetch(resource, options={}){
    const { timeout = 8000 } = options;
    return Promise.race([
      fetch(resource, options),
      new Promise((_, rej) => setTimeout(() => rej(new Error('Request timed out')), timeout))
    ]);
  }

  const defaultCategories = [
    { name: 'All', slug: '' },
    { name: 'Electricals', slug: 'electricals' },
    { name: 'Hardware', slug: 'hardware' },
    { name: 'Tools', slug: 'tools' },
    { name: 'Accessories', slug: 'accessories' },
  ];

  const fallbackProducts = [
    { _id: 'p1', name: 'LED Bulb 12W', price: 199, stock: 12, slug: 'led-bulb-12w', category: 'electricals' },
    { _id: 'p2', name: 'Hammer 16oz', price: 349, stock: 2, slug: 'hammer-16oz', category: 'hardware' },
    { _id: 'p3', name: 'Insulated Pliers', price: 299, stock: 0, slug: 'insulated-pliers', category: 'tools' },
    { _id: 'p4', name: 'Extension Board', price: 599, stock: 8, slug: 'extension-board', category: 'electricals' },
    { _id: 'p5', name: 'PVC Insulation Tape', price: 49, stock: 33, slug: 'pvc-insulation-tape', category: 'accessories' },
    { _id: 'p6', name: 'Adjustable Wrench', price: 429, stock: 5, slug: 'adjustable-wrench', category: 'hardware' },
    { _id: 'p7', name: 'Multimeter', price: 999, stock: 7, slug: 'multimeter', category: 'tools' },
    { _id: 'p8', name: 'Screwdriver Set', price: 299, stock: 0, slug: 'screwdriver-set', category: 'tools' },
  ];

  function formatPrice(num){
    try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR' }).format(num); }
    catch { return `₹${num}`; }
  }

  function stockBadge(stock){
    if(typeof stock !== 'number') return '<span class="badge badge--ok">In stock</span>';
    if(stock <= 0) return '<span class="badge badge--out">Out of stock</span>';
    if(stock < 5) return '<span class="badge badge--low">Low stock</span>';
    return '<span class="badge badge--ok">In stock</span>';
  }

  function populateCategories(categories, selected){
    const sel = $('#categorySelect');
    if(!sel) return;
    sel.innerHTML = '';
    const cats = [{ name: 'All', slug: '' }, ...categories.filter(c => (c.slug || c.name))];
    cats.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.slug || c.name?.toLowerCase() || '';
      opt.textContent = c.name || c.slug || 'Category';
      if(selected && selected === opt.value) opt.selected = true;
      sel.appendChild(opt);
    });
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

  // Render product cards
  function renderProducts(products) {
    console.log('=== RENDER PRODUCTS STARTED ===');
    console.log('Products received:', products);
    console.log('Products count:', products.length);
    
    const grid = $('#products'); // Changed from productGrid to products
    if (!grid) {
      console.error('products element not found');
      return;
    }
    
    grid.innerHTML = '';
    if (!products || !products.length) {
      grid.innerHTML = `<div class="empty">No products found.</div>`;
      return;
    }

    products.forEach((product, index) => {
      console.log(`Rendering product ${index}:`, product);
      
      const card = document.createElement('div');
      card.className = 'product-card';
      const stock = product.stock || 0;
      const price = product.price || 0;
      const image = product.images && product.images.length > 0 ? product.images[0] : null;

      const imageDiv = document.createElement('div');
      imageDiv.className = 'product-image';
      if (image) {
        const img = document.createElement('img');
        img.src = image;
        img.alt = product.name || 'Product';
        img.onerror = function() {
          this.style.display = 'none';
          imageDiv.innerHTML = `<div style="font-size: 40px; opacity: 0.3;">📦</div>`;
        };
        imageDiv.appendChild(img);
      } else {
        imageDiv.innerHTML = `<div style="font-size: 40px; opacity: 0.3;">📦</div>`;
      }

      const body = document.createElement('div');
      body.className = 'product-details';

      const title = document.createElement('h3');
      title.className = 'product-name';
      title.textContent = product.name || 'Unnamed Product';

      const meta = document.createElement('div');
      meta.className = 'product-meta';
      meta.innerHTML = stockBadge(product.stock);

      const priceDiv = document.createElement('div');
      priceDiv.className = 'product-price';
      priceDiv.textContent = formatPrice(price);

      const actions = document.createElement('div');
      actions.className = 'product-actions';

      const add = document.createElement('button');
      add.className = 'btn btn--primary';
      add.innerHTML = 'Add to Cart';
      add.disabled = (product.stock || 0) <= 0;
      add.addEventListener('click', (e) => {
        console.log('=== ADD TO CART BUTTON CLICKED ===');
        console.log('Product clicked:', product);
        console.log('Product _id:', product._id);
        console.log('Product name:', product.name);
        console.log('Product price:', product.price);
        console.log('Product stock:', product.stock);
        
        addToCart(product);
      });

      const order = document.createElement('button');
      order.className = 'btn btn--success';
      order.innerHTML = 'Order Now';
      order.disabled = (product.stock || 0) <= 0;
      order.addEventListener('click', () => placeOrder(product));

      const view = document.createElement('a');
      const slug = product.slug || product._id || '';
      view.href = slug ? `./product.html?slug=${encodeURIComponent(slug)}` : '#';
      view.className = 'btn btn--outline';
      view.innerHTML = 'View Details';

      // Assemble the card
      card.appendChild(imageDiv);
      card.appendChild(body);
      body.appendChild(title);
      body.appendChild(meta);
      body.appendChild(priceDiv);
      body.appendChild(actions);
      actions.appendChild(add);
      actions.appendChild(order);
      actions.appendChild(view);

      grid.appendChild(card);
    });
    
    console.log('Products rendered successfully');
  }

  function buildQuery(params){
    const q = new URLSearchParams();
    if(params.q) q.set('q', params.q);
    if(params.category) q.set('category', params.category);
    if(params.priceRange) q.set('priceRange', params.priceRange);
    if(params.availability) q.set('availability', params.availability);
    if(params.sort) q.set('sort', params.sort);
    q.set('limit', params.limit || '24');
    return q.toString();
  }

  async function loadCategories(selectedCategory){
    try {
      const res = await timeoutFetch('/api/categories', { headers: { 'accept': 'application/json' } });
      if(!res.ok) throw new Error('fail');
      const json = await res.json();
      const items = json?.data || json || [];
      populateCategories(items, selectedCategory);
    } catch {
      populateCategories(defaultCategories, selectedCategory);
    }
  }

  async function loadProducts(params = {}){
    console.log('=== LOAD PRODUCTS STARTED ===');
    console.log('Params:', params);
    
    try {
      const res = await timeoutFetch('/api/products?' + new URLSearchParams({
        limit: params.limit || 24,
        category: params.category || '',
        q: params.q || '',
        priceRange: params.priceRange || '',
        sort: params.sort || 'name'
      }));
      
      console.log('Products API response status:', res.status);
      if(!res.ok) throw new Error('fail');
      const json = await res.json();
      console.log('Products API raw response:', json);
      
      const products = json?.data || json || [];
      console.log('Processed products:', products);
      console.log('Products count:', products.length);
      
      // Check product structure
      products.forEach((product, index) => {
        console.log(`Product ${index}:`, {
          _id: product._id,
          name: product.name,
          price: product.price,
          stock: product.stock,
          hasRequiredFields: !!(product._id && product.name && product.price)
        });
      });
      
      renderProducts(products);
    } catch (err) {
      console.error('Failed to load products:', err);
      const grid = $('#productGrid');
      if (grid) grid.innerHTML = `<div class="empty">Failed to load products. Please try again.</div>`;
    }
  }

  function filterProducts(products, params) {
    let filtered = [...products];
    
    // Category filter
    if(params.category) {
      filtered = filtered.filter(p => 
        (p.category || '').toLowerCase() === params.category.toLowerCase()
      );
    }
    
    // Search filter
    if(params.q) {
      const search = params.q.toLowerCase();
      filtered = filtered.filter(p => 
        (p.name || '').toLowerCase().includes(search)
      );
    }
    
    // Price range filter
    if(params.priceRange) {
      const [min, max] = params.priceRange.split('-').map(p => parseInt(p) || 0);
      filtered = filtered.filter(p => {
        const price = p.price || 0;
        if(params.priceRange === '1000+') return price >= 1000;
        return price >= min && price <= max;
      });
    }
    
    // Sort products
    if(params.sort) {
      filtered.sort((a, b) => {
        switch(params.sort) {
          case 'name':
            return (a.name || '').localeCompare(b.name || '');
          case 'price-low':
            return (a.price || 0) - (b.price || 0);
          case 'price-high':
            return (b.price || 0) - (a.price || 0);
          case 'stock':
            return (b.stock || 0) - (a.stock || 0);
          default:
            return 0;
        }
      });
    }
    
    return filtered;
  }

  async function placeOrder(product) {
    try {
      // Add product to cart first
      await addToCart(product);
      
      // Redirect to checkout page
      window.location.href = './checkout.html';
    } catch (error) {
      console.error('Order error:', error);
      alert('Error placing order. Please try again.');
    }
  }

  function updateCartCount(items){
    console.log('=== UPDATE CART COUNT STARTED ===');
    console.log('Items received:', items);
    
    const count = items.reduce((sum, item) => sum + (item.qty || 1), 0);
    console.log('Calculated count:', count);
    
    const cartCountEl = document.getElementById('cartCount');
    console.log('Cart count element found:', !!cartCountEl);
    
    if(cartCountEl) {
      cartCountEl.textContent = count;
      console.log('Cart count updated to:', count);
    } else {
      console.error('Cart count element not found');
    }
    
    console.log('=== UPDATE CART COUNT COMPLETED ===');
  }

  async function addToCart(product){
    console.log('=== ADD TO CART STARTED ===');
    console.log('Product received:', product);
    
    try {
      // Check for different possible ID field names
      const productId = product._id || product.id || product.productId || product.product_id;
      console.log('Product ID found:', productId);
      
      // Simple, direct cart addition
      if(!product || !productId) {
        console.error('Invalid product - missing ID field');
        console.error('Available fields:', Object.keys(product));
        if(window.showToast) window.showToast('error', 'Invalid product - missing ID');
        return;
      }
      
      console.log('Product is valid, proceeding...');
      
      // Get current cart
      let cart = {};
      try {
        const stored = localStorage.getItem('ravimart_cart');
        if (stored) {
          cart = JSON.parse(stored);
        }
      } catch (e) {
        console.error('Error reading cart:', e);
        cart = {};
      }
      
      console.log('Current cart before:', cart);
      
      // Add or update item
      const existingItem = cart[productId];
      
      cart[productId] = {
        productId: productId,
        name: product.name || 'Unknown Product',
        unitPrice: product.price || 0,
        qty: (existingItem?.qty || 0) + 1,
        images: product.images || []
      };
      
      console.log('Cart item to add:', cart[productId]);
      console.log('Cart after update:', cart);
      
      // Save to localStorage
      try {
        localStorage.setItem('ravimart_cart', JSON.stringify(cart));
        console.log('Cart saved to localStorage successfully');
      } catch (e) {
        console.error('Error saving cart:', e);
        if(window.showToast) window.showToast('error', 'Failed to save cart');
        return;
      }
      
      // Verify it was saved
      try {
        const saved = localStorage.getItem('ravimart_cart');
        const parsed = JSON.parse(saved);
        console.log('Verification - cart saved correctly:', parsed);
        
        if (parsed[productId]) {
          console.log('SUCCESS: Item added to cart');
          if(window.showToast) window.showToast('success', 'Added to cart');
          
          // Update cart count
          const items = Object.values(parsed);
          updateCartCount(items);
        } else {
          console.error('FAILED: Item not found in saved cart');
          if(window.showToast) window.showToast('error', 'Failed to add to cart');
        }
      } catch (e) {
        console.error('Error verifying cart:', e);
      }
      
    } catch (error) {
      console.error('Critical error in addToCart:', error);
      if(window.showToast) window.showToast('error', 'Failed to add to cart');
    }
    
    console.log('=== ADD TO CART COMPLETED ===');
  }

  function getParamsFromURL(){
    const url = new URL(window.location.href);
    const category = url.searchParams.get('category') || '';
    const q = url.searchParams.get('q') || '';
    const priceRange = url.searchParams.get('priceRange') || '';
    const sort = url.searchParams.get('sort') || '';
    return { category, q, priceRange, sort };
  }

  function syncControls(params){
    const cat = $('#categoryFilter');
    const price = $('#priceSelect');
    const sort = $('#sortSelect');
    const q = $('#searchInput');
    if(cat) cat.value = params.category || '';
    if(price) price.value = params.priceRange || '';
    if(sort) sort.value = params.sort || 'name';
    if(q) q.value = params.q || '';
  }

  function wireFilters(){
    // Search functionality
    $('#searchBtn')?.addEventListener('click', () => {
      const category = $('#categoryFilter')?.value || '';
      const q = $('#searchInput')?.value?.trim() || '';
      const params = { category, q };
      
      // Update URL
      const url = new URL(window.location.href);
      if(category) url.searchParams.set('category', category);
      if(q) url.searchParams.set('q', q);
      window.history.pushState({}, '', url);
      
      loadProducts(params);
    });
    
    // Enter key search
    $('#searchInput')?.addEventListener('keypress', (e) => {
      if(e.key === 'Enter') {
        $('#searchBtn')?.click();
      }
    });
    
    // Apply filters
    $('#applyFilters')?.addEventListener('click', () => {
      const category = $('#categoryFilter')?.value || '';
      const priceRange = $('#priceSelect')?.value || '';
      const sort = $('#sortSelect')?.value || 'name';
      const q = $('#searchInput')?.value?.trim() || '';
      const params = { category, priceRange, sort, q };
      
      // Update URL
      const url = new URL(window.location.href);
      if(category) url.searchParams.set('category', category);
      if(priceRange) url.searchParams.set('priceRange', priceRange);
      if(sort) url.searchParams.set('sort', sort);
      if(q) url.searchParams.set('q', q);
      window.history.pushState({}, '', url);
      
      loadProducts(params);
    });

    // Clear filters
    $('#clearFilters')?.addEventListener('click', () => {
      const next = new URL(window.location.href);
      next.searchParams.delete('category');
      next.searchParams.delete('q');
      next.searchParams.delete('priceRange');
      next.searchParams.delete('sort');
      window.history.pushState({}, '', next);
      
      // Reset form controls
      $('#categoryFilter').value = '';
      $('#priceSelect').value = '';
      $('#sortSelect').value = 'name';
      $('#searchInput').value = '';
      
      loadProducts({});
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const params = getParamsFromURL();
    await loadCategories(params.category);
    syncControls(params);
    wireFilters();
    await loadProducts(params);
  });
})();
