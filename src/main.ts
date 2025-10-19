import * as sdk from "matrix-js-sdk";
import dotenv from "dotenv";
import { RoomEvent, ClientEvent } from "matrix-js-sdk";
import { matrixClientLogger } from "./logger.ts";
import { handleMatrixMessage, setInitialSyncComplete } from "./handleMessage.ts";

dotenv.config();

const myUserId = "@linsoap-bot:matrix.org";
const myAccessToken = process.env.MATRIX_ACCESS_TOKEN || "";
const matrixClient = sdk.createClient({
    baseUrl: "https://matrix-client.matrix.org",
    accessToken: myAccessToken,
    userId: myUserId,
    logger: matrixClientLogger,
});

matrixClient.startClient();

// 记录客户端启动时间，只处理启动后的新消息
const startTime = Date.now();

// 监听同步状态
matrixClient.once(ClientEvent.Sync, (state) => {
    if (state === "PREPARED") {
        setInitialSyncComplete(true);
        console.log("Initial sync complete, now listening for new messages...");
    }
});

// 监听消息事件
matrixClient.on(RoomEvent.Timeline, async function (event, room, toStartOfTimeline) {
    await handleMatrixMessage(event, room, toStartOfTimeline || false, {
        matrixClient,
        myUserId,
        myAccessToken,
        startTime
    });
});