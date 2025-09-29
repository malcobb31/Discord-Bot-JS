const { SlashCommandBuilder } = require("discord.js");
const fs = require("fs");
const path = require("path");
const TimeHelper = require("../services/TimeHelper");

const dataFile = path.join(__dirname, "../data/tasks.json");

function loadData() {
  if (!fs.existsSync(dataFile)) return {};
  const raw = fs.readFileSync(dataFile, "utf8").trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch (err) {
    console.error("❌ Failed to parse tasks.json, resetting file:", err.message);
    return {};
  }
}

function saveData(data) {
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("punch_in")
    .setDescription(`Manually punch in for today (${TimeHelper.getWindowString()})`),

  run: async ({ interaction }) => {
    const today = new Date().toISOString().split("T")[0];
    const userId = interaction.user.id;

    const data = loadData();
    data[today] = data[today] || {};

    // Check if already punched in today
    if (data[today][userId]?.status) {
      return interaction.reply({
        content: "❌ You have already punched in today!",
        ephemeral: true,
      });
    }

    // Determine status
    const isLate = !TimeHelper.isInTimeframe();
    const status = isLate ? "late" : "present";

    // Punch in
    data[today][userId] = {
      status: status, // present / late
      punchInTime: new Date().toLocaleTimeString("en-IN", { hour12: false }),
      tasks: [],
    };

    saveData(data);

    const statusMsg = isLate
      ? "⚠️ You are marked as late!"
      : "✅ You have punched in on time!";
    await interaction.reply({
      content: `${statusMsg} ${interaction.user.username}, punch-in recorded at ${data[today][userId].punchInTime}`,
      ephemeral: true,
    });
  },
};
