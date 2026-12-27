"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, ArrowLeft, ArrowRight, ArrowUpRight, Bell, CalendarDays,
  Check, CheckCircle2, ChevronDown, ChevronRight, CreditCard,
  Download, Headphones, LayoutDashboard, LogOut, Menu, MessageCircle,
  Search, Settings, ShieldCheck, SlidersHorizontal, Star,
  TrendingUp, Users, Wallet, Wrench, X, MapPin, Plus, CircleHelp,
  ClipboardList, BadgeCheck, CalendarCheck, FileText,
  UserRound, Home, ChartNoAxesCombined, Tag
} from "lucide-react";
import {
  AddressItem,
  apiFetch,
  AuthUser,
  BookingItem,
  CategoryItem,
  clearAuth,
  formatInr,
  getStoredAuth,
  ProviderSearchResult,
  saveAuth,
} from "@/lib/api";

type Role = "Customer" | "Provider" | "Admin";
type Screen = { id: string; label: string; group: string; icon: any; description: string };

const screens: Record<Role, Screen[]> = {
  Customer: [
    {id:"welcome",label:"Home",group:"Discover",icon:Home,description:"Find trusted professionals for every task."},
    {id:"categories",label:"Categories & services",group:"Discover",icon:Wrench,description:"Explore services by category."},
    {id:"providers",label:"Find providers",group:"Discover",icon:Users,description:"Compare verified local professionals."},
    {id:"provider-detail",label:"Provider details",group:"Discover",icon:BadgeCheck,description:"Review profile, pricing and availability."},
    {id:"booking",label:"Book a service",group:"Booking",icon:CalendarDays,description:"Choose the service, address and time."},
    {id:"checkout",label:"Payment & checkout",group:"Booking",icon:CreditCard,description:"Review your order and payment."},
    {id:"tracking",label:"Booking tracking",group:"Booking",icon:Activity,description:"Follow your service from request to completion."},
    {id:"my-bookings",label:"My bookings",group:"Booking",icon:ClipboardList,description:"Manage upcoming and previous bookings."},
    {id:"reviews",label:"Reviews & ratings",group:"Account",icon:Star,description:"Share feedback after a completed service."},
    {id:"assistant",label:"AI service assistant",group:"Account",icon:MessageCircle,description:"Describe what you need in natural language."},
    {id:"profile",label:"Profile & settings",group:"Account",icon:UserRound,description:"Manage personal information and addresses."},
    {id:"login",label:"Login / signup",group:"Account",icon:ShieldCheck,description:"Secure access with phone OTP."},
  ],
  Provider: [
    {id:"provider-dashboard",label:"Dashboard",group:"Workspace",icon:LayoutDashboard,description:"Your bookings, earnings and performance."},
    {id:"requests",label:"Booking requests",group:"Workspace",icon:ClipboardList,description:"Accept or decline incoming work."},
    {id:"services",label:"Services & pricing",group:"Workspace",icon:Tag,description:"Manage your service menu and rates."},
    {id:"availability",label:"Availability",group:"Workspace",icon:CalendarDays,description:"Manage working hours and time off."},
    {id:"verification",label:"Document verification",group:"Onboarding",icon:ShieldCheck,description:"Submit identity and business documents."},
    {id:"earnings",label:"Earnings & payouts",group:"Workspace",icon:Wallet,description:"Track earnings, fees and settlements."},
  ],
  Admin: [
    {id:"overview",label:"Overview",group:"Management",icon:LayoutDashboard,description:"Monitor marketplace health."},
    {id:"verification-queue",label:"Provider verification",group:"Management",icon:BadgeCheck,description:"Review KYC and business documents."},
    {id:"users",label:"User management",group:"Management",icon:Users,description:"Manage customer and provider accounts."},
    {id:"catalog",label:"Category management",group:"Management",icon:Tag,description:"Maintain categories and services."},
    {id:"disputes",label:"Disputes & refunds",group:"Operations",icon:Headphones,description:"Resolve customer and provider issues."},
    {id:"commissions",label:"Commission & rules",group:"Finance",icon:CreditCard,description:"Configure category fees and promos."},
    {id:"analytics",label:"Revenue analytics",group:"Finance",icon:ChartNoAxesCombined,description:"Understand GMV and marketplace performance."},
  ],
};

interface UiProvider {
  id: string;
  name: string;
  service: string;
  rating: string;
  jobs: string;
  price: string;
  pricePaise: number;
  distance: string;
  initials: string;
  color: string;
  isFeatured?: boolean;
}

interface UiBooking {
  id: string;
  service: string;
  provider: string;
  date: string;
  status: string;
  amount: string;
  amountPaise: number;
}

const TRACKING_STEPS = [
  "REQUESTED",
  "PROVIDER_ACCEPTED",
  "CONFIRMED",
  "PROVIDER_EN_ROUTE",
  "IN_PROGRESS",
  "COMPLETED",
];

function Avatar({name, color="blue", initials}:{name:string;color?:string;initials?:string}) {
  return <div className={`avatar ${color}`}>{initials || name.split(" ").map(x=>x[0]).slice(0,2).join("").toUpperCase()}</div>;
}
function Pill({children, tone="blue"}:{children:React.ReactNode;tone?:string}) {
  return <span className={`pill ${tone}`}>{children}</span>;
}
function Metric({label,value,change,icon:Icon}:{label:string;value:string;change:string;icon:any}) {
  return <div className="metric"><div className="metric-top"><span>{label}</span><span className="metric-icon"><Icon size={17}/></span></div><strong>{value}</strong><small><span className="positive"><ArrowUpRight size={13}/>{change}</span></small></div>;
}
function Button({children,onClick,variant="primary",small=false}:{children:React.ReactNode;onClick?:()=>void;variant?:string;small?:boolean}) {
  return <button onClick={onClick} className={`btn ${variant} ${small?"small":""}`}>{children}</button>;
}

function mapRoleToUi(role?: AuthUser["role"]): Role {
  if (role === "PROVIDER") return "Provider";
  if (role === "ADMIN" || role === "SUPPORT") return "Admin";
  return "Customer";
}

function normalizePhone(raw: string): string | null {
  const cleaned = raw.replace(/[\s-]+/g, "");
  if (/^\+91\d{10}$/.test(cleaned)) return cleaned;
  if (/^91\d{10}$/.test(cleaned)) return `+${cleaned}`;
  if (/^\d{10}$/.test(cleaned)) return `+91${cleaned}`;
  return null;
}

export default function ServiceHub() {
  const searchRef = useRef<HTMLInputElement>(null);
  const topbarRef = useRef<HTMLElement>(null);

  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [role,setRole] = useState<Role>("Customer");
  const [screen,setScreen] = useState("welcome");
  const [historyStack, setHistoryStack] = useState<Array<{ role: Role; screen: string }>>([]);
  const [sidebarOpen,setSidebarOpen] = useState(false);
  const [search,setSearch] = useState("");
  const [activeCategorySlug, setActiveCategorySlug] = useState("");
  const [showSearchMenu, setShowSearchMenu] = useState(false);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [notifications, setNotifications] = useState([
    { id: "n1", title: "Welcome to ServiceHub", detail: "Sign in with OTP (+919876543210) to book & track services.", unread: true, targetScreen: "login" },
    { id: "n2", title: "6 Verified Providers Ready", detail: "Browse Electrician, Plumber, Cleaning & AC pros.", unread: true, targetScreen: "providers" },
  ]);
  const [toast,setToast] = useState("");

  // Live API data state
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [providersList, setProvidersList] = useState<UiProvider[]>([]);
  const [bookings, setBookings] = useState<UiBooking[]>([]);
  const [trackedBookingId, setTrackedBookingId] = useState<string>("");
  const [addresses, setAddresses] = useState<AddressItem[]>([]);
  const [selectedProvider,setSelectedProvider] = useState<UiProvider | null>(null);
  const [selectedServiceId, setSelectedServiceId] = useState("");
  const [service,setService] = useState("");
  const [selectedServicePricePaise, setSelectedServicePricePaise] = useState(24900);
  const [date,setDate] = useState("2026-12-26");
  const [time,setTime] = useState("10:00 AM");
  const [addressId,setAddressId] = useState("");
  const [promoCode, setPromoCode] = useState("");
  const [discountPaise, setDiscountPaise] = useState(0);
  const [rating,setRating] = useState(5);
  const [review,setReview] = useState("");
  const [selectedReviewBookingId, setSelectedReviewBookingId] = useState("");

  // Profile edit & address form
  const [profileName, setProfileName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [newAddrLabel, setNewAddrLabel] = useState("Home");
  const [newAddrLine1, setNewAddrLine1] = useState("");

  // Auth OTP & Sign Up state
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [otpPhone, setOtpPhone] = useState("+919876543210");
  const [otpRole, setOtpRole] = useState<"CUSTOMER" | "PROVIDER">("CUSTOMER");
  const [otpCode, setOtpCode] = useState("");
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [signupName, setSignupName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupCity, setSignupCity] = useState("Bengaluru");
  const [signupAddress, setSignupAddress] = useState("");
  const [signupBusiness, setSignupBusiness] = useState("");
  const [signupRadiusKm, setSignupRadiusKm] = useState("10");

  // AI Assistant state
  const [chat,setChat] = useState("");
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [messages,setMessages] = useState<string[]>(["Hi! I'm your ServiceHub AI assistant. Try: \"I need an electrician for a fan repair tomorrow\""]);
  const [pendingDraft, setPendingDraft] = useState<{
    providerId: string;
    providerName: string;
    serviceId: string;
    serviceName: string;
    pricePaise: number;
    addressId: string | null;
    scheduledAt: string;
  } | null>(null);

  // Provider state
  const [providerProfile, setProviderProfile] = useState<{
    id: string;
    businessName: string;
    verificationStatus: string;
    documents?: Array<{ id: string; docType: string; fileUrl: string; status: string }>;
    providerServices: Array<{ id: string; pricePaise: number; service: { id: string; name: string; unit: string } }>;
    workingHours: Array<{ dayOfWeek: number; startTime: string; endTime: string; isOpen: boolean }>;
  } | null>(null);
  const [docType, setDocType] = useState("AADHAAR");
  const [docUrl, setDocUrl] = useState("https://example.com/kyc-doc.pdf");
  const [provServiceId, setProvServiceId] = useState("");
  const [provPriceInr, setProvPriceInr] = useState("299");
  const [workStart, setWorkStart] = useState("09:00");
  const [workEnd, setWorkEnd] = useState("18:00");

  // Admin state
  const [adminAnalytics, setAdminAnalytics] = useState<{
    gmvPaise: number;
    totalBookings: number;
    verifiedProviders: number;
    takeRatePct: number;
    commissionPaise: number;
    providerEarningsPaise: number;
  } | null>(null);
  const [pendingProviders, setPendingProviders] = useState<Array<{ id: string; businessName: string; city: string; documents: unknown[] }>>([]);
  const [disputes, setDisputes] = useState<Array<{ id: string; reason: string; status: string; raisedBy: string; booking: { id: string } }>>([]);
  const [adminUsers, setAdminUsers] = useState<Array<{ id: string; phone: string; name: string | null; role: string; status: string }>>([]);

  const [filter,setFilter] = useState("All");
  const [sortBy, setSortBy] = useState("featured");
  const [commission,setCommission] = useState("15");
  const [commissionCatId, setCommissionCatId] = useState("");

  const notify = (message:string) => { setToast(message); window.setTimeout(()=>setToast(""),3400); };
  const go = (id:string) => {
    if (id !== screen) {
      setHistoryStack((prev) => [...prev, { role, screen }]);
      if (typeof window !== "undefined") {
        window.history.pushState({ role, screen: id }, "");
      }
    }
    setScreen(id);
    setSidebarOpen(false);
    setShowSearchMenu(false);
    setShowNotifMenu(false);
    setShowUserMenu(false);
  };

  const goBack = () => {
    if (historyStack.length === 0) return;
    const prev = historyStack[historyStack.length - 1];
    setHistoryStack((stack) => stack.slice(0, -1));
    setRole(prev.role);
    setScreen(prev.screen);
    setSidebarOpen(false);
  };

  // Sync browser Back button with in-app history
  useEffect(() => {
    const onPopState = () => {
      setHistoryStack((stack) => {
        if (stack.length === 0) return stack;
        const prev = stack[stack.length - 1];
        setRole(prev.role);
        setScreen(prev.screen);
        return stack.slice(0, -1);
      });
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Close popovers on outside click & support Cmd+K
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
        setShowSearchMenu(true);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (topbarRef.current && !topbarRef.current.contains(e.target as Node)) {
        setShowSearchMenu(false);
        setShowNotifMenu(false);
        setShowUserMenu(false);
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClickOutside);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onClickOutside);
    };
  }, []);

  async function loadProviders(categorySlug = "") {
    try {
      const qs = new URLSearchParams({ lat: "12.9716", lng: "77.5946" });
      if (categorySlug) qs.set("categorySlug", categorySlug);
      const rows = await apiFetch<ProviderSearchResult[]>(`/providers/search?${qs.toString()}`);
      const mapped: UiProvider[] = rows.map((r, idx) => ({
        id: r.providerId,
        name: r.businessName,
        service: r.bio ?? r.city,
        rating: r.ratingAvg.toFixed(1),
        jobs: `${r.ratingCount} reviews`,
        price: `From ${formatInr(r.minPricePaise)}`,
        pricePaise: r.minPricePaise,
        distance: `${(r.distanceMeters / 1000).toFixed(1)} km`,
        initials: r.businessName.split(" ").map((w) => w[0]).slice(0, 2).join(""),
        color: ["blue", "green", "purple"][idx % 3],
        isFeatured: r.isFeatured,
      }));
      setProvidersList(mapped);
      if (mapped.length > 0 && !selectedProvider) {
        setSelectedProvider(mapped[0]);
      }
    } catch {
      // Ignore transient load error
    }
  }

  // Load public catalog & PostGIS providers on mount
  useEffect(() => {
    const stored = getStoredAuth();
    if (stored.user) {
      setAuthUser(stored.user);
      setProfileName(stored.user.name ?? "");
      setProfileEmail(stored.user.email ?? "");
      const uiRole = mapRoleToUi(stored.user.role);
      setRole(uiRole);
    }

    apiFetch<CategoryItem[]>("/catalog/categories")
      .then((cats) => {
        setCategories(cats);
        if (cats[0]) setCommissionCatId(cats[0].id);
        if (cats[0]?.services[0]) {
          setSelectedServiceId(cats[0].services[0].id);
          setProvServiceId(cats[0].services[0].id);
          setService(cats[0].services[0].name);
          setSelectedServicePricePaise(cats[0].services[0].basePricePaise);
        }
      })
      .catch(() => {});

    loadProviders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function refreshAuthedData(user: AuthUser) {
    try {
      const bList = await apiFetch<BookingItem[]>("/bookings");
      const mappedBookings: UiBooking[] = bList.map((b) => ({
        id: b.id,
        service: b.service?.name ?? "Service",
        provider: b.provider?.businessName ?? "Provider",
        date: new Date(b.scheduledAt).toLocaleString(),
        status: b.status,
        amount: formatInr(b.totalAmountPaise),
        amountPaise: b.totalAmountPaise,
      }));
      setBookings(mappedBookings);
      if (mappedBookings[0] && !trackedBookingId) {
        setTrackedBookingId(mappedBookings[0].id);
      }
      const completed = mappedBookings.find((b) => b.status === "COMPLETED" || b.status === "SETTLED");
      if (completed) setSelectedReviewBookingId(completed.id);

      if (user.role === "CUSTOMER") {
        let addrList = await apiFetch<AddressItem[]>("/users/me/addresses");
        if (addrList.length === 0) {
          const created = await apiFetch<AddressItem>("/users/me/addresses", {
            method: "POST",
            body: JSON.stringify({
              label: "Home",
              line1: "12 MG Road",
              city: "Bengaluru",
              pincode: "560001",
              latitude: 12.9716,
              longitude: 77.5946,
              isDefault: true,
            }),
          });
          addrList = [created];
        }
        setAddresses(addrList);
        setAddressId(addrList[0].id);
      }

      if (user.role === "PROVIDER") {
        const prof = await apiFetch<typeof providerProfile>("/providers/me").catch(() => null);
        setProviderProfile(prof);
      }

      if (user.role === "ADMIN" || user.role === "SUPPORT") {
        const [stats, pend, disp, usersList] = await Promise.all([
          apiFetch<typeof adminAnalytics>("/admin/analytics"),
          apiFetch<typeof pendingProviders>("/providers/admin/pending"),
          apiFetch<typeof disputes>("/admin/disputes"),
          apiFetch<typeof adminUsers>("/users"),
        ]);
        setAdminAnalytics(stats);
        setPendingProviders(pend);
        setDisputes(disp);
        setAdminUsers(usersList);
      }
    } catch {
      // Token may be expired
    }
  }

  useEffect(() => {
    if (authUser) {
      refreshAuthedData(authUser);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUser]);

  const currentScreens = screens[role];
  const current = currentScreens.find(s=>s.id===screen) || currentScreens[0];
  const grouped = useMemo(()=>currentScreens.reduce((acc,s)=>{(acc[s.group] ||= []).push(s);return acc;},{} as Record<string,Screen[]>),[currentScreens]);

  const sortedProviders = useMemo(() => {
    const filtered = providersList.filter((p) =>
      (p.name + " " + p.service).toLowerCase().includes(search.toLowerCase()),
    );
    if (sortBy === "rating") return [...filtered].sort((a, b) => Number(b.rating) - Number(a.rating));
    if (sortBy === "price") return [...filtered].sort((a, b) => a.pricePaise - b.pricePaise);
    return filtered;
  }, [providersList, search, sortBy]);

  const matchedScreens = search.trim()
    ? currentScreens.filter((s) => (s.label + " " + s.description).toLowerCase().includes(search.toLowerCase()))
    : [];
  const unreadCount = notifications.filter((n) => n.unread).length;

  async function handleSendOtp(phoneOverride?: string, roleOverride?: "CUSTOMER" | "PROVIDER") {
    try {
      const normalized = normalizePhone(phoneOverride ?? otpPhone);
      if (!normalized) {
        notify("Please enter a valid 10-digit mobile number (e.g. 9876543210 or +919876543210).");
        return;
      }
      setOtpPhone(normalized);
      const targetRole = roleOverride ?? otpRole;
      const res = await apiFetch<{ message: string; devOtp?: string }>("/auth/otp/request", {
        method: "POST",
        body: JSON.stringify({ phone: normalized, role: targetRole }),
      });
      if (res.devOtp) {
        setDevOtpHint(res.devOtp);
        setOtpCode(res.devOtp);
        notify(`OTP ready: ${res.devOtp}`);
      } else {
        notify("OTP sent to your phone.");
      }
    } catch (err) {
      notify((err as Error).message);
    }
  }

  async function handleVerifyOtp(phoneOverride?: string, otpOverride?: string, roleOverride?: "CUSTOMER" | "PROVIDER") {
    try {
      const normalized = normalizePhone(phoneOverride ?? otpPhone);
      if (!normalized) {
        notify("Please enter a valid 10-digit mobile number.");
        return;
      }
      const code = otpOverride ?? otpCode;
      const targetRole = roleOverride ?? otpRole;
      const res = await apiFetch<{ accessToken: string; refreshToken: string; user: AuthUser }>("/auth/otp/verify", {
        method: "POST",
        body: JSON.stringify({ phone: normalized, otp: code, role: targetRole, deviceInfo: "ServiceHub-Web" }),
      });

      let signedInUser = res.user;
      saveAuth(res.accessToken, res.refreshToken, signedInUser);

      // Save role-specific Sign Up details if in signup mode
      if (!otpOverride && authMode === "signup") {
        if (signupName.trim() || signupEmail.trim()) {
          signedInUser = await apiFetch<AuthUser>("/users/me", {
            method: "PATCH",
            body: JSON.stringify({
              ...(signupName.trim() ? { name: signupName.trim() } : {}),
              ...(signupEmail.trim() ? { email: signupEmail.trim() } : {}),
            }),
          }).catch(() => signedInUser);
          saveAuth(res.accessToken, res.refreshToken, signedInUser);
        }

        if (targetRole === "CUSTOMER" && signupAddress.trim()) {
          await apiFetch("/users/me/addresses", {
            method: "POST",
            body: JSON.stringify({
              label: "Home",
              line1: signupAddress.trim(),
              city: signupCity.trim() || "Bengaluru",
              pincode: "560001",
              latitude: 12.9716,
              longitude: 77.5946,
              isDefault: true,
            }),
          }).catch(() => {});
        } else if (targetRole === "PROVIDER" && signupBusiness.trim()) {
          await apiFetch("/providers/profile", {
            method: "POST",
            body: JSON.stringify({
              businessName: signupBusiness.trim(),
              city: signupCity.trim() || "Bengaluru",
              serviceRadiusKm: Number(signupRadiusKm) || 10,
              latitude: 12.9716,
              longitude: 77.5946,
            }),
          }).catch(() => {});
        }
      }

      setAuthUser(signedInUser);
      setProfileName(signedInUser.name ?? "");
      setProfileEmail(signedInUser.email ?? "");
      const nextRole = mapRoleToUi(signedInUser.role);
      setRole(nextRole);
      setNotifications((prev) => [
        { id: `login-${Date.now()}`, title: `Signed in as ${signedInUser.role}`, detail: signedInUser.phone, unread: true, targetScreen: nextRole === "Admin" ? "overview" : nextRole === "Provider" ? "provider-dashboard" : "my-bookings" },
        ...prev,
      ]);
      notify(`Welcome ${signedInUser.name ?? signedInUser.phone}!`);
      go(nextRole === "Admin" ? "overview" : nextRole === "Provider" ? "provider-dashboard" : "welcome");
    } catch (err) {
      notify((err as Error).message);
    }
  }

  async function quickDemoLogin(phone: string, targetRole: "CUSTOMER" | "PROVIDER") {
    setOtpPhone(phone);
    setOtpRole(targetRole);
    try {
      const res = await apiFetch<{ devOtp?: string }>("/auth/otp/request", {
        method: "POST",
        body: JSON.stringify({ phone, role: targetRole }),
      });
      if (res.devOtp) {
        await handleVerifyOtp(phone, res.devOtp, targetRole);
      }
    } catch (err) {
      notify((err as Error).message);
    }
  }

  function handleSignOut() {
    clearAuth();
    setAuthUser(null);
    setBookings([]);
    setAddresses([]);
    setProviderProfile(null);
    setAdminAnalytics(null);
    setRole("Customer");
    setScreen("login");
    setDevOtpHint(null);
    setOtpCode("");
    notify("Signed out successfully.");
  }

  async function handleApplyPromo() {
    if (!promoCode.trim()) return;
    try {
      const res = await apiFetch<{ code: string; discountPaise: number }>("/growth/promos/validate", {
        method: "POST",
        body: JSON.stringify({ code: promoCode.trim(), baseAmountPaise: selectedServicePricePaise }),
      });
      setDiscountPaise(res.discountPaise);
      notify(`${res.code} applied! Saved ${formatInr(res.discountPaise)}`);
    } catch (err) {
      setDiscountPaise(0);
      notify((err as Error).message);
    }
  }

  async function addBooking() {
    if (!authUser) {
      notify("Please sign in with OTP first to create a live booking.");
      go("login");
      return;
    }
    if (!selectedProvider || !selectedServiceId) {
      notify("Please select a provider and service.");
      return;
    }
    try {
      const scheduledAt = new Date(`${date}T10:00:00`).toISOString();
      const created = await apiFetch<BookingItem>("/bookings", {
        method: "POST",
        body: JSON.stringify({
          providerId: selectedProvider.id,
          serviceId: selectedServiceId,
          addressId,
          scheduledAt,
          ...(promoCode.trim() ? { promoCode: promoCode.trim() } : {}),
        }),
      });
      setNotifications((prev) => [
        { id: `bk-${Date.now()}`, title: "Booking requested", detail: `${service} with ${selectedProvider.name}`, unread: true, targetScreen: "my-bookings" },
        ...prev,
      ]);
      setTrackedBookingId(created.id);
      setPromoCode("");
      setDiscountPaise(0);
      await refreshAuthedData(authUser);
      go("tracking");
      notify("Booking created! Waiting for provider acceptance.");
    } catch (err) {
      notify((err as Error).message);
    }
  }

  async function handleBookingAction(bookingId: string, targetStatus: string) {
    try {
      await apiFetch(`/bookings/${bookingId}/transition`, {
        method: "PATCH",
        body: JSON.stringify({ targetStatus }),
      });
      if (authUser) await refreshAuthedData(authUser);
      notify(`Booking updated to ${targetStatus}`);
    } catch (err) {
      notify((err as Error).message);
    }
  }

  async function handlePayBooking(bookingId: string) {
    try {
      const order = await apiFetch<{ razorpayOrderId: string; amountPaise: number }>("/payments/orders", {
        method: "POST",
        body: JSON.stringify({ bookingId }),
      });
      await apiFetch("/payments/webhooks/razorpay", {
        method: "POST",
        body: JSON.stringify({
          event: "payment.captured",
          payload: { payment: { entity: { id: `pay_ui_${Date.now()}`, order_id: order.razorpayOrderId, amount: order.amountPaise } } },
        }),
      });
      if (authUser) await refreshAuthedData(authUser);
      notify("Payment captured! Booking is now CONFIRMED.");
    } catch (err) {
      notify((err as Error).message);
    }
  }

  async function handleSendAssistant(textOverride?: string) {
    const text = (textOverride ?? chat).trim();
    if (!text) return;
    setChat("");
    setMessages((prev) => [...prev, text]);

    if (!authUser) {
      setMessages((prev) => [...prev, "Please sign in first (Login / signup) so I can check your address and prepare a booking draft."]);
      return;
    }

    try {
      const res = await apiFetch<{
        conversationId: string;
        reply: string;
        bookingDraft: typeof pendingDraft;
      }>("/assistant/chat", {
        method: "POST",
        body: JSON.stringify({
          conversationId,
          message: text,
          latitude: 12.9716,
          longitude: 77.5946,
        }),
      });
      setConversationId(res.conversationId);
      setPendingDraft(res.bookingDraft);
      setMessages((prev) => [...prev, res.reply]);
    } catch (err) {
      setMessages((prev) => [...prev, `Error: ${(err as Error).message}`]);
    }
  }

  async function handleConfirmAssistantDraft() {
    if (!pendingDraft || !conversationId || !pendingDraft.addressId) {
      notify("Save a customer address first.");
      return;
    }
    try {
      await apiFetch("/assistant/confirm", {
        method: "POST",
        body: JSON.stringify({
          conversationId,
          providerId: pendingDraft.providerId,
          serviceId: pendingDraft.serviceId,
          addressId: pendingDraft.addressId,
          scheduledAt: pendingDraft.scheduledAt,
        }),
      });
      setPendingDraft(null);
      if (authUser) await refreshAuthedData(authUser);
      notify("AI Booking Draft confirmed!");
      go("my-bookings");
    } catch (err) {
      notify((err as Error).message);
    }
  }

  const statusTone = (s:string) => (s==="COMPLETED"||s==="SETTLED")?"green":(s.includes("CANCEL")||s==="REJECTED"||s==="DISPUTED"||s==="REFUNDED")?"red":s==="REQUESTED"?"amber":"blue";
  const displayName = authUser?.name || authUser?.phone || (role==="Customer"?"Guest Customer":role==="Provider"?"Provider Guest":"Admin Guest");

  const header = <header className="topbar" ref={topbarRef}>
    <button className="icon-btn mobile-menu" onClick={()=>setSidebarOpen(!sidebarOpen)}><Menu size={20}/></button>
    <div className="crumb"><span>{role} workspace</span><ChevronRight size={14}/><strong>{current.label}</strong></div>
    <div className="top-actions">
      <div className="dropdown-anchor">
        <div className="top-search">
          <Search size={16}/>
          <input
            ref={searchRef}
            placeholder="Search screens or providers..."
            value={search}
            onFocus={()=>setShowSearchMenu(true)}
            onChange={e=>{setSearch(e.target.value); setShowSearchMenu(true);}}
          />
          <kbd>⌘ K</kbd>
        </div>
        {showSearchMenu && search.trim().length > 0 && (
          <div className="popover search-popover">
            <div className="popover-head">
              <span>Search results</span>
              <button className="text-link" onClick={()=>setShowSearchMenu(false)}>Close</button>
            </div>
            {matchedScreens.map((s) => (
              <button key={s.id} className="popover-item" onClick={()=>{go(s.id); setSearch("");}}>
                <b>{s.label}</b>
                <small>Screen · {s.group}</small>
              </button>
            ))}
            {sortedProviders.map((p) => (
              <button key={p.id} className="popover-item" onClick={()=>{setSelectedProvider(p); go("provider-detail"); setSearch("");}}>
                <b>{p.name}</b>
                <small>{p.price} · {p.distance}</small>
              </button>
            ))}
            {matchedScreens.length === 0 && sortedProviders.length === 0 && (
              <div className="popover-item"><small>No matching screens or providers</small></div>
            )}
          </div>
        )}
      </div>

      <div className="dropdown-anchor">
        <button className="icon-btn" onClick={()=>{setShowNotifMenu(!showNotifMenu); setShowSearchMenu(false); setShowUserMenu(false);}} title="Notifications">
          <Bell size={18}/>
          {unreadCount > 0 && <i/>}
        </button>
        {showNotifMenu && (
          <div className="popover">
            <div className="popover-head">
              <span>Notifications ({unreadCount})</span>
              <button className="text-link" onClick={()=>setNotifications(notifications.map(n=>({...n,unread:false})))}>Mark all read</button>
            </div>
            {notifications.map((n) => (
              <button key={n.id} className="popover-item" onClick={()=>{
                setNotifications(notifications.map(x=>x.id===n.id?{...x,unread:false}:x));
                go(n.targetScreen);
              }}>
                <b>{n.unread ? "• " : ""}{n.title}</b>
                <small>{n.detail}</small>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="dropdown-anchor">
        <button className="user-chip" style={{border:0,background:"transparent",textAlign:"left",cursor:"pointer"}} onClick={()=>{setShowUserMenu(!showUserMenu); setShowNotifMenu(false); setShowSearchMenu(false);}}>
          <Avatar name={displayName} color="blue"/>
          <div><b>{displayName}</b><small>{authUser ? authUser.role : "Not signed in"}</small></div>
          <ChevronDown size={14}/>
        </button>
        {showUserMenu && (
          <div className="popover">
            <div className="popover-head">
              <span>{authUser ? authUser.phone : "Quick Sign In"}</span>
              <button className="text-link" onClick={()=>setShowUserMenu(false)}>Close</button>
            </div>
            {!authUser ? (
              <>
                <button className="popover-item" onClick={()=>{setRole("Customer"); go("login");}}>
                  <b>Sign in with your phone</b>
                  <small>Enter any mobile number for OTP</small>
                </button>
                <button className="popover-item" onClick={()=>quickDemoLogin("+919876543210","CUSTOMER")}>
                  <b>Demo Customer (+919876543210)</b>
                  <small>1-click login</small>
                </button>
                <button className="popover-item" onClick={()=>quickDemoLogin("+919900112233","PROVIDER")}>
                  <b>Demo Provider (SparkFix)</b>
                  <small>1-click login</small>
                </button>
                <button className="popover-item" onClick={()=>quickDemoLogin("+919000000001","CUSTOMER")}>
                  <b>Demo Admin (Ops Admin)</b>
                  <small>1-click login</small>
                </button>
              </>
            ) : (
              <>
                <button className="popover-item" onClick={()=>{setRole("Customer"); go("profile");}}>
                  <b>Profile &amp; settings</b>
                  <small>Edit name, email &amp; addresses</small>
                </button>
                <button className="popover-item" onClick={()=>{setRole("Customer"); go("my-bookings");}}>
                  <b>My bookings</b>
                  <small>View active &amp; past bookings</small>
                </button>
                <button className="popover-item" onClick={()=>{setShowUserMenu(false); handleSignOut();}}>
                  <b>Sign out</b>
                  <small>Clear session tokens</small>
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  </header>;

  const pageTitle = <div className="page-heading"><div>{historyStack.length>0&&<div style={{marginBottom:8}}><Button small variant="secondary" onClick={goBack}><ArrowLeft size={14}/> Back</Button></div>}<div className="eyebrow">{role} / {current.group}</div><h1>{current.label}</h1><p>{current.description}</p></div><div className="heading-actions">{role==="Customer"&&<Button onClick={()=>go("booking")}><Plus size={16}/> Book a service</Button>}{role==="Provider"&&<Button onClick={()=>go("availability")}><CalendarDays size={16}/> Manage schedule</Button>}{role==="Admin"&&<Button onClick={()=>notify("Analytics report ready.")}><Download size={16}/> Export report</Button>}</div></div>;

  const table = (headers:string[], rows:React.ReactNode[][]) => <div className="table-wrap"><table><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{r.map((c,j)=><td key={j}>{c}</td>)}</tr>)}</tbody></table></div>;
  const statCards = role==="Customer"
    ? <div className="metrics three"><Metric label="Total bookings" value={String(bookings.length)} change="Live DB" icon={CalendarCheck}/><Metric label="Completed" value={String(bookings.filter(b=>b.status==="COMPLETED"||b.status==="SETTLED").length)} change="Live DB" icon={CheckCircle2}/><Metric label="Verified providers" value={String(providersList.length)} change="PostGIS" icon={Star}/></div>
    : role==="Provider"
    ? <div className="metrics four"><Metric label="Bookings" value={String(bookings.length)} change="Live DB" icon={Wallet}/><Metric label="New requests" value={String(bookings.filter(b=>b.status==="REQUESTED").length)} change="Pending" icon={ClipboardList}/><Metric label="Completed jobs" value={String(bookings.filter(b=>b.status==="COMPLETED"||b.status==="SETTLED").length)} change="Live DB" icon={CheckCircle2}/><Metric label="Status" value={providerProfile?.verificationStatus ?? "DEMO"} change="KYC" icon={Star}/></div>
    : <div className="metrics four"><Metric label="Gross merchandise value" value={adminAnalytics ? formatInr(adminAnalytics.gmvPaise) : "₹0"} change="Live DB" icon={TrendingUp}/><Metric label="Total bookings" value={String(adminAnalytics?.totalBookings ?? 0)} change="Live DB" icon={CalendarCheck}/><Metric label="Active providers" value={String(adminAnalytics?.verifiedProviders ?? providersList.length)} change="Verified" icon={Users}/><Metric label="Platform take rate" value={`${adminAnalytics?.takeRatePct ?? 15}%`} change="Live DB" icon={CreditCard}/></div>;

  const allServices = categories.flatMap((c) => c.services.map((s) => ({ ...s, categoryName: c.name })));

  function renderCustomer() {
    switch(screen) {
      case "login": return <div className="auth-card">
        <div className="brand-mark"><Wrench/></div>
        <h2>{authUser ? "Active Session" : authMode === "signup" ? "Create your account" : "Welcome back"}</h2>
        <p>{authUser ? `Signed in as ${authUser.name ?? authUser.phone} (${authUser.role})` : authMode === "signup" ? "Choose your role and enter your details to get started." : "Sign in with your 10-digit mobile number."}</p>
        {!authUser ? (
          <>
            <div className="tabs" style={{marginBottom:6}}>
              <button className={authMode==="signin"?"active":""} onClick={()=>setAuthMode("signin")}>Sign in</button>
              <button className={authMode==="signup"?"active":""} onClick={()=>setAuthMode("signup")}>Sign up</button>
            </div>
            <label>I am a</label>
            <div className="tabs" style={{marginBottom:4}}>
              <button className={otpRole==="CUSTOMER"?"active":""} onClick={()=>setOtpRole("CUSTOMER")}>Customer</button>
              <button className={otpRole==="PROVIDER"?"active":""} onClick={()=>setOtpRole("PROVIDER")}>Service Provider</button>
            </div>
            {authMode === "signup" && (
              <>
                <label>Full name</label>
                <input className="field" value={signupName} onChange={e=>setSignupName(e.target.value)} placeholder="Your full name"/>
                {otpRole === "CUSTOMER" ? (
                  <>
                    <label>Email (optional)</label>
                    <input className="field" value={signupEmail} onChange={e=>setSignupEmail(e.target.value)} placeholder="you@example.com"/>
                    <label>Street address</label>
                    <input className="field" value={signupAddress} onChange={e=>setSignupAddress(e.target.value)} placeholder="e.g. 12 MG Road"/>
                    <label>City</label>
                    <input className="field" value={signupCity} onChange={e=>setSignupCity(e.target.value)} placeholder="Bengaluru"/>
                  </>
                ) : (
                  <>
                    <label>Business / shop name</label>
                    <input className="field" value={signupBusiness} onChange={e=>setSignupBusiness(e.target.value)} placeholder="e.g. Arun AC Services"/>
                    <label>City</label>
                    <input className="field" value={signupCity} onChange={e=>setSignupCity(e.target.value)} placeholder="Bengaluru"/>
                    <label>Service radius (km)</label>
                    <input className="field" type="number" min="1" max="100" value={signupRadiusKm} onChange={e=>setSignupRadiusKm(e.target.value)}/>
                  </>
                )}
              </>
            )}
            <label>Mobile number (10 digits)</label>
            <input className="field" value={otpPhone} onChange={e=>setOtpPhone(e.target.value)} placeholder="9876543210"/>
            <Button onClick={()=>handleSendOtp()}>Send OTP</Button>
            {devOtpHint&&<Pill tone="blue">Dev OTP: {devOtpHint}</Pill>}
            <label>Enter OTP</label>
            <input className="field" value={otpCode} onChange={e=>setOtpCode(e.target.value)} placeholder="6-digit verification code"/>
            <Button variant="secondary" onClick={()=>handleVerifyOtp()}>Verify &amp; continue</Button>
            <div style={{display:"flex",gap:6,flexWrap:"wrap",marginTop:8}}>
              <Button small variant="secondary" onClick={()=>quickDemoLogin("+919876543210","CUSTOMER")}>Demo Customer</Button>
              <Button small variant="secondary" onClick={()=>quickDemoLogin("+919900112233","PROVIDER")}>Demo Provider</Button>
              <Button small variant="secondary" onClick={()=>quickDemoLogin("+919000000001","CUSTOMER")}>Demo Admin</Button>
            </div>
          </>
        ) : (
          <>
            <Button onClick={()=>go("welcome")}>Go to Home</Button>
            <Button variant="secondary" onClick={handleSignOut}>Sign out &amp; switch account</Button>
          </>
        )}
      </div>;

      case "welcome": return <>
        <section className="hero-banner">
          <div>
            <Pill tone="light">YOUR NEIGHBOURHOOD, SORTED</Pill>
            <h2>What can we help<br/>you with today?</h2>
            <p>Book trusted professionals powered by live PostGIS geo-search.</p>
            <div className="hero-search">
              <Search size={18}/>
              <input placeholder="Try “Electrical” or “Plumbing”" value={search} onChange={e=>setSearch(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")go("providers");}}/>
              <Button onClick={()=>go("providers")}>Search</Button>
            </div>
          </div>
          <div className="hero-art"><div className="art-circle"><Wrench size={68}/></div><div className="floating-card"><BadgeCheck size={17}/> Verified professionals</div></div>
        </section>
        <div className="section-head"><div><h2>Browse by category</h2><p>Click any category to filter nearby providers</p></div><button className="text-link" onClick={()=>go("categories")}>View all <ArrowRight size={15}/></button></div>
        <div className="category-grid">
          {categories.map((c,i)=>(
            <button className="category-card" key={c.id} onClick={()=>{setActiveCategorySlug(c.slug); setSearch(""); loadProviders(c.slug); go("providers");}}>
              <span className={`category-icon ${["blue","green","purple","orange"][i%4]}`}><Wrench size={21}/></span>
              <b>{c.name}</b>
              <small>{c.services.length} services</small>
            </button>
          ))}
        </div>
        <div className="section-head"><div><h2>Top-rated near you</h2><p>Live PostGIS radius search (Bengaluru)</p></div><button className="text-link" onClick={()=>{setActiveCategorySlug(""); loadProviders(""); go("providers");}}>See all <ArrowRight size={15}/></button></div>
        <div className="provider-grid">{providersList.map(p=><ProviderCard key={p.id} p={p} onClick={()=>{setSelectedProvider(p);go("provider-detail");}}/>)}</div>
        <div className="promo-strip"><div><Pill tone="light">FIRST BOOKING OFFER</Pill><h3>Good help. Great beginnings.</h3><p>Use promo code WELCOME10 at checkout for 10% off.</p></div><strong>WELCOME10</strong></div>
      </>;

      case "categories": return <>
        <div className="category-grid large-grid">
          {categories.map((c,i)=>(
            <button className="category-card" key={c.id} onClick={()=>{setActiveCategorySlug(c.slug); setSearch(""); loadProviders(c.slug); go("providers");}}>
              <span className={`category-icon ${["blue","green","purple","orange"][i%4]}`}><Wrench size={22}/></span>
              <b>{c.name}</b>
              <small>{c.services.length} services available</small>
            </button>
          ))}
        </div>
        {categories.map(c=>(
          <div className="panel" key={c.id}>
            <div className="section-head" style={{marginTop:0,marginBottom:8}}>
              <div><h3>{c.name} — {c.services.length} services</h3><p>{c.description}</p></div>
              <button className="text-link" onClick={()=>{setActiveCategorySlug(c.slug); loadProviders(c.slug); go("providers");}}>View providers <ArrowRight size={14}/></button>
            </div>
            {c.services.map(s=>(
              <div className="service-line" key={s.id}>
                <div><b>{s.name}</b><small className="table-sub">{s.unit.replace("_"," ")}</small></div>
                <div style={{display:"flex",alignItems:"center",gap:10}}>
                  <b>{formatInr(s.basePricePaise)}</b>
                  <Button small variant="secondary" onClick={()=>{setSelectedServiceId(s.id);setService(s.name);setSelectedServicePricePaise(s.basePricePaise);go("booking");}}>Book</Button>
                </div>
              </div>
            ))}
          </div>
        ))}
      </>;

      case "providers": return <>
        <div className="toolbar">
          <div className="toolbar-search"><Search size={17}/><input placeholder="Search providers or bio..." value={search} onChange={e=>setSearch(e.target.value)}/></div>
          <select className="field compact" value={activeCategorySlug} onChange={e=>{setActiveCategorySlug(e.target.value); loadProviders(e.target.value);}}>
            <option value="">All categories</option>
            {categories.map(c=><option key={c.id} value={c.slug}>{c.name}</option>)}
          </select>
          <select className="field compact" value={sortBy} onChange={e=>setSortBy(e.target.value)}>
            <option value="featured">Featured &amp; top</option>
            <option value="rating">Highest rating</option>
            <option value="price">Lowest price</option>
          </select>
          <Button variant="secondary" onClick={()=>{setSearch(""); setActiveCategorySlug(""); loadProviders("");}}><SlidersHorizontal size={16}/> Reset</Button>
        </div>
        {sortedProviders.length === 0 ? <div className="panel"><p>No providers match this filter. Click Reset to view all.</p></div> : (
          <div className="provider-grid">{sortedProviders.map(p=><ProviderCard key={p.id} p={p} onClick={()=>{setSelectedProvider(p);go("provider-detail");}}/>)}</div>
        )}
      </>;

      case "provider-detail": return selectedProvider ? <>
        <div className="profile-banner"><Avatar name={selectedProvider.name} color={selectedProvider.color} /><div><h2>{selectedProvider.name} <BadgeCheck className="verified" size={18}/></h2><p>{selectedProvider.service}</p><div className="inline-meta"><span><Star size={14} fill="currentColor"/> {selectedProvider.rating}</span><span>{selectedProvider.jobs}</span><span><MapPin size={14}/> {selectedProvider.distance}</span></div></div><div className="push-right"><Pill tone="green">{selectedProvider.isFeatured ? "Featured · Verified" : "Verified"}</Pill></div></div>
        <div className="detail-columns">
          <div className="panel"><h3>Select a service to book</h3>{allServices.map(x=><div className="service-line" key={x.id}><div><b>{x.name}</b><small className="table-sub">{x.categoryName}</small></div><div style={{display:"flex",alignItems:"center",gap:10}}><b>{formatInr(x.basePricePaise)}</b><Button small variant="secondary" onClick={()=>{setSelectedServiceId(x.id);setService(x.name);setSelectedServicePricePaise(x.basePricePaise);go("booking");}}>Book</Button></div></div>)}</div>
          <div className="panel booking-mini"><h3>Book this professional</h3><strong className="price">{selectedProvider.price}</strong><p className="muted">Transparent pricing &amp; Razorpay Route protection.</p><Button onClick={()=>go("booking")}>Choose a time <ArrowRight size={16}/></Button><small><ShieldCheck size={14}/> Secure payments · Verified provider</small></div>
        </div>
      </> : <div className="panel"><p>Select a provider first.</p><Button onClick={()=>go("providers")}>Browse providers</Button></div>;

      case "booking": return <div className="form-layout">
        <div className="panel form-panel">
          <h3>Tell us what you need</h3>
          <label>Service</label>
          <select className="field" value={selectedServiceId} onChange={e=>{setSelectedServiceId(e.target.value); const found=allServices.find(s=>s.id===e.target.value); if(found){setService(found.name);setSelectedServicePricePaise(found.basePricePaise);}}}>
            {allServices.map(x=><option key={x.id} value={x.id}>{x.categoryName} — {x.name} ({formatInr(x.basePricePaise)})</option>)}
          </select>
          <label>Service address</label>
          <select className="field" value={addressId} onChange={e=>setAddressId(e.target.value)}>
            {addresses.length>0 ? addresses.map(a=><option key={a.id} value={a.id}>{a.label} · {a.line1}, {a.city}</option>) : <option value="">Sign in to load your saved addresses</option>}
          </select>
          <label>Preferred date</label>
          <input className="field" type="date" value={date} onChange={e=>setDate(e.target.value)}/>
          <label>Preferred time</label>
          <select className="field" value={time} onChange={e=>setTime(e.target.value)}>{["10:00 AM","12:30 PM","2:30 PM","4:00 PM","6:00 PM"].map(x=><option key={x}>{x}</option>)}</select>
          <Button onClick={()=>go("checkout")}>Continue to checkout <ArrowRight size={16}/></Button>
        </div>
        <div className="panel">
          <h3>Selected professional</h3>
          {selectedProvider && <div className="person-row"><Avatar name={selectedProvider.name}/><div><b>{selectedProvider.name}</b><small>★ {selectedProvider.rating} · Verified</small></div></div>}
          <hr/>
          <p className="muted">Price: <strong>{formatInr(selectedServicePricePaise)}</strong></p>
          <Pill tone="green">Free cancellation before acceptance</Pill>
        </div>
      </div>;

      case "checkout": return <div className="form-layout">
        <div className="panel form-panel">
          <h3>Payment method</h3>
          <div className="payment-option selected"><CreditCard/><div><b>Razorpay Route (UPI / Cards)</b><small>Settlement held until completion</small></div><CheckCircle2 className="verified"/></div>
          <label>Promo code (try WELCOME10)</label>
          <div className="input-action"><input className="field" value={promoCode} onChange={e=>setPromoCode(e.target.value)} placeholder="WELCOME10"/><Button variant="secondary" onClick={handleApplyPromo}>Apply</Button></div>
          <Button onClick={addBooking}>Confirm booking <ArrowRight size={16}/></Button>
        </div>
        <div className="panel">
          <h3>Order summary</h3>
          <div className="service-line"><span>{service}</span><b>{formatInr(selectedServicePricePaise)}</b></div>
          {discountPaise>0&&<div className="service-line"><span>Promo ({promoCode.toUpperCase()})</span><b>-{formatInr(discountPaise)}</b></div>}
          <hr/>
          <div className="service-line total"><b>Total</b><strong>{formatInr(Math.max(0, selectedServicePricePaise - discountPaise))}</strong></div>
        </div>
      </div>;

      case "tracking": {
        const tracked = bookings.find(b=>b.id===trackedBookingId) ?? bookings[0];
        const currentIdx = tracked ? TRACKING_STEPS.indexOf(tracked.status) : -1;
        return <div className="panel tracking-panel">
          <div className="tracking-top">
            <div>
              <Pill tone={tracked ? statusTone(tracked.status) : "blue"}>{tracked?.status ?? "No active booking"}</Pill>
              <h2>{tracked?.service ?? "No active booking"}</h2>
              <p className="muted">{tracked ? `${tracked.id} · ${tracked.provider} · ${tracked.amount}` : "Create a booking to track it here."}</p>
            </div>
            {tracked && <Button variant="secondary" small onClick={()=>go("my-bookings")}>All bookings</Button>}
          </div>
          <div className="map-placeholder"><div className="map-pin"><MapPin size={24} fill="currentColor"/></div><span className="map-label">Bengaluru · PostGIS Zone</span></div>
          <div className="timeline">
            {TRACKING_STEPS.map((step,i)=>(
              <div className={`timeline-step ${i <= currentIdx ? "done" : ""}`} key={step}>
                <span>{i <= currentIdx ? <Check size={13}/> : i+1}</span>
                <div><b>{step.replace(/_/g," ")}</b></div>
              </div>
            ))}
          </div>
        </div>;
      }

      case "my-bookings": return !authUser ? (
        <div className="panel"><p>Sign in with OTP to view your live bookings.</p><Button onClick={()=>go("login")}>Go to OTP Login</Button></div>
      ) : (
        <>
          <div className="tabs">{["All","REQUESTED","PROVIDER_ACCEPTED","CONFIRMED","COMPLETED"].map(x=><button className={filter===x?"active":""} onClick={()=>setFilter(x)} key={x}>{x}</button>)}</div>
          {bookings.length === 0 ? <div className="panel"><p>No bookings yet.</p><Button onClick={()=>go("providers")}>Find a provider</Button></div> : table(
            ["Booking","Service & provider","Schedule","Amount","Status","Actions"],
            bookings.filter(b=>filter==="All"||b.status===filter).map(b=>[
              <b>{b.id.slice(0,10)}</b>,
              <div><b>{b.service}</b><small className="table-sub">{b.provider}</small></div>,
              b.date,
              b.amount,
              <Pill tone={statusTone(b.status)}>{b.status}</Pill>,
              <div style={{display:"flex",gap:6}}>
                <Button small variant="secondary" onClick={()=>{setTrackedBookingId(b.id); go("tracking");}}>Track</Button>
                {b.status==="PROVIDER_ACCEPTED"&&<Button small onClick={()=>handlePayBooking(b.id)}>Pay</Button>}
                {b.status==="IN_PROGRESS"&&<Button small onClick={()=>handleBookingAction(b.id,"COMPLETED")}>Complete</Button>}
                {b.status==="REQUESTED"&&<Button small variant="secondary" onClick={()=>handleBookingAction(b.id,"CANCELLED_BY_CUSTOMER")}>Cancel</Button>}
              </div>
            ])
          )}
        </>
      );

      case "reviews": return <div className="form-layout">
        <div className="panel form-panel">
          <h3>Share your experience</h3>
          <label>Completed booking</label>
          <select className="field" value={selectedReviewBookingId} onChange={e=>setSelectedReviewBookingId(e.target.value)}>
            {bookings.filter(b=>b.status==="COMPLETED"||b.status==="SETTLED").length > 0
              ? bookings.filter(b=>b.status==="COMPLETED"||b.status==="SETTLED").map(b=><option key={b.id} value={b.id}>{b.service} · {b.provider}</option>)
              : <option value="">No completed bookings yet</option>}
          </select>
          <label>Your rating</label>
          <div className="rating-picker">{[1,2,3,4,5].map(n=><button key={n} onClick={()=>setRating(n)} className={n<=rating?"on":""}><Star fill="currentColor"/></button>)}</div>
          <label>Your review</label>
          <textarea className="field" value={review} onChange={e=>setReview(e.target.value)} placeholder="What went well?"/>
          <Button onClick={async()=>{if(!selectedReviewBookingId){notify("Complete a booking first to review.");return;}try{await apiFetch("/reviews",{method:"POST",body:JSON.stringify({bookingId:selectedReviewBookingId,rating,comment:review})});notify("Verified review submitted!");setReview("");}catch(err){notify((err as Error).message);}}}>Submit review</Button>
        </div>
        <div className="panel"><h3>Verified-only reviews</h3><p className="muted">Only COMPLETED or SETTLED bookings can be reviewed.</p><Pill tone="green">Anti-fraud enforced</Pill></div>
      </div>;

      case "assistant": return <div className="chat-panel">
        <div className="chat-header"><div className="brand-mark"><MessageCircle/></div><div><b>ServiceHub AI Assistant</b><small><span className="online-dot"/> Tool-calling agent</small></div><Pill tone="green">AI assistant</Pill></div>
        <div className="chat-messages">
          {messages.map((m,i)=><div className={`chat-bubble ${i===0||i%2===0?"bot":"user"}`} key={i}>{m}</div>)}
          {pendingDraft&&<div className="chat-bubble bot"><b>Draft: {pendingDraft.serviceName}</b><br/>Provider: {pendingDraft.providerName} · {formatInr(pendingDraft.pricePaise)}<div style={{marginTop:8}}><Button small onClick={handleConfirmAssistantDraft}>Confirm &amp; Create Booking</Button></div></div>}
          <div className="suggestions">{["I need an electrician for a fan repair tomorrow","I need a plumber","I want a refund"].map(x=><button onClick={()=>handleSendAssistant(x)} key={x}>{x}</button>)}</div>
        </div>
        <div className="chat-compose"><input value={chat} onChange={e=>setChat(e.target.value)} placeholder="Describe the service you need..." onKeyDown={e=>{if(e.key==="Enter")handleSendAssistant();}}/><Button onClick={()=>handleSendAssistant()}><ArrowRight/></Button></div>
      </div>;

      case "profile": return !authUser ? (
        <div className="panel"><p>Sign in to manage your profile and addresses.</p><Button onClick={()=>go("login")}>Go to OTP Login</Button></div>
      ) : (
        <div className="detail-columns">
          <div className="panel form-panel">
            <div className="person-row"><Avatar name={displayName} color="purple"/><div><h3>{displayName}</h3><small className="muted">{authUser.role} · {authUser.phone}</small></div></div>
            <label>Full name</label>
            <input className="field" value={profileName} onChange={e=>setProfileName(e.target.value)} placeholder="Your name"/>
            <label>Email</label>
            <input className="field" value={profileEmail} onChange={e=>setProfileEmail(e.target.value)} placeholder="you@example.com"/>
            <div style={{display:"flex",gap:8,marginTop:8}}>
              <Button onClick={async()=>{try{const u=await apiFetch<AuthUser>("/users/me",{method:"PATCH",body:JSON.stringify({name:profileName||undefined,email:profileEmail||undefined})});const stored=getStoredAuth();if(stored.accessToken&&stored.refreshToken){saveAuth(stored.accessToken,stored.refreshToken,u);}setAuthUser(u);notify("Profile updated!");}catch(err){notify((err as Error).message);}}}>Save profile</Button>
              <Button variant="secondary" onClick={handleSignOut}>Sign out</Button>
            </div>
          </div>
          <div className="panel form-panel">
            <h3>Saved addresses</h3>
            {addresses.map(a=><p key={a.id}><b>{a.label}</b><small className="table-sub">{a.line1}, {a.city}</small></p>)}
            <hr/>
            <label>Add new address</label>
            <input className="field" value={newAddrLabel} onChange={e=>setNewAddrLabel(e.target.value)} placeholder="Label (Home / Office)"/>
            <input className="field" value={newAddrLine1} onChange={e=>setNewAddrLine1(e.target.value)} placeholder="Street address"/>
            <Button variant="secondary" onClick={async()=>{if(!newAddrLine1.trim())return;try{await apiFetch("/users/me/addresses",{method:"POST",body:JSON.stringify({label:newAddrLabel,line1:newAddrLine1,city:"Bengaluru",pincode:"560001",latitude:12.9716,longitude:77.5946})});setNewAddrLine1("");await refreshAuthedData(authUser);notify("Address added!");}catch(err){notify((err as Error).message);}}}><Plus size={15}/> Add address</Button>
          </div>
        </div>
      );
      default: return null;
    }
  }

  function renderProvider() {
    if (!authUser || authUser.role !== "PROVIDER") {
      return <div className="panel">
        <h3>Sign in as a Provider</h3>
        <p className="muted">You are currently signed in as {authUser?.role ?? "Guest"}. Use 1-click Demo Provider login to manage real jobs, services, and KYC.</p>
        <Button onClick={()=>quickDemoLogin("+919900112233","PROVIDER")}>Sign in as SparkFix Electricals (+919900112233)</Button>
      </div>;
    }

    switch(screen) {
      case "provider-dashboard": return <>
        {statCards}
        <div className="panel" style={{marginBottom:18}}>
          <div className="section-head" style={{marginTop:0,marginBottom:8}}>
            <div>
              <h3>Manage your business — {providerProfile?.businessName ?? "Setup Profile"}</h3>
              <p>Upload your KYC documents, add your services &amp; prices, and set working hours so customers can book you.</p>
            </div>
            <Pill tone={providerProfile?.verificationStatus === "VERIFIED" ? "green" : "amber"}>
              {providerProfile?.verificationStatus ?? "PENDING"}
            </Pill>
          </div>
          <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
            <Button small onClick={()=>go("services")}><Plus size={14}/> Add Services &amp; Prices ({providerProfile?.providerServices?.length ?? 0})</Button>
            <Button small variant="secondary" onClick={()=>go("verification")}><ShieldCheck size={14}/> Upload KYC Documents ({providerProfile?.documents?.length ?? 0})</Button>
            <Button small variant="secondary" onClick={()=>go("availability")}><CalendarDays size={14}/> Set Working Hours</Button>
          </div>
        </div>
        <div className="panel"><div className="section-head"><div><h3>Recent booking requests</h3><p>Live bookings for {providerProfile?.businessName ?? "your account"}</p></div><button className="text-link" onClick={()=>go("requests")}>View all</button></div>{bookings.length===0?<p className="muted">No customer bookings yet.</p>:table(["Booking","Service","Slot","Amount","Status","Action"],bookings.map(b=>[<b>{b.id.slice(0,10)}</b>,b.service,b.date,b.amount,<Pill tone={statusTone(b.status)}>{b.status}</Pill>,<div style={{display:"flex",gap:6}}>{b.status==="REQUESTED"&&<><Button small onClick={()=>handleBookingAction(b.id,"PROVIDER_ACCEPTED")}>Accept</Button><Button small variant="secondary" onClick={()=>handleBookingAction(b.id,"REJECTED")}>Reject</Button></>}{b.status==="CONFIRMED"&&<Button small onClick={()=>handleBookingAction(b.id,"PROVIDER_EN_ROUTE")}>En Route</Button>}{b.status==="PROVIDER_EN_ROUTE"&&<Button small onClick={()=>handleBookingAction(b.id,"IN_PROGRESS")}>Start</Button>}</div>]))}</div>
      </>;
      case "requests": return <div className="panel"><div className="toolbar"><div><h3>Incoming requests</h3><p>Respond to customer bookings</p></div><Pill tone="amber">{bookings.filter(b=>b.status==="REQUESTED").length} awaiting</Pill></div>{bookings.length===0?<p className="muted">No bookings yet.</p>:bookings.map(b=><div className="request-card" key={b.id}><Avatar name={b.service}/><div className="request-info"><b>{b.service}</b><strong>{b.status}</strong><small>{b.date}</small></div><div className="request-price"><b>{b.amount}</b></div>{b.status==="REQUESTED"&&<><Button small onClick={()=>handleBookingAction(b.id,"PROVIDER_ACCEPTED")}>Accept</Button><Button small variant="secondary" onClick={()=>handleBookingAction(b.id,"REJECTED")}>Decline</Button></>}</div>)}</div>;
      case "services": return <div className="detail-columns">
        <div className="panel form-panel">
          <h3>Add or update a service</h3>
          <p className="muted">Pick a service from the catalog and set your price.</p>
          <label>Service</label>
          <select className="field" value={provServiceId} onChange={e=>setProvServiceId(e.target.value)}>
            {allServices.map(s=><option key={s.id} value={s.id}>{s.categoryName} — {s.name} (Base: {formatInr(s.basePricePaise)})</option>)}
          </select>
          <label>Your price (₹)</label>
          <input className="field" type="number" min="10" value={provPriceInr} onChange={e=>setProvPriceInr(e.target.value)} placeholder="299"/>
          <Button onClick={async()=>{
            try{
              const existing = (providerProfile?.providerServices ?? []).map(ps=>({serviceId:ps.service.id,pricePaise:ps.pricePaise}));
              const pricePaise = Math.round(Number(provPriceInr) * 100);
              const merged = [...existing.filter(x=>x.serviceId!==provServiceId), {serviceId:provServiceId, pricePaise}];
              await apiFetch("/providers/services",{method:"PUT",body:JSON.stringify({services:merged})});
              if(authUser) await refreshAuthedData(authUser);
              notify("Service added to your menu!");
            }catch(err){notify((err as Error).message);}
          }}><Plus size={15}/> Save service</Button>
        </div>
        <div className="panel">
          <h3>Your active service menu ({providerProfile?.providerServices?.length ?? 0})</h3>
          {(providerProfile?.providerServices?.length ?? 0) === 0 ? <p className="muted">No services added yet. Add one on the left!</p> : table(["Service","Unit","Your Price"],(providerProfile?.providerServices ?? []).map(ps=>[<b>{ps.service.name}</b>,ps.service.unit.replace("_"," "),formatInr(ps.pricePaise)]))}
        </div>
      </div>;
      case "availability": return <div className="panel form-panel" style={{maxWidth:520}}>
        <h3>Weekly working hours</h3>
        <p className="muted">Set your Mon–Sat working hours so customers can book available slots.</p>
        <label>Start time</label>
        <input className="field" type="time" value={workStart} onChange={e=>setWorkStart(e.target.value)}/>
        <label>End time</label>
        <input className="field" type="time" value={workEnd} onChange={e=>setWorkEnd(e.target.value)}/>
        <Button onClick={async()=>{try{await apiFetch("/providers/working-hours",{method:"PUT",body:JSON.stringify({hours:[1,2,3,4,5,6].map(d=>({dayOfWeek:d,startTime:workStart,endTime:workEnd,isOpen:true}))})});if(authUser)await refreshAuthedData(authUser);notify("Working hours saved!");}catch(err){notify((err as Error).message);}}}>Save Mon–Sat Schedule</Button>
      </div>;
      case "verification": return <div className="detail-columns">
        <div className="panel form-panel">
          <h3>Upload KYC document</h3>
          <p className="muted">Status: <Pill tone={providerProfile?.verificationStatus === "VERIFIED" ? "green" : "amber"}>{providerProfile?.verificationStatus ?? "PENDING"}</Pill></p>
          <label>Document type</label>
          <select className="field" value={docType} onChange={e=>setDocType(e.target.value)}><option>AADHAAR</option><option>PAN</option><option>TRADE_LICENSE</option></select>
          <label>Document file / URL</label>
          <input className="field" value={docUrl} onChange={e=>setDocUrl(e.target.value)} placeholder="https://..."/>
          <Button onClick={async()=>{try{await apiFetch("/providers/documents",{method:"POST",body:JSON.stringify({docType,fileUrl:docUrl})});if(authUser)await refreshAuthedData(authUser);notify("Document submitted for Admin verification!");}catch(err){notify((err as Error).message);}}}>Submit document</Button>
        </div>
        <div className="panel">
          <h3>Submitted documents ({providerProfile?.documents?.length ?? 0})</h3>
          {(providerProfile?.documents?.length ?? 0) === 0 ? <p className="muted">No documents uploaded yet.</p> : (providerProfile?.documents ?? []).map(d=>(
            <div className="service-line" key={d.id}>
              <div><b>{d.docType}</b><small className="table-sub">{d.fileUrl}</small></div>
              <Pill tone={d.status === "VERIFIED" ? "green" : "amber"}>{d.status}</Pill>
            </div>
          ))}
        </div>
      </div>;
      case "earnings": return <>{statCards}<div className="panel"><h3>Completed &amp; confirmed jobs</h3>{table(["Booking","Service","Amount","Status"],bookings.map(b=>[<b>{b.id.slice(0,10)}</b>,b.service,b.amount,<Pill tone={statusTone(b.status)}>{b.status}</Pill>]))}</div></>;
      default: return null;
    }
  }

  function renderAdmin() {
    if (!authUser || (authUser.role !== "ADMIN" && authUser.role !== "SUPPORT")) {
      return <div className="panel">
        <h3>Sign in as Admin</h3>
        <p className="muted">You are currently signed in as {authUser?.role ?? "Guest"}. Use 1-click Demo Admin login to view live GMV analytics, KYC queue, and disputes.</p>
        <Button onClick={()=>quickDemoLogin("+919000000001","CUSTOMER")}>Sign in as Ops Admin (+919000000001)</Button>
      </div>;
    }

    switch(screen) {
      case "overview":
      case "analytics":
        return <>{statCards}<div className="panel"><h3>Marketplace financial summary</h3><div className="service-line"><span>GMV</span><b>{adminAnalytics ? formatInr(adminAnalytics.gmvPaise) : "—"}</b></div><div className="service-line"><span>Platform commission</span><b>{adminAnalytics ? formatInr(adminAnalytics.commissionPaise) : "—"}</b></div><div className="service-line"><span>Provider earnings</span><b>{adminAnalytics ? formatInr(adminAnalytics.providerEarningsPaise) : "—"}</b></div></div></>;
      case "verification-queue":
        return <div className="panel"><div className="section-head"><div><h3>Verification queue</h3><p>Pending KYC providers</p></div><Pill tone="amber">{pendingProviders.length} pending</Pill></div>{pendingProviders.length===0?<p className="muted">All providers verified!</p>:pendingProviders.map((p,i)=><div className="verification-row" key={p.id}><Avatar name={p.businessName} color={["blue","green","purple","orange"][i%4]}/><div><b>{p.businessName}</b><small>{p.city} · {p.documents.length} documents</small></div><div className="push-right" style={{display:"flex",gap:6}}><Button small onClick={async()=>{await apiFetch(`/providers/admin/${p.id}/verify`,{method:"PATCH",body:JSON.stringify({status:"VERIFIED"})});refreshAuthedData(authUser);notify(`${p.businessName} verified!`);}}>Approve</Button><Button small variant="secondary" onClick={async()=>{await apiFetch(`/providers/admin/${p.id}/verify`,{method:"PATCH",body:JSON.stringify({status:"REJECTED"})});refreshAuthedData(authUser);notify(`${p.businessName} rejected.`);}}>Reject</Button></div></div>)}</div>;
      case "users":
        return <div className="panel"><h3>Platform users ({adminUsers.length})</h3>{table(["Phone","Name","Role","Status"],adminUsers.map(u=>[<b>{u.phone}</b>,u.name ?? "—",u.role,<Pill tone={u.status==="ACTIVE"?"green":"red"}>{u.status}</Pill>]))}</div>;
      case "catalog":
        return <div className="panel"><h3>Service catalog ({categories.length} categories)</h3>{table(["Category","Slug","Services"],categories.map(c=>[<b>{c.name}</b>,c.slug,String(c.services.length)]))}</div>;
      case "disputes":
        return <div className="panel"><div className="section-head"><div><h3>Disputes &amp; refunds</h3><p>Resolve open cases</p></div><Pill tone="red">{disputes.filter(d=>d.status==="OPEN").length} open</Pill></div>{disputes.length===0?<p className="muted">No disputes raised.</p>:disputes.map(d=><div className="dispute-row" key={d.id}><div><b>{d.reason}</b><small>Booking {d.booking.id} · {d.status}</small></div><div className="push-right">{d.status==="OPEN"&&<Button small onClick={async()=>{await apiFetch(`/admin/disputes/${d.id}/resolve`,{method:"PATCH",body:JSON.stringify({resolution:"Refund approved",issueRefund:true})});refreshAuthedData(authUser);notify("Dispute resolved with refund.");}}>Resolve &amp; Refund</Button>}</div></div>)}</div>;
      case "commissions":
        return <div className="panel form-panel"><h3>Commission configuration</h3><label>Category</label><select className="field" value={commissionCatId} onChange={e=>setCommissionCatId(e.target.value)}>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><label>Commission (%)</label><input className="field" type="number" min="1" max="50" value={commission} onChange={e=>setCommission(e.target.value)}/><Button onClick={async()=>{try{await apiFetch("/admin/commission-rules",{method:"POST",body:JSON.stringify({categoryId:commissionCatId,percentage:Number(commission)})});notify(`Commission rule saved (${commission}%)!`);}catch(err){notify((err as Error).message);}}}>Save commission rule</Button></div>;
      default: return null;
    }
  }

  return <div className="app-shell">
    {sidebarOpen&&<button className="scrim" onClick={()=>setSidebarOpen(false)} aria-label="Close menu"/>}
    <aside className={`sidebar ${sidebarOpen?"open":""}`}>
      <div className="brand"><div className="brand-mark"><Wrench size={20}/></div><div><b>Service<span>Hub</span></b><small>LOCAL SERVICES, SIMPLIFIED</small></div><button className="close-sidebar" onClick={()=>setSidebarOpen(false)}><X size={18}/></button></div>
      <div className="role-switch"><small>WORKSPACE</small><select value={role} onChange={e=>{const r=e.target.value as Role;setRole(r);setScreen(screens[r][0].id);}}><option>Customer</option><option>Provider</option><option>Admin</option></select></div>
      <div className="nav-scroll">{Object.entries(grouped).map(([group,items])=><div className="nav-group" key={group}><small>{group}</small>{items.map(item=>{const Icon=item.icon;return <button key={item.id} onClick={()=>go(item.id)} className={`nav-item ${screen===item.id?"active":""}`}><Icon size={17}/><span>{item.label}</span>{item.id==="requests"&&role==="Provider"&&<i className="nav-count">{bookings.filter(b=>b.status==="REQUESTED").length}</i>}</button>;})}</div>)}</div>
      <div className="sidebar-bottom"><div className="help-card"><div className="help-icon"><CircleHelp size={17}/></div><b>Need a hand?</b><p>Ask our AI assistant anytime.</p><button onClick={()=>{setRole("Customer");go("assistant");}}>Open AI Assistant <ArrowRight size={13}/></button></div><button className="nav-item" onClick={()=>{setRole("Customer");go("profile");}}><Settings size={17}/> Settings</button><button className="nav-item" onClick={handleSignOut}><LogOut size={17}/> Sign out</button></div>
    </aside>
    <main className="main-area">{header}<div className="page-content">{pageTitle}{role==="Customer"?renderCustomer():role==="Provider"?renderProvider():renderAdmin()}</div><footer><span>© 2026 ServiceHub Technologies</span><span>Made for better everyday services <span className="footer-heart">✦</span></span></footer></main>
    {toast&&<div className="toast"><CheckCircle2 size={17}/>{toast}</div>}
  </div>;
}

function ProviderCard({p,onClick}:{p:UiProvider;onClick:()=>void}) {
  return <button className="provider-card" onClick={onClick}><div className="provider-card-top"><Avatar name={p.name} color={p.color}/><Pill tone="green"><BadgeCheck size={12}/> {p.isFeatured ? "Featured" : "Verified"}</Pill></div><h3>{p.name}</h3><p>{p.service}</p><div className="provider-stats"><span><Star size={14} fill="currentColor"/> {p.rating} <small>({p.jobs})</small></span><span><MapPin size={14}/> {p.distance}</span></div><div className="provider-card-bottom"><b>{p.price}</b><span>View profile <ArrowRight size={14}/></span></div></button>;
}
