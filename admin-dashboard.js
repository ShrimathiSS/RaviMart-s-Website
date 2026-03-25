(() => {
'use strict';

/* ---------------- DOM Helpers ---------------- */

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

/* ---------------- Utility Functions ---------------- */

function timeoutFetch(resource, options = {}) {
  const { timeout = 8000 } = options;

  return Promise.race([
    fetch(resource, options),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Request timeout")), timeout)
    )
  ]);
}

function formatPrice(price) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0
  }).format(price);
}

/* ---------------- Chart Colors ---------------- */

const chartColors = {
  primary: "#10b981",
  secondary: "#34d399",
  accent: "#8b5cf6",
  warning: "#f59e0b",
  error: "#ef4444",
  info: "#3b82f6"
};

/* ---------------- Charts ---------------- */

function initializeSalesChart() {
  const ctx = $("#salesChart");
  if (!ctx) return;

  new Chart(ctx, {
    type: "bar",
    data: {
      labels: ["Jan","Feb","Mar","Apr","May","Jun"],
      datasets: [{
        label: "Sales",
        data: [12000,19000,15000,25000,22000,30000],
        backgroundColor: chartColors.primary
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio:false
    }
  });
}

function initializeOrdersChart() {
  const ctx = $("#ordersChart");
  if (!ctx) return;

  new Chart(ctx, {
    type: "doughnut",
    data:{
      labels:["Pending","Processing","Completed","Cancelled"],
      datasets:[{
        data:[12,19,35,8],
        backgroundColor:[
          chartColors.warning,
          chartColors.info,
          chartColors.primary,
          chartColors.error
        ]
      }]
    },
    options:{ responsive:true }
  });
}

function initializeCategoryChart(){
  const ctx = $("#categoryChart");
  if(!ctx) return;

  new Chart(ctx,{
    type:"pie",
    data:{
      labels:["Electricals","Hardware","Tools","Accessories"],
      datasets:[{
        data:[30,25,20,25],
        backgroundColor:[
          chartColors.primary,
          chartColors.secondary,
          chartColors.accent,
          chartColors.warning
        ]
      }]
    }
  });
}

function initializeRevenueChart(){
  const ctx = $("#revenueChart");
  if(!ctx) return;

  new Chart(ctx,{
    type:"line",
    data:{
      labels:["Jan","Feb","Mar","Apr","May","Jun"],
      datasets:[{
        label:"Revenue",
        data:[45000,52000,48000,61000,58000,72000],
        borderColor: chartColors.primary,
        backgroundColor:"rgba(16,185,129,0.1)",
        fill:true,
        tension:0.4
      }]
    }
  });
}

/* ---------------- Authentication Guard ---------------- */

async function guard(){
  try{

    const res = await timeoutFetch("/api/admin/me",{
      headers:{accept:"application/json"},
      credentials:"include"
    });

    if(res.status===401 || res.status===403){
      window.location.href="./admin-login.html";
      return false;
    }

    return true;

  }catch(e){

    window.location.href="./admin-login.html";
    return false;

  }
}

/* ---------------- Load Dashboard Data ---------------- */
async function loadDashboardData(search = "", status = "") {

  try {

    if (!(await guard())) return;

    console.log("Loading dashboard data...");

    /* ---------------- Stats ---------------- */

    const statsRes = await timeoutFetch("/api/admin/stats", {
      headers: { accept: "application/json" },
      credentials: "include"
    });

    const stats = statsRes.ok
      ? await statsRes.json()
      : { data: { totalProducts: 0, totalOrders: 0, totalConsultations: 0, activeUsers: 0, totalSales: 0 } };


    /* ---------------- Products ---------------- */

    const productsRes = await timeoutFetch("/api/products", {
      headers: { accept: "application/json" },
      credentials: "include"
    });

    const products = productsRes.ok
      ? await productsRes.json()
      : { data: [] };


    /* ---------------- Notifications ---------------- */

    const notifRes = await timeoutFetch("/api/notifications/count", {
      headers: { accept: "application/json" },
      credentials: "include"
    });

    const notifData = notifRes.ok
      ? await notifRes.json()
      : { data: { count: 0 } };


    /* ---------------- Orders ---------------- */

    let orders = [];

    try {

      const q = new URLSearchParams();

      if (search) q.set("q", search);
      if (status) q.set("status", status);
      q.set("limit", "200");

      const res = await timeoutFetch(`/api/admin/orders?${q.toString()}`, {
        headers: { accept: "application/json" },
        credentials: "include"
      });

      if (!res.ok) throw new Error("Order API failed");

      const json = await res.json();

      const items = json?.data || json || [];

      orders = Array.isArray(items) ? items : [];

    } catch (err) {

      console.warn("Orders API failed, using local fallback");

      seedIfEmpty();

      let items = lsGet();

      if (search) {
        const ql = search.toLowerCase();

        items = items.filter(o =>
          String(o._id || "").toLowerCase().includes(ql) ||
          (o.user?.name || "").toLowerCase().includes(ql)
        );
      }

      if (status) {
        items = items.filter(o =>
          (o.orderStatus || "").toLowerCase() === status.toLowerCase()
        );
      }

      orders = items;

    }


    /* ---------------- Dashboard Stats UI ---------------- */

    const totalProductsEl = document.querySelector("#totalProducts");
    if (totalProductsEl) totalProductsEl.textContent = products.data.length;

    const totalOrdersEl = document.querySelector("#totalOrders");
    if (totalOrdersEl) totalOrdersEl.textContent = orders.length;

    const totalConsultationsEl = document.querySelector("#consultations");
    if (totalConsultationsEl) totalConsultationsEl.textContent = stats.data?.totalConsultations || 0;

    const totalRevenueEl = document.querySelector("#totalRevenue");
    if (totalRevenueEl) totalRevenueEl.textContent = formatPrice(stats.data?.totalSales || 0);

    // Growth rate: compare orders this week vs last week
    const growthRateEl = document.querySelector("#growthRate");
    if (growthRateEl) {
      const now = Date.now();
      const oneWeekMs = 7 * 24 * 60 * 60 * 1000;
      const currentWeekStart = now - oneWeekMs;
      const previousWeekStart = now - 2 * oneWeekMs;

      const ordersThisWeek = orders.filter(o => {
        const t = o.createdAt ? new Date(o.createdAt).getTime() : 0;
        return t >= currentWeekStart && t <= now;
      }).length;

      const ordersLastWeek = orders.filter(o => {
        const t = o.createdAt ? new Date(o.createdAt).getTime() : 0;
        return t >= previousWeekStart && t < currentWeekStart;
      }).length;

      const growth = ordersLastWeek === 0
        ? (ordersThisWeek > 0 ? 100 : 0)
        : Math.round(((ordersThisWeek - ordersLastWeek) / ordersLastWeek) * 100);

      const prefix = growth > 0 ? '+' : '';
      growthRateEl.textContent = `${prefix}${growth}%`;
    }


    /* ---------------- Notification Badge ---------------- */

    const notifBadge = document.querySelector("#notificationBadge");

    if (notifBadge) {
      const count = notifData.data?.count || 0;

      notifBadge.textContent = count;
      notifBadge.style.display = count > 0 ? "flex" : "none";
    }


    /* ---------------- Recent Orders Table ---------------- */

    const tbody = document.querySelector("#recentOrdersTable");

    if (!tbody) return;

    const recentOrders = orders.slice(0, 5);

    if (recentOrders.length === 0) {

      tbody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align:center;padding:20px;">
            No recent orders
          </td>
        </tr>
      `;

      return;
    }

    tbody.innerHTML = recentOrders.map(order => `

      <tr>
        <td>
          <a href="./invoice.html?orderId=${order._id}" style="color:var(--admin-primary);text-decoration:none;">
            ${order._id?.slice(-8) || "N/A"}
          </a>
        </td>
        <td>${order.shippingAddress?.name || "Guest"}</td>
        <td>${formatPrice(order.totals?.total || 0)}</td>
        <td>
          <span class="status-badge status-${(order.orderStatus || "pending").toLowerCase()}">
            ${order.orderStatus || "Pending"}
          </span>
        </td>
        <td>${order.createdAt ? new Date(order.createdAt).toLocaleString() : "-"}</td>
      </tr>

    `).join("");

  } catch (error) {

    console.error("Dashboard load failed:", error);

  }
}

/* ---------------- Logout ---------------- */

async function adminLogout(){

  if(!confirm("Are you sure you want to logout?")) return;

  try{

    await timeoutFetch("/api/admin/logout",{
      method:"POST",
      credentials:"include"
    });

  }catch(err){
    console.error("Logout failed:",err);
  }

  localStorage.clear();
  sessionStorage.clear();

  window.location.href="./admin-login.html";
}

/* ---------------- Mobile Menu ---------------- */

function toggleMobileMenu(){
  $("#adminSidebar")?.classList.toggle("open");
}

/* ---------------- Auto Order Refresh ---------------- */

async function refreshOrders(){

  try{

    let res = await timeoutFetch("/api/admin/orders",{
      headers:{accept:"application/json"},
      credentials:"include"
    });

    if(!res.ok) return;

    const data = await res.json();

    const recentOrders=(data?.data || []).slice(0,5);

    const tbody=$("#recentOrdersTable");

    if(!tbody) return;

    tbody.innerHTML=recentOrders.map(order=>`

    <tr>
    <td>${order._id?.slice(-8)}</td>
    <td>${order.shippingAddress?.name || "Guest"}</td>
    <td>${formatPrice(order.totals?.total || 0)}</td>
    <td>${order.orderStatus || "Pending"}</td>
    <td>${new Date(order.createdAt).toLocaleDateString()}</td>
    </tr>

    `).join("");

  }catch(err){
    console.error("Failed to refresh orders:",err);
  }

}

/* ---------------- Page Init ---------------- */

document.addEventListener("DOMContentLoaded",async ()=>{

  console.log("Admin dashboard loaded");

  initializeSalesChart();
  initializeOrdersChart();
  initializeCategoryChart();
  initializeRevenueChart();

  await loadDashboardData();

  $("#refreshAll")?.addEventListener("click",loadDashboardData);
  $("#logoutBtn")?.addEventListener("click",adminLogout);
  $("#mobileMenuToggle")?.addEventListener("click",toggleMobileMenu);

  const year=$("#year");
  if(year) year.textContent=new Date().getFullYear();

  setInterval(refreshOrders,30000);

});

/* ---------------- Global Exposure ---------------- */

window.loadDashboardData = loadDashboardData;
window.adminLogout = adminLogout;

})();