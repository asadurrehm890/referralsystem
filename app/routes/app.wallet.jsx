// app/routes/app.wallet.jsx
import { json } from "react-router";
import { useFetcher, useLoaderData } from "react-router";
import { useState, useEffect } from "react";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";

export const loader = async ({ request }) => {
  await authenticate.admin(request);

  try {
    // Get all referral codes and their earnings
    const referralCodes = await prisma.referralCode.findMany({
      include: {
        wallet: {
          include: {
            transactions: {
              orderBy: { createdAt: "desc" },
              take: 5,
            },
          },
        },
        credits: {
          include: {
            referralCode: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    // Get summary stats
    const totalCredits = await prisma.referralCredit.aggregate({
      _sum: { creditAmount: true },
    });

    const pendingCredits = await prisma.referralCredit.aggregate({
      _sum: { creditAmount: true },
      where: { status: "pending" },
    });

    const approvedCredits = await prisma.referralCredit.aggregate({
      _sum: { creditAmount: true },
      where: { status: "approved" },
    });

    const totalReferrals = await prisma.referralCredit.count();

    return json({
      stats: {
        totalCredits: totalCredits._sum.creditAmount || 0,
        pendingCredits: pendingCredits._sum.creditAmount || 0,
        approvedCredits: approvedCredits._sum.creditAmount || 0,
        totalReferrals,
      },
      referralCodes: referralCodes.map((code) => ({
        id: code.id,
        code: code.code,
        customerId: code.customerId,
        createdAt: code.createdAt,
        wallet: code.wallet ? {
          totalCredits: code.wallet.totalCredits,
          pendingCredits: code.wallet.pendingCredits,
          approvedCredits: code.wallet.approvedCredits,
        } : null,
        credits: code.credits.map((c) => ({
          id: c.id,
          referrerId: c.referrerId,
          orderTotal: c.orderTotal,
          creditAmount: c.creditAmount,
          status: c.status,
          createdAt: c.createdAt,
        })),
      })),
    });
  } catch (error) {
    console.error("[app.wallet] Error fetching stats:", error);
    return json(
      { error: "Failed to load stats" },
      { status: 500 }
    );
  }
};

export default function WalletAdminPage() {
  const { stats, referralCodes, error } = useLoaderData();
  const [selectedCode, setSelectedCode] = useState(null);

  if (error) {
    return (
      <s-page heading="Referral Dashboard">
        <s-banner status="critical">
          <s-text>{error}</s-text>
        </s-banner>
      </s-page>
    );
  }

  const formatAmount = (amount) => {
    return `AED ${(amount || 0).toFixed(2)}`;
  };

  return (
    <s-page heading="Referral Program Dashboard">
      <s-section heading="Program Statistics">
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: "1rem" }}>
          <s-box padding="base" background="bg">
            <s-text variant="bodyMd" tone="subdued">
              Total Referrals
            </s-text>
            <s-text variant="heading2xl">
              {stats.totalReferrals}
            </s-text>
          </s-box>

          <s-box padding="base" background="bg">
            <s-text variant="bodyMd" tone="subdued">
              Total Credits Issued
            </s-text>
            <s-text variant="heading2xl" tone="success">
              {formatAmount(stats.totalCredits)}
            </s-text>
          </s-box>

          <s-box padding="base" background="bg">
            <s-text variant="bodyMd" tone="subdued">
              Pending Approval
            </s-text>
            <s-text variant="heading2xl" tone="warning">
              {formatAmount(stats.pendingCredits)}
            </s-text>
          </s-box>

          <s-box padding="base" background="bg">
            <s-text variant="bodyMd" tone="subdued">
              Approved Credits
            </s-text>
            <s-text variant="heading2xl" tone="success">
              {formatAmount(stats.approvedCredits)}
            </s-text>
          </s-box>
        </div>
      </s-section>

      <s-section heading="Active Referral Codes">
        {referralCodes.length > 0 ? (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ borderBottom: "2px solid #e5e7eb" }}>
                  <th style={{ textAlign: "left", padding: "0.75rem", backgroundColor: "#f9fafb" }}>
                    <s-text variant="bodyMd" weight="semibold">
                      Referral Code
                    </s-text>
                  </th>
                  <th style={{ textAlign: "left", padding: "0.75rem", backgroundColor: "#f9fafb" }}>
                    <s-text variant="bodyMd" weight="semibold">
                      Total Earnings
                    </s-text>
                  </th>
                  <th style={{ textAlign: "left", padding: "0.75rem", backgroundColor: "#f9fafb" }}>
                    <s-text variant="bodyMd" weight="semibold">
                      Pending
                    </s-text>
                  </th>
                  <th style={{ textAlign: "left", padding: "0.75rem", backgroundColor: "#f9fafb" }}>
                    <s-text variant="bodyMd" weight="semibold">
                      Approved
                    </s-text>
                  </th>
                  <th style={{ textAlign: "left", padding: "0.75rem", backgroundColor: "#f9fafb" }}>
                    <s-text variant="bodyMd" weight="semibold">
                      Created
                    </s-text>
                  </th>
                  <th style={{ textAlign: "left", padding: "0.75rem", backgroundColor: "#f9fafb" }}>
                    <s-text variant="bodyMd" weight="semibold">
                      Action
                    </s-text>
                  </th>
                </tr>
              </thead>
              <tbody>
                {referralCodes.map((codeData) => (
                  <tr
                    key={codeData.id}
                    style={{ borderBottom: "1px solid #f0f0f0" }}
                    onClick={() =>
                      setSelectedCode(selectedCode?.id === codeData.id ? null : codeData)
                    }
                  >
                    <td style={{ padding: "0.75rem" }}>
                      <s-text weight="semibold">{codeData.code}</s-text>
                    </td>
                    <td style={{ padding: "0.75rem" }}>
                      <s-text>
                        {formatAmount(codeData.wallet?.totalCredits || 0)}
                      </s-text>
                    </td>
                    <td style={{ padding: "0.75rem" }}>
                      <s-badge tone="warning">
                        {formatAmount(codeData.wallet?.pendingCredits || 0)}
                      </s-badge>
                    </td>
                    <td style={{ padding: "0.75rem" }}>
                      <s-badge tone="success">
                        {formatAmount(codeData.wallet?.approvedCredits || 0)}
                      </s-badge>
                    </td>
                    <td style={{ padding: "0.75rem" }}>
                      <s-text size="small">
                        {new Date(codeData.createdAt).toLocaleDateString()}
                      </s-text>
                    </td>
                    <td style={{ padding: "0.75rem" }}>
                      <s-button
                        size="slim"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedCode(
                            selectedCode?.id === codeData.id ? null : codeData
                          );
                        }}
                      >
                        {selectedCode?.id === codeData.id ? "Hide" : "View"}
                      </s-button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <s-paragraph>No referral codes yet.</s-paragraph>
        )}
      </s-section>

      {selectedCode && (
        <s-section heading={`Details: ${selectedCode.code}`}>
          <s-box padding="base">
            <s-text variant="headingMd">Recent Referral Credits</s-text>
            {selectedCode.credits.length > 0 ? (
              <div style={{ marginTop: "1rem", overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr style={{ borderBottom: "1px solid #e5e7eb" }}>
                      <th style={{ textAlign: "left", padding: "0.5rem" }}>
                        <s-text variant="bodySm" weight="semibold">
                          Order Total
                        </s-text>
                      </th>
                      <th style={{ textAlign: "left", padding: "0.5rem" }}>
                        <s-text variant="bodySm" weight="semibold">
                          7% Credit
                        </s-text>
                      </th>
                      <th style={{ textAlign: "left", padding: "0.5rem" }}>
                        <s-text variant="bodySm" weight="semibold">
                          Status
                        </s-text>
                      </th>
                      <th style={{ textAlign: "left", padding: "0.5rem" }}>
                        <s-text variant="bodySm" weight="semibold">
                          Date
                        </s-text>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedCode.credits.slice(0, 10).map((credit) => (
                      <tr key={credit.id} style={{ borderBottom: "1px solid #f0f0f0" }}>
                        <td style={{ padding: "0.5rem" }}>
                          <s-text>{formatAmount(credit.orderTotal)}</s-text>
                        </td>
                        <td style={{ padding: "0.5rem" }}>
                          <s-text weight="semibold">{formatAmount(credit.creditAmount)}</s-text>
                        </td>
                        <td style={{ padding: "0.5rem" }}>
                          <s-badge
                            tone={
                              credit.status === "approved"
                                ? "success"
                                : credit.status === "pending"
                                  ? "warning"
                                  : "critical"
                            }
                          >
                            {credit.status}
                          </s-badge>
                        </td>
                        <td style={{ padding: "0.5rem" }}>
                          <s-text size="small">
                            {new Date(credit.createdAt).toLocaleDateString()}
                          </s-text>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <s-paragraph>No credits yet.</s-paragraph>
            )}
          </s-box>
        </s-section>
      )}
    </s-page>
  );
}
