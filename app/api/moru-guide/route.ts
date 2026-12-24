import { NextResponse } from "next/server";
import { isValidMoruClip, type MoruClipName } from "@/lib/moru-controller";

export async function GET() {
  const configured = Boolean(
    process.env.MORU_GUIDE_AI_API_KEY || process.env.GEMINI_API_KEY
  );
  return NextResponse.json({
    service: "moru-guide",
    configured,
    model: process.env.MORU_GUIDE_MODEL || "gemini-2.0-flash",
  });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      message?: string;
      destination?: string;
      userName?: string;
      budgetNpr?: number;
      days?: number;
    };

    const userMessage = (body.message || "").trim();
    if (!userMessage) {
      return NextResponse.json(
        { error: "Message is required." },
        { status: 400 }
      );
    }

    const apiKey =
      process.env.MORU_GUIDE_AI_API_KEY || process.env.GEMINI_API_KEY;
    const model = process.env.MORU_GUIDE_MODEL || "gemini-2.0-flash";

    if (!apiKey) {
      return NextResponse.json(
        {
          configured: false,
          error:
            "Moru Guide AI API key is not configured. Add MORU_GUIDE_AI_API_KEY (or GEMINI_API_KEY) to your .env.local file and restart the server.",
        },
        { status: 503 }
      );
    }

    const systemPrompt = `You are MORU, a friendly green explorer mascot guiding tourists around Morang District, Nepal (Betana Wetland, Raja Rani Lake, Letang, Dhanpalgarh, Biratnagar Center, Chisang River Trail).
You must reply ONLY with valid JSON matching this schema:
{
  "reply": "Short friendly answer (max 3 sentences) tailored to Morang District.",
  "animation": "Idle | Hi_Wave | Sleep | Writing | Walk | Jump",
  "suggestedDestination": "Optional exact name of a Morang destination or null"
}
Choose the animation that matches the mood:
- Hi_Wave: greetings, introductions, welcoming
- Jump: excitement, great plans, celebrations, completing a step
- Writing: noting down budgets, schedules, itineraries, packing lists
- Walk: exploring, traveling, suggesting a route or destination
- Sleep: resting, good night, calm breaks
- Idle: neutral answers or general info`;

    const contextLine = [
      body.userName ? `Traveler name: ${body.userName}` : null,
      body.destination ? `Selected destination: ${body.destination}` : null,
      body.budgetNpr ? `Budget: NPR ${body.budgetNpr}` : null,
      body.days ? `Days: ${body.days}` : null,
    ]
      .filter(Boolean)
      .join(" | ");

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: contextLine
                    ? `Context: ${contextLine}\nUser: ${userMessage}`
                    : userMessage,
                },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.7,
          },
        }),
      }
    );

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      return NextResponse.json(
        {
          configured: true,
          error: `AI provider returned ${geminiRes.status}. Check your MORU_GUIDE_AI_API_KEY and model name.`,
          details: errText.slice(0, 200),
        },
        { status: 502 }
      );
    }

    const data = await geminiRes.json();
    const rawText: string =
      data?.candidates?.[0]?.content?.parts?.[0]?.text || "";

    let parsed: {
      reply?: string;
      animation?: string;
      suggestedDestination?: string | null;
    } = {};

    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = { reply: rawText || "I'm ready to explore Morang with you!", animation: "Idle" };
    }

    const animation: MoruClipName =
      parsed.animation && isValidMoruClip(parsed.animation)
        ? parsed.animation
        : "Idle";

    return NextResponse.json({
      configured: true,
      reply: parsed.reply || "Let's explore Morang District together!",
      animation,
      suggestedDestination: parsed.suggestedDestination || null,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unexpected error in Moru Guide AI route.",
      },
      { status: 500 }
    );
  }
}
