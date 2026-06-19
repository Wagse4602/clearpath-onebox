// Clearpath One Box — serverless API route (Vercel)
// This is the critical deploy fix from the build plan: the Anthropic call
// runs HERE, server-side, never in the browser. The API key lives as a
// Vercel environment variable (ANTHROPIC_API_KEY) and is never exposed to
// the client. The browser calls /api/onebox, this calls Anthropic.

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: "Server missing ANTHROPIC_API_KEY" });
    return;
  }

  try {
    const { system, userText, maxTokens } = req.body || {};
    if (!userText || !system) {
      res.status(400).json({ error: "Missing system or userText" });
      return;
    }

    const upstream = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: maxTokens || 1600,
        system,
        messages: [{ role: "user", content: userText }],
      }),
    });

    if (!upstream.ok) {
      const detail = await upstream.text();
      res.status(upstream.status).json({ error: "Upstream error", detail });
      return;
    }

    const data = await upstream.json();
    const raw = (data.content || [])
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("")
      .replace(/```json|```/g, "")
      .trim();

    // Parse here so a malformed model response surfaces as a clean 502
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      res.status(502).json({ error: "Could not parse model output", raw });
      return;
    }

    res.status(200).json(parsed);
  } catch (err) {
    res.status(500).json({ error: "Request failed", detail: String(err) });
  }
}
