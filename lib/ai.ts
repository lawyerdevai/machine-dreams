import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import Replicate from "replicate";

export const anthropic = new Anthropic();

/**
 * Claude model for Murals and Artwork calls (Sonnet). One place to change when
 * a model is retired; override per environment with ANTHROPIC_MODEL.
 */
export const CLAUDE_MODEL = process.env.ANTHROPIC_MODEL?.trim() || "claude-sonnet-5-5";

/**
 * Sonnet 5.x thinks by default, and thinking tokens count against max_tokens,
 * which truncated the JSON replies. Keep the old no-thinking behavior. The API
 * rejects {"type":"disabled"} on 5.x and wants "between_tools" instead. The
 * installed SDK types predate it, hence the cast.
 */
export const CLAUDE_THINKING_OFF = (
  /^claude-[a-z]+-[5-9]/.test(CLAUDE_MODEL)
    ? { type: "between_tools" }
    : { type: "disabled" }
) as unknown as { type: "disabled" };
export const replicate = new Replicate({ auth: process.env.REPLICATE_API_TOKEN });

export function parseClaudeJson<T>(text: string): T {
  console.log("[claude] raw response:", text);

  let cleaned = text.trim();
  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenced) {
    cleaned = fenced[1].trim();
  } else if (cleaned.startsWith("```")) {
    cleaned = cleaned
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```\s*$/, "")
      .trim();
  }

  return JSON.parse(cleaned) as T;
}

export function extractImageUrl(output: unknown): string {
  if (typeof output === "string") return output;
  if (Array.isArray(output)) return extractImageUrl(output[0]);
  if (output && typeof output === "object" && "url" in output) {
    const url = (output as { url: unknown }).url;
    return typeof url === "function" ? url.call(output) : String(url);
  }
  return String(output);
}

export async function generateImage(
  prompt: string,
  options?: { seed?: number; aspectRatio?: string }
): Promise<string> {
  const output = await replicate.run("black-forest-labs/flux-1.1-pro", {
    input: {
      prompt,
      aspect_ratio: options?.aspectRatio ?? "1:1",
      output_format: "webp",
      output_quality: 90,
      ...(options?.seed !== undefined ? { seed: options.seed } : {}),
    },
  });
  return extractImageUrl(output);
}

export function sseEvent(data: unknown): string {
  return `data: ${JSON.stringify(data)}\n\n`;
}
