import sdk from "matrix-bot-sdk";
import dotenv from "dotenv";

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
    if (event['content']?.['msgtype'] !== 'm.text') {
        return;
    }
    if (roomId !== targetRoomId) {
        return;
    }
    const message = event['content']['body'];
    if (!message?.startsWith("@ai")) {
        return
    }

    await client.replyNotice(roomId, event, "Hello I am a bot!");
}