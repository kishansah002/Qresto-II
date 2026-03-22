import React from 'react';
import '../css/billPrint.css';

const BillPrint = ({
  restaurantName,
  cafeName,
  address,
  phone,
  gst_type,
  gstType,
  gst_number,
  gstNumber,
  billNumber,
  table,
  tableNumber,
  dateTime,
  timestamp,
  items = [],
  subtotal,
  total,
  tax,
  gst,
  finalAmount,
  showActions = true
}) => {
  const resolvedGstType = String(gst_type ?? gstType ?? 'none');
  const resolvedGstNumber = gst_number ?? gstNumber ?? '';
  const resolvedDateTime = dateTime ?? timestamp ?? new Date().toLocaleString('en-IN');
  const resolvedTable = tableNumber ?? table ?? '-';
  const resolvedRestaurant = restaurantName ?? cafeName ?? 'Restaurant Name';

  const computedSubtotal = Number(
    subtotal ??
      total ??
      items.reduce((sum, item) => {
        const qty = Number(item.quantity || 0);
        const price = Number(item.price || 0);
        const lineAmount = Number(item.amount ?? qty * price);
        return sum + lineAmount;
      }, 0)
  );

  const gstPercent = resolvedGstType === '5' ? 5 : resolvedGstType === '18' ? 18 : 0;
  const computedTax = Number(tax ?? gst ?? (gstPercent > 0 ? (computedSubtotal * gstPercent) / 100 : 0));
  const computedFinal = Number(finalAmount ?? computedSubtotal + computedTax);
  const roundedFinal = Math.round(computedFinal);
  const totalQty = items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);

  const formatAmount = (value) => Number(value || 0).toFixed(2);

  return (
    <div className="bill-print-wrap">
      <div className="bill-print-container bill-container">
        <div className="receipt-separator">----------------------------------------</div>

        <header className="receipt-header">
          <h1>{resolvedRestaurant}</h1>
          {address ? <p>{address}</p> : null}
          {phone ? <p>Ph: {phone}</p> : null}
          {resolvedGstType !== 'none' && resolvedGstNumber ? <p>GSTIN: {resolvedGstNumber}</p> : null}
        </header>

        <div className="receipt-separator">----------------------------------------</div>

        <section className="receipt-meta">
          <div className="meta-row"><span>Bill No</span><span>{billNumber || '-'}</span></div>
          <div className="meta-row"><span>Table</span><span>{resolvedTable}</span></div>
          <div className="meta-row"><span>Date</span><span>{resolvedDateTime}</span></div>
        </section>

        <div className="receipt-separator">----------------------------------------</div>

        <section>
          <table className="receipt-items-table">
            <thead>
              <tr>
                <th className="col-item">Item Name</th>
                <th className="col-num">Price</th>
                <th className="col-num">Qty</th>
                <th className="col-num">Total</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => {
                const qty = Number(item.quantity || 0);
                const price = Number(item.price || 0);
                const lineTotal = Number(item.amount ?? qty * price);
                return (
                  <tr key={`${item.name || 'item'}-${index}`}>
                    <td className="col-item">{item.name || '-'}</td>
                    <td className="col-num">{formatAmount(price)}</td>
                    <td className="col-num">{qty}</td>
                    <td className="col-num">{formatAmount(lineTotal)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        <div className="receipt-separator">----------------------------------------</div>

        <section className="receipt-summary">
          <div className="meta-row"><span>Total Qty</span><span>{totalQty}</span></div>
          <div className="meta-row"><span>Subtotal</span><span>{formatAmount(computedSubtotal)}</span></div>
          {gstPercent > 0 && (
            <div className="meta-row">
              <span>GST ({gstPercent}%)</span>
              <span>{formatAmount(computedTax)}</span>
            </div>
          )}
          <div className="meta-row final-row"><span>Final Amount</span><span>{formatAmount(computedFinal)}</span></div>
          <div className="meta-row final-row"><span>Rounded Total</span><span>{roundedFinal}</span></div>
        </section>

        <div className="receipt-separator">----------------------------------------</div>

        <footer className="receipt-footer">
          <p>Thank You! Visit Again</p>
        </footer>
      </div>

      {showActions && (
        <div className="receipt-actions print-hide">
          <button type="button" onClick={() => window.print()}>Print</button>
        </div>
      )}
    </div>
  );
};

export default BillPrint;
