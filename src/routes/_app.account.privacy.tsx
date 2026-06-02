// src/routes/_app.account.privacy.tsx
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { FiArrowLeft } from "react-icons/fi";

export const Route = createFileRoute("/_app/account/privacy")({
  component: PrivacyPolicyPage,
});

function PrivacyPolicyPage() {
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
          <h2>Privacy Policy</h2>
          <p>Last updated: {new Date().toLocaleDateString()}</p>

          <h3>1. Information We Collect</h3>
          <p>
            We collect personal information such as name, email, phone number,
            address, and payment details when you use our services.
          </p>

          <h3>2. How We Use Your Information</h3>
          <p>
            We use your information to provide delivery services, process payments,
            communicate with you, and improve our platform.
          </p>

          <h3>3. Data Sharing</h3>
          <p>
            We do not sell your personal data. We may share it with drivers to
            complete deliveries, with payment processors, or as required by law.
          </p>

          <h3>4. Data Security</h3>
          <p>
            We implement industry-standard security measures to protect your data
            from unauthorized access.
          </p>

          <h3>5. Your Rights</h3>
          <p>
            You may request access, correction, or deletion of your personal data
            by contacting us.
          </p>

          <h3>6. Cookies</h3>
          <p>
            We use cookies to enhance your experience and analyze usage patterns.
          </p>

          <h3>7. Changes to This Policy</h3>
          <p>
            We may update this policy from time to time. Changes will be posted on
            this page.
          </p>

          <h3>8. Contact Us</h3>
          <p>For privacy concerns, email privacy@aglogi.com</p>
        </div>
      </div>
    </div>
  );
}