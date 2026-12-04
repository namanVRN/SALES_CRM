// Same stylesheet order as the SALES_CRM app, so the look matches exactly.
import "./styles/login.css";
import "./styles/Layout.css";
import "./styles/Dashboard.css";
import "./styles/TablePages.css";
import "./styles/ActionModal.css";
import "./styles/Process.css";
import "./styles/base.css";
import "bootstrap/dist/css/bootstrap.min.css";
import "react-toastify/dist/ReactToastify.css";
import "./styles/nbd.css";
import "./styles/WhatsAppModal.css";
import Providers from "./providers";

export const metadata = {
  title: "NBD CRR – VRN INC.",
  description: "NBD CRR – Unit Sale CRM",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css"
        />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}