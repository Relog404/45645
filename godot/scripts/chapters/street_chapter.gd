extends Chapter
## CHAPTER 1 — ПЕРИМЕТР. Night street in Mexicali, a cordon, the captain's briefing,
## then three cartel pickups roll in and the firefight starts. Ten hostiles, then extract.

const KILLS_NEEDED := 10
const EXTRACT_POS := Vector3(4.4, 0, 8.0)
const EXTRACT_RADIUS := 3.4

var player: Player
var enemies: Array[Enemy] = []
var friendlies: Array = []

var phase: String = "card"
var kills_needed: int = KILLS_NEEDED
var combat: bool = false
var dialogue_started: bool = false
var trucks: Array = []
var spawned_crews: int = 0
var extract_marker: Node3D
var marker: Node3D
var captain: Character
var tutorial_step: int = 0
var death_timer: float = 0.0


func build_world() -> void:
	make_environment(
		Color(0.028, 0.045, 0.08), Color(0.1, 0.095, 0.11), Color(0.03, 0.03, 0.032),
		0.5, Color(0.22, 0.18, 0.15), 0.011,
		Color(0.42, 0.52, 0.75), 0.3, Vector3(-22.0, 128.0, 0.0))
	City.build(world)

	player = Player.new()
	world.add_child(player)
	player.global_position = Vector3(0.5, 0.1, 26.0)
	player.camera.current = true
	camera.current = false
	player.look.reset(0.0)

	# the squad on the cordon
	_add_friendly("police", Vector3(-3.2, 0, 5.2), PI * 0.92, "Капитан Ортис")
	_add_friendly("swat", Vector3(2.8, 0, 5.6), PI * 1.06, "Сержант «Гус»")
	_add_friendly("swat", Vector3(-1.0, 0, 6.6), PI * 0.96, "Боец SWAT")
	_add_friendly("swat", Vector3(5.0, 0, 6.2), PI * 1.12, "Боец SWAT")
	var patrol := _add_friendly("police", Vector3(6.0, 0, 2.2), PI * 1.2, "Патрульный")
	patrol.set_crouch(true)
	patrol.anim["crouch"] = 1.0

	marker = City.mission_marker(world, Vector3(0.5, 0, 9.5))

	player.shot.connect(_on_player_shot)
	player.damaged.connect(_on_player_damaged)
	player.died.connect(_on_player_died)
	player.hp_changed.connect(_on_hp_changed)

	mission_title = "ГЛАВА 1 · ПЕРИМЕТР"
	_on_hp_changed(player.hp)
	hud.set_mission("ГЛАВА 1 · ПЕРИМЕТР")
	hud.set_weapon_info("AK-74M", "АВТО")
	hud.set_objective("Пройти к оцеплению и поговорить с капитаном Ортисом")
	hud.visible = false
	hud.set_hp(100.0, 100.0)


func _add_friendly(kind: String, pos: Vector3, yaw: float, who: String) -> Character:
	var c := Character.new()
	world.add_child(c)
	c.setup(kind, true)
	c.global_position = pos
	c.rotation.y = yaw
	c.set_aim(false)
	friendlies.append({"node": c, "name": who, "walk_target": Vector3.INF})
	return c


func start_chapter_flow() -> void:
	Audio.music("street", 2.0)
	Audio.ambience("wind", -24.0, 2.0)
	phase = "card"
	hud.visible = false
	Game.capture_mouse(false)
	fade_in_from_black(0.2, 1.2)
	await show_mission_card("ГЛАВА 1", "ПЕРИМЕТР", "Мехикали · 23:47", 3.0)
	phase = "walk"
	hud.set_objective("Пройти к оцеплению и поговорить с капитаном Ортисом")
	Audio.play("whistle", -18.0, 1.4)


# --------------------------------------------------------------------------- firefight
func _start_ambush() -> void:
	if phase == "ambush":
		return
	phase = "ambush"
	Audio.music("panic", 1.2)
	hud.set_objective("Держать периметр — картель прибыл")
	Cards.subtitle(ui, "КАРТЕЛЬ", "Три машины на въезде. Не наши.", 2.6)
	Audio.play("explosion", -20.0, 0.7)
	var defs := [
		{"x": -3.2, "z": -85.0, "color": Color(0.16, 0.18, 0.15), "speed": 8.5, "stop": -20.0},
		{"x": 3.4, "z": -95.0, "color": Color(0.22, 0.16, 0.12), "speed": 7.5, "stop": -23.0},
		{"x": 0.2, "z": -105.0, "color": Color(0.14, 0.15, 0.16), "speed": 9.5, "stop": -26.0},
	]
	for d in defs:
		var node := City.pickup(world, Vector3(d["x"], 0, d["z"]), d["color"])
		trucks.append({
			"node": node, "speed": d["speed"], "z": d["z"], "stop": d["stop"],
			"state": "approach", "x": d["x"], "crew": 0,
		})
	hud.hint("ЛКМ — огонь · ПКМ — прицел · R — перезарядка", 5.0)


func _spawn_crew(truck: Dictionary) -> void:
	var base: Vector3 = (truck["node"] as Node3D).global_position
	var crew: int = 4 if spawned_crews % 3 == 0 else 3
	for i in crew:
		var e := Enemy.new()
		world.add_child(e)
		var side := -1.0 if i % 2 == 0 else 1.0
		e.global_position = base + Vector3(side * (1.6 + float(i) * 0.5), 0.0, 3.2 + float(i) * 1.1)
		e.rotation.y = PI
		e.spawn_body()
		e.accuracy = randf_range(0.85, 1.15)
		e.hold_position = Vector3(randf_range(-7.0, 7.0), 0.0, randf_range(-18.0, -4.0))
		e.killed.connect(_on_enemy_killed)
		e.shot_at.connect(_on_enemy_shot)
		enemies.append(e)
		spawned_crews += 1
		fx.debris(base + Vector3(side * 2.0, 0.2, 2.4), 4, Color(0.32, 0.3, 0.27))
	Audio.play("explosion", -12.0, 0.9)


func _on_enemy_shot(from: Vector3, dir: Vector3, _damage: float) -> void:
	var end := from + dir * 60.0
	if player != null and not player.dead:
		var to_player := player.camera.global_position - from
		var cone: float = atan(0.42 / maxf(1.0, to_player.length())) + 0.015
		if dir.angle_to(to_player.normalized()) < cone:
			end = player.camera.global_position
	fx.tracer(from, end, Color(1.0, 0.6, 0.32))
	# stray rounds kick dust off the asphalt
	if randf() < 0.5:
		var p := from + dir * randf_range(8.0, 22.0)
		p.y = 0.15
		fx.impact(p, Vector3.UP, "spark")


func _on_enemy_killed(e: Node) -> void:
	var enemy := e as Enemy
	Game.kills += 1
	kills_needed -= 1
	hud.add_kill("Цель устранена")
	hud.hint("Цель устранена · осталось %d" % maxi(kills_needed, 0), 1.4)
	if enemy != null:
		enemy.set_aim(false)
	if kills_needed <= 0 and phase == "ambush":
		_end_ambush()


func _end_ambush() -> void:
	if phase != "ambush":
		return
	phase = "aftermath"
	combat = false
	hud.complete_objective("Периметр удержан")
	Audio.music("tension", 1.6)
	await get_tree().create_timer(2.2).timeout
	await _aftermath()


func _aftermath() -> void:
	phase = "radio"
	player.lock_move = true
	Cards.letterbox(self, true)
	Audio.music("tension", 1.0)
	radio("Чисто. Считаем потери. Штаб, это Ортис: периметр держим.", "РАЦИЯ · КАПИТАН ОРТИС", 3.4)
	await get_tree().create_timer(3.8).timeout
	radio("Немедленно отходите к площади. Там разворачиваем «черепаху». Повторяю: строй «черепаха». У них миномёты.", "РАЦИЯ · ШТАБ", 4.4)
	await get_tree().create_timer(4.8).timeout
	radio("Понял. Гус, собирай людей. Глава 2 — площадь.", "РАЦИЯ · КАПИТАН ОРТИС", 2.8)
	await get_tree().create_timer(3.2).timeout
	Cards.letterbox(self, false)
	player.lock_move = false
	extract_marker = City.mission_marker(world, EXTRACT_POS)
	phase = "extract"
	hud.set_objective("Собраться у полицейской машины")
	hud.hint("Точка сбора — у полицейской машины", 4.0)
	for f in friendlies:
		f["walk_target"] = EXTRACT_POS + Vector3(randf_range(-1.4, 1.4), 0.0, randf_range(-1.0, 1.0))


# --------------------------------------------------------------------------- player events
func _on_player_shot(origin: Vector3, dir: Vector3, hit_point: Vector3, hit_enemy: Object, headshot: bool) -> void:
	var start := origin + dir * 0.9
	start.y -= 0.14
	if hit_enemy != null:
		var e := hit_enemy as Enemy
		if e != null:
			Game.hits += 1
			fx.tracer(start, hit_point, Color(1.0, 0.84, 0.55))
			if headshot:
				fx.blood(hit_point, -dir)
				hud.hint("В голову", 1.0)
			else:
				fx.blood(hit_point, -dir)
			var died: bool = e.hit(46.0 if headshot else 24.0, headshot)
			if headshot:
				Game.headshots += 1
			hud.hit_marker(headshot)
			if died and headshot:
				hud.add_kill("Сикарио · в голову")
			return
	fx.tracer(start, hit_point, Color(1.0, 0.84, 0.55))
	fx.impact(hit_point, dir.normalized() * -1.0, "spark")


func _on_player_damaged(amount: float, _from: Vector3) -> void:
	hud.damage_flash(clampf(amount / 22.0, 0.16, 0.6))
	Audio.play("heartbeat", -12.0, 1.0)
	player.look.add_shake(clampf(amount / 30.0, 0.1, 0.45))


func _on_hp_changed(hp: float) -> void:
	hud.set_hp(hp, player.max_hp)
	var mag: int = player.rig.in_mag
	var reserve: int = player.rig.reserve
	hud.set_ammo(mag, reserve, "AK-74M", "АВТО")
	hud.set_stance("ПРИСЕД" if player.crouching else ("БЕГ" if player.sprinting else "СТОЯ"))


func _on_player_died() -> void:
	if phase == "dead":
		return
	phase = "dead"
	combat = false
	player.lock_move = true
	player.death_cam = true
	Audio.music("", 1.4)
	Audio.play("explosion", -4.0, 0.7)
	Cards.letterbox(self, true)
	Game.capture_mouse(false)
	death_timer = 2.0


# --------------------------------------------------------------------------- frame
func tick(dt: float) -> void:
	if player == null:
		return

	_update_trucks(dt)

	if phase != "dead":
		player.update(dt)
	else:
		player.update(dt)
		death_timer -= dt
		if death_timer <= 0.0 and death_timer > -100.0:
			death_timer = -999.0
			_show_tally(false)

	# tutorial hints while walking to the cordon
	if phase == "walk":
		if time > 3.0 and tutorial_step == 0:
			tutorial_step = 1
			hud.hint("ПКМ — прицел: камера жёстко садится на ствол. Без ПКМ голова плавно догоняет.", 6.0)
		if player.rig.ads_weight > 0.9 and tutorial_step < 2:
			tutorial_step = 2
			hud.hint("W A S D — движение · Shift — бег · ЛКМ — огонь · R — перезарядка", 5.0)
		var d := player.global_position.distance_to(Vector3(-3.2, player.global_position.y, 5.2))
		if d < 3.6 and not dialogue_started:
			dialogue_started = true
			_start_dialogue()

	# friendlies: idle sway, or walking to the rally point
	for f in friendlies:
		var c: Character = f["node"]
		if c == null:
			continue
		var wt: Vector3 = f["walk_target"]
		if wt != Vector3.INF:
			var to: Vector3 = wt - c.global_position
			to.y = 0.0
			if to.length() > 0.5:
				c.global_position += to.normalized() * 2.2 * dt
				c.rotation.y = lerp_angle(c.rotation.y, atan2(-to.x, -to.z), 1.0 - exp(-6.0 * dt))
				c.set_moving(2.2)
			else:
				c.set_moving(0.0)
				f["walk_target"] = Vector3.INF
		c.update_anim(dt)

	# enemies
	var active: bool = combat and phase == "ambush" and not player.dead
	for e in enemies:
		if e == null or not is_instance_valid(e):
			continue
		e.update_enemy(dt, player, active)

	# marker pulses
	_pulse_marker(marker, dt)
	if extract_marker != null:
		_pulse_marker(extract_marker, dt)
		if phase == "extract":
			var d := player.global_position.distance_to(EXTRACT_POS)
			if d < EXTRACT_RADIUS:
				_enter_extract()

	if phase == "extract" and extract_marker != null:
		hud.set_objective("Собраться у полицейской машины — %d м" % int(maxf(0.0, player.global_position.distance_to(EXTRACT_POS))))

	# keep the ammo readout honest (reload changes the mag without a shot)
	hud.set_ammo(player.rig.in_mag, player.rig.reserve, "AK-74M", "АВТО")
	if (phase == "walk" or phase == "ambush") and not dialogue_started and time > 22.0:
		dialogue_started = true
		_start_dialogue()
	hud.set_stance("ПРИСЕД" if player.crouching else ("БЕГ" if player.sprinting else "СТОЯ"))


func _pulse_marker(m: Node3D, dt: float) -> void:
	if m == null or not is_instance_valid(m):
		return
	var light := m.get_meta("light") as OmniLight3D
	if light != null:
		light.light_energy = 1.0 + sin(time * 2.6) * 0.45
	m.rotate_y(dt * 0.6)


func _update_trucks(dt: float) -> void:
	for truck in trucks:
		if truck["state"] != "approach":
			continue
		var z: float = truck["z"] + float(truck["speed"]) * dt
		truck["z"] = z
		var node: Node3D = truck["node"]
		if node != null:
			node.global_position.z = z
			node.position.y = sin(time * 14.0) * 0.015
		if z >= float(truck["stop"]):
			truck["state"] = "stopped"
			Audio.play("explosion", -16.0, 1.3)
			combat = true
			if phase == "walk" or phase == "dialogue":
				_start_dialogue()
			_spawn_crew(truck)


func _start_dialogue() -> void:
	if phase == "dead" or phase == "ambush" or phase == "aftermath" or phase == "dialogue":
		return
	phase = "dialogue"
	player.lock_move = true
	player.dialogue_mode = true
	hud.visible = false
	Cards.letterbox(self, true)
	Game.capture_mouse(false)
	hud.set_objective("Поговорить с капитаном Ортисом")
	var lines := [
		["КАПИТАН ОРТИС", "Значит, это вас прислали нам в помощь. Из Штатов.", 7.0],
		["КАПИТАН ОРТИС", "Полиция Мехикали больше не справляется. После того как убили «папика мафии» — их босса — картель жжёт всё. Мэрия под охраной, а мы тут, на улице.", 10.0],
		["ГЕРОЙ", "И где все? Митинг же был.", 6.0],
		["КАПИТАН ОРТИС", "Был. До часа назад. Потом люди просто ушли — тихо, все сразу. Улица пустая. И это мне не нравится больше, чем толпа.", 10.0],
		["СЕРЖАНТ «ГУС»", "Капитан, вон там — пыль на въезде. Три машины. Не наши.", 7.0],
		["КАПИТАН ОРТИС", "К оцеплению! Без приказа не стрелять, но и не моргать.", 6.0],
	]
	await play_dialogue(lines, player)
	hud.visible = true
	phase = "walk"
	combat = true
	_start_ambush()


func _enter_extract() -> void:
	if phase == "ending":
		return
	phase = "ending"
	player.lock_move = true
	Cards.letterbox(self, true)
	Audio.music("", 1.2)
	hud.hint("ЭВАКУАЦИЯ", 2.0)
	await get_tree().create_timer(1.4).timeout
	await Game.fade_out(1.1)
	Game.start_chapter("testudo")


func _show_tally(win: bool) -> void:
	if phase == "tally":
		return
	phase = "tally"
	Cards.letterbox(self, false)
	hud.visible = false
	Game.capture_mouse(false)
	var acc: int = Game.accuracy_percent()
	var card := Cards.tally(ui, win, Game.kills, Game.headshots, acc, Game.fmt_time(time), Callable(self, "_on_tally_pressed").bind(win))
	card.name = "Tally"
	Audio.music("dawn" if win else "", 1.6)


func _on_tally_pressed(win: bool) -> void:
	Audio.play("ui", -8.0, 0.9)
	if win:
		Game.start_chapter("testudo")
	else:
		Game.restart_run()


func mouse_motion(rel: Vector2) -> void:
	if player != null and not player.dead and phase != "dialogue":
		player.handle_mouse(rel)
