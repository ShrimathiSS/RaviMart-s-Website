document.addEventListener('DOMContentLoaded', async () => {

  const tbody = document.getElementById('ticketsBody');

  let loggedIn = false;

  try {
    const authRes = await fetch('/api/auth/me', {
      credentials: 'include'
    });

    if (authRes.ok) {
      loggedIn = true;
    }

  } catch {}

  if (!loggedIn) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty">Please log in to view your consultation tickets.</td></tr>';
    return;
  }

  try {

    const res = await fetch('/api/consultations', {
      credentials: 'include'
    });

    if (!res.ok) {
      throw new Error(`API error ${res.status}`);
    }

    const data = await res.json();

    const tickets = data.data || [];

    if (!tickets.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="empty">No tickets yet.</td></tr>';
      return;
    }

    tbody.innerHTML = '';

    tickets.forEach(t => {

      const tr = document.createElement('tr');

      const ticketId = document.createElement('td');
      const link = document.createElement('a');

      link.href = `consultation-ticket-details.html?id=${t._id}`;
      link.textContent = t._id.slice(-8);

      ticketId.appendChild(link);

      const orderId = document.createElement('td');

      orderId.textContent =
        t.orderId?.orderNumber ||
        t.orderId?._id?.slice(-8) ||
        '-';

      const subject = document.createElement('td');
      subject.textContent = t.subject || '-';

      const status = document.createElement('td');
      status.textContent = t.status || 'Pending';

      const created = document.createElement('td');
      created.textContent = new Date(t.createdAt).toLocaleString();

      tr.appendChild(ticketId);
      tr.appendChild(orderId);
      tr.appendChild(subject);
      tr.appendChild(status);
      tr.appendChild(created);

      tbody.appendChild(tr);

    });

  } catch (err) {

    console.error(err);

    tbody.innerHTML =
      '<tr><td colspan="5" class="empty">Failed to load tickets.</td></tr>';

  }

});