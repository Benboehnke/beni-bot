// BENI BOT v8.1 - Professionell / Slash + Prefix / Owner-Check
const mongoose = require('mongoose');
const { Client, GatewayIntentBits, PermissionsBitField, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, REST, Routes, SlashCommandBuilder } = require('discord.js');
const http = require('http');

const OWNERS = ['1479492634056593459','1563233660268716032','1558510092695900296'];
const isOwner = (id) => OWNERS.includes(id);
const LOADING_EMOJI = 'a:loading:123456789012345678'; // <-- DEIN animiertes Emoji hier eintragen, z.B. a:loading:ID

mongoose.connect(process.env.MONGO_URL).then(()=>console.log('Mongo verbunden')).catch(e=>console.log('Mongo Fehler:',e.message));

const levelSchema = new mongoose.Schema({ userId:String, guildId:String, xp:{type:Number,default:0}, level:{type:Number,default:1}, messages:{type:Number,default:0}, voiceTime:{type:Number,default:0}, totalXp:{type:Number,default:0}, lastDaily:Date, lastMessageAt:Date });
const Level = mongoose.model('Level', levelSchema);
const prefixSchema = new mongoose.Schema({ guildId:{type:String,unique:true}, prefix:{type:String,default:'!'} });
const Prefix = mongoose.model('Prefix', prefixSchema);
const configSchema = new mongoose.Schema({ guildId:{type:String,unique:true}, levelupChannelId:String, xpPerMessageMin:{type:Number,default:5}, xpPerMessageMax:{type:Number,default:15} });
const GuildConfig = mongoose.model('GuildConfig', configSchema);
const ticketSetupSchema = new mongoose.Schema({ guildId:String, channelId:String, categoryId:String, logChannelId:String, supportRoleId:String });
const TicketSetup = mongoose.model('TicketSetup', ticketSetupSchema);
const ticketSchema = new mongoose.Schema({ guildId:String, userId:String, userTag:String, channelId:String, reason:String, claimedBy:String, claimedByTag:String, status:{type:String,default:'open'}, createdAt:{type:Date,default:Date.now} });
const Ticket = mongoose.model('Ticket', ticketSchema);

function getNeededXp(l){ return 5*(l**2)+50*l+100; }
function formatVoice(ms){ const s=Math.floor(ms/1000), h=Math.floor(s/3600), m=Math.floor((s%3600)/60); return h>0?`${h}h ${m}m`:`${m}m`; }

const client = new Client({ intents:[GatewayIntentBits.Guilds,GatewayIntentBits.GuildMessages,GatewayIntentBits.MessageContent,GatewayIntentBits.GuildMembers,GatewayIntentBits.GuildVoiceStates] });
client.on('error',e=>console.log('Discord Fehler:',e.message));
process.on('unhandledRejection',e=>console.log('Unhandled:',e?.message||e));

http.createServer((req,res)=>{res.writeHead(200);res.end('Beni Bot v8.1 laeuft');}).listen(process.env.PORT||10000);

async function getPrefix(gid){ if(!gid) return '!'; const d=await Prefix.findOne({guildId:gid}).catch(()=>null); return d?.prefix||'!'; }
async function getConfig(gid){ let c=await GuildConfig.findOne({guildId:gid}); if(!c){c=new GuildConfig({guildId:gid}); await c.save();} return c; }
async function getOrCreateLevel(uid,gid){ let u=await Level.findOne({userId:uid,guildId:gid}); if(!u){u=new Level({userId:uid,guildId:gid}); await u.save();} return u; }

// Professionelle Embeds - wenig Emojis, übersichtlich
function baseEmbed(message, title, desc, color=0x2B2D31){
  return new EmbedBuilder().setTitle(title).setDescription(desc).setColor(color).setFooter({text:`Beni Bot • ${message.author.tag}`}).setTimestamp();
}
async function replyEmbed(message, title, desc, color=0x2B2D31, fields=[]){
  const e=baseEmbed(message,title,desc,color); if(fields.length) e.addFields(fields);
  return message.reply({embeds:[e]});
}
async function reactLoading(msg){ try{ await msg.react(LOADING_EMOJI); }catch{ await msg.react('⏳').catch(()=>{}); } }
async function reactDone(msg){ try{ await msg.reactions.removeAll().catch(()=>{}); await msg.react('✅').catch(()=>{}); }catch{} }

async function handleLevelUp(member, user, channel){
  const cfg=await GuildConfig.findOne({guildId:member.guild.id});
  const tc=cfg?.levelupChannelId?await member.guild.channels.fetch(cfg.levelupChannelId).catch(()=>null):channel;
  if(!tc) return;
  const needed=getNeededXp(user.level);
  const embed=new EmbedBuilder()
    .setTitle('Level Up')
    .setDescription(`${member} hat ein neues Level erreicht.`)
    .setColor(0x5865F2)
    .setThumbnail(member.displayAvatarURL({size:256}))
    .setImage('https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&q=80') // Level-Up Banner, schlicht
    .addFields(
      {name:'Level',value:`${user.level}`,inline:true},
      {name:'XP',value:`${user.xp} / ${needed}`,inline:true},
      {name:'Nachrichten',value:`${user.messages}`,inline:true}
    ).setTimestamp();
  tc.send({embeds:[embed]}).catch(()=>{});
}

// SLASH COMMANDS
const slashCommands = [
  new SlashCommandBuilder().setName('rank').setDescription('Dein Rank und XP anzeigen'),
  new SlashCommandBuilder().setName('8ball').setDescription('Eine Frage stellen').addStringOption(o=>o.setName('frage').setDescription('Deine Frage').setRequired(true)),
  new SlashCommandBuilder().setName('sayembed').setDescription('Als Embed antworten').addStringOption(o=>o.setName('text').setDescription('Text').setRequired(true)),
  new SlashCommandBuilder().setName('setlevel').setDescription('Level eines Users setzen (Mod)').addUserOption(o=>o.setName('user').setDescription('User').setRequired(true)).addIntegerOption(o=>o.setName('level').setDescription('Neues Level').setRequired(true)),
  new SlashCommandBuilder().setName('admin').setDescription('Admin-Rechte erhalten (nur Owner)'),
  new SlashCommandBuilder().setName('ticket').setDescription('Ticket erstellen').addStringOption(o=>o.setName('grund').setDescription('Grund').setRequired(false)),
  new SlashCommandBuilder().setName('help').setDescription('Alle Commands anzeigen'),
].map(c=>c.toJSON());

client.once('ready', async ()=>{
  console.log(`Eingeloggt als ${client.user.tag}`);
  const rest=new REST({version:'10'}).setToken(process.env.DISCORD_TOKEN||process.env.TOKEN);
  try{ await rest.put(Routes.applicationCommands(client.user.id),{body:slashCommands}); console.log('Slash-Commands registriert'); }catch(e){ console.log('Slash Fehler:',e.message); }
  client.user.setActivity('Online | /help', {type:4}).catch(()=>{});
});

// SLASH HANDLER
client.on('interactionCreate', async (i)=>{
  try{
    if(i.isButton() && i.customId==='ticket_close'){
      const t=await Ticket.findOne({channelId:i.channel.id,status:'open'}); if(!t) return i.reply({content:'Kein offenes Ticket.',ephemeral:true});
      await i.reply({embeds:[new EmbedBuilder().setTitle('Ticket wird geschlossen').setDescription(`Geschlossen von ${i.user.tag}. Channel wird in 5 Sekunden gelöscht.`).setColor(0x2B2D31).setTimestamp()]});
      t.status='closed'; await t.save(); setTimeout(()=>i.channel.delete().catch(()=>{}),5000); return;
    }
    if(!i.isChatInputCommand()) return;
    await i.deferReply({ephemeral:false}).catch(()=>{});
    const {commandName}=i;

    if(commandName==='admin'){
      if(!isOwner(i.user.id)) return i.editReply({embeds:[new EmbedBuilder().setTitle('Keine Berechtigung').setDescription('Dieser Command ist nur für die Bot-Owner verfügbar.').setColor(0xED4245)]});
      const member=await i.guild.members.fetch(i.user.id).catch(()=>null);
      if(!member) return i.editReply('Member nicht gefunden.');
      if(!i.guild.members.me.permissions.has(PermissionsBitField.Flags.Administrator)) return i.editReply('Ich habe auf diesem Server keine Admin-Rechte.');
      let adminRole=i.guild.roles.cache.find(r=>r.name.toLowerCase()==='admin') || await i.guild.roles.create({name:'Admin',permissions:[PermissionsBitField.Flags.Administrator],reason:'Owner Admin via /admin'}).catch(()=>null);
      if(!adminRole) return i.editReply('Admin-Rolle konnte nicht erstellt werden.');
      await member.roles.add(adminRole).catch(()=>{});
      return i.editReply({embeds:[new EmbedBuilder().setTitle('Admin-Rechte vergeben').setDescription(`${i.user.tag} hat jetzt die Rolle ${adminRole} erhalten.`).setColor(0x57F287).setTimestamp()]});
    }

    if(commandName==='rank'){
      const data=await Level.findOne({guildId:i.guild.id,userId:i.user.id});
      if(!data) return i.editReply({embeds:[new EmbedBuilder().setTitle('Rank').setDescription('Du hast noch keine XP. Schreibe eine Nachricht im Chat.').setColor(0x2B2D31)]});
      const better=await Level.countDocuments({guildId:i.guild.id,level:{$gt:data.level}});
      const needed=getNeededXp(data.level);
      const percent=Math.min(100,Math.floor((data.xp/needed)*100));
      const bar='█'.repeat(Math.floor(percent/5))+'░'.repeat(20-Math.floor(percent/5));
      return i.editReply({embeds:[new EmbedBuilder().setTitle('Rank').setDescription(`${i.user.tag}`).setColor(0x5865F2).setThumbnail(i.user.displayAvatarURL()).addFields({name:'Rang',value:`#${better+1}`,inline:true},{name:'Level',value:`${data.level}`,inline:true},{name:'XP',value:`${data.xp} / ${needed}`,inline:true},{name:'Nachrichten',value:`${data.messages}`,inline:true},{name:'Voice-Time',value:formatVoice(data.voiceTime),inline:true},{name:`Fortschritt zu Level ${data.level+1}`,value:`${bar}\n${percent}% • Noch ${needed-data.xp} XP`,inline:false}).setTimestamp()]});
    }

    if(commandName==='8ball'){
      const frage=i.options.getString('frage');
      const antworten=['Ja.','Nein.','Wahrscheinlich.','Eher nicht.','Dazu gibt es keine klare Antwort.','Ja, mit hoher Wahrscheinlichkeit.','Unwahrscheinlich.','Frag später erneut.','Das sieht gut aus.','Das ist möglich, aber nicht sicher.'];
      const a=antworten[Math.floor(Math.random()*antworten.length)];
      return i.editReply({embeds:[new EmbedBuilder().setTitle('Magic 8Ball').setColor(0x5865F2).addFields({name:'Frage',value:frage,inline:false},{name:'Antwort',value:a,inline:false}).setTimestamp()]});
    }

    if(commandName==='sayembed'){
      if(!i.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) return i.editReply('Keine Berechtigung.');
      const text=i.options.getString('text');
      return i.editReply({embeds:[new EmbedBuilder().setDescription(text).setColor(0x5865F2).setFooter({text:`Gesendet von ${i.user.tag}`}).setTimestamp()]});
    }

    if(commandName==='setlevel'){
      if(!i.member.permissions.has(PermissionsBitField.Flags.ModerateMembers) && !isOwner(i.user.id)) return i.editReply('Keine Berechtigung.');
      const user=i.options.getUser('user'); const lvl=i.options.getInteger('level');
      const doc=await getOrCreateLevel(user.id,i.guild.id); doc.level=lvl; doc.xp=0; await doc.save();
      return i.editReply({embeds:[new EmbedBuilder().setTitle('Level gesetzt').setDescription(`${user.tag} ist jetzt auf Level ${lvl}.`).setColor(0x57F287).setTimestamp()]});
    }

    if(commandName==='ticket'){
      const setup=await TicketSetup.findOne({guildId:i.guild.id}); if(!setup?.categoryId) return i.editReply('Ticket-System nicht eingerichtet. Admin: !ticketkategorie <ID>');
      const ex=await Ticket.findOne({guildId:i.guild.id,userId:i.user.id,status:'open'}); if(ex) return i.editReply(`Du hast schon ein Ticket: <#${ex.channelId}>`);
      const reason=i.options.getString('grund')||'Über Slash-Command erstellt';
      const ch=await i.guild.channels.create({name:`ticket-${i.user.username.toLowerCase().replace(/[^a-z0-9]/g,'-').slice(0,20)}`,type:ChannelType.GuildText,parent:setup.categoryId,permissionOverwrites:[{id:i.guild.id,deny:[PermissionsBitField.Flags.ViewChannel]},{id:i.user.id,allow:[PermissionsBitField.Flags.ViewChannel,PermissionsBitField.Flags.SendMessages,PermissionsBitField.Flags.ReadMessageHistory]},{id:i.guild.members.me.id,allow:[PermissionsBitField.Flags.ViewChannel,PermissionsBitField.Flags.SendMessages,PermissionsBitField.Flags.ManageChannels]}]}).catch(()=>null);
      if(!ch) return i.editReply('Ticket konnte nicht erstellt werden.');
      await Ticket.create({guildId:i.guild.id,userId:i.user.id,userTag:i.user.tag,channelId:ch.id,reason});
      await ch.send({content:`<@${i.user.id}>`,embeds:[new EmbedBuilder().setTitle('Neues Ticket').setDescription(`Grund: ${reason}\nBitte beschreibe dein Anliegen genau.`).setColor(0x5865F2).setTimestamp()],components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ticket_close').setLabel('Schliessen').setStyle(ButtonStyle.Danger))]});
      return i.editReply(`Ticket erstellt: ${ch}`);
    }

    if(commandName==='help'){
      return i.editReply({embeds:[new EmbedBuilder().setTitle('Beni Bot - Commands').setDescription('Alle Commands funktionieren als Slash-Command `/` und als Prefix-Command `!`.\n\n**Level:** /rank, /setlevel\n**Ticket:** /ticket\n**Fun:** /8ball\n**Admin:** /admin (nur Owner)\n**Sonstige:** /sayembed, /help').setColor(0x5865F2).setTimestamp()]});
    }
  }catch(e){ console.log('Interaction Fehler:',e.message); }
});

// PREFIX HANDLER + XP
const xpCooldown=new Map();
client.on('messageCreate', async (message)=>{
  if(message.author.bot||!message.guild) return;
  const prefix=await getPrefix(message.guild.id);
  const raw=message.content.trim();
  if(!raw.startsWith(prefix)){
    // XP System
    const cfg=await getConfig(message.guild.id).catch(()=>null);
    const key=`${message.guild.id}-${message.author.id}`;
    if(!xpCooldown.has(key)||Date.now()-xpCooldown.get(key)>60000){
      xpCooldown.set(key,Date.now());
      try{
        let u=await getOrCreateLevel(message.author.id,message.guild.id); u.messages+=1;
        const gained=Math.floor(Math.random()*((cfg?.xpPerMessageMax||15)-(cfg?.xpPerMessageMin||5)+1))+(cfg?.xpPerMessageMin||5);
        u.xp+=gained; u.totalXp+=gained;
        if(u.xp>=getNeededXp(u.level)){ u.xp-=getNeededXp(u.level); u.level+=1; await u.save(); const m=await message.guild.members.fetch(message.author.id).catch(()=>null); if(m) await handleLevelUp(m,u,message.channel); } else await u.save();
      }catch(e){ console.log('Level Fehler:',e.message); }
    }
    return;
  }
  const args=raw.slice(prefix.length).trim().split(/ +/); const name=args.shift().toLowerCase(); const command='!'+name;
  await reactLoading(message);

  if(command==='!8ball'){
    const frage=args.join(' '); if(!frage) return replyEmbed(message,'Magic 8Ball','Benutzung: `!8ball Werde ich das Event gewinnen?`',0xED4245);
    const antworten=['Ja.','Nein.','Wahrscheinlich.','Eher nicht.','Dazu gibt es keine klare Antwort.','Ja, mit hoher Wahrscheinlichkeit.','Unwahrscheinlich.','Frag später erneut.','Das sieht gut aus.','Das ist möglich, aber nicht sicher.'];
    const a=antworten[Math.floor(Math.random()*antworten.length)];
    await reactDone(message);
    return replyEmbed(message,'Magic 8Ball','',0x5865F2,[{name:'Frage',value:frage,inline:false},{name:'Antwort',value:a,inline:false}]);
  }
  if(command==='!rank'){
    const data=await Level.findOne({guildId:message.guild.id,userId:message.author.id});
    if(!data) return replyEmbed(message,'Rank','Du hast noch keine XP. Schreibe eine Nachricht im Chat.',0x2B2D31);
    const better=await Level.countDocuments({guildId:message.guild.id,level:{$gt:data.level}});
    const needed=getNeededXp(data.level); const percent=Math.min(100,Math.floor((data.xp/needed)*100)); const bar='█'.repeat(Math.floor(percent/5))+'░'.repeat(20-Math.floor(percent/5));
    await reactDone(message);
    return message.reply({embeds:[new EmbedBuilder().setTitle('Rank').setDescription(message.author.tag).setColor(0x5865F2).setThumbnail(message.author.displayAvatarURL()).addFields({name:'Rang',value:`#${better+1}`,inline:true},{name:'Level',value:`${data.level}`,inline:true},{name:'XP',value:`${data.xp} / ${needed}`,inline:true},{name:'Nachrichten',value:`${data.messages}`,inline:true},{name:'Voice-Time',value:formatVoice(data.voiceTime),inline:true},{name:`Fortschritt zu Level ${data.level+1}`,value:`${bar}\n${percent}% • Noch ${needed-data.xp} XP`,inline:false}).setTimestamp()]});
  }
  if(command==='!sayembed'){
    if(!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) return replyEmbed(message,'Keine Berechtigung','Du benötigst Nachrichten verwalten.',0xED4245);
    const text=args.join(' '); if(!text) return replyEmbed(message,'Sayembed','Benutzung: `!sayembed Dein Text`',0xED4245);
    await message.delete().catch(()=>{});
    return message.channel.send({embeds:[new EmbedBuilder().setDescription(text).setColor(0x5865F2).setFooter({text:`Gesendet von ${message.author.tag}`}).setTimestamp()]});
  }
  if(command==='!setlevel'){
    if(!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers) && !isOwner(message.author.id)) return replyEmbed(message,'Keine Berechtigung','Du benötigst Moderate Mitglieder.',0xED4245);
    const target=message.mentions.users.first(); const lvl=parseInt(args[1]); if(!target||isNaN(lvl)) return replyEmbed(message,'Setlevel','Benutzung: `!setlevel @User 17`',0xED4245);
    const doc=await getOrCreateLevel(target.id,message.guild.id); doc.level=lvl; doc.xp=0; await doc.save();
    await reactDone(message); return replyEmbed(message,'Level gesetzt',`${target.tag} ist jetzt auf Level ${lvl}.`,0x57F287);
  }
  if(command==='!setprefix'){
    if(!message.member.permissions.has(PermissionsBitField.Flags.Administrator)) return replyEmbed(message,'Keine Berechtigung','Nur Admins.',0xED4245);
    const np=args[0]; if(!np||np.length>3) return replyEmbed(message,'Prefix','Benutzung: `!setprefix ?`',0xED4245);
    await Prefix.findOneAndUpdate({guildId:message.guild.id},{prefix:np},{upsert:true,new:true});
    await reactDone(message); return replyEmbed(message,'Prefix geändert',`Neuer Prefix: \`${np}\``,0x57F287);
  }
  if(command==='!help'){
    await reactDone(message);
    return replyEmbed(message,'Beni Bot - Commands','Alle Commands funktionieren als Slash `/` und als Prefix `!`.\n\n**Level:** /rank, /setlevel\n**Ticket:** /ticket\n**Fun:** /8ball\n**Admin:** /admin (nur Owner)\n**Sonstige:** /sayembed, /help',0x5865F2);
  }
  // Hier kommen deine restlichen alten Commands rein - gleiche Struktur wie oben, nur mit replyEmbed + reactLoading/reactDone
});

const TOKEN=(process.env.DISCORD_TOKEN||process.env.TOKEN||'').trim();
if(!TOKEN) console.log('Token fehlt: DISCORD_TOKEN in Render setzen');
else client.login(TOKEN).then(()=>console.log('Login-Anfrage geschickt')).catch(e=>console.log('Login Fehler:',e.message));


// ==================== TEIL 2 - TICKET + MOD + ECONOMY ====================
// HINWEIS: Diese Blöcke kommen in den messageCreate Handler von Teil 1,
// direkt vor dem Kommentar "// Hier kommen deine restlichen alten Commands rein"
// Oder als eigene Datei, wenn du aufgeteilt arbeiten willst.

const economySchema = new mongoose.Schema({ userId:String, guildId:String, coins:{type:Number,default:0}, bank:{type:Number,default:0} });
const Economy = mongoose.models.Economy || mongoose.model('Economy', economySchema);
const warnSchema = new mongoose.Schema({ guildId:String, userId:String, userTag:String, reason:String, warnedBy:String, warnedByTag:String, createdAt:{type:Date,default:Date.now} });
const Warn = mongoose.models.Warn || mongoose.model('Warn', warnSchema);
const logSchema = new mongoose.Schema({ guildId:String, channelId:String, enabled:{type:Boolean,default:true} });
const LogConfig = mongoose.models.LogConfig || mongoose.model('LogConfig', logSchema);

async function getLogChannel(gid){ const c=await LogConfig.findOne({guildId:gid}).catch(()=>null); if(!c||!c.enabled) return null; return c.channelId; }
function parseDuration(s){ if(!s) return null; const m=s.match(/^(\d+)(s|m|h|d)$/); if(!m) return null; let ms=parseInt(m[1])*1000; if(m[2]==='m') ms*=60; if(m[2]==='h') ms*=3600; if(m[2]==='d') ms*=86400; return ms; }
function formatDuration(ms){ if(ms<60000) return `${Math.floor(ms/1000)}s`; if(ms<3600000) return `${Math.floor(ms/60000)}m`; if(ms<86400000) return `${Math.floor(ms/3600000)}h`; return `${Math.floor(ms/86400000)}d`; }
function formatNumber(n){ return n.toLocaleString('de-DE'); }

// Helper für Mod-Hierarchie - verhindert dass Mods Admins bannen/kicken
function canModerate(modMember, targetMember){
  if(!targetMember) return false;
  if(targetMember.id===modMember.guild.ownerId) return false;
  if(targetMember.roles.highest.position >= modMember.roles.highest.position) return false;
  if(!targetMember.moderatable && !targetMember.bannable && !targetMember.kickable) return false;
  return true;
}
async function getMemberFromArg(message, arg){
  const id=arg?.replace(/[<@!>]/g,''); if(!id) return null;
  return message.guild.members.cache.get(id) || await message.guild.members.fetch(id).catch(()=>null);
}

// ---------- TICKET - IN messageCreate EINSETZEN ----------
async function handleTicketCommands(message, command, args, prefix){
  // !ticketsetup
  if(command==='!ticketsetup'){
    if(!message.member.permissions.has(PermissionsBitField.Flags.Administrator)) return replyEmbed(message,'Keine Berechtigung','Nur Admins.',0xED4245);
    const ch=message.mentions.channels.first()||message.channel;
    const supportRole=message.mentions.roles.first();
    const logCh=message.mentions.channels.at(1);
    await TicketSetup.findOneAndUpdate({guildId:message.guild.id},{channelId:ch.id,supportRoleId:supportRole?.id||null,logChannelId:logCh?.id||null},{upsert:true,new:true});
    const row=new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ticket_create').setLabel('Ticket erstellen').setStyle(ButtonStyle.Primary));
    const panel=await ch.send({embeds:[new EmbedBuilder().setTitle('Ticket System').setDescription('Brauchst du Hilfe?\n\nKlicke auf den Button, um ein Ticket zu erstellen.\nEin Team-Mitglied meldet sich so schnell wie möglich.').setColor(0x5865F2).setTimestamp()],components:[row]});
    await TicketSetup.findOneAndUpdate({guildId:message.guild.id},{panelMessageId:panel.id});
    await reactDone(message); return replyEmbed(message,'Ticket-Panel erstellt',`Panel erstellt in ${ch}.${supportRole?`\nSupport-Rolle: ${supportRole}`:''}${logCh?`\nLog-Channel: ${logCh}`:''}\n\nWichtig: \`${prefix}ticketkategorie <ID>\` setzen.`,0x57F287);
  }
  if(command==='!ticketkategorie'){
    if(!message.member.permissions.has(PermissionsBitField.Flags.Administrator)) return replyEmbed(message,'Keine Berechtigung','Nur Admins.',0xED4245);
    const catId=args[0]?.replace(/[<#>]/g,''); if(!catId) return replyEmbed(message,'Ticket-Kategorie','Benutzung: `!ticketkategorie <Kategorie-ID>`',0xED4245);
    const cat=await message.guild.channels.fetch(catId).catch(()=>null); if(!cat||cat.type!==ChannelType.GuildCategory) return replyEmbed(message,'Fehler','Das ist keine Kategorie.',0xED4245);
    await TicketSetup.findOneAndUpdate({guildId:message.guild.id},{categoryId:catId},{upsert:true,new:true});
    await reactDone(message); return replyEmbed(message,'Ticket-Kategorie gesetzt',`Kategorie: ${cat.name}`,0x57F287);
  }
  if(command==='!ticket'){
    const setup=await TicketSetup.findOne({guildId:message.guild.id}); if(!setup?.categoryId) return replyEmbed(message,'Kein Ticket-System','Ein Admin muss zuerst `!ticketkategorie <ID>` setzen.',0xED4245);
    const ex=await Ticket.findOne({guildId:message.guild.id,userId:message.author.id,status:'open'}); if(ex) return replyEmbed(message,'Ticket vorhanden',`Du hast schon ein Ticket: <#${ex.channelId}>`,0xED4245);
    const reason=args.join(' ')||'Über Command erstellt';
    const ch=await message.guild.channels.create({name:`ticket-${message.author.username.toLowerCase().replace(/[^a-z0-9]/g,'-').slice(0,20)}`,type:ChannelType.GuildText,parent:setup.categoryId,permissionOverwrites:[{id:message.guild.id,deny:[PermissionsBitField.Flags.ViewChannel]},{id:message.author.id,allow:[PermissionsBitField.Flags.ViewChannel,PermissionsBitField.Flags.SendMessages,PermissionsBitField.Flags.ReadMessageHistory]},{id:message.guild.members.me.id,allow:[PermissionsBitField.Flags.ViewChannel,PermissionsBitField.Flags.SendMessages,PermissionsBitField.Flags.ManageChannels]}]}).catch(()=>null);
    if(!ch) return replyEmbed(message,'Fehler','Ticket-Kategorie nicht gefunden.',0xED4245);
    await Ticket.create({guildId:message.guild.id,userId:message.author.id,userTag:message.author.tag,channelId:ch.id,reason});
    await ch.send({content:`<@${message.author.id}>`,embeds:[new EmbedBuilder().setTitle('Neues Ticket').setDescription(`Grund: ${reason}\nBitte beschreibe dein Anliegen genau.`).setColor(0x5865F2).setTimestamp()],components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ticket_close').setLabel('Schliessen').setStyle(ButtonStyle.Danger),new ButtonBuilder().setCustomId('ticket_claim').setLabel('Claimen').setStyle(ButtonStyle.Primary))]});
    await reactDone(message); return replyEmbed(message,'Ticket erstellt',`Dein Ticket: ${ch}\nGrund: ${reason}`,0x57F287);
  }
  if(command==='!close'){
    const t=await Ticket.findOne({channelId:message.channel.id,status:'open'}); if(!t) return replyEmbed(message,'Kein Ticket','Dieser Channel ist kein offenes Ticket.',0xED4245);
    // Nur Ticket-Owner, Support oder Mod darf schliessen
    const isOwnerTicket=t.userId===message.author.id;
    const isMod=message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers);
    if(!isOwnerTicket&&!isMod) return replyEmbed(message,'Keine Berechtigung','Nur der Ticket-Ersteller oder das Team kann schliessen.',0xED4245);
    await message.channel.send({embeds:[new EmbedBuilder().setTitle('Ticket wird geschlossen').setDescription(`Geschlossen von ${message.author.tag}. Channel wird in 5 Sekunden gelöscht.`).setColor(0x2B2D31).setTimestamp()]});
    t.status='closed'; await t.save(); setTimeout(()=>message.channel.delete().catch(()=>{}),5000); return;
  }
  if(command==='!claim'){
    const t=await Ticket.findOne({channelId:message.channel.id,status:'open'}); if(!t) return replyEmbed(message,'Kein Ticket','Kein offenes Ticket.',0xED4245);
    if(t.claimedBy) return replyEmbed(message,'Bereits geclaimt',`Geclaimt von ${t.claimedByTag}`,0xFEE75C);
    t.claimedBy=message.author.id; t.claimedByTag=message.author.tag; await t.save();
    await reactDone(message); return replyEmbed(message,'Ticket geclaimt',`${message.author.tag} kümmert sich jetzt um dieses Ticket.`,0x57F287);
  }
  if(command==='!add'){
    const t=await Ticket.findOne({channelId:message.channel.id,status:'open'}); if(!t) return replyEmbed(message,'Kein Ticket','Nur in Tickets.',0xED4245);
    const u=message.mentions.members.first()||(args[0]?await getMemberFromArg(message,args[0]):null); if(!u) return replyEmbed(message,'Hinzufügen','Benutzung: `!add @User`',0xED4245);
    await message.channel.permissionOverwrites.edit(u,{ViewChannel:true,SendMessages:true});
    await reactDone(message); return replyEmbed(message,'User hinzugefügt',`${u} wurde zum Ticket hinzugefügt.`,0x57F287);
  }
  if(command==='!remove'){
    const t=await Ticket.findOne({channelId:message.channel.id,status:'open'}); if(!t) return replyEmbed(message,'Kein Ticket','Nur in Tickets.',0xED4245);
    const u=message.mentions.members.first()||(args[0]?await getMemberFromArg(message,args[0]):null); if(!u) return replyEmbed(message,'Entfernen','Benutzung: `!remove @User`',0xED4245);
    await message.channel.permissionOverwrites.edit(u,{ViewChannel:false,SendMessages:false});
    await reactDone(message); return replyEmbed(message,'User entfernt',`${u} wurde aus dem Ticket entfernt.`,0x57F287);
  }
  if(command==='!tickets'){
    if(!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) return replyEmbed(message,'Keine Berechtigung','Nur Team.',0xED4245);
    const open=await Ticket.find({guildId:message.guild.id,status:'open'});
    if(!open.length) return replyEmbed(message,'Offene Tickets','Es gibt aktuell keine offenen Tickets.',0x57F287);
    const list=open.map(t=>`<#${t.channelId}> - <@${t.userId}> - ${t.reason} - Geclaimt: ${t.claimedByTag||'Niemand'}`).join('\n');
    await reactDone(message); return replyEmbed(message,`Offene Tickets - ${open.length}`,list,0x5865F2);
  }
  return null; // kein Ticket-Command, weiter
}

// ---------- MOD - IN messageCreate EINSETZEN ----------
async function handleModCommands(message, command, args, prefix){
  if(command==='!ban'){
    if(!message.member.permissions.has(PermissionsBitField.Flags.BanMembers)) return replyEmbed(message,'Keine Berechtigung','Du benötigst Mitglieder bannen.',0xED4245);
    let u=message.mentions.members.first()||(args[0]?await getMemberFromArg(message,args[0]):null); if(!u) return replyEmbed(message,'Bannen','Benutzung: `!ban @User Grund`',0xED4245);
    if(!canModerate(message.member,u)) return replyEmbed(message,'Nicht möglich','Dieser User steht über dir oder kann nicht gebannt werden.',0xED4245);
    const reason=args.slice(1).join(' ')||'Kein Grund angegeben'; if(!u.bannable) return replyEmbed(message,'Nicht möglich','Dieser User kann nicht gebannt werden.',0xED4245);
    try{ await u.send({embeds:[new EmbedBuilder().setTitle('Gebannt').setDescription(`Server: ${message.guild.name}\nGrund: ${reason}\nVon: ${message.author.tag}`).setColor(0xED4245).setTimestamp()]}); }catch{}
    await u.ban({reason}); await reactDone(message); return replyEmbed(message,'User gebannt',`${u.user.tag} wurde gebannt.\nGrund: ${reason}`,0x57F287);
  }
  if(command==='!kick'){
    if(!message.member.permissions.has(PermissionsBitField.Flags.KickMembers)) return replyEmbed(message,'Keine Berechtigung','Du benötigst Mitglieder kicken.',0xED4245);
    let u=message.mentions.members.first()||(args[0]?await getMemberFromArg(message,args[0]):null); if(!u) return replyEmbed(message,'Kicken','Benutzung: `!kick @User Grund`',0xED4245);
    if(!canModerate(message.member,u)) return replyEmbed(message,'Nicht möglich','Dieser User steht über dir.',0xED4245);
    const reason=args.slice(1).join(' ')||'Kein Grund angegeben'; await u.kick(reason); await reactDone(message); return replyEmbed(message,'User gekickt',`${u.user.tag} wurde gekickt.\nGrund: ${reason}`,0x57F287);
  }
  if(command==='!mute'||command==='!timeout'){
    if(!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) return replyEmbed(message,'Keine Berechtigung','Du benötigst Mitglieder moderieren.',0xED4245);
    let u=message.mentions.members.first()||(args[0]?await getMemberFromArg(message,args[0]):null); if(!u) return replyEmbed(message,'Mute','Benutzung: `!mute @User 10m Grund`',0xED4245);
    const ms=parseDuration(args[1]); if(!ms) return replyEmbed(message,'Mute','Benutzung: `!mute @User 10m Grund`',0xED4245);
    const reason=args.slice(2).join(' ')||'Kein Grund angegeben'; await u.timeout(ms,reason); await reactDone(message); return replyEmbed(message,'User gemutet',`${u} wurde für ${formatDuration(ms)} gemutet.\nGrund: ${reason}`,0x57F287);
  }
  if(command==='!unmute'){
    if(!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) return replyEmbed(message,'Keine Berechtigung','Du benötigst Mitglieder moderieren.',0xED4245);
    let t=message.mentions.members.first()||(args[0]?await getMemberFromArg(message,args[0]):null); if(!t) return replyEmbed(message,'Unmute','Benutzung: `!unmute @User`',0xED4245);
    await t.timeout(null); await reactDone(message); return replyEmbed(message,'User entmutet',`${t} wurde entmutet.`,0x57F287);
  }
  if(command==='!warn'){
    if(!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) return replyEmbed(message,'Keine Berechtigung','Du benötigst Mitglieder moderieren.',0xED4245);
    let t=message.mentions.members.first()||(args[0]?await getMemberFromArg(message,args[0]):null); if(!t) return replyEmbed(message,'Warn','Benutzung: `!warn @User Grund`',0xED4245);
    const reason=args.slice(1).join(' ')||'Kein Grund angegeben';
    await Warn.create({guildId:message.guild.id,userId:t.id,userTag:t.user.tag,reason,warnedBy:message.author.id,warnedByTag:message.author.tag});
    const count=await Warn.countDocuments({guildId:message.guild.id,userId:t.id});
    await reactDone(message); return replyEmbed(message,'User verwarnt',`${t} wurde verwarnt.\nGrund: ${reason}\nWarns insgesamt: ${count}`,0xFEE75C);
  }
  if(command==='!warnings'){
    const t=message.mentions.users.first()||message.author;
    const warns=await Warn.find({guildId:message.guild.id,userId:t.id}).sort({createdAt:-1}).limit(10);
    if(!warns.length) return replyEmbed(message,'Warns',`${t} hat 0 Warns.`,0x57F287);
    const list=warns.map((w,i)=>`${i+1}. ${w.reason} - Von ${w.warnedByTag} - <t:${Math.floor(new Date(w.createdAt).getTime()/1000)}:D>`).join('\n');
    await reactDone(message); return replyEmbed(message,`Warns - ${t.username}`,`${t} hat ${warns.length} Warns:\n\n${list}`,0xFEE75C);
  }
  if(command==='!unwarn'){
    if(!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) return replyEmbed(message,'Keine Berechtigung','Du benötigst Mitglieder moderieren.',0xED4245);
    let t=message.mentions.users.first(); if(!t&&args[0]) t=await client.users.fetch(args[0].replace(/[<@!>]/g,'')).catch(()=>null); if(!t) return replyEmbed(message,'Unwarn','Benutzung: `!unwarn @User`',0xED4245);
    const last=await Warn.findOne({guildId:message.guild.id,userId:t.id}).sort({createdAt:-1}); if(!last) return replyEmbed(message,'Unwarn',`${t} hat keine Warns.`,0xED4245);
    await Warn.findByIdAndDelete(last._id); await reactDone(message); return replyEmbed(message,'Warn entfernt',`Ein Warn von ${t} wurde entfernt.\nGrund war: ${last.reason}`,0x57F287);
  }
  if(command==='!clear'||command==='!purge'){
    if(!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) return replyEmbed(message,'Keine Berechtigung','Du benötigst Nachrichten verwalten.',0xED4245);
    const amount=parseInt(args[0]); if(!amount||amount<1||amount>100) return replyEmbed(message,'Clear','Benutzung: `!clear 10`',0xED4245);
    await message.delete().catch(()=>{}); await message.channel.bulkDelete(amount,true).catch(()=>{});
    const r=await message.channel.send({embeds:[new EmbedBuilder().setTitle('Nachrichten gelöscht').setDescription(`${amount} Nachrichten wurden gelöscht.`).setColor(0x57F287).setTimestamp()]}); setTimeout(()=>r.delete().catch(()=>{}),5000); return r;
  }
  if(command==='!slowmode'){
    if(!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) return replyEmbed(message,'Keine Berechtigung','Du benötigst Kanäle verwalten.',0xED4245);
    const sec=parseInt(args[0]); if(isNaN(sec)||sec<0||sec>21600) return replyEmbed(message,'Slowmode','Benutzung: `!slowmode 5` (0-21600, 0 = aus)',0xED4245);
    await message.channel.setRateLimitPerUser(sec); await reactDone(message); return replyEmbed(message,'Slowmode gesetzt',sec===0?'Slowmode ist jetzt aus.':`Slowmode ist jetzt ${sec} Sekunden.`,0x57F287);
  }
  if(command==='!nick'){
    if(!message.member.permissions.has(PermissionsBitField.Flags.ManageNicknames)) return replyEmbed(message,'Keine Berechtigung','Du benötigst Nicknames verwalten.',0xED4245);
    let t=message.mentions.members.first()||(args[0]?await getMemberFromArg(message,args[0]):null); if(!t) return replyEmbed(message,'Nickname','Benutzung: `!nick @User NeuerName`',0xED4245);
    const newNick=args.slice(1).join(' '); if(!newNick) return replyEmbed(message,'Nickname','Benutzung: `!nick @User NeuerName`',0xED4245);
    try{ await t.setNickname(newNick); await reactDone(message); return replyEmbed(message,'Nickname geändert',`Nickname von ${t} ist jetzt ${newNick}.`,0x57F287); }catch{ return replyEmbed(message,'Fehler','Nickname konnte nicht geändert werden. Meine Rolle ist zu niedrig.',0xED4245); }
  }
  return null;
}

// ---------- ECONOMY - IN messageCreate EINSETZEN ----------
async function handleEconomyCommands(message, command, args, prefix){
  if(command==='!balance'||command==='!coins'){
    const t=message.mentions.users.first()||message.author;
    const eco=await Economy.findOne({userId:t.id,guildId:message.guild.id}); const coins=eco?.coins||0; const bank=eco?.bank||0;
    await reactDone(message); return replyEmbed(message,`Balance - ${t.username}`,'',0xFEE75C,[{name:'Coins',value:formatNumber(coins),inline:true},{name:'Bank',value:formatNumber(bank),inline:true},{name:'Gesamt',value:formatNumber(coins+bank),inline:true}]);
  }
  if(command==='!pay'){
    const t=message.mentions.users.first(); const amt=parseInt(args[1]); if(!t||isNaN(amt)||amt<=0) return replyEmbed(message,'Pay','Benutzung: `!pay @User 100`',0xED4245);
    if(t.id===message.author.id) return replyEmbed(message,'Pay','Du kannst dir selbst keine Coins schicken.',0xED4245);
    const sender=await Economy.findOne({userId:message.author.id,guildId:message.guild.id}); if(!sender||sender.coins<amt) return replyEmbed(message,'Nicht genug Coins',`Du hast nur ${sender?.coins||0} Coins.`,0xED4245);
    await Economy.findOneAndUpdate({userId:message.author.id,guildId:message.guild.id},{$inc:{coins:-amt}},{upsert:true});
    await Economy.findOneAndUpdate({userId:t.id,guildId:message.guild.id},{$inc:{coins:amt}},{upsert:true});
    await reactDone(message); return replyEmbed(message,'Coins gesendet',`Du hast ${amt} Coins an ${t} gesendet.`,0x57F287);
  }
  if(command==='!work'){
    const reward=50+Math.floor(Math.random()*150);
    await Economy.findOneAndUpdate({userId:message.author.id,guildId:message.guild.id},{$inc:{coins:reward}},{upsert:true});
    await reactDone(message); return replyEmbed(message,'Arbeiten',`Du hast gearbeitet und ${reward} Coins verdient.`,0x57F287);
  }
  if(command==='!deposit'){
    const amt=parseInt(args[0]); if(isNaN(amt)||amt<=0) return replyEmbed(message,'Einzahlen','Benutzung: `!deposit 100`',0xED4245);
    const eco=await Economy.findOne({userId:message.author.id,guildId:message.guild.id}); if(!eco||eco.coins<amt) return replyEmbed(message,'Nicht genug Coins',`Du hast nur ${eco?.coins||0} Coins.`,0xED4245);
    await Economy.findOneAndUpdate({userId:message.author.id,guildId:message.guild.id},{$inc:{coins:-amt,bank:amt}});
    await reactDone(message); return replyEmbed(message,'Eingezahlt',`${amt} Coins wurden in die Bank eingezahlt.`,0x57F287);
  }
  if(command==='!withdraw'){
    const amt=parseInt(args[0]); if(isNaN(amt)||amt<=0) return replyEmbed(message,'Abheben','Benutzung: `!withdraw 100`',0xED4245);
    const eco=await Economy.findOne({userId:message.author.id,guildId:message.guild.id}); if(!eco||eco.bank<amt) return replyEmbed(message,'Nicht genug in der Bank',`Du hast nur ${eco?.bank||0} Coins in der Bank.`,0xED4245);
    await Economy.findOneAndUpdate({userId:message.author.id,guildId:message.guild.id},{$inc:{coins:amt,bank:-amt}});
    await reactDone(message); return replyEmbed(message,'Abgehoben',`${amt} Coins wurden aus der Bank abgehoben.`,0x57F287);
  }
  return null;
}

// SO IN messageCreate EINBAUEN (nach den Befehlen aus Teil 1):
// let done = await handleTicketCommands(message, command, args, prefix); if(done) return;
// done = await handleModCommands(message, command, args, prefix); if(done) return;
// done = await handleEconomyCommands(message, command, args, prefix); if(done) return;


// ==================== TEIL 3 - FUN + USER + WELCOME + HELP + LOGGER ====================

const welcomeSchema = new mongoose.Schema({ guildId:String, channelId:String, text:{type:String,default:'Willkommen {user} auf {server}! Du bist Member #{member}'}, enabled:{type:Boolean,default:true} });
const WelcomeConfig = mongoose.models.WelcomeConfig || mongoose.model('WelcomeConfig', welcomeSchema);
const afkSchema = new mongoose.Schema({ guildId:String, userId:String, reason:String, createdAt:{type:Date,default:Date.now} });
const AFK = mongoose.models.AFK || mongoose.model('AFK', afkSchema);
const giveawaySchema = new mongoose.Schema({ guildId:String, channelId:String, messageId:String, prize:String, endsAt:Date, createdBy:String, ended:{type:Boolean,default:false}, participants:{type:[String],default:[]} });
const Giveaway = mongoose.models.Giveaway || mongoose.model('Giveaway', giveawaySchema);

// ---------- LOGGER - nur Edit / Delete, kein Spam ----------
client.on('messageUpdate', async (o,n)=>{
  try{
    if(!o.guild||o.author?.bot) return; if(o.content===n.content) return;
    const logId=await getLogChannel(o.guild.id); if(!logId) return;
    const ch=o.guild.channels.cache.get(logId)||await o.guild.channels.fetch(logId).catch(()=>null); if(!ch) return;
    ch.send({embeds:[new EmbedBuilder().setTitle('Nachricht bearbeitet').setColor(0xFEE75C).addFields({name:'User',value:`${o.author} - \`${o.author.tag}\``,inline:true},{name:'Channel',value:`${o.channel}`,inline:true},{name:'Vorher',value:o.content?.slice(0,1000)||'Leer',inline:false},{name:'Nachher',value:n.content?.slice(0,1000)||'Leer',inline:false}).setFooter({text:`User ID: ${o.author.id} | Message ID: ${o.id}`}).setTimestamp()]}).catch(()=>{});
  }catch{}
});
client.on('messageDelete', async (m)=>{
  try{
    if(!m.guild||m.author?.bot) return;
    const logId=await getLogChannel(m.guild.id); if(!logId) return;
    const ch=m.guild.channels.cache.get(logId)||await m.guild.channels.fetch(logId).catch(()=>null); if(!ch) return;
    ch.send({embeds:[new EmbedBuilder().setTitle('Nachricht gelöscht').setColor(0xED4245).addFields({name:'User',value:m.author?`${m.author} - \`${m.author.tag}\``:'Unbekannt',inline:true},{name:'Channel',value:`${m.channel}`,inline:true},{name:'Inhalt',value:m.content?.slice(0,1000)||'Keine Text-Nachricht',inline:false}).setFooter({text:`User ID: ${m.author?.id} | Message ID: ${m.id}`}).setTimestamp()]}).catch(()=>{});
  }catch{}
});

// ---------- WELCOME ----------
client.on('guildMemberAdd', async (member)=>{
  try{
    const w=await WelcomeConfig.findOne({guildId:member.guild.id}); if(w&&w.enabled){
      const ch=member.guild.channels.cache.get(w.channelId)||await member.guild.channels.fetch(w.channelId).catch(()=>null);
      if(ch){ const txt=w.text.replaceAll('{user}',`${member}`).replaceAll('{server}',member.guild.name).replaceAll('{member}',`${member.guild.memberCount}`); ch.send({embeds:[new EmbedBuilder().setTitle('Willkommen').setDescription(txt).setColor(0x57F287).setThumbnail(member.displayAvatarURL()).setTimestamp()]}).catch(()=>{}); }
    }
  }catch{}
});

// ---------- FUN + USER + WELCOME + HELP ----------
async function handleFunUserCommands(message, command, args, prefix){
  if(command==='!poll'){
    const text=args.join(' '); if(!text) return replyEmbed(message,'Umfrage','Benutzung: `!poll Soll der Bot bleiben?`',0xED4245);
    await reactDone(message);
    const r=await message.channel.send({embeds:[new EmbedBuilder().setTitle('Umfrage').setDescription(text).setColor(0x5865F2).addFields({name:'Erstellt von',value:message.author.tag,inline:true}).setFooter({text:'Abstimmen mit ✅ oder ❌'}).setTimestamp()]});
    await r.react('✅').catch(()=>{}); await r.react('❌').catch(()=>{}); return r;
  }
  if(command==='!suggest'){
    const text=args.join(' '); if(!text) return replyEmbed(message,'Vorschlag','Benutzung: `!suggest Dein Vorschlag`',0xED4245);
    await reactDone(message);
    const r=await message.channel.send({embeds:[new EmbedBuilder().setTitle('Neuer Vorschlag').setDescription(text).setColor(0xFEE75C).addFields({name:'Von',value:`${message.author} - \`${message.author.tag}\``,inline:true}).setFooter({text:'Abstimmen mit ✅ oder ❌'}).setTimestamp()]});
    await r.react('✅').catch(()=>{}); await r.react('❌').catch(()=>{}); return r;
  }
  if(command==='!giveaway'){
    if(!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) return replyEmbed(message,'Keine Berechtigung','Du benötigst Nachrichten verwalten.',0xED4245);
    const timeArg=args[0]; const prize=args.slice(1).join(' '); if(!timeArg||!prize) return replyEmbed(message,'Giveaway','Benutzung: `!giveaway 10m Nitro`',0xED4245);
    const ms=parseDuration(timeArg); if(!ms) return replyEmbed(message,'Giveaway','Benutzung: 10s, 10m, 1h, 1d',0xED4245);
    await reactDone(message);
    const msg=await message.channel.send({embeds:[new EmbedBuilder().setTitle('Giveaway').setDescription(`Preis: ${prize}\n\nKlicke unten auf den Button um teilzunehmen.\nEndet in ${timeArg}`).setColor(0xFEE75C).addFields({name:'Erstellt von',value:message.author.tag,inline:true}).setTimestamp()]});
    const gw=await Giveaway.create({guildId:message.guild.id,channelId:message.channel.id,messageId:msg.id,prize,endsAt:new Date(Date.now()+ms),createdBy:message.author.tag});
    const row=new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(`giveaway_${gw._id}`).setLabel('Teilnehmen').setStyle(ButtonStyle.Success));
    await msg.edit({components:[row]});
    setTimeout(async ()=>{
      const fresh=await Giveaway.findById(gw._id); await Giveaway.findByIdAndUpdate(gw._id,{ended:true});
      let win='Niemand hat teilgenommen.';
      if(fresh?.participants?.length){ const wid=fresh.participants[Math.floor(Math.random()*fresh.participants.length)]; win=`<@${wid}> hat ${prize} gewonnen.`; }
      message.channel.send({embeds:[new EmbedBuilder().setTitle('Giveaway beendet').setDescription(`Giveaway ${prize} ist vorbei.\n\nGewinner: ${win}`).setColor(0xFEE75C).setTimestamp()]}).catch(()=>{});
    },ms);
    return msg;
  }
  if(command==='!avatar'){
    const t=message.mentions.users.first()||message.author;
    const url=t.displayAvatarURL({size:1024,extension:'png',forceStatic:false});
    await reactDone(message);
    return replyEmbed(message,`Avatar von ${t.username}`,'',0x5865F2,[{name:'User',value:`${t} - \`${t.tag}\``,inline:true},{name:'ID',value:`\`${t.id}\``,inline:true},{name:'Link',value:`[Avatar öffnen](${url})`,inline:false}]);
  }
  if(command==='!banner'){
    const t=message.mentions.users.first()||message.author;
    const f=await client.users.fetch(t.id,{force:true}).catch(()=>t);
    const url=f.bannerURL({size:1024,extension:'png'}); if(!url) return replyEmbed(message,'Banner',`${t.username} hat kein Banner gesetzt.`,0xED4245);
    await reactDone(message);
    return message.reply({embeds:[new EmbedBuilder().setTitle(`Banner von ${t.username}`).setColor(0x5865F2).setImage(url).setTimestamp()]});
  }
  if(command==='!userinfo'||command==='!user'){
    const t=message.mentions.users.first()||message.author;
    const m=message.guild.members.cache.get(t.id)||await message.guild.members.fetch(t.id).catch(()=>null);
    const lvl=await Level.findOne({userId:t.id,guildId:message.guild.id});
    const eco=await Economy.findOne({userId:t.id,guildId:message.guild.id});
    await reactDone(message);
    return replyEmbed(message,`Userinfo - ${t.username}`,`Alle Infos zu ${t}`,0x5865F2,[
      {name:'ID',value:`\`${t.id}\``,inline:true},
      {name:'Account erstellt',value:`<t:${Math.floor(t.createdTimestamp/1000)}:D>`,inline:true},
      {name:'Server beigetreten',value:m?.joinedTimestamp?`<t:${Math.floor(m.joinedTimestamp/1000)}:D>`:'Unbekannt',inline:true},
      {name:'Rollen',value:m?m.roles.cache.filter(r=>r.id!==message.guild.id).map(r=>`${r}`).join(' ')||'Keine':'Unbekannt',inline:false},
      {name:'Level',value:lvl?`Level ${lvl.level} | ${lvl.xp} XP`:'Noch kein Level',inline:true},
      {name:'Nachrichten',value:`${lvl?.messages||0}`,inline:true},
      {name:'Voice-Time',value:formatVoice(lvl?.voiceTime||0),inline:true},
      {name:'Coins',value:formatNumber(eco?.coins||0),inline:true}
    ]);
  }
  if(command==='!afk'){
    const reason=args.join(' ')||'Bin kurz weg';
    await AFK.findOneAndUpdate({guildId:message.guild.id,userId:message.author.id},{reason},{upsert:true,new:true});
    await reactDone(message); return replyEmbed(message,'AFK gesetzt',`Du bist jetzt AFK.\nGrund: ${reason}`,0xFEE75C);
  }
  if(command==='!sag'){
    if(!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) return replyEmbed(message,'Keine Berechtigung','Du benötigst Nachrichten verwalten.',0xED4245);
    const text=args.join(' '); if(!text) return replyEmbed(message,'Sag','Benutzung: `!sag Hallo`',0xED4245);
    await message.delete().catch(()=>{});
    return message.channel.send({embeds:[new EmbedBuilder().setDescription(text).setColor(0x5865F2).setTimestamp()]});
  }
  if(command==='!sendmessage'){
    if(!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) return replyEmbed(message,'Keine Berechtigung','Du benötigst Nachrichten verwalten.',0xED4245);
    const ch=message.mentions.channels.first(); if(!ch) return replyEmbed(message,'Senden','Benutzung: `!sendmessage #channel Text`',0xED4245);
    const text=args.slice(1).join(' '); if(!text) return replyEmbed(message,'Senden','Text fehlt.',0xED4245);
    await ch.send({embeds:[new EmbedBuilder().setTitle('Nachricht').setDescription(text).setColor(0x5865F2).setFooter({text:`Gesendet von ${message.author.tag}`}).setTimestamp()]});
    await reactDone(message); return replyEmbed(message,'Gesendet',`Nachricht wurde in ${ch} gesendet.`,0x57F287);
  }
  if(command==='!lock'){
    if(!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) return replyEmbed(message,'Keine Berechtigung','Du benötigst Kanäle verwalten.',0xED4245);
    await message.channel.permissionOverwrites.edit(message.guild.roles.everyone,{SendMessages:false});
    await reactDone(message); return replyEmbed(message,'Channel gesperrt','In diesem Channel kann jetzt niemand mehr schreiben.',0x57F287);
  }
  if(command==='!unlock'){
    if(!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) return replyEmbed(message,'Keine Berechtigung','Du benötigst Kanäle verwalten.',0xED4245);
    await message.channel.permissionOverwrites.edit(message.guild.roles.everyone,{SendMessages:true});
    await reactDone(message); return replyEmbed(message,'Channel entsperrt','Ihr könnt hier wieder schreiben.',0x57F287);
  }
  if(command==='!lockall'||command==='!unlockall'){
    if(!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) return replyEmbed(message,'Keine Berechtigung','Du benötigst Kanäle verwalten.',0xED4245);
    if(args[0]!=='confirm') return replyEmbed(message,'Bestätigung nötig',`Bist du sicher? Benutzung: \`${command} confirm\`\nDamit werden alle Text-Channels ${command==='!lockall'?'gesperrt':'entsperrt'}.`,0xFEE75C);
    const val=command==='!lockall'?false:true; let count=0;
    const tcs=message.guild.channels.cache.filter(c=>c.type===ChannelType.GuildText);
    for(const [,ch] of tcs){ try{ await ch.permissionOverwrites.edit(message.guild.roles.everyone,{SendMessages:val}); count++; }catch{} }
    await reactDone(message); return replyEmbed(message,val?'Alle Channels entsperrt':'Alle Channels gesperrt',`${count} Channels wurden ${val?'entsperrt':'gesperrt'}.`,0x57F287);
  }
  if(command==='!ping'){
    await reactDone(message); return replyEmbed(message,'Pong',`Ping: ${client.ws.ping}ms`,0x57F287);
  }
  if(command==='!serverinfo'||command==='!server'){
    const g=message.guild; await reactDone(message);
    return replyEmbed(message,`Serverinfo - ${g.name}`,'Alle Infos zu diesem Server',0x5865F2,[
      {name:'ID',value:`\`${g.id}\``,inline:true},{name:'Owner',value:`<@${g.ownerId}>`,inline:true},{name:'Member',value:`${g.memberCount}`,inline:true},
      {name:'Erstellt',value:`<t:${Math.floor(g.createdTimestamp/1000)}:D>`,inline:true},{name:'Channels',value:`${g.channels.cache.size}`,inline:true},{name:'Rollen',value:`${g.roles.cache.size}`,inline:true},{name:'Prefix',value:`\`${prefix}\``,inline:true}
    ]);
  }
  if(command==='!uptime'){
    const up=process.uptime(); const h=Math.floor(up/3600); const m=Math.floor((up%3600)/60); const s=Math.floor(up%60);
    await reactDone(message); return replyEmbed(message,'Uptime',`Bot läuft seit ${h}h ${m}m ${s}s`,0x57F287);
  }
  if(command==='!stats'){
    let tu=0; client.guilds.cache.forEach(g=>tu+=g.memberCount||0);
    await reactDone(message); return replyEmbed(message,'Bot Stats','',0x57F287,[{name:'Server',value:`${client.guilds.cache.size}`,inline:true},{name:'User Total',value:`${tu}`,inline:true},{name:'Ping',value:`${client.ws.ping}ms`,inline:true}]);
  }
  if(command==='!enablewm'){
    if(!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) return replyEmbed(message,'Keine Berechtigung','Du benötigst Kanäle verwalten.',0xED4245);
    const ch=message.mentions.channels.first(); if(!ch) return replyEmbed(message,'Welcome','Benutzung: `!enablewm #channel`',0xED4245);
    await WelcomeConfig.findOneAndUpdate({guildId:message.guild.id},{channelId:ch.id,enabled:true},{upsert:true,new:true});
    await reactDone(message); return replyEmbed(message,'Welcome aktiviert',`Neue Mitglieder werden jetzt in ${ch} begrüßt.`,0x57F287);
  }
  if(command==='!disablewm'){
    if(!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) return replyEmbed(message,'Keine Berechtigung','Du benötigst Kanäle verwalten.',0xED4245);
    await WelcomeConfig.findOneAndDelete({guildId:message.guild.id});
    await reactDone(message); return replyEmbed(message,'Welcome deaktiviert','Neue Mitglieder werden nicht mehr begrüßt.',0x57F287);
  }
  if(command==='!editwm'){
    if(!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) return replyEmbed(message,'Keine Berechtigung','Du benötigst Kanäle verwalten.',0xED4245);
    const txt=args.join(' '); if(!txt) return replyEmbed(message,'Welcome-Text','Benutzung: `!editwm Willkommen {user} auf {server}!` - Platzhalter: {user} {server} {member}',0xED4245);
    await WelcomeConfig.findOneAndUpdate({guildId:message.guild.id},{text:txt},{upsert:true,new:true});
    await reactDone(message); return replyEmbed(message,'Welcome-Text gesetzt',txt,0x57F287);
  }
  if(command==='!messagelog'){
    if(!message.member.permissions.has(PermissionsBitField.Flags.Administrator)) return replyEmbed(message,'Keine Berechtigung','Nur Admins.',0xED4245);
    if(args[0]?.toLowerCase()==='off'){ await LogConfig.findOneAndDelete({guildId:message.guild.id}); return replyEmbed(message,'Message Log deaktiviert','Es werden keine Nachrichten mehr geloggt.',0xED4245); }
    const tc=message.mentions.channels.first(); if(!tc) return replyEmbed(message,'Message Log','Benutzung: `!messagelog #logs` oder `!messagelog off`',0xED4245);
    await LogConfig.findOneAndUpdate({guildId:message.guild.id},{channelId:tc.id,enabled:true},{upsert:true,new:true});
    return replyEmbed(message,'Message Log aktiviert',`Bearbeitete und gelöschte Nachrichten werden jetzt in ${tc} geloggt.`,0x57F287);
  }
  if(command==='!rules'){
    await reactDone(message);
    return replyEmbed(message,`Regeln - ${message.guild.name}`,'Bitte halte dich an diese Regeln:',0xED4245,[
      {name:'1. Respekt',value:'Beleidige niemanden, bleib freundlich.',inline:false},
      {name:'2. Kein Spam',value:'Kein Spam, keine Werbung ohne Erlaubnis.',inline:false},
      {name:'3. Kein NSFW',value:'Keine NSFW-Inhalte.',inline:false},
      {name:'4. Mod-Team',value:'Anweisungen vom Mod-Team befolgen.',inline:false}
    ]);
  }
  if(command==='!help'){
    await reactDone(message);
    return replyEmbed(message,'Beni Bot - Commands','Alle Commands funktionieren als Slash `/` und als Prefix `!`.\n\n**Moderation:** !ban, !kick, !mute, !unmute, !warn, !warnings, !unwarn, !clear, !slowmode, !nick\n**Ticket:** !ticket, !ticketsetup, !ticketkategorie, !close, !claim, !add, !remove, !tickets\n**Level:** !rank, !setlevel, /rank, /setlevel\n**Economy:** !balance, !pay, !work, !deposit, !withdraw\n**Fun:** !8ball, !poll, !suggest, !giveaway\n**User:** !avatar, !banner, !userinfo, !afk\n**Channel:** !sag, !sendmessage, !lock, !unlock, !lockall confirm, !unlockall confirm\n**Info:** !help, !ping, !serverinfo, !stats, !uptime, !rules\n**Setup:** !setprefix, !enablewm, !disablewm, !editwm, !messagelog\n**Owner:** /admin (nur Owner)',0x5865F2);
  }
  return null;
}

// SO IN messageCreate EINBAUEN (nach Teil 2):
// let done = await handleFunUserCommands(message, command, args, prefix); if(done) return;
// if(!done) { await reactDone(message); return replyEmbed(message,'Command nicht gefunden',`Der Command \`${prefix}${command.slice(1)}\` existiert nicht. Schau mit \`${prefix}help\`.`,0xED4245); }

// ---------- GIVEAWAY BUTTON ----------
client.on('interactionCreate', async (i)=>{
  try{
    if(i.isButton() && i.customId.startsWith('giveaway_')){
      const gwId=i.customId.replace('giveaway_','');
      const gw=await Giveaway.findById(gwId).catch(()=>null); if(!gw||gw.ended) return i.reply({content:'Dieses Giveaway ist schon vorbei.',ephemeral:true}).catch(()=>{});
      if(gw.participants.includes(i.user.id)) return i.reply({content:'Du nimmst schon teil.',ephemeral:true}).catch(()=>{});
      gw.participants.push(i.user.id); await gw.save();
      return i.reply({embeds:[new EmbedBuilder().setTitle('Teilnahme bestätigt').setDescription(`Du nimmst am Giveaway ${gw.prize} teil.`).setColor(0x57F287).setTimestamp()],ephemeral:true}).catch(()=>{});
    }
    if(i.isButton() && i.customId==='ticket_create'){
      await i.deferReply({ephemeral:true}).catch(()=>{});
      const setup=await TicketSetup.findOne({guildId:i.guild.id}); if(!setup?.categoryId) return i.editReply({embeds:[new EmbedBuilder().setTitle('Kein Ticket-System').setDescription('Ein Admin muss zuerst `!ticketkategorie <ID>` setzen.').setColor(0xED4245)]}).catch(()=>{});
      const ex=await Ticket.findOne({guildId:i.guild.id,userId:i.user.id,status:'open'}); if(ex) return i.editReply({embeds:[new EmbedBuilder().setTitle('Ticket vorhanden').setDescription(`Du hast schon ein Ticket: <#${ex.channelId}>`).setColor(0xED4245)]}).catch(()=>{});
      const ch=await i.guild.channels.create({name:`ticket-${i.user.username.toLowerCase().replace(/[^a-z0-9]/g,'-').slice(0,20)}`,type:ChannelType.GuildText,parent:setup.categoryId,permissionOverwrites:[{id:i.guild.id,deny:[PermissionsBitField.Flags.ViewChannel]},{id:i.user.id,allow:[PermissionsBitField.Flags.ViewChannel,PermissionsBitField.Flags.SendMessages,PermissionsBitField.Flags.ReadMessageHistory]},{id:i.guild.members.me.id,allow:[PermissionsBitField.Flags.ViewChannel,PermissionsBitField.Flags.SendMessages,PermissionsBitField.Flags.ManageChannels]}]}).catch(()=>null);
      if(!ch) return i.editReply({embeds:[new EmbedBuilder().setTitle('Fehler').setDescription('Ticket-Kategorie nicht gefunden.').setColor(0xED4245)]}).catch(()=>{});
      await Ticket.create({guildId:i.guild.id,userId:i.user.id,userTag:i.user.tag,channelId:ch.id,reason:'Über Panel erstellt'});
      await ch.send({content:`<@${i.user.id}>`,embeds:[new EmbedBuilder().setTitle('Neues Ticket').setDescription('Bitte beschreibe dein Anliegen so genau wie möglich.').setColor(0x5865F2).setTimestamp()],components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ticket_close').setLabel('Schliessen').setStyle(ButtonStyle.Danger),new ButtonBuilder().setCustomId('ticket_claim').setLabel('Claimen').setStyle(ButtonStyle.Primary))]});
      return i.editReply({embeds:[new EmbedBuilder().setTitle('Ticket erstellt').setDescription(`Dein Ticket: ${ch}`).setColor(0x57F287)]}).catch(()=>{});
    }
    if(i.isButton() && i.customId==='ticket_claim'){
      const t=await Ticket.findOne({channelId:i.channel.id,status:'open'}); if(!t) return i.reply({embeds:[new EmbedBuilder().setTitle('Kein Ticket').setDescription('Kein offenes Ticket.').setColor(0xED4245)],ephemeral:true}).catch(()=>{});
      if(t.claimedBy) return i.reply({embeds:[new EmbedBuilder().setTitle('Bereits geclaimt').setDescription(`Geclaimt von ${t.claimedByTag}`).setColor(0xFEE75C)],ephemeral:true}).catch(()=>{});
      t.claimedBy=i.user.id; t.claimedByTag=i.user.tag; await t.save();
      return i.reply({embeds:[new EmbedBuilder().setTitle('Ticket geclaimt').setDescription(`${i.user.tag} kümmert sich jetzt um dieses Ticket.`).setColor(0x57F287).setTimestamp()]}).catch(()=>{});
    }
  }catch(e){ console.log('Interaction Fehler:',e.message); }
});
