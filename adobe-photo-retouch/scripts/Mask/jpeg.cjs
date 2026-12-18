'use strict'
// Preserve the original JPEG coefficients, tables and file header outside a feathered patch.
// Only these baseline, 4:2:0, interleaved (Y Y Y Y Cb Cr) images are supported.
const assert=require('node:assert/strict')
function table(bytes){
 const unpack=new Uint16Array(65536),codes=[]
 let i=17,code=0
 for(let l=1;l<=16;l++){
  for(let j=0;j<bytes[l];j++,code++){
   const value=bytes[i++]
   codes[value]=[l,code]
   unpack.fill((l<<8)|value,code<<(16-l),(code+1)<<(16-l))
  }
  code*=2
 }
 assert.equal(i,bytes.length)
 return {unpack,codes}
}
function jpeg(b){
 assert.equal(b.readUInt16BE(0),0xffd8)
 let p=2,tables={},W,H,headers=[]
 for(;;){
  const m=b.readUInt16BE(p),length=b.readUInt16BE(p+2)
  const s=b.subarray(p+4,p+2+length)
  if(m===0xffc0){
   W=s.readUInt16BE(3);H=s.readUInt16BE(1)
   assert(s[0]===8&&s[5]===3&&s[7]===34&&s[10]===17&&s[13]===17&&W%16===0&&H%16===0)
  }else if(m===0xffc4)tables[s[0]]=table(s)
  else assert([0xffda,0xffdb,0xffe0].includes(m))
  if(m!==0xffe0)headers.push(b.subarray(p,p+length+2))
  p+=2+length
  if(m===0xffda)break
 }
 const head=b.subarray(0,p),body=Buffer.alloc(b.length+8)
 let k=0
 while(p<b.length){
  let a=b[p++]
  if(a===255){
   let code=b[p++]
   if(code===217)break
   assert.equal(code,0)
  }
  body[k++]=a
 }
 assert.equal(p,b.length)
 return {tables,W,H,head,headers,body,offset:0,prev:[0,0,0],end:k*8}
}
function peek(r){
 let i=r.offset>>>3,b=r.body
 return ((b[i]<<16|b[i+1]<<8|b[i+2])>>>(8-(r.offset&7)))&65535
}
function huff(r,t){
 let h=t.unpack[peek(r)]
 if(!h)throw Error('Invalid JPEG Huffman code')
 r.offset+=h>>>8;return h&255
}
function read(r,c){
 const j=c===0?0:1
 let size=huff(r,r.tables[j]),d=0
 if(size){
  d=peek(r)>>>(16-size);r.offset+=size
  if(d<1<<(size-1))d-= (1<<size)-1
 }
 r.prev[c]+=d
 r.start=r.offset
 const ac=r.tables[16+j]
 for(let k=1;k<64;){
  let v=huff(r,ac)
  if(!v)break
  k+=1+(v>>>4);r.offset+=v&15
 }
}
function splice(src,dst,active){
 const a=jpeg(src),b=jpeg(dst)
 assert.deepEqual(a.headers,b.headers)
 const {W,H,head}=a
 assert.equal(active.length,W*H/256)
 let temporary=Buffer.alloc(src.length+dst.length+10000),n=0,stash=0,count=0
 function write(bits,value){
  stash=stash<<bits|value;count+=bits
  while(count>=8){
   const val=(stash>>>(count-8))&255
   temporary[n++]=val;if(val===255)temporary[n++]=0
   count-=8
  }
  stash&=(1<<count)-1
 }
 let prev=[0,0,0]
 for(let m=0;m<active.length;m++){
  const r=active[m]?b:a
  for(let j=0;j<6;j++){
   let c=j<4?0:j-3
   read(a,c);read(b,c)
   let d=r.prev[c]-prev[c];prev[c]=r.prev[c]
   let size=32-Math.clz32(Math.abs(d)),arr=a.tables[c?1:0].codes[size]
   write(arr[0],arr[1]);if(size)write(size,d<0?d+(1<<size)-1:d)
   let end=r.offset
   r.offset=r.start
   while(r.offset+16<=end){write(16,peek(r));r.offset+=16}
   let bits=end-r.offset
   if(bits)write(bits,peek(r)>>>(16-bits))
   r.offset=end
  }
 }
 for(let r of [a,b])assert(r.offset<=r.end&&r.end-r.offset<8)
 if(count)write(8-count,(1<<(8-count))-1)
 assert(n<temporary.length)
 return Buffer.concat([head,temporary.subarray(0,n),Buffer.from([255,217])])
}
module.exports=splice
