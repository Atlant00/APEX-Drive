const find = selector => document.querySelector('#studio ' + selector)
const bench = find('.bench')
const canvas = find('canvas')
const box = find('.viewport')
const poster = find('#poster')
const control = find('#setting')
const hint = find('#hint')
const tabs = [...bench.querySelectorAll('[data-model]')]
const parts = {
  wheel: ['Колесо в сборе', 'Поверните колесо и раздвиньте детали ползунком. По краям обода видны закраины, на которые опираются борта шины.', 0, 'complete'],
  tire: ['Шина', 'По центру протектора идут продольные канавки. Вместе с поперечными прорезями они отводят воду из пятна контакта.', 2, 'tire'],
  rim: ['Литой диск', 'В центре диска расположены отверстия под крепёж. Поверните модель боком, чтобы увидеть внутренний обод. Здесь при балансировке размещают клеевые грузики.', 1, 'rim'],
  brake: ['Диск и суппорт', 'При торможении суппорт прижимает колодки к диску. Поверните узел боком, чтобы рассмотреть вентиляционные каналы между рабочими поверхностями.', null, 'brake'],
  camber: ['Развал', 'Вид спереди. Развал — угол между плоскостью колеса и вертикалью. Сравните оранжевые линии с вертикальным пунктиром.', 7, 'front'],
  toe: ['Схождение', 'Вид сверху. Перед автомобиля вверху. Схождение показывает, как колёса повёрнуты относительно продольной оси автомобиля.', 7, 'front']
}
let mode = 'wheel', view, fallback = false
let yaw, pitch, zoom
const isAlignment = () => mode === 'camber' || mode === 'toe'
function reset(){
  yaw = {wheel:.73,tire:.86,rim:-.68,brake:.56}[mode] || 0
  pitch = isAlignment() ? 0 : .29
  zoom = 1
}
function change(){
  const v = Number(control.value)
  const angle = (v > 0 ? '+' : '') + v.toLocaleString('ru-RU',{maximumFractionDigits:1}) + '°'
  find('output').textContent = isAlignment() ? angle : v + '%'
  control.setAttribute('aria-valuetext',find('output').textContent)
  let result = ''
  if(mode === 'camber') result = v === 0 ? 'Колёса стоят вертикально.' : v < 0 ? 'Верхние края колёс наклонены внутрь.' : 'Верхние края колёс наклонены наружу.'
  if(mode === 'toe') result = v === 0 ? 'Колёса параллельны.' : v < 0 ? 'Передние края колёс расходятся.' : 'Передние края колёс сближаются.'
  find('#reading').textContent = result ? result + ' Угол показан для одного колеса. Норму задаёт производитель автомобиля.' : ''
  if(!view && mode === 'wheel') poster.src = 'public/assets/' + (v<50?'complete':'separate') + '.webp'
  if(!view && isAlignment()) box.style.setProperty('--tilt',(mode==='camber'?-v:v)+'deg')
  view?.draw()
}
function choose(next){
  mode = next
  const [title,note,service,image] = parts[mode]
  const align = isAlignment()
  tabs.forEach(b=>b.setAttribute('aria-pressed',mode===b.dataset.model))
  find('#part-title').textContent = title
  find('#part-note').textContent = note
  const action=find('#part-action')
  action.hidden=service===null
  action.dataset.estimate=service
  action.firstChild.nodeValue = align ? 'Рассчитать сход-развал ' : 'Рассчитать стоимость '
  find('.slider').hidden = !align && mode!=='wheel'
  find('.slider label').textContent = align ? 'Угол колеса' : 'Разборка'
  find('.scale span:first-child').textContent = align ? '−6°' : 'В сборе'
  find('.scale span:last-child').textContent = align ? '+6°' : 'По частям'
  control.min=align?-6:0
  control.max=align?6:100
  control.step=align ? 0.1 : 1
  control.value=align ? (mode==='camber'?-3:3) : 0
  hint.textContent = align ? (mode==='camber'?'Вид спереди':'↑  Перед автомобиля') : view ? 'Потяните, чтобы повернуть' : fallback ? 'Предпросмотр' : 'Загрузка модели…'
  poster.hidden = !!view || align && !view
  if(!view) poster.src='public/assets/'+image+'.webp'
  poster.alt=title
  box.classList.toggle('diagram',align && !view)
  find('.zoom').hidden=!view || align
  if(fallback && mode==='wheel') find('#part-note').textContent='Переместите ползунок вправо, чтобы увидеть шину отдельно от диска.'
  if(fallback && mode==='rim') find('#part-note').textContent='В центре диска расположены отверстия под крепёж. На внутренний обод при балансировке ставят клеевые грузики.'
  if(fallback && mode==='brake') find('#part-note').textContent='При торможении суппорт прижимает колодки к диску. Внутренние каналы помогают отводить тепло.'
  canvas.style.cursor=align?'default':'grab'
  canvas.tabIndex = align ? -1 : 0
  reset()
  view?.select(mode)
  change()
}
tabs.forEach(b=>b.onclick=()=>choose(b.dataset.model))
control.oninput=change
function expand(wide){
  bench.classList.toggle('wide',wide)
  find('.expand').setAttribute('aria-pressed',wide)
  find('.expand').setAttribute('aria-label',wide?'Свернуть':'Увеличить область просмотра')
  document.querySelectorAll('header,main>section:not(#studio),footer').forEach(section=>{section.inert=wide})
}
find('.expand').onclick=()=>expand(!bench.classList.contains('wide'))
find('#part-action').onclick=()=>expand(false)
document.addEventListener('keydown',e=>{if(e.key==='Escape' && bench.classList.contains('wide'))expand(false)})
bench.querySelectorAll('[data-zoom]').forEach(button=>button.onclick=()=>{
  if(button.dataset.zoom==='reset') reset()
  else zoom=Math.max(.65,Math.min(2.4,zoom*(button.dataset.zoom==='in'?1.2:1/1.2)))
  view?.draw()
})
let start
canvas.onpointerdown=e=>{
  if(!view||isAlignment())return
  canvas.setPointerCapture(e.pointerId)
  start=[e.clientX,e.clientY,yaw,pitch]
}
canvas.onpointermove=e=>{
  if(!start||!canvas.hasPointerCapture(e.pointerId))return
  yaw=start[2]+(e.clientX-start[0])*.012
  pitch=Math.max(-1.55,Math.min(1.55,start[3]+(e.clientY-start[1])*.012))
  view.draw()
}
canvas.onlostpointercapture=()=>{start=null}
canvas.onkeydown=e=>{
  if(!view||isAlignment()||!e.key.startsWith('Arrow'))return
  e.preventDefault()
  yaw+=({'ArrowLeft':-.22,'ArrowRight':.22}[e.key]||0)
  pitch+=({'ArrowUp':-.22,'ArrowDown':.22}[e.key]||0)
  view.draw()
}

async function makeScene(){
  if(!window.WebGL2RenderingContext || !window.DecompressionStream || !canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'})) throw new Error('Unsupported browser')
  const [T,{GLTFLoader},{makeBrake},response]=await Promise.all([
    import('./vendor/three.js'),import('./vendor/GLTFLoader.js'),
    import('./brake.js'),fetch(new URL('assets/wheel.glb.gz', import.meta.url))
  ])
  if(!response.ok) throw new Error('Model unavailable')
  let data=await response.arrayBuffer()
  if(new Uint8Array(data)[0]===31){
    const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
    data=await new Response(stream).arrayBuffer()
  }
  const gltf=await new GLTFLoader().parseAsync(data,'')
  const renderer=new T.WebGLRenderer({canvas,context:canvas.getContext('webgl2'),alpha:true,antialias:true,powerPreference:'low-power'})
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,2))
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.04
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-2,2,2,-2,.1,80)
  camera.position.z=12
  // Small HDR studio panorama. The bright rectangular lights reflect in the metal.
  const pixels=new Float32Array(256*128*4)
  for(let y=0;y<128;y++) for(let x=0;x<256;x++){
    let power = y<52 ? .10 : .26
    if((x%64<12 && y>50 && y<99) || (y>98 && y<108)) power=3.8
    if(x>152 && x<180 && y>67 && y<91) power=6
    const warm=x>20 && x<40 && y>40 && y<94
    pixels.set(warm ? [3,.41,.035,1] : [power*.92,power*.96,power,1],(y*256+x)*4)
  }
  const env=new T.DataTexture(pixels,256,128,T.RGBAFormat,T.FloatType)
  env.mapping=T.EquirectangularReflectionMapping
  env.needsUpdate=true
  scene.environment=env
  scene.environmentIntensity=.72
  function light(color,intensity,x,y,z){
    const lamp=new T.DirectionalLight(color,intensity)
    lamp.position.set(x,y,z);scene.add(lamp)
  }
  light(0xe4edff,3.8,-3,4,2)
  light(0xff5b13,5,3,2,-2)
  light(0xffffff,.8,1,-1,3)
  const tire=gltf.scene.getObjectByName('Tire')
  const rim=gltf.scene.getObjectByName('rimParent')
  const pair=new T.Group(), unit=new T.Group(), rotor=new T.Group()
  unit.add(tire,rim)
  const wheel=unit.clone(true)
  rotor.add(unit)
  scene.add(rotor,pair)
  let brake
  const guides=[]
  const material = new T.MeshStandardMaterial({color:0x505159,roughness:.43,metalness:.8})
  const suspension=new T.Group()
  pair.add(suspension)
  const chrome=new T.MeshStandardMaterial({color:0xc2c5ca,metalness:.78,roughness:.27})
  const accent=new T.MeshStandardMaterial({color:0xff5d13,metalness:.25,roughness:.3})
  function bar(x,y,length,radius,angle=0,group=pair,finish=material){
    const o=new T.Mesh(new T.CylinderGeometry(radius,radius,length,32),finish)
    o.position.set(x,y,0);o.rotation.z=angle;group.add(o)
  }
  bar(0,0,3.8,.075,Math.PI/2)
  bar(0,0,.7,.21,Math.PI/2)
  for(const sign of [-1,1]){
    const x=sign*1.82
    const holder=new T.Group(), copy=wheel.clone()
    copy.rotation.y=sign*Math.PI/2
    holder.add(copy);holder.position.x=x;pair.add(holder)
    bar(sign*1.36,0,.41,.13,Math.PI/2)
    for(let i=0;i<4;i++)bar(sign*(1.16+i*.064),0,.032,.17,Math.PI/2)
    // Strut, damper rod, spring seats and lower link for the front view.
    const strut=new T.Group()
    suspension.add(strut)
    strut.position.set(sign*1.35,.02,-.16)
    strut.rotation.z=sign*.23
    bar(0,.19,.56,.091,0,strut)
    bar(0,.67,.5,.039,0,strut,chrome)
    bar(0,.42,.046,.169,0,strut)
    bar(0,.97,.052,.164,0,strut)
    bar(0,1.005,.046,.096,0,strut,chrome)
    const coils=[]
    for(let i=0;i<=120;i++){
      const angle=Math.PI*10*i/120
      coils.push(new T.Vector3(.129*Math.sin(angle),.45+.49*i/120,.129*Math.cos(angle)))
    }
    strut.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(coils),152,.023,9,false),accent))
    bar(sign*.95,-.31,1.05,.055,Math.PI/2+sign*.17, suspension)
    bar(sign*1.39,-.11,.29,.085,0,suspension)
    const edge=new T.Mesh(new T.BoxGeometry(.026,2.52,.012),new T.MeshBasicMaterial({color:0xff591c}))
    edge.position.z=1.12;holder.add(edge)
    const ref=new T.BufferGeometry().setFromPoints([new T.Vector3(x,-1.45,1.14),new T.Vector3(x,1.45,1.14)])
    const line=new T.Line(ref,new T.LineDashedMaterial({color:0xffffff,dashSize:.072,gapSize:.055}))
    line.computeLineDistances();pair.add(line)
    guides.push({holder,sign})
  }
  function select(key){
    pair.visible=isAlignment()
    suspension.rotation.x=key==='toe'?Math.PI/2:0
    rotor.visible=!pair.visible
    tire.visible=key==='wheel'||key==='tire'
    rim.visible=key==='wheel'||key==='rim'
    if(key==='brake'&&!brake){
      brake=makeBrake(T);brake.scale.setScalar(1.25);rotor.add(brake)
    }
    if(brake)brake.visible=key==='brake'
  }
  let frame=0
  function draw(){
    if(frame)return
    frame=requestAnimationFrame(()=>{
      frame=0
      const w=box.clientWidth,h=box.clientHeight,aspect=w/h
      if(!w||!h)return
      const value=Number(control.value)
      const spread=mode==='wheel'?value/100:0
      tire.position.z=-.84*spread
      rim.position.z=1.26*spread
      rotor.rotation.set(pitch,yaw+spread*.32,0,'XYZ')
      for(const {holder,sign} of guides){
        holder.rotation.z=sign*(mode==='camber'?-value:value)*Math.PI/180
      }
      const height=(isAlignment()?Math.max(3.55,5.25/aspect):Math.max(2.56+spread*.3,(2.38+1.29*spread)/aspect))/zoom
      camera.left=-height*aspect/2;camera.right=-camera.left
      camera.top=height/2;camera.bottom=-height/2
      camera.updateProjectionMatrix()
      renderer.render(scene,camera)
    })
  }
  function resize(){
    renderer.setSize(box.clientWidth,box.clientHeight,false)
    draw()
  }
  new ResizeObserver(resize).observe(box)
  resize()
  return {draw,select}
}
choose('wheel')
const watch=new IntersectionObserver(entries=>{
  if(!entries.some(entry=>entry.isIntersecting))return
  watch.disconnect()
  makeScene().then(scene=>{
    const previous=control.value
    view=scene
    choose(mode)
    control.value=previous
    change()
  }).catch(error=>{
    console.warn('3D preview unavailable',error)
    fallback=true
    canvas.hidden=true
    choose(mode)
  })
},{rootMargin:'220px'})
watch.observe(bench)
