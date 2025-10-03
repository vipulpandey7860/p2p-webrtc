import { WebSocketServer, WebSocket } from "ws";

// Types for better type safety
interface BaseMessage {
  type: string;
}

interface IdentifyMessage extends BaseMessage {
  type: "sender" | "receiver";
}

interface OfferMessage extends BaseMessage {
  type: "create-offer";
  sdp: RTCSessionDescriptionInit;
}

interface AnswerMessage extends BaseMessage {
  type: "create-answer";
  sdp: RTCSessionDescriptionInit;
}

interface IceCandidateMessage extends BaseMessage {
  type: "ice-candidate";
  candidate: RTCIceCandidateInit;
}

type Message = IdentifyMessage | OfferMessage | AnswerMessage | IceCandidateMessage;

// Enum for message types
enum MessageType {
  SENDER = "sender",
  RECEIVER = "receiver",
  CREATE_OFFER = "create-offer",
  CREATE_ANSWER = "create-answer",
  ICE_CANDIDATE = "ice-candidate",
}

// Connection manager class
class SignalingServer {
  private wss: WebSocketServer;
  private senderSocket: WebSocket | null = null;
  private receiverSocket: WebSocket | null = null;

  constructor(port: number) {
    this.wss = new WebSocketServer({ port });
    this.initialize();
  }

  private initialize(): void {
    this.wss.on("connection", (ws: WebSocket) => {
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

  private handleMessage(ws: WebSocket, data: any): void {
    try {
      const message: Message = JSON.parse(data.toString());
      
      switch (message.type) {
        case MessageType.SENDER:
          this.handleSenderIdentification(ws);
          break;
        
        case MessageType.RECEIVER:
          this.handleReceiverIdentification(ws);
          break;
        
        case MessageType.CREATE_OFFER:
          this.handleOffer(message as OfferMessage);
          break;
        
        case MessageType.CREATE_ANSWER:
          this.handleAnswer(message as AnswerMessage);
          break;
        
        case MessageType.ICE_CANDIDATE:
          this.handleIceCandidate(ws, message as IceCandidateMessage);
          break;
        
        default:
          console.warn("Unknown message type:", message.type);
      }
    } catch (error) {
      console.error("Error parsing message:", error);
    }
  }

  private handleSenderIdentification(ws: WebSocket): void {
    console.log("Sender identified");
    this.senderSocket = ws;
    this.sendMessage(ws, { type: "registered", role: "sender" });
  }

  private handleReceiverIdentification(ws: WebSocket): void {
    console.log("Receiver identified");
    this.receiverSocket = ws;
    this.sendMessage(ws, { type: "registered", role: "receiver" });
  }

  private handleOffer(message: OfferMessage): void {
    if (!this.receiverSocket) {
      console.warn("No receiver connected to send offer");
      return;
    }
    
    this.sendMessage(this.receiverSocket, {
      type: MessageType.CREATE_OFFER,
      sdp: message.sdp,
    });
  }

  private handleAnswer(message: AnswerMessage): void {
    if (!this.senderSocket) {
      console.warn("No sender connected to send answer");
      return;
    }
    
    this.sendMessage(this.senderSocket, {
      type: MessageType.CREATE_ANSWER,
      sdp: message.sdp,
    });
  }

  private handleIceCandidate(ws: WebSocket, message: IceCandidateMessage): void {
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

  private handleDisconnection(ws: WebSocket): void {
    if (ws === this.senderSocket) {
      console.log("Sender disconnected");
      this.senderSocket = null;
      this.receiverSocket?.send(JSON.stringify({ type: "peer-disconnected" }));
    } else if (ws === this.receiverSocket) {
      console.log("Receiver disconnected");
      this.receiverSocket = null;
      this.senderSocket?.send(JSON.stringify({ type: "peer-disconnected" }));
    }
  }

  private sendMessage(ws: WebSocket, message: object): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    } else {
      console.warn("Cannot send message: WebSocket is not open");
    }
  }
}

// Start the server
const server = new SignalingServer(8080);
console.log("Signaling server running on port 8080");