// Dashboard, orders, invoices and sales reports.
import { useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  BadgeIndianRupee,
  BarChart3,
  Boxes,
  Clock3,
  FileText,
  PackageSearch,
  Pill,
  Plus,
  ScanLine,
  ShoppingCart,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import appIcon from "@/assets/app-icon.png";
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

function SalesChart({ days }: { days: SalesDay[] }) {
  const dates = Array.from({ length: 7 }, (_, index) => isoDaysAgo(6 - index));
  const values = dates.map((date) => days.find((item) => item.day === date)?.revenue ?? 0);
  const peak = Math.max(...values, 1);
  const points = values.map(
    (value, index) => [34 + index * 77.6, 120 - (value / peak) * 100] as const,
  );
  const line = points.map(([x, y], index) => `${index ? "L" : "M"}${x} ${y}`).join(" ");
  return (
    <svg
      className="sales-chart"
      viewBox="0 0 520 150"
      role="img"
      aria-label={`Sales over the last 7 days, peak ${money(Math.max(...values))}`}
    >
      {[24, 56, 88, 120].map((y) => (
        <line key={y} className="chart-grid-line" x1="30" y1={y} x2="505" y2={y} />
      ))}
      <path className="chart-line" d={line} />
      {points.map(([x, y], index) => (
        <circle key={dates[index]} cx={x} cy={y} r="3" fill="var(--primary)">
          <title>{`${day(dates[index])}: ${money(values[index])}`}</title>
        </circle>
      ))}
      {dates.map((date, index) => (
        <text key={date} className="chart-label" x={24 + index * 77.6} y="145">
          {new Date(date).toLocaleDateString("en-IN", { weekday: "short" })}
        </text>
      ))}
    </svg>
  );
}

export function Dashboard({ go }: ScreenProps) {
  const summary = useApi<Summary>("/dashboard/summary");
  const week = useApi<SalesDay[]>("/reports/sales", {
    from: isoDaysAgo(6),
    to: isoDaysAgo(0),
    group_by: "day",
    limit: 7,
  });
  const recent = useApi<Order[]>("/orders", { limit: 3, sort: "created_at", order: "desc" });
  const data = summary.data?.data;
  return (
    <>
      <Heading title="Dashboard" description="Here’s what’s happening at your pharmacy today.">
        <Button variant="outline" size="sm" onClick={() => go("Reports")}>
          <BarChart3 size={15} />
          Reports
        </Button>
      </Heading>
      <section className="dashboard-welcome">
        <div className="welcome-copy">
          <p className="welcome-eyebrow">
            {new Date().toLocaleDateString("en-IN", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
          <h2 className="welcome-title">Welcome back</h2>
          <p className="welcome-description">Here’s your daily snapshot.</p>
        </div>
        <img src={appIcon} alt="" className="welcome-logo" />
      </section>
      <Status query={summary}>
        {data && (
          <>
            <div className="stats-grid">
              <Stat
                title="Total products"
                value={data.products}
                icon={Pill}
                onClick={() => go("Products")}
              />
              <Stat
                title="Pending orders"
                value={data.pending_orders}
                foot={`${data.approved_orders} approved`}
                icon={ShoppingCart}
                tone="teal"
                onClick={() => go("Orders", { filter: "pending" })}
              />
              <Stat
                title="Today’s sales"
                value={money(data.today_sales_total)}
                foot={`${data.today_sales_count} sales`}
                icon={BadgeIndianRupee}
                onClick={() => go("Sales history")}
              />
              <Stat
                title="Out of stock"
                value={data.out_of_stock}
                icon={Boxes}
                tone="amber"
                onClick={() => go("Inventory", { filter: "Out of stock" })}
              />
            </div>
            <div className="section-row">
              <h2 className="section-title">Inventory alerts</h2>
            </div>
            <div className="alert-list">
              <button
                className="alert-item"
                onClick={() => go("Inventory", { filter: "Near expiry" })}
              >
                <span className="alert-label">
                  <Clock3 size={15} />
                  Expiring within {data.near_expiry_days} days
                </span>
                <span className="alert-count">{data.near_expiry_batches} batches</span>
              </button>
              <button
                className="alert-item red"
                onClick={() => go("Inventory", { filter: "Expired" })}
              >
                <span className="alert-label">
                  <AlertCircle size={15} />
                  Expired
                </span>
                <span className="alert-count">{data.expired_batches} batches</span>
              </button>
              <button
                className="alert-item blue"
                onClick={() => go("Inventory", { filter: "Low stock" })}
              >
                <span className="alert-label">
                  <PackageSearch size={15} />
                  Running low
                </span>
                <span className="alert-count">{data.low_stock} products</span>
              </button>
            </div>
          </>
        )}
      </Status>
      <div className="section-row">
        <h2 className="section-title">Quick actions</h2>
      </div>
      <div className="quick-grid">
        {(
          [
            ["Add product", Plus, "Product form"],
            ["Scan barcode", ScanLine, "Barcode scanner"],
            ["View reports", BarChart3, "Reports"],
          ] as const
        ).map(([title, Icon, to]) => (
          <button className="quick-action" key={title} onClick={() => go(to)}>
            <Icon className="quick-action-icon" size={18} />
            <span className="quick-action-label">{title}</span>
          </button>
        ))}
      </div>
      <div className="section-row">
        <h2 className="section-title">Sales & activity</h2>
        <Button variant="ghost" size="sm" onClick={() => go("Orders")}>
          All orders
          <ArrowRight size={14} />
        </Button>
      </div>
      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-heading">
            <h3 className="panel-title">Sales, last 7 days</h3>
          </div>
          <div className="panel-body">
            <Status query={week}>
              <SalesChart days={week.data?.data ?? []} />
            </Status>
          </div>
        </section>
        <section className="panel">
          <div className="panel-heading">
            <h3 className="panel-title">Recent orders</h3>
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
      </div>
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
                  <h2 className="panel-title">GreenShield Pharmacy</h2>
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

const ranges = { "7 days": 6, "30 days": 29, "90 days": 89 } as const;
type Range = keyof typeof ranges;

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
  const week = useApi<SalesDay[]>("/reports/sales", {
    from: isoDaysAgo(6),
    to: isoDaysAgo(0),
    group_by: "day",
    limit: 7,
  });
  const summary = report.data?.summary as
    { orders: number; quantity: number; revenue: number } | undefined;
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
            <h2 className="panel-title">Last 7 days</h2>
          </div>
          <div className="panel-body">
            <SalesChart days={week.data?.data ?? []} />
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
