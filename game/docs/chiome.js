// Each layer contains three azimuths (columns) and three tree variants
// (rows). Keep a full-height portrait in the software renderer. The GL
// upload consumes the complete sheet, with no change to GPU storage.
const crowns=Symbol.for('valdirame.crowns');
export function remember(w,images){w.memory[crowns]=images.slice(0,10)}
export function releaseCrowns(w){delete w.memory[crowns]}
export function uploadCrowns(gl,w,target){
  const sheets=w.memory[crowns];
  if(!sheets)throw Error('Atlante delle chiome mancante');
  const tile=document.createElement('canvas');
  tile.width=tile.height=512;
  const g=tile.getContext('2d',{willReadFrequently:true});
  for(let id=0;id<10;id++){
    g.clearRect(0,0,512,512);g.drawImage(sheets[id],0,0);
    const pixels=g.getImageData(0,0,512,512).data;
    gl.texSubImage3D(target,0,0,0,10+id,512,512,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(pixels.buffer));
  }
}
export const habit=(x,y)=>Math.abs(Math.floor(x*101.81+y*19.89))%3;
