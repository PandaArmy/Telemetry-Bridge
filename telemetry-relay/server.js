// Simple centralized telemetry relay server
// Usage: node server.js

const WebSocket = require('ws');
const wss = new WebSocket.Server({ port: 32123 });

// Map of userId to WebSocket (SimConnectBridge clients)
const simClients = new Map();
// Set of frontend clients (web apps)
const frontendClients = new Set();

wss.on('connection', (ws, req) => {
  // Identify client type (SimConnectBridge or frontend)
  let isSimClient = false;
  let userId = null;

  ws.on('message', (msg) => {
    try {
      const data = JSON.parse(msg);
      // SimConnectBridge must send an initial handshake: { type: 'simconnect', userId: '...' }
      if (data.type === 'simconnect' && data.userId) {
        isSimClient = true;
        userId = data.userId;
        simClients.set(userId, ws);
        ws.send(JSON.stringify({ type: 'ack', userId }));
        return;
      }
      // Telemetry data from SimConnectBridge: { type: 'telemetry', ... }
      if (isSimClient && data.type === 'telemetry' && userId) {
        // Broadcast to all frontend clients for this user
        frontendClients.forEach(fws => {
          if (fws.userId === userId && fws.readyState === WebSocket.OPEN) {
            fws.send(msg);
          }
        });
        return;
      }
      // Frontend handshake: { type: 'frontend', userId: '...' }
      if (data.type === 'frontend' && data.userId) {
        ws.userId = data.userId;
        frontendClients.add(ws);
        ws.send(JSON.stringify({ type: 'ack', userId: data.userId }));
        return;
      }
    } catch (e) {
      // Ignore parse errors
    }
  });

  ws.on('close', () => {
    if (isSimClient && userId) simClients.delete(userId);
    if (!isSimClient) frontendClients.delete(ws);
  });
});

console.log('Centralized Telemetry Relay running on ws://0.0.0.0:32123');
