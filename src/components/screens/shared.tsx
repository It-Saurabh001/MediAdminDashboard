// Data hooks and small building blocks shared by every screen.
import { useState, type FormEvent, type ReactNode } from "react";
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { ArrowLeft, Check, ChevronRight, Search, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeading } from "@/components/page-heading";
import { errorText, request, type Query } from "@/lib/api";

export type Screen =
  | "Dashboard"
  | "Products"
  | "Orders"
  | "Inventory"
  | "More"
  | "Reports"
  | "Top products"
  | "Barcode scanner"
  | "Product details"
  | "Product form"
  | "Batches"
  | "Stock purchase"
  | "Stock adjustment"
  | "Stock movements"
  | "Order details"
  | "Invoice"
  | "Sales history"
  | "Customers"
  | "Customer details"
  | "Admins"
  | "Admin details"
  | "Admin form"
  | "Suppliers"
  | "Supplier form"
  | "Audit log"
  | "My profile"
  | "Settings & about";

export type Params = {
  id?: string | undefined;
  filter?: string | undefined;
  barcode?: string | undefined;
  batchId?: string | undefined;
};
export type Go = (screen: Screen, params?: Params, notice?: string) => void;
export type ScreenProps = { go: Go; params: Params; notify: (message: string) => void };

export const money = (value: number | null | undefined) =>
  value == null ? "—" : `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
export const day = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
    : "—";
export const moment = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
export const isoDaysAgo = (days: number) =>
  new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

/** `keep` shows the previous result while a changed filter loads. */
export function useApi<T>(path: string, query?: Query, enabled = true, keep = false) {
  return useQuery({
    queryKey: [path, query],
    queryFn: () => request<T>(path, { query }),
    enabled,
    ...(keep ? { placeholderData: keepPreviousData } : {}),
  });
}

export function Avatar({ name, image }: { name: string; image: string | null | undefined }) {
  const [broken, setBroken] = useState<string | null>(null);
  return (
    <span className="avatar">
      {image && image !== broken ? (
        <img src={image} alt="" referrerPolicy="no-referrer" onError={() => setBroken(image)} />
      ) : (
        name.trim().charAt(0).toUpperCase()
      )}
    </span>
  );
}

export function useList<T>(path: string, query: Query = {}) {
  const result = useInfiniteQuery({
    queryKey: ["list", path, query],
    queryFn: ({ pageParam }) =>
      request<T[]>(path, { query: { ...query, limit: 50, offset: pageParam } }),
    initialPageParam: 0,
    getNextPageParam: (last) => {
      const page = last.pagination;
      return page && page.offset + page.limit < page.total ? page.offset + page.limit : undefined;
    },
  });
  return {
    ...result,
    rows: result.data?.pages.flatMap((page) => page.data) ?? [],
    total: result.data?.pages[0]?.pagination?.total ?? 0,
  };
}

/** Runs a write; on success every cached read is refetched. */
export function useAction(notify: (message: string) => void) {
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: (run: () => Promise<unknown>) => run(),
    // Not awaited: navigation must not wait for refetches.
    onSuccess: () => {
      void client.invalidateQueries();
    },
    onError: (error) => notify(errorText(error)),
  });
  return {
    busy: mutation.isPending,
    run: (task: () => Promise<unknown>, done?: () => void) =>
      mutation.mutate(task, { onSuccess: () => done?.() }),
  };
}

export function Status({
  query,
  children,
}: {
  query: { isPending: boolean; error: unknown; refetch: () => unknown };
  children: ReactNode;
}) {
  if (query.error) {
    return (
      <div className="empty-state" role="alert">
        <p className="mb-3">{errorText(query.error)}</p>
        <Button variant="outline" size="sm" onClick={() => query.refetch()}>
          Retry
        </Button>
      </div>
    );
  }
  if (query.isPending)
    return (
      <div className="empty-state" role="status">
        Loading…
      </div>
    );
  return <>{children}</>;
}

export function ListPanel<T>({
  title,
  list,
  rows = list.rows,
  empty,
  render,
}: {
  title: string;
  list: ReturnType<typeof useList<T>>;
  rows?: T[] | undefined;
  empty: string;
  render: (row: T) => ReactNode;
}) {
  return (
    <section className="panel">
      <div className="panel-heading">
        <h2 className="panel-title">{title}</h2>
        <span className="section-note">{list.total} total</span>
      </div>
      <Status query={list}>
        <div className="data-list">
          {rows.length ? rows.map(render) : <div className="empty-state">{empty}</div>}
        </div>
        {list.hasNextPage && (
          <div className="form-actions justify-center p-3">
            <Button
              variant="outline"
              size="sm"
              disabled={list.isFetchingNextPage}
              onClick={() => list.fetchNextPage()}
            >
              Load more
            </Button>
          </div>
        )}
      </Status>
    </section>
  );
}

export function Row({
  icon: Icon,
  tone = "teal",
  name,
  sub,
  end,
  pill,
  pillTone = "",
  onClick,
}: {
  icon: LucideIcon;
  tone?: string | undefined;
  name: ReactNode;
  sub?: ReactNode | undefined;
  end?: ReactNode | undefined;
  pill?: string | undefined;
  pillTone?: string | undefined;
  onClick?: (() => void) | undefined;
}) {
  const content = (
    <>
      <span className={`item-thumb ${tone}`}>
        <Icon size={17} />
      </span>
      <span className="item-main">
        <span className="item-name">{name}</span>
        {sub && <span className="item-sub">{sub}</span>}
      </span>
      <span className="item-end">
        {end && <span className="item-value">{end}</span>}
        {pill && <span className={`pill ${pillTone}`}>{pill}</span>}
        {onClick && !end && !pill && <ChevronRight size={15} className="text-muted-foreground" />}
      </span>
    </>
  );
  return onClick ? (
    <button className="data-row" onClick={onClick}>
      {content}
    </button>
  ) : (
    <div className="data-row">{content}</div>
  );
}

export function SearchBox({
  value,
  onChange,
  placeholder,
  children,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  children?: ReactNode | undefined;
}) {
  return (
    <div className="toolbar">
      <div className="search-field">
        <Search size={15} />
        <input
          className="search-input"
          aria-label={placeholder}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
        />
      </div>
      {children}
    </div>
  );
}

export function Filters({
  choices,
  value,
  onChange,
}: {
  choices: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="toolbar">
      {choices.map((choice) => (
        <button
          key={choice}
          className={`filter-button ${value === choice ? "active" : ""}`}
          onClick={() => onChange(choice)}
        >
          {choice}
        </button>
      ))}
    </div>
  );
}

export function Heading({
  title,
  description,
  back,
  children,
}: {
  title: string;
  description?: string | undefined;
  back?: (() => void) | undefined;
  children?: ReactNode | undefined;
}) {
  return (
    <PageHeading title={title} description={description}>
      {back && (
        <Button variant="outline" size="icon" aria-label="Go back" onClick={back}>
          <ArrowLeft size={16} />
        </Button>
      )}
      {children}
    </PageHeading>
  );
}

export function Fields({ items }: { items: [string, ReactNode][] }) {
  return (
    <div className="detail-grid">
      {items.map(([label, value]) => (
        <div className="detail-field" key={label}>
          <div className="detail-label">{label}</div>
          <div className="detail-value">{value || "—"}</div>
        </div>
      ))}
    </div>
  );
}

export function Stat({
  title,
  value,
  foot,
  icon: Icon,
  tone = "",
  onClick,
  children,
}: {
  title: string;
  value: ReactNode;
  foot?: string | undefined;
  icon?: LucideIcon | undefined;
  tone?: string | undefined;
  onClick?: (() => void) | undefined;
  children?: ReactNode;
}) {
  const content = (
    <>
      <div className="stat-top">
        <span className="stat-label">{title}</span>
        {Icon && (
          <span className={`stat-icon ${tone}`}>
            <Icon size={16} />
          </span>
        )}
      </div>
      <div className="stat-bottom">
        <span className="stat-value">{value}</span>
        {foot && <span className="stat-foot">{foot}</span>}
      </div>
      {children}
    </>
  );
  return onClick ? (
    <button className="stat-card" onClick={onClick}>
      {content}
    </button>
  ) : (
    <div className="stat-card">{content}</div>
  );
}

export type FieldSpec = {
  name: string;
  label: string;
  type?: string | undefined;
  required?: boolean | undefined;
  value?: (string | number | null) | undefined;
  options?: (string | [string, string])[] | undefined;
  min?: number | undefined;
  minLength?: number | undefined;
};

/** Collects the filled fields. Numbers and booleans are converted; a chosen file switches to multipart. */
export function formBody(
  form: HTMLFormElement,
  fields: FieldSpec[],
): Record<string, unknown> | FormData {
  const data = new FormData(form);
  const body: Record<string, unknown> = {};
  let file: [string, File] | null = null;
  for (const field of fields) {
    const raw = data.get(field.name);
    if (raw instanceof File) {
      if (raw.size) file = [field.name, raw];
      continue;
    }
    const text = String(raw ?? "").trim();
    // An emptied optional text field clears a previous value; otherwise it is left out.
    if (!text) {
      if (field.value && field.type !== "number" && field.type !== "date") body[field.name] = "";
      continue;
    }
    body[field.name] =
      field.type === "number" ? Number(text) : field.type === "boolean" ? text === "true" : text;
  }
  if (!file) return body;
  const multipart = new FormData();
  for (const [key, value] of Object.entries(body)) multipart.set(key, String(value));
  multipart.set(...file);
  return multipart;
}

export function DataForm({
  fields,
  submitLabel,
  busy,
  onSubmit,
  onCancel,
  children,
}: {
  fields: FieldSpec[];
  submitLabel: string;
  busy: boolean;
  onSubmit: (body: Record<string, unknown> | FormData) => void;
  onCancel: () => void;
  children?: ReactNode | undefined;
}) {
  // One key per form instance, so a retried submit is not applied twice.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit(formBody(event.currentTarget, fields));
  };
  return (
    <section className="panel">
      <div className="panel-body detail-card">
        <form onSubmit={submit}>
          <div className="form-grid">
            {fields.map(
              ({ name, label, type = "text", required, value, options, min, minLength }) => (
                <div className="form-field" key={name}>
                  <label htmlFor={`f-${name}`}>{label}</label>
                  {options || type === "boolean" ? (
                    <select
                      id={`f-${name}`}
                      name={name}
                      required={required}
                      defaultValue={String(value ?? "")}
                    >
                      {!required && <option value="">—</option>}
                      {(
                        options ?? [
                          ["false", "No"],
                          ["true", "Yes"],
                        ]
                      ).map((option) => {
                        const [key, text] = typeof option === "string" ? [option, option] : option;
                        return (
                          <option key={key} value={key}>
                            {text}
                          </option>
                        );
                      })}
                    </select>
                  ) : (
                    <input
                      id={`f-${name}`}
                      name={name}
                      type={type}
                      required={required}
                      minLength={minLength}
                      defaultValue={type === "file" ? undefined : (value ?? "")}
                      accept={type === "file" ? "image/jpeg,image/png,image/webp" : undefined}
                      {...(type === "number" ? { step: "any", min } : {})}
                    />
                  )}
                </div>
              ),
            )}
          </div>
          <div className="form-actions flex-wrap">
            {children}
            <Button variant="outline" type="button" onClick={onCancel}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              <Check size={15} />
              {busy ? "Saving…" : submitLabel}
            </Button>
          </div>
        </form>
      </div>
    </section>
  );
}

export function useIdempotencyKey() {
  const [key] = useState(() => crypto.randomUUID());
  return key;
}
