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
// This is the command handler we registered a few lines up

async function handleCommand(roomId: string, event: any) {
    // 忽略非文本消息
    if (event['content']?.['msgtype'] !== 'm.text') {
        return;
    }

    // 只处理目标房间的消息
    if (roomId !== targetRoomId) {
        return;
    }

    // 获取 bot 的用户 ID
    const botUserId = await client.getUserId();

    // 检查是否被 mention
    const mentions = event['content']?.['m.mentions'];
    const userIds = mentions?.['user_ids'] || [];

    if (!userIds.includes(botUserId)) {
        return;
    }

    // 获取消息内容并移除 mention 部分
    const message = event['content']['body'];

    // 获取 bot 的显示名称（不带 @ 和服务器部分）
    const botDisplayName = botUserId.split(':')[0].substring(1); // 从 @linsoap-bot:matrix.org 提取 linsoap-bot

    // 移除 mention 前缀，支持多种格式：
    // "linsoap-bot: 问题" 或 "@linsoap-bot: 问题" 或直接就是问题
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