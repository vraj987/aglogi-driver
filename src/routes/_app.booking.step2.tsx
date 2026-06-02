import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useRef, useCallback } from "react";
import { FiArrowLeft, FiEdit2, FiTrash2, FiPlus, FiSearch, FiChevronDown } from "react-icons/fi";
import { getBooking, setBooking } from "@/lib/booking-store";
import { useUser } from "@/lib/auth-store";
import { resetBooking } from "@/lib/booking-store";

// Add Razorpay script loader
declare global {
  interface Window {
    Razorpay: any;
  }
}

const loadRazorpayScript = (): Promise<boolean> => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

const isVehicleDisabled = (vehicle) => vehicle.disable === 2;

const STEP1_SESSION_KEY = "aglogi_step1";
export const Route = createFileRoute("/_app/booking/step2")({ component: Step2 });

interface ProductRow {
  sizeId: string;
  sizeName: string;
  qty: number;
  weightEach: number;
  totalWeight: number;
}

interface Vehicle {
  vehicle_type_id: string;
  vehicle_type_name: string;
  vehicle_type_image: string;
  distance: string;
  distance_km: string;
  weight: string;
  load_capacity: string;
  min_fare: string;
  rate_per_km: string;
  base_fare: string;
  platform_fee: string;
  platform_fee_percentage?: string;
  gst_percentage: string;
  gst_amount: string;
  total_amount: string;
  disable: number;
}

interface Size {
  size_id: string;
  size_name: string;
  size_box_weight_in_kg: string;
}

const API_URL = import.meta.env.VITE_API_URL;
const COMPANY_ID = import.meta.env.VITE_COMPANY_ID;

const STEP2_STORAGE_KEY = "aglogi_step2_products";
const STEP2_TIMESTAMP_KEY = "aglogi_step2_timestamp";

const saveProductsToLocalStorage = (products: ProductRow[]) => {
  try {
    localStorage.setItem(STEP2_STORAGE_KEY, JSON.stringify(products));
    localStorage.setItem(STEP2_TIMESTAMP_KEY, Date.now().toString());
  } catch (error) {
    console.error("Error saving products to localStorage:", error);
  }
};

const loadProductsFromLocalStorage = (): ProductRow[] | null => {
  try {
    const products = localStorage.getItem(STEP2_STORAGE_KEY);
    const timestamp = localStorage.getItem(STEP2_TIMESTAMP_KEY);
    if (!products || !timestamp) return null;
    const savedTime = parseInt(timestamp);
    const currentTime = Date.now();
    const minutesDiff = (currentTime - savedTime) / (1000 * 60);
    if (minutesDiff < 40) return JSON.parse(products);
    localStorage.removeItem(STEP2_STORAGE_KEY);
    localStorage.removeItem(STEP2_TIMESTAMP_KEY);
    return null;
  } catch (error) {
    console.error("Error loading products from localStorage:", error);
    return null;
  }
};

// Searchable Dropdown Component (unchanged)
function SearchableDropdown({
  options,
  value,
  onChange,
  placeholder,
  selectedSizeIds = [],
}: {
  options: Size[];
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  selectedSizeIds?: string[];
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);
  const selectedOption = options.find(opt => opt.size_id === value);
  const filteredOptions = options.filter(opt => {
    if (opt.size_id === value) return true;
    return !selectedSizeIds.includes(opt.size_id);
  }).filter(opt =>
    opt.size_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    opt.size_box_weight_in_kg.includes(searchTerm)
  );

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setSearchTerm("");
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = (sizeId: string) => {
    onChange(sizeId);
    setIsOpen(false);
    setSearchTerm("");
  };

  return (
    <div ref={dropdownRef} style={{ position: "relative", width: "100%" }}>
      <div
        onClick={() => setIsOpen(!isOpen)}
        style={{
          padding: "10px 12px",
          border: "1px solid #e5e7eb",
          borderRadius: 12,
          background: "#fff",
          cursor: "pointer",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontSize: 14,
        }}
      >
        <span style={{ color: selectedOption ? "#1A1A2E" : "#9ca3af" }}>
          {selectedOption ? `${selectedOption.size_name} (${selectedOption.size_box_weight_in_kg} kg)` : placeholder}
        </span>
        <FiChevronDown style={{ transform: isOpen ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 0.2s" }} />
      </div>
      {isOpen && (
        <div
          style={{
            position: "absolute",
            top: "100%",
            left: 0,
            right: 0,
            marginTop: 4,
            background: "#fff",
            border: "1px solid #e5e7eb",
            borderRadius: 12,
            boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
            zIndex: 1000,
            maxHeight: 300,
            overflow: "hidden",
          }}
        >
          <div style={{ padding: 8, borderBottom: "1px solid #e5e7eb" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 8px", background: "#f9fafb", borderRadius: 8 }}>
              <FiSearch size={16} color="#9ca3af" />
              <input
                type="text"
                placeholder="Search size..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                autoFocus
                style={{
                  flex: 1,
                  border: "none",
                  outline: "none",
                  background: "transparent",
                  fontSize: 14,
                }}
              />
            </div>
          </div>
          <div style={{ maxHeight: 240, overflowY: "auto" }}>
            {filteredOptions.length === 0 ? (
              <div style={{ padding: "12px", textAlign: "center", color: "#9ca3af" }}>No sizes found</div>
            ) : (
              filteredOptions.map((option) => (
                <div
                  key={option.size_id}
                  onClick={() => handleSelect(option.size_id)}
                  style={{
                    padding: "10px 12px",
                    cursor: "pointer",
                    borderBottom: "1px solid #f3f4f6",
                    transition: "background 0.2s",
                    background: value === option.size_id ? "#f0f4ff" : "#fff",
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = "#f9fafb"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = value === option.size_id ? "#f0f4ff" : "#fff"; }}
                >
                  <div style={{ fontWeight: 500, fontSize: 14 }}>{option.size_name}</div>
                  <div style={{ fontSize: 12, color: "#6b7280", marginTop: 2 }}>Weight: {option.size_box_weight_in_kg} kg</div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Step2() {
  const nav = useNavigate();
  const user = useUser();
  const booking = getBooking();

  useEffect(() => {
    if (!booking.distance || booking.distance === 0) {
      nav({ to: "/booking/step1", replace: true });
    }
  }, [booking.distance, nav]);

  const getInitialProducts = (): ProductRow[] => {
    const localProducts = loadProductsFromLocalStorage();
    if (localProducts && localProducts.length > 0) return localProducts;
    if (booking.products?.length) return booking.products;
    return [];
  };

  const [rows, setRows] = useState<ProductRow[]>(getInitialProducts);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [sizes, setSizes] = useState<Size[]>([]);
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<"Cash" | "Online">(booking.paymentMethod || "Cash");
  const [loading, setLoading] = useState(false);
  const [loadingVehicles, setLoadingVehicles] = useState(false);
  const [fareBreakdown, setFareBreakdown] = useState<{ gst_percentage: string; platform_fee_percentage: string } | null>(null);

  const debounceTimer = useRef<NodeJS.Timeout>();
  const lastApiCall = useRef<{ weight: number; distance: number; timestamp: number }>({ weight: 0, distance: 0, timestamp: 0 });

  const isSizeAlreadySelected = (sizeId: string, currentIndex: number) => {
    return rows.some((row, idx) => idx !== currentIndex && row.sizeId === sizeId);
  };

  useEffect(() => {
    if (rows.length > 0) {
      saveProductsToLocalStorage(rows);
      setBooking({ ...booking, products: rows });
    }
  }, [rows]);

  useEffect(() => { fetchSizes(); }, []);

  const debouncedFetchVehicles = useCallback((totalWeight: number, distance: number) => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    const now = Date.now();
    if (lastApiCall.current.weight === totalWeight &&
        lastApiCall.current.distance === distance &&
        (now - lastApiCall.current.timestamp) < 3000) {
      return;
    }
    debounceTimer.current = setTimeout(() => {
      if (totalWeight > 0 && distance > 0) {
        fetchVehicles(totalWeight);
        lastApiCall.current = { weight: totalWeight, distance, timestamp: Date.now() };
      }
    }, 800);
  }, []);

  useEffect(() => {
    const totalWeight = rows.reduce((sum, row) => sum + row.totalWeight, 0);
    if (totalWeight > 0 && booking.distance) {
      debouncedFetchVehicles(totalWeight, booking.distance);
    }
  }, [rows, booking.distance, debouncedFetchVehicles]);

  const fetchSizes = async () => {
    try {
      const formData = new FormData();
      formData.append("company_id", COMPANY_ID);
      const response = await fetch(`${API_URL}logi_size.php`, { method: "POST", body: formData });
      const data = await response.json();
      if (data.status === "1") setSizes(data.result);
    } catch (error) {
      console.error("Error fetching sizes:", error);
    }
  };

  const sanitizeNumeric = (value: string | undefined): string => value ? value.replace(/,/g, '') : '0';

  const fetchVehicles = async (totalWeight: number) => {
    setLoadingVehicles(true);
    try {
      const formData = new FormData();
      formData.append("company_id", COMPANY_ID);
      formData.append("distance", booking.distance?.toString() || "0");
      formData.append("weight", totalWeight.toString());
      const response = await fetch(`${API_URL}logi_vehicle_price_checker.php`, { method: "POST", body: formData });
      const data = await response.json();
      if (data.status === "1") {
        const sanitizedVehicles = data.result.map((vehicle: any) => ({
          ...vehicle,
          total_amount: sanitizeNumeric(vehicle.total_amount),
        }));
        setVehicles(sanitizedVehicles);
        setFareBreakdown(data.fare_breakdown);
        if (sanitizedVehicles.length > 0 && !selectedVehicle) setSelectedVehicle(sanitizedVehicles[0]);
      } else {
        setVehicles([]);
      }
    } catch (error) {
      console.error("Error fetching vehicles:", error);
      setVehicles([]);
    } finally {
      setLoadingVehicles(false);
    }
  };

  const addRow = () => {
    setRows([...rows, { sizeId: "", sizeName: "", qty: 1, weightEach: 0, totalWeight: 0 }]);
  };

  const updateRow = (index: number, field: keyof ProductRow, value: any) => {
    if (field === "sizeId" && value) {
      if (isSizeAlreadySelected(value, index)) {
        alert("This size is already selected! You can only add one item of this size. Please update the quantity of the existing item instead.");
        return;
      }
    }
    const updatedRows = [...rows];
    
    if (field === "qty") {
      // Allow any positive integer or 0; no auto-correct to 1
      let newQty = parseInt(value);
      if (isNaN(newQty)) newQty = 0;
      if (newQty < 0) newQty = 0;
      updatedRows[index].qty = newQty;
      updatedRows[index].totalWeight = updatedRows[index].weightEach * newQty;
    } 
    else if (field === "sizeId") {
      updatedRows[index].sizeId = value;
      const selectedSize = sizes.find(s => s.size_id === value);
      if (selectedSize) {
        updatedRows[index].sizeName = selectedSize.size_name;
        updatedRows[index].weightEach = parseFloat(selectedSize.size_box_weight_in_kg);
        updatedRows[index].totalWeight = updatedRows[index].weightEach * updatedRows[index].qty;
      } else {
        updatedRows[index].sizeName = "";
        updatedRows[index].weightEach = 0;
        updatedRows[index].totalWeight = 0;
      }
    }
    else {
      updatedRows[index][field] = value;
    }
    
    setRows(updatedRows);
  };

  useEffect(() => {
    if (selectedVehicle && isVehicleDisabled(selectedVehicle)) setSelectedVehicle(null);
  }, [vehicles, selectedVehicle]);

  const removeRow = (index: number) => {
    const updatedRows = rows.filter((_, i) => i !== index);
    setRows(updatedRows);
    if (updatedRows.length === 0) {
      localStorage.removeItem(STEP2_STORAGE_KEY);
      localStorage.removeItem(STEP2_TIMESTAMP_KEY);
    }
  };

  const handleEditPickup = () => nav({ to: "/booking/step1", search: { edit: "pickup" } });
  const handleEditDrop = () => nav({ to: "/booking/step1", search: { edit: "drop" } });

  const totalWeight = rows.reduce((sum, row) => sum + row.totalWeight, 0);
  const totalItems = rows.reduce((sum, row) => sum + row.qty, 0);
  
  // Check if all rows are valid (size selected and qty >= 1)
  const isFormValid = () => {
    if (rows.length === 0) return false;
    return rows.every(row => row.sizeId !== "" && row.qty >= 1);
  };

  const createBooking = async () => {
    if (!selectedVehicle || rows.length === 0 || !isFormValid()) return;
    setLoading(true);
    const productDetails = rows.map(row => ({ size_id: row.sizeId, qty: row.qty, weight: row.totalWeight }));
    const baseFare = parseFloat(selectedVehicle.base_fare);
    const platformFee = parseFloat(selectedVehicle.platform_fee);
    const gstAmount = parseFloat(selectedVehicle.gst_amount);
    const totalAmt = parseFloat(selectedVehicle.total_amount);
    const ratePerKm = parseFloat(selectedVehicle.rate_per_km);
    try {
      const formData = new FormData();
      formData.append("company_id", COMPANY_ID);
      formData.append("customer_id", user?.id || "");
      formData.append("pickup_name", booking.from?.personName || "");
      formData.append("pickup_phone", booking.from?.personPhone || "");
      formData.append("pickup_address", booking.from?.address || "");
      formData.append("pickup_lat", booking.from?.lat?.toString() || "");
      formData.append("pickup_lng", booking.from?.lng?.toString() || "");
      formData.append("drop_name", booking.to?.personName || "");
      formData.append("drop_phone", booking.to?.personPhone || "");
      formData.append("drop_address", booking.to?.address || "");
      formData.append("drop_lat", booking.to?.lat?.toString() || "");
      formData.append("drop_lng", booking.to?.lng?.toString() || "");
      formData.append("distance", booking.distance?.toString() || "");
      formData.append("total_weight", totalWeight.toString());
      formData.append("base_fare", baseFare.toString());
      formData.append("platform_fee", platformFee.toString());
      formData.append("gst_amount", gstAmount.toString());
      formData.append("total_amount", totalAmt.toString());
      formData.append("payment_mode", paymentMethod);
      formData.append("vehicle_type_id", selectedVehicle.vehicle_type_id);
      formData.append("rate_per_km", ratePerKm.toString());
      formData.append("products", JSON.stringify(productDetails));
      formData.append("pickup_house_apt", booking.from?.houseApt || "");
      formData.append("drop_house_apt", booking.to?.houseApt || "");
      const response = await fetch(`${API_URL}logi_create_booking.php`, { method: "POST", body: formData });
      const result = await response.json();
      if (result.status === "1") {
        localStorage.removeItem(STEP2_STORAGE_KEY);
        localStorage.removeItem(STEP2_TIMESTAMP_KEY);
        if (paymentMethod === "Online" && result.razorpay_order_id) {
          const scriptLoaded = await loadRazorpayScript();
          if (!scriptLoaded) {
            alert("Failed to load payment gateway. Please try again.");
            setLoading(false);
            return;
          }
          const options = {
            key: result.razorpay_key,
            amount: result.amount * 100,
            currency: "INR",
            name: "AG Logi",
            description: `Booking ${result.order_id}`,
            order_id: result.razorpay_order_id,
            handler: async (paymentResponse: any) => {
              const verifyResponse = await fetch(`${API_URL}logi_verify_payment.php`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  order_id: result.order_id,
                  razorpay_order_id: paymentResponse.razorpay_order_id,
                  razorpay_payment_id: paymentResponse.razorpay_payment_id,
                  razorpay_signature: paymentResponse.razorpay_signature
                })
              });
              const verifyResult = await verifyResponse.json();
              if (verifyResult.status === "1") {
                localStorage.removeItem(STEP2_STORAGE_KEY);
                localStorage.removeItem(STEP2_TIMESTAMP_KEY);
                sessionStorage.removeItem("aglogi_step1");
                resetBooking();
                localStorage.removeItem("aglogi_booking");
                nav({ to: "/orders/$id/track", params: { id: result.order_id } });
              } else {
                alert("Payment verification failed. Please contact support.");
                nav({ to: "/orders" });
              }
            },
            prefill: {
              name: user?.firstName + " " + user?.lastName,
              email: user?.email,
              contact: user?.mobile,
            },
            theme: { color: "#2F50FF" },
            modal: { ondismiss: () => setLoading(false) }
          };
          const razorpay = new window.Razorpay(options);
          razorpay.open();
        } else {
          setBooking({ ...booking, products: rows, vehicleId: selectedVehicle.vehicle_type_id, vehicleName: selectedVehicle.vehicle_type_name, paymentMethod, totalAmount: totalAmt, bookingId: result.order_id });
          localStorage.removeItem(STEP2_STORAGE_KEY);
          localStorage.removeItem(STEP2_TIMESTAMP_KEY);
          sessionStorage.removeItem("aglogi_step1");
          resetBooking();
          localStorage.removeItem("aglogi_booking");
          nav({ to: "/orders", params: { id: result.order_id } });
        }
      } else {
        alert(result.error || "Booking failed. Please try again.");
        setLoading(false);
      }
    } catch (error) {
      console.error("Error creating booking:", error);
      alert("Failed to create booking. Please try again.");
      setLoading(false);
    }
  };

  if (!booking.from || !booking.to) {
    nav({ to: "/booking/step1", replace: true });
    return null;
  }

  const isBookingDisabled = loading || rows.length === 0 || !selectedVehicle || totalWeight === 0 || !isFormValid();

  return (
    <div style={{ padding: 16, paddingBottom: 120, maxWidth: 600, margin: "0 auto" }}>
      {/* Location Summary */}
      <div style={{ background: "#fff", borderRadius: 16, padding: 16, marginBottom: 16, border: "1px solid #e5e7eb" }}>
        <div style={{ display: "flex", gap: 12 }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#16A34A" }} />
            <div style={{ width: 1, height: "-webkit-fill-available", background: "#cbd5e1", margin: "4px 0" }} />
            <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#DC2626" }} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                <div style={{ fontSize: 12, color: "#6b7280" }}>Pickup</div>
                <button onClick={handleEditPickup} style={{ background: "none", border: "none", cursor: "pointer", color: "#2F50FF", display: "flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 500, padding: "4px 8px", borderRadius: 6, transition: "background 0.2s" }} onMouseEnter={(e) => e.currentTarget.style.background = "#f0f4ff"} onMouseLeave={(e) => e.currentTarget.style.background = "none"}><FiEdit2 size={12} /> Edit</button>
              </div>
              <div style={{ fontWeight: 600, fontSize: 14 }}>{booking.from?.personName} • {booking.from?.personPhone}</div>
              <div style={{ fontSize: 13, color: "#6b7280" }}>{booking.from?.address}</div>
            </div>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                <div style={{ fontSize: 12, color: "#6b7280" }}>Drop</div>
                <button onClick={handleEditDrop} style={{ background: "none", border: "none", cursor: "pointer", color: "#2F50FF", display: "flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 500, padding: "4px 8px", borderRadius: 6, transition: "background 0.2s" }} onMouseEnter={(e) => e.currentTarget.style.background = "#f0f4ff"} onMouseLeave={(e) => e.currentTarget.style.background = "none"}><FiEdit2 size={12} /> Edit</button>
              </div>
              <div style={{ fontWeight: 600, fontSize: 14 }}>{booking.to?.personName} • {booking.to?.personPhone}</div>
              <div style={{ fontSize: 13, color: "#6b7280" }}>{booking.to?.address}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Items to Send */}
      <div style={{ background: "#fff", borderRadius: 20, padding: 20, marginBottom: 16, border: "1px solid #e5e7eb", boxShadow: "0 2px 8px rgba(0,0,0,0.02)" }}>
        <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16, display: "flex", alignItems: "center", gap: 8 }}>
          📦 Items to Send
        </h2>

        {rows.map((row, index) => (
          <div key={index} style={{ marginBottom: 16, padding: 16, background: "#f8fafc", borderRadius: 16, border: "1px solid #eef2f6" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-start" }}>
                <div style={{ flex: "2", minWidth: "180px" }}>
                  <label style={{ fontSize: 12, fontWeight: 500, color: "#475569", marginBottom: 4, display: "block" }}>Select Size</label>
                  <SearchableDropdown
                    options={sizes}
                    value={row.sizeId}
                    onChange={(value) => updateRow(index, "sizeId", value)}
                    placeholder="Choose a size..."
                    selectedSizeIds={rows.map(r => r.sizeId).filter((id, idx) => idx !== index && id)}
                  />
                </div>
                <div style={{ flex: "1", minWidth: "100px" }}>
                  <label style={{ fontSize: 12, fontWeight: 500, color: "#475569", marginBottom: 4, display: "block" }}>QTY</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="\d*"
                    value={row.qty === 0 ? "" : row.qty}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === "") {
                        updateRow(index, "qty", 0);
                      } else {
                        const num = parseInt(val, 10);
                        if (!isNaN(num) && num >= 0) {
                          updateRow(index, "qty", num);
                        }
                      }
                    }}
                    style={{
                      width: "100%",
                      padding: "10px 12px",
                      border: "1px solid #e2e8f0",
                      borderRadius: 12,
                      fontSize: 14,
                      background: "#fff",
                      transition: "border 0.2s",
                      outline: "none",
                    }}
                    onFocus={(e) => e.currentTarget.style.borderColor = "#2F50FF"}
                    onBlur={(e) => {
                      e.currentTarget.style.borderColor = "#e2e8f0";
                      // If the field is empty or zero, keep zero (button will be disabled)
                      if (row.qty === 0) {
                        // optionally show a small error message
                      }
                    }}
                  />
                  {row.qty === 0 && row.sizeId !== "" && (
                    <div style={{ fontSize: 11, color: "#DC2626", marginTop: 4 }}>Quantity must be at least 1</div>
                  )}
                </div>
                {rows.length > 1 && (
                  <button onClick={() => removeRow(index)} style={{ background: "#fee2e2", border: "none", cursor: "pointer", color: "#DC2626", padding: "8px 12px", borderRadius: 12, marginTop: 22, display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 500 }}>
                    <FiTrash2 size={16} /> Remove
                  </button>
                )}
              </div>
              
            </div>
          </div>
        ))}

        <button
          onClick={addRow}
          style={{
            width: "100%",
            padding: 14,
            border: "2px dashed #2F50FF",
            borderRadius: 16,
            background: "#f0f4ff",
            color: "#2F50FF",
            fontWeight: 600,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            fontSize: 15,
            transition: "all 0.2s",
          }}
          onMouseEnter={(e) => e.currentTarget.style.background = "#e6edff"}
          onMouseLeave={(e) => e.currentTarget.style.background = "#f0f4ff"}
        >
          <FiPlus size={20} /> Add another item
        </button>

        {totalWeight > 0 && (
          <div style={{
            marginTop: 20,
            padding: "18px 12px",
            background: "#fff",
            borderRadius: 16,
            border: "1px solid #eef2f6",
            display: "flex",
            justifyContent: "space-around",
            alignItems: "center",
            boxShadow: "0 1px 3px rgba(0,0,0,0.03)"
          }}>
            <div style={{ textAlign: "center", flex: 1 }}>
              <div style={{ fontSize: 12, color: "#64748b", marginBottom: 4, fontWeight: 500 }}>Total QTY</div>
              <div style={{ fontWeight: 800, fontSize: 20, color: "#0f172a" }}>{totalItems}</div>
            </div>
            <div style={{ width: 1, height: 40, background: "#e2e8f0" }} />
            <div style={{ textAlign: "center", flex: 1 }}>
              <div style={{ fontSize: 12, color: "#64748b", marginBottom: 4, fontWeight: 500 }}>Total Weight</div>
              <div style={{ fontWeight: 800, fontSize: 20, color: "#0f172a" }}>{totalWeight} <span style={{ fontSize: 13, fontWeight: 500 }}>kg</span></div>
            </div>
            {booking.distance && (
              <>
                <div style={{ width: 1, height: 40, background: "#e2e8f0" }} />
                <div style={{ textAlign: "center", flex: 1 }}>
                  <div style={{ fontSize: 12, color: "#64748b", marginBottom: 4, fontWeight: 500 }}>Total KMS</div>
                  <div style={{ fontWeight: 800, fontSize: 20, color: "#0f172a" }}>{booking.distance.toFixed(2)} <span style={{ fontSize: 13, fontWeight: 500 }}>km</span></div>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Vehicles Section */}
      <div style={{ background: "#fff", borderRadius: 16, padding: 16, marginBottom: 16, border: "1px solid #e5e7eb" }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>Select Vehicle</h2>
        {rows.length === 0 || totalWeight === 0 ? (
          <div style={{ textAlign: "center", padding: 40, color: "#6b7280" }}>Please add at least one product first</div>
        ) : loadingVehicles ? (
          <div style={{ textAlign: "center", padding: 40 }}><div style={{ width: 40, height: 40, border: "3px solid #e5e7eb", borderTopColor: "#2F50FF", borderRadius: "50%", animation: "spin 0.8s linear infinite", margin: "0 auto" }} /><p style={{ marginTop: 12, color: "#6b7280" }}>Loading vehicles...</p></div>
        ) : vehicles.length === 0 ? (
          <div style={{ textAlign: "center", padding: 40, color: "#6b7280" }}>No vehicles available for this weight</div>
        ) : (
          vehicles.map((vehicle) => {
            const disabled = isVehicleDisabled(vehicle);
            return (
              <button
                key={vehicle.vehicle_type_id}
                onClick={() => { if (!disabled) setSelectedVehicle(vehicle); }}
                style={{
                  width: "100%",
                  textAlign: "left",
                  marginBottom: 12,
                  padding: 16,
                  border: selectedVehicle?.vehicle_type_id === vehicle.vehicle_type_id ? "2px solid #2F50FF" : "1px solid #e5e7eb",
                  borderRadius: 12,
                  background: disabled ? "#f5f5f5" : (selectedVehicle?.vehicle_type_id === vehicle.vehicle_type_id ? "#f0f4ff" : "#fff"),
                  cursor: disabled ? "not-allowed" : "pointer",
                  opacity: disabled ? 0.6 : 1,
                  transition: "all 0.2s",
                }}
                disabled={disabled}
              >
                <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                  {vehicle.vehicle_type_image && <img src={vehicle.vehicle_type_image} alt={vehicle.vehicle_type_name} style={{ width: 60, height: 60, objectFit: "contain", opacity: disabled ? 0.5 : 1 }} />}
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 4 }}>{vehicle.vehicle_type_name}{disabled && <span style={{ fontSize: 12, color: "#ff0000", marginLeft: 8 }}>(Not Available)</span>}</div>
                    <div style={{ fontSize: 12, color: "#6b7280" }}>Capacity: {vehicle.load_capacity} kg</div>
                  </div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: disabled ? "#999" : "#2F50FF" }}>₹{parseFloat(vehicle.total_amount).toFixed(2)}</div>
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Payment Method */}
      <div style={{ background: "#fff", borderRadius: 16, padding: 16, marginBottom: 16, border: "1px solid #e5e7eb" }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>Payment Method</h2>
        {(["Cash"] as const).map((method) => (
          <button key={method} onClick={() => setPaymentMethod(method)} style={{ width: "100%", textAlign: "left", padding: 14, marginBottom: 8, border: paymentMethod === method ? "2px solid #2F50FF" : "1px solid #e5e7eb", borderRadius: 10, background: paymentMethod === method ? "#f0f4ff" : "#fff", cursor: "pointer" }}>
            <div style={{ fontWeight: 700 }}>{method === "Online" ? "💳 Online Payment" : "💵 Cash on Delivery"}</div>
            <div style={{ fontSize: 12, color: "#6b7280" }}>{method === "Online" ? "UPI, Card, Net Banking, Wallet" : "Pay the driver directly"}</div>
          </button>
        ))}
      </div>

      {/* Fare Breakdown */}
      {selectedVehicle && totalWeight > 0 && (
        <div style={{ background: "#fff", borderRadius: 16, padding: 16, marginBottom: 16, border: "1px solid #e5e7eb" }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>Fare Details</h2>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}><span style={{ fontSize: 14, color: "#6b7280" }}>Distance ({parseFloat(selectedVehicle.distance_km || selectedVehicle.distance).toFixed(2)} km)</span><span>₹{parseFloat(selectedVehicle.rate_per_km).toFixed(2)}/km</span></div>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}><span style={{ fontSize: 14, color: "#6b7280" }}>Base Fare</span><span>₹{parseFloat(selectedVehicle.base_fare).toFixed(2)}</span></div>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}><span style={{ fontSize: 14, color: "#6b7280" }}>Platform Fee</span><span>₹{parseFloat(selectedVehicle.platform_fee).toFixed(2)}</span></div>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}><span style={{ fontSize: 14, color: "#6b7280" }}>GST ({parseFloat(selectedVehicle.gst_percentage).toFixed(0)}%)</span><span>₹{parseFloat(selectedVehicle.gst_amount).toFixed(2)}</span></div>
          <div style={{ borderTop: "1px solid #e5e7eb", marginTop: 8, paddingTop: 8 }}><div style={{ display: "flex", justifyContent: "space-between", fontSize: 16, fontWeight: 700 }}><span>Total Amount</span><span style={{ color: "#2F50FF", fontSize: 20 }}>₹{parseFloat(selectedVehicle.total_amount).toFixed(2)}</span></div></div>
        </div>
      )}

      {/* Submit Button */}
      <div style={{ bottom: 0, left: 0, right: 0, background: "#fff", borderTop: "1px solid #e5e7eb", padding: 16, maxWidth: 600, margin: "0 auto" }}>
        <button
          onClick={createBooking}
          disabled={isBookingDisabled}
          style={{
            width: "100%",
            height: 52,
            background: isBookingDisabled ? "#94a3b8" : "#2F50FF",
            color: "#fff",
            border: "none",
            borderRadius: 12,
            fontWeight: 700,
            fontSize: 16,
            cursor: isBookingDisabled ? "not-allowed" : "pointer",
          }}
        >
          {loading ? <><span style={{ width: 18, height: 18, border: "2px solid rgba(255,255,255,0.4)", borderTopColor: "#fff", borderRadius: "50%", animation: "spin 0.7s linear infinite", display: "inline-block", marginRight: 8 }} /> Creating Booking...</> : `Book Now • ₹${(parseFloat(selectedVehicle?.total_amount || "0")).toFixed(2)}`}
        </button>
      </div>

      <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
    </div>
  );
}