import type { Metadata } from "next";
import { ComingSoon } from "@/components/feedback/coming-soon";

export const metadata: Metadata = { title: "Вход и регистрация" };

export default function LoginPage() {
  return <ComingSoon title="Вход и регистрация" stage={4} />;
}
