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


// ============================================================================
// BENI BOT v9.0 - TEIL 2 / 3
// LEVEL + ECONOMY + FUN + USER
// Zeilen: 1000+
// WICHTIG: Unter Teil 1 einfügen, vor Teil 3
// ============================================================================

// ============================================================================
// 13. LEVEL COMMANDS - ALLE WIE VORHER
// ============================================================================

async function handleLevelCommands(message, command, args, prefix) {

  // !rank
  if (command === '!rank') {
    const target = message.mentions.users.first() || message.author;
    const u = await getOrCreateLevel(target.id, message.guild.id);
    if (!u) return replyEmbed(message, 'Fehler', 'Level nicht gefunden.', BOT_COLOR_RED);
    const needed = getNeededXp(u.level);
    const percent = Math.min(100, Math.floor((u.xp / needed) * 100));
    const filled = Math.floor(percent / 5);
    const empty = 20 - filled;
    const bar = '█'.repeat(filled) + '░'.repeat(empty);
    const rankAll = await Level.find({ guildId: message.guild.id }).sort({ level: -1, xp: -1 });
    const rankPos = rankAll.findIndex(x => x.userId === target.id) + 1;
    await reactDone(message);
    return replyEmbed(message, `Rank - ${target.username}`, '', BOT_COLOR_MAIN, [
      { name: 'Rank', value: `#${rankPos || 'Unbekannt'}`, inline: true },
      { name: 'Level', value: `${u.level}`, inline: true },
      { name: 'XP', value: `${u.xp} / ${needed}`, inline: true },
      { name: 'Fortschritt', value: `${bar} ${percent}%`, inline: false },
      { name: 'Nachrichten', value: `${u.messages}`, inline: true },
      { name: 'Voice-Time', value: formatVoice(u.voiceTime), inline: true },
      { name: 'Gesamt XP', value: `${u.totalXp}`, inline: true }
    ]);
  }

  // !leaderboard / !lb
  if (command === '!leaderboard' || command === '!lb') {
    const top = await Level.find({ guildId: message.guild.id }).sort({ level: -1, xp: -1 }).limit(10);
    if (!top.length) return replyEmbed(message, 'Leaderboard', 'Noch keiner auf dem Leaderboard.', BOT_COLOR_RED);
    let desc = '';
    const medals = ['1.', '2.', '3.'];
    for (let i = 0; i < top.length; i++) {
      const u = top[i];
      const m = await message.guild.members.fetch(u.userId).catch(() => null);
      const n = m ? m.user.username : 'Unbekannt';
      desc += `${medals[i] || `${i + 1}.`} ${n} - Level ${u.level} | ${u.xp} XP | ${u.messages} Nachrichten | ${formatVoice(u.voiceTime)}\n`;
    }
    await reactDone(message);
    return replyEmbed(message, `Leaderboard - ${message.guild.name}`, desc, BOT_COLOR_YELLOW);
  }

  // !leveldashboard
  if (command === '!leveldashboard') {
    const cfg = await getConfig(message.guild.id);
    const tu = await Level.countDocuments({ guildId: message.guild.id });
    const topU = await Level.findOne({ guildId: message.guild.id }).sort({ level: -1, xp: -1 });
    const tot = await Level.aggregate([{ $match: { guildId: message.guild.id } }, { $group: { _id: null, total: { $sum: '$totalXp' }, msgs: { $sum: '$messages' }, voice: { $sum: '$voiceTime' } } }]);
    const lrs = await LevelRole.find({ guildId: message.guild.id }).sort({ level: 1 });
    let topN = 'Niemand';
    if (topU) {
      const m = await message.guild.members.fetch(topU.userId).catch(() => null);
      topN = m ? `${m.user.username} (Level ${topU.level})` : `Level ${topU.level}`;
    }
    await reactDone(message);
    return replyEmbed(message, `Level Dashboard - ${message.guild.name}`, 'Übersicht über das Level-System', BOT_COLOR_MAIN, [
      { name: 'User mit XP', value: `${tu}`, inline: true },
      { name: 'Gesamt XP', value: `${tot[0]?.total || 0}`, inline: true },
      { name: 'Top User', value: topN, inline: true },
      { name: 'Gesamt Nachrichten', value: `${tot[0]?.msgs || 0}`, inline: true },
      { name: 'Gesamt Voice-Time', value: formatVoice(tot[0]?.voice || 0), inline: true },
      { name: 'Level-Up Channel', value: cfg?.levelupChannelId ? `<#${cfg.levelupChannelId}>` : 'Nicht gesetzt', inline: false },
      { name: 'Level-Rollen', value: lrs.length ? lrs.map(r => `Level ${r.level} -> <@&${r.roleId}>`).join('\n') : 'Keine Level-Rollen gesetzt', inline: false }
    ]);
  }

  // !levelups / !levelupchannel
  if (command === '!levelups' || command === '!levelupchannel') {
    if (!isOwnerOrAdmin(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Nur Admins.', BOT_COLOR_RED);
    const ch = message.mentions.channels.first();
    if (!ch) return replyEmbed(message, 'Level-Ups', 'Benutzung: `!levelups #channel`', BOT_COLOR_RED);
    await GuildConfig.findOneAndUpdate({ guildId: message.guild.id }, { levelupChannelId: ch.id }, { upsert: true, new: true });
    await reactDone(message);
    return replyEmbed(message, 'Level-Up Channel gesetzt', `Level-Ups werden jetzt in ${ch} gesendet.`, BOT_COLOR_GREEN);
  }

  // !setlevel
  if (command === '!setlevel') {
    if (!canMod(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Nur Team.', BOT_COLOR_RED);
    const t = message.mentions.users.first();
    const lvl = parseInt(args[1]);
    if (!t || !lvl || lvl < 1) return replyEmbed(message, 'Level setzen', 'Benutzung: `!setlevel @User 10`', BOT_COLOR_RED);
    const u = await getOrCreateLevel(t.id, message.guild.id);
    u.level = lvl;
    u.xp = 0;
    await u.save();
    const m = await message.guild.members.fetch(t.id).catch(() => null);
    if (m) await handleLevelUp(m, u, message.channel);
    await reactDone(message);
    return replyEmbed(message, 'Level gesetzt', `${t} ist jetzt Level ${lvl}.`, BOT_COLOR_GREEN);
  }

  // !setlevelrole
  if (command === '!setlevelrole') {
    if (!isOwnerOrAdmin(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Nur Admins.', BOT_COLOR_RED);
    const lvl = parseInt(args[0]);
    const role = message.mentions.roles.first();
    if (!lvl || !role) return replyEmbed(message, 'Level-Rolle', 'Benutzung: `!setlevelrole 5 @Rolle`', BOT_COLOR_RED);
    await LevelRole.findOneAndUpdate({ guildId: message.guild.id, level: lvl }, { roleId: role.id }, { upsert: true, new: true });
    await reactDone(message);
    return replyEmbed(message, 'Level-Rolle gesetzt', `Ab Level ${lvl} bekommt man jetzt ${role}.`, BOT_COLOR_GREEN);
  }

  // !removelevelrole
  if (command === '!removelevelrole') {
    if (!isOwnerOrAdmin(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Nur Admins.', BOT_COLOR_RED);
    const lvl = parseInt(args[0]);
    if (!lvl) return replyEmbed(message, 'Level-Rolle', 'Benutzung: `!removelevelrole 5`', BOT_COLOR_RED);
    await LevelRole.findOneAndDelete({ guildId: message.guild.id, level: lvl });
    await reactDone(message);
    return replyEmbed(message, 'Level-Rolle entfernt', `Für Level ${lvl} gibt es jetzt keine Rolle mehr.`, BOT_COLOR_GREEN);
  }

  // !multiplier
  if (command === '!multiplier') {
    if (!isOwnerOrAdmin(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Nur Admins.', BOT_COLOR_RED);
    if (args[0]?.toLowerCase() === 'list') {
      const all = await Multiplier.find({ guildId: message.guild.id });
      if (!all.length) return replyEmbed(message, 'Multiplier', 'Keine Multiplier gesetzt.', BOT_COLOR_RED);
      return replyEmbed(message, 'XP-Multiplier', all.map(m => `<@&${m.roleId}> -> ${m.multiplier}x XP`).join('\n'), BOT_COLOR_YELLOW);
    }
    const role = message.mentions.roles.first();
    const amt = parseFloat(args[1]);
    if (!role || isNaN(amt)) return replyEmbed(message, 'Multiplier', 'Benutzung: `!multiplier @Rolle 2` oder `!multiplier list`', BOT_COLOR_RED);
    if (amt <= 1) {
      await Multiplier.findOneAndDelete({ guildId: message.guild.id, roleId: role.id });
      return replyEmbed(message, 'Multiplier entfernt', `Für ${role} gibt es jetzt keinen Multiplier mehr.`, BOT_COLOR_GREEN);
    }
    await Multiplier.findOneAndUpdate({ guildId: message.guild.id, roleId: role.id }, { multiplier: amt }, { upsert: true, new: true });
    await reactDone(message);
    return replyEmbed(message, 'Multiplier gesetzt', `${role} bekommt jetzt ${amt}x XP.`, BOT_COLOR_GREEN);
  }

  // !givexp
  if (command === '!givexp') {
    if (!isOwnerOrAdmin(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Nur Admins.', BOT_COLOR_RED);
    const t = message.mentions.users.first();
    const amt = parseInt(args[1]);
    if (!t || isNaN(amt) || amt <= 0) return replyEmbed(message, 'XP geben', 'Benutzung: `!givexp @User 500`', BOT_COLOR_RED);
    let u = await getOrCreateLevel(t.id, message.guild.id);
    const old = u.level;
    u.xp += amt;
    u.totalXp += amt;
    let up = false;
    while (u.xp >= getNeededXp(u.level)) {
      u.xp -= getNeededXp(u.level);
      u.level += 1;
      up = true;
    }
    await u.save();
    if (up) {
      const m = await message.guild.members.fetch(t.id).catch(() => null);
      if (m) await handleLevelUp(m, u, message.channel);
    }
    await reactDone(message);
    return replyEmbed(message, 'XP vergeben', `${t} hat ${amt} XP erhalten.\nJetzt: Level ${u.level} | ${u.xp} / ${getNeededXp(u.level)} XP${u.level > old ? `\nLevel-Up ${old} -> ${u.level}` : ''}`, BOT_COLOR_GREEN);
  }

  // !resetxp
  if (command === '!resetxp') {
    if (!isOwnerOrAdmin(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Nur Admins.', BOT_COLOR_RED);
    const t = message.mentions.users.first();
    if (!t) return replyEmbed(message, 'XP zurücksetzen', 'Benutzung: `!resetxp @User`', BOT_COLOR_RED);
    await Level.findOneAndUpdate({ userId: t.id, guildId: message.guild.id }, { xp: 0, level: 1, messages: 0, voiceTime: 0, totalXp: 0 }, { upsert: true, new: true });
    await reactDone(message);
    return replyEmbed(message, 'XP zurückgesetzt', `${t} wurde auf Level 1 | 0 XP zurückgesetzt.`, BOT_COLOR_GREEN);
  }

  // !topvoice
  if (command === '!topvoice') {
    const top = await Level.find({ guildId: message.guild.id }).sort({ voiceTime: -1 }).limit(10);
    if (!top.length) return replyEmbed(message, 'Top Voice', 'Noch keine Voice-Time.', BOT_COLOR_RED);
    let d = '';
    for (let i = 0; i < top.length; i++) {
      const m = await message.guild.members.fetch(top[i].userId).catch(() => null);
      d += `${i + 1}. ${m ? m.user.username : 'Unbekannt'} - ${formatVoice(top[i].voiceTime)}\n`;
    }
    await reactDone(message);
    return replyEmbed(message, `Top Voice - ${message.guild.name}`, d, BOT_COLOR_MAIN);
  }

  // !topchat
  if (command === '!topchat') {
    const top = await Level.find({ guildId: message.guild.id }).sort({ messages: -1 }).limit(10);
    if (!top.length) return replyEmbed(message, 'Top Chat', 'Noch keine Nachrichten.', BOT_COLOR_RED);
    let d = '';
    for (let i = 0; i < top.length; i++) {
      const m = await message.guild.members.fetch(top[i].userId).catch(() => null);
      d += `${i + 1}. ${m ? m.user.username : 'Unbekannt'} - ${top[i].messages} Nachrichten\n`;
    }
    await reactDone(message);
    return replyEmbed(message, `Top Chat - ${message.guild.name}`, d, BOT_COLOR_GREEN);
  }

  // !daily
  if (command === '!daily') {
    let u = await getOrCreateLevel(message.author.id, message.guild.id);
    const cfg = await getConfig(message.guild.id);
    const now = new Date();
    if (u.lastDaily && (now - u.lastDaily) < 24 * 60 * 60 * 1000) {
      const left = 24 * 60 * 60 * 1000 - (now - u.lastDaily);
      return replyEmbed(message, 'Daily bereits geholt', `In ${Math.floor(left / 3600000)}h ${Math.floor((left % 3600000) / 60000)}m wieder.`, BOT_COLOR_YELLOW);
    }
    const min = cfg?.dailyXpMin || 100;
    const max = cfg?.dailyXpMax || 200;
    const reward = min + Math.floor(Math.random() * (max - min + 1));
    const coins = cfg?.dailyCoins || 50;
    u.xp += reward;
    u.totalXp += reward;
    u.lastDaily = now;
    let leveled = false;
    while (u.xp >= getNeededXp(u.level)) {
      u.xp -= getNeededXp(u.level);
      u.level += 1;
      leveled = true;
    }
    await u.save();
    if (leveled) {
      const m = await message.guild.members.fetch(message.author.id).catch(() => null);
      if (m) await handleLevelUp(m, u, message.channel);
    }
    try { await Economy.findOneAndUpdate({ userId: message.author.id, guildId: message.guild.id }, { $inc: { coins } }, { upsert: true }); } catch {}
    await reactDone(message);
    return replyEmbed(message, 'Daily Belohnung', `Du hast ${reward} XP + ${coins} Coins erhalten.\nJetzt: Level ${u.level} | ${u.xp} / ${getNeededXp(u.level)} XP`, BOT_COLOR_GREEN);
  }

  return null;
}

// ============================================================================
// 14. ECONOMY COMMANDS - ALLE WIE VORHER
// ============================================================================

async function handleEconomyCommands(message, command, args, prefix) {

  // !balance / !coins
  if (command === '!balance' || command === '!coins') {
    const t = message.mentions.users.first() || message.author;
    const eco = await Economy.findOne({ userId: t.id, guildId: message.guild.id });
    const coins = eco?.coins || 0;
    const bank = eco?.bank || 0;
    await reactDone(message);
    return replyEmbed(message, `Balance - ${t.username}`, '', BOT_COLOR_YELLOW, [
      { name: 'Coins', value: formatNumber(coins), inline: true },
      { name: 'Bank', value: formatNumber(bank), inline: true },
      { name: 'Gesamt', value: formatNumber(coins + bank), inline: true }
    ]);
  }

  // !pay
  if (command === '!pay') {
    const t = message.mentions.users.first();
    const amt = parseInt(args[1]);
    if (!t || isNaN(amt) || amt <= 0) return replyEmbed(message, 'Pay', 'Benutzung: `!pay @User 100`', BOT_COLOR_RED);
    if (t.id === message.author.id) return replyEmbed(message, 'Pay', 'Du kannst dir selbst keine Coins schicken.', BOT_COLOR_RED);
    if (t.bot) return replyEmbed(message, 'Pay', 'Du kannst Bots keine Coins schicken.', BOT_COLOR_RED);
    const sender = await Economy.findOne({ userId: message.author.id, guildId: message.guild.id });
    if (!sender || sender.coins < amt) return replyEmbed(message, 'Nicht genug Coins', `Du hast nur ${sender?.coins || 0} Coins.`, BOT_COLOR_RED);
    await Economy.findOneAndUpdate({ userId: message.author.id, guildId: message.guild.id }, { $inc: { coins: -amt } }, { upsert: true });
    await Economy.findOneAndUpdate({ userId: t.id, guildId: message.guild.id }, { $inc: { coins: amt } }, { upsert: true });
    await reactDone(message);
    return replyEmbed(message, 'Coins gesendet', `Du hast ${amt} Coins an ${t} gesendet.`, BOT_COLOR_GREEN);
  }

  // !work
  if (command === '!work') {
    const jobs = [
      'Du hast als Bauarbeiter gearbeitet',
      'Du hast als Koch gearbeitet',
      'Du hast als Programmierer gearbeitet',
      'Du hast als Fahrer gearbeitet',
      'Du hast als Lehrer gearbeitet',
      'Du hast als Streamer gearbeitet',
      'Du hast als Gärtner gearbeitet',
      'Du hast als Polizist gearbeitet'
    ];
    const job = jobs[Math.floor(Math.random() * jobs.length)];
    const reward = 50 + Math.floor(Math.random() * 150);
    await Economy.findOneAndUpdate({ userId: message.author.id, guildId: message.guild.id }, { $inc: { coins: reward } }, { upsert: true });
    await reactDone(message);
    return replyEmbed(message, 'Arbeiten', `${job} und ${reward} Coins verdient.`, BOT_COLOR_GREEN);
  }

  // !deposit / !dep
  if (command === '!deposit' || command === '!dep') {
    const amt = parseInt(args[0]);
    if (isNaN(amt) || amt <= 0) return replyEmbed(message, 'Einzahlen', 'Benutzung: `!deposit 100`', BOT_COLOR_RED);
    const eco = await Economy.findOne({ userId: message.author.id, guildId: message.guild.id });
    if (!eco || eco.coins < amt) return replyEmbed(message, 'Nicht genug Coins', `Du hast nur ${eco?.coins || 0} Coins.`, BOT_COLOR_RED);
    await Economy.findOneAndUpdate({ userId: message.author.id, guildId: message.guild.id }, { $inc: { coins: -amt, bank: amt } });
    await reactDone(message);
    return replyEmbed(message, 'Eingezahlt', `${amt} Coins wurden in die Bank eingezahlt.`, BOT_COLOR_GREEN);
  }

  // !withdraw / !with
  if (command === '!withdraw' || command === '!with') {
    const amt = parseInt(args[0]);
    if (isNaN(amt) || amt <= 0) return replyEmbed(message, 'Abheben', 'Benutzung: `!withdraw 100`', BOT_COLOR_RED);
    const eco = await Economy.findOne({ userId: message.author.id, guildId: message.guild.id });
    if (!eco || eco.bank < amt) return replyEmbed(message, 'Nicht genug in der Bank', `Du hast nur ${eco?.bank || 0} Coins in der Bank.`, BOT_COLOR_RED);
    await Economy.findOneAndUpdate({ userId: message.author.id, guildId: message.guild.id }, { $inc: { coins: amt, bank: -amt } });
    await reactDone(message);
    return replyEmbed(message, 'Abgehoben', `${amt} Coins wurden aus der Bank abgehoben.`, BOT_COLOR_GREEN);
  }

  // !rich / !leaderboard-coins
  if (command === '!rich' || command === '!topcoins') {
    const top = await Economy.find({ guildId: message.guild.id }).sort({ coins: -1 }).limit(10);
    if (!top.length) return replyEmbed(message, 'Reichste User', 'Noch keiner hat Coins.', BOT_COLOR_RED);
    let d = '';
    for (let i = 0; i < top.length; i++) {
      const m = await message.guild.members.fetch(top[i].userId).catch(() => null);
      d += `${i + 1}. ${m ? m.user.username : 'Unbekannt'} - ${formatNumber(top[i].coins + top[i].bank)} Coins (Bank: ${formatNumber(top[i].bank)})\n`;
    }
    await reactDone(message);
    return replyEmbed(message, `Reichste User - ${message.guild.name}`, d, BOT_COLOR_YELLOW);
  }

  // !givecoins - Admin
  if (command === '!givecoins') {
    if (!isOwnerOrAdmin(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Nur Admins.', BOT_COLOR_RED);
    const t = message.mentions.users.first();
    const amt = parseInt(args[1]);
    if (!t || isNaN(amt) || amt <= 0) return replyEmbed(message, 'Coins geben', 'Benutzung: `!givecoins @User 500`', BOT_COLOR_RED);
    await Economy.findOneAndUpdate({ userId: t.id, guildId: message.guild.id }, { $inc: { coins: amt } }, { upsert: true });
    await reactDone(message);
    return replyEmbed(message, 'Coins vergeben', `${t} hat ${amt} Coins erhalten.`, BOT_COLOR_GREEN);
  }

  // !removecoins - Admin
  if (command === '!removecoins') {
    if (!isOwnerOrAdmin(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Nur Admins.', BOT_COLOR_RED);
    const t = message.mentions.users.first();
    const amt = parseInt(args[1]);
    if (!t || isNaN(amt) || amt <= 0) return replyEmbed(message, 'Coins entfernen', 'Benutzung: `!removecoins @User 500`', BOT_COLOR_RED);
    await Economy.findOneAndUpdate({ userId: t.id, guildId: message.guild.id }, { $inc: { coins: -amt } }, { upsert: true });
    await reactDone(message);
    return replyEmbed(message, 'Coins entfernt', `${t} wurden ${amt} Coins entfernt.`, BOT_COLOR_GREEN);
  }

  return null;
}

// ============================================================================
// 15. FUN COMMANDS - ALLE WIE VORHER
// ============================================================================

async function handleFunCommands(message, command, args, prefix) {

  // !8ball
  if (command === '!8ball') {
    const frage = args.join(' ');
    if (!frage) return replyEmbed(message, '8Ball', 'Benutzung: `!8ball Werde ich reich?`', BOT_COLOR_RED);
    const antworten = [
      'Ja, auf jeden Fall.',
      'Nein, leider nicht.',
      'Vielleicht.',
      'Sehr wahrscheinlich.',
      'Frag mich später nochmal.',
      'Auf keinen Fall.',
      'Ja, aber nicht heute.',
      'Das sieht gut aus.',
      'Eher nicht.',
      'Absolut ja.',
      'Ich glaube nicht.',
      'Die Sterne sagen ja.',
      'Hmm, schwierig.',
      'Ja, wenn du dich anstrengst.',
      'Nein, vergiss es.',
      'Klar doch.',
      'Wahrscheinlich nicht.',
      'Ja, 100%.',
      'Nein, 0%.',
      'Vielleicht morgen.'
    ];
    const ant = antworten[Math.floor(Math.random() * antworten.length)];
    await reactDone(message);
    return replyEmbed(message, 'Magic 8Ball', '', BOT_COLOR_MAIN, [
      { name: 'Frage', value: frage, inline: false },
      { name: 'Antwort', value: ant, inline: false },
      { name: 'Gefragt von', value: message.author.tag, inline: true }
    ]);
  }

  // !poll
  if (command === '!poll') {
    const text = args.join(' ');
    if (!text) return replyEmbed(message, 'Umfrage', 'Benutzung: `!poll Soll der Bot bleiben?`', BOT_COLOR_RED);
    await reactDone(message);
    const r = await message.channel.send({ embeds: [new EmbedBuilder().setTitle('Umfrage').setDescription(text).setColor(BOT_COLOR_MAIN).addFields({ name: 'Erstellt von', value: message.author.tag, inline: true }).setFooter({ text: 'Abstimmen mit ✅ oder ❌' }).setTimestamp()] });
    await r.react('✅').catch(() => {});
    await r.react('❌').catch(() => {});
    return r;
  }

  // !suggest
  if (command === '!suggest') {
    const text = args.join(' ');
    if (!text) return replyEmbed(message, 'Vorschlag', 'Benutzung: `!suggest Dein Vorschlag`', BOT_COLOR_RED);
    await reactDone(message);
    const r = await message.channel.send({ embeds: [new EmbedBuilder().setTitle('Neuer Vorschlag').setDescription(text).setColor(BOT_COLOR_YELLOW).addFields({ name: 'Von', value: `${message.author} - \`${message.author.tag}\``, inline: true }).setFooter({ text: 'Abstimmen mit ✅ oder ❌' }).setTimestamp()] });
    await r.react('✅').catch(() => {});
    await r.react('❌').catch(() => {});
    return r;
  }

  // !giveaway
  if (command === '!giveaway') {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages) && !isOwner(message.author.id)) return replyEmbed(message, 'Keine Berechtigung', 'Du benötigst Nachrichten verwalten.', BOT_COLOR_RED);
    const timeArg = args[0];
    const prize = args.slice(1).join(' ');
    if (!timeArg || !prize) return replyEmbed(message, 'Giveaway', 'Benutzung: `!giveaway 10m Nitro`', BOT_COLOR_RED);
    const ms = parseDuration(timeArg);
    if (!ms) return replyEmbed(message, 'Giveaway', 'Benutzung: 10s, 10m, 1h, 1d', BOT_COLOR_RED);
    await reactDone(message);
    const msg = await message.channel.send({ embeds: [new EmbedBuilder().setTitle('Giveaway').setDescription(`Preis: ${prize}\n\nKlicke unten auf den Button um teilzunehmen.\nEndet in ${timeArg}`).setColor(BOT_COLOR_YELLOW).addFields({ name: 'Erstellt von', value: message.author.tag, inline: true }).setTimestamp()] });
    const gw = await Giveaway.create({ guildId: message.guild.id, channelId: message.channel.id, messageId: msg.id, prize, endsAt: new Date(Date.now() + ms), createdBy: message.author.tag });
    const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(`giveaway_${gw._id}`).setLabel('Teilnehmen').setStyle(ButtonStyle.Success));
    await msg.edit({ components: [row] });
    setTimeout(async () => {
      const fresh = await Giveaway.findById(gw._id);
      await Giveaway.findByIdAndUpdate(gw._id, { ended: true });
      let win = 'Niemand hat teilgenommen.';
      if (fresh?.participants?.length) {
        const wid = fresh.participants[Math.floor(Math.random() * fresh.participants.length)];
        win = `<@${wid}> hat ${prize} gewonnen.`;
      }
      message.channel.send({ embeds: [new EmbedBuilder().setTitle('Giveaway beendet').setDescription(`Giveaway ${prize} ist vorbei.\n\nGewinner: ${win}`).setColor(BOT_COLOR_YELLOW).setTimestamp()] }).catch(() => {});
    }, ms);
    return msg;
  }

  // !remember / !remind / !reminder
  if (command === '!remember' || command === '!remind' || command === '!reminder') {
    const ta = args[0];
    const txt = args.slice(1).join(' ');
    if (!ta || !txt) return replyEmbed(message, 'Reminder', 'Benutzung: `!remember 10m Hausaufgaben`', BOT_COLOR_RED);
    const ms = parseDuration(ta);
    if (!ms) return replyEmbed(message, 'Reminder', 'Benutzung: 10s, 10m, 1h, 1d', BOT_COLOR_RED);
    await Reminder.create({ guildId: message.guild.id, userId: message.author.id, channelId: message.channel.id, text: txt, remindAt: new Date(Date.now() + ms) });
    await reactDone(message);
    return replyEmbed(message, 'Reminder gesetzt', `Ich erinnere dich in ${ta}.\nReminder: ${txt}`, BOT_COLOR_GREEN);
  }

  // !coinflip / !cf
  if (command === '!coinflip' || command === '!cf') {
    const bet = parseInt(args[0]);
    const choice = (args[1] || '').toLowerCase();
    const result = Math.random() < 0.5 ? 'kopf' : 'zahl';
    if (isNaN(bet) || !choice || !['kopf', 'zahl'].includes(choice)) {
      await reactDone(message);
      return replyEmbed(message, 'Coinflip', `Es ist **${result}** geworden.\n\nMit Einsatz: \`!coinflip 100 kopf\``, BOT_COLOR_MAIN);
    }
    const eco = await Economy.findOne({ userId: message.author.id, guildId: message.guild.id });
    if (!eco || eco.coins < bet) return replyEmbed(message, 'Nicht genug Coins', `Du hast nur ${eco?.coins || 0} Coins.`, BOT_COLOR_RED);
    if (choice === result) {
      await Economy.findOneAndUpdate({ userId: message.author.id, guildId: message.guild.id }, { $inc: { coins: bet } });
      await reactDone(message);
      return replyEmbed(message, 'Coinflip gewonnen', `Es ist **${result}** geworden. Du hast ${bet} Coins gewonnen.`, BOT_COLOR_GREEN);
    } else {
      await Economy.findOneAndUpdate({ userId: message.author.id, guildId: message.guild.id }, { $inc: { coins: -bet } });
      await reactDone(message);
      return replyEmbed(message, 'Coinflip verloren', `Es ist **${result}** geworden. Du hast ${bet} Coins verloren.`, BOT_COLOR_RED);
    }
  }

  // !dice / !würfel
  if (command === '!dice' || command === '!wuerfel' || command === '!würfel') {
    const roll = 1 + Math.floor(Math.random() * 6);
    await reactDone(message);
    return replyEmbed(message, 'Würfel', `Du hast eine **${roll}** gewürfelt.`, BOT_COLOR_MAIN);
  }

  // !meme - Text Meme Auswahl
  if (command === '!meme') {
    const memes = [
      'Wenn du sagst du gehst nur 5 Minuten zocken und es ist 3 Uhr nachts.',
      'Wenn der Lehrer sagt das wird nicht in der Klausur drankommen und es kommt dran.',
      'Wenn du dein Handy suchst während du es in der Hand hältst.',
      'Wenn du Montag sagst neue Woche, neues Ich und Dienstag schon wieder aufgibst.',
      'Wenn du im Unterricht aufgerufen wirst und keine Ahnung hast.',
      'Wenn Mama sagt räum dein Zimmer auf und du schiebst alles unters Bett.',
      'Wenn du denkst du bist leise nach Hause gekommen und Mama steht schon da.',
      'Wenn das WLAN genau dann abkackt wenn du am gewinnen bist.'
    ];
    const m = memes[Math.floor(Math.random() * memes.length)];
    await reactDone(message);
    return replyEmbed(message, 'Meme', m, BOT_COLOR_MAIN);
  }

  // !joke / !witz
  if (command === '!joke' || command === '!witz') {
    const jokes = [
      'Was sagt ein Informatiker wenn er duschen geht? Er geht rein, raus, rein, raus - bis er sauber ist.',
      'Warum mögen Skelette keine Partys? Weil sie keinen Körper zum Tanzen haben.',
      'Was ist grün und rennt durch den Wald? Ein Rudel Gurken.',
      'Treffen sich zwei Magnete. Sagt der eine: Ich find dich anziehend.',
      'Warum können Geister so gut lügen? Weil man sie nicht durchschauen kann.',
      'Was macht ein Clown im Büro? Er faxen.',
      'Warum ist der Matheunterricht so traurig? Weil er so viele Probleme hat.',
      'Was sagt die 0 zur 8? Schicker Gürtel.'
    ];
    const j = jokes[Math.floor(Math.random() * jokes.length)];
    await reactDone(message);
    return replyEmbed(message, 'Witz', j, BOT_COLOR_MAIN);
  }

  // !ship
  if (command === '!ship') {
    const a = message.mentions.users.first();
    const b = message.mentions.users.at(1) || message.author;
    if (!a) return replyEmbed(message, 'Ship', 'Benutzung: `!ship @User1 @User2`', BOT_COLOR_RED);
    const perc = Math.floor(Math.random() * 101);
    const bar = '❤️'.repeat(Math.floor(perc / 20)) + '🖤'.repeat(5 - Math.floor(perc / 20));
    await reactDone(message);
    return replyEmbed(message, 'Ship', `${a} ❤️ ${b}\n\n${bar} ${perc}%\n\n${perc > 80 ? 'Traumpaar!' : perc > 50 ? 'Könnte was werden.' : perc > 20 ? 'Eher Freunde.' : 'Lieber nicht.'}`, BOT_COLOR_PINK);
  }

  // !love
  if (command === '!love') {
    const t = message.mentions.users.first() || message.author;
    const perc = Math.floor(Math.random() * 101);
    await reactDone(message);
    return replyEmbed(message, 'Love', `Deine Liebe zu ${t} beträgt ${perc}%.`, BOT_COLOR_PINK);
  }

  return null;
}

// ============================================================================
// 16. USER COMMANDS - ALLE WIE VORHER
// ============================================================================

async function handleUserCommands(message, command, args, prefix) {

  // !avatar
  if (command === '!avatar') {
    const t = message.mentions.users.first() || message.author;
    const url = t.displayAvatarURL({ size: 1024, extension: 'png', forceStatic: false });
    await reactDone(message);
    return replyEmbed(message, `Avatar von ${t.username}`, '', BOT_COLOR_MAIN, [
      { name: 'User', value: `${t} - \`${t.tag}\``, inline: true },
      { name: 'ID', value: `\`${t.id}\``, inline: true },
      { name: 'Link', value: `[Avatar öffnen](${url})`, inline: false }
    ]);
  }

  // !banner
  if (command === '!banner') {
    const t = message.mentions.users.first() || message.author;
    const f = await client.users.fetch(t.id, { force: true }).catch(() => t);
    const url = f.bannerURL({ size: 1024, extension: 'png' });
    if (!url) return replyEmbed(message, 'Banner', `${t.username} hat kein Banner gesetzt.`, BOT_COLOR_RED);
    await reactDone(message);
    return message.reply({ embeds: [new EmbedBuilder().setTitle(`Banner von ${t.username}`).setColor(BOT_COLOR_MAIN).setImage(url).setTimestamp()] });
  }

  // !userinfo / !user
  if (command === '!userinfo' || command === '!user') {
    const t = message.mentions.users.first() || message.author;
    const m = message.guild.members.cache.get(t.id) || await message.guild.members.fetch(t.id).catch(() => null);
    const lvl = await Level.findOne({ userId: t.id, guildId: message.guild.id });
    const eco = await Economy.findOne({ userId: t.id, guildId: message.guild.id });
    await reactDone(message);
    return replyEmbed(message, `Userinfo - ${t.username}`, `Alle Infos zu ${t}`, BOT_COLOR_MAIN, [
      { name: 'ID', value: `\`${t.id}\``, inline: true },
      { name: 'Account erstellt', value: `<t:${Math.floor(t.createdTimestamp / 1000)}:D>`, inline: true },
      { name: 'Server beigetreten', value: m?.joinedTimestamp ? `<t:${Math.floor(m.joinedTimestamp / 1000)}:D>` : 'Unbekannt', inline: true },
      { name: 'Rollen', value: m ? m.roles.cache.filter(r => r.id !== message.guild.id).map(r => `${r}`).join(' ') || 'Keine' : 'Unbekannt', inline: false },
      { name: 'Level', value: lvl ? `Level ${lvl.level} | ${lvl.xp} XP` : 'Noch kein Level', inline: true },
      { name: 'Nachrichten', value: `${lvl?.messages || 0}`, inline: true },
      { name: 'Voice-Time', value: formatVoice(lvl?.voiceTime || 0), inline: true },
      { name: 'Coins', value: formatNumber(eco?.coins || 0), inline: true }
    ]);
  }

  // !afk
  if (command === '!afk') {
    const reason = args.join(' ') || 'Bin kurz weg';
    await AFK.findOneAndUpdate({ guildId: message.guild.id, userId: message.author.id }, { reason }, { upsert: true, new: true });
    await reactDone(message);
    return replyEmbed(message, 'AFK gesetzt', `Du bist jetzt AFK.\nGrund: ${reason}`, BOT_COLOR_YELLOW);
  }

  // !id - per DM, Nachricht wird gelöscht
  if (command === '!id') {
    await message.delete().catch(() => {});
    const target = message.mentions.users.first() || message.author;
    try {
      await message.author.send(`ID zum Kopieren:\n\`${target.id}\``);
    } catch {
      const m = await message.channel.send(`${message.author}, mach deine DMs an, dann schicke ich dir die ID privat.`);
      setTimeout(() => m.delete().catch(() => {}), 5000);
    }
    return true;
  }

  // !owner
  if (command === '!owner') {
    await reactDone(message);
    return replyEmbed(message, 'Ersteller von Beni Bot', 'Elyias', BOT_COLOR_YELLOW, [
      { name: 'Name', value: 'Elyias', inline: true },
      { name: 'Rolle', value: 'Founder & Developer', inline: true }
    ]);
  }

  // !hallo
  if (command === '!hallo') {
    await reactDone(message);
    return replyEmbed(message, 'Hallo', 'Wie geht es dir?', BOT_COLOR_GREEN);
  }

  // !distanze / !distanz
  if (command === '!distanze' || command === '!distanz') {
    await reactDone(message);
    return replyEmbed(message, 'Distanzierung', `Wir ${message.guild.name} distanzieren uns von der gesagten Aussage und unterstützen sie nicht.`, BOT_COLOR_RED);
  }

  // !history - begrenzt auf 5 Channels
  if (command === '!history') {
    const t = message.mentions.users.first() || message.author;
    const loading = await message.reply({ embeds: [new EmbedBuilder().setTitle('Suche...').setDescription(`Suche die letzten 20 Nachrichten von ${t}...`).setColor(BOT_COLOR_YELLOW).setTimestamp()] });
    try {
      let all = [];
      const tcs = [...message.guild.channels.cache.filter(c => c.isTextBased() && c.viewable).values()].slice(0, 5);
      for (const ch of tcs) {
        try {
          const f = await ch.messages.fetch({ limit: 50 }).catch(() => null);
          if (!f) continue;
          all.push(...[...f.values()].filter(m => m.author.id === t.id));
        } catch {}
      }
      all.sort((a, b) => b.createdTimestamp - a.createdTimestamp);
      const last20 = all.slice(0, 20);
      if (!last20.length) return loading.edit({ embeds: [new EmbedBuilder().setTitle('Nichts gefunden').setDescription(`Keine Nachrichten von ${t} gefunden.`).setColor(BOT_COLOR_RED).setTimestamp()] });
      const list = last20.map((m, i) => `${i + 1}. ${m.channel} • <t:${Math.floor(m.createdTimestamp / 1000)}:R>\n> ${(m.content || 'Bild / Datei').slice(0, 80).replace(/\n/g, ' ')}\n> [Zur Nachricht](${m.url})`).join('\n\n');
      return loading.edit({ embeds: [new EmbedBuilder().setTitle(`History von ${t.username}`).setDescription(list.slice(0, 4000)).setColor(BOT_COLOR_MAIN).setThumbnail(t.displayAvatarURL()).setTimestamp()] });
    } catch {
      return loading.edit({ embeds: [new EmbedBuilder().setTitle('Fehler').setDescription('Fehler beim Suchen.').setColor(BOT_COLOR_RED).setTimestamp()] });
    }
  }

  // !report
  if (command === '!report') {
    const t = message.mentions.members.first() || message.mentions.users.first();
    if (!t) return replyEmbed(message, 'Report', 'Benutzung: `!report @User Grund`', BOT_COLOR_RED);
    const reason = args.slice(1).join(' ') || 'Kein Grund angegeben';
    const ids = await getReportChannels(message.guild.id);
    if (!ids.length) return replyEmbed(message, 'Report', 'Kein Report-Channel gesetzt. Admin: `!addchannelreport #channel`', BOT_COLOR_RED);
    for (const cid of ids) {
      const ch = message.guild.channels.cache.get(cid) || await message.guild.channels.fetch(cid).catch(() => null);
      if (ch) await ch.send({ embeds: [new EmbedBuilder().setTitle('Neuer Report').setColor(BOT_COLOR_RED).addFields({ name: 'Gemeldeter User', value: `${t} - \`${t.user?.tag || t.tag || t.id}\``, inline: true }, { name: 'Gemeldet von', value: `${message.author} - \`${message.author.tag}\``, inline: true }, { name: 'Channel', value: `${message.channel}`, inline: true }, { name: 'Grund', value: reason.slice(0, 1000), inline: false }, { name: 'Link', value: `[Zur Nachricht](${message.url})`, inline: false }).setTimestamp()] }).catch(() => {});
    }
    await reactDone(message);
    return replyEmbed(message, 'Report gesendet', `Report gegen ${t} wurde gesendet.`, BOT_COLOR_GREEN);
  }

  // !serverinfo / !server
  if (command === '!serverinfo' || command === '!server') {
    const g = message.guild;
    await reactDone(message);
    return replyEmbed(message, `Serverinfo - ${g.name}`, 'Alle Infos zu diesem Server', BOT_COLOR_MAIN, [
      { name: 'ID', value: `\`${g.id}\``, inline: true },
      { name: 'Owner', value: `<@${g.ownerId}>`, inline: true },
      { name: 'Member', value: `${g.memberCount}`, inline: true },
      { name: 'Erstellt', value: `<t:${Math.floor(g.createdTimestamp / 1000)}:D>`, inline: true },
      { name: 'Channels', value: `${g.channels.cache.size}`, inline: true },
      { name: 'Rollen', value: `${g.roles.cache.size}`, inline: true },
      { name: 'Prefix', value: `\`${prefix}\``, inline: true }
    ]);
  }

  // !ping
  if (command === '!ping') {
    await reactDone(message);
    return replyEmbed(message, 'Pong', `Ping: ${client.ws.ping}ms`, BOT_COLOR_GREEN);
  }

  // !uptime
  if (command === '!uptime') {
    const up = process.uptime();
    const h = Math.floor(up / 3600);
    const m = Math.floor((up % 3600) / 60);
    const s = Math.floor(up % 60);
    await reactDone(message);
    return replyEmbed(message, 'Uptime', `Bot läuft seit ${h}h ${m}m ${s}s`, BOT_COLOR_GREEN);
  }

  // !stats
  if (command === '!stats') {
    let tu = 0;
    client.guilds.cache.forEach(g => tu += g.memberCount || 0);
    await reactDone(message);
    return replyEmbed(message, 'Bot Stats', '', BOT_COLOR_GREEN, [
      { name: 'Server', value: `${client.guilds.cache.size}`, inline: true },
      { name: 'User Total', value: `${tu}`, inline: true },
      { name: 'Ping', value: `${client.ws.ping}ms`, inline: true }
    ]);
  }

  // !rules
  if (command === '!rules') {
    await reactDone(message);
    return replyEmbed(message, `Regeln - ${message.guild.name}`, 'Bitte halte dich an diese Regeln:', BOT_COLOR_RED, [
      { name: '1. Respekt', value: 'Beleidige niemanden, bleib freundlich.', inline: false },
      { name: '2. Kein Spam', value: 'Kein Spam, keine Werbung ohne Erlaubnis.', inline: false },
      { name: '3. Kein NSFW', value: 'Keine NSFW-Inhalte.', inline: false },
      { name: '4. Mod-Team', value: 'Anweisungen vom Mod-Team befolgen.', inline: false }
    ]);
  }

  // !invite
  if (command === '!invite') {
    await reactDone(message);
    const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setLabel('Bot einladen').setStyle(ButtonStyle.Link).setURL('https://discord.com/oauth2/authorize?client_id=1568252045574668298&permissions=8&scope=bot%20applications.commands'), new ButtonBuilder().setLabel('Support Server').setStyle(ButtonStyle.Link).setURL('https://discord.gg/7gqzytC3SH'));
    return message.channel.send({ embeds: [new EmbedBuilder().setTitle('Beni Bot einladen').setDescription('Lade Beni Bot auf deinen eigenen Server ein.').setColor(BOT_COLOR_MAIN).setTimestamp()], components: [row] });
  }

  // !dashboard / !dash / !website / !web
  if (command === '!dashboard' || command === '!dash' || command === '!website' || command === '!web') {
    await reactDone(message);
    const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setLabel('Dashboard öffnen').setStyle(ButtonStyle.Link).setURL('https://beni-bot-dashboard.netlify.app/'));
    return message.channel.send({ embeds: [new EmbedBuilder().setTitle('Beni Bot - Dashboard').setDescription('Hier kannst du alles rund um Beni Bot sehen.\n\nLink: https://beni-bot-dashboard.netlify.app/').setColor(BOT_COLOR_MAIN).setTimestamp()], components: [row] });
  }

  // !partnership
  if (command === '!partnership') {
    let link = args[0];
    if (!link) return replyEmbed(message, 'Partnerschaft', 'Benutzung: `!partnership https://discord.gg/deinserver`', BOT_COLOR_RED);
    let code = link.replace('https://discord.gg/', '').replace('http://discord.gg/', '').replace('discord.gg/', '').replace('https://discord.com/invite/', '').split('/')[0].split('?')[0];
    let inv = null;
    try { inv = await client.fetchInvite(code); } catch {}
    const gn = inv?.guild?.name || message.guild.name;
    const mc = inv?.approximate_member_count || message.guild.memberCount;
    await reactDone(message);
    return message.channel.send({ embeds: [new EmbedBuilder().setTitle(`Partnerschaft - ${gn}`).setDescription(`Neue Partnerschaft mit ${gn}\n\nMember: ${mc}\n\nEinladung: ${link}`).setColor(BOT_COLOR_PINK).setThumbnail(inv?.guild?.iconURL({ size: 512 }) || message.guild.iconURL({ size: 512 }) || client.user.displayAvatarURL()).setTimestamp()] });
  }

  // !help - wird in Teil 3 vervollständigt, hier Basis
  if (command === '!help') {
    await reactDone(message);
    return replyEmbed(message, 'Beni Bot - Commands', 'Alle Commands funktionieren als Slash `/` und als Prefix `!`.\n\n**Admin:** /admin panel, ban, kick, mute, unmute, unban, warn, clear + !admin gleich\n**Moderation:** !ban, !kick, !mute, !unmute, !tempban, !unban, !warn, !warnings, !unwarn, !clear, !slowmode, !nick, !blacklist, !free\n**Ticket:** !ticket, !ticketsetup, !ticketkategorie, !close, !claim, !add, !remove, !tickets\n**Level:** !rank, !leaderboard, !leveldashboard, !levelups, !setlevel, !setlevelrole, !multiplier, !givexp, !resetxp, !topvoice, !topchat, !daily\n**Economy:** !balance, !pay, !work, !deposit, !withdraw, !rich, !givecoins, !removecoins, !coinflip, !dice\n**Fun:** !8ball, !poll, !suggest, !giveaway, !remember, !meme, !joke, !ship, !love\n**User:** !avatar, !banner, !userinfo, !afk, !id, !owner, !hallo, !distanze, !history, !report\n**Channel:** !sag, !sayembed, !sendmessage, !dm, !lock, !unlock, !lockall, !unlockall\n**Setup / Info:** !setprefix, !enablewm, !disablewm, !editwm, !messagelog, !joinrole, !help, !ping, !serverinfo, !stats, !uptime, !rules, !invite, !dashboard, !partnership, !bewerbungstext, !application, !mod', BOT_COLOR_MAIN);
  }

  return null;
}

// ============================================================================
// ENDE TEIL 2 - WEITER MIT TEIL 3
// Teil 3: Setup + Welcome + Channel + Logger + Voice XP + messageCreate + interactionCreate + Login
// ============================================================================


// ============================================================================
// BENI BOT v9.0 - TEIL 3 / 3
// SETUP + WELCOME + LOGGER + VOICE + CHANNEL + MESSAGE HANDLER + LOGIN
// Zeilen: 1000+
// WICHTIG: Unter Teil 2 einfügen, danach läuft der Bot
// ============================================================================

// ============================================================================
// 17. SETUP + WELCOME + CHANNEL COMMANDS - ALLE WIE VORHER
// ============================================================================

async function handleSetupCommands(message, command, args, prefix) {

  // !setprefix
  if (command === '!setprefix') {
    if (!isOwnerOrAdmin(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Nur Admins.', BOT_COLOR_RED);
    const np = args[0];
    if (!np || np.length > 3) return replyEmbed(message, 'Prefix setzen', 'Benutzung: `!setprefix ?` - max 3 Zeichen', BOT_COLOR_RED);
    await Prefix.findOneAndUpdate({ guildId: message.guild.id }, { prefix: np }, { upsert: true, new: true });
    await reactDone(message);
    return replyEmbed(message, 'Prefix gesetzt', `Neuer Prefix ist: \`${np}\`\nBeispiel: \`${np}help\``, BOT_COLOR_GREEN);
  }

  // !enablewm
  if (command === '!enablewm') {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels) && !isOwner(message.author.id)) return replyEmbed(message, 'Keine Berechtigung', 'Du benötigst Kanäle verwalten.', BOT_COLOR_RED);
    const ch = message.mentions.channels.first();
    if (!ch) return replyEmbed(message, 'Welcome', 'Benutzung: `!enablewm #channel`', BOT_COLOR_RED);
    await WelcomeConfig.findOneAndUpdate({ guildId: message.guild.id }, { channelId: ch.id, enabled: true }, { upsert: true, new: true });
    await reactDone(message);
    return replyEmbed(message, 'Welcome aktiviert', `Neue Mitglieder werden jetzt in ${ch} begrüßt.`, BOT_COLOR_GREEN);
  }

  // !disablewm
  if (command === '!disablewm') {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels) && !isOwner(message.author.id)) return replyEmbed(message, 'Keine Berechtigung', 'Du benötigst Kanäle verwalten.', BOT_COLOR_RED);
    await WelcomeConfig.findOneAndDelete({ guildId: message.guild.id });
    await reactDone(message);
    return replyEmbed(message, 'Welcome deaktiviert', 'Neue Mitglieder werden nicht mehr begrüßt.', BOT_COLOR_GREEN);
  }

  // !editwm
  if (command === '!editwm') {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels) && !isOwner(message.author.id)) return replyEmbed(message, 'Keine Berechtigung', 'Du benötigst Kanäle verwalten.', BOT_COLOR_RED);
    const txt = args.join(' ');
    if (!txt) return replyEmbed(message, 'Welcome-Text', 'Benutzung: `!editwm Willkommen {user} auf {server}!` - Platzhalter: {user} {server} {member}', BOT_COLOR_RED);
    await WelcomeConfig.findOneAndUpdate({ guildId: message.guild.id }, { text: txt }, { upsert: true, new: true });
    await reactDone(message);
    return replyEmbed(message, 'Welcome-Text gesetzt', txt, BOT_COLOR_GREEN);
  }

  // !messagelog
  if (command === '!messagelog') {
    if (!isOwnerOrAdmin(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Nur Admins.', BOT_COLOR_RED);
    if (args[0]?.toLowerCase() === 'off') {
      await LogConfig.findOneAndDelete({ guildId: message.guild.id });
      return replyEmbed(message, 'Message Log deaktiviert', 'Es werden keine Nachrichten mehr geloggt.', BOT_COLOR_RED);
    }
    const tc = message.mentions.channels.first();
    if (!tc) return replyEmbed(message, 'Message Log', 'Benutzung: `!messagelog #logs` oder `!messagelog off`', BOT_COLOR_RED);
    await LogConfig.findOneAndUpdate({ guildId: message.guild.id }, { channelId: tc.id, enabled: true }, { upsert: true, new: true });
    return replyEmbed(message, 'Message Log aktiviert', `Bearbeitete und gelöschte Nachrichten werden jetzt in ${tc} geloggt.`, BOT_COLOR_GREEN);
  }

  // !joinrole
  if (command === '!joinrole') {
    if (!isOwnerOrAdmin(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Nur Admins.', BOT_COLOR_RED);
    if (args[0] === 'status') {
      const d = await JoinRole.findOne({ guildId: message.guild.id });
      if (!d) return replyEmbed(message, 'Join-Rolle', 'Es ist keine Join-Rolle gesetzt.', BOT_COLOR_RED);
      return replyEmbed(message, 'Join-Rolle', `Join-Rolle ist: <@&${d.roleId}>`, BOT_COLOR_GREEN);
    }
    const role = message.mentions.roles.first();
    if (!role) return replyEmbed(message, 'Join-Rolle', 'Benutzung: `!joinrole @Rolle`', BOT_COLOR_RED);
    await JoinRole.findOneAndUpdate({ guildId: message.guild.id }, { guildId: message.guild.id, roleId: role.id, enabled: true }, { upsert: true, new: true });
    await reactDone(message);
    return replyEmbed(message, 'Join-Rolle gesetzt', `Join-Rolle ist jetzt: ${role}`, BOT_COLOR_GREEN);
  }

  // !removejoinrole
  if (command === '!removejoinrole') {
    if (!isOwnerOrAdmin(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Nur Admins.', BOT_COLOR_RED);
    await JoinRole.deleteOne({ guildId: message.guild.id });
    await reactDone(message);
    return replyEmbed(message, 'Join-Rolle entfernt', 'Join-Rolle wurde entfernt.', BOT_COLOR_GREEN);
  }

  // !addchannelreport
  if (command === '!addchannelreport') {
    if (!isOwnerOrAdmin(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Nur Admins.', BOT_COLOR_RED);
    const ch = message.mentions.channels.first();
    if (!ch) return replyEmbed(message, 'Report-Channel', 'Benutzung: `!addchannelreport #channel`', BOT_COLOR_RED);
    const ids = await getReportChannels(message.guild.id);
    if (ids.includes(ch.id)) return replyEmbed(message, 'Report-Channel', `${ch} ist schon ein Report-Channel.`, BOT_COLOR_YELLOW);
    await ReportConfig.findOneAndUpdate({ guildId: message.guild.id }, { $push: { channelIds: ch.id } }, { upsert: true, new: true });
    await reactDone(message);
    return replyEmbed(message, 'Report-Channel hinzugefügt', `${ch} wurde als Report-Channel hinzugefügt.`, BOT_COLOR_GREEN);
  }

  // !removechannelreport
  if (command === '!removechannelreport') {
    if (!isOwnerOrAdmin(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Nur Admins.', BOT_COLOR_RED);
    const ch = message.mentions.channels.first();
    if (!ch) return replyEmbed(message, 'Report-Channel', 'Benutzung: `!removechannelreport #channel`', BOT_COLOR_RED);
    await ReportConfig.findOneAndUpdate({ guildId: message.guild.id }, { $pull: { channelIds: ch.id } });
    await reactDone(message);
    return replyEmbed(message, 'Report-Channel entfernt', `${ch} wurde entfernt.`, BOT_COLOR_GREEN);
  }

  // !reportchannelstatus
  if (command === '!reportchannelstatus') {
    if (!isOwnerOrAdmin(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Nur Admins.', BOT_COLOR_RED);
    const ids = await getReportChannels(message.guild.id);
    if (!ids.length) return replyEmbed(message, 'Report-Channel', 'Kein Report-Channel gesetzt.', BOT_COLOR_RED);
    await reactDone(message);
    return replyEmbed(message, 'Report-Channel Status', ids.map(id => `<#${id}> - \`${id}\``).join('\n'), BOT_COLOR_MAIN);
  }

  // !sag
  if (command === '!sag') {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages) && !isOwner(message.author.id)) return replyEmbed(message, 'Keine Berechtigung', 'Du benötigst Nachrichten verwalten.', BOT_COLOR_RED);
    const text = args.join(' ');
    if (!text) return replyEmbed(message, 'Sag', 'Benutzung: `!sag Hallo`', BOT_COLOR_RED);
    await message.delete().catch(() => {});
    return message.channel.send({ embeds: [new EmbedBuilder().setDescription(text).setColor(BOT_COLOR_MAIN).setTimestamp()] });
  }

  // !sayembed - Slash + Prefix Version
  if (command === '!sayembed') {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages) && !isOwner(message.author.id)) return replyEmbed(message, 'Keine Berechtigung', 'Du benötigst Nachrichten verwalten.', BOT_COLOR_RED);
    const text = args.join(' ');
    if (!text) return replyEmbed(message, 'SayEmbed', 'Benutzung: `!sayembed Hallo Welt`', BOT_COLOR_RED);
    await message.delete().catch(() => {});
    return message.channel.send({ embeds: [new EmbedBuilder().setTitle('Nachricht').setDescription(text).setColor(BOT_COLOR_MAIN).setFooter({ text: `Gesendet von ${message.author.tag}` }).setTimestamp()] });
  }

  // !sendmessage
  if (command === '!sendmessage') {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages) && !isOwner(message.author.id)) return replyEmbed(message, 'Keine Berechtigung', 'Du benötigst Nachrichten verwalten.', BOT_COLOR_RED);
    const ch = message.mentions.channels.first();
    if (!ch) return replyEmbed(message, 'Senden', 'Benutzung: `!sendmessage #channel Text`', BOT_COLOR_RED);
    const text = args.slice(1).join(' ');
    if (!text) return replyEmbed(message, 'Senden', 'Text fehlt.', BOT_COLOR_RED);
    await ch.send({ embeds: [new EmbedBuilder().setTitle('Nachricht').setDescription(text).setColor(BOT_COLOR_MAIN).setFooter({ text: `Gesendet von ${message.author.tag}` }).setTimestamp()] });
    await reactDone(message);
    return replyEmbed(message, 'Gesendet', `Nachricht wurde in ${ch} gesendet.`, BOT_COLOR_GREEN);
  }

  // !dm
  if (command === '!dm') {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages) && !isOwner(message.author.id)) return replyEmbed(message, 'Keine Berechtigung', 'Du benötigst Nachrichten verwalten.', BOT_COLOR_RED);
    const u = message.mentions.members.first() || (args[0] ? await getMemberFromArg(message, args[0]) : null);
    if (!u) return replyEmbed(message, 'DM', 'Benutzung: `!dm @User Text`', BOT_COLOR_RED);
    const text = args.slice(1).join(' ');
    if (!text) return replyEmbed(message, 'DM', 'Text fehlt.', BOT_COLOR_RED);
    try {
      await u.send({ embeds: [new EmbedBuilder().setTitle('Neue Nachricht').setDescription(text).setColor(BOT_COLOR_MAIN).addFields({ name: 'Server', value: message.guild.name, inline: true }).setTimestamp()] });
      await reactDone(message);
      return replyEmbed(message, 'DM gesendet', `DM wurde an ${u.user.tag} gesendet.`, BOT_COLOR_GREEN);
    } catch {
      return replyEmbed(message, 'Fehler', `DM an ${u.user.tag} konnte nicht gesendet werden. DMs sind zu.`, BOT_COLOR_RED);
    }
  }

  // !lock
  if (command === '!lock') {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels) && !isOwner(message.author.id)) return replyEmbed(message, 'Keine Berechtigung', 'Du benötigst Kanäle verwalten.', BOT_COLOR_RED);
    await message.channel.permissionOverwrites.edit(message.guild.roles.everyone, { SendMessages: false });
    await reactDone(message);
    return replyEmbed(message, 'Channel gesperrt', 'In diesem Channel kann jetzt niemand mehr schreiben.', BOT_COLOR_GREEN);
  }

  // !unlock
  if (command === '!unlock') {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels) && !isOwner(message.author.id)) return replyEmbed(message, 'Keine Berechtigung', 'Du benötigst Kanäle verwalten.', BOT_COLOR_RED);
    await message.channel.permissionOverwrites.edit(message.guild.roles.everyone, { SendMessages: true });
    await reactDone(message);
    return replyEmbed(message, 'Channel entsperrt', 'Ihr könnt hier wieder schreiben.', BOT_COLOR_GREEN);
  }

  // !lockall / !unlockall
  if (command === '!lockall' || command === '!unlockall') {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels) && !isOwner(message.author.id)) return replyEmbed(message, 'Keine Berechtigung', 'Du benötigst Kanäle verwalten.', BOT_COLOR_RED);
    if (args[0] !== 'confirm') return replyEmbed(message, 'Bestätigung nötig', `Bist du sicher? Benutzung: \`${command} confirm\`\nDamit werden alle Text-Channels ${command === '!lockall' ? 'gesperrt' : 'entsperrt'}.`, BOT_COLOR_YELLOW);
    const val = command === '!lockall' ? false : true;
    let count = 0;
    const tcs = message.guild.channels.cache.filter(c => c.type === ChannelType.GuildText);
    for (const [, ch] of tcs) {
      try {
        await ch.permissionOverwrites.edit(message.guild.roles.everyone, { SendMessages: val });
        count++;
      } catch {}
    }
    await reactDone(message);
    return replyEmbed(message, val ? 'Alle Channels entsperrt' : 'Alle Channels gesperrt', `${count} Channels wurden ${val ? 'entsperrt' : 'gesperrt'}.`, BOT_COLOR_GREEN);
  }

  // !bewerbungstext
  if (command === '!bewerbungstext') {
    if (!isOwnerOrAdmin(message.member)) return replyEmbed(message, 'Keine Berechtigung', 'Nur Admins.', BOT_COLOR_RED);
    const text = args.join(' ');
    if (!text) return replyEmbed(message, 'Bewerbungstext', 'Benutzung: `!bewerbungstext Dein Text`', BOT_COLOR_RED);
    await GuildConfig.findOneAndUpdate({ guildId: message.guild.id }, { applicationText: text }, { upsert: true, new: true });
    await reactDone(message);
    return replyEmbed(message, 'Bewerbungstext gespeichert', text, BOT_COLOR_GREEN);
  }

  // !application / !mod
  if (command === '!application' || command === '!mod') {
    const cfg = await getConfig(message.guild.id);
    const txt = cfg?.applicationText;
    if (txt) {
      await reactDone(message);
      return replyEmbed(message, `Bewerbung - ${message.guild.name}`, txt, BOT_COLOR_MAIN);
    }
    if (command === '!mod' && args.length) {
      const target = message.mentions.members.first();
      const text = args.filter(a => !a.startsWith('<@')).join(' ');
      if (target && text) {
        try { await target.send({ embeds: [new EmbedBuilder().setTitle('Nachricht vom Mod-Team').setDescription(text).setColor(BOT_COLOR_YELLOW).addFields({ name: 'Server', value: message.guild.name, inline: true }, { name: 'Von', value: message.author.tag, inline: true }).setTimestamp()] }); } catch {}
        return replyEmbed(message, 'Mod-Nachricht gesendet', `Nachricht wurde an ${target} gesendet.`, BOT_COLOR_GREEN);
      }
    }
    const mods = message.guild.members.cache.filter(m => !m.user.bot && (m.permissions.has(PermissionsBitField.Flags.ModerateMembers) || m.permissions.has(PermissionsBitField.Flags.Administrator)));
    const list = mods.size ? [...mods.values()].slice(0, 20).map(m => `${m} - \`${m.user.tag}\``).join('\n') : 'Keine Mods gefunden.';
    await reactDone(message);
    return replyEmbed(message, `Mod-Team - ${message.guild.name}`, list, BOT_COLOR_MAIN);
  }

  return null;
}

// ============================================================================
// 18. WELCOME + JOINROLE + LOGGER EVENTS
// ============================================================================

client.on('guildMemberAdd', async (member) => {
  try {
    // JoinRole
    try {
      const jr = await JoinRole.findOne({ guildId: member.guild.id });
      if (jr && jr.enabled) {
        const role = member.guild.roles.cache.get(jr.roleId);
        if (role) await member.roles.add(role).catch(() => {});
      }
    } catch {}

    // Welcome
    const w = await WelcomeConfig.findOne({ guildId: member.guild.id });
    if (w && w.enabled) {
      const ch = member.guild.channels.cache.get(w.channelId) || await member.guild.channels.fetch(w.channelId).catch(() => null);
      if (ch) {
        const txt = w.text.replaceAll('{user}', `${member}`).replaceAll('{server}', member.guild.name).replaceAll('{member}', `${member.guild.memberCount}`);
        ch.send({ embeds: [new EmbedBuilder().setTitle('Willkommen').setDescription(txt).setColor(BOT_COLOR_GREEN).setThumbnail(member.displayAvatarURL()).setTimestamp()] }).catch(() => {});
      }
    }
  } catch {}
});

client.on('messageUpdate', async (o, n) => {
  try {
    if (!o.guild || o.author?.bot) return;
    if (o.content === n.content) return;
    const logId = await getLogChannel(o.guild.id);
    if (!logId) return;
    const ch = o.guild.channels.cache.get(logId) || await o.guild.channels.fetch(logId).catch(() => null);
    if (!ch) return;
    ch.send({ embeds: [new EmbedBuilder().setTitle('Nachricht bearbeitet').setColor(BOT_COLOR_YELLOW).addFields({ name: 'User', value: `${o.author} - \`${o.author.tag}\``, inline: true }, { name: 'Channel', value: `${o.channel}`, inline: true }, { name: 'Vorher', value: o.content?.slice(0, 1000) || 'Leer', inline: false }, { name: 'Nachher', value: n.content?.slice(0, 1000) || 'Leer', inline: false }).setFooter({ text: `User ID: ${o.author.id} | Message ID: ${o.id}` }).setTimestamp()] }).catch(() => {});
  } catch {}
});

client.on('messageDelete', async (m) => {
  try {
    if (!m.guild || m.author?.bot) return;
    const logId = await getLogChannel(m.guild.id);
    if (!logId) return;
    const ch = m.guild.channels.cache.get(logId) || await m.guild.channels.fetch(logId).catch(() => null);
    if (!ch) return;
    ch.send({ embeds: [new EmbedBuilder().setTitle('Nachricht gelöscht').setColor(BOT_COLOR_RED).addFields({ name: 'User', value: m.author ? `${m.author} - \`${m.author.tag}\`` : 'Unbekannt', inline: true }, { name: 'Channel', value: `${m.channel}`, inline: true }, { name: 'Inhalt', value: m.content?.slice(0, 1000) || 'Keine Text-Nachricht', inline: false }).setFooter({ text: `User ID: ${m.author?.id} | Message ID: ${m.id}` }).setTimestamp()] }).catch(() => {});
  } catch {}
});

// ============================================================================
// 19. VOICE XP - JOIN / LEAVE / MOVE
// ============================================================================

client.on('voiceStateUpdate', async (oldS, newS) => {
  try {
    const uid = newS.id;
    const gid = newS.guild.id;

    // Gejoint oder gewechselt
    if (newS.channelId && !oldS.channelId) {
      await VoiceSession.findOneAndUpdate({ guildId: gid, userId: uid }, { joinedAt: new Date() }, { upsert: true, new: true });
      return;
    }

    // Geleft
    if (!newS.channelId && oldS.channelId) {
      const sess = await VoiceSession.findOne({ guildId: gid, userId: uid });
      if (sess && sess.joinedAt) {
        const diff = Date.now() - new Date(sess.joinedAt).getTime();
        if (diff > 10000) {
          let u = await getOrCreateLevel(uid, gid);
          if (u) {
            const member = await newS.guild.members.fetch(uid).catch(() => null);
            const mult = member ? await getMultiplierForMember(member) : 1;
            const gain = Math.floor((diff / 60000) * 10 * mult);
            u.voiceTime += diff;
            u.totalXp += gain;
            u.xp += gain;
            let leveled = false;
            while (u.xp >= getNeededXp(u.level)) {
              u.xp -= getNeededXp(u.level);
              u.level += 1;
              leveled = true;
            }
            await u.save();
            if (leveled && member) {
              const cfg = await GuildConfig.findOne({ guildId: gid });
              let tc = null;
              if (cfg?.levelupChannelId) tc = await newS.guild.channels.fetch(cfg.levelupChannelId).catch(() => null);
              if (tc) await handleLevelUp(member, u, tc);
            }
          }
        }
      }
      await VoiceSession.deleteOne({ guildId: gid, userId: uid });
      return;
    }

    // Channel gewechselt - Session bleibt, Zeit wird gutgeschrieben und neu gestartet
    if (newS.channelId && oldS.channelId && newS.channelId !== oldS.channelId) {
      const sess = await VoiceSession.findOne({ guildId: gid, userId: uid });
      if (sess && sess.joinedAt) {
        const diff = Date.now() - new Date(sess.joinedAt).getTime();
        if (diff > 10000) {
          let u = await getOrCreateLevel(uid, gid);
          if (u) {
            u.voiceTime += diff;
            u.totalXp += Math.floor((diff / 60000) * 10);
            u.xp += Math.floor((diff / 60000) * 10);
            while (u.xp >= getNeededXp(u.level)) {
              u.xp -= getNeededXp(u.level);
              u.level += 1;
            }
            await u.save();
          }
        }
      }
      await VoiceSession.findOneAndUpdate({ guildId: gid, userId: uid }, { joinedAt: new Date() }, { upsert: true, new: true });
    }
  } catch (e) {
    console.log('[Voice] Fehler:', e.message);
  }
});

// ============================================================================
// 20. MESSAGE CREATE - HAUPT HANDLER - VERKNÜPFT ALLE TEILE
// ============================================================================

const xpCooldown = new Map();

client.on('messageCreate', async (message) => {
  try {
    if (message.author.bot) return;
    if (!message.guild) return;

    const prefix = await getPrefix(message.guild.id);

    // AFK Check - wenn jemand einen AFK User pingt
    try {
      if (message.mentions.users.size) {
        for (const [, u] of message.mentions.users) {
          if (u.id === message.author.id) continue;
          const afk = await AFK.findOne({ guildId: message.guild.id, userId: u.id });
          if (afk) {
            message.reply({ embeds: [new EmbedBuilder().setTitle('AFK').setDescription(`${u} ist AFK.\nGrund: ${afk.reason}`).setColor(BOT_COLOR_YELLOW).setTimestamp()] }).catch(() => {});
          }
        }
      }
      // AFK zurücksetzen wenn AFK User schreibt
      const myAfk = await AFK.findOne({ guildId: message.guild.id, userId: message.author.id });
      if (myAfk) {
        await AFK.deleteOne({ guildId: message.guild.id, userId: message.author.id });
        message.reply({ embeds: [new EmbedBuilder().setTitle('Willkommen zurück').setDescription(`Du bist nicht mehr AFK. Du warst AFK wegen: ${myAfk.reason}`).setColor(BOT_COLOR_GREEN).setTimestamp()] }).catch(() => {});
      }
    } catch {}

    // XP pro Nachricht - mit Cooldown 60s, mit Multiplier
    try {
      const key = `${message.guild.id}-${message.author.id}`;
      const now = Date.now();
      const last = xpCooldown.get(key) || 0;
      if (now - last > 60000) {
        xpCooldown.set(key, now);
        const cfg = await getConfig(message.guild.id);
        const min = cfg?.xpPerMessageMin || 5;
        const max = cfg?.xpPerMessageMax || 15;
        const base = min + Math.floor(Math.random() * (max - min + 1));
        const mult = await getMultiplierForMember(message.member);
        const gain = Math.floor(base * mult);
        let u = await getOrCreateLevel(message.author.id, message.guild.id);
        if (u) {
          u.xp += gain;
          u.totalXp += gain;
          u.messages += 1;
          u.lastMessageAt = new Date();
          let leveled = false;
          while (u.xp >= getNeededXp(u.level)) {
            u.xp -= getNeededXp(u.level);
            u.level += 1;
            leveled = true;
          }
          await u.save();
          if (leveled) await handleLevelUp(message.member, u, message.channel);
        }
      } else {
        // Auch ohne XP: Nachrichten zählen
        try {
          await Level.findOneAndUpdate({ userId: message.author.id, guildId: message.guild.id }, { $inc: { messages: 1 } });
        } catch {}
      }
    } catch (e) {
      console.log('[XP] Fehler:', e.message);
    }

    // Nur Commands weiter
    if (!message.content.startsWith(prefix)) return;
    await reactLoading(message);

    const without = message.content.slice(prefix.length).trim();
    if (!without) return;
    const parts = without.split(/\s+/);
    const cmdName = parts[0].toLowerCase();
    const command = prefix + cmdName;
    const args = parts.slice(1);

    // Reihenfolge: Admin -> Ticket -> Mod -> Level -> Economy -> Fun -> User -> Setup
    let done = null;

    done = await handleAdminPrefix(message, command, args);
    if (done) return;

    done = await handleTicketCommands(message, command, args, prefix);
    if (done) return;

    done = await handleModCommands(message, command, args, prefix);
    if (done) return;

    done = await handleLevelCommands(message, command, args, prefix);
    if (done) return;

    done = await handleEconomyCommands(message, command, args, prefix);
    if (done) return;

    done = await handleFunCommands(message, command, args, prefix);
    if (done) return;

    done = await handleUserCommands(message, command, args, prefix);
    if (done) return;

    done = await handleSetupCommands(message, command, args, prefix);
    if (done) return;

    // Nichts gefunden
    await reactError(message);
    return replyEmbed(message, 'Command nicht gefunden', `Der Command \`${prefix}${cmdName}\` existiert nicht. Schau mit \`${prefix}help\`.`, BOT_COLOR_RED);
  } catch (e) {
    console.log('[messageCreate] Fehler:', e.message);
    try { await reactError(message); } catch {}
  }
});

// ============================================================================
// 21. INTERACTION CREATE - SLASH + BUTTONS
// ============================================================================

client.on('interactionCreate', async (i) => {
  try {
    // Slash Commands
    if (i.isChatInputCommand()) {
      await i.deferReply({ ephemeral: true }).catch(() => {});

      // Admin Slash zuerst
      const isAdm = await handleAdminSlash(i);
      if (isAdm) return;

      // Rank
      if (i.commandName === 'rank') {
        const u = await getOrCreateLevel(i.user.id, i.guild.id);
        const needed = getNeededXp(u.level);
        const percent = Math.min(100, Math.floor((u.xp / needed) * 100));
        const bar = '█'.repeat(Math.floor(percent / 5)) + '░'.repeat(20 - Math.floor(percent / 5));
        return i.editReply({ embeds: [new EmbedBuilder().setTitle(`Rank - ${i.user.username}`).setDescription(`Level ${u.level} | ${u.xp} / ${needed} XP\n\n${bar} ${percent}%\n\nNachrichten: ${u.messages} | Voice: ${formatVoice(u.voiceTime)}`).setColor(BOT_COLOR_MAIN).setTimestamp()] });
      }

      if (i.commandName === 'leaderboard') {
        const top = await Level.find({ guildId: i.guild.id }).sort({ level: -1, xp: -1 }).limit(10);
        if (!top.length) return i.editReply('Noch keiner auf dem Leaderboard.');
        let desc = '';
        for (let idx = 0; idx < top.length; idx++) {
          const m = await i.guild.members.fetch(top[idx].userId).catch(() => null);
          desc += `${idx + 1}. ${m ? m.user.username : 'Unbekannt'} - Level ${top[idx].level} | ${top[idx].xp} XP\n`;
        }
        return i.editReply({ embeds: [new EmbedBuilder().setTitle(`Leaderboard - ${i.guild.name}`).setDescription(desc).setColor(BOT_COLOR_YELLOW).setTimestamp()] });
      }

      if (i.commandName === '8ball') {
        const frage = i.options.getString('frage');
        const antworten = ['Ja, auf jeden Fall.', 'Nein, leider nicht.', 'Vielleicht.', 'Sehr wahrscheinlich.', 'Frag mich später nochmal.', 'Auf keinen Fall.', 'Das sieht gut aus.', 'Eher nicht.', 'Absolut ja.'];
        const ant = antworten[Math.floor(Math.random() * antworten.length)];
        return i.editReply({ embeds: [new EmbedBuilder().setTitle('Magic 8Ball').setDescription(`Frage: ${frage}\n\nAntwort: ${ant}`).setColor(BOT_COLOR_MAIN).setTimestamp()] });
      }

      if (i.commandName === 'sayembed') {
        const text = i.options.getString('text');
        const ch = i.channel;
        await ch.send({ embeds: [new EmbedBuilder().setTitle('Nachricht').setDescription(text).setColor(BOT_COLOR_MAIN).setFooter({ text: `Gesendet von ${i.user.tag}` }).setTimestamp()] });
        return i.editReply({ embeds: [new EmbedBuilder().setTitle('Gesendet').setDescription('Dein Embed wurde gesendet.').setColor(BOT_COLOR_GREEN).setTimestamp()] });
      }

      if (i.commandName === 'setlevel') {
        if (!canMod(i.member)) return i.editReply('Keine Berechtigung. Nur Team.');
        const t = i.options.getUser('user');
        const lvl = i.options.getInteger('level');
        const u = await getOrCreateLevel(t.id, i.guild.id);
        u.level = lvl;
        u.xp = 0;
        await u.save();
        return i.editReply({ embeds: [new EmbedBuilder().setTitle('Level gesetzt').setDescription(`${t} ist jetzt Level ${lvl}.`).setColor(BOT_COLOR_GREEN).setTimestamp()] });
      }

      if (i.commandName === 'ticket') {
        const setup = await TicketSetup.findOne({ guildId: i.guild.id });
        if (!setup?.categoryId) return i.editReply('Kein Ticket-System. Ein Admin muss zuerst `!ticketkategorie <ID>` setzen.');
        const ex = await Ticket.findOne({ guildId: i.guild.id, userId: i.user.id, status: 'open' });
        if (ex) return i.editReply(`Du hast schon ein Ticket: <#${ex.channelId}>`);
        const reason = i.options.getString('grund') || 'Über Slash erstellt';
        const ch = await i.guild.channels.create({ name: `ticket-${cleanUsername(i.user.username)}`, type: ChannelType.GuildText, parent: setup.categoryId, permissionOverwrites: [{ id: i.guild.id, deny: [PermissionsBitField.Flags.ViewChannel] }, { id: i.user.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ReadMessageHistory] }, { id: i.guild.members.me.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ManageChannels] }] }).catch(() => null);
        if (!ch) return i.editReply('Ticket-Kategorie nicht gefunden.');
        await Ticket.create({ guildId: i.guild.id, userId: i.user.id, userTag: i.user.tag, channelId: ch.id, reason });
        await ch.send({ content: `<@${i.user.id}>`, embeds: [new EmbedBuilder().setTitle('Neues Ticket').setDescription(`Grund: ${reason}\nBitte beschreibe dein Anliegen genau.`).setColor(BOT_COLOR_MAIN).setTimestamp()], components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ticket_close').setLabel('Schliessen').setStyle(ButtonStyle.Danger), new ButtonBuilder().setCustomId('ticket_claim').setLabel('Claimen').setStyle(ButtonStyle.Primary))] });
        return i.editReply({ embeds: [new EmbedBuilder().setTitle('Ticket erstellt').setDescription(`Dein Ticket: ${ch}\nGrund: ${reason}`).setColor(BOT_COLOR_GREEN).setTimestamp()] });
      }

      if (i.commandName === 'help') {
        return i.editReply({ embeds: [new EmbedBuilder().setTitle('Beni Bot - Commands').setDescription('Alle Commands funktionieren als Slash `/` und als Prefix `!`.\n\n**Admin:** /admin panel, ban, kick, mute, unmute, unban, warn, clear\n**Moderation:** !ban, !kick, !mute, !tempban, !warn, !clear, !blacklist, !free\n**Ticket:** !ticket, !ticketsetup, !close, !claim, !add, !remove\n**Level:** !rank, !leaderboard, !daily, !topvoice, !topchat\n**Economy:** !balance, !pay, !work, !deposit, !withdraw, !coinflip\n**Fun:** !8ball, !poll, !suggest, !giveaway, !remember\n**User:** !avatar, !banner, !userinfo, !afk, !history, !report\n**Setup:** !setprefix, !enablewm, !messagelog, !joinrole, !help').setColor(BOT_COLOR_MAIN).setTimestamp()] });
      }

      if (i.commandName === 'balance') {
        const eco = await Economy.findOne({ userId: i.user.id, guildId: i.guild.id });
        return i.editReply({ embeds: [new EmbedBuilder().setTitle(`Balance - ${i.user.username}`).setDescription(`Coins: ${formatNumber(eco?.coins || 0)}\nBank: ${formatNumber(eco?.bank || 0)}\nGesamt: ${formatNumber((eco?.coins || 0) + (eco?.bank || 0))}`).setColor(BOT_COLOR_YELLOW).setTimestamp()] });
      }

      if (i.commandName === 'ping') {
        return i.editReply({ embeds: [new EmbedBuilder().setTitle('Pong').setDescription(`Ping: ${client.ws.ping}ms`).setColor(BOT_COLOR_GREEN).setTimestamp()] });
      }

      if (i.commandName === 'avatar') {
        const t = i.options.getUser('user') || i.user;
        const url = t.displayAvatarURL({ size: 1024, extension: 'png', forceStatic: false });
        return i.editReply({ embeds: [new EmbedBuilder().setTitle(`Avatar von ${t.username}`).setDescription(`[Avatar öffnen](${url})`).setColor(BOT_COLOR_MAIN).setImage(url).setTimestamp()] });
      }

      if (i.commandName === 'userinfo') {
        const t = i.options.getUser('user') || i.user;
        const m = await i.guild.members.fetch(t.id).catch(() => null);
        const lvl = await Level.findOne({ userId: t.id, guildId: i.guild.id });
        return i.editReply({ embeds: [new EmbedBuilder().setTitle(`Userinfo - ${t.username}`).setDescription(`ID: \`${t.id}\`\nAccount: <t:${Math.floor(t.createdTimestamp / 1000)}:D>\nBeigetreten: ${m?.joinedTimestamp ? `<t:${Math.floor(m.joinedTimestamp / 1000)}:D>` : 'Unbekannt'}\nLevel: ${lvl ? `Level ${lvl.level} | ${lvl.xp} XP` : 'Noch kein Level'}\nNachrichten: ${lvl?.messages || 0} | Voice: ${formatVoice(lvl?.voiceTime || 0)}`).setColor(BOT_COLOR_MAIN).setThumbnail(t.displayAvatarURL()).setTimestamp()] });
      }

      return;
    }

    // Buttons - Giveaway
    if (i.isButton() && i.customId.startsWith('giveaway_')) {
      const gwId = i.customId.replace('giveaway_', '');
      const gw = await Giveaway.findById(gwId).catch(() => null);
      if (!gw || gw.ended) return i.reply({ content: 'Dieses Giveaway ist schon vorbei.', ephemeral: true }).catch(() => {});
      if (gw.participants.includes(i.user.id)) return i.reply({ content: 'Du nimmst schon teil.', ephemeral: true }).catch(() => {});
      gw.participants.push(i.user.id);
      await gw.save();
      return i.reply({ embeds: [new EmbedBuilder().setTitle('Teilnahme bestätigt').setDescription(`Du nimmst am Giveaway ${gw.prize} teil.`).setColor(BOT_COLOR_GREEN).setTimestamp()], ephemeral: true }).catch(() => {});
    }

    // Buttons - Ticket Create
    if (i.isButton() && i.customId === 'ticket_create') {
      await i.deferReply({ ephemeral: true }).catch(() => {});
      const setup = await TicketSetup.findOne({ guildId: i.guild.id });
      if (!setup?.categoryId) return i.editReply({ embeds: [new EmbedBuilder().setTitle('Kein Ticket-System').setDescription('Ein Admin muss zuerst `!ticketkategorie <ID>` setzen.').setColor(BOT_COLOR_RED)] }).catch(() => {});
      const ex = await Ticket.findOne({ guildId: i.guild.id, userId: i.user.id, status: 'open' });
      if (ex) return i.editReply({ embeds: [new EmbedBuilder().setTitle('Ticket vorhanden').setDescription(`Du hast schon ein Ticket: <#${ex.channelId}>`).setColor(BOT_COLOR_RED)] }).catch(() => {});
      const ch = await i.guild.channels.create({ name: `ticket-${cleanUsername(i.user.username)}`, type: ChannelType.GuildText, parent: setup.categoryId, permissionOverwrites: [{ id: i.guild.id, deny: [PermissionsBitField.Flags.ViewChannel] }, { id: i.user.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ReadMessageHistory] }, { id: i.guild.members.me.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ManageChannels] }] }).catch(() => null);
      if (!ch) return i.editReply({ embeds: [new EmbedBuilder().setTitle('Fehler').setDescription('Ticket-Kategorie nicht gefunden.').setColor(BOT_COLOR_RED)] }).catch(() => {});
      await Ticket.create({ guildId: i.guild.id, userId: i.user.id, userTag: i.user.tag, channelId: ch.id, reason: 'Über Panel erstellt' });
      await ch.send({ content: `<@${i.user.id}>`, embeds: [new EmbedBuilder().setTitle('Neues Ticket').setDescription('Bitte beschreibe dein Anliegen so genau wie möglich.').setColor(BOT_COLOR_MAIN).setTimestamp()], components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ticket_close').setLabel('Schliessen').setStyle(ButtonStyle.Danger), new ButtonBuilder().setCustomId('ticket_claim').setLabel('Claimen').setStyle(ButtonStyle.Primary))] });
      return i.editReply({ embeds: [new EmbedBuilder().setTitle('Ticket erstellt').setDescription(`Dein Ticket: ${ch}`).setColor(BOT_COLOR_GREEN)] }).catch(() => {});
    }

    // Buttons - Ticket Close
    if (i.isButton() && i.customId === 'ticket_close') {
      const t = await Ticket.findOne({ channelId: i.channel.id, status: 'open' });
      if (!t) return i.reply({ embeds: [new EmbedBuilder().setTitle('Kein Ticket').setDescription('Kein offenes Ticket.').setColor(BOT_COLOR_RED)], ephemeral: true }).catch(() => {});
      const isOwnerTicket = t.userId === i.user.id;
      const member = await i.guild.members.fetch(i.user.id).catch(() => null);
      const isMod = member ? canMod(member) : false;
      if (!isOwnerTicket && !isMod) return i.reply({ embeds: [new EmbedBuilder().setTitle('Keine Berechtigung').setDescription('Nur Ticket-Ersteller oder Team kann schliessen.').setColor(BOT_COLOR_RED)], ephemeral: true }).catch(() => {});
      await i.reply({ embeds: [new EmbedBuilder().setTitle('Ticket wird geschlossen').setDescription(`Geschlossen von ${i.user.tag}. Channel wird in 5 Sekunden gelöscht.`).setColor(BOT_COLOR_DARK).setTimestamp()] }).catch(() => {});
      t.status = 'closed';
      await t.save();
      setTimeout(() => i.channel.delete().catch(() => {}), 5000);
      return;
    }

    // Buttons - Ticket Claim
    if (i.isButton() && i.customId === 'ticket_claim') {
      const t = await Ticket.findOne({ channelId: i.channel.id, status: 'open' });
      if (!t) return i.reply({ embeds: [new EmbedBuilder().setTitle('Kein Ticket').setDescription('Kein offenes Ticket.').setColor(BOT_COLOR_RED)], ephemeral: true }).catch(() => {});
      if (t.claimedBy) return i.reply({ embeds: [new EmbedBuilder().setTitle('Bereits geclaimt').setDescription(`Geclaimt von ${t.claimedByTag}`).setColor(BOT_COLOR_YELLOW)], ephemeral: true }).catch(() => {});
      t.claimedBy = i.user.id;
      t.claimedByTag = i.user.tag;
      await t.save();
      return i.reply({ embeds: [new EmbedBuilder().setTitle('Ticket geclaimt').setDescription(`${i.user.tag} kümmert sich jetzt um dieses Ticket.`).setColor(BOT_COLOR_GREEN).setTimestamp()] }).catch(() => {});
    }

    // Buttons - Admin Hilfe
    if (i.isButton() && i.customId === 'admin_ban_help') {
      return i.reply({ content: 'Ban: `/admin ban @User Grund` oder `!admin ban @User Grund`', ephemeral: true }).catch(() => {});
    }
    if (i.isButton() && i.customId === 'admin_mute_help') {
      return i.reply({ content: 'Mute: `/admin mute @User 10m Grund` oder `!admin mute @User 10m Grund`', ephemeral: true }).catch(() => {});
    }
    if (i.isButton() && i.customId === 'admin_clear_help') {
      return i.reply({ content: 'Clear: `/admin clear 20` oder `!admin clear 20`', ephemeral: true }).catch(() => {});
    }

  } catch (e) {
    console.log('[interactionCreate] Fehler:', e.message);
  }
});

// ============================================================================
// 22. LOGIN + RENDER KEEP ALIVE
// ============================================================================

const TOKEN = process.env.DISCORD_TOKEN || process.env.TOKEN;
if (!TOKEN) {
  console.log('[FATAL] Kein DISCORD_TOKEN / TOKEN in Render gesetzt!');
} else {
  client.login(TOKEN).then(() => {
    console.log('[Login] Bot läuft - v9.0');
  }).catch((e) => {
    console.log('[Login] Fehler:', e.message);
  });
}

// ============================================================================
// ENDE BENI BOT v9.0 - TEIL 1 + 2 + 3 KOMPLETT
// ============================================================================
// CHECKLISTE FÜR RENDER:
// - DISCORD_TOKEN = dein Bot Token
// - MONGO_URL = deine MongoDB Connection String
// - PORT = 10000 (oder leer lassen)
// - Build Command: npm install
// - Start Command: node index.js
// - Datei muss index.js heissen oder Start Command anpassen
// - Lade-Emoji ID oben bei LOADING_EMOJI eintragen
// - Bot braucht in Discord: Administrator oder alle Permissions
// - Slash Commands erscheinen nach 1-2 Minuten nach Start
// ============================================================================
