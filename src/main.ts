import * as sdk from "matrix-js-sdk";
import dotenv from "dotenv";
import { RoomEvent, ClientEvent } from "matrix-js-sdk";
import { matrixClientLogger } from "./logger.ts";
import { query } from "@anthropic-ai/claude-agent-sdk";
import fs from "fs/promises";
import path from "path";
import { mcpServers } from "./agent/mcp.ts";

dotenv.config();

const myUserId = "@linsoap-bot:matrix.org";
const myAccessToken = process.env.MATRIX_ACCESS_TOKEN;
const matrixClient = sdk.createClient({
    baseUrl: "https://matrix-client.matrix.org",
    accessToken: myAccessToken,
    userId: myUserId,
    logger: matrixClientLogger, // 使用导入的 logger
});



matrixClient.startClient();

// 记录客户端启动时间，只处理启动后的新消息
const startTime = Date.now();

// 标记初始同步是否完成
let initialSyncComplete = false;

// 监听同步状态
matrixClient.once(ClientEvent.Sync, (state) => {
    if (state === "PREPARED") {
        initialSyncComplete = true;
        console.log("Initial sync complete, now listening for new messages...");
    }
});

matrixClient.on(RoomEvent.Timeline, async function (event, room, toStartOfTimeline) {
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
    if (content.msgtype === "m.text") {
        const userMessage = content.body;
        for await (const message of query({
            prompt: userMessage,
            options: {
                maxTurns: 10,
                continue: true,
                permissionMode: "bypassPermissions",
                model: "opus",
                mcpServers
            }
        })) {
            if (message.type === "result" && message.subtype === "success") {
                // 检查是否为成功类型（只有成功类型有 result 属性）
                await matrixClient.sendMessage(room.roomId, {
                    msgtype: sdk.MsgType.Text,
                    body: message.result,
                });
            }
        }
    }

    // 处理图片消息
    if (content.msgtype === "m.image" && content.url) {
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
            await matrixClient.sendMessage(room.roomId, {
                msgtype: sdk.MsgType.Text,
                body: `❌ ${error instanceof Error ? error.message : 'Download failed'}`,
            });
        }
    }
});