import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useRef } from "react";
import { FiStar, FiMapPin, FiPhone, FiMessageCircle, FiTruck, FiPackage, FiCreditCard, FiClock } from "react-icons/fi";
import { useUser } from "@/lib/auth-store";

export const Route = createFileRoute("/_app/orders/$id/")({ component: Details });

const API_URL = import.meta.env.VITE_API_URL;
const COMPANY_ID = import.meta.env.VITE_COMPANY_ID;

interface OrderData {
  order_id: string;
  order_date: string;
  order_datetime: string;
  status: number;
  status_label: string;
  is_active: boolean;
  payment_mode: string;
  payment_status: string;
  pickup: { lat: string; lng: string; address: string; person_name: string; person_phone: string; house_apt: string };
  drop: { lat: string; lng: string; address: string; person_name: string; person_phone: string; house_apt: string };
  vehicle: { type_id: string; type_name: string; number: string };
  fare: { distance: string; distance_amount: string; platform_fee: string; gst_amount: string; total_amount: string };
  total_weight: string;
  driver: { id: string; name: string; mobile: string; vehicle_number: string; rating: string } | null;
  products: Array<{ size_id: string; size_name: string; qty: number; weight_each: number; total_weight: number }>;
  status_history?: Array<{ history_id: string; status: number; status_label: string; change_time: string; change_location: string; driver_id: string; created_at: string }>;
  order_ratting?: string | null;
}

function Details() {
  const { id } = Route.useParams();
  const nav = useNavigate();
  const user = useUser();
  const dealerId = user?.dealerId;
  const [order, setOrder] = useState<OrderData | null>(null);
  const [loading, setLoading] = useState(true);
  const [tempRating, setTempRating] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [showThankYou, setShowThankYou] = useState(false);
  const invoiceRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!dealerId) return;
    fetchOrder();
  }, [id, dealerId]);

  const fetchOrder = async () => {
    if (!dealerId) return;
    try {
      const formData = new FormData();
      formData.append("company_id", COMPANY_ID);
      formData.append("dealer_id", dealerId);
      formData.append("order_id", id);

      const response = await fetch(`${API_URL}logi_get_orders.php`, {
        method: "POST",
        body: formData,
      });

      const data = await response.json();
      if (data.status === "1" && data.result.length > 0) {
        const orderData = data.result[0];
        setOrder(orderData);
        const existingRating = orderData.order_ratting;
        if (existingRating !== null && existingRating !== undefined && existingRating !== "") {
          setTempRating(parseFloat(existingRating));
        } else {
          setTempRating(0);
        }
      }
    } catch (error) {
      console.error("Error fetching order:", error);
    } finally {
      setLoading(false);
    }
  };

  const submitRating = async () => {
    if (!order || tempRating === 0 || submitting) return;
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("company_id", COMPANY_ID);
      formData.append("dealer_id", dealerId!);
      formData.append("order_id", order.order_id);
      formData.append("rating", tempRating.toString());

      const response = await fetch(`${API_URL}logi_rate_order.php`, {
        method: "POST",
        body: formData,
      });
      const data = await response.json();
      if (data.status === "1") {
        setShowThankYou(true);
        setTimeout(() => setShowThankYou(false), 4000);
        await fetchOrder(); // refresh order (driver rating, etc.)
      } else {
        console.error("Rating submission failed", data);
        alert("Failed to submit rating. Please try again.");
      }
    } catch (error) {
      console.error("Error submitting rating:", error);
      alert("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  // StarRating component (interactive, no immediate submit)
  const StarRating = ({ value, onChange, readonly = false }: { value: number; onChange: (val: number) => void; readonly?: boolean }) => {
    const handleStarClick = (index: number, isLeftHalf: boolean) => {
      if (readonly) return;
      let newRating = index + 1;
      if (isLeftHalf) newRating -= 0.5;
      if (newRating < 0.5) newRating = 0.5;
      if (newRating > 5) newRating = 5;
      onChange(newRating);
    };

    return (
      <div style={{ display: "flex", gap: 4 }}>
        {[0, 1, 2, 3, 4].map((i) => {
          const starValue = i + 1;
          let fillPercent = 0;
          if (value >= starValue) fillPercent = 100;
          else if (value >= starValue - 0.5) fillPercent = 50;
          else fillPercent = 0;

          return (
            <div
              key={i}
              style={{
                position: "relative",
                display: "inline-block",
                width: 32,
                height: 32,
                cursor: readonly ? "default" : "pointer",
              }}
              onClick={(e) => {
                if (!readonly) {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const isLeft = e.clientX - rect.left < rect.width / 2;
                  handleStarClick(i, isLeft);
                }
              }}
            >
              <FiStar size={32} fill="transparent" color="#cbd5e1" style={{ position: "absolute", top: 0, left: 0 }} />
              <div style={{ position: "absolute", top: 0, left: 0, width: `${fillPercent}%`, overflow: "hidden" }}>
                <FiStar size={32} fill="#FFAA00" color="#FFAA00" />
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const downloadInvoice = () => {
    if (invoiceRef.current) {
      const printContent = invoiceRef.current.innerHTML;
      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.write(`
          <!DOCTYPE html>
          <html>
            <head>
              <title>Invoice_${order?.order_id}</title>
              <meta charset="utf-8">
              <style>
                body { font-family: Arial, sans-serif; margin: 0; padding: 20px; }
                .invoice-container { max-width: 800px; margin: 0 auto; }
                .header { text-align: center; margin-bottom: 30px; padding-bottom: 20px; border-bottom: 2px solid #e5e7eb; }
                .section { margin-bottom: 20px; padding: 15px; border: 1px solid #e5e7eb; border-radius: 8px; }
                .row { display: flex; justify-content: space-between; padding: 5px 0; }
                .total-row { border-top: 1px solid #e5e7eb; margin-top: 10px; padding-top: 10px; font-weight: bold; }
                .status-banner { background: #2F50FF; color: white; padding: 15px; border-radius: 8px; margin-bottom: 20px; text-align: center; }
                table { width: 100%; border-collapse: collapse; }
                th, td { padding: 10px; text-align: left; border-bottom: 1px solid #e5e7eb; }
                @media print { body { padding: 0; } .no-print { display: none; } }
              </style>
            </head>
            <body>
              <div class="invoice-container">${printContent}</div>
              <script>
                window.print();
                window.onafterprint = function() { window.close(); };
              <\/script>
            </body>
          </html>
        `);
        printWindow.document.close();
      }
    }
  };

  const formatVehicleNumber = (number: string) => {
    if (!number) return "Not assigned";
    return number.toUpperCase();
  };

  if (!dealerId) {
    return (
      <div style={{ padding: 40, textAlign: "center", minHeight: "100vh", background: "#f8f9fa" }}>
        <div style={{ width: 50, height: 50, border: "3px solid #e5e7eb", borderTopColor: "#2F50FF", borderRadius: "50%", animation: "spin 0.8s linear infinite", margin: "0 auto" }} />
        <p style={{ marginTop: 16, color: "#6b7280" }}>Loading your account...</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div style={{ padding: 40, textAlign: "center", minHeight: "100vh", background: "#f8f9fa" }}>
        <div style={{ width: 50, height: 50, border: "3px solid #e5e7eb", borderTopColor: "#2F50FF", borderRadius: "50%", animation: "spin 0.8s linear infinite", margin: "0 auto" }} />
      </div>
    );
  }

  if (!order) {
    return (
      <div style={{ padding: 24, textAlign: "center", minHeight: "100vh", background: "#f8f9fa" }}>
        <div style={{ fontSize: 64, marginBottom: 16 }}>❌</div>
        <div style={{ fontSize: 18, fontWeight: 600, color: "#1A1A2E" }}>Order not found</div>
        <button onClick={() => nav({ to: "/orders" })} style={{ marginTop: 20, padding: "10px 24px", background: "#2F50FF", color: "#fff", border: "none", borderRadius: 10, cursor: "pointer" }}>Back to Orders</button>
      </div>
    );
  }

  const allTimeline = order.status_history
    ? [...order.status_history].sort(
        (a, b) => new Date(a.change_time).getTime() - new Date(b.change_time).getTime()
      )
    : [];

  return (
    <>
      <div ref={invoiceRef} style={{ background: "#f8f9fa", minHeight: "100vh", paddingBottom: 10 }}>
        {/* Hidden header for print */}
        <div className="no-print" style={{ display: "none" }}>
          <div style={{ textAlign: "center", marginBottom: 20 }}>
            <h2>AG Logi</h2>
            <p>Order Invoice</p>
          </div>
        </div>

        {/* Order Status Banner */}
        <div style={{
          background: order.status === 8 ? "linear-gradient(135deg, #16A34A, #15803D)" :
            order.status === 9 ? "linear-gradient(135deg, #DC2626, #B91C1C)" :
              "linear-gradient(135deg, #2F50FF, #1a3fcc)",
          color: "#fff",
          padding: "20px 16px",
          marginBottom: 12
        }}>
          <div style={{ fontSize: 14, opacity: 0.9, marginBottom: 4 }}>Order Status</div>
          <div style={{ fontSize: 24, fontWeight: 800 }}>{order.status_label}</div>
          <div style={{ fontSize: 12, opacity: 0.8, marginTop: 8 }}>
            {new Date(order.order_datetime).toLocaleString("en-IN", {
              day: "2-digit",
              month: "long",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit"
            })}
          </div>
        </div>

        {/* Driver Details Card */}
        {order.driver && order.status !== 9 && (
          <div style={{ background: "#fff", borderRadius: 16, margin: "12px 16px", padding: 16, boxShadow: "0 1px 3px rgba(0,0,0,0.1)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
              <div style={{
                width: 56, height: 56, borderRadius: "50%",
                background: "linear-gradient(135deg, #2F50FF, #667eea)",
                display: "grid", placeItems: "center",
                fontWeight: 800, fontSize: 20, color: "#fff"
              }}>
                {order.driver.name?.split(" ").map(s => s[0]).join("") || "D"}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: 16 }}>{order.driver.name}</div>
                <div style={{ fontSize: 12, color: "#F59E0B", display: "flex", alignItems: "center", gap: 4 }}>
                  <FiStar size={12} fill="#F59E0B" color="#F59E0B" /> {order.driver.rating || "4.5"} • {order.driver.vehicle_number ? formatVehicleNumber(order.driver.vehicle_number) : "Vehicle not assigned"}
                </div>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <a href={`tel:${order.driver.mobile}`} style={{
                  width: 40, height: 40, borderRadius: "50%", background: "#2F50FF",
                  color: "#fff", display: "grid", placeItems: "center", textDecoration: "none"
                }}>
                  <FiPhone size={18} />
                </a>
                <a href={`https://wa.me/${order.driver.mobile}`} target="_blank" rel="noopener noreferrer" style={{
                  width: 40, height: 40, borderRadius: "50%", background: "#25D366",
                  color: "#fff", display: "grid", placeItems: "center", textDecoration: "none"
                }}>
                  <FiMessageCircle size={18} />
                </a>
              </div>
            </div>

            {/* Vehicle Details */}
            <div style={{
              background: "#f8f9fa",
              borderRadius: 12,
              padding: 12,
              display: "flex",
              alignItems: "center",
              gap: 12,
              fontSize: 13
            }}>
              <FiTruck size={20} color="#2F50FF" />
              <div>
                <div style={{ fontWeight: 600 }}>{order.vehicle.type_name}</div>
                <div style={{ color: "#6b7280", fontFamily: "monospace", letterSpacing: 1 }}>
                  {order.driver.vehicle_number ? formatVehicleNumber(order.driver.vehicle_number) : "Number not available"}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Location Section */}
        <div style={{ background: "#fff", borderRadius: 16, margin: "12px 16px", padding: 16, boxShadow: "0 1px 3px rgba(0,0,0,0.1)" }}>
          <div style={{ fontWeight: 700, marginBottom: 16, fontSize: 14, color: "#6b7280" }}>📍 Delivery Locations</div>

          <div style={{ display: "flex", gap: 12, marginBottom: 20 }}>
            <div style={{ minWidth: 32, textAlign: "center" }}>
              <div style={{ width: 24, height: 24, borderRadius: "50%", background: "#16A34A", display: "grid", placeItems: "center", color: "#fff", fontSize: 12 }}>P</div>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600, fontSize: 14 }}>{order.pickup.person_name}</div>
              <div style={{ fontSize: 12, color: "#6b7280", marginBottom: 4 }}>{order.pickup.person_phone}</div>
              <div style={{ fontSize: 13, color: "#1A1A2E" }}>{order.pickup.address}</div>
              {order.pickup.house_apt && <div style={{ fontSize: 12, color: "#9ca3af", marginTop: 4 }}>📍 {order.pickup.house_apt}</div>}
            </div>
          </div>

          <div style={{ display: "flex", gap: 12 }}>
            <div style={{ minWidth: 32, textAlign: "center" }}>
              <div style={{ width: 24, height: 24, borderRadius: "50%", background: "#DC2626", display: "grid", placeItems: "center", color: "#fff", fontSize: 12 }}>D</div>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600, fontSize: 14 }}>{order.drop.person_name}</div>
              <div style={{ fontSize: 12, color: "#6b7280", marginBottom: 4 }}>{order.drop.person_phone}</div>
              <div style={{ fontSize: 13, color: "#1A1A2E" }}>{order.drop.address}</div>
              {order.drop.house_apt && <div style={{ fontSize: 12, color: "#9ca3af", marginTop: 4 }}>📍 {order.drop.house_apt}</div>}
            </div>
          </div>
        </div>

        {/* Products Section */}
        {order.products && order.products.length > 0 && (
          <div style={{ background: "#fff", borderRadius: 16, margin: "12px 16px", padding: 16, boxShadow: "0 1px 3px rgba(0,0,0,0.1)" }}>
            <div style={{ fontWeight: 700, marginBottom: 16, fontSize: 14, color: "#6b7280", display: "flex", alignItems: "center", gap: 8 }}>
              <FiPackage size={16} /> Items to Send
            </div>
            {order.products.map((product, idx) => (
              <div key={idx} style={{
                marginBottom: idx < order.products.length - 1 ? 12 : 0,
                paddingBottom: idx < order.products.length - 1 ? 12 : 0,
                borderBottom: idx < order.products.length - 1 ? "1px solid #e5e7eb" : "none"
              }}>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{product.size_name}</div>
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8, fontSize: 13 }}>
                  <span style={{ color: "#6b7280" }}>Quantity: {product.qty}</span>
                  <span style={{ color: "#6b7280" }}>{product.weight_each} kg each</span>
                </div>
                <div style={{ fontSize: 13, fontWeight: 600, marginTop: 4 }}>Total: {product.total_weight} kg</div>
              </div>
            ))}
            <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid #e5e7eb", display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
              <span>Total Weight</span>
              <span>{order.total_weight} kg</span>
            </div>
          </div>
        )}

        {/* Fare Details */}
        <div style={{ background: "#fff", borderRadius: 16, margin: "12px 16px", padding: 16, boxShadow: "0 1px 3px rgba(0,0,0,0.1)" }}>
          <div style={{ fontWeight: 700, marginBottom: 16, fontSize: 14, color: "#6b7280" }}>💰 Fare Breakdown</div>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", fontSize: 13 }}>
            <span style={{ color: "#6b7280" }}>Distance</span>
            <span>{order.fare.distance} km</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", fontSize: 13 }}>
            <span style={{ color: "#6b7280" }}>Base Fare</span>
            <span>₹{parseFloat(order.fare.distance_amount).toFixed(2)}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", fontSize: 13 }}>
            <span style={{ color: "#6b7280" }}>Platform Fee</span>
            <span>₹{parseFloat(order.fare.platform_fee).toFixed(2)}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", fontSize: 13 }}>
            <span style={{ color: "#6b7280" }}>GST</span>
            <span>₹{parseFloat(order.fare.gst_amount).toFixed(2)}</span>
          </div>
          <div style={{ borderTop: "1px solid #e5e7eb", marginTop: 8, paddingTop: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 16, fontWeight: 700 }}>
              <span>Total Amount</span>
              <span style={{ color: "#2F50FF" }}>₹{parseFloat(order.fare.total_amount).toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* Payment Details */}
        <div style={{ background: "#fff", borderRadius: 16, margin: "12px 16px", padding: 16, boxShadow: "0 1px 3px rgba(0,0,0,0.1)" }}>
          <div style={{ fontWeight: 700, marginBottom: 16, fontSize: 14, color: "#6b7280", display: "flex", alignItems: "center", gap: 8 }}>
            <FiCreditCard size={16} /> Payment Information
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", fontSize: 13 }}>
            <span style={{ color: "#6b7280" }}>Payment Method</span>
            <span style={{ fontWeight: 600 }}>{order.payment_mode}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", fontSize: 13 }}>
            <span style={{ color: "#6b7280" }}>Payment Status</span>
            <span style={{
              fontWeight: 600,
              color: order.payment_status === "Payment Completed" ? "#16A34A" :
                order.payment_status === "Payment Pending" ? "#F59E0B" : "#DC2626"
            }}>
              {order.payment_status}
            </span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", fontSize: 13 }}>
            <span style={{ color: "#6b7280" }}>Amount Paid</span>
            <span style={{ fontWeight: 600 }}>₹{parseFloat(order.fare.total_amount).toFixed(2)}</span>
          </div>
        </div>

        {/* Order Timeline */}
        {allTimeline.length > 0 && (
          <div style={{ background: "#fff", borderRadius: 16, margin: "12px 16px", padding: 16, boxShadow: "0 1px 3px rgba(0,0,0,0.1)" }}>
            <div style={{ fontWeight: 700, marginBottom: 16, fontSize: 14, color: "#6b7280", display: "flex", alignItems: "center", gap: 8 }}>
              <FiClock size={16} /> Order Timeline
            </div>
            {allTimeline.map((history, idx) => (
              <div key={history.history_id} style={{ display: "flex", gap: 12, marginBottom: idx < allTimeline.length - 1 ? 16 : 0 }}>
                <div style={{ position: "relative", minWidth: 32 }}>
                  <div style={{
                    width: 24, height: 24, borderRadius: "50%",
                    background: idx === allTimeline.length - 1 ? "#2F50FF" : "#e5e7eb",
                    display: "grid", placeItems: "center",
                    color: idx === allTimeline.length - 1 ? "#fff" : "#6b7280",
                    fontSize: 12,
                    fontWeight: 600
                  }}>
                    {idx + 1}
                  </div>
                  {idx < allTimeline.length - 1 && (
                    <div style={{ width: 2, height: 40, background: "#e5e7eb", margin: "4px auto 0" }} />
                  )}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{history.status_label}</div>
                  <div style={{ fontSize: 12, color: "#6b7280", marginTop: 2 }}>
                    {new Date(history.change_time).toLocaleString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit"
                    })}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Rating Section with stars + submit button (only for delivered orders) */}
        {order.status === 8 && (
          <div style={{ background: "#fff", borderRadius: 16, margin: "12px 16px", padding: 20, boxShadow: "0 1px 3px rgba(0,0,0,0.1)" }}>
            <div style={{ fontWeight: 600, marginBottom: 12, textAlign: "center" }}>Rate your delivery experience</div>
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 16 }}>
              <StarRating value={tempRating} onChange={setTempRating} readonly={submitting} />
            </div>
            <div style={{ display: "flex", justifyContent: "center", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
              <button
                onClick={submitRating}
                disabled={tempRating === 0 || submitting}
                style={{
                  padding: "8px 24px",
                  borderRadius: 30,
                  background: tempRating === 0 || submitting ? "#ccc" : "#2F50FF",
                  color: "#fff",
                  border: "none",
                  cursor: tempRating === 0 || submitting ? "not-allowed" : "pointer",
                  fontSize: 14,
                  fontWeight: 600,
                }}
              >
                {submitting ? "Submitting..." : "Submit Review"}
              </button>
            </div>
            {showThankYou && (
              <div style={{ marginTop: 16, fontSize: 14, color: "#16A34A", textAlign: "center" }}>
                ⭐ Thank you for your review! ⭐
              </div>
            )}
          </div>
        )}
      </div>

      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </>
  );
}