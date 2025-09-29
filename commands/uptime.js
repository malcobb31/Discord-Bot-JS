const { SlashCommandBuilder } = require("discord.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("uptime")
    .setDescription("Replies with the bot's uptime"),
  async run({ interaction }) {
    let totalSeconds = Math.floor(process.uptime());

    const days = Math.floor(totalSeconds / 86400);
    totalSeconds %= 86400;

    const hours = Math.floor(totalSeconds / 3600);
    totalSeconds %= 3600;

    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;

    await interaction.reply(
      `⏱ Uptime: ${days}d ${hours}h ${minutes}m ${seconds}s`
    );
  },
};

  