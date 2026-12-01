import TemplatesGallery from "@/components/TemplatesGallery";

export const metadata = { title: "نمونه طراحی‌ها | نروما" };

export default function Templates() {
  return (
    <section className="container page-head section" style={{ paddingTop: 48 }}>
      <h1 className="h1">نمونه طراحی‌ها</h1>
      <p className="lead">دسته‌بندی را انتخاب کن و از یکی از نمونه‌ها شروع کن.</p>
      <div style={{ marginTop: 32 }}>
        <TemplatesGallery />
      </div>
    </section>
  );
}
