const express = require("express");
const admin = require("firebase-admin");

const app = express();
app.use(express.json());

const serviceAccount = require("./serviceAccountKey.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

app.post("/send-call", async (req, res) => {
  const { token, callerName, callerId, callId } = req.body;

  if (!token || !callerName || !callerId || !callId) {
    return res.status(400).json({
      success: false,
      error: "token, callerName, callerId, and callId are required",
    });
  }

  try {
    const message = {
      token,
      // Data-only message — no "notification" field! what if data is sent
      // This ensures setBackgroundMessageHandler fires even when app is killed.
      android: {
        priority: "high",
      },
      apns: {
        headers: {
          "apns-priority": "10",
          "apns-push-type": "alert",
        },
        payload: {
          aps: {
            "content-available": 1,
            sound: "default",
          },
        },
      },
      data: {
        type: "incoming_call",
        callerName: String(callerName),
        callerId: String(callerId),
        callId: String(callId),
      },
    };

    const response = await admin.messaging().send(message);

    console.log(
      `[✅ SENT] callId=${callId} callerName=${callerName} msgId=${response}`,
    );

    return res.status(200).json({
      success: true,
      messageId: response,
    });
  } catch (error) {
    console.error(`[❌ ERROR]`, error.message);
    return res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

app.post("/end-call", async (req, res) => {
  const { token, callId } = req.body;

  if (!token || !callId) {
    return res
      .status(400)
      .json({ success: false, error: "token and callId are required" });
  }

  try {
    const message = {
      token,
      android: { priority: "high" },
      apns: {
        headers: { "apns-priority": "10", "apns-push-type": "alert" },
        payload: { aps: { "content-available": 1 } },
      },
      data: {
        type: "call_ended",
        callId: String(callId),
      },
    };

    const response = await admin.messaging().send(message);

    console.log(`[📵 ENDED] callId=${callId} msgId=${response}`);

    return res.status(200).json({ success: true, messageId: response });
  } catch (error) {
    console.error(`[❌ ERROR]`, error.message);
    return res.status(500).json({ success: false, error: error.message });
  }
});

app.get("/", (_req, res) => {
  res.json({ status: "ok", message: "Call notification server is running 🚀" });
});

const PORT = process.env.PORT || 5431;
app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
  console.log(`POST /send-call  → trigger incoming call notification`);
  console.log(`POST /end-call   → cancel call notification`);
});
