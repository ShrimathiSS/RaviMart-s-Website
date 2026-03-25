(function(){
  const $ = (sel, ctx=document) => ctx.querySelector(sel);

  function timeoutFetch(resource, options={}){
    const { timeout = 8000 } = options;
    return Promise.race([
      fetch(resource, options),
      new Promise((_, rej) => setTimeout(() => rej(new Error('Request timed out')), timeout))
    ]);
  }

  const LS_LAST_ORDER = 'ravimart_last_order';

  function lsGet(key){ try { return JSON.parse(localStorage.getItem(key)||'{}'); } catch { return {}; } }

  function formatPrice(num){
    try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR' }).format(num); }
    catch { return `₹${num}`; }
  }

  async function loadOrder(){
    const url = new URL(window.location.href);
    const orderId = url.searchParams.get('orderId');
    if(orderId){
      try {
        const res = await timeoutFetch(`/api/orders/${encodeURIComponent(orderId)}`, { headers: { 'accept': 'application/json' }, credentials: 'include' });
        if(res.ok){
          const json = await res.json().catch(()=>null);
          return json?.data || json || null;
        }
      } catch {}
    }
    // fallback to last synthesized order
    const order = lsGet(LS_LAST_ORDER);
    return order || null;
  }

  function render(order){
    if(!order){
      $('#orderId').textContent = '—';
      $('#date').textContent = new Date().toLocaleString();
      return;
    }
    $('#orderId').textContent = order.orderId || order._id || '—';
    $('#date').textContent = order.date ? new Date(order.date).toLocaleString() : (order.createdAt ? new Date(order.createdAt).toLocaleString() : new Date().toLocaleString());

    const addr = order.shippingAddress || {};
    $('#custName').textContent = addr.name || '—';
    $('#custAddr').textContent = [addr.addr1, addr.addr2, addr.city, addr.state, addr.pincode].filter(Boolean).join(', ');
    $('#custEmail').textContent = addr.email || '—';

    const tbody = $('#itemsBody'); tbody.innerHTML = '';
    const items = order.items || [];
    items.forEach(it => {
      const tr = document.createElement('tr');
      const name = document.createElement('td'); name.textContent = it.name || it.productName || it.product?.name || 'Item';
      const qty = document.createElement('td'); qty.textContent = String(it.qty || it.quantity || 1);
      const unit = document.createElement('td'); unit.textContent = formatPrice(it.unitPrice ?? it.price ?? 0);
      const amt = document.createElement('td'); amt.textContent = formatPrice((it.unitPrice ?? it.price ?? 0) * (it.qty || it.quantity || 1));
      tr.appendChild(name); tr.appendChild(qty); tr.appendChild(unit); tr.appendChild(amt);
      tbody.appendChild(tr);
    });

    const totals = order.totals || {};
    $('#subtotal').textContent = formatPrice(totals.subtotal ?? 0);
    $('#tax').textContent = formatPrice(totals.tax ?? 0);
    $('#shipping').textContent = formatPrice(totals.shipping ?? 0);
    $('#total').textContent = formatPrice(totals.total ?? totals.grandTotal ?? 0);
  }

  function setupActions(){
    $('#printBtn')?.addEventListener('click', () => window.print());
    $('#downloadBtn')?.addEventListener('click', async (e) => {
      e.preventDefault();
      
      const downloadBtn = $('#downloadBtn');
      const originalText = downloadBtn.textContent;
      downloadBtn.textContent = 'Generating PDF...';
      downloadBtn.disabled = true;
      
      try {
        const invoiceElement = $('#invoice');
        if (!invoiceElement) {
          throw new Error('Invoice element not found');
        }

        // Use html2canvas to capture the invoice
        const canvas = await html2canvas(invoiceElement, {
          scale: 2, // Higher quality
          useCORS: true,
          allowTaint: true,
          backgroundColor: '#ffffff'
        });

        // Create PDF
        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF({
          orientation: 'portrait',
          unit: 'mm',
          format: 'a4'
        });

        // Calculate dimensions
        const imgWidth = 210; // A4 width in mm
        const pageHeight = 295; // A4 height in mm
        const imgHeight = (canvas.height * imgWidth) / canvas.width;
        let heightLeft = imgHeight;

        // Add first page
        pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, imgWidth, imgHeight);
        heightLeft -= pageHeight;

        // Add additional pages if needed
        while (heightLeft >= 0) {
          pdf.addPage();
          pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, -heightLeft, imgWidth, imgHeight);
          heightLeft -= pageHeight;
        }

        // Get order ID for filename
        const orderId = $('#orderId').textContent || 'invoice';
        const filename = `RaviMart_Invoice_${orderId.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;

        // Download the PDF
        pdf.save(filename);
        
        downloadBtn.textContent = 'Downloaded!';
        setTimeout(() => {
          downloadBtn.textContent = originalText;
        }, 2000);
        
      } catch (error) {
        console.error('PDF generation failed:', error);
        downloadBtn.textContent = 'Download Failed';
        setTimeout(() => {
          downloadBtn.textContent = originalText;
        }, 2000);
      } finally {
        downloadBtn.disabled = false;
      }
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    setupActions();
    const order = await loadOrder();
    render(order);
  });
})();
