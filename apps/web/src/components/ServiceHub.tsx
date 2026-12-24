"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, ArrowRight, ArrowUpRight, Bell, CalendarDays,
  Check, CheckCircle2, ChevronDown, ChevronRight, CreditCard,
  Download, Headphones, LayoutDashboard, LogOut, Menu, MessageCircle,
  Search, Settings, ShieldCheck, SlidersHorizontal, Star,
  TrendingUp, Users, Wallet, Wrench, X, Zap, MapPin, Plus, CircleHelp,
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
    {id:"splash",label:"Splash screen",group:"Account",icon:Zap,description:"ServiceHub brand introduction."},
  ],
  Provider: [
    {id:"registration",label:"Provider registration",group:"Onboarding",icon:UserRound,description:"Set up your professional profile."},
    {id:"verification",label:"Document verification",group:"Onboarding",icon:ShieldCheck,description:"Submit identity and business documents."},
    {id:"provider-dashboard",label:"Dashboard",group:"Workspace",icon:LayoutDashboard,description:"Your bookings, earnings and performance."},
    {id:"requests",label:"Booking requests",group:"Workspace",icon:ClipboardList,description:"Accept or decline new work."},
    {id:"availability",label:"Availability",group:"Workspace",icon:CalendarDays,description:"Manage working hours and time off."},
    {id:"services",label:"Services & pricing",group:"Workspace",icon:Tag,description:"Manage your service menu and rates."},
    {id:"earnings",label:"Earnings & payouts",group:"Workspace",icon:Wallet,description:"Track earnings, fees and settlements."},
    {id:"communication",label:"Customer communication",group:"Workspace",icon:MessageCircle,description:"Coordinate details with customers."},
  ],
  Admin: [
    {id:"admin-login",label:"Admin login",group:"Access",icon:ShieldCheck,description:"Secure administrator access."},
    {id:"overview",label:"Overview",group:"Management",icon:LayoutDashboard,description:"Monitor marketplace health."},
    {id:"verification-queue",label:"Provider verification",group:"Management",icon:BadgeCheck,description:"Review KYC and business documents."},
    {id:"users",label:"User management",group:"Management",icon:Users,description:"Manage customer and provider accounts."},
    {id:"catalog",label:"Category management",group:"Management",icon:Tag,description:"Maintain categories and services."},
    {id:"booking-management",label:"Booking management",group:"Operations",icon:CalendarCheck,description:"Track marketplace bookings."},
    {id:"commissions",label:"Commission & payments",group:"Finance",icon:CreditCard,description:"Configure fees, refunds and payouts."},
    {id:"disputes",label:"Disputes & refunds",group:"Operations",icon:Headphones,description:"Resolve customer and provider issues."},
    {id:"analytics",label:"Revenue analytics",group:"Finance",icon:ChartNoAxesCombined,description:"Understand GMV and marketplace performance."},
    {id:"notifications",label:"Notifications",group:"Operations",icon:Bell,description:"Manage WhatsApp and push templates."},
    {id:"roles",label:"Roles & settings",group:"Access",icon:Settings,description:"Control access and audit activity."},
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
}

interface UiBooking {
  id: string;
  service: string;
  provider: string;
  date: string;
  status: string;
  amount: string;
}

const fallbackProviders: UiProvider[] = [
  {id:"mock-1",name:"SparkFix Electricals",service:"Electrical & fan repair",rating:"4.8",jobs:"42 jobs",price:"From ₹249",pricePaise:24900,distance:"5.1 km",initials:"SF",color:"blue"},
  {id:"mock-2",name:"FlowPro Plumbing & AC",service:"Plumbing & AC service",rating:"4.6",jobs:"28 jobs",price:"From ₹249",pricePaise:24900,distance:"5.2 km",initials:"FP",color:"green"},
];

function Avatar({name, color="blue", initials}:{name:string;color?:string;initials?:string}) {
  return <div className={`avatar ${color}`}>{initials || name.split(" ").map(x=>x[0]).slice(0,2).join("")}</div>;
}
function Pill({children, tone="blue"}:{children:React.ReactNode;tone?:string}) {
  return <span className={`pill ${tone}`}>{children}</span>;
}
function Metric({label,value,change,icon:Icon}:{label:string;value:string;change:string;icon:any}) {
  return <div className="metric"><div className="metric-top"><span>{label}</span><span className="metric-icon"><Icon size={17}/></span></div><strong>{value}</strong><small><span className="positive"><ArrowUpRight size={13}/>{change}</span> live</small></div>;
}
function Button({children,onClick,variant="primary",small=false}:{children:React.ReactNode;onClick?:()=>void;variant?:string;small?:boolean}) {
  return <button onClick={onClick} className={`btn ${variant} ${small?"small":""}`}>{children}</button>;
}

function mapRoleToUi(role?: AuthUser["role"]): Role {
  if (role === "PROVIDER") return "Provider";
  if (role === "ADMIN" || role === "SUPPORT") return "Admin";
  return "Customer";
}

export default function ServiceHub() {
  const searchRef = useRef<HTMLInputElement>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [role,setRole] = useState<Role>("Customer");
  const [screen,setScreen] = useState("welcome");
  const [sidebarOpen,setSidebarOpen] = useState(false);
  const [search,setSearch] = useState("");
  const [showSearchMenu, setShowSearchMenu] = useState(false);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [notifications, setNotifications] = useState([
    { id: "n1", title: "Welcome to ServiceHub", detail: "Sign in with OTP (+919876543210) to create live bookings.", unread: true, targetScreen: "login" },
    { id: "n2", title: "PostGIS Geo-Search Active", detail: "Showing verified Bengaluru providers near MG Road.", unread: true, targetScreen: "providers" },
  ]);
  const [modal,setModal] = useState("");
  const [toast,setToast] = useState("");

  // Live API data state
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [providersList, setProvidersList] = useState<UiProvider[]>(fallbackProviders);
  const [bookings, setBookings] = useState<UiBooking[]>([]);
  const [addresses, setAddresses] = useState<AddressItem[]>([]);
  const [selectedProvider,setSelectedProvider] = useState<UiProvider>(fallbackProviders[0]);
  const [selectedServiceId, setSelectedServiceId] = useState("");
  const [service,setService] = useState("Ceiling Fan Repair / Installation");
  const [date,setDate] = useState("2026-12-26");
  const [time,setTime] = useState("10:00 AM");
  const [addressId,setAddressId] = useState("");
  const [promoCode, setPromoCode] = useState("");
  const [discountPaise, setDiscountPaise] = useState(0);
  const [rating,setRating] = useState(5);
  const [review,setReview] = useState("");
  const [selectedReviewBookingId, setSelectedReviewBookingId] = useState("");

  // Auth OTP state
  const [otpPhone, setOtpPhone] = useState("+919876543210");
  const [otpCode, setOtpCode] = useState("");
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);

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

  const [filter,setFilter] = useState("All");
  const [approved,setApproved] = useState<string[]>([]);
  const [commission,setCommission] = useState("15");

  const notify = (message:string) => { setToast(message); window.setTimeout(()=>setToast(""),3200); };
  const go = (id:string) => { setScreen(id); setSidebarOpen(false); setShowSearchMenu(false); setShowNotifMenu(false); setShowUserMenu(false); };

  // Cmd+K / Ctrl+K shortcut for global search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
        setShowSearchMenu(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Load public catalog & PostGIS providers on mount, plus stored auth
  useEffect(() => {
    const stored = getStoredAuth();
    if (stored.user) {
      setAuthUser(stored.user);
      setRole(mapRoleToUi(stored.user.role));
    }

    apiFetch<CategoryItem[]>("/catalog/categories")
      .then((cats) => {
        setCategories(cats);
        if (cats[0]?.services[0]) {
          setSelectedServiceId(cats[0].services[0].id);
          setService(cats[0].services[0].name);
        }
      })
      .catch(() => {});

    apiFetch<ProviderSearchResult[]>("/providers/search?lat=12.9716&lng=77.5946")
      .then((rows) => {
        if (rows.length > 0) {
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
          }));
          setProvidersList(mapped);
          setSelectedProvider(mapped[0]);
        }
      })
      .catch(() => {});
  }, []);

  // Refresh authenticated data when authUser changes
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
      }));
      setBookings(mappedBookings);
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

      if (user.role === "ADMIN" || user.role === "SUPPORT") {
        const [stats, pend, disp] = await Promise.all([
          apiFetch<typeof adminAnalytics>("/admin/analytics"),
          apiFetch<typeof pendingProviders>("/providers/admin/pending"),
          apiFetch<typeof disputes>("/admin/disputes"),
        ]);
        setAdminAnalytics(stats);
        setPendingProviders(pend);
        setDisputes(disp);
      }
    } catch {
      // Ignore if token expired
    }
  }

  useEffect(() => {
    if (authUser) {
      refreshAuthedData(authUser);
    }
  }, [authUser]);

  const currentScreens = screens[role];
  const current = currentScreens.find(s=>s.id===screen) || currentScreens[0];
  const grouped = useMemo(()=>currentScreens.reduce((acc,s)=>{(acc[s.group] ||= []).push(s);return acc;},{} as Record<string,Screen[]>),[currentScreens]);
  const filteredProviders = providersList.filter(p=>(p.name+" "+p.service).toLowerCase().includes(search.toLowerCase()));
  const matchedScreens = search.trim()
    ? currentScreens.filter((s) => (s.label + " " + s.description).toLowerCase().includes(search.toLowerCase()))
    : [];
  const unreadCount = notifications.filter((n) => n.unread).length;

  async function handleSendOtp() {
    try {
      const accountRole = role === "Provider" ? "PROVIDER" : "CUSTOMER";
      const res = await apiFetch<{ message: string; devOtp?: string }>("/auth/otp/request", {
        method: "POST",
        body: JSON.stringify({ phone: otpPhone, role: accountRole }),
      });
      if (res.devOtp) {
        setDevOtpHint(res.devOtp);
        setOtpCode(res.devOtp);
        notify(`OTP sent! Dev OTP: ${res.devOtp}`);
      } else {
        notify("OTP sent to your phone.");
      }
    } catch (err) {
      notify((err as Error).message);
    }
  }

  async function handleVerifyOtp() {
    try {
      const accountRole = role === "Provider" ? "PROVIDER" : "CUSTOMER";
      const res = await apiFetch<{ accessToken: string; refreshToken: string; user: AuthUser }>("/auth/otp/verify", {
        method: "POST",
        body: JSON.stringify({ phone: otpPhone, otp: otpCode, role: accountRole, deviceInfo: "ServiceHub-Web" }),
      });
      saveAuth(res.accessToken, res.refreshToken, res.user);
      setAuthUser(res.user);
      const nextRole = mapRoleToUi(res.user.role);
      setRole(nextRole);
      setNotifications((prev) => [
        { id: `login-${Date.now()}`, title: `Signed in as ${res.user.role}`, detail: res.user.phone, unread: true, targetScreen: nextRole === "Admin" ? "overview" : nextRole === "Provider" ? "provider-dashboard" : "my-bookings" },
        ...prev,
      ]);
      notify(`Signed in as ${res.user.name ?? res.user.phone}`);
      go(nextRole === "Admin" ? "overview" : nextRole === "Provider" ? "provider-dashboard" : "welcome");
    } catch (err) {
      notify((err as Error).message);
    }
  }

  function handleSignOut() {
    clearAuth();
    setAuthUser(null);
    setBookings([]);
    setAddresses([]);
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
        body: JSON.stringify({ code: promoCode.trim(), baseAmountPaise: selectedProvider.pricePaise }),
      });
      setDiscountPaise(res.discountPaise);
      notify(`${res.code} applied! Saved ${formatInr(res.discountPaise)}`);
    } catch (err) {
      notify((err as Error).message);
    }
  }

  async function addBooking() {
    if (!authUser) {
      notify("Please sign in with OTP first to create a live booking.");
      go("login");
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
      await refreshAuthedData(authUser);
      go("my-bookings");
      notify(`Booking ${created.id} created!`);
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
      setMessages((prev) => [...prev, "Please sign in on the Login / signup tab first so I can check your address and create a real booking draft."]);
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

  const statusTone = (s:string) => (s==="COMPLETED"||s==="SETTLED"||s==="Completed")?"green":(s.includes("CANCEL")||s==="REJECTED"||s==="DISPUTED"||s==="REFUNDED")?"red":(s==="REQUESTED"||s==="Requested")?"amber":"blue";
  const displayName = authUser?.name || authUser?.phone || (role==="Customer"?"Guest Customer":role==="Provider"?"Provider Guest":"Admin Guest");

  const header = <header className="topbar">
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
            {filteredProviders.map((p) => (
              <button key={p.id} className="popover-item" onClick={()=>{setSelectedProvider(p); go("provider-detail"); setSearch("");}}>
                <b>{p.name}</b>
                <small>{p.price} · {p.distance}</small>
              </button>
            ))}
            {matchedScreens.length === 0 && filteredProviders.length === 0 && (
              <div className="popover-item"><small>No matching screens or providers</small></div>
            )}
          </div>
        )}
      </div>

      <div className="dropdown-anchor">
        <button className="icon-btn" onClick={()=>{setShowNotifMenu(!showNotifMenu); setShowSearchMenu(false);}} title="Notifications">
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
              <span>{authUser ? authUser.phone : "Account"}</span>
              <button className="text-link" onClick={()=>setShowUserMenu(false)}>Close</button>
            </div>
            {!authUser ? (
              <button className="popover-item" onClick={()=>{setRole("Customer"); go("login");}}>
                <b>Sign in with OTP</b>
                <small>Customer, Provider, or Admin</small>
              </button>
            ) : (
              <>
                <button className="popover-item" onClick={()=>{setRole("Customer"); go("profile");}}>
                  <b>Profile &amp; settings</b>
                  <small>Manage details &amp; addresses</small>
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

  const pageTitle = <div className="page-heading"><div><div className="eyebrow">{role} / {current.group}</div><h1>{current.label}</h1><p>{current.description}</p></div><div className="heading-actions">{role==="Customer"&&<Button onClick={()=>go("booking")}><Plus size={16}/> Book a service</Button>}{role==="Provider"&&<Button onClick={()=>go("availability")}><CalendarDays size={16}/> Manage schedule</Button>}{role==="Admin"&&<Button onClick={()=>notify("Report exported.")}><Download size={16}/> Export report</Button>}</div></div>;

  const table = (headers:string[], rows:React.ReactNode[][]) => <div className="table-wrap"><table><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{r.map((c,j)=><td key={j}>{c}</td>)}</tr>)}</tbody></table></div>;
  const statCards = role==="Customer"
    ? <div className="metrics three"><Metric label="Total bookings" value={String(bookings.length)} change="Live" icon={CalendarCheck}/><Metric label="Completed" value={String(bookings.filter(b=>b.status==="COMPLETED"||b.status==="SETTLED").length)} change="Live" icon={CheckCircle2}/><Metric label="Verified providers" value={String(providersList.length)} change="PostGIS" icon={Star}/></div>
    : role==="Provider"
    ? <div className="metrics four"><Metric label="Bookings" value={String(bookings.length)} change="Live" icon={Wallet}/><Metric label="New requests" value={String(bookings.filter(b=>b.status==="REQUESTED").length)} change="Pending" icon={ClipboardList}/><Metric label="Completed jobs" value={String(bookings.filter(b=>b.status==="COMPLETED"||b.status==="SETTLED").length)} change="Live" icon={CheckCircle2}/><Metric label="Average rating" value="4.8" change="Verified" icon={Star}/></div>
    : <div className="metrics four"><Metric label="Gross merchandise value" value={adminAnalytics ? formatInr(adminAnalytics.gmvPaise) : "₹0"} change="Live" icon={TrendingUp}/><Metric label="Total bookings" value={String(adminAnalytics?.totalBookings ?? 0)} change="Live" icon={CalendarCheck}/><Metric label="Active providers" value={String(adminAnalytics?.verifiedProviders ?? providersList.length)} change="Live" icon={Users}/><Metric label="Platform take rate" value={`${adminAnalytics?.takeRatePct ?? 15}%`} change="Live" icon={CreditCard}/></div>;

  const allServices = categories.flatMap((c) => c.services.map((s) => ({ ...s, categoryName: c.name })));

  function renderCustomer() {
    switch(screen) {
      case "splash": return <div className="center-stage"><div className="brand-mark large"><Wrench size={34}/></div><h1>Service<span>Hub</span></h1><p>Everyday help. One trusted place.</p><Button onClick={()=>go("login")}>Get started <ArrowRight size={16}/></Button></div>;
      case "login": return <div className="auth-card"><div className="brand-mark"><Wrench/></div><h2>{authUser ? "Signed in" : "Welcome to ServiceHub"}</h2><p>{authUser ? `Active session: ${authUser.phone} (${authUser.role})` : "Sign in with OTP (+919876543210 Customer, +919900112233 Provider, +919000000001 Admin)."}</p><label>Mobile number</label><input className="field" value={otpPhone} onChange={e=>setOtpPhone(e.target.value)} placeholder="+919876543210"/><Button onClick={handleSendOtp}>Send OTP</Button>{devOtpHint&&<Pill tone="blue">Dev OTP: {devOtpHint}</Pill>}<label>Enter OTP</label><input className="field" value={otpCode} onChange={e=>setOtpCode(e.target.value)} placeholder="6-digit verification code"/><Button variant="secondary" onClick={handleVerifyOtp}>Verify &amp; continue</Button>{authUser&&<Button variant="secondary" onClick={handleSignOut}>Sign out</Button>}</div>;
      case "welcome": return <><section className="hero-banner"><div><Pill tone="light">YOUR NEIGHBOURHOOD, SORTED</Pill><h2>What can we help<br/>you with today?</h2><p>Book trusted professionals powered by live PostGIS geo-search.</p><div className="hero-search"><Search size={18}/><input placeholder="Try “Electrical” or “Plumbing”" value={search} onChange={e=>setSearch(e.target.value)}/><Button onClick={()=>go("providers")}>Search</Button></div></div><div className="hero-art"><div className="art-circle"><Wrench size={68}/></div><div className="floating-card"><BadgeCheck size={17}/> Verified professionals</div></div></section><div className="section-head"><div><h2>Browse by category</h2><p>Live categories from PostgreSQL</p></div><button className="text-link" onClick={()=>go("categories")}>View all <ArrowRight size={15}/></button></div><div className="category-grid">{(categories.length>0?categories.map((c,i)=>({name:c.name,color:["blue","green","purple","orange"][i%4]})):[{name:"Electrician",color:"blue"},{name:"Plumber",color:"green"},{name:"Home Cleaning",color:"purple"},{name:"AC & Appliance",color:"orange"}]).map(c=><button className="category-card" key={c.name} onClick={()=>{setSearch(c.name);go("providers");}}><span className={`category-icon ${c.color}`}><Wrench size={21}/></span><b>{c.name}</b><small>Explore services</small></button>)}</div><div className="section-head"><div><h2>Top-rated near you</h2><p>Live PostGIS radius search (Bengaluru)</p></div><button className="text-link" onClick={()=>go("providers")}>See all <ArrowRight size={15}/></button></div><div className="provider-grid">{providersList.map(p=><ProviderCard key={p.id} p={p} onClick={()=>{setSelectedProvider(p);go("provider-detail");}}/>)}</div><div className="promo-strip"><div><Pill tone="light">FIRST BOOKING OFFER</Pill><h3>Good help. Great beginnings.</h3><p>Use promo code at checkout.</p></div><strong>WELCOME10</strong></div></>;
      case "categories": return <><div className="category-grid large-grid">{categories.map((c,i)=><button className="category-card" key={c.id} onClick={()=>{if(c.services[0]){setSelectedServiceId(c.services[0].id);setService(c.services[0].name);}go("providers");}}><span className={`category-icon ${["blue","green","purple","orange"][i%4]}`}><Wrench size={22}/></span><b>{c.name}</b><small>{c.services.length} services available</small></button>)}</div></>;
      case "providers": return <><div className="toolbar"><div className="toolbar-search"><Search size={17}/><input placeholder="Search providers or services" value={search} onChange={e=>setSearch(e.target.value)}/></div><select className="field compact" value={filter} onChange={e=>setFilter(e.target.value)}><option>All</option><option>Top rated</option><option>Lowest price</option></select><Button variant="secondary" onClick={()=>notify("Filtered by PostGIS distance & rating.")}><SlidersHorizontal size={16}/> Filters</Button></div><div className="provider-grid">{filteredProviders.map(p=><ProviderCard key={p.id} p={p} onClick={()=>{setSelectedProvider(p);go("provider-detail");}}/>)}</div></>;
      case "provider-detail": return <><div className="profile-banner"><Avatar name={selectedProvider.name} color={selectedProvider.color} /><div><h2>{selectedProvider.name} <BadgeCheck className="verified" size={18}/></h2><p>{selectedProvider.service}</p><div className="inline-meta"><span><Star size={14} fill="currentColor"/> {selectedProvider.rating}</span><span>{selectedProvider.jobs}</span><span><MapPin size={14}/> {selectedProvider.distance}</span></div></div><div className="push-right"><Pill tone="green">Verified</Pill></div></div><div className="detail-columns"><div className="panel"><h3>Services offered</h3>{allServices.slice(0,4).map(x=><div className="service-line" key={x.id}><span>{x.name}</span><b>{formatInr(x.basePricePaise)}</b></div>)}</div><div className="panel booking-mini"><h3>Book this professional</h3><strong className="price">{selectedProvider.price}</strong><p className="muted">Final quote confirmed before work begins.</p><Button onClick={()=>go("booking")}>Choose a time <ArrowRight size={16}/></Button><small><ShieldCheck size={14}/> Secure payments · Verified provider</small></div></div></>;
      case "booking": return <div className="form-layout"><div className="panel form-panel"><h3>Tell us what you need</h3><label>Service</label><select className="field" value={selectedServiceId} onChange={e=>{setSelectedServiceId(e.target.value); const found=allServices.find(s=>s.id===e.target.value); if(found)setService(found.name);}}>{allServices.map(x=><option key={x.id} value={x.id}>{x.categoryName} — {x.name} ({formatInr(x.basePricePaise)})</option>)}</select><label>Service address</label><select className="field" value={addressId} onChange={e=>setAddressId(e.target.value)}>{addresses.length>0 ? addresses.map(a=><option key={a.id} value={a.id}>{a.label} · {a.line1}, {a.city}</option>) : <option value="">Home · 12 MG Road, Bengaluru (sign in to save)</option>}</select><label>Preferred date</label><input className="field" type="date" value={date} onChange={e=>setDate(e.target.value)}/><label>Preferred time</label><select className="field" value={time} onChange={e=>setTime(e.target.value)}>{["10:00 AM","12:30 PM","2:30 PM","4:00 PM","6:00 PM"].map(x=><option key={x}>{x}</option>)}</select><Button onClick={()=>go("checkout")}>Continue to checkout <ArrowRight size={16}/></Button></div><div className="panel"><h3>Selected professional</h3><div className="person-row"><Avatar name={selectedProvider.name}/><div><b>{selectedProvider.name}</b><small>★ {selectedProvider.rating} · Verified</small></div></div><hr/><p className="muted">Your provider will confirm the request before payment is captured.</p><Pill tone="green">Free cancellation before acceptance</Pill></div></div>;
      case "checkout": return <div className="form-layout"><div className="panel form-panel"><h3>Payment method</h3><div className="payment-option selected"><CreditCard/><div><b>Razorpay Route (UPI / Cards)</b><small>Settlement held until completion</small></div><CheckCircle2 className="verified"/></div><label>Promo code</label><div className="input-action"><input className="field" value={promoCode} onChange={e=>setPromoCode(e.target.value)} placeholder="Enter promo code"/><Button variant="secondary" onClick={handleApplyPromo}>Apply</Button></div><Button onClick={addBooking}>Confirm booking <ArrowRight size={16}/></Button></div><div className="panel"><h3>Order summary</h3><div className="service-line"><span>{service}</span><b>{formatInr(selectedProvider.pricePaise)}</b></div>{discountPaise>0&&<div className="service-line"><span>Promo discount</span><b>-{formatInr(discountPaise)}</b></div>}<hr/><div className="service-line total"><b>Total</b><strong>{formatInr(Math.max(0, selectedProvider.pricePaise - discountPaise))}</strong></div></div></div>;
      case "tracking": return <><div className="panel tracking-panel"><div className="tracking-top"><div><Pill tone="green">Live tracking</Pill><h2>{bookings[0]?.service ?? "No active booking"}</h2><p className="muted">{bookings[0] ? `${bookings[0].id} · ${bookings[0].status}` : "Create a booking to track it here."}</p></div></div><div className="map-placeholder"><div className="map-pin"><MapPin size={24} fill="currentColor"/></div><span className="map-label">Bengaluru · PostGIS Zone</span></div><div className="timeline">{["REQUESTED","PROVIDER_ACCEPTED","CONFIRMED","IN_PROGRESS","COMPLETED"].map((x,i)=><div className={`timeline-step ${i<2?"done":""}`} key={x}><span>{i<2?<Check size={13}/>:i+1}</span><div><b>{x}</b></div></div>)}</div></div></>;
      case "my-bookings": return <>{!authUser ? <div className="panel"><p>Sign in with OTP to view your live bookings.</p><Button onClick={()=>go("login")}>Go to OTP Login</Button></div> : <><div className="tabs">{["All","REQUESTED","PROVIDER_ACCEPTED","CONFIRMED","COMPLETED"].map(x=><button className={filter===x?"active":""} onClick={()=>setFilter(x)} key={x}>{x}</button>)}</div>{table(["Booking","Service & provider","Schedule","Amount","Status","Action"],bookings.filter(b=>filter==="All"||b.status===filter).map(b=>[<b>{b.id.slice(0,10)}</b>,<div><b>{b.service}</b><small className="table-sub">{b.provider}</small></div>,b.date,b.amount,<Pill tone={statusTone(b.status)}>{b.status}</Pill>,<div style={{display:"flex",gap:6}}>{b.status==="PROVIDER_ACCEPTED"&&<Button small onClick={()=>handlePayBooking(b.id)}>Pay</Button>}{b.status==="IN_PROGRESS"&&<Button small onClick={()=>handleBookingAction(b.id,"COMPLETED")}>Complete</Button>}{b.status==="REQUESTED"&&<Button small variant="secondary" onClick={()=>handleBookingAction(b.id,"CANCELLED_BY_CUSTOMER")}>Cancel</Button>}</div>]))}</>}</>;
      case "reviews": return <div className="form-layout"><div className="panel form-panel"><h3>Share your experience</h3><label>Completed booking</label><select className="field" value={selectedReviewBookingId} onChange={e=>setSelectedReviewBookingId(e.target.value)}>{bookings.filter(b=>b.status==="COMPLETED"||b.status==="SETTLED").map(b=><option key={b.id} value={b.id}>{b.service} · {b.provider}</option>)}</select><label>Your rating</label><div className="rating-picker">{[1,2,3,4,5].map(n=><button key={n} onClick={()=>setRating(n)} className={n<=rating?"on":""}><Star fill="currentColor"/></button>)}</div><label>Your review</label><textarea className="field" value={review} onChange={e=>setReview(e.target.value)} placeholder="What went well?"/><Button onClick={async()=>{if(!selectedReviewBookingId){notify("No completed booking selected.");return;}try{await apiFetch("/reviews",{method:"POST",body:JSON.stringify({bookingId:selectedReviewBookingId,rating,comment:review})});notify("Verified review submitted!");setReview("");}catch(err){notify((err as Error).message);}}}>Submit review</Button></div><div className="panel"><h3>Verified-only reviews</h3><p className="muted">Only COMPLETED or SETTLED bookings can be reviewed.</p><Pill tone="green">Anti-fraud enforced</Pill></div></div>;
      case "assistant": return <div className="chat-panel"><div className="chat-header"><div className="brand-mark"><MessageCircle/></div><div><b>ServiceHub AI Assistant</b><small><span className="online-dot"/> Tool-calling agent</small></div><Pill tone="green">AI assistant</Pill></div><div className="chat-messages">{messages.map((m,i)=><div className={`chat-bubble ${i===0||i%2===0?"bot":"user"}`} key={i}>{m}</div>)}{pendingDraft&&<div className="chat-bubble bot"><b>Draft: {pendingDraft.serviceName}</b><br/>Provider: {pendingDraft.providerName} · {formatInr(pendingDraft.pricePaise)}<div style={{marginTop:8}}><Button small onClick={handleConfirmAssistantDraft}>Confirm &amp; Create Booking</Button></div></div>}<div className="suggestions">{["I need an electrician for a fan repair tomorrow","I need a plumber","I want a refund"].map(x=><button onClick={()=>handleSendAssistant(x)} key={x}>{x}</button>)}</div></div><div className="chat-compose"><input value={chat} onChange={e=>setChat(e.target.value)} placeholder="Describe the service you need..." onKeyDown={e=>{if(e.key==="Enter")handleSendAssistant();}}/><Button onClick={()=>handleSendAssistant()}><ArrowRight/></Button></div></div>;
      case "profile": return <div className="detail-columns"><div className="panel form-panel"><div className="person-row"><Avatar name={displayName} color="purple"/><div><h3>{displayName}</h3><small className="muted">{authUser ? `${authUser.role} · ${authUser.phone}` : "Not signed in"}</small></div></div><Button variant="secondary" onClick={handleSignOut}>Sign out</Button></div><div className="panel"><h3>Saved addresses</h3>{addresses.map(a=><p key={a.id}><b>{a.label}</b><small className="table-sub">{a.line1}, {a.city}</small></p>)}</div></div>;
      default: return null;
    }
  }

  function renderProvider() {
    switch(screen) {
      case "provider-dashboard": return <>{statCards}<div className="panel"><div className="section-head"><div><h3>Recent booking requests</h3><p>Live bookings for your provider account</p></div><button className="text-link" onClick={()=>go("requests")}>View all</button></div>{table(["Booking","Service","Slot","Amount","Status","Action"],bookings.map(b=>[<b>{b.id.slice(0,10)}</b>,b.service,b.date,b.amount,<Pill tone={statusTone(b.status)}>{b.status}</Pill>,<div style={{display:"flex",gap:6}}>{b.status==="REQUESTED"&&<><Button small onClick={()=>handleBookingAction(b.id,"PROVIDER_ACCEPTED")}>Accept</Button><Button small variant="secondary" onClick={()=>handleBookingAction(b.id,"REJECTED")}>Reject</Button></>}{b.status==="CONFIRMED"&&<Button small onClick={()=>handleBookingAction(b.id,"PROVIDER_EN_ROUTE")}>En Route</Button>}{b.status==="PROVIDER_EN_ROUTE"&&<Button small onClick={()=>handleBookingAction(b.id,"IN_PROGRESS")}>Start</Button>}</div>]))}</div></>;
      case "requests": return <div className="panel"><div className="toolbar"><div><h3>Incoming requests</h3><p>Manage live bookings</p></div><Pill tone="amber">{bookings.filter(b=>b.status==="REQUESTED").length} awaiting</Pill></div>{bookings.map(b=><div className="request-card" key={b.id}><Avatar name={b.service}/><div className="request-info"><b>{b.service}</b><strong>{b.status}</strong><small>{b.date}</small></div><div className="request-price"><b>{b.amount}</b></div>{b.status==="REQUESTED"&&<><Button small onClick={()=>handleBookingAction(b.id,"PROVIDER_ACCEPTED")}>Accept</Button><Button small variant="secondary" onClick={()=>handleBookingAction(b.id,"REJECTED")}>Decline</Button></>}</div>)}</div>;
      default: return <div className="panel"><h3>{current.label}</h3><p className="muted">Switch to Dashboard or Booking requests to manage live provider jobs.</p></div>;
    }
  }

  function renderAdmin() {
    switch(screen) {
      case "overview":
      case "analytics":
        return <>{statCards}<div className="panel"><h3>Marketplace financial summary</h3><div className="service-line"><span>GMV</span><b>{adminAnalytics ? formatInr(adminAnalytics.gmvPaise) : "Sign in as Admin (+919000000001)"}</b></div><div className="service-line"><span>Platform commission</span><b>{adminAnalytics ? formatInr(adminAnalytics.commissionPaise) : "—"}</b></div><div className="service-line"><span>Provider earnings</span><b>{adminAnalytics ? formatInr(adminAnalytics.providerEarningsPaise) : "—"}</b></div></div></>;
      case "verification-queue":
        return <div className="panel"><div className="section-head"><div><h3>Verification queue</h3><p>Pending KYC providers</p></div><Pill tone="amber">{pendingProviders.length} pending</Pill></div>{pendingProviders.filter(x=>!approved.includes(x.id)).map((p,i)=><div className="verification-row" key={p.id}><Avatar name={p.businessName} color={["blue","green","purple","orange"][i%4]}/><div><b>{p.businessName}</b><small>{p.city} · {p.documents.length} documents</small></div><div className="push-right"><Button small onClick={async()=>{await apiFetch(`/providers/admin/${p.id}/verify`,{method:"PATCH",body:JSON.stringify({status:"VERIFIED"})});setApproved([...approved,p.id]);notify("Provider verified!");}}>Approve</Button></div></div>)}</div>;
      case "disputes":
        return <div className="panel"><div className="section-head"><div><h3>Disputes &amp; refunds</h3><p>Resolve open cases</p></div><Pill tone="red">{disputes.filter(d=>d.status==="OPEN").length} open</Pill></div>{disputes.map(d=><div className="dispute-row" key={d.id}><div><b>{d.reason}</b><small>Booking {d.booking.id} · {d.status}</small></div><div className="push-right">{d.status==="OPEN"&&<Button small onClick={async()=>{await apiFetch(`/admin/disputes/${d.id}/resolve`,{method:"PATCH",body:JSON.stringify({resolution:"Refund approved",issueRefund:true})});if(authUser)refreshAuthedData(authUser);notify("Dispute resolved with refund.");}}>Resolve &amp; Refund</Button>}</div></div>)}</div>;
      case "commissions":
        return <div className="panel form-panel"><h3>Commission configuration</h3><label>Default commission (%)</label><input className="field" type="number" min="1" max="50" value={commission} onChange={e=>setCommission(e.target.value)}/><Button onClick={()=>notify(`Commission set to ${commission}%`)}>Save rule</Button></div>;
      default:
        return <div className="panel"><h3>{current.label}</h3><p className="muted">Sign in as Admin (+919000000001) on Login / signup to load live Admin data.</p></div>;
    }
  }

  return <div className="app-shell">
    {sidebarOpen&&<button className="scrim" onClick={()=>setSidebarOpen(false)} aria-label="Close menu"/>}
    <aside className={`sidebar ${sidebarOpen?"open":""}`}>
      <div className="brand"><div className="brand-mark"><Wrench size={20}/></div><div><b>Service<span>Hub</span></b><small>LOCAL SERVICES, SIMPLIFIED</small></div><button className="close-sidebar" onClick={()=>setSidebarOpen(false)}><X size={18}/></button></div>
      <div className="role-switch"><small>WORKSPACE</small><select value={role} onChange={e=>{const r=e.target.value as Role;setRole(r);setScreen(screens[r][0].id);}}><option>Customer</option><option>Provider</option><option>Admin</option></select></div>
      <div className="nav-scroll">{Object.entries(grouped).map(([group,items])=><div className="nav-group" key={group}><small>{group}</small>{items.map(item=>{const Icon=item.icon;return <button key={item.id} onClick={()=>go(item.id)} className={`nav-item ${screen===item.id?"active":""}`}><Icon size={17}/><span>{item.label}</span>{item.id==="requests"&&role==="Provider"&&<i className="nav-count">{bookings.filter(b=>b.status==="REQUESTED").length}</i>}</button>;})}</div>)}</div>
      <div className="sidebar-bottom"><div className="help-card"><div className="help-icon"><CircleHelp size={17}/></div><b>Need a hand?</b><p>Ask our AI assistant anytime.</p><button onClick={()=>{setRole("Customer");go("assistant");}}>Open AI Assistant <ArrowRight size={13}/></button></div><button className="nav-item" onClick={()=>go("profile")}><Settings size={17}/> Settings</button><button className="nav-item" onClick={handleSignOut}><LogOut size={17}/> Sign out</button></div>
    </aside>
    <main className="main-area">{header}<div className="page-content">{pageTitle}{role==="Customer"?renderCustomer():role==="Provider"?renderProvider():renderAdmin()}</div><footer><span>© 2026 ServiceHub Technologies</span><span>Made for better everyday services <span className="footer-heart">✦</span></span></footer></main>
    {toast&&<div className="toast"><CheckCircle2 size={17}/>{toast}</div>}
    {modal&&<div className="modal-backdrop" onClick={()=>setModal("")}><div className="modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setModal("")}><X size={18}/></button><div className="modal-icon"><FileText/></div><h2>{modal}</h2><div className="modal-actions"><Button variant="secondary" onClick={()=>setModal("")}>Close</Button></div></div></div>}
  </div>;
}

function ProviderCard({p,onClick}:{p:UiProvider;onClick:()=>void}) {
  return <button className="provider-card" onClick={onClick}><div className="provider-card-top"><Avatar name={p.name} color={p.color}/><Pill tone="green"><BadgeCheck size={12}/> Verified</Pill></div><h3>{p.name}</h3><p>{p.service}</p><div className="provider-stats"><span><Star size={14} fill="currentColor"/> {p.rating} <small>({p.jobs})</small></span><span><MapPin size={14}/> {p.distance}</span></div><div className="provider-card-bottom"><b>{p.price}</b><span>View profile <ArrowRight size={14}/></span></div></button>;
}
