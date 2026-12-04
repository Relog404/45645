class_name Character
extends Node3D
## Low-poly block humanoid built from boxes, animated procedurally.
## Kinds: cartel | swat | police | pilot | friend
## Poses: idle, walk, run, crouch, aim, sit, wounded, dead.

static var palette := {
	"cartel": {"shirt": Color(0.16, 0.18, 0.14), "pants": Color(0.14, 0.15, 0.12), "skin": Color(0.55, 0.35, 0.23), "vest": Color(0.21, 0.23, 0.17), "hat": Color(0.1, 0.11, 0.09)},
	"swat": {"shirt": Color(0.12, 0.15, 0.18), "pants": Color(0.11, 0.13, 0.15), "skin": Color(0.54, 0.35, 0.24), "vest": Color(0.08, 0.1, 0.12), "hat": Color(0.07, 0.09, 0.11)},
	"police": {"shirt": Color(0.12, 0.16, 0.27), "pants": Color(0.07, 0.1, 0.17), "skin": Color(0.61, 0.42, 0.28), "vest": Color(0.07, 0.09, 0.15), "hat": Color(0.05, 0.06, 0.09)},
	"pilot": {"shirt": Color(0.18, 0.23, 0.16), "pants": Color(0.24, 0.28, 0.2), "skin": Color(0.61, 0.42, 0.28), "vest": Color(0.14, 0.17, 0.12), "hat": Color(0.05, 0.06, 0.07)},
	"friend": {"shirt": Color(0.23, 0.25, 0.21), "pants": Color(0.18, 0.19, 0.16), "skin": Color(0.54, 0.35, 0.24), "vest": Color(0.15, 0.17, 0.14), "hat": Color(0.1, 0.09, 0.08)},
}

var kind: String = "cartel"
var body: Node3D
var torso: Node3D
var head: Node3D
var arm_l: Node3D
var arm_r: Node3D
var elbow_l: Node3D
var elbow_r: Node3D
var leg_l: Node3D
var leg_r: Node3D
var knee_l: Node3D
var knee_r: Node3D
var weapon: Node3D

var anim := {}

var _walk_phase: float = 0.0
var _rand := RandomNumberGenerator.new()
var _rope: Node3D


func setup(p_kind: String, with_weapon: bool = true) -> void:
	kind = p_kind
	_rand.randomize()
	_rope = null
	var pal: Dictionary = palette.get(kind, palette["cartel"])
	var shirt := Mats.surface("tiles.png", 2.0, pal["shirt"])
	shirt.roughness = 0.92
	var pants := Mats.surface("tiles.png", 2.4, pal["pants"])
	pants.roughness = 0.95
	var skin := Mats.surface("stucco_ochre.png", 3.0, pal["skin"])
	skin.roughness = 0.85
	var vest := Mats.surface("metal.png", 2.0, pal["vest"])
	vest.metallic = 0.2
	vest.roughness = 0.7
	var helmet := Mats.surface("metal.png", 2.0, pal["hat"])
	helmet.metallic = 0.4
	helmet.roughness = 0.45

	body = Node3D.new()
	add_child(body)

	torso = Node3D.new()
	torso.position.y = 0.92
	body.add_child(torso)

	var chest_mesh := Build.box(torso, Vector3(0.46, 0.58, 0.28), Vector3(0, 0.28, 0), shirt)
	chest_mesh.name = "Chest"
	var vest_mesh := Build.box(torso, Vector3(0.5, 0.42, 0.33), Vector3(0, 0.34, 0), vest)
	vest_mesh.name = "Vest"

	head = Node3D.new()
	head.position.y = 0.72
	torso.add_child(head)
	Build.box(head, Vector3(0.25, 0.27, 0.25), Vector3(0, 0.1, 0), skin)
	if kind == "swat" or kind == "pilot":
		Build.sphere(head, 0.17, Vector3(0, 0.14, 0), helmet, 14)
		Build.box(head, Vector3(0.21, 0.07, 0.05), Vector3(0, 0.11, 0.13),
			Mats.surface("metal.png", 2.0, Color(0.06, 0.1, 0.12)))
	elif kind == "cartel":
		Build.sphere(head, 0.15, Vector3(0, 0.13, 0), helmet, 12)
		Build.box(head, Vector3(0.2, 0.045, 0.03), Vector3(0, 0.12, 0.125),
			Mats.surface("metal.png", 2.0, Color(0.03, 0.03, 0.04)))
	elif kind == "police":
		var helmet_dome := Build.cyl(head, 0.15, 0.155, 0.09, Vector3(0, 0.23, 0), helmet, 12)
		helmet_dome.name = "HelmetDome"
		Build.box(head, Vector3(0.23, 0.022, 0.1), Vector3(0, 0.19, 0.1), helmet)
	else:
		Build.sphere(head, 0.145, Vector3(0, 0.15, 0), Mats.surface("wood.png", 2.0, Color(0.1, 0.09, 0.08)), 12)

	arm_l = _make_arm(-1.0, shirt, skin, vest)
	arm_r = _make_arm(1.0, shirt, skin, vest)
	leg_l = _make_leg(-1.0, pants)
	leg_r = _make_leg(1.0, pants)

	if with_weapon:
		_build_weapon()

	anim = {
		"moving": false,
		"speed": 0.0,
		"aim": false,
		"aim_pitch": 0.0,
		"sitting": false,
		"crouch": 0.0,
		"crouch_target": 0.0,
		"dead": false,
		"dead_t": 0.0,
		"wave_t": 0.0,
		"hurt_t": 0.0,
		"look_yaw": 0.0,
		"phase": _rand.randf() * TAU,
	}


func _make_arm(side: float, shirt: Material, skin: Material, vest: Material) -> Node3D:
	var shoulder := Node3D.new()
	shoulder.position = Vector3(side * 0.3, 0.52, 0)
	torso.add_child(shoulder)
	Build.box(shoulder, Vector3(0.13, 0.34, 0.14), Vector3(0, -0.16, 0), shirt)
	var elbow := Node3D.new()
	elbow.position = Vector3(0, -0.32, 0)
	shoulder.add_child(elbow)
	Build.box(elbow, Vector3(0.115, 0.3, 0.12), Vector3(0, -0.15, 0), vest if kind == "swat" else shirt)
	Build.box(elbow, Vector3(0.1, 0.1, 0.1), Vector3(0, -0.32, 0), skin)
	if side < 0.0:
		elbow_l = elbow
	else:
		elbow_r = elbow
	return shoulder


func _make_leg(side: float, pants: Material) -> Node3D:
	var hip := Node3D.new()
	hip.position = Vector3(side * 0.13, 0.86, 0)
	body.add_child(hip)
	Build.box(hip, Vector3(0.17, 0.42, 0.19), Vector3(0, -0.21, 0), pants)
	var knee := Node3D.new()
	knee.position = Vector3(0, -0.42, 0)
	hip.add_child(knee)
	Build.box(knee, Vector3(0.16, 0.4, 0.17), Vector3(0, -0.2, 0), pants)
	Build.box(knee, Vector3(0.17, 0.08, 0.26), Vector3(0, -0.41, 0.03),
		Mats.surface("metal.png", 2.0, Color(0.06, 0.06, 0.07)))
	if side < 0.0:
		knee_l = knee
	else:
		knee_r = knee
	return hip


func _build_weapon() -> void:
	weapon = Node3D.new()
	weapon.name = "Weapon"
	var steel := Mats.surface("metal.png", 2.0, Color(0.13, 0.14, 0.16))
	steel.metallic = 0.8
	steel.roughness = 0.4
	Build.box(weapon, Vector3(0.06, 0.09, 0.36), Vector3(0, 0, 0.1), steel)
	Build.box(weapon, Vector3(0.05, 0.12, 0.07), Vector3(0, -0.1, 0.12), steel)
	var barrel := Build.cyl(weapon, 0.014, 0.016, 0.34, Vector3(0, 0.01, 0.42), steel, 8)
	barrel.rotation.x = PI * 0.5
	# parented to the right forearm so the aim pose swings the rifle with the hand
	weapon.position = Vector3(0, -0.3, 0.16)
	weapon.rotation = Vector3(0.05, 0.0, 0)
	elbow_r.add_child(weapon)

	# muzzle marker for AI fire flashes
	var m := Marker3D.new()
	m.name = "Muzzle"
	m.position = Vector3(0, 0.01, 0.6)
	weapon.add_child(m)


func chest_pos() -> Vector3:
	return global_position + Vector3(0, 1.3, 0)


func head_pos() -> Vector3:
	return global_position + Vector3(0, 1.78, 0)


func muzzle_pos() -> Vector3:
	var marker := find_child("Muzzle", true, false)
	if marker is Node3D:
		return (marker as Node3D).global_position
	return chest_pos()


# --------------------------------------------------------------------------- animation
func set_moving(speed: float) -> void:
	anim["moving"] = speed > 0.05
	anim["speed"] = speed


func set_aim(on: bool, pitch: float = 0.0) -> void:
	anim["aim"] = on
	anim["aim_pitch"] = pitch


func set_crouch(on: bool) -> void:
	anim["crouch_target"] = 1.0 if on else 0.0


func kill() -> void:
	anim["dead"] = true
	anim["dead_t"] = 0.0


func hurt() -> void:
	anim["hurt_t"] = 0.25


func update_anim(dt: float) -> void:
	if anim.is_empty():
		return
	var crouch: float = anim["crouch"]
	crouch = move_toward(crouch, anim["crouch_target"], dt * 4.0)
	anim["crouch"] = crouch

	if anim["dead"]:
		anim["dead_t"] += dt
		var k: float = minf(1.0, anim["dead_t"] * 1.6)
		body.rotation.x = -PI * 0.5 * ease(k, 0.5)
		body.position.y = -0.35 * ease(k, 0.5)
		return

	body.position.y = -0.36 * crouch

	if anim["sitting"]:
		torso.position.y = 0.92 - 0.42
		torso.rotation.x = 0.04
		leg_l.rotation.x = -1.5
		leg_r.rotation.x = -1.5
		knee_l.rotation.x = 1.45
		knee_r.rotation.x = 1.45
		leg_l.rotation.z = 0.06
		leg_r.rotation.z = -0.06
		if anim["aim"]:
			arm_r.rotation = Vector3(-1.15 + anim["aim_pitch"], 0.18, 0)
			elbow_r.rotation.x = -0.6
			arm_l.rotation = Vector3(-1.05 + anim["aim_pitch"], -0.5, 0)
			elbow_l.rotation.x = -0.8
		else:
			arm_l.rotation = Vector3(-0.55, 0, 0.2)
			elbow_l.rotation.x = -0.9
			arm_r.rotation = Vector3(-0.55, 0, -0.2)
			elbow_r.rotation.x = -0.9
		head.rotation.y = lerpf(head.rotation.y, anim["look_yaw"], 1.0 - exp(-4.0 * dt))
		return

	var speed: float = anim["speed"] if anim["moving"] else 0.0
	if speed > 0.05:
		_walk_phase += dt * (4.0 + speed * 1.2)
		var amp: float = clampf(speed * 0.16, 0.12, 0.62)
		leg_l.rotation.x = sin(_walk_phase) * amp
		leg_r.rotation.x = -sin(_walk_phase) * amp
		knee_l.rotation.x = maxf(0.0, -sin(_walk_phase) * amp * 1.3)
		knee_r.rotation.x = maxf(0.0, sin(_walk_phase) * amp * 1.3)
		arm_l.rotation.x = -sin(_walk_phase) * amp * 0.8
		arm_r.rotation.x = sin(_walk_phase) * amp * 0.8
		torso.position.y = 0.92 + absf(sin(_walk_phase)) * 0.03
	else:
		_walk_phase = 0.0
		var t: float = Time.get_ticks_msec() * 0.001 + anim["phase"]
		leg_l.rotation.x = lerpf(leg_l.rotation.x, 0.0, 1.0 - exp(-8.0 * dt))
		leg_r.rotation.x = lerpf(leg_r.rotation.x, 0.0, 1.0 - exp(-8.0 * dt))
		knee_l.rotation.x = lerpf(knee_l.rotation.x, 0.0, 1.0 - exp(-8.0 * dt))
		knee_r.rotation.x = lerpf(knee_r.rotation.x, 0.0, 1.0 - exp(-8.0 * dt))
		if not anim["aim"]:
			arm_l.rotation.x = lerpf(arm_l.rotation.x, sin(t * 1.2) * 0.05, 1.0 - exp(-6.0 * dt))
			arm_r.rotation.x = lerpf(arm_r.rotation.x, sin(t * 1.2 + 1.4) * 0.05, 1.0 - exp(-6.0 * dt))
		torso.position.y = 0.92 + sin(t * 1.5) * 0.008

	if anim["aim"]:
		arm_r.rotation = Vector3(-1.35 + anim["aim_pitch"], 0.12, 0)
		elbow_r.rotation.x = -0.45
		arm_l.rotation = Vector3(-1.28 + anim["aim_pitch"], -0.36, 0)
		elbow_l.rotation.x = -0.6
		if weapon != null:
			weapon.visible = true
	elif weapon != null:
		weapon.visible = true
		arm_r.rotation.x = -0.55
		elbow_r.rotation.x = -0.75

	head.rotation.y = lerpf(head.rotation.y, anim["look_yaw"], 1.0 - exp(-4.0 * dt))

	if anim["hurt_t"] > 0.0:
		anim["hurt_t"] -= dt
		torso.rotation.z = sin(anim["hurt_t"] * 40.0) * 0.12
	else:
		torso.rotation.z = lerpf(torso.rotation.z, 0.0, 1.0 - exp(-10.0 * dt))

	if anim["wave_t"] > 0.0:
		anim["wave_t"] -= dt
		arm_r.rotation = Vector3(-2.6, 0, sin(Time.get_ticks_msec() * 0.012) * 0.4)
		elbow_r.rotation.x = -0.3
