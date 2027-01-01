/**
 * Speech-to-text, AI model and voice for the receptionist. All of it can be changed with env vars,
 * so we can compare Urdu quality without code changes.
 *
 * Defaults: Uplift's own STT and Urdu voice, and Google Gemini 2.5 Flash as the AI model
 * (free tier from Google AI Studio, key in UPLIFT_LLM_API_KEY).
 */

const env = (name: string) => {
  const v = process.env[name]?.trim();
  return v && !v.startsWith("YOUR-") ? v : undefined;
};

const STT_DEFAULT_MODEL: Record<string, string> = {
  upliftai: "large-v3",
  soniox: "stt-rt-v4",
  groq: "whisper-large-v3-turbo",
  deepgram: "nova-3",
};

const LLM_DEFAULT_MODEL: Record<string, string> = {
  google: "gemini-2.5-flash",
  groq: "openai/gpt-oss-20b",
  openai: "gpt-4o-mini",
  cerebras: "gpt-oss-120b",
};

export function providerConfig() {
  const sttProvider = env("UPLIFT_STT_PROVIDER") ?? "upliftai";
  const llmProvider = env("UPLIFT_LLM_PROVIDER") ?? "google";
  const llmModel = env("UPLIFT_LLM_MODEL") ?? LLM_DEFAULT_MODEL[llmProvider] ?? "gemini-2.5-flash";
  const llmKey = env("UPLIFT_LLM_API_KEY");

  return {
    stt: {
      default: {
        provider: sttProvider,
        model: env("UPLIFT_STT_MODEL") ?? STT_DEFAULT_MODEL[sttProvider] ?? "large-v3",
        // Urdu hint; callers still mix in English words.
        language: sttProvider === "deepgram" ? "multi" : "ur",
      },
    },
    llm: {
      default: {
        provider: llmProvider,
        model: llmModel,
        // Thinking adds delay on a live call; a receptionist doesn't need it.
        ...(llmProvider === "google" && llmModel.startsWith("gemini-2.5") && !llmModel.includes("lite") ? { thinkingBudget: 0 } : {}),
        ...(llmProvider === "google" && llmModel.startsWith("gemini-3") ? { thinkingLevel: "minimal" } : {}),
        ...(llmKey ? { apiKey: llmKey } : {}),
      },
    },
    tts: {
      default: {
        provider: "upliftai",
        voiceId: env("UPLIFT_VOICE_ID") ?? "helpdesk-agent",
        outputFormat: "MP3_22050_32",
        speed: Number(env("UPLIFT_VOICE_SPEED") ?? 1) || 1,
      },
    },
  };
}
