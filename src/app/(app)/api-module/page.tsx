// FILE: src/app/(app)/api-module/page.tsx
export const runtime = "edge";

import { redirect } from "next/navigation";

export default function ApiModuleIndex() {
  redirect("/api-module/dashboard");
}
