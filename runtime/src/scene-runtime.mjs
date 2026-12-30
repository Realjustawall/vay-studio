import {rotateScene, sceneMesh} from './scene-mesh.mjs';

const vertexSource=`
attribute vec3 point;
attribute vec3 normal;
uniform vec2 angles;
uniform float aspect;
varying vec3 surface;
vec3 spun(vec3 p) {
  float cy=cos(angles.y), sy=sin(angles.y), cx=cos(angles.x), sx=sin(angles.x);
  float a=cy*p.x+sy*p.z, b=-sy*p.x+cy*p.z;
  return vec3(a,cx*p.y-sx*b,sx*p.y+cx*b);
}
void main() {
  vec3 p=spun(point);
  float z=p.z+4.4;
  gl_Position=vec4(2.85*p.x/aspect,2.85*p.y,1.04*z-.8,z);
  surface=spun(normal);
}`;
const fragmentSource=`
precision mediump float;
uniform vec3 tint;
varying vec3 surface;
void main() {
  vec3 n=normalize(surface);
  float light=max(0.0,dot(n,normalize(vec3(-.5,.8,-.7))));
  float edge=pow(1.0-abs(n.z),2.6);
  gl_FragColor=vec4(tint*(.26+.66*light)+vec3(.39,.55,.72)*edge*.42,1.0);
}`;

function gpu(canvas, triangles, tint) {
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true,preserveDrawingBuffer:false});
  if (!gl) return null;
  const program=gl.createProgram();
  const shaders=[];
  for (const [kind,source] of [[gl.VERTEX_SHADER,vertexSource],[gl.FRAGMENT_SHADER,fragmentSource]]) {
    const shader=gl.createShader(kind);
    shaders.push(shader);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
  }
  gl.linkProgram(program);
  shaders.forEach(shader=>gl.deleteShader(shader));
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  const buffer=gl.createBuffer();
  const data=new Float32Array(triangles.flatMap(face=>face.flatMap(vertex=>[...vertex.point,...vertex.normal])));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  for (const [attribute,offset] of [['point',0],['normal',12]]) {
    const index=gl.getAttribLocation(program,attribute);
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index,3,gl.FLOAT,false,24,offset);
  }
  const angles=gl.getUniformLocation(program,'angles');
  const aspect=gl.getUniformLocation(program,'aspect');
  gl.uniform3fv(gl.getUniformLocation(program,'tint'),tint);
  gl.enable(gl.DEPTH_TEST);
  return {kind:'webgl',draw(ax,ay) {
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(angles,ax,ay);
    gl.uniform1f(aspect,canvas.width/canvas.height);
    gl.drawArrays(gl.TRIANGLES,0,data.length/6);
  },dispose() { gl.deleteBuffer(buffer); gl.deleteProgram(program); }};
}

function software(canvas,triangles,tint) {
  const context=canvas.getContext('2d');
  if (!context) return null;
  return {kind:'canvas2d',draw(ax,ay) {
    const {width,height}=canvas;
    context.clearRect(0,0,width,height);
    const faces=triangles.map(face=>{
      const vertices=face.map(vertex=>rotateScene(vertex.point,ax,ay));
      return {vertices,z:vertices.reduce((sum,point)=>sum+point[2],0)/3,normal:rotateScene(face[0].normal,ax,ay)};
    }).sort((a,b)=>b.z-a.z);
    for (const {vertices,normal:[nx,ny,nz]} of faces) {
      const light=.27+.67*Math.max(0,(-.5*nx+.8*ny-.7*nz)/1.18);
      const points=vertices.map(([x,y,z])=>[width/2+1.425*x*height/(z+4.4),height/2-1.425*y*height/(z+4.4)]);
      context.beginPath();
      context.moveTo(...points[0]); context.lineTo(...points[1]); context.lineTo(...points[2]); context.closePath();
      context.fillStyle='rgb('+tint.map(value=>Math.round(value*light*255)).join(' ')+')';
      context.fill();
    }
  },dispose() {}};
}

export function mountScene(canvas,shape,color) {
  const mesh=sceneMesh(shape);
  const tint=[1,3,5].map(offset=>parseInt(color.slice(offset,offset+2),16)/255);
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const events=new AbortController();
  const {signal}=events;
  let renderer=gpu(canvas,mesh,tint) ?? software(canvas,mesh,tint);
  let frame=0, previous=0;
  let visible=true;
  let gesture;
  let ax=shape==='torus' ? .86 : .32, ay=-.36;

  function publish() { canvas.dataset.xnyRenderer=renderer?.kind ?? 'unavailable'; }
  function draw(now) {
    frame=0;
    if (!renderer) return;
    if (!media.matches && visible && !document.hidden && !gesture) ay+=(previous ? Math.min(42,now-previous) : 0)*.00057;
    previous=now;
    renderer.draw(ax,ay);
    if (!media.matches && visible && !document.hidden && !gesture) schedule();
  }
  function schedule() {
    if (!frame) frame=requestAnimationFrame(draw);
  }
  function resize() {
    const rect=canvas.getBoundingClientRect(), ratio=Math.min(2,window.devicePixelRatio || 1);
    const width=Math.max(1,Math.round(rect.width*ratio)), height=Math.max(1,Math.round(rect.height*ratio));
    if (canvas.width!==width) canvas.width=width;
    if (canvas.height!==height) canvas.height=height;
    schedule();
  }
  function rotate(dx,dy) {
    ay=(ay+dx)%(Math.PI*2);
    ax=Math.max(-1.5,Math.min(1.5,ax+dy));
    schedule();
  }
  canvas.addEventListener('keydown',event=>{
    const deltas={ArrowLeft:[-.13,0],ArrowRight:[.13,0],ArrowUp:[0,-.13],ArrowDown:[0,.13]};
    if (!Object.hasOwn(deltas,event.key)) return;
    event.preventDefault();
    rotate(...deltas[event.key]);
  },{signal});
  canvas.addEventListener('pointerdown',event=>{
    if (gesture || event.button!==0) return;
    gesture={id:event.pointerId,x:event.clientX,y:event.clientY};
    canvas.setPointerCapture(event.pointerId);
  },{signal});
  canvas.addEventListener('pointermove',event=>{
    if (gesture?.id!==event.pointerId) return;
    rotate((event.clientX-gesture.x)*.011,(event.clientY-gesture.y)*.011);
    gesture={id:event.pointerId,x:event.clientX,y:event.clientY};
  },{signal});
  for (const name of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(name,event=>{
    if (gesture?.id!==event.pointerId) return;
    gesture=null;
    previous=0;
    schedule();
  },{signal});
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    renderer=null;
    canvas.dataset.xnyRenderer='context-lost';
  },{signal});
  canvas.addEventListener('webglcontextrestored',()=>{
    renderer=gpu(canvas,mesh,tint);
    previous=0;
    publish();
    schedule();
  },{signal});
  media.addEventListener('change',schedule,{signal});
  document.addEventListener('visibilitychange',()=>{ previous=0; schedule(); },{signal});
  const size=new ResizeObserver(resize);
  size.observe(canvas);
  const intersection=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;previous=0;if(visible)schedule();});
  intersection.observe(canvas);
  publish();
  resize();

  return ()=>{
    events.abort();
    size.disconnect();
    intersection.disconnect();
    cancelAnimationFrame(frame);
    renderer?.dispose();
  };
}
