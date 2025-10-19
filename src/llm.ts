import { createOpenAI } from '@ai-sdk/openai';
import dotenv from "dotenv";


dotenv.config();
const apiKey = process.env.OPENAI_API_KEY;
const baseURL = process.env.OPENAI_API_BASE_URL || "https://open.bigmodel.cn/api/coding/paas/v4";
export const LLM_MODEL_NAME = process.env.OPENAI_MODEL_NAME || "glm-4.6";
if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is not set in environment variables");
}

export const model_client = createOpenAI({
    baseURL: baseURL,
    apiKey: apiKey,
});

