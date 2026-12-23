// Logical pixels. Furniture and people use the same scale.
type Brush=(x:number,y:number,w:number,h:number,c:string)=>void;
function brush(canvas:HTMLCanvasElement):Brush{
  const ctx=canvas.getContext('2d')!;
  return (x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)};
}
const ink='#351f23',wood='#80402d',gold='#e5a359',paper='#ffe0a2';
const books=['#b94642','#4f907f','#e3ad52','#7b5771','#be6637','#47718b','#d49171'];
function plant(r:Brush,x:number,y:number){
  r(x-3,y-7,6,7,wood);r(x-4,y-7,8,2,'#e07948');r(x-2,y-5,2,4,'#b75734');
  r(x,y-17,1,10,'#38543e');
  for(const [dx,dy] of [[-5,-13],[1,-16],[-3,-19],[2,-11],[-4,-10]]){
    r(x+dx,y+dy,4,4,'#426440');r(x+dx,y+dy,3,2,'#94aa4c');
  }
}
function shelf(r:Brush,x:number,n:number){
  r(x,1,46,34,ink);r(x+1,2,44,32,wood);r(x+3,4,40,28,'#432729');
  for(let j=0;j<3;j++){
    const y=12+j*10;
    for(let i=0;i<10;i++){
      const h=5+((i*5+n+j*3)%4);
      const left=x+3+4*i;
      r(left,y-h,3,h,books[(i*3+n+j)%7]);r(left,y-h,1,h,'#ffecaa40');r(left,y-2,3,1,'#ffd78999');
    }
    r(x+2,y,42,2,wood);r(x+2,y,42,1,'#ba7441');
  }
  r(x,1,46,1,gold);r(x,33,46,1,'#ad6236');
}
export function paintRoom(canvas:HTMLCanvasElement,n:number){
  const r=brush(canvas);
  r(0,0,240,100,ink);
  for(let j=0;j<10;j++)for(let k=-1;k<7;k++){
    const x=k*40+(j%2)*20,y=30+7*j;
    r(x,y,39,6,['#955334','#a1613b','#884b34','#a66942'][(j*3+k+5)%4]);
    r(x,y,39,1,'#c27c49');r(x+8,y+3,12,1,'#522b282c');
  }
  r(0,0,240,29,'#673732');
  for(let x=0;x<240;x+=6)r(x,0,1,29,'#502b2b');
  r(0,26,240,4,ink);r(0,26,240,1,gold);
  const rug=['#993f39','#376766','#88503c','#65415c'][n];
  r(9,39,222,39,ink);r(10,40,220,37,rug);r(12,42,216,33,gold);r(13,43,214,31,rug);
  for(let x=16;x<226;x+=8){r(x,45,3,1,gold);r(x+1,44,1,3,gold)}
  shelf(r,3,n);shelf(r,53,n+1);shelf(r,141,n+3);shelf(r,191,n+2);
  r(103,1,34,25,ink);r(105,3,30,20,['#7492ac','#bc7b69','#58738c','#464e7d'][n]);
  r(105,15,30,8,'#ffc98061');
  for(let i=0;i<9;i++)r(105+i*3,22-i%4,3,1+i%4,'#3b525a');
  r(126,6,5,5,'#fff2b7');r(119,2,2,22,ink);r(104,12,32,2,ink);r(102,24,36,2,gold);
  plant(r,101,36);plant(r,139,36);
  for(const x of [51,189]){
    r(x,0,1,10,ink);r(x-3,9,7,3,wood);r(x-5,12,11,2,gold);r(x-2,14,5,2,'#fff8c9');
    r(x-8,11,17,8,'#ffd66a24');
  }
  for(let i=0;i<5;i++){
    const x=24+48*i;
    r(x-18,72,37,4,'#391e2588');
    r(x-15,62,31,12,ink);r(x-13,66,27,6,wood);r(x-12,67,25,1,'#bf7345');
    r(x-17,60,35,6,ink);r(x-16,61,33,4,'#bb6a39');r(x-16,61,33,1,'#ffbd73');
    r(x-9,63,18,1,'#87422e');r(x-1,69,3,1,gold);
    if(i===1||i===2){
      r(x+3,53,12,9,ink);r(x+4,54,10,6,'#355361');r(x+5,55,6,1,'#8fd4aa');r(x+5,57,4,1,paper);
    }else{
      r(x-6,59,13,4,ink);r(x-6,58,6,4,paper);r(x+1,58,6,4,'#fff4c4');
      r(x+10,58,5,4,books[(i+n)%7]);r(x+10,59,5,1,paper);
    }
    r(x-12,54,1,7,gold);r(x-15,60,7,1,ink);r(x-15,52,7,3,'#267259');r(x-16,54,9,1,'#64b476');r(x-14,55,5,1,paper);
  }
  r(0,78,240,22,'#25191aeb');r(0,78,240,1,'#ce8644');
}
const sprite=[
 '    hhhhhh    ',
 '  hhhhhhhhhh  ',
 ' hhHHHhhhhhhh ',
 ' hhhhhsSSshhh ',
 ' hhsssssssshH ',
 ' hssissssissh ',
 ' SsSissssissS ',
 ' hsssssSssssh ',
 '  hssSSSSssh  ',
 '   ccwwwwcc   ',
 '  ccccwwcccc  ',
 ' cccccggccccc ',
 ' sscCccccCcss ',
 ' SSccccccccSS ',
 '   iiiiiiii   ',
 '   ii    ii   ',
 '  iii    iii  ',
];
export function paintPerson(canvas:HTMLCanvasElement,n:number,stride:number){
  const r=brush(canvas);
  const colors:Record<string,string>={i:'#271c25',h:['#55232a','#322439','#ac4823','#d78942','#342328','#713c28'][n%6],
    H:'#ffffff44',s:['#ffd39b','#e6a674','#c78a60'][n%3],S:'#b06b4a',c:books[(n*5+1)%7],C:'#f8d678',g:gold,w:paper};
  canvas.getContext('2d')!.clearRect(0,0,14,17);
  sprite.forEach((row,y)=>[...row].forEach((ch,x)=>{
    if(ch==='H'||ch==='C'){r(x,y,1,1,colors[ch==='H'?'h':'c'])}
    if(colors[ch])r(x,y,1,1,colors[ch]);
  }));
  if(n%4===0){r(1,1,12,2,colors.c);r(3,0,8,1,colors.c);r(1,3,8,1,ink)}
  if(n%4===1){r(0,5,2,6,colors.h);r(12,5,2,6,colors.h)}
  if(n%4===2){r(2,4,4,1,ink);r(8,4,4,1,ink);r(5,5,4,1,ink);r(2,7,4,1,ink);r(8,7,4,1,ink)}
  if(stride){
    canvas.getContext('2d')!.clearRect(0,15,14,2);
    r(3,15,2,1,colors.i);r(9,15,2,1,colors.i);
    r(stride===1?2:9,16,3,1,colors.i);
  }
}
