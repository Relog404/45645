class_name Fx
extends Node3D
## Pooled visual effects: tracers, impact sparks, blood, muzzle smoke, explosions,
## debris and a short-lived light for flashes.

const TRACER_POOL := 24
const SPRITE_POOL := 48

var _tracers: Array[MeshInstance3D] = []
var _tracer_t: Array[float] = []
var _sprites: Array[Sprite3D] = []
var _sprite_t: Array[float] = []
var _sprite_vel: Array[Vector3] = []
var _sprite_fade: Array[float] = []
var _index: int = 0
var _sprite_index: int = 0
var _mats: Dictionary = {}


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_PAUSABLE
	var tracer_mat := std_material(Color(1.0, 0.82, 0.55), true)
	_mats["tracer"] = tracer_mat
	_mats["blood"] = std_material(Color(0.5, 0.05, 0.04), true)
	_mats["spark"] = Mats.glow_sprite("spark.png", Color(1.0, 0.78, 0.42))
	_mats["flash"] = Mats.glow_sprite("flash.png", Color(1.0, 0.85, 0.6))
	_mats["smoke"] = Mats.glow_sprite("smoke.png", Color(0.6, 0.6, 0.62))

	for i in TRACER_POOL:
		var m := MeshInstance3D.new()
		var bm := BoxMesh.new()
		bm.size = Vector3(0.02, 0.02, 1.0)
		m.mesh = bm
		m.material_override = tracer_mat
		m.visible = false
		m.top_level = true
		add_child(m)
		_tracers.append(m)
		_tracer_t.append(0.0)

	for i in SPRITE_POOL:
		var s := Sprite3D.new()
		s.texture = Mats.tex("spark.png")
		s.pixel_size = 0.0011
		s.shaded = false
		s.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		s.visible = false
		s.no_depth_test = false
		add_child(s)
		_sprites.append(s)
		_sprite_t.append(0.0)
		_sprite_vel.append(Vector3.ZERO)
		_sprite_fade.append(1.0)


func std_material(color: Color, additive: bool) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	if additive:
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	m.no_depth_test = false
	return m


func tracer(from: Vector3, to: Vector3, color: Color = Color(1.0, 0.82, 0.55)) -> void:
	var dist := from.distance_to(to)
	if dist < 0.15:
		return
	var slot := _index
	_index = (_index + 1) % _tracers.size()
	var m := _tracers[slot]
	m.visible = true
	m.global_position = from.lerp(to, 0.5)
	var dir := (to - from).normalized()
	var up: Vector3 = Vector3.UP if absf(dir.dot(Vector3.UP)) < 0.95 else Vector3.RIGHT
	m.look_at(m.global_position + dir, up)
	m.scale = Vector3(1, 1, dist)
	(m.material_override as StandardMaterial3D).albedo_color = color
	_tracer_t[slot] = 0.06


func impact(point: Vector3, normal: Vector3, kind: String = "spark") -> void:
	var mat_key := "spark"
	var count := 5
	if kind == "blood":
		mat_key = "blood"
		count = 4
	elif kind == "smoke":
		mat_key = "smoke"
		count = 1
	for i in count:
		var slot := _sprite_index
		_sprite_index = (_sprite_index + 1) % _sprites.size()
		var s := _sprites[slot]
		s.texture = Mats.tex("spark.png" if mat_key != "smoke" else "smoke.png")
		s.material_override = _mats[mat_key]
		s.visible = true
		s.global_position = point + normal * 0.05
		s.scale = Vector3.ONE * randf_range(0.6, 1.4)
		s.modulate = Color.WHITE
		_sprite_t[slot] = 0.001
		_sprite_vel[slot] = (normal * randf_range(1.5, 4.0) + Vector3(
			randf_range(-1.2, 1.2), randf_range(0.2, 2.4), randf_range(-1.2, 1.2))).normalized() * randf_range(1.5, 4.5)
		_sprite_fade[slot] = randf_range(0.22, 0.5)
	Audio.play("impact", -14.0, randf_range(0.9, 1.15))


func blood(point: Vector3, dir: Vector3) -> void:
	impact(point, dir, "blood")


func explosion(pos: Vector3, scale: float = 1.0) -> void:
	# flash sprite
	var s := Sprite3D.new()
	s.texture = Mats.tex("flash.png")
	s.pixel_size = 0.02 * scale
	s.shaded = false
	s.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	s.global_position = pos
	add_child(s)
	var tw := s.create_tween()
	tw.tween_property(s, "scale", Vector3.ONE * 4.0 * scale, 0.35).set_ease(Tween.EASE_OUT)
	tw.parallel().tween_property(s, "modulate:a", 0.0, 0.6)
	tw.tween_callback(s.queue_free)

	# fire light
	var light := OmniLight3D.new()
	light.light_color = Color(1.0, 0.6, 0.25)
	light.light_energy = 8.0 * scale
	light.omni_range = 14.0 * scale
	light.global_position = pos
	add_child(light)
	var lt := light.create_tween()
	lt.tween_property(light, "light_energy", 0.0, 0.55)
	lt.tween_callback(light.queue_free)

	# smoke puffs
	for i in 6:
		var puff := Sprite3D.new()
		puff.texture = Mats.tex("smoke.png")
		puff.pixel_size = 0.02 * scale
		puff.shaded = false
		puff.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		puff.global_position = pos + Vector3(randf_range(-1, 1), randf_range(0, 1.2), randf_range(-1, 1)) * scale
		puff.modulate = Color(0.5, 0.5, 0.52, 0.85)
		add_child(puff)
		var pt := puff.create_tween()
		pt.tween_property(puff, "scale", Vector3.ONE * 6.0, 1.4)
		pt.parallel().tween_property(puff, "global_position:y", puff.global_position.y + 2.5, 1.4)
		pt.parallel().tween_property(puff, "modulate:a", 0.0, 1.4)
		pt.tween_callback(puff.queue_free)
	Audio.play("explosion", 0.0, randf_range(0.92, 1.05))


func debris(pos: Vector3, count: int = 8, color: Color = Color(0.35, 0.33, 0.3)) -> void:
	var mat := Mats.surface("brick.png", 1.0, color)
	for i in count:
		var m := MeshInstance3D.new()
		var bm := BoxMesh.new()
		var s := randf_range(0.08, 0.22)
		bm.size = Vector3(s, s * 0.6, s * 1.2)
		m.mesh = bm
		m.material_override = mat
		m.global_position = pos + Vector3(randf_range(-0.4, 0.4), randf_range(0.1, 0.6), randf_range(-0.4, 0.4))
		add_child(m)
		var vel := Vector3(randf_range(-3, 3), randf_range(3, 7), randf_range(-3, 3))
		var t := 0.0
		var dur := randf_range(0.9, 1.6)
		var start := m.global_position
		var spin := Vector3(randf_range(-8, 8), randf_range(-8, 8), randf_range(-8, 8))
		var tw := m.create_tween()
		tw.tween_method(func(k: float) -> void:
			if not is_instance_valid(m):
				return
			m.global_position = start + vel * k * dur + Vector3.DOWN * 9.0 * k * k * dur
			m.rotation += spin * 0.016
		, 0.0, 1.0, dur)
		tw.tween_callback(m.queue_free)


func _process(dt: float) -> void:
	for i in _tracers.size():
		if _tracer_t[i] > 0.0:
			_tracer_t[i] -= dt
			if _tracer_t[i] <= 0.0:
				_tracers[i].visible = false
	for i in _sprites.size():
		if _sprite_t[i] >= 0.0 and _sprites[i].visible:
			_sprite_t[i] += dt
			var life: float = 0.35 + _sprite_fade[i]
			if _sprite_t[i] > life:
				_sprites[i].visible = false
				continue
			_sprite_vel[i] += Vector3(0, -9.0, 0) * dt
			_sprites[i].global_position += _sprite_vel[i] * dt
			var a: float = 1.0 - _sprite_t[i] / life
			_sprites[i].modulate.a = a
