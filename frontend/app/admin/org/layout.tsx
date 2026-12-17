export default function OrgAdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ minHeight: "100vh", position: "relative", background: "#f4efe6" }}>
      {children}
    </div>
  );
}
