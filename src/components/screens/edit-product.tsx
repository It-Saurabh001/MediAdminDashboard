// Edit product page (PATCH /products/{product_id} once connected). Extra values are hardcoded.
import type { FormEvent } from "react";
import { ArrowLeft, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeading } from "@/components/page-heading";

type Editable = { name: string; category: string; pack: string; price: number; code: string };

export function EditProduct({
  product,
  onBack,
  onSave,
  onDeactivate,
}: {
  product: Editable;
  onBack: () => void;
  onSave: (changes: Omit<Editable, "code">) => void;
  onDeactivate: () => void;
}) {
  const fields: { id: string; label: string; value: string; type?: string; required?: boolean }[] = [
    { id: "name", label: "Product name", value: product.name, required: true },
    { id: "price", label: "Selling price (₹)", value: String(product.price), type: "number", required: true },
    { id: "generic_name", label: "Generic name", value: "" },
    { id: "brand_name", label: "Brand name", value: "" },
    { id: "manufacturer", label: "Manufacturer", value: "" },
    { id: "category", label: "Category", value: product.category, required: true },
    { id: "dosage_form", label: "Dosage form", value: "Tablet" },
    { id: "strength", label: "Strength", value: "" },
    { id: "pack_size", label: "Pack size", value: product.pack, required: true },
    { id: "unit", label: "Unit", value: "strip" },
    { id: "mrp", label: "MRP (₹)", value: String(product.price), type: "number" },
    { id: "purchase_price", label: "Purchase price (₹)", value: (product.price * 0.7).toFixed(2), type: "number" },
    { id: "gst_percent", label: "GST (%)", value: "12", type: "number" },
    { id: "hsn_code", label: "HSN code", value: "" },
    { id: "reorder_level", label: "Reorder level", value: "15", type: "number" },
    { id: "barcode", label: "Barcode", value: product.code },
    { id: "storage_conditions", label: "Storage conditions", value: "Store below 25°C" },
  ];

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (key: string) => String(data.get(key) ?? "");
    onSave({ name: text("name"), category: text("category"), pack: text("pack_size"), price: Number(text("price")) });
  };

  return (
    <>
      <PageHeading title="Edit product" description={product.name}>
        <Button variant="outline" size="icon" aria-label="Back to product details" onClick={onBack}><ArrowLeft size={16} /></Button>
      </PageHeading>
      <section className="panel">
        <div className="panel-body detail-card">
          <form onSubmit={submit}>
            <div className="form-grid">
              {fields.map(({ id, label, value, type = "text", required = false }) => (
                <div className="form-field" key={id}>
                  <label htmlFor={`edit-${id}`}>{label}</label>
                  <input id={`edit-${id}`} name={id} type={type} required={required} defaultValue={value}
                    {...(type === "number" ? { min: 0, step: "any" } : {})} />
                </div>
              ))}
              <div className="form-field">
                <label htmlFor="edit-schedule_type">Schedule type</label>
                <select id="edit-schedule_type" name="schedule_type" defaultValue="OTC">
                  {["OTC", "H", "H1", "X"].map((item) => <option key={item}>{item}</option>)}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="edit-requires_prescription">Prescription required</label>
                <select id="edit-requires_prescription" name="requires_prescription" defaultValue="No">
                  {["No", "Yes"].map((item) => <option key={item}>{item}</option>)}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="edit-image">Product image</label>
                <input id="edit-image" name="image" type="file" accept="image/jpeg,image/png,image/webp" />
              </div>
            </div>
            <div className="form-actions flex-wrap">
              <Button variant="destructive" type="button" onClick={onDeactivate}>Deactivate product</Button>
              <Button variant="outline" type="button" onClick={onBack}>Cancel</Button>
              <Button type="submit"><Check size={15} />Save changes</Button>
            </div>
          </form>
        </div>
      </section>
    </>
  );
}
