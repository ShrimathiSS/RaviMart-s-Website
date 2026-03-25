(function(){
  const $ = (sel, ctx=document) => ctx.querySelector(sel);

  function show(el, msg){ if(!el) return; el.textContent = msg || ''; el.style.display = msg ? 'block' : 'none'; }

  function validate({ name, email, password }){
    const errors = {};
    const trimmedName = (name||'').trim();
    const trimmedEmail = (email||'').trim();
    const pwd = password || '';

    if(trimmedName.length < 2) errors.name = 'Please enter your full name.';
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;
    if(!emailRe.test(trimmedEmail)) errors.email = 'Please enter a valid email address.';
    if(pwd.length < 8) errors.password = 'Password must be at least 8 characters.';

    return { valid: Object.keys(errors).length === 0, errors, data: { name: trimmedName, email: trimmedEmail, password: pwd } };
  }

  async function submitForm(e){
    e.preventDefault();
    const form = e.currentTarget;
    const name = $('#name', form)?.value;
    const email = $('#email', form)?.value;
    const password = $('#password', form)?.value;

    // Clear field errors
    show($('#nameError'), '');
    show($('#emailError'), '');
    show($('#passwordError'), '');
    show($('#formError'), '');
    show($('#formSuccess'), '');

    const { valid, errors, data } = validate({ name, email, password });
    if(!valid){
      if(errors.name) show($('#nameError'), errors.name);
      if(errors.email) show($('#emailError'), errors.email);
      if(errors.password) show($('#passwordError'), errors.password);
      return;
    }

    const btn = $('#submitBtn');
    const prevText = btn?.textContent;
    if(btn){ btn.disabled = true; btn.textContent = 'Creating...'; }

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'accept': 'application/json' },
        body: JSON.stringify(data),
      });

      const isJson = (res.headers.get('content-type')||'').includes('application/json');
      const payload = isJson ? await res.json().catch(()=>({})) : {};

      if(!res.ok){
        const msg = payload?.message || payload?.error || 'Registration failed. Please try again.';
        show($('#formError'), msg);
        return;
      }

      show($('#formSuccess'), 'Account created successfully! Redirecting to login...');
      setTimeout(() => {
        window.location.href = './login.html';
      }, 1200);
    } catch(err){
      show($('#formError'), 'Network error. Please check your connection and try again.');
    } finally {
      if(btn){ btn.disabled = false; btn.textContent = prevText || 'Create account'; }
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('registerForm');
    form?.addEventListener('submit', submitForm);
  });
})();
