export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Keep the Vosk credential on the server; never expose it to browser code.
    if (url.pathname === "/api/transcribe") {
      if (request.method !== "POST") {
        return Response.json({ detail: "Method not allowed" }, { status: 405 });
      }
      if (!env.VOSK_API_TOKEN) {
        return Response.json({ detail: "Voice service is not configured yet." }, { status: 503 });
      }
      const contentType = request.headers.get("Content-Type") || "";
      if (!contentType.toLowerCase().includes("multipart/form-data")) {
        return Response.json({ detail: "Audio must be sent as multipart form data." }, { status: 415 });
      }
      const upstream = await fetch("https://cardio-voice-vosk.onrender.com/transcribe", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${env.VOSK_API_TOKEN}`,
          "Content-Type": contentType
        },
        body: request.body
      });
      return new Response(upstream.body, {
        status: upstream.status,
        headers: {
          "Content-Type": upstream.headers.get("Content-Type") || "application/json",
          "Cache-Control": "no-store"
        }
      });
    }

    if (url.pathname === "/api/health") {
      return Response.json({
        ok: true,
        service: "Cardio Voice - SYNTAX",
        stage: "prototype",
        syntaxScoringEnabled: false,
        voiceProxyConfigured: Boolean(env.VOSK_API_TOKEN)
      }, {
        headers: { "Cache-Control": "no-store" }
      });
    }

    return env.ASSETS.fetch(request);
  }
};
