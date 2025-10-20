import * as sdk from "matrix-js-sdk";
import { query } from "@anthropic-ai/claude-agent-sdk";
import { mcpServers } from "./agent/mcp.ts";
import fs from "fs/promises";
import path from "path";

export interface MessageHandlerOptions {
    client: sdk.MatrixClient;
    myUserId: string;
    myAccessToken: string;
    startTime: number;
}

let initialSyncComplete = false;

export function setInitialSyncComplete(value: boolean) {
    initialSyncComplete = value;
}

export async function handleMatrixMessage(
    event: any,
    room: any,
    toStartOfTimeline: boolean,
    options: MessageHandlerOptions
) {
    const { client, myUserId, myAccessToken, startTime } = options;

    // 早期返回：忽略不需要处理的事件
    if (
        !initialSyncComplete ||           // 初始同步未完成
        toStartOfTimeline ||               // 分页历史消息
        !room ||                           // 房间不存在
        event.getType() !== "m.room.message" ||  // 非消息事件
        event.getTs() < startTime ||       // 启动前的消息
        event.getSender() === myUserId     // 自己发送的消息
    ) {
        return;
    }

    const content = event.getContent();

    // 处理文本消息
    if (content.msgtype === "m.text") {
        console.log(`Handling text message from ${event.getSender()}: ${content.body}`);
        await handleTextMessage(client, room, content);
    }

    // 处理图片消息
    if (content.msgtype === "m.image" && content.url) {
        await handleImageMessage(client, room, content, myAccessToken);
    }
}

async function handleTextMessage(
    client: sdk.MatrixClient,
    room: any,
    content: any
) {
    const userMessage = content.body;

    try {
        for await (const message of query({
            prompt: userMessage,
            options: {
                maxTurns: 10,
                continue: true,
                permissionMode: "bypassPermissions",
                model: "opus",
                mcpServers,
                // systemPrompt: {
                //     type: "preset",
                //     preset: "claude_code",
                //     append: bot_prompt
                // },
            }
        })) {
            if (message.type === "result" && message.subtype === "success") {
                await client.sendMessage(room.roomId, {
                    msgtype: sdk.MsgType.Text,
                    body: message.result,
                });
            }
        }
    } catch (error) {
        console.error('Error handling text message:', error);
        await client.sendMessage(room.roomId, {
            msgtype: sdk.MsgType.Text,
            body: `❌ 处理消息时出错: ${error instanceof Error ? error.message : 'Unknown error'}`,
        });
    }
}

async function handleImageMessage(
    matrixClient: sdk.MatrixClient,
    room: any,
    content: any,
    myAccessToken: string
) {
    try {
        const info = content.info || {};
        const httpUrl = matrixClient.mxcUrlToHttp(
            content.url,
            info.w,
            info.h,
            "scale",
            false,
            true,
            true
        );

        if (!httpUrl) throw new Error("Invalid MXC URL");

        const response = await fetch(httpUrl, {
            headers: {
                'Authorization': `Bearer ${myAccessToken}`
            }
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const data = Buffer.from(await response.arrayBuffer());
        const ext = (info.mimetype?.split('/')[1] || 'bin').split(';')[0];
        const baseName = (content.body || 'image').replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9.-]/g, '_');
        const filename = `${Date.now()}_${baseName}.${ext}`;

        await fs.mkdir('downloads', { recursive: true });
        await fs.writeFile(path.join('downloads', filename), data);

        await matrixClient.sendMessage(room.roomId, {
            msgtype: sdk.MsgType.Text,
            body: `✅ ${filename} (${(data.length / 1024).toFixed(1)} KB)`,
        });
    } catch (error) {
        console.error('Error handling image message:', error);
        await matrixClient.sendMessage(room.roomId, {
            msgtype: sdk.MsgType.Text,
            body: `❌ ${error instanceof Error ? error.message : 'Download failed'}`,
        });
    }
}