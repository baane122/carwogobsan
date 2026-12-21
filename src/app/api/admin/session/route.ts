import { z } from "zod";
import { body, endpoint, getToken, json, sessionCookie, supabase, verifyAdmin } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

const credentials = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(512),
});

interface User { id: string; email: string }
interface Login { access_token: string; expires_in: number; user: User }
const cookieOptions = {
  path: "/api", httpOnly: true, sameSite: "strict" as const,
  secure: process.env.NODE_ENV === "production",
};

export const GET = endpoint(async request => {
  const token = getToken(request);
  const [user] = await Promise.all([
    supabase<User>("/auth/v1/user", { token }),
    verifyAdmin(token),
  ]);
  return json({ user: { id: user.id, email: user.email } });
});

export const POST = endpoint(async request => {
  const input = credentials.parse(await body(request));
  const { access_token, expires_in, user } = await supabase<Login>("/auth/v1/token?grant_type=password", {
    method: "POST", body: input,
  });
  await verifyAdmin(access_token);
  const response = json({ user: { id: user.id, email: user.email } });
  // No long-lived refresh token is stored on the device.
  response.cookies.set(sessionCookie, access_token, { ...cookieOptions, maxAge: Math.min(expires_in, 3600) });
  return response;
});

export const DELETE = endpoint(async request => {
  const token = request.cookies.get(sessionCookie)?.value;
  if (token) await supabase("/auth/v1/logout?scope=local", { method: "POST", token }).catch(() => {});
  const response = json({ ok: true });
  response.cookies.set(sessionCookie, "", { ...cookieOptions, maxAge: 0 });
  return response;
});
