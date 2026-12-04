extends Character
class_name Enemy
## Cartel gunman. Holds cover, aims at the player, fires bursts with spread, can die.

signal killed(enemy)
signal shot_at(from: Vector3, dir: Vector3, damage: float)

var hp: float = 100.0
var alive: bool = true
var accuracy: float = 1.0
var damage_min: float = 5.0
var damage_max: float = 9.0
var fire_interval_min: float = 2.4
var fire_interval_max: float = 4.6

var target: Node3D = null
var hold_position: Vector3
var _fire_cd: float = 0.0
var _burst_left: int = 0
var _burst_t: float = 0.0
var _stagger: float = 0.0
var _rand := RandomNumberGenerator.new()
var _flash: Sprite3D
var _flash_left: float = 0.0
var _death_counted: bool = false
var _cover_time: float = 0.0


func spawn_body() -> void:
	setup("cartel", true)
	hp = 100.0
	alive = true
	_rand.randomize()
	hold_position = global_position
	_make_hitboxes()
	_make_muzzle_flash()
	_fire_cd = _rand.randf_range(0.9, 2.4)


func _make_hitboxes() -> void:
	# Body + head areas so raycasts can tell a centre-mass hit from a headshot.
	var body_area := Area3D.new()
	body_area.name = "BodyArea"
	body_area.collision_layer = 4
	body_area.collision_mask = 0
	body_area.set_meta("enemy", self)
	body_area.set_meta("head", false)
	var cs := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(0.66, 1.2, 0.46)
	cs.shape = box
	cs.position.y = 1.05
	body_area.add_child(cs)
	add_child(body_area)

	var head_area := Area3D.new()
	head_area.name = "HeadArea"
	head_area.collision_layer = 4
	head_area.collision_mask = 0
	head_area.set_meta("enemy", self)
	head_area.set_meta("head", true)
	var hcs := CollisionShape3D.new()
	var sphere := SphereShape3D.new()
	sphere.radius = 0.26
	hcs.shape = sphere
	hcs.position.y = 1.8
	head_area.add_child(hcs)
	add_child(head_area)


func _make_muzzle_flash() -> void:
	_flash = Sprite3D.new()
	_flash.texture = Mats.tex("flash.png")
	_flash.pixel_size = 0.0022
	_flash.shaded = false
	_flash.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	_flash.modulate = Color(1.0, 0.8, 0.5)
	_flash.visible = false
	var marker := find_child("Muzzle", true, false)
	if marker is Node3D:
		(marker as Node3D).add_child(_flash)
	else:
		add_child(_flash)
		_flash.position.y = 1.3


func hit(damage: float, headshot: bool) -> bool:
	if not alive:
		return false
	hp -= damage * (2.6 if headshot else 1.0)
	_stagger = 0.25
	hurt()
	if hp <= 0.0:
		die()
		return true
	return false


func die() -> void:
	if not alive:
		return
	alive = false
	kill()
	if _flash != null:
		_flash.visible = false
	if not _death_counted:
		_death_counted = true
		killed.emit(self)


func update_enemy(dt: float, player: Player, combat: bool) -> void:
	update_anim(dt)
	if not alive:
		return
	if _flash_left > 0.0:
		_flash_left -= dt
		if _flash_left <= 0.0 and _flash != null:
			_flash.visible = false
	if _stagger > 0.0:
		_stagger -= dt
		return

	var pp := player.global_position
	var to := pp - global_position
	var dist := Vector2(to.x, to.z).length()

	# walk to the assigned cover slot after dismounting
	var cover_d := Vector2(hold_position.x - global_position.x, hold_position.z - global_position.z).length()
	if cover_d > 1.6 and _cover_time < 6.0:
		_cover_time += dt
		var dir_c := Vector3(hold_position.x - global_position.x, 0.0, hold_position.z - global_position.z).normalized()
		global_position += dir_c * 3.0 * dt
		rotation.y = lerp_angle(rotation.y, atan2(-dir_c.x, -dir_c.z), 1.0 - exp(-8.0 * dt))
		set_moving(3.0)
		set_aim(true, 0.0)
		if _flash_left <= 0.0 and _flash != null:
			_flash.visible = false
		return

	# face the player
	if combat:
		var want_yaw: float = atan2(-to.x, -to.z)
		rotation.y = lerp_angle(rotation.y, want_yaw, 1.0 - exp(-7.0 * dt))
		set_aim(true, clampf(-atan2(pp.y + 1.2 - (global_position.y + 1.32), maxf(0.5, dist)) * 0.7, -0.5, 0.35))

	if not combat or player.dead:
		set_aim(false)
		return

	# drift toward a comfortable firing distance, then hold
	if dist > 34.0:
		var step := Vector3(to.x, 0, to.z).normalized() * 2.6 * dt
		global_position += step
		set_moving(2.6)
	elif dist < 12.0:
		var step := -Vector3(to.x, 0, to.z).normalized() * 2.0 * dt
		global_position += step
		set_moving(2.0)
	else:
		set_moving(0.0)

	if _burst_left > 0:
		_burst_t -= dt
		if _burst_t <= 0.0:
			_fire_shot(player, dist)
			_burst_left -= 1
			_burst_t = 0.11
		return

	_fire_cd -= dt
	if _fire_cd <= 0.0:
		_fire_cd = _rand.randf_range(fire_interval_min, fire_interval_max) / maxf(0.4, accuracy)
		_burst_left = _rand.randi_range(2, 4)
		_burst_t = 0.0


func _fire_shot(player: Player, dist: float) -> void:
	var from := muzzle_pos()
	var chest := player.global_position + Vector3(0, 1.25, 0)
	var dir := (chest - from).normalized()
	var miss: float = clampf(0.05 + dist * 0.0032, 0.05, 0.26) / maxf(0.4, accuracy)
	dir += Vector3(_rand.randf_range(-miss, miss), _rand.randf_range(-miss, miss), _rand.randf_range(-miss, miss))
	dir = dir.normalized()
	if _flash != null:
		_flash.visible = true
		_flash.rotation.z = _rand.randf() * TAU
		_flash_left = 0.05
	Audio.gunshot("enemy_shot", dist)
	# Hit test against the player's capsule cone: closer shots are far more likely to land.
	var to_player := (player.camera.global_position - from)
	var cone: float = atan(0.42 / maxf(1.0, to_player.length())) + 0.015
	var landed: bool = dir.angle_to(to_player.normalized()) < cone
	if landed:
		player.take_damage(_rand.randf_range(damage_min, damage_max), from)
	shot_at.emit(from, dir, 0.0)


func set_hold_pos(pos: Vector3) -> void:
	hold_position = pos
