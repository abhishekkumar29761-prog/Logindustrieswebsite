import { AdminCategoryManager } from "@/components/admin-category-manager";
import { AdminSidebar } from "@/components/admin-sidebar";

export default function AdminCategoriesPage() {
  return (
    <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:py-10">
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Admin panel</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-950">Categories</h1>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[210px_minmax(0,1fr)]">
        <AdminSidebar />
        <AdminCategoryManager />
      </div>
    </main>
  );
}
