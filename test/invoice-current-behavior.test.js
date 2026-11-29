'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var pricing = require('../lib/pricing');
var invoice = require('../lib/invoice');
var reports = require('../lib/reports');

function makeOrder(items, coupon) {
  var billed = pricing.computeTotals(items, coupon);
  return {
    id: 1001,
    date: '29/11/2026',
    customer: 'In-memory test customer',
    paymentMode: 'cash',
    status: 'completed',
    items: items,
    coupon: coupon || '',
    subtotal: billed.subtotal,
    discount: billed.discount,
    tax: billed.tax,
    total: billed.total
  };
}

test('current behavior: invoice uses the same HSN GST and totals as the billed order', function () {
  var items = [{ id: 1, sku: 'TEST-001', name: 'Test rice', hsn: '1006', price: 100, qty: 1 }];
  var order = makeOrder(items, '');
  var invoiceFigures = invoice.computeInvoiceFigures(order);
  var invoiceHtml = invoice.render(order);
  var reconciliation = reports.getGstReconciliation({ orders: [order] });

  assert.equal(order.tax, 5);
  assert.equal(order.total, 105);
  assert.equal(invoiceFigures.rows[0].gstPercent, 5);
  assert.equal(invoiceFigures.rows[0].lineTax, 5);
  assert.equal(invoiceFigures.tax, order.tax);
  assert.equal(invoiceFigures.cgst, 2.5);
  assert.equal(invoiceFigures.sgst, 2.5);
  assert.equal(invoiceFigures.total, order.total);
  assert.match(invoiceHtml, />5%<\/td>/);
  assert.match(invoiceHtml, /₹5\.00/);
  assert.match(invoiceHtml, /₹105\.00/);
  assert.doesNotMatch(invoiceHtml, /Accountant Reconciliation Notice/);
  assert.equal(reconciliation.rows[0].matched, true);
  assert.equal(reconciliation.rows[0].delta, 0);
});

test('current behavior: invoice applies the same capped coupon and post-discount GST as the billed order', function () {
  var items = [{ id: 2, sku: 'TEST-002', name: 'Test rice bulk', hsn: '1006', price: 4000, qty: 1 }];
  var order = makeOrder(items, 'WHOLESALE15');
  var invoiceFigures = invoice.computeInvoiceFigures(order);
  var invoiceHtml = invoice.render(order);
  var reconciliation = reports.getGstReconciliation({ orders: [order] });

  assert.equal(order.discount, 400);
  assert.equal(order.tax, 180);
  assert.equal(order.total, 3780);
  assert.equal(invoiceFigures.rows[0].gstPercent, 5);
  assert.equal(invoiceFigures.rows[0].lineTax, 180);
  assert.equal(invoiceFigures.tax, order.tax);
  assert.equal(invoiceFigures.discount, order.discount);
  assert.equal(invoiceFigures.total, order.total);
  assert.match(invoiceHtml, />5%<\/td>/);
  assert.match(invoiceHtml, /₹180\.00/);
  assert.match(invoiceHtml, /₹3780\.00/);
  assert.doesNotMatch(invoiceHtml, /Accountant Reconciliation Notice/);
  assert.equal(reconciliation.rows[0].delta, 0);
  assert.equal(reconciliation.rows[0].matched, true);
});
