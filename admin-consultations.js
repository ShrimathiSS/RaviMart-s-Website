(function(){
  const $ = (sel, ctx=document) => ctx.querySelector(sel);
  const $$ = (sel, ctx=document) => ctx.querySelectorAll(sel);

  function timeoutFetch(resource, options={}){
    const { timeout = 10000 } = options;
    return Promise.race([
      fetch(resource, options),
      new Promise((_, rej) => setTimeout(() => rej(new Error('Request timed out')), timeout))
    ]);
  }

  const LS_KEY = 'ravimart_admin_consultations';
  function lsGet(){ try { return JSON.parse(localStorage.getItem(LS_KEY)||'[]'); } catch { return []; } }
  function lsSet(items){ try { localStorage.setItem(LS_KEY, JSON.stringify(items||[])); } catch {} }
  
  function seedIfEmpty(){
    const items = lsGet();
    if(items.length) return;
    const now = Date.now();
    lsSet([
      { 
        _id: '69afe2d5f5b18bb28252e192', 
        userId: { name: 'Nathisooriya' }, 
        subject: 'General Query', 
        message: 'not working', 
        status: 'Pending', 
        createdAt: new Date(now - 86400000).toISOString(),
        customerName: 'Nathisooriya'
      },
      { 
        _id: '69afe2d5f5b18bb28252e193', 
        userId: { name: 'Nathi' }, 
        subject: 'General Query', 
        message: 'Shipping delay inquiry', 
        status: 'Under Review', 
        createdAt: new Date(now - 5400000).toISOString(),
        customerName: 'Nathi'
      },
      { 
        _id: '69afe2d5f5b18bb28252e194', 
        userId: { name: 'Geetha' }, 
        subject: 'General Query', 
        message: 'product issue', 
        status: 'Solved', 
        createdAt: new Date(now - 3600000).toISOString(),
        customerName: 'Geetha'
      },
      { 
        _id: '69afe2d5f5b18bb28252e195', 
        userId: { name: 'Ravi' }, 
        subject: 'Product Quality', 
        message: 'Product quality issue', 
        status: 'Pending', 
        createdAt: new Date(now - 7200000).toISOString(),
        customerName: 'Ravi'
      }
    ]);
  }

  async function guard(){
    try {
      const res = await timeoutFetch('/api/admin/me', { headers: { 'accept': 'application/json' }, credentials: 'include' });
      if(res.status === 401 || res.status === 403) throw new Error('unauthorized');
    } catch {
      window.location.href = './admin-login.html';
    }
  }

  async function fetchConsultations({ search, status }={}){
    try {
      const q = new URLSearchParams();
      if(search) q.set('q', search);
      if(status) q.set('status', status);
      q.set('limit','200');
      const res = await timeoutFetch(`/api/admin/consultations?${q.toString()}`, { headers: { 'accept': 'application/json' }, credentials: 'include' });
      if(!res.ok) throw new Error('fail');
      const json = await res.json();
      const items = json?.data || json || [];
      console.log('📋 Fetched consultations:', items);
      return Array.isArray(items) ? items : [];
    } catch {
      seedIfEmpty();
      let items = lsGet();
      if(search){
        const ql = search.toLowerCase();
        items = items.filter(c => 
          (c.subject||'').toLowerCase().includes(ql) || 
          (c.userId?.name||'').toLowerCase().includes(ql) ||
          (c.customerName||'').toLowerCase().includes(ql)
        );
      }
      if(status){ 
        items = items.filter(c => (c.status||'').toLowerCase() === status.toLowerCase()); 
      }
      return items;
    }
  }

  async function updateStatus(id, status){
    try {
      const res = await timeoutFetch(`/api/admin/consultations/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', 'accept': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status })
      });
      if(!res.ok) throw new Error('fail');
      try { 
        await timeoutFetch(`/api/admin/consultations/${encodeURIComponent(id)}/notify`, { method: 'POST', credentials: 'include' }); 
      } catch {}
      return true;
    } catch {
      const items = lsGet();
      const idx = items.findIndex(c => c._id === id);
      if(idx>=0){ 
        items[idx].status = status; 
        lsSet(items); 
      }
      return true;
    }
  }

  async function replyToConsultation(id, message){
    try {
      const res = await timeoutFetch(`/api/admin/consultations/${encodeURIComponent(id)}/reply`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'accept': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ message })
      });
      if(!res.ok) throw new Error('fail');
      try { 
        await timeoutFetch(`/api/admin/consultations/${encodeURIComponent(id)}/notify`, { method: 'POST', credentials: 'include' }); 
      } catch {}
      return true;
    } catch {
      const items = lsGet();
      const idx = items.findIndex(c => c._id === id);
      if(idx>=0){
        const note = { text: message, at: new Date().toISOString(), by:'admin' };
        items[idx].notes = items[idx].notes || [];
        items[idx].notes.push(note);
        items[idx].status = 'Solved';
        lsSet(items);
      }
      return true;
    }
  }

  function getStatusBadgeClass(status) {
    switch(status?.toLowerCase()) {
      case 'pending': return 'pending';
      case 'under review': return 'progress';
      case 'solved': return 'completed';
      default: return 'pending';
    }
  }

  function formatDate(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB', { 
      day: '2-digit', 
      month: '2-digit', 
      year: '2-digit' 
    });
  }

  function createConsultationCard(consultation) {
    const card = document.createElement('div');
    card.className = 'consultation-card';
    card.dataset.id = consultation._id;

    // Handle different data structures from API vs localStorage
    const customerName = consultation.userId?.name || consultation.user?.name || consultation.customerName || 'Customer';
    const subject = consultation.subject || 'General Query';
    const message = consultation.message || '';
    const status = consultation.status || 'Pending';
    const date = formatDate(consultation.createdAt);

    card.innerHTML = `
      <div class="consultation-card-header">
        <div class="consultation-customer">${customerName}</div>
        <div class="consultation-id">${consultation._id}</div>
      </div>
      <div class="consultation-subject">${subject}</div>
      <div class="consultation-message">${message}</div>
      <div class="consultation-date">${date}</div>
      <div class="consultation-actions">
        <select class="consultation-status-select" data-id="${consultation._id}">
          <option value="Pending" ${status === 'Pending' ? 'selected' : ''}>Pending</option>
          <option value="Under Review" ${status === 'Under Review' ? 'selected' : ''}>In Progress</option>
          <option value="Solved" ${status === 'Solved' ? 'selected' : ''}>Completed</option>
        </select>
        <button class="consultation-reply-btn" data-id="${consultation._id}">Reply</button>
      </div>
      <div class="consultation-status-badge ${getStatusBadgeClass(status)}">${status.toUpperCase()}</div>
    `;

    // Add event listeners
    const statusSelect = card.querySelector('.consultation-status-select');
    const replyBtn = card.querySelector('.consultation-reply-btn');

    statusSelect.addEventListener('change', async (e) => {
      const newStatus = e.target.value;
      const success = await updateStatus(consultation._id, newStatus);
      if (success) {
        await refreshBoard();
      }
    });

    replyBtn.addEventListener('click', () => {
      openReplyModal(consultation._id);
    });

    return card;
  }

  function renderBoard(consultations) {
    console.log('🎯 Rendering board with consultations:', consultations);
    
    // Clear pending column
    $('#pendingItems').innerHTML = '';

    // Filter only pending consultations
    const pendingConsultations = consultations.filter(consultation => {
      const status = consultation.status || 'Pending';
      return status === 'Pending';
    });

    console.log('📊 Pending consultations:', pendingConsultations);

    // Update count
    $('#pendingCount').textContent = pendingConsultations.length;

    // Render pending consultations
    const container = $('#pendingItems');
    if (pendingConsultations.length === 0) {
      container.innerHTML = '<div style="text-align: center; color: var(--admin-text-muted); padding: 40px;">No pending consultations</div>';
    } else {
      pendingConsultations.forEach(consultation => {
        container.appendChild(createConsultationCard(consultation));
      });
    }
  }

  let currentReplyId = null;

  function openReplyModal(consultationId) {
    currentReplyId = consultationId;
    $('#replyModal').classList.add('active');
    $('#replyMessage').value = '';
    $('#replyMessage').focus();
  }

  function closeReplyModal() {
    currentReplyId = null;
    $('#replyModal').classList.remove('active');
    $('#replyMessage').value = '';
  }

  async function sendReply() {
    if (!currentReplyId) return;
    
    const message = $('#replyMessage').value.trim();
    if (!message) {
      alert('Please enter a reply message');
      return;
    }

    const success = await replyToConsultation(currentReplyId, message);
    if (success) {
      closeReplyModal();
      await refreshBoard();
    } else {
      alert('Failed to send reply');
    }
  }

  async function refreshBoard() {
    const search = $('#searchInput')?.value?.trim() || '';
    const status = $('#statusFilter')?.value || '';
    const consultations = await fetchConsultations({ search, status });
    renderBoard(consultations);
  }

  // Global functions for HTML onclick handlers
  window.refreshConsultations = refreshBoard;
  window.closeReplyModal = closeReplyModal;
  window.sendReply = sendReply;

  // Initialize
  document.addEventListener('DOMContentLoaded', async () => {
    await guard();
    seedIfEmpty();
    
    // Setup event listeners
    $('#searchInput')?.addEventListener('input', refreshBoard);
    $('#statusFilter')?.addEventListener('change', refreshBoard);
    
    // Close modal on background click
    $('#replyModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'replyModal') {
        closeReplyModal();
      }
    });

    // Close modal on Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && $('#replyModal').classList.contains('active')) {
        closeReplyModal();
      }
    });

    // Load initial data
    await refreshBoard();
  });
})();
