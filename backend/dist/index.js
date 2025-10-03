"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const ws_1 = require("ws");
// Enum for message types
var MessageType;
(function (MessageType) {
    MessageType["SENDER"] = "sender";
    MessageType["RECEIVER"] = "receiver";
    MessageType["CREATE_OFFER"] = "create-offer";
    MessageType["CREATE_ANSWER"] = "create-answer";
    MessageType["ICE_CANDIDATE"] = "ice-candidate";
})(MessageType || (MessageType = {}));
// Connection manager class
class SignalingServer {
    constructor(port) {
        this.senderSocket = null;
        this.receiverSocket = null;
        this.wss = new ws_1.WebSocketServer({ port });
        this.initialize();
    }
    initialize() {
        this.wss.on("connection", (ws) => {
            console.log("New client connected");
            ws.on("error", (error) => {
                console.error("WebSocket error:", error);
            });
            ws.on("message", (data) => {
                this.handleMessage(ws, data);
            });
            ws.on("close", () => {
                this.handleDisconnection(ws);
            });
        });
    }
    handleMessage(ws, data) {
        try {
            const message = JSON.parse(data.toString());
            switch (message.type) {
                case MessageType.SENDER:
                    this.handleSenderIdentification(ws);
                    break;
                case MessageType.RECEIVER:
                    this.handleReceiverIdentification(ws);
                    break;
                case MessageType.CREATE_OFFER:
                    this.handleOffer(message);
                    break;
                case MessageType.CREATE_ANSWER:
                    this.handleAnswer(message);
                    break;
                case MessageType.ICE_CANDIDATE:
                    this.handleIceCandidate(ws, message);
                    break;
                default:
                    console.warn("Unknown message type:", message.type);
            }
        }
        catch (error) {
            console.error("Error parsing message:", error);
        }
    }
    handleSenderIdentification(ws) {
        console.log("Sender identified");
        this.senderSocket = ws;
        this.sendMessage(ws, { type: "registered", role: "sender" });
    }
    handleReceiverIdentification(ws) {
        console.log("Receiver identified");
        this.receiverSocket = ws;
        this.sendMessage(ws, { type: "registered", role: "receiver" });
    }
    handleOffer(message) {
        if (!this.receiverSocket) {
            console.warn("No receiver connected to send offer");
            return;
        }
        this.sendMessage(this.receiverSocket, {
            type: MessageType.CREATE_OFFER,
            sdp: message.sdp,
        });
    }
    handleAnswer(message) {
        if (!this.senderSocket) {
            console.warn("No sender connected to send answer");
            return;
        }
        this.sendMessage(this.senderSocket, {
            type: MessageType.CREATE_ANSWER,
            sdp: message.sdp,
        });
    }
    handleIceCandidate(ws, message) {
        const targetSocket = ws === this.senderSocket
            ? this.receiverSocket
            : this.senderSocket;
        if (!targetSocket) {
            console.warn("No peer connected to send ICE candidate");
            return;
        }
        this.sendMessage(targetSocket, {
            type: MessageType.ICE_CANDIDATE,
            candidate: message.candidate,
        });
    }
    handleDisconnection(ws) {
        var _a, _b;
        if (ws === this.senderSocket) {
            console.log("Sender disconnected");
            this.senderSocket = null;
            (_a = this.receiverSocket) === null || _a === void 0 ? void 0 : _a.send(JSON.stringify({ type: "peer-disconnected" }));
        }
        else if (ws === this.receiverSocket) {
            console.log("Receiver disconnected");
            this.receiverSocket = null;
            (_b = this.senderSocket) === null || _b === void 0 ? void 0 : _b.send(JSON.stringify({ type: "peer-disconnected" }));
        }
    }
    sendMessage(ws, message) {
        if (ws.readyState === ws_1.WebSocket.OPEN) {
            ws.send(JSON.stringify(message));
        }
        else {
            console.warn("Cannot send message: WebSocket is not open");
        }
    }
}
// Start the server
const server = new SignalingServer(8080);
console.log("Signaling server running on port 8080");
