/**
 * runs before every back office request
 */

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * hides the back office when tailscale-only mode is on
 * refreshes the Supabase login cookie
 */
export async function proxy(request: NextRequest) {
  if (process.env.ADMIN_TAILNET_ONLY === "1" && !request.headers.get("tailscale-user-login"))
    return new NextResponse("Not found", { status: 404 });

  let response = NextResponse.next({ request });
  if (process.env.SUPABASE_URL) {
    const supabase = createServerClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_PUBLISHABLE_KEY!,
      {
        cookies: {
          getAll: () => request.cookies.getAll(),
          setAll: (newCookies) => {
            for (const cookie of newCookies) request.cookies.set(cookie.name, cookie.value);
            response = NextResponse.next({ request });
            for (const cookie of newCookies)
              response.cookies.set(cookie.name, cookie.value, cookie.options);
          },
        },
      },
    );
    await supabase.auth.getUser();
  }
  return response;
}
/**
 * paths that run through this file
 */
export const config = { matcher: ["/admin/:path*", "/login", "/files/uploads/:path*"] };
