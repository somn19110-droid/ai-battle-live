
const express = require("express");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "20kb" }));
app.use(express.static("public"));

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

// Vijf modellen die momenteel als gratis worden aangeboden.
// Alle model-ID's eindigen op :free.
const providers = [
  {
    name: "Nemotron 3 Ultra",
    model: "nvidia/nemotron-3-ultra-550b-a55b:free"
  },
  {
    name: "ERNIE 5.5 Flash",
    model: "baidu/ernie-5.5-flash-preview:free"
  },
  {
    name: "Nemotron 3.5 Super VL",
    model: "nvidia/nemotron-3.5-super-vl:free"
  },
  {
    name: "Particle 1",
    model: "particle-ai/particle-1:free"
  },
  {
    name: "Liquid LFM3",
    model: "liquid/lfm-3-1.7b:free"
  }
];

async function askAI(provider, question) {
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    return {
      name: provider.name,
      answer: "OpenRouter API-sleutel ontbreekt op Render.",
      error: true
    };
  }

  try {
    const response = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://ai-battle-live.onrender.com",
        "X-Title": "AI Battle Live"
      },
      body: JSON.stringify({
        model: provider.model,
        messages: [
          {
            role: "user",
            content: question
          }
        ],
        max_tokens: 1200
      }),
      signal: AbortSignal.timeout(60000)
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error?.message || `OpenRouter-fout: ${response.status}`
      );
    }

    const answer = data.choices?.[0]?.message?.content;

    if (!answer) {
      throw new Error("Geen antwoord ontvangen van het model.");
    }

    return {
      name: provider.name,
      answer: answer,
      error: false
    };

  } catch (error) {
    return {
      name: provider.name,
      answer: error.name === "TimeoutError"
        ? "Het model reageerde niet op tijd."
        : error.message,
      error: true
    };
  }
}

// Controleren of de server online is
app.get("/api/health", (req, res) => {
  res.json({
    status: "online",
    apiKeyConfigured: Boolean(process.env.OPENROUTER_API_KEY),
    models: providers.map(provider => provider.name)
  });
});

// Vijf AI-antwoorden ophalen
app.post("/api/battle", async (req, res) => {
  const question = req.body?.question;

  if (!question || typeof question !== "string" || !question.trim()) {
    return res.status(400).json({
      error: "Vul eerst een vraag in."
    });
  }

  if (question.length > 5000) {
    return res.status(400).json({
      error: "Je vraag is te lang. Gebruik maximaal 5000 tekens."
    });
  }

  const results = await Promise.all(
    providers.map(provider => askAI(provider, question.trim()))
  );

  res.json({ results });
});

app.listen(PORT, () => {
  console.log(`AI Battle Live draait op poort ${PORT}`);
});
