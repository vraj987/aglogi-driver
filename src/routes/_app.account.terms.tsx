// src/routes/_app.account.terms.tsx
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { FiArrowLeft } from "react-icons/fi";

export const Route = createFileRoute("/_app/account/terms")({
  component: TermsPage,
});

function TermsPage() {
  const nav = useNavigate();

  return (
    <div style={{ minHeight: "100vh", background: "#f8f9fa" }}>
      <div style={{ padding: 20, maxWidth: 600, margin: "0 auto" }}>
        <div
          style={{
            background: "#fff",
            borderRadius: 16,
            padding: 20,
            boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
          }}
        >
          <h2>Terms and Conditions</h2>
          <p>Last updated: {new Date().toLocaleDateString()}</p>

          <h3>1. Acceptance of Terms</h3>
          <p>
            By using AG Logi services, you agree to these terms and conditions.
          </p>

          <h3>2. Service Description</h3>
          <p>
            AG Logi provides logistics and delivery services connecting customers
            with drivers.
          </p>

          <h3>3. User Responsibilities</h3>
          <p>
            Users must provide accurate information and comply with all applicable
            laws.
          </p>

          <h3>4. Payment Terms</h3>
          <p>
            Payments are processed through secure gateways. All fares are calculated
            based on distance and weight.
          </p>

          <h3>5. Cancellation Policy</h3>
          <p>Cancellation charges may apply based on the order status.</p>

          <h3>6. Liability</h3>
          <p>
            AG Logi is not responsible for delays caused by unforeseen circumstances.
          </p>

          <h3>7. Contact Us</h3>
          <p>For questions, contact support@aglogi.com</p>
        </div>
      </div>
    </div>
  );
}