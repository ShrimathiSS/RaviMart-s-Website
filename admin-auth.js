// Admin Authentication Guard
(function() {
  'use strict';

  // Check if user is authenticated as admin
  async function isAuthenticated() {
    try {
      const response = await fetch('/api/admin/me', {
        headers: { 'accept': 'application/json' },
        credentials: 'include'
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  // Redirect to login if not authenticated
  async function requireAuth() {
    const authenticated = await isAuthenticated();
    if (!authenticated) {
      localStorage.removeItem('adminToken');
      localStorage.removeItem('adminEmail');
      localStorage.removeItem('adminName');
      window.location.href = './admin-login.html';
      return false;
    }
    return true;
  }

  // Logout function
  async function logout() {
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        credentials: 'include'
      });
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      localStorage.removeItem('adminToken');
      localStorage.removeItem('adminEmail');
      localStorage.removeItem('adminName');
      window.location.href = './admin-login.html';
    }
  }

  // Get admin info
  function getAdminInfo() {
    return {
      email: localStorage.getItem('adminEmail'),
      name: localStorage.getItem('adminName'),
      token: localStorage.getItem('adminToken')
    };
  }

  // Export functions to global scope
  window.AdminAuth = {
    requireAuth,
    logout,
    getAdminInfo,
    isAuthenticated
  };

  // Auto-check authentication on script load
  if (window.location.pathname.includes('admin-') && !window.location.pathname.includes('admin-login')) {
    requireAuth();
  }
})();
