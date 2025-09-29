// services/Logger.js
class Logger {
    constructor(client, logChannelId) {
      this.client = client;
      this.logChannelId = logChannelId;
    }
  
    async log(message) {
      console.log(message);
  
      try {
        const channel = await this.client.channels.fetch(this.logChannelId);
        if (channel) {
          channel.send(`📢 ${message}`);
        }
      } catch (err) {
        console.error("Failed to send log to channel:", err.message);
      }
    }
  }
  
  module.exports = Logger;
  