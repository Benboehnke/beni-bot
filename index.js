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
