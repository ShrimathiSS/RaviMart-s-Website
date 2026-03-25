document.addEventListener('DOMContentLoaded', async () => {

  const orderSelect = document.getElementById('orderSelect');
  const form = document.getElementById('consultationForm');

  // Load orders for the dropdown
  async function loadOrders(){
    try {
      const res = await fetch('/api/orders', {
        credentials: 'include',
        headers: { 'Accept': 'application/json' }
      });

      const data = await res.json();
      const orders = data.data || data;

      orderSelect.innerHTML = '<option value="">Select Order</option>';

      orders.forEach(order => {
        const option = document.createElement('option');
        option.value = order._id; // store order ID
        option.textContent =
          `#${order._id.slice(-6)} - ${new Date(order.createdAt).toLocaleDateString()} - ₹${order.totals?.total || 0}`;
        orderSelect.appendChild(option);
      });
    }
    catch(err){
      console.error("Failed loading orders", err);
    }
  }

  await loadOrders();

  // CREATE CONSULTATION
  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const orderId = orderSelect.value; // order linked to ticket
    const subject = document.getElementById('consultSubject').value;
    const message = document.getElementById('consultDesc').value;

    if(!orderId){
      alert("Please select an order for this consultation.");
      return;
    }

    try{
      const res = await fetch('/api/consultations', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          orderId,   // send order ID to backend
          subject,
          message
        })
      });

      const result = await res.json();

      if(!res.ok){
        throw new Error(result.message || "Failed to create ticket");
      }

      // SHOW TICKET ID
      alert(`Ticket Created Successfully!\n\nTicket ID: ${result.id}`);

      // REDIRECT TO ORDERS PAGE
      window.location.href = "./orders.html";

    } catch(err){
      console.error(err);
      alert(err.message || "Failed to create consultation ticket");
    }
  });

});