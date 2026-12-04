// Client for the Medi Manage API (see response.md). The browser calls it directly,
// so the backend's CORS_ORIGINS must list this site's origin.

const BASE = `${(import.meta.env.VITE_API_BASE_URL?.trim() || "http://localhost:5000").replace(/\/+$/, "")}/api/v1`;
const SESSION_KEY = "greenshield.session";

export type Session = { access_token: string; refresh_token: string; account_id: string };
export type Pagination = { limit: number; offset: number; total: number };
export type Envelope<T> = { data: T; message: string; pagination?: Pagination; summary?: unknown };

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string = code,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
  }
}

export function errorText(error: unknown): string {
  if (!(error instanceof ApiError)) return "Something went wrong. Try again.";
  const details = Object.entries(error.fields ?? {}).map(([key, value]) => `${key}: ${value}`);
  return details.length ? `${error.message} (${details.join("; ")})` : error.message;
}

export function getSession(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    return JSON.parse(window.localStorage.getItem(SESSION_KEY) ?? "null") as Session | null;
  } catch {
    return null;
  }
}

export function saveSession(session: Session | null) {
  if (session) {
    const { access_token, refresh_token, account_id } = session;
    window.localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ access_token, refresh_token, account_id }),
    );
  } else window.localStorage.removeItem(SESSION_KEY);
}

let sessionLost: (error: ApiError) => void = () => {};
export function onSessionLost(handler: (error: ApiError) => void) {
  sessionLost = handler;
}

export type Query = Record<string, string | number | boolean | undefined>;
type Options = {
  method?: string;
  body?: object | undefined;
  query?: Query | undefined;
  auth?: boolean;
  headers?: Record<string, string> | undefined;
};

async function send<T>(path: string, options: Options, token?: string): Promise<Envelope<T>> {
  const url = new URL(BASE + path);
  for (const [key, value] of Object.entries(options.query ?? {})) {
    if (value !== undefined && value !== "") url.searchParams.set(key, String(value));
  }
  const headers: Record<string, string> = { ...options.headers };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  let body: BodyInit | null = null;
  if (options.body instanceof FormData) body = options.body;
  else if (options.body) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(url, { method: options.method ?? "GET", headers, body });
  } catch {
    // A CORS rejection and an offline server look the same to the browser.
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "Could not reach the server. Check your connection and the server's CORS_ORIGINS setting.",
    );
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      response.status,
      payload?.code ?? "HTTP_ERROR",
      payload?.message ?? `Request failed (${response.status})`,
      payload?.fields,
    );
  }
  return payload as Envelope<T>;
}

let refreshing: Promise<Session> | null = null;

// Refresh tokens are single use, so concurrent 401s must share one refresh call.
function refresh(session: Session) {
  refreshing ??= send<Session>("/auth/refresh", { method: "POST" }, session.refresh_token)
    .then(({ data }) => {
      saveSession(data);
      return data;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

const endsSession = (error: unknown): error is ApiError =>
  error instanceof ApiError &&
  (error.status === 401 ||
    error.code === "ACCOUNT_BLOCKED" ||
    error.code === "ACCOUNT_NOT_APPROVED");

export async function request<T>(path: string, options: Options = {}): Promise<Envelope<T>> {
  if (options.auth === false) return send<T>(path, options);
  const session = getSession();
  try {
    if (!session) throw new ApiError(401, "UNAUTHORIZED", "Please sign in.");
    try {
      return await send<T>(path, options, session.access_token);
    } catch (error) {
      if (!(error instanceof ApiError) || error.code !== "TOKEN_EXPIRED") throw error;
      const latest = getSession();
      const next =
        latest && latest.access_token !== session.access_token ? latest : await refresh(session);
      return await send<T>(path, options, next.access_token);
    }
  } catch (error) {
    if (endsSession(error)) {
      saveSession(null);
      sessionLost(error);
    }
    throw error;
  }
}

export async function logout() {
  const session = getSession();
  if (session)
    await request("/auth/logout", {
      method: "POST",
      body: { refresh_token: session.refresh_token },
    }).catch(() => {});
  saveSession(null);
}

export type AppConfig = {
  admin_signup: { enabled: boolean; code_required: boolean };
  enums: { dosage_forms: string[]; schedule_types: string[]; units: string[] };
};

export type Product = {
  product_id: string;
  name: string;
  generic_name: string;
  brand_name: string;
  manufacturer: string;
  category: string;
  dosage_form: string;
  strength: string;
  pack_size: string;
  unit: string;
  hsn_code: string;
  gst_percent: number;
  price: number;
  mrp: number | null;
  purchase_price: number | null;
  schedule_type: string;
  requires_prescription: boolean;
  storage_conditions: string;
  reorder_level: number;
  barcode: string;
  image_url: string | null;
  stock: number;
  sellable_stock: number;
  is_active: boolean;
};

export type Batch = {
  batch_id: string;
  batch_no: string;
  product_id: string;
  product_name: string;
  expiry_date: string;
  mfg_date: string | null;
  received_date: string | null;
  quantity: number;
  purchase_price: number | null;
  mrp: number | null;
  supplier_name: string;
  days_to_expiry: number | null;
  is_expired: boolean;
};

export type Movement = {
  movement_id: string;
  product_name: string;
  batch_no: string | null;
  change_qty: number;
  reason: string;
  reference_id: string | null;
  performed_by: string;
  created_at: string;
};

export type Sale = {
  sale_id: string;
  order_id: string;
  product_name: string;
  user_name: string;
  quantity: number;
  total_amount: number;
  order_status: string;
  sold_at: string;
};

export type Order = {
  order_id: string;
  user_id: string;
  user_name: string;
  product_id: string;
  product_name: string;
  quantity: number;
  price: number;
  total_amount: number;
  status: "pending" | "approved" | "sold" | "cancelled" | "returned";
  requires_prescription: boolean;
  prescription_url: string | null;
  prescription_verified: boolean;
  patient_name: string;
  doctor_name: string;
  message: string;
  cancel_reason: string;
  created_at: string;
  updated_at: string;
  sales?: Sale[];
};

export type Invoice = {
  invoice_number: string;
  issued_at: string;
  subtotal: number;
  gst_total: number;
  grand_total: number;
  user: { name?: string; phone_number?: string | null; address?: string | null } | null;
  items: {
    batch_no: string;
    expiry_date: string;
    product_name: string;
    quantity: number;
    unit_price: number;
    gst_percent: number;
    line_total: number;
  }[];
};

export type Customer = {
  user_id: string;
  name: string;
  email: string;
  phone_number: string | null;
  address: string | null;
  pin_code: string | null;
  is_approved: boolean;
  is_blocked: boolean;
  is_deleted: boolean;
  created_at: string;
};

export type Admin = {
  admin_id: string;
  name: string;
  email: string;
  phone_number: string | null;
  image_url: string | null;
  role: string;
  is_active: boolean;
  is_approved: boolean;
  is_owner: boolean;
  created_at: string;
};

export type Supplier = {
  supplier_id: string;
  name: string;
  contact_phone: string | null;
  email: string | null;
  gst_number: string | null;
  address: string | null;
  is_active: boolean;
};

export type AuditEntry = {
  audit_id: string;
  action: string;
  actor_id: string;
  entity: string;
  entity_id: string;
  created_at: string;
};

export type Summary = {
  date: string;
  products: number;
  pending_orders: number;
  approved_orders: number;
  low_stock: number;
  out_of_stock: number;
  near_expiry_batches: number;
  near_expiry_days: number;
  expired_batches: number;
  today_sales_count: number;
  today_sales_total: number;
};

export type SalesDay = { day: string; quantity: number; revenue: number; orders: number };
export type TopProduct = {
  product_id: string;
  product_name: string;
  quantity: number;
  revenue: number;
};
