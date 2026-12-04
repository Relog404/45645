class_name Player
extends CharacterBody3D
## First-person operator: movement, head-follow aiming, shooting, damage and death.

signal shot(origin: Vector3, dir: Vector3, hit_point: Vector3, hit_enemy: Object, headshot: bool)
signal damaged(amount: float, from: Vector3)
signal died
signal hp_changed(hp: float)

const WALK := 4.6
const SPRINT := 7.4
const CROUCH_SPEED := 2.3
const ACCEL := 14.0
const GRAVITY := 24.0
const EYE_STAND := 1.62
const EYE_CROUCH := 1.07

var camera: Camera3D
var rig: WeaponRig
var look := Look.new()

var hp: float = 100.0
var max_hp: float = 100.0
var dead: bool = false
var lock_move: bool = false
var dialogue_mode: bool = false
var crouching: bool = false
var sprinting: bool = false
var eye_height: float = EYE_STAND

var fire_cooldown: float = 0.0
var shots_fired: int = 0

var death_cam: bool = false
var _regen_delay: float = 0.0
var _in_combat: float = 0.0
var _rand := RandomNumberGenerator.new()


func _ready() -> void:
	collision_layer = 2
	collision_mask = 1
	var shape := CollisionShape3D.new()
	var capsule := CapsuleShape3D.new()
	capsule.radius = 0.34
	capsule.height = 1.72
	shape.shape = capsule
	shape.position.y = 0.86
	add_child(shape)

	camera = Camera3D.new()
	camera.fov = 74.0
	camera.near = 0.03
	camera.far = 900.0
	camera.position.y = EYE_STAND
	camera.current = true
	add_child(camera)

	rig = WeaponRig.new()
	rig.camera = camera
	add_child(rig)
	_rand.randomize()


# --------------------------------------------------------------------------- input
func handle_mouse(rel: Vector2) -> void:
	if dead:
		return
	look.add_mouse(rel, Game.mouse_sensitivity, rig.ads_weight, Game.invert_y)


func try_fire() -> void:
	if dead or dialogue_mode:
		return
	if fire_cooldown > 0.0 or not rig.can_fire():
		if rig.in_mag <= 0:
			try_reload()
		return
	if rig.fire():
		fire_cooldown = 0.093
		look.add_recoil(0.8)
		shots_fired += 1
		Game.shots += 1
		Audio.play("ak", -3.0)
		_resolve_shot()


func try_reload() -> void:
	if dead:
		return
	if rig.start_reload():
		Audio.play("ui", -16.0, 0.7)


func _resolve_shot() -> void:
	var origin := camera.global_position
	var b := camera.global_transform.basis
	var dir := -b.z
	var spread: float = lerpf(0.013, 0.0025, rig.ads_weight)
	if sprinting:
		spread *= 2.2
	dir = (dir + b.x * _rand.randf_range(-spread, spread) + b.y * _rand.randf_range(-spread, spread)).normalized()

	var space := get_world_3d().direct_space_state
	var params := PhysicsRayQueryParameters3D.create(origin, origin + dir * 180.0, 1 | 4)
	params.collide_with_areas = true
	var hit := space.intersect_ray(params)
	var end_point: Vector3 = origin + dir * 160.0
	var enemy: Object = null
	var headshot := false
	if not hit.is_empty():
		end_point = hit["position"]
		var collider = hit["collider"]
		if collider != null and collider.has_meta("enemy"):
			enemy = collider.get_meta("enemy")
			headshot = bool(collider.get_meta("head", false))
	shot.emit(origin, dir, end_point, enemy, headshot)


# --------------------------------------------------------------------------- damage
func take_damage(amount: float, from: Vector3) -> void:
	if dead:
		return
	hp = maxf(0.0, hp - amount)
	_regen_delay = 3.2
	_in_combat = 5.0
	look.add_shake(0.5)
	hp_changed.emit(hp)
	damaged.emit(amount, from)
	if hp <= 0.0:
		die()


func heal(amount: float) -> void:
	if dead:
		return
	hp = minf(max_hp, hp + amount)
	hp_changed.emit(hp)


func die() -> void:
	if dead:
		return
	dead = true
	look.add_shake(1.6)
	died.emit()


func respawn_at(pos: Vector3, yaw: float = 0.0) -> void:
	global_position = pos
	velocity = Vector3.ZERO
	hp = max_hp
	dead = false
	rig.refill()
	look.reset(yaw)
	hp_changed.emit(hp)


# --------------------------------------------------------------------------- frame
func update(dt: float) -> void:
	if dead:
		if death_cam:
			camera.position.y = lerpf(camera.position.y, 0.55, 1.0 - exp(-3.0 * dt))
			camera.rotation.z = lerpf(camera.rotation.z, 0.55, 1.0 - exp(-2.0 * dt))
		apply_camera()
		return

	camera.position.y = lerpf(camera.position.y, eye_height, 1.0 - exp(-10.0 * dt))

	var move := Vector2.ZERO
	var input_ok: bool = not dialogue_mode and not lock_move
	if input_ok:
		move.x = Input.get_action_strength("move_right") - Input.get_action_strength("move_left")
		move.y = Input.get_action_strength("move_back") - Input.get_action_strength("move_forward")
		move = move.limit_length(1.0)

	crouching = input_ok and (Input.is_physical_key_pressed(KEY_CTRL) or Input.is_physical_key_pressed(KEY_C))
	eye_height = EYE_CROUCH if crouching else EYE_STAND

	sprinting = input_ok and move.y < -0.35 and Input.is_action_pressed("sprint") and not crouching
	rig.ads_target = 1.0 if (input_ok and Input.is_action_pressed("aim") and not sprinting) else 0.0

	var speed: float = SPRINT if sprinting else (CROUCH_SPEED if crouching else WALK)
	speed *= lerpf(1.0, 0.55, rig.ads_weight)

	var wish := Vector3.ZERO
	if move.length_squared() > 0.001:
		var b := Basis.from_euler(Vector3(0, look.yaw, 0))
		wish = (b.x * move.x + b.z * move.y).normalized() * speed

	var horiz := Vector3(velocity.x, 0.0, velocity.z)
	horiz = horiz.move_toward(wish, ACCEL * dt * (speed + 2.0))
	velocity.x = horiz.x
	velocity.z = horiz.z
	if not is_on_floor():
		velocity.y -= GRAVITY * dt
	else:
		velocity.y = minf(velocity.y, 0.0)
	move_and_slide()

	look.update(dt, rig.ads_weight)

	fire_cooldown = maxf(0.0, fire_cooldown - dt)
	if input_ok and Input.is_action_pressed("fire"):
		try_fire()
	if input_ok and Input.is_action_just_pressed("reload"):
		try_reload()

	var move_speed := Vector2(velocity.x, velocity.z).length()
	rig.update(dt, look, move_speed, is_on_floor(), sprinting, dialogue_mode or lock_move)

	_in_combat = maxf(0.0, _in_combat - dt)
	_regen_delay = maxf(0.0, _regen_delay - dt)
	if _in_combat <= 0.0 and _regen_delay <= 0.0 and hp < max_hp:
		hp = minf(max_hp, hp + 9.0 * dt)
		hp_changed.emit(hp)

	apply_camera()


func apply_camera() -> void:
	camera.global_transform = Transform3D(look.camera_basis(rig.ads_weight), camera.global_position)
	camera.fov = lerpf(74.0, 54.0, rig.ads_weight)


func teleport(pos: Vector3, yaw: float) -> void:
	global_position = pos
	velocity = Vector3.ZERO
	look.reset(yaw)
	apply_camera()


func ammo_text() -> String:
	return "%d / %d" % [rig.in_mag, rig.reserve]
