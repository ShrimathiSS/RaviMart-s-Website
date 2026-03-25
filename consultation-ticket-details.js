document.addEventListener('DOMContentLoaded', async () => {

  const container = document.getElementById('ticketDetails');
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');

  if (!container) return;

  // ---------- Check if user is logged in ----------
  let loggedIn = false;
  try {
    const authRes = await fetch('/api/auth/me', { credentials: 'include' });
    if (authRes.ok) loggedIn = true;
  } catch (err) {
    console.error(err);
  }

  if (!loggedIn) {
    container.innerHTML = `<p class="error">Please log in to view ticket details.</p>`;
    return;
  }

  if (!id) {
    container.innerHTML = `<p class="error">Ticket ID not provided.</p>`;
    return;
  }

  // ---------- Fetch ticket ----------
  try {
    const res = await fetch(`/api/consultations/${id}`, { credentials: 'include' });
    if (!res.ok) throw new Error(`API returned ${res.status}`);
    const result = await res.json();
    const t = result.data || result;

    if (!t) {
      container.innerHTML = `<p class="error">Ticket not found.</p>`;
      return;
    }

    // ---------- Safe values ----------
    
    const ticketId = t._id || "-";
    const order = t.orderId || {};
    console.log(order)
    const orderNumber = order.orderNumber || order._id || "-";
    const orderDate = order.createdAt ? new Date(order.createdAt).toLocaleString() : "-";
    const orderTotal = order?.totals?.total
    ? `$${order.totals.total.toFixed(2)}`
    : "-";

    const subject = t.subject || "-";
    const message = t.message || "-";
    const status = t.status || "Pending";
    const adminReply = t.adminReply || "-";

    const createdAt = t.createdAt ? new Date(t.createdAt).toLocaleString() : "-";
    const updatedAt = t.updatedAt ? new Date(t.updatedAt).toLocaleString() : "-";
    const statusClass = status.toLowerCase().replace(/\s+/g, "-");

    // ---------- Render UI ----------
    container.innerHTML = `
      <div class="ticket-card">
        <h2>Support Ticket</h2>

        <div class="ticket-row">
          <span>Ticket ID</span>
          <strong>${ticketId}</strong>
        </div>

        <div class="ticket-row">
          <span>Order Number</span>
          <strong>${orderNumber}</strong>
        </div>

        <div class="ticket-row">
          <span>Order Date</span>
          <strong>${orderDate}</strong>
        </div>

        <div class="ticket-row">
  <span>Order Total</span>
  <strong>${orderTotal}</strong>
</div>

        <div class="ticket-row">
          <span>Subject</span>
          <strong>${subject}</strong>
        </div>

        <div class="ticket-row">
          <span>Message</span>
          <p>${message}</p>
        </div>

        <div class="ticket-row">
          <span>Status</span>
          <span class="badge badge--${statusClass}">${status}</span>
        </div>

        <div class="ticket-row">
          <span>Created At</span>
          <strong>${createdAt}</strong>
        </div>

        <div class="ticket-row">
          <span>Updated At</span>
          <strong>${updatedAt}</strong>
        </div>

        ${adminReply !== "-" ? `
          <div class="ticket-row">
            <span>Admin Reply</span>
            <p>${adminReply}</p>
          </div>
        ` : ''}
      </div>
    `;

  } catch (err) {
    console.error(err);
    container.innerHTML = `<p class="error">Failed to load ticket details: ${err.message}</p>`;
  }

});