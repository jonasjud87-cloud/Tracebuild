import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { canUsePortal } from "@/lib/portal-access";

const ADMIN_EMAILS = new Set([
  "tracebuild.info@gmail.com",
  "livio.thoma07@gmail.com",
  "jonasjud87@gmail.com",
  "liviocyrill.thomamanser@gmail.com",
]);

// Login is desktop/laptop-only — phones are redirected back to the landing page.
const MOBILE_UA_REGEX = /Android.*Mobile|iPhone|iPod|BlackBerry|IEMobile|Opera Mini|Windows Phone/i;

// Pages that stay reachable without a session. Exact match (+ optional trailing
// slash) so a future "/impressum-intern" style route can't ride the prefix.
const PUBLIC_PATHS = new Set(["/", "/architekt", "/impressum", "/datenschutz", "/anleitung", "/portal/login", "/preview", "/preview/foto", "/preview/foto/datenschutz", "/preview/foto/impressum", "/preview/foto/login", "/preview/foto/architect"]);
const isPublicPath = (p: string) => PUBLIC_PATHS.has(p.replace(/\/$/, "") || "/");
const ARCHITECT_HOST = "architect.tracebuild.ch";
const MAIN_HOSTS = new Set(["tracebuild.ch", "www.tracebuild.ch"]);
const MAIN_SITE_PATHS = new Set(["/", "/impressum", "/datenschutz", "/opengraph-image", "/portal", "/portal/login"]);
const MAIN_ORIGIN = "https://www.tracebuild.ch";
const isPortalPath = (p: string) => p === "/portal" || p.startsWith("/portal/");
const trimSlash = (p: string) => p.replace(/\/$/, "") || "/";
const isAuthPath = (p: string) =>
  p === "/login" ||
  p === "/register" ||
  p.startsWith("/login/") ||
  p.startsWith("/register/") ||
  p === "/forgot-password" ||
  p.startsWith("/auth/callback");

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Eigene Prüfung per Einmal-Token, ohne Sitzung. Muss vor der Auth-Weiterleitung stehen.
  if (pathname === "/api/v1/internal/analysis-stage" || pathname === "/api/v1/internal/norm-watch") return NextResponse.next();

  // Handy-Tastaturen schreiben den ersten Buchstaben gross ("/Anleitung"). Ohne
  // diese Weiterleitung gilt das als unbekannte Route → /login → auf dem Handy
  // weiter zur Startseite, und der geteilte Link scheint kaputt.
  const lowerPath = pathname.toLowerCase();
  if (lowerPath !== pathname && isPublicPath(lowerPath)) {
    const url = request.nextUrl.clone();
    url.pathname = lowerPath;
    return NextResponse.redirect(url, 308);
  }

  // tracebuild.ch zeigt nur die Firmenseite. Alles andere gehört zu Architect und läuft auf der
  // Subdomain. Lokal und auf Vorschau-Hosts greift die Trennung nicht, dort gilt /architekt.
  const host = (request.headers.get("host") ?? "").split(":")[0].toLowerCase();
  const barePath = trimSlash(pathname);
  const toArchitect = (path: string) => {
    const url = request.nextUrl.clone();
    url.protocol = "https:";
    url.hostname = ARCHITECT_HOST;
    url.port = "";
    url.pathname = path;
    return NextResponse.redirect(url, 307);
  };
  let rewriteTo: URL | null = null;
  if (MAIN_HOSTS.has(host) && !pathname.startsWith("/api/") && !MAIN_SITE_PATHS.has(barePath) && !isPortalPath(barePath)) {
    return toArchitect(barePath === "/architekt" ? "/" : pathname);
  }
  if (host === ARCHITECT_HOST) {
    if (barePath === "/architekt") return toArchitect("/");
    if (isPortalPath(barePath)) return NextResponse.redirect(`${MAIN_ORIGIN}${barePath}`, 307);
    if (barePath === "/") {
      rewriteTo = request.nextUrl.clone();
      rewriteTo.pathname = "/architekt";
    }
  }
  const proceed = () => (rewriteTo ? NextResponse.rewrite(rewriteTo) : NextResponse.next());

  // Fail CLOSED: if auth can't be evaluated, only public + auth routes are
  // served; everything else is sent to /login instead of through un-gated.
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    if (isPublicPath(pathname) || isAuthPath(pathname)) return proceed();
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  try {
    let supabaseResponse = NextResponse.next({ request });

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
            cookiesToSet.forEach(({ name, value }) =>
              request.cookies.set(name, value)
            );
            supabaseResponse = NextResponse.next({ request });
            cookiesToSet.forEach(({ name, value, options }) =>
              supabaseResponse.cookies.set(name, value, options as Parameters<typeof supabaseResponse.cookies.set>[2])
            );
          },
        },
      }
    );

    const { data: { user: authUser } } = await supabase.auth.getUser();
    const user =
      authUser && !(authUser.banned_until && Date.parse(authUser.banned_until) > Date.now())
        ? authUser
        : null;

    // Der Callback muss immer durchlaufen — auch mit bestehender Session, sonst
    // geht ein Einladungs-/Passwort-Link verloren, wenn im selben Browser noch
    // jemand angemeldet ist.
    const isCallbackRoute = pathname.startsWith("/auth/callback");
    const isAuthRoute    = isAuthPath(pathname);
    const isLandingRoute = rewriteTo !== null || barePath === "/architekt";
    const isPublicRoute  = isPublicPath(pathname);
    const isAdmin        = ADMIN_EMAILS.has(user?.email ?? "");

    const isLoginOrRegister = pathname === "/login" || pathname === "/register";
    if (isLoginOrRegister && MOBILE_UA_REGEX.test(request.headers.get("user-agent") ?? "")) {
      const url = request.nextUrl.clone();
      url.pathname = "/";
      return NextResponse.redirect(url);
    }

    const isPortalUser = canUsePortal(user, ADMIN_EMAILS);
    if (barePath === "/portal/login" && isPortalUser) {
      const url = request.nextUrl.clone();
      url.pathname = "/portal";
      return NextResponse.redirect(url);
    }
    if (isPortalPath(barePath) && barePath !== "/portal/login") {
      const url = request.nextUrl.clone();
      if (!user) {
        url.pathname = "/portal/login";
        return NextResponse.redirect(url);
      }
      if (!isPortalUser) {
        url.pathname = "/";
        return NextResponse.redirect(url);
      }
    }

    if (!user && !isAuthRoute && !isPublicRoute) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      return NextResponse.redirect(url);
    }

    if (user && !isCallbackRoute && (isAuthRoute || isLandingRoute)) {
      const url = request.nextUrl.clone();
      url.pathname = isAdmin ? "/admin" : "/dashboard";
      return NextResponse.redirect(url);
    }

    if (user && pathname.startsWith("/admin") && !pathname.startsWith("/admin/org") && !isAdmin) {
      const url = request.nextUrl.clone();
      url.pathname = "/dashboard";
      return NextResponse.redirect(url);
    }

    if (rewriteTo) {
      const rewritten = NextResponse.rewrite(rewriteTo, { request });
      supabaseResponse.cookies.getAll().forEach((c) => rewritten.cookies.set(c));
      return rewritten;
    }
    return supabaseResponse;
  } catch {
    // Fail CLOSED on any auth-evaluation error: serve public + auth routes,
    // bounce everything else to /login rather than leaving it un-gated.
    if (isPublicPath(pathname) || isAuthPath(pathname)) return proceed();
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
