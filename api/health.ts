// GET /api/health: checks that the server functions are deployed and which
// environment variables are set. Never returns the values themselves.
export function GET(): Response {
  const has = (name: string) => Boolean(process.env[name]);
  return Response.json({
    ok: true,
    env: {
      EXPO_PUBLIC_SUPABASE_URL: has('EXPO_PUBLIC_SUPABASE_URL'),
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: has('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY'),
      SUPABASE_SECRET_KEY: has('SUPABASE_SECRET_KEY'),
      GEMINI_API_KEY: has('GEMINI_API_KEY'),
    },
  });
}
