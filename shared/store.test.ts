import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateBaseShipping,
  calculateOrderTotals,
  discountPercent,
  evaluateCoupon,
  formatInr,
  isValidEmail,
  isValidIndianPhone,
  isValidPincode,
  matchesCategoryFilter,
  normalizeIndianPhone,
  sanitizeImageUrl,
  type Coupon,
  type Product,
} from './store';

const sampleCouponPercent: Coupon = {
  code: 'WELCOME10',
  type: 'percent',
  value: 10,
  minSubtotal: 499,
  maxDiscount: 500,
  description: '10% off up to ₹500',
  active: true,
};

const sampleCouponFlat: Coupon = {
  code: 'SAVE200',
  type: 'flat',
  value: 200,
  minSubtotal: 1499,
  description: '₹200 off orders above ₹1,499',
  active: true,
};

const sampleCouponFreeShip: Coupon = {
  code: 'FREESHIP',
  type: 'freeship',
  value: 0,
  minSubtotal: 199,
  description: 'Free standard or express delivery',
  active: true,
};

const samplePhone: Product = {
  id: 'p1',
  name: 'Aurora 5G Smartphone (128GB)',
  brand: 'Nimbus',
  price: 22999,
  was: 27999,
  rating: 4.6,
  reviews: 142,
  stock: 40,
  category: 'Electronics',
  subcategory: 'Mobiles',
  description: 'Smartphone',
  specs: [],
  artworkKey: 'smartphone',
};

const sampleSerum: Product = {
  id: 'p6',
  name: 'Vitamin C Brightening Serum',
  brand: 'GlowTheory',
  price: 749,
  was: 1199,
  rating: 4.7,
  reviews: 312,
  stock: 200,
  category: 'Beauty',
  description: 'Serum',
  specs: [],
  artworkKey: 'serum',
};

test('formatInr formats Indian currency consistently', () => {
  assert.equal(formatInr(22999), '₹22,999');
  assert.equal(formatInr(0), '₹0');
  assert.equal(formatInr(125000), '₹1,25,000');
});

test('discountPercent calculates integer discount or zero', () => {
  assert.equal(discountPercent(27999, 22999), 18);
  assert.equal(discountPercent(1000, 1000), 0);
  assert.equal(discountPercent(undefined, 999), 0);
  assert.equal(discountPercent(500, 800), 0);
});

test('normalizeIndianPhone and validation accept spaces and +91 prefix', () => {
  assert.equal(normalizeIndianPhone('98765 43210'), '9876543210');
  assert.equal(normalizeIndianPhone('+91 98765-43210'), '9876543210');
  assert.equal(isValidIndianPhone('98765 43210'), true);
  assert.equal(isValidIndianPhone('+919876543210'), true);
  assert.equal(isValidIndianPhone('12345'), false);
  assert.equal(isValidPincode('560001'), true);
  assert.equal(isValidPincode('56001'), false);
  assert.equal(isValidEmail('shopper@example.com'), true);
  assert.equal(isValidEmail('bad-email'), false);
});

test('shipping uses consistent ₹499 free standard threshold', () => {
  assert.equal(calculateBaseShipping(0, 'standard'), 0);
  assert.equal(calculateBaseShipping(498, 'standard'), 49);
  assert.equal(calculateBaseShipping(499, 'standard'), 0);
  assert.equal(calculateBaseShipping(2000, 'express'), 99);
  assert.equal(calculateBaseShipping(2000, 'sameday'), 149);
});

test('coupon evaluation enforces caps, minimums, and delivery restrictions', () => {
  assert.equal(evaluateCoupon(sampleCouponPercent, 1000, 'standard').discount, 100);
  assert.equal(evaluateCoupon(sampleCouponPercent, 20000, 'standard').discount, 500);
  assert.equal(evaluateCoupon(sampleCouponPercent, 300, 'standard').valid, false);
  assert.equal(evaluateCoupon(sampleCouponFlat, 1500, 'standard').discount, 200);
  assert.equal(evaluateCoupon(sampleCouponFreeShip, 300, 'standard').shippingWaived, true);
  assert.equal(evaluateCoupon(sampleCouponFreeShip, 300, 'express').shippingWaived, true);
  assert.equal(evaluateCoupon(sampleCouponFreeShip, 300, 'sameday').valid, false);
});

test('calculateOrderTotals combines subtotal, coupon discount, and shipping accurately', () => {
  const belowThreshold = calculateOrderTotals([{ price: 300, qty: 1 }], 'standard');
  assert.equal(belowThreshold.subtotal, 300);
  assert.equal(belowThreshold.shipping, 49);
  assert.equal(belowThreshold.total, 349);
  assert.equal(belowThreshold.freeShippingRemaining, 199);

  const withFreeShip = calculateOrderTotals([{ price: 300, qty: 1 }], 'standard', sampleCouponFreeShip);
  assert.equal(withFreeShip.shipping, 0);
  assert.equal(withFreeShip.total, 300);

  const withPercentCap = calculateOrderTotals([{ price: 22999, qty: 1 }], 'express', sampleCouponPercent);
  assert.equal(withPercentCap.discount, 500);
  assert.equal(withPercentCap.shipping, 99);
  assert.equal(withPercentCap.total, 22598);
});

test('matchesCategoryFilter fixes Mobiles and Beauty & Personal Care mismatches', () => {
  assert.equal(matchesCategoryFilter(samplePhone, 'Mobiles'), true);
  assert.equal(matchesCategoryFilter(samplePhone, 'Electronics'), true);
  assert.equal(matchesCategoryFilter(sampleSerum, 'Beauty & Personal Care'), true);
  assert.equal(matchesCategoryFilter(sampleSerum, 'Beauty'), true);
  assert.equal(matchesCategoryFilter(sampleSerum, 'Sports'), false);
});

test('sanitizeImageUrl blocks unsafe schemes', () => {
  assert.equal(sanitizeImageUrl('javascript:alert(1)'), undefined);
  assert.equal(sanitizeImageUrl('data:text/html,<script>alert(1)</script>'), undefined);
  assert.equal(sanitizeImageUrl('https://example.com/item.jpg'), 'https://example.com/item.jpg');
  assert.equal(sanitizeImageUrl('/assets/item.png'), '/assets/item.png');
});
