import { useEffect, useState, useRef } from "react";

export default function Sender() {
  const [socket, setSocket] = useState<WebSocket | null>(null);
  const [pc, setPC] = useState<RTCPeerConnection | null>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const socket = new WebSocket("ws://localhost:8080");
    setSocket(socket);
    
    socket.onopen = () => {
      socket.send(
        JSON.stringify({
          type: "sender",
        })
      );
    };
   
  }, []);

  useEffect(() => {
    if (!socket) return;

    socket.onmessage = async (event) => {
      const message = JSON.parse(event.data);

      if (message.type === "create-answer") {
        await pc?.setRemoteDescription(message.sdp);
      } else if (message.type === "ice-candidate") {
        await pc?.addIceCandidate(message.candidate);
      }
    };
  }, [socket, pc]);

  async function handleClick() {
    if (!socket) {
      alert("Socket not found");
      return;
    }

    // Create peer connection
    const newPC = new RTCPeerConnection();
    setPC(newPC);

    // Handle ICE candidates
    newPC.onicecandidate = (event) => {
      if (event.candidate) {
        socket.send(
          JSON.stringify({
            type: "ice-candidate",
            candidate: event.candidate,
          })
        );
      }
    };

    // Handle incoming tracks
    newPC.ontrack = (event) => {
      console.log("Received remote track:", event.track.kind);

      if (remoteVideoRef.current) {
        if (!remoteVideoRef.current.srcObject) {
          remoteVideoRef.current.srcObject = new MediaStream();
        }
        const stream = remoteVideoRef.current.srcObject as MediaStream;
        stream.addTrack(event.track);
      }
    };

    // Handle negotiation
    newPC.onnegotiationneeded = async () => {
      try {
        const offer = await newPC.createOffer();
        await newPC.setLocalDescription(offer);
        socket.send(
          JSON.stringify({
            type: "create-offer",
            sdp: newPC.localDescription,
          })
        );
      } catch (error) {
        console.error("Error during negotiation:", error);
      }
    };

    // Get camera stream
    await getCameraStreamAndSend(newPC);
  }

  const getCameraStreamAndSend = async (pc: RTCPeerConnection) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: true, 
        audio: true 
      });
      
      // Display local video using ref
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }

      // Add tracks to peer connection
      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });
    } catch (error) {
      console.error("Error accessing media devices:", error);
      alert("Could not access camera/microphone");
    }
  };

  return (
    <div style={{ padding: "20px" }}>
      <h2>Sender</h2>
      <button onClick={handleClick}>Connect</button>
      <div style={{ display: "flex", gap: "20px", marginTop: "20px" }}>
        <div>
          <h3>Local Video</h3>
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            style={{
              width: "400px",
              border: "2px solid blue",
              backgroundColor: "#000"
            }}
          />
        </div>
        <div>
          <h3>Remote Video</h3>
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            style={{
              width: "400px",
              border: "2px solid green",
              backgroundColor: "#000"
            }}
          />
        </div>
      </div>
    </div>
  );
}