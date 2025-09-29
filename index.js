require("dotenv").config();
const { Client, IntentsBitField } = require("discord.js");
const path = require("path");
const { CommandHandler } = require("djs-commander");
const TaskManager = require("./services/TaskManager");
const Logger = require("./services/Logger");

const client = new Client({
  intents: [
    IntentsBitField.Flags.Guilds,
    IntentsBitField.Flags.GuildMessages,
    IntentsBitField.Flags.MessageContent,
  ],
});

// Load slash commands
new CommandHandler({
  client,
  commandsPath: path.join(__dirname, "commands"),
});

const logger = new Logger(client, process.env.LOG_CHANNEL_ID);

// Initialize task manager (OOP)

const taskManager = new TaskManager(
  client,
  process.env.TASK_CHANNEL_ID,
  process.env.LOG_CHANNEL_ID,
  process.env.TASK_SHEET_CHANNEL_ID // <<— make sure this is in .env
);

client.once("ready", () => {
  logger.log(`✅ Logged in as ${client.user.tag}`);
  taskManager.start();
});
client.login(process.env.TOKEN);
