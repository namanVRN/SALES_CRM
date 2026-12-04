import { redirect } from "next/navigation";

// CRR has no login page: it signs in with the SALES_CRM login (see components/AppShell.jsx).
export default function LoginPage() {
  redirect("/");
}
