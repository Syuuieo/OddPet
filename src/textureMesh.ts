import type {Point} from './ggbondMotion';
export type MeshImage=HTMLImageElement|HTMLCanvasElement;
export interface MeshGrid {source:Point[]; indices:Uint16Array; uv:Float32Array; positions:Float32Array}
export function makeMeshGrid(xs:number[],ys:number[],width:number,height:number):MeshGrid {
 const source:Point[]=[],indices:number[]=[];
 for(const y of ys)for(const x of xs)source.push({x,y});
 for(let y=0;y<ys.length-1;y++)for(let x=0;x<xs.length-1;x++){const a=y*xs.length+x,b=a+1,c=a+xs.length,d=c+1;indices.push(a,b,d,a,d,c)}
 return{source,indices:new Uint16Array(indices),uv:new Float32Array(source.flatMap(p=>[p.x/width,p.y/height])),positions:new Float32Array(source.length*2)};
}
interface Buffers {uv:WebGLBuffer;position:WebGLBuffer;index:WebGLBuffer}
/** Upload each image once and submit the entire mesh as one indexed GPU draw.
 * The 2D keyboard/labels stay in their existing painter order. */
class MeshPainter {
 readonly canvas=document.createElement('canvas');private gl:WebGLRenderingContext|null=null;
 private program:WebGLProgram|null=null;private textures=new Map<MeshImage,WebGLTexture>();private buffers=new Map<MeshGrid,Buffers>();
 private pos=0;private uv=0;private resolution:WebGLUniformLocation|null=null;private transform:WebGLUniformLocation|null=null;
 private matrix=new Float32Array(9);private batch=false;private active=false;
 constructor(){
  this.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.active=false;this.program=null;this.textures.clear();this.buffers.clear()});
  this.canvas.addEventListener('webglcontextrestored',()=>this.initialize());this.initialize();
 }
 private initialize(){
  const gl=this.canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false,powerPreference:'low-power'});this.gl=gl;if(!gl)return;
  const shader=(type:number,text:string)=>{const s=gl.createShader(type)!;gl.shaderSource(s,text);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);return null}return s};
  const vertex=shader(gl.VERTEX_SHADER,'attribute vec2 position;attribute vec2 uv;uniform vec2 resolution;uniform mat3 transform;varying vec2 texcoord;void main(){vec2 p=(transform*vec3(position,1.0)).xy/resolution;gl_Position=vec4(p.x*2.0-1.0,1.0-p.y*2.0,0.0,1.0);texcoord=uv;}');
  const fragment=shader(gl.FRAGMENT_SHADER,'precision mediump float;varying vec2 texcoord;uniform sampler2D image;void main(){gl_FragColor=texture2D(image,texcoord);}');
  if(!vertex||!fragment)return;const program=gl.createProgram()!;gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);gl.deleteShader(vertex);gl.deleteShader(fragment);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return}this.program=program;gl.useProgram(program);
  this.pos=gl.getAttribLocation(program,'position');this.uv=gl.getAttribLocation(program,'uv');this.resolution=gl.getUniformLocation(program,'resolution');this.transform=gl.getUniformLocation(program,'transform');gl.uniform1i(gl.getUniformLocation(program,'image'),0);
 }
 private begin(ctx:CanvasRenderingContext2D){
  const gl=this.gl;if(!gl||!this.program||gl.isContextLost())return false;
  if(this.canvas.width!==ctx.canvas.width||this.canvas.height!==ctx.canvas.height){this.canvas.width=ctx.canvas.width;this.canvas.height=ctx.canvas.height}
  gl.viewport(0,0,this.canvas.width,this.canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.useProgram(this.program);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.DEPTH_TEST);
  const m=ctx.getTransform();this.matrix.set([m.a,m.b,0,m.c,m.d,0,m.e,m.f,1]);gl.uniformMatrix3fv(this.transform,false,this.matrix);gl.uniform2f(this.resolution,this.canvas.width,this.canvas.height);this.active=true;return true;
 }
 beginBatch(ctx:CanvasRenderingContext2D){this.batch=true;return this.begin(ctx)}
 endBatch(ctx:CanvasRenderingContext2D){this.batch=false;if(this.active)this.present(ctx)}
 private present(ctx:CanvasRenderingContext2D){
  // Synchronous copy in the same task: preserveDrawingBuffer can remain false.
  ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(this.canvas,0,0);ctx.restore();this.active=false;
 }
 draw(ctx:CanvasRenderingContext2D,image:MeshImage,grid:MeshGrid,target:Point[]){
  if(!this.batch&&!this.begin(ctx))return false;
  if(!this.active||!this.gl||!this.program||this.gl.isContextLost())return false;
  const gl=this.gl;let tex=this.textures.get(image);
  if(!tex){tex=gl.createTexture()!;gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,1);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);this.textures.set(image,tex);
   if(this.textures.size>16){const [key,old]=this.textures.entries().next().value!;gl.deleteTexture(old);this.textures.delete(key)}
  }else gl.bindTexture(gl.TEXTURE_2D,tex);
  let buffers=this.buffers.get(grid);
  if(!buffers){buffers={uv:gl.createBuffer()!,position:gl.createBuffer()!,index:gl.createBuffer()!};this.buffers.set(grid,buffers);gl.bindBuffer(gl.ARRAY_BUFFER,buffers.uv);gl.bufferData(gl.ARRAY_BUFFER,grid.uv,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffers.index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,grid.indices,gl.STATIC_DRAW);
   if(this.buffers.size>24){const [key,old]=this.buffers.entries().next().value!;gl.deleteBuffer(old.uv);gl.deleteBuffer(old.position);gl.deleteBuffer(old.index);this.buffers.delete(key)}
  }
  for(let i=0;i<target.length;i++){grid.positions[i*2]=target[i].x;grid.positions[i*2+1]=target[i].y}
  gl.bindBuffer(gl.ARRAY_BUFFER,buffers.position);gl.bufferData(gl.ARRAY_BUFFER,grid.positions,gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(this.pos);gl.vertexAttribPointer(this.pos,2,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffers.uv);gl.enableVertexAttribArray(this.uv);gl.vertexAttribPointer(this.uv,2,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffers.index);gl.drawElements(gl.TRIANGLES,grid.indices.length,gl.UNSIGNED_SHORT,0);
  if(!this.batch)this.present(ctx);return true;
 }
 get status(){return this.gl&&this.program&&!this.gl.isContextLost()?'webgl':'canvas2d'}
}
const painters=new WeakMap<CanvasRenderingContext2D,MeshPainter>();
function painter(ctx:CanvasRenderingContext2D){let p=painters.get(ctx);if(!p){p=new MeshPainter();painters.set(ctx,p)}return p}
export function drawGpuMesh(ctx:CanvasRenderingContext2D,img:MeshImage,grid:MeshGrid,target:Point[]){return painter(ctx).draw(ctx,img,grid,target)}
export function beginMeshBatch(ctx:CanvasRenderingContext2D){painter(ctx).beginBatch(ctx)}
export function endMeshBatch(ctx:CanvasRenderingContext2D){painter(ctx).endBatch(ctx)}
export function meshBackend(ctx:CanvasRenderingContext2D){return painter(ctx).status}
