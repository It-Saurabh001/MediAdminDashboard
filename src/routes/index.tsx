import { useCallback, useEffect, useState, type ComponentType } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  ClipboardList,
  LayoutDashboard,
  MoreHorizontal,
  Pill,
  UserRound,
  Warehouse,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import appIcon from "@/assets/app-icon.png";
import { AuthPage, authScreens, type AuthScreen } from "@/components/screens/auth-screens";
import {
  Batches,
  Inventory,
  ProductDetail,
  ProductForm,
  ProductList,
  Scanner,
  StockAdjustment,
  StockMovements,
  StockPurchase,
} from "@/components/screens/catalog";
import {
  Dashboard,
  InvoiceView,
  OrderDetail,
  OrderList,
  Reports,
  SalesHistory,
  TopProducts,
} from "@/components/screens/sales";
import {
  AdminDetail,
  AdminForm,
  AdminList,
  AuditLog,
  CustomerDetail,
  CustomerList,
  MoreMenu,
  Profile,
  Settings,
  SupplierForm,
  SupplierList,
} from "@/components/screens/people";
import type { Go, Params, Screen, ScreenProps } from "@/components/screens/shared";
import { getSession, logout, onSessionLost } from "@/lib/api";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "GreenShield Pharmacy Admin | Stock, Orders & Sales" },
      {
        name: "description",
        content:
          "A mobile-friendly pharmacy administration workspace for products, orders, stock, and sales.",
      },
      { property: "og:title", content: "GreenShield Pharmacy Admin" },
      {
        property: "og:description",
        content:
          "Manage pharmacy products, orders, stock alerts, and sales in one clear workspace.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PharmacyApp,
});

type MainTab = "Dashboard" | "Products" | "Orders" | "Inventory" | "More";

const bottomTabs: { name: MainTab; icon: LucideIcon }[] = [
  { name: "Dashboard", icon: LayoutDashboard },
  { name: "Products", icon: Pill },
  { name: "Orders", icon: ClipboardList },
  { name: "Inventory", icon: Warehouse },
  { name: "More", icon: MoreHorizontal },
];

const screens: Record<Exclude<Screen, "My profile">, ComponentType<ScreenProps>> = {
  Dashboard,
  Products: ProductList,
  Orders: OrderList,
  Inventory,
  More: MoreMenu,
  Reports,
  "Top products": TopProducts,
  "Barcode scanner": Scanner,
  "Product details": ProductDetail,
  "Product form": ProductForm,
  Batches,
  "Stock purchase": StockPurchase,
  "Stock adjustment": StockAdjustment,
  "Stock movements": StockMovements,
  "Order details": OrderDetail,
  Invoice: InvoiceView,
  "Sales history": SalesHistory,
  Customers: CustomerList,
  "Customer details": CustomerDetail,
  Admins: AdminList,
  "Admin details": AdminDetail,
  "Admin form": AdminForm,
  Suppliers: SupplierList,
  "Supplier form": SupplierForm,
  "Audit log": AuditLog,
  "Settings & about": Settings,
};

const isAuthScreen = (screen: Screen | AuthScreen): screen is AuthScreen =>
  (authScreens as readonly string[]).includes(screen);

function PharmacyApp() {
  const client = useQueryClient();
  const [view, setView] = useState<{ screen: Screen | AuthScreen; params: Params; visit: number }>({
    screen: "Splash",
    params: {},
    visit: 0,
  });
  const [notice, setNotice] = useState("");
  const { screen, params, visit } = view;

  const show = useCallback((next: Screen | AuthScreen, nextParams: Params = {}, message = "") => {
    setView((current) => ({ screen: next, params: nextParams, visit: current.visit + 1 }));
    setNotice(message);
  }, []);
  const go: Go = show;

  // The session lives in the browser, so it is read after the server render.
  useEffect(() => {
    onSessionLost((error) => {
      client.clear();
      show(
        error.code === "ACCOUNT_BLOCKED" ? "Account blocked" : "Login",
        {},
        error.code === "ACCOUNT_BLOCKED" ? "" : "Please sign in again.",
      );
    });
    show(getSession() ? "Dashboard" : "Login");
  }, [client, show]);
  // Like a page load, every new screen starts at the top without animating there.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [visit]);

  const signOut = async () => {
    await logout();
    client.clear();
    show("Login", {}, "You’ve been signed out.");
  };

  if (isAuthScreen(screen)) {
    return (
      <AuthPage
        screen={screen}
        notice={notice}
        go={(next, message = "") =>
          next === screen ? setNotice(message) : show(next, {}, message)
        }
      />
    );
  }

  const activeTab: MainTab = bottomTabs.find((tab) => tab.name === screen)?.name ?? "More";
  const props: ScreenProps = { go, params, notify: setNotice };
  const Current = screen === "My profile" ? null : screens[screen];

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand-lockup">
          <img src={appIcon} alt="GreenShield Pharmacy" className="brand-logo" />
          <div>
            <div className="brand-name">GreenShield</div>
            <div className="brand-subtitle">PHARMACY ADMIN</div>
          </div>
        </div>
        <nav className="top-nav" aria-label="Workspace">
          {bottomTabs.map(({ name, icon: Icon }) => (
            <Button
              key={name}
              variant="ghost"
              className="nav-button"
              data-active={activeTab === name}
              onClick={() => show(name)}
              aria-current={activeTab === name ? "page" : undefined}
            >
              <Icon size={17} />
              <span>{name}</span>
            </Button>
          ))}
        </nav>
        <div className="header-actions">
          <span className="header-date">
            {new Date().toLocaleDateString("en-IN", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </span>
          <Button
            variant="ghost"
            size="icon"
            aria-label="My profile"
            onClick={() => show("My profile")}
          >
            <UserRound size={18} />
          </Button>
        </div>
      </header>

      <div className="app-layout">
        <main className="main-content">
          {notice && (
            <div
              className="mb-4 flex items-center justify-between gap-2 rounded-lg border border-border bg-green-soft px-3 py-2 text-xs text-foreground"
              role="status"
            >
              <span>{notice}</span>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Dismiss message"
                onClick={() => setNotice("")}
              >
                <X size={14} />
              </Button>
            </div>
          )}
          {/* A new key per visit resets filters and typed values. */}
          {Current ? (
            <Current key={visit} {...props} />
          ) : (
            <Profile key={visit} {...props} onLogout={signOut} />
          )}
        </main>
      </div>

      <nav className="bottom-nav" aria-label="Main navigation">
        {bottomTabs.map(({ name, icon: Icon }) => (
          <button
            key={name}
            className="bottom-nav-button"
            data-active={activeTab === name}
            onClick={() => show(name)}
            aria-current={activeTab === name ? "page" : undefined}
          >
            <Icon />
            <span>{name}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
