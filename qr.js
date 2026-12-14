(function(root){
  function gfMul(a,b){let r=0;while(b){if(b&1)r^=a;b>>=1;a<<=1;if(a&0x100)a^=0x11d;}return r;}
  function gfPow(n){let x=1;while(n-->0)x=gfMul(x,2);return x;}
  function appendBits(out,value,len){for(let i=len-1;i>=0;i--)out.push((value>>>i)&1);}
  function generatorPoly(degree){let p=[1];for(let i=0;i<degree;i++){const next=new Array(p.length+1).fill(0),root=gfPow(i);for(let j=0;j<p.length;j++){next[j]^=p[j];next[j+1]^=gfMul(p[j],root);}p=next;}return p;}
  function reedSolomon(data,degree){const gen=generatorPoly(degree),rem=new Array(degree).fill(0);for(const b of data){const factor=b^rem[0];for(let j=0;j<degree-1;j++)rem[j]=rem[j+1]^gfMul(gen[j+1],factor);rem[degree-1]=gfMul(gen[degree],factor);}return rem;}
  function makeQr(text){
    const bytes=Array.from(new TextEncoder().encode(String(text)));
    if(bytes.length>53)throw new Error('QR order reference too long');
    const bits=[];appendBits(bits,4,4);appendBits(bits,bytes.length,8);bytes.forEach(b=>appendBits(bits,b,8));
    const max=55*8;for(let i=0;i<Math.min(4,max-bits.length);i++)bits.push(0);while(bits.length%8)bits.push(0);
    const data=[];for(let i=0;i<bits.length;i+=8){let v=0;for(let j=0;j<8;j++)v=(v<<1)|bits[i+j];data.push(v);}
    let pad=0;while(data.length<55){data.push(pad++%2===0?0xEC:0x11);}
    const codewords=data.concat(reedSolomon(data,15));
    const n=29,m=Array.from({length:n},()=>new Array(n).fill(false)),f=Array.from({length:n},()=>new Array(n).fill(false));
    function set(x,y,dark){if(x<0||y<0||x>=n||y>=n)return;m[y][x]=!!dark;f[y][x]=true;}
    function finder(cx,cy){for(let dy=-1;dy<=7;dy++)for(let dx=-1;dx<=7;dx++){const x=cx+dx,y=cy+dy;if(x<0||y<0||x>=n||y>=n)continue;const dist=Math.max(Math.abs(dx-3),Math.abs(dy-3));set(x,y,dist!==2&&dist<=3);}}
    finder(0,0);finder(n-7,0);finder(0,n-7);
    // Timing patterns
    for(let i=8;i<n-8;i++){if(!f[6][i])set(i,6,i%2===0);if(!f[i][6])set(6,i,i%2===0);}
    // Version 3 alignment pattern, centered at (22,22)
    for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(22+dx,22+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1);
    // Reserve format information locations.
    for(let i=0;i<=5;i++)set(8,i,false);set(8,7,false);set(8,8,false);set(7,8,false);
    for(let i=9;i<15;i++)set(14-i,8,false);
    for(let i=0;i<8;i++)set(n-1-i,8,false);
    for(let i=8;i<15;i++)set(8,n-15+i,false);
    set(8,n-8,true); // fixed dark module
    // Place data in two-column zigzag, right to left.
    let bitIndex=0,up=true;
    for(let right=n-1;right>=1;right-=2){if(right===6)right--;for(let vert=0;vert<n;vert++){const y=up?n-1-vert:vert;for(let j=0;j<2;j++){const x=right-j;if(f[y][x])continue;const raw=bitIndex<codewords.length*8?((codewords[bitIndex>>>3]>>>(7-(bitIndex&7)))&1):0;const mask=((x+y)%2===0)?1:0;m[y][x]=!!(raw^mask);bitIndex++;}}up=!up;}
    // Format information: EC level L, mask pattern 0.
    const formatData=(1<<3)|0;let rem=formatData<<10;for(let i=14;i>=10;i--)if((rem>>>i)&1)rem^=0x537<<(i-10);const formatBits=((formatData<<10)|rem)^0x5412;
    for(let i=0;i<=5;i++)set(8,i,((formatBits>>>i)&1)!==0);
    set(8,7,((formatBits>>>6)&1)!==0);set(8,8,((formatBits>>>7)&1)!==0);set(7,8,((formatBits>>>8)&1)!==0);
    for(let i=9;i<15;i++)set(14-i,8,((formatBits>>>i)&1)!==0);
    for(let i=0;i<8;i++)set(n-1-i,8,((formatBits>>>i)&1)!==0);
    for(let i=8;i<15;i++)set(8,n-15+i,((formatBits>>>i)&1)!==0);
    set(8,n-8,true);
    return m;
  }
  root.MounisQr={makeMatrix:makeQr,draw:function(ctx,text,x,y,size){const m=makeQr(text),quiet=4,total=m.length+quiet*2,cell=size/total;ctx.fillStyle='#fff';ctx.fillRect(x,y,size,size);ctx.fillStyle='#211b20';for(let r=0;r<m.length;r++)for(let c=0;c<m.length;c++)if(m[r][c])ctx.fillRect(x+(c+quiet)*cell,y+(r+quiet)*cell,Math.ceil(cell),Math.ceil(cell));return m;}};
})(typeof window!=='undefined'?window:globalThis);
