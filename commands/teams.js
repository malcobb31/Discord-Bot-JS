const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("teams")
    .setDescription("Get all members with a specific team")
    .addRoleOption(option =>
      option.setName("team")
        .setDescription("The role to check")
        .setRequired(true)
    ),
  async run({ interaction }) {
    const team = interaction.options.getRole("team");

    const membersWithRole = team.members.map(m => `• ${m.user.tag}`);

    const embed = new EmbedBuilder()
      .setTitle(`👥 Members with ${team.name}`)
      .setColor(team.color || 0x2f3136)
      .setDescription(
        membersWithRole.length > 0
          ? membersWithRole.join("\n")
          : "❌ No members have this team."
      )
      .setFooter({ text: `Total: ${membersWithRole.length}` })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
