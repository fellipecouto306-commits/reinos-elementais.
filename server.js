const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const bcrypt = require("bcryptjs");
const sqlite3 = require("sqlite3").verbose();
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 3000;
const db = new sqlite3.Database(process.env.DB_PATH || path.join(__dirname, "players.db"));

app.use(express.json({ limit: "20kb" }));
app.use(express.static(path.join(__dirname, "public")));

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS players (
    username TEXT PRIMARY KEY, password TEXT NOT NULL,
    x INTEGER DEFAULT 420, y INTEGER DEFAULT 300,
    level INTEGER DEFAULT 1, xp INTEGER DEFAULT 0, coins INTEGER DEFAULT 0,
    race TEXT DEFAULT 'Aventureiro'
  )`);
});

const online = new Map();
const boss = { x: 780, y: 360, hp: 1000, maxHp: 1000, alive: true };
let bossRespawn = null;

function publicPlayer(p) {
  return { username:p.username, x:p.x, y:p.y, level:p.level, race:p.race };
}
function getPlayer(username) {
  return new Promise((resolve,reject) => db.get("SELECT * FROM players WHERE username=?", [username], (e,r)=>e?reject(e):resolve(r)));
}
function savePlayer(p) {
  db.run("UPDATE players SET x=?, y=?, level=?, xp=?, coins=?, race=? WHERE username=?",
    [p.x,p.y,p.level,p.xp,p.coins,p.race,p.username]);
}

app.post("/api/register", async (req,res) => {
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "");
  if (!/^[A-Za-z0-9_]{3,16}$/.test(username) || password.length < 6 || password.length > 72)
    return res.status(400).json({error:"Use um usuário de 3 a 16 caracteres e senha de 6 a 72 caracteres."});
  const hash = await bcrypt.hash(password, 10);
  db.run("INSERT INTO players(username,password) VALUES(?,?)", [username,hash], function(err) {
    if (err) return res.status(409).json({error:"Esse usuário já existe."});
    res.json({ok:true});
  });
});
app.post("/api/login", async (req,res) => {
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "");
  const p = await getPlayer(username).catch(()=>null);
  if (!p || !(await bcrypt.compare(password,p.password))) return res.status(401).json({error:"Usuário ou senha incorretos."});
  res.json({ok:true, player:publicPlayer(p)});
});

io.on("connection", socket => {
  socket.on("enter", async ({username,password}) => {
    const p = await getPlayer(String(username || "")).catch(()=>null);
    if (!p || !(await bcrypt.compare(String(password || ""),p.password))) {
      socket.emit("notice","Faça login novamente."); return;
    }
    socket.data.username = p.username;
    online.set(p.username,{...p,socketId:socket.id});
    socket.join("world");
    socket.emit("world", {
      me: publicPlayer(p),
      players: [...online.values()].filter(x=>x.username!==p.username).map(publicPlayer),
      boss, npcs: NPCS
    });
    io.to("world").emit("players", [...online.values()].map(publicPlayer));
  });
  socket.on("move", ({x,y}) => {
    const p = online.get(socket.data.username);
    if (!p) return;
    p.x = Math.max(24,Math.min(1576,Math.round(Number(x)||p.x)));
    p.y = Math.max(24,Math.min(876,Math.round(Number(y)||p.y)));
    savePlayer(p);
    socket.to("world").emit("playerMoved",publicPlayer(p));
  });
  socket.on("attackBoss", () => {
    const p = online.get(socket.data.username);
    if (!p || !boss.alive || Math.hypot(p.x-boss.x,p.y-boss.y)>100) return;
    boss.hp = Math.max(0,boss.hp-25);
    if (boss.hp===0) {
      boss.alive=false;
      for (const player of online.values()) {
        player.coins += 50; player.xp += 100;
        if (player.xp >= player.level*100) { player.xp -= player.level*100; player.level++; }
        savePlayer(player);
      }
      if (bossRespawn) clearTimeout(bossRespawn);
      bossRespawn=setTimeout(()=>{boss.hp=boss.maxHp;boss.alive=true;io.emit("boss",boss);},300000);
    }
    io.emit("boss",boss);
  });
  socket.on("disconnect",()=>{
    const username=socket.data.username;
    if (username) { online.delete(username); io.to("world").emit("players",[...online.values()].map(publicPlayer)); }
  });
});

const NPCS = [
  {id:"mira",name:"Mira • Herbalista",x:260,y:230,quest:"Encontre 3 ervas brilhantes na floresta."},
  {id:"doran",name:"Doran • Ferreiro",x:480,y:520,quest:"Derrote criaturas para conseguir materiais."},
  {id:"elara",name:"Capitã Elara",x:1080,y:220,quest:"Explore a ilha e descubra o caminho do vulcão."}
];

server.listen(PORT,()=>console.log("Reinos Elementais rodando na porta "+PORT));
