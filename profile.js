(function(){
  const $ = (sel, ctx=document) => ctx.querySelector(sel);

  function timeoutFetch(resource, options={}){
    const { timeout = 8000 } = options;
    return Promise.race([
      fetch(resource, options),
      new Promise((_, rej) => setTimeout(() => rej(new Error('Request timed out')), timeout))
    ]);
  }

  async function loadProfile(){
    try {
      const res = await timeoutFetch('/api/auth/profile', { headers: { 'accept': 'application/json' }, credentials: 'include' });
      if(res.status === 401){ window.location.href = './login.html'; return; }
      if(!res.ok) throw new Error('fail');
      const j = await res.json();
      $('#prof_name').value = j?.name || '';
      $('#prof_email').value = j?.email || '';
      const a = j?.address || {};
      $('#addr_name').value = a.name || '';
      $('#addr_phone').value = a.phone || '';
      $('#addr1').value = a.addr1 || '';
      $('#addr2').value = a.addr2 || '';
      $('#city').value = a.city || '';
      $('#state').value = a.state || '';
      $('#pincode').value = a.pincode || '';
    } catch {}
  }

  async function loadNotifications(){
    try {
      const res = await timeoutFetch('/api/notifications', { headers: { 'accept': 'application/json' }, credentials: 'include' });
      if(res.status === 401){ window.location.href = './login.html'; return; }
      if(!res.ok) throw new Error('fail');
      const j = await res.json();
      const items = j?.data || [];
      const notifContainer = $('#notificationsList');
      if(notifContainer){
        notifContainer.innerHTML = '';
        if(!items.length){
          notifContainer.innerHTML = '<div class="no-notifications">No notifications</div>';
          return;
        }
        items.forEach(n => {
          const div = document.createElement('div');
          div.className = `notification-item ${n.status === 'pending' ? 'unread' : 'read'}`;
          div.innerHTML = `
            <div class="notification-title">${n.title}</div>
            <div class="notification-message">${n.message}</div>
            <div class="notification-time">${new Date(n.createdAt).toLocaleDateString()}</div>
          `;
          if(n.status === 'pending'){
            div.addEventListener('click', async () => {
              try {
                await timeoutFetch(`/api/notifications/${n._id}/read`, { 
                  method: 'PATCH', 
                  credentials: 'include' 
                });
                div.classList.remove('unread');
                div.classList.add('read');
              } catch {}
            });
          }
          notifContainer.appendChild(div);
        });
      }
    } catch {}
  }

  async function saveProfile(){
    const msg = document.getElementById('profileMsg');
    if(msg) msg.textContent = '';
    const payload = {
      name: $('#prof_name')?.value?.trim() || '',
      address: {
        name: $('#addr_name')?.value?.trim() || '',
        phone: $('#addr_phone')?.value?.trim() || '',
        addr1: $('#addr1')?.value?.trim() || '',
        addr2: $('#addr2')?.value?.trim() || '',
        city: $('#city')?.value?.trim() || '',
        state: $('#state')?.value?.trim() || '',
        pincode: $('#pincode')?.value?.trim() || '',
        email: $('#prof_email')?.value?.trim() || '',
      }
    };
    try {
      const res = await timeoutFetch('/api/auth/profile', {
        method: 'PUT',
        headers: { 'content-type': 'application/json', 'accept': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload)
      });
      if(res.status === 401){ window.location.href = './login.html'; return; }
      if(!res.ok) throw new Error('fail');
      if(msg){ msg.style.color = '#166534'; msg.textContent = 'Saved!'; }
      if(window.showToast) window.showToast('success', 'Profile saved');
    } catch {
      if(msg){ msg.style.color = '#991b1b'; msg.textContent = 'Save failed. Please try again.'; }
      if(window.showToast) window.showToast('error', 'Profile save failed');
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    loadProfile();
    loadNotifications();
    document.getElementById('refreshProfile')?.addEventListener('click', loadProfile);
    document.getElementById('saveProfile')?.addEventListener('click', saveProfile);
  });
})();
