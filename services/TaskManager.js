const fs = require("fs");
const path = require("path");
const TimeHelper = require("./TimeHelper");

class TaskManager {
  constructor(client, taskChannelId, logChannelId, taskSheetChannelId) {
    this.client = client;
    this.taskChannelId = taskChannelId;
    this.logChannelId = logChannelId;
    this.taskSheetChannelId = taskSheetChannelId; // new
    this.dataFile = path.join(__dirname, "../data/tasks.json");
  }

  start() {
    this.client.on("messageCreate", (message) => this.handleMessage(message));
  }

  async handleMessage(message) {
    try {
      if (message.author.bot) return;
      if (message.channel.id !== this.taskChannelId) return;

      if (!TimeHelper.isInTimeframe()) {
        await this.log(`⏰ Ignored task from ${message.author.tag}, outside timeframe.`);
        return;
      }

      const tasks = this.parseTasks(message.content);
      if (!tasks.length) return;

      const data = this.loadData();
      const today = new Date().toISOString().split("T")[0];

      // Overwrite any previous task for the day
      data[today] = data[today] || {};
      data[today][message.author.id] = {
        status: "present", // Changed from P
        punchInTime: new Date().toLocaleTimeString("en-IN", { hour12: false }),
        tasks
      };

      this.saveData(data);
      await message.react("✅");
      await this.log(`✅ Saved task for **${message.author.tag}**`);

      // Send to task_sheet channel
      if (this.taskSheetChannelId) {
        const taskSheetChannel = await this.client.channels.fetch(this.taskSheetChannelId).catch(() => null);
        if (taskSheetChannel) {
          const embed = {
            title: `📌 Task Submitted`,
            color: 0x00AE86,
            fields: [
              { name: "User", value: `${message.author.tag}`, inline: true },
              { name: "Date", value: `${new Date().toLocaleDateString("en-GB")}`, inline: true },
              { name: "Punch-in", value: `${data[today][message.author.id].punchInTime || "N/A"}`, inline: true },
              { name: "Task", value: message.content || "No task content" }
            ],
            timestamp: new Date(),
            footer: { text: "Task Tracker" }
          };
          await taskSheetChannel.send({ embeds: [embed] });
        }
      }

      await this.log(`✅ Saved ${tasks.length} task(s) for **${message.author.tag}** at ${data[today][message.author.id].punchInTime}`);
    } catch (err) {
      console.error(err);
      await this.log(`❌ Error: ${err.message}`);
    }
  }

  parseTasks(content) {
    const lines = content
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l && !/^task[:：]?$/i.test(l));

    return lines.map((line) => {
      const match = line.match(/^-?\s*(.+?)\s+(\d+(?:-\d+)?\s*(?:hr|hrs|hour|hours|min|mins))/i);
      if (match) {
        return { title: match[1].replace(/^\d+\.\s*/, "").trim(), time: match[2].trim() };
      }
      return { title: line.replace(/^-?\s*/, "").replace(/^\d+\.\s*/, "").trim(), time: "unspecified" };
    });
  }

  loadData() {
    if (!fs.existsSync(this.dataFile)) return {};
    const raw = fs.readFileSync(this.dataFile, "utf8").trim();
    if (!raw) return {};
    try {
      return JSON.parse(raw);
    } catch (err) {
      console.error("❌ Failed to parse tasks.json, resetting file:", err.message);
      return {};
    }
  }

  saveData(data) {
    fs.writeFileSync(this.dataFile, JSON.stringify(data, null, 2));
  }

  async log(message) {
    if (!this.logChannelId) return;
    const channel = await this.client.channels.fetch(this.logChannelId).catch(() => null);
    if (channel) channel.send(message);
    else console.log("Failed to send log to channel:", message);
  }
}

module.exports = TaskManager;
