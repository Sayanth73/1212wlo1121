// Isolated test process. Only the parent can advance the clock through local IPC.
// No test controls or fixed role assignments in the public server.
const realNow=Date.now;
let offset=0;
Date.now=()=>realNow()+offset;
process.on('message',m=>{
  if(m.advance>0)offset+=m.advance;
  process.send('ok');
});
await import('../../server.js');
