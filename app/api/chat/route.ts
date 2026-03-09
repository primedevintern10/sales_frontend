import { NextRequest, NextResponse } from 'next/server';

const BACKEND_URL = process.env.BACKEND_URL ?? 'https://beautyaibackend-production.up.railway.app';

export async function POST(req: NextRequest) {
  try {
    const { messages } = await req.json();

    const res = await fetch(`${BACKEND_URL}/recommend/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages }),
    });

    if (!res.ok) {
      const error = await res.text();
      return NextResponse.json({ error }, { status: res.status });
    }

    const data = await res.json();
    return NextResponse.json({ response: data.response, products: data.products ?? null });
  } catch (err) {
    console.error('[/api/chat] error:', err);
    return NextResponse.json(
      { error: 'Failed to reach the recommendation service.' },
      { status: 502 }
    );
  }
}
