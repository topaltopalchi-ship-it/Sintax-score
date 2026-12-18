export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      return Response.json({
        ok: true,
        service: "Cardio Voice - SYNTAX",
        stage: "prototype",
        voiceInput: "browser-native",
        syntaxScoringEnabled: false
      }, {
        headers: { "Cache-Control": "no-store" }
      });
    }

    return env.ASSETS.fetch(request);
  }
};
