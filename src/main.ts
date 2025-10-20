import * as sdk from "matrix-js-sdk";
import dotenv from "dotenv";
import { RoomEvent, ClientEvent } from "matrix-js-sdk";
import { matrixClientLogger } from "./logger.ts";
import { handleMatrixMessage, setInitialSyncComplete } from "./handleMessage.ts";

dotenv.config();

const loginClient = sdk.createClient({
    baseUrl: "https://matrix-client.matrix.org",
    logger: matrixClientLogger,
});

const USER_NAME = process.env.MATRIX_BOT_USERNAME!;
const USER_PASSWORD = process.env.MATRIX_BOT_PASSWORD!;

if (!USER_NAME || !USER_PASSWORD) {
    throw new Error("请在环境变量中设置 MATRIX_BOT_USERNAME 和 MATRIX_BOT_PASSWORD");
}

// 登录并获取访问令牌
const loginResponse = await loginClient.loginRequest({
    type: "m.login.password",
    user: USER_NAME,
    password: USER_PASSWORD,
    device_id: "CLOUD-BOT-DEVICE",
    refresh_token: true
})

// 登录成功后的用户ID和访问令牌
const client = sdk.createClient({
    baseUrl: "https://matrix-client.matrix.org",
    accessToken: loginResponse.access_token,
    userId: loginResponse.user_id,
    deviceId: "CLOUD-BOT-DEVICE",
    refreshToken: loginResponse.refresh_token,
    logger: matrixClientLogger,
});



client.startClient();


// 记录客户端启动时间，只处理启动后的新消息
const startTime = Date.now();

// 监听同步状态
client.once(ClientEvent.Sync, (state) => {
    if (state === "PREPARED") {
        setInitialSyncComplete(true);
        console.log("Initial sync complete, now listening for new messages...");
    }
});


// 监听消息事件
client.on(RoomEvent.Timeline, async function (event, room, toStartOfTimeline) {
    await handleMatrixMessage(event, room, toStartOfTimeline || false, {
        client,
        myUserId: client.getUserId()!,
        myAccessToken: client.getAccessToken()!,
        startTime
    });
});