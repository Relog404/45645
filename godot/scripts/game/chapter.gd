class_name Chapter
extends Control
## Base class for every chapter. Owns a SubViewport with its own 3D world, the HUD,
## the dialogue panel, mission cards and the pause menu, and drives the frame loop.
##
## Subclasses override: build_world(), start_chapter_flow(), tick(dt), mouse_motion(rel).
## Lifecycle is: _ready() → build() (deferred) → start_chapter_flow().

const AMBER := Color(1.0, 0.71, 0.35)

var viewport: SubViewport
var world: Node3D
var camera: Camera3D
var env: WorldEnvironment
var hud: Hud
var dialogue: DialoguePanel
var ui: Control
var fx: Fx

var time: float = 0.0
var paused: bool = false
var finished: bool = false
var mission_title: String = ""

var _pause_layer: Control
var _mouse_captured: bool = false
var container_holder: SubViewportContainer


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE

	viewport = SubViewport.new()
	viewport.own_world_3d = true
	viewport.audio_listener_enable_3d = true
	viewport.msaa_3d = Viewport.MSAA_2X
	viewport.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	# `stretch = true` makes the container resize its child viewport to the control's own
	# size on every layout pass — which is exactly what we want, and it also means we must
	# NOT set SubViewport.size by hand (the engine warns and overrides it anyway).
	var container := SubViewportContainer.new()
	container.stretch = true
	container.stretch_shrink = 1
	container.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	container.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	container.mouse_filter = Control.MOUSE_FILTER_IGNORE
	container.add_child(viewport)
	container_holder = container
	add_child(container)

	world = Node3D.new()
	world.name = "World"
	viewport.add_child(world)

	camera = Camera3D.new()
	camera.fov = 74.0
	camera.near = 0.03
	camera.far = 900.0
	world.add_child(camera)
	camera.current = true

	fx = Fx.new()
	world.add_child(fx)

	hud = Hud.new()
	hud.visible = false
	add_child(hud)

	ui = Control.new()
	ui.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	ui.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(ui)

	dialogue = DialoguePanel.new()
	add_child(dialogue)

	call_deferred("_boot")


func _boot() -> void:
	_sync_viewport_size()
	if container_holder != null:
		container_holder.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	build_world()
	start_chapter_flow()
	_diag_report()


func _sync_viewport_size() -> void:
	## With SubViewportContainer.stretch the container owns the render target size, so we
	## only make sure the container itself covers the window. Setting SubViewport.size here
	## would fight the container and is what previously left the world in a corner.
	if container_holder != null:
		container_holder.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)


func _notification(what: int) -> void:
	if what == NOTIFICATION_RESIZED and viewport != null:
		_sync_viewport_size()


# --------------------------------------------------------------------------- overridables
func build_world() -> void:
	pass


func start_chapter_flow() -> void:
	pass


func tick(_dt: float) -> void:
	pass


func mouse_motion(_rel: Vector2) -> void:
	pass


# --------------------------------------------------------------------------- frame
func _process(dt: float) -> void:
	if finished:
		return
	if paused:
		return
	var step: float = minf(dt, 0.05)
	time += step
	tick(step)
	if hud.visible:
		hud.tick_timer(time)


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("pause") and not finished:
		toggle_pause()


func toggle_pause() -> void:
	paused = not paused
	if paused:
		open_pause_menu()
	else:
		close_pause_menu()


func open_pause_menu() -> void:
	Game.capture_mouse(false)
	Audio.play("ui", -8.0, 0.8)
	if _pause_layer != null:
		_pause_layer.queue_free()
	_pause_layer = Control.new()
	_pause_layer.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_pause_layer.mouse_filter = Control.MOUSE_FILTER_STOP
	add_child(_pause_layer)
	var bg := ColorRect.new()
	bg.color = Color(0.01, 0.015, 0.02, 0.72)
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_pause_layer.add_child(bg)

	var box := VBoxContainer.new()
	box.set_anchors_preset(Control.PRESET_CENTER)
	box.offset_left = -220
	box.offset_right = 220
	box.offset_top = -170
	box.offset_bottom = 170
	box.add_theme_constant_override("separation", 10)
	_pause_layer.add_child(box)

	var kick := Game.make_label("ПАУЗА", 12)
	kick.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	kick.add_theme_color_override("font_color", AMBER)
	box.add_child(kick)

	var title := Game.make_label(mission_title, 30, true)
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(title)

	var spacer := Control.new()
	spacer.custom_minimum_size = Vector2(0, 12)
	box.add_child(spacer)

	var resume := _menu_button("ПРОДОЛЖИТЬ")
	resume.pressed.connect(toggle_pause)
	box.add_child(resume)

	var restart := _menu_button("НАЧАТЬ ГЛАВУ ЗАНОВО")
	restart.pressed.connect(func() -> void:
		Audio.play("ui", -8.0, 0.9)
		paused = false
		finished = true
		Game.start_chapter(Game.chapter_id)
	)
	box.add_child(restart)

	var to_title := _menu_button("В ГЛАВНОЕ МЕНЮ")
	to_title.pressed.connect(func() -> void:
		Audio.play("ui", -8.0, 0.7)
		paused = false
		finished = true
		Game.start_chapter("title")
	)
	box.add_child(to_title)

	var hint := Game.make_label("Esc — продолжить", 12)
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hint.add_theme_color_override("font_color", Color(0.55, 0.53, 0.5))
	box.add_child(hint)


func close_pause_menu() -> void:
	if _pause_layer != null:
		_pause_layer.queue_free()
		_pause_layer = null
	if hud.visible:
		capture_mouse(true)


func _menu_button(text: String) -> Button:
	var b := Button.new()
	b.text = text
	b.custom_minimum_size = Vector2(440, 46)
	b.add_theme_font_size_override("font_size", 15)
	var normal := StyleBoxFlat.new()
	normal.bg_color = Color(0.1, 0.11, 0.12, 0.95)
	normal.border_color = Color(0.28, 0.29, 0.3)
	normal.border_width_bottom = 1
	var hover := StyleBoxFlat.new()
	hover.bg_color = Color(0.16, 0.17, 0.18, 1.0)
	hover.border_color = AMBER
	hover.border_width_left = 3
	b.add_theme_stylebox_override("normal", normal)
	b.add_theme_stylebox_override("hover", hover)
	b.add_theme_stylebox_override("pressed", hover)
	b.add_theme_color_override("font_color", Color(0.9, 0.88, 0.84))
	b.add_theme_color_override("font_hover_color", AMBER)
	var f := Game.ui_font()
	if f != null:
		b.add_theme_font_override("font", f)
	return b


func capture_mouse(on: bool) -> void:
	_mouse_captured = on
	Game.capture_mouse(on)


func is_mouse_captured() -> bool:
	return _mouse_captured


# --------------------------------------------------------------------------- helpers
func make_environment(sky_top: Color, sky_horizon: Color, ground_color: Color,
		ambient: float, fog_color: Color, fog_density: float, sun_color: Color = Color(0.5, 0.6, 0.8),
		sun_energy: float = 0.35, sun_angle: Vector3 = Vector3(-0.9, 2.4, 0.4)) -> WorldEnvironment:
	var e := WorldEnvironment.new()
	var environment := Environment.new()
	var sky_mat := ProceduralSkyMaterial.new()
	sky_mat.sky_top_color = sky_top
	sky_mat.sky_horizon_color = sky_horizon
	sky_mat.ground_bottom_color = ground_color
	sky_mat.ground_horizon_color = sky_horizon
	sky_mat.sun_angle_max = 12.0
	sky_mat.sky_energy_multiplier = 1.0
	var sky := Sky.new()
	sky.sky_material = sky_mat
	environment.background_mode = Environment.BG_SKY
	environment.sky = sky
	environment.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	environment.ambient_light_sky_contribution = 1.0
	environment.ambient_light_energy = ambient
	environment.tonemap_mode = Environment.TONE_MAPPER_ACES
	environment.tonemap_exposure = 1.0
	environment.fog_enabled = true
	environment.fog_light_color = fog_color
	environment.fog_density = fog_density
	environment.fog_sky_affect = 0.6
	environment.glow_enabled = true
	environment.glow_intensity = 0.5
	environment.glow_bloom = 0.12
	environment.glow_hdr_threshold = 1.05
	environment.adjustment_enabled = true
	environment.adjustment_saturation = 1.02
	environment.adjustment_contrast = 1.04
	e.environment = environment
	world.add_child(e)
	env = e

	var sun := DirectionalLight3D.new()
	sun.light_color = sun_color
	sun.light_energy = sun_energy
	sun.rotation = Vector3(deg_to_rad(sun_angle.x), deg_to_rad(sun_angle.y), deg_to_rad(sun_angle.z))
	sun.shadow_enabled = true
	sun.directional_shadow_max_distance = 70.0
	world.add_child(sun)
	return e


func show_mission_card(kicker: String, title: String, sub: String, seconds: float = 3.4) -> void:
	hud.visible = false
	Game.capture_mouse(false)
	Cards.mission_card(ui, kicker, title, sub, seconds)
	await get_tree().create_timer(seconds + 0.95).timeout
	hud.visible = true
	if not paused and not finished:
		Game.capture_mouse(true)


func fade_in_from_black(hold: float = 0.4, seconds: float = 1.4) -> void:
	var layer := CanvasLayer.new()
	layer.layer = 96
	add_child(layer)
	var rect := ColorRect.new()
	rect.color = Color(0, 0, 0, 1)
	rect.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(rect)
	var tw := create_tween()
	tw.tween_interval(hold)
	tw.tween_property(rect, "color:a", 0.0, seconds)
	tw.tween_callback(layer.queue_free)


func say_line(speaker: String, text: String, seconds: float = 8.0) -> void:
	dialogue.show_line(speaker, text, seconds)
	await dialogue.advanced
	if dialogue.visible:
		dialogue.close()


func play_dialogue(lines: Array, lock_player: Player = null) -> void:
	# lines: [ [speaker, text, seconds], ... ]
	if lock_player != null:
		lock_player.dialogue_mode = true
		lock_player.lock_move = true
	Cards.letterbox(self, true)
	Game.capture_mouse(false)
	for line in lines:
		var spk: String = line[0]
		var txt: String = line[1]
		var secs: float = float(line[2]) if line.size() > 2 else 8.0
		await say_line(spk, txt, secs)
		await get_tree().create_timer(0.12).timeout
	Cards.letterbox(self, false)
	if lock_player != null:
		lock_player.dialogue_mode = false
		lock_player.lock_move = false
	Game.capture_mouse(true)


func radio(text: String, speaker: String = "РАЦИЯ · ШТАБ", seconds: float = 3.2) -> void:
	Cards.radio_line(ui, speaker, text, seconds)


func subtitle(text: String, small: String = "", seconds: float = 3.4) -> void:
	Cards.subtitle(ui, small, text, seconds)


func go_to(next_id: String, delay: float = 1.2, fade: float = 1.0) -> void:
	if finished:
		return
	finished = true
	Game.capture_mouse(false)
	await get_tree().create_timer(delay).timeout
	await Game.fade_out(fade)
	Game.start_chapter(next_id)


# --------------------------------------------------------------------------- diagnostics
func _diag_report() -> void:
	## Temporary startup diagnostics: prints what the renderer actually sees.
	await get_tree().create_timer(1.5).timeout
	var vp_size: Vector2i = viewport.size
	var cam_ok := camera != null
	print("=== DIAG ===")
	print("viewport.size = ", vp_size)
	print("container.size = ", container_holder.size if container_holder != null else Vector2.ZERO)
	print("root viewport rect = ", get_viewport_rect().size)
	print("world children = ", world.get_child_count() if world != null else -1)
	print("has WorldEnvironment = ", env != null, " env.environment = ", env.environment if env != null else null)
	if camera != null:
		print("camera global_pos = ", camera.global_position, " current = ", camera.current)
		print("camera fov = ", camera.fov, " far = ", camera.far)
		print("camera basis z = ", camera.global_transform.basis.z)
	print("meshes in world = ", _count_meshes(world))
	print("=== /DIAG ===")


func _count_meshes(n: Node) -> int:
	var total := 0
	if n is MeshInstance3D:
		total += 1
	for c in n.get_children():
		total += _count_meshes(c)
	return total
