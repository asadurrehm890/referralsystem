-- CreateTable ReferralCode
CREATE TABLE "ReferralCode" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "customerId" TEXT NOT NULL UNIQUE,
    "code" TEXT NOT NULL UNIQUE,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable ReferralCredit
CREATE TABLE "ReferralCredit" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "referrerId" TEXT NOT NULL,
    "referralCodeId" TEXT NOT NULL,
    "referredCustomerId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "orderGraphqlId" TEXT NOT NULL,
    "orderTotal" REAL NOT NULL,
    "creditAmount" REAL NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "orderCreatedAt" DATETIME NOT NULL,
    "orderFulfilledAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "notes" TEXT,
    CONSTRAINT "ReferralCredit_referralCodeId_fkey" FOREIGN KEY ("referralCodeId") REFERENCES "ReferralCode" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ReferralCredit_referredCustomerId_fkey" FOREIGN KEY ("referredCustomerId") REFERENCES "ReferralCode" ("customerId") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable Wallet
CREATE TABLE "Wallet" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "referralCodeId" TEXT NOT NULL UNIQUE,
    "customerId" TEXT NOT NULL UNIQUE,
    "totalCredits" REAL NOT NULL DEFAULT 0,
    "pendingCredits" REAL NOT NULL DEFAULT 0,
    "approvedCredits" REAL NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Wallet_referralCodeId_fkey" FOREIGN KEY ("referralCodeId") REFERENCES "ReferralCode" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable CreditTransaction
CREATE TABLE "CreditTransaction" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "walletId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "amount" REAL NOT NULL,
    "reason" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CreditTransaction_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "Wallet" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable CashOutRequest
CREATE TABLE "CashOutRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "walletId" TEXT NOT NULL,
    "amount" REAL NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "bankName" TEXT,
    "accountNumber" TEXT,
    "accountHolder" TEXT,
    "notes" TEXT,
    "requestedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "requestedDay" TEXT,
    "processedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CashOutRequest_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "Wallet" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "ReferralCode_customerId_key" ON "ReferralCode"("customerId");
CREATE UNIQUE INDEX "ReferralCode_code_key" ON "ReferralCode"("code");
CREATE UNIQUE INDEX "Wallet_referralCodeId_key" ON "Wallet"("referralCodeId");
CREATE UNIQUE INDEX "Wallet_customerId_key" ON "Wallet"("customerId");
