// Axis along +Z. One shared pattern drills both faces of the vented rotor.
export function makeBrake(THREE) {
  const assembly = new THREE.Group()
  const tau = 2 * Math.PI
  const paint = (color, metalness, roughness) =>
    new THREE.MeshStandardMaterial({ color, metalness, roughness })
  const steel = paint(0xbfc6ce, 0.79, 0.36)
  const polished = paint(0xe4e9ef, 0.84, 0.24)
  const alloy = paint(0x646a74, 0.73, 0.36)
  const iron = paint(0x2d3037, 0.6, 0.42)
  const charcoal = paint(0x111215, 0.25, 0.54)
  const orange = paint(0xff4a08, 0.21, 0.24)
  const enamel = paint(0xc02e04, 0.21, 0.34)

  function add(parent, geometry, material, z = 0) {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.z = z
    parent.add(mesh)
    return mesh
  }
  function repeat(parent, geometry, material, points) {
    const mesh = new THREE.InstancedMesh(geometry, material, points.length)
    const matrix = new THREE.Matrix4()
    points.forEach(([x, y, z, rotation = 0], i) => {
      matrix.makeRotationZ(rotation).setPosition(x, y, z)
      mesh.setMatrixAt(i, matrix)
    })
    parent.add(mesh)
  }
  function turned(profile, material) {
    const points = profile.map(([r, z]) => new THREE.Vector2(r, z))
    points.push(points[0])
    const ring = new THREE.LatheGeometry(points, 128)
    ring.rotateX(Math.PI / 2)
    add(assembly, ring, material)
  }
  function extrude(shape, depth, bevel, segments = 2) {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: depth - 2 * bevel, bevelThickness: bevel, bevelSize: bevel,
      bevelSegments: segments, curveSegments: 5
    })
    return geo.translate(0, 0, bevel - depth / 2)
  }
  function outline(coords) {
    return new THREE.Shape(coords.map(([x, y]) => new THREE.Vector2(x, y)))
  }
  function drill(shape, x, y, r) {
    const hole = new THREE.Path()
    hole.absarc(x, y, r, 0, tau, false)
    shape.holes.push(hole)
  }
  function ring(outside, inside) {
    const loop = new THREE.Shape()
    const bore = new THREE.Path()
    for (let i = 0; i < 128; i++) {
      const t = tau * i / 128
      const draw = i ? 'lineTo' : 'moveTo'
      loop[draw](outside * Math.cos(t), -outside * Math.sin(t))
      bore[draw](inside * Math.cos(t), inside * Math.sin(t))
    }
    loop.holes.push(bore)
    return loop
  }

  const disc = ring(0.71, 0.327)
  for (let i = 0; i < 20; i++) {
    for (let j = 0; j < 4; j++) {
      const a = i * tau / 20 + j * 0.047
      const r = 0.397 + j * 0.083 + (i % 2) * 0.018
      drill(disc, r * Math.cos(a), r * Math.sin(a), 0.015)
    }
  }
  const cheek = extrude(disc, 0.038, 0.0016, 1)
  add(assembly, cheek, steel, 0.043)
  add(assembly, cheek, steel, -0.043)
  const fin = outline([[0.343,-0.009],[0.538,0.008],[0.695,0.052],
    [0.695,0.071],[0.538,0.027],[0.343,0.009]])
  repeat(assembly, extrude(fin, 0.05, 0.001), iron,
    Array.from({ length: 44 }, (_, i) => [0, 0, 0, tau * i / 44]))
  // Turned lips, grooved edges and the tapered bell beneath the hub.
  turned([[0.286,-0.064],[0.335,-0.064],[0.342,-0.057],[0.342,0.058],
    [0.33,0.067],[0.315,0.067],[0.29,0.109],[0.273,0.11]], iron)
  turned([[0.286,0.094],[0.298,0.078],[0.302,0.078],[0.291,0.098]], polished)
  for (const r of [0.351, 0.36, 0.688, 0.695]) {
    const score = new THREE.TorusGeometry(r, 0.00085, 4, 128)
    repeat(assembly, score, alloy, [[0,0,0.062],[0,0,-0.062]])
  }

  const hub = ring(0.284, 0.12)
  const bolts = Array.from({ length: 5 }, (_, i) => {
    const a = tau * i / 5 + Math.PI / 2
    const x = 0.203 * Math.cos(a)
    const y = 0.203 * Math.sin(a)
    drill(hub, x, y, 0.047)
    return [x, y, a]
  })
  add(assembly, extrude(hub, 0.064, 0.003), alloy, 0.085)
  turned([[0.093,-0.067],[0.134,-0.067],[0.134,0.117],[0.121,0.117],
    [0.121,0.148],[0.115,0.154],[0.097,0.154],[0.093,0.15]], steel)
  turned([[0.089,-0.069],[0.094,-0.069],[0.094,0.146],[0.089,0.146]], charcoal)
  function cylinder(radius, depth, segments) {
    return new THREE.CylinderGeometry(radius, radius, depth, segments).rotateX(Math.PI / 2)
  }
  function fasteners(parent, locations, z, size = 1) {
    for (const [radius, thickness, offset, sides, material] of [
      [0.046,0.025,0,32,charcoal], [0.038,0.018,0.015,32,polished],
      [0.033,0.034,0.035,6,steel], [0.017,0.002,0.052,6,iron]
    ]) {
      repeat(parent, cylinder(radius * size, thickness * size, sides), material,
        locations.map(([x,y,a]) => [x,y,z + size * offset,a]))
    }
  }
  fasteners(assembly, bolts, 0.091)

  const caliper = new THREE.Group()
  assembly.add(caliper)
  caliper.rotation.z = -0.18
  function arcStrip(inner, outer, a, b) {
    const points = []
    for (let i = 0; i <= 16; i++) {
      const t = a + (b-a)*i/16
      points.push([outer*Math.cos(t),outer*Math.sin(t)])
      points.unshift([inner*Math.cos(t),inner*Math.sin(t)])
    }
    return outline(points)
  }
  for (const side of [-1,1]) {
    add(caliper, extrude(arcStrip(0.42,0.688,-0.448,0.448),0.042,0.005), charcoal, side * 0.087)
    add(caliper, extrude(arcStrip(0.43,0.725,-0.447,0.447),0.026,0.004), iron, side * 0.116)
    const bridge = arcStrip(0.733,0.776,side*0.16,side*0.367)
    add(caliper, extrude(bridge,0.321,0.012), orange)
  }
  const casing = outline([
    [0.427,-0.199],[0.453,-0.27],[0.507,-0.301],[0.615,-0.301],
    [0.683,-0.267],[0.729,-0.193],[0.747,-0.123],[0.738,-0.092],
    [0.738,0.092],[0.747,0.123],[0.729,0.193],[0.683,0.267],
    [0.615,0.301],[0.507,0.301],[0.453,0.27],[0.427,0.199],
    [0.441,0.132],[0.459,0.078],[0.459,-0.078],[0.441,-0.132]
  ])
  const casting = extrude(casing, 0.106, 0.017)
  const pad = extrude(arcStrip(0.538,0.698,-0.28,0.28),0.042,0.012)
  for (const side of [-1,1]) {
    add(caliper, casting, orange, side*0.177)
    add(caliper, pad, enamel, side*0.218)
    add(caliper, pad, orange, side*0.224)
  }
  fasteners(caliper, [[0.508,-0.218,0],[0.508,0.218,0],
    [0.675,0.177,0],[0.675,-0.177,0]], 0.23, 0.45)
  const stripe = outline([[-0.05,-0.043],[0.05,0.001],[0.05,0.04],[-0.05,-0.004]])
  repeat(caliper, extrude(stripe,0.002,0.0004),charcoal,
    [-0.059,0,0.059].map(y => [0.615,y,0.246]))
  return assembly
}
