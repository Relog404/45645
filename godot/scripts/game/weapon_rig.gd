class_name WeaponRig
extends Node3D
## First-person AK-74M with arms, authored along -Z. Handles hip/ADS blend, sway, bob,
## recoil kick, reload dip, sprint tilt and the muzzle flash sprite.

signal fired
signal reload_finished

const HIP_POS := Vector3(0.2, -0.21, -0.42)
const ADS_POS := Vector3(0.0, -0.062, -0.3)
const RELOAD_TIME := 1.55

var camera: Camera3D
var model: Node3D
var muzzle: Marker3D
var flash: Sprite3D

var ads_weight: float = 0.0
var ads_target: float = 0.0
var kick: float = 0.0
var kick_rot: float = 0.0
var bob_time: float = 0.0
var sway: Vector2 = Vector2.ZERO
var reload_left: float = 0.0
var sprint_blend: float = 0.0
var lowered: bool = false
var lower_blend: float = 0.0
var _flash_left: float = 0.0

var mag_size: int = 30
var reserve: int = 120
var in_mag: int = 30


func _ready() -> void:
	top_level = true
	model = Node3D.new()
	add_child(model)
	_build_ak()
	_build_arms()
	_build_flash()


func _mat(tex_name: String, color: Color, metallic: float, rough: float, uv: float = 1.0) -> StandardMaterial3D:
	var m := Mats.surface(tex_name, uv, color)
	m.metallic = metallic
	m.roughness = rough
	return m


func _build_ak() -> void:
	var steel := _mat("metal.png", Color(0.22, 0.24, 0.27), 0.82, 0.42, 2.0)
	var dark := _mat("metal.png", Color(0.11, 0.12, 0.14), 0.7, 0.5, 2.0)
	var wood := _mat("wood.png", Color(1, 1, 1), 0.02, 0.72, 1.0)
	var poly := _mat("tiles.png", Color(0.24, 0.27, 0.2), 0.05, 0.85, 0.4)

	# receiver + dust cover (barrel runs toward -Z)
	Build.box(model, Vector3(0.075, 0.11, 0.44), Vector3(0, 0, 0.12), steel)
	Build.box(model, Vector3(0.072, 0.075, 0.2), Vector3(0, 0.015, 0.42), steel)
	var barrel := Build.cyl(model, 0.016, 0.018, 0.62, Vector3(0, 0.02, 0.78), dark, 10)
	barrel.rotation.x = PI * 0.5
	Build.box(model, Vector3(0.05, 0.09, 0.1), Vector3(0, 0.06, 0.56), steel)
	var gas := Build.cyl(model, 0.012, 0.012, 0.34, Vector3(0, 0.062, 0.42), dark, 8)
	gas.rotation.x = PI * 0.5
	var brake := Build.cyl(model, 0.024, 0.022, 0.09, Vector3(0, 0.02, 1.06), dark, 10)
	brake.rotation.x = PI * 0.5
	Build.box(model, Vector3(0.045, 0.03, 0.1), Vector3(0, 0.1, 0.34), steel)
	Build.box(model, Vector3(0.06, 0.022, 0.03), Vector3(0, 0.115, 0.26), dark)
	var fs := Build.cyl(model, 0.008, 0.008, 0.06, Vector3(0, 0.115, 0.9), dark, 6)
	fs.rotation.x = PI * 0.5

	# wooden handguard
	Build.box(model, Vector3(0.085, 0.085, 0.26), Vector3(0, 0.005, 0.56), wood)
	Build.box(model, Vector3(0.075, 0.03, 0.22), Vector3(0, 0.065, 0.56), wood)

	# curved magazine
	for i in 3:
		var seg := Build.box(model, Vector3(0.05, 0.055, 0.085),
			Vector3(0, -0.035 - i * 0.05, 0.03 + i * 0.02), poly)
		seg.rotation.x = -0.22 - i * 0.07

	# grip + folded stock
	var grip := Build.box(model, Vector3(0.045, 0.16, 0.07), Vector3(0, -0.11, -0.02), poly)
	grip.rotation.x = -0.32
	Build.box(model, Vector3(0.04, 0.06, 0.3), Vector3(0.06, -0.01, -0.22), poly)
	var bar := Build.cyl(model, 0.01, 0.01, 0.26, Vector3(0.02, 0, -0.18), steel, 6)
	bar.rotation.x = PI * 0.5

	# open holo sight (the dot itself is a sprite so it stays crisp while aiming)
	var frame_m := _mat("metal.png", Color(0.09, 0.1, 0.11), 0.8, 0.4, 1.0)
	Build.box(model, Vector3(0.075, 0.014, 0.11), Vector3(0, 0.14, 0.2), frame_m)
	for sx in [-0.032, 0.032]:
		Build.box(model, Vector3(0.011, 0.062, 0.014), Vector3(sx, 0.176, 0.238), frame_m)
	Build.box(model, Vector3(0.075, 0.011, 0.016), Vector3(0, 0.208, 0.238), frame_m)

	var dot := Sprite3D.new()
	dot.texture = Mats.tex("holo_dot.png")
	dot.pixel_size = 0.000085
	dot.modulate = Color(1.0, 0.55, 0.35)
	dot.billboard = BaseMaterial3D.BILLBOARD_DISABLED
	dot.no_depth_test = true
	dot.position = Vector3(0, 0.176, 0.235)
	dot.render_priority = 4
	model.add_child(dot)

	muzzle = Marker3D.new()
	muzzle.position = Vector3(0, 0.02, 1.14)
	model.add_child(muzzle)


func _build_arms() -> void:
	var sleeve := Mats.surface("tiles.png", 3.0, Color(0.16, 0.19, 0.15))
	sleeve.roughness = 0.95
	var glove := Mats.surface("metal.png", 2.0, Color(0.08, 0.09, 0.1))
	glove.roughness = 0.85

	# right forearm coming up from the lower right
	var r := Node3D.new()
	r.position = Vector3(0.1, -0.19, 0.02)
	r.rotation = Vector3(-0.22, 0.28, 0.34)
	model.add_child(r)
	var ra := Build.cyl(r, 0.048, 0.062, 0.34, Vector3(0, 0, 0.17), sleeve, 10)
	ra.rotation.x = PI * 0.5
	Build.box(r, Vector3(0.075, 0.08, 0.11), Vector3(0, 0, -0.01), glove)

	# left hand on the handguard
	var l := Node3D.new()
	l.position = Vector3(-0.04, -0.075, 0.5)
	l.rotation = Vector3(-0.1, -0.18, -0.3)
	model.add_child(l)
	var la := Build.cyl(l, 0.045, 0.058, 0.36, Vector3(0, 0, 0.19), sleeve, 10)
	la.rotation.x = PI * 0.5
	Build.box(l, Vector3(0.08, 0.075, 0.1), Vector3(0, 0.01, 0.01), glove)


func _build_flash() -> void:
	flash = Sprite3D.new()
	flash.texture = Mats.tex("flash.png")
	flash.pixel_size = 0.0016
	flash.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	flash.shaded = false
	flash.no_depth_test = true
	flash.position = Vector3(0, 0.02, 1.2)
	flash.visible = false
	model.add_child(flash)


# --------------------------------------------------------------------------- actions
func can_fire() -> bool:
	return reload_left <= 0.0 and in_mag > 0 and not lowered


func fire() -> bool:
	if not can_fire():
		return false
	in_mag -= 1
	kick = 1.0
	kick_rot = 1.0
	flash.visible = true
	flash.rotation.z = randf() * TAU
	flash.scale = Vector3.ONE * randf_range(0.8, 1.35)
	_flash_left = 0.05
	fired.emit()
	return true


func start_reload() -> bool:
	if reload_left > 0.0:
		return false
	if in_mag >= mag_size or reserve <= 0:
		return false
	reload_left = RELOAD_TIME
	return true


func start_reload_if_empty() -> bool:
	if in_mag <= 0:
		return start_reload()
	return false


func refill() -> void:
	in_mag = mag_size
	reserve = 120


# --------------------------------------------------------------------------- frame
func update(dt: float, look: Look, move_speed: float, on_floor: bool, sprinting: bool, is_lowered: bool) -> void:
	lowered = is_lowered
	ads_weight = lerpf(ads_weight, ads_target, 1.0 - exp(-12.0 * dt))
	sprint_blend = lerpf(sprint_blend, 1.0 if sprinting else 0.0, 1.0 - exp(-8.0 * dt))
	lower_blend = lerpf(lower_blend, 1.0 if is_lowered else 0.0, 1.0 - exp(-6.0 * dt))

	# sway from look delta
	sway = sway.lerp(Vector2(
		clampf(look.recoil.x * 0.02, -0.05, 0.05),
		clampf(look.recoil.y * 0.02, -0.05, 0.05)), 1.0 - exp(-8.0 * dt))

	# walk bob
	bob_time += dt * (6.0 + move_speed * 1.6)
	var bob_amp: float = (minf(1.0, move_speed / 5.0) * 0.014) if on_floor else 0.0
	var bob := Vector2(sin(bob_time) * bob_amp, absf(cos(bob_time)) * bob_amp * 0.9)
	var breath: float = sin(Time.get_ticks_msec() * 0.0016) * 0.0035 * (1.0 - ads_weight * 0.8)

	kick = lerpf(kick, 0.0, 1.0 - exp(-18.0 * dt))
	kick_rot = lerpf(kick_rot, 0.0, 1.0 - exp(-14.0 * dt))

	var reload_k: float = 0.0
	if reload_left > 0.0:
		reload_left = maxf(0.0, reload_left - dt)
		var p: float = 1.0 - reload_left / RELOAD_TIME
		reload_k = sin(p * PI)
		if reload_left <= 0.0:
			var take: int = mini(mag_size - in_mag, reserve)
			in_mag += take
			reserve -= take
			reload_finished.emit()

	if _flash_left > 0.0:
		_flash_left -= dt
		if _flash_left <= 0.0:
			flash.visible = false

	var hip := HIP_POS
	hip.y -= reload_k * 0.1 + lower_blend * 0.3
	hip.x += reload_k * 0.03
	var pos := hip.lerp(ADS_POS, ads_weight)
	pos.x += sway.x * (1.0 - ads_weight * 0.85) + bob.x
	pos.y += sway.y * (1.0 - ads_weight * 0.85) - bob.y + breath
	pos.z += kick * 0.055 + reload_k * 0.03
	position = pos.lerp(position, 1.0 - exp(-26.0 * dt))

	# rotation: kick, reload roll, sprint tilt, lowered
	var rx: float = kick_rot * 0.085 + reload_k * 0.5 + lower_blend * 0.6 - sprint_blend * 0.16
	var ry: float = lerpf(-0.075, 0.0, ads_weight) + sway.x * 0.6 - reload_k * 0.22 - sprint_blend * 0.3
	var rz: float = lerpf(0.02, 0.0, ads_weight) + sway.y * 0.8 + reload_k * 0.3 + sprint_blend * 0.2
	rotation = rotation.lerp(Vector3(rx, ry, rz), 1.0 - exp(-16.0 * dt))

	if camera != null:
		var b := camera.global_transform.basis
		global_transform = Transform3D(b, camera.global_position)


func muzzle_world() -> Vector3:
	if muzzle == null:
		return global_position
	return muzzle.global_position


func muzzle_direction(camera: Camera3D) -> Vector3:
	return -camera.global_transform.basis.z
