(function(){
  const $ = (sel, ctx=document) => ctx.querySelector(sel);

  function timeoutFetch(resource, options={}){
    const { timeout = 8000 } = options;
    return Promise.race([
      fetch(resource, options),
      new Promise((_, rej) => setTimeout(() => rej(new Error('Request timed out')), timeout))
    ]);
  }

  const fallbackProducts = [
    { _id: 'p1', slug: 'led-bulb-12w', name: 'LED Bulb 12W' },
    { _id: 'p2', slug: 'hammer-16oz', name: 'Hammer 16oz' },
    { _id: 'p3', slug: 'insulated-pliers', name: 'Insulated Pliers' },
    { _id: 'p4', slug: 'extension-board', name: 'Extension Board' },
  ];

  function getParams(){
    const url = new URL(window.location.href);
    return { productId: url.searchParams.get('productId') || '', slug: url.searchParams.get('slug') || '' };
  }

  function populateProducts(products, preselect){
    const sel = $('#product');
    if(!sel) return;
    sel.innerHTML = '';
    const opt0 = document.createElement('option'); opt0.value=''; opt0.textContent='Select a product'; sel.appendChild(opt0);
    products.forEach(p => {
      const opt = document.createElement('option');
      opt.value = p._id || p.id || p.slug || '';
      opt.textContent = p.name || p.slug || 'Product';
      if(preselect && (preselect === p._id || preselect === p.slug)) opt.selected = true;
      sel.appendChild(opt);
    });
  }

  async function loadProducts(){
    const params = getParams();
    try {
      const res = await timeoutFetch('/api/products?limit=100', { headers: { 'accept': 'application/json' } });
      if(!res.ok) throw new Error('fail');
      const json = await res.json();
      const items = json?.data || json || [];
      populateProducts(items, params.productId || params.slug);
      return items;
    } catch {
      populateProducts(fallbackProducts, params.productId || params.slug);
      return fallbackProducts;
    }
  }

  function validate(){
    const productVal = $('#product')?.value || '';
    const subject = $('#subject')?.value?.trim() || '';
    const message = $('#message')?.value?.trim() || '';
    let ok = true;
    $('#productError').textContent = '';
    $('#subjectError').textContent = '';
    $('#messageError').textContent = '';

    if(!productVal){ $('#productError').textContent = 'Please select a product'; ok = false; }
    if(subject.length < 5){ $('#subjectError').textContent = 'Subject should be at least 5 characters'; ok = false; }
    if(message.length < 10){ $('#messageError').textContent = 'Please describe your issue (10+ characters)'; ok = false; }

    return { ok, data: { productId: productVal, subject, message } };
  }

  async function submitConsultation(e){
    e.preventDefault();
    const btn = $('#submitBtn');
    const prev = btn.textContent; btn.disabled = true; btn.textContent = 'Submitting...';
    $('#formError').textContent = '';
    const { ok, data } = validate();
    if(!ok){ btn.disabled = false; btn.textContent = prev; return; }

    try {
      const res = await timeoutFetch('/api/consultations', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'accept': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data)
      });
      if(!res.ok) throw new Error('fail');
      $('#formSuccess').textContent = 'Consultation request submitted successfully.';
      $('#formSuccess').style.display = 'block';
      // refresh list
      await loadConsultations();
      // reset message only
      $('#subject').value = '';
      $('#message').value = '';
    } catch {
      $('#formError').textContent = 'Unable to submit right now. Please try again later.';
    } finally {
      btn.disabled = false; btn.textContent = prev;
    }
  }

  function renderConsultations(items){
    const wrap = $('#consultations');
    wrap.innerHTML = '';
    if(!items || !items.length){
      const div = document.createElement('div');
      div.className = 'empty';
      div.textContent = 'No consultations yet.';
      wrap.appendChild(div);
      return;
    }
    items.forEach(c => {
      const el = document.createElement('div'); el.className = 'item';
      
      // Status badge with color coding
      const statusBadge = document.createElement('span'); 
      statusBadge.className = 'status-badge';
      if(c.status === 'Pending') statusBadge.classList.add('status-pending');
      else if(c.status === 'Under Review') statusBadge.classList.add('status-review');
      else if(c.status === 'Solved') statusBadge.classList.add('status-solved');
      statusBadge.textContent = c.status || 'Pending';
      
      const title = document.createElement('p'); title.className='item__title'; 
      title.textContent = c.subject || 'Consultation';
      title.appendChild(statusBadge);
      
      const meta = document.createElement('div'); meta.className = 'meta'; 
      meta.textContent = `${c.product?.name || 'General inquiry'} · ${new Date(c.createdAt).toLocaleDateString()}`.trim();
      
      const msg = document.createElement('div'); msg.className = 'message'; msg.textContent = c.message || '—';
      
      el.appendChild(title); el.appendChild(meta); el.appendChild(msg);
      
      // Show admin reply if exists
      if(c.adminReply && c.adminReply.trim()){
        const replySection = document.createElement('div'); replySection.className = 'admin-reply';
        const replyTitle = document.createElement('div'); replyTitle.className = 'reply-title'; replyTitle.textContent = 'Admin Reply:';
        const replyText = document.createElement('div'); replyText.className = 'reply-text'; replyText.textContent = c.adminReply;
        const replyTime = document.createElement('div'); replyTime.className = 'reply-time'; 
        replyTime.textContent = c.adminReplyAt ? `Replied on ${new Date(c.adminReplyAt).toLocaleDateString()}` : 'Recently';
        
        replySection.appendChild(replyTitle); replySection.appendChild(replyText); replySection.appendChild(replyTime);
        el.appendChild(replySection);
        
        // Mark as read button if unread
        if(!c.customerReadAt){
          const markReadBtn = document.createElement('button'); 
          markReadBtn.className = 'btn btn-small btn-secondary'; 
          markReadBtn.textContent = 'Mark as Read';
          markReadBtn.addEventListener('click', async () => {
            markReadBtn.disabled = true; markReadBtn.textContent = 'Marking...';
            try {
              await timeoutFetch(`/api/consultations/${c._id}/read`, { 
                method: 'PATCH', 
                credentials: 'include' 
              });
              c.customerReadAt = new Date();
              markReadBtn.textContent = 'Read';
            } catch {
              markReadBtn.textContent = 'Failed';
            }
          });
          replySection.appendChild(markReadBtn);
        }
      }
      
      wrap.appendChild(el);
    });
  }

  async function loadConsultations(){
    try {
      const res = await timeoutFetch('/api/consultations', { headers: { 'accept': 'application/json' }, credentials: 'include' });
      if(!res.ok) throw new Error('fail');
      const json = await res.json();
      const items = json?.data || json || [];
      renderConsultations(items);
    } catch {
      renderConsultations([]);
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    await loadProducts();
    await loadConsultations();
    $('#consultForm')?.addEventListener('submit', submitConsultation);
  });
})();
