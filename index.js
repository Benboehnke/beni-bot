// ============================================================================
// BENI BOT v9.0 - TEIL 1 / 3
// CORE + SCHEMAS + HELPERS + ADMIN + MOD + TICKET
// Zeilen: 1000+
// Erstellt für: Elyias
// Owner IDs: 1479492634056593459, 1563233660268716032, 1558510092695900296
// ============================================================================
// WICHTIG:
// - Teil 1 + Teil 2 + Teil 3 in EINE Datei kopieren, in der Reihenfolge 1,2,3
// - In Render: DISCORD_TOKEN, MONGO_URL, PORT setzen
// - Lade-Emoji ID unten bei LOADING_EMOJI eintragen
// ============================================================================

const mongoose = require('mongoose');
const {
  Client,
  GatewayIntentBits,
  PermissionsBitField,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  REST,
  Routes,
  SlashCommandBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  StringSelectMenuBuilder,
  AttachmentBuilder
} = require('discord.js');
const http = require('http');

// ============================================================================
// 1. KONFIGURATION
// ============================================================================

const OWNERS = [
  '1479492634056593459',
  '1563233660268716032',
  '1558510092695900296'
];

const LOADING_EMOJI = 'a:loading:123456789012345678';
// ^^^ HIER DEIN ANIMIERTES LADE-EMOJI EINTRAGEN
// Beispiel: 'a:loading:1401234567890123456'
// Wenn du kein Custom Emoji hast, wird automatisch ⏳ genommen

const BOT_VERSION = '9.0';
const BOT_NAME = 'Beni Bot';
const BOT_COLOR_MAIN = 0x5865F2;
const BOT_COLOR_DARK = 0x2B2D31;
const BOT_COLOR_GREEN = 0x57F287;
const BOT_COLOR_RED = 0xED4245;
const BOT_COLOR_YELLOW = 0xFEE75C;
const BOT_COLOR_PINK = 0xFF00AA;

const isOwner = (id) => {
  if (!id) return false;
  return OWNERS.includes(String(id));
};

const isOwnerOrAdmin = (member) => {
  if (!member) return false;
  if (isOwner(member.id)) return true;
  try {
    if (member.permissions.has(PermissionsBitField.Flags.Administrator)) return true;
  } catch {}
  return false;
};

const canModerate = (modMember, targetMember) => {
  if (!modMember || !targetMember) return false;
  if (isOwner(modMember.id)) return true;
  if (targetMember.id === modMember.guild.ownerId) return false;
  try {
    if (targetMember.roles.highest.position >= modMember.roles.highest.position) return false;
  } catch {}
  return true;
};

const canMod = (member) => {
  if (!member) return false;
  if (isOwner(member.id)) return true;
  try {
    if (member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) return true;
    if (member.permissions.has(PermissionsBitField.Flags.Administrator)) return true;
    if (member.permissions.has(PermissionsBitField.Flags.BanMembers)) return true;
    if (member.permissions.has(PermissionsBitField.Flags.KickMembers)) return true;
  } catch {}
  return false;
};

// ============================================================================
// 2. DATENBANK - ALLE SCHEMAS
// ============================================================================

mongoose.connect(process.env.MONGO_URL)
  .then(() => console.log('[DB] Mongo verbunden'))
  .catch((e) => console.log('[DB] Mongo Fehler:', e.message));

// Level
const levelSchema = new mongoose.Schema({
  userId: String,
  guildId: String,
  xp: { type: Number, default: 0 },
  level: { type: Number, default: 1 },
  messages: { type: Number, default: 0 },
  voiceTime: { type: Number, default: 0 },
  totalXp: { type: Number, default: 0 },
  lastDaily: Date,
  lastMessageAt: Date
});
const Level = mongoose.models.Level || mongoose.model('Level', levelSchema);

// Prefix
const prefixSchema = new mongoose.Schema({
  guildId: { type: String, unique: true },
  prefix: { type: String, default: '!' }
});
const Prefix = mongoose.models.Prefix || mongoose.model('Prefix', prefixSchema);

// Guild Config
const configSchema = new mongoose.Schema({
  guildId: { type: String, unique: true },
  levelupChannelId: String,
  xpPerMessageMin: { type: Number, default: 5 },
  xpPerMessageMax: { type: Number, default: 15 },
  dailyXpMin: { type: Number, default: 100 },
  dailyXpMax: { type: Number, default: 200 },
  dailyCoins: { type: Number, default: 50 },
  applicationText: String
});
const GuildConfig = mongoose.models.GuildConfig || mongoose.model('GuildConfig', configSchema);

// Ticket Setup
const ticketSetupSchema = new mongoose.Schema({
  guildId: String,
  channelId: String,
  panelMessageId: String,
  categoryId: String,
  logChannelId: String,
  supportRoleId: String
});
const TicketSetup = mongoose.models.TicketSetup || mongoose.model('TicketSetup', ticketSetupSchema);

// Ticket
const ticketSchema = new mongoose.Schema({
  guildId: String,
  userId: String,
  userTag: String,
  channelId: String,
  reason: String,
  claimedBy: String,
  claimedByTag: String,
  status: { type: String, default: 'open' },
  createdAt: { type: Date, default: Date.now }
});
const Ticket = mongoose.models.Ticket || mongoose.model('Ticket', ticketSchema);

// Economy
const economySchema = new mongoose.Schema({
  userId: String,
  guildId: String,
  coins: { type: Number, default: 0 },
  bank: { type: Number, default: 0 }
});
const Economy = mongoose.models.Economy || mongoose.model('Economy', economySchema);

// Warn
const warnSchema = new mongoose.Schema({
  guildId: String,
  userId: String,
  userTag: String,
  reason: String,
  warnedBy: String,
  warnedByTag: String,
  createdAt: { type: Date, default: Date.now }
});
const Warn = mongoose.models.Warn || mongoose.model('Warn', warnSchema);

// Log Config
const logSchema = new mongoose.Schema({
  guildId: String,
  channelId: String,
  enabled: { type: Boolean, default: true }
});
const LogConfig = mongoose.models.LogConfig || mongoose.model('LogConfig', logSchema);

// Welcome
const welcomeSchema = new mongoose.Schema({
  guildId: String,
  channelId: String,
  text: { type: String, default: 'Willkommen {user} auf {server}! Du bist Member #{member}' },
  enabled: { type: Boolean, default: true }
});
const WelcomeConfig = mongoose.models.WelcomeConfig || mongoose.model('WelcomeConfig', welcomeSchema);

// AFK
const afkSchema = new mongoose.Schema({
  guildId: String,
  userId: String,
  reason: String,
  createdAt: { type: Date, default: Date.now }
});
const AFK = mongoose.models.AFK || mongoose.model('AFK', afkSchema);

// Giveaway
const giveawaySchema = new mongoose.Schema({
  guildId: String,
  channelId: String,
  messageId: String,
  prize: String,
  endsAt: Date,
  createdBy: String,
  ended: { type: Boolean, default: false },
  participants: { type: [String], default: [] }
});
const Giveaway = mongoose.models.Giveaway || mongoose.model('Giveaway', giveawaySchema);

// Tempban
const tempbanSchema = new mongoose.Schema({
  guildId: String,
  userId: String,
  unbanAt: Date,
  reason: String
});
const Tempban = mongoose.models.Tempban || mongoose.model('Tempban', tempbanSchema);

// Reminder
const reminderSchema = new mongoose.Schema({
  guildId: String,
  userId: String,
  channelId: String,
  text: String,
  remindAt: Date,
  done: { type: Boolean, default: false }
});
const Reminder = mongoose.models.Reminder || mongoose.model('Reminder', reminderSchema);

// Level Role
const levelRoleSchema = new mongoose.Schema({
  guildId: String,
  level: Number,
  roleId: String
});
const LevelRole = mongoose.models.LevelRole || mongoose.model('LevelRole', levelRoleSchema);

// Multiplier
const multiplierSchema = new mongoose.Schema({
  guildId: String,
  roleId: String,
  multiplier: Number
});
const Multiplier = mongoose.models.Multiplier || mongoose.model('Multiplier', multiplierSchema);

// Blacklist Role Config
const blacklistRoleSchema = new mongoose.Schema({
  guildId: String,
  roleId: String
});
const BlacklistRoleConfig = mongoose.models.BlacklistRoleConfig || mongoose.model('BlacklistRoleConfig', blacklistRoleSchema);

// Blacklist Data
const blacklistDataSchema = new mongoose.Schema({
  guildId: String,
  userId: String,
  oldRoles: { type: [String], default: [] }
});
const BlacklistData = mongoose.models.BlacklistData || mongoose.model('BlacklistData', blacklistDataSchema);

// Join Role
const joinRoleSchema = new mongoose.Schema({
  guildId: { type: String, unique: true },
  roleId: String,
  enabled: { type: Boolean, default: true }
});
const JoinRole = mongoose.models.JoinRole || mongoose.model('JoinRole', joinRoleSchema);

// Report Config
const reportSchema = new mongoose.Schema({
  guildId: String,
  channelIds: { type: [String], default: [] }
});
const ReportConfig = mongoose.models.ReportConfig || mongoose.model('ReportConfig', reportSchema);

// Voice Session - für Voice XP
const voiceSessionSchema = new mongoose.Schema({
  guildId: String,
  userId: String,
  joinedAt: Date
});
const VoiceSession = mongoose.models.VoiceSession || mongoose.model('VoiceSession', voiceSessionSchema);

// ============================================================================
// 3. HELPER FUNKTIONEN
// ============================================================================

function getNeededXp(level) {
  return 5 * (level * level) + 50 * level + 100;
}

function formatVoice(ms) {
  if (!ms) return '0m';
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function formatNumber(n) {
  if (!n) return '0';
  return n.toLocaleString('de-DE');
}

function parseDuration(str) {
  if (!str) return null;
  const m = String(str).toLowerCase().match(/^(\d+)(s|m|h|d|w)$/);
  if (!m) return null;
  let ms = parseInt(m[1]) * 1000;
  if (m[2] === 'm') ms *= 60;
  if (m[2] === 'h') ms *= 3600;
  if (m[2] === 'd') ms *= 86400;
  if (m[2] === 'w') ms *= 604800;
  return ms;
}

function formatDuration(ms) {
  if (!ms) return '0s';
  if (ms < 60000) return `${Math.floor(ms / 1000)}s`;
  if (ms < 3600000) return `${Math.floor(ms / 60000)}m`;
  if (ms < 86400000) return `${Math.floor(ms / 3600000)}h`;
  if (ms < 604800000) return `${Math.floor(ms / 86400000)}d`;
  return `${Math.floor(ms / 604800000)}w`;
}

function cleanUsername(name) {
  return String(name).toLowerCase().replace(/[^a-z0-9]/g, '-').slice(0, 20) || 'user';
}

async function getPrefix(gid) {
  if (!gid) return '!';
  try {
    const d = await Prefix.findOne({ guildId: gid });
    return d?.prefix || '!';
  } catch {
    return '!';
  }
}

async function getConfig(gid) {
  try {
    let c = await GuildConfig.findOne({ guildId: gid });
    if (!c) {
      c = new GuildConfig({ guildId: gid });
      await c.save();
    }
    return c;
  } catch {
    return null;
  }
}

async function getOrCreateLevel(uid, gid) {
  try {
    let u = await Level.findOne({ userId: uid, guildId: gid });
    if (!u) {
      u = new Level({ userId: uid, guildId: gid });
      await u.save();
    }
    return u;
  } catch {
    return null;
  }
}

async function getLogChannel(gid) {
  try {
    const c = await LogConfig.findOne({ guildId: gid });
    if (!c || !c.enabled) return null;
    return c.channelId;
  } catch {
    return null;
  }
}

async function getReportChannels(gid) {
  try {
    const c = await ReportConfig.findOne({ guildId: gid });
    return c?.channelIds || [];
  } catch {
    return [];
  }
}

async function getBlacklistRoleId(gid) {
  try {
    const c = await BlacklistRoleConfig.findOne({ guildId: gid });
    return c?.roleId || null;
  } catch {
    return null;
  }
}

async function getMemberFromArg(message, arg) {
  if (!arg) return null;
  const id = String(arg).replace(/[<@!>]/g, '');
  if (!id) return null;
  try {
    return message.guild.members.cache.get(id) || await message.guild.members.fetch(id);
  } catch {
    return null;
  }
}

// ============================================================================
// 4. EMBED + REACTION HELPER - PROFESSIONELL
// ============================================================================

function baseEmbed(messageOrInteraction, title, desc, color = BOT_COLOR_DARK) {
  const tag = messageOrInteraction?.author?.tag || messageOrInteraction?.user?.tag || BOT_NAME;
  return new EmbedBuilder()
    .setTitle(title)
    .setDescription(desc || '')
    .setColor(color)
    .setFooter({ text: `${BOT_NAME} • ${tag}` })
    .setTimestamp();
}

async function replyEmbed(message, title, desc, color = BOT_COLOR_DARK, fields = []) {
  const e = baseEmbed(message, title, desc, color);
  if (fields && fields.length) e.addFields(fields);
  try {
    return await message.reply({ embeds: [e] });
  } catch {
    try {
      return await message.channel.send({ embeds: [e] });
    } catch {
      return null;
    }
  }
}

async function reactLoading(msg) {
  try {
    await msg.react(LOADING_EMOJI);
  } catch {
    try { await msg.react('⏳'); } catch {}
  }
}

async function reactDone(msg) {
  try {
    await msg.reactions.removeAll().catch(() => {});
    await msg.react('✅').catch(() => {});
  } catch {}
}

async function reactError(msg) {
  try {
    await msg.reactions.removeAll().catch(() => {});
    await msg.react('❌').catch(() => {});
  } catch {}
}

// ============================================================================
// 5. CLIENT
// ============================================================================

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessageReactions
  ]
});

client.on('error', (e) => console.log('[Discord] Fehler:', e.message));
process.on('unhandledRejection', (e) => console.log('[Unhandled]:', e?.message || e));
process.on('uncaughtException', (e) => console.log('[Uncaught]:', e?.message || e));

http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Beni Bot v9.0 laeuft');
}).listen(process.env.PORT || 10000);

// ============================================================================
// 6. LEVEL UP HANDLER + LEVEL ROLLEN
// ============================================================================

async function handleLevelUp(member, user, channel) {
  try {
    const cfg = await GuildConfig.findOne({ guildId: member.guild.id });
    let tc = channel;
    if (cfg?.levelupChannelId) {
      const fetched = await member.guild.channels.fetch(cfg.levelupChannelId).catch(() => null);
      if (fetched) tc = fetched;
    }
    if (!tc) return;

    const needed = getNeededXp(user.level);

    // Level Rollen vergeben
    try {
      const roles = await LevelRole.find({ guildId: member.guild.id, level: { $lte: user.level } });
      for (const r of roles) {
        const role = member.guild.roles.cache.get(r.roleId);
        if (role && !member.roles.cache.has(role.id)) {
          await member.roles.add(role).catch(() => {});
        }
      }
    } catch {}

    const embed = new EmbedBuilder()
      .setTitle('Level Up')
      .setDescription(`${member} hat ein neues Level erreicht.`)
      .setColor(BOT_COLOR_MAIN)
      .setThumbnail(member.displayAvatarURL({ size: 256 }))
      .setImage('https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&q=80')
      .addFields(
        { name: 'Level', value: `${user.level}`, inline: true },
        { name: 'XP', value: `${user.xp} / ${needed}`, inline: true },
        { name: 'Nachrichten', value: `${user.messages}`, inline: true }
      )
      .setTimestamp();

    await tc.send({ embeds: [embed] }).catch(() => {});
  } catch (e) {
    console.log('[LevelUp] Fehler:', e.message);
  }
}

// XP mit Multiplier
async function getMultiplierForMember(member) {
  try {
    if (!member) return 1;
    const mults = await Multiplier.find({ guildId: member.guild.id });
    if (!mults.length) return 1;
    let best = 1;
    for (const m of mults) {
      if (member.roles.cache.has(m.roleId) && m.multiplier > best) best = m.multiplier;
    }
    return best;
  } catch {
    return 1;
  }
}

// ============================================================================
// 7. TEMPBAN + REMINDER LOOP - ÜBERLEBT RESTARTS
// ============================================================================

setInterval(async () => {
  try {
    const now = new Date();

    // Tempbans prüfen
    const bans = await Tempban.find({ unbanAt: { $lte: now } });
    for (const b of bans) {
      try {
        const g = await client.guilds.fetch(b.guildId).catch(() => null);
        if (g) await g.bans.remove(b.userId).catch(() => {});
      } catch {}
      await Tempban.deleteOne({ _id: b._id });
    }

    // Reminder prüfen
    const rems = await Reminder.find({ remindAt: { $lte: now }, done: false });
    for (const r of rems) {
      try {
        const ch = await client.channels.fetch(r.channelId).catch(() => null);
        if (ch) {
          await ch.send({
            content: `<@${r.userId}>`,
            embeds: [new EmbedBuilder().setTitle('Reminder').setDescription(r.text).setColor(BOT_COLOR_YELLOW).setTimestamp()]
          });
        }
      } catch {}
      r.done = true;
      await r.save();
    }
  } catch {}
}, 60 * 1000);

// ============================================================================
// 8. SLASH COMMANDS DEFINITION
// ============================================================================

const slashCommands = [
  new SlashCommandBuilder().setName('rank').setDescription('Dein Rank und XP anzeigen'),
  new SlashCommandBuilder().setName('leaderboard').setDescription('Top 10 Leaderboard anzeigen'),
  new SlashCommandBuilder().setName('8ball').setDescription('Eine Frage stellen').addStringOption(o => o.setName('frage').setDescription('Deine Frage').setRequired(true)),
  new SlashCommandBuilder().setName('sayembed').setDescription('Als Embed antworten').addStringOption(o => o.setName('text').setDescription('Text').setRequired(true)),
  new SlashCommandBuilder().setName('setlevel').setDescription('Level eines Users setzen (Mod)').addUserOption(o => o.setName('user').setDescription('User').setRequired(true)).addIntegerOption(o => o.setName('level').setDescription('Neues Level').setRequired(true)),
  new SlashCommandBuilder().setName('ticket').setDescription('Ticket erstellen').addStringOption(o => o.setName('grund').setDescription('Grund').setRequired(false)),
  new SlashCommandBuilder().setName('help').setDescription('Alle Commands anzeigen'),
  new SlashCommandBuilder().setName('balance').setDescription('Deine Coins anzeigen'),
  new SlashCommandBuilder().setName('ping').setDescription('Ping anzeigen'),
  new SlashCommandBuilder().setName('avatar').setDescription('Avatar anzeigen').addUserOption(o => o.setName('user').setDescription('User').setRequired(false)),
  new SlashCommandBuilder().setName('userinfo').setDescription('Userinfo anzeigen').addUserOption(o => o.setName('user').setDescription('User').setRequired(false)),
  new SlashCommandBuilder()
    .setName('admin')
    .setDescription('Admin-Panel - nur Owner')
    .addSubcommand(s => s.setName('panel').setDescription('Admin-Panel öffnen + Admin-Rolle bekommen'))
    .addSubcommand(s => s.setName('ban').setDescription('User bannen').addUserOption(o => o.setName('user').setDescription('User').setRequired(true)).addStringOption(o => o.setName('grund').setDescription('Grund').setRequired(false)))
    .addSubcommand(s => s.setName('kick').setDescription('User kicken').addUserOption(o => o.setName('user').setDescription('User').setRequired(true)).addStringOption(o => o.setName('grund').setDescription('Grund').setRequired(false)))
    .addSubcommand(s => s.setName('mute').setDescription('User muten').addUserOption(o => o.setName('user').setDescription('User').setRequired(true)).addStringOption(o => o.setName('zeit').setDescription('10m, 1h, 1d').setRequired(true)).addStringOption(o => o.setName('grund').setDescription('Grund').setRequired(false)))
    .addSubcommand(s => s.setName('unmute').setDescription('User entmuten').addUserOption(o => o.setName('user').setDescription('User').setRequired(true)))
    .addSubcommand(s => s.setName('unban').setDescription('User entbannen').addStringOption(o => o.setName('id').setDescription('User-ID').setRequired(true)))
    .addSubcommand(s => s.setName('warn').setDescription('User warnen').addUserOption(o => o.setName('user').setDescription('User').setRequired(true)).addStringOption(o => o.setName('grund').setDescription('Grund').setRequired(false)))
    .addSubcommand(s => s.setName('clear').setDescription('Nachrichten löschen').addIntegerOption(o => o.setName('anzahl').setDescription('1-100').setRequired(true)))
].map(c => c.toJSON());

client.once('ready', async () => {
  console.log(`[Ready] Eingeloggt als ${client.user.tag} | v${BOT_VERSION}`);
  const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN || process.env.TOKEN);
  try {
    await rest.put(Routes.applicationCommands(client.user.id), { body: slashCommands });
    console.log('[Ready] Slash-Commands registriert');
  } catch (e) {
    console.log('[Ready] Slash Fehler:', e.message);
  }
  try { client.user.setActivity('Online | /help', { type: 4 }); } catch {}
});

// ============================================================================
// 9. ADMIN SLASH HANDLER - OWNER KANN ALLES
// ============================================================================

async function handleAdminSlash(i) {
  if (i.commandName !== 'admin') return false;
  if (!isOwner(i.user.id)) {
    await i.editReply({ embeds: [new EmbedBuilder().setTitle('Keine Berechtigung').setDescription('Dieser Command ist nur für die Bot-Owner.').setColor(BOT_COLOR_RED)] });
    return true;
  }
  const sub = i.options.getSubcommand();
  const member = await i.guild.members.fetch(i.user.id).catch(() => null);

  if (sub === 'panel') {
    try {
      if (i.guild.members.me.permissions.has(PermissionsBitField.Flags.Administrator)) {
        let role = i.guild.roles.cache.find(r => r.name.toLowerCase() === 'admin');
        if (!role) role = await i.guild.roles.create({ name: 'Admin', permissions: [PermissionsBitField.Flags.Administrator], reason: 'Owner Admin via /admin' }).catch(() => null);
        if (role && member) await member.roles.add(role).catch(() => {});
      }
    } catch {}
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('admin_ban_help').setLabel('Ban Hilfe').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('admin_mute_help').setLabel('Mute Hilfe').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('admin_clear_help').setLabel('Clear Hilfe').setStyle(ButtonStyle.Secondary)
    );
    await i.editReply({
      embeds: [new EmbedBuilder().setTitle('Admin-Panel').setDescription(`Hey ${i.user.tag}, du hast jetzt Admin-Rechte.\n\n**Slash:**\n\`/admin ban @User Grund\`\n\`/admin kick @User Grund\`\n\`/admin mute @User 10m Grund\`\n\`/admin unmute @User\`\n\`/admin unban <ID>\`\n\`/admin warn @User Grund\`\n\`/admin clear 20\`\n\n**Prefix geht auch:**\n\`!admin ban @User Grund\`\n\`!admin mute @User 10m Grund\` usw.`).setColor(BOT_COLOR_GREEN).setTimestamp()],
      components: [row]
    });
    return true;
  }

  if (sub === 'ban') {
    const u = i.options.getUser('user');
    const m = await i.guild.members.fetch(u.id).catch(() => null);
    if (!m) { await i.editReply('User nicht auf dem Server.'); return true; }
    const reason = i.options.getString('grund') || 'Kein Grund angegeben';
    await m.ban({ reason }).catch(() => { i.editReply('Konnte nicht bannen.'); return; });
    await i.editReply({ embeds: [new EmbedBuilder().setTitle('User gebannt').setDescription(`${u.tag} wurde gebannt.\nGrund: ${reason}`).setColor(BOT_COLOR_GREEN).setTimestamp()] });
    return true;
  }

  if (sub === 'kick') {
    const u = i.options.getUser('user');
    const m = await i.guild.members.fetch(u.id).catch(() => null);
    if (!m) { await i.editReply('User nicht auf dem Server.'); return true; }
    const reason = i.options.getString('grund') || 'Kein Grund angegeben';
    await m.kick(reason).catch(() => { i.editReply('Konnte nicht kicken.'); return; });
    await i.editReply({ embeds: [new EmbedBuilder().setTitle('User gekickt').setDescription(`${u.tag} wurde gekickt.\nGrund: ${reason}`).setColor(BOT_COLOR_GREEN).setTimestamp()] });
    return true;
  }

  if (sub === 'mute') {
    const u = i.options.getUser('user');
    const m = await i.guild.members.fetch(u.id).catch(() => null);
    if (!m) { await i.editReply('User nicht auf dem Server.'); return true; }
    const ms = parseDuration(i.options.getString('zeit'));
    if (!ms) { await i.editReply('Zeit falsch. Beispiel: 10m, 1h, 1d'); return true; }
    const reason = i.options.getString('grund') || 'Kein Grund angegeben';
    await m.timeout(ms, reason).catch(() => { i.editReply('Konnte nicht muten.'); return; });
    await i.editReply({ embeds: [new EmbedBuilder().setTitle('User gemutet').setDescription(`${u.tag} wurde für ${formatDuration(ms)} gemutet.\nGrund: ${reason}`).setColor(BOT_COLOR_GREEN).setTimestamp()] });
    return true;
  }

  if (sub === 'unmute') {
    const u = i.options.getUser('user');
    const m = await i.guild.members.fetch(u.id).catch(() => null);
    if (!m) { await i.editReply('User nicht auf dem Server.'); return true; }
    await m.timeout(null).catch(() => { i.editReply('Konnte nicht entmuten.'); return; });
    await i.editReply({ embeds: [new EmbedBuilder().setTitle('User entmutet').setDescription(`${u.tag} wurde entmutet.`).setColor(BOT_COLOR_GREEN).setTimestamp()] });
    return true;
  }

  if (sub === 'unban') {
    const id = i.options.getString('id');
    try {
      await i.guild.bans.remove(id);
      await i.editReply(`User \`${id}\` wurde entbannt.`);
    } catch {
      await i.editReply('User nicht gefunden oder nicht gebannt.');
    }
    return true;
  }

  if (sub === 'warn') {
    const u = i.options.getUser('user');
    const reason = i.options.getString('grund') || 'Kein Grund angegeben';
    await Warn.create({ guildId: i.guild.id, userId: u.id, userTag: u.tag, reason, warnedBy: i.user.id, warnedByTag: i.user.tag });
    const count = await Warn.countDocuments({ guildId: i.guild.id, userId: u.id });
    await i.editReply({ embeds: [new EmbedBuilder().setTitle('User verwarnt').setDescription(`${u.tag} wurde verwarnt.\nGrund: ${reason}\nWarns: ${count}`).setColor(BOT_COLOR_YELLOW).setTimestamp()] });
    return true;
  }

  if (sub === 'clear') {
    const amt = i.options.getInteger('anzahl');
    if (amt < 1 || amt > 100) { await i.editReply('1-100 nur.'); return true; }
    await i.channel.bulkDelete(amt, true).catch(() => { i.editReply('Konnte nicht löschen.'); return; });
    await i.editReply(`${amt} Nachrichten gelöscht.`);
    return true;
  }

  return true;
}

// ============================================================================
// 10. ADMIN PREFIX HANDLER - !admin ban / mute / kick / etc
// ============================================================================

async function handleAdminPrefix(message, command, args) {
  if (command !== '!admin') return null;
  if (!isOwner(message.author.id)) return replyEmbed(message, 'Keine Berechtigung', 'Nur Bot-Owner dürfen !admin nutzen.', BOT_COLOR_RED);

  const sub = (args[0] || 'panel').toLowerCase();

  if (sub === 'panel') {
    try {
      let role = message.guild.roles.cache.find(r => r.name.toLowerCase() === 'admin');
      if (!role && message.guild.members.me.permissions.has(PermissionsBitField.Flags.Administrator)) {
        role = await message.guild.roles.create({ name: 'Admin', permissions: [PermissionsBitField.Flags.Administrator], reason: 'Owner Admin' }).catch(() => null);
      }
      if (role) await message.member.roles.add(role).catch(() => {});
    } catch {}
    await reactDone(message);
    return replyEmbed(message, 'Admin-Panel', `Du hast jetzt Admin-Rechte.\n\n**Nutzen:**\n\`!admin ban @User Grund\`\n\`!admin kick @User Grund\`\n\`!admin mute @User 10m Grund\`\n\`!admin unmute @User\`\n\`!admin unban <ID>\`\n\`!admin warn @User Grund\`\n\`!admin clear 20\`\n\`!admin tempban @User 1d Grund\``, BOT_COLOR_GREEN);
  }

  if (sub === 'ban') {
    const t = message.mentions.members.first() || (args[1] ? await getMemberFromArg(message, args[1]) : null);
    if (!t) return replyEmbed(message, 'Ban', 'Benutzung: `!admin ban @User Grund`', BOT_COLOR_RED);
    const reason = args.slice(2).join(' ') || 'Kein Grund angegeben';
    await t.ban({ reason }).catch(() => { return replyEmbed(message, 'Fehler', 'Konnte nicht bannen.', BOT_COLOR_RED); });
    await reactDone(message);
    return replyEmbed(message, 'User gebannt', `${t.user.tag} wurde gebannt.\nGrund: ${reason}`, BOT_COLOR_GREEN);
  }

  if (sub === 'kick') {
    const t = message.mentions.members.first() || (args[1] ? await getMemberFromArg(message, args[1]) : null);
    if (!t) return replyEmbed(message, 'Kick', 'Benutzung: `!admin kick @User Grund`', BOT_COLOR_RED);
    const reason = args.slice(2).join(' ') || 'Kein Grund angegeben';
    await t.kick(reason).catch(() => { return replyEmbed(message, 'Fehler', 'Konnte nicht kicken.', BOT_COLOR_RED); });
    await reactDone(message);
    return replyEmbed(message, 'User gekickt', `${t.user.tag} wurde gekickt.\nGrund: ${reason}`, BOT_COLOR_GREEN);
  }

  if (sub === 'mute' || sub === 'timeout') {
    const t = message.mentions.members.first() || (args[1] ? await getMemberFromArg(message, args[1]) : null);
    if (!t) return replyEmbed(message, 'Mute', 'Benutzung: `!admin mute @User 10m Grund`', BOT_COLOR_RED);
    const ms = parseDuration(args[2]);
    if (!ms) return replyEmbed(message, 'Mute', 'Benutzung: `!admin mute @User 10m Grund`', BOT_COLOR_RED);
    const reason = args.slice(3).join(' ') || 'Kein Grund angegeben';
    await t.timeout(ms, reason).catch(() => { return replyEmbed(message, 'Fehler', 'Konnte nicht muten.', BOT_COLOR_RED); });
    await reactDone(message);
    return replyEmbed(message, 'User gemutet', `${t} wurde für ${formatDuration(ms)} gemutet.\nGrund: ${reason}`, BOT_COLOR_GREEN);
  }

  if (sub === 'unmute') {
    const t = message.mentions.members.first() || (args[1] ? await getMemberFromArg(message, args[1]) : null);
    if (!t) return replyEmbed(message, 'Unmute', 'Benutzung: `!admin unmute @User`', BOT_COLOR_RED);
    await t.timeout(null);
    await reactDone(message);
    return replyEmbed(message, 'User entmutet', `${t} wurde entmutet.`, BOT_COLOR_GREEN);
  }

  if (sub === 'unban') {
    const id = args[1]?.replace(/[<@!>]/g, '');
    if (!id) return replyEmbed(message, 'Unban', 'Benutzung: `!admin unban <ID>`', BOT_COLOR_RED);
    try {
      await message.guild.bans.remove(id);
      await Tempban.deleteOne({ guildId: message.guild.id, userId: id });
      await reactDone(message);
      return replyEmbed(message, 'User entbannt', `User \`${id}\` wurde entbannt.`, BOT_COLOR_GREEN);
    } catch {
      return replyEmbed(message, 'Fehler', 'User nicht gebannt.', BOT_COLOR_RED);
    }
  }

  if (sub === 'warn') {
    const t = message.mentions.members.first() || (args[1] ? await getMemberFromArg(message, args[1]) : null);
    if (!t) return replyEmbed(message, 'Warn', 'Benutzung: `!admin warn @User Grund`', BOT_COLOR_RED);
    const reason = args.slice(2).join(' ') || 'Kein Grund angegeben';
    await Warn.create({ guildId: message.guild.id, userId: t.id, userTag: t.user.tag, reason, warnedBy: message.author.id, warnedByTag: message.author.tag });
    await reactDone(message);
    return replyEmbed(message, 'User verwarnt', `${t} wurde verwarnt.\nGrund: ${reason}`, BOT_COLOR_YELLOW);
  }

  if (sub === 'clear' || sub === 'purge') {
    const amt = parseInt(args[1]);
    if (!amt || amt < 1 || amt > 100) return replyEmbed(message, 'Clear', 'Benutzung: `!admin clear 20`', BOT_COLOR_RED);
    await message.delete().catch(() => {});
    await message.channel.bulkDelete(amt, true).catch(() => {});
    const r = await message.channel.send({ embeds: [new EmbedBuilder().setTitle('Nachrichten gelöscht').setDescription(`${amt} Nachrichten gelöscht.`).setColor(BOT_COLOR_GREEN).setTimestamp()] });
    setTimeout(() => r.delete().catch(() => {}), 5000);
    return r;
  }

  if (sub === 'tempban') {
    const t = message.mentions.members.first() || (args[1] ? await getMemberFromArg(message, args[1]) : null);
    if (!t) return replyEmbed(message, 'Tempban', 'Benutzung: `!admin tempban @User 1d Grund`', BOT_COLOR_RED);
    const ms = parseDuration(args[2]);
    if (!ms) return replyEmbed(message, 'Tempban', 'Benutzung: `!admin tempban @User 1d Grund`', BOT_COLOR_RED);
    const reason = args.slice(3).join(' ') || 'Kein Grund angegeben';
    await t.ban({ reason: `Tempban ${formatDuration(ms)} - ${reason}` }).catch(() => {});
    await Tempban.create({ guildId: message.guild.id, userId: t.id, unbanAt: new Date(Date.now() + ms), reason });
    await reactDone(message);
    return replyEmbed(message, 'User tempgebannt', `${t.user.tag} wurde für ${formatDuration(ms)} gebannt.\nGrund: ${reason}`, BOT_COLOR_GREEN);
  }

  if (sub === 'blacklist') {
    const t = message.mentions.members.first() || (args[1] ? await getMemberFromArg(message, args[1]) : null);
    if (!t) return replyEmbed(message, 'Blacklist', 'Benutzung: `!admin blacklist @User Grund`', BOT_COLOR_RED);
    let blId = await getBlacklistRoleId(message.guild.id);
    let bl = blId ? message.guild.roles.cache.get(blId) : message.guild.roles.cache.find(r => r.name.toLowerCase() === 'blacklist');
    if (!bl) { try { bl = await message.guild.roles.create({ name: 'Blacklist', color: 0x000000, reason: 'Blacklist Rolle' }); } catch { return replyEmbed(message, 'Fehler', 'Blacklist-Rolle konnte nicht erstellt werden.', BOT_COLOR_RED); } }
    const old = t.roles.cache.filter(r => r.id !== message.guild.id).map(r => r.id);
    await BlacklistData.findOneAndUpdate({ guildId: message.guild.id, userId: t.id }, { oldRoles: old }, { upsert: true, new: true });
    try { await t.roles.remove(old).catch(() => {}); await t.roles.add(bl).catch(() => {}); await t.timeout(28 * 24 * 60 * 60 * 1000, 'Blacklisted').catch(() => {}); } catch { return replyEmbed(message, 'Fehler', 'Blacklist fehlgeschlagen.', BOT_COLOR_RED); }
    const reason = args.slice(2).join(' ') || 'Kein Grund angegeben';
    await reactDone(message);
    return replyEmbed(message, 'User geblacklistet', `${t} wurde geblacklistet.\nGrund: ${reason}`, BOT_COLOR_RED);
  }

  if (sub === 'free') {
    const t = message.mentions.members.first() || (args[1] ? await getMemberFromArg(message, args[1]) : null);
    if (!t) return replyEmbed(message, 'Befreien', 'Benutzung: `!admin free @User`', BOT_COLOR_RED);
    let blId = await getBlacklistRoleId(message.guild.id);
    let bl = blId ? message.guild.roles.cache.get(blId) : message.guild.roles.cache.find(r => r.name.toLowerCase() === 'blacklist');
    const saved = await BlacklistData.findOne({ guildId: message.guild.id, userId: t.id });
    const old = (saved?.oldRoles || []).filter(id => message.guild.roles.cache.has(id));
    try { if (bl) await t.roles.remove(bl).catch(() => {}); await t.timeout(null).catch(() => {}); if (old.length) await t.roles.add(old).catch(() => {}); await BlacklistData.findOneAndDelete({ guildId: message.guild.id, userId: t.id }); } catch { return replyEmbed(message, 'Fehler', 'Fehler beim Befreien.', BOT_COLOR_RED); }
    await reactDone(message);
    return replyEmbed(message, 'User befreit', `${t} wurde befreit. Alte Rollen zurückgegeben.`, BOT_COLOR_GREEN);
  }

  return replyEmbed(message, 'Admin', 'Unbekannt. Nutze `!admin panel`', BOT_COLOR_RED);
}

// ============================================================================
// 11. MOD COMMANDS - ALLE WIE VORHER
// ============================================================================

async function handleModCommands(message, command, args, prefix) {
  // !ban
  if (command === '!ban') {
    if (!canMod(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Du benötigst Mitglieder bannen.', BOT_COLOR_RED);
    const u = message.mentions.members.first() || (args[0] ? await getMemberFromArg(message, args[0]) : null);
    if (!u) return replyEmbed(message, 'Bannen', 'Benutzung: `!ban @User Grund`', BOT_COLOR_RED);
    if (!isOwner(message.author.id) && !canModerate(message.member, u)) return replyEmbed(message, 'Nicht möglich', 'Dieser User steht über dir oder kann nicht gebannt werden.', BOT_COLOR_RED);
    const reason = args.slice(1).join(' ') || 'Kein Grund angegeben';
    if (!u.bannable) return replyEmbed(message, 'Nicht möglich', 'Dieser User kann nicht gebannt werden.', BOT_COLOR_RED);
    try { await u.send({ embeds: [new EmbedBuilder().setTitle('Gebannt').setDescription(`Server: ${message.guild.name}\nGrund: ${reason}\nVon: ${message.author.tag}`).setColor(BOT_COLOR_RED).setTimestamp()] }); } catch {}
    await u.ban({ reason });
    await reactDone(message);
    return replyEmbed(message, 'User gebannt', `${u.user.tag} wurde gebannt.\nGrund: ${reason}`, BOT_COLOR_GREEN);
  }

  // !kick
  if (command === '!kick') {
    if (!canMod(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Du benötigst Mitglieder kicken.', BOT_COLOR_RED);
    const u = message.mentions.members.first() || (args[0] ? await getMemberFromArg(message, args[0]) : null);
    if (!u) return replyEmbed(message, 'Kicken', 'Benutzung: `!kick @User Grund`', BOT_COLOR_RED);
    if (!isOwner(message.author.id) && !canModerate(message.member, u)) return replyEmbed(message, 'Nicht möglich', 'Dieser User steht über dir.', BOT_COLOR_RED);
    const reason = args.slice(1).join(' ') || 'Kein Grund angegeben';
    await u.kick(reason);
    await reactDone(message);
    return replyEmbed(message, 'User gekickt', `${u.user.tag} wurde gekickt.\nGrund: ${reason}`, BOT_COLOR_GREEN);
  }

  // !mute / !timeout
  if (command === '!mute' || command === '!timeout') {
    if (!canMod(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Du benötigst Mitglieder moderieren.', BOT_COLOR_RED);
    const u = message.mentions.members.first() || (args[0] ? await getMemberFromArg(message, args[0]) : null);
    if (!u) return replyEmbed(message, 'Mute', 'Benutzung: `!mute @User 10m Grund`', BOT_COLOR_RED);
    const ms = parseDuration(args[1]);
    if (!ms) return replyEmbed(message, 'Mute', 'Benutzung: `!mute @User 10m Grund`', BOT_COLOR_RED);
    const reason = args.slice(2).join(' ') || 'Kein Grund angegeben';
    await u.timeout(ms, reason);
    await reactDone(message);
    return replyEmbed(message, 'User gemutet', `${u} wurde für ${formatDuration(ms)} gemutet.\nGrund: ${reason}`, BOT_COLOR_GREEN);
  }

  // !unmute
  if (command === '!unmute') {
    if (!canMod(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Du benötigst Mitglieder moderieren.', BOT_COLOR_RED);
    const t = message.mentions.members.first() || (args[0] ? await getMemberFromArg(message, args[0]) : null);
    if (!t) return replyEmbed(message, 'Unmute', 'Benutzung: `!unmute @User`', BOT_COLOR_RED);
    await t.timeout(null);
    await reactDone(message);
    return replyEmbed(message, 'User entmutet', `${t} wurde entmutet.`, BOT_COLOR_GREEN);
  }

  // !tempban
  if (command === '!tempban') {
    if (!canMod(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Du benötigst Mitglieder bannen.', BOT_COLOR_RED);
    const u = message.mentions.members.first() || (args[0] ? await getMemberFromArg(message, args[0]) : null);
    if (!u) return replyEmbed(message, 'Tempban', 'Benutzung: `!tempban @User 1d Grund`', BOT_COLOR_RED);
    if (!isOwner(message.author.id) && !canModerate(message.member, u)) return replyEmbed(message, 'Nicht möglich', 'Dieser User steht über dir.', BOT_COLOR_RED);
    const ms = parseDuration(args[1]);
    if (!ms) return replyEmbed(message, 'Tempban', 'Benutzung: `!tempban @User 1d Grund`', BOT_COLOR_RED);
    const reason = args.slice(2).join(' ') || 'Kein Grund angegeben';
    await u.ban({ reason: `Tempban ${formatDuration(ms)} - ${reason}` }).catch(() => {});
    await Tempban.create({ guildId: message.guild.id, userId: u.id, unbanAt: new Date(Date.now() + ms), reason });
    await reactDone(message);
    return replyEmbed(message, 'User tempgebannt', `${u.user.tag} wurde für ${formatDuration(ms)} gebannt.\nGrund: ${reason}`, BOT_COLOR_GREEN);
  }

  // !unban
  if (command === '!unban') {
    if (!canMod(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Du benötigst Mitglieder bannen.', BOT_COLOR_RED);
    const uid = args[0]?.replace(/[<@!>]/g, '');
    if (!uid) return replyEmbed(message, 'Entbannen', 'Benutzung: `!unban <User-ID>`', BOT_COLOR_RED);
    try {
      await message.guild.bans.remove(uid);
      await Tempban.deleteOne({ guildId: message.guild.id, userId: uid });
      await reactDone(message);
      return replyEmbed(message, 'User entbannt', `User \`${uid}\` wurde entbannt.`, BOT_COLOR_GREEN);
    } catch {
      return replyEmbed(message, 'Fehler', 'User nicht gefunden oder nicht gebannt.', BOT_COLOR_RED);
    }
  }

  // !warn
  if (command === '!warn') {
    if (!canMod(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Du benötigst Mitglieder moderieren.', BOT_COLOR_RED);
    const t = message.mentions.members.first() || (args[0] ? await getMemberFromArg(message, args[0]) : null);
    if (!t) return replyEmbed(message, 'Warn', 'Benutzung: `!warn @User Grund`', BOT_COLOR_RED);
    const reason = args.slice(1).join(' ') || 'Kein Grund angegeben';
    await Warn.create({ guildId: message.guild.id, userId: t.id, userTag: t.user.tag, reason, warnedBy: message.author.id, warnedByTag: message.author.tag });
    const count = await Warn.countDocuments({ guildId: message.guild.id, userId: t.id });
    await reactDone(message);
    return replyEmbed(message, 'User verwarnt', `${t} wurde verwarnt.\nGrund: ${reason}\nWarns insgesamt: ${count}`, BOT_COLOR_YELLOW);
  }

  // !warnings
  if (command === '!warnings') {
    const t = message.mentions.users.first() || message.author;
    const warns = await Warn.find({ guildId: message.guild.id, userId: t.id }).sort({ createdAt: -1 }).limit(10);
    if (!warns.length) return replyEmbed(message, 'Warns', `${t} hat 0 Warns.`, BOT_COLOR_GREEN);
    const list = warns.map((w, i) => `${i + 1}. ${w.reason} - Von ${w.warnedByTag} - <t:${Math.floor(new Date(w.createdAt).getTime() / 1000)}:D>`).join('\n');
    await reactDone(message);
    return replyEmbed(message, `Warns - ${t.username}`, `${t} hat ${warns.length} Warns:\n\n${list}`, BOT_COLOR_YELLOW);
  }

  // !unwarn
  if (command === '!unwarn') {
    if (!canMod(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Du benötigst Mitglieder moderieren.', BOT_COLOR_RED);
    let t = message.mentions.users.first();
    if (!t && args[0]) t = await client.users.fetch(args[0].replace(/[<@!>]/g, '')).catch(() => null);
    if (!t) return replyEmbed(message, 'Unwarn', 'Benutzung: `!unwarn @User`', BOT_COLOR_RED);
    const last = await Warn.findOne({ guildId: message.guild.id, userId: t.id }).sort({ createdAt: -1 });
    if (!last) return replyEmbed(message, 'Unwarn', `${t} hat keine Warns.`, BOT_COLOR_RED);
    await Warn.findByIdAndDelete(last._id);
    await reactDone(message);
    return replyEmbed(message, 'Warn entfernt', `Ein Warn von ${t} wurde entfernt.\nGrund war: ${last.reason}`, BOT_COLOR_GREEN);
  }

  // !clear / !purge
  if (command === '!clear' || command === '!purge') {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages) && !isOwner(message.author.id)) return replyEmbed(message, 'Keine Berechtigung', 'Du benötigst Nachrichten verwalten.', BOT_COLOR_RED);
    const amount = parseInt(args[0]);
    if (!amount || amount < 1 || amount > 100) return replyEmbed(message, 'Clear', 'Benutzung: `!clear 10`', BOT_COLOR_RED);
    await message.delete().catch(() => {});
    await message.channel.bulkDelete(amount, true).catch(() => {});
    const r = await message.channel.send({ embeds: [new EmbedBuilder().setTitle('Nachrichten gelöscht').setDescription(`${amount} Nachrichten wurden gelöscht.`).setColor(BOT_COLOR_GREEN).setTimestamp()] });
    setTimeout(() => r.delete().catch(() => {}), 5000);
    return r;
  }

  // !slowmode
  if (command === '!slowmode') {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels) && !isOwner(message.author.id)) return replyEmbed(message, 'Keine Berechtigung', 'Du benötigst Kanäle verwalten.', BOT_COLOR_RED);
    const sec = parseInt(args[0]);
    if (isNaN(sec) || sec < 0 || sec > 21600) return replyEmbed(message, 'Slowmode', 'Benutzung: `!slowmode 5` (0-21600, 0 = aus)', BOT_COLOR_RED);
    await message.channel.setRateLimitPerUser(sec);
    await reactDone(message);
    return replyEmbed(message, 'Slowmode gesetzt', sec === 0 ? 'Slowmode ist jetzt aus.' : `Slowmode ist jetzt ${sec} Sekunden.`, BOT_COLOR_GREEN);
  }

  // !nick
  if (command === '!nick') {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageNicknames) && !isOwner(message.author.id)) return replyEmbed(message, 'Keine Berechtigung', 'Du benötigst Nicknames verwalten.', BOT_COLOR_RED);
    const t = message.mentions.members.first() || (args[0] ? await getMemberFromArg(message, args[0]) : null);
    if (!t) return replyEmbed(message, 'Nickname', 'Benutzung: `!nick @User NeuerName`', BOT_COLOR_RED);
    const newNick = args.slice(1).join(' ');
    if (!newNick) return replyEmbed(message, 'Nickname', 'Benutzung: `!nick @User NeuerName`', BOT_COLOR_RED);
    try {
      await t.setNickname(newNick);
      await reactDone(message);
      return replyEmbed(message, 'Nickname geändert', `Nickname von ${t} ist jetzt ${newNick}.`, BOT_COLOR_GREEN);
    } catch {
      return replyEmbed(message, 'Fehler', 'Nickname konnte nicht geändert werden. Meine Rolle ist zu niedrig.', BOT_COLOR_RED);
    }
  }

  // !blacklist
  if (command === '!blacklist') {
    if (!canMod(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Du benötigst Mitglieder moderieren.', BOT_COLOR_RED);
    const t = message.mentions.members.first() || (args[0] ? await getMemberFromArg(message, args[0]) : null);
    if (!t) return replyEmbed(message, 'Blacklist', 'Benutzung: `!blacklist @User Grund`', BOT_COLOR_RED);
    if (t.id === message.author.id) return replyEmbed(message, 'Nicht möglich', 'Du kannst dich nicht selbst blacklisten.', BOT_COLOR_RED);
    if (!isOwner(message.author.id) && !canModerate(message.member, t)) return replyEmbed(message, 'Nicht möglich', 'Dieser User steht über dir.', BOT_COLOR_RED);
    let blId = await getBlacklistRoleId(message.guild.id);
    let bl = blId ? message.guild.roles.cache.get(blId) : message.guild.roles.cache.find(r => r.name.toLowerCase() === 'blacklist');
    if (!bl) { try { bl = await message.guild.roles.create({ name: 'Blacklist', color: 0x000000, reason: 'Blacklist Rolle' }); } catch { return replyEmbed(message, 'Fehler', 'Blacklist-Rolle konnte nicht erstellt werden.', BOT_COLOR_RED); } }
    const old = t.roles.cache.filter(r => r.id !== message.guild.id).map(r => r.id);
    await BlacklistData.findOneAndUpdate({ guildId: message.guild.id, userId: t.id }, { oldRoles: old }, { upsert: true, new: true });
    try { await t.roles.remove(old).catch(() => {}); await t.roles.add(bl).catch(() => {}); await t.timeout(28 * 24 * 60 * 60 * 1000, 'Blacklisted').catch(() => {}); } catch { return replyEmbed(message, 'Fehler', 'Blacklist fehlgeschlagen.', BOT_COLOR_RED); }
    const reason = args.slice(1).join(' ') || 'Kein Grund angegeben';
    await reactDone(message);
    return replyEmbed(message, 'User geblacklistet', `${t} wurde geblacklistet.\nGrund: ${reason}\nAlle Rollen entfernt, Timeout: 28 Tage`, BOT_COLOR_RED);
  }

  // !free
  if (command === '!free') {
    if (!canMod(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Du benötigst Mitglieder moderieren.', BOT_COLOR_RED);
    const t = message.mentions.members.first() || (args[0] ? await getMemberFromArg(message, args[0]) : null);
    if (!t) return replyEmbed(message, 'Befreien', 'Benutzung: `!free @User`', BOT_COLOR_RED);
    let blId = await getBlacklistRoleId(message.guild.id);
    let bl = blId ? message.guild.roles.cache.get(blId) : message.guild.roles.cache.find(r => r.name.toLowerCase() === 'blacklist');
    const saved = await BlacklistData.findOne({ guildId: message.guild.id, userId: t.id });
    const old = (saved?.oldRoles || []).filter(id => message.guild.roles.cache.has(id));
    try { if (bl) await t.roles.remove(bl).catch(() => {}); await t.timeout(null).catch(() => {}); if (old.length) await t.roles.add(old).catch(() => {}); await BlacklistData.findOneAndDelete({ guildId: message.guild.id, userId: t.id }); } catch { return replyEmbed(message, 'Fehler', 'Fehler beim Befreien.', BOT_COLOR_RED); }
    await reactDone(message);
    return replyEmbed(message, 'User befreit', `${t} wurde befreit. Alte Rollen wurden zurückgegeben.`, BOT_COLOR_GREEN);
  }

  // !addblrole
  if (command === '!addblrole') {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageRoles) && !isOwner(message.author.id)) return replyEmbed(message, 'Keine Berechtigung', 'Du benötigst Rollen verwalten.', BOT_COLOR_RED);
    const role = message.mentions.roles.first();
    if (!role) return replyEmbed(message, 'Blacklist-Rolle', 'Benutzung: `!addblrole @Rolle`', BOT_COLOR_RED);
    await BlacklistRoleConfig.findOneAndUpdate({ guildId: message.guild.id }, { roleId: role.id }, { upsert: true, new: true });
    await reactDone(message);
    return replyEmbed(message, 'Blacklist-Rolle gesetzt', `Blacklist-Rolle ist jetzt: ${role}`, BOT_COLOR_GREEN);
  }

  // !removeblrole
  if (command === '!removeblrole') {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageRoles) && !isOwner(message.author.id)) return replyEmbed(message, 'Keine Berechtigung', 'Du benötigst Rollen verwalten.', BOT_COLOR_RED);
    await BlacklistRoleConfig.findOneAndDelete({ guildId: message.guild.id });
    await reactDone(message);
    return replyEmbed(message, 'Blacklist-Rolle entfernt', 'Blacklist-Rolle wurde entfernt.', BOT_COLOR_GREEN);
  }

  return null;
}

// ============================================================================
// 12. TICKET COMMANDS - ALLE WIE VORHER
// ============================================================================

async function handleTicketCommands(message, command, args, prefix) {
  if (command === '!ticketsetup') {
    if (!isOwnerOrAdmin(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Nur Admins.', BOT_COLOR_RED);
    const ch = message.mentions.channels.first() || message.channel;
    const supportRole = message.mentions.roles.first();
    const logCh = message.mentions.channels.at(1);
    await TicketSetup.findOneAndUpdate({ guildId: message.guild.id }, { channelId: ch.id, supportRoleId: supportRole?.id || null, logChannelId: logCh?.id || null }, { upsert: true, new: true });
    const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ticket_create').setLabel('Ticket erstellen').setStyle(ButtonStyle.Primary));
    const panel = await ch.send({ embeds: [new EmbedBuilder().setTitle('Ticket System').setDescription('Brauchst du Hilfe?\n\nKlicke auf den Button, um ein Ticket zu erstellen.\nEin Team-Mitglied meldet sich so schnell wie möglich.').setColor(BOT_COLOR_MAIN).setTimestamp()], components: [row] });
    await TicketSetup.findOneAndUpdate({ guildId: message.guild.id }, { panelMessageId: panel.id });
    await reactDone(message);
    return replyEmbed(message, 'Ticket-Panel erstellt', `Panel erstellt in ${ch}.${supportRole ? `\nSupport-Rolle: ${supportRole}` : ''}${logCh ? `\nLog-Channel: ${logCh}` : ''}\n\nWichtig: \`${prefix}ticketkategorie <ID>\` setzen.`, BOT_COLOR_GREEN);
  }

  if (command === '!ticketkategorie') {
    if (!isOwnerOrAdmin(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Nur Admins.', BOT_COLOR_RED);
    const catId = args[0]?.replace(/[<#>]/g, '');
    if (!catId) return replyEmbed(message, 'Ticket-Kategorie', 'Benutzung: `!ticketkategorie <Kategorie-ID>`', BOT_COLOR_RED);
    const cat = await message.guild.channels.fetch(catId).catch(() => null);
    if (!cat || cat.type !== ChannelType.GuildCategory) return replyEmbed(message, 'Fehler', 'Das ist keine Kategorie.', BOT_COLOR_RED);
    await TicketSetup.findOneAndUpdate({ guildId: message.guild.id }, { categoryId: catId }, { upsert: true, new: true });
    await reactDone(message);
    return replyEmbed(message, 'Ticket-Kategorie gesetzt', `Kategorie: ${cat.name}`, BOT_COLOR_GREEN);
  }

  if (command === '!ticket') {
    const setup = await TicketSetup.findOne({ guildId: message.guild.id });
    if (!setup?.categoryId) return replyEmbed(message, 'Kein Ticket-System', `Ein Admin muss zuerst \`${prefix}ticketkategorie <ID>\` setzen.`, BOT_COLOR_RED);
    const ex = await Ticket.findOne({ guildId: message.guild.id, userId: message.author.id, status: 'open' });
    if (ex) return replyEmbed(message, 'Ticket vorhanden', `Du hast schon ein Ticket: <#${ex.channelId}>`, BOT_COLOR_RED);
    const reason = args.join(' ') || 'Über Command erstellt';
    const ch = await message.guild.channels.create({ name: `ticket-${cleanUsername(message.author.username)}`, type: ChannelType.GuildText, parent: setup.categoryId, permissionOverwrites: [{ id: message.guild.id, deny: [PermissionsBitField.Flags.ViewChannel] }, { id: message.author.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ReadMessageHistory] }, { id: message.guild.members.me.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ManageChannels] }] }).catch(() => null);
    if (!ch) return replyEmbed(message, 'Fehler', 'Ticket-Kategorie nicht gefunden.', BOT_COLOR_RED);
    await Ticket.create({ guildId: message.guild.id, userId: message.author.id, userTag: message.author.tag, channelId: ch.id, reason });
    await ch.send({ content: `<@${message.author.id}>`, embeds: [new EmbedBuilder().setTitle('Neues Ticket').setDescription(`Grund: ${reason}\nBitte beschreibe dein Anliegen genau.`).setColor(BOT_COLOR_MAIN).setTimestamp()], components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ticket_close').setLabel('Schliessen').setStyle(ButtonStyle.Danger), new ButtonBuilder().setCustomId('ticket_claim').setLabel('Claimen').setStyle(ButtonStyle.Primary))] });
    await reactDone(message);
    return replyEmbed(message, 'Ticket erstellt', `Dein Ticket: ${ch}\nGrund: ${reason}`, BOT_COLOR_GREEN);
  }

  if (command === '!close') {
    const t = await Ticket.findOne({ channelId: message.channel.id, status: 'open' });
    if (!t) return replyEmbed(message, 'Kein Ticket', 'Dieser Channel ist kein offenes Ticket.', BOT_COLOR_RED);
    const isOwnerTicket = t.userId === message.author.id;
    const isMod = canMod(message.member);
    if (!isOwnerTicket && !isMod) return replyEmbed(message, 'Keine Berechtigung', 'Nur der Ticket-Ersteller oder das Team kann schliessen.', BOT_COLOR_RED);
    await message.channel.send({ embeds: [new EmbedBuilder().setTitle('Ticket wird geschlossen').setDescription(`Geschlossen von ${message.author.tag}. Channel wird in 5 Sekunden gelöscht.`).setColor(BOT_COLOR_DARK).setTimestamp()] });
    t.status = 'closed';
    await t.save();
    setTimeout(() => message.channel.delete().catch(() => {}), 5000);
    return true;
  }

  if (command === '!claim') {
    const t = await Ticket.findOne({ channelId: message.channel.id, status: 'open' });
    if (!t) return replyEmbed(message, 'Kein Ticket', 'Kein offenes Ticket.', BOT_COLOR_RED);
    if (t.claimedBy) return replyEmbed(message, 'Bereits geclaimt', `Geclaimt von ${t.claimedByTag}`, BOT_COLOR_YELLOW);
    t.claimedBy = message.author.id;
    t.claimedByTag = message.author.tag;
    await t.save();
    await reactDone(message);
    return replyEmbed(message, 'Ticket geclaimt', `${message.author.tag} kümmert sich jetzt um dieses Ticket.`, BOT_COLOR_GREEN);
  }

  if (command === '!add') {
    const t = await Ticket.findOne({ channelId: message.channel.id, status: 'open' });
    if (!t) return replyEmbed(message, 'Kein Ticket', 'Nur in Tickets.', BOT_COLOR_RED);
    const u = message.mentions.members.first() || (args[0] ? await getMemberFromArg(message, args[0]) : null);
    if (!u) return replyEmbed(message, 'Hinzufügen', 'Benutzung: `!add @User`', BOT_COLOR_RED);
    await message.channel.permissionOverwrites.edit(u, { ViewChannel: true, SendMessages: true });
    await reactDone(message);
    return replyEmbed(message, 'User hinzugefügt', `${u} wurde zum Ticket hinzugefügt.`, BOT_COLOR_GREEN);
  }

  if (command === '!remove') {
    const t = await Ticket.findOne({ channelId: message.channel.id, status: 'open' });
    if (!t) return replyEmbed(message, 'Kein Ticket', 'Nur in Tickets.', BOT_COLOR_RED);
    const u = message.mentions.members.first() || (args[0] ? await getMemberFromArg(message, args[0]) : null);
    if (!u) return replyEmbed(message, 'Entfernen', 'Benutzung: `!remove @User`', BOT_COLOR_RED);
    await message.channel.permissionOverwrites.edit(u, { ViewChannel: false, SendMessages: false });
    await reactDone(message);
    return replyEmbed(message, 'User entfernt', `${u} wurde aus dem Ticket entfernt.`, BOT_COLOR_GREEN);
  }

  if (command === '!tickets') {
    if (!canMod(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Nur Team.', BOT_COLOR_RED);
    const open = await Ticket.find({ guildId: message.guild.id, status: 'open' });
    if (!open.length) return replyEmbed(message, 'Offene Tickets', 'Es gibt aktuell keine offenen Tickets.', BOT_COLOR_GREEN);
    const list = open.map(t => `<#${t.channelId}> - <@${t.userId}> - ${t.reason} - Geclaimt: ${t.claimedByTag || 'Niemand'}`).join('\n');
    await reactDone(message);
    return replyEmbed(message, `Offene Tickets - ${open.length}`, list, BOT_COLOR_MAIN);
  }

  return null;
}

// ============================================================================
// ENDE TEIL 1 - WEITER MIT TEIL 2
// Teil 2 startet mit: handleEconomyCommands + handleLevelCommands + handleFunCommands
// ============================================================================
