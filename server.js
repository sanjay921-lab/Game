'use strict';
const express=require('express');
const {createServer}=require('node:http');
const {Server}=require('socket.io');
const {randomInt}=require('node:crypto');
const path=require('node:path');

const app=express();
const server=createServer(app);
const io=new Server(server,{maxHttpBufferSize:32768,cors:{origin:'*',methods:['GET','POST']}});
app.use(express.static(path.join(__dirname,'public')));
const roles=['Driver','Navigator','Gunner','Taunter'];
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const rooms=new Map();
const now=()=>Date.now();

function emitRoom(room){
  io.to(room.code).emit('room', {
    code:room.code,phase:room.phase,host:room.host,bots:room.bots,
    seats:room.seats.map(s=>s?{name:s.name,role:s.role,connected:Boolean(s.id),bot:Boolean(s.bot)}:null)
  });
}
function cleanRoom(room){
  if(room.phase==='lobby'&&!room.seats.some(s=>s?.id))rooms.delete(room.code);
}
io.on('connection',socket=>{
  let room=null,seat=null;
  socket.on('create',({name}={})=>{
    if(room||typeof name!=='string'||!name.trim())return socket.emit('notice','Enter your name first.');
    if(rooms.size>300)return socket.emit('notice','Room service is full.');
    let code;
    do{code=Array.from({length:4},()=>alphabet[randomInt(alphabet.length)]).join('');}while(rooms.has(code));
    room={code,host:socket.id,phase:'lobby',bots:false,seats:Array(4).fill(null),lastFrame:0};
    rooms.set(code,room);
    seat={name:name.trim().slice(0,18),role:roles[0],id:socket.id,input:{}};
    room.seats[0]=seat;socket.join(code);socket.data.room=code;
    socket.emit('assigned',{role:seat.role,code});
    emitRoom(room);
  });
  socket.on('join',({name,code}={})=>{
    if(room||typeof name!=='string'||!name.trim()||typeof code!=='string')return socket.emit('notice','Enter your name and room code.');
    const target=rooms.get(code.trim().toUpperCase());
    if(!target||target.phase!=='lobby')return socket.emit('notice','Room not found or game already started.');
    const index=target.seats.findIndex(s=>!s);
    if(index<0)return socket.emit('notice','Room is full.');
    room=target;
    seat={name:name.trim().slice(0,18),role:roles[index],id:socket.id,input:{}};
    room.seats[index]=seat;socket.join(room.code);socket.data.room=room.code;
    socket.emit('assigned',{role:seat.role,code:room.code});
    emitRoom(room);
  });
  socket.on('chooseRole',role=>{
    if(!room||room.phase!=='lobby'||!seat)return;
    const target=roles.indexOf(role),current=room.seats.indexOf(seat);
    if(target===current)return;
    if(target<0||room.seats[target])return socket.emit('notice','That character is already taken.');
    room.seats[current]=null;
    room.seats[target]=seat;
    seat.role=role;
    socket.emit('assigned',{role,code:room.code});
    emitRoom(room);
  });
  socket.on('bots',enabled=>{
    if(room&&room.host===socket.id&&room.phase==='lobby'){
      room.bots=enabled===true;
      emitRoom(room);
    }
  });
  socket.on('start',()=>{
    if(!room||room.host!==socket.id||room.phase!=='lobby')return;
    if(room.seats.some(s=>!s?.id)&&!room.bots)return socket.emit('notice','Join four players or turn on bots.');
    room.seats=room.seats.map((s,index)=>s||{
      name:'BOT · '+roles[index],role:roles[index],id:null,bot:true,input:{}
    });
    room.phase='run';room.startedAt=now();
    emitRoom(room);io.to(room.code).emit('gameStart');
  });
  socket.on('input',data=>{
    if(!room||room.phase!=='run'||!seat||!data||typeof data!=='object')return;
    const safe={};
    if(seat.role==='Driver'){
      for(const key of ['left','right','boost','brake'])safe[key]=data[key]===true;
    }else if(seat.role==='Gunner'){
      if(Number.isFinite(data.x)&&Number.isFinite(data.y))safe.aim={x:Math.max(-1,Math.min(1,data.x)),y:Math.max(-1,Math.min(1,data.y))};
      safe.aspect=Number.isFinite(data.aspect)?Math.max(.25,Math.min(5,data.aspect)):1.6;safe.fire=data.fire===true;
    }else if(seat.role==='Navigator'){
      safe.callout=['LEFT','RIGHT','BRAKE','BOOST','CLEAR'].includes(data.callout)?data.callout:'';
    }else if(seat.role==='Taunter'){
      if(Number.isFinite(data.x))safe.runnerX=Math.max(-1,Math.min(1,data.x));
      safe.air=data.air===true;safe.mock=data.mock===true;safe.jump=data.jump===true;
      if(typeof data.quote==='string')safe.quote=data.quote.slice(0,48);
    }
    seat.input=safe;
    if(room.host!==socket.id)io.to(room.host).emit('playerInput',{role:seat.role,input:safe});
  });
  socket.on('snapshot',frame=>{
    if(!room||room.host!==socket.id||room.phase!=='run'||!frame||typeof frame!=='object')return;
    const t=now();
    if(t-room.lastFrame<35)return;
    room.lastFrame=t;
    io.to(room.code).volatile.emit('snapshot',frame);
  });
  socket.on('finish',result=>{
    if(!room||room.host!==socket.id||room.phase!=='run')return;
    room.phase='results';emitRoom(room);io.to(room.code).emit('gameOver',String(result||'Chase over').slice(0,160));
  });
  socket.on('restart',()=>{
    if(!room||room.host!==socket.id||room.phase!=='results')return;
    room.phase='run';io.to(room.code).emit('gameStart');emitRoom(room);
  });
  socket.on('disconnect',()=>{
    if(!room||!seat)return;
    seat.id=null;seat.input={};
    if(room.host===socket.id){
      const replacement=room.seats.find(s=>s?.id);
      room.host=replacement?.id||null;
      if(room.phase==='run')room.phase='results';
      io.to(room.code).emit('gameOver','Driver disconnected. Host can restart after the driver rejoins.');
    }
    emitRoom(room);
    setTimeout(()=>cleanRoom(room),30000).unref?.();
  });
});
const port=Number(process.env.PORT||3000);
server.listen(port,'0.0.0.0',()=>console.log('BLIND SPOT: OVERDRIVE room server listening on '+port));
