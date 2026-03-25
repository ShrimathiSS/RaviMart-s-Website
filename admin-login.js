(function(){
  const $ = (sel, ctx=document) => ctx.querySelector(sel);

  function show(el, msg){ if(!el) return; el.textContent = msg || ''; el.style.display = msg ? 'block' : 'none'; }

  function validate({ email, password }){
    const errors = {};
    const trimmedEmail = (email||'').trim();
    const pwd = password || '';
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;
    if(!emailRe.test(trimmedEmail)) errors.email = 'Enter a valid admin email.';
    if(pwd.length === 0) errors.password = 'Enter your password.';
    return { valid: Object.keys(errors).length === 0, errors, data: { email: trimmedEmail, password: pwd } };
  }

  // Check if admin access code was verified
  function checkAdminAccess() {
    return sessionStorage.getItem('adminAccessGranted') === 'true';
  }

  // Redirect to access code page if not verified
  function requireAdminAccess() {
    if (!checkAdminAccess()) {
      window.location.replace('./admin-access.html');
      return false;
    }
    return true;
  }

  // Check if admin is already logged in and redirect to dashboard
  async function checkAdminAuth() {
    try {
      const res = await fetch('/api/admin/me', { 
        credentials: 'include', 
        headers: { 'accept': 'application/json' } 
      });
      
      if(res.ok) {
        // Admin is already logged in, redirect to dashboard
        window.location.replace('./admin.html');
        return true;
      }
    } catch (error) {
      console.error('Auth check failed:', error);
    }
    return false;
  }

  async function submitForm(e){
    e.preventDefault();
    const form = e.currentTarget;
    const email = $('#email', form)?.value;
    const password = $('#password', form)?.value;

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
      // Use a dedicated admin login endpoint
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'accept': 'application/json' },
        credentials: 'include', // expect httpOnly admin session cookie
        body: JSON.stringify(data),
      });
      
      const isJson = (res.headers.get('content-type')||'').includes('application/json');
      const payload = isJson ? await res.json().catch(()=>({})) : {};
      if(!res.ok){
        const msg = payload?.message || payload?.error || 'Invalid admin credentials.';
        show($('#formError'), msg);
        return;
      }
      
      // Success: redirect to new admin dashboard
      window.location.replace('./admin-dashboard.html');
    } catch(err){
      show($('#formError'), 'Network error. Please try again.');
    } finally {
      if(btn){ btn.disabled = false; btn.textContent = prevText || 'Login'; }
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    // FIRST: Check if admin access code was verified
    if (!requireAdminAccess()) {
      return; // Redirected to admin-access.html
    }
    
    // SECOND: Check if admin is already authenticated
    const isAuthenticated = await checkAdminAuth();
    if (!isAuthenticated) {
      // Only show login form if not authenticated
      const form = document.getElementById('adminLoginForm');
      form?.addEventListener('submit', submitForm);
    }
  });
})();
