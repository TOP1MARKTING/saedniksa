/** Client fallback for removed /sa/:region/:city/:service URLs. Edge middleware issues HTTP 410. */
export function SaLegacyRedirect() {
  return (
    <main className="container-page py-20 text-center" role="main">
      <p className="text-sm font-extrabold text-accent">410 — الرابط غير متاح</p>
      <h1 className="heading-display mt-3">تمت إزالة هذه الصفحة نهائيًا</h1>
      <p className="mt-4 text-sm text-muted">هذا المسار القديم ليس له نسخة مضمونة ولا يطابق صفحة مهنية سارية.</p>
      <a href="/services" className="mt-6 inline-flex rounded-xl bg-brand px-5 py-3 text-sm font-extrabold text-white">
        تصفح أدلة المهن
      </a>
    </main>
  )
}
