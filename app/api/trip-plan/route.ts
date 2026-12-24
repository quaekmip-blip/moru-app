import { NextResponse } from "next/server";

export async function GET() {
  const configured = Boolean(
    process.env.TRIP_PLAN_AI_API_KEY || process.env.GEMINI_API_KEY
  );
  return NextResponse.json({
    service: "trip-plan",
    configured,
    model: process.env.TRIP_PLAN_MODEL || "gemini-2.0-flash",
  });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      startPoint?: string;
      destinations?: string[];
      days?: number;
      travellers?: number;
      budgetNpr?: number;
      style?: string;
      interests?: string[];
      dates?: string;
    };

    const apiKey =
      process.env.TRIP_PLAN_AI_API_KEY || process.env.GEMINI_API_KEY;
    const model = process.env.TRIP_PLAN_MODEL || "gemini-2.0-flash";

    if (!apiKey) {
      return NextResponse.json(
        {
          configured: false,
          error:
            "Trip Plan AI API key is not configured. Add TRIP_PLAN_AI_API_KEY (or GEMINI_API_KEY) to your .env.local file and restart the server.",
        },
        { status: 503 }
      );
    }

    const days = Math.max(1, Math.min(7, Number(body.days) || 2));
    const budgetNpr = Math.max(500, Number(body.budgetNpr) || 5000);
    const travellers = Math.max(1, Number(body.travellers) || 2);
    const destinations =
      body.destinations && body.destinations.length > 0
        ? body.destinations.join(", ")
        : "Betana Wetland, Raja Rani Lake, Letang";

    const prompt = `Create a realistic ${days}-day tourism itinerary in Morang District, Nepal.
Starting point: ${body.startPoint || "Biratnagar Center"}
Selected destinations: ${destinations}
Travellers: ${travellers}
Total budget: NPR ${budgetNpr}
Travel style: ${body.style || "Balanced"}
Interests: ${(body.interests || ["Nature", "Lakes"]).join(", ")}
Dates: ${body.dates || "Flexible"}

Return ONLY valid JSON matching:
{
  "title": "Short trip title",
  "summary": "1-2 sentence overview",
  "days": [
    {
      "day": 1,
      "title": "Day title",
      "stops": ["Stop 1", "Stop 2"],
      "estimatedNpr": 2500,
      "note": "Practical tip"
    }
  ]
}`;

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.6,
          },
        }),
      }
    );

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      return NextResponse.json(
        {
          configured: true,
          error: `Trip Plan AI returned ${geminiRes.status}. Check your TRIP_PLAN_AI_API_KEY and model name.`,
          details: errText.slice(0, 200),
        },
        { status: 502 }
      );
    }

    const data = await geminiRes.json();
    const rawText: string =
      data?.candidates?.[0]?.content?.parts?.[0]?.text || "";

    const plan = JSON.parse(rawText);
    return NextResponse.json({
      configured: true,
      plan,
      animation: "Jump",
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unexpected error in Trip Plan AI route.",
      },
      { status: 500 }
    );
  }
}
