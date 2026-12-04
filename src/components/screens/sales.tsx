// Dashboard, orders, invoices and sales reports.
import { useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  BadgeIndianRupee,
  Boxes,
  Check,
  Clock3,
  FileText,
  PackageCheck,
  PackageSearch,
  Pill,
  Plus,
  ScanLine,
  ShoppingCart,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import appIcon from "@/assets/app-icon.png";
import { Donut, Meter, MiniBars, SalesChart } from "@/components/charts";
import {
  request,
  type Invoice,
  type Order,
  type Sale,
  type SalesDay,
  type Summary,
  type TopProduct,
} from "@/lib/api";
import {
  Fields,
  Filters,
  Heading,
  ListPanel,
  Row,
  SearchBox,
  Stat,
  Status,
  day,
  isoDaysAgo,
  moment,
  money,
  useAction,
  useApi,
  useIdempotencyKey,
  useList,
  type Go,
  type ScreenProps,
} from "./shared";

const orderTone = (status: string) =>
  status === "pending" ? "amber" : status === "cancelled" || status === "returned" ? "rose" : "";

function OrderRow({ order, go }: { order: Order; go: Go }) {
  return (
    <Row
      icon={ShoppingCart}
      name={order.user_name || order.user_id}
      sub={
        <>
          <span>
            {order.product_name} × {order.quantity}
          </span>
          <span>{moment(order.created_at)}</span>
        </>
      }
      end={money(order.total_amount)}
      pill={order.status}
      pillTone={orderTone(order.status)}
      onClick={() => go("Order details", { id: order.order_id })}
    />
  );
}

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

const ranges = { "7 days": 6, "30 days": 29, "90 days": 89 } as const;
type Range = keyof typeof ranges;
type SalesTotals = { from: string; to: string; orders: number; quantity: number; revenue: number };

function OrderStatus({ summary, go }: { summary: Summary; go: Go }) {
  const sold = useApi<Order[]>("/orders", { status: "sold", limit: 1 });
  const cancelled = useApi<Order[]>("/orders", { status: "cancelled", limit: 1 });
  const returned = useApi<Order[]>("/orders", { status: "returned", limit: 1 });
  const loading = [sold, cancelled, returned].find((query) => !query.data) ?? sold;
  const slice = (label: string, value: number | undefined, color: string) => ({
    label,
    value: value ?? 0,
    color,
    onClick: () => go("Orders", { filter: label.toLowerCase() }),
  });
  return (
    <Status query={loading}>
      <Donut
        unit="orders"
        slices={[
          slice("Sold", sold.data?.pagination?.total, "#0a8f57"),
          slice("Approved", summary.approved_orders, "#2a78d6"),
          slice("Pending", summary.pending_orders, "#e09a1a"),
          slice("Returned", returned.data?.pagination?.total, "#7a6bd0"),
          slice("Cancelled", cancelled.data?.pagination?.total, "#d64545"),
        ]}
      />
    </Status>
  );
}

function SalesPanels({ go }: { go: Go }) {
  const [range, setRange] = useState<Range>("30 days");
  const length = ranges[range];
  const period = { from: isoDaysAgo(length), to: isoDaysAgo(0) };
  const sales = useApi<SalesDay[]>(
    "/reports/sales",
    { ...period, group_by: "day", limit: 100 },
    true,
    true,
  );
  const before = useApi<SalesDay[]>("/reports/sales", {
    from: isoDaysAgo(length * 2 + 1),
    to: isoDaysAgo(length + 1),
    group_by: "day",
    limit: 1,
  });
  const best = useApi<TopProduct[]>(
    "/reports/top-products",
    { ...period, sort: "quantity", order: "desc", limit: 5 },
    true,
    true,
  );
  const totals = sales.data?.summary as SalesTotals | undefined;
  const previous = (before.data?.summary as SalesTotals | undefined)?.revenue;
  const change =
    totals && previous && !sales.isPlaceholderData
      ? Math.round((totals.revenue / previous - 1) * 100)
      : null;
  const most = Math.max(...(best.data?.data ?? []).map((item) => item.quantity), 1);
  return (
    <>
      <div className="dashboard-range">
        <h2 className="section-title">Sales</h2>
        <Filters
          choices={Object.keys(ranges)}
          value={range}
          onChange={(value) => setRange(value as Range)}
        />
      </div>
      <div className="dashboard-grid" data-stale={sales.isPlaceholderData}>
        <section className="panel">
          <div className="panel-body">
            <Status query={sales}>
              {totals && (
                <>
                  <p className="chart-total">
                    <strong>{money(totals.revenue)}</strong>
                    <span>
                      {change === null
                        ? `${totals.orders} orders`
                        : change === 0
                          ? `Same as the previous ${range}`
                          : `${change > 0 ? "Up" : "Down"} ${Math.abs(change)}% on the previous ${range}`}
                    </span>
                  </p>
                  <SalesChart days={sales.data?.data ?? []} from={totals.from} to={totals.to} />
                </>
              )}
            </Status>
          </div>
        </section>
        <section className="panel">
          <div className="panel-heading">
            <h3 className="panel-title">Top products</h3>
          </div>
          <Status query={best}>
            {best.data?.data.length ? (
              <div className="rank-list">
                {best.data.data.map((item) => (
                  <button
                    key={item.product_id}
                    onClick={() => go("Product details", { id: item.product_id })}
                  >
                    <span>{item.product_name}</span>
                    <strong>{item.quantity} sold</strong>
                    <Meter value={item.quantity} total={most} />
                  </button>
                ))}
              </div>
            ) : (
              <div className="empty-state">No sales in this period.</div>
            )}
          </Status>
        </section>
      </div>
    </>
  );
}

export function Dashboard({ go }: ScreenProps) {
  const summary = useApi<Summary>("/dashboard/summary");
  const recent = useApi<Order[]>("/orders", { limit: 5, sort: "created_at", order: "desc" });
  const week = { from: isoDaysAgo(6), to: isoDaysAgo(0) };
  const weekSales = useApi<SalesDay[]>("/reports/sales", { ...week, group_by: "day", limit: 7 });
  const allOrders = recent.data?.pagination?.total ?? 0;
  const data = summary.data?.data;
  const stocked = data ? data.products - data.low_stock : 0;
  const alerts = data
    ? ([
        ["Expired", data.expired_batches, "batches", AlertCircle, "rose", "Expired"],
        ["Out of stock", data.out_of_stock, "products", Boxes, "rose", "Out of stock"],
        ["Running low", data.low_stock, "products", PackageSearch, "amber", "Low stock"],
        [
          `Expiring in ${data.near_expiry_days} days`,
          data.near_expiry_batches,
          "batches",
          Clock3,
          "amber",
          "Near expiry",
        ],
      ] as const)
    : [];
  return (
    <>
      <section className="dashboard-hero">
        <div>
          <h1 className="page-title">{greeting()}</h1>
          <p className="page-description">Here’s how your pharmacy is doing today.</p>
        </div>
        <div className="hero-actions">
          <Button variant="outline" onClick={() => go("Barcode scanner")}>
            <ScanLine size={16} />
            Find by barcode
          </Button>
          <Button onClick={() => go("Product form")}>
            <Plus size={16} />
            Add product
          </Button>
        </div>
      </section>
      <Status query={summary}>
        {data && (
          <div className="stats-grid">
            <Stat
              title="Today’s sales"
              value={money(data.today_sales_total)}
              foot={`${data.today_sales_count} sold today`}
              icon={BadgeIndianRupee}
              onClick={() => go("Sales history")}
            >
              <MiniBars days={weekSales.data?.data ?? []} {...week} />
            </Stat>
            <Stat
              title="Pending orders"
              value={data.pending_orders}
              foot={`of ${allOrders} orders`}
              icon={ShoppingCart}
              tone="amber"
              onClick={() => go("Orders", { filter: "pending" })}
            >
              <Meter value={data.pending_orders} total={allOrders} tone="amber" />
            </Stat>
            <Stat
              title="Approved orders"
              value={data.approved_orders}
              foot={`of ${allOrders} orders, ready to sell`}
              icon={PackageCheck}
              tone="teal"
              onClick={() => go("Orders", { filter: "approved" })}
            >
              <Meter value={data.approved_orders} total={allOrders} tone="blue" />
            </Stat>
            <Stat
              title="Products"
              value={data.products}
              foot={`${stocked} well stocked`}
              icon={Pill}
              onClick={() => go("Products")}
            >
              <Meter value={stocked} total={data.products} />
            </Stat>
          </div>
        )}
      </Status>
      <SalesPanels go={go} />
      <div className="dashboard-grid even">
        <section className="panel">
          <div className="panel-heading">
            <h2 className="panel-title">Order status</h2>
          </div>
          <Status query={summary}>{data && <OrderStatus summary={data} go={go} />}</Status>
        </section>
        <section className="panel">
          <div className="panel-heading">
            <h2 className="panel-title">Stock alerts</h2>
          </div>
          <Status query={summary}>
            <div className="data-list">
              {alerts.map(([label, count, unit, icon, tone, filter]) => (
                <Row
                  key={filter}
                  icon={count ? icon : Check}
                  tone={count ? tone : ""}
                  name={label}
                  end={count ? `${count} ${count === 1 ? unit.replace(/e?s$/, "") : unit}` : "None"}
                  onClick={() => go("Inventory", { filter })}
                />
              ))}
            </div>
          </Status>
        </section>
      </div>
      <section className="panel">
        <div className="panel-heading">
          <h2 className="panel-title">Recent orders</h2>
          <Button variant="ghost" size="sm" onClick={() => go("Orders")}>
            All orders
            <ArrowRight size={14} />
          </Button>
        </div>
        <Status query={recent}>
          <div className="data-list">
            {recent.data?.data.length ? (
              recent.data.data.map((order) => (
                <OrderRow key={order.order_id} order={order} go={go} />
              ))
            ) : (
              <div className="empty-state">No orders yet.</div>
            )}
          </div>
        </Status>
      </section>
    </>
  );
}

const orderFilters = ["all", "pending", "approved", "sold", "cancelled", "returned"];

export function OrderList({ go, params }: ScreenProps) {
  const [filter, setFilter] = useState(params.filter ?? "all");
  const [search, setSearch] = useState("");
  const list = useList<Order>("/orders", {
    status: filter === "all" ? undefined : filter,
    sort: "created_at",
    order: "desc",
  });
  const rows = list.rows.filter((order) =>
    `${order.order_id} ${order.user_name} ${order.product_name}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  return (
    <>
      <Heading title="Orders" description="Review, approve, and fulfil customer orders." />
      <SearchBox value={search} onChange={setSearch} placeholder="Search loaded orders…" />
      <Filters choices={orderFilters} value={filter} onChange={setFilter} />
      <ListPanel
        title="Orders"
        list={list}
        rows={rows}
        empty="No orders found."
        render={(order) => <OrderRow key={order.order_id} order={order} go={go} />}
      />
    </>
  );
}

export function OrderDetail({ go, params, notify }: ScreenProps) {
  const query = useApi<Order>(`/orders/${params.id}`);
  const action = useAction(notify);
  const sellKey = useIdempotencyKey();
  const order = query.data?.data;
  const back = () => go("Orders");
  if (!order)
    return (
      <>
        <Heading title="Order details" back={back} />
        <Status query={query}>{null}</Status>
      </>
    );

  const post = (path: string, done: string, body?: object, headers?: Record<string, string>) =>
    action.run(
      () => request(`/orders/${order.order_id}/${path}`, { method: "POST", body, headers }),
      () => notify(done),
    );
  const withReason = (
    path: string,
    question: string,
    done: string,
    key: "reason" | "cancel_reason",
  ) => {
    const reason = window.prompt(question)?.trim();
    if (reason) post(path, done, { [key]: reason });
  };
  const upload = (file: File | undefined) => {
    if (!file) return;
    const body = new FormData();
    body.set("prescription", file);
    post("prescription", "Prescription uploaded.", body);
  };
  const open = order.status === "pending" || order.status === "approved";

  return (
    <>
      <Heading title="Order details" description={order.order_id} back={back} />
      <section className="panel">
        <div className="panel-heading">
          <h2 className="panel-title">
            {order.product_name} × {order.quantity}
          </h2>
          <span className={`pill ${orderTone(order.status)}`}>{order.status}</span>
        </div>
        <div className="panel-body detail-card">
          <Fields
            items={[
              ["Customer", order.user_name || order.user_id],
              ["Placed", moment(order.created_at)],
              ["Unit price", money(order.price)],
              ["Order total", money(order.total_amount)],
              [
                "Prescription",
                !order.requires_prescription
                  ? "Not required"
                  : order.prescription_verified
                    ? "Verified"
                    : order.prescription_url
                      ? "Awaiting verification"
                      : "Not uploaded",
              ],
              ["Patient", order.patient_name],
              ["Doctor", order.doctor_name],
              ["Message", order.message],
              ["Reason", order.cancel_reason],
            ]}
          />
          {order.prescription_url && (
            <p className="mt-3 text-xs">
              <a
                className="text-primary underline"
                href={order.prescription_url}
                target="_blank"
                rel="noreferrer"
              >
                <FileText size={13} className="mr-1 inline" />
                View prescription
              </a>
            </p>
          )}
          {open && order.requires_prescription && (
            <div className="form-field mt-3">
              <label htmlFor="prescription">Upload prescription (image or PDF)</label>
              <input
                id="prescription"
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(event) => upload(event.target.files?.[0])}
              />
            </div>
          )}
          <fieldset disabled={action.busy} className="form-actions flex-wrap">
            {open && order.requires_prescription && order.prescription_url && (
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  post(
                    "verify-prescription",
                    order.prescription_verified
                      ? "Verification removed."
                      : "Prescription verified.",
                    { verified: !order.prescription_verified },
                  )
                }
              >
                {order.prescription_verified ? "Unverify prescription" : "Verify prescription"}
              </Button>
            )}
            {order.status === "pending" && (
              <>
                <Button size="sm" onClick={() => post("approve", "Order approved.")}>
                  Approve
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    withReason("reject", "Why is this order rejected?", "Order rejected.", "reason")
                  }
                >
                  Reject
                </Button>
              </>
            )}
            {order.status === "approved" && (
              <>
                <Button
                  size="sm"
                  onClick={() =>
                    post("sell", "Order marked as sold.", undefined, { "Idempotency-Key": sellKey })
                  }
                >
                  Mark as sold
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    withReason(
                      "cancel",
                      "Why is this order cancelled?",
                      "Order cancelled.",
                      "cancel_reason",
                    )
                  }
                >
                  Cancel order
                </Button>
              </>
            )}
            {order.status === "sold" && (
              <>
                <Button size="sm" onClick={() => go("Invoice", params)}>
                  View invoice
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    withReason("return", "Why is this order returned?", "Order returned.", "reason")
                  }
                >
                  Process return
                </Button>
              </>
            )}
          </fieldset>
        </div>
      </section>
    </>
  );
}

export function InvoiceView({ go, params }: ScreenProps) {
  const query = useApi<Invoice>(`/orders/${params.id}/invoice`);
  const invoice = query.data?.data;
  return (
    <>
      <Heading title="Invoice" back={() => go("Order details", params)}>
        <Button variant="outline" size="sm" onClick={() => window.print()}>
          <FileText size={14} />
          Print
        </Button>
      </Heading>
      <Status query={query}>
        {invoice && (
          <section className="panel">
            <div className="panel-body detail-card">
              <div className="mb-5 flex items-center gap-3">
                <img src={appIcon} alt="" className="brand-logo" />
                <div>
                  <h2 className="panel-title">SKPharma</h2>
                  <div className="section-note">Tax invoice</div>
                </div>
              </div>
              <Fields
                items={[
                  ["Invoice number", invoice.invoice_number],
                  ["Issued", day(invoice.issued_at)],
                  ["Customer", invoice.user?.name],
                  ["Phone", invoice.user?.phone_number],
                ]}
              />
              <div className="activity-list mt-4">
                {invoice.items.map((item, index) => (
                  <div className="activity-row" key={index}>
                    <div className="activity-copy">
                      <div className="activity-name">
                        {item.product_name} × {item.quantity}
                      </div>
                      <div className="activity-meta">
                        Batch {item.batch_no} · {money(item.unit_price)} · GST {item.gst_percent}%
                      </div>
                    </div>
                    <span className="activity-price">{money(item.line_total)}</span>
                  </div>
                ))}
              </div>
              <div className="activity-row">
                <span className="activity-copy">Taxable amount</span>
                <span className="activity-price">{money(invoice.subtotal)}</span>
              </div>
              <div className="activity-row">
                <span className="activity-copy">GST included</span>
                <span className="activity-price">{money(invoice.gst_total)}</span>
              </div>
              <div className="mt-4 flex justify-between border-t border-border pt-4 text-sm font-bold">
                <span>Total</span>
                <span>{money(invoice.grand_total)}</span>
              </div>
            </div>
          </section>
        )}
      </Status>
    </>
  );
}

export function SalesHistory({ go }: ScreenProps) {
  const [search, setSearch] = useState("");
  const list = useList<Sale>("/sales", { sort: "sold_at", order: "desc" });
  const rows = list.rows.filter((sale) =>
    `${sale.order_id} ${sale.user_name} ${sale.product_name}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  return (
    <>
      <Heading
        title="Sales history"
        description="Completed pharmacy transactions."
        back={() => go("More")}
      />
      <SearchBox value={search} onChange={setSearch} placeholder="Search loaded sales…" />
      <ListPanel
        title="Sales"
        list={list}
        rows={rows}
        empty="No sales yet."
        render={(sale) => (
          <Row
            key={sale.sale_id}
            icon={BadgeIndianRupee}
            name={sale.user_name}
            sub={
              <>
                <span>
                  {sale.product_name} × {sale.quantity}
                </span>
                <span>{moment(sale.sold_at)}</span>
              </>
            }
            end={money(sale.total_amount)}
            pill={sale.order_status}
            pillTone={orderTone(sale.order_status)}
            onClick={() => go("Order details", { id: sale.order_id })}
          />
        )}
      />
    </>
  );
}

export function Reports({ go }: ScreenProps) {
  const [range, setRange] = useState<Range>("30 days");
  const window_ = { from: isoDaysAgo(ranges[range]), to: isoDaysAgo(0) };
  const report = useApi<SalesDay[]>("/reports/sales", {
    ...window_,
    group_by: "day",
    sort: "key",
    order: "desc",
    limit: 100,
  });
  const summary = report.data?.summary as SalesTotals | undefined;
  return (
    <>
      <Heading
        title="Reports"
        description="Understand sales and pharmacy performance."
        back={() => go("More")}
      >
        <Button variant="outline" size="sm" onClick={() => go("Top products")}>
          Top products
          <ArrowRight size={14} />
        </Button>
      </Heading>
      <Filters
        choices={Object.keys(ranges)}
        value={range}
        onChange={(value) => setRange(value as Range)}
      />
      <Status query={report}>
        {summary && (
          <div className="stats-grid mb-5">
            <Stat title="Revenue" value={money(summary.revenue)} />
            <Stat title="Orders" value={summary.orders} />
            <Stat title="Units sold" value={summary.quantity} />
            <Stat
              title="Average order"
              value={money(summary.orders ? summary.revenue / summary.orders : 0)}
            />
          </div>
        )}
        <section className="panel mb-4">
          <div className="panel-heading">
            <h2 className="panel-title">Revenue by day</h2>
          </div>
          <div className="panel-body">
            {summary && (
              <SalesChart days={report.data?.data ?? []} from={summary.from} to={summary.to} />
            )}
          </div>
        </section>
        <section className="panel">
          <div className="panel-heading">
            <h2 className="panel-title">Daily sales</h2>
          </div>
          <div className="data-list">
            {report.data?.data.length ? (
              report.data.data.map((item) => (
                <Row
                  key={item.day}
                  icon={BadgeIndianRupee}
                  name={day(item.day)}
                  sub={`${item.orders} orders · ${item.quantity} units`}
                  end={money(item.revenue)}
                />
              ))
            ) : (
              <div className="empty-state">No sales in this period.</div>
            )}
          </div>
        </section>
      </Status>
    </>
  );
}

export function TopProducts({ go }: ScreenProps) {
  const query = useApi<TopProduct[]>("/reports/top-products", {
    from: isoDaysAgo(29),
    to: isoDaysAgo(0),
    limit: 10,
  });
  return (
    <>
      <Heading
        title="Top products"
        description="Best sellers in the last 30 days."
        back={() => go("Reports")}
      />
      <section className="panel">
        <Status query={query}>
          <div className="data-list">
            {query.data?.data.length ? (
              query.data.data.map((item) => (
                <Row
                  key={item.product_id}
                  icon={Pill}
                  name={item.product_name}
                  sub={`${item.quantity} units sold`}
                  end={money(item.revenue)}
                  onClick={() => go("Product details", { id: item.product_id })}
                />
              ))
            ) : (
              <div className="empty-state">No sales in this period.</div>
            )}
          </div>
        </Status>
      </section>
    </>
  );
}
