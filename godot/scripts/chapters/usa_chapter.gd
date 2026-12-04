extends Chapter
## EPILOGUE — США. Sonora desert at dawn, a black SUV on the shoulder, an FBI contact,
## and the season title card. Pure cinematic: no player, slow push-in on the meeting.

const SUN_DIR := Vector3(0.62, 0.1, 0.78)

var hero: Character
var agent: Character
var agent2: Character
var suv: Node3D
var motes: Array = []
var cine_pos := Vector3(-1.5, 1.7, 8.6)
var cine_look := Vector3(1.6, 1.3, 2.7)
var cam_fov: float = 46.0
var sun: DirectionalLight3D
var end_shown: bool = false


func build_world() -> void:
	var we := make_environment(
		Color(0.24, 0.34, 0.55), Color(1.0, 0.62, 0.34), Color(0.42, 0.3, 0.22),
		0.9, Color(0.6, 0.42, 0.3), 0.0035,
		Color(1.0, 0.69, 0.44), 1.6, Vector3(8.0, 118.0, 0.0))
	if we != null and we.environment != null:
		we.environment.glow_intensity = 0.7
		we.environment.tonemap_exposure = 1.05
		we.environment.adjustment_saturation = 1.06
	# find our sun to keep a handle on it (last child light added by make_environment)
	for child in world.get_children():
		if child is DirectionalLight3D:
			sun = child as DirectionalLight3D

	_build_desert()
	_build_meeting()

	camera.fov = cam_fov
	camera.position = cine_pos
	camera.look_at(cine_look, Vector3.UP)
	camera.current = true
	mission_title = "ЭПИЛОГ · США"
	hud.visible = false
	Game.capture_mouse(false)


func _build_desert() -> void:
	var sand := Mats.surface("desert.png", 90.0, Color(0.86, 0.64, 0.44))
	sand.roughness = 1.0
	var ground := Build.plane(world, Vector2(4000, 4000), Vector3.ZERO, sand)
	ground.name = "Desert"

	# road
	var asphalt := Mats.surface("asphalt.png", 30.0, Color(0.28, 0.27, 0.26))
	Build.plane(world, Vector2(14, 1200), Vector3(0, 0.02, 0), asphalt)
	var paint := Mats.unshaded_album("tiles.png", Color(0.78, 0.63, 0.29), 1.0)
	for i in range(-24, 30):
		Build.box(world, Vector3(0.4, 0.01, 4.0), Vector3(0, 0.04, float(i) * 8.0), paint)

	# mesas on the horizon
	var mesa_m := Mats.surface("stucco_red.png", 6.0, Color(0.54, 0.36, 0.24))
	var rng := RandomNumberGenerator.new()
	rng.seed = 4242
	for i in 7:
		var w := rng.randf_range(120.0, 320.0)
		var h := rng.randf_range(40.0, 90.0)
		var m := Build.cyl(world, w * 0.55, w * 0.72, h, Vector3(rng.randf_range(-800.0, 800.0), h * 0.5 - 6.0, -420.0 - rng.randf_range(0.0, 600.0)), mesa_m, 5 + i % 4)
		m.name = "Mesa"

	# cacti
	var cactus_m := Mats.surface("tiles.png", 2.0, Color(0.23, 0.35, 0.2))
	cactus_m.roughness = 0.95
	for i in 24:
		var g := Node3D.new()
		world.add_child(g)
		var trunk_h := rng.randf_range(3.2, 5.2)
		Build.cyl(g, 0.24, 0.3, trunk_h, Vector3(0, trunk_h * 0.5, 0), cactus_m, 7)
		for a in 2:
			var arm := Build.cyl(g, 0.15, 0.17, 1.3, Vector3(0.55 if a == 0 else -0.55, 1.9 + rng.randf(), 0.0), cactus_m, 6)
			arm.rotation.z = -0.5 if a == 0 else 0.5
			var elbow := Build.cyl(g, 0.15, 0.15, 0.7, Vector3(0.85 if a == 0 else -0.85, 2.4 + rng.randf() * 0.6, 0.0), cactus_m, 6)
			elbow.rotation.z = -0.05 if a == 0 else 0.05
		g.position = Vector3(rng.randf_range(-100.0, 100.0), 0.0, rng.randf_range(-200.0, 80.0))
		g.name = "Cactus"

	# the black SUV on the shoulder
	suv = City.pickup(world, Vector3(-3.1, 0, 0.6), Color(0.05, 0.05, 0.06))
	suv.rotation.y = PI * 0.12
	suv.name = "SUV"
	var hl := Build.light(suv, 1, Color(1.0, 0.94, 0.78), 5.0, 36.0)
	hl.position = Vector3(0, 0.9, -2.6)
	var sp := hl as SpotLight3D
	if sp != null:
		sp.spot_angle = 0.42
		sp.rotation.x = -PI * 0.5

	# dust motes hanging in the sun
	var mote_mat := Mats.glow_sprite("spark.png", Color(1.0, 0.88, 0.63))
	for i in 90:
		var s := Sprite3D.new()
		s.texture = Mats.tex("spark.png")
		s.pixel_size = 0.004
		s.shaded = false
		s.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		s.material_override = mote_mat
		s.position = Vector3(rng.randf_range(-22.0, 22.0), rng.randf_range(0.3, 7.0), rng.randf_range(-18.0, 18.0))
		s.scale = Vector3.ONE * rng.randf_range(0.5, 1.4)
		world.add_child(s)
		motes.append(s)


func _build_meeting() -> void:
	hero = Character.new()
	world.add_child(hero)
	hero.setup("friend", true)
	hero.position = Vector3(2.35, 0, 3.0)
	hero.rotation.y = PI * 1.32
	hero.set_aim(false)

	agent = Character.new()
	world.add_child(agent)
	agent.setup("swat", true)
	agent.position = Vector3(0.95, 0, 2.25)
	agent.rotation.y = PI * 0.62
	agent.set_aim(false)

	agent2 = Character.new()
	world.add_child(agent2)
	agent2.setup("swat", true)
	agent2.position = Vector3(0.15, 0, 3.25)
	agent2.rotation.y = PI * 0.78
	agent2.set_aim(false)

	# briefcase on the gravel
	Build.box(world, Vector3(0.66, 0.26, 0.38), Vector3(1.65, 0.13, 2.2),
		Mats.metal("metal.png", 2.0, Color(0.11, 0.11, 0.11)), Vector3(0, 0.4, 0))

	# warm fills so faces aren't silhouettes at dawn
	var fill := Build.light(world, 0, Color(1.0, 0.77, 0.56), 6.0, 18.0)
	fill.position = Vector3(-1.2, 1.9, 6.2)
	var rim := Build.light(world, 1, Color(1.0, 0.82, 0.65), 8.0, 20.0)
	rim.position = Vector3(6.0, 3.4, 8.0)
	(rim as SpotLight3D).rotation.x = -PI * 0.38
	(rim as SpotLight3D).rotation.y = 0.6


func start_chapter_flow() -> void:
	Audio.music("dawn", 2.4)
	Audio.stop_ambience(1.5)
	Audio.rotor_intensity(0.12)
	Cards.letterbox(self, true)
	fade_in_from_black(0.6, 2.2)
	await get_tree().create_timer(1.6).timeout
	subtitle("Соединённые Штаты. Пустыня Сонора, рассвет.", "ЭПИЛОГ · 06:12", 5.2)
	await get_tree().create_timer(6.6).timeout
	subtitle("Агент: «С возвращением домой, сержант. Или как вас теперь звать?»", "ФБР · ПРОГРАММА «ТЕСТУДО»", 5.2)
	await get_tree().create_timer(6.6).timeout
	subtitle("«Мексика не отдаст вас. Картель — тоже. Считайте, что вы теперь наш.»", "АГЕНТ ХОЛТ", 5.4)
	await get_tree().create_timer(7.4).timeout
	_show_end_title()


func _show_end_title() -> void:
	if end_shown:
		return
	end_shown = true
	Cards.letterbox(self, false)
	var card := Cards.end_screen(ui, Callable(self, "_on_restart"))
	card.name = "EndScreen"
	Audio.music("tension", 2.0)


func _on_restart() -> void:
	Audio.play("ui", -6.0, 0.9)
	Game.reset_run()
	Audio.music("", 1.0)
	Audio.stop_ambience(1.0)
	await Game.fade_out(0.8)
	Game.start_chapter("title")


func tick(dt: float) -> void:
	if hero == null:
		return
	# slow push-in
	cine_pos = Vector3(-1.5 + time * 0.03, 1.7 + sin(time * 0.2) * 0.05, 8.6 - time * 0.02)
	cine_look = Vector3(1.6, 1.3, 2.7)
	camera.position = camera.position.lerp(cine_pos, 1.0 - exp(-1.5 * dt))
	var target_basis := Basis.looking_at((cine_look - camera.position).normalized(), Vector3.UP)
	camera.global_transform = Transform3D(
		camera.global_transform.basis.slerp(target_basis, 1.0 - exp(-2.0 * dt)),
		camera.position)

	# idle body language
	hero.update_anim(dt)
	agent.update_anim(dt)
	agent2.update_anim(dt)
	agent.anim["look_yaw"] = -0.28
	hero.anim["look_yaw"] = 0.22

	# motes drift with the light
	for m in motes:
		var s := m as Node3D
		s.position.x += sin(time * 0.3 + s.position.y) * dt * 0.12
		s.position.y += cos(time * 0.2 + s.position.x) * dt * 0.08

	# heat shimmer on the horizon is faked with a slow sun tint shift
	if sun != null:
		sun.light_energy = 1.6 + sin(time * 0.25) * 0.05


func mouse_motion(_rel: Vector2) -> void:
	pass
