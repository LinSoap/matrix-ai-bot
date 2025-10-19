import { query } from "@anthropic-ai/claude-agent-sdk";
import { mcpServers } from "./agent/mcp.ts";
import { botUserId, client, targetRoomId } from "./main.ts";
import fs from "fs/promises";
import path from "path";


export async function handleCommand(roomId: string, event: any) {
    // 只处理目标房间的消息
    if (roomId !== targetRoomId) {
        return;
    }

    // 忽略自己发送的消息 
    const sender_id = event['sender'];
    if (sender_id === botUserId) {
        return;
    }


    await client.sendReadReceipt(roomId, event['event_id']);
    // 处理文本消息
    if (event['content']?.['msgtype'] === 'm.text') {
        handleTextMessage(roomId, event);
    }
    if (event['content']?.['msgtype'] === 'm.image') {
        handleImageMessage(roomId, event);
    }

}

const handleTextMessage = async (roomId: string, event: any) => {
    const userMessage = event['content']['body'];
    // 处理流式响应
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
            await client.sendNotice(roomId, message.result);
        }
    }
}

const handleImageMessage = async (roomId: string, event: any) => {
    const mxcUrl = event['content']['url'];
    const fileName = event['content']['body'] || 'image';

    console.log("Attempting to download image:");
    console.log("  mxcUrl:", mxcUrl);
    console.log("  fileName:", fileName);

    try {
        // 下载图片内容，允许远程拉取
        const { data, contentType } = await client.downloadContent(mxcUrl, true);

        // 根据 contentType 确定文件扩展名
        const ext = contentType.split('/')[1] || 'jpg';
        const timestamp = Date.now();
        const safeFileName = `${timestamp}_${fileName.replace(/[^a-zA-Z0-9.-]/g, '_')}.${ext}`;

        // 确保下载目录存在
        const downloadDir = path.join(process.cwd(), 'downloads');
        await fs.mkdir(downloadDir, { recursive: true });

        // 保存文件
        const filePath = path.join(downloadDir, safeFileName);
        await fs.writeFile(filePath, data);

        await client.sendNotice(roomId, `图片已下载到: ${filePath}`);
        console.log(`Downloaded image to: ${filePath}`);
    } catch (error) {
        console.error('Error downloading image:', error);
        const errorMsg = error instanceof Error ? error.message : 'Unknown error';
        // 检查是否是 HTTP 404 错误
        if (error && typeof error === 'object' && 'statusCode' in error) {
            const statusCode = (error as any).statusCode;
            await client.sendNotice(roomId, `下载图片失败 (HTTP ${statusCode}): 文件在服务器上不存在或已被删除`);
        } else {
            await client.sendNotice(roomId, `下载图片失败: ${errorMsg}`);
        }
    }
}