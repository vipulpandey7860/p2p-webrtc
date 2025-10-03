import { useEffect, useState, useRef } from "react";

export const Receiver = () => {
  const [socket, setSocket] = useState<WebSocket | null>(null);
  const [pc, setPC] = useState<RTCPeerConnection | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const socket = new WebSocket("ws://localhost:8080");
    setSocket(socket);

    socket.onopen = () => {
      console.log("Receiver connected to signaling server");
      socket.send(
        JSON.stringify({
          type: "receiver",
        })
      );
    };

    socket.onerror = (error) => {
      console.error("WebSocket error:", error);
    };

  }, []);

  useEffect(() => {
    if (!socket) return;

    // Create peer connection
    const newPC = new RTCPeerConnection();
    setPC(newPC);

    // Get local media and add to peer connection
    const setupLocalMedia = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true
        });

        // Display local video
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }

        // Add tracks to peer connection
        stream.getTracks().forEach((track) => {
          newPC.addTrack(track, stream);
        });
      } catch (error) {
        console.error("Error accessing media devices:", error);
        alert("Could not access camera/microphone");
      }
    };

    setupLocalMedia();

    // Handle incoming tracks
    newPC.ontrack = (event) => {
      console.log("Received remote track:", event.track.kind);

      if (remoteVideoRef.current) {
        // Set the stream to the video element
        if (!remoteVideoRef.current.srcObject) {
          remoteVideoRef.current.srcObject = new MediaStream();
        }
        const stream = remoteVideoRef.current.srcObject as MediaStream;
        stream.addTrack(event.track);
      }
    };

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

    // Handle connection state changes
    newPC.onconnectionstatechange = () => {
      console.log("Connection state:", newPC.connectionState);
    };

    // Handle incoming messages
    socket.onmessage = async (event) => {
      const message = JSON.parse(event.data);

      try {
        if (message.type === "create-offer") {
          console.log("Received offer");
          await newPC.setRemoteDescription(new RTCSessionDescription(message.sdp));
          
          const answer = await newPC.createAnswer();
          await newPC.setLocalDescription(answer);
          
          socket.send(
            JSON.stringify({
              type: "create-answer",
              sdp: newPC.localDescription,
            })
          );
          console.log("Sent answer");
        } else if (message.type === "ice-candidate") {
          console.log("Received ICE candidate");
          await newPC.addIceCandidate(new RTCIceCandidate(message.candidate));
        } else if (message.type === "peer-disconnected") {
          console.log("Peer disconnected");
          if (remoteVideoRef.current) {
            remoteVideoRef.current.srcObject = null;
          }
        }
      } catch (error) {
        console.error("Error handling message:", error);
      }
    };

    return () => {
      newPC.close();
    };
  }, [socket]);

  return (
    <div style={{ padding: "20px" }}>
      <h2>Receiver</h2>
      <div style={{ display: "flex", gap: "20px" }}>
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
      <div style={{ marginTop: "10px" }}>
        <p>Status: {socket ? "Connected" : "Disconnected"}</p>
        <p>Peer Connection: {pc?.connectionState || "Not initialized"}</p>
      </div>
    </div>
  );
};