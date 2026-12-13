/*
 * Unrealm Earth concept visual. Native WebGL; no runtime libraries.
 * The day texture is a static NASA Blue Marble composite, not live weather.
 * Layout, captions and accessible explanatory text belong to the HTML page.
 */
(() => {
  'use strict';
  const TAU = Math.PI * 2;
  const RAD = Math.PI / 180;
  const SITE = { lat: 36.6 * RAD, lon: -121.9 * RAD };
  const DEFAULT_TEXTURE = '/assets/earth-blue-marble-2048.webp';
  const wrap = value => ((value + Math.PI) % TAU + TAU) % TAU - Math.PI;
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

  function modelMatrix(yaw, pitch) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cx = Math.cos(pitch), sx = Math.sin(pitch);
    // Column-major Rx(pitch) * Ry(yaw).
    return new Float32Array([cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy]);
  }
  function rotatePoint(point, matrix) {
    return [
      matrix[0] * point[0] + matrix[3] * point[1] + matrix[6] * point[2],
      matrix[1] * point[0] + matrix[4] * point[1] + matrix[7] * point[2],
      matrix[2] * point[0] + matrix[5] * point[1] + matrix[8] * point[2],
    ];
  }
  function perspective(fov, aspect, near, far) {
    const f = 1 / Math.tan(fov / 2), nf = 1 / (near - far);
    return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
  }
  function projectedEarthPixels(source, sourceWidth, sourceHeight, width, height) {
    // One CPU-only ray/sphere render. Decoded image rows start at the north pole;
    // this is equivalent to the WebGL flip-Y upload and north-positive v.
    const pixels = new Uint8ClampedArray(width * height * 4);
    const camera = 3.3, focal = 1 / Math.tan(39 * RAD / 2), aspect = width / height;
    const rotation = modelMatrix(-SITE.lon, SITE.lat);
    const sunLength = Math.hypot(-.85,.65,1), sun = [-.85/sunLength,.65/sunLength,1/sunLength];
    const smooth = (a,b,value) => { const t=clamp((value-a)/(b-a),0,1);return t*t*(3-2*t); };
    const radius = height * focal / (2*Math.sqrt(camera*camera-1));
    for (let y=0;y<height;y++) for (let x=0;x<width;x++) {
      const rayX=((x+.5)/width*2-1)*aspect/focal, rayY=(1-(y+.5)/height*2)/focal;
      const a=rayX*rayX+rayY*rayY+1, discriminant=camera*camera-a*(camera*camera-1), target=(y*width+x)*4;
      if(discriminant<0){
        const distance=Math.hypot(x+.5-width/2,y+.5-height/2);
        const edge=(distance-radius)/radius;
        if(edge>0&&edge<.12){const glow=Math.exp(-edge*48)*.15;pixels[target]=30;pixels[target+1]=111;pixels[target+2]=233;pixels[target+3]=glow*255;}
        continue;
      }
      const t=(camera-Math.sqrt(discriminant))/a, px=t*rayX, py=t*rayY, pz=camera-t;
      // R is orthonormal: transpose R maps the world surface back to geography.
      const lx=rotation[0]*px+rotation[1]*py+rotation[2]*pz;
      const ly=rotation[3]*px+rotation[4]*py+rotation[5]*pz;
      const lz=rotation[6]*px+rotation[7]*py+rotation[8]*pz;
      const longitude=Math.atan2(lx,lz), latitude=Math.asin(clamp(ly,-1,1));
      const tx=((longitude/TAU+.5)*sourceWidth)%sourceWidth, ty=clamp((.5-latitude/Math.PI)*(sourceHeight-1),0,sourceHeight-1);
      const x0=Math.floor(tx), x1=(x0+1)%sourceWidth, y0=Math.floor(ty), y1=Math.min(sourceHeight-1,y0+1), dx=tx-x0, dy=ty-y0;
      const sample=[];
      for(let channel=0;channel<3;channel++){
        const top=source[(y0*sourceWidth+x0)*4+channel]*(1-dx)+source[(y0*sourceWidth+x1)*4+channel]*dx;
        const bottom=source[(y1*sourceWidth+x0)*4+channel]*(1-dx)+source[(y1*sourceWidth+x1)*4+channel]*dx;
        sample[channel]=(top*(1-dy)+bottom*dy)/255;
      }
      const light=px*sun[0]+py*sun[1]+pz*sun[2], day=smooth(-.14,.68,light);
      const viewLength=Math.hypot(px,py,camera-pz), vx=-px/viewLength, vy=-py/viewLength, vz=(camera-pz)/viewLength;
      const rim=Math.pow(1-Math.max(px*vx+py*vy+pz*vz,0),3);
      const hx=sun[0]+vx, hy=sun[1]+vy, hz=sun[2]+vz, halfLength=Math.hypot(hx,hy,hz);
      const spec=Math.pow(Math.max((px*hx+py*hy+pz*hz)/halfLength,0),65)*smooth(.025,.12,sample[2]-sample[0]);
      const ambient=[.012,.032,.062], shine=[.34,.54,.62], atmosphere=[.055,.22,.46];
      for(let channel=0;channel<3;channel++){
        const color=sample[channel]*(.055+day*1.18)+ambient[channel]*(1-day)+spec*shine[channel]*.5+rim*atmosphere[channel]*(.2+.8*day);
        pixels[target+channel]=Math.pow(Math.max(color,0),.94)*255;
      }
      pixels[target+3]=255;
    }
    return pixels;
  }

  function staticEarthFallback(canvas, stage, marker, textureURL) {
    const surface=stage.querySelector('.earth-fallback')||stage.appendChild(document.createElement('div'));
    surface.classList.add('earth-cpu-fallback');surface.setAttribute('aria-hidden','true');
    Object.assign(surface.style,{position:'absolute',display:'block',right:'auto',bottom:'auto',borderRadius:'0',backgroundRepeat:'no-repeat',backgroundSize:'100% 100%',boxShadow:'none',pointerEvents:'none'});
    canvas.style.opacity='0';canvas.style.cursor='default';stage.dataset.earthState='fallback-loading';
    canvas.setAttribute('aria-label',document.documentElement.lang.startsWith('zh')?'静态地球愿景可视化，采用 NASA 静态地球影像。':'Static concept globe using NASA Earth imagery.');
    let decoded=null, destroyed=false, pending=0, lastSize='';
    const sourceCanvas=document.createElement('canvas'), targetCanvas=document.createElement('canvas');
    const sourceContext=sourceCanvas.getContext('2d',{willReadFrequently:true}), targetContext=targetCanvas.getContext('2d');
    function render(){
      pending=0;if(!decoded||destroyed||!targetContext)return;
      const bounds=canvas.getBoundingClientRect(), parent=stage.getBoundingClientRect();
      if(bounds.width<1||bounds.height<1)return;
      const scale=Math.min(1,640/Math.max(bounds.width,bounds.height)), width=Math.max(1,Math.round(bounds.width*scale)),height=Math.max(1,Math.round(bounds.height*scale));
      const key=`${width}:${height}`;
      if(key!==lastSize){
        lastSize=key;targetCanvas.width=width;targetCanvas.height=height;
        const pixels=projectedEarthPixels(decoded.data,decoded.width,decoded.height,width,height);
        targetContext.putImageData(new ImageData(pixels,width,height),0,0);
        surface.style.backgroundImage=`url("${targetCanvas.toDataURL('image/png')}")`;
      }
      Object.assign(surface.style,{left:`${bounds.left-parent.left}px`,top:`${bounds.top-parent.top}px`,width:`${bounds.width}px`,height:`${bounds.height}px`});
      if(marker){marker.hidden=false;marker.style.opacity='1';marker.style.left=`${bounds.left-parent.left+bounds.width/2}px`;marker.style.top=`${bounds.top-parent.top+bounds.height/2}px`;marker.dataset.visible='true';}
      stage.dataset.earthState='fallback';
    }
    const schedule=()=>{if(!pending&&!destroyed)pending=requestAnimationFrame(render);};
    const image=new Image();image.decoding='async';
    image.onload=()=>{if(destroyed||!sourceContext)return;sourceCanvas.width=image.naturalWidth;sourceCanvas.height=image.naturalHeight;sourceContext.drawImage(image,0,0);try{decoded=sourceContext.getImageData(0,0,image.naturalWidth,image.naturalHeight);schedule();}catch{stage.dataset.earthState='texture-error';}};
    image.onerror=()=>{stage.dataset.earthState='texture-error';};image.src=textureURL;
    const observer=new ResizeObserver(schedule);observer.observe(canvas);
    const buttons=Array.from(document.querySelectorAll('[data-earth-focus]')).filter(button=>!button.dataset.earthFocus||button.dataset.earthFocus===stage.id);
    buttons.forEach(button=>button.addEventListener('click',schedule));
    const api={focusMonterey:schedule,get ready(){return!!decoded;},destroy(){destroyed=true;if(pending)cancelAnimationFrame(pending);observer.disconnect();buttons.forEach(button=>button.removeEventListener('click',schedule));}};
    canvas.unrealmEarth=api;return api;
  }
  function sphereMesh() {
    const rows = 48, columns = 80, vertices = [], indices = [];
    for (let row = 0; row <= rows; row++) {
      const latitude = -Math.PI / 2 + row / rows * Math.PI;
      for (let column = 0; column <= columns; column++) {
        const longitude = -Math.PI + column / columns * TAU;
        vertices.push(Math.cos(latitude) * Math.sin(longitude), Math.sin(latitude), Math.cos(latitude) * Math.cos(longitude), column / columns, row / rows);
      }
    }
    for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
      const a = row * (columns + 1) + column, b = a + 1, c = a + columns + 1, d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
    return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) };
  }

  const sphereVertex = `
    attribute vec3 aPosition;
    attribute vec2 aUV;
    uniform mat3 uModel;
    uniform mat4 uProjection;
    uniform float uCamera;
    uniform float uScale;
    varying vec3 vPosition;
    varying vec3 vNormal;
    varying vec2 vUV;
    void main(){
      vec3 normal = uModel * aPosition;
      vPosition = normal * uScale;
      vNormal = normal;
      vUV = aUV;
      gl_Position = uProjection * vec4(vPosition.xy, vPosition.z - uCamera, 1.0);
    }
  `;
  const earthFragment = `
    precision highp float;
    uniform sampler2D uTexture;
    uniform float uCamera;
    varying vec3 vPosition;
    varying vec3 vNormal;
    varying vec2 vUV;
    void main(){
      vec3 n = normalize(vNormal);
      vec3 view = normalize(vec3(0.0,0.0,uCamera)-vPosition);
      vec3 sun = normalize(vec3(-0.85,0.65,1.0));
      vec3 tex = texture2D(uTexture,vUV).rgb;
      float light = dot(n,sun);
      float day = smoothstep(-0.14,0.68,light);
      float water = smoothstep(0.025,0.12,tex.b-tex.r);
      float spec = pow(max(dot(n,normalize(sun+view)),0.0),65.0)*water;
      float rim = pow(1.0-max(dot(n,view),0.0),3.0);
      vec3 color = tex*(0.055+day*1.18);
      color += vec3(0.012,0.032,0.062)*(1.0-day);
      color += spec*vec3(0.34,0.54,0.62)*0.5;
      color += rim*vec3(0.055,0.22,0.46)*(0.2+0.8*day);
      gl_FragColor = vec4(pow(max(color,vec3(0.0)),vec3(0.94)),1.0);
    }
  `;
  const atmosphereFragment = `
    precision highp float;
    uniform float uCamera;
    uniform float uOpacity;
    varying vec3 vPosition;
    varying vec3 vNormal;
    void main(){
      vec3 n = normalize(vNormal);
      vec3 view = normalize(vec3(0.0,0.0,uCamera)-vPosition);
      float rim = pow(1.0-abs(dot(n,view)),3.8);
      float sun = 0.25+0.75*max(dot(n,normalize(vec3(-0.85,0.65,1.0))),0.0);
      gl_FragColor = vec4(vec3(0.12,0.44,0.92),rim*sun*uOpacity);
    }
  `;
  const lineVertex = `
    attribute vec3 aPosition;
    uniform mat3 uModel;
    uniform mat4 uProjection;
    uniform float uCamera;
    void main(){vec3 p=uModel*aPosition;gl_Position=uProjection*vec4(p.xy,p.z-uCamera,1.0);}
  `;
  const lineFragment = `precision highp float;uniform vec4 uColor;void main(){gl_FragColor=uColor;}`;
  const starVertex = `
    attribute vec4 aStar;
    uniform float uDPR;
    uniform float uTime;
    varying float vBrightness;
    void main(){gl_Position=vec4(aStar.xy,0.999,1.0);gl_PointSize=aStar.w*uDPR;vBrightness=aStar.z*(0.94+0.06*sin(uTime*0.22+aStar.x*41.0));}
  `;
  const starFragment = `
    precision highp float;varying float vBrightness;
    void main(){float a=1.0-smoothstep(0.08,0.5,length(gl_PointCoord-0.5));gl_FragColor=vec4(0.72,0.84,1.0,a*vBrightness);}
  `;

  function makeProgram(gl, vertex, fragment) {
    const compile = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(shader); gl.deleteShader(shader); throw new Error(log || 'Earth shader failed');
      }
      return shader;
    };
    const vs = compile(gl.VERTEX_SHADER, vertex), fs = compile(gl.FRAGMENT_SHADER, fragment);
    const program = gl.createProgram(); gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program);
    gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program)||'Earth program failed');
    return program;
  }
  function programInfo(gl, program, attributes, uniforms) {
    return {
      program,
      attributes: Object.fromEntries(attributes.map(key => [key, gl.getAttribLocation(program, key)])),
      uniforms: Object.fromEntries(uniforms.map(key => [key, gl.getUniformLocation(program, key)])),
    };
  }

  function initEarth(canvas) {
    const stage = canvas.closest('[data-earth-stage]') || canvas.parentElement;
    const marker = stage.querySelector('[data-earth-marker]');
    const textureURL = canvas.dataset.texture || DEFAULT_TEXTURE;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let fallback=null;
    const showFallback = () => fallback||(fallback=staticEarthFallback(canvas,stage,marker,textureURL));
    let gl;
    try { if(canvas.dataset.earthRenderer!=='2d')gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false, powerPreference: 'low-power' }); } catch {}
    if (!gl) {
      return showFallback();
    }

    let earth, atmosphere, lines, stars;
    try {
      earth = programInfo(gl, makeProgram(gl, sphereVertex, earthFragment), ['aPosition', 'aUV'], ['uModel','uProjection','uCamera','uScale','uTexture']);
      atmosphere = programInfo(gl, makeProgram(gl, sphereVertex, atmosphereFragment), ['aPosition'], ['uModel','uProjection','uCamera','uScale','uOpacity']);
      lines = programInfo(gl, makeProgram(gl, lineVertex, lineFragment), ['aPosition'], ['uModel','uProjection','uCamera','uColor']);
      stars = programInfo(gl, makeProgram(gl, starVertex, starFragment), ['aStar'], ['uDPR','uTime']);
    } catch (error) {
      showFallback();
      console.warn('Unrealm Earth visual unavailable.',error.message);
      return fallback;
    }
    const mesh = sphereMesh();
    const vertexBuffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer); gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
    const indexBuffer = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
    const orbit = [];
    for (let i = 0; i <= 180; i++) { const angle = i / 180 * TAU; orbit.push(Math.cos(angle) * 1.24, 0, Math.sin(angle) * 1.24); }
    const orbitBuffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, orbitBuffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(orbit), gl.STATIC_DRAW);
    let seed = 46159;
    const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const starData = [];
    for (let i = 0; i < 235; i++) starData.push(random() * 2 - 1, random() * 2 - 1, 0.16 + random() * 0.5, 0.65 + random() * 1.3);
    const starBuffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, starBuffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(starData), gl.STATIC_DRAW);
    const texture = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([8,34,54,255]));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);

    const camera = 3.3, fov = 39 * RAD;
    const sitePoint = [Math.cos(SITE.lat) * Math.sin(SITE.lon), Math.sin(SITE.lat), Math.cos(SITE.lat) * Math.cos(SITE.lon)];
    let yaw = -SITE.lon, pitch = SITE.lat, velocity = 0, focusTarget = null;
    let width = 1, height = 1, dpr = 1, offsetX = 0, offsetY = 0, projection;
    let inView = true, destroyed = false, lost = false, frame = 0, previousTime = 0, lastDraw = -100;
    let drag = null, hovering = false, lastInteraction = -10000, loaded = false;
    const attribute = (location, size, stride, offset) => {
      if (location < 0) return;
      gl.enableVertexAttribArray(location); gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride, offset);
    };
    const common = (info, matrix, scale = 1) => {
      gl.useProgram(info.program);
      gl.uniformMatrix3fv(info.uniforms.uModel, false, matrix);
      gl.uniformMatrix4fv(info.uniforms.uProjection, false, projection);
      gl.uniform1f(info.uniforms.uCamera, camera);
      if (info.uniforms.uScale) gl.uniform1f(info.uniforms.uScale, scale);
    };
    const bindSphere = info => {
      gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
      attribute(info.attributes.aPosition, 3, 20, 0);
      if (info.attributes.aUV !== undefined) attribute(info.attributes.aUV, 2, 20, 12);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    };
    function updateMarker(matrix) {
      if (!marker) return;
      const p = rotatePoint(sitePoint, matrix), focal = 1 / Math.tan(fov / 2);
      const x = (p[0] * focal / (width / height) / (camera - p[2]) + 1) * width / 2;
      const y = (1 - p[1] * focal / (camera - p[2])) * height / 2;
      const visible = camera * p[2] > 1.02 && x > 8 && x < width - 8 && y > 8 && y < height - 8;
      marker.hidden = false;
      marker.style.opacity = visible ? '1' : '0';
      marker.style.left = `${offsetX + x}px`;
      marker.style.top = `${offsetY + y}px`;
      marker.dataset.visible = String(visible);
    }
    function draw(time) {
      const matrix = modelMatrix(yaw, pitch);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(stars.program); gl.bindBuffer(gl.ARRAY_BUFFER,starBuffer);
      attribute(stars.attributes.aStar,4,16,0); gl.uniform1f(stars.uniforms.uDPR,dpr); gl.uniform1f(stars.uniforms.uTime,time);
      gl.drawArrays(gl.POINTS,0,starData.length/4);
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.disable(gl.BLEND);
      common(earth,matrix); bindSphere(earth); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,texture); gl.uniform1i(earth.uniforms.uTexture,0);
      gl.drawElements(gl.TRIANGLES,mesh.indices.length,gl.UNSIGNED_SHORT,0);
      gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA,gl.ONE); gl.cullFace(gl.FRONT);
      common(atmosphere,matrix,1.035); bindSphere(atmosphere); gl.uniform1f(atmosphere.uniforms.uOpacity,.52);
      gl.drawElements(gl.TRIANGLES,mesh.indices.length,gl.UNSIGNED_SHORT,0);
      gl.uniform1f(atmosphere.uniforms.uScale,1.105); gl.uniform1f(atmosphere.uniforms.uOpacity,.095);
      gl.drawElements(gl.TRIANGLES,mesh.indices.length,gl.UNSIGNED_SHORT,0);
      gl.disable(gl.CULL_FACE); gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      common(lines,matrix); gl.bindBuffer(gl.ARRAY_BUFFER,orbitBuffer); attribute(lines.attributes.aPosition,3,12,0);
      gl.uniform4f(lines.uniforms.uColor,.39,.64,.83,.21); gl.drawArrays(gl.LINE_STRIP,0,orbit.length/3);
      gl.depthMask(true);
      updateMarker(matrix);
    }
    function schedule() { if (!frame && !destroyed && !lost && inView && !document.hidden) frame = requestAnimationFrame(tick); }
    function tick(milliseconds) {
      frame = 0;
      if (destroyed || lost || !inView || document.hidden) return;
      if (milliseconds - lastDraw < 1000 / 30) { schedule(); return; }
      const dt = Math.min(.07,Math.max(0,(milliseconds - previousTime) / 1000 || 0));
      previousTime = milliseconds; lastDraw = milliseconds;
      if (focusTarget) {
        if (reduced.matches) { yaw=focusTarget.yaw; pitch=focusTarget.pitch; focusTarget=null; }
        else {
          const k=1-Math.exp(-dt*6); yaw+=(focusTarget.yaw-yaw)*k; pitch+=(focusTarget.pitch-pitch)*k;
          if (Math.abs(focusTarget.yaw-yaw)+Math.abs(focusTarget.pitch-pitch)<.0008) focusTarget=null;
        }
      } else if (!drag?.active && !reduced.matches) {
        yaw += velocity * dt; velocity *= Math.exp(-dt*4.6);
        if (!hovering && milliseconds - lastInteraction > 3000) yaw += dt * .012;
      }
      draw(milliseconds / 1000);
      if ((!reduced.matches && (!hovering || Math.abs(velocity) > .001)) || focusTarget || drag?.active) schedule();
    }
    function resize() {
      const bounds=canvas.getBoundingClientRect(), parent=stage.getBoundingClientRect();
      width=Math.max(1,bounds.width); height=Math.max(1,bounds.height);
      dpr=Math.min(window.devicePixelRatio||1,1.5,Math.sqrt(1500000/(width*height)));
      canvas.width=Math.max(1,Math.round(width*dpr)); canvas.height=Math.max(1,Math.round(height*dpr));
      offsetX=bounds.left-parent.left; offsetY=bounds.top-parent.top;
      projection=perspective(fov,width/height,.1,10);
      previousTime=0; schedule();
    }
    const image=new Image(); image.decoding='async';
    image.onload=()=>{
      if(destroyed||lost)return;
      gl.bindTexture(gl.TEXTURE_2D,texture); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
      const powerOfTwo=value=>(value&(value-1))===0;
      if(powerOfTwo(image.width)&&powerOfTwo(image.height)){gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);}
      else{gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);}
      loaded=true;stage.dataset.earthState='ready';schedule();
    };
    image.onerror=()=>{stage.dataset.earthState='texture-error';schedule();}; image.src=textureURL;
    const focus=()=>{if(fallback)return fallback.focusMonterey();velocity=0;lastInteraction=performance.now();focusTarget={yaw:yaw+wrap(-SITE.lon-yaw),pitch:SITE.lat};schedule();};
    const focusButtons=Array.from(document.querySelectorAll('[data-earth-focus]')).filter(button=>!button.dataset.earthFocus||button.dataset.earthFocus===stage.id);
    focusButtons.forEach(button=>button.addEventListener('click',focus));
    canvas.style.touchAction='pan-y';
    const down=event=>{
      if(event.pointerType==='mouse'&&event.button!==0)return;
      drag={id:event.pointerId,x:event.clientX,y:event.clientY,startX:event.clientX,startY:event.clientY,time:event.timeStamp,active:event.pointerType==='mouse',type:event.pointerType};
      velocity=0;focusTarget=null;lastInteraction=performance.now();
      if(drag.active){try{canvas.setPointerCapture(event.pointerId);}catch{}canvas.classList.add('is-dragging');}
    };
    const move=event=>{
      if(!drag||event.pointerId!==drag.id)return;
      if(!drag.active){const dx=event.clientX-drag.startX,dy=event.clientY-drag.startY;if(Math.abs(dx)>7&&Math.abs(dx)>Math.abs(dy)*1.25){drag.active=true;try{canvas.setPointerCapture(event.pointerId);}catch{}canvas.classList.add('is-dragging');}else return;}
      if(event.cancelable)event.preventDefault();
      const dx=event.clientX-drag.x,dy=event.clientY-drag.y,elapsed=Math.max(8,event.timeStamp-drag.time);
      yaw+=dx*.0047;if(drag.type==='mouse')pitch=clamp(pitch+dy*.0028,-1.05,1.05);
      velocity=reduced.matches?0:clamp(dx*.0047/elapsed*1000,-1.2,1.2);
      drag.x=event.clientX;drag.y=event.clientY;drag.time=event.timeStamp;lastInteraction=performance.now();schedule();
    };
    const up=event=>{if(!drag||event.pointerId!==drag.id)return;try{canvas.releasePointerCapture(event.pointerId);}catch{}drag=null;canvas.classList.remove('is-dragging');lastInteraction=performance.now();schedule();};
    canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move,{passive:false});canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
    canvas.addEventListener('keydown',event=>{
      if(event.key==='Home'){event.preventDefault();focus();return;}
      const turns={ArrowLeft:-.12,ArrowRight:.12};
      if(event.key in turns){yaw+=turns[event.key];}
      else if(event.key==='ArrowUp'){pitch=clamp(pitch-.08,-1.05,1.05);}
      else if(event.key==='ArrowDown'){pitch=clamp(pitch+.08,-1.05,1.05);}
      else{return;}
      event.preventDefault();velocity=0;focusTarget=null;lastInteraction=performance.now();schedule();
    });
    canvas.addEventListener('pointerenter',()=>{hovering=true;});canvas.addEventListener('pointerleave',()=>{hovering=false;schedule();});
    const onVisibility=()=>{previousTime=0;schedule();};document.addEventListener('visibilitychange',onVisibility);
    const onMotion=()=>{velocity=0;previousTime=0;schedule();};reduced.addEventListener('change',onMotion);
    const resizeObserver=new ResizeObserver(resize);resizeObserver.observe(canvas);
    const intersection=new IntersectionObserver(entries=>{inView=entries[0]?.isIntersecting??true;previousTime=0;if(inView)schedule();},{rootMargin:'80px'});intersection.observe(canvas);
    canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();lost=true;showFallback();if(frame)cancelAnimationFrame(frame);frame=0;});
    stage.dataset.earthState='loading';resize();
    const api={focusMonterey:focus,get ready(){return fallback?fallback.ready:loaded;},destroy(){destroyed=true;if(frame)cancelAnimationFrame(frame);fallback?.destroy();resizeObserver.disconnect();intersection.disconnect();document.removeEventListener('visibilitychange',onVisibility);reduced.removeEventListener('change',onMotion);focusButtons.forEach(button=>button.removeEventListener('click',focus));}};
    canvas.unrealmEarth=api;
    return api;
  }
  function boot(){
    const instances=Array.from(document.querySelectorAll('[data-earth-canvas]')).map(initEarth).filter(Boolean);
    window.UnrealmEarth={instances,focusMonterey(){instances.forEach(instance=>instance.focusMonterey());}};
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
