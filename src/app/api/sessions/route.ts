import { NextResponse } from "next/server";
import {
  getSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase";
import type { SessionStatus } from "@/types/session";

const VALID_STATUSES: SessionStatus[] = ["ready", "live", "ended"];

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        configured: false,
        sessions: [],
        error:
          "Supabase is not configured yet. Copy .env.example to .env.local and fill in SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
      },
      { status: 503 }
    );
  }

  try {
    const supabase = getSupabaseServerClient();
    const { data, error } = await supabase
      .from("sessions")
      .select("id, channel_name, note, status, created_at")
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      return NextResponse.json(
        { configured: true, sessions: [], error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      configured: true,
      sessions: data ?? [],
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown server error";
    return NextResponse.json(
      { configured: true, sessions: [], error: message },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "Supabase is not configured. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local.",
      },
      { status: 503 }
    );
  }

  let body: { channel_name?: unknown; note?: unknown; status?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const channelName =
    typeof body.channel_name === "string" ? body.channel_name.trim() : "";
  const note =
    typeof body.note === "string" ? body.note.trim() || null : null;
  const status: SessionStatus =
    typeof body.status === "string" &&
    VALID_STATUSES.includes(body.status as SessionStatus)
      ? (body.status as SessionStatus)
      : "ready";

  if (!channelName) {
    return NextResponse.json(
      { error: "channel_name is required." },
      { status: 400 }
    );
  }

  if (channelName.length > 64) {
    return NextResponse.json(
      { error: "channel_name must be 64 characters or fewer." },
      { status: 400 }
    );
  }

  try {
    const supabase = getSupabaseServerClient();
    const { data, error } = await supabase
      .from("sessions")
      .insert({
        channel_name: channelName,
        note,
        status,
      })
      .select("id, channel_name, note, status, created_at")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ session: data }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
