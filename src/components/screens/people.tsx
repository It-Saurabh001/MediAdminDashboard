// Customers, admins, suppliers, audit log, profile and the "More" menu.
import { useDeferredValue, useState } from "react";
import {
  ArrowUpRight,
  BadgeIndianRupee,
  BarChart3,
  ChevronRight,
  FileClock,
  LogOut,
  Plus,
  Settings2,
  ShieldCheck,
  Truck,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  getSession,
  request,
  type Admin,
  type AuditEntry,
  type Customer,
  type Order,
  type Supplier,
} from "@/lib/api";
import {
  Avatar,
  DataForm,
  Fields,
  Filters,
  Heading,
  ListPanel,
  Row,
  SearchBox,
  Status,
  day,
  moment,
  money,
  useAction,
  useApi,
  useList,
  type FieldSpec,
  type Screen,
  type ScreenProps,
} from "./shared";

const menuGroups: {
  title: string;
  items: { label: Screen; subtitle: string; icon: LucideIcon }[];
}[] = [
  {
    title: "Insights",
    items: [
      { label: "Reports", subtitle: "Sales & performance", icon: BarChart3 },
      { label: "Top products", subtitle: "Best sellers", icon: ArrowUpRight },
      { label: "Sales history", subtitle: "All transactions", icon: BadgeIndianRupee },
    ],
  },
  {
    title: "People & partners",
    items: [
      { label: "Customers", subtitle: "Customer accounts", icon: Users },
      { label: "Admins", subtitle: "Team access", icon: UserCog },
      { label: "Suppliers", subtitle: "Stock suppliers", icon: Truck },
    ],
  },
  {
    title: "Workspace",
    items: [
      { label: "Audit log", subtitle: "Recent changes", icon: FileClock },
      { label: "My profile", subtitle: "Account & security", icon: ShieldCheck },
      { label: "Settings & about", subtitle: "App information", icon: Settings2 },
    ],
  },
];

/** Wide screens show these in the top bar instead. */
const inTopbar = new Set<Screen>(["Customers", "Suppliers", "Reports"]);

export function MoreMenu({ go }: ScreenProps) {
  return (
    <>
      <Heading title="More" description="Reports, people, and pharmacy settings." />
      <div className="space-y-6">
        {menuGroups.map((group) => (
          <section key={group.title}>
            <div className="section-row mt-0">
              <h2 className="section-title">{group.title}</h2>
            </div>
            <div className="menu-grid">
              {group.items.map(({ label, subtitle, icon: Icon }) => (
                <button
                  className="menu-link"
                  data-in-topbar={inTopbar.has(label)}
                  key={label}
                  onClick={() => go(label)}
                >
                  <span className="menu-link-icon">
                    <Icon size={17} />
                  </span>
                  <span>
                    <span className="menu-link-label block">{label}</span>
                    <span className="menu-link-sub block">{subtitle}</span>
                  </span>
                  <ChevronRight size={15} className="ml-auto text-muted-foreground" />
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}

const customerState = (user: Customer): [string, string] =>
  user.is_deleted
    ? ["Deleted", "rose"]
    : user.is_blocked
      ? ["Blocked", "rose"]
      : user.is_approved
        ? ["Active", ""]
        : ["Pending approval", "amber"];

export function CustomerList({ go }: ScreenProps) {
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const list = useList<Customer>("/users", {
    is_approved: filter === "Pending approval" ? false : undefined,
    is_blocked: filter === "Blocked" ? true : undefined,
  });
  const rows = list.rows.filter((user) =>
    `${user.name} ${user.email} ${user.phone_number}`.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <>
      <Heading
        title="Customers"
        description="Manage pharmacy customer accounts."
        back={() => go("More")}
      />
      <SearchBox value={search} onChange={setSearch} placeholder="Search loaded customers…" />
      <Filters
        choices={["All", "Pending approval", "Blocked"]}
        value={filter}
        onChange={setFilter}
      />
      <ListPanel
        title="Customers"
        list={list}
        rows={rows}
        empty="No customers found."
        render={(user) => (
          <Row
            key={user.user_id}
            icon={Users}
            name={user.name}
            sub={
              <>
                <span>{user.email}</span>
                <span>Joined {day(user.created_at)}</span>
              </>
            }
            pill={customerState(user)[0]}
            pillTone={customerState(user)[1]}
            onClick={() => go("Customer details", { id: user.user_id })}
          />
        )}
      />
    </>
  );
}

export function CustomerDetail({ go, params, notify }: ScreenProps) {
  const query = useApi<Customer>(`/users/${params.id}`);
  const orders = useApi<Order[]>(`/users/${params.id}/orders`, {
    limit: 20,
    sort: "created_at",
    order: "desc",
  });
  const action = useAction(notify);
  const user = query.data?.data;
  const back = () => go("Customers");
  if (!user)
    return (
      <>
        <Heading title="Customer profile" back={back} />
        <Status query={query}>{null}</Status>
      </>
    );
  const post = (path: string, done: string) =>
    action.run(
      () => request(`/users/${user.user_id}/${path}`, { method: "POST" }),
      () => notify(done),
    );
  return (
    <>
      <Heading title="Customer profile" description={user.name} back={back} />
      <section className="panel">
        <div className="panel-body detail-card">
          <Fields
            items={[
              ["Phone", user.phone_number],
              ["Email", user.email],
              ["Address", user.address],
              ["Pincode", user.pin_code],
              ["Joined", day(user.created_at)],
              ["Account status", customerState(user)[0]],
            ]}
          />
          {!user.is_deleted && (
            <fieldset disabled={action.busy} className="form-actions flex-wrap">
              {!user.is_approved && (
                <Button size="sm" onClick={() => post("approve", "Customer approved.")}>
                  Approve
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  user.is_blocked
                    ? post("unblock", "Customer unblocked.")
                    : post("block", "Customer blocked.")
                }
              >
                {user.is_blocked ? "Unblock" : "Block"}
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => {
                  if (window.confirm(`Delete ${user.name}'s account?`))
                    action.run(
                      () => request(`/users/${user.user_id}`, { method: "DELETE" }),
                      () => go("Customers", {}, "Customer deleted."),
                    );
                }}
              >
                Delete
              </Button>
            </fieldset>
          )}
        </div>
      </section>
      <div className="section-row">
        <h2 className="section-title">Orders</h2>
      </div>
      <section className="panel">
        <Status query={orders}>
          <div className="data-list">
            {orders.data?.data.length ? (
              orders.data.data.map((order) => (
                <Row
                  key={order.order_id}
                  icon={BadgeIndianRupee}
                  name={`${order.product_name} × ${order.quantity}`}
                  sub={moment(order.created_at)}
                  end={money(order.total_amount)}
                  pill={order.status}
                  onClick={() => go("Order details", { id: order.order_id })}
                />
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

const adminState = (admin: Admin): [string, string] =>
  !admin.is_active
    ? ["Disabled", "rose"]
    : admin.is_approved
      ? ["Active", ""]
      : ["Pending approval", "amber"];

export function AdminList({ go }: ScreenProps) {
  const list = useList<Admin>("/admins");
  return (
    <>
      <Heading
        title="Administrators"
        description="Manage who can access your pharmacy workspace."
        back={() => go("More")}
      >
        <Button size="sm" onClick={() => go("Admin form")}>
          <Plus size={14} />
          Add admin
        </Button>
      </Heading>
      <ListPanel
        title="Administrators"
        list={list}
        empty="No administrators found."
        render={(admin) => (
          <Row
            key={admin.admin_id}
            icon={UserCog}
            name={admin.name}
            sub={
              <>
                <span>{admin.email}</span>
                {admin.is_owner && <span>Owner</span>}
              </>
            }
            pill={adminState(admin)[0]}
            pillTone={adminState(admin)[1]}
            onClick={() => go("Admin details", { id: admin.admin_id })}
          />
        )}
      />
    </>
  );
}

export function AdminDetail({ go, params, notify }: ScreenProps) {
  const query = useApi<Admin>(`/admins/${params.id}`);
  const action = useAction(notify);
  const admin = query.data?.data;
  const back = () => go("Admins");
  if (!admin)
    return (
      <>
        <Heading title="Administrator" back={back} />
        <Status query={query}>{null}</Status>
      </>
    );
  const isSelf = getSession()?.account_id === admin.admin_id;
  return (
    <>
      <Heading title="Administrator" description={admin.name} back={back}>
        <Button variant="outline" size="sm" onClick={() => go("Admin form", params)}>
          Edit
        </Button>
      </Heading>
      <section className="panel">
        <div className="panel-body detail-card">
          <Fields
            items={[
              ["Email", admin.email],
              ["Phone", admin.phone_number],
              ["Role", admin.is_owner ? "Owner" : admin.role],
              ["Status", adminState(admin)[0]],
              ["Added", day(admin.created_at)],
            ]}
          />
          <fieldset disabled={action.busy} className="form-actions flex-wrap">
            {!admin.is_approved && (
              <Button
                size="sm"
                onClick={() =>
                  action.run(
                    () => request(`/admins/${admin.admin_id}/approve`, { method: "POST" }),
                    () => notify("Administrator approved."),
                  )
                }
              >
                Approve
              </Button>
            )}
            {!admin.is_owner && !isSelf && (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => {
                  if (window.confirm(`Delete administrator ${admin.name}?`))
                    action.run(
                      () => request(`/admins/${admin.admin_id}`, { method: "DELETE" }),
                      () => go("Admins", {}, "Administrator deleted."),
                    );
                }}
              >
                Delete
              </Button>
            )}
          </fieldset>
        </div>
      </section>
    </>
  );
}

export function AdminForm({ go, params, notify }: ScreenProps) {
  const query = useApi<Admin>(`/admins/${params.id}`, undefined, Boolean(params.id));
  const action = useAction(notify);
  const admin = query.data?.data;
  const back = () => (params.id ? go("Admin details", params) : go("Admins"));
  if (params.id && !admin)
    return (
      <>
        <Heading title="Edit administrator" back={back} />
        <Status query={query}>{null}</Status>
      </>
    );
  const fields: FieldSpec[] = [
    { name: "name", label: "Full name", required: true, value: admin?.name },
    { name: "phone_number", label: "Phone number", type: "tel", value: admin?.phone_number },
    { name: "image", label: "Profile photo", type: "file" },
    ...(params.id
      ? []
      : [
          { name: "email", label: "Work email", type: "email", required: true },
          { name: "password", label: "Password", type: "password", required: true, minLength: 8 },
        ]),
  ];
  return (
    <>
      <Heading title={params.id ? "Edit administrator" : "Add administrator"} back={back} />
      <DataForm
        fields={fields}
        submitLabel="Save"
        busy={action.busy}
        onCancel={back}
        onSubmit={(body) =>
          action.run(
            () =>
              request(params.id ? `/admins/${params.id}` : "/admins", {
                method: params.id ? "PATCH" : "POST",
                body,
              }),
            () => go("Admins", {}, "Administrator saved."),
          )
        }
      />
    </>
  );
}

export function SupplierList({ go }: ScreenProps) {
  const [search, setSearch] = useState("");
  const q = useDeferredValue(search.trim());
  const list = useList<Supplier>("/suppliers", { q });
  return (
    <>
      <Heading
        title="Suppliers"
        description="Your pharmacy’s stock partners."
        back={() => go("More")}
      >
        <Button size="sm" onClick={() => go("Supplier form")}>
          <Plus size={14} />
          Add supplier
        </Button>
      </Heading>
      <SearchBox value={search} onChange={setSearch} placeholder="Search suppliers…" />
      <ListPanel
        title="Suppliers"
        list={list}
        empty="No suppliers found."
        render={(item) => (
          <Row
            key={item.supplier_id}
            icon={Truck}
            name={item.name}
            sub={
              <>
                <span>{item.contact_phone}</span>
                <span>{item.email}</span>
              </>
            }
            pill={item.is_active ? "Active" : "Inactive"}
            pillTone={item.is_active ? "" : "rose"}
            onClick={() => go("Supplier form", { id: item.supplier_id })}
          />
        )}
      />
    </>
  );
}

export function SupplierForm({ go, params, notify }: ScreenProps) {
  const query = useApi<Supplier>(`/suppliers/${params.id}`, undefined, Boolean(params.id));
  const action = useAction(notify);
  const supplier = query.data?.data;
  const back = () => go("Suppliers");
  if (params.id && !supplier)
    return (
      <>
        <Heading title="Supplier" back={back} />
        <Status query={query}>{null}</Status>
      </>
    );
  const fields: FieldSpec[] = [
    { name: "name", label: "Supplier name", required: true, value: supplier?.name },
    { name: "contact_phone", label: "Phone number", type: "tel", value: supplier?.contact_phone },
    { name: "email", label: "Email address", type: "email", value: supplier?.email },
    { name: "gst_number", label: "GST number", value: supplier?.gst_number },
    { name: "address", label: "Address", value: supplier?.address },
  ];
  return (
    <>
      <Heading title={params.id ? "Supplier details" : "Add supplier"} back={back} />
      <DataForm
        fields={fields}
        submitLabel="Save supplier"
        busy={action.busy}
        onCancel={back}
        onSubmit={(body) =>
          action.run(
            () =>
              request(params.id ? `/suppliers/${params.id}` : "/suppliers", {
                method: params.id ? "PATCH" : "POST",
                body,
              }),
            () => go("Suppliers", {}, "Supplier saved."),
          )
        }
      >
        {supplier?.is_active && (
          <Button
            variant="destructive"
            type="button"
            disabled={action.busy}
            onClick={() =>
              action.run(
                () => request(`/suppliers/${supplier.supplier_id}/deactivate`, { method: "POST" }),
                () => go("Suppliers", {}, "Supplier deactivated."),
              )
            }
          >
            Deactivate
          </Button>
        )}
      </DataForm>
    </>
  );
}

export function AuditLog({ go }: ScreenProps) {
  const list = useList<AuditEntry>("/audit-logs", { order: "desc" });
  return (
    <>
      <Heading
        title="Audit log"
        description="A read-only record of changes."
        back={() => go("More")}
      />
      <ListPanel
        title="Events"
        list={list}
        empty="No events yet."
        render={(entry) => (
          <Row
            key={entry.audit_id}
            icon={FileClock}
            name={entry.action}
            sub={
              <>
                <span>{entry.actor_id}</span>
                <span>{entry.entity_id}</span>
              </>
            }
            pill={moment(entry.created_at)}
          />
        )}
      />
    </>
  );
}

export function Profile({ go, params, notify, onLogout }: ScreenProps & { onLogout: () => void }) {
  const id = getSession()?.account_id;
  const query = useApi<Admin>(`/admins/${id}`, undefined, Boolean(id));
  const action = useAction(notify);
  const admin = query.data?.data;
  const sendReset = () =>
    admin &&
    action.run(
      () =>
        request("/auth/password-reset/request", {
          method: "POST",
          auth: false,
          body: { email: admin.email, account_type: "admin" },
        }),
      () =>
        go(
          "My profile",
          params,
          "To change your password, log out and use “Forgot password” with the code we emailed.",
        ),
    );
  return (
    <>
      <Heading title="My profile" description="Your administrator account." back={() => go("More")}>
        {admin && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => go("Admin form", { id: admin.admin_id })}
          >
            Edit
          </Button>
        )}
      </Heading>
      <section className="panel">
        <div className="panel-body detail-card">
          <Status query={query}>
            {admin && (
              <div className="profile-head">
                <Avatar name={admin.name} image={admin.image_url} />
                <h2 className="detail-title">{admin.name}</h2>
              </div>
            )}
            {admin && (
              <Fields
                items={[
                  ["Email address", admin.email],
                  ["Phone", admin.phone_number],
                  ["Role", admin.is_owner ? "Owner" : admin.role],
                ]}
              />
            )}
          </Status>
          <div className="form-actions">
            <Button variant="outline" disabled={!admin || action.busy} onClick={sendReset}>
              Change password
            </Button>
            <Button variant="destructive" onClick={onLogout}>
              <LogOut size={14} />
              Log out
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}

export function Settings({ go }: ScreenProps) {
  const health = useApi<{ api_version: string; server_time: string }>("/app-config");
  return (
    <>
      <Heading title="Settings & about" back={() => go("More")} />
      <section className="panel">
        <div className="panel-body detail-card">
          <Status query={health}>
            <Fields
              items={[
                ["App", "SKPharma Admin 1.4.0"],
                ["API version", health.data?.data.api_version],
                ["Server", "Connected"],
                ["Appearance", "System"],
              ]}
            />
          </Status>
        </div>
      </section>
    </>
  );
}
