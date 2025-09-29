const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const fs = require("fs");
const path = require("path");

const dataFile = path.join(__dirname, "../data/tasks.json");

function loadData() {
  if (!fs.existsSync(dataFile)) return {};
  return JSON.parse(fs.readFileSync(dataFile, "utf8"));
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("mytask")
    .setDescription("View your tasks")
    .addUserOption(opt =>
      opt.setName("user")
        .setDescription("User to check (admin only)")
        .setRequired(false)
    ),

  run: async ({ interaction }) => {
    const targetUser = interaction.options.getUser("user") || interaction.user;
    const data = loadData();

    // Filter dates where targetUser has tasks
    const allDates = Object.keys(data).filter(date => data[date][targetUser.id]);
    if (allDates.length === 0) {
      return interaction.reply({ content: "❌ No tasks found.", ephemeral: true });
    }

    // ✅ sort latest → oldest
    allDates.sort((a, b) => new Date(b) - new Date(a));

    let page = 0;
    const totalPages = allDates.length;

    function getEmbed(userId, page, dates) {
      if (page < 0 || page >= dates.length) {
        return { title: "⚠️ Error", description: "Invalid page index." };
      }

      const date = dates[page];
      const dayData = data[date][userId] || {};
      const tasks = dayData.tasks || [];
      const punchIn = dayData.punchIn || dayData.punchInTime || "N/A"; // ✅ handle both keys

      return {
        title: `⏰ Tasks for the Date: ${date}`,
        description:
          `Punch-in: ${punchIn}\n\n` +
          (tasks.length
            ? tasks.map((t) => `💻 TASK: ${t.title} TIME: ${t.time}`).join("\n")
            : "No tasks found."),
        footer: { text: `Page ${page + 1} of ${dates.length}` },
      };
    }

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("prev").setLabel("⬅️ Prev").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId("next").setLabel("➡️ Next").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId("full").setLabel("📄 Full Details").setStyle(ButtonStyle.Primary)
    );

    // ✅ pass correct args
    const msg = await interaction.reply({ 
      embeds: [getEmbed(targetUser.id, page, allDates)], 
      components: [row], 
      fetchReply: true 
    });

    const collector = msg.createMessageComponentCollector({ time: 120_000 });

    collector.on("collect", async i => {
      const isAdmin = interaction.member.permissions.has("Administrator");
      if (i.user.id !== interaction.user.id && !isAdmin) {
        return i.reply({ content: "❌ Not for you.", ephemeral: true });
      }

      if (i.customId === "prev") page = page > 0 ? page - 1 : 0;
      if (i.customId === "next") page = page < totalPages - 1 ? page + 1 : totalPages - 1;
      if (i.customId === "full") {
        const allTasks = allDates.map(d => {
          const ud = data[d][targetUser.id];
          return `📅 ${d} | Punch-in: ${ud.punchIn || ud.punchInTime || "N/A"}\n` +
                 (ud.tasks ? ud.tasks.map((t, idx) => `${idx + 1}. ${t.title} (${t.time})`).join("\n") : "No tasks");
        }).join("\n\n");
        return i.reply({ content: allTasks, ephemeral: true });
      }

      await i.update({ 
        embeds: [getEmbed(targetUser.id, page, allDates)], 
        components: [row] 
      });
    });
  }
};
