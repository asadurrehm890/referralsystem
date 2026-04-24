# Phase 1 Implementation Checklist

## Pre-Deployment Verification

### Database
- [ ] Prisma schema updated with new models
- [ ] Migration file created: `prisma/migrations/20260424000000_add_referral_system/migration.sql`
- [ ] Run `npm run setup` to apply migrations
- [ ] Verify database has new tables: Use `npm run prisma -- studio`

### Webhook Configuration
- [ ] `shopify.app.toml` includes `orders/fulfilled` webhook
- [ ] Webhook URI is `/webhooks/orders/fulfillment`
- [ ] API version set to `2026-07`

### Files Created
- [ ] `app/routes/webhooks.orders.fulfillment.jsx` - Order fulfillment handler
- [ ] `app/routes/app.wallet.jsx` - Admin dashboard
- [ ] `prisma/migrations/20260424000000_add_referral_system/migration.sql` - Database migration

### Files Modified
- [ ] `prisma/schema.prisma` - New models added
- [ ] `app/routes/webhooks.customers.create.jsx` - Prisma imports + DB storage
- [ ] `app/routes/app.jsx` - Wallet link added to navigation
- [ ] `shopify.app.toml` - Webhook subscription added

### Code Syntax
- [ ] No errors in `webhooks.orders.fulfillment.jsx`
- [ ] No errors in `app.wallet.jsx`
- [ ] No errors in `webhooks.customers.create.jsx`
- [ ] Prisma schema valid

## Deployment Steps

1. **Clean Install**
   ```bash
   npm install
   ```

2. **Database Setup**
   ```bash
   npm run setup
   ```

3. **Verify Migrations**
   ```bash
   npm run prisma -- migrate status
   ```
   Expected: All migrations applied

4. **Deploy App**
   ```bash
   shopify app deploy
   ```

5. **Verify Webhooks in Shopify**
   - Go to Admin → Settings → Apps and integrations
   - Click your app
   - Go to Configuration
   - Check that "Orders: fulfilled" is in webhook subscriptions

## Testing Checklist

### Test 1: Customer Creation
- [ ] Create new customer in Shopify admin
- [ ] Check logs for `[customers/create]` messages
- [ ] Verify in Prisma Studio:
  - [ ] ReferralCode record created
  - [ ] Wallet record created with zero credits
  - [ ] Code follows format: BURDA-{email_prefix}{random_5_digits}

### Test 2: Order with Referral Code
- [ ] Create test order in Shopify
- [ ] Apply a BURDA-* referral code as discount
- [ ] Process the order

### Test 3: Order Fulfillment
- [ ] Mark order as fulfilled
- [ ] Check logs for `[orders/fulfillment]` messages
- [ ] Verify in Prisma Studio:
  - [ ] ReferralCredit record created
  - [ ] creditAmount = 7% of orderTotal
  - [ ] status = "approved"
  - [ ] Wallet.totalCredits increased
  - [ ] Wallet.approvedCredits increased
  - [ ] CreditTransaction created

### Test 4: Admin Dashboard
- [ ] Access app at `/app/wallet`
- [ ] Verify "Wallet" link in navigation
- [ ] Dashboard loads without errors
- [ ] Statistics display correctly
- [ ] Referral codes table shows test code
- [ ] Click "View" to expand details
- [ ] Credit details display correctly

### Test 5: Self-Referral Prevention
- [ ] Create order where P1 = P2 (same customer)
- [ ] Use their own referral code
- [ ] Fulfill order
- [ ] Verify NO ReferralCredit created
- [ ] Check logs for "Self-referral detected"

### Test 6: Duplicate Prevention
- [ ] Create same order with same referral code twice
- [ ] Fulfill both
- [ ] Verify only ONE ReferralCredit created
- [ ] Check logs for "Credit already exists"

## Troubleshooting

### If migrations don't apply:
```bash
# Reset database (development only!)
rm dev.sqlite
npm run setup
```

### If webhook doesn't trigger:
1. Check Shopify webhook delivery:
   - Admin → Settings → Apps and integrations → Your app → Webhooks
2. Enable webhook logs in your app
3. Look for `[orders/fulfillment]` in console

### If credits don't calculate:
1. Verify order has BURDA-* discount code
2. Check order fulfillment status (not just marked)
3. View Prisma Studio to see if records exist
4. Check ReferralCode exists for that code

### If wallet doesn't update:
1. Verify ReferralCredit was created
2. Check wallet record exists
3. Look for DB constraint errors
4. Verify transaction created

## Performance Checklist

- [ ] Webhook responds < 1 second
- [ ] Admin dashboard loads < 2 seconds
- [ ] Prisma queries optimized (check Studio)
- [ ] No N+1 queries in dashboard

## Security Checklist

- [ ] Self-referral check implemented
- [ ] Duplicate credit prevention works
- [ ] No exposed customer IDs in logs
- [ ] Error messages don't leak sensitive data
- [ ] Database constraints enforced

## Documentation Checklist

- [ ] PHASE1_SETUP.md created
- [ ] Comments added to complex code
- [ ] Error logging uses prefixes: `[function_name]`
- [ ] Types documented (JSDoc comments)

## Final Sign-Off

- [ ] All tests passed
- [ ] Admin dashboard working
- [ ] Credits calculating correctly
- [ ] No console errors
- [ ] Logs are clean and informative
- [ ] Ready for Phase 2

## Quick Test Command Sequence

```bash
# 1. Setup
npm run setup

# 2. Start dev server
npm run dev

# 3. In another terminal, check database
npm run prisma -- studio

# 4. Create test customer (via Shopify admin)
# 5. Create test order with referral code (via Shopify admin)
# 6. Mark order fulfilled (via Shopify admin)
# 7. Check Prisma Studio for:
#    - ReferralCode created
#    - ReferralCredit created
#    - Wallet updated
# 8. Access http://localhost:3000/app/wallet
# 9. Verify dashboard shows stats
```

## Support

If you encounter issues:
1. Check logs for `[orders/fulfillment]` or `[customers/create]`
2. Use Prisma Studio to inspect database state
3. Verify webhook subscriptions in Shopify admin
4. Check console for JavaScript errors
5. Review error messages in webhook delivery logs
