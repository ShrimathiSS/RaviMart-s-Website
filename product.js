(function(){
  const $ = (sel, ctx=document) => ctx.querySelector(sel);

  function timeoutFetch(resource, options={}){
    const { timeout = 8000 } = options;
    return Promise.race([
      fetch(resource, options),
      new Promise((_, rej) => setTimeout(() => rej(new Error('Request timed out')), timeout))
    ]);
  }

  const fallback = {
    'led-bulb-12w': {
      _id: 'p1', slug: 'led-bulb-12w', name: 'LED Bulb 12W', price: 199, stock: 12,
      description: 'Energy-efficient 12W LED bulb with long lifespan. Warm white, B22 base.',
      images: ['LED', '12W', 'Bulb'] // Will be replaced with database images
    },
    'hammer-16oz': {
      _id: 'p2', slug: 'hammer-16oz', name: 'Hammer 16oz', price: 349, stock: 2,
      description: 'Durable claw hammer with anti-slip grip, perfect for general purpose.',
      images: ['Hammer', '16oz'] // Will be replaced with database images
    },
    'insulated-pliers': {
      _id: 'p3', slug: 'insulated-pliers', name: 'Insulated Pliers', price: 299, stock: 0,
      description: 'VDE-certified insulated pliers for electrical work up to 1000V.',
      images: ['Pliers', 'Insulated'] // Will be replaced with database images
    },
    'extension-board': {
      _id: 'p4', slug: 'extension-board', name: 'Extension Board', price: 599, stock: 8,
      description: '4-socket extension board with master switch and surge protection.',
      images: ['Extension', 'Board'] // Will be replaced with database images
    }
  };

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

  function getParams(){
    const url = new URL(window.location.href);
    return { slug: url.searchParams.get('slug') || '', id: url.searchParams.get('id') || '' };
  }

  async function loadProduct(){
    const { slug, id } = getParams();
    const key = slug || id;
    if(!key){ return null; }

    // Try product by explicit route first
    try {
      const res = await timeoutFetch(`/api/products/${encodeURIComponent(key)}`, { headers: { 'accept': 'application/json' } });
      if(res.ok){ const json = await res.json(); return json?.data || json || null; }
    } catch {}

    // Try query style
    try {
      const q = new URLSearchParams(); if(slug) q.set('slug', slug); if(id) q.set('id', id);
      const res = await timeoutFetch(`/api/products?${q.toString()}`, { headers: { 'accept': 'application/json' } });
      if(res.ok){ const json = await res.json(); const arr = json?.data || json || []; return Array.isArray(arr) ? arr[0] : arr; }
    } catch {}

    // Fallback
    if(fallback[slug]) return fallback[slug];
    return null;
  }

  function renderGallery(images, name){
    const thumbs = $('#thumbs');
    const main = $('#main');
    if(!thumbs || !main) return;
    thumbs.innerHTML = '';
    
    // Helper function to get appropriate product images
    function getProductImage(product) {
      // Only use database images - no fallback placeholders
      if (product.images && product.images.length > 0 && product.images[0]) {
        return product.images[0];
      }
      
      // If no database image, return null
      return null;
    }  

    // Use database images if available, otherwise fallback to generated images
    const displayImages = images && images.length > 0 ? images : [(name || 'Image')];
    
    // Set main image
    if (images && images.length > 0 && images[0]) {
      main.src = images[0];
      main.alt = `${name} - Main Image`;
    } else {
      main.src = '';
      main.alt = 'Product Image';
    }
    
    (displayImages || []).forEach((label, idx) => {
      const t = document.createElement('div');
      t.className = 'thumb';
      
      // Create actual image element
      const img = document.createElement('img');
      img.alt = `${name} - Image ${idx + 1}`;
      img.style.cssText = 'width: 100%; height: 100%; object-fit: cover; border-radius: 8px; cursor: pointer;';
      
      // Set image source with error handling
      if (label.startsWith('http')) {
        img.src = label; // Use full URL if provided
      } else {
        img.src = label; // Use the label (which should be the image URL)
      }
      
      img.onerror = function() {
        console.error(`Failed to load image: ${label}`);
        this.style.display = 'none';
        const fallback = document.createElement('div');
        fallback.style.cssText = 'font-size: 24px; font-weight: 600; color: #64748b; opacity: 0.3; display: grid; place-items: center; color: #f1f5f9; width: 100%; height: 100%; border-radius: 8px;';
        fallback.textContent = getProductImage({ images: [label] });
        t.appendChild(fallback);
      };
      
      img.onload = function() {
        console.log(`Successfully loaded image: ${label}`);
      };
      
      t.appendChild(img);
      thumbs.appendChild(t);
      
      // Add click handler to update main image
      t.addEventListener('click', () => { 
        main.src = label;
      });
    });
  }

  function clampQty(stock){
    const el = $('#qty');
    if(!el) return;
    const max = Math.max(1, Math.min(10, typeof stock === 'number' ? Math.max(0, stock) : 10));
    el.max = String(max);
    if(Number(el.value) > max) el.value = String(max);
  }

  function renderProduct(p){
    if(!p){
      $('#pname').textContent = 'Product not found';
      $('#pprice').textContent = '';
      $('#pdesc').textContent = '';
      $('#addBtn').disabled = true;
      return;
    }
    $('#pname').textContent = p.name || 'Product';
    $('#pprice').textContent = formatPrice(p.price || 0);
    $('#pdesc').textContent = p.description || '—';
    const stockEl = $('#pstock');
    stockEl.innerHTML = stockBadge(p.stock);
    renderGallery(p.images && p.images.length ? p.images : [(p.name||'Image')], p.name);
    clampQty(p.stock);
    const addBtn = $('#addBtn');
    addBtn.disabled = (p.stock || 0) <= 0;
    addBtn.onclick = () => addToCart(p);
    const buyBtn = $('#buyBtn');
    buyBtn.disabled = (p.stock || 0) <= 0;
    buyBtn.onclick = () => buyNow(p);
    const consultBtn = $('#consultBtn');
    consultBtn.onclick = () => {
      const params = new URLSearchParams();
      if(p.slug) params.set('slug', p.slug);
      if(p._id) params.set('productId', p._id);
      window.location.href = `./consult.html?${params.toString()}`;
    };
  }

  async function buyNow(product){
    const qty = Math.max(1, Math.min(10, Number($('#qty')?.value || '1')));
    try {
      if(product && product._id){
        // Add to cart first
        await addToCart(product);
        
        if(window.showToast) window.showToast('success', 'Product added to cart!');
        
        // Redirect to checkout after a short delay
        setTimeout(() => {
          window.location.href = './checkout.html';
        }, 1000);
      }
    } catch {
      if(window.showToast) window.showToast('error', 'Failed to add to cart');
    }
  }

  async function addToCart(product){
    const qty = Math.max(1, Math.min( parseInt($('#qty')?.value || '1', 10) || 1, Number($('#qty')?.max || '10') ));
    try {
      if(product && product._id){
        // Update local cart directly (guest checkout)
        const LS_KEY = 'ravimart_cart';
        const lsGet = () => { try { return JSON.parse(localStorage.getItem(LS_KEY)||'{}'); } catch { return {}; } };
        const lsSet = (data) => { try { localStorage.setItem(LS_KEY, JSON.stringify(data||{})); } catch {} };
        
        const cart = lsGet();
        const existing = cart[product._id];
        cart[product._id] = {
          productId: product._id,
          name: product.name,
          unitPrice: product.price || 0,
          qty: (existing?.qty || 0) + qty,
          images: product.images || [], // Include product images
        };
        lsSet(cart);
        
        if(window.showToast) window.showToast('success', 'Added to cart');
        
        // Refresh cart to show new item
        const items = Object.values(cart);
        renderItems(items);
        updateCartCount(items);
      } else {
        if(window.showToast) window.showToast('error', 'Unable to add item to cart');
      }
    } catch {
      if(window.showToast) window.showToast('error', 'Unable to add item to cart');
    }
  }

  async function requestConsultation(product){
    const subject = `Consultation for ${product?.name || 'product'}`;
    const message = prompt('Enter your message for consultation:', subject);
    if(!message) return;
    try {
      const res = await timeoutFetch('/api/consultations', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'accept': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ subject, message, productId: product?._id })
      });
      if(!res.ok) throw new Error('fail');
      if(window.showToast) window.showToast('success', 'Consultation request sent');
    } catch {
      if(window.showToast) window.showToast('error', 'Consultation service is not available yet.');
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const p = await loadProduct();
    renderProduct(p);
  });
})();
