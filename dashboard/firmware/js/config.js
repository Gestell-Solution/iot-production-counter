/**
 * Pre-upload deployment configuration.
 *
 * Connected to the permanent Tailscale Funnel URL proxying your local Docker Mosquitto:
 *   wss://spc-mosquitto.tail196284.ts.net -> http://spc-mosquitto:9001
 *
 * Never place real usernames or passwords in this file.
 */
export const DEPLOY_CONFIG = {
  brokerUrl: 'wss://spc-mosquitto.tail196284.ts.net',
  baseTopic: 'factory/line-a',
  allowDemoMode: true
};
