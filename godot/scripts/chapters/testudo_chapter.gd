extends Chapter
## CHAPTER 2 — ЧЕРЕПАХА. The plaza: the squad locks a testudo shield wall around the player,
## mortars walk across it, the line inevitably breaks and everybody runs for the evac pad.

const FORMATION_CENTER := Vector3(0.0, 0.0, 2.0)
const EVAC_POS := Vector3(20.0, 0.0, -78.0)
const EVAC_RADIUS := 8.0
const WOUNDED_POS := Vector3(-4.6, 0.0, -30.0)

var player: Player
var squad: Array = []
var enemies: Array[Enemy] = []
var captain: Dictionary = {}
var wounded: Dictionary = {}

var phase: String = "card"
var combat: bool = false
var formation_ready: bool = false
var formation_ready_t: float = 0.0
var joined: bool = false
var barrage_queued: bool = false
var barrage_queue_t: float = 0.0
var shell_count: int = 0
var total_shells: int = 34
var mortar_timer: float = 3.0
var mortars: Array = []
var squad_down: int = 0
var formation_broken: bool = false
var break_delay: float = 0.0
var evac_delay: float = -1.0
var helis: Array = []
var helis_called: bool = false
var player_shield: Node3D
var shield_raise: float = 0.0
var formation_ring: MeshInstance3D
var beacon: Node3D
var evac_marker: Node3D
var escort_t: float = 0.0
var death_timer: float = 0.0
var in_ring: bool = false


func build_world() -> void:
	make_environment(
		Color(0.03, 0.05, 0.09), Color(0.12, 0.11, 0.12), Color(0.03, 0.03, 0.035),
		0.52, Color(0.24, 0.18, 0.14), 0.012,
		Color(0.45, 0.55, 0.8), 0.3, Vector3(-20.0, 120.0, 0.0))
	City.build(world)
	_build_plaza()

	player = Player.new()
	world.add_child(player)
	player.global_position = Vector3(0.0, 0.1, 18.0)
	player.camera.current = true
	camera.current = false
	player.look.reset(0.0)

	mission_title = "ГЛАВА 2 · ЧЕРЕПАХА"
	hud.set_mission("ГЛАВА 2 · ЧЕРЕПАХА")
	hud.set_weapon_info("AK-74M", "АВТО")
	hud.set_hp(100.0, 100.0)
	hud.visible = false

	player.shot.connect(_on_player_shot)
	player.damaged.connect(_on_player_damaged)
	player.died.connect(_on_player_died)
	player.hp_changed.connect(_on_hp_changed)


func _build_plaza() -> void:
	# concrete cover blocks scattered down the plaza
	var cover := Mats.surface("stucco_grey.png", 3.0, Color(0.46, 0.45, 0.43))
	var spots := [
		Vector2(-6, -20), Vector2(6, -22), Vector2(-7, -28), Vector2(7.5, -30),
		Vector2(-5, -36), Vector2(5.5, -38), Vector2(-8, -44), Vector2(8, -46),
		Vector2(-4, -52), Vector2(4, -54), Vector2(-6, -60), Vector2(6, -62),
	]
	for s in spots:
		var b := Build.box(world, Vector3(1.8, 1.05, 0.8), Vector3(s.x, 0.52, s.y), cover, Vector3(0, randf_range(-0.25, 0.25), 0))
		b.name = "Cover"
		Build.collision_box(world, Vector3(1.8, 1.1, 0.8), Vector3(s.x, 0.55, s.y))
	# two burned cars flanking the plaza for silhouette variety
	City.pickup(world, Vector3(-9.5, 0.05, -40.0), Color(0.12, 0.11, 0.1))
	City.pickup(world, Vector3(9.0, 0.05, -55.0), Color(0.14, 0.13, 0.12))

	# SWAT squad waiting for the formation order
	var squad_defs := [
		{"name": "СЕРЖАНТ «ГУС»", "pos": Vector3(1.8, 0, 8.0), "yaw": PI},
		{"name": "БОЕЦ «КОСТЬ»", "pos": Vector3(-1.4, 0, 8.6), "yaw": PI * 1.05},
		{"name": "БОЕЦ «ПИЛА»", "pos": Vector3(3.8, 0, 6.8), "yaw": PI * 0.95},
		{"name": "БОЕЦ «МАЛОЙ»", "pos": Vector3(-3.6, 0, 6.8), "yaw": PI * 1.1},
		{"name": "БОЕЦ «СОКОЛ»", "pos": Vector3(5.6, 0, 9.6), "yaw": PI},
		{"name": "БОЕЦ «ТИХИЙ»", "pos": Vector3(-5.4, 0, 9.6), "yaw": PI},
	]
	for d in squad_defs:
		var c := Character.new()
		world.add_child(c)
		c.setup("swat", true)
		c.global_position = d["pos"]
		c.rotation.y = d["yaw"]
		c.set_aim(false)
		var shield := _make_shield()
		shield.visible = false
		c.add_child(shield)
		squad.append({"node": c, "name": d["name"], "shield": shield, "alive": true,
			"shield_held": false, "slot": "", "form_target": Vector3.INF, "home": d["pos"]})

	var cap := Character.new()
	world.add_child(cap)
	cap.setup("police", true)
	cap.global_position = Vector3(0, 0, 10.5)
	cap.rotation.y = PI
	cap.set_aim(false)
	captain = {"node": cap, "name": "КАПИТАН ОРТИС", "alive": true, "form_target": Vector3.INF}
	squad.append(captain)

	# wounded operator you can optionally pull back to the pad
	var w := Character.new()
	world.add_child(w)
	w.setup("swat", true)
	w.global_position = WOUNDED_POS
	w.rotation = Vector3(0.2, 0.6, PI * 0.5)
	w.anim["dead"] = true
	w.anim["dead_t"] = 1.0
	wounded = {"node": w, "name": "БОЕЦ «МЕДИК»", "saved": false}

	_build_evac_pad()
	beacon = City.beacon(world, Vector3(4.5, 0, -52.0), Color(1.0, 0.35, 0.1))
	beacon.visible = false


func _make_shield() -> Node3D:
	# riot tower shield: dark ballistic plate, rim, stencilled word, vision slit
	var g := Node3D.new()
	var face := Mats.surface("metal.png", 1.6, Color(0.14, 0.16, 0.19))
	face.metallic = 0.45
	face.roughness = 0.55
	var rim := Mats.metal("metal.png", 1.6, Color(0.42, 0.45, 0.48))
	Build.box(g, Vector3(0.74, 1.06, 0.045), Vector3.ZERO, face)
	Build.box(g, Vector3(0.8, 1.12, 0.018), Vector3(0, 0, -0.03), rim)
	Build.box(g, Vector3(0.4, 0.05, 0.06), Vector3(0, 0.27, 0.005), Mats.surface("metal.png", 1.0, Color(0.03, 0.04, 0.05)))
	# stencilled TEXTUDO plate (the generated texture)
	var decal := Sprite3D.new()
	decal.texture = Mats.tex("shield.png")
	decal.pixel_size = 0.0011
	decal.shaded = false
	decal.position = Vector3(0, -0.12, 0.028)
	decal.modulate = Color(0.95, 0.9, 0.82, 0.9)
	g.add_child(decal)
	for x in [-0.16, 0.16]:
		var stud := Build.cyl(g, 0.022, 0.022, 0.03, Vector3(x, -0.44, 0.02), Mats.emissive(Color(1.0, 0.66, 0.28), 1.2), 6)
		stud.rotation.x = PI * 0.5
	g.name = "Shield"
	return g


func _build_evac_pad() -> void:
	var pad := Build.cyl(world, 9.0, 9.0, 0.08, Vector3(EVAC_POS.x, 0.02, EVAC_POS.z),
		Mats.surface("asphalt.png", 4.0, Color(0.22, 0.22, 0.2)), 32)
	pad.name = "EvacPad"
	var paint := Mats.unshaded_album("tiles.png", Color(0.82, 0.79, 0.68), 1.0)
	Build.box(world, Vector3(1.4, 0.02, 5.0), Vector3(EVAC_POS.x - 1.2, 0.07, EVAC_POS.z), paint)
	Build.box(world, Vector3(1.4, 0.02, 5.0), Vector3(EVAC_POS.x + 1.2, 0.07, EVAC_POS.z), paint)
	Build.box(world, Vector3(2.4, 0.02, 1.3), Vector3(EVAC_POS.x, 0.07, EVAC_POS.z), paint)


# --------------------------------------------------------------------------- flow
func start_chapter_flow() -> void:
	Audio.music("tension", 2.0)
	Audio.ambience("wind", -26.0, 2.0)
	hud.visible = false
	Game.capture_mouse(false)
	fade_in_from_black(0.2, 1.2)
	await show_mission_card("ГЛАВА 2", "ЧЕРЕПАХА", "Площадь · 01:12", 3.0)
	_begin_formation()


func _begin_formation() -> void:
	phase = "formation"
	player.lock_move = true
	Cards.letterbox(self, true)
	hud.set_objective("Построить «черепаху» — щиты вперёд, по бокам и над головой")
	radio("Ортис, на площади разворачиваем «черепаху». Картель пошёл на прорыв. Они бьют минами.", "РАЦИЯ · ШТАБ", 3.6)
	await get_tree().create_timer(4.0).timeout
	radio("Слышали? Щиты вперёд. Боковые и верхние — в строй. Держим!", "РАЦИЯ · КАПИТАН ОРТИС", 3.2)
	await get_tree().create_timer(3.4).timeout
	Cards.letterbox(self, false)
	_start_formation()


func _start_formation() -> void:
	phase = "forming"
	player.lock_move = false
	hud.visible = true
	Game.capture_mouse(true)
	hud.set_objective("Встать в строй «черепахи» — занять место в центре")
	hud.hint("Подойди к построению и нажми F, чтобы поднять щит", 5.0)

	var slots := [
		{"x": 0.0, "z": -1.5, "type": "front"},
		{"x": -1.15, "z": -1.2, "type": "front"},
		{"x": 1.15, "z": -1.2, "type": "front"},
		{"x": -2.3, "z": -0.6, "type": "sideL"},
		{"x": 2.3, "z": -0.6, "type": "sideR"},
		{"x": 0.0, "z": -2.7, "type": "roof"},
	]
	var idx := 0
	for s in squad:
		if s == captain:
			continue
		var slot: Dictionary = slots[idx % slots.size()]
		idx += 1
		s["slot"] = slot["type"]
		s["form_target"] = FORMATION_CENTER + Vector3(slot["x"], 0.0, slot["z"])

	formation_ring = MeshInstance3D.new()
	var torus := TorusMesh.new()
	torus.inner_radius = 2.5
	torus.outer_radius = 2.85
	torus.rings = 32
	torus.ring_segments = 6
	formation_ring.mesh = torus
	var rm := Mats.emissive(Color(1.0, 0.68, 0.3), 1.2)
	rm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	rm.albedo_color = Color(1.0, 0.68, 0.3, 0.5)
	formation_ring.material_override = rm
	formation_ring.position = FORMATION_CENTER + Vector3(0, 0.06, 0)
	world.add_child(formation_ring)


func _try_join(auto: bool = false) -> void:
	if joined:
		return
	joined = true
	Audio.play("ui", -6.0, 0.9)
	hud.complete_objective("В строю")
	hud.hint("Капитан втянул тебя в строй" if auto else "Ты в «черепахе»", 2.4)
	player.lock_move = true
	player.rig.visible = false
	if formation_ring != null:
		(formation_ring.material_override as StandardMaterial3D).albedo_color = Color(0.45, 0.9, 0.5, 0.5)
		(formation_ring.material_override as StandardMaterial3D).emission = Color(0.4, 0.9, 0.5)
	player_shield = _make_player_shield()
	barrage_queue_t = 3.2
	barrage_queued = true


func _make_player_shield() -> Node3D:
	# first-person tower shield: bolted to the weapon rig's hand area, raised on join
	var g := _make_shield()
	g.scale = Vector3(0.001, 0.001, 0.001)
	g.position = Vector3(-0.36, -0.34, -0.62)
	g.rotation = Vector3(0.06, 0.34, 0.2)
	player.camera.add_child(g)
	shield_raise = 0.0
	# the tower shield fills the left of the frame, so hide the rifle if it is ADS'd
	player.rig.ads_target = 0.0
	return g


# --------------------------------------------------------------------------- barrage
func _begin_barrage() -> void:
	if phase == "barrage" or phase == "routed" or phase == "evac" or phase == "ending":
		return
	phase = "barrage"
	combat = true
	player.lock_move = false
	hud.set_objective("Держать строй — миномётный обстрел")
	Audio.music("panic", 1.0)
	Audio.play("whistle", -6.0, 1.0)
	hud.hint("МИНОМЁТНЫЙ ОБСТРЕЛ", 2.4)
	mortar_timer = 2.2
	_spawn_assault()


func _spawn_assault() -> void:
	var spots := [Vector3(-8, 0, -70), Vector3(8, 0, -74), Vector3(-3, 0, -82), Vector3(5, 0, -86), Vector3(0, 0, -92)]
	for p in spots:
		_spawn_enemy(p, Vector3(p.x * 0.4, 0.0, -46.0))


func _spawn_enemy(pos: Vector3, hold: Vector3) -> void:
	var e := Enemy.new()
	world.add_child(e)
	e.global_position = pos
	e.spawn_body()
	e.rotation.y = 0.0
	e.hold_position = hold
	e.accuracy = 0.9
	e.killed.connect(_on_enemy_killed)
	e.shot_at.connect(_on_enemy_shot)
	enemies.append(e)


func _on_enemy_shot(from: Vector3, dir: Vector3, _damage: float) -> void:
	var end := from + dir * 55.0
	if player != null and not player.dead:
		var to_player := player.camera.global_position - from
		var cone: float = atan(0.42 / maxf(1.0, to_player.length())) + 0.015
		if dir.angle_to(to_player.normalized()) < cone:
			end = player.camera.global_position
	fx.tracer(from, end, Color(1.0, 0.58, 0.3))


func _on_enemy_killed(_e: Node) -> void:
	Game.kills += 1
	hud.add_kill("Штурмовик картеля")
	hud.hint("Штурмовик устранён", 1.2)


func _launch_mortar() -> void:
	var target: Vector3
	if randf() < 0.6 and not squad.is_empty():
		var alive := []
		for s in squad:
			if bool(s.get("alive", true)) and s.get("node") != null:
				alive.append(s)
		if not alive.is_empty():
			var pick: Dictionary = alive[randi() % alive.size()]
			var c: Character = pick["node"]
			target = c.global_position + Vector3(randf_range(-1.6, 1.6), 0.0, randf_range(-1.6, 1.6))
		else:
			target = player.global_position + Vector3(randf_range(-6, 6), 0, randf_range(-6, 6))
	else:
		var ang := randf() * TAU
		var r := randf_range(2.5, 11.0)
		target = player.global_position + Vector3(cos(ang) * r, 0.0, sin(ang) * r)
	target.y = 0.05

	var shell := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 0.17
	sm.height = 0.34
	shell.mesh = sm
	shell.material_override = Mats.emissive(Color(1.0, 0.55, 0.2), 3.0)
	var from := Vector3(target.x + randf_range(-16, 16), 95.0, target.z - randf_range(20, 40))
	shell.global_position = from
	world.add_child(shell)

	var trail := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 0.03
	cm.bottom_radius = 0.13
	cm.height = 3.0
	trail.mesh = cm
	var tm := StandardMaterial3D.new()
	tm.albedo_color = Color(1.0, 0.66, 0.4, 0.35)
	tm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	tm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	tm.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	trail.material_override = tm
	trail.position.y = 1.5
	shell.add_child(trail)

	mortars.append({"node": shell, "from": from, "to": target, "t": 0.0, "dur": randf_range(1.5, 2.3)})
	var dist := player.global_position.distance_to(target)
	if dist < 32.0:
		Audio.play("mortar", -6.0, randf_range(0.92, 1.05))
		hud.hint("Мины! В строй!", 1.0)


func _mortar_impact(point: Vector3) -> void:
	fx.explosion(point, 1.3)
	fx.debris(point, 9, Color(0.4, 0.37, 0.33))
	var dist := player.global_position.distance_to(point)
	player.look.add_shake(clampf(1.0 - dist / 26.0, 0.0, 1.0) * 0.9)
	if dist < 5.5 and not player.dead:
		var dmg: float = lerpf(34.0, 6.0, clampf(dist / 5.5, 0.0, 1.0))
		player.take_damage(dmg, point + Vector3(0, 1, 0))
	for s in squad:
		if not bool(s.get("alive", true)):
			continue
		var c: Character = s.get("node")
		if c == null:
			continue
		if c.global_position.distance_to(point) < 2.7:
			_down_squad(s)


func _down_squad(s: Dictionary) -> void:
	if not bool(s.get("alive", true)):
		return
	s["alive"] = false
	squad_down += 1
	s["shield_held"] = false
	var shield: Node3D = s.get("shield")
	if shield != null:
		shield.visible = false
	var c: Character = s.get("node")
	if c != null:
		c.kill()
	hurt_squad_anim(c)
	hud.hint("%s ранен" % str(s.get("name", "Боец")), 1.6)
	if bool(wounded.get("alive", false)) == false and not bool(wounded.get("saved", false)):
		wounded["alive"] = true
		wounded["pos"] = c.global_position if c != null else WOUNDED_POS


func hurt_squad_anim(c: Character) -> void:
	if c != null:
		c.hurt()


# --------------------------------------------------------------------------- break & evac
func _break_formation() -> void:
	phase = "routed"
	formation_broken = true
	player.lock_move = false
	hud.set_objective("Строй рухнул! Прорваться к точке эвакуации")
	Audio.music("panic", 1.0)
	hud.hint("СТРОЙ РАЗБИТ · РАССРЕДОТОЧИТЬСЯ", 3.0)
	for s in squad:
		if not bool(s.get("alive", true)):
			continue
		s["shield_held"] = false
		var shield: Node3D = s.get("shield")
		if shield != null:
			shield.visible = false
		s["form_target"] = Vector3(randf_range(-7.0, 7.0), 0.0, randf_range(-24.0, -12.0))
		s["slot"] = ""
	player.rig.visible = true
	if player_shield != null:
		var tw := create_tween()
		tw.tween_property(player_shield, "scale", Vector3.ONE * 0.001, 0.35)
		tw.tween_callback(func() -> void: player_shield.visible = false)
	beacon.visible = true
	evac_delay = 2.4


func _begin_evac() -> void:
	phase = "evac"
	evac_marker = City.mission_marker(world, EVAC_POS)
	evac_marker.name = "EvacMarker"
	hud.set_objective("Прорваться к точке эвакуации")
	hud.hint("К точке эвакуации на площади", 3.0)
	Audio.music("panic", 1.0)


func _call_helis() -> void:
	helis_called = true
	radio("Держитесь! Два борта идут на ваш сигнал.", "РАЦИЯ · ШТАБ", 2.8)
	hud.hint("Прибыла поддержка — вертолёты на площадке", 3.2)
	for i in 2:
		var h := _make_heli_simple()
		world.add_child(h)
		h.global_position = Vector3(EVAC_POS.x + float(i) * 10.0, 22.0, EVAC_POS.z - 32.0 - float(i) * 12.0)
		helis.append({"node": h, "landed": false, "target": EVAC_POS + Vector3(float(i) * 4.0 - 2.0, 0.0, 2.0), "rotor": h.get_node("Rotor")})
	Audio.play("explosion", -14.0, 0.8)


func _make_heli_simple() -> Node3D:
	var g := Node3D.new()
	var body := Mats.surface("metal.png", 2.0, Color(0.2, 0.24, 0.22))
	body.metallic = 0.4
	body.roughness = 0.5
	Build.box(g, Vector3(2.2, 1.5, 4.4), Vector3(0, 0, 0), body)
	Build.box(g, Vector3(1.9, 1.1, 1.5), Vector3(0, 0.1, -2.6), body)
	Build.box(g, Vector3(1.6, 0.7, 0.1), Vector3(0, 0.18, -3.34), Mats.surface("metal.png", 1.0, Color(0.05, 0.07, 0.09)))
	var boom := Build.cyl(g, 0.16, 0.34, 4.0, Vector3(0, 0.3, 4.0), body, 8)
	boom.rotation.x = PI * 0.5
	Build.box(g, Vector3(0.12, 1.3, 0.6), Vector3(0, 0.9, 5.9), body)
	for sx in [-1.0, 1.0]:
		var skid := Build.cyl(g, 0.06, 0.06, 3.4, Vector3(sx * 1.05, -1.0, 0), Mats.metal("metal.png", 1.0, Color(0.3, 0.32, 0.3)), 6)
		skid.rotation.x = PI * 0.5
	for sx in [-0.55, 0.55]:
		Build.box(g, Vector3(0.08, 1.4, 4.2), Vector3(sx * 1.15, 0.1, -0.1), body)
	var rotor := Node3D.new()
	rotor.name = "Rotor"
	rotor.position = Vector3(0, 1.0, -0.2)
	g.add_child(rotor)
	for i in 2:
		var blade := Build.box(rotor, Vector3(0.26, 0.04, 7.6), Vector3.ZERO, Mats.surface("metal.png", 1.0, Color(0.06, 0.06, 0.07)))
		blade.rotation.y = float(i) * PI * 0.5
	var blur := Sprite3D.new()
	blur.texture = Mats.tex("smoke.png")
	blur.pixel_size = 0.02
	blur.shaded = false
	blur.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	blur.modulate = Color(0.7, 0.78, 0.85, 0.16)
	blur.position = Vector3(0, 1.0, -0.2)
	blur.scale = Vector3(3.4, 3.4, 1.0)
	g.add_child(blur)
	var lamp := Build.light(g, 0, Color(1.0, 0.3, 0.2), 2.0, 6.0)
	lamp.position = Vector3(0, -0.6, 3.0)
	return g


func _reach_evac() -> void:
	if phase == "ending":
		return
	phase = "ending"
	player.lock_move = true
	Cards.letterbox(self, true)
	Audio.music("", 1.0)
	Game.capture_mouse(false)
	hud.hint("ЭВАКУАЦИЯ", 2.0)
	await get_tree().create_timer(1.6).timeout
	await Game.fade_out(1.2)
	Game.start_chapter("heli")


# --------------------------------------------------------------------------- player events
func _on_player_shot(origin: Vector3, dir: Vector3, hit_point: Vector3, hit_enemy: Object, headshot: bool) -> void:
	var start := origin + dir * 0.9
	start.y -= 0.14
	if hit_enemy != null:
		var e := hit_enemy as Enemy
		if e != null:
			Game.hits += 1
			fx.tracer(start, hit_point, Color(1.0, 0.84, 0.55))
			fx.blood(hit_point, -dir)
			var died: bool = e.hit(46.0 if headshot else 24.0, headshot)
			if headshot:
				Game.headshots += 1
			hud.hit_marker(headshot)
			if died and headshot:
				hud.add_kill("Штурмовик · в голову")
			return
	fx.tracer(start, hit_point, Color(1.0, 0.84, 0.55))
	fx.impact(hit_point, -dir.normalized(), "spark")


func _on_player_damaged(amount: float, _from: Vector3) -> void:
	hud.damage_flash(clampf(amount / 22.0, 0.16, 0.6))
	Audio.play("heartbeat", -13.0, 1.0)


func _on_hp_changed(hp: float) -> void:
	hud.set_hp(hp, player.max_hp)


func _on_player_died() -> void:
	if phase == "dead":
		return
	phase = "dead"
	player.death_cam = true
	player.lock_move = true
	Audio.music("", 1.6)
	Cards.letterbox(self, true)
	Game.capture_mouse(false)
	death_timer = 2.4


# --------------------------------------------------------------------------- frame
func tick(dt: float) -> void:
	if player == null:
		return
	player.update(dt)
	hud.set_ammo(player.rig.in_mag, player.rig.reserve, "AK-74M", "АВТО")
	hud.set_stance("ПРИСЕД" if player.crouching else ("БЕГ" if player.sprinting else "СТОЯ"))

	if phase == "dead":
		death_timer -= dt
		if death_timer <= 0.0 and death_timer > -100.0:
			death_timer = -999.0
			_show_tally(false)
		return

	_update_squad(dt)

	# join the formation with F inside the ring
	if phase == "forming":
		var d := player.global_position.distance_to(FORMATION_CENTER)
		if d < 3.4 and not joined:
			if Input.is_action_just_pressed("interact"):
				_try_join(false)
		if formation_ready:
			formation_ready_t += dt
			if not joined and formation_ready_t > 1.2 and formation_ready_t < 1.4:
				hud.hint("Капитан: «В строй! Сюда, за щиты!»", 2.4)
			if not joined and formation_ready_t > 7.5:
				_try_join(true)
		if barrage_queued and joined:
			barrage_queue_t -= dt
			if barrage_queue_t <= 0.0 and not formation_broken:
				_begin_barrage()

	if phase == "barrage":
		_update_barrage(dt)

	# player's shield rises once the captain pulls you in
	if player_shield != null and is_instance_valid(player_shield):
		shield_raise = minf(1.0, shield_raise + dt * 2.4)
		var r := shield_raise
		player_shield.scale = Vector3.ONE * (0.06 + r * 0.94)
		player_shield.position = Vector3(-0.36, -0.34 - (1.0 - r) * 0.5, -0.62)
		player_shield.visible = true
		player_shield.rotation.z = 0.2 + sin(time * 1.4) * 0.01
		player_shield.rotation.x = 0.06 + sin(time * 0.9) * 0.006

	if formation_ring != null and is_instance_valid(formation_ring):
		formation_ring.rotate_y(dt * 0.4)
		if phase == "forming" and not joined:
			var dd := player.global_position.distance_to(FORMATION_CENTER)
			if dd < 3.4 and not in_ring:
				in_ring = true
				hud.hint("F — поднять щит и встать в строй", 2.5)
			elif dd > 5.0:
				in_ring = false

	for e in enemies:
		if e == null or not is_instance_valid(e):
			continue
		e.update_enemy(dt, player, combat and phase != "dead")

	# helis / evac
	if phase == "routed":
		if evac_delay > 0.0:
			evac_delay -= dt
			if evac_delay <= 0.0:
				_begin_evac()
	elif phase == "evac":
		escort_t += dt
		if escort_t > 5.0 and not helis_called:
			_call_helis()
		_update_helis(dt)
		var d := player.global_position.distance_to(EVAC_POS)
		hud.set_objective("Прорваться к точке эвакуации — %d м" % int(maxf(0.0, d)))
		if d < EVAC_RADIUS:
			_reach_evac()
		if beacon != null:
			_pulse(beacon)
		if evac_marker != null:
			_pulse(evac_marker)
		# squad runs with you
		for s in squad:
			if not bool(s.get("alive", true)):
				continue
			var c: Character = s.get("node")
			if c == null:
				continue
			var to := EVAC_POS + Vector3(randf_range(-2.5, 2.5), 0, 2.0) - c.global_position
			to.y = 0
			if to.length() > 1.5:
				c.global_position += to.normalized() * 3.0 * dt
				c.rotation.y = lerp_angle(c.rotation.y, atan2(-to.x, -to.z), 1.0 - exp(-6.0 * dt))
				c.set_moving(3.0)
			else:
				c.set_moving(0.0)

	# optional rescue of the wounded operator
	if not bool(wounded.get("saved", false)) and bool(wounded.get("alive", false)) and phase in ["barrage", "routed", "evac"]:
		var wp: Vector3 = wounded.get("pos", WOUNDED_POS)
		var wn: Character = wounded.get("node")
		if wn != null:
			wp = wn.global_position
		if player.global_position.distance_to(wp) < 2.4:
			hud.hint("E — вытащить бойца", 0.4)
			if Input.is_action_just_pressed("interact"):
				wounded["saved"] = true
				Game.rescued = true
				Audio.play("ui", -6.0, 0.8)
				hud.add_kill("Боец «Медик» спасён")
				hud.hint("Боец спасён. Он идёт с нами.", 3.0)
				if wn != null:
					wn.kill()


func _update_squad(dt: float) -> void:
	for s in squad:
		var c: Character = s.get("node")
		if c == null:
			continue
		var ft: Vector3 = s.get("form_target", Vector3.INF)
		if ft != Vector3.INF:
			var to := ft - c.global_position
			to.y = 0.0
			if to.length() > 0.18:
				c.global_position += to.normalized() * 2.6 * dt
				c.rotation.y = lerp_angle(c.rotation.y, atan2(-to.x, -to.z), 1.0 - exp(-6.0 * dt))
				c.set_moving(2.6)
			else:
				c.set_moving(0.0)
				c.rotation.y = PI
				s["form_target"] = Vector3.INF
				if not bool(s.get("shield_held", false)) and bool(s.get("alive", true)):
					s["shield_held"] = true
					var shield: Node3D = s.get("shield")
					if shield != null:
						shield.visible = true
						_place_shield(shield, str(s.get("slot", "front")), 0.0)
					Audio.play("ui", -20.0, 1.4)
		# shields rise into their slot pose
		if bool(s.get("shield_held", false)):
			var shield2: Node3D = s.get("shield")
			if shield2 != null:
				var raise_k: float = minf(1.0, float(s.get("raise", 0.0)) + dt * 4.0)
				s["raise"] = raise_k
				_place_shield(shield2, str(s.get("slot", "front")), raise_k)
		c.update_anim(dt)
	# formation closes when everyone is in place
	if phase == "forming" and not formation_ready:
		var held := 0
		for s in squad:
			if bool(s.get("shield_held", false)):
				held += 1
		if held >= 6:
			formation_ready = true
			hud.complete_objective("Строй «черепаха» собран")


func _place_shield(shield: Node3D, slot: String, k: float) -> void:
	match slot:
		"front":
			shield.position = Vector3(0, lerpf(-0.75, 0.0, k), lerpf(0.2, 0.44, k))
			shield.rotation = Vector3.ZERO
		"sideL":
			shield.position = Vector3(lerpf(-0.85, -0.44, k), lerpf(-0.75, 0.0, k), 0.16)
			shield.rotation = Vector3(0, -PI * 0.5, 0)
		"sideR":
			shield.position = Vector3(lerpf(0.85, 0.44, k), lerpf(-0.75, 0.0, k), 0.16)
			shield.rotation = Vector3(0, PI * 0.5, 0)
		"roof":
			shield.position = Vector3(0, lerpf(-0.1, 1.18, k), lerpf(0.2, 0.56, k))
			shield.rotation = Vector3(lerpf(0.0, -1.05, k), 0, 0)
		_:
			shield.position = Vector3.ZERO


func _update_barrage(dt: float) -> void:
	mortar_timer -= dt
	var interval: float = lerpf(1.4, 0.55, clampf(float(shell_count) / float(total_shells), 0.0, 1.0))
	if mortar_timer <= 0.0 and shell_count < total_shells:
		mortar_timer = interval
		shell_count += 1
		_launch_mortar()

	var i := mortars.size() - 1
	while i >= 0:
		var m: Dictionary = mortars[i]
		var node: MeshInstance3D = m["node"]
		m["t"] = float(m["t"]) + dt
		var k: float = clampf(float(m["t"]) / float(m["dur"]), 0.0, 1.0)
		if node != null and is_instance_valid(node):
			var frm: Vector3 = m["from"]
			var to: Vector3 = m["to"]
			node.global_position = frm.lerp(to, k) + Vector3(0, sin(k * PI) * 26.0, 0)
		if k >= 1.0:
			_mortar_impact(m["to"])
			if node != null and is_instance_valid(node):
				node.queue_free()
			mortars.remove_at(i)
		i -= 1

	# stray shrapnel keeps people ducking
	if randf() < dt * 0.85:
		var alive := []
		for s in squad:
			if bool(s.get("alive", true)) and s.get("node") != null:
				alive.append(s)
		if not alive.is_empty():
			var pick: Dictionary = alive[randi() % alive.size()]
			var c: Character = pick["node"]
			var p := c.global_position + Vector3(randf_range(-1.2, 1.2), 0.35, randf_range(-1.2, 1.2))
			if randf() < 0.32:
				_down_squad(pick)
			else:
				fx.impact(p, Vector3.UP, "spark")

	# the wall always breaks eventually
	if not formation_broken and joined and (squad_down >= 3 or (shell_count >= total_shells and mortars.is_empty())):
		break_delay += dt
		var need: float = 0.9 if squad_down >= 3 else 1.4
		if break_delay >= need:
			_break_formation()

	# the assault keeps coming until the wall falls
	var any_alive := false
	for e in enemies:
		if e != null and is_instance_valid(e) and e.alive:
			any_alive = true
			break
	if not any_alive and phase == "barrage":
		for i2 in 3:
			_spawn_enemy(Vector3(randf_range(-9.0, 9.0), 0.0, -74.0 - float(i2) * 5.0), Vector3(randf_range(-6.0, 6.0), 0.0, -42.0))


func _update_helis(dt: float) -> void:
	for h in helis:
		var node: Node3D = h["node"]
		if node == null or not is_instance_valid(node):
			continue
		var rotor := node.get_node_or_null("Rotor") as Node3D
		if rotor != null:
			rotor.rotation.y += dt * 26.0
		if bool(h["landed"]):
			node.position.y = 0.35 + sin(time * 3.0) * 0.02
			continue
		var target: Vector3 = h["target"]
		var to := target - node.global_position
		to.y = 0.0
		var dist := to.length()
		if dist > 0.4:
			node.global_position += to.normalized() * minf(13.0 * dt, dist)
			node.rotation.y = lerp_angle(node.rotation.y, atan2(-to.x, -to.z), 1.0 - exp(-2.0 * dt))
		node.global_position.y = maxf(0.35, node.global_position.y - 4.0 * dt)
		if dist < 0.5:
			h["landed"] = true
			Audio.play("explosion", -22.0, 1.4)


func _pulse(m: Node3D) -> void:
	var light := m.get_meta("light") as OmniLight3D
	if light != null:
		light.light_energy = 1.4 + sin(time * 6.0) * 0.8
	var lamp := m.get_meta("lamp") as MeshInstance3D
	if lamp != null:
		lamp.rotate_y(0.02)


func _show_tally(win: bool) -> void:
	if phase == "tally":
		return
	phase = "tally"
	Cards.letterbox(self, false)
	hud.visible = false
	Game.capture_mouse(false)
	var card := Cards.tally(ui, win, Game.kills, Game.headshots, Game.accuracy_percent(), Game.fmt_time(time), Callable(self, "_on_tally_pressed").bind(win))
	card.name = "Tally"


func _on_tally_pressed(win: bool) -> void:
	Audio.play("ui", -8.0, 0.9)
	if win:
		Game.start_chapter("heli")
	else:
		Game.restart_run()


func mouse_motion(rel: Vector2) -> void:
	if player != null and not player.dead:
		player.handle_mouse(rel)
