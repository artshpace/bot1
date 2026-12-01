import { BottomNav } from "@/components/layout/bottom-nav";
import { TopBar } from "@/components/layout/top-bar";

export default function MainLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <TopBar />
      <main className="flex-1 pb-[calc(4rem+env(safe-area-inset-bottom)+1rem)] md:pb-10">{children}</main>
      <BottomNav />
    </>
  );
}
