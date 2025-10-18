import sdk from "matrix-bot-sdk";
import dotenv from "dotenv";

dotenv.config();

const MatrixClient = sdk.MatrixClient;
const SimpleFsStorageProvider = sdk.SimpleFsStorageProvider;
const AutojoinRoomsMixin = sdk.AutojoinRoomsMixin;

const homeserverUrl = process.env.MATRIX_HOMESERVER_URL || "https://matrix-client.matrix.org";
const accessToken = process.env.MATRIX_ACCESS_TOKEN;
const storage = new SimpleFsStorageProvider("bot.json");

if (!accessToken) {
    throw new Error("MATRIX_ACCESS_TOKEN is not set in environment variables");
}

const client = new MatrixClient(homeserverUrl, accessToken, storage);
AutojoinRoomsMixin.setupOnClient(client);



client.on("room.message", handleCommand);

client.start().then(() => console.log("Client started!"));
// This is the command handler we registered a few lines up

async function handleCommand(roomId: string, event: any) {
    // Don't handle unhelpful events (ones that aren't text messages, are redacted, or sent by us)
    if (event['content']?.['msgtype'] !== 'm.text') return;
    if (event['sender'] === await client.getUserId()) return;

    // Check to ensure that the `!hello` command is being run
    const body = event['content']['body'];
    if (!body?.startsWith("!hello")) return;

    // Now that we've passed all the checks, we can actually act upon the command
    await client.replyNotice(roomId, event, "Hello world!");
}