import { Outlet, useLocation } from "react-router-dom";
import { useEffect } from "react";
import Navbar from "@/components/navigation/Navbar";
import Footer from "@/components/footer/Footer";
import CursorTrail from "@/components/effects/CursorTrail";
import BackToTop from "@/components/ui/BackToTop";
import StickyCta from "@/components/ui/StickyCta";
import MrBigNuttsBot from "@/components/home/MrBigNuttsBot";
import PageBackdrop from "@/components/layout/PageBackdrop";
import InstallPrompt from "@/components/ui/InstallPrompt";
import { trackPageView } from "@/lib/analytics";
import { v3ConfigForPath } from "@/lib/v3Backgrounds";
import type { CSSProperties } from "react";

export default function Layout() {
  const loc = useLocation();
  const v3 = v3ConfigForPath(loc.pathname);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
    trackPageView(loc.pathname);
  }, [loc.pathname]);

  return (
    <div
      className="relative flex min-h-dvh flex-col overflow-x-clip"
      data-v3-route={v3.id}
      data-v3-font={v3.fontName}
      style={{ "--v3-display-font": v3.fontStack } as CSSProperties}
    >
      <PageBackdrop />
      {/* Diamond trail on every page; system cursor stays visible */}
      <CursorTrail enabled />
      <Navbar />
      <main id="main" className="relative z-10 flex-1 overflow-x-clip pt-16 md:pt-20">
        <Outlet />
      </main>
      <Footer />
      <BackToTop />
      <StickyCta />
      <MrBigNuttsBot />
      <InstallPrompt />
    </div>
  );
}
