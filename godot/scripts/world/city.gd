class_name City
extends RefCounted
## Night street set for chapter 1 and the title: buildings, sidewalks, light poles,
## barricades, a crashed patrol car, trucks and small props. All procedural boxes.
## One shared builder so the title pan and the street mission are the same place.

const HALF_ROAD := 11.4
const Z_NEAR := 92.0
const Z_FAR := -108.0


static func colliders(root: Node3D) -> void:
	# ground slab
	Build.collision_box(root, Vector3(420.0, 1.0, 420.0), Vector3(0, -0.5, -8))
	# sidewalks are solid too (16 cm step, walkable thanks to the capsule base)
	for side in [-1.0, 1.0]:
		Build.collision_box(root, Vector3(3.4, 0.32, 200.0), Vector3(side * 13.1, 0.16, -8))
	# building walls close the street
	Build.collision_box(root, Vector3(9.0, 14.0, 200.0), Vector3(-18.0, 7.0, -8))
	Build.collision_box(root, Vector3(9.0, 14.0, 200.0), Vector3(18.0, 7.0, -8))
	# ends of the street
	Build.collision_box(root, Vector3(40.0, 14.0, 3.0), Vector3(0, 7.0, -108.0))
	Build.collision_box(root, Vector3(40.0, 14.0, 3.0), Vector3(0, 7.0, 92.0))


static func ground(root: Node3D) -> void:
	var asphalt := Mats.surface("asphalt.png", 26.0, Color(0.42, 0.42, 0.44))
	asphalt.roughness = 0.96
	var road := Build.plane(root, Vector2(23.0, 200.0), Vector3(0, 0, -8), asphalt)
	road.name = "Road"

	var sidewalk_mat := Mats.surface("stucco_grey.png", 14.0, Color(0.55, 0.53, 0.5))
	for side in [-1.0, 1.0]:
		var sw := Build.box(root, Vector3(3.4, 0.16, 200.0), Vector3(side * 13.1, 0.08, -8), sidewalk_mat)
		sw.name = "Sidewalk"
		var kerb := Build.box(root, Vector3(0.22, 0.2, 200.0), Vector3(side * 11.5, 0.1, -8),
			Mats.surface("stucco_grey.png", 6.0, Color(0.72, 0.7, 0.66)))
		kerb.name = "Kerb"

	# yellow lane dashes down the middle
	var paint := Mats.unshaded_album("tiles.png", Color(0.85, 0.72, 0.4), 1.0)
	paint.emission_enabled = true
	paint.emission = Color(0.3, 0.24, 0.1)
	for i in range(-24, 24):
		var z := float(i) * 4.0
		Build.box(root, Vector3(0.16, 0.02, 1.9), Vector3(0, 0.012, z), paint)

	# manholes / patches so the flat road reads as a street
	var patch := Mats.surface("asphalt.png", 2.0, Color(0.28, 0.28, 0.3))
	for i in 9:
		var p := Build.cyl(root, 0.62, 0.62, 0.03, Vector3(-8.0 + fmod(float(i) * 3.7, 16.0), 0.02, 30.0 - float(i) * 15.0), patch, 14)
		p.name = "Patch"


static func buildings(root: Node3D) -> void:
	# Two rows of simple facades with emissive windows: cheap and readable at night.
	var tints := [Color(0.35, 0.33, 0.31), Color(0.42, 0.36, 0.3), Color(0.3, 0.31, 0.34), Color(0.39, 0.32, 0.27)]
	var tex := ["stucco_ochre.png", "stucco_red.png", "stucco_grey.png", "brick.png"]
	var window_lit := Mats.emissive(Color(1.0, 0.82, 0.55), 1.4)
	var window_dark := Mats.surface("metal.png", 1.0, Color(0.08, 0.09, 0.1))
	var rng := RandomNumberGenerator.new()
	rng.seed = 20260501

	for side in [-1.0, 1.0]:
		var z := Z_NEAR
		var i := 0
		while z > Z_FAR:
			var depth := rng.randf_range(11.0, 19.0)
			var height := rng.randf_range(7.0, 17.0)
			var mat := Mats.surface(tex[i % tex.size()], 3.4, tints[i % tints.size()])
			mat.roughness = 0.94
			var body := Build.box(root, Vector3(9.4, height, depth),
				Vector3(side * 18.6, height * 0.5, z - depth * 0.5), mat)
			body.name = "Building"
			# roof lip
			Build.box(root, Vector3(9.8, 0.5, depth + 0.4),
				Vector3(side * 18.6, height + 0.2, z - depth * 0.5),
				Mats.surface("stucco_grey.png", 2.0, Color(0.26, 0.25, 0.24)))
			# windows facing the street
			var floors := int(maxf(1.0, (height - 3.0) / 2.6))
			var cols := int(maxf(1.0, depth / 3.0))
			for f in floors:
				for c in cols:
					var lit: bool = rng.randf() < 0.34
					var wm: Material = window_lit if lit else window_dark
					var wz := z - 1.6 - float(c) * (depth / maxf(1.0, float(cols)))
					var wy := 3.1 + float(f) * 2.6
					var win := Build.box(root, Vector3(0.1, 1.15, 1.0),
						Vector3(side * 13.85, wy, wz), wm)
					win.name = "Window"
					if lit and f == 0 and rng.randf() < 0.45:
						# warm spill on the sidewalk under a lit ground-floor window
						var l := Build.light(root, 0, Color(1.0, 0.78, 0.5), 0.5, 7.0)
						l.position = Vector3(side * 12.9, 2.4, wz)
			# awning over the ground floor
			if i % 3 == 0:
				var awn := Mats.surface("tiles.png", 2.0, Color(0.34, 0.17, 0.14))
				Build.box(root, Vector3(2.2, 0.12, 4.0),
					Vector3(side * 12.5, 3.0, z - 2.4), awn, Vector3(0, 0, side * 0.14))
			z -= depth + rng.randf_range(0.6, 2.2)
			i += 1

	# far end of the street: a block wall with a lit gate (closes the vista)
	var end_mat := Mats.surface("brick.png", 4.0, Color(0.24, 0.2, 0.18))
	Build.box(root, Vector3(34.0, 12.0, 3.0), Vector3(0, 6.0, Z_FAR - 6.0), end_mat)
	Build.box(root, Vector3(8.0, 6.0, 1.2), Vector3(0, 3.0, Z_FAR - 3.4), Mats.metal("metal.png", 2.0, Color(0.22, 0.22, 0.24)))
	# behind the player
	Build.box(root, Vector3(34.0, 9.0, 3.0), Vector3(0, 4.5, Z_NEAR + 4.0), end_mat)


static func street_lights(root: Node3D) -> void:
	var pole_mat := Mats.metal("metal.png", 2.0, Color(0.3, 0.31, 0.33))
	var head_mat := Mats.emissive(Color(1.0, 0.78, 0.46), 2.6)
	var z := 78.0
	var side := -1.0
	while z > -100.0:
		var pole := Build.cyl(root, 0.09, 0.13, 7.2, Vector3(side * 10.6, 3.6, z), pole_mat, 8)
		pole.name = "LightPole"
		Build.box(root, Vector3(1.7, 0.1, 0.14), Vector3(side * 9.85, 7.1, z), pole_mat)
		var head := Build.box(root, Vector3(0.62, 0.16, 0.3), Vector3(side * 9.2, 7.0, z), head_mat)
		head.name = "LampHead"
		var light := Build.light(root, 1, Color(1.0, 0.76, 0.44), 3.2, 19.0)
		light.position = Vector3(side * 9.1, 6.8, z)
		var s := light as SpotLight3D
		if s != null:
			s.spot_angle = 0.82
			s.spot_range = 21.0
			s.rotation.x = -PI * 0.5
		z -= 17.0
		side = -side


static func barricades(root: Node3D) -> void:
	# police cordon across the street at z ~ 8, like the web build
	var frame := Mats.metal("metal.png", 2.0, Color(0.55, 0.56, 0.58))
	var stripe_a := Mats.surface("tiles.png", 1.0, Color(0.78, 0.24, 0.16))
	var stripe_b := Mats.surface("tiles.png", 1.0, Color(0.88, 0.85, 0.76))
	var spots := [Vector2(-6.0, 8.0), Vector2(-2.0, 9.2), Vector2(3.0, 9.0), Vector2(7.0, 8.2)]
	for s in spots:
		var g := Node3D.new()
		root.add_child(g)
		g.position = Vector3(s.x, 0, s.y)
		Build.box(g, Vector3(2.0, 0.1, 0.1), Vector3(0, 0.92, 0), frame)
		Build.box(g, Vector3(2.0, 0.1, 0.1), Vector3(0, 0.52, 0), frame)
		Build.box(g, Vector3(2.0, 0.44, 0.06), Vector3(0, 0.72, 0), stripe_a)
		for k in 3:
			Build.box(g, Vector3(0.42, 0.44, 0.07), Vector3(-0.66 + float(k) * 0.66, 0.72, 0), stripe_b)
		Build.box(g, Vector3(0.1, 1.0, 0.1), Vector3(-0.95, 0.5, 0), frame)
		Build.box(g, Vector3(0.1, 1.0, 0.1), Vector3(0.95, 0.5, 0), frame)
		Build.collision_box(g, Vector3(2.0, 1.0, 0.3), Vector3(0, 0.5, 0))
		g.name = "Barricade"

	# floodlights on tripods behind the cordon
	for x in [-8.5, 8.5]:
		var tripod := Node3D.new()
		root.add_child(tripod)
		tripod.position = Vector3(x, 0, 5.0)
		Build.cyl(tripod, 0.04, 0.05, 2.4, Vector3(0, 1.2, 0), frame, 6)
		for k in 3:
			var leg := Build.box(tripod, Vector3(0.05, 2.6, 0.05), Vector3(0, 1.3, 0), frame)
			leg.rotation = Vector3(0.34, 0, 0)
			leg.rotate_y(TAU / 3.0 * float(k))
		var head := Build.box(tripod, Vector3(0.6, 0.34, 0.18), Vector3(0, 2.5, 0.16), Mats.emissive(Color(1.0, 0.94, 0.82), 3.0))
		head.name = "Flood"
		var l := Build.light(tripod, 1, Color(0.92, 0.95, 1.0), 6.0, 30.0)
		l.position = Vector3(0, 2.5, 0.3)
		var sp := l as SpotLight3D
		if sp != null:
			sp.spot_angle = 0.62
			sp.rotation.x = -PI * 0.42


static func police_car(root: Node3D, pos: Vector3, yaw: float = 0.6) -> Node3D:
	var g := Node3D.new()
	root.add_child(g)
	g.position = pos
	g.rotation.y = yaw
	g.rotation.z = 0.04
	var paint := Mats.surface("metal.png", 2.0, Color(0.82, 0.84, 0.86))
	paint.metallic = 0.5
	paint.roughness = 0.36
	var blue := Mats.surface("metal.png", 2.0, Color(0.08, 0.16, 0.34))
	blue.metallic = 0.4
	var glass := Mats.surface("metal.png", 1.0, Color(0.06, 0.09, 0.12))
	glass.metallic = 0.8
	glass.roughness = 0.12

	Build.box(g, Vector3(1.95, 0.5, 4.5), Vector3(0, 0.65, 0), paint)
	Build.box(g, Vector3(1.8, 0.55, 2.1), Vector3(0, 1.12, -0.2), blue)
	Build.box(g, Vector3(1.82, 0.4, 1.9), Vector3(0, 1.2, -0.2), glass)
	Build.box(g, Vector3(1.97, 0.16, 4.5), Vector3(0, 0.66, 0), blue)
	var bar := Build.box(g, Vector3(1.2, 0.1, 0.3), Vector3(0, 1.44, -0.1), Mats.surface("metal.png", 1.0, Color(0.05, 0.05, 0.06)))
	bar.name = "LightBar"
	Build.box(g, Vector3(0.5, 0.1, 0.25), Vector3(0.28, 1.47, -0.1), Mats.emissive(Color(0.2, 0.35, 1.0), 2.8))
	Build.box(g, Vector3(0.5, 0.1, 0.25), Vector3(-0.28, 1.47, -0.1), Mats.emissive(Color(1.0, 0.16, 0.12), 1.0))
	var wheel := Mats.surface("metal.png", 1.0, Color(0.05, 0.05, 0.05))
	for wx in [-0.92, 0.92]:
		for wz in [-1.45, 1.45]:
			var w := Build.cyl(g, 0.42, 0.42, 0.3, Vector3(wx, 0.42, wz), wheel, 12)
			w.rotation.z = PI * 0.5
	# shot-up nose
	var hole := Mats.unshaded_album("metal.png", Color(0.04, 0.04, 0.04), 1.0)
	for i in 7:
		Build.box(g, Vector3(0.09, 0.09, 0.02), Vector3(-0.7 + float(i) * 0.22, 0.62 + float(i % 3) * 0.18, 1.62), hole)
	# headlights, one dead
	Build.box(g, Vector3(0.34, 0.16, 0.1), Vector3(-0.6, 0.72, 2.22), Mats.emissive(Color(1.0, 0.92, 0.7), 2.4))
	Build.box(g, Vector3(0.34, 0.16, 0.1), Vector3(0.6, 0.72, 2.22), Mats.surface("metal.png", 1.0, Color(0.06, 0.06, 0.07)))
	var hl := Build.light(g, 1, Color(1.0, 0.9, 0.68), 4.0, 22.0)
	hl.position = Vector3(-0.6, 0.8, 2.5)
	var sp := hl as SpotLight3D
	if sp != null:
		sp.spot_angle = 0.5
		sp.rotation.x = -PI * 0.46
		sp.rotation.y = -0.12
	Build.collision_box(root, Vector3(2.0, 1.6, 4.6), Vector3(pos.x, 0.8, pos.z))
	g.name = "PoliceCar"
	return g


static func pickup(root: Node3D, pos: Vector3, color: Color) -> Node3D:
	# cartel technical / pickup: chunky, low-poly, open bed so a gunner can stand in it.
	var g := Node3D.new()
	root.add_child(g)
	g.position = pos
	var paint := Mats.surface("metal.png", 2.0, color)
	paint.metallic = 0.45
	paint.roughness = 0.42
	var dark := Mats.surface("metal.png", 2.0, Color(0.07, 0.07, 0.08))
	var glass := Mats.surface("metal.png", 1.0, Color(0.05, 0.08, 0.1))
	glass.metallic = 0.7
	glass.roughness = 0.16

	Build.box(g, Vector3(1.9, 0.55, 4.3), Vector3(0, 0.72, 0), paint)
	var cab := Build.box(g, Vector3(1.78, 0.72, 1.75), Vector3(0, 1.28, -0.55), paint)
	cab.name = "Cab"
	Build.box(g, Vector3(1.6, 0.5, 1.5), Vector3(0, 1.42, -0.5), glass)
	Build.box(g, Vector3(1.9, 0.6, 0.12), Vector3(0, 0.95, -2.12), dark)
	# open bed
	Build.box(g, Vector3(1.9, 0.1, 2.1), Vector3(0, 0.95, 1.1), dark)
	for sx in [-0.9, 0.9]:
		Build.box(g, Vector3(0.1, 0.45, 2.1), Vector3(sx, 1.16, 1.1), paint)
	Build.box(g, Vector3(1.9, 0.45, 0.1), Vector3(0, 1.16, 2.1), paint)
	# bull bar + roll cage
	Build.box(g, Vector3(1.9, 0.18, 0.2), Vector3(0, 0.55, -2.25), dark)
	for sx in [-0.62, 0.62]:
		Build.box(g, Vector3(0.09, 1.2, 0.09), Vector3(sx, 1.55, 2.02), dark)
	Build.box(g, Vector3(1.4, 0.09, 0.09), Vector3(0, 2.12, 2.02), dark)
	var wheel := Mats.surface("metal.png", 1.0, Color(0.05, 0.05, 0.05))
	for wx in [-0.95, 0.95]:
		for wz in [-1.4, 1.5]:
			var w := Build.cyl(g, 0.44, 0.44, 0.28, Vector3(wx, 0.44, wz), wheel, 12)
			w.rotation.z = PI * 0.5
			# hub
			var hub := Build.cyl(g, 0.18, 0.18, 0.3, Vector3(wx, 0.44, wz), Mats.metal("metal.png", 2.0, Color(0.4, 0.4, 0.42)), 8)
			hub.rotation.z = PI * 0.5
	var hl := Build.light(g, 1, Color(1.0, 0.92, 0.72), 4.2, 26.0)
	hl.position = Vector3(0, 1.0, -2.3)
	var sp := hl as SpotLight3D
	if sp != null:
		sp.spot_angle = 0.48
		sp.rotation.x = -PI * 0.48
	for sx in [-0.72, 0.72]:
		Build.box(g, Vector3(0.32, 0.16, 0.08), Vector3(sx, 0.88, -2.18), Mats.emissive(Color(1.0, 0.92, 0.72), 2.2))
	Build.collision_box(root, Vector3(2.0, 1.5, 4.4), Vector3(pos.x, 0.75, pos.z))
	g.name = "Pickup"
	return g


static func ammo_crate(root: Node3D, pos: Vector3) -> Node3D:
	var g := Node3D.new()
	root.add_child(g)
	g.position = pos
	var m := Mats.surface("metal.png", 2.0, Color(0.28, 0.3, 0.24))
	Build.box(g, Vector3(1.0, 0.5, 0.62), Vector3(0, 0.25, 0), m)
	Build.box(g, Vector3(1.04, 0.08, 0.66), Vector3(0, 0.5, 0), Mats.metal("metal.png", 2.0, Color(0.4, 0.42, 0.36)))
	Build.box(g, Vector3(0.24, 0.1, 0.04), Vector3(0, 0.3, 0.32), Mats.emissive(Color(1.0, 0.7, 0.25), 1.6))
	var l := Build.light(g, 0, Color(1.0, 0.7, 0.3), 0.5, 3.0)
	l.position = Vector3(0, 0.7, 0)
	g.name = "AmmoCrate"
	return g


static func mission_marker(root: Node3D, pos: Vector3) -> Node3D:
	# amber beacon column: the "go here" marker used by the web build
	var g := Node3D.new()
	root.add_child(g)
	g.position = pos
	var col := Build.cyl(g, 0.55, 0.55, 3.2, Vector3(0, 1.6, 0),
		Mats.emissive(Color(1.0, 0.66, 0.24), 1.6), 16)
	col.name = "Beacon"
	var light := Build.light(g, 0, Color(1.0, 0.62, 0.22), 1.4, 5.0)
	light.position = Vector3(0, 0.6, 0)
	g.set_meta("light", light)
	g.set_meta("beam", col)
	g.name = "Marker"
	return g


static func beacon(root: Node3D, pos: Vector3, color: Color) -> Node3D:
	var g := Node3D.new()
	root.add_child(g)
	g.position = pos
	Build.cyl(g, 0.12, 0.12, 2.6, Vector3(0, 1.3, 0), Mats.metal("metal.png", 2.0, Color(0.3, 0.3, 0.32)), 8)
	var lamp := Build.sphere(g, 0.22, Vector3(0, 2.7, 0), Mats.emissive(color, 3.0), 10)
	lamp.name = "Lamp"
	var light := Build.light(g, 0, color, 2.2, 9.0)
	light.position = Vector3(0, 2.7, 0)
	g.set_meta("lamp", lamp)
	g.set_meta("light", light)
	return g


static func dumpsters(root: Node3D) -> void:
	var m := Mats.surface("metal.png", 2.0, Color(0.2, 0.26, 0.2))
	for v in [Vector3(-11.4, 0, 18.0), Vector3(11.2, 0, -34.0), Vector3(-11.0, 0, -62.0)]:
		var d := Build.box(root, Vector3(1.9, 1.2, 1.1), v + Vector3(0, 0.6, 0), m)
		d.rotation.y = 0.1
		Build.box(root, Vector3(1.95, 0.1, 1.15), v + Vector3(0, 1.24, 0), Mats.metal("metal.png", 2.0, Color(0.26, 0.3, 0.24)))


static func build(root: Node3D) -> void:
	colliders(root)
	ground(root)
	buildings(root)
	street_lights(root)
	barricades(root)
	dumpsters(root)
	police_car(root, Vector3(4.4, 0, 3.5), 0.6)
	# far-away block silhouettes so the skyline isn't empty
	var far := Mats.surface("stucco_grey.png", 8.0, Color(0.18, 0.18, 0.2))
	var rng := RandomNumberGenerator.new()
	rng.seed = 77
	for i in 14:
		var h := rng.randf_range(14.0, 34.0)
		var w := rng.randf_range(14.0, 26.0)
		Build.box(root, Vector3(w, h, 12.0), Vector3(rng.randf_range(-90.0, 90.0), h * 0.5, -150.0 - rng.randf_range(0.0, 120.0)), far)
