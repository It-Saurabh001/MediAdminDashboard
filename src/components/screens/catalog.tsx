// Products, batches, stock and inventory alerts.
import { useDeferredValue, useState, type FormEvent } from "react";
import { Activity, Boxes, Package, PackagePlus, Pill, Plus, ScanLine, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  request,
  type AppConfig,
  type Batch,
  type Movement,
  type Product,
  type Summary,
  type Supplier,
} from "@/lib/api";
import {
  DataForm,
  Fields,
  Filters,
  Heading,
  ListPanel,
  Row,
  SearchBox,
  Stat,
  Status,
  day,
  moment,
  money,
  useAction,
  useApi,
  useIdempotencyKey,
  useList,
  type FieldSpec,
  type Go,
  type ScreenProps,
} from "./shared";

const stockTone = (product: Product) =>
  product.stock === 0 ? "rose" : product.stock <= product.reorder_level ? "amber" : "";

function ProductRow({ product, go }: { product: Product; go: Go }) {
  return (
    <Row
      icon={Pill}
      name={product.name}
      sub={
        <>
          <span>{product.pack_size || product.dosage_form}</span>
          <span>{product.category}</span>
        </>
      }
      end={money(product.price)}
      pill={product.is_active ? `${product.stock} in stock` : "Inactive"}
      pillTone={product.is_active ? stockTone(product) : "rose"}
      onClick={() => go("Product details", { id: product.product_id })}
    />
  );
}

export function ProductList({ go }: ScreenProps) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("Active");
  const [category, setCategory] = useState("");
  const q = useDeferredValue(search.trim());
  const categories = useApi<{ name: string }[]>("/product-categories", { limit: 100 });
  const list = useList<Product>("/products", {
    q,
    category,
    is_active: filter === "Inactive" ? false : filter === "All items" ? undefined : true,
    in_stock: filter === "Out of stock" ? false : undefined,
  });
  return (
    <>
      <Heading title="Products" description="Manage your pharmacy catalogue and pricing.">
        <Button size="sm" onClick={() => go("Product form")}>
          <Plus size={15} />
          Add product
        </Button>
      </Heading>
      <SearchBox value={search} onChange={setSearch} placeholder="Search name, brand or barcode…">
        <Button
          variant="outline"
          size="icon"
          aria-label="Scan barcode"
          onClick={() => go("Barcode scanner")}
        >
          <ScanLine size={16} />
        </Button>
        <select
          className="filter-button"
          aria-label="Category"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
        >
          <option value="">All categories</option>
          {categories.data?.data.map((item) => (
            <option key={item.name}>{item.name}</option>
          ))}
        </select>
      </SearchBox>
      <Filters
        choices={["Active", "Out of stock", "Inactive", "All items"]}
        value={filter}
        onChange={setFilter}
      />
      <ListPanel
        title="Products"
        list={list}
        empty="No products match your search."
        render={(product) => <ProductRow key={product.product_id} product={product} go={go} />}
      />
    </>
  );
}

export function ProductDetail({ go, params, notify }: ScreenProps) {
  const query = useApi<Product>(`/products/${params.id}`);
  const action = useAction(notify);
  const product = query.data?.data;
  const back = () => go("Products");
  if (!product)
    return (
      <>
        <Heading title="Product details" back={back} />
        <Status query={query}>{null}</Status>
      </>
    );
  const id = { id: product.product_id };
  const toggle = product.is_active ? "deactivate" : "reactivate";
  return (
    <>
      <Heading title="Product details" description="Catalogue and stock information." back={back}>
        <Button variant="outline" size="sm" onClick={() => go("Product form", id)}>
          Edit
        </Button>
      </Heading>
      <section className="panel">
        <div className="panel-body detail-card">
          <div className="mb-5 flex items-center gap-3">
            {product.image_url ? (
              <img src={product.image_url} alt="" className="size-14 rounded-lg object-cover" />
            ) : (
              <span className="item-thumb">
                <Pill size={22} />
              </span>
            )}
            <div>
              <h2 className="detail-title mb-1">{product.name}</h2>
              <span className={`pill ${product.is_active ? "" : "rose"}`}>
                {product.is_active ? "Active product" : "Inactive"}
              </span>
            </div>
          </div>
          <Fields
            items={[
              ["Generic name", product.generic_name],
              ["Brand", product.brand_name],
              ["Manufacturer", product.manufacturer],
              ["Category", product.category],
              ["Form", `${product.dosage_form} ${product.strength}`.trim()],
              ["Pack size", product.pack_size],
              ["Selling price", money(product.price)],
              ["MRP", money(product.mrp)],
              ["Purchase price", money(product.purchase_price)],
              ["GST", `${product.gst_percent}%`],
              ["Stock", `${product.stock} ${product.unit}`],
              ["Sellable stock", `${product.sellable_stock} ${product.unit}`],
              ["Reorder level", String(product.reorder_level)],
              ["Schedule", product.schedule_type],
              ["Barcode", product.barcode],
              ["Storage", product.storage_conditions],
            ]}
          />
          <div className="form-actions">
            <Button
              variant={product.is_active ? "destructive" : "default"}
              size="sm"
              disabled={action.busy}
              onClick={() =>
                action.run(
                  () => request(`/products/${product.product_id}/${toggle}`, { method: "POST" }),
                  () => notify(`${product.name} ${toggle}d.`),
                )
              }
            >
              {product.is_active ? "Deactivate" : "Reactivate"}
            </Button>
          </div>
        </div>
        <div className="panel-heading">
          <h3 className="panel-title">Stock & activity</h3>
        </div>
        <div className="data-list">
          <Row icon={Boxes} name="Batches" onClick={() => go("Batches", id)} />
          <Row icon={Activity} name="Stock movements" onClick={() => go("Stock movements", id)} />
          <Row icon={PackagePlus} name="Purchase stock" onClick={() => go("Stock purchase", id)} />
        </div>
      </section>
    </>
  );
}

export function ProductForm({ go, params, notify }: ScreenProps) {
  const query = useApi<Product>(`/products/${params.id}`, undefined, Boolean(params.id));
  const config = useApi<AppConfig>("/app-config");
  const action = useAction(notify);
  const product = query.data?.data;
  const back = () => (params.id ? go("Product details", params) : go("Products"));
  const enums = config.data?.data.enums;
  const title = params.id ? "Edit product" : "Add product";
  if (!enums || (params.id && !product))
    return (
      <>
        <Heading title={title} back={back} />
        <Status query={config.data ? query : config}>{null}</Status>
      </>
    );
  const text = (name: keyof Product, label: string, extra: Partial<FieldSpec> = {}): FieldSpec => ({
    name,
    label,
    value:
      (product?.[name] as string | number | null | undefined) ??
      (name === "barcode" ? params.barcode : ""),
    ...extra,
  });
  const number = (name: keyof Product, label: string, extra: Partial<FieldSpec> = {}) =>
    text(name, label, { type: "number", min: 0, ...extra });
  const fields: FieldSpec[] = [
    text("name", "Product name", { required: true }),
    number("price", "Selling price (₹)", { required: true }),
    text("generic_name", "Generic name"),
    text("brand_name", "Brand name"),
    text("manufacturer", "Manufacturer"),
    text("category", "Category"),
    text("dosage_form", "Dosage form", { options: enums.dosage_forms }),
    text("strength", "Strength"),
    text("pack_size", "Pack size"),
    text("unit", "Unit", { options: enums.units }),
    number("mrp", "MRP (₹)"),
    number("purchase_price", "Purchase price (₹)"),
    number("gst_percent", "GST (%)"),
    text("hsn_code", "HSN code"),
    number("reorder_level", "Reorder level"),
    text("barcode", "Barcode"),
    text("storage_conditions", "Storage conditions"),
    text("schedule_type", "Schedule type", { options: enums.schedule_types }),
    {
      name: "requires_prescription",
      label: "Prescription required",
      type: "boolean",
      value: product ? String(product.requires_prescription) : "",
    },
    { name: "image", label: "Product image", type: "file" },
  ];
  return (
    <>
      <Heading
        title={title}
        description={product?.name ?? "Add a medicine or wellness item."}
        back={back}
      />
      <DataForm
        fields={fields}
        submitLabel="Save product"
        busy={action.busy}
        onCancel={back}
        onSubmit={(body) => {
          let saved = params.id;
          action.run(
            async () => {
              const result = await request<Product>(
                params.id ? `/products/${params.id}` : "/products",
                { method: params.id ? "PATCH" : "POST", body },
              );
              saved = result.data.product_id;
            },
            () => go("Product details", { id: saved }, "Product saved."),
          );
        }}
      />
    </>
  );
}

export function Batches({ go, params, notify }: ScreenProps) {
  const list = useList<Batch>(`/products/${params.id}/batches`);
  const action = useAction(notify);
  const writeOff = (batch: Batch) => {
    const note = window.prompt(
      `Write off all ${batch.quantity} units of batch ${batch.batch_no}? Add a note:`,
      "Expired stock",
    );
    if (note !== null)
      action.run(
        () => request(`/batches/${batch.batch_id}/write-off`, { method: "POST", body: { note } }),
        () => notify("Batch written off."),
      );
  };
  return (
    <>
      <Heading title="Batches" back={() => go("Product details", params)}>
        <Button size="sm" onClick={() => go("Stock purchase", params)}>
          <Plus size={14} />
          Receive stock
        </Button>
      </Heading>
      <ListPanel
        title="Batches"
        list={list}
        empty="No batches yet. Receive stock to create one."
        render={(batch) => (
          <div key={batch.batch_id}>
            <Row
              icon={Boxes}
              tone={batch.is_expired ? "rose" : "teal"}
              name={batch.batch_no}
              sub={
                <>
                  <span>Expires {day(batch.expiry_date)}</span>
                  <span>{batch.supplier_name}</span>
                </>
              }
              end={`${batch.quantity} units`}
              pill={batch.is_expired ? "Expired" : "Available"}
              pillTone={batch.is_expired ? "rose" : ""}
            />
            <div className="form-actions mb-3 mt-0 px-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => go("Stock adjustment", { ...params, batchId: batch.batch_id })}
              >
                Adjust
              </Button>
              {batch.quantity > 0 && (
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={action.busy}
                  onClick={() => writeOff(batch)}
                >
                  Write off
                </Button>
              )}
            </div>
          </div>
        )}
      />
    </>
  );
}

export function StockPurchase({ go, params, notify }: ScreenProps) {
  const suppliers = useApi<Supplier[]>("/suppliers", { is_active: true, limit: 100 });
  const action = useAction(notify);
  const key = useIdempotencyKey();
  const back = () => go("Product details", params);
  const fields: FieldSpec[] = [
    { name: "batch_no", label: "Batch number", required: true },
    { name: "expiry_date", label: "Expiry date", type: "date", required: true },
    { name: "quantity", label: "Quantity", type: "number", min: 1, required: true },
    { name: "mfg_date", label: "Manufacturing date", type: "date" },
    { name: "purchase_price", label: "Purchase price (₹)", type: "number", min: 0 },
    { name: "mrp", label: "MRP (₹)", type: "number", min: 0 },
    {
      name: "supplier_id",
      label: "Supplier",
      options: suppliers.data?.data.map((s): [string, string] => [s.supplier_id, s.name]) ?? [],
    },
    { name: "invoice_no", label: "Supplier invoice number" },
  ];
  return (
    <>
      <Heading title="Stock purchase" description="Receive new stock." back={back} />
      <DataForm
        fields={fields}
        submitLabel="Receive stock"
        busy={action.busy}
        onCancel={back}
        onSubmit={(body) =>
          action.run(
            () =>
              request(`/products/${params.id}/stock/purchase`, {
                method: "POST",
                body,
                headers: { "Idempotency-Key": key },
              }),
            () => go("Batches", params, "Stock received."),
          )
        }
      />
    </>
  );
}

export function StockAdjustment({ go, params, notify }: ScreenProps) {
  const action = useAction(notify);
  const back = () => go("Batches", params);
  return (
    <>
      <Heading
        title="Adjust stock"
        description="Correct a batch quantity. Use a negative number to remove units."
        back={back}
      />
      <DataForm
        fields={[
          { name: "change_qty", label: "Change in quantity", type: "number", required: true },
          { name: "reason", label: "Reason", required: true, minLength: 3 },
        ]}
        submitLabel="Confirm adjustment"
        busy={action.busy}
        onCancel={back}
        onSubmit={(body) =>
          action.run(
            () =>
              request(`/products/${params.id}/stock/adjust`, {
                method: "POST",
                body: { ...body, batch_id: params.batchId },
              }),
            () => go("Batches", params, "Stock adjusted."),
          )
        }
      />
    </>
  );
}

export function StockMovements({ go, params }: ScreenProps) {
  const list = useList<Movement>("/stock-movements", { product_id: params.id });
  return (
    <>
      <Heading
        title="Stock movements"
        description="Stock ledger."
        back={() => go("Product details", params)}
      />
      <ListPanel
        title="Movements"
        list={list}
        empty="No stock movements yet."
        render={(item) => (
          <Row
            key={item.movement_id}
            icon={Activity}
            name={item.reason.replaceAll("_", " ")}
            sub={
              <>
                <span>{moment(item.created_at)}</span>
                <span>{item.batch_no}</span>
              </>
            }
            end={`${item.change_qty > 0 ? "+" : ""}${item.change_qty}`}
          />
        )}
      />
    </>
  );
}

const alerts = {
  "Near expiry": "/inventory/near-expiry",
  Expired: "/inventory/expired",
  "Low stock": "/inventory/low-stock",
  "Out of stock": "/inventory/out-of-stock",
} as const;
type Alert = keyof typeof alerts;

function BatchAlerts({ filter, go }: { filter: Alert; go: Go }) {
  const list = useList<Batch>(alerts[filter]);
  return (
    <ListPanel
      title={`${filter} batches`}
      list={list}
      empty="Nothing to show."
      render={(batch) => (
        <Row
          key={batch.batch_id}
          icon={Package}
          tone={batch.is_expired ? "rose" : "amber"}
          name={batch.product_name}
          sub={
            <>
              <span>Batch {batch.batch_no}</span>
              <span>{day(batch.expiry_date)}</span>
            </>
          }
          end={`${batch.quantity} units`}
          onClick={() => go("Batches", { id: batch.product_id })}
        />
      )}
    />
  );
}

function ProductAlerts({ filter, go }: { filter: Alert; go: Go }) {
  const list = useList<Product>(alerts[filter]);
  return (
    <ListPanel
      title={`${filter} products`}
      list={list}
      empty="Nothing to show."
      render={(product) => <ProductRow key={product.product_id} product={product} go={go} />}
    />
  );
}

export function Inventory({ go, params }: ScreenProps) {
  const [filter, setFilter] = useState<Alert>((params.filter as Alert) ?? "Near expiry");
  const summary = useApi<Summary>("/dashboard/summary");
  const data = summary.data?.data;
  return (
    <>
      <Heading
        title="Inventory"
        description="Keep an eye on stock, expiry dates, and availability."
      />
      <div className="stats-grid mb-5">
        <Stat
          title="Near expiry"
          value={data?.near_expiry_batches ?? "…"}
          foot={data && `Next ${data.near_expiry_days} days`}
        />
        <Stat title="Expired" value={data?.expired_batches ?? "…"} foot="Needs write-off" />
        <Stat title="Low stock" value={data?.low_stock ?? "…"} foot="At reorder level" />
        <Stat title="Out of stock" value={data?.out_of_stock ?? "…"} foot="Unavailable" />
      </div>
      <Filters
        choices={Object.keys(alerts)}
        value={filter}
        onChange={(value) => setFilter(value as Alert)}
      />
      {filter === "Near expiry" || filter === "Expired" ? (
        <BatchAlerts key={filter} filter={filter} go={go} />
      ) : (
        <ProductAlerts key={filter} filter={filter} go={go} />
      )}
    </>
  );
}

export function Scanner({ go, notify }: ScreenProps) {
  const action = useAction(notify);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const barcode = String(new FormData(event.currentTarget).get("barcode") ?? "").trim();
    let id = "";
    action.run(
      async () => {
        id = (await request<Product>(`/products/by-barcode/${encodeURIComponent(barcode)}`)).data
          .product_id;
      },
      () => go("Product details", { id }),
    );
  };
  return (
    <>
      <Heading
        title="Barcode lookup"
        description="Scan with a USB or Bluetooth scanner, or type the barcode."
        back={() => go("Products")}
      />
      <section className="panel">
        <div className="panel-body detail-card">
          <form onSubmit={submit}>
            <div className="form-field">
              <label htmlFor="barcode">Barcode</label>
              <input id="barcode" name="barcode" required autoFocus autoComplete="off" />
            </div>
            <div className="form-actions">
              <Button variant="outline" type="button" onClick={() => go("Product form")}>
                <Plus size={14} />
                Add product
              </Button>
              <Button type="submit" disabled={action.busy}>
                <Search size={14} />
                Find product
              </Button>
            </div>
          </form>
        </div>
      </section>
    </>
  );
}
