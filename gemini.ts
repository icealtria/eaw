import * as v from 'valibot';

/**
 * Options for calling Gemini API
 */
interface GeminiCallOptions {
    systemPrompt: string;
    content: string;
    model?: string;
    generationConfig?: {
        temperature?: number;
        thinkingConfig?: {
            thinkingLevel?: "low" | "medium" | "high"
        }
    }
}

/**
 * Schema for Gemini API response
 */
const GeminiResponseSchema = v.object({
    candidates: v.array(
        v.object({
            content: v.object({
                parts: v.array(
                    v.object({
                        text: v.string(),
                    }),
                ),
            }),
        }),
    ),
});

const API_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

/**
 * Call Gemini API with the provided options
 * @param options - Gemini API call options
 * @returns The generated text response
 * @throws Error if API call fails or response is invalid
 */
export async function callGeminiAPI(apiKey: string, options: GeminiCallOptions): Promise<string> {
    const {
        systemPrompt,
        content,
        model,
        generationConfig: { temperature = 0.7 } = {},
    } = options;

    const payload = {
        systemInstruction: {
            parts: [{
                text: systemPrompt,
            }],
        },
        contents: [
            {
                parts: [
                    { text: content },
                ],
            },
        ],
        generationConfig: {
            temperature,
        },
    };

    const url = `${API_ENDPOINT}/${model}:generateContent`;

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'x-goog-api-key': apiKey,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload),
        });

        if (!response.ok) {
            throw new Error(`Gemini API error: ${response.status} ${response.statusText}`);
        }

        // Validate API response
        const data = await response.json();
        const resp = v.safeParse(GeminiResponseSchema, data);

        if (!resp.success) {
            console.error(resp.output);
            throw new Error('Invalid API response: ' + (resp.issues));
        }

        // Extract text from validated response
        const text = resp.output.candidates[0]?.content.parts[0]?.text;
        if (!text) {
            throw new Error('Invalid API response: no text content found');
        }

        return text;
    } catch (error) {
        if (error instanceof Error) {
            throw new Error(`Failed to call Gemini API: ${error.message}`);
        }
        throw error;
    }
}
