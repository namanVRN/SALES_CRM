import type { NextConfig } from "next";

// CRR runs under the SALES_CRM domain at /crr (see ../frontend/vercel.json).
const BASE_PATH = "/crr";

const nextConfig: NextConfig = {
  basePath: BASE_PATH,
  env: { NEXT_PUBLIC_BASE_PATH: BASE_PATH },
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
