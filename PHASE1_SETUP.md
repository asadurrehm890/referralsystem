# Phase 1 Implementation Guide

## Overview
Phase 1 implements the core referral system with database models, credit calculation, and admin dashboard.

## What's Implemented

### 1. Database Schema (Prisma)
**File**: `prisma/schema.prisma`

- **ReferralCode**: Unique code per customer
- **ReferralCredit**: Individual referral earnings (7% of order value)
- **Wallet**: Aggregated credits per customer
- **CreditTransaction**: Audit trail for all credit movements
- **CashOutRequest**: Foundation for future cash-out system

### 2. Database Migration
**File**: `prisma/migrations/20260424000000_add_referral_system/migration.sql`

Creates all necessary tables with relationships and indexes.

### 3. Order Fulfillment Webhook
**File**: `app/routes/webhooks.orders.fulfillment.jsx`

**Functionality**:
- Listens for `orders/fulfilled` events
- Finds referral discount code on order (BURDA- prefix)
- Calculates 7% credit from order total
- Creates ReferralCredit record with "approved" status
- Updates Wallet totals (total + approved)
- Creates CreditTransaction audit entry
- Prevents self-referrals
- Prevents duplicate credits

**Flow**:
```
Order Fulfilled (webhook)
  ↓
Find BURDA-* discount code
  ↓
Lookup ReferralCode in DB
  ↓
Create ReferralCredit (7% of order)
  ↓
Update Wallet (add to total + approved)
  ↓
Create audit transaction
```

### 4. Admin Wallet Dashboard
**File**: `app/routes/app.wallet.jsx`

**Features**:
- Program statistics grid (total referrals, total credits, pending, approved)
- Sortable table of all active referral codes
- Click to expand and view details
- Recent referral credits for selected code
- Status badges (pending/approved/rejected)
- Currency formatting (AED)
- Error handling

### 5. Customer Webhook Enhancement
**File**: `app/routes/webhooks.customers.create.jsx` (updated)

**New Functionality**:
- Creates ReferralCode record in DB
- Creates initial Wallet record (zeros)
- Error handling for duplicates
- Maintains existing metafield and discount code creation

### 6. Configuration Updates
**File**: `shopify.app.toml`

Added webhook subscription:
```toml
[[webhooks.subscriptions]]
topics = [ "orders/fulfilled" ]
uri = "/webhooks/orders/fulfillment"
```

### 7. Navigation Update
**File**: `app/routes/app.jsx`

Added wallet link to app navigation:
```jsx
<s-link href="/app/wallet">Wallet</s-link>
```

## Setup Instructions

### Step 1: Install Dependencies
```bash
npm install
```

### Step 2: Run Database Migration
```bash
npm run setup
```

This will:
- Generate Prisma client
- Run all pending migrations (including the new referral system)

### Step 3: Deploy the App
```bash
shopify app deploy
```

### Step 4: Verify Webhooks
The `orders/fulfilled` webhook should be registered automatically. Check in Shopify Admin:
- Settings → Apps and integrations → Your app → Configuration
- Verify "Orders: fulfilled" webhook is listed

## API Interactions

### Order Fulfillment Flow (Shopify Side)
1. Customer places order with referral code (15% discount applied)
2. Order is fulfilled
3. Shopify sends `orders/fulfilled` webhook
4. Our webhook calculates 7% credit and stores in DB
5. Wallet updated with earned credits

### Data Flow (Database Side)
```
Order Fulfillment Webhook
  └─ ReferralCode (lookup by code)
      └─ Wallet (update totals)
      └─ ReferralCredit (create record)
          └─ CreditTransaction (audit entry)
```

## Key Features

✅ **Automatic Credit Calculation**
- 7% of order total (net paid)
- Approved immediately upon fulfillment

✅ **Anti-Fraud**
- Self-referral prevention
- Duplicate credit prevention

✅ **Audit Trail**
- Every transaction logged
- Full history available

✅ **Admin Dashboard**
- Real-time stats
- Detailed referral tracking
- Status visibility

## Important Notes

### Credit Calculation
- Credits calculated as 7% of total order price
- Currently uses full order price (not excluding shipping)
- Can be modified in `webhooks.orders.fulfillment.jsx` line ~90

### Status Handling
- Credits are "approved" automatically on fulfillment
- No manual approval needed in Phase 1
- Pending/rejected logic available for Phase 3

### Self-Referral Check
- Compares referrer ID with customer ID
- Prevents the same person from using their own code
- Logged for monitoring

## Testing the System

### 1. Create Test Customer
- Manual: Use Shopify admin to create customer
- Auto: Webhook fires on customer creation, creates code + wallet

### 2. Trigger Order Fulfillment
```bash
# Option 1: Manual in Shopify admin
# Mark order as fulfilled

# Option 2: Via API
# Use Shopify CLI to send test webhook
shopify app trigger webhooks orders/fulfilled
```

### 3. Verify in Database
```bash
npm run prisma -- studio
```

Check:
- ReferralCode created
- Wallet created
- ReferralCredit record exists
- CreditTransaction logged

### 4. View Admin Dashboard
- Navigate to app at `/app/wallet`
- See stats and referral codes
- Expand to view credit details

## Common Issues

### Issue: Migrations fail
**Solution**: Ensure database is not locked
```bash
rm dev.sqlite
npm run setup
```

### Issue: Webhook not triggering
**Solution**: 
1. Check webhook registration in Shopify admin
2. Verify webhook topic is `orders/fulfilled` (not `orders/fulfilled_orders`)
3. Check app server logs for errors

### Issue: Credits not appearing
**Solution**:
1. Verify order has BURDA-* discount code
2. Check order fulfillment status
3. Look at server logs: `[orders/fulfillment]` entries
4. Verify database records created

## Next Steps (Phase 2)

After Phase 1 is working:

1. **Eligibility Validation**
   - Check P2 is first-time customer
   - Check P1 has completed orders
   - Verify no pending orders for P2

2. **Refund Handling**
   - Listen for `orders/refunded` webhook
   - Reverse credits proportionally
   - Update wallet

3. **Customer Wallet View**
   - Create customer account extension
   - Show personal wallet stats
   - Add copy-to-clipboard for code

## Files Changed/Created

**New Files**:
- `prisma/migrations/20260424000000_add_referral_system/migration.sql`
- `app/routes/webhooks.orders.fulfillment.jsx`
- `app/routes/app.wallet.jsx`

**Modified Files**:
- `prisma/schema.prisma`
- `app/routes/webhooks.customers.create.jsx`
- `app/routes/app.jsx`
- `shopify.app.toml`

## Database Schema

```
ReferralCode
├── id (primary key)
├── customerId (unique)
├── code (unique) - e.g., BURDA-john23456
├── createdAt
├── updatedAt
└── relationships:
    ├── Wallet (1:1)
    └── ReferralCredit[] (1:many)

Wallet
├── id (primary key)
├── referralCodeId (foreign key, unique)
├── customerId (unique)
├── totalCredits
├── pendingCredits
├── approvedCredits
├── createdAt
├── updatedAt
└── relationships:
    ├── ReferralCode (1:1)
    ├── CreditTransaction[] (1:many, cascade delete)
    └── CashOutRequest[] (1:many, cascade delete)

ReferralCredit
├── id (primary key)
├── referrerId
├── referralCodeId (foreign key)
├── referredCustomerId
├── orderId
├── orderGraphqlId
├── orderTotal
├── creditAmount
├── status (pending/approved/rejected)
├── orderCreatedAt
├── orderFulfilledAt
├── createdAt
├── updatedAt
├── notes
└── relationships:
    ├── ReferralCode (1:many)
    └── ReferralCode via referredCustomerId (1:many)

CreditTransaction
├── id (primary key)
├── walletId (foreign key, cascade delete)
├── type (earned/approved/rejected/used/transferred/reversed)
├── amount
├── reason
└── createdAt

CashOutRequest
├── id (primary key)
├── walletId (foreign key, cascade delete)
├── amount
├── status (pending/approved/rejected/completed)
├── bankName
├── accountNumber
├── accountHolder
├── notes
├── requestedAt
├── requestedDay
├── processedAt
├── createdAt
└── updatedAt
```

## Troubleshooting

For detailed logs, check:
1. Prisma Studio: `npm run prisma -- studio`
2. App logs: Look for `[orders/fulfillment]` prefix
3. Shopify Admin: Webhooks section for delivery status
4. Database: Direct query with `npm run prisma -- db execute`
