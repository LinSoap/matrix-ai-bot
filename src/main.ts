import sdk from "matrix-bot-sdk";
import dotenv from "dotenv";
import { generateText } from "ai";
import { model_client, LLM_MODEL_NAME } from "./llm.ts";
import { openai } from "@ai-sdk/openai";

dotenv.config();

const MatrixClient = sdk.MatrixClient;
const SimpleFsStorageProvider = sdk.SimpleFsStorageProvider;
const AutojoinRoomsMixin = sdk.AutojoinRoomsMixin;

const homeserverUrl = process.env.MATRIX_HOMESERVER_URL || "https://matrix-client.matrix.org";
const accessToken = process.env.MATRIX_ACCESS_TOKEN;
const storage = new SimpleFsStorageProvider("./storage/bot.json");
const targetRoomId = process.env.MATRIX_TARGET_ROOM_ID;

if (!accessToken) {
    throw new Error("MATRIX_ACCESS_TOKEN is not set in environment variables");
}
if (!targetRoomId) {
    throw new Error("MATRIX_TARGET_ROOM_ID is not set in environment variables");
}

const client = new MatrixClient(homeserverUrl, accessToken, storage);
AutojoinRoomsMixin.setupOnClient(client);

client.on("room.message", handleCommand);

client.start().then(() => console.log("Client started!"));

async function handleCommand(roomId: string, event: any) {
    if (event['content']?.['msgtype'] !== 'm.text') {
        return;
    }

    if (roomId !== targetRoomId) {
        return;
    }

    const botUserId = await client.getUserId();

    const mentions = event['content']?.['m.mentions'];
    const userIds = mentions?.['user_ids'] || [];

    if (!userIds.includes(botUserId)) {
        return;
    }

    const message = event['content']['body'];

    const botDisplayName = botUserId.split(':')[0].substring(1);

    const cleanedMessage = message
        .replace(new RegExp(`^@?${botDisplayName}:?\\s*`, 'i'), '')
        .trim();

    if (!cleanedMessage) {
        return;
    }

    const { text } = await generateText({
        model: model_client.chat(LLM_MODEL_NAME),
        prompt: cleanedMessage,
        providerOptions: {
            openai: {
                textVerbosity: 'low',
                reasoningEffort: "minimal"
            },
        }
    });
    await client.replyNotice(roomId, event, text);
}