
export default async function handler(request, response) {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return response.status(405).json({
      error: "Method not allowed"
    });
  }

  const upstream = "http://15.235.159.75:25599/leaderboard";

  try {
    const result = await fetch(upstream, {
      headers: {
        "Accept": "application/json"
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10000)
    });

    if (!result.ok) {
      return response.status(502).json({
        error: "Minecraft API unavailable"
      });
    }

    const data = await result.json();

    response.setHeader("Cache-Control", "no-store");

    return response.status(200).json(data);

  } catch (error) {
    return response.status(502).json({
      error: "Could not reach leaderboard API"
    });
  }
}
