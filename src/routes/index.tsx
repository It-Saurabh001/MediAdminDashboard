import { useEffect, useMemo, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Activity,
  AlertCircle,
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeIndianRupee,
  BarChart3,
  Bell,
  Blocks,
  Boxes,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Clock3,
  FileClock,
  FilePlus2,
  FileText,
  Filter,
  FlaskConical,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  MoreHorizontal,
  Package,
  PackageCheck,
  PackagePlus,
  PackageSearch,
  Pill,
  Plus,
  ScanLine,
  Search,
  Settings2,
  ShieldCheck,
  ShoppingCart,
  Truck,
  UserCog,
  Users,
  Warehouse,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import appIcon from "@/assets/app-icon.png";
import { PageHeading } from "@/components/page-heading";
import { AuthPage, authScreens, type AuthScreen } from "@/components/screens/auth-screens";
import { EditProduct } from "@/components/screens/edit-product";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "GreenShield Pharmacy Admin | Stock, Orders & Sales" },
      { name: "description", content: "A mobile-friendly pharmacy administration workspace for products, orders, stock, and sales." },
      { property: "og:title", content: "GreenShield Pharmacy Admin" },
      { property: "og:description", content: "Manage pharmacy products, orders, stock alerts, and sales in one clear workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PharmacyApp,
});

type Screen =
  | "Dashboard" | "Products" | "Orders" | "Inventory" | "More"
  | "Reports" | "Top products" | "Barcode scanner" | "Product details" | "Add product"
  | "Batches" | "Batch details" | "Stock purchase" | "Stock adjustment" | "Stock movements"
  | "Order details" | "Prescription" | "Invoice" | "Sales history"
  | "Customers" | "Customer details" | "Edit customer" | "Admins" | "Admin details"
  | "Suppliers" | "Supplier details" | "Audit log" | "My profile" | "Settings & about"
  | "Edit product" | AuthScreen;

type MainTab = "Dashboard" | "Products" | "Orders" | "Inventory" | "More";

type Product = {
  name: string;
  category: string;
  pack: string;
  stock: number;
  price: number;
  expiry: string;
  code: string;
};

type Order = { id: string; customer: string; items: string; amount: number; status: "Pending" | "Approved" | "Sold" | "Cancelled" | "Returned"; time: string; rx: boolean };

const bottomTabs: { name: MainTab; icon: LucideIcon }[] = [
  { name: "Dashboard", icon: LayoutDashboard },
  { name: "Products", icon: Pill },
  { name: "Orders", icon: ClipboardList },
  { name: "Inventory", icon: Warehouse },
  { name: "More", icon: MoreHorizontal },
];

const initialProducts: Product[] = [
  { name: "Paracetamol 500mg", category: "Pain relief", pack: "Strip of 15 tablets", stock: 248, price: 24.5, expiry: "Aug 2027", code: "MED-00128" },
  { name: "Amoxicillin 250mg", category: "Antibiotics", pack: "Strip of 10 capsules", stock: 84, price: 68, expiry: "Oct 2026", code: "MED-00243" },
  { name: "Vitamin C 500mg", category: "Vitamins", pack: "Bottle of 30 tablets", stock: 156, price: 119, expiry: "Jan 2028", code: "MED-00356" },
  { name: "Cetirizine 10mg", category: "Allergy", pack: "Strip of 10 tablets", stock: 11, price: 32, expiry: "Sep 2026", code: "MED-00415" },
  { name: "Omeprazole 20mg", category: "Digestive care", pack: "Strip of 10 capsules", stock: 0, price: 56, expiry: "Nov 2027", code: "MED-00504" },
  { name: "ORS Hydration Salts", category: "Wellness", pack: "Pack of 21.8g", stock: 97, price: 21, expiry: "Feb 2027", code: "MED-00661" },
];

const initialOrders: Order[] = [
  { id: "ORD-2498", customer: "Aarav Mehta", items: "Paracetamol 500mg · 2 items", amount: 248, status: "Pending", time: "8 min ago", rx: false },
  { id: "ORD-2497", customer: "Priya Sharma", items: "Amoxicillin 250mg · 1 item", amount: 426, status: "Pending", time: "24 min ago", rx: true },
  { id: "ORD-2496", customer: "Rohan Das", items: "Vitamin C 500mg · 3 items", amount: 357, status: "Approved", time: "1 hr ago", rx: false },
  { id: "ORD-2495", customer: "Meera Kapoor", items: "Cetirizine 10mg · 1 item", amount: 96, status: "Sold", time: "2 hrs ago", rx: false },
];

const menuGroups: { title: string; items: { label: Screen; subtitle: string; icon: LucideIcon }[] }[] = [
  { title: "Insights", items: [{ label: "Reports", subtitle: "Sales & performance", icon: BarChart3 }, { label: "Top products", subtitle: "Best sellers", icon: ArrowUpRight }, { label: "Sales history", subtitle: "All transactions", icon: BadgeIndianRupee }] },
  { title: "People & partners", items: [{ label: "Customers", subtitle: "Customer accounts", icon: Users }, { label: "Admins", subtitle: "Team access", icon: UserCog }, { label: "Suppliers", subtitle: "Stock suppliers", icon: Truck }] },
  { title: "Workspace", items: [{ label: "Audit log", subtitle: "Recent changes", icon: FileClock }, { label: "My profile", subtitle: "Account & security", icon: ShieldCheck }, { label: "Settings & about", subtitle: "Preferences · v1.4.0", icon: Settings2 }] },
];

// Pages without an in-app button can be previewed by URL until the API drives them.
const hashScreens: Record<string, Screen> = {
  "#splash": "Splash", "#login": "Login", "#otp": "Verify OTP", "#forgot-password": "Forgot password",
  "#reset-password": "Reset password", "#signup": "Create account", "#blocked": "Account blocked",
  "#update": "Update required", "#edit-product": "Edit product",
};

const isAuthScreen = (screen: Screen): screen is AuthScreen => (authScreens as readonly string[]).includes(screen);

function PharmacyApp() {
  const [screen, setScreen] = useState<Screen>("Dashboard");
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [query, setQuery] = useState("");
  const [orderFilter, setOrderFilter] = useState("All orders");
  const [inventoryFilter, setInventoryFilter] = useState("Near expiry");
  const [productFilter, setProductFilter] = useState("All items");
  const [selectedProduct, setSelectedProduct] = useState<Product>(initialProducts[0]);
  const [selectedOrder, setSelectedOrder] = useState<Order>(initialOrders[0]);
  const [notice, setNotice] = useState("");

  const activeTab: MainTab = ["Dashboard", "Products", "Orders", "Inventory", "More"].includes(screen) ? screen as MainTab : "More";
  const visibleProducts = useMemo(() => products.filter((product) => {
    const matchesText = `${product.name} ${product.category} ${product.code}`.toLowerCase().includes(query.toLowerCase());
    const matchesFilter = productFilter === "All items" || (productFilter === "Low stock" && product.stock > 0 && product.stock <= 15) || (productFilter === "Out of stock" && product.stock === 0);
    return matchesText && matchesFilter;
  }), [products, query, productFilter]);
  const visibleOrders = useMemo(() => orders.filter((order) => {
    const textMatch = `${order.id} ${order.customer} ${order.items}`.toLowerCase().includes(query.toLowerCase());
    return textMatch && (orderFilter === "All orders" || order.status.toLowerCase() === orderFilter.toLowerCase());
  }), [orders, query, orderFilter]);

  const openScreen = (next: Screen) => { setScreen(next); setQuery(""); setNotice(""); };
  useEffect(() => {
    const showHashScreen = () => {
      const next = hashScreens[window.location.hash];
      if (next) { setScreen(next); setNotice(""); }
    };
    showHashScreen();
    window.addEventListener("hashchange", showHashScreen);
    return () => window.removeEventListener("hashchange", showHashScreen);
  }, []);
  // Like a page load, every new screen starts at the top without animating there.
  useEffect(() => { window.scrollTo({ top: 0, behavior: "instant" }); }, [screen]);
  const openProduct = (product: Product) => { setSelectedProduct(product); openScreen("Product details"); };
  const openOrder = (order: Order) => { setSelectedOrder(order); openScreen("Order details"); };
  const setOrderStatus = (status: Order["status"]) => {
    setOrders((current) => current.map((order) => order.id === selectedOrder.id ? { ...order, status } : order));
    setSelectedOrder((current) => ({ ...current, status }));
    setNotice(`Order ${selectedOrder.id} marked ${status.toLowerCase()}.`);
  };

  if (isAuthScreen(screen)) {
    return <AuthPage screen={screen} notice={notice} go={(next, message = "") => { openScreen(next); setNotice(message); }} />;
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand-lockup">
          <img src={appIcon} alt="GreenShield Pharmacy" className="brand-logo" />
          <div><div className="brand-name">GreenShield</div><div className="brand-subtitle">PHARMACY ADMIN</div></div>
        </div>
        <nav className="top-nav" aria-label="Workspace">
          {bottomTabs.map(({ name, icon: Icon }) => (
            <Button key={name} variant="ghost" className="nav-button" data-active={activeTab === name} onClick={() => openScreen(name)} aria-current={activeTab === name ? "page" : undefined}>
              <Icon size={17} /><span>{name}</span>{name === "Orders" && <span className="nav-badge">8</span>}
            </Button>
          ))}
        </nav>
        <div className="header-actions">
          <span className="online-dot" role="img" aria-label="Pharmacy open · All systems normal" title="Pharmacy open · All systems normal" />
          <span className="header-date">Monday, 16 November 2026</span>
          <Button variant="ghost" size="icon" aria-label="Notifications" onClick={() => setNotice("You’re all caught up on notifications.")}><Bell size={18} /></Button>
          <span className="avatar-initials" aria-label="Admin profile">AS</span>
        </div>
      </header>

      <div className="app-layout">
        <main className="main-content">
          {notice && <div className="mb-4 flex items-center justify-between gap-2 rounded-lg border border-border bg-green-soft px-3 py-2 text-xs text-foreground" role="status"><span>{notice}</span><Button variant="ghost" size="icon" aria-label="Dismiss message" onClick={() => setNotice("")}><X size={14} /></Button></div>}
          {screen === "Dashboard" && <Dashboard openScreen={openScreen} products={products} orders={orders} />}
          {screen === "Products" && <ProductList products={visibleProducts} query={query} setQuery={setQuery} filter={productFilter} setFilter={setProductFilter} openProduct={openProduct} onAdd={() => openScreen("Add product")} onScan={() => openScreen("Barcode scanner")} />}
          {screen === "Orders" && <OrderList orders={visibleOrders} query={query} setQuery={setQuery} filter={orderFilter} setFilter={setOrderFilter} openOrder={openOrder} />}
          {screen === "Inventory" && <Inventory openScreen={openScreen} filter={inventoryFilter} setFilter={setInventoryFilter} />}
          {screen === "More" && <MoreMenu openScreen={openScreen} />}
          {screen === "Add product" && <ProductForm onBack={() => openScreen("Products")} onSave={(product) => { setProducts((current) => [product, ...current]); openScreen("Products"); setNotice(`${product.name} added to products.`); }} />}
          {screen === "Product details" && <ProductDetail product={selectedProduct} openScreen={openScreen} onBack={() => openScreen("Products")} />}
          {screen === "Edit product" && <EditProduct key={selectedProduct.code} product={selectedProduct} onBack={() => openScreen("Product details")} onDeactivate={() => { openScreen("Product details"); setNotice(`${selectedProduct.name} deactivated.`); }} onSave={(changes) => { const updated = { ...selectedProduct, ...changes }; setProducts((list) => list.map((product) => product.code === updated.code ? updated : product)); setSelectedProduct(updated); openScreen("Product details"); setNotice(`${updated.name} saved.`); }} />}
          {screen === "Order details" && <OrderDetail order={selectedOrder} onBack={() => openScreen("Orders")} onStatus={setOrderStatus} openScreen={openScreen} />}
          {screen === "Barcode scanner" && <Scanner onBack={() => openScreen("Products")} onFound={() => openProduct(products[0])} />}
          {screen === "Reports" && <Reports openScreen={openScreen} />}
          {screen === "Top products" && <TopProducts products={products} onBack={() => openScreen("Reports")} />}
          {screen === "Batches" && <Batches product={selectedProduct} openScreen={openScreen} onBack={() => openScreen("Product details")} />}
          {screen === "Batch details" && <SimpleDetails title="Batch details" subtitle={`${selectedProduct.name} · Batch B-2408-01`} fields={[["Batch number", "B-2408-01"], ["Expiry date", selectedProduct.expiry], ["Available quantity", `${selectedProduct.stock} units`], ["Supplier", "Wellcare Distributors"]]} actions={[{ label: "Write off stock", click: () => setNotice("Write-off recorded for review.") }]} onBack={() => openScreen("Batches")} />}
          {screen === "Stock purchase" && <StockPurchase product={selectedProduct} onBack={() => openScreen("Batches")} onSave={() => { setProducts((list) => list.map((product) => product.code === selectedProduct.code ? { ...product, stock: product.stock + 50 } : product)); openScreen("Batches"); setNotice("Stock purchase recorded: 50 units received."); }} />}
          {screen === "Stock adjustment" && <SimpleDetails title="Adjust stock" subtitle={`Update ${selectedProduct.name} batch quantities.`} fields={[["Batch", "B-2408-01"], ["Adjustment", "+ 10 units"], ["Reason", "Stock count correction"]]} actions={[{ label: "Confirm adjustment", click: () => { setNotice("Stock adjustment saved."); openScreen("Batches"); } }]} onBack={() => openScreen("Batches")} />}
          {screen === "Stock movements" && <StockMovements product={selectedProduct} onBack={() => openScreen("Product details")} />}
          {screen === "Prescription" && <Prescription onBack={() => openScreen("Order details")} onVerify={() => setNotice("Prescription verified for this order.")} />}
          {screen === "Invoice" && <Invoice order={selectedOrder} onBack={() => openScreen("Order details")} />}
          {screen === "Sales history" && <SalesHistory orders={orders} query={query} setQuery={setQuery} openOrder={openOrder} />}
          {screen === "Customers" && <PeopleList title="Customers" subtitle="Manage pharmacy customer accounts." icon={Users} search={query} setSearch={setQuery} openDetails={() => openScreen("Customer details")} />}
          {screen === "Customer details" && <SimpleDetails title="Customer profile" subtitle="Aarav Mehta · Customer since March 2025" fields={[["Phone", "+91 98765 43210"], ["Email", "aarav.mehta@email.com"], ["Orders", "12 completed"], ["Account status", "Active"]]} actions={[{ label: "Edit customer", click: () => openScreen("Edit customer") }, { label: "View orders", click: () => openScreen("Orders") }]} onBack={() => openScreen("Customers")} />}
          {screen === "Edit customer" && <GenericForm title="Edit customer" onBack={() => openScreen("Customer details")} onSave={() => { openScreen("Customer details"); setNotice("Customer details saved."); }} fields={["Full name", "Phone number", "Email address", "Address", "Pincode"]} />}
          {screen === "Admins" && <PeopleList title="Administrators" subtitle="Manage who can access your pharmacy workspace." icon={UserCog} search={query} setSearch={setQuery} openDetails={() => openScreen("Admin details")} actionLabel="Add admin" />}
          {screen === "Admin details" && <GenericForm title="Administrator details" onBack={() => openScreen("Admins")} onSave={() => { openScreen("Admins"); setNotice("Administrator details saved."); }} fields={["Full name", "Work email", "Phone number", "Role"]} />}
          {screen === "Suppliers" && <PeopleList title="Suppliers" subtitle="Your pharmacy’s trusted stock partners." icon={Truck} search={query} setSearch={setQuery} openDetails={() => openScreen("Supplier details")} actionLabel="Add supplier" />}
          {screen === "Supplier details" && <GenericForm title="Supplier details" onBack={() => openScreen("Suppliers")} onSave={() => { openScreen("Suppliers"); setNotice("Supplier details saved."); }} fields={["Supplier name", "Contact person", "Phone number", "Email address", "GST number", "Address"]} />}
          {screen === "Audit log" && <AuditLog onBack={() => openScreen("More")} />}
          {screen === "My profile" && <Profile onBack={() => openScreen("More")} onLogout={() => { openScreen("Login"); setNotice("You’ve been signed out of this preview."); }} />}
          {screen === "Settings & about" && <Settings onBack={() => openScreen("More")} />}
        </main>
      </div>

      <nav className="bottom-nav" aria-label="Main navigation">
        {bottomTabs.map(({ name, icon: Icon }) => <button key={name} className="bottom-nav-button" data-active={activeTab === name} onClick={() => openScreen(name)} aria-current={activeTab === name ? "page" : undefined}><Icon /><span>{name}</span></button>)}
      </nav>
    </div>
  );
}

function Dashboard({ openScreen, products, orders }: { openScreen: (screen: Screen) => void; products: Product[]; orders: Order[] }) {
  const pending = orders.filter((order) => order.status === "Pending").length;
  const stats: { title: string; value: string; foot: string; icon: LucideIcon; tone: string; target: Screen }[] = [
    { title: "Total products", value: String(products.length + 242), foot: "Across 18 categories", icon: Pill, tone: "", target: "Products" },
    { title: "Pending orders", value: String(pending + 6), foot: "3 need your attention", icon: ShoppingCart, tone: "teal", target: "Orders" },
    { title: "Low stock", value: "12", foot: "Restock recommended", icon: PackageSearch, tone: "amber", target: "Inventory" },
    { title: "Near expiry", value: "7", foot: "Next 30 days", icon: Clock3, tone: "rose", target: "Inventory" },
  ];
  return <>
    <PageHeading title="Dashboard" description="Here’s what’s happening at your pharmacy today." ><Button variant="outline" size="sm" onClick={() => openScreen("Reports")}><CalendarDays size={15} />This week<ChevronDown size={14} /></Button></PageHeading>
    <section className="dashboard-welcome"><div className="welcome-copy"><p className="welcome-eyebrow">Monday · 16 November 2026</p><h2 className="welcome-title">Good morning, Admin</h2><p className="welcome-description">Your pharmacy is running smoothly. Here’s your daily snapshot.</p></div><img src={appIcon} alt="" className="welcome-logo" /></section>
    <div className="stats-grid">{stats.map(({ title, value, foot, icon: Icon, tone, target }) => <button className="stat-card" key={title} onClick={() => openScreen(target)}><div className="stat-top"><span className="stat-label">{title}</span><span className={`stat-icon ${tone}`}><Icon size={16} /></span></div><div className="stat-bottom"><span className="stat-value">{value}</span><span className="stat-foot">{foot}</span></div></button>)}</div>
    <div className="section-row"><h2 className="section-title">Today at a glance</h2><span className="section-note">Updated just now</span></div>
    <div className="stats-grid">
      <button className="stat-card" onClick={() => openScreen("Inventory")}><div className="stat-top"><span className="stat-label">Expired stock</span><span className="stat-icon rose"><AlertCircle size={16} /></span></div><div className="stat-bottom"><span className="stat-value">2</span><span className="stat-foot">Requires write-off</span></div></button>
      <button className="stat-card" onClick={() => openScreen("Inventory")}><div className="stat-top"><span className="stat-label">Out of stock</span><span className="stat-icon amber"><Boxes size={16} /></span></div><div className="stat-bottom"><span className="stat-value">4</span><span className="stat-foot">Items unavailable</span></div></button>
      <button className="stat-card" onClick={() => openScreen("Sales history")}><div className="stat-top"><span className="stat-label">Today’s sales</span><span className="stat-icon teal"><BadgeIndianRupee size={16} /></span></div><div className="stat-bottom"><span className="stat-value">₹18.4k</span><span className="stat-foot"><ArrowUpRight size={12} className="inline text-primary" /> 12.8% vs yesterday</span></div></button>
      <button className="stat-card" onClick={() => openScreen("Reports")}><div className="stat-top"><span className="stat-label">Completed orders</span><span className="stat-icon"><PackageCheck size={16} /></span></div><div className="stat-bottom"><span className="stat-value">32</span><span className="stat-foot">Today so far</span></div></button>
    </div>
    <div className="section-row"><h2 className="section-title">Quick actions</h2></div>
    <div className="quick-grid">{[{ title: "Add product", icon: Plus, to: "Add product" as Screen }, { title: "Scan barcode", icon: ScanLine, to: "Barcode scanner" as Screen }, { title: "View reports", icon: BarChart3, to: "Reports" as Screen }].map(({ title, icon: Icon, to }) => <button className="quick-action" key={title} onClick={() => openScreen(to)}><Icon className="quick-action-icon" size={18} /><span className="quick-action-label">{title}</span></button>)}</div>
    <div className="section-row"><h2 className="section-title">Sales & activity</h2><Button variant="ghost" size="sm" onClick={() => openScreen("Reports")}>Full report<ArrowRight size={14} /></Button></div>
    <div className="dashboard-grid">
      <section className="panel"><div className="panel-heading"><h3 className="panel-title">Sales overview</h3><div className="chart-legend"><span className="legend-item"><span className="legend-dot" />Sales</span><span className="legend-item"><span className="legend-dot teal" />Orders</span></div></div><div className="panel-body"><SalesChart /></div></section>
      <section className="panel"><div className="panel-heading"><h3 className="panel-title">Recent orders</h3><Button variant="ghost" size="sm" onClick={() => openScreen("Orders")}>View all<ArrowRight size={13} /></Button></div><div className="panel-body"><div className="activity-list">{orders.slice(0, 3).map((order) => <div className="activity-row" key={order.id}><span className="activity-symbol"><ShoppingCart size={15} /></span><div className="activity-copy"><div className="activity-name">{order.customer}</div><div className="activity-meta">{order.id} · {order.time}</div></div><span className="activity-price">₹{order.amount}</span></div>)}</div></div></section>
    </div>
    <div className="section-row"><h2 className="section-title">Inventory alerts</h2><Button variant="ghost" size="sm" onClick={() => openScreen("Inventory")}>View inventory<ArrowRight size={13} /></Button></div>
    <div className="alert-list"><button className="alert-item" onClick={() => openScreen("Inventory")}><span className="alert-label"><Clock3 size={15} />Expiring within 30 days</span><span className="alert-count">7 items</span></button><button className="alert-item red" onClick={() => openScreen("Inventory")}><span className="alert-label"><AlertCircle size={15} />Expired batches</span><span className="alert-count">2 items</span></button><button className="alert-item blue" onClick={() => openScreen("Inventory")}><span className="alert-label"><PackageSearch size={15} />Running low on stock</span><span className="alert-count">12 items</span></button></div>
  </>;
}

function SalesChart() {
  return <svg className="sales-chart" viewBox="0 0 520 150" role="img" aria-label="Sales increased through the week, peaking on Saturday">
    {[24, 58, 92, 126].map((y) => <line key={y} className="chart-grid-line" x1="30" y1={y} x2="505" y2={y} />)}
    <path className="chart-area" d="M34 109 C68 98 76 78 112 84 S170 106 204 69 S263 59 282 70 S336 74 360 48 S411 62 439 35 S477 36 500 23 L500 126 L34 126 Z" />
    <path className="chart-line" d="M34 109 C68 98 76 78 112 84 S170 106 204 69 S263 59 282 70 S336 74 360 48 S411 62 439 35 S477 36 500 23" />
    <path className="chart-line-two" d="M34 104 C78 115 87 98 112 101 S173 88 204 93 S255 77 282 85 S336 78 360 84 S410 64 439 74 S478 59 500 64" />
    {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day, index) => <text key={day} className="chart-label" x={32 + index * 78} y="145">{day}</text>)}
    <defs><linearGradient id="salesFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="var(--primary)" stopOpacity=".18" /><stop offset="100%" stopColor="var(--primary)" stopOpacity="0" /></linearGradient></defs>
  </svg>;
}

function ProductList({ products, query, setQuery, filter, setFilter, openProduct, onAdd, onScan }: { products: Product[]; query: string; setQuery: (value: string) => void; filter: string; setFilter: (value: string) => void; openProduct: (product: Product) => void; onAdd: () => void; onScan: () => void }) {
  return <><PageHeading title="Products" description="Manage your pharmacy catalogue and pricing."><Button variant="outline" size="icon" className="mobile-only" aria-label="Scan barcode" onClick={onScan}><ScanLine size={16} /></Button><Button size="sm" onClick={onAdd}><Plus size={15} />Add product</Button></PageHeading>
    <div className="toolbar"><div className="search-field"><Search size={15} /><input className="search-input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products or barcode…" /></div><Button variant="outline" size="icon" aria-label="Scan barcode" onClick={onScan}><ScanLine size={16} /></Button><Button variant="outline" size="sm"><Filter size={14} />Category</Button></div>
    <div className="toolbar">{["All items", "Low stock", "Out of stock"].map((choice) => <button className={`filter-button ${filter === choice ? "active" : ""}`} key={choice} onClick={() => setFilter(choice)}>{choice}</button>)}<span className="section-note">{products.length} products</span></div>
    <section className="panel"><div className="panel-heading"><h2 className="panel-title">All products</h2><span className="section-note">Stock on hand · Selling price</span></div><div className="data-list">{products.length ? products.map((product, index) => <button className="data-row" key={product.code} onClick={() => openProduct(product)}><span className={`item-thumb ${index % 3 === 1 ? "teal" : index % 3 === 2 ? "amber" : ""}`}><Pill size={19} /></span><span className="item-main"><span className="item-name">{product.name}</span><span className="item-sub"><span>{product.pack}</span><span>{product.category}</span></span></span><span className="item-end"><span className="item-value">₹{product.price.toFixed(2)}</span><span className={`pill ${product.stock === 0 ? "rose" : product.stock <= 15 ? "amber" : ""}`}>{product.stock} in stock</span></span></button>) : <div className="empty-state">No products match your search.</div>}</div></section>
  </>;
}

function OrderList({ orders, query, setQuery, filter, setFilter, openOrder }: { orders: Order[]; query: string; setQuery: (value: string) => void; filter: string; setFilter: (value: string) => void; openOrder: (order: Order) => void }) {
  const filters = ["All orders", "Pending", "Approved", "Sold", "Cancelled", "Returned"];
  return <><PageHeading title="Orders" description="Review, approve, and fulfil customer orders."><Button variant="outline" size="sm"><CalendarDays size={15} />Today<ChevronDown size={13} /></Button></PageHeading>
    <div className="toolbar"><div className="search-field"><Search size={15} /><input className="search-input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search order or customer…" /></div></div>
    <div className="toolbar">{filters.map((choice) => <button className={`filter-button ${filter === choice ? "active" : ""}`} key={choice} onClick={() => setFilter(choice)}>{choice}{choice === "Pending" && <span className="pill amber">8</span>}</button>)}</div>
    <section className="panel"><div className="panel-heading"><h2 className="panel-title">{filter}</h2><span className="section-note">{orders.length} orders</span></div><div className="data-list">{orders.length ? orders.map((order) => <button className="data-row" key={order.id} onClick={() => openOrder(order)}><span className="item-thumb teal"><ShoppingCart size={18} /></span><span className="item-main"><span className="item-name">{order.customer} <span className="section-note">· {order.id}</span></span><span className="item-sub"><span>{order.items}</span><span>{order.time}</span></span></span><span className="item-end"><span className="item-value">₹{order.amount}</span><span className={`pill ${order.status === "Pending" ? "amber" : order.status === "Cancelled" || order.status === "Returned" ? "rose" : ""}`}>{order.status}</span></span></button>) : <div className="empty-state">No orders found for this status.</div>}</div></section>
  </>;
}

function Inventory({ openScreen, filter, setFilter }: { openScreen: (screen: Screen) => void; filter: string; setFilter: (value: string) => void }) {
  const filters = ["Near expiry", "Expired", "Low stock", "Out of stock"];
  const rows = filter === "Expired" ? [["Cough Relief Syrup", "Batch B-2310-04", "Expired 2 days ago", "12 bottles", "rose"], ["Ibuprofen 200mg", "Batch B-2401-11", "Expired 6 days ago", "8 strips", "rose"]]
    : filter === "Low stock" ? [["Cetirizine 10mg", "MED-00415", "11 units remaining", "Restock", "amber"], ["Loratadine 10mg", "MED-00198", "8 units remaining", "Restock", "amber"]]
      : filter === "Out of stock" ? [["Omeprazole 20mg", "MED-00504", "No available stock", "0 units", "rose"], ["Antacid Chewables", "MED-00781", "No available stock", "0 units", "rose"]]
        : [["Vitamin D3 60,000 IU", "Batch B-2503-08", "Expires in 12 days", "24 capsules", "amber"], ["Cetirizine 10mg", "Batch B-2508-02", "Expires in 18 days", "6 strips", "amber"], ["Metformin 500mg", "Batch B-2504-06", "Expires in 26 days", "18 strips", "amber"]];
  return <><PageHeading title="Inventory" description="Keep an eye on stock, expiry dates, and availability."><Button variant="outline" size="sm"><CalendarDays size={14} />30 days<ChevronDown size={13} /></Button></PageHeading>
    <div className="stats-grid mb-5"><div className="stat-card"><span className="stat-label">Near expiry</span><span className="stat-value">7</span><span className="stat-foot">Next 30 days</span></div><div className="stat-card"><span className="stat-label">Expired</span><span className="stat-value">2</span><span className="stat-foot">Needs write-off</span></div><div className="stat-card"><span className="stat-label">Low stock</span><span className="stat-value">12</span><span className="stat-foot">Below threshold</span></div><div className="stat-card"><span className="stat-label">Out of stock</span><span className="stat-value">4</span><span className="stat-foot">Unavailable</span></div></div>
    <div className="toolbar">{filters.map((choice) => <button key={choice} onClick={() => setFilter(choice)} className={`filter-button ${filter === choice ? "active" : ""}`}>{choice}</button>)}</div>
    <section className="panel"><div className="panel-heading"><h2 className="panel-title">{filter} items</h2><Button variant="ghost" size="sm" onClick={() => openScreen("Stock purchase")}><Plus size={14} />Stock purchase</Button></div><div className="data-list">{rows.map(([name, code, detail, count, tone]) => <button className="data-row" key={code} onClick={() => openScreen(filter === "Expired" ? "Batch details" : "Product details")}><span className={`item-thumb ${tone}`}><Package size={18} /></span><span className="item-main"><span className="item-name">{name}</span><span className="item-sub"><span>{code}</span><span>{detail}</span></span></span><span className="item-end"><span className="item-value">{count}</span><ChevronRight size={14} className="text-muted-foreground" /></span></button>)}</div></section>
  </>;
}

function MoreMenu({ openScreen }: { openScreen: (screen: Screen) => void }) {
  return <><PageHeading title="More" description="Reports, people, and pharmacy settings." /><div className="space-y-6">{menuGroups.map((group) => <section key={group.title}><div className="section-row mt-0"><h2 className="section-title">{group.title}</h2></div><div className="menu-grid">{group.items.map(({ label, subtitle, icon: Icon }) => <button className="menu-link" key={label} onClick={() => openScreen(label)}><span className="menu-link-icon"><Icon size={17} /></span><span><span className="menu-link-label block">{label}</span><span className="menu-link-sub block">{subtitle}</span></span><ChevronRight size={15} className="ml-auto text-muted-foreground" /></button>)}</div></section>)}</div></>;
}

function ProductDetail({ product, openScreen, onBack }: { product: Product; openScreen: (screen: Screen) => void; onBack: () => void }) {
  return <><PageHeading title="Product details" description="Full catalogue and stock information."><Button variant="outline" size="icon" aria-label="Back to products" onClick={onBack}><ArrowLeft size={16} /></Button><Button size="sm" onClick={() => openScreen("Stock purchase")}><Plus size={14} />Add stock</Button></PageHeading>
    <section className="panel"><div className="panel-body detail-card"><div className="mb-5 flex items-center gap-3"><span className="item-thumb"><Pill size={22} /></span><div><h2 className="detail-title mb-1">{product.name}</h2><span className="pill">Active product</span></div></div><div className="detail-grid">{[["Category", product.category], ["Pack size", product.pack], ["Selling price", `₹${product.price.toFixed(2)}`], ["Purchase price", `₹${(product.price * 0.7).toFixed(2)}`], ["Available stock", `${product.stock} units`], ["Sellable stock", `${Math.max(product.stock - 3, 0)} units`], ["Next expiry", product.expiry], ["Product code", product.code]].map(([label, value]) => <div className="detail-field" key={label}><div className="detail-label">{label}</div><div className="detail-value">{value}</div></div>)}</div></div>
      <div className="panel-heading"><h3 className="panel-title">Stock & activity</h3></div><div className="data-list">{[{ title: "View batches", icon: Boxes, target: "Batches" as Screen }, { title: "Stock movements", icon: Activity, target: "Stock movements" as Screen }, { title: "Purchase stock", icon: PackagePlus, target: "Stock purchase" as Screen }, { title: "Adjust stock", icon: Settings2, target: "Stock adjustment" as Screen }].map(({ title, icon: Icon, target }) => <button className="data-row" key={title} onClick={() => openScreen(target)}><span className="item-thumb teal"><Icon size={17} /></span><span className="item-main"><span className="item-name">{title}</span></span><ChevronRight size={15} className="text-muted-foreground" /></button>)}</div></section>
  </>;
}

function OrderDetail({ order, onBack, onStatus, openScreen }: { order: Order; onBack: () => void; onStatus: (status: Order["status"]) => void; openScreen: (screen: Screen) => void }) {
  const actions: { label: string; status?: Order["status"]; target?: Screen; variant?: "default" | "outline" | "destructive" }[] = order.status === "Pending" ? [{ label: "Approve order", status: "Approved" }, { label: "Reject order", status: "Cancelled", variant: "outline" }, ...(order.rx ? [{ label: "Verify prescription", target: "Prescription" as Screen, variant: "outline" as const }] : [])]
    : order.status === "Approved" ? [{ label: "Mark as sold", status: "Sold" }, { label: "Cancel order", status: "Cancelled", variant: "outline" }]
      : order.status === "Sold" ? [{ label: "View invoice", target: "Invoice" }, { label: "Process return", status: "Returned", variant: "outline" }] : [];
  return <><PageHeading title="Order details" description="Review items and update the order." ><Button variant="outline" size="icon" aria-label="Back to orders" onClick={onBack}><ArrowLeft size={16} /></Button></PageHeading>
    <section className="panel"><div className="panel-heading"><h2 className="panel-title">{order.id}</h2><span className={`pill ${order.status === "Pending" ? "amber" : order.status === "Cancelled" ? "rose" : ""}`}>{order.status}</span></div><div className="panel-body detail-card"><h3 className="detail-title">Customer & order</h3><div className="detail-grid">{[["Customer", order.customer], ["Placed", order.time], ["Items", order.items], ["Order total", `₹${order.amount}`], ["Prescription", order.rx ? "Required · pending verification" : "Not required"], ["Status", order.status]].map(([label, value]) => <div className="detail-field" key={label}><div className="detail-label">{label}</div><div className="detail-value">{value}</div></div>)}</div><div className="form-actions flex-wrap">{actions.map((action) => <Button key={action.label} variant={action.variant ?? "default"} size="sm" onClick={() => action.target ? openScreen(action.target) : action.status && onStatus(action.status)}>{action.label}</Button>)}</div></div></section>
    <div className="section-row"><h2 className="section-title">Order timeline</h2></div><section className="panel"><div className="panel-body"><div className="activity-list">{[["Order received", "Today · 10:32 AM"], ["Payment confirmed", "Today · 10:34 AM"], ["Current status", order.status]].map(([title, time]) => <div className="activity-row" key={title}><span className="activity-symbol"><Check size={15} /></span><div className="activity-copy"><div className="activity-name">{title}</div><div className="activity-meta">{time}</div></div></div>)}</div></div></section>
  </>;
}

function ProductForm({ onBack, onSave }: { onBack: () => void; onSave: (product: Product) => void }) {
  const [name, setName] = useState(""); const [category, setCategory] = useState("Wellness"); const [price, setPrice] = useState(""); const [stock, setStock] = useState("");
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); onSave({ name, category, pack: "Pack of 10 units", stock: Number(stock), price: Number(price), expiry: "Dec 2027", code: `MED-${String(Date.now()).slice(-5)}` }); };
  return <><PageHeading title="Add product" description="Add a medicine or wellness item to your catalogue."><Button variant="outline" size="icon" aria-label="Back to products" onClick={onBack}><ArrowLeft size={16} /></Button></PageHeading><section className="panel"><div className="panel-body detail-card"><form onSubmit={submit}><div className="form-grid"><div className="form-field"><label htmlFor="new-product-name">Product name</label><input id="new-product-name" required value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Vitamin D3 1000 IU" /></div><div className="form-field"><label htmlFor="new-product-category">Category</label><select id="new-product-category" value={category} onChange={(event) => setCategory(event.target.value)}>{["Wellness", "Pain relief", "Antibiotics", "Vitamins", "Allergy", "Digestive care"].map((item) => <option key={item}>{item}</option>)}</select></div><div className="form-field"><label htmlFor="new-product-price">Selling price (₹)</label><input id="new-product-price" min="0.01" step="0.01" type="number" required value={price} onChange={(event) => setPrice(event.target.value)} placeholder="0.00" /></div><div className="form-field"><label htmlFor="new-product-stock">Opening stock</label><input id="new-product-stock" min="0" type="number" required value={stock} onChange={(event) => setStock(event.target.value)} placeholder="0" /></div></div><div className="form-actions"><Button variant="outline" type="button" onClick={onBack}>Cancel</Button><Button type="submit"><Check size={15} />Save product</Button></div></form></div></section></>;
}

function Reports({ openScreen }: { openScreen: (screen: Screen) => void }) {
  return <><PageHeading title="Reports" description="Understand sales and pharmacy performance."><Button variant="outline" size="sm"><CalendarDays size={14} />This week<ChevronDown size={13} /></Button></PageHeading><section className="panel mb-4"><div className="panel-heading"><h2 className="panel-title">Sales overview</h2><span className="pill">+12.8% this week</span></div><div className="panel-body"><SalesChart /></div></section><div className="stats-grid mb-5">{[["Gross sales", "₹1,42,860", "Compared with last week"], ["Orders completed", "286", "Across 7 days"], ["Average order", "₹499.51", "Per completed order"], ["Returns", "4", "1.4% of sales"]].map(([label, value, foot]) => <div className="stat-card" key={label}><span className="stat-label">{label}</span><span className="stat-value">{value}</span><span className="stat-foot">{foot}</span></div>)}</div><section className="panel"><div className="panel-heading"><h2 className="panel-title">Popular categories</h2><Button variant="ghost" size="sm" onClick={() => openScreen("Top products")}>Top products<ArrowRight size={14} /></Button></div><div className="panel-body"><div className="activity-list">{[["Pain relief", "34% of sales", "₹48,572"], ["Vitamins", "26% of sales", "₹37,144"], ["Wellness", "18% of sales", "₹25,715"]].map(([name, share, sales]) => <div className="activity-row" key={name}><span className="activity-symbol"><FlaskConical size={15} /></span><div className="activity-copy"><div className="activity-name">{name}</div><div className="activity-meta">{share}</div></div><span className="activity-price">{sales}</span></div>)}</div></div></section></>;
}

function TopProducts({ products, onBack }: { products: Product[]; onBack: () => void }) {
  return <><PageHeading title="Top products" description="Your best-selling items this week."><Button variant="outline" size="icon" aria-label="Back to reports" onClick={onBack}><ArrowLeft size={16} /></Button></PageHeading><section className="panel"><div className="panel-heading"><h2 className="panel-title">Best sellers</h2><span className="section-note">Units sold · This week</span></div><div className="data-list">{[...products].slice(0, 5).map((product, index) => <div className="data-row" key={product.code}><span className="stat-icon">{index + 1}</span><span className="item-thumb teal"><Pill size={18} /></span><span className="item-main"><span className="item-name">{product.name}</span><span className="item-sub">{product.category} · {index === 0 ? 86 : 64 - index * 8} sold this week</span></span><span className="item-value">₹{(product.price * (86 - index * 12)).toLocaleString("en-IN")}</span></div>)}</div></section></>;
}

function Batches({ product, openScreen, onBack }: { product: Product; openScreen: (screen: Screen) => void; onBack: () => void }) {
  return <><PageHeading title="Batches" description={product.name}><Button variant="outline" size="icon" aria-label="Back to product details" onClick={onBack}><ArrowLeft size={16} /></Button><Button size="sm" onClick={() => openScreen("Stock purchase")}><Plus size={14} />Receive stock</Button></PageHeading><section className="panel"><div className="panel-heading"><h2 className="panel-title">Current batches</h2><span className="section-note">First-expiry, first-out</span></div><div className="data-list">{[["B-2408-01", product.expiry, `${product.stock} units`, "Available"], ["B-2403-09", "Jan 2027", "28 units", "Available"], ["B-2310-04", "Expired", "12 units", "Expired"]].map(([batch, expiry, quantity, status]) => <button className="data-row" key={batch} onClick={() => openScreen("Batch details")}><span className={`item-thumb ${status === "Expired" ? "rose" : "teal"}`}><Boxes size={17} /></span><span className="item-main"><span className="item-name">{batch}</span><span className="item-sub"><span>Expires {expiry}</span><span>{quantity}</span></span></span><span className={`pill ${status === "Expired" ? "rose" : ""}`}>{status}</span></button>)}</div></section></>;
}

function StockPurchase({ product, onBack, onSave }: { product: Product; onBack: () => void; onSave: () => void }) {
  return <><PageHeading title="Stock purchase" description={`Receive new stock for ${product.name}.`}><Button variant="outline" size="icon" aria-label="Back to batches" onClick={onBack}><ArrowLeft size={16} /></Button></PageHeading><section className="panel"><div className="panel-body detail-card"><h2 className="detail-title">Purchase details</h2><div className="form-grid">{[["Batch number", "B-2511-16"], ["Expiry date", "2027-11-30"], ["Quantity", "50 units"], ["Purchase price", `₹${(product.price * 0.68).toFixed(2)} / unit`], ["Supplier", "Wellcare Distributors"], ["Invoice number", "INV-2026-1148"]].map(([label, value]) => <div className="detail-field" key={label}><div className="detail-label">{label}</div><div className="detail-value">{value}</div></div>)}</div><div className="form-actions"><Button variant="outline" onClick={onBack}>Cancel</Button><Button onClick={onSave}><PackageCheck size={15} />Receive 50 units</Button></div></div></section></>;
}

function StockMovements({ product, onBack }: { product: Product; onBack: () => void }) {
  return <><PageHeading title="Stock movements" description={`Stock ledger for ${product.name}.`}><Button variant="outline" size="icon" aria-label="Back to product details" onClick={onBack}><ArrowLeft size={16} /></Button><Button variant="outline" size="sm"><Filter size={14} />Filter</Button></PageHeading><section className="panel"><div className="data-list">{[["Purchase received", "+ 50 units", "Today · 9:42 AM"], ["Order fulfilled", "− 2 units", "Yesterday · 5:18 PM"], ["Stock adjustment", "+ 5 units", "14 Nov · 11:23 AM"], ["Order fulfilled", "− 1 unit", "13 Nov · 4:08 PM"]].map(([title, qty, time]) => <div className="data-row" key={`${title}-${time}`}><span className="item-thumb teal"><Activity size={17} /></span><span className="item-main"><span className="item-name">{title}</span><span className="item-sub">{time}</span></span><span className="item-value">{qty}</span></div>)}</div></section></>;
}

function Scanner({ onBack, onFound }: { onBack: () => void; onFound: () => void }) {
  return <><PageHeading title="Barcode scanner" description="Scan a product barcode to find or add an item."><Button variant="outline" size="icon" aria-label="Back to products" onClick={onBack}><ArrowLeft size={16} /></Button></PageHeading><section className="panel"><div className="panel-body detail-card"><div className="mx-auto flex min-h-64 max-w-sm flex-col items-center justify-center rounded-lg border border-dashed border-border bg-muted p-6 text-center"><span className="mb-4 grid size-16 place-items-center rounded-2xl bg-green-soft text-primary"><ScanLine size={30} /></span><h2 className="detail-title mb-1">Ready to scan</h2><p className="mb-4 text-xs text-muted-foreground">Position a product barcode inside the camera frame.</p><Button onClick={onFound}><ScanLine size={15} />Try sample scan</Button></div><div className="form-actions"><Button variant="outline" onClick={onFound}><Search size={14} />Enter barcode manually</Button></div></div></section></>;
}

function Prescription({ onBack, onVerify }: { onBack: () => void; onVerify: () => void }) {
  return <><PageHeading title="Prescription review" description="Verify prescription details before fulfilling this order."><Button variant="outline" size="icon" aria-label="Back to order" onClick={onBack}><ArrowLeft size={16} /></Button></PageHeading><section className="panel"><div className="panel-body detail-card"><div className="mb-4 flex min-h-60 flex-col items-center justify-center rounded-lg bg-muted text-muted-foreground"><FileText size={42} className="mb-3 text-primary" /><span className="text-sm font-semibold text-foreground">Prescription image</span><span className="mt-1 text-xs">Attached to ORD-2497 · Uploaded today</span></div><div className="detail-grid"><div className="detail-field"><div className="detail-label">Patient</div><div className="detail-value">Priya Sharma</div></div><div className="detail-field"><div className="detail-label">Prescribed medicine</div><div className="detail-value">Amoxicillin 250mg</div></div></div><div className="form-actions"><Button variant="outline" onClick={onBack}>Back to order</Button><Button onClick={() => { onVerify(); onBack(); }}><ShieldCheck size={15} />Verify prescription</Button></div></div></section></>;
}

function Invoice({ order, onBack }: { order: Order; onBack: () => void }) {
  return <><PageHeading title="Invoice" description="Sales receipt for this completed order."><Button variant="outline" size="icon" aria-label="Back to order" onClick={onBack}><ArrowLeft size={16} /></Button><Button variant="outline" size="sm" onClick={() => window.print()}><FileText size={14} />Print</Button></PageHeading><section className="panel"><div className="panel-body detail-card"><div className="mb-5 flex items-center gap-3"><img src={appIcon} alt="" className="brand-logo" /><div><h2 className="panel-title">GreenShield Pharmacy</h2><div className="section-note">Tax invoice · GST registered</div></div></div><div className="detail-grid mb-5"><div className="detail-field"><div className="detail-label">Invoice number</div><div className="detail-value">INV-{order.id.slice(-4)}-2026</div></div><div className="detail-field"><div className="detail-label">Customer</div><div className="detail-value">{order.customer}</div></div></div><div className="activity-row"><div className="activity-copy"><div className="activity-name">{order.items}</div><div className="activity-meta">Quantity and medicine details</div></div><span className="activity-price">₹{order.amount}</span></div><div className="activity-row"><span className="activity-copy">GST included</span><span className="activity-price">₹{(order.amount * 0.05).toFixed(2)}</span></div><div className="mt-4 flex justify-between border-t border-border pt-4 text-sm font-bold"><span>Total paid</span><span>₹{order.amount}</span></div></div></section></>;
}

function SalesHistory({ orders, query, setQuery, openOrder }: { orders: Order[]; query: string; setQuery: (value: string) => void; openOrder: (order: Order) => void }) {
  return <><PageHeading title="Sales history" description="Completed pharmacy transactions."><Button variant="outline" size="sm"><CalendarDays size={14} />Date range</Button></PageHeading><div className="toolbar"><div className="search-field"><Search size={15} /><input className="search-input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search customer or order…" /></div><Button variant="outline" size="sm"><Filter size={14} />Filter</Button></div><section className="panel"><div className="panel-heading"><h2 className="panel-title">Recent sales</h2><span className="section-note">This month · ₹2,84,690</span></div><div className="data-list">{orders.filter((order) => order.status === "Sold" || order.status === "Returned").map((order) => <button className="data-row" key={order.id} onClick={() => openOrder(order)}><span className="item-thumb teal"><BadgeIndianRupee size={18} /></span><span className="item-main"><span className="item-name">{order.customer}</span><span className="item-sub">{order.id} · {order.time}</span></span><span className="item-end"><span className="item-value">₹{order.amount}</span><span className="pill">{order.status}</span></span></button>)}{!orders.some((order) => order.status === "Sold" || order.status === "Returned") && <div className="empty-state">No completed sales yet.</div>}</div></section></>;
}

function PeopleList({ title, subtitle, icon: Icon, search, setSearch, openDetails, actionLabel }: { title: string; subtitle: string; icon: LucideIcon; search: string; setSearch: (value: string) => void; openDetails: () => void; actionLabel?: string }) {
  const entries = title === "Customers" ? [["Aarav Mehta", "12 orders · Joined Mar 2025", "Active"], ["Priya Sharma", "8 orders · Joined Jun 2025", "Active"], ["Rohan Das", "3 orders · Joined Oct 2026", "Pending approval"], ["Meera Kapoor", "21 orders · Joined Feb 2024", "Active"]] : title === "Suppliers" ? [["Wellcare Distributors", "22 products · Mumbai", "Active"], ["MedPlus Wholesale", "18 products · Pune", "Active"], ["HealthFirst Pharma", "14 products · Nashik", "Active"]] : [["Ananya Singh", "Super admin · You", "Active"], ["Rahul Verma", "Pharmacy manager", "Active"], ["Neha Gupta", "Inventory manager", "Active"]];
  return <><PageHeading title={title} description={subtitle}>{actionLabel && <Button size="sm" onClick={openDetails}><Plus size={14} />{actionLabel}</Button>}</PageHeading><div className="toolbar"><div className="search-field"><Search size={15} /><input className="search-input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${title.toLowerCase()}…`} /></div><Button variant="outline" size="sm"><Filter size={14} />Filters</Button></div><section className="panel"><div className="data-list">{entries.filter((entry) => entry.join(" ").toLowerCase().includes(search.toLowerCase())).map(([name, detail, status]) => <button className="data-row" key={name} onClick={openDetails}><span className="item-thumb teal"><Icon size={17} /></span><span className="item-main"><span className="item-name">{name}</span><span className="item-sub">{detail}</span></span><span className={`pill ${status === "Pending approval" ? "amber" : ""}`}>{status}</span></button>)}</div></section></>;
}

function GenericForm({ title, onBack, onSave, fields }: { title: string; onBack: () => void; onSave: () => void; fields: string[] }) {
  return <><PageHeading title={title} description="Keep your pharmacy directory up to date."><Button variant="outline" size="icon" aria-label="Go back" onClick={onBack}><ArrowLeft size={16} /></Button></PageHeading><section className="panel"><div className="panel-body detail-card"><form onSubmit={(event) => { event.preventDefault(); onSave(); }}><div className="form-grid">{fields.map((field) => <div className="form-field" key={field}><label htmlFor={`field-${field.replaceAll(" ", "-")}`}>{field}</label><input id={`field-${field.replaceAll(" ", "-")}`} required placeholder={field} /></div>)}</div><div className="form-actions"><Button variant="outline" type="button" onClick={onBack}>Cancel</Button><Button type="submit"><Check size={14} />Save changes</Button></div></form></div></section></>;
}

function SimpleDetails({ title, subtitle, fields, actions, onBack }: { title: string; subtitle: string; fields: [string, string][]; actions: { label: string; click: () => void }[]; onBack: () => void }) {
  return <><PageHeading title={title} description={subtitle}><Button variant="outline" size="icon" aria-label="Go back" onClick={onBack}><ArrowLeft size={16} /></Button></PageHeading><section className="panel"><div className="panel-body detail-card"><div className="detail-grid">{fields.map(([label, value]) => <div className="detail-field" key={label}><div className="detail-label">{label}</div><div className="detail-value">{value}</div></div>)}</div><div className="form-actions flex-wrap">{actions.map((action) => <Button key={action.label} variant={action.label.toLowerCase().includes("write off") ? "destructive" : "default"} size="sm" onClick={action.click}>{action.label}</Button>)}</div></div></section></>;
}

function AuditLog({ onBack }: { onBack: () => void }) {
  return <><PageHeading title="Audit log" description="A read-only record of changes in your workspace."><Button variant="outline" size="icon" aria-label="Back to menu" onClick={onBack}><ArrowLeft size={16} /></Button><Button variant="outline" size="sm"><Filter size={14} />Filter</Button></PageHeading><section className="panel"><div className="data-list">{[["Stock updated", "Ananya Singh · Paracetamol 500mg", "Today · 9:42 AM"], ["Order approved", "Rahul Verma · ORD-2496", "Today · 8:56 AM"], ["Product added", "Ananya Singh · ORS Hydration Salts", "Yesterday · 4:18 PM"], ["Customer approved", "Ananya Singh · Rohan Das", "14 Nov · 11:25 AM"]].map(([event, actor, time]) => <div className="data-row" key={event}><span className="item-thumb teal"><FileClock size={17} /></span><span className="item-main"><span className="item-name">{event}</span><span className="item-sub">{actor}</span></span><span className="section-note">{time}</span></div>)}</div></section></>;
}

function Profile({ onBack, onLogout }: { onBack: () => void; onLogout: () => void }) {
  return <><PageHeading title="My profile" description="Your administrator account and security."><Button variant="outline" size="icon" aria-label="Back to menu" onClick={onBack}><ArrowLeft size={16} /></Button></PageHeading><section className="panel"><div className="panel-body detail-card"><div className="mb-5 flex items-center gap-3"><span className="avatar-initials size-12 text-sm">AS</span><div><h2 className="panel-title">Ananya Singh</h2><div className="section-note mt-1">Super administrator</div></div></div><div className="detail-grid">{[["Email address", "ananya@greenshield.in"], ["Phone", "+91 98765 01234"], ["Last signed in", "Today · 8:42 AM"], ["Account status", "Active"], ["Sign-in method", "Password + Google"]].map(([label, value]) => <div className="detail-field" key={label}><div className="detail-label">{label}</div><div className="detail-value">{value}</div></div>)}</div><div className="form-actions"><Button variant="outline" onClick={() => setTimeout(() => alert("Password update is available when connected to your pharmacy service."), 0)}>Change password</Button><Button variant="destructive" onClick={onLogout}><LogOut size={14} />Log out</Button></div></div></section></>;
}

function Settings({ onBack }: { onBack: () => void }) {
  return <><PageHeading title="Settings & about" description="Pharmacy workspace preferences."><Button variant="outline" size="icon" aria-label="Back to menu" onClick={onBack}><ArrowLeft size={16} /></Button></PageHeading><section className="panel"><div className="data-list">{[["Appearance", "Use your device’s display settings", Blocks], ["Notifications", "Order and stock alerts", Bell], ["Pharmacy details", "Name, address, and tax details", HeartPulse], ["App version", "GreenShield Admin · v1.4.0", FileText]].map(([label, detail, Icon]) => { const ItemIcon = Icon as LucideIcon; return <div className="data-row" key={label as string}><span className="item-thumb teal"><ItemIcon size={17} /></span><span className="item-main"><span className="item-name">{label as string}</span><span className="item-sub">{detail as string}</span></span>{label === "Appearance" ? <span className="pill">System</span> : <ChevronRight size={14} className="text-muted-foreground" />}</div>; })}</div></section><p className="mt-4 text-center text-xs text-muted-foreground">GreenShield Pharmacy Admin · Version 1.4.0</p></>;
}