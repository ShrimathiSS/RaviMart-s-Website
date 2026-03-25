(function(){
  const $ = (sel, ctx=document) => ctx.querySelector(sel);

  function show(el, msg){ if(!el) return; el.textContent = msg || ''; el.style.display = msg ? 'block' : 'none'; }

  function validate({ email, password }){
    const errors = {};
    const trimmedEmail = (email||'').trim();
    const pwd = password || '';
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;
    if(!emailRe.test(trimmedEmail)) errors.email = 'Please enter a valid email address.';
    if(pwd.length === 0) errors.password = 'Please enter your password.';
    return { valid: Object.keys(errors).length === 0, errors, data: { email: trimmedEmail, password: pwd } };
  }

  // Check if user is already logged in and redirect appropriately
  async function checkUserAuth() {
    try {
      const res = await fetch('/api/auth/me', { 
        credentials: 'include', 
        headers: { 'accept': 'application/json' } 
      });
      
      if(res.ok) {
        return await res.json();
      }
    } catch (error) {
      console.error('Auth check failed:', error);
    }
    return null;
  }

  async function submitForm(e){
    e.preventDefault();
    const form = e.currentTarget;
    const email = $('#email', form)?.value;
    const password = $('#password', form)?.value;

    // Clear errors
    show($('#emailError'), '');
    show($('#passwordError'), '');
    show($('#formError'), '');

    const { valid, errors, data } = validate({ email, password });
    if(!valid){
      if(errors.email) show($('#emailError'), errors.email);
      if(errors.password) show($('#passwordError'), errors.password);
      return;
    }

    const btn = $('#submitBtn');
    const prevText = btn?.textContent;
    if(btn){ btn.disabled = true; btn.textContent = 'Signing in...'; }

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'accept': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
      });
      
      const isJson = (res.headers.get('content-type')||'').includes('application/json');
      const payload = isJson ? await res.json().catch(()=>({})) : {};
      if(!res.ok){
        const msg = payload?.message || payload?.error || 'Invalid email or password.';
        show($('#formError'), msg);
        return;
      }
      
      // Success: redirect to shop page (main shopping page)
      window.location.replace('./shop.html');
    } catch(err){
      show($('#formError'), 'Network error. Please try again.');
    } finally {
      if(btn){ btn.disabled = false; btn.textContent = prevText || 'Login'; }
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    // Check if user is already authenticated and redirect appropriately
    const me = await checkUserAuth();
    if(me) {
      // User is already logged in, redirect to appropriate dashboard
      const isAdmin = me?.role === 'admin';
      if(isAdmin) {
        window.location.replace('./admin.html');
        return;
      } else {
        // Customer is logged in, redirect to shop page
        window.location.replace('./shop.html');
        return;
      }
    }
    
    // Only show login form if not authenticated
    const form = document.getElementById('loginForm');
    if(form) {
      form.addEventListener('submit', submitForm);
    }
  });
})();
