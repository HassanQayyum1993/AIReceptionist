export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-muted/40 p-4">
      <h1 className="text-lg font-semibold">AI Receptionist</h1>
      {children}
    </main>
  );
}
