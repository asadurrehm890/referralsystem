# Phase 1 Quick Start

## Get Started in 3 Steps

### Step 1: Install & Setup Database
```bash
npm install
npm run setup
```

This will:
- Install all dependencies
- Generate Prisma client
- Run all database migrations (including the new referral system)

### Step 2: Deploy to Shopify
```bash
shopify app deploy
```

This will:
- Deploy your app to Shopify
- Register all webhooks automatically
- Activate the orders/fulfilled webhook

### Step 3: Verify Installation
```bash
# Start dev server
npm run dev

# In another terminal, verify database
npm run prisma -- studio

# Check that these tables exist:
# - ReferralCode
# - ReferralCredit
# - Wallet
# - CreditTransaction
# - CashOutRequest
```

## Access Admin Dashboard

Once deployed:
1. Go to your Shopify admin
2. Open your app
3. Click "Wallet" in the navigation
4. See referral program stats

## Testing Flow

### 1. Create Test Customer
- Shopify Admin → Customers → Add Customer
- Wait for webhook to process
- Open Prisma Studio: `npm run prisma -- studio`
- Verify ReferralCode and Wallet created

### 2. Create Test Order
- Shopify Admin → Orders → Create Order
- Add a product
- Apply a BURDA-* discount code (from step 1)
- Mark as paid

### 3. Fulfill Order
- Open order details
- Click "Fulfill Order"
- Mark items as fulfilled
- Webhook processes automatically

### 4. Verify Credits
- Open Prisma Studio: `npm run prisma -- studio`
- Check ReferralCredit table
- Verify creditAmount = 7% of orderTotal
- Check Wallet updated with new total

### 5. View Dashboard
- Open app at `/app/wallet`
- See program statistics
- See your test referral code
- Click "View" to expand details

## Troubleshooting

### Database errors?
```bash
# Reset (development only!)
rm dev.sqlite
npm run setup
```

### Webhooks not working?
1. Check Shopify admin → Settings → Apps and integrations → Your app
2. Go to Configuration
3. Look for "Orders: fulfilled" webhook
4. Verify it shows recent successful deliveries

### Credits not calculating?
1. Verify order has BURDA-* discount code
2. Check order is actually fulfilled (not just marked)
3. Look for `[orders/fulfillment]` logs in console
4. Use Prisma Studio to inspect database

## Key Commands

```bash
# Start development
npm run dev

# Run database migrations
npm run setup

# Open database GUI
npm run prisma -- studio

# Deploy to Shopify
shopify app deploy

# View Prisma schema
npm run prisma -- db execute

# Check for errors
npm run lint

# Generate type definitions
npm run typecheck
```

## What Happens Automatically

✅ When new customer created:
- Referral code generated
- Stored as metafield on customer
- Discount code created (15% off)
- ReferralCode record created in DB
- Wallet record created (zeros)

✅ When order fulfilled:
- Webhook triggered
- 7% credit calculated
- ReferralCredit record created
- Wallet updated
- Audit transaction logged

✅ When visiting wallet dashboard:
- All referral codes fetched
- Statistics calculated
- Table populated
- Details expandable

## Success Indicators

You'll know Phase 1 is working when:

1. ✅ No errors in console
2. ✅ Customers get referral codes
3. ✅ Orders accept BURDA-* codes
4. ✅ Credits appear after fulfillment
5. ✅ Dashboard shows correct stats
6. ✅ Prisma Studio shows data

## Important Notes

- **Credits Calculation**: 7% of full order total
- **Status**: Approved immediately (no manual approval in Phase 1)
- **Self-Referral**: Prevented automatically
- **Duplicates**: Prevented automatically
- **Audit Trail**: Every transaction logged

## File Locations

```
Database:
  prisma/schema.prisma - Data models
  prisma/migrations/20260424000000_add_referral_system/ - Migration

Webhooks:
  app/routes/webhooks.customers.create.jsx - New customer handler
  app/routes/webhooks.orders.fulfillment.jsx - Fulfillment handler

Admin:
  app/routes/app.wallet.jsx - Dashboard
  app/routes/app.jsx - Navigation

Configuration:
  shopify.app.toml - Webhook settings

Documentation:
  PHASE1_SETUP.md - Complete setup guide
  PHASE1_CHECKLIST.md - Verification checklist
  PHASE1_SUMMARY.md - Implementation details
  QUICK_START.md - This file
```

## Need Help?

1. Check logs for `[orders/fulfillment]` or `[customers/create]`
2. Use Prisma Studio to inspect database state
3. Review PHASE1_SETUP.md for detailed information
4. Check PHASE1_CHECKLIST.md for verification steps

## What's Next?

After Phase 1 is working:
- Phase 2: Add eligibility validation and refund handling
- Phase 3: Add cash-out system and admin approvals
- Phase 4: Add advanced features and fraud detection

---

**Ready?** Start with: `npm install && npm run setup`
