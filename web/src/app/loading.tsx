export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="mx-auto flex min-h-[50vh] max-w-7xl items-center justify-center px-5">
      <span className="h-9 w-9 animate-spin rounded-full border-4 border-blue-100 border-t-blue-800" />
    </div>
  );
}
