// Get Google Maps API key from environment variables
export const GOOGLE_MAPS_API_KEY =
  import.meta.env.VITE_GOOGLE_MAP_KEY || "";

export const DEFAULT_CENTER = {
  lat: 23.0225,
  lng: 72.5714,
};



// ========================================
// PRODUCT SIZES
// ========================================

export const PRODUCT_SIZES = [
  {
    id: "s1",
    label: "1200×1800",
    weightPerUnit: 500,
  },
  {
    id: "s2",
    label: "1000×1500",
    weightPerUnit: 350,
  },
  {
    id: "s3",
    label: "800×1200",
    weightPerUnit: 200,
  },
  {
    id: "s4",
    label: "500×800",
    weightPerUnit: 100,
  },
  {
    id: "s5",
    label: "Small Box",
    weightPerUnit: 25,
  },
];



// ========================================
// VEHICLES
// ========================================

export const VEHICLES = [
  {
    id: "bike",
    name: "Bike",
    image: "🏍️",
    maxWeight: 25,
    basefare: 40,
    perKm: 8,
    eta: "5 mins",
    desc: "Best for documents & small parcels",
    dims: "25 kg",
  },

  {
    id: "scooter",
    name: "Scooter",
    image: "🛵",
    maxWeight: 50,
    basefare: 60,
    perKm: 10,
    eta: "8 mins",
    desc: "Good for medium deliveries",
    dims: "50 kg",
    isNew: true,
  },

  {
    id: "auto",
    name: "Auto Rickshaw",
    image: "🛺",
    maxWeight: 300,
    basefare: 120,
    perKm: 14,
    eta: "12 mins",
    desc: "Ideal for bulk packages",
    dims: "300 kg",
  },

  {
    id: "mini_truck",
    name: "Mini Truck",
    image: "🚐",
    maxWeight: 800,
    basefare: 220,
    perKm: 18,
    eta: "15 mins",
    desc: "Perfect for heavy goods",
    dims: "800 kg",
  },

  {
    id: "pickup",
    name: "Pickup Truck",
    image: "🚚",
    maxWeight: 1500,
    basefare: 350,
    perKm: 22,
    eta: "18 mins",
    desc: "Large delivery vehicle",
    dims: "1500 kg",
  },

  {
    id: "large_truck",
    name: "Large Truck",
    image: "🚛",
    maxWeight: 5000,
    basefare: 600,
    perKm: 30,
    eta: "25 mins",
    desc: "Industrial & warehouse shifting",
    dims: "5000 kg",
  },
];

export type Vehicle = typeof VEHICLES[number];



// ========================================
// LOCATION TYPES
// ========================================

export interface LocationPoint {
  address: string;
  label?: string;
  lat: number;
  lng: number;
  personName: string;
  personPhone: string;
  houseApt?: string;
}



// ========================================
// ORDER PRODUCT
// ========================================

export interface OrderProduct {
  sizeId: string;
  sizeLabel: string;
  qty: number;
  weightEach: number;
  totalWeight: number;
}



// ========================================
// ORDER
// ========================================

export interface Order {
  id: string;
  date: string;

  status: 1 | 2 | 3 | 4 | 5 | 6;

  statusLabel: string;

  from: LocationPoint;
  to: LocationPoint;

  vehicle: string;

  products: OrderProduct[];

  totalWeight: number;

  distance: number;

  fare: {
    tripFare: number;
    fareWithoutTax: number;
    cgst: number;
    sgst: number;
    rounding: number;
    total: number;
  };

  paymentMethod: "Online" | "Online" | "UPI";

  paymentStatus: "Paid" | "Pending";

  crn: string;

  driverName: string;
  driverPhone: string;
  driverVehicleNo: string;
  driverRating: number;

  coins: number;

  rating: number | null;
}



// ========================================
// STATUS LABELS
// ========================================

const STATUS_LABELS: Record<number, string> = {
  1: "Searching Driver",
  2: "Driver Assigned",
  3: "Reached Pickup Location",
  4: "Out for Delivery",
  5: "Reached Delivery Location",
  6: "Completed",
};



// ========================================
// MOCK ORDER GENERATOR
// ========================================

function mk(
  i: number,
  daysAgo: number,
  status: 1 | 2 | 3 | 4 | 5 | 6,
  vehicle: string,
  total: number,
  totalWeight: number
): Order {

  const d = new Date();

  d.setDate(d.getDate() - daysAgo);

  return {
    id: `AGL-${String(10000 + i).padStart(5, "0")}`,

    date: d.toISOString(),

    status,

    statusLabel: STATUS_LABELS[status],

    from: {
      address:
        "C-1103 Shree Sanidhya Flora, Shela, Ahmedabad, Gujarat",
      label: "Home",
      lat: 23.0525,
      lng: 72.5024,
      personName: "Vraj Pancholi",
      personPhone: "6359492661",
    },

    to: {
      address:
        "Sarveshwar Tower, Thaltej, Ahmedabad, Gujarat",
      label: "Office",
      lat: 23.0825,
      lng: 72.5324,
      personName: "Sohini",
      personPhone: "8320522754",
    },

    vehicle,

    products: [
      {
        sizeId: "s1",
        sizeLabel: "1200×1800",
        qty: 10,
        weightEach: 500,
        totalWeight: 5000,
      },
    ],

    totalWeight,

    distance: 8.5,

    fare: {
      tripFare: total - 0.5,
      fareWithoutTax: total - 0.5,
      cgst: 0,
      sgst: 0,
      rounding: 0.5,
      total,
    },

    paymentMethod: i % 2 === 0 ? "Online" : "Online",

    paymentStatus: status === 6 ? "Paid" : "Pending",

    crn: `CRN${1129316000 + i}`,

    driverName: "Ramesh Kumar",

    driverPhone: "+91 94265 11234",

    driverVehicleNo: "GJ-01-AB-7894",

    driverRating: 4.9,

    coins: 25,

    rating: status === 6 ? 5 : null,
  };
}



// ========================================
// MOCK ORDERS
// ========================================

export const MOCK_ORDERS: Order[] = [
  mk(1, 90, 6, "Pickup Truck", 3680, 5000),

  mk(2, 60, 4, "Mini Truck", 2250, 800),

  mk(3, 45, 3, "Auto Rickshaw", 860, 200),

  mk(4, 20, 2, "Bike", 180, 20),

  mk(5, 10, 1, "Scooter", 250, 40),

  mk(6, 5, 5, "Mini Truck", 1420, 700),

  mk(7, 2, 6, "Pickup Truck", 4250, 1500),

  mk(8, 1, 4, "Large Truck", 7200, 5000),
];



// ========================================
// SAVED ADDRESS
// ========================================

export interface SavedAddress {
  id: string;

  label: string;

  personName: string;

  personPhone: string;

  houseApt: string;

  fullAddress: string;

  type: "home" | "shop" | "warehouse" | "other";

  lat: number;

  lng: number;
}



// ========================================
// MOCK ADDRESSES
// ========================================
export const MOCK_ADDRESSES: SavedAddress[] = [
  {
    id: "a1",

    label: "Home",

    personName: "John Doe",

    personPhone: "8320099260",

    houseApt: "Flat 101",

    fullAddress:
      "Sunrise Residency, Satellite Road, Ahmedabad, Gujarat",

    type: "home",

    lat: 23.0300,

    lng: 72.5800,
  },

  {
    id: "a2",

    label: "Office",

    personName: "Emily Smith",

    personPhone: "9123456780",

    houseApt: "3rd Floor, Office 305",

    fullAddress:
      "Business Hub Tower, SG Highway, Ahmedabad, Gujarat",

    type: "shop",

    lat: 23.0450,

    lng: 72.5300,
  },

  {
    id: "a3",

    label: "Warehouse",

    personName: "Michael Johnson",

    personPhone: "9988776655",

    houseApt: "Warehouse B12",

    fullAddress:
      "Logistics Park, Narol Industrial Area, Ahmedabad, Gujarat",

    type: "warehouse",

    lat: 22.9800,

    lng: 72.6100,
  },

  {
    id: "a4",

    label: "Shop",

    personName: "Sophia Brown",

    personPhone: "9012345678",

    houseApt: "Shop No. 22",

    fullAddress:
      "City Center Mall, Prahlad Nagar, Ahmedabad, Gujarat",

    type: "shop",

    lat: 23.0120,

    lng: 72.5100,
  },

  {
    id: "a5",

    label: "Other",

    personName: "David Wilson",

    personPhone: "9090909090",

    houseApt: "Near Main Gate",

    fullAddress:
      "Green Valley Society, Bopal, Ahmedabad, Gujarat",

    type: "other",

    lat: 23.0400,

    lng: 72.4700,
  },
];

// ========================================
// NOTIFICATIONS
// ========================================

export interface Notification {
  id: string;

  title: string;

  message: string;

  time: string;

  read: boolean;

  type: "order" | "payment" | "promo" | "system";
}



export const MOCK_NOTIFICATIONS: Notification[] = [
  {
    id: "n1",
    title: "Order Delivered 🎉",
    message:
      "Your order AGL-10001 has been delivered successfully.",
    time: "2 hours ago",
    read: false,
    type: "order",
  },

  {
    id: "n2",
    title: "Driver Assigned",
    message:
      "Ramesh Kumar is coming for pickup.",
    time: "4 hours ago",
    read: false,
    type: "order",
  },

  {
    id: "n3",
    title: "Payment Received",
    message:
      "₹3680 received successfully.",
    time: "1 day ago",
    read: true,
    type: "payment",
  },

  {
    id: "n4",
    title: "Refer & Earn ₹200",
    message:
      "Invite your friends and earn rewards.",
    time: "2 days ago",
    read: true,
    type: "promo",
  },

  {
    id: "n5",
    title: "Welcome to AG Logy",
    message:
      "Book your first delivery in seconds.",
    time: "5 days ago",
    read: true,
    type: "system",
  },
];



// ========================================
// USER
// ========================================

export const DEFAULT_USER = {
  id: "USR001",

  firstName: "Vraj",

  lastName: "Pancholi",

  mobile: "6359492661",

  email: "vrajpancholi03@gmail.com",

  emailVerified: false,

  address:
    "C-1103 Shree Sanidhya Flora, Shela, Ahmedabad",

  pincode: "380058",

  coins: 250,

  referralCode: "AGLOGY2026",

  referralCount: 12,

  referralEarnings: 2400,
};

export type AppUser = typeof DEFAULT_USER;

export interface Transaction {
  id: string;
  orderId: string;
  date: string;
  amount: number;
  method: "Online" | "Online" | "UPI";
  status: "Paid" | "Pending" | "Refunded";
  note: string;
}

export const MOCK_TRANSACTIONS: Transaction[] = [
  { id: "T10010", orderId: "AGL-10010", date: new Date(Date.now() - 2 * 86400000).toISOString(), amount: 134, method: "Online", status: "Paid", note: "Delivery payment" },
  { id: "T10009", orderId: "AGL-10009", date: new Date(Date.now() - 5 * 86400000).toISOString(), amount: 622, method: "Cash", status: "Paid", note: "Delivery payment" },
  { id: "T10008", orderId: "AGL-10008", date: new Date(Date.now() - 10 * 86400000).toISOString(), amount: 114, method: "UPI", status: "Paid", note: "Delivery payment" },
  { id: "T10007", orderId: "AGL-10007", date: new Date(Date.now() - 15 * 86400000).toISOString(), amount: 412, method: "Online", status: "Paid", note: "Delivery payment" },
  { id: "T10006", orderId: "AGL-10006", date: new Date(Date.now() - 20 * 86400000).toISOString(), amount: 142, method: "Cash", status: "Paid", note: "Delivery payment" },
  { id: "T10005", orderId: "AGL-10005", date: new Date(Date.now() - 30 * 86400000).toISOString(), amount: 218, method: "UPI", status: "Paid", note: "Delivery payment" },
  { id: "TR001", orderId: "AGL-10003", date: new Date(Date.now() - 45 * 86400000).toISOString(), amount: 50, method: "Online", status: "Refunded", note: "Cancelled order refund" },
];