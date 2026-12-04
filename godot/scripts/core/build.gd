class_name Build
extends RefCounted
## Small geometry helpers. Every prop in the game is assembled from these, so nothing
## depends on imported 3D models — the only assets are textures and audio.


static func box(parent: Node3D, size: Vector3, pos: Vector3, mat: Material, rot: Vector3 = Vector3.ZERO) -> MeshInstance3D:
	var m := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = size
	m.mesh = mesh
	m.material_override = mat
	m.position = pos
	m.rotation = rot
	parent.add_child(m)
	return m


static func cyl(parent: Node3D, top_r: float, bottom_r: float, height: float, pos: Vector3, mat: Material, segments: int = 12) -> MeshInstance3D:
	var m := MeshInstance3D.new()
	var mesh := CylinderMesh.new()
	mesh.top_radius = top_r
	mesh.bottom_radius = bottom_r
	mesh.height = height
	mesh.radial_segments = segments
	mesh.rings = 1
	m.mesh = mesh
	m.material_override = mat
	m.position = pos
	parent.add_child(m)
	return m


static func plane(parent: Node3D, size: Vector2, pos: Vector3, mat: Material, rot: Vector3 = Vector3.ZERO) -> MeshInstance3D:
	var m := MeshInstance3D.new()
	var mesh := PlaneMesh.new()
	mesh.size = size
	mesh.subdivide_width = 1
	mesh.subdivide_depth = 1
	m.mesh = mesh
	m.material_override = mat
	m.position = pos
	m.rotation = rot
	parent.add_child(m)
	return m


static func sphere(parent: Node3D, radius: float, pos: Vector3, mat: Material, segments: int = 12) -> MeshInstance3D:
	var m := MeshInstance3D.new()
	var mesh := SphereMesh.new()
	mesh.radius = radius
	mesh.height = radius * 2.0
	mesh.radial_segments = segments
	mesh.rings = int(max(4, segments * 0.5))
	m.mesh = mesh
	m.material_override = mat
	m.position = pos
	parent.add_child(m)
	return m


static func quad(parent: Node3D, size: Vector2, pos: Vector3, mat: Material) -> MeshInstance3D:
	var m := MeshInstance3D.new()
	var mesh := QuadMesh.new()
	mesh.size = size
	m.mesh = mesh
	m.material_override = mat
	m.position = pos
	parent.add_child(m)
	return m


static func light(parent: Node3D, light_type: int, color: Color, energy: float, range_m: float = 8.0) -> Light3D:
	var l: Light3D
	if light_type == 1:
		var s := SpotLight3D.new()
		s.spot_range = range_m
		s.spot_angle = 0.6
		l = s
	else:
		var o := OmniLight3D.new()
		o.omni_range = range_m
		l = o
	l.light_color = color
	l.light_energy = energy
	parent.add_child(l)
	return l


static func collision_box(parent: Node3D, size: Vector3, pos: Vector3) -> StaticBody3D:
	var body := StaticBody3D.new()
	body.position = pos
	var shape := CollisionShape3D.new()
	var shape_box := BoxShape3D.new()
	shape_box.size = size
	shape.shape = shape_box
	body.add_child(shape)
	parent.add_child(body)
	return body


static func as_collider(node: MeshInstance3D) -> StaticBody3D:
	## Turn a visual mesh into solid cover (uses its box/cylinder proxy).
	var body := StaticBody3D.new()
	var shape := CollisionShape3D.new()
	var shape_box := BoxShape3D.new()
	if node.mesh is BoxMesh:
		shape_box.size = (node.mesh as BoxMesh).size
	elif node.mesh is CylinderMesh:
		var c := node.mesh as CylinderMesh
		shape_box.size = Vector3(c.bottom_radius * 2.0, c.height, c.bottom_radius * 2.0)
	else:
		shape_box.size = Vector3(1, 1, 1)
	shape.shape = shape_box
	body.add_child(shape)
	node.add_child(body)
	return body
