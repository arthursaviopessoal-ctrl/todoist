import { NextResponse } from "next/server";
import { getGoogleAuthUrl } from "@/lib/google-calendar";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(new URL("/login", process.env.NEXT_PUBLIC_APP_URL!));
  }

  if (!process.env.GOOGLE_CLIENT_ID) {
    return new NextResponse("GOOGLE_CLIENT_ID não configurado no .env.local", { status: 500 });
  }

  return NextResponse.redirect(getGoogleAuthUrl());
}
