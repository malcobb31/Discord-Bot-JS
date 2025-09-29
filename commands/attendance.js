const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, InteractionType } = require("discord.js");
const fs = require("fs");
const path = require("path");

const dataFile = path.join(__dirname, "../data/tasks.json");

function loadData() {
  if (!fs.existsSync(dataFile)) return {};
  return JSON.parse(fs.readFileSync(dataFile, "utf8"));
}

function saveData(data) {
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
}

function formatMonthAttendance(userId, data, month, year) {
  const daysInMonth = new Date(year, month, 0).getDate();
  const firstDay = new Date(year, month - 1, 1).getDay(); // 0 = Sun
  const grid = [];
  let week = [];
  let countPresent = 0, countAbsent = 0, countLate = 0;

  // Fill empty days before the 1st of month (use an empty cell placeholder)
  for (let i = 0; i < firstDay; i++) week.push("⬜   ");

  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const userData = data[dateStr]?.[userId];

    // Determine emoji and increment counters
    let emoji = "⬜";
    if (userData) {
      if (userData.status === "present") {
        emoji = "🟩";
        countPresent++;
      } else if (userData.status === "late") {
        emoji = "🟨";
        countLate++;
      } else { // treat any other value as absent
        emoji = "🟥";
        countAbsent++;
      }
    } else {
      emoji = "🟥";
      countAbsent++;
    }

    // Show day number (2-char padded) after emoji
    const cell = `${emoji}${String(day).padStart(2, " ")}`;
    week.push(cell);

    // End of week or last day -> push week to grid and reset
    if (week.length === 7 || day === daysInMonth) {
      grid.push(week);
      week = [];
    }
  }

  // Build calendar string
  let description = "**Sun Mon Tue Wed Thu Fri Sat**\n";
  grid.forEach(w => {
    description += w.map(d => d.padEnd(6, " ")).join(" ") + "\n";
  });

  description += `\n✅ P: ${countPresent} | ❌ A: ${countAbsent} | 🟨 L: ${countLate}`;
  return description;
}


module.exports = {
  data: new SlashCommandBuilder()
    .setName("attendance")
    .setDescription("View monthly attendance heatmap")
    .addUserOption(opt =>
      opt.setName("user")
        .setDescription("User to check (admin only)")
        .setRequired(false)
    )
    .addStringOption(opt =>
      opt.setName("date")
        .setDescription("Date in YYYY-MM format, defaults to this month")
        .setRequired(false)
    ),

  run: async ({ interaction }) => {
    const data = loadData();
    const member = interaction.options.getUser("user") || interaction.user;
    const dateInput = interaction.options.getString("date");

    // Admin role check using specific role
    const isAdmin = interaction.member.roles.cache.has("1417214039867527199");
    if (member.id !== interaction.user.id && !isAdmin) {
      return interaction.reply({ content: "❌ Only admins can view other users' attendance.", ephemeral: true });
    }

    const today = new Date();
    let year, month;
    if (dateInput) {
      [year, month] = dateInput.split("-").map(Number);
      if (!year || !month) return interaction.reply({ content: "❌ Invalid date format, use YYYY-MM", ephemeral: true });
    } else {
      year = today.getFullYear();
      month = today.getMonth() + 1;
    }

    const embed = new EmbedBuilder()
      .setTitle(`📊 Attendance for ${member.tag} - ${year}-${String(month).padStart(2, "0")}`)
      .setColor("Green")
      .setDescription(formatMonthAttendance(member.id, data, month, year));

    const row = new ActionRowBuilder();
    if (isAdmin) {
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`edit_attendance_${member.id}_${year}_${month}`)
          .setLabel("✏️ Edit Attendance")
          .setStyle(ButtonStyle.Primary)
      );
    }

    const reply = await interaction.reply({ embeds: [embed], components: row.components.length ? [row] : [], fetchReply: true });

    if (row.components.length) {
      const collector = reply.createMessageComponentCollector({ time: 120_000 });

      collector.on("collect", async (btnInt) => {
        if (!btnInt.member.roles.cache.has("1417214039867527199")) {
          return btnInt.reply({ content: "❌ Only admins can edit attendance.", ephemeral: true });
        }

        const modal = new ModalBuilder()
          .setCustomId(`modal_edit_attendance_${member.id}_${year}_${month}`)
          .setTitle("Edit Attendance");

        const dayInput = new TextInputBuilder()
          .setCustomId("day")
          .setLabel("Day (1-31)")
          .setStyle(TextInputStyle.Short)
          .setRequired(true);

        const statusInput = new TextInputBuilder()
          .setCustomId("status")
          .setLabel("Status (P = Present, A = Absent, L = Late)")
          .setStyle(TextInputStyle.Short)
          .setRequired(true);

        modal.addComponents(
          new ActionRowBuilder().addComponents(dayInput),
          new ActionRowBuilder().addComponents(statusInput)
        );

        await btnInt.showModal(modal);
      });

      // Modal submit handling
      const { InteractionType, EmbedBuilder } = require("discord.js");

      const modalHandler = async (modalInt) => {
        if (modalInt.type !== InteractionType.ModalSubmit) return;
        if (!modalInt.customId.startsWith("modal_edit_attendance")) return;
      
        const [_, __, ___, userId, year, month] = modalInt.customId.split("_");
        const day = parseInt(modalInt.fields.getTextInputValue("day"));
        let status = modalInt.fields.getTextInputValue("status").toUpperCase();
      
        // Map short letter to full word
        const statusMap = { P: "present", A: "absent", L: "late" };
        if (!statusMap[status]) {
          return modalInt.reply({
            content: "❌ Invalid status. Use P, A, or L.",
            ephemeral: true,
          });
        }
        status = statusMap[status];
      
        // Save data
        const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(
          day
        ).padStart(2, "0")}`;
        data[dateStr] = data[dateStr] || {};
        data[dateStr][userId] = { ...data[dateStr][userId], status };
        saveData(data);
      
        // Refresh attendance embed
        const refreshedEmbed = new EmbedBuilder()
          .setTitle(
            `📊 Attendance for ${
              modalInt.guild.members.cache.get(userId).user.tag
            } - ${year}-${String(month).padStart(2, "0")}`
          )
          .setColor("Green")
          .setDescription(
            formatMonthAttendance(userId, data, parseInt(month), parseInt(year))
          );
      
        try {
          await modalInt.message.edit({ embeds: [refreshedEmbed] });
        } catch (err) {
          console.error("❌ Failed to update attendance embed:", err);
        }
      
        // Ephemeral confirmation
        await modalInt.reply({
          content: `✅ Updated attendance for day ${day} to "${status}"`,
          ephemeral: true,
        });
      };
      


      interaction.client.on("interactionCreate", modalHandler);
    }
  }
};
