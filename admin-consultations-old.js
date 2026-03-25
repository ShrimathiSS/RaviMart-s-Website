(function(){
  const $ = (sel, ctx=document) => ctx.querySelector(sel);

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
      { _id:'C-1001', user:{ name:'Ravi Kumar' }, product:{ name:'LED Bulb 12W' }, subject:'Bulb heating up', message:'The bulb becomes hot after 10 minutes.', status:'Pending', createdAt:new Date(now-86400000).toISOString(), notes:[{ text:'Acknowledged, checking specs.', at:new Date(now-86300000).toISOString(), by:'admin' }] },
      { _id:'C-1002', user:{ name:'Sita Devi' }, product:{ name:'Hammer 16oz' }, subject:'Handle loose', message:'The handle feels loose while using.', status:'Under Review', createdAt:new Date(now-5400000).toISOString(), notes:[{ text:'Requested a video.', at:new Date(now-5300000).toISOString(), by:'admin' }] },
      { _id:'C-1003', user:{ name:'Amit Shah' }, product:{ name:'Extension Board' }, subject:'Sparks observed', message:'Saw a spark when switching on.', status:'Solved', createdAt:new Date(now-3600000).toISOString(), notes:[{ text:'Suggested replacement under warranty.', at:new Date(now-3500000).toISOString(), by:'admin' }] },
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
      return Array.isArray(items) ? items : [];
    } catch {
      seedIfEmpty();
      let items = lsGet();
      if(search){
        const ql = search.toLowerCase();
        items = items.filter(c => (c.subject||'').toLowerCase().includes(ql) || (c.user?.name||'').toLowerCase().includes(ql));
      }
      if(status){ items = items.filter(c => (c.status||'').toLowerCase() === status.toLowerCase()); }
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
      try { await timeoutFetch(`/api/admin/consultations/${encodeURIComponent(id)}/notify`, { method: 'POST', credentials: 'include' }); } catch {}
      return true;
    } catch {
      const items = lsGet();
      const idx = items.findIndex(c => c._id === id);
      if(idx>=0){ items[idx].status = status; lsSet(items); }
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
      try { await timeoutFetch(`/api/admin/consultations/${encodeURIComponent(id)}/notify`, { method: 'POST', credentials: 'include' }); } catch {}
      return true;
    } catch {
      const items = lsGet();
      const idx = items.findIndex(c => c._id === id);
      if(idx>=0){
        const note = { text: message, at: new Date().toISOString(), by:'admin' };
        items[idx].notes = items[idx].notes || [];
        items[idx].notes.push(note);
        lsSet(items);
      }
      return true;
    }
  }

  function noteView(note){
    const div = document.createElement('div');
    div.className = 'note';
    const meta = document.createElement('div'); meta.className='meta'; meta.textContent = `${note.by||'admin'} · ${note.at ? new Date(note.at).toLocaleString() : ''}`;
    const text = document.createElement('div'); text.textContent = note.text || '';
    div.appendChild(meta); div.appendChild(text);
    return div;
  }

  function renderList(items){
    const list = $('#list');
    list.innerHTML = '';
    if(!items || !items.length){
      const div = document.createElement('div'); div.className = 'empty'; div.textContent = 'No consultations found.'; list.appendChild(div); return;
    }
    items.forEach(c => {
      const item = document.createElement('div'); item.className='item';
      const row = document.createElement('div'); row.className='row';

      const left = document.createElement('div');
      const title = document.createElement('p'); title.className='title'; title.textContent = c.subject || 'Consultation';
      const meta = document.createElement('div'); meta.className='meta'; meta.textContent = `${c.user?.name || 'Customer'} · ${c.product?.name || c.productName || ''}`.trim();
      const msg = document.createElement('div'); msg.textContent = c.message || '—';
      left.appendChild(title); left.appendChild(meta); left.appendChild(msg);

      const right = document.createElement('div'); right.className='actions';
      const statusSel = document.createElement('select'); statusSel.className='select';
      ['Pending','Under Review','Solved'].forEach(s => { const op = document.createElement('option'); op.value=s; op.textContent=s; if((c.status||'')===s) op.selected=true; statusSel.appendChild(op); });
      const upd = document.createElement('button'); upd.className='btn'; upd.textContent='Update Status';
      upd.addEventListener('click', async () => { upd.disabled=true; upd.textContent='Updating...'; await updateStatus(c._id, statusSel.value); await refresh(); upd.disabled=false; upd.textContent='Update Status'; });
      right.appendChild(statusSel); right.appendChild(upd);

      row.appendChild(left); row.appendChild(right);
      item.appendChild(row);

      const notes = document.createElement('div'); notes.className='notes';
      const notesTitle = document.createElement('div'); notesTitle.className='meta'; notesTitle.textContent='Conversation'; notes.appendChild(notesTitle);
      (c.notes||[]).forEach(n => notes.appendChild(noteView(n)));

      const reply = document.createElement('div'); reply.className='reply';
      const input = document.createElement('input'); input.className='input'; input.type='text'; input.placeholder='Type a reply to the customer';
      const send = document.createElement('button'); send.className='btn'; send.textContent='Send Reply';
      send.addEventListener('click', async () => { const text = (input.value||'').trim(); if(!text) return; send.disabled=true; send.textContent='Sending...'; await replyToConsultation(c._id, text); input.value=''; await refresh(); send.disabled=false; send.textContent='Send Reply'; });
      reply.appendChild(input); reply.appendChild(send);

      item.appendChild(notes);
      item.appendChild(reply);

      list.appendChild(item);
    });
  }

  async function refresh(){
    const search = $('#search')?.value?.trim() || '';
    const status = $('#statusFilter')?.value || '';
    const items = await fetchConsultations({ search, status });
    renderList(items);
  }

  async function logout(){
    try { await timeoutFetch('/api/admin/logout', { method: 'POST', credentials: 'include' }); } catch {}
    window.location.href = './admin-login.html';
  }

  document.addEventListener('DOMContentLoaded', async () => {
    await guard();
    seedIfEmpty();
    $('#applyFilters')?.addEventListener('click', refresh);
    $('#refresh')?.addEventListener('click', refresh);
    $('#logoutBtn')?.addEventListener('click', logout);
    await refresh();
  });
})();
